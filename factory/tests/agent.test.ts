import { afterEach, describe, expect, it, vi } from 'vitest';
import { JobAgent } from '../src/agent';
import type { Env } from '../src/env';
import { bancoFalso, estadoDoFalso, r2Falso } from './helpers/fakes';

const tarefa = {
  id: 'Canal-Margem/canal-margem#1@abc123',
  repo: 'Canal-Margem/canal-margem',
  pullRequest: 1,
  sha: 'abc123',
};

function criarAgente(opcoes: { controles?: Map<string, string>; webhook?: string } = {}) {
  const estado = estadoDoFalso();
  const banco = bancoFalso({ controles: opcoes.controles });
  const r2 = r2Falso();
  const env = {
    DB: banco.banco,
    ARTIFACTS: r2.bucket,
    DISCORD_WEBHOOK_FEED: opcoes.webhook,
  } as unknown as Env;

  return { agente: new JobAgent(estado.state, env), estado, banco, r2 };
}

function pedidoTarefa(corpo: unknown): Request {
  return new Request('https://job/task', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(corpo),
  });
}

function githubQa(
  checks: Array<{ name: string; status?: string; conclusion?: string | null; summary?: string }>,
) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string | URL | Request) => {
      const texto = String(url);
      const corpo = texto.includes('/check-runs')
        ? {
            check_runs: checks.map((check) => ({
              status: 'completed',
              conclusion: 'success',
              ...check,
              output: { summary: check.summary ?? null },
            })),
          }
        : texto.includes('/pulls/')
          ? { head: { sha: 'sha1' } }
          : {};
      return new Response(JSON.stringify(corpo), {
        headers: { 'content-type': 'application/json' },
      });
    }),
  );
}

function githubPadrao(
  opcoes: { hold?: boolean; falharInvalidez?: boolean; headSha?: string } = {},
) {
  const chamadas: Array<{ url: string; init?: RequestInit }> = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const texto = String(url);
      chamadas.push({ url: texto, init });
      const json = (dados: unknown, status = 200) =>
        new Response(JSON.stringify(dados), {
          status,
          headers: { 'content-type': 'application/json' },
        });
      if (texto.includes('/files')) return json([]);
      if (texto.endsWith('/pulls/1')) {
        return json({
          node_id: 'PR_1',
          state: 'open',
          merged: false,
          mergeable: true,
          mergeable_state: 'clean',
          head: { sha: opcoes.headSha ?? 'abc123' },
          labels: opcoes.hold ? [{ name: 'hold' }] : [],
          body: '',
          title: 'T',
          user: { login: 'x' },
          changed_files: 0,
          additions: 0,
          deletions: 0,
          base: { sha: 'base1' },
        });
      }
      if (texto.endsWith('/pulls/1/merge')) return json({ merged: true });
      if (texto.endsWith('/graphql')) {
        if (opcoes.falharInvalidez) return json({ errors: [{ message: 'boom' }] });
        return json({
          data: {
            disablePullRequestAutoMerge: { pullRequest: { number: 1 } },
            enablePullRequestAutoMerge: {
              pullRequest: {
                number: 1,
                headRefOid: 'abc123',
                autoMergeRequest: { enabledAt: '2026-12-18T00:00:00Z' },
              },
            },
          },
        });
      }
      if (texto.includes('/check-runs') && init?.method === 'POST') return json({ id: 1 }, 201);
      if (texto.includes('/check-runs')) return json({ check_runs: [] });
      if (texto.includes('/comments') && !init?.method) return json([]);
      return json({ id: 1 });
    }),
  );
  return chamadas;
}

afterEach(() => vi.unstubAllGlobals());

