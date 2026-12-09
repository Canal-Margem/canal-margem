import type { Env } from './env';

const PREFIXO = 'runs';

function paraHex(bytes: Uint8Array): string {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function sha256(conteudo: string | Uint8Array): Promise<string> {
  const dados = typeof conteudo === 'string' ? new TextEncoder().encode(conteudo) : conteudo;
  const digest = await crypto.subtle.digest('SHA-256', dados);
  return paraHex(new Uint8Array(digest));
}

export interface ArtefatoGravado {
  key: string;
  sha256: string;
  bytes: number;
  deduplicado: boolean;
}

/**
 * Grava um artefato no R2 com chave endereçada pelo conteúdo.
 * Repetir a mesma gravação devolve o mesmo objeto em vez de duplicar.
 */
export async function gravarArtefato(
  env: Env,
  entrada: { runId: string; kind: string; conteudo: string; extensao?: string },
): Promise<ArtefatoGravado> {
  if (!env.ARTIFACTS) throw new Error('binding ARTIFACTS não configurado');

  const hash = await sha256(entrada.conteudo);
  const extensao = entrada.extensao ?? 'json';
  const key = `${PREFIXO}/${entrada.runId}/${entrada.kind}-${hash}.${extensao}`;

  const existente = await env.ARTIFACTS.head(key);
  if (existente) return { key, sha256: hash, bytes: existente.size, deduplicado: true };

  await env.ARTIFACTS.put(key, entrada.conteudo, {
    httpMetadata: {
      contentType:
        extensao === 'json' ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8',
    },
    customMetadata: { kind: entrada.kind, run: entrada.runId },
  });

  return {
    key,
    sha256: hash,
    bytes: new TextEncoder().encode(entrada.conteudo).byteLength,
    deduplicado: false,
  };
}

export async function lerArtefato(env: Env, key: string): Promise<string | null> {
  if (!env.ARTIFACTS) throw new Error('binding ARTIFACTS não configurado');
  const objeto = await env.ARTIFACTS.get(key);
  return objeto ? objeto.text() : null;
}
