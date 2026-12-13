import type { Env } from './env';
import type { ExecutorModelo } from './model';
import { log } from './observability';

/**
 * Harness de avaliação da fábrica.
 *
 * Cada caso fixa um prompt, um parser e o resultado esperado. A suíte roda com
 * o executor real (ou falso, em teste), registra o resultado por agente no D1
 * e alimenta o gate de promoção: agente só é promovido com eval aprovada e
 * recente.
 */

export interface CasoEval {
  id: string;
  agente: string;
  descricao: string;
  montarPrompt: () => string;
  interpretar: (texto: string) => unknown;
  esperado: (resultado: unknown) => boolean;
  motivo: (resultado: unknown) => string;
}

export interface ResultadoCaso {
  id: string;
  agente: string;
  ok: boolean;
  motivo: string;
  tokens: number;
}

export interface ResultadoSuite {
  aprovado: boolean;
  executado_em: string;
  casos: ResultadoCaso[];
}

export const VALIDADE_EVAL_MS = 30 * 24 * 60 * 60 * 1000;

export async function executarEvals(
  executor: ExecutorModelo,
  casos: CasoEval[],
): Promise<ResultadoSuite> {
  const resultados: ResultadoCaso[] = [];

  for (const caso of casos) {
    const modelo = await executor.executar(caso.montarPrompt());
    const interpretado = caso.interpretar(modelo.texto);
    const ok = interpretado !== null && caso.esperado(interpretado);
    resultados.push({
      id: caso.id,
      agente: caso.agente,
      ok,
      motivo: ok ? 'ok' : caso.motivo(interpretado),
      tokens: modelo.tokens,
    });
  }

  return {
    aprovado: resultados.every((resultado) => resultado.ok),
    executado_em: new Date().toISOString(),
    casos: resultados,
  };
}

/** Grava uma linha por agente; o gate lê a última. */
export async function registrarEvals(env: Env, suite: ResultadoSuite): Promise<void> {
  const agentes = [...new Set(suite.casos.map((caso) => caso.agente))];

  for (const agente of agentes) {
    const doAgente = suite.casos.filter((caso) => caso.agente === agente);
    const falhas = doAgente.filter((caso) => !caso.ok);
    await env.DB.prepare(
      `INSERT INTO eval_runs (agent, aprovado, total, falhas, detail, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        agente,
        falhas.length === 0 ? 1 : 0,
        doAgente.length,
        falhas.length,
        JSON.stringify(falhas),
        suite.executado_em,
      )
      .run();
  }
}

/** Gate de promoção: exige a última eval do agente aprovada e dentro da validade. */
export async function podePromover(
  env: Env,
  agente: string,
  agora = Date.now(),
): Promise<{ ok: boolean; motivo: string }> {
  const linha = await env.DB.prepare(
    'SELECT aprovado, created_at FROM eval_runs WHERE agent = ? ORDER BY id DESC LIMIT 1',
  )
    .bind(agente)
    .first<{ aprovado: number; created_at: string }>();

  if (!linha) return { ok: false, motivo: 'sem eval registrada' };
  if (!linha.aprovado) return { ok: false, motivo: 'última eval reprovou' };
  if (!(agora - Date.parse(linha.created_at) <= VALIDADE_EVAL_MS)) {
    return { ok: false, motivo: 'eval vencida' };
  }
  return { ok: true, motivo: 'eval aprovada e recente' };
}

export async function executarERegistrar(
  env: Env,
  executor: ExecutorModelo,
  casos: CasoEval[],
): Promise<ResultadoSuite> {
  const suite = await executarEvals(executor, casos);
  await registrarEvals(env, suite);
  log({
    event: 'evals.concluidas',
    aprovado: suite.aprovado,
    casos: suite.casos.length,
    falhas: suite.casos.filter((caso) => !caso.ok).length,
  });
  return suite;
}
