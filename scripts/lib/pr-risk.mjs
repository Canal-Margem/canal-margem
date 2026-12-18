/**
 * Calcula o risco mínimo de um PR a partir dos caminhos alterados.
 *
 * A label do PR pode subir o risco, nunca derrubar. Um `risk:low` em `.github/**`
 * falha na política; um `risk:high` em `docs/**` continua válido. Caminho não
 * reconhecido é `high`.
 */

export const NIVEIS = Object.freeze({ low: 0, medium: 1, high: 2 });

const REGRAS = [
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

function compilarGlob(glob) {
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

function normalizarCaminho(caminho) {
  return String(caminho).replaceAll('\\', '/').replace(/^\.\//, '');
}

/**
 * @param {string} caminho
 * @returns {'low' | 'medium' | 'high'}
 */
export function riscoDoCaminho(caminho) {
  const normalizado = normalizarCaminho(caminho);
  for (const regra of REGRAS_COMPILADAS) {
    if (regra.padroes.some((padrao) => padrao.test(normalizado))) return regra.risco;
  }
  return 'high';
}

/**
 * @param {string[] | undefined} arquivos
 * @returns {'low' | 'medium' | 'high' | null}
 */
export function riscoMinimo(arquivos) {
  if (!Array.isArray(arquivos) || arquivos.length === 0) return null;
  let minimo = 'low';
  for (const arquivo of arquivos) {
    const risco = riscoDoCaminho(arquivo);
    if (NIVEIS[risco] > NIVEIS[minimo]) minimo = risco;
  }
  return minimo;
}

/**
 * @param {string[]} arquivos
 * @param {'low' | 'medium' | 'high'} risco
 * @returns {string[]}
 */
export function arquivosComRisco(arquivos, risco) {
  return arquivos.filter((arquivo) => riscoDoCaminho(arquivo) === risco);
}

/**
 * @param {string | undefined} label
 * @returns {'low' | 'medium' | 'high' | null}
 */
export function riscoDaLabel(label) {
  if (typeof label !== 'string' || !label.startsWith('risk:')) return null;
  const risco = label.slice('risk:'.length);
  return risco in NIVEIS ? risco : null;
}

/**
 * @param {string | undefined} label
 * @param {'low' | 'medium' | 'high'} minimo
 * @returns {boolean}
 */
export function labelAtende(label, minimo) {
  const nivelLabel = NIVEIS[riscoDaLabel(label)];
  const nivelMinimo = NIVEIS[minimo];
  return nivelLabel !== undefined && nivelMinimo !== undefined && nivelLabel >= nivelMinimo;
}
