import { afterEach, describe, expect, it, vi } from 'vitest';
import { gerirEntrega } from '../src/entrega';
import type { Env } from '../src/env';
import { bancoFalso } from './helpers/fakes';

afterEach(() => vi.unstubAllGlobals());

const env = {
  GITHUB_TOKEN: 'ghp_x',
  DB: bancoFalso({ controles: new Map([['auto_merge_nativo', 'on']]) }).banco,
} as unknown as Env;

interface Chamada {
  metodo: string;
  url: string;
  corpo?: string;
}

function json(dados: unknown, status = 200): Response {
  return new Response(JSON.stringify(dados), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

interface OpcoesMock {
  enableErro?: string;
  enableErroUmaVez?: string;
  cancelErro?: string;
  prDepois?: Record<string, unknown>;
  prFinal?: Record<string, unknown>;
  falhaNaLeitura?: number;
  gateExistente?: boolean;
}

function mockFetch(
  pr: Record<string, unknown>,
  checks: Array<Record<string, unknown>>,
  opcoes: OpcoesMock = {},
): Chamada[] {
  const chamadas: Chamada[] = [];
  let leiturasDoPr = 0;
  let tentativasEnable = 0;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const texto = String(url);
      chamadas.push({
        metodo: init?.method ?? 'GET',
        url: texto,
        corpo: init?.body ? String(init.body) : undefined,
      });
      if (texto.endsWith('/graphql')) {
        const corpo = JSON.parse(String(init?.body ?? '{}')) as { query?: string };
        if (corpo.query?.includes('disablePullRequestAutoMerge')) {
          if (opcoes.cancelErro) return json({ errors: [{ message: opcoes.cancelErro }] });
          return json({ data: { disablePullRequestAutoMerge: { pullRequest: { number: 7 } } } });
        }
        if (opcoes.enableErro) return json({ errors: [{ message: opcoes.enableErro }] });
        tentativasEnable += 1;
        if (opcoes.enableErroUmaVez && tentativasEnable === 1) {
          return json({ errors: [{ message: opcoes.enableErroUmaVez }] });
        }
        return json({
          data: {
            enablePullRequestAutoMerge: {
              pullRequest: { number: 7, autoMergeRequest: { enabledAt: 'agora' } },
            },
          },
        });
      }
      if (texto.endsWith('/pulls/7/merge')) return json({ merged: true, message: 'ok' });
      if (texto.includes('/pulls/7')) {
        leiturasDoPr += 1;
        if (opcoes.falhaNaLeitura === leiturasDoPr) throw new TypeError('fetch failed');
        if (opcoes.prFinal && leiturasDoPr >= 4) return json(opcoes.prFinal);
        return json(leiturasDoPr === 1 || !opcoes.prDepois ? pr : opcoes.prDepois);
      }
      if (texto.includes('/check-runs?check_name=agent/delivery')) {
        return json({
          check_runs: opcoes.gateExistente ? [{ id: 9, name: 'agent/delivery' }] : [],
        });
      }
      if (texto.includes('/check-runs') && init?.method === 'POST') return json({ id: 5 }, 201);
      if (texto.includes('/check-runs') && init?.method === 'PATCH') return json({ id: 9 });
      if (texto.includes('/check-runs')) return json({ check_runs: checks });
      if (texto.includes('/comments') && (!init?.method || init.method === 'GET')) return json([]);
      if (texto.includes('/comments')) return json({ id: 1 }, 201);
      return json({ erro: 'rota não mockada' }, 404);
    }),
  );
  return chamadas;
}

function mutationGraphql(chamadas: Chamada[], trecho: string): boolean {
  return chamadas.some(
    (chamada) => chamada.url.endsWith('/graphql') && (chamada.corpo ?? '').includes(trecho),
  );
}

const prAberto = (labels: string[], extra: Record<string, unknown> = {}) => ({
  node_id: 'PR_node_7',
  state: 'open',
  merged: false,
  mergeable: true,
  labels: labels.map((name) => ({ name })),
  head: { sha: 'sha1' },
  ...extra,
});

