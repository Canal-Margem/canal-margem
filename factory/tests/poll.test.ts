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
});
