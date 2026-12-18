import { afterEach, describe, expect, it, vi } from 'vitest';
import { JobAgent } from '../src/agent';
import type { Env } from '../src/env';
import worker from '../src/index';
import { limparCacheVerificacao } from '../src/verificacao';
import { estadoDoFalso, namespaceFalso } from './helpers/fakes';

interface OpcoesBanco {
  changes?: number;
  resultados?: unknown[];
  primeiro?: unknown;
  controles?: Map<string, string>;
}

function bancoFalso(opcoes: OpcoesBanco = {}) {
  const chamadas: Array<{ sql: string; args: unknown[] }> = [];

  const banco = {
    prepare(sql: string) {
      let args: unknown[] = [];
      const stmt = {
        bind(...valores: unknown[]) {
          args = valores;
          return stmt;
        },
        async run() {
          chamadas.push({ sql, args });
          return {
            success: true,
            meta: { changes: opcoes.changes ?? 1, last_row_id: 7 },
            results: [],
          };
        },
        async all() {
          chamadas.push({ sql, args });
          return { success: true, meta: {}, results: opcoes.resultados ?? [] };
        },
        async first() {
          chamadas.push({ sql, args });
          if (sql.includes('FROM controls')) {
            const valor = opcoes.controles?.get(String(args[0]));
            return valor === undefined ? null : { value: valor };
          }
          return opcoes.primeiro ?? null;
        },
      };
      return stmt;
    },
  };

  return { banco: banco as unknown as D1Database, chamadas };
}

function jobsFalso() {
  const chamadas: Array<{ name: string; url: string; init?: RequestInit }> = [];
  const namespace = {
    idFromName(name: string) {
      return { name };
    },
    get(id: { name: string }) {
      return {
        async fetch(url: string, init?: RequestInit) {
          chamadas.push({ name: id.name, url, init });
          return new Response(JSON.stringify({ ok: true }), {
            headers: { 'content-type': 'application/json' },
          });
        },
      };
    },
  } as unknown as DurableObjectNamespace;
  return { namespace, chamadas };
}

function ambiente(banco: D1Database, extra: Partial<Env> = {}): Env {
  return {
    DB: banco,
    JOBS: jobsFalso().namespace,
    SANDBOX_WORKER: fetcherFalso().fetcher,
    ...extra,
  };
}

function fetcherFalso() {
  const chamadas: Array<{ url: string; init?: RequestInit }> = [];
  const fetcher = {
    async fetch(url: string, init?: RequestInit) {
      chamadas.push({ url, init });
      return new Response(JSON.stringify({ exitCode: 0, stdout: '', stderr: '' }), {
        headers: { 'content-type': 'application/json' },
      });
    },
  } as unknown as Fetcher;
  return { fetcher, chamadas };
}

async function assinarGithub(segredo: string, corpo: string): Promise<string> {
  const chave = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(segredo),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const assinatura = await crypto.subtle.sign('HMAC', chave, new TextEncoder().encode(corpo));
  return `sha256=${[...new Uint8Array(assinatura)].map((byte) => byte.toString(16).padStart(2, '0')).join('')}`;
}

async function chaveDiscord() {
  const par = (await crypto.subtle.generateKey({ name: 'Ed25519' }, true, [
    'sign',
    'verify',
  ])) as CryptoKeyPair;
  const publica = new Uint8Array(
    (await crypto.subtle.exportKey('raw', par.publicKey)) as ArrayBuffer,
  );
  const hex = (bytes: Uint8Array) =>
    [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  return { par, publica: hex(publica), hex };
}

function pedido(caminho: string, init?: RequestInit): Request {
  return new Request(`https://fabrica.test${caminho}`, init);
}

async function interacaoDiscord(
  corpo: unknown,
  opcoes: {
    banco: D1Database;
    env?: Partial<Env>;
    contexto?: ExecutionContext;
  } = { banco: bancoFalso().banco },
): Promise<Response> {
  const { par, publica, hex } = await chaveDiscord();
  const texto = JSON.stringify(corpo);
  const timestamp = '1700000000';
  const assinatura = await crypto.subtle.sign(
    { name: 'Ed25519' },
    par.privateKey,
    new TextEncoder().encode(`${timestamp}${texto}`),
  );

  return worker.fetch(
    pedido('/discord', {
      method: 'POST',
      body: texto,
      headers: {
        'x-signature-timestamp': timestamp,
        'x-signature-ed25519': hex(new Uint8Array(assinatura)),
      },
    }),
    ambiente(opcoes.banco, { DISCORD_PUBLIC_KEY: publica, ...opcoes.env }),
    opcoes.contexto,
  );
}

describe('rotas básicas', () => {
  it('responde /health', async () => {
    const { banco } = bancoFalso();
    const resposta = await worker.fetch(pedido('/health'), ambiente(banco));
    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toMatchObject({ status: 'ok' });
  });

  it('devolve 404 para rota desconhecida', async () => {
    const { banco } = bancoFalso();
    const resposta = await worker.fetch(pedido('/nada'), ambiente(banco));
    expect(resposta.status).toBe(404);
  });
});

describe('rota do sandbox', () => {
  function executar(
    banco: D1Database,
    extra: Partial<Env>,
    corpo: unknown,
    headers: Record<string, string> = {},
  ): Promise<Response> {
    return worker.fetch(
      pedido('/sandbox', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...headers },
        body: JSON.stringify(corpo),
      }),
      ambiente(banco, extra),
    );
  }

  it('exige STATUS_TOKEN configurado', async () => {
    const { banco } = bancoFalso();
    expect((await executar(banco, {}, { argv: ['uname'] })).status).toBe(503);
  });

  it('rejeita sem token', async () => {
    const { banco } = bancoFalso();
    expect((await executar(banco, { STATUS_TOKEN: 'x' }, { argv: ['uname'] })).status).toBe(401);
  });

  it('exige o nome da tarefa', async () => {
    const { banco } = bancoFalso();
    const resposta = await executar(
      banco,
      { STATUS_TOKEN: 'x' },
      { argv: ['uname'] },
      { authorization: 'Bearer x' },
    );
    expect(resposta.status).toBe(400);
  });

  it('encaminha para o container da tarefa', async () => {
    const { banco } = bancoFalso();
    const sandbox = fetcherFalso();
    const resposta = await executar(
      banco,
      { STATUS_TOKEN: 'x', SANDBOX_WORKER: sandbox.fetcher },
      { tarefa: 'job-1', argv: ['uname'] },
      { authorization: 'Bearer x' },
    );

    expect(resposta.status).toBe(200);
    expect(sandbox.chamadas[0]?.url).toContain('/exec');
    expect(String(sandbox.chamadas[0]?.init?.body)).toContain('job-1');
  });
});

describe('rota de clone do sandbox', () => {
  function clonar(
    banco: D1Database,
    extra: Partial<Env>,
    corpo: unknown,
    headers: Record<string, string> = {},
  ): Promise<Response> {
    return worker.fetch(
      pedido('/sandbox/clone', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...headers },
        body: JSON.stringify(corpo),
      }),
      ambiente(banco, extra),
    );
  }

  it('exige STATUS_TOKEN configurado', async () => {
    const { banco } = bancoFalso();
    expect((await clonar(banco, {}, { tarefa: 'job-1', repo: 'a/b' })).status).toBe(503);
  });

  it('rejeita sem token', async () => {
    const { banco } = bancoFalso();
    expect(
      (await clonar(banco, { STATUS_TOKEN: 'x' }, { tarefa: 'job-1', repo: 'a/b' })).status,
    ).toBe(401);
  });

  it('exige o repositório', async () => {
    const { banco } = bancoFalso();
    const resposta = await clonar(
      banco,
      { STATUS_TOKEN: 'x' },
      { tarefa: 'job-1' },
      { authorization: 'Bearer x' },
    );
    expect(resposta.status).toBe(400);
  });

  it('encaminha com o token do GitHub da fábrica, ignorando o token do chamador', async () => {
    const { banco } = bancoFalso();
    const sandbox = fetcherFalso();
    const resposta = await clonar(
      banco,
      { STATUS_TOKEN: 'x', GITHUB_TOKEN: 'ghs_interno', SANDBOX_WORKER: sandbox.fetcher },
      { tarefa: 'job-1', repo: 'Canal-Margem/canal-margem', token: 'token_do_chamador' },
      { authorization: 'Bearer x' },
    );

    expect(resposta.status).toBe(200);
    expect(sandbox.chamadas[0]?.url).toContain('/clone');
    const corpo = String(sandbox.chamadas[0]?.init?.body);
    expect(corpo).toContain('ghs_interno');
    expect(corpo).not.toContain('token_do_chamador');
  });

  it('devolve 503 quando não há token do GitHub', async () => {
    const { banco } = bancoFalso();
    const resposta = await clonar(
      banco,
      { STATUS_TOKEN: 'x' },
      { tarefa: 'job-1', repo: 'a/b' },
      { authorization: 'Bearer x' },
    );
    expect(resposta.status).toBe(503);
  });
});

