import { afterEach, describe, expect, it, vi } from 'vitest';
import { montarComentarioEditorial, revisarEditorial } from '../src/editorial';
import type { Env } from '../src/env';
import type { ExecutorModelo } from '../src/model';
import { bancoFalso } from './helpers/fakes';

afterEach(() => vi.unstubAllGlobals());

const env = { GITHUB_TOKEN: 'ghp_x', DB: bancoFalso().banco } as unknown as Env;

interface Chamada {
  metodo: string;
  url: string;
  corpo?: unknown;
}

function json(dados: unknown, status = 200): Response {
  return new Response(JSON.stringify(dados), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function mockFetch(handler: (chamada: Chamada) => Response | undefined): Chamada[] {
  const chamadas: Chamada[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const texto = String(url);
      // O runtime do Worker só aceita URL absoluta; o mock também.
      if (!texto.startsWith('https://')) throw new Error(`URL relativa: ${texto}`);
      const chamada: Chamada = {
        metodo: init?.method ?? 'GET',
        url: texto,
        corpo: init?.body ? JSON.parse(String(init.body)) : undefined,
      };
      chamadas.push(chamada);
      return handler(chamada) ?? json({ erro: 'rota não mockada' }, 404);
    }),
  );
  return chamadas;
}

function roteador(
  arquivo: string,
  checks: Array<{ name: string; status: string; conclusion: string | null }> = [
    { name: 'CI', status: 'completed', conclusion: 'success' },
  ],
) {
  return (chamada: Chamada): Response | undefined => {
    if (chamada.url.includes('/pulls/7/files')) {
      return json([
        { filename: arquivo, status: 'modified', additions: 1, deletions: 1, patch: '+x' },
      ]);
    }
    if (chamada.url.endsWith('/pulls/7')) {
      return json({
        title: 'Conteúdo',
        body: 'Corpo',
        user: { login: 'acauhi' },
        labels: [],
        changed_files: 1,
        additions: 1,
        deletions: 1,
        base: { sha: 'base1' },
      });
    }
    if (chamada.url.includes('/commits/sha1/check-runs')) {
      return json({ check_runs: checks });
    }
    if (chamada.url.includes('/contents/.opencode/skills/editorial-margem')) {
      return json({ content: btoa('Regras editoriais.'), encoding: 'base64' });
    }
    if (chamada.metodo === 'POST' && chamada.url.endsWith('/check-runs'))
      return json({ id: 1 }, 201);
    if (chamada.url.includes('/issues/7/comments') && chamada.metodo === 'GET') return json([]);
    if (chamada.url.includes('/issues/7/comments') && chamada.metodo === 'POST') {
      return json({ id: 10 }, 201);
    }
    return undefined;
  };
}

describe('revisor editorial', () => {
  it('aprova sem chamar o modelo quando o diff não tem conteúdo editorial', async () => {
    const chamadas = mockFetch(roteador('factory/src/index.ts'));
    const executar = vi.fn<ExecutorModelo['executar']>();
    const executor = { executar } as unknown as ExecutorModelo;

    const resultado = await revisarEditorial(
      env,
      { repo: 'Canal-Margem/canal-margem', pullRequest: 7, sha: 'sha1' },
      executor,
    );

    expect(resultado.veredito.status).toBe('aprovado');
    expect(executar).not.toHaveBeenCalled();
    const check = chamadas.find(
      (chamada) => chamada.metodo === 'POST' && chamada.url.endsWith('/check-runs'),
    );
    expect((check?.corpo as { name?: string } | undefined)?.name).toBe('agent/editorial');
  });

  it('espera o CI quando há check pendente', async () => {
    mockFetch(
      roteador('src/content/artigo.md', [{ name: 'CI', status: 'queued', conclusion: null }]),
    );
    const executar = vi.fn<ExecutorModelo['executar']>();

    await expect(
      revisarEditorial(env, { repo: 'Canal-Margem/canal-margem', pullRequest: 7, sha: 'sha1' }, {
        executar,
      } as unknown as ExecutorModelo),
    ).rejects.toThrow('pendente');

    expect(executar).not.toHaveBeenCalled();
  });

  it('chama o modelo com a skill pinada quando há markdown no diff', async () => {
    const chamadas = mockFetch(roteador('src/content/artigo.md'));
    const prompts: string[] = [];
    const executar = vi.fn(async (prompt: string) => {
      prompts.push(prompt);
      return {
        texto: 'STATUS: aprovado\nRESUMO: Texto bom.\nBLOQUEIOS:\nPERGUNTAS:',
        tokens: 10,
        minutos: 0.1,
      };
    });
    const executor = { executar } as unknown as ExecutorModelo;

    const resultado = await revisarEditorial(
      env,
      { repo: 'Canal-Margem/canal-margem', pullRequest: 7, sha: 'sha1' },
      executor,
    );

    expect(resultado.veredito.status).toBe('aprovado');
    expect(executar).toHaveBeenCalledTimes(1);
    const skill = chamadas.find((chamada) =>
      chamada.url.includes('/contents/.opencode/skills/editorial-margem'),
    );
    expect(skill?.url).toContain('ref=base1');
    expect(prompts[0]).toContain('Regras editoriais.');
  });

  it('monta o comentário com marcador próprio', () => {
    const comentario = montarComentarioEditorial(
      { status: 'mudancas', resumo: 'Falta fonte.', bloqueios: [], perguntas: [] },
      'sha1',
    );
    expect(comentario).toContain('<!-- fabrica-margem:editorial -->');
    expect(comentario).toContain('Revisão editorial');
  });
});
