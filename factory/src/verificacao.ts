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

export const ALVOS: ReadonlyArray<{ nome: string; url: string; contem: string }> = [
  {
    nome: 'fabrica',
    url: 'https://fabrica.canalmargem.com.br/health',
    contem: '"status":"ok"',
  },
  { nome: 'site', url: 'https://canalmargem.com.br/', contem: '<html' },
];

export async function verificarAlvos(
  env: Env,
  alvos: ReadonlyArray<{ nome: string; url: string; contem: string }> = ALVOS,
): Promise<ResultadoVerificacao> {
  const resultados: AlvoVerificado[] = [];

  for (const alvo of alvos) {
    try {
      const resposta = await fetch(alvo.url, {
        method: 'GET',
        headers: { 'user-agent': 'canal-margem-fabrica' },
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

  return {
    ok: resultados.every((item) => item.ok),
    verificado_em: new Date().toISOString(),
    versao: env.CF_VERSION_METADATA?.id ?? null,
    alvos: resultados,
  };
}
