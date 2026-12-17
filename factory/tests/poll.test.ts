import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

const cwdOriginal = process.cwd();
const argvOriginal = [...process.argv];
const envOriginal = { ...process.env };

function json(dados: unknown, status = 200): Response {
  return new Response(JSON.stringify(dados), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

afterEach(() => {
  process.chdir(cwdOriginal);
  process.argv = [...argvOriginal];
  process.env = { ...envOriginal };
  vi.unstubAllGlobals();
});

describe('poller local', () => {
  it('repete o despacho de hold na primeira observação quando /tarefa falha', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fabrica-poll-'));
    process.chdir(dir);
    process.env.GH_TOKEN = 'ghs_teste';
    process.env.STATUS_TOKEN = 'status';
    process.argv = ['node', 'poll.ts', '--uma-vez', '--batedor-horas', '0'];

    let falhar = true;
    const despachos: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        const texto = String(url);
        if (texto.endsWith('/issues?state=open&per_page=100')) return json([]);
        if (texto.endsWith('/pulls?state=open&per_page=100')) {
          return json([
            {
              number: 2,
              state: 'open',
              draft: false,
              head: { sha: 'sha1' },
              labels: [{ name: 'hold' }],
            },
          ]);
        }
        if (texto.endsWith('/tarefa')) {
          despachos.push(String(init?.body));
          if (falhar) return json({ error: 'indisponivel' }, 500);
          return json({ despacho: { resposta: { state: 'concluida' } } });
        }
        return json({});
      }),
    );

    const entregas = () =>
      despachos.filter((corpo) => (JSON.parse(corpo) as { stage?: string }).stage === 'deliver');

    try {
      // @ts-expect-error -- query do Vite recarrega o módulo CLI para simular outro ciclo.
      await import('../cli/poll.ts?primeiro-ciclo');
      const estado1 = JSON.parse(
        fs.readFileSync(path.join(dir, '.wrangler/fabrica-poll-estado.json'), 'utf8'),
      ) as { prs?: Record<string, unknown> };
      expect(estado1.prs?.['2']).toBeUndefined();
      expect(entregas()).toHaveLength(1);

      falhar = false;
      // @ts-expect-error -- query do Vite recarrega o módulo CLI para simular outro ciclo.
      await import('../cli/poll.ts?segundo-ciclo');
      const estado2 = JSON.parse(
        fs.readFileSync(path.join(dir, '.wrangler/fabrica-poll-estado.json'), 'utf8'),
      ) as { prs: Record<string, unknown> };
      expect(estado2.prs['2']).toEqual({ hold: true, sha: 'sha1' });
      expect(entregas()).toHaveLength(2);
    } finally {
      process.chdir(cwdOriginal);
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('retenta o sync de Projects de PR fechado e remove o estado ao concluir', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fabrica-poll-'));
    process.chdir(dir);
    process.env.GH_TOKEN = 'ghs_teste';
    process.env.STATUS_TOKEN = 'status';
    process.argv = ['node', 'poll.ts', '--uma-vez', '--batedor-horas', '0'];
    fs.mkdirSync('.wrangler', { recursive: true });
    fs.writeFileSync(
      '.wrangler/fabrica-poll-estado.json',
      JSON.stringify({
        repo: 'Canal-Margem/canal-margem',
        prs: { '2': { hold: false, sha: 'sha1' } },
      }),
    );

    let falhar = true;
    const projetos: Array<{ numero?: number; status?: string }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        const texto = String(url);
        if (texto.endsWith('/issues?state=open&per_page=100')) return json([]);
        if (texto.endsWith('/pulls?state=open&per_page=100')) return json([]);
        if (texto.endsWith('/pulls/2')) return json({ state: 'closed', merged: true });
        if (texto.endsWith('/projetos')) {
          projetos.push(JSON.parse(String(init?.body)) as { numero?: number; status?: string });
          if (falhar) throw new TypeError('fetch failed');
          return json({ ok: true });
        }
        return json({});
      }),
    );

    try {
      // @ts-expect-error -- query do Vite recarrega o módulo CLI para simular outro ciclo.
      await import('../cli/poll.ts?fechado-1');
      const estado1 = JSON.parse(
        fs.readFileSync(path.join(dir, '.wrangler/fabrica-poll-estado.json'), 'utf8'),
      ) as { prs: Record<string, unknown> };
      expect(estado1.prs['2']).toBeTruthy();
      expect(projetos).toHaveLength(1);

      falhar = false;
      // @ts-expect-error -- query do Vite recarrega o módulo CLI para simular outro ciclo.
      await import('../cli/poll.ts?fechado-2');
      const estado2 = JSON.parse(
        fs.readFileSync(path.join(dir, '.wrangler/fabrica-poll-estado.json'), 'utf8'),
      ) as { prs: Record<string, unknown> };
      expect(estado2.prs['2']).toBeUndefined();
      expect(projetos).toHaveLength(2);
      expect(projetos[1]).toMatchObject({
        repo: 'Canal-Margem/canal-margem',
        numero: 2,
        status: 'Done',
      });
    } finally {
      process.chdir(cwdOriginal);
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('descarta o estado do PR fechado quando /projetos responde 404', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fabrica-poll-'));
    process.chdir(dir);
    process.env.GH_TOKEN = 'ghs_teste';
    process.env.STATUS_TOKEN = 'status';
    process.argv = ['node', 'poll.ts', '--uma-vez', '--batedor-horas', '0'];
    fs.mkdirSync('.wrangler', { recursive: true });
    fs.writeFileSync(
      '.wrangler/fabrica-poll-estado.json',
      JSON.stringify({
        repo: 'Canal-Margem/canal-margem',
        prs: { '2': { hold: false, sha: 'sha1' } },
      }),
    );
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request) => {
        const texto = String(url);
        if (texto.endsWith('/issues?state=open&per_page=100')) return json([]);
        if (texto.endsWith('/pulls?state=open&per_page=100')) return json([]);
        if (texto.endsWith('/pulls/2')) return json({ state: 'closed', merged: false });
        if (texto.endsWith('/projetos')) return json({ error: 'nao_encontrado' }, 404);
        return json({});
      }),
    );

    try {
      // @ts-expect-error -- query do Vite recarrega o módulo CLI.
      await import('../cli/poll.ts?fechado-404');
      const estado = JSON.parse(
        fs.readFileSync(path.join(dir, '.wrangler/fabrica-poll-estado.json'), 'utf8'),
      ) as { prs: Record<string, unknown> };
      expect(estado.prs['2']).toBeUndefined();
    } finally {
      process.chdir(cwdOriginal);
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('--seco sinaliza PR fechado e Batedor devido sem chamar as rotas locais', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fabrica-poll-'));
    process.chdir(dir);
    process.env.GH_TOKEN = 'ghs_teste';
    process.env.STATUS_TOKEN = 'status';
    process.argv = ['node', 'poll.ts', '--uma-vez', '--seco', '--batedor-agora'];
    fs.mkdirSync('.wrangler', { recursive: true });
    fs.writeFileSync(
      '.wrangler/fabrica-poll-estado.json',
      JSON.stringify({
        repo: 'Canal-Margem/canal-margem',
        prs: { '2': { hold: false, sha: 'sha1' } },
      }),
    );
    const saidas: string[] = [];
    const logOriginal = console.log;
    console.log = (...args: unknown[]) => saidas.push(args.join(' '));
    let localChamado = false;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request) => {
        const texto = String(url);
        if (texto.includes('/repos/')) {
          if (texto.endsWith('/issues?state=open&per_page=100')) return json([]);
          return json([]);
        }
        localChamado = true;
        return json({});
      }),
    );

    try {
      // @ts-expect-error -- query do Vite recarrega o módulo CLI.
      await import('../cli/poll.ts?seco-1');
    } finally {
      console.log = logOriginal;
      process.chdir(cwdOriginal);
      fs.rmSync(dir, { recursive: true, force: true });
    }
    expect(localChamado).toBe(false);
    expect(saidas.some((linha) => linha.includes('batedor seria despachado'))).toBe(true);
    expect(saidas.some((linha) => linha.includes('PRs fechados seriam sincronizados: 2'))).toBe(
      true,
    );
  });
});
