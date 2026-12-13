import type { Env } from './env';
import { log } from './observability';

/**
 * Métricas e digest da fábrica.
 *
 * Lê o D1 (runs por estágio/estado, jobs, decisões humanas e a última cota) e
 * monta um resumo curto para o Discord. Tokens e custo do modelo ainda não são
 * persistidos no D1; o digest mostra o que existe hoje.
 */

const JANELA_DIAS = 7;

export interface MetricaContagem {
  chave: string;
  estado: string;
  total: number;
}

export interface Metricas {
  desde: string;
  runs: MetricaContagem[];
  jobs: MetricaContagem[];
  decisoes: MetricaContagem[];
  consumo: { tokens: number; custo: number } | null;
  cota: {
    status: string;
    rolling_percent: number | null;
    weekly_percent: number | null;
    monthly_percent: number | null;
  } | null;
}

export async function coletarMetricas(env: Env): Promise<Metricas> {
  const desde = new Date(Date.now() - JANELA_DIAS * 24 * 60 * 60 * 1000).toISOString();

  const runs = await env.DB.prepare(
    'SELECT stage AS chave, state AS estado, COUNT(*) AS total FROM runs WHERE started_at >= ? GROUP BY stage, state ORDER BY stage, state',
  )
    .bind(desde)
    .all<MetricaContagem>();

  const jobs = await env.DB.prepare(
    'SELECT "jobs" AS chave, state AS estado, COUNT(*) AS total FROM jobs WHERE updated_at >= ? GROUP BY state ORDER BY state',
  )
    .bind(desde)
    .all<MetricaContagem>();

  const decisoes = await env.DB.prepare(
    'SELECT action AS chave, "decidido" AS estado, COUNT(*) AS total FROM approvals WHERE created_at >= ? GROUP BY action ORDER BY action',
  )
    .bind(desde)
    .all<MetricaContagem>();

  const cota = await env.DB.prepare(
    'SELECT status, rolling_percent, weekly_percent, monthly_percent FROM usage_snapshots ORDER BY id DESC LIMIT 1',
  ).first<Metricas['cota']>();

  const consumo = await env.DB.prepare(
    'SELECT COALESCE(SUM(tokens), 0) AS tokens, COALESCE(SUM(cost), 0) AS custo FROM runs WHERE started_at >= ?',
  )
    .bind(desde)
    .first<{ tokens: number; custo: number }>();

  return {
    desde,
    runs: runs.results,
    jobs: jobs.results,
    decisoes: decisoes.results,
    consumo: consumo ?? null,
    cota: cota ?? null,
  };
}

function pct(valor: number | null | undefined): string {
  return typeof valor === 'number' ? `${Math.round(valor)}%` : '—';
}

function linhas(itens: MetricaContagem[]): string {
  if (itens.length === 0) return '—';
  const porChave = new Map<string, string[]>();
  for (const item of itens) {
    const lista = porChave.get(item.chave) ?? [];
    lista.push(`${item.estado} ${item.total}`);
    porChave.set(item.chave, lista);
  }
  return [...porChave.entries()]
    .map(([chave, estados]) => `${chave}: ${estados.join(', ')}`)
    .join(' · ');
}

export function montarDigest(metricas: Metricas): string {
  const cota = metricas.cota
    ? `cota ${metricas.cota.status} — 5h ${pct(metricas.cota.rolling_percent)}, semana ${pct(metricas.cota.weekly_percent)}, mês ${pct(metricas.cota.monthly_percent)}`
    : 'cota ainda não registrada';
  const consumo = metricas.consumo
    ? `${metricas.consumo.tokens} tokens · US$ ${metricas.consumo.custo.toFixed(4)}`
    : 'sem registro';

  return [
    `📊 **Digest da fábrica** (últimos ${JANELA_DIAS} dias)`,
    `**Runs:** ${linhas(metricas.runs)}`,
    `**Jobs:** ${linhas(metricas.jobs)}`,
    `**Decisões:** ${linhas(metricas.decisoes)}`,
    `**Consumo:** ${consumo}`,
    `**Cota:** ${cota}`,
  ].join('\n');
}

export async function enviarDigest(env: Env, texto: string): Promise<boolean> {
  const url = env.DISCORD_WEBHOOK_PAINEL || env.DISCORD_WEBHOOK_FEED;
  if (!url) {
    log({ event: 'digest.sem_webhook' });
    return false;
  }

  const resposta = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ content: texto.slice(0, 1900), allowed_mentions: { parse: [] } }),
  });
  if (!resposta.ok) throw new Error(`discord respondeu ${resposta.status}`);
  return true;
}

export async function executarDigest(env: Env): Promise<string> {
  const metricas = await coletarMetricas(env);
  const texto = montarDigest(metricas);
  await enviarDigest(env, texto);
  return texto;
}
