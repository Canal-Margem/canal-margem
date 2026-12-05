// @ts-check

import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';

const retiredPrefixes = [
  '/auditoria',
  '/calculadora',
  '/comparar',
  '/dados',
  '/design-system',
  '/evidencias',
  '/indicador',
  '/politicas',
  '/tema',
  '/temas/democracia',
  '/temas/desigualdade',
  '/temas/poder-economico',
  '/temas/renda',
  '/temas/servicos-publicos',
  '/videos',
];

// Domínio provisório enquanto canalmargem.com não existe. Atualize também `site.url` em src/config/site.ts.
export default defineConfig({
  site: 'https://canal-margem.contato-canalmargem.workers.dev',
  trailingSlash: 'ignore',
  redirects: {
    '/auditoria': '/sobre',
    '/calculadora': '/entenda',
    '/comparar': '/entenda/como-ler-os-dados',
    '/dados': '/temas',
    '/design-system': '/sobre',
    '/evidencias': '/entenda/como-ler-os-dados',
    '/politicas': '/temas',
    '/videos': '/analises',
    '/temas/renda': '/temas',
    '/temas/servicos-publicos': '/temas',
    '/temas/democracia': '/temas',
    '/temas/desigualdade': '/temas',
    '/temas/poder-economico': '/temas',
  },
  integrations: [
    sitemap({
      filter: (page) => {
        const path = new URL(page).pathname.replace(/\/$/, '') || '/';
        return !retiredPrefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
      },
    }),
  ],
  image: {
    domains: ['images.unsplash.com'],
  },
  prefetch: {
    prefetchAll: false,
    defaultStrategy: 'hover',
  },
});
