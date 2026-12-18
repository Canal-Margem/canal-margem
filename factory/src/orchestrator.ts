import { fabricaPausada } from './controls';
import type { Env } from './env';
import { auditar, log } from './observability';

export interface EntradaDespacho {
  repo: string;
  pullRequest: number;
  sha: string;
  issue?: number;
  stage?: string;
  prompt?: string;
  budgetMinutes?: number;
  budgetTokens?: number;
  budgetCost?: number;
  failUntilAttempt?: number;
  fontes?: string[];
  rodada?: number;
  seguranca?: boolean;
  motivoSeguranca?: string;
}

export interface ResultadoDespacho {
  aceito: boolean;
  id: string;
  motivo?: string;
  resposta?: unknown;
}

export function idDaTarefa(entrada: {
  repo: string;
  pullRequest: number;
  sha: string;
  issue?: number;
  stage?: string;
}): string {
  // Issues usam o estágio no id: o Planejador aplica a label que dispara o
  // Implementador enquanto ainda está rodando, e cada estágio tem seu DO.
  const alvo = entrada.issue
    ? `issue-${entrada.issue}-${entrada.stage ?? 'implement'}`
    : String(entrada.pullRequest);
  return `${entrada.repo}#${alvo}@${entrada.sha}`;
}

/**
 * Orquestrador determinístico: decide se a tarefa pode rodar e a entrega ao
 * Durable Object dono dela. Não interpreta conteúdo nem chama modelo.
 */
export async function despacharTarefa(
  env: Env,
  entrada: EntradaDespacho,
  opcoes: { duravel?: boolean } = {},
): Promise<ResultadoDespacho> {
  const id = idDaTarefa(entrada);

  if (await fabricaPausada(env)) {
    await auditar(env, {
      actor: 'orquestrador',
      action: 'task.retida',
      target: id,
      detail: 'kill_switch',
    });
    log({ event: 'task.retida', task: id, motivo: 'kill_switch' });
    return { aceito: false, id, motivo: 'kill_switch' };
  }

  const stub = env.JOBS.get(env.JOBS.idFromName(id));
  // `duravel` agenda a etapa no alarme do DO; o chamador pode desconectar.
  const resposta = await stub.fetch(`https://job${opcoes.duravel ? '/enqueue' : '/task'}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...entrada, id }),
  });

  const dados = (await resposta.json().catch(() => null)) as unknown;

  if (!resposta.ok) {
    await auditar(env, {
      actor: 'orquestrador',
      action: 'task.recusada',
      target: id,
      detail: JSON.stringify({ status: resposta.status, dados }),
    });
    log({ event: 'task.recusada', level: 'warn', task: id, status: resposta.status });
    return { aceito: false, id, motivo: `do_${resposta.status}`, resposta: dados };
  }

  await auditar(env, { actor: 'orquestrador', action: 'task.executada', target: id });
  return { aceito: true, id, resposta: dados };
}
