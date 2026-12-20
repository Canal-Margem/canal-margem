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

  it('define agentes locais com permissões somente leitura e skills do fluxo local', () => {
    const permitidas = new Set(['read', 'glob', 'grep', 'webfetch', 'skill', 'shell']);
    const shellsSeguros = new Set([
      'git status*',
      'git diff*',
      'git log*',
      'git show*',
      'git rev-parse*',
      'gh pr view*',
      'gh pr diff*',
      'gh pr checks*',
      'gh pr list*',
      'gh run view*',
    ]);

    for (const caminho of [
      '.opencode/agents/revisor-codigo.md',
      '.opencode/agents/revisor-editorial.md',
    ]) {
      const texto = ler(caminho);
      expect(texto).toContain('mode: subagent');
      expect(texto).not.toContain('gh api');

      const frontmatter = texto.split('---')[1] ?? '';
      const regras = [
        ...frontmatter.matchAll(/- action: ([^\n]+)\n\s+resource: ([^\n]+)\n\s+effect: (\w+)/g),
      ].map((match) => ({
        action: match[1].replaceAll('"', ''),
        resource: match[2].replaceAll('"', ''),
        effect: match[3],
      }));

      expect(regras[0]).toEqual({ action: '*', resource: '*', effect: 'deny' });
      expect(regras.length).toBeGreaterThan(1);

      const permitidasNoAgente = regras.slice(1).filter((regra) => regra.effect === 'allow');
      for (const regra of permitidasNoAgente) {
        expect(permitidas.has(regra.action)).toBe(true);
        if (regra.action === 'shell') expect(shellsSeguros.has(regra.resource)).toBe(true);
      }
      const shellsPermitidos = new Set(
        permitidasNoAgente
          .filter((regra) => regra.action === 'shell')
          .map((regra) => regra.resource),
      );
      for (const comando of ['git diff*', 'git log*', 'git show*', 'git rev-parse*']) {
        expect(shellsPermitidos.has(comando)).toBe(true);
      }

      const negadasNoAgente = regras.slice(1).filter((regra) => regra.effect === 'deny');
      expect(new Set(negadasNoAgente.map((regra) => regra.resource))).toEqual(
        new Set(['*--out*', '*--ext*', '*--text*']),
      );

      const casa = (padrao: string, valor: string) =>
        new RegExp(
          `^${padrao
            .split('*')
            .map((parte) => parte.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
            .join('.*')}$`,
        ).test(valor);
      const efeitoDe = (comando: string) => {
        let efeito = 'ask';
        for (const regra of regras) {
          if (casa(regra.action, 'shell') && casa(regra.resource, comando)) {
            efeito = regra.effect;
          }
        }
        return efeito;
      };

      for (const comando of [
        'git diff HEAD~1',
        'git log -1 --oneline',
        'git show HEAD',
        'git rev-parse HEAD',
      ]) {
        expect(efeitoDe(comando)).toBe('allow');
      }
      for (const comando of [
        'git diff --output=/tmp/x HEAD',
        'git show -s --output=/dev/null HEAD',
        'git log -1 --output=/tmp/x',
        'git diff --ext-diff HEAD',
        'git show --textconv HEAD',
      ]) {
        expect(efeitoDe(comando)).toBe('deny');
      }

      const acoes = new Set(regras.map((regra) => regra.action));
      expect(acoes.has('edit')).toBe(false);
    }

    expect(ler('.opencode/skills/entrega-local/SKILL.md')).toContain('Entrega local');
    expect(ler('.opencode/skills/desenvolvimento-site/SKILL.md')).toContain(
      'Desenvolvimento do site',
    );
  });

  it('mantém o preflight de diff e o acompanhamento de checks no fluxo de entrega', () => {
    const entrega = ler('.opencode/skills/entrega-local/SKILL.md');
    expect(entrega).toContain('Preflight antes do PR');
    expect(entrega).toContain('git diff --numstat origin/main...HEAD');
    expect(entrega).toContain('2000 linhas ou 60 arquivos');
    expect(entrega).toContain('contagem de linhas');
    expect(entrega).toContain('gh pr checks');
    expect(entrega).toContain('revisão independente roda em background');

    const desenvolvimento = ler('.opencode/skills/desenvolvimento-site/SKILL.md');
    expect(desenvolvimento).toContain('preflight de `entrega-local`');

    expect(ler('docs/04-desenvolvimento-local.md')).toContain('gh pr checks');
    const revisao = ler('.opencode/skills/revisao-pr/SKILL.md');
    expect(revisao).toContain('gh pr checks');
    expect(revisao).toContain('gh pr view');
  });
});
