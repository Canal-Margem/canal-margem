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

function executar(payload: Payload) {
  const caminho = join(DIR, `evento-${sequencia++}.json`);
  writeFileSync(caminho, JSON.stringify(payload));
  const resultado = spawnSync(process.execPath, [SCRIPT], {
    encoding: 'utf8',
    env: { ...process.env, GITHUB_EVENT_PATH: caminho },
  });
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
});
