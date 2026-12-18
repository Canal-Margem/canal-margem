import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../src/env';
import {
  contarReverts24h,
  corpoRevert,
  criarRevert,
  registrarMergeRevert,
  tratarWorkflowRun,
} from '../src/revert';
import { bancoFalso } from './helpers/fakes';

afterEach(() => vi.unstubAllGlobals());

const SHA = '1234567890abcdef1234567890abcdef12345678';

function json(dados: unknown, status = 200): Response {
  return new Response(JSON.stringify(dados), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('auto-revert pós-merge', () => {
  it('abre PR de revert exato com checklist e sem bypass', async () => {
    const banco = bancoFalso();
    const env = { GITHUB_TOKEN: 'ghp_x', DB: banco.banco } as unknown as Env;
    const chamadas: Array<{ metodo: string; url: string; corpo?: string }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        const texto = String(url);
        const metodo = init?.method ?? 'GET';
        chamadas.push({ metodo, url: texto, corpo: init?.body ? String(init.body) : undefined });
        if (texto.endsWith('/git/ref/heads/main')) return json({ object: { sha: SHA } });
        if (texto.includes('/git/ref/heads/revert/')) return json({ message: 'Not Found' }, 404);
        if (texto.endsWith(`/git/commits/${SHA}`)) {
          return json({ tree: { sha: 'tree-novo' }, parents: [{ sha: 'pai' }] });
        }
        if (texto.endsWith('/git/commits/pai')) return json({ tree: { sha: 'tree-pai' } });
        if (texto.endsWith(`/commits/${SHA}`)) {
          return json({ files: [{ filename: 'factory/src/entrega.ts' }] });
        }
        if (texto.endsWith('/git/commits') && metodo === 'POST') return json({ sha: 'revert-sha' });
        if (texto.endsWith('/git/refs') && metodo === 'POST')
          return json({ ref: 'refs/heads/revert' });
        if (texto.endsWith('/pulls') && metodo === 'POST') return json({ number: 42 });
        if (texto.endsWith('/issues/42/labels')) return json({ ok: true });
        return json({}, 404);
      }),
    );

    const resultado = await criarRevert(env, 'Canal-Margem/canal-margem', SHA);

    expect(resultado.acao).toBe('revert_criado');
    expect(resultado.pr).toBe(42);
    const pull = chamadas.find((chamada) => chamada.url.endsWith('/pulls'));
    const corpoPr = JSON.parse(pull?.corpo ?? '{}') as { body?: string; head?: string };
    expect(corpoPr.head).toBe(`revert/${SHA.slice(0, 12)}`);
    expect(corpoPr.body).toContain('## Checklist Binário');
    expect(corpoPr.body).toContain('- [ ] **SIM:**');
    expect(chamadas.some((chamada) => chamada.url.includes('/merge'))).toBe(false);
    expect(
      banco.chamadas.some(
        (chamada) =>
          chamada.args.includes('revert.criado') || chamada.sql.includes('revert.criado'),
      ),
    ).toBe(true);
  });

  it('fluxo workflow_run de falha na main cria o revert', async () => {
    const env = { GITHUB_TOKEN: 'ghp_x', DB: bancoFalso().banco } as unknown as Env;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        const texto = String(url);
        const metodo = init?.method ?? 'GET';
        if (texto.endsWith('/git/ref/heads/main')) return json({ object: { sha: SHA } });
        if (texto.includes('/git/ref/heads/revert/')) return json({ message: 'Not Found' }, 404);
        if (texto.endsWith(`/git/commits/${SHA}`)) {
          return json({
            message: 'feat: quebra',
            tree: { sha: 'tree-novo' },
            parents: [{ sha: 'pai' }],
          });
        }
        if (texto.endsWith('/git/commits/pai')) return json({ tree: { sha: 'tree-pai' } });
        if (texto.endsWith(`/commits/${SHA}`)) {
          return json({ files: [{ filename: 'factory/src/entrega.ts' }] });
        }
        if (texto.endsWith('/git/commits') && metodo === 'POST') return json({ sha: 'revert-sha' });
        if (texto.endsWith('/git/refs') && metodo === 'POST')
          return json({ ref: 'refs/heads/revert' });
        if (texto.endsWith('/pulls') && metodo === 'POST') return json({ number: 42 });
        if (texto.endsWith('/issues/42/labels')) return json({ ok: true });
        return json({}, 404);
      }),
    );

    const resposta = await tratarWorkflowRun(env, {
      action: 'completed',
      repository: { full_name: 'Canal-Margem/canal-margem' },
      workflow_run: {
        name: 'Testes e publicação',
        conclusion: 'failure',
        head_branch: 'main',
        head_sha: SHA,
      },
    });
    const corpo = (await resposta.json()) as { ok?: boolean; acao?: string; pr?: number };
    expect(corpo.acao).toBe('revert_criado');
    expect(corpo.pr).toBe(42);
  });

  it('é idempotente quando a branch de revert já existe', async () => {
    const env = { GITHUB_TOKEN: 'ghp_x', DB: bancoFalso().banco } as unknown as Env;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request) => {
        if (String(url).endsWith('/git/ref/heads/main')) return json({ object: { sha: SHA } });
        if (String(url).includes('/git/ref/heads/revert/')) return json({ object: { sha: 'x' } });
        return json({}, 404);
      }),
    );

    const resultado = await criarRevert(env, 'Canal-Margem/canal-margem', SHA);
    expect(resultado.acao).toBe('ignorado');
    expect(resultado.motivo).toContain('já existe');
  });

  it('não reverte quando a main já avançou', async () => {
    const env = { GITHUB_TOKEN: 'ghp_x', DB: bancoFalso().banco } as unknown as Env;
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({ object: { sha: 'outro-sha' } })),
    );

    const resultado = await criarRevert(env, 'Canal-Margem/canal-margem', SHA);
    expect(resultado.acao).toBe('ignorado');
    expect(resultado.motivo).toContain('main avançou');
  });

  it('não entra em loop revert-do-revert quando o commit já é revert', async () => {
    const env = { GITHUB_TOKEN: 'ghp_x', DB: bancoFalso().banco } as unknown as Env;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request) => {
        const texto = String(url);
        if (texto.endsWith('/git/ref/heads/main')) return json({ object: { sha: SHA } });
        if (texto.includes('/git/ref/heads/revert/')) return json({}, 404);
        if (texto.endsWith(`/git/commits/${SHA}`)) {
          return json({
            message: `revert: desfaz abc\n\nEste reverte "feat: algo".`,
            tree: { sha: 'tree' },
            parents: [{ sha: 'pai' }],
          });
        }
        return json({}, 404);
      }),
    );

    const resultado = await criarRevert(env, 'Canal-Margem/canal-margem', SHA);
    expect(resultado.acao).toBe('ignorado');
    expect(resultado.motivo).toContain('loop');
  });

  it('ignora workflow_run que não é falha na main', async () => {
    const env = { GITHUB_TOKEN: 'ghp_x', DB: bancoFalso().banco } as unknown as Env;
    const resposta = await tratarWorkflowRun(env, {
      action: 'completed',
      repository: { full_name: 'Canal-Margem/canal-margem' },
      workflow_run: {
        name: 'Testes e publicação',
        conclusion: 'success',
        head_branch: 'main',
        head_sha: SHA,
      },
    });
    expect(resposta.status).toBe(200);
    const corpo = (await resposta.json()) as { ignorado?: string };
    expect(corpo.ignorado).toContain('fora_da_main');
  });

  it('conta revert por módulo somente no merge do PR de revert', async () => {
    const banco = bancoFalso({
      primeiro: {
        action: 'revert.criado',
        detail: JSON.stringify({ modulos: ['factory/src'] }),
      },
    });
    const env = { DB: banco.banco } as unknown as Env;
    const resultado = await registrarMergeRevert(
      env,
      'Canal-Margem/canal-margem',
      42,
      'revert/1234567890ab',
    );
    expect(resultado).toEqual({ registrado: true, modulos: ['factory/src'] });
    expect(banco.chamadas.some((chamada) => chamada.args.includes('revert.modulo'))).toBe(true);

    const ignorado = await registrarMergeRevert(env, 'Canal-Margem/canal-margem', 7, 'fabrica/x');
    expect(ignorado.registrado).toBe(false);
  });

  it('conta reverts por módulo em janela de 24h', async () => {
    const banco = bancoFalso({ primeiro: { total: 2 } });
    const env = { DB: banco.banco } as unknown as Env;
    const total = await contarReverts24h(env, 'Canal-Margem/canal-margem', 'factory/src');
    expect(total).toBe(2);
    expect(banco.chamadas[0]?.sql).toContain("action = 'revert.modulo'");
    expect(banco.chamadas[0]?.args[0]).toBe('Canal-Margem/canal-margem@factory/src');
    expect(typeof banco.chamadas[0]?.args[1]).toBe('string');
  });

  it('corpo do revert traz todas as seções do template', () => {
    const corpo = corpoRevert('Canal-Margem/canal-margem', SHA, ['factory/src']);
    for (const secao of [
      '## Resumo Executivo',
      '## Decisão Técnica',
      '## Evidências',
      '## Plano de Rollback',
      '## Checklist Binário',
    ]) {
      expect(corpo).toContain(secao);
    }
  });
});
