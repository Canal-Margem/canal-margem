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
      for (const regra of regras.slice(1)) {
        expect(regra.effect).toBe('allow');
        expect(permitidas.has(regra.action)).toBe(true);
        if (regra.action === 'shell') {
          expect(shellsSeguros.has(regra.resource)).toBe(true);
          expect(regra.resource).not.toContain('--output');
        }
      }
      const shellsPermitidos = new Set(
        regras
          .slice(1)
          .filter((regra) => regra.action === 'shell')
          .map((regra) => regra.resource),
      );
      for (const comando of ['gh pr diff*', 'gh pr checks*', 'gh pr view*']) {
        expect(shellsPermitidos.has(comando)).toBe(true);
      }
      for (const comando of ['git diff*', 'git log*', 'git show*']) {
        expect(shellsPermitidos.has(comando)).toBe(false);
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
    const entrega = ler('.opencode/skills/entrega-local/SKILL.md').replace(/\s+/g, ' ');
    expect(entrega).toContain('Preflight antes do PR');
    expect(entrega).toContain('git diff --numstat origin/main...HEAD');
    expect(entrega).toContain('2000 linhas ou 60 arquivos');
    expect(entrega).toContain('contagem de linhas');
    expect(entrega).toContain('gh pr checks');
    expect(entrega).toContain('revisão independente roda em background');
    expect(entrega).toContain('as duas em paralelo no risco médio/alto');
    expect(entrega).toContain('teste de regressão que falha sem a correção e falha fechado');
    expect(entrega).toContain('Projects classic');
    expect(entrega).toContain('Atualize corpo e checklist do PR em uma única edição');
    expect(entrega).toContain(
      'gh api --method PATCH repos/<owner>/<repo>/pulls/<numero> -F body=@<arquivo>',
    );

    const desenvolvimento = ler('.opencode/skills/desenvolvimento-site/SKILL.md');
    expect(desenvolvimento).toContain('preflight de `entrega-local`');

    const fluxo = ler('docs/04-desenvolvimento-local.md').replace(/\s+/g, ' ');
    expect(fluxo).toContain('gh pr checks');
    expect(fluxo).toContain('duas em paralelo no risco médio/alto');
    expect(fluxo).toContain('duas leituras são disparadas em paralelo logo após o push');
    expect(fluxo).toContain('leituras incrementais também podem rodar em paralelo');
    expect(fluxo).toContain('atualize corpo e checklist em uma única edição');
    expect(fluxo).toContain('com focos distintos');
    expect(fluxo).toContain('veredito final só sai depois de conferir os checks reais verdes');
    expect(fluxo).toContain(
      'gh api --method PATCH repos/<owner>/<repo>/pulls/<numero> -F body=@<arquivo>',
    );

    const revisao = ler('.opencode/skills/revisao-pr/SKILL.md').replace(/\s+/g, ' ');
    expect(revisao).toContain('gh pr checks');
    expect(revisao).toContain('gh pr view');
    expect(revisao).toContain('disparadas em paralelo logo após o push');
    expect(revisao).toContain('com focos distintos');
    expect(revisao).toContain(
      'veredito final só sai depois de conferir os checks reais verdes no SHA revisado',
    );
    expect(revisao).toContain('leituras incrementais também podem rodar em paralelo');
  });

  it('define a skill de manutenção com auditoria, limpeza segura e limites explícitos', () => {
    const skill = ler('.opencode/skills/manutencao-repositorio/SKILL.md').replace(/\s+/g, ' ');
    for (const termo of [
      'Manutenção do repositório',
      '`audit` (padrão)',
      '`apply-safe`',
      '`fix`',
      'git fetch --prune origin',
      '`MERGED`',
      '`headRefOid`',
      'headRepository',
      'SHA remoto atual',
      'fechado sem merge',
      'autorização nomeando a exclusão',
      'Nunca apague `main`',
      'confirme a conta `Acauhi99`',
      'secret-scanning/alerts',
      'queued`, `requested`, `pending`, `in_progress` ou `waiting`',
      'git log -1 --format=%H origin/main',
      'git merge-base --is-ancestor <ultimo_commit> <commit_sha_da_analise>',
      'trate como defasada',
      'Dependabot',
      'code scanning',
      'OSV-Scanner',
      'limpar-trabalho-local.mjs',
      'Nunca use `--force`',
      'Não apaga branch remota',
      'não altere `.github/**`',
      'revisão independente ou ruleset',
      'não documente nem execute comando de exclusão remota que contorne policy de negação',
    ]) {
      expect(skill).toContain(termo);
    }

    expect(skill).not.toContain('-X DELETE');
    expect(skill).not.toContain('--method DELETE');
    expect(skill).not.toMatch(/git push[^`]*--delete/i);
    expect(skill).not.toMatch(/gh api[^`]*\bDELETE\b/i);

    expect(ler('AGENTS.md')).toContain('manutencao-repositorio');
    const fluxo = ler('docs/04-desenvolvimento-local.md');
    expect(fluxo).toContain('manutencao-repositorio');
    expect(fluxo).toContain('sem exclusão remota pela skill');
  });

  it('documenta a instrumentação edge-first com contas, ordem obrigatória e desligamento nos painéis', () => {
    const runbook = ler('docs/07-runbooks.md').replace(/\s+/g, ' ');
    for (const termo of [
      'Instrumentação edge-first',
      'Cloudflare Web Analytics',
      'AI Crawl Control',
      'Google Search Console',
      'Bing Webmaster Tools',
      'UptimeRobot',
      'Contato.canalmargem@gmail.com',
      'contato.canalmargem@gmail.com',
      'recuperação',
      'modo observação',
      'auto-injeção',
      'snippet manual',
      'Ordem obrigatória: privacidade → release `site-*` → Web Analytics',
      'revisar a política de privacidade antes',
      'desligamento no painel',
      'Smoke pós-rollback',
    ]) {
      expect(runbook).toContain(termo);
    }

    const adr = ler('docs/decisions/ADR-instrumentacao-edge-first.md');
    for (const termo of [
      'OPT-A',
      'OPT-B',
      'OPT-C',
      'Invariantes protegidas',
      'Armadilhas',
      'Rollback',
      'Verificação',
    ]) {
      expect(adr).toContain(termo);
    }
    expect(ler('docs/README.md')).toContain('ADR-instrumentacao-edge-first.md');
  });

  it('mantém css-what corrigido no override e no lockfile', () => {
    const corrigida = ([major, minor, patch]: number[]) =>
      major > 8 || (major === 8 && (minor > 1 || (minor === 1 && patch >= 0)));

    const workspace = ler('pnpm-workspace.yaml');
    const override = workspace.match(/^\s{2}css-what:\s*["']?\^?(\d+)\.(\d+)\.(\d+)/m);
    if (!override) throw new Error('override de css-what ausente em pnpm-workspace.yaml');
    const versaoOverride = override.slice(1).map(Number);
    expect(corrigida(versaoOverride), 'override de css-what anterior a 8.1.0').toBe(true);

    const lock = ler('pnpm-lock.yaml');
    const versoes = [
      ...lock.matchAll(/^\s{2}['"]?css-what@(\d+)\.(\d+)\.(\d+)[^\n:]*['"]?:\s*(?:\{\})?\s*$/gm),
    ].map((match) => match.slice(1).map(Number));
    expect(versoes.length, 'nenhuma versão de css-what reconhecida no lockfile').toBeGreaterThan(0);

    for (const [major, minor, patch] of versoes) {
      expect(corrigida([major, minor, patch]), `css-what@${major}.${minor}.${patch}`).toBe(true);
    }
  });

  it('mantém domutils corrigido no override e no lockfile', () => {
    const corrigida = ([major, minor, patch]: number[]) =>
      major > 4 || (major === 4 && (minor > 1 || (minor === 1 && patch >= 0)));

    const workspace = ler('pnpm-workspace.yaml');
    const override = workspace.match(/^\s{2}domutils:\s*["']?\^?(\d+)\.(\d+)\.(\d+)/m);
    if (!override) throw new Error('override de domutils ausente em pnpm-workspace.yaml');
    const versaoOverride = override.slice(1).map(Number);
    expect(corrigida(versaoOverride), 'override de domutils anterior a 4.1.0').toBe(true);

    const lock = ler('pnpm-lock.yaml');
    const versoes = [
      ...lock.matchAll(/^\s{2}['"]?domutils@(\d+)\.(\d+)\.(\d+)[^\n:]*['"]?:\s*(?:\{\})?\s*$/gm),
    ].map((match) => match.slice(1).map(Number));
    expect(versoes.length, 'nenhuma versão de domutils reconhecida no lockfile').toBeGreaterThan(0);

    for (const [major, minor, patch] of versoes) {
      expect(corrigida([major, minor, patch]), `domutils@${major}.${minor}.${patch}`).toBe(true);
    }
  });
});
