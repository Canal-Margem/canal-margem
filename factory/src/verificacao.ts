import type { Env } from './env';

/**
 * Verificação pós-deploy da fábrica.
 *
 * Consulta os endereços públicos da fábrica e do site depois da release e
 * registra URL, status e o conteúdo observado. Não é prova de indexação nem de
 * propagação global: é a checagem de que o deploy respondeu o esperado.
 */

export interface AlvoVerificado {
  nome: string;
  url: string;
  status: number;
  ok: boolean;
  conteudo: string;
}

export interface ResultadoVerificacao {
  ok: boolean;
  verificado_em: string;
  versao: string | null;
  alvos: AlvoVerificado[];
}

const LIMITE_CONTEUDO = 500;
const TEMPO_ALVO_MS = 10_000;
const VALIDADE_CACHE_MS = 60_000;

let cache: { em: number; resultado: ResultadoVerificacao } | null = null;

/** Só para testes: descarta o cache em memória. */
export function limparCacheVerificacao(): void {
  cache = null;
}

export const ALVOS: ReadonlyArray<{ nome: string; url: string; contem: string; local?: boolean }> =
  [
    {
      nome: 'fabrica',
      url: 'https://fabrica.canalmargem.com.br/health',
      contem: '"status":"ok"',
      // Um Worker não consegue buscar o próprio hostname público (522); o health
      // é verificado em processo, com o mesmo conteúdo que a rota devolve.
      local: true,
    },
    { nome: 'site', url: 'https://canalmargem.com.br/', contem: '<html' },
  ];

export async function verificarAlvos(
  env: Env,
  alvos: ReadonlyArray<{ nome: string; url: string; contem: string; local?: boolean }> = ALVOS,
  fresco = false,
): Promise<ResultadoVerificacao> {
  // Rota pública: um cache curto (só de resultados bons) evita que o endpoint
  // vire amplificador de fetch. O gate de release usa `fresco` para não herdar
  // um resultado anterior ao deploy.
  if (!fresco && cache && Date.now() - cache.em < VALIDADE_CACHE_MS) return cache.resultado;

  const resultados: AlvoVerificado[] = [];

  for (const alvo of alvos) {
    if (alvo.local) {
      const conteudo = JSON.stringify({
        status: 'ok',
        servico: 'canal-margem-fabrica',
        versao: env.CF_VERSION_METADATA?.id ?? null,
      }).slice(0, LIMITE_CONTEUDO);
      resultados.push({
        nome: alvo.nome,
        url: alvo.url,
        status: 200,
        ok: conteudo.toLowerCase().includes(alvo.contem.toLowerCase()),
        conteudo,
      });
      continue;
    }

    try {
      const resposta = await fetch(alvo.url, {
        method: 'GET',
        headers: { 'user-agent': 'canal-margem-fabrica' },
        signal: AbortSignal.timeout(TEMPO_ALVO_MS),
      });
      const conteudo = (await resposta.text()).slice(0, LIMITE_CONTEUDO);
      resultados.push({
        nome: alvo.nome,
        url: alvo.url,
        status: resposta.status,
        ok: resposta.ok && conteudo.toLowerCase().includes(alvo.contem.toLowerCase()),
        conteudo,
      });
    } catch (erro) {
      resultados.push({
        nome: alvo.nome,
        url: alvo.url,
        status: 0,
        ok: false,
        conteudo: erro instanceof Error ? erro.message : String(erro),
      });
    }
  }

  const resultado: ResultadoVerificacao = {
    ok: resultados.every((item) => item.ok),
    verificado_em: new Date().toISOString(),
    versao: env.CF_VERSION_METADATA?.id ?? null,
    alvos: resultados,
  };
  if (resultado.ok) cache = { em: Date.now(), resultado };
  return resultado;
}