describe('rota de agente do sandbox', () => {
  function rodar(
    banco: D1Database,
    extra: Partial<Env>,
    corpo: unknown,
    headers: Record<string, string> = {},
  ): Promise<Response> {
    return worker.fetch(
      pedido('/sandbox/agent', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...headers },
        body: JSON.stringify(corpo),
      }),
      ambiente(banco, extra),
    );
  }

  it('exige STATUS_TOKEN configurado', async () => {
    const { banco } = bancoFalso();
    expect((await rodar(banco, {}, { tarefa: 'job-1', prompt: 'x' })).status).toBe(503);
  });

  it('rejeita sem token', async () => {
    const { banco } = bancoFalso();
    expect(
      (await rodar(banco, { STATUS_TOKEN: 'x' }, { tarefa: 'job-1', prompt: 'x' })).status,
    ).toBe(401);
  });

  it('exige o prompt', async () => {
    const { banco } = bancoFalso();
    const resposta = await rodar(
      banco,
      { STATUS_TOKEN: 'x' },
      { tarefa: 'job-1' },
      { authorization: 'Bearer x' },
    );
    expect(resposta.status).toBe(400);
  });

  it('devolve 503 quando a chave do modelo não está configurada', async () => {
    const { banco } = bancoFalso();
    const resposta = await rodar(
      banco,
      { STATUS_TOKEN: 'x' },
      { tarefa: 'job-1', prompt: 'x' },
      { authorization: 'Bearer x' },
    );
    expect(resposta.status).toBe(503);
  });

  it('encaminha com a chave do modelo da fábrica, ignorando o token do chamador', async () => {
    const { banco } = bancoFalso();
    const sandbox = fetcherFalso();
    const resposta = await rodar(
      banco,
      { STATUS_TOKEN: 'x', OPENCODE_API_KEY: 'chave_interna', SANDBOX_WORKER: sandbox.fetcher },
      { tarefa: 'job-1', prompt: 'implemente', token: 'token_do_chamador' },
      { authorization: 'Bearer x' },
    );

    expect(resposta.status).toBe(200);
    expect(sandbox.chamadas[0]?.url).toContain('/agent');
    const corpo = String(sandbox.chamadas[0]?.init?.body);
    expect(corpo).toContain('chave_interna');
    expect(corpo).not.toContain('token_do_chamador');
  });
});

describe('rota do implementador', () => {
  function sandboxRoteado(respostas: Record<string, unknown>) {
    const chamadas: Array<{ caminho: string; corpo: Record<string, unknown> }> = [];
    const fetcher = {
      async fetch(url: string, init?: RequestInit) {
        const caminho = new URL(url).pathname;
        chamadas.push({ caminho, corpo: JSON.parse(String(init?.body ?? '{}')) });
        const dados = respostas[caminho] ?? { exitCode: 0, stdout: '', stderr: '' };
        return new Response(JSON.stringify(dados), {
          headers: { 'content-type': 'application/json' },
        });
      },
    } as unknown as Fetcher;
    return { fetcher, chamadas };
  }

  function githubFalso(listaDePrs: unknown[] = []) {
    const chamadas: Array<{ url: string; init?: RequestInit }> = [];
    vi.stubGlobal('fetch', async (url: string | URL | Request, init?: RequestInit) => {
      const texto = String(url);
      chamadas.push({ url: texto, init });
      if (texto.includes('/pulls?') && init?.method !== 'POST') {
        return new Response(JSON.stringify(listaDePrs), {
          headers: { 'content-type': 'application/json' },
        });
      }
      if (texto.endsWith('/pulls')) {
        return new Response(
          JSON.stringify({ number: 99, html_url: 'https://github.com/x/y/pull/99' }),
          {
            status: 201,
            headers: { 'content-type': 'application/json' },
          },
        );
      }
      return new Response('{}', { headers: { 'content-type': 'application/json' } });
    });
    return { chamadas };
  }

  afterEach(() => vi.unstubAllGlobals());

  function rodar(
    banco: D1Database,
    extra: Partial<Env>,
    corpo: unknown,
    headers: Record<string, string> = {},
  ): Promise<Response> {
    return worker.fetch(
      pedido('/sandbox/implementar', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...headers },
        body: JSON.stringify(corpo),
      }),
      ambiente(banco, extra),
    );
  }

  const base: Partial<Env> = {
    STATUS_TOKEN: 'x',
    GITHUB_TOKEN: 'ghs_teste',
    OPENCODE_API_KEY: 'chave_teste',
  };

  it('exige STATUS_TOKEN configurado', async () => {
    const { banco } = bancoFalso();
    expect((await rodar(banco, {}, { tarefa: 't', repo: 'a/b', prompt: 'p' })).status).toBe(503);
  });

  it('exige o prompt', async () => {
    const { banco } = bancoFalso();
    const resposta = await rodar(
      banco,
      base,
      { tarefa: 't', repo: 'a/b' },
      { authorization: 'Bearer x' },
    );
    expect(resposta.status).toBe(400);
  });

  it('executa o ciclo e abre o PR', async () => {
    const { banco } = bancoFalso();
    const sandbox = sandboxRoteado({
      '/clone': { clone: { exitCode: 0 }, checkout: { exitCode: 0 } },
      '/diff': { status: ' M a.txt', stat: '1 file changed', diff: 'diff' },
    });
    const github = githubFalso();

    const resposta = await rodar(
      banco,
      { ...base, SANDBOX_WORKER: sandbox.fetcher },
      { tarefa: 'job-1', repo: 'Canal-Margem/canal-margem', prompt: 'faça' },
      { authorization: 'Bearer x' },
    );

    const corpo = (await resposta.json()) as { estado: string; pr: { numero: number } };
    expect(resposta.status).toBe(200);
    expect(corpo.estado).toBe('pr_aberto');
    expect(corpo.pr.numero).toBe(99);
    expect(sandbox.chamadas.map((chamada) => chamada.caminho)).toEqual([
      '/clone',
      '/agent',
      '/diff',
      '/exec',
      '/commit',
      '/push',
    ]);
    const criacao = github.chamadas.find(
      (chamada) => chamada.init?.method === 'POST' && chamada.url.endsWith('/pulls'),
    );
    expect(criacao?.url).toContain('/repos/Canal-Margem/canal-margem/pulls');
    const corpoPr = JSON.parse(String(criacao?.init?.body)) as { head: string };
    expect(corpoPr.head).toBe('fabrica/job-1');
  });

  it('reaproveita o PR aberto no retry, sem refazer o trabalho', async () => {
    const { banco } = bancoFalso();
    const sandbox = sandboxRoteado({});
    githubFalso([{ number: 42, html_url: 'https://github.com/Canal-Margem/canal-margem/pull/42' }]);

    const resposta = await rodar(
      banco,
      { ...base, SANDBOX_WORKER: sandbox.fetcher },
      { tarefa: 'job-1', repo: 'Canal-Margem/canal-margem', prompt: 'faça' },
      { authorization: 'Bearer x' },
    );

    const corpo = (await resposta.json()) as {
      estado: string;
      idempotente?: boolean;
      pr: { numero: number };
    };
    expect(corpo.estado).toBe('pr_aberto');
    expect(corpo.idempotente).toBe(true);
    expect(corpo.pr.numero).toBe(42);
    expect(sandbox.chamadas).toHaveLength(0);
  });

  it('falha quando a consulta de PR existente dá erro', async () => {
    const { banco } = bancoFalso();
    const sandbox = sandboxRoteado({});
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response('{}', {
            status: 401,
            headers: { 'content-type': 'application/json' },
          }),
      ),
    );

    const resposta = await rodar(
      banco,
      { ...base, SANDBOX_WORKER: sandbox.fetcher },
      { tarefa: 'job-1', repo: 'Canal-Margem/canal-margem', prompt: 'faça' },
      { authorization: 'Bearer x' },
    );

    expect(resposta.status).toBe(502);
    expect(sandbox.chamadas).toHaveLength(0);
  });

  it('repassa o orçamento de minutos ao sandbox', async () => {
    const { banco } = bancoFalso();
    const sandbox = sandboxRoteado({
      '/clone': { clone: { exitCode: 0 }, checkout: { exitCode: 0 } },
      '/diff': { status: '', stat: '', diff: '' },
    });
    githubFalso();

    await rodar(
      banco,
      { ...base, SANDBOX_WORKER: sandbox.fetcher },
      { tarefa: 'job-1', repo: 'a/b', prompt: 'faça', minutos: 30 },
      { authorization: 'Bearer x' },
    );

    const chamadaAgente = sandbox.chamadas.find((chamada) => chamada.caminho === '/agent');
    expect(chamadaAgente?.corpo).toMatchObject({ timeoutMs: 1_800_000 });
  });

  it('mapeia orçamento de tokens estourado para orcamento_excedido', async () => {
    const { banco } = bancoFalso();
    const sandbox = sandboxRoteado({
      '/clone': { clone: { exitCode: 0 }, checkout: { exitCode: 0 } },
      '/agent': { exitCode: 143, excedido: true, motivo: 'tokens=1000 custo=0' },
    });
    githubFalso();

    const resposta = await rodar(
      banco,
      { ...base, SANDBOX_WORKER: sandbox.fetcher },
      { tarefa: 'job-1', repo: 'a/b', prompt: 'faça', maxTokens: 1000 },
      { authorization: 'Bearer x' },
    );

    expect(resposta.status).toBe(504);
    expect(((await resposta.json()) as { estado: string }).estado).toBe('orcamento_excedido');
    expect(sandbox.chamadas.some((chamada) => chamada.caminho === '/push')).toBe(false);
  });

  it('sanitiza o id da tarefa no nome da branch', async () => {
    const { banco } = bancoFalso();
    const sandbox = sandboxRoteado({
      '/clone': { clone: { exitCode: 0 }, checkout: { exitCode: 0 } },
      '/diff': { status: '', stat: '', diff: '' },
    });
    githubFalso();

    await rodar(
      banco,
      { ...base, SANDBOX_WORKER: sandbox.fetcher },
      {
        tarefa: 'Canal-Margem/canal-margem#issue-5@abc',
        repo: 'Canal-Margem/canal-margem',
        prompt: 'faça',
      },
      { authorization: 'Bearer x' },
    );

    const clone = sandbox.chamadas.find((chamada) => chamada.caminho === '/clone');
    expect(clone?.corpo.branch).toBe('fabrica/Canal-Margem-canal-margem-issue-5-abc');
  });

  it('rejeita orçamento acima do teto', async () => {
    const { banco } = bancoFalso();
    const resposta = await rodar(
      banco,
      base,
      { tarefa: 'job-1', repo: 'a/b', prompt: 'faça', minutos: 31 },
      { authorization: 'Bearer x' },
    );
    expect(resposta.status).toBe(400);
  });

  it('para sem commit quando o agente não altera nada', async () => {
    const { banco } = bancoFalso();
    const sandbox = sandboxRoteado({
      '/clone': { clone: { exitCode: 0 }, checkout: { exitCode: 0 } },
      '/diff': { status: '', stat: '', diff: '' },
    });
    githubFalso();

    const resposta = await rodar(
      banco,
      { ...base, SANDBOX_WORKER: sandbox.fetcher },
      { tarefa: 'job-1', repo: 'a/b', prompt: 'faça' },
      { authorization: 'Bearer x' },
    );

    expect(((await resposta.json()) as { estado: string }).estado).toBe('sem_alteracoes');
    expect(sandbox.chamadas.some((chamada) => chamada.caminho === '/commit')).toBe(false);
    expect(sandbox.chamadas.some((chamada) => chamada.caminho === '/push')).toBe(false);
  });

  it('não faz push quando a validação falha', async () => {
    const { banco } = bancoFalso();
    const sandbox = sandboxRoteado({
      '/clone': { clone: { exitCode: 0 }, checkout: { exitCode: 0 } },
      '/diff': { status: ' M a.txt', stat: '1 file changed', diff: 'diff' },
      '/exec': { exitCode: 1, stdout: '', stderr: 'erro' },
    });
    githubFalso();

    const resposta = await rodar(
      banco,
      { ...base, SANDBOX_WORKER: sandbox.fetcher },
      { tarefa: 'job-1', repo: 'a/b', prompt: 'faça' },
      { authorization: 'Bearer x' },
    );

    expect(resposta.status).toBe(422);
    expect(sandbox.chamadas.some((chamada) => chamada.caminho === '/push')).toBe(false);
  });
});

