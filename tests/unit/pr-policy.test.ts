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

const ITENS = [
  'Ataquei a premissa inicial e confirmei no código real que esta mudança resolve a causa raiz e não apenas o sintoma?',
  'Consultei o histórico Git (`why`) para garantir que não estou reintroduzindo um bug antigo?',
  'Criei ou executei uma verificação empírica do fluxo real (além de unit tests mockados) e ela passou?',
  'Build, Typecheck, Linter e Security Scan rodaram sem nenhum erro ou warning novo?',
  'Todas as regras específicas listadas no `REVIEW.md` deste repositório foram conferidas item a item?',
  'Um subagente revisor independente (com contexto limpo e em no máximo 3 rodadas) aprovou o diff sem achados BLOCKER/HIGH/MEDIUM abertos?',
  'Se classificado como risco alto, a mudança é retrocompatível no estado/banco e está isolada por Feature Flag ou Smoke Test pós-merge?',
  'Este PR é atômico e pode ser revertido em 1 minuto sem corromper dados?',
];

function checklist(marcado = true) {
  return ITENS.map((item) => `- [${marcado ? 'x' : ' '}] **SIM:** ${item}`).join('\n');
}

function corpoPadrao() {
  return [
    '## Resumo Executivo (Para Auditoria Rápida do Fundador)',
    '- **Objetivo:** ajusta a política de PR.',
    '- **Classificação Automática de Risco:** risk:low.',
    '## Decisão Técnica (`arena`)',
    '- **Abordagem Escolhida:** atualizar o script.',
    '## Evidências Empíricas de Verificação',
    '- **Verification Skill / Comando Executado:** `pnpm test:unit`',
    '## Plano de Rollback Imediato',
    '- **Comando/Procedimento de Revert:** `git revert <commit>`.',
    '## Checklist Binário Obrigatório (Todos devem ser [x] SIM para liberar Auto-Merge)',
    checklist(),
  ].join('\n\n');
}

function evento(ajustes: Partial<Payload['pull_request']> = {}): Payload {
  return {
    pull_request: {
      title: 'chore(ci): valida política de PR',
      body: corpoPadrao(),
      user: { login: 'Acauhi99' },
      labels: [{ name: 'risk:low' }],
      changed_files: 1,
      additions: 1,
      deletions: 1,
      ...ajustes,
    },
  };
}

function executar(payload: Payload, arquivos?: string[], linhas?: string[], removidos?: string[]) {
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
  if (removidos) {
    const lista = join(DIR, `removidos-${sequencia++}.txt`);
    writeFileSync(lista, `${removidos.join('\n')}\n`);
    env.PR_DELETED_PATH = lista;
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

  it('exige as seções do template do playbook', () => {
    const { status, saida } = executar(evento({ body: '## Resumo\n\nCorpo curto.' }));

    expect(status).toBe(1);
    expect(saida).toContain('Resumo Executivo');
    expect(saida).toContain('Checklist Binário');
  });

  it('aceita checklist canônico com itens ainda pendentes para a revisão preencher', () => {
    const corpo = corpoPadrao().replace('- [x] **SIM:**', '- [ ] **SIM:**');
    const { status } = executar(evento({ body: corpo }));

    expect(status).toBe(0);
  });

  it('recusa checklist sem itens SIM', () => {
    const corpo = corpoPadrao().replace('**SIM:**', '**TALVEZ:**');
    const { status, saida } = executar(evento({ body: corpo }));

    expect(status).toBe(1);
    expect(saida).toContain('**SIM:**');
  });

  it('recusa checklist fabricado com 8 itens SIM fora do template', () => {
    const fabricado = Array.from(
      { length: 8 },
      (_, indice) => `- [x] **SIM:** item inventado ${indice + 1}`,
    ).join('\n');
    const corpo = corpoPadrao().replace(checklist(), fabricado);
    const { status, saida } = executar(evento({ body: corpo }));

    expect(status).toBe(1);
    expect(saida).toContain('diverge do template');
  });

  it('aceita PR do Renovate com label de risco e sem template', () => {
    const { status } = executar(
      evento({
        user: { login: 'renovate[bot]' },
        body: 'Atualiza dependências.',
        labels: [{ name: 'risk:high' }],
      }),
    );

    expect(status).toBe(0);
  });

  it('exige template também de outro bot', () => {
    const { status, saida } = executar(
      evento({ user: { login: 'outro-bot[bot]' }, body: 'Abre o PR.' }),
    );

    expect(status).toBe(1);
    expect(saida).toContain('Resumo Executivo');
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

  it('não conta linhas nem arquivos removidos por completo nos limites de tamanho', () => {
    const { status, saida } = executar(
      evento({ changed_files: 70, additions: 0, deletions: 9000, labels: [{ name: 'risk:high' }] }),
      ['factory/a.ts', 'docs/guia.md'],
      ['0\t9000\tfactory/a.ts', '0\t0\tdocs/guia.md'],
      ['factory/a.ts'],
    );

    expect(status).toBe(0);
    expect(saida).toContain('não contam no limite de tamanho');
  });

  it('arquivo removido continua sujeito ao risco mínimo do caminho', () => {
    const { status, saida } = executar(
      evento({ changed_files: 1, deletions: 5000 }),
      ['.github/workflows/tests.yml'],
      ['0\t5000\t.github/workflows/tests.yml'],
      ['.github/workflows/tests.yml'],
    );

    expect(status).toBe(1);
    expect(saida).toContain('risco mínimo risk:high');
  });

  it('arquivo modificado continua contando no limite de linhas', () => {
    const { status, saida } = executar(
      evento({ changed_files: 1, additions: 5000, labels: [{ name: 'risk:high' }] }),
      ['docs/guia.md'],
      ['5000\t0\tdocs/guia.md'],
      [],
    );

    expect(status).toBe(1);
    expect(saida).toContain('limite é 2000');
  });
});
