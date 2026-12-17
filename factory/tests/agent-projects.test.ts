import { afterEach, describe, expect, it, vi } from 'vitest';
import { JobAgent } from '../src/agent';
import type { Env } from '../src/env';
import type { SincronizacaoCard } from '../src/projects';
import { bancoFalso, estadoDoFalso } from './helpers/fakes';

const mocks = vi.hoisted(() => ({
  sincronizacoes: [] as SincronizacaoCard[],
  entrega: {
    decisao: 'mergeado',
    motivo: 'ok',
    risco: 'risk:low',
    checks: [],
  } as Record<string, unknown>,
}));

vi.mock('../src/projects', async (importOriginal) => {
  const real = await importOriginal<typeof import('../src/projects')>();
  return {
    ...real,
    sincronizarCardSeguro: async (_env: unknown, entrada: SincronizacaoCard) => {
      mocks.sincronizacoes.push(entrada);
    },
  };
});

vi.mock('../src/entrega', () => ({
  gerirEntrega: async () => mocks.entrega,
}));

function pedidoTarefa(corpo: unknown): Request {
  return new Request('https://job/task', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(corpo),
  });
}

function agenteCom(resultado?: unknown) {
  const estado = estadoDoFalso();
  const banco = bancoFalso();
  const agente = new JobAgent(
    estado.state,
    {
      DB: banco.banco,
      GITHUB_TOKEN: 'ghs_teste',
      OPENCODE_API_KEY: 'chave_teste',
      SANDBOX_WORKER: {
        async fetch(url: string) {
          const caminho = new URL(url).pathname;
          let dados: unknown = { exitCode: 0, stdout: '', stderr: '' };
          if (caminho === '/clone') dados = { clone: { exitCode: 0 }, checkout: { exitCode: 0 } };
          if (caminho === '/diff') dados = { status: ' M x', stat: '1 diff', diff: 'diff' };
          return new Response(JSON.stringify(dados), {
            headers: { 'content-type': 'application/json' },
          });
        },
      } as unknown as Fetcher,
    } as unknown as Env,
    resultado === undefined
      ? undefined
      : {
          executor: {
            async executar() {
              return { texto: String(resultado), tokens: 1, minutos: 0 };
            },
          },
        },
  );
  return { agente, estado };
}

const tarefa = {
  id: 'Canal-Margem/canal-margem#1@abc123',
  repo: 'Canal-Margem/canal-margem',
  pullRequest: 1,
  sha: 'abc123',
};

afterEach(() => {
  mocks.sincronizacoes.length = 0;
  mocks.entrega = { decisao: 'mergeado', motivo: 'ok', risco: 'risk:low', checks: [] };
  vi.unstubAllGlobals();
});

describe('sincronização de cards nas etapas do agente', () => {
  it('sincroniza Ready no plano, In progress/In review na implementação e In review na revisão', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        const texto = String(url);
        const corpo = texto.includes('/contents/AGENTS.md')
          ? { content: btoa('# regras'), encoding: 'base64' }
          : texto.includes('/files')
            ? [{ filename: 'a.md', status: 'modified', additions: 1, deletions: 1, patch: '+x' }]
            : texto.endsWith('/pulls/1')
              ? {
                  title: 'T',
                  body: 'B',
                  user: { login: 'x' },
                  labels: [],
                  changed_files: 1,
                  additions: 1,
                  deletions: 1,
                  base: { sha: 'base1' },
                }
              : texto.includes('/comments') || texto.includes('/check-runs')
                ? []
                : !init?.method
                  ? { title: 'Issue', body: 'Corpo', labels: [] }
                  : { number: 12, html_url: 'https://github.com/x/y/pull/12' };
        return new Response(JSON.stringify(corpo), {
          headers: { 'content-type': 'application/json' },
        });
      }),
    );

    const plano = agenteCom('STATUS: pronto\nRESUMO: x\nESCOPO:\n- a\nCRITERIOS:\n- b');
    await plano.agente.fetch(pedidoTarefa({ ...tarefa, stage: 'plan', issue: 9, pullRequest: 0 }));
    const implementacao = agenteCom();
    await implementacao.agente.fetch(
      pedidoTarefa({ ...tarefa, stage: 'implement', issue: 9, pullRequest: 0, prompt: 'p' }),
    );
    const revisao = agenteCom('STATUS: aprovado\nRESUMO: ok');
    await revisao.agente.fetch(pedidoTarefa({ ...tarefa, stage: 'review' }));

    expect(mocks.sincronizacoes).toEqual([
      { repo: tarefa.repo, numero: 9, tipo: 'issue', status: 'Ready' },
      { repo: tarefa.repo, numero: 12, tipo: 'pull_request', status: 'In review' },
      { repo: tarefa.repo, numero: 9, tipo: 'issue', status: 'In progress' },
      { repo: tarefa.repo, numero: 1, tipo: 'pull_request', status: 'In review' },
    ]);
  });

  it('sincroniza Done e Blocked na entrega', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}')),
    );
    const entregue = agenteCom();
    await entregue.agente.fetch(pedidoTarefa({ ...tarefa, stage: 'deliver', issue: 9 }));

    mocks.entrega = {
      decisao: 'aguardar_humano',
      motivo: 'hold',
      risco: 'risk:low',
      checks: [],
    };
    const bloqueado = agenteCom();
    await bloqueado.agente.fetch(
      pedidoTarefa({ ...tarefa, stage: 'deliver', issue: 9, sha: 'def456' }),
    );

    expect(mocks.sincronizacoes).toEqual([
      { repo: tarefa.repo, numero: 1, tipo: 'pull_request', status: 'Done' },
      { repo: tarefa.repo, numero: 9, tipo: 'issue', status: 'Done' },
      { repo: tarefa.repo, numero: 1, tipo: 'pull_request', status: 'Blocked' },
      { repo: tarefa.repo, numero: 9, tipo: 'issue', status: 'Blocked' },
    ]);
  });
});
