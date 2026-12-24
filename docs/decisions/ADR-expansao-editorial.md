# ADR — expansão editorial do Mapa (#146)

- **Status:** implementado em 2026-12-23.
- **Card:** #146 (épica do Mapa de expansão editorial) e tarefas #152–#186.
- **Contexto:** o backlog editorial tinha 35 tarefas abertas (20 conceitos e 15 análises) com dependências em cadeia a partir de três raízes (#152, #156, #162). A decisão foi registrada no dossiê decision-cortex `expansao-editorial` (modo `feature`, verificado mecanicamente; dossiê local não versionado) antes da implementação.

## Decisões

- **PRs sequenciais, um por tarefa**, em ordem topológica de dependências, com fila de escritor único: cada branch nasce da `main` atualizada após o merge anterior. Alternativas descartadas: branches paralelas (conflitos no ponto de append de `src/data/concepts.ts` e nas arestas reversas) e PR único em lote (viola a prática de PR atômico e torna a revisão inviável).
- **Slugs decididos por clareza de busca:** `tributos` (não `regressividade-tributaria`), `mais-valia` (não `trabalho-nao-pago`) e `pof` como verbete próprio em `/conceitos/pof`, não seção de `como-ler-os-dados`.
- **POF antes de riqueza (#155 antes de #182):** a análise de riqueza publica depois que o verbete existe, para linkar a fonte primária em vez de duplicá-la.

## Resultado

- 20 conceitos novos (#152–#171) e 15 análises novas (#172–#186), um PR por tarefa (#206–#240), cada um com três revisões independentes de contexto limpo (dois focos de código + editorial), checks verdes no SHA exato e merge por squash.
- Catálogo final: 33 conceitos e 27 análises; `pnpm audit:public`, Playwright e `pnpm check` verdes em cada PR.

## Invariantes protegidas

- Toda afirmação quantitativa nomeia medida, universo, período e fonte **da própria página** — correlação não vira tabela de transição, participação de famílias em pesquisa não vira estoque nacional, e aritmética em limiar mostra os passos intermediários.
- Conceitos novos entram com fonte primária, aliases de busca, redirect 301 de `/entenda/<slug>` e aresta reversa nas análises relacionadas; análises novas espelham `relacionados` quando o card pede.
- Publicação continua gated: o merge gera candidato; produção só via release `site-*` autorizada.

## Armadilhas descobertas

- Fontes listadas mas não ancoradas no corpo (ou afirmações sustentadas só pela página irmã) reprovam na revisão editorial; toda fonte do frontmatter precisa sustentar uma afirmação da página.
- Percentuais perto de limiares (reajuste do salário mínimo, participações no valor adicionado) exigem mostrar a derivação; sem ela, a revisão não consegue reproduzir o número.
- Contagens do corpo do PR (palavras, fontes) precisam ser refeitas após correções de revisão, sob pena de o corpo divergir do diff.

## Verificação

- Gate por PR: `pnpm check`, `pnpm build`, `pnpm audit:public`, Playwright de `conceitos`/`analises`/`search` e `pnpm test:unit`, repetidos na CI no SHA final.
- Permanecem abertos, fora deste escopo: a épica #146 (para fechamento humano) e as tarefas de infraestrutura #187 e #192–#197.
