/**
 * Classificador determinístico de risco por caminho.
 *
 * Mantém paridade com `scripts/lib/pr-risk.mjs` (teste de paridade no CI). A
 * label do PR só pode subir o risco, nunca derrubá-lo. Caminho não reconhecido
 * ou lista vazia é risco alto (fail-closed).
 */

export type NivelRisco = 'low' | 'medium' | 'high';

export const ORDEM_RISCO: Record<NivelRisco, number> = Object.freeze({
  low: 0,
  medium: 1,
  high: 2,
});

const REGRAS: Array<{ risco: NivelRisco; padroes: string[] }> = [
  {
    risco: 'high',
    padroes: [
      '.github/**',
      'scripts/**',
      '.opencode/**',
      '.agents/**',
      'AGENTS.md',
      'CLAUDE.md',
      'REVIEW.md',
      'opencode.jsonc',
      'wrangler.jsonc',
      'factory/**',
      'package.json',
      'pnpm-lock.yaml',
      'pnpm-workspace.yaml',
      'astro.config.mjs',
      'robots.txt',
      'public/**',
      'src/components/layout/**',
      'src/layouts/**',
      'src/lib/seo*',
      'src/lib/seo/**',
      'src/content/**',
      'src/pages/**',
    ],
  },
  {
    risco: 'medium',
    padroes: ['src/components/**', 'src/styles/**', 'src/lib/**'],
  },
  {
    risco: 'low',
    padroes: ['docs/**', 'tests/**', '*.md'],
  },
];

function compilarGlob(glob: string): RegExp {
  let regex = '^';
  for (let indice = 0; indice < glob.length; indice += 1) {
    const caractere = glob[indice];
    if (caractere === '*') {
      if (glob[indice + 1] === '*') {
        indice += 1;
        if (glob[indice + 1] === '/') {
          indice += 1;
          regex += '(?:.*/)?';
        } else {
          regex += '.*';
        }
      } else {
        regex += '[^/]*';
      }
    } else if (caractere === '?') {
      regex += '[^/]';
    } else {
      regex += caractere.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
  }
  return new RegExp(`${regex}$`);
}

const REGRAS_COMPILADAS = REGRAS.map((regra) => ({
  risco: regra.risco,
  padroes: regra.padroes.map(compilarGlob),
}));

function normalizarCaminho(caminho: string): string {
  return String(caminho).replaceAll('\\', '/').replace(/^\.\//, '');
}

export function riscoDoCaminho(caminho: string): NivelRisco {
  const normalizado = normalizarCaminho(caminho);
  for (const regra of REGRAS_COMPILADAS) {
    if (regra.padroes.some((padrao) => padrao.test(normalizado))) return regra.risco;
  }
  return 'high';
}

export function riscoMinimo(arquivos: string[] | undefined): NivelRisco | null {
  if (!Array.isArray(arquivos) || arquivos.length === 0) return null;
  let minimo: NivelRisco = 'low';
  for (const arquivo of arquivos) {
    const risco = riscoDoCaminho(arquivo);
    if (ORDEM_RISCO[risco] > ORDEM_RISCO[minimo]) minimo = risco;
  }
  return minimo;
}

export function riscoDaLabel(label: string | undefined): NivelRisco | null {
  if (typeof label !== 'string' || !label.startsWith('risk:')) return null;
  const risco = label.slice('risk:'.length);
  return risco === 'low' || risco === 'medium' || risco === 'high' ? risco : null;
}

/** Combina risco por arquivos (quando disponível) e label; a label só sobe. */
export function riscoEfetivo(
  arquivos: string[] | undefined,
  labels: string[],
): { risco: NivelRisco | null; porArquivos: NivelRisco | null; ambiguo: boolean } {
  const labelsRisco = labels
    .map((label) => riscoDaLabel(label))
    .filter((risco): risco is NivelRisco => risco !== null);
  const ambiguo = labelsRisco.length > 1;
  const daLabel = labelsRisco.reduce<NivelRisco | null>(
    (maior, atual) => (!maior || ORDEM_RISCO[atual] > ORDEM_RISCO[maior] ? atual : maior),
    null,
  );
  const porArquivos = riscoMinimo(arquivos);
  const efetivo = porArquivos ?? daLabel;
  if (!efetivo) return { risco: null, porArquivos, ambiguo };
  if (daLabel && ORDEM_RISCO[daLabel] > ORDEM_RISCO[efetivo]) {
    return { risco: daLabel, porArquivos, ambiguo };
  }
  return { risco: efetivo, porArquivos, ambiguo };
}

/** Módulo alvo do freio dinâmico (dois arquivos do mesmo diretório de topo). */
export function moduloDoCaminho(caminho: string): string {
  const normalizado = normalizarCaminho(caminho);
  const partes = normalizado.split('/');
  if (partes.length === 1) return '(raiz)';
  return partes.slice(0, 2).join('/');
}
