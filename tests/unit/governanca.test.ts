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

  it('documenta o fluxo local e mantém o ruleset sem checks de agente remoto', () => {
    const fluxo = ler('docs/04-desenvolvimento-local.md');
    expect(fluxo).toContain('Revisão independente');
    expect(fluxo).toContain('release `site-*`');
    expect(fluxo).toContain('pnpm audit:public');

    const ruleset = JSON.parse(ler('.github/rulesets/main.json'));
    const checks = ruleset.rules.find(
      (regra: { type: string }) => regra.type === 'required_status_checks',
    ).parameters.required_status_checks;
    const contextos = checks.map((check: { context: string }) => check.context);
    expect(contextos).toContain('Política de PR');
    expect(contextos).not.toContain('agent/review');
    expect(contextos).not.toContain('agent/delivery');
  });

  it('define agentes locais somente leitura e skills do fluxo local', () => {
    const revisor = ler('.opencode/agents/revisor-codigo.md');
    const editorial = ler('.opencode/agents/revisor-editorial.md');
    for (const agente of [revisor, editorial]) {
      expect(agente).toContain('mode: subagent');
      expect(agente).toContain('effect: deny');
      expect(agente).toContain('effect: allow');
    }
    expect(ler('.opencode/skills/entrega-local/SKILL.md')).toContain('Entrega local');
    expect(ler('.opencode/skills/desenvolvimento-site/SKILL.md')).toContain(
      'Desenvolvimento do site',
    );
  });
});
