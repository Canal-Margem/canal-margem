# Arquitetura técnica atual

## Visão geral

O projeto é um site estático em Astro. O conteúdo editorial é versionado no repositório; o build gera HTML, busca, RSS e sitemap.

```mermaid
flowchart LR
  C[Markdown e dados editoriais] --> A[Astro]
  A --> H[HTML estático]
  A --> S[Índice de busca]
  A --> R[RSS e sitemap]
  H --> B[Navegador]
  S --> B
```

## Fontes de conteúdo

- `src/content/temas.json`: temas e metadados de navegação.
- `src/content/atualidades/*.md`: publicações recentes em ordem cronológica, com fontes e links relacionados.
- `src/content/analises/*.md`: análises de aprofundamento, com metadados validados pelo schema de conteúdo.
- `src/data/concepts.ts`: definições, exemplos e referências da seção Entenda.
- `src/content/videos/*.md`: registros antigos dos quais o site usa apenas o slug e o tema para redirecionar URLs.

`src/lib/content.ts` concentra consultas a temas, atualidades e análises. `src/pages/busca.json.ts` gera o índice estático usado pela busca no navegador. Sem JavaScript, a página ainda publica links para atualidades, temas, artigos e conceitos.

## Rotas públicas

As páginas ativas estão em `src/pages/`: home, atualidades, temas, análises, manifesto, sobre, busca, Entenda, RSS e página 404. Rotas antigas redirecionam para páginas editoriais por regras estáticas ou dinâmicas.

O RSS reúne atualidades e análises em ordem cronológica inversa. As páginas de tema exibem os dois tipos de publicação, enquanto os guias conceituais continuam na seção Entenda.

## Descoberta

`src/components/layout/Seo.astro` e `src/layouts/BaseLayout.astro` fornecem título, descrição, canonical, metadados sociais e dados estruturados quando aplicáveis. O Astro gera sitemap; `public/robots.txt` aponta para ele. Mudanças de rota precisam preservar URLs publicadas com redirecionamentos adequados.

## Desenvolvimento e build

- `pnpm dev`: servidor de desenvolvimento.
- `pnpm check`: Biome, validação de HTML e Mermaid em Markdown e checagem Astro.
- `pnpm build`: checagem e geração estática em `dist/`.
- `pnpm preview`: serve o artefato local.
- `pnpm test`: testes unitários e fluxos Playwright definidos no projeto.
