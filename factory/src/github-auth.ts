import type { Env } from './env';

/**
 * Autenticação como GitHub App.
 *
 * O GitHub entrega a chave privada em PKCS#1 ("BEGIN RSA PRIVATE KEY"), mas o
 * WebCrypto só importa PKCS#8. A conversão abaixo embrulha o DER original no
 * PrivateKeyInfo, sem tocar na chave. O JWT é assinado com RS256 e trocado por
 * um token de instalação de curta duração.
 */

const API_GITHUB = 'https://api.github.com';
const VALIDADE_JWT_SEGUNDOS = 540;

const ALGORITMO_RSA = new Uint8Array([
  0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00,
]);

interface TokenEmCache {
  chave: string;
  token: string;
  expiraEm: number;
}

let cache: TokenEmCache | null = null;

/** Só para testes: limpa o cache em memória. */
export function limparCacheTokenGithub(): void {
  cache = null;
}

function codificarTamanho(tamanho: number): Uint8Array {
  if (tamanho < 0x80) return new Uint8Array([tamanho]);
  const bytes: number[] = [];
  let restante = tamanho;
  while (restante > 0) {
    bytes.unshift(restante & 0xff);
    restante = Math.floor(restante / 256);
  }
  return new Uint8Array([0x80 | bytes.length, ...bytes]);
}

function elementoDer(tag: number, conteudo: Uint8Array): Uint8Array {
  const tamanho = codificarTamanho(conteudo.length);
  const saida = new Uint8Array(1 + tamanho.length + conteudo.length);
  saida[0] = tag;
  saida.set(tamanho, 1);
  saida.set(conteudo, 1 + tamanho.length);
  return saida;
}

function concatenar(partes: Uint8Array[]): Uint8Array {
  const total = partes.reduce((soma, parte) => soma + parte.length, 0);
  const saida = new Uint8Array(total);
  let deslocamento = 0;
  for (const parte of partes) {
    saida.set(parte, deslocamento);
    deslocamento += parte.length;
  }
  return saida;
}

/** Embrulha um RSAPrivateKey (PKCS#1) em PrivateKeyInfo (PKCS#8). */
export function pkcs1ParaPkcs8(pkcs1: Uint8Array): Uint8Array {
  return elementoDer(
    0x30,
    concatenar([new Uint8Array([0x02, 0x01, 0x00]), ALGORITMO_RSA, elementoDer(0x04, pkcs1)]),
  );
}

function base64ParaBytes(base64: string): Uint8Array {
  const binario = atob(base64);
  const bytes = new Uint8Array(binario.length);
  for (let indice = 0; indice < binario.length; indice += 1) {
    bytes[indice] = binario.charCodeAt(indice);
  }
  return bytes;
}

function bytesParaBase64(bytes: Uint8Array): string {
  let binario = '';
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario);
}

export function base64url(entrada: Uint8Array | string): string {
  const bytes = typeof entrada === 'string' ? new TextEncoder().encode(entrada) : entrada;
  return bytesParaBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export interface ChavePem {
  der: Uint8Array;
  formato: 'pkcs1' | 'pkcs8';
}

export function lerPem(pem: string): ChavePem {
  const formato = /BEGIN RSA PRIVATE KEY/.test(pem) ? 'pkcs1' : 'pkcs8';
  const corpo = pem
    .replace(/-----BEGIN [^-]+-----/g, '')
    .replace(/-----END [^-]+-----/g, '')
    .replace(/\s+/g, '');
  if (!corpo) throw new Error('chave privada vazia');
  return { der: base64ParaBytes(corpo), formato };
}

export async function importarChavePrivada(pem: string): Promise<CryptoKey> {
  const { der, formato } = lerPem(pem);
  const pkcs8 = formato === 'pkcs1' ? pkcs1ParaPkcs8(der) : der;
  return crypto.subtle.importKey(
    'pkcs8',
    pkcs8,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
}

export interface OpcoesJwtApp {
  appId: string;
  chavePem: string;
  agora?: number;
}

export async function criarJwtApp(opcoes: OpcoesJwtApp): Promise<string> {
  const agora = Math.floor((opcoes.agora ?? Date.now()) / 1000);
  const cabecalho = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const carga = base64url(
    JSON.stringify({
      iat: agora - 60,
      exp: agora + VALIDADE_JWT_SEGUNDOS,
      iss: opcoes.appId,
    }),
  );
  const dados = `${cabecalho}.${carga}`;
  const chave = await importarChavePrivada(opcoes.chavePem);
  const assinatura = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    chave,
    new TextEncoder().encode(dados),
  );
  return `${dados}.${base64url(new Uint8Array(assinatura))}`;
}

/**
 * Devolve um token do GitHub para o Worker: token de instalação do App quando
 * configurado, ou `GITHUB_TOKEN` como compatibilidade. `null` se não houver.
 */
export async function tokenGithub(env: Env): Promise<string | null> {
  if (env.GITHUB_APP_ID && env.GITHUB_APP_PRIVATE_KEY && env.GITHUB_INSTALLATION_ID) {
    const chave = `${env.GITHUB_APP_ID}:${env.GITHUB_INSTALLATION_ID}`;
    if (cache && cache.chave === chave && cache.expiraEm > Date.now() + 60_000) {
      return cache.token;
    }

    const jwt = await criarJwtApp({
      appId: env.GITHUB_APP_ID,
      chavePem: env.GITHUB_APP_PRIVATE_KEY,
    });
    const resposta = await fetch(
      `${API_GITHUB}/app/installations/${env.GITHUB_INSTALLATION_ID}/access_tokens`,
      {
        method: 'POST',
        headers: {
          authorization: `Bearer ${jwt}`,
          accept: 'application/vnd.github+json',
          'user-agent': 'canal-margem-fabrica',
        },
      },
    );
    if (!resposta.ok) throw new Error(`github app token: ${resposta.status}`);

    const dados = (await resposta.json()) as { token?: string; expires_at?: string };
    if (!dados.token) throw new Error('github app token: resposta sem token');

    cache = {
      chave,
      token: dados.token,
      expiraEm: dados.expires_at ? Date.parse(dados.expires_at) : Date.now() + 3_600_000,
    };
    return dados.token;
  }

  return env.GITHUB_TOKEN ?? null;
}
