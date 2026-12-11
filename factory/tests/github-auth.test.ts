import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../src/env';
import {
  criarJwtApp,
  importarChavePrivada,
  lerPem,
  limparCacheTokenGithub,
  pkcs1ParaPkcs8,
  tokenGithub,
} from '../src/github-auth';

interface Tlv {
  tag: number;
  inicio: number;
  fim: number;
  proximo: number;
}

function tlv(bytes: Uint8Array, deslocamento: number): Tlv {
  const tag = bytes[deslocamento] ?? 0;
  let cursor = deslocamento + 1;
  let tamanho = bytes[cursor] ?? 0;
  cursor += 1;
  if (tamanho & 0x80) {
    const quantidade = tamanho & 0x7f;
    tamanho = 0;
    for (let indice = 0; indice < quantidade; indice += 1) {
      tamanho = (tamanho << 8) | (bytes[cursor] ?? 0);
      cursor += 1;
    }
  }
  return { tag, inicio: cursor, fim: cursor + tamanho, proximo: cursor + tamanho };
}

/** Extrai o RSAPrivateKey de dentro do PrivateKeyInfo (só para teste). */
function extrairPkcs1(pkcs8: Uint8Array): Uint8Array {
  const externo = tlv(pkcs8, 0);
  let cursor = externo.inicio;
  const versao = tlv(pkcs8, cursor);
  cursor = versao.proximo;
  const algoritmo = tlv(pkcs8, cursor);
  cursor = algoritmo.proximo;
  const privado = tlv(pkcs8, cursor);
  return pkcs8.slice(privado.inicio, privado.fim);
}

function paraPem(rotulo: string, der: Uint8Array): string {
  let binario = '';
  for (const byte of der) binario += String.fromCharCode(byte);
  const base64 = btoa(binario).replace(/(.{64})/g, '$1\n');
  return `-----BEGIN ${rotulo}-----\n${base64}\n-----END ${rotulo}-----`;
}

function deBase64url(texto: string): Uint8Array {
  const base64 = texto.replace(/-/g, '+').replace(/_/g, '/');
  const binario = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='));
  return Uint8Array.from(binario, (caractere) => caractere.charCodeAt(0));
}

function textoDeBase64url(texto: string): string {
  return new TextDecoder().decode(deBase64url(texto));
}

async function parRsa() {
  const par = (await crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify'],
  )) as CryptoKeyPair;
  const exportada = await crypto.subtle.exportKey('pkcs8', par.privateKey);
  const pkcs8 = new Uint8Array(exportada as ArrayBuffer);
  const pem = paraPem('RSA PRIVATE KEY', extrairPkcs1(pkcs8));
  return { par, pkcs8, pem };
}

afterEach(() => {
  vi.unstubAllGlobals();
  limparCacheTokenGithub();
});

describe('chave privada do GitHub App', () => {
  it('embrulha PKCS#1 em PKCS#8 sem alterar a chave', async () => {
    const { pkcs8, pem } = await parRsa();
    const lida = lerPem(pem);

    expect(lida.formato).toBe('pkcs1');
    expect(pkcs1ParaPkcs8(lida.der)).toEqual(pkcs8);
  });

  it('assina e verifica com a chave importada', async () => {
    const { par, pem } = await parRsa();
    const chave = await importarChavePrivada(pem);
    const dados = new TextEncoder().encode('teste');

    const assinatura = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', chave, dados);
    expect(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', par.publicKey, assinatura, dados)).toBe(
      true,
    );
  });
});

describe('JWT do App', () => {
  it('tem o formato do GitHub e assinatura válida', async () => {
    const { par, pem } = await parRsa();
    const agora = 1_700_000_000_000;
    const jwt = await criarJwtApp({ appId: '6109098', chavePem: pem, agora });
    const [cabecalho, carga, assinatura] = jwt.split('.');

    expect(cabecalho && carga && assinatura).toBeTruthy();
    expect(JSON.parse(textoDeBase64url(cabecalho ?? ''))).toEqual({ alg: 'RS256', typ: 'JWT' });

    const payload = JSON.parse(textoDeBase64url(carga ?? '')) as {
      iat: number;
      exp: number;
      iss: string;
    };
    expect(payload.iss).toBe('6109098');
    expect(payload.iat).toBe(Math.floor(agora / 1000) - 60);
    expect(payload.exp - payload.iat).toBe(600);

    expect(
      await crypto.subtle.verify(
        'RSASSA-PKCS1-v1_5',
        par.publicKey,
        deBase64url(assinatura ?? ''),
        new TextEncoder().encode(`${cabecalho}.${carga}`),
      ),
    ).toBe(true);
  });
});

describe('token do GitHub no Worker', () => {
  it('troca o JWT por token de instalação e cacheia', async () => {
    const { pem } = await parRsa();
    const fetchFalso = vi.fn(async (_url: string, init?: RequestInit) => {
      const headers = init?.headers as Record<string, string>;
      expect(init?.method).toBe('POST');
      expect(headers.authorization).toMatch(/^Bearer [^.]+\.[^.]+\.[^.]+$/);
      return new Response(
        JSON.stringify({
          token: 'ghs_x',
          expires_at: new Date(Date.now() + 3_600_000).toISOString(),
        }),
        { status: 201, headers: { 'content-type': 'application/json' } },
      );
    });
    vi.stubGlobal('fetch', fetchFalso);

    const env = {
      GITHUB_APP_ID: '6109098',
      GITHUB_APP_PRIVATE_KEY: pem,
      GITHUB_INSTALLATION_ID: '190291592',
    } as Env;

    expect(await tokenGithub(env)).toBe('ghs_x');
    expect(await tokenGithub(env)).toBe('ghs_x');
    expect(fetchFalso).toHaveBeenCalledTimes(1);
  });

  it('usa GITHUB_TOKEN quando o App não está configurado', async () => {
    expect(await tokenGithub({ GITHUB_TOKEN: 'ghp_x' } as Env)).toBe('ghp_x');
  });

  it('devolve null sem credenciais', async () => {
    expect(await tokenGithub({} as Env)).toBeNull();
  });

  it('propaga erro do GitHub', async () => {
    const { pem } = await parRsa();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('', { status: 401 })),
    );

    await expect(
      tokenGithub({
        GITHUB_APP_ID: '1',
        GITHUB_APP_PRIVATE_KEY: pem,
        GITHUB_INSTALLATION_ID: '2',
      } as Env),
    ).rejects.toThrow('401');
  });
});
