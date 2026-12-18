import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

function ler(caminho: string): string {
  return readFileSync(fileURLToPath(new URL(`../../${caminho}`, import.meta.url)), 'utf8');
}

describe('invariantes de governança', () => {
  it('preserva a regra permanente de SEO e descoberta no AGENTS.md', () => {
    const agents = ler('AGENTS.md');
    expect(agents).toContain('SEO e descoberta por agentes de IA');
    expect(agents).toContain('Esta regra nunca deve ser perdida, removida, enfraquecida');
    expect(agents).toContain('protocolo operacional');
    expect(agents).toContain('Trava de auto-modificação');
  });

  it('mantém a memória de revisão com severidade, PRE-EXISTING e limite de rodadas', () => {
    const review = ler('REVIEW.md');
    for (const termo of ['BLOCKER', 'HIGH', 'MEDIUM', 'LOW', 'PRE-EXISTING', '3 rodadas']) {
      expect(review).toContain(termo);
    }
  });

  it('mantém o template obrigatório com checklist binário de 8 itens SIM', () => {
    const template = ler('.github/pull_request_template.md');
    for (const secao of [
      '## Resumo Executivo',
      '## Decisão Técnica',
      '## Evidências Empíricas',
      '## Plano de Rollback',
      '## Checklist Binário',
    ]) {
      expect(template).toContain(secao);
    }
    const itens = template
      .split('\n')
      .filter((linha) => /^\s*-\s*\[ \]\s+\*\*SIM:\*\*/.test(linha));
    expect(itens).toHaveLength(8);
  });

  it('mantém as policies de negação perigosas no opencode.jsonc', () => {
    const config = ler('opencode.jsonc');
    for (const trecho of [
      'shell:git push --force*',
      'shell:git push * main*',
      'shell:git commit * --no-verify*',
      'shell:gh pr merge * --admin*',
      'shell:wrangler deploy*',
      'read:*.env',
    ]) {
      expect(config).toContain(trecho);
    }
  });

  it('mantém a rede pós-merge documentada no playbook', () => {
    const playbook = ler('docs/08-playbook-operacional.md');
    expect(playbook).toContain('Auto-revert');
    expect(playbook).toContain('24h');
    expect(playbook).toContain('release autorizada');
  });

  it('valida Mermaid no check local e no CI mesmo em mudanças só de documentação', () => {
    const pkg = JSON.parse(ler('package.json'));
    expect(pkg.scripts.check).toContain('scripts/check-mermaid.mjs');
    expect(pkg.scripts['check:md']).toContain('scripts/check-mermaid.mjs');
    expect(pkg.scripts['check:mermaid']).toContain('scripts/check-mermaid.mjs');

    const workflow = ler('.github/workflows/tests.yml');
    expect(workflow).toContain('documentacao=true');
    expect(workflow).toContain('steps.mudancas.outputs.documentacao');
    expect(workflow).toContain('pnpm check:md');
  });
});
