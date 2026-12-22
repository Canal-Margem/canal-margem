# ADR — migração da rota Entenda para Conceitos

- **Status:** implementado em 2026-12-22.
- **Card:** #35 (revisão dos temas e nomenclatura de “Entenda”).
- **Contexto:** a revisão editorial decidiu exibir **Conceitos** e publicar os verbetes sob `/conceitos`, preservando o conteúdo e os 7 temas existentes.

## Decisões

- As páginas públicas migram de `/entenda` e `/entenda/<slug>` para `/conceitos` e `/conceitos/<slug>`.
- As URLs antigas geram páginas estáticas de redirecionamento permanente, com `noindex` e canonical para o destino; `public/_redirects` replica as regras como HTTP 301 no Cloudflare Workers Static Assets.
- Redirecionamentos antigos de calculadora, comparador, evidências e índices apontam diretamente para `/conceitos`, sem cadeia.
- A busca usa o tipo visível **Conceitos** e o filtro `tipo=conceitos`; o parâmetro legado `tipo=entenda` é aceito como apelido.
- O detector de lacunas passa a reconhecer rotas sob `/conceitos` e mantém `como-ler-os-dados` como rota pública sem nó.

## Invariantes protegidas

- Toda URL publicada antiga de conceito existente redireciona para a URL nova correspondente.
- Slugs inexistentes sob `/entenda` continuam retornando 404, sem redirecionar para destinos inexistentes.
- O sitemap contém apenas as URLs novas e nenhum link interno do HTML público aponta para página de redirecionamento.
- Breadcrumbs, canônicos, dados estruturados, busca e conteúdo editorial usam o nome e a rota novos.

## Armadilhas descobertas

- `getStaticPaths` em página Astro estática precisa derivar a lista dentro da própria função; constante externa não é preservada na extração.
- Alterar apenas a rota principal deixaria redirects antigos em cadeia se os destinos de `astro.config.mjs` e `src/data/legacy-routes.ts` não fossem atualizados.

## Verificação

- `pnpm check`, `pnpm test:unit`, `pnpm build` e `pnpm audit:public` passaram.
- `pnpm exec playwright test` passou com 108 testes, incluindo os redirecionamentos antigos e o parâmetro legado da busca.
