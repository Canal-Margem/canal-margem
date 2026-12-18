import { describe, expect, it } from 'vitest';
import {
  arquivosComRisco as arquivosComRiscoScript,
  riscoDoCaminho as riscoScript,
} from '../../scripts/lib/pr-risk.mjs';
import { riscoDoCaminho, riscoEfetivo, riscoMinimo } from '../src/risco';

const CAMINHOS = [
  'docs/guia.md',
  'README.md',
  'tests/unit/risco.test.ts',
  'src/components/Card.astro',
  'src/lib/format.ts',
  'src/lib/seo.ts',
  'src/layouts/BaseLayout.astro',
  'src/content/a.md',
  'src/pages/index.astro',
  '.github/workflows/tests.yml',
  '.opencode/skills/revisao-pr/SKILL.md',
  'AGENTS.md',
  'factory/src/entrega.ts',
  'scripts/pr-policy.mjs',
  'package.json',
  'pnpm-lock.yaml',
  'wrangler.jsonc',
  'desconhecido.xyz',
];

describe('classificador de risco da fábrica', () => {
  it('mantém paridade com scripts/lib/pr-risk.mjs', () => {
    for (const caminho of CAMINHOS) {
      expect(riscoDoCaminho(caminho)).toBe(riscoScript(caminho));
    }
    expect(arquivosComRiscoScript(CAMINHOS, 'high')).toEqual(
      CAMINHOS.filter((caminho) => riscoDoCaminho(caminho) === 'high'),
    );
  });

  it('classifica governança nova como alto risco', () => {
    expect(riscoDoCaminho('CLAUDE.md')).toBe('high');
    expect(riscoDoCaminho('REVIEW.md')).toBe('high');
  });

  it('fail-closed para lista vazia e somatório por maior risco', () => {
    expect(riscoMinimo([])).toBeNull();
    expect(riscoMinimo(['docs/a.md', 'src/components/Card.astro'])).toBe('medium');
    expect(riscoMinimo(['docs/a.md', 'factory/src/entrega.ts'])).toBe('high');
  });

  it('label só sobe o risco', () => {
    expect(riscoEfetivo(['docs/a.md'], ['risk:high'])).toMatchObject({
      risco: 'high',
      porArquivos: 'low',
      ambiguo: false,
    });
    expect(riscoEfetivo(['factory/src/entrega.ts'], ['risk:low']).risco).toBe('high');
    expect(riscoEfetivo(['docs/a.md'], ['risk:low', 'risk:high']).ambiguo).toBe(true);
  });
});