describe('rota do batedor', () => {
  it('exige STATUS_TOKEN configurado', async () => {
    const { banco } = bancoFalso();
    const resposta = await worker.fetch(
      pedido('/batedor', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ tarefa: 't', repo: 'a/b', fontes: ['https://x.test'] }),
      }),
      ambiente(banco),
    );
    expect(resposta.status).toBe(503);
  });

  it('exige fontes', async () => {
    const { banco } = bancoFalso();
    const resposta = await worker.fetch(
      pedido('/batedor', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Bearer x' },
        body: JSON.stringify({ tarefa: 't', repo: 'a/b' }),
      }),
      ambiente(banco, { STATUS_TOKEN: 'x' }),
    );
    expect(resposta.status).toBe(400);
  });

  it('despacha a tarefa do batedor', async () => {
    const { banco } = bancoFalso();
    const jobs = jobsFalso();
    const resposta = await worker.fetch(
      pedido('/batedor', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Bearer x' },
        body: JSON.stringify({
          tarefa: 't',
          repo: 'Canal-Margem/canal-margem',
          fontes: ['https://x.test'],
        }),
      }),
      ambiente(banco, { STATUS_TOKEN: 'x', JOBS: jobs.namespace }),
    );

    expect(resposta.status).toBe(202);
    expect(jobs.chamadas[0]?.name).toContain('Canal-Margem/canal-margem#0@batedor-');
  });
});

describe('verificação pós-deploy', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    limparCacheVerificacao();
  });

  it('registra URL, status e conteúdo dos alvos', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request) => {
        const texto = String(url);
        if (texto.includes('fabrica.')) {
          return new Response('{"status":"ok","servico":"canal-margem-fabrica"}', {
            headers: { 'content-type': 'application/json' },
          });
        }
        return new Response('<html><body>margem</body></html>', {
          headers: { 'content-type': 'text/html' },
        });
      }),
    );

    const { banco } = bancoFalso();
    const resposta = await worker.fetch(pedido('/verificacao'), ambiente(banco));
    const corpo = (await resposta.json()) as {
      ok: boolean;
      alvos: Array<{ nome: string; url: string; status: number; ok: boolean; conteudo: string }>;
    };

    expect(resposta.status).toBe(200);
    expect(corpo.ok).toBe(true);
    expect(corpo.alvos[0]).toMatchObject({ nome: 'fabrica', status: 200, ok: true });
    expect(corpo.alvos[0]?.url).toBe('https://fabrica.canalmargem.com.br/health');
    expect(corpo.alvos[1]?.conteudo).toContain('<html');
  });

  it('responde 502 quando um alvo falha', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request) =>
        String(url).includes('fabrica.')
          ? new Response('{"status":"ok"}', { headers: { 'content-type': 'application/json' } })
          : new Response('erro interno', { status: 500 }),
      ),
    );

    const { banco } = bancoFalso();
    const resposta = await worker.fetch(pedido('/verificacao'), ambiente(banco));
    expect(resposta.status).toBe(502);
  });

  it('usa cache curto entre chamadas', async () => {
    const fetchFalso = vi.fn(
      async (url: string | URL | Request) =>
        new Response(String(url).includes('fabrica.') ? '{"status":"ok"}' : '<html>', {
          headers: { 'content-type': 'text/plain' },
        }),
    );
    vi.stubGlobal('fetch', fetchFalso);

    const { banco } = bancoFalso();
    await worker.fetch(pedido('/verificacao'), ambiente(banco));
    await worker.fetch(pedido('/verificacao'), ambiente(banco));

    // Só o site é buscado (a fábrica é verificada em processo); a segunda chamada vem do cache.
    expect(fetchFalso).toHaveBeenCalledTimes(1);
  });

  it('não cacheia falha e ignora o cache com fresco=1', async () => {
    const fetchFalso = vi.fn(
      async (url: string | URL | Request) =>
        new Response(String(url).includes('fabrica.') ? '{"status":"ok"}' : '<html>', {
          headers: { 'content-type': 'text/plain' },
        }),
    );
    vi.stubGlobal('fetch', fetchFalso);

    const { banco } = bancoFalso();
    await worker.fetch(pedido('/verificacao'), ambiente(banco));
    await worker.fetch(pedido('/verificacao?fresco=1'), ambiente(banco));

    expect(fetchFalso).toHaveBeenCalledTimes(2);
  });
});