describe('gestor de entrega', () => {
  it('habilita auto-merge de risk:low com checks verdes', async () => {
    const chamadas = mockFetch(prAberto(['risk:low']), [
      { name: 'CI', status: 'completed', conclusion: 'success' },
      { name: 'agent/review', status: 'completed', conclusion: 'success' },
      { name: 'agent/editorial', status: 'completed', conclusion: 'success' },
    ]);

    const resultado = await gerirEntrega(env, {
      repo: 'Canal-Margem/canal-margem',
      pullRequest: 7,
      sha: 'sha1',
    });

    expect(resultado.decisao).toBe('auto_merge_habilitado');
    expect(mutationGraphql(chamadas, 'enablePullRequestAutoMerge')).toBe(true);
    const gate = chamadas.find(
      (chamada) => chamada.metodo === 'POST' && chamada.url.endsWith('/check-runs'),
    );
    expect(JSON.parse(gate?.corpo ?? '{}')).toMatchObject({
      name: 'agent/delivery',
      conclusion: 'success',
    });
    // O gate só pode aprovar depois que o auto-merge foi habilitado.
    const indiceEnable = chamadas.findIndex(
      (chamada) =>
        chamada.url.endsWith('/graphql') &&
        (chamada.corpo ?? '').includes('enablePullRequestAutoMerge'),
    );
    const indiceGate = chamadas.findIndex(
      (chamada) => chamada.metodo === 'POST' && chamada.url.endsWith('/check-runs'),
    );
    expect(indiceEnable).toBeGreaterThanOrEqual(0);
    expect(indiceGate).toBeGreaterThan(indiceEnable);
  });

  it('não mergeia risk:high e comenta o motivo', async () => {
    const chamadas = mockFetch(prAberto(['risk:high']), [
      { name: 'CI', status: 'completed', conclusion: 'success' },
      { name: 'agent/review', status: 'completed', conclusion: 'success' },
      { name: 'agent/editorial', status: 'completed', conclusion: 'success' },
    ]);

    const resultado = await gerirEntrega(env, {
      repo: 'Canal-Margem/canal-margem',
      pullRequest: 7,
      sha: 'sha1',
    });

    expect(resultado.decisao).toBe('aguardar_humano');
    expect(mutationGraphql(chamadas, 'enablePullRequestAutoMerge')).toBe(false);
    expect(
      chamadas.some((chamada) => chamada.metodo === 'POST' && chamada.url.includes('/comments')),
    ).toBe(true);
  });

  it('escala quando um check falha', async () => {
    mockFetch(prAberto(['risk:low']), [{ name: 'CI', status: 'completed', conclusion: 'failure' }]);

    const resultado = await gerirEntrega(env, {
      repo: 'Canal-Margem/canal-margem',
      pullRequest: 7,
      sha: 'sha1',
    });

    expect(resultado.decisao).toBe('aguardar_humano');
    expect(resultado.motivo).toContain('CI');
  });

  it('habilita auto-merge de risk:high no modo 2', async () => {
    const envModo = {
      GITHUB_TOKEN: 'ghp_x',
      DB: bancoFalso({
        controles: new Map([
          ['modo_autonomia', '2'],
          ['auto_merge_nativo', 'on'],
        ]),
      }).banco,
    } as unknown as Env;
    const chamadas = mockFetch(prAberto(['risk:high']), [
      { name: 'CI', status: 'completed', conclusion: 'success' },
      { name: 'agent/review', status: 'completed', conclusion: 'success' },
      { name: 'agent/editorial', status: 'completed', conclusion: 'success' },
    ]);

    const resultado = await gerirEntrega(envModo, {
      repo: 'Canal-Margem/canal-margem',
      pullRequest: 7,
      sha: 'sha1',
    });

    expect(resultado.decisao).toBe('auto_merge_habilitado');
    expect(mutationGraphql(chamadas, 'enablePullRequestAutoMerge')).toBe(true);
    const gate = chamadas.find(
      (chamada) => chamada.metodo === 'POST' && chamada.url.endsWith('/check-runs'),
    );
    expect(JSON.parse(gate?.corpo ?? '{}')).toMatchObject({
      name: 'agent/delivery',
      conclusion: 'success',
    });
    // O gate só pode aprovar depois que o auto-merge foi habilitado.
    const indiceEnable = chamadas.findIndex(
      (chamada) =>
        chamada.url.endsWith('/graphql') &&
        (chamada.corpo ?? '').includes('enablePullRequestAutoMerge'),
    );
    const indiceGate = chamadas.findIndex(
      (chamada) => chamada.metodo === 'POST' && chamada.url.endsWith('/check-runs'),
    );
    expect(indiceEnable).toBeGreaterThanOrEqual(0);
    expect(indiceGate).toBeGreaterThan(indiceEnable);
  });

  it('espera quando há check pendente', async () => {
    mockFetch(prAberto(['risk:low']), [{ name: 'CI', status: 'in_progress', conclusion: null }]);

    const resultado = await gerirEntrega(env, {
      repo: 'Canal-Margem/canal-margem',
      pullRequest: 7,
      sha: 'sha1',
    });

    expect(resultado.decisao).toBe('aguardar_ci');
  });

  it('é idempotente quando o PR já foi mergeado', async () => {
    mockFetch(prAberto(['risk:low'], { merged: true, state: 'closed' }), []);

    const resultado = await gerirEntrega(env, {
      repo: 'Canal-Margem/canal-margem',
      pullRequest: 7,
      sha: 'sha1',
    });

    expect(resultado.decisao).toBe('ja_mergeado');
  });

  it('não habilita quando o head muda durante a avaliação', async () => {
    const chamadas = mockFetch(
      prAberto(['risk:low']),
      [
        { name: 'CI', status: 'completed', conclusion: 'success' },
        { name: 'agent/review', status: 'completed', conclusion: 'success' },
        { name: 'agent/editorial', status: 'completed', conclusion: 'success' },
      ],
      { prDepois: prAberto(['risk:low'], { head: { sha: 'sha2' } }) },
    );

    const resultado = await gerirEntrega(env, {
      repo: 'Canal-Margem/canal-margem',
      pullRequest: 7,
      sha: 'sha1',
    });

    expect(resultado.decisao).toBe('aguardar_ci');
    expect(resultado.motivo).toContain('mudou');
    expect(mutationGraphql(chamadas, 'enablePullRequestAutoMerge')).toBe(false);
  });

  it('não aprova o gate quando hold aparece depois da habilitação', async () => {
    const chamadas = mockFetch(
      prAberto(['risk:low']),
      [
        { name: 'CI', status: 'completed', conclusion: 'success' },
        { name: 'agent/review', status: 'completed', conclusion: 'success' },
        { name: 'agent/editorial', status: 'completed', conclusion: 'success' },
      ],
      { prDepois: prAberto(['risk:low', 'hold'], { head: { sha: 'sha1' } }) },
    );

    const resultado = await gerirEntrega(env, {
      repo: 'Canal-Margem/canal-margem',
      pullRequest: 7,
      sha: 'sha1',
    });

    expect(resultado.decisao).toBe('aguardar_humano');
    expect(resultado.motivo).toContain('hold');
    expect(mutationGraphql(chamadas, 'disablePullRequestAutoMerge')).toBe(true);
    const gates = chamadas.filter(
      (chamada) => chamada.url.endsWith('/check-runs') && chamada.metodo !== 'GET',
    );
    expect(gates.every((gate) => JSON.parse(gate.corpo ?? '{}').conclusion === 'failure')).toBe(
      true,
    );
  });

  it('reprova o gate quando hold aparece depois de publicar success', async () => {
    const chamadas = mockFetch(
      prAberto(['risk:low']),
      [
        { name: 'CI', status: 'completed', conclusion: 'success' },
        { name: 'agent/review', status: 'completed', conclusion: 'success' },
        { name: 'agent/editorial', status: 'completed', conclusion: 'success' },
      ],
      { prFinal: prAberto(['risk:low', 'hold']) },
    );

    const resultado = await gerirEntrega(env, {
      repo: 'Canal-Margem/canal-margem',
      pullRequest: 7,
      sha: 'sha1',
    });

    expect(resultado.decisao).toBe('aguardar_humano');
    expect(resultado.motivo).toContain('hold');
    expect(mutationGraphql(chamadas, 'disablePullRequestAutoMerge')).toBe(true);
    const gates = chamadas.filter(
      (chamada) => chamada.url.endsWith('/check-runs') && chamada.metodo !== 'GET',
    );
    const conclusoes = gates.map((gate) => JSON.parse(gate.corpo ?? '{}').conclusion);
    expect(conclusoes.at(-1)).toBe('failure');
  });

  it('cancela auto-merge mesmo com o controle desligado (rollback)', async () => {
    const envDireto = { GITHUB_TOKEN: 'ghp_x', DB: bancoFalso().banco } as unknown as Env;
    const chamadas = mockFetch(prAberto(['risk:low', 'hold']), [
      { name: 'CI', status: 'completed', conclusion: 'success' },
      { name: 'agent/review', status: 'completed', conclusion: 'success' },
    ]);

    const resultado = await gerirEntrega(envDireto, {
      repo: 'Canal-Margem/canal-margem',
      pullRequest: 7,
      sha: 'sha1',
    });

    expect(resultado.decisao).toBe('aguardar_humano');
    expect(mutationGraphql(chamadas, 'disablePullRequestAutoMerge')).toBe(true);
  });

  it('não cancela auto-merge de SHA novo em falha ambígua de tarefa antiga', async () => {
    const chamadas = mockFetch(
      prAberto(['risk:low']),
      [
        { name: 'CI', status: 'completed', conclusion: 'success' },
        { name: 'agent/review', status: 'completed', conclusion: 'success' },
        { name: 'agent/editorial', status: 'completed', conclusion: 'success' },
      ],
      {
        falhaNaLeitura: 3,
        prFinal: prAberto(['risk:low'], { head: { sha: 'sha2' } }),
      },
    );

    const resultado = await gerirEntrega(env, {
      repo: 'Canal-Margem/canal-margem',
      pullRequest: 7,
      sha: 'sha1',
    });

    expect(resultado.decisao).toBe('aguardar_ci');
    expect(mutationGraphql(chamadas, 'disablePullRequestAutoMerge')).toBe(false);
    const gates = chamadas.filter(
      (chamada) => chamada.url.endsWith('/check-runs') && chamada.metodo !== 'GET',
    );
    expect(gates.some((gate) => JSON.parse(gate.corpo ?? '{}').conclusion === 'failure')).toBe(
      true,
    );
  });

  it('trata erro de rede ao reler o PR antes de habilitar', async () => {
    const chamadas = mockFetch(
      prAberto(['risk:low']),
      [
        { name: 'CI', status: 'completed', conclusion: 'success' },
        { name: 'agent/review', status: 'completed', conclusion: 'success' },
        { name: 'agent/editorial', status: 'completed', conclusion: 'success' },
      ],
      { falhaNaLeitura: 2 },
    );

    const resultado = await gerirEntrega(env, {
      repo: 'Canal-Margem/canal-margem',
      pullRequest: 7,
      sha: 'sha1',
    });

    expect(resultado.decisao).toBe('aguardar_ci');
    const gates = chamadas.filter(
      (chamada) => chamada.url.endsWith('/check-runs') && chamada.metodo !== 'GET',
    );
    expect(gates.some((gate) => JSON.parse(gate.corpo ?? '{}').conclusion === 'failure')).toBe(
      true,
    );
  });

  it('cancela e reprova quando a releitura após habilitar falha', async () => {
    const chamadas = mockFetch(
      prAberto(['risk:low']),
      [
        { name: 'CI', status: 'completed', conclusion: 'success' },
        { name: 'agent/review', status: 'completed', conclusion: 'success' },
        { name: 'agent/editorial', status: 'completed', conclusion: 'success' },
      ],
      { falhaNaLeitura: 3 },
    );

    const resultado = await gerirEntrega(env, {
      repo: 'Canal-Margem/canal-margem',
      pullRequest: 7,
      sha: 'sha1',
    });

    expect(resultado.decisao).toBe('aguardar_ci');
    expect(mutationGraphql(chamadas, 'disablePullRequestAutoMerge')).toBe(true);
    const gates = chamadas.filter(
      (chamada) => chamada.url.endsWith('/check-runs') && chamada.metodo !== 'GET',
    );
    expect(gates.some((gate) => JSON.parse(gate.corpo ?? '{}').conclusion === 'failure')).toBe(
      true,
    );
  });

  it('bloqueia quando o GraphQL recusa o auto-merge', async () => {
    const chamadas = mockFetch(
      prAberto(['risk:low']),
      [
        { name: 'CI', status: 'completed', conclusion: 'success' },
        { name: 'agent/review', status: 'completed', conclusion: 'success' },
        { name: 'agent/editorial', status: 'completed', conclusion: 'success' },
      ],
      { enableErro: 'Pull request is not mergeable' },
    );

    const resultado = await gerirEntrega(env, {
      repo: 'Canal-Margem/canal-margem',
      pullRequest: 7,
      sha: 'sha1',
    });

    expect(resultado.decisao).toBe('bloqueado');
    const gate = chamadas.find(
      (chamada) => chamada.metodo === 'POST' && chamada.url.endsWith('/check-runs'),
    );
    expect(JSON.parse(gate?.corpo ?? '{}')).toMatchObject({ conclusion: 'failure' });
  });

  it('trata auto-merge já habilitado em SQUASH como idempotente', async () => {
    const chamadas = mockFetch(
      prAberto(['risk:low'], { auto_merge: { merge_method: 'squash' } }),
      [
        { name: 'CI', status: 'completed', conclusion: 'success' },
        { name: 'agent/review', status: 'completed', conclusion: 'success' },
        { name: 'agent/editorial', status: 'completed', conclusion: 'success' },
      ],
      { enableErro: 'Pull request is already in auto-merge' },
    );

    const resultado = await gerirEntrega(env, {
      repo: 'Canal-Margem/canal-margem',
      pullRequest: 7,
      sha: 'sha1',
    });

    expect(resultado.decisao).toBe('auto_merge_habilitado');
    expect(mutationGraphql(chamadas, 'disablePullRequestAutoMerge')).toBe(false);
  });

  it('cancela e rearma em SQUASH quando o auto-merge já está em outro método', async () => {
    const chamadas = mockFetch(
      prAberto(['risk:low'], { auto_merge: { merge_method: 'merge' } }),
      [
        { name: 'CI', status: 'completed', conclusion: 'success' },
        { name: 'agent/review', status: 'completed', conclusion: 'success' },
        { name: 'agent/editorial', status: 'completed', conclusion: 'success' },
      ],
      { enableErroUmaVez: 'Pull request is already in auto-merge' },
    );

    const resultado = await gerirEntrega(env, {
      repo: 'Canal-Margem/canal-margem',
      pullRequest: 7,
      sha: 'sha1',
    });

    expect(resultado.decisao).toBe('auto_merge_habilitado');
    expect(mutationGraphql(chamadas, 'disablePullRequestAutoMerge')).toBe(true);
    expect(
      chamadas.filter(
        (chamada) =>
          chamada.url.endsWith('/graphql') &&
          (chamada.corpo ?? '').includes('enablePullRequestAutoMerge'),
      ),
    ).toHaveLength(2);
  });

  it('não aprova o gate se não conseguir cancelar auto-merge em método errado', async () => {
    mockFetch(
      prAberto(['risk:low'], { auto_merge: { merge_method: 'merge' } }),
      [
        { name: 'CI', status: 'completed', conclusion: 'success' },
        { name: 'agent/review', status: 'completed', conclusion: 'success' },
        { name: 'agent/editorial', status: 'completed', conclusion: 'success' },
      ],
      { enableErro: 'Pull request is already in auto-merge', cancelErro: 'boom' },
    );

    const resultado = await gerirEntrega(env, {
      repo: 'Canal-Margem/canal-margem',
      pullRequest: 7,
      sha: 'sha1',
    });

    expect(resultado.decisao).toBe('bloqueado');
    expect(resultado.motivo).toContain('merge');
  });

  it('cancela o auto-merge quando há hold', async () => {
    const chamadas = mockFetch(prAberto(['risk:low', 'hold']), [
      { name: 'CI', status: 'completed', conclusion: 'success' },
      { name: 'agent/review', status: 'completed', conclusion: 'success' },
      { name: 'agent/editorial', status: 'completed', conclusion: 'success' },
    ]);

    const resultado = await gerirEntrega(env, {
      repo: 'Canal-Margem/canal-margem',
      pullRequest: 7,
      sha: 'sha1',
    });

    expect(resultado.decisao).toBe('aguardar_humano');
    expect(resultado.motivo).toBe('hold ativo');
    expect(mutationGraphql(chamadas, 'disablePullRequestAutoMerge')).toBe(true);
    const gate = chamadas.find(
      (chamada) => chamada.metodo === 'POST' && chamada.url.endsWith('/check-runs'),
    );
    expect(JSON.parse(gate?.corpo ?? '{}')).toMatchObject({ conclusion: 'failure' });
  });

  it('bloqueia quando não consegue cancelar o auto-merge no hold', async () => {
    mockFetch(prAberto(['risk:low', 'hold']), [], { cancelErro: 'boom' });

    const resultado = await gerirEntrega(env, {
      repo: 'Canal-Margem/canal-margem',
      pullRequest: 7,
      sha: 'sha1',
    });

    expect(resultado.decisao).toBe('bloqueado');
    expect(resultado.motivo).toContain('falha ao cancelar auto-merge');
  });

  it('reagenda quando o GraphQL está temporariamente indisponível', async () => {
    mockFetch(
      prAberto(['risk:low']),
      [
        { name: 'CI', status: 'completed', conclusion: 'success' },
        { name: 'agent/review', status: 'completed', conclusion: 'success' },
        { name: 'agent/editorial', status: 'completed', conclusion: 'success' },
      ],
      { enableErro: 'rate limit exceeded' },
    );

    const resultado = await gerirEntrega(env, {
      repo: 'Canal-Margem/canal-margem',
      pullRequest: 7,
      sha: 'sha1',
    });

    expect(resultado.decisao).toBe('aguardar_ci');
  });

  it('reagenda em falha de rede do fetch e em 429', async () => {
    for (const mensagem of ['fetch failed', 'graphql 429: too many requests']) {
      mockFetch(
        prAberto(['risk:low']),
        [
          { name: 'CI', status: 'completed', conclusion: 'success' },
          { name: 'agent/review', status: 'completed', conclusion: 'success' },
          { name: 'agent/editorial', status: 'completed', conclusion: 'success' },
        ],
        { enableErro: mensagem },
      );

      const resultado = await gerirEntrega(env, {
        repo: 'Canal-Margem/canal-margem',
        pullRequest: 7,
        sha: 'sha1',
      });

      expect(resultado.decisao).toBe('aguardar_ci');
      expect(resultado.motivo).toContain('temporariamente');
    }
  });

  it('não mergeia sem as revisões obrigatórias', async () => {
    const chamadas = mockFetch(prAberto(['risk:low']), [
      { name: 'CI', status: 'completed', conclusion: 'success' },
    ]);

    const resultado = await gerirEntrega(env, {
      repo: 'Canal-Margem/canal-margem',
      pullRequest: 7,
      sha: 'sha1',
    });

    expect(resultado.decisao).toBe('aguardar_humano');
    expect(resultado.motivo).toContain('agent/review');
    expect(mutationGraphql(chamadas, 'enablePullRequestAutoMerge')).toBe(false);
  });

  it('escala com labels de risco conflitantes', async () => {
    mockFetch(prAberto(['risk:low', 'risk:high']), [
      { name: 'CI', status: 'completed', conclusion: 'success' },
      { name: 'agent/review', status: 'completed', conclusion: 'success' },
      { name: 'agent/editorial', status: 'completed', conclusion: 'success' },
    ]);

    const resultado = await gerirEntrega(env, {
      repo: 'Canal-Margem/canal-margem',
      pullRequest: 7,
      sha: 'sha1',
    });

    expect(resultado.decisao).toBe('aguardar_humano');
    expect(resultado.motivo).toContain('conflitantes');
  });

  it('espera quando não consegue ler os checks', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request) => {
        const texto = String(url);
        if (texto.includes('/check-runs')) return json({ erro: 'falhou' }, 500);
        if (texto.includes('/pulls/7')) return json(prAberto(['risk:low']));
        return json({});
      }),
    );

    const resultado = await gerirEntrega(env, {
      repo: 'Canal-Margem/canal-margem',
      pullRequest: 7,
      sha: 'sha1',
    });

    expect(resultado.decisao).toBe('aguardar_ci');
    expect(resultado.motivo).toContain('checks');
  });

  it('atualiza o gate existente em vez de criar outro', async () => {
    const chamadas = mockFetch(
      prAberto(['risk:low']),
      [
        { name: 'CI', status: 'completed', conclusion: 'success' },
        { name: 'agent/review', status: 'completed', conclusion: 'success' },
        { name: 'agent/editorial', status: 'completed', conclusion: 'success' },
      ],
      { gateExistente: true },
    );

    const resultado = await gerirEntrega(env, {
      repo: 'Canal-Margem/canal-margem',
      pullRequest: 7,
      sha: 'sha1',
    });

    expect(resultado.decisao).toBe('auto_merge_habilitado');
    expect(
      chamadas.some(
        (chamada) => chamada.metodo === 'PATCH' && chamada.url.endsWith('/check-runs/9'),
      ),
    ).toBe(true);
  });

  it('dispensa o editorial quando o controle está desligado', async () => {
    const chamadas = mockFetch(prAberto(['risk:low']), [
      { name: 'CI', status: 'completed', conclusion: 'success' },
      { name: 'agent/review', status: 'completed', conclusion: 'success' },
    ]);

    const resultado = await gerirEntrega(env, {
      repo: 'Canal-Margem/canal-margem',
      pullRequest: 7,
      sha: 'sha1',
    });

    expect(resultado.decisao).toBe('auto_merge_habilitado');
    expect(mutationGraphql(chamadas, 'enablePullRequestAutoMerge')).toBe(true);
  });

  it('mantém o merge direto com SHA quando o auto-merge nativo está desligado', async () => {
    const envDireto = { GITHUB_TOKEN: 'ghp_x', DB: bancoFalso().banco } as unknown as Env;
    const chamadas = mockFetch(prAberto(['risk:low']), [
      { name: 'CI', status: 'completed', conclusion: 'success' },
      { name: 'agent/review', status: 'completed', conclusion: 'success' },
      { name: 'agent/editorial', status: 'completed', conclusion: 'success' },
    ]);

    const resultado = await gerirEntrega(envDireto, {
      repo: 'Canal-Margem/canal-margem',
      pullRequest: 7,
      sha: 'sha1',
    });

    expect(resultado.decisao).toBe('mergeado');
    const merge = chamadas.find((chamada) => chamada.url.endsWith('/pulls/7/merge'));
    expect(merge?.metodo).toBe('PUT');
    expect(merge?.corpo).toContain('"sha":"sha1"');
    // O gate é publicado antes do merge REST para funcionar com o ruleset.
    const gate = chamadas.find(
      (chamada) => chamada.metodo === 'POST' && chamada.url.endsWith('/check-runs'),
    );
    expect(JSON.parse(gate?.corpo ?? '{}')).toMatchObject({
      name: 'agent/delivery',
      conclusion: 'success',
    });
    const indiceGate = chamadas.findIndex(
      (chamada) => chamada.metodo === 'POST' && chamada.url.endsWith('/check-runs'),
    );
    const indiceMerge = chamadas.findIndex((chamada) => chamada.url.endsWith('/pulls/7/merge'));
    expect(indiceGate).toBeGreaterThanOrEqual(0);
    expect(indiceMerge).toBeGreaterThan(indiceGate);
  });

  it('publica gate failure quando o merge direto falha por rede', async () => {
    const envDireto = { GITHUB_TOKEN: 'ghp_x', DB: bancoFalso().banco } as unknown as Env;
    const chamadas: Chamada[] = [];
    let leituras = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        const texto = String(url);
        const corpo = init?.body ? String(init.body) : undefined;
        chamadas.push({ metodo: init?.method ?? 'GET', url: texto, corpo });
        if (texto.includes('/check-runs?check_name=agent/delivery')) {
          return json({ check_runs: [] });
        }
        if (texto.includes('/check-runs') && init?.method === 'POST') return json({ id: 5 }, 201);
        if (texto.includes('/check-runs')) {
          return json({
            check_runs: [
              { name: 'CI', status: 'completed', conclusion: 'success' },
              { name: 'agent/review', status: 'completed', conclusion: 'success' },
            ],
          });
        }
        if (texto.includes('/pulls/7/merge')) throw new TypeError('fetch failed');
        if (texto.includes('/pulls/7')) {
          leituras += 1;
          return json({
            node_id: 'PR_node_7',
            state: 'open',
            merged: false,
            mergeable: true,
            labels: [{ name: 'risk:low' }],
            head: { sha: 'sha1' },
          });
        }
        return json([]);
      }),
    );

    const resultado = await gerirEntrega(envDireto, {
      repo: 'Canal-Margem/canal-margem',
      pullRequest: 7,
      sha: 'sha1',
    });

    expect(resultado.decisao).toBe('aguardar_ci');
    expect(leituras).toBeGreaterThan(0);
    const gates = chamadas.filter(
      (chamada) => chamada.metodo === 'POST' && chamada.url.endsWith('/check-runs'),
    );
    expect(gates.some((gate) => JSON.parse(gate.corpo ?? '{}').conclusion === 'failure')).toBe(
      true,
    );
  });

  it('não cancela auto-merge de outro SHA em tarefa antiga', async () => {
    const chamadas = mockFetch(
      prAberto(['risk:low', 'hold']),
      [
        { name: 'CI', status: 'completed', conclusion: 'success' },
        { name: 'agent/review', status: 'completed', conclusion: 'success' },
        { name: 'agent/editorial', status: 'completed', conclusion: 'success' },
      ],
      { prDepois: prAberto(['risk:low', 'hold'], { head: { sha: 'sha2' } }) },
    );

    const resultado = await gerirEntrega(env, {
      repo: 'Canal-Margem/canal-margem',
      pullRequest: 7,
      sha: 'sha1',
    });

    // O SHA avaliado na primeira leitura é sha1; antes do encerrar o head já
    // mudou para sha2, então a tarefa antiga não pode cancelar o auto-merge.
    expect(resultado.decisao).toBe('aguardar_humano');
    expect(mutationGraphql(chamadas, 'disablePullRequestAutoMerge')).toBe(false);
  });

  it('escala PR atrás da main sem armar auto-merge', async () => {
    const chamadas = mockFetch(prAberto(['risk:low'], { mergeable_state: 'behind' }), [
      { name: 'CI', status: 'completed', conclusion: 'success' },
      { name: 'agent/review', status: 'completed', conclusion: 'success' },
      { name: 'agent/editorial', status: 'completed', conclusion: 'success' },
    ]);

    const resultado = await gerirEntrega(env, {
      repo: 'Canal-Margem/canal-margem',
      pullRequest: 7,
      sha: 'sha1',
    });

    expect(resultado.decisao).toBe('aguardar_humano');
    expect(resultado.motivo).toContain('atrás da main');
    expect(mutationGraphql(chamadas, 'enablePullRequestAutoMerge')).toBe(false);
  });

  it('cancela o auto-merge em falha ambígua da habilitação', async () => {
    const chamadas = mockFetch(
      prAberto(['risk:low']),
      [
        { name: 'CI', status: 'completed', conclusion: 'success' },
        { name: 'agent/review', status: 'completed', conclusion: 'success' },
        { name: 'agent/editorial', status: 'completed', conclusion: 'success' },
      ],
      { enableErro: 'fetch failed' },
    );

    const resultado = await gerirEntrega(env, {
      repo: 'Canal-Margem/canal-margem',
      pullRequest: 7,
      sha: 'sha1',
    });

    expect(resultado.decisao).toBe('aguardar_ci');
    expect(mutationGraphql(chamadas, 'disablePullRequestAutoMerge')).toBe(true);
    const habilita = chamadas.find(
      (chamada) =>
        chamada.url.endsWith('/graphql') &&
        (chamada.corpo ?? '').includes('enablePullRequestAutoMerge'),
    );
    expect(habilita?.corpo).toContain('expectedHeadOid');
  });

  it('preserva o retry quando a limpeza falha em aguardar_ci', async () => {
    mockFetch(prAberto(['risk:low']), [{ name: 'CI', status: 'in_progress', conclusion: null }], {
      cancelErro: 'boom',
      enableErro: undefined,
    });

    const resultado = await gerirEntrega(env, {
      repo: 'Canal-Margem/canal-margem',
      pullRequest: 7,
      sha: 'sha1',
    });

    expect(resultado.decisao).toBe('aguardar_ci');
  });
});
