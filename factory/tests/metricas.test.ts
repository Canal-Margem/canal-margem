import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../src/env';
import {
  coletarMetricas,
  enviarDigest,
  executarDigest,
  type Metricas,
  montarDigest,
} from '../src/metricas';

afterEach(() => vi.unstubAllGlobals());

function bancoPorSql(
  respostas: Array<{ contem: string; resultados?: unknown[]; primeiro?: unknown }>,
) {
  const banco = {
    prepare(sql: string) {
      const alvo = respostas.find((resposta) => sql.includes(resposta.contem));
      const stmt = {
        bind() {
          return stmt;
        },
        async all() {
          return { success: true, meta: {}, results: alvo?.resultados ?? [] };
        },
        async first() {
          return alvo?.primeiro ?? null;
        },
        async run() {
          return { success: true, meta: { changes: 1 }, results: [] };
        },
      };
      return stmt;
    },
  };
  return banco as unknown as D1Database;
}

const metricas: Metricas = {
  desde: '2026-12-06T00:00:00.000Z',
  runs: [
    { chave: 'review', estado: 'done', total: 8 },
    { chave: 'review', estado: 'failed', total: 2 },
    { chave: 'qa', estado: 'done', total: 3 },
  ],
  jobs: [{ chave: 'jobs', estado: 'done', total: 10 }],
  decisoes: [{ chave: 'aprovar', estado: 'decidido', total: 1 }],
  consumo: { tokens: 1234, custo: 0.0123 },
  cota: { status: 'ok', rolling_percent: 12, weekly_percent: 30, monthly_percent: 40 },
};

describe('métricas e digest', () => {
  it('monta o digest com runs, jobs, decisões e cota', () => {
    const texto = montarDigest(metricas);

    expect(texto).toContain('review: done 8, failed 2');
    expect(texto).toContain('qa: done 3');
    expect(texto).toContain('jobs: done 10');
    expect(texto).toContain('aprovar: decidido 1');
    expect(texto).toContain('1234 tokens');
    expect(texto).toContain('US$ 0.0123');
    expect(texto).toContain('5h 12%');
  });

  it('coleta as métricas do D1', async () => {
    const banco = bancoPorSql([
      { contem: 'FROM runs', resultados: [{ chave: 'review', estado: 'done', total: 1 }] },
      { contem: 'FROM jobs', resultados: [{ chave: 'jobs', estado: 'done', total: 2 }] },
      { contem: 'FROM approvals', resultados: [] },
      {
        contem: 'FROM usage_snapshots',
        primeiro: { status: 'ok', rolling_percent: 1, weekly_percent: 2, monthly_percent: 3 },
      },
    ]);

    const resultado = await coletarMetricas({ DB: banco } as unknown as Env);
    expect(resultado.runs).toHaveLength(1);
    expect(resultado.cota?.status).toBe('ok');
  });

  it('envia o digest ao Discord e não falha sem webhook', async () => {
    const fetchFalso = vi.fn(
      async (_url: string | URL | Request) => new Response(null, { status: 204 }),
    );
    vi.stubGlobal('fetch', fetchFalso);

    expect(
      await enviarDigest(
        { DISCORD_WEBHOOK_PAINEL: 'https://discord.test/hook' } as unknown as Env,
        'oi',
      ),
    ).toBe(true);
    expect(fetchFalso).toHaveBeenCalledTimes(1);

    expect(await enviarDigest({} as unknown as Env, 'oi')).toBe(false);
    expect(fetchFalso).toHaveBeenCalledTimes(1);

    expect(
      await enviarDigest(
        {
          DISCORD_WEBHOOK_PAINEL: '',
          DISCORD_WEBHOOK_FEED: 'https://discord.test/feed',
        } as unknown as Env,
        'oi',
      ),
    ).toBe(true);
    expect(String(fetchFalso.mock.calls[1]?.[0])).toBe('https://discord.test/feed');
  });

  it('executa o digest completo', async () => {
    const banco = bancoPorSql([
      { contem: 'FROM runs', resultados: [] },
      { contem: 'FROM jobs', resultados: [] },
      { contem: 'FROM approvals', resultados: [] },
      { contem: 'FROM usage_snapshots', primeiro: null },
    ]);
    const fetchFalso = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchFalso);

    const texto = await executarDigest({
      DB: banco,
      DISCORD_WEBHOOK_FEED: 'https://discord.test/feed',
    } as unknown as Env);

    expect(texto).toContain('Digest da fábrica');
    expect(fetchFalso).toHaveBeenCalledTimes(1);
  });
});