describe('cron do batedor', () => {
  afterEach(() => vi.unstubAllGlobals());

  function contextoFalso() {
    const promessas: Promise<unknown>[] = [];
    const ctx = {
      waitUntil: (promessa: Promise<unknown>) => {
        promessas.push(promessa);
      },
    } as unknown as ExecutionContext;
    return { ctx, promessas };
  }

  const controlador = {
    cron: '0 11 * * *',
    scheduledTime: 123,
    noRetry: () => undefined,
  } as unknown as ScheduledController;

  it('despacha o batedor com as fontes configuradas', async () => {
    const { banco } = bancoFalso();
    const jobs = jobsFalso();
    const { ctx, promessas } = contextoFalso();

    await worker.scheduled(
      controlador,
      ambiente(banco, {
        JOBS: jobs.namespace,
        BATEDOR_REPO: 'Canal-Margem/canal-margem',
        BATEDOR_FONTES: 'https://a.test, https://b.test',
      }),
      ctx,
    );
    await Promise.all(promessas);

    expect(jobs.chamadas[0]?.name).toContain('Canal-Margem/canal-margem#0@cron-123');
    const corpo = JSON.parse(String(jobs.chamadas[0]?.init?.body)) as {
      stage?: string;
      fontes?: string[];
    };
    expect(corpo).toMatchObject({
      stage: 'scout',
      fontes: ['https://a.test', 'https://b.test'],
    });
  });

  it('despacha sem fontes configuradas para triar alertas', async () => {
    const { banco } = bancoFalso();
    const jobs = jobsFalso();
    const { ctx, promessas } = contextoFalso();

    await worker.scheduled(
      controlador,
      ambiente(banco, { JOBS: jobs.namespace, BATEDOR_REPO: 'a/b', BATEDOR_FONTES: '' }),
      ctx,
    );
    await Promise.all(promessas);

    expect(jobs.chamadas).toHaveLength(1);
  });

  it('não despacha com o kill switch ligado', async () => {
    const { banco } = bancoFalso({ controles: new Map([['kill_switch', 'on']]) });
    const jobs = jobsFalso();
    const { ctx, promessas } = contextoFalso();

    await worker.scheduled(
      controlador,
      ambiente(banco, {
        JOBS: jobs.namespace,
        BATEDOR_REPO: 'a/b',
        BATEDOR_FONTES: 'https://x.test',
      }),
      ctx,
    );
    await Promise.all(promessas);

    expect(jobs.chamadas).toHaveLength(0);
  });

  it('envia o digest no cron', async () => {
    const fetchFalso = vi.fn(
      async (_url: string | URL | Request) => new Response(null, { status: 204 }),
    );
    vi.stubGlobal('fetch', fetchFalso);
    const { banco } = bancoFalso();
    const { ctx, promessas } = contextoFalso();

    await worker.scheduled(
      controlador,
      ambiente(banco, { DISCORD_WEBHOOK_FEED: 'https://discord.test/feed' }),
      ctx,
    );
    await Promise.all(promessas);

    expect(fetchFalso).toHaveBeenCalledTimes(1);
    expect(String(fetchFalso.mock.calls[0]?.[0])).toBe('https://discord.test/feed');
  });
});

describe('rota de evals', () => {
  it('exige STATUS_TOKEN configurado', async () => {
    const { banco } = bancoFalso();
    const resposta = await worker.fetch(
      pedido('/evals', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ repo: 'a/b' }),
      }),
      ambiente(banco),
    );
    expect(resposta.status).toBe(503);
  });

  it('despacha a suíte de evals', async () => {
    const { banco } = bancoFalso();
    const jobs = jobsFalso();
    const resposta = await worker.fetch(
      pedido('/evals', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Bearer x' },
        body: JSON.stringify({ repo: 'Canal-Margem/canal-margem' }),
      }),
      ambiente(banco, { STATUS_TOKEN: 'x', JOBS: jobs.namespace }),
    );

    expect(resposta.status).toBe(202);
    expect(jobs.chamadas[0]?.name).toContain('Canal-Margem/canal-margem#0@evals-');
  });
});

describe('rota de tarefa local', () => {
  function despachar(
    banco: D1Database,
    extra: Partial<Env>,
    corpo: unknown,
    headers: Record<string, string> = {},
  ): Promise<Response> {
    return worker.fetch(
      pedido('/tarefa', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...headers },
        body: JSON.stringify(corpo),
      }),
      ambiente(banco, extra),
    );
  }

  it('exige STATUS_TOKEN configurado', async () => {
    const { banco } = bancoFalso();
    expect((await despachar(banco, {}, { repo: 'a/b', stage: 'review' })).status).toBe(503);
  });

  it('rejeita sem token', async () => {
    const { banco } = bancoFalso();
    expect(
      (await despachar(banco, { STATUS_TOKEN: 'x' }, { repo: 'a/b', stage: 'review' })).status,
    ).toBe(401);
  });

  it('exige estágio', async () => {
    const { banco } = bancoFalso();
    const resposta = await despachar(
      banco,
      { STATUS_TOKEN: 'x' },
      { repo: 'a/b' },
      { authorization: 'Bearer x' },
    );
    expect(resposta.status).toBe(400);
  });

  it('despacha o estágio ao Durable Object', async () => {
    const { banco } = bancoFalso();
    const jobs = jobsFalso();
    const resposta = await despachar(
      banco,
      { STATUS_TOKEN: 'x', JOBS: jobs.namespace },
      { repo: 'Canal-Margem/canal-margem', stage: 'review', pullRequest: 7, sha: 'abc' },
      { authorization: 'Bearer x' },
    );

    expect(resposta.status).toBe(202);
    expect(jobs.chamadas[0]?.name).toContain('Canal-Margem/canal-margem#7@abc');
  });

  it('repassa a rodada ao Durable Object', async () => {
    const { banco } = bancoFalso();
    const jobs = jobsFalso();
    const resposta = await despachar(
      banco,
      { STATUS_TOKEN: 'x', JOBS: jobs.namespace },
      { repo: 'Canal-Margem/canal-margem', stage: 'implement', issue: 93, sha: 'abc', rodada: 1 },
      { authorization: 'Bearer x' },
    );

    expect(resposta.status).toBe(202);
    expect(jobs.chamadas[0]?.name).toContain('Canal-Margem/canal-margem#issue-93-implement@abc');
    const corpo = JSON.parse(String(jobs.chamadas[0]?.init?.body)) as Record<string, unknown>;
    expect(corpo).toMatchObject({
      rodada: 1,
      id: 'Canal-Margem/canal-margem#issue-93-implement@abc',
    });
  });

  it('rejeita rodada negativa ou fracionária', async () => {
    const { banco } = bancoFalso();
    const jobs = jobsFalso();

    for (const rodada of [-1, 1.5]) {
      const resposta = await despachar(
        banco,
        { STATUS_TOKEN: 'x', JOBS: jobs.namespace },
        { repo: 'Canal-Margem/canal-margem', stage: 'review', pullRequest: 7, sha: 'abc', rodada },
        { authorization: 'Bearer x' },
      );
      expect(resposta.status).toBe(400);
    }

    expect(jobs.chamadas).toHaveLength(0);
  });
});

