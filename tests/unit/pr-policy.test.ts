import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';

const SCRIPT = fileURLToPath(new URL('../../scripts/pr-policy.mjs', import.meta.url));
const DIR = mkdtempSync(join(tmpdir(), 'pr-policy-'));
let sequencia = 0;

afterAll(() => {
  rmSync(DIR, { recursive: true, force: true });
});

type Payload = {
  pull_request: {
    title: string;
    body: string;
    user: { login: string };
    labels: Array<{ name: string }>;
    changed_files: number;
    additions: number;
    deletions: number;
  };
};

function evento(ajustes: Partial<Payload['pull_request']> = {}): Payload {
  return {
    pull_request: {
      title: 'chore(ci): valida política de PR',
      body: '## Resumo\n\nAjusta a política.\n\n## Validação\n\n- [x] pnpm test:unit\n\n## Riscos\n\nBaixo.',
      user: { login: 'Acauhi99' },
      labels: [{ name: 'risk:low' }],
      changed_files: 1,
      additions: 1,
      deletions: 1,
      ...ajustes,
    },
  };
}

function executar(payload: Payload, arquivos?: string[], linhas?: string[]) {
  const caminho = join(DIR, `evento-${sequencia++}.json`);
  writeFileSync(caminho, JSON.stringify(payload));
  const env: NodeJS.ProcessEnv = { ...process.env, GITHUB_EVENT_PATH: caminho };
  if (arquivos) {
    const lista = join(DIR, `arquivos-${sequencia++}.txt`);
    writeFileSync(lista, `${arquivos.join('\n')}\n`);
    env.PR_FILES_PATH = lista;
  }
  if (linhas) {
    const estatisticas = join(DIR, `linhas-${sequencia++}.txt`);
    writeFileSync(estatisticas, `${linhas.join('\n')}\n`);
    env.PR_STATS_PATH = estatisticas;
  }
  const resultado = spawnSync(process.execPath, [SCRIPT], { encoding: 'utf8', env });
  return { status: resultado.status, saida: `${resultado.stdout}${resultado.stderr}` };
}

describe('política de PR', () => {
  it('aceita PR dentro da política', () => {
    const { status, saida } = executar(evento());

    expect(status).toBe(0);
    expect(saida).toContain('Política de PR atendida.');
  });

  it('recusa PR sem label de risco', () => {
    const { status, saida } = executar(evento({ labels: [] }));

    expect(status).toBe(1);
    expect(saida).toContain('precisa de exatamente uma label de risco');
  });

  it('aceita PR do Dependabot rotulado como risk:high', () => {
    const { status } = executar(
      evento({
        user: { login: 'dependabot[bot]' },
        body: 'Atualiza dependências.',
        labels: [{ name: 'risk:high' }],
        changed_files: 2,
        additions: 10,
        deletions: 10,
      }),
    );

    expect(status).toBe(0);
  });

  it('recusa PR de bot sem label de risco', () => {
    const { status, saida } = executar(
      evento({
        user: { login: 'dependabot[bot]' },
        body: 'Atualiza dependências.',
        labels: [],
      }),
    );

    expect(status).toBe(1);
    expect(saida).toContain('precisa de exatamente uma label de risco');
  });

  it('exige risk:high em diff grande', () => {
    const { status, saida } = executar(
      evento({ changed_files: 16, labels: [{ name: 'risk:medium' }] }),
    );

    expect(status).toBe(1);
    expect(saida).toContain('exige a label risk:high');
  });

  it('aceita diff grande com risk:high', () => {
    const { status } = executar(evento({ changed_files: 16, labels: [{ name: 'risk:high' }] }));

    expect(status).toBe(0);
  });

  it('ignora linhas de lockfile no limite de tamanho', () => {
    const { status } = executar(
      evento({ additions: 5000, deletions: 100, labels: [{ name: 'risk:high' }] }),
      ['package.json', 'pnpm-lock.yaml'],
      ['1\t1\tpackage.json', '4800\t200\tpnpm-lock.yaml'],
    );

    expect(status).toBe(0);
  });

  it('mantém o limite para arquivo não gerado', () => {
    const { status, saida } = executar(
      evento({ additions: 5000, labels: [{ name: 'risk:high' }] }),
      ['src/a.ts'],
      ['5000\t0\tsrc/a.ts'],
    );

    expect(status).toBe(1);
    expect(saida).toContain('limite é 2000');
  });

  it('sem numstat usa o total do payload', () => {
    const { status, saida } = executar(evento({ additions: 5000 }));

    expect(status).toBe(1);
    expect(saida).toContain('limite é 2000');
  });

  it('recusa label menor que o risco mínimo dos caminhos', () => {
    const { status, saida } = executar(evento(), ['.github/workflows/tests.yml']);

    expect(status).toBe(1);
    expect(saida).toContain('risco mínimo risk:high');
  });

  it('aceita label acima do risco mínimo', () => {
    const { status } = executar(evento({ labels: [{ name: 'risk:high' }] }), ['docs/guia.md']);

    expect(status).toBe(0);
  });

  it('aceita risk:low em documentação e testes', () => {
    const { status } = executar(evento(), ['docs/guia.md', 'tests/unit/a.test.ts']);

    expect(status).toBe(0);
  });

  it('recusa risk:medium em página pública', () => {
    const { status, saida } = executar(evento({ labels: [{ name: 'risk:medium' }] }), [
      'src/pages/index.astro',
    ]);

    expect(status).toBe(1);
    expect(saida).toContain('risco mínimo risk:high');
  });

  it('recusa risk:low em dependência do Dependabot', () => {
    const { status, saida } = executar(
      evento({
        user: { login: 'dependabot[bot]' },
        body: 'Atualiza dependências.',
        labels: [{ name: 'risk:low' }],
        changed_files: 2,
        additions: 10,
        deletions: 10,
      }),
      ['package.json', 'pnpm-lock.yaml'],
    );

    expect(status).toBe(1);
    expect(saida).toContain('risco mínimo risk:high');
  });

  it('ignora linhas vazias na lista de arquivos', () => {
    const { status } = executar(evento(), ['', 'docs/guia.md', '']);

    expect(status).toBe(0);
  });
});