describe('Durable Object da tarefa', () => {
  it('executa a etapa de eco e registra R2, D1 e Discord', async () => {
    const fetchFalso = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchFalso);
    const { agente, r2, banco } = criarAgente({ webhook: 'https://discord.test/hook' });

    const resposta = await agente.fetch(pedidoTarefa(tarefa));
    const dados = (await resposta.json()) as { state?: string; artifactKey?: string };

    expect(resposta.status).toBe(200);
    expect(dados.state).toBe('concluida');
    expect(dados.artifactKey).toMatch(/^runs\//);
    expect(r2.objetos.size).toBe(1);
    expect(banco.chamadas.some((chamada) => chamada.sql.includes('stage_events'))).toBe(true);
    expect(fetchFalso).toHaveBeenCalledTimes(1);
  });

  it('não repete efeitos na segunda entrega', async () => {
    const fetchFalso = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchFalso);
    const { agente, r2, banco } = criarAgente({ webhook: 'https://discord.test/hook' });

    await agente.fetch(pedidoTarefa(tarefa));
    const segunda = await agente.fetch(pedidoTarefa(tarefa));
    const dados = (await segunda.json()) as { idempotente?: boolean };

    expect(dados.idempotente).toBe(true);
    expect(r2.objetos.size).toBe(1);
    expect(fetchFalso).toHaveBeenCalledTimes(1);
    expect(banco.chamadas.filter((chamada) => chamada.sql.includes('stage_events'))).toHaveLength(
      1,
    );
  });

  it('reexecuta a etapa quando a rodada avança', async () => {
    const { agente, estado } = criarAgente();

    await agente.fetch(pedidoTarefa(tarefa));
    expect(await estado.storage.get('stage:echo:abc123:0')).toBeTruthy();

    const mesma = (await (await agente.fetch(pedidoTarefa(tarefa))).json()) as {
      idempotente?: boolean;
    };
    expect(mesma.idempotente).toBe(true);

    await agente.fetch(pedidoTarefa({ ...tarefa, rodada: 1 }));
    expect(await estado.storage.get('stage:echo:abc123:1')).toBeTruthy();
  });

  it('respeita o kill switch', async () => {
    const { agente, r2 } = criarAgente({ controles: new Map([['kill_switch', 'on']]) });

    const resposta = await agente.fetch(pedidoTarefa(tarefa));
    const estadoAtual = (await (await agente.fetch(new Request('https://job/state'))).json()) as {
      state?: string;
    };

    expect(resposta.status).toBe(423);
    expect(r2.objetos.size).toBe(0);
    expect(estadoAtual.state).toBe('pausada');
  });

  it('retoma por alarme depois de falha simulada', async () => {
    const { agente, estado, r2 } = criarAgente();

    const primeira = await agente.fetch(pedidoTarefa({ ...tarefa, failUntilAttempt: 2 }));
    const dados = (await primeira.json()) as { state?: string; attempt?: number };

    expect(dados.state).toBe('aguardando_retry');
    expect(dados.attempt).toBe(1);
    expect(estado.alarme()).not.toBeNull();

    await agente.alarm();
    expect(estado.alarme()).not.toBeNull();

    await agente.alarm();
    const final = (await estado.storage.get('task')) as { state: string };

    expect(final.state).toBe('concluida');
    expect(estado.alarme()).toBeNull();
    expect(r2.objetos.size).toBe(1);
  });

  it('espera o CI antes de revisar o PR', async () => {
    githubQa([{ name: 'test', status: 'in_progress', conclusion: null }]);
    const estado = estadoDoFalso();
    const agente = new JobAgent(estado.state, {
      DB: bancoFalso().banco,
      GITHUB_TOKEN: 'ghs_teste',
    } as unknown as Env);

    await agente.fetch(pedidoTarefa({ ...tarefa, stage: 'review' }));
    const final = (await estado.storage.get('task')) as { state: string };

    expect(final.state).toBe('aguardando_ci');
    expect(estado.alarme()).not.toBeNull();
  });

  it('bloqueia depois do limite de tentativas', async () => {
    const { agente, estado } = criarAgente();

    await agente.fetch(pedidoTarefa({ ...tarefa, failUntilAttempt: 99 }));
    await agente.alarm();
    await agente.alarm();

    const final = (await estado.storage.get('task')) as { state: string };
    expect(final.state).toBe('bloqueada');
    expect(estado.alarme()).toBeNull();
  });

  it('recusa quando outro dono tem o lock ativo', async () => {
    const { agente, estado } = criarAgente();
    await estado.storage.put('lock', {
      owner: 'outro',
      stageKey: 'outra:etapa',
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
    });

    const resposta = await agente.fetch(pedidoTarefa(tarefa));
    expect(resposta.status).toBe(409);
  });

  it('conclui sem R2 quando o binding não existe', async () => {
    const estado = estadoDoFalso();
    const banco = bancoFalso();
    const env = { DB: banco.banco } as unknown as Env;
    const agente = new JobAgent(estado.state, env);

    const resposta = await agente.fetch(pedidoTarefa(tarefa));
    const dados = (await resposta.json()) as { state?: string; artifactKey?: string };

    expect(dados.state).toBe('concluida');
    expect(dados.artifactKey).toBeUndefined();
  });

  it('executa o spike do modelo com o executor injetado', async () => {
    const estado = estadoDoFalso();
    const banco = bancoFalso();
    const agente = new JobAgent(estado.state, { DB: banco.banco } as unknown as Env, {
      executor: {
        async executar(prompt) {
          return { texto: `eco:${prompt.length}`, tokens: 3, minutos: 0.1 };
        },
      },
    });

    const resposta = await agente.fetch(new Request('https://job/spike', { method: 'POST' }));
    const dados = (await resposta.json()) as { ok?: boolean; tokens?: number; texto?: string };

    expect(dados).toMatchObject({ ok: true, tokens: 3 });
    expect(dados.texto).toMatch(/^eco:/);
  });

  it('executa a etapa de implementação, abre o PR e agenda a QA', async () => {
    const chamadas: string[] = [];
    const sandbox = {
      async fetch(url: string) {
        const caminho = new URL(url).pathname;
        chamadas.push(caminho);
        let dados: unknown = { exitCode: 0, stdout: '', stderr: '' };
        if (caminho === '/clone') dados = { clone: { exitCode: 0 }, checkout: { exitCode: 0 } };
        if (caminho === '/diff') dados = { status: ' M x', stat: '1 file changed', diff: 'diff' };
        return new Response(JSON.stringify(dados), {
          headers: { 'content-type': 'application/json' },
        });
      },
    } as unknown as Fetcher;

    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ number: 12, html_url: 'https://github.com/x/y/pull/12' }), {
            status: 201,
            headers: { 'content-type': 'application/json' },
          }),
      ),
    );

    const estado = estadoDoFalso();
    const banco = bancoFalso();
    const env = {
      DB: banco.banco,
      SANDBOX_WORKER: sandbox,
      GITHUB_TOKEN: 'ghs_teste',
      OPENCODE_API_KEY: 'chave_teste',
    } as unknown as Env;
    const agente = new JobAgent(estado.state, env);

    const resposta = await agente.fetch(
      pedidoTarefa({ ...tarefa, stage: 'implement', prompt: 'faça a tarefa' }),
    );
    const dados = (await resposta.json()) as { state?: string };

    expect(dados.state).toBe('aguardando_retry');
    expect(chamadas).toEqual(['/clone', '/agent', '/diff', '/exec', '/commit', '/push']);
    const final = (await estado.storage.get('task')) as { stage: string };
    expect(final.stage).toBe('qa');
    expect(estado.alarme()).not.toBeNull();
  });

  it('encaminha a QA aprovada para a entrega', async () => {
    githubQa([{ name: 'lint' }, { name: 'test' }]);
    const estado = estadoDoFalso();
    const agente = new JobAgent(estado.state, {
      DB: bancoFalso().banco,
      GITHUB_TOKEN: 'ghs_teste',
    } as unknown as Env);

    const resposta = await agente.fetch(pedidoTarefa({ ...tarefa, stage: 'qa' }));
    const dados = (await resposta.json()) as { state?: string };

    expect(dados.state).toBe('aguardando_retry');
    const final = (await estado.storage.get('task')) as { stage: string };
    expect(final.stage).toBe('deliver');
  });

  it('agenda correção quando a QA reprova', async () => {
    githubQa([{ name: 'lint', conclusion: 'failure', summary: 'erro no lint' }]);
    const estado = estadoDoFalso();
    const agente = new JobAgent(estado.state, {
      DB: bancoFalso().banco,
      GITHUB_TOKEN: 'ghs_teste',
    } as unknown as Env);

    await agente.fetch(pedidoTarefa({ ...tarefa, stage: 'qa', prompt: 'tarefa original' }));
    const final = (await estado.storage.get('task')) as {
      stage: string;
      rodada: number;
      prompt: string;
      state: string;
    };

    expect(final.stage).toBe('implement');
    expect(final.rodada).toBe(1);
    expect(final.prompt).toContain('erro no lint');
    expect(final.state).toBe('aguardando_retry');
    expect(estado.alarme()).not.toBeNull();
  });

  it('escala para humano quando a QA reprova na última rodada', async () => {
    const chamadas: Array<{ url: string; init?: RequestInit }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        const texto = String(url);
        chamadas.push({ url: texto, init });
        if (texto.includes('/check-runs')) {
          return new Response(
            JSON.stringify({
              check_runs: [{ name: 'lint', status: 'completed', conclusion: 'failure' }],
            }),
            { headers: { 'content-type': 'application/json' } },
          );
        }
        if (texto.includes('/pulls/')) {
          return new Response(JSON.stringify({ head: { sha: 'sha1' } }), {
            headers: { 'content-type': 'application/json' },
          });
        }
        return new Response('{}', { headers: { 'content-type': 'application/json' } });
      }),
    );

    const estado = estadoDoFalso();
    const agente = new JobAgent(estado.state, {
      DB: bancoFalso().banco,
      GITHUB_TOKEN: 'ghs_teste',
      DISCORD_WEBHOOK_FEED: 'https://discord.test/hook',
    } as unknown as Env);

    await agente.fetch(pedidoTarefa({ ...tarefa, stage: 'qa', rodada: 3 }));
    const final = (await estado.storage.get('task')) as { state: string; stage: string };

    expect(final.state).toBe('aguardando_humano');
    expect(final.stage).toBe('qa');
    expect(estado.alarme()).toBeNull();
    const avisos = chamadas
      .filter((chamada) => chamada.url === 'https://discord.test/hook')
      .map((chamada) => String(chamada.init?.body));
    expect(avisos.some((corpo) => corpo.includes('aprovar:'))).toBe(true);
  });

  it('espera o CI quando há check pendente', async () => {
    githubQa([{ name: 'test', status: 'in_progress', conclusion: null }]);
    const estado = estadoDoFalso();
    const agente = new JobAgent(estado.state, {
      DB: bancoFalso().banco,
      GITHUB_TOKEN: 'ghs_teste',
    } as unknown as Env);

    await agente.fetch(pedidoTarefa({ ...tarefa, stage: 'qa' }));
    const final = (await estado.storage.get('task')) as { state: string };

    expect(final.state).toBe('aguardando_ci');
    expect(estado.alarme()).not.toBeNull();
  });

  it('executa o Planejador na etapa plan', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        const texto = String(url);
        const corpo = texto.includes('/contents/AGENTS.md')
          ? { content: btoa('# regras'), encoding: 'base64' }
          : texto.includes('/comments')
            ? []
            : !init?.method
              ? { title: 'Issue', body: 'Corpo', labels: [] }
              : {};
        return new Response(JSON.stringify(corpo), {
          headers: { 'content-type': 'application/json' },
        });
      }),
    );

    const estado = estadoDoFalso();
    const banco = bancoFalso();
    const agente = new JobAgent(
      estado.state,
      { DB: banco.banco, GITHUB_TOKEN: 'ghs_teste' } as unknown as Env,
      {
        executor: {
          async executar() {
            return {
              texto: 'STATUS: pronto\nRESUMO: x\nESCOPO:\n- a\nCRITERIOS:\n- b',
              tokens: 5,
              minutos: 0.1,
            };
          },
        },
      },
    );

    const resposta = await agente.fetch(
      pedidoTarefa({ ...tarefa, stage: 'plan', issue: 9, pullRequest: 0 }),
    );
    const dados = (await resposta.json()) as { state?: string };

    expect(dados.state).toBe('concluida');
    const atualizacao = banco.chamadas.find(
      (chamada) => chamada.sql.includes('UPDATE runs') && chamada.sql.includes('tokens = ?'),
    );
    expect(atualizacao?.args[1]).toBe(5);
  });

  it('executa o Triador na etapa triage', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        const texto = String(url);
        const corpo = texto.includes('/comments')
          ? []
          : !init?.method
            ? { title: 'Issue', body: 'Corpo', labels: [] }
            : {};
        return new Response(JSON.stringify(corpo), {
          headers: { 'content-type': 'application/json' },
        });
      }),
    );

    const estado = estadoDoFalso();
    const banco = bancoFalso();
    const agente = new JobAgent(
      estado.state,
      { DB: banco.banco, GITHUB_TOKEN: 'ghs_teste' } as unknown as Env,
      {
        executor: {
          async executar() {
            return {
              texto: 'STATUS: seguir\nTIPO: pagina\nINTENCAO: x\nCONFIANCA: alta\nRESUMO: y',
              tokens: 5,
              minutos: 0.1,
            };
          },
        },
      },
    );

    const resposta = await agente.fetch(
      pedidoTarefa({ ...tarefa, stage: 'triage', issue: 9, pullRequest: 0 }),
    );
    const dados = (await resposta.json()) as { state?: string };

    expect(dados.state).toBe('concluida');
  });

  it('executa o Curador na etapa curate', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        const texto = String(url);
        const corpo = texto.includes('/comments')
          ? []
          : !init?.method
            ? { title: 'Issue', body: 'Corpo', labels: [] }
            : {};
        return new Response(JSON.stringify(corpo), {
          headers: { 'content-type': 'application/json' },
        });
      }),
    );

    const estado = estadoDoFalso();
    const banco = bancoFalso();
    const agente = new JobAgent(
      estado.state,
      { DB: banco.banco, GITHUB_TOKEN: 'ghs_teste' } as unknown as Env,
      {
        executor: {
          async executar() {
            return {
              texto: 'STATUS: seguir\nBRIEF: x\nPROPOSTA:\n- a\nCRITERIOS:\n- b',
              tokens: 5,
              minutos: 0.1,
            };
          },
        },
      },
    );

    const resposta = await agente.fetch(
      pedidoTarefa({ ...tarefa, stage: 'curate', issue: 9, pullRequest: 0 }),
    );
    const dados = (await resposta.json()) as { state?: string };

    expect(dados.state).toBe('concluida');
  });

  it('agenda a revisão editorial depois da revisão de código quando o controle está ligado', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        const texto = String(url);
        if (texto.includes('/files')) {
          return new Response(
            JSON.stringify([
              { filename: 'a.md', status: 'modified', additions: 1, deletions: 1, patch: '+x' },
            ]),
            { headers: { 'content-type': 'application/json' } },
          );
        }
        if (texto.endsWith('/pulls/1')) {
          return new Response(
            JSON.stringify({
              title: 'T',
              body: 'B',
              user: { login: 'x' },
              labels: [],
              changed_files: 1,
              additions: 1,
              deletions: 1,
              base: { sha: 'base1' },
            }),
            { headers: { 'content-type': 'application/json' } },
          );
        }
        if (texto.includes('/check-runs') && init?.method === 'POST') {
          return new Response('{"id":1}', { headers: { 'content-type': 'application/json' } });
        }
        if (texto.includes('/check-runs')) {
          return new Response('{"check_runs":[]}', {
            headers: { 'content-type': 'application/json' },
          });
        }
        if (texto.includes('/comments') && (!init?.method || init.method === 'GET')) {
          return new Response('[]', { headers: { 'content-type': 'application/json' } });
        }
        return new Response('{}', { headers: { 'content-type': 'application/json' } });
      }),
    );

    const estado = estadoDoFalso();
    const banco = bancoFalso({ controles: new Map([['revisao_editorial', 'on']]) });
    const agente = new JobAgent(
      estado.state,
      { DB: banco.banco, GITHUB_TOKEN: 'ghs_teste' } as unknown as Env,
      {
        executor: {
          async executar() {
            return { texto: 'STATUS: aprovado\nRESUMO: ok', tokens: 1, minutos: 0 };
          },
        },
      },
    );

    await agente.fetch(pedidoTarefa({ ...tarefa, stage: 'review' }));
    const final = (await estado.storage.get('task')) as { stage: string; state: string };

    expect(final.stage).toBe('editorial');
    expect(final.state).toBe('aguardando_retry');
  });

  it('encadeia a entrega sem editorial e depois do editorial aprovado', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        const texto = String(url);
        if (texto.includes('/files'))
          return new Response('[]', { headers: { 'content-type': 'application/json' } });
        if (texto.endsWith('/pulls/1')) {
          return new Response(
            JSON.stringify({
              title: 'T',
              body: 'B',
              user: { login: 'x' },
              labels: [],
              changed_files: 0,
              additions: 0,
              deletions: 0,
              base: { sha: 'base1' },
            }),
            { headers: { 'content-type': 'application/json' } },
          );
        }
        if (texto.includes('/check-runs')) {
          return new Response(init?.method === 'POST' ? '{"id":1}' : '{"check_runs":[]}', {
            headers: { 'content-type': 'application/json' },
          });
        }
        return new Response('[]', { headers: { 'content-type': 'application/json' } });
      }),
    );
    const executar = async (stage: string, editorial?: string) => {
      const estado = estadoDoFalso();
      const banco = bancoFalso({
        controles: editorial ? new Map([['revisao_editorial', editorial]]) : undefined,
      });
      const agente = new JobAgent(
        estado.state,
        { DB: banco.banco, GITHUB_TOKEN: 'ghs_teste' } as unknown as Env,
        {
          executor: {
            async executar() {
              return { texto: 'STATUS: aprovado\nRESUMO: ok', tokens: 1, minutos: 0 };
            },
          },
        },
      );
      await agente.fetch(pedidoTarefa({ ...tarefa, stage }));
      return (await estado.storage.get('task')) as { stage: string; state: string };
    };

    expect((await executar('review', 'off')).stage).toBe('deliver');
    const editorial = await executar('editorial');
    expect(editorial).toMatchObject({ stage: 'deliver', state: 'aguardando_retry' });
  });

  it('executa o Batedor na etapa scout', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request) => {
        const texto = String(url);
        if (texto.includes('fonte.test')) {
          return new Response('achado z', { headers: { 'content-type': 'text/plain' } });
        }
        if (texto.includes('/dependabot/alerts') || texto.includes('/code-scanning/alerts')) {
          return new Response('[]', { headers: { 'content-type': 'application/json' } });
        }
        if (texto.includes('/issues?state=open')) {
          return new Response('[]', { headers: { 'content-type': 'application/json' } });
        }
        return new Response('{"number":7}', { headers: { 'content-type': 'application/json' } });
      }),
    );

    const estado = estadoDoFalso();
    const banco = bancoFalso();
    const agente = new JobAgent(
      estado.state,
      { DB: banco.banco, GITHUB_TOKEN: 'ghs_teste' } as unknown as Env,
      {
        executor: {
          async executar() {
            return {
              texto:
                'TITULO: Corrigir z\nTIPO: bug\nIMPACTO: alto\nEVIDENCIA: fonte\nACAO: corrigir',
              tokens: 5,
              minutos: 0.1,
            };
          },
        },
      },
    );

    const resposta = await agente.fetch(
      pedidoTarefa({ ...tarefa, stage: 'scout', pullRequest: 0, fontes: ['https://fonte.test'] }),
    );
    const dados = (await resposta.json()) as { state?: string };

    expect(dados.state).toBe('concluida');
  });

  it('escala quando a suíte de evals reprova', async () => {
    const estado = estadoDoFalso();
    const banco = bancoFalso();
    const agente = new JobAgent(estado.state, { DB: banco.banco } as unknown as Env, {
      executor: {
        async executar() {
          return { texto: 'resposta fora do contrato', tokens: 1, minutos: 0 };
        },
      },
    });

    await agente.fetch(pedidoTarefa({ ...tarefa, stage: 'eval', pullRequest: 0 }));
    const final = (await estado.storage.get('task')) as { state: string };

    expect(final.state).toBe('aguardando_humano');
    expect(banco.chamadas.some((chamada) => chamada.sql.includes('INSERT INTO eval_runs'))).toBe(
      true,
    );
  });

  it('agenda a etapa no alarme pela rota /enqueue', async () => {
    const estado = estadoDoFalso();
    const banco = bancoFalso();
    const agente = new JobAgent(estado.state, { DB: banco.banco } as unknown as Env);

    const resposta = await agente.fetch(
      new Request('https://job/enqueue', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(tarefa),
      }),
    );
    const dados = (await resposta.json()) as { state?: string };

    expect(dados.state).toBe('recebida');
    expect(estado.alarme()).not.toBeNull();

    await agente.alarm();
    const final = (await estado.storage.get('task')) as { state: string };
    expect(final.state).toBe('concluida');
  });

  it('preserva review pendente, agenda deliver e rearma alarme órfão', async () => {
    const { agente, estado } = criarAgente();
    const enfileirar = (stage: string) =>
      agente.fetch(
        new Request('https://job/enqueue', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ...tarefa, stage }),
        }),
      );

    await enfileirar('review');
    await estado.storage.deleteAlarm();
    const resposta = await enfileirar('deliver');
    const dados = (await resposta.json()) as { ok?: boolean; motivo?: string };

    expect(resposta.status).toBe(200);
    expect(dados).toMatchObject({ ok: true, motivo: 'deliver_agendado' });
    const final = (await estado.storage.get('task')) as { stage: string; state: string };
    expect(final.stage).toBe('review');
    expect(final.state).toBe('recebida');
    expect(await estado.storage.get('deliver_pendente')).toBe(true);
    expect(estado.alarme()).not.toBeNull();
  });

  it('registra deliver pendente sem sobrescrever review aguardando humano', async () => {
    const { agente, estado } = criarAgente();
    const enfileirar = (stage: string) =>
      agente.fetch(
        new Request('https://job/enqueue', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ...tarefa, stage }),
        }),
      );

    await enfileirar('review');
    const pendente = (await estado.storage.get('task')) as { stage: string; state: string };
    await estado.storage.put('task', { ...pendente, state: 'aguardando_humano' });
    await estado.storage.deleteAlarm();
    const resposta = await enfileirar('deliver');
    const dados = (await resposta.json()) as { ok?: boolean; motivo?: string };

    expect(resposta.status).toBe(200);
    expect(dados).toMatchObject({ ok: true, motivo: 'deliver_agendado' });
    const final = (await estado.storage.get('task')) as { stage: string; state: string };
    expect(final).toMatchObject({ stage: 'review', state: 'aguardando_humano' });
    expect(await estado.storage.get('deliver_pendente')).toBe(true);
    expect(estado.alarme()).toBeNull();
  });

  it('substitui deliver ainda agendado por review em aguardando_retry', async () => {
    const { agente, estado } = criarAgente();
    await estado.storage.put('task', {
      ...tarefa,
      stage: 'deliver',
      state: 'aguardando_retry',
    });

    const resposta = await agente.fetch(
      new Request('https://job/enqueue', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...tarefa, stage: 'review' }),
      }),
    );
    const final = (await estado.storage.get('task')) as { stage: string; state: string };

    expect(resposta.status).toBe(200);
    expect(final).toMatchObject({ stage: 'review', state: 'recebida' });
    expect(await estado.storage.get('review_pendente')).toBeUndefined();
  });

  it('persiste review pendente sem retomar tarefa pausada em deliver', async () => {
    const { agente, estado } = criarAgente();
    await estado.storage.put('task', {
      ...tarefa,
      stage: 'deliver',
      state: 'pausada',
    });

    const resposta = await agente.fetch(
      new Request('https://job/enqueue', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...tarefa, stage: 'review' }),
      }),
    );
    const dados = (await resposta.json()) as { ok?: boolean; motivo?: string };
    const final = (await estado.storage.get('task')) as { stage: string; state: string };

    expect(resposta.status).toBe(200);
    expect(dados).toMatchObject({ ok: true, motivo: 'review_agendado' });
    expect(final).toMatchObject({ stage: 'deliver', state: 'pausada' });
    expect(await estado.storage.get('review_pendente')).toBe(true);
    expect(estado.alarme()).toBeNull();
  });

  it('persiste deliver pendente sem retomar tarefa pausada', async () => {
    const { agente, estado } = criarAgente();
    const enfileirar = (stage: string) =>
      agente.fetch(
        new Request('https://job/enqueue', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ...tarefa, stage }),
        }),
      );

    await enfileirar('review');
    await agente.fetch(new Request('https://job/pause', { method: 'POST' }));
    const resposta = await enfileirar('deliver');
    const dados = (await resposta.json()) as { ok?: boolean; state?: string; motivo?: string };

    expect(resposta.status).toBe(200);
    expect(dados).toMatchObject({ ok: true, state: 'pausada', motivo: 'deliver_agendado' });
    const final = (await estado.storage.get('task')) as { stage: string; state: string };
    expect(final).toMatchObject({ stage: 'review', state: 'pausada' });
    expect(await estado.storage.get('deliver_pendente')).toBe(true);
    expect(estado.alarme()).toBeNull();
  });

  it('agenda review pendente sem descartar editorial em andamento', async () => {
    const { agente, estado } = criarAgente();
    const enfileirar = (stage: string) =>
      agente.fetch(
        new Request('https://job/enqueue', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ...tarefa, stage }),
        }),
      );

    await enfileirar('editorial');
    const resposta = await enfileirar('review');
    const dados = (await resposta.json()) as { ok?: boolean; motivo?: string };

    expect(resposta.status).toBe(200);
    expect(dados).toMatchObject({ ok: true, motivo: 'review_agendado' });
    const final = (await estado.storage.get('task')) as { stage: string; state: string };
    expect(final).toMatchObject({ stage: 'editorial', state: 'recebida' });
    expect(await estado.storage.get('review_pendente')).toBe(true);
  });

  it('não drena pendência ao bloquear a etapa atual', async () => {
    const { agente, estado } = criarAgente();
    const enfileirar = (stage: string) =>
      agente.fetch(
        new Request('https://job/enqueue', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ...tarefa, stage }),
        }),
      );

    await enfileirar('review');
    await enfileirar('deliver');
    for (let tentativa = 0; tentativa < 3; tentativa += 1) await agente.alarm();

    const final = (await estado.storage.get('task')) as { stage: string; state: string };
    expect(final).toMatchObject({ stage: 'review', state: 'bloqueada' });
    expect(await estado.storage.get('deliver_pendente')).toBe(true);
    expect(estado.alarme()).toBeNull();
  });

  it('serializa enfileiramentos concorrentes de review e deliver no mesmo DO', async () => {
    const { agente, estado } = criarAgente();
    const enfileirar = (stage: string) =>
      agente.fetch(
        new Request('https://job/enqueue', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ...tarefa, stage }),
        }),
      );

    const [review, deliver] = await Promise.all([enfileirar('review'), enfileirar('deliver')]);
    expect(review.status).toBe(200);
    expect(deliver.status).toBe(200);
    const final = (await estado.storage.get('task')) as { stage: string; state: string };
    expect(final).toMatchObject({ stage: 'review', state: 'recebida' });
    expect(await estado.storage.get('deliver_pendente')).toBe(true);
  });

  it('reabre deliver em aguardando_humano quando chega novo deliver', async () => {
    const { agente, estado } = criarAgente();
    await estado.storage.put('task', {
      ...tarefa,
      stage: 'deliver',
      state: 'aguardando_humano',
    });
    await estado.storage.put('stage:deliver:abc123:0', {
      status: 'done',
      attempt: 0,
      finishedAt: '2026-12-18T00:00:00.000Z',
      artifactKey: null,
    });

    const resposta = await agente.fetch(
      new Request('https://job/enqueue', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...tarefa, stage: 'deliver' }),
      }),
    );
    const dados = (await resposta.json()) as { ok?: boolean; motivo?: string };
    const final = (await estado.storage.get('task')) as { stage: string; state: string };

    expect(resposta.status).toBe(200);
    expect(dados.motivo).toBe('deliver_reaberto');
    expect(final).toMatchObject({ stage: 'deliver', state: 'recebida' });
    expect(await estado.storage.get('stage:deliver:abc123:0')).toBeUndefined();
    expect(estado.alarme()).not.toBeNull();
  });

  it('drena review pendente ao retomar deliver em aguardando_humano', async () => {
    const { agente, estado } = criarAgente();
    await estado.storage.put('task', {
      ...tarefa,
      stage: 'deliver',
      state: 'aguardando_humano',
    });
    await estado.storage.put('stage:deliver:abc123:0', {
      status: 'done',
      attempt: 0,
      finishedAt: '2026-12-18T00:00:00.000Z',
      artifactKey: null,
    });

    await agente.fetch(
      new Request('https://job/enqueue', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...tarefa, stage: 'review' }),
      }),
    );
    expect(await estado.storage.get('review_pendente')).toBe(true);

    await agente.fetch(new Request('https://job/resume', { method: 'POST' }));
    const final = (await estado.storage.get('task')) as { stage: string; state: string };

    expect(final).toMatchObject({ stage: 'review', state: 'aguardando_retry' });
    expect(await estado.storage.get('review_pendente')).toBeUndefined();
    expect(await estado.storage.get('stage:review:abc123:0')).toBeUndefined();
    expect(await estado.storage.get('stage:deliver:abc123:0')).toBeUndefined();
    expect(estado.alarme()).not.toBeNull();
  });

  it('reexecuta review, editorial e deliver depois de review pendente durante editorial', async () => {
    githubPadrao();
    const estado = estadoDoFalso();
    const banco = bancoFalso({
      controles: new Map([
        ['revisao_editorial', 'on'],
        ['auto_merge_nativo', 'off'],
      ]),
    });
    const agente = new JobAgent(
      estado.state,
      { DB: banco.banco, GITHUB_TOKEN: 'ghs_teste' } as unknown as Env,
      {
        executor: {
          async executar() {
            return { texto: 'STATUS: aprovado\nRESUMO: ok', tokens: 1, minutos: 0 };
          },
        },
      },
    );
    const enfileirar = (stage: string) =>
      agente.fetch(
        new Request('https://job/enqueue', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ...tarefa, stage }),
        }),
      );

    await enfileirar('editorial');
    const review = await enfileirar('review');
    expect(await review.json()).toMatchObject({ ok: true, motivo: 'review_agendado' });
    expect(await estado.storage.get('review_pendente')).toBe(true);

    await agente.alarm();
    let atual = (await estado.storage.get('task')) as { stage: string; state: string };
    expect(atual).toMatchObject({ stage: 'review', state: 'aguardando_retry' });

    await agente.alarm();
    atual = (await estado.storage.get('task')) as { stage: string; state: string };
    expect(atual).toMatchObject({ stage: 'editorial', state: 'aguardando_retry' });

    await agente.alarm();
    atual = (await estado.storage.get('task')) as { stage: string; state: string };
    expect(atual).toMatchObject({ stage: 'deliver', state: 'aguardando_retry' });

    await agente.alarm();
    atual = (await estado.storage.get('task')) as { stage: string; state: string };
    expect(atual).toMatchObject({ stage: 'deliver', state: 'aguardando_humano' });
    expect(
      banco.chamadas.some(
        (chamada) => chamada.sql.includes('stage_events') && chamada.args[1] === 'editorial',
      ),
    ).toBe(true);
    expect(
      banco.chamadas.some(
        (chamada) => chamada.sql.includes('stage_events') && chamada.args[1] === 'deliver',
      ),
    ).toBe(true);
  });

  it('retoma deliver em aguardando_humano, executa review pendente e entrega de novo', async () => {
    githubPadrao();
    const estado = estadoDoFalso();
    const banco = bancoFalso({ controles: new Map([['auto_merge_nativo', 'off']]) });
    const agente = new JobAgent(
      estado.state,
      { DB: banco.banco, GITHUB_TOKEN: 'ghs_teste' } as unknown as Env,
      {
        executor: {
          async executar() {
            return { texto: 'STATUS: aprovado\nRESUMO: ok', tokens: 1, minutos: 0 };
          },
        },
      },
    );
    await estado.storage.put('task', {
      ...tarefa,
      stage: 'deliver',
      state: 'aguardando_humano',
    });
    await estado.storage.put('stage:deliver:abc123:0', {
      status: 'done',
      attempt: 0,
      finishedAt: '2026-12-18T00:00:00.000Z',
      artifactKey: null,
    });

    await agente.fetch(
      new Request('https://job/enqueue', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...tarefa, stage: 'review' }),
      }),
    );
    await agente.fetch(new Request('https://job/resume', { method: 'POST' }));
    expect(await estado.storage.get('stage:deliver:abc123:0')).toBeUndefined();

    await agente.alarm();
    let atual = (await estado.storage.get('task')) as { stage: string; state: string };
    expect(atual).toMatchObject({ stage: 'deliver', state: 'aguardando_retry' });
    expect(await estado.storage.get('review_pendente')).toBeUndefined();

    await agente.alarm();
    atual = (await estado.storage.get('task')) as { stage: string; state: string };
    expect(atual).toMatchObject({ stage: 'deliver', state: 'aguardando_humano' });
    expect(
      banco.chamadas.some(
        (chamada) => chamada.sql.includes('stage_events') && chamada.args[1] === 'deliver',
      ),
    ).toBe(true);
  });

  it('prioriza review pendente antes de reabrir deliver em aguardando_humano', async () => {
    githubPadrao();
    const estado = estadoDoFalso();
    const banco = bancoFalso({ controles: new Map([['auto_merge_nativo', 'off']]) });
    const agente = new JobAgent(
      estado.state,
      { DB: banco.banco, GITHUB_TOKEN: 'ghs_teste' } as unknown as Env,
      {
        executor: {
          async executar() {
            return { texto: 'STATUS: aprovado\nRESUMO: ok', tokens: 1, minutos: 0 };
          },
        },
      },
    );
    await estado.storage.put('task', {
      ...tarefa,
      stage: 'deliver',
      state: 'aguardando_humano',
    });
    await estado.storage.put('stage:deliver:abc123:0', {
      status: 'done',
      attempt: 0,
      finishedAt: '2026-12-18T00:00:00.000Z',
      artifactKey: null,
    });
    const enfileirar = (stage: string) =>
      agente.fetch(
        new Request('https://job/enqueue', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ...tarefa, stage }),
        }),
      );

    await enfileirar('review');
    expect(await estado.storage.get('review_pendente')).toBe(true);
    await enfileirar('deliver');
    await agente.alarm();

    const atual = (await estado.storage.get('task')) as { stage: string; state: string };
    expect(atual).toMatchObject({ stage: 'review', state: 'aguardando_retry' });
    expect(await estado.storage.get('review_pendente')).toBeUndefined();
    expect(await estado.storage.get('stage:deliver:abc123:0')).toBeUndefined();
    expect(
      banco.chamadas.some(
        (chamada) => chamada.sql.includes('stage_events') && chamada.args[1] === 'deliver',
      ),
    ).toBe(false);
  });

  it('prioriza review pendente ao retomar deliver pausado', async () => {
    const estado = estadoDoFalso();
    const banco = bancoFalso();
    const agente = new JobAgent(estado.state, {
      DB: banco.banco,
      GITHUB_TOKEN: 'ghs_teste',
    } as unknown as Env);
    await estado.storage.put('task', {
      ...tarefa,
      stage: 'deliver',
      state: 'pausada',
    });
    await agente.fetch(
      new Request('https://job/enqueue', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...tarefa, stage: 'review' }),
      }),
    );
    await agente.fetch(new Request('https://job/resume', { method: 'POST' }));

    const atual = (await estado.storage.get('task')) as { stage: string; state: string };
    expect(atual).toMatchObject({ stage: 'review', state: 'aguardando_retry' });
    expect(await estado.storage.get('review_pendente')).toBeUndefined();
    expect(estado.alarme()).not.toBeNull();
  });

  it('preserva review em aguardando_ci e retomada agendada contra deliver', async () => {
    const { agente, estado } = criarAgente();
    await estado.storage.put('task', {
      ...tarefa,
      stage: 'review',
      state: 'aguardando_ci',
    });
    await estado.storage.setAlarm(Date.now() + 60_000);
    const alarmeAntes = estado.alarme();

    const resposta = await agente.fetch(
      new Request('https://job/enqueue', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...tarefa, stage: 'deliver' }),
      }),
    );

    expect(resposta.status).toBe(200);
    const final = (await estado.storage.get('task')) as { stage: string; state: string };
    expect(final).toMatchObject({ stage: 'review', state: 'aguardando_ci' });
    expect(await estado.storage.get('deliver_pendente')).toBe(true);
    expect(estado.alarme()).toBe(alarmeAntes);
  });

  it('drena deliver pendente depois que a revisão aprova', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        const texto = String(url);
        const json = (dados: unknown) =>
          new Response(JSON.stringify(dados), {
            headers: { 'content-type': 'application/json' },
          });
        if (texto.includes('/files')) return json([]);
        if (texto.endsWith('/pulls/1')) {
          return json({
            title: 'T',
            body: 'B',
            user: { login: 'x' },
            labels: [],
            changed_files: 0,
            additions: 0,
            deletions: 0,
            base: { sha: 'base1' },
          });
        }
        if (texto.includes('/check-runs') && init?.method === 'POST') return json({ id: 1 });
        if (texto.includes('/check-runs')) return json({ check_runs: [] });
        if (texto.includes('/comments') && !init?.method) return json([]);
        return json({ id: 1 });
      }),
    );
    const estado = estadoDoFalso();
    const banco = bancoFalso();
    const agente = new JobAgent(
      estado.state,
      { DB: banco.banco, GITHUB_TOKEN: 'ghs_teste' } as unknown as Env,
      {
        executor: {
          async executar() {
            return { texto: 'STATUS: aprovado\nRESUMO: ok', tokens: 1, minutos: 0 };
          },
        },
      },
    );
    const enfileirar = (stage: string) =>
      agente.fetch(
        new Request('https://job/enqueue', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ...tarefa, stage }),
        }),
      );

    await enfileirar('review');
    await enfileirar('deliver');
    await agente.alarm();

    const final = (await estado.storage.get('task')) as { stage: string; state: string };
    expect(final).toMatchObject({ stage: 'deliver', state: 'aguardando_retry' });
    expect(await estado.storage.get('deliver_pendente')).toBeUndefined();
    expect(estado.alarme()).not.toBeNull();
  });

  it('agenda review pendente sem sobrescrever deliver em execução', async () => {
    const { agente, estado } = criarAgente();
    await estado.storage.put('task', {
      ...tarefa,
      stage: 'deliver',
      state: 'em_execucao',
    });

    const resposta = await agente.fetch(
      new Request('https://job/enqueue', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...tarefa, stage: 'review' }),
      }),
    );
    const dados = (await resposta.json()) as { ok?: boolean; motivo?: string };
    const final = (await estado.storage.get('task')) as { stage: string; state: string };

    expect(resposta.status).toBe(200);
    expect(dados.motivo).toBe('review_agendado');
    expect(final).toMatchObject({ stage: 'deliver', state: 'em_execucao' });
    expect(await estado.storage.get('review_pendente')).toBe(true);
  });

  it('não duplica review quando review chega com review em execução', async () => {
    const { agente, estado } = criarAgente();
    await estado.storage.put('task', {
      ...tarefa,
      stage: 'review',
      state: 'em_execucao',
    });

    const resposta = await agente.fetch(
      new Request('https://job/enqueue', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...tarefa, stage: 'review' }),
      }),
    );
    const dados = (await resposta.json()) as { ok?: boolean; motivo?: string };
    const final = (await estado.storage.get('task')) as { stage: string; state: string };

    expect(resposta.status).toBe(200);
    expect(dados).toMatchObject({ ok: true, motivo: 'em_execucao' });
    expect(final).toMatchObject({ stage: 'review', state: 'em_execucao' });
    expect(await estado.storage.get('review_pendente')).toBeUndefined();
  });

  it('agenda deliver pendente sem sobrescrever deliver em execução', async () => {
    const { agente, estado } = criarAgente();
    await estado.storage.put('task', {
      ...tarefa,
      stage: 'deliver',
      state: 'em_execucao',
    });

    const resposta = await agente.fetch(
      new Request('https://job/enqueue', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...tarefa, stage: 'deliver' }),
      }),
    );
    const dados = (await resposta.json()) as { ok?: boolean; motivo?: string };
    const final = (await estado.storage.get('task')) as { stage: string; state: string };

    expect(resposta.status).toBe(200);
    expect(dados.motivo).toBe('deliver_agendado');
    expect(final).toMatchObject({ stage: 'deliver', state: 'em_execucao' });
    expect(await estado.storage.get('deliver_pendente')).toBe(true);
    expect(estado.alarme()).not.toBeNull();
  });

  it('não duplica etapa ativa quando o alarme de segurança dispara durante a execução', async () => {
    githubPadrao({ hold: true });
    let chamadasExecutor = 0;
    let iniciou!: () => void;
    const primeiroInicio = new Promise<void>((resolver) => {
      iniciou = resolver;
    });
    let liberar!: () => void;
    const bloqueio = new Promise<void>((resolver) => {
      liberar = resolver;
    });
    const estado = estadoDoFalso();
    const banco = bancoFalso();
    const agente = new JobAgent(
      estado.state,
      { DB: banco.banco, GITHUB_TOKEN: 'ghs_teste' } as unknown as Env,
      {
        executor: {
          async executar() {
            chamadasExecutor += 1;
            if (chamadasExecutor === 1) iniciou();
            await bloqueio;
            return { texto: 'STATUS: aprovado\nRESUMO: ok', tokens: 1, minutos: 0 };
          },
        },
      },
    );

    const execucao = agente.fetch(pedidoTarefa({ ...tarefa, stage: 'review' }));
    await primeiroInicio;
    await agente.fetch(
      new Request('https://job/enqueue', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          ...tarefa,
          stage: 'deliver',
          seguranca: true,
          motivoSeguranca: 'hold adicionado ao PR',
        }),
      }),
    );

    await agente.alarm();
    expect(chamadasExecutor).toBe(1);
    expect(await estado.storage.get('invalidacao_seguranca')).toBeUndefined();

    liberar();
    await execucao;
    expect(chamadasExecutor).toBe(2);
  });

  it('recupera tarefa em_execucao órfã quando chega novo evento', async () => {
    const { agente, estado } = criarAgente();
    await estado.storage.put('task', {
      ...tarefa,
      stage: 'echo',
      state: 'em_execucao',
    });
    expect(estado.alarme()).toBeNull();

    const resposta = await agente.fetch(
      new Request('https://job/enqueue', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...tarefa, stage: 'deliver' }),
      }),
    );
    expect(resposta.status).toBe(200);
    expect(await estado.storage.get('deliver_pendente')).toBe(true);
    expect(estado.alarme()).not.toBeNull();

    await agente.alarm();
    const final = (await estado.storage.get('task')) as { stage: string; state: string };
    expect(final).toMatchObject({ stage: 'deliver', state: 'aguardando_retry' });
    expect(await estado.storage.get('deliver_pendente')).toBeUndefined();
    expect(estado.alarme()).not.toBeNull();
  });

  it('reexecuta review pendente depois que deliver termina', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        const texto = String(url);
        const json = (dados: unknown) =>
          new Response(JSON.stringify(dados), {
            headers: { 'content-type': 'application/json' },
          });
        if (texto.includes('/files')) return json([{ filename: 'factory/src/agent.ts' }]);
        if (texto.endsWith('/pulls/1')) {
          return json({
            state: 'open',
            merged: false,
            node_id: 'PR_1',
            head: { sha: 'abc123' },
            labels: [{ name: 'risk:high' }],
            body: '',
            title: 'T',
            user: { login: 'x' },
            changed_files: 1,
            additions: 1,
            deletions: 0,
            base: { sha: 'base1' },
          });
        }
        if (texto.endsWith('/pulls/1/merge')) return json({ merged: true });
        if (texto.includes('/check-runs') && init?.method === 'POST') return json({ id: 1 });
        if (texto.includes('/check-runs')) {
          return json({
            check_runs: [{ name: 'agent/review', status: 'completed', conclusion: 'success' }],
          });
        }
        if (texto.includes('/comments') && !init?.method) return json([]);
        return json({ id: 1 });
      }),
    );
    const estado = estadoDoFalso();
    const banco = bancoFalso({ controles: new Map([['auto_merge_nativo', 'off']]) });
    const agente = new JobAgent(
      estado.state,
      { DB: banco.banco, GITHUB_TOKEN: 'ghs_teste' } as unknown as Env,
      {
        executor: {
          async executar() {
            return { texto: 'STATUS: aprovado\nRESUMO: ok', tokens: 1, minutos: 0 };
          },
        },
      },
    );
    const enfileirar = (stage: string) =>
      agente.fetch(
        new Request('https://job/enqueue', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ...tarefa, stage }),
        }),
      );

    await enfileirar('review');
    await agente.alarm();
    const aposReview = (await estado.storage.get('task')) as { stage: string; state: string };
    expect(aposReview).toMatchObject({ stage: 'deliver', state: 'aguardando_retry' });
    expect(await estado.storage.get('stage:review:abc123:0')).toBeTruthy();

    const emExecucao = (await estado.storage.get('task')) as Record<string, unknown>;
    await estado.storage.put('task', { ...emExecucao, state: 'em_execucao' });
    await enfileirar('review');
    await agente.alarm();

    const aposDeliver = (await estado.storage.get('task')) as { stage: string; state: string };
    expect(aposDeliver).toMatchObject({ stage: 'review', state: 'aguardando_retry' });
    expect(await estado.storage.get('stage:deliver:abc123:0')).toBeUndefined();
    expect(await estado.storage.get('stage:review:abc123:0')).toBeUndefined();
    expect(await estado.storage.get('review_pendente')).toBeUndefined();

    await agente.alarm();
    const aposReview2 = (await estado.storage.get('task')) as { stage: string; state: string };
    expect(aposReview2).toMatchObject({ stage: 'deliver', state: 'aguardando_retry' });
    expect(await estado.storage.get('stage:review:abc123:0')).toBeTruthy();
  });

  it('invalida hold imediatamente mesmo com tarefa pausada', async () => {
    const chamadas = githubPadrao({ hold: true });
    const estado = estadoDoFalso();
    const banco = bancoFalso();
    const agente = new JobAgent(estado.state, {
      DB: banco.banco,
      GITHUB_TOKEN: 'ghs_teste',
    } as unknown as Env);
    await estado.storage.put('task', {
      ...tarefa,
      stage: 'review',
      state: 'pausada',
    });

    const resposta = await agente.fetch(
      new Request('https://job/enqueue', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          ...tarefa,
          stage: 'deliver',
          seguranca: true,
          motivoSeguranca: 'hold adicionado ao PR',
        }),
      }),
    );
    const dados = (await resposta.json()) as { ok?: boolean; state?: string; motivo?: string };
    expect(resposta.status).toBe(200);
    expect(dados).toMatchObject({ ok: true, state: 'pausada', motivo: 'deliver_agendado' });
    expect(estado.alarme()).not.toBeNull();

    await agente.alarm();
    const final = (await estado.storage.get('task')) as { stage: string; state: string };
    expect(final).toMatchObject({ stage: 'review', state: 'pausada' });
    expect(await estado.storage.get('deliver_pendente')).toBe(true);
    expect(await estado.storage.get('invalidacao_seguranca')).toBeUndefined();
    expect(estado.alarme()).toBeNull();
    expect(chamadas.some((chamada) => chamada.url.endsWith('/graphql'))).toBe(true);
    const gate = chamadas.find(
      (chamada) => chamada.url.endsWith('/check-runs') && chamada.init?.method === 'POST',
    );
    expect(JSON.parse(String(gate?.init?.body))).toMatchObject({ conclusion: 'failure' });
  });

  it('reagenda invalidação segura do hold quando a API falha', async () => {
    githubPadrao({ hold: true, falharInvalidez: true });
    const estado = estadoDoFalso();
    const banco = bancoFalso();
    const agente = new JobAgent(estado.state, {
      DB: banco.banco,
      GITHUB_TOKEN: 'ghs_teste',
    } as unknown as Env);
    await estado.storage.put('task', { ...tarefa, stage: 'deliver', state: 'pausada' });

    await agente.fetch(
      new Request('https://job/enqueue', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          ...tarefa,
          stage: 'deliver',
          seguranca: true,
          motivoSeguranca: 'hold adicionado ao PR',
        }),
      }),
    );
    const alarmeInicial = estado.alarme();
    await agente.alarm();
    const seguranca = (await estado.storage.get('invalidacao_seguranca')) as {
      tentativa?: number;
    };

    expect(alarmeInicial).not.toBeNull();
    expect(seguranca.tentativa).toBe(1);
    expect(estado.alarme()).not.toBeNull();
    expect(estado.alarme()).not.toBe(alarmeInicial);
  });

  it('invalida hold no head atual quando o PR muda durante o retry', async () => {
    const chamadas = githubPadrao({ hold: true, headSha: 'novo-sha' });
    const estado = estadoDoFalso();
    const banco = bancoFalso();
    const agente = new JobAgent(estado.state, {
      DB: banco.banco,
      GITHUB_TOKEN: 'ghs_teste',
    } as unknown as Env);
    await estado.storage.put('task', { ...tarefa, stage: 'deliver', state: 'pausada' });

    await agente.fetch(
      new Request('https://job/enqueue', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          ...tarefa,
          stage: 'deliver',
          seguranca: true,
          motivoSeguranca: 'hold adicionado ao PR',
        }),
      }),
    );
    await agente.alarm();

    expect(chamadas.some((chamada) => chamada.url.endsWith('/graphql'))).toBe(true);
    const gate = chamadas.find(
      (chamada) => chamada.url.endsWith('/check-runs') && chamada.init?.method === 'POST',
    );
    expect(JSON.parse(String(gate?.init?.body))).toMatchObject({
      head_sha: 'novo-sha',
      conclusion: 'failure',
    });
  });

  it('mantém alarme de invalidação segura ao pausar a tarefa', async () => {
    const chamadas = githubPadrao({ hold: true });
    const estado = estadoDoFalso();
    const banco = bancoFalso();
    const agente = new JobAgent(estado.state, {
      DB: banco.banco,
      GITHUB_TOKEN: 'ghs_teste',
    } as unknown as Env);
    await estado.storage.put('task', { ...tarefa, stage: 'review', state: 'recebida' });

    await agente.fetch(
      new Request('https://job/enqueue', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          ...tarefa,
          stage: 'deliver',
          seguranca: true,
          motivoSeguranca: 'hold adicionado ao PR',
        }),
      }),
    );
    await agente.fetch(new Request('https://job/pause', { method: 'POST' }));
    expect(estado.alarme()).not.toBeNull();
    expect(await estado.storage.get('invalidacao_seguranca')).toBeTruthy();

    await agente.alarm();
    const final = (await estado.storage.get('task')) as { state: string };
    expect(final.state).toBe('pausada');
    expect(await estado.storage.get('invalidacao_seguranca')).toBeUndefined();
    expect(estado.alarme()).toBeNull();
    expect(chamadas.some((chamada) => chamada.url.endsWith('/graphql'))).toBe(true);
  });

  it('não restaura alarme antigo depois que a tarefa reagenda enquanto há segurança pendente', async () => {
    githubPadrao();
    const estado = estadoDoFalso();
    const banco = bancoFalso();
    const agente = new JobAgent(
      estado.state,
      { DB: banco.banco, GITHUB_TOKEN: 'ghs_teste' } as unknown as Env,
      {
        executor: {
          async executar() {
            return { texto: 'STATUS: aprovado\nRESUMO: ok', tokens: 1, minutos: 0 };
          },
        },
      },
    );
    await estado.storage.put('task', {
      ...tarefa,
      stage: 'review',
      state: 'aguardando_ci',
      nextAlarmAt: new Date(Date.now() + 300_000).toISOString(),
    });
    await estado.storage.setAlarm(Date.now() + 300_000);
    const alarmeAntigo = estado.alarme();

    await agente.fetch(
      new Request('https://job/enqueue', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          ...tarefa,
          stage: 'deliver',
          seguranca: true,
          motivoSeguranca: 'hold adicionado ao PR',
        }),
      }),
    );
    await agente.fetch(
      new Request('https://job/enqueue', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...tarefa, stage: 'review' }),
      }),
    );
    await agente.alarm();

    const alarmeDepois = estado.alarme();
    expect(alarmeDepois).not.toBeNull();
    expect(alarmeDepois).toBeLessThan(alarmeAntigo ?? 0);
  });

  it('preserva alarme reagendado quando o retry da invalidação falha', async () => {
    let liberar!: () => void;
    const bloqueio = new Promise<void>((resolver) => {
      liberar = resolver;
    });
    let sinalizar!: () => void;
    const fetchIniciado = new Promise<void>((resolver) => {
      sinalizar = resolver;
    });
    let chamadasPr = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request) => {
        const texto = String(url);
        if (texto.endsWith('/pulls/1')) {
          chamadasPr += 1;
          if (chamadasPr === 1) {
            sinalizar();
            await bloqueio;
            return new Response('{}', { status: 500 });
          }
          return new Response(
            JSON.stringify({
              state: 'open',
              merged: false,
              head: { sha: 'abc123' },
              labels: [],
            }),
            { headers: { 'content-type': 'application/json' } },
          );
        }
        return new Response('{}', { headers: { 'content-type': 'application/json' } });
      }),
    );
    const estado = estadoDoFalso();
    const banco = bancoFalso();
    const agente = new JobAgent(estado.state, {
      DB: banco.banco,
      GITHUB_TOKEN: 'ghs_teste',
    } as unknown as Env);
    await estado.storage.put('task', {
      ...tarefa,
      stage: 'review',
      state: 'aguardando_ci',
      nextAlarmAt: new Date(Date.now() + 300_000).toISOString(),
    });
    await estado.storage.setAlarm(Date.now() + 300_000);
    const alarmeAntigo = estado.alarme() ?? 0;

    await agente.fetch(
      new Request('https://job/enqueue', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          ...tarefa,
          stage: 'deliver',
          seguranca: true,
          motivoSeguranca: 'hold adicionado ao PR',
        }),
      }),
    );
    const alarmeSeguranca = agente.alarm();
    await fetchIniciado;
    await agente.fetch(
      new Request('https://job/enqueue', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...tarefa, stage: 'review' }),
      }),
    );
    liberar();
    await alarmeSeguranca;

    const seguranca = (await estado.storage.get('invalidacao_seguranca')) as {
      alarmeTarefa?: number;
      tentativa?: number;
    };
    expect(seguranca.tentativa).toBe(1);
    expect(seguranca.alarmeTarefa).toBeLessThan(alarmeAntigo);
    expect(seguranca.alarmeTarefa).toBeGreaterThan(Date.now() - 5_000);

    await agente.alarm();
    const alarmeDepois = estado.alarme();
    expect(alarmeDepois).not.toBeNull();
    expect(alarmeDepois).toBeLessThan(alarmeAntigo);
    expect(await estado.storage.get('invalidacao_seguranca')).toBeUndefined();
  });

  it('substitui echo pendente por deliver no mesmo DO', async () => {
    const { agente, estado } = criarAgente();
    const enfileirar = (stage: string) =>
      agente.fetch(
        new Request('https://job/enqueue', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ...tarefa, stage }),
        }),
      );

    await enfileirar('echo');
    await enfileirar('deliver');

    const final = (await estado.storage.get('task')) as { stage: string; state: string };
    expect(final.stage).toBe('deliver');
    expect(final.state).toBe('recebida');
  });

  it('corrige na mesma branch sem abrir outro PR', async () => {
    const chamadas: Array<{ caminho: string; corpo: Record<string, unknown> }> = [];
    const sandbox = {
      async fetch(url: string, init?: RequestInit) {
        const caminho = new URL(url).pathname;
        chamadas.push({ caminho, corpo: JSON.parse(String(init?.body ?? '{}')) });
        let dados: unknown = { exitCode: 0, stdout: '', stderr: '' };
        if (caminho === '/clone') dados = { clone: { exitCode: 0 }, checkout: null };
        if (caminho === '/diff') dados = { status: ' M x', stat: '1 file changed', diff: 'diff' };
        return new Response(JSON.stringify(dados), {
          headers: { 'content-type': 'application/json' },
        });
      },
    } as unknown as Fetcher;

    const fetchFalso = vi.fn(
      async () => new Response('{}', { headers: { 'content-type': 'application/json' } }),
    );
    vi.stubGlobal('fetch', fetchFalso);

    const estado = estadoDoFalso();
    const env = {
      DB: bancoFalso().banco,
      SANDBOX_WORKER: sandbox,
      GITHUB_TOKEN: 'ghs_teste',
      OPENCODE_API_KEY: 'chave_teste',
    } as unknown as Env;
    const agente = new JobAgent(estado.state, env);

    await agente.fetch(
      pedidoTarefa({ ...tarefa, stage: 'implement', prompt: 'corrija', rodada: 1 }),
    );

    expect(chamadas.find((chamada) => chamada.caminho === '/clone')?.corpo).toMatchObject({
      existente: true,
    });
    expect(chamadas.some((chamada) => chamada.caminho === '/push')).toBe(true);
    expect(fetchFalso).not.toHaveBeenCalled();
    const final = (await estado.storage.get('task')) as { stage: string };
    expect(final.stage).toBe('qa');
  });

  it('para em aguardando_humano quando o orçamento estoura', async () => {
    const corposDoAgente: Array<Record<string, unknown>> = [];
    const sandbox = {
      async fetch(url: string, init?: RequestInit) {
        const caminho = new URL(url).pathname;
        if (caminho === '/clone') {
          return new Response(
            JSON.stringify({ clone: { exitCode: 0 }, checkout: { exitCode: 0 } }),
            {
              headers: { 'content-type': 'application/json' },
            },
          );
        }
        if (caminho === '/agent') {
          corposDoAgente.push(JSON.parse(String(init?.body ?? '{}')));
          return new Response(
            JSON.stringify({ exitCode: 124, stdout: '', stderr: 'comando excedeu o tempo limite' }),
            { headers: { 'content-type': 'application/json' } },
          );
        }
        return new Response(JSON.stringify({ exitCode: 0 }), {
          headers: { 'content-type': 'application/json' },
        });
      },
    } as unknown as Fetcher;

    const estado = estadoDoFalso();
    const banco = bancoFalso();
    const env = {
      DB: banco.banco,
      SANDBOX_WORKER: sandbox,
      GITHUB_TOKEN: 'ghs_teste',
      OPENCODE_API_KEY: 'chave_teste',
    } as unknown as Env;
    const agente = new JobAgent(estado.state, env);

    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } }),
      ),
    );

    await agente.fetch(
      pedidoTarefa({
        ...tarefa,
        stage: 'implement',
        prompt: 'faça a tarefa',
        budgetMinutes: 5,
        budgetTokens: 1000,
      }),
    );
    const final = (await estado.storage.get('task')) as { state: string };

    expect(final.state).toBe('aguardando_humano');
    expect(estado.alarme()).toBeNull();
    expect(corposDoAgente[0]).toMatchObject({ timeoutMs: 300_000, maxTokens: 1000 });
  });
});