describe('webhook do GitHub', () => {
  const segredo = 'segredo-de-teste';

  async function enviar(
    banco: D1Database,
    extras: Partial<Env>,
    evento: string,
    delivery: string,
    corpo: unknown,
    contexto?: ExecutionContext,
  ): Promise<Response> {
    const texto = JSON.stringify(corpo);
    return worker.fetch(
      pedido('/github', {
        method: 'POST',
        body: texto,
        headers: {
          'x-github-event': evento,
          'x-github-delivery': delivery,
          'x-hub-signature-256': await assinarGithub(segredo, texto),
        },
      }),
      ambiente(banco, { GITHUB_WEBHOOK_SECRET: segredo, ...extras }),
      contexto,
    );
  }

  it('rejeita assinatura ausente', async () => {
    const { banco } = bancoFalso();
    const resposta = await worker.fetch(
      pedido('/github', { method: 'POST', body: '{}' }),
      ambiente(banco, { GITHUB_WEBHOOK_SECRET: segredo }),
    );
    expect(resposta.status).toBe(401);
  });

  it('aceita ping assinado', async () => {
    const { banco } = bancoFalso();
    const corpo = '{"zen":"mantenha a calma"}';
    const resposta = await worker.fetch(
      pedido('/github', {
        method: 'POST',
        body: corpo,
        headers: {
          'x-github-event': 'ping',
          'x-github-delivery': 'ping-1',
          'x-hub-signature-256': await assinarGithub(segredo, corpo),
        },
      }),
      ambiente(banco, { GITHUB_WEBHOOK_SECRET: segredo }),
    );
    expect(resposta.status).toBe(200);
  });

  it('enfileira job de pull_request aberto', async () => {
    const { banco, chamadas } = bancoFalso();
    const jobs = jobsFalso();
    const corpo = JSON.stringify({
      action: 'opened',
      repository: { full_name: 'Canal-Margem/canal-margem' },
      pull_request: { number: 12, head: { sha: 'abc123' } },
    });
    const resposta = await worker.fetch(
      pedido('/github', {
        method: 'POST',
        body: corpo,
        headers: {
          'x-github-event': 'pull_request',
          'x-github-delivery': 'delivery-1',
          'x-hub-signature-256': await assinarGithub(segredo, corpo),
        },
      }),
      ambiente(banco, { GITHUB_WEBHOOK_SECRET: segredo, JOBS: jobs.namespace }),
    );
    expect(resposta.status).toBe(202);
    expect(chamadas.some((chamada) => chamada.sql.includes('INSERT INTO jobs'))).toBe(true);
    expect(jobs.chamadas).toHaveLength(1);
    expect(jobs.chamadas[0]?.name).toContain('Canal-Margem/canal-margem#12@abc123');
  });

  it('não deixa deliver sobrescrever review pendente em opened + labeled no mesmo SHA', async () => {
    const { banco } = bancoFalso({
      controles: new Map([['revisao_automatica', 'on']]),
    });
    const estado = estadoDoFalso();
    const agente = new JobAgent(estado.state, { DB: banco } as unknown as Env);
    const jobs = namespaceFalso(agente);
    const extras = { JOBS: jobs.namespace };

    const aberto = await enviar(banco, extras, 'pull_request', 'opened-118', {
      action: 'opened',
      repository: { full_name: 'Canal-Margem/canal-margem' },
      pull_request: { number: 118, head: { sha: 'sha118' } },
    });
    expect(aberto.status).toBe(202);

    const rotulado = await enviar(banco, extras, 'pull_request', 'labeled-118', {
      action: 'labeled',
      label: { name: 'risk:high' },
      repository: { full_name: 'Canal-Margem/canal-margem' },
      pull_request: {
        node_id: 'PR_node_118',
        number: 118,
        head: { sha: 'sha118', ref: 'fix/mermaid-markdown-validation' },
      },
    });
    expect(rotulado.status).toBe(202);
    expect(jobs.chamadas).toHaveLength(2);
    expect(jobs.chamadas.every((nome) => nome.includes('#118@sha118'))).toBe(true);

    const tarefa = (await estado.storage.get('task')) as { stage?: string; state?: string };
    expect(tarefa.stage).toBe('review');
    expect(tarefa.state).toBe('recebida');
    expect(await estado.storage.get('deliver_pendente')).toBe(true);
  });

  it('preserva review com opened + labeled concorrentes via waitUntil', async () => {
    const { banco } = bancoFalso({
      controles: new Map([['revisao_automatica', 'on']]),
    });
    const estado = estadoDoFalso();
    const agente = new JobAgent(estado.state, { DB: banco } as unknown as Env);
    const jobs = namespaceFalso(agente);
    const extras = { JOBS: jobs.namespace };
    const promessas: Promise<unknown>[] = [];
    const contexto = {
      waitUntil: (promessa: Promise<unknown>) => {
        promessas.push(promessa);
      },
    } as unknown as ExecutionContext;

    const respostas = await Promise.all([
      enviar(
        banco,
        extras,
        'pull_request',
        'opened-concorrente',
        {
          action: 'opened',
          repository: { full_name: 'Canal-Margem/canal-margem' },
          pull_request: { number: 120, head: { sha: 'sha120' } },
        },
        contexto,
      ),
      enviar(
        banco,
        extras,
        'pull_request',
        'labeled-concorrente',
        {
          action: 'labeled',
          label: { name: 'risk:high' },
          repository: { full_name: 'Canal-Margem/canal-margem' },
          pull_request: {
            node_id: 'PR_node_120',
            number: 120,
            head: { sha: 'sha120', ref: 'fix/teste' },
          },
        },
        contexto,
      ),
    ]);
    await Promise.all(promessas);

    expect(respostas.every((resposta) => resposta.status === 202)).toBe(true);
    const tarefa = (await estado.storage.get('task')) as { stage?: string; state?: string };
    expect(tarefa.stage).toBe('review');
    expect(tarefa.state).toBe('recebida');
  });

  it('cancela o auto-merge quando o PR recebe push novo', async () => {
    const { banco } = bancoFalso();
    const jobs = jobsFalso();
    const chamadas: Array<{ url: string; init?: RequestInit }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        const texto = String(url);
        chamadas.push({ url: texto, init });
        if (texto.endsWith('/pulls/12')) {
          return new Response(JSON.stringify({ head: { sha: 'def456' } }), {
            headers: { 'content-type': 'application/json' },
          });
        }
        return new Response(
          JSON.stringify({
            data: { disablePullRequestAutoMerge: { pullRequest: { number: 12 } } },
          }),
          { headers: { 'content-type': 'application/json' } },
        );
      }),
    );

    const resposta = await enviar(
      banco,
      { JOBS: jobs.namespace, GITHUB_TOKEN: 'x' },
      'pull_request',
      'delivery-sync-1',
      {
        action: 'synchronize',
        repository: { full_name: 'Canal-Margem/canal-margem' },
        pull_request: {
          node_id: 'PR_node_12',
          number: 12,
          head: { sha: 'def456', ref: 'fabrica/teste' },
        },
      },
    );

    expect(resposta.status).toBe(202);
    const graphql = chamadas.find((chamada) => chamada.url.endsWith('/graphql'));
    expect(String(graphql?.init?.body)).toContain('disablePullRequestAutoMerge');
    // A revisão (que encadeia a Entrega) é despachada para rearmar após os gates.
    expect(jobs.chamadas.some((chamada) => chamada.name.includes('#12@def456'))).toBe(true);
  });

  it('evento de push antigo não cancela o auto-merge do SHA novo', async () => {
    const { banco } = bancoFalso();
    const jobs = jobsFalso();
    const graphql: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        const texto = String(url);
        if (texto.endsWith('/pulls/12')) {
          return new Response(JSON.stringify({ head: { sha: 'sha-novo' } }), {
            headers: { 'content-type': 'application/json' },
          });
        }
        if (texto.endsWith('/graphql')) {
          graphql.push(String(init?.body ?? ''));
        }
        return new Response('[]', { headers: { 'content-type': 'application/json' } });
      }),
    );

    const resposta = await enviar(
      banco,
      { JOBS: jobs.namespace, GITHUB_TOKEN: 'x' },
      'pull_request',
      'delivery-sync-5',
      {
        action: 'synchronize',
        repository: { full_name: 'Canal-Margem/canal-margem' },
        pull_request: {
          node_id: 'PR_node_12',
          number: 12,
          head: { sha: 'sha-antigo', ref: 'fabrica/teste' },
        },
      },
    );

    expect(resposta.status).toBe(202);
    expect(graphql.some((corpoGql) => corpoGql.includes('disablePullRequestAutoMerge'))).toBe(
      false,
    );
  });

  it('não mexe no auto-merge de PR fora da fábrica', async () => {
    const { banco } = bancoFalso();
    const jobs = jobsFalso();
    const chamadas: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request) => {
        chamadas.push(String(url));
        return new Response('{}', { headers: { 'content-type': 'application/json' } });
      }),
    );

    await enviar(
      banco,
      { JOBS: jobs.namespace, GITHUB_TOKEN: 'x' },
      'pull_request',
      'delivery-sync-2',
      {
        action: 'synchronize',
        repository: { full_name: 'Canal-Margem/canal-margem' },
        pull_request: {
          node_id: 'PR_node_13',
          number: 13,
          head: { sha: 'abc', ref: 'humano/ajuste' },
        },
      },
    );

    expect(chamadas.some((url) => url.endsWith('/graphql'))).toBe(false);
  });

  it('marca hold quando não consegue cancelar o auto-merge', async () => {
    const { banco } = bancoFalso();
    const jobs = jobsFalso();
    const chamadas: Array<{ url: string; init?: RequestInit }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        const texto = String(url);
        chamadas.push({ url: texto, init });
        if (texto.endsWith('/pulls/12')) {
          return new Response(JSON.stringify({ head: { sha: 'def456' } }), {
            headers: { 'content-type': 'application/json' },
          });
        }
        if (texto.endsWith('/graphql')) {
          return new Response(JSON.stringify({ errors: [{ message: 'boom' }] }), {
            headers: { 'content-type': 'application/json' },
          });
        }
        return new Response('[]', { headers: { 'content-type': 'application/json' } });
      }),
    );

    await enviar(
      banco,
      { JOBS: jobs.namespace, GITHUB_TOKEN: 'x' },
      'pull_request',
      'delivery-sync-3',
      {
        action: 'synchronize',
        repository: { full_name: 'Canal-Margem/canal-margem' },
        pull_request: {
          node_id: 'PR_node_12',
          number: 12,
          head: { sha: 'def456', ref: 'fabrica/teste' },
        },
      },
    );

    const hold = chamadas.find((chamada) => chamada.url.includes('/issues/12/labels'));
    expect(String(hold?.init?.body)).toContain('hold');
    // Mesmo com o hold, agenda Entrega durável para retentar o cancelamento.
    const entrega = jobs.chamadas.find((chamada) => chamada.name.includes('#12@def456'));
    expect(entrega).toBeTruthy();
    expect(JSON.parse(String(entrega?.init?.body))).toMatchObject({
      stage: 'deliver',
      seguranca: true,
    });
  });

  it('ignora check_run da própria fábrica e de outros eventos', async () => {
    const { banco } = bancoFalso();
    const jobs = jobsFalso();
    const resposta = await enviar(
      banco,
      { JOBS: jobs.namespace },
      'check_run',
      'delivery-check-2',
      {
        action: 'completed',
        check_run: {
          name: 'agent/delivery',
          conclusion: 'success',
          head_sha: 'abc123',
          pull_requests: [{ number: 12, head: { sha: 'abc123', ref: 'fabrica/teste' } }],
        },
        repository: { full_name: 'Canal-Margem/canal-margem' },
      },
    );

    expect(resposta.status).toBe(200);
    expect(jobs.chamadas).toHaveLength(0);
  });

  it('reavalia check_run e label de PR humano, mas ignora review não aprovada', async () => {
    const { banco } = bancoFalso();
    const jobs = jobsFalso();
    const extras = { JOBS: jobs.namespace };

    const check = await enviar(banco, extras, 'check_run', 'delivery-filtro-1', {
      action: 'completed',
      check_run: {
        name: 'CI',
        conclusion: 'success',
        head_sha: 'abc123',
        pull_requests: [{ number: 12, head: { sha: 'abc123', ref: 'humano/x' } }],
      },
      repository: { full_name: 'Canal-Margem/canal-margem' },
    });
    expect(check.status).toBe(202);
    await enviar(banco, extras, 'pull_request_review', 'delivery-filtro-2', {
      action: 'submitted',
      review: { state: 'commented' },
      pull_request: { number: 12, head: { sha: 'abc123', ref: 'fabrica/teste' } },
      repository: { full_name: 'Canal-Margem/canal-margem' },
    });
    expect(jobs.chamadas).toHaveLength(1);
    const aprovada = await enviar(banco, extras, 'pull_request_review', 'delivery-filtro-4', {
      action: 'submitted',
      review: { state: 'approved' },
      pull_request: { number: 12, head: { sha: 'abc123', ref: 'fabrica/teste' } },
      repository: { full_name: 'Canal-Margem/canal-margem' },
    });
    expect(aprovada.status).toBe(202);
    expect(jobs.chamadas).toHaveLength(2);

    await enviar(banco, extras, 'pull_request_review', 'delivery-filtro-5', {
      action: 'submitted',
      review: { state: 'changes_requested' },
      pull_request: { number: 12, head: { sha: 'abc123', ref: 'fabrica/teste' } },
      repository: { full_name: 'Canal-Margem/canal-margem' },
    });
    await enviar(banco, extras, 'pull_request_review', 'delivery-filtro-6', {
      action: 'dismissed',
      review: { state: 'dismissed' },
      pull_request: { number: 12, head: { sha: 'abc123', ref: 'fabrica/teste' } },
      repository: { full_name: 'Canal-Margem/canal-margem' },
    });
    await enviar(banco, extras, 'check_run', 'delivery-filtro-7', {
      action: 'completed',
      check_run: {
        name: 'CI',
        conclusion: 'failure',
        head_sha: 'abc123',
        pull_requests: [{ number: 12, head: { sha: 'abc123', ref: 'humano/x' } }],
      },
      repository: { full_name: 'Canal-Margem/canal-margem' },
    });
    expect(jobs.chamadas).toHaveLength(5);

    const resposta = await enviar(banco, extras, 'pull_request', 'delivery-filtro-3', {
      action: 'labeled',
      label: { name: 'risk:low' },
      repository: { full_name: 'Canal-Margem/canal-margem' },
      pull_request: {
        node_id: 'PR_node_12',
        number: 12,
        head: { sha: 'abc123', ref: 'humano/x' },
      },
    });
    expect(resposta.status).toBe(202);
    expect(jobs.chamadas).toHaveLength(6);
  });

  it('invalida a entrega quando hold é adicionado', async () => {
    const { banco } = bancoFalso();
    const jobs = jobsFalso();
    const chamadas: Array<{ url: string; init?: RequestInit }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        const texto = String(url);
        chamadas.push({ url: texto, init });
        if (texto.endsWith('/pulls/12')) {
          return new Response(
            JSON.stringify({ head: { sha: 'def456' }, labels: [{ name: 'hold' }] }),
            { headers: { 'content-type': 'application/json' } },
          );
        }
        if (texto.endsWith('/graphql')) {
          return new Response(
            JSON.stringify({
              data: { disablePullRequestAutoMerge: { pullRequest: { number: 12 } } },
            }),
            { headers: { 'content-type': 'application/json' } },
          );
        }
        if (texto.includes('/check-runs?check_name=')) {
          return new Response(JSON.stringify({ check_runs: [] }), {
            headers: { 'content-type': 'application/json' },
          });
        }
        if (texto.endsWith('/check-runs')) {
          return new Response(JSON.stringify({ id: 1 }), {
            status: 201,
            headers: { 'content-type': 'application/json' },
          });
        }
        return new Response('[]', { headers: { 'content-type': 'application/json' } });
      }),
    );

    await enviar(
      banco,
      { JOBS: jobs.namespace, GITHUB_TOKEN: 'x' },
      'pull_request',
      'delivery-hold-1',
      {
        action: 'labeled',
        label: { name: 'hold' },
        repository: { full_name: 'Canal-Margem/canal-margem' },
        pull_request: {
          node_id: 'PR_node_12',
          number: 12,
          head: { sha: 'def456', ref: 'humano/teste' },
        },
      },
    );

    const gate = chamadas.find(
      (chamada) => chamada.url.endsWith('/check-runs') && chamada.init?.method === 'POST',
    );
    expect(JSON.parse(String(gate?.init?.body))).toMatchObject({ conclusion: 'failure' });
  });

  it('enfileira deliver durável quando a invalidação do hold falha', async () => {
    const { banco } = bancoFalso();
    const jobs = jobsFalso();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request) => {
        const texto = String(url);
        if (texto.endsWith('/pulls/12')) {
          return new Response(
            JSON.stringify({ head: { sha: 'def456' }, labels: [{ name: 'hold' }] }),
            { headers: { 'content-type': 'application/json' } },
          );
        }
        if (texto.endsWith('/graphql')) {
          return new Response(JSON.stringify({ errors: [{ message: 'boom' }] }), {
            headers: { 'content-type': 'application/json' },
          });
        }
        return new Response('{}', {
          status: 500,
          headers: { 'content-type': 'application/json' },
        });
      }),
    );

    const resposta = await enviar(
      banco,
      { JOBS: jobs.namespace, GITHUB_TOKEN: 'x' },
      'pull_request',
      'delivery-hold-2',
      {
        action: 'labeled',
        label: { name: 'hold' },
        repository: { full_name: 'Canal-Margem/canal-margem' },
        pull_request: {
          node_id: 'PR_node_12',
          number: 12,
          head: { sha: 'def456', ref: 'fabrica/teste' },
        },
      },
    );

    expect(resposta.status).toBe(200);
    const entrega = jobs.chamadas.find((chamada) => chamada.name.includes('#12@def456'));
    expect(entrega).toBeTruthy();
    expect(JSON.parse(String(entrega?.init?.body))).toMatchObject({
      stage: 'deliver',
      seguranca: true,
      motivoSeguranca: 'hold adicionado ao PR',
    });
  });

  it('aciona invalidação segura ao adicionar hold mesmo sem ler o PR', async () => {
    const { banco } = bancoFalso();
    const jobs = jobsFalso();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status: 500 })),
    );

    const resposta = await enviar(
      banco,
      { JOBS: jobs.namespace, GITHUB_TOKEN: 'x' },
      'pull_request',
      'delivery-hold-leitura',
      {
        action: 'labeled',
        label: { name: 'hold' },
        repository: { full_name: 'Canal-Margem/canal-margem' },
        pull_request: {
          node_id: 'PR_node_12',
          number: 12,
          head: { sha: 'def456', ref: 'fabrica/teste' },
        },
      },
    );

    expect(resposta.status).toBe(200);
    const entrega = jobs.chamadas.find((chamada) => chamada.name.includes('#12@def456'));
    expect(entrega).toBeTruthy();
    expect(JSON.parse(String(entrega?.init?.body))).toMatchObject({
      stage: 'deliver',
      seguranca: true,
      motivoSeguranca: 'hold adicionado ao PR',
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  it('dispara a implementação quando a issue recebe a label', async () => {
    const { banco } = bancoFalso({
      controles: new Map([['implementacao_automatica', 'on']]),
    });
    const jobs = jobsFalso();
    const corpo = JSON.stringify({
      action: 'labeled',
      label: { name: 'pronto-para-implementar' },
      issue: {
        number: 5,
        title: 'Ajustar a página',
        body: 'Detalhes da issue',
        updated_at: '2026-12-13T00:00:00Z',
      },
      repository: { full_name: 'Canal-Margem/canal-margem' },
    });

    const resposta = await worker.fetch(
      pedido('/github', {
        method: 'POST',
        body: corpo,
        headers: {
          'x-github-event': 'issues',
          'x-github-delivery': 'delivery-issue-1',
          'x-hub-signature-256': await assinarGithub(segredo, corpo),
        },
      }),
      ambiente(banco, { GITHUB_WEBHOOK_SECRET: segredo, JOBS: jobs.namespace }),
    );

    expect(resposta.status).toBe(202);
    expect(jobs.chamadas).toHaveLength(1);
    expect(jobs.chamadas[0]?.name).toContain(
      'Canal-Margem/canal-margem#issue-5-implement@2026-12-13T00:00:00Z',
    );
  });

  it('dispara o triador quando a issue é aberta', async () => {
    const { banco } = bancoFalso({
      controles: new Map([['triagem_automatica', 'on']]),
    });
    const jobs = jobsFalso();
    const corpo = JSON.stringify({
      action: 'opened',
      issue: {
        number: 7,
        title: 'Nova ideia',
        body: 'texto',
        updated_at: '2026-12-13T01:00:00Z',
        labels: [],
      },
      repository: { full_name: 'Canal-Margem/canal-margem' },
    });

    const resposta = await worker.fetch(
      pedido('/github', {
        method: 'POST',
        body: corpo,
        headers: {
          'x-github-event': 'issues',
          'x-github-delivery': 'delivery-issue-3',
          'x-hub-signature-256': await assinarGithub(segredo, corpo),
        },
      }),
      ambiente(banco, { GITHUB_WEBHOOK_SECRET: segredo, JOBS: jobs.namespace }),
    );

    expect(resposta.status).toBe(202);
    expect(jobs.chamadas[0]?.name).toContain(
      'Canal-Margem/canal-margem#issue-7-triage@2026-12-13T01:00:00Z',
    );
  });

  it('dispara o planejador quando a issue recebe para-planejamento', async () => {
    const { banco } = bancoFalso({
      controles: new Map([['planejamento_automatico', 'on']]),
    });
    const jobs = jobsFalso();
    const corpo = JSON.stringify({
      action: 'labeled',
      label: { name: 'para-planejamento' },
      issue: { number: 8, title: 'Planejar', updated_at: '2026-12-13T01:10:00Z', labels: [] },
      repository: { full_name: 'Canal-Margem/canal-margem' },
    });

    const resposta = await worker.fetch(
      pedido('/github', {
        method: 'POST',
        body: corpo,
        headers: {
          'x-github-event': 'issues',
          'x-github-delivery': 'delivery-issue-4',
          'x-hub-signature-256': await assinarGithub(segredo, corpo),
        },
      }),
      ambiente(banco, { GITHUB_WEBHOOK_SECRET: segredo, JOBS: jobs.namespace }),
    );

    expect(resposta.status).toBe(202);
    expect(jobs.chamadas[0]?.name).toContain(
      'Canal-Margem/canal-margem#issue-8-plan@2026-12-13T01:10:00Z',
    );
  });

  it('dispara o curador quando a issue recebe para-curadoria', async () => {
    const { banco } = bancoFalso({
      controles: new Map([['curadoria_automatica', 'on']]),
    });
    const jobs = jobsFalso();
    const corpo = JSON.stringify({
      action: 'labeled',
      label: { name: 'para-curadoria' },
      issue: { number: 9, title: 'Curar', updated_at: '2026-12-13T01:20:00Z', labels: [] },
      repository: { full_name: 'Canal-Margem/canal-margem' },
    });

    const resposta = await worker.fetch(
      pedido('/github', {
        method: 'POST',
        body: corpo,
        headers: {
          'x-github-event': 'issues',
          'x-github-delivery': 'delivery-issue-5',
          'x-hub-signature-256': await assinarGithub(segredo, corpo),
        },
      }),
      ambiente(banco, { GITHUB_WEBHOOK_SECRET: segredo, JOBS: jobs.namespace }),
    );

    expect(resposta.status).toBe(202);
    expect(jobs.chamadas[0]?.name).toContain(
      'Canal-Margem/canal-margem#issue-9-curate@2026-12-13T01:20:00Z',
    );
  });

  it('não dispara a implementação com o controle desligado', async () => {
    const { banco } = bancoFalso();
    const jobs = jobsFalso();
    const corpo = JSON.stringify({
      action: 'labeled',
      label: { name: 'pronto-para-implementar' },
      issue: { number: 5, title: 'Ajustar', updated_at: '2026-12-13T00:00:00Z' },
      repository: { full_name: 'Canal-Margem/canal-margem' },
    });

    const resposta = await worker.fetch(
      pedido('/github', {
        method: 'POST',
        body: corpo,
        headers: {
          'x-github-event': 'issues',
          'x-github-delivery': 'delivery-issue-2',
          'x-hub-signature-256': await assinarGithub(segredo, corpo),
        },
      }),
      ambiente(banco, { GITHUB_WEBHOOK_SECRET: segredo, JOBS: jobs.namespace }),
    );

    expect(await resposta.json()).toMatchObject({ ignorado: 'implementacao_desligada' });
    expect(jobs.chamadas).toHaveLength(0);
  });

  it('ignora entrega repetida', async () => {
    const { banco } = bancoFalso({ changes: 0 });
    const corpo = JSON.stringify({ action: 'opened' });
    const resposta = await worker.fetch(
      pedido('/github', {
        method: 'POST',
        body: corpo,
        headers: {
          'x-github-event': 'pull_request',
          'x-github-delivery': 'delivery-2',
          'x-hub-signature-256': await assinarGithub(segredo, corpo),
        },
      }),
      ambiente(banco, { GITHUB_WEBHOOK_SECRET: segredo }),
    );
    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toMatchObject({ duplicado: true });
  });
});

