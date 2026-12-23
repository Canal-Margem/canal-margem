import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

function ler(caminho: string): string {
  return readFileSync(fileURLToPath(new URL(`../../${caminho}`, import.meta.url)), 'utf8');
}

describe('contrato edge-first (fonte)', () => {
  it('não declara dependência de analytics ou tracking no package.json', () => {
    const pkg = JSON.parse(ler('package.json')) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
      optionalDependencies?: Record<string, string>;
      peerDependencies?: Record<string, string>;
    };
    const nomes = [
      ...Object.keys(pkg.dependencies ?? {}),
      ...Object.keys(pkg.devDependencies ?? {}),
      ...Object.keys(pkg.optionalDependencies ?? {}),
      ...Object.keys(pkg.peerDependencies ?? {}),
    ].map((nome) => nome.toLowerCase());
    const proibidos = [
      'analytics',
      'clarity',
      'hotjar',
      'contentsquare',
      'posthog',
      'plausible',
      'umami',
      'matomo',
      'gtag',
      'tagmanager',
      'cloudflareinsights',
      'tracking',
      'pixel',
      'mixpanel',
      'amplitude',
      'segment',
      'fathom',
      'tiktok',
      'facebook',
      'linkedin',
      'snap',
      'beacon',
    ];
    for (const termo of proibidos) {
      expect(
        nomes.filter((nome) => nome.includes(termo)),
        `dependência com "${termo}" encontrada`,
      ).toEqual([]);
    }
  });

  it('mantém exatamente um link de privacidade no bloco de base do rodapé', () => {
    const footer = ler('src/components/layout/Footer.astro');
    const base = footer.slice(footer.indexOf('site-footer__base'));
    expect(base.match(/href="\/privacidade"/g)).toHaveLength(1);
    expect(footer.match(/href="\/privacidade"/g)).toHaveLength(1);
  });

  it('mantém seções e fornecedores obrigatórios na fonte da política', () => {
    const pagina = ler('src/pages/privacidade.astro');
    for (const secao of ['controlador', 'dados', 'cookies', 'retencao', 'direitos']) {
      expect(pagina).toContain(`id="${secao}"`);
    }
    for (const fornecedor of ['Cloudflare', 'Google', 'Microsoft', 'UptimeRobot']) {
      expect(pagina).toContain(fornecedor);
    }
  });
});
