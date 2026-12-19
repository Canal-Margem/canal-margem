import { describe, expect, it } from 'vitest';
import {
  arquivosComRisco,
  labelAtende,
  riscoDaLabel,
  riscoDoCaminho,
  riscoMinimo,
} from '../../scripts/lib/pr-risk.mjs';

describe('riscoDoCaminho', () => {
  it.each([
    ['docs/04-desenvolvimento-local.md', 'low'],
    ['tests/unit/pr-risk.test.ts', 'low'],
    ['README.md', 'low'],
    ['CONTRIBUTING.md', 'low'],
  ])('classifica %s como %s', (caminho, esperado) => {
    expect(riscoDoCaminho(caminho)).toBe(esperado);
  });

  it.each([
    ['.github/workflows/tests.yml', 'high'],
    ['.github/dependabot.yml', 'high'],
    ['scripts/pr-policy.mjs', 'high'],
    ['scripts/lib/pr-risk.mjs', 'high'],
    ['.opencode/skills/politica-de-merge/SKILL.md', 'high'],
    ['.agents/skills/revisao-paginas-publicas/SKILL.md', 'high'],
    ['AGENTS.md', 'high'],
    ['CLAUDE.md', 'high'],
    ['REVIEW.md', 'high'],
    ['factory/src/entrega.ts', 'high'],
    ['opencode.jsonc', 'high'],
    ['wrangler.jsonc', 'high'],
    ['package.json', 'high'],
    ['pnpm-lock.yaml', 'high'],
    ['pnpm-workspace.yaml', 'high'],
    ['astro.config.mjs', 'high'],
    ['public/robots.txt', 'high'],
    ['src/components/layout/Seo.astro', 'high'],
    ['src/layouts/BaseLayout.astro', 'high'],
    ['src/lib/seo.ts', 'high'],
    ['src/lib/seo/index.ts', 'high'],
    ['src/content/artigos/exemplo.md', 'high'],
    ['src/pages/index.astro', 'high'],
    ['desconhecido.xyz', 'high'],
    ['src/env.d.ts', 'high'],
  ])('classifica %s como %s', (caminho, esperado) => {
    expect(riscoDoCaminho(caminho)).toBe(esperado);
  });

  it.each([
    ['src/components/Card.astro', 'medium'],
    ['src/styles/global.css', 'medium'],
    ['src/lib/format.ts', 'medium'],
  ])('classifica %s como %s', (caminho, esperado) => {
    expect(riscoDoCaminho(caminho)).toBe(esperado);
  });

  it('normaliza barras invertidas e prefixo ./', () => {
    expect(riscoDoCaminho('./docs\\guia.md')).toBe('low');
  });

  it('não confunde arquivo na raiz com arquivo em subdiretório', () => {
    expect(riscoDoCaminho('docs/README.md')).toBe('low');
    expect(riscoDoCaminho('README.md')).toBe('low');
  });
});

describe('riscoMinimo', () => {
  it('usa o maior risco entre os arquivos', () => {
    expect(riscoMinimo(['docs/guia.md', 'src/components/Card.astro'])).toBe('medium');
    expect(riscoMinimo(['docs/guia.md', 'src/pages/index.astro'])).toBe('high');
    expect(riscoMinimo(['tests/unit/a.test.ts', 'README.md'])).toBe('low');
  });

  it('retorna null para lista vazia ou ausente', () => {
    expect(riscoMinimo([])).toBeNull();
    expect(riscoMinimo(undefined)).toBeNull();
  });

  it('lista os arquivos que exigem o risco', () => {
    expect(
      arquivosComRisco(
        ['docs/guia.md', '.github/workflows/tests.yml', 'src/pages/index.astro'],
        'high',
      ),
    ).toEqual(['.github/workflows/tests.yml', 'src/pages/index.astro']);
  });
});

describe('labelAtende', () => {
  it('aceita label igual ou maior que o mínimo', () => {
    expect(labelAtende('risk:low', 'low')).toBe(true);
    expect(labelAtende('risk:medium', 'low')).toBe(true);
    expect(labelAtende('risk:high', 'medium')).toBe(true);
    expect(labelAtende('risk:high', 'high')).toBe(true);
  });

  it('recusa label menor que o mínimo', () => {
    expect(labelAtende('risk:low', 'medium')).toBe(false);
    expect(labelAtende('risk:medium', 'high')).toBe(false);
  });

  it('recusa label desconhecida', () => {
    expect(labelAtende('risk:foo', 'low')).toBe(false);
    expect(labelAtende('high', 'low')).toBe(false);
  });
});

describe('riscoDaLabel', () => {
  it('extrai o risco da label', () => {
    expect(riscoDaLabel('risk:low')).toBe('low');
    expect(riscoDaLabel('risk:medium')).toBe('medium');
    expect(riscoDaLabel('risk:high')).toBe('high');
  });

  it('retorna null para label inválida', () => {
    expect(riscoDaLabel('risk:foo')).toBeNull();
    expect(riscoDaLabel('risk:')).toBeNull();
    expect(riscoDaLabel(undefined)).toBeNull();
  });
});