describe('interações do Discord', () => {
  it('responde ao PING com assinatura válida', async () => {
    const { banco } = bancoFalso();
    const { par, publica, hex } = await chaveDiscord();
    const corpo = JSON.stringify({ type: 1 });
    const timestamp = '1700000000';
    const assinatura = await crypto.subtle.sign(
      { name: 'Ed25519' },
      par.privateKey,
      new TextEncoder().encode(`${timestamp}${corpo}`),
    );

    const resposta = await worker.fetch(
      pedido('/discord', {
        method: 'POST',
        body: corpo,
        headers: {
          'x-signature-timestamp': timestamp,
          'x-signature-ed25519': hex(new Uint8Array(assinatura)),
        },
      }),
      ambiente(banco, { DISCORD_PUBLIC_KEY: publica }),
    );

    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toEqual({ type: 1 });
  });

  it('rejeita assinatura inválida', async () => {
    const { banco } = bancoFalso();
    const { publica } = await chaveDiscord();
    const resposta = await worker.fetch(
      pedido('/discord', {
        method: 'POST',
        body: '{"type":1}',
        headers: { 'x-signature-timestamp': '1', 'x-signature-ed25519': '00'.repeat(64) },
      }),
      ambiente(banco, { DISCORD_PUBLIC_KEY: publica }),
    );
    expect(resposta.status).toBe(401);
  });

  it('aprova uma tarefa pelo botão, retomando o DO e registrando a decisão', async () => {
    const { banco, chamadas } = bancoFalso();
    const { par, publica, hex } = await chaveDiscord();
    const jobs = jobsFalso();
    const corpo = JSON.stringify({
      type: 3,
      data: { custom_id: 'aprovar:tarefa-1' },
      member: { user: { id: 'u1' }, roles: ['admin'] },
    });
    const timestamp = '1700000000';
    const assinatura = await crypto.subtle.sign(
      { name: 'Ed25519' },
      par.privateKey,
      new TextEncoder().encode(`${timestamp}${corpo}`),
    );

    const resposta = await worker.fetch(
      pedido('/discord', {
        method: 'POST',
        body: corpo,
        headers: {
          'x-signature-timestamp': timestamp,
          'x-signature-ed25519': hex(new Uint8Array(assinatura)),
        },
      }),
      ambiente(banco, {
        DISCORD_PUBLIC_KEY: publica,
        DISCORD_ADMIN_ROLE_IDS: 'admin',
        JOBS: jobs.namespace,
      }),
    );

    expect(resposta.status).toBe(200);
    expect(jobs.chamadas[0]).toMatchObject({ name: 'tarefa-1', url: 'https://job/resume' });
    expect(
      chamadas.some(
        (chamada) =>
          chamada.sql.includes('INSERT INTO approvals') && chamada.args.includes('tarefa-1'),
      ),
    ).toBe(true);
  });

  it('recusa o botão sem o cargo exigido', async () => {
    const { banco } = bancoFalso();
    const { par, publica, hex } = await chaveDiscord();
    const jobs = jobsFalso();
    const corpo = JSON.stringify({
      type: 3,
      data: { custom_id: 'segurar:tarefa-1' },
      member: { user: { id: 'u1' }, roles: [] },
    });
    const timestamp = '1700000000';
    const assinatura = await crypto.subtle.sign(
      { name: 'Ed25519' },
      par.privateKey,
      new TextEncoder().encode(`${timestamp}${corpo}`),
    );

    await worker.fetch(
      pedido('/discord', {
        method: 'POST',
        body: corpo,
        headers: {
          'x-signature-timestamp': timestamp,
          'x-signature-ed25519': hex(new Uint8Array(assinatura)),
        },
      }),
      ambiente(banco, {
        DISCORD_PUBLIC_KEY: publica,
        DISCORD_ADMIN_ROLE_IDS: 'admin',
        JOBS: jobs.namespace,
      }),
    );

    expect(jobs.chamadas).toHaveLength(0);
  });

  it('pausa a fábrica pelo comando /pausar', async () => {
    const { banco, chamadas } = bancoFalso();
    const { par, publica, hex } = await chaveDiscord();
    const corpo = JSON.stringify({
      type: 2,
      data: { name: 'pausar' },
      member: { user: { id: 'u1' }, roles: [] },
    });
    const timestamp = '1700000000';
    const assinatura = await crypto.subtle.sign(
      { name: 'Ed25519' },
      par.privateKey,
      new TextEncoder().encode(`${timestamp}${corpo}`),
    );

    const resposta = await worker.fetch(
      pedido('/discord', {
        method: 'POST',
        body: corpo,
        headers: {
          'x-signature-timestamp': timestamp,
          'x-signature-ed25519': hex(new Uint8Array(assinatura)),
        },
      }),
      ambiente(banco, { DISCORD_PUBLIC_KEY: publica }),
    );

    expect(resposta.status).toBe(200);
    expect(chamadas.some((chamada) => chamada.args.includes('kill_switch.pausar'))).toBe(true);
    expect(chamadas.some((chamada) => chamada.args.includes('on'))).toBe(true);
  });

  it('nega /retomar sem allowlist de cargos', async () => {
    const { banco, chamadas } = bancoFalso();
    const { par, publica, hex } = await chaveDiscord();
    const corpo = JSON.stringify({
      type: 2,
      data: { name: 'retomar' },
      member: { user: { id: 'u1' }, roles: [] },
    });
    const timestamp = '1700000000';
    const assinatura = await crypto.subtle.sign(
      { name: 'Ed25519' },
      par.privateKey,
      new TextEncoder().encode(`${timestamp}${corpo}`),
    );

    const resposta = await worker.fetch(
      pedido('/discord', {
        method: 'POST',
        body: corpo,
        headers: {
          'x-signature-timestamp': timestamp,
          'x-signature-ed25519': hex(new Uint8Array(assinatura)),
        },
      }),
      ambiente(banco, { DISCORD_PUBLIC_KEY: publica }),
    );

    expect(resposta.status).toBe(200);
    expect(chamadas.some((chamada) => chamada.args.includes('kill_switch.retomar'))).toBe(false);
  });

  it('abre o modal do /ideia', async () => {
    const { banco } = bancoFalso();
    const resposta = await interacaoDiscord(
      { type: 2, data: { name: 'ideia' }, member: { user: { id: 'u1' }, roles: [] } },
      { banco },
    );
    const dados = (await resposta.json()) as { type?: number; data?: { custom_id?: string } };

    expect(dados.type).toBe(9);
    expect(dados.data?.custom_id).toBe('ideia:novo');
  });

  it('registra a ideia enviada pelo modal', async () => {
    const { banco, chamadas } = bancoFalso();
    const resposta = await interacaoDiscord(
      {
        type: 5,
        data: {
          custom_id: 'ideia:novo',
          components: [
            {
              type: 1,
              components: [
                { type: 4, custom_id: 'ideia:resumo', value: 'Detector de lacunas editoriais' },
              ],
            },
            {
              type: 1,
              components: [{ type: 4, custom_id: 'ideia:links', value: 'https://exemplo.org' }],
            },
          ],
        },
        member: { user: { id: 'u1' }, roles: [] },
      },
      { banco },
    );
    const dados = (await resposta.json()) as { type?: number; data?: { content?: string } };

    expect(dados.type).toBe(4);
    expect(dados.data?.content).toContain('#7');

    const inserir = chamadas.find((chamada) => chamada.sql.includes('INSERT INTO ideas'));
    expect(inserir?.args).toContain('Detector de lacunas editoriais');
    expect(inserir?.args).toContain('u1');
  });

  it('responde o modal na hora e conclui em segundo plano', async () => {
    const { banco, chamadas } = bancoFalso();
    const pendentes: Promise<unknown>[] = [];
    const contexto = {
      waitUntil: (promessa: Promise<unknown>) => pendentes.push(promessa),
    } as unknown as ExecutionContext;
    const fetchFalso = vi.fn(
      async (_url: string, _init?: RequestInit) => new Response(null, { status: 204 }),
    );
    vi.stubGlobal('fetch', fetchFalso);

    try {
      const resposta = await interacaoDiscord(
        {
          type: 5,
          application_id: 'app-1',
          token: 'tok-1',
          data: {
            custom_id: 'ideia:novo',
            components: [
              {
                type: 1,
                components: [
                  { type: 4, custom_id: 'ideia:resumo', value: 'Detector de lacunas editoriais' },
                ],
              },
            ],
          },
          member: { user: { id: 'u1' }, roles: [] },
        },
        { banco, contexto },
      );
      const dados = (await resposta.json()) as { type?: number };

      expect(dados.type).toBe(5);

      await Promise.all(pendentes);

      expect(chamadas.some((chamada) => chamada.sql.includes('INSERT INTO ideas'))).toBe(true);
      expect(fetchFalso).toHaveBeenCalledTimes(1);
      const [url, init] = fetchFalso.mock.calls[0] ?? [];
      expect(String(url)).toContain('/webhooks/app-1/tok-1/messages/@original');
      expect(String(init?.body)).toContain('Ideia #7');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('recusa modal sem resumo', async () => {
    const { banco, chamadas } = bancoFalso();
    const resposta = await interacaoDiscord(
      {
        type: 5,
        data: { custom_id: 'ideia:novo', components: [] },
        member: { user: { id: 'u1' }, roles: [] },
      },
      { banco },
    );
    const dados = (await resposta.json()) as { data?: { content?: string } };

    expect(dados.data?.content).toContain('inválida');
    expect(chamadas.some((chamada) => chamada.sql.includes('INSERT INTO ideas'))).toBe(false);
  });
});

describe('status', () => {
  it('exige token quando configurado', async () => {
    const { banco } = bancoFalso({ resultados: [], primeiro: null });
    const resposta = await worker.fetch(pedido('/status'), ambiente(banco, { STATUS_TOKEN: 'x' }));
    expect(resposta.status).toBe(401);
  });

  it('devolve resumo com token correto', async () => {
    const { banco } = bancoFalso({ resultados: [{ state: 'queued', total: 2 }], primeiro: null });
    const resposta = await worker.fetch(
      pedido('/status', { headers: { authorization: 'Bearer x' } }),
      ambiente(banco, { STATUS_TOKEN: 'x' }),
    );
    expect(resposta.status).toBe(200);
    expect(await resposta.json()).toMatchObject({ jobs: [{ state: 'queued', total: 2 }] });
  });
});
