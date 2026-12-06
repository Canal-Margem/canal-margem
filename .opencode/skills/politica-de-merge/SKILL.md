---

name: Política de merge
description: Calcula o risco de um PR por regra determinística, decide entre auto-merge e aprovação humana, e executa o merge com idempotência e auditoria.
---

# Política de merge

O padrão é auto-merge. A exceção é `risk:high`. O risco é calculado por regra; o label do
agente pode subir, nunca derrubar. Sem classificação, o risco é alto.

## Pré-condições

Todas precisam valer, sempre:

1. O SHA revisado é o SHA atual do PR.
2. `Lint, tipos, cobertura, build e navegador` verde.
3. `Política de PR` verde.
4. `agent/review` verde.
5. Nenhuma conversa não resolvida.
6. Sem conflito com a `main`.
7. Branch atualizada, quando o ruleset exigir.

Faltando qualquer uma, não mergeie.

## Cálculo de risco

| Condição                                                                          | Risco |
| --------------------------------------------------------------------------------- | ----- |
| Apenas `docs/**`, `tests/**`, `*.md`                                              | baixo |
| `src/components/**`, `src/styles/**`, `src/lib/**`, sem SEO nem layout            | médio |
| Conteúdo em `src/content/**` ou `src/pages/**` e `agent/editorial` verde          | médio |
| Diff de conteúdo sem `agent/editorial`                                            | alto  |
| `Seo.astro`, `BaseLayout.astro`, `astro.config.mjs`, `robots.txt`, redirect, slug | alto  |
| `.github/**`, `wrangler.jsonc`, `scripts/**`                                      | alto  |
| `AGENTS.md`, `opencode.jsonc`, `.opencode/**`, `.agents/**`                       | alto  |
| `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`                           | alto  |
| Mais de 300 linhas ou 15 arquivos                                                 | alto  |
| Caminho não reconhecido                                                           | alto  |

Gatilhos editoriais que sobem para alto mesmo com `agent/editorial` verde: afirmação
factual sem fonte, número sem origem, citação, alegação jurídica, financeira ou de saúde,
mudança de URL publicada.

## Execução

- **Alto**: publique no `#aprovacoes` com Aprovar, Segurar e Rejeitar. Só cargos
  autorizados decidem. Registre no D1 e comente no PR. Sem aprovação, nada.
- **Baixo e médio**: habilite auto-merge com squash. Se alguém aplicar `hold` ou usar
  `/segurar`, cancele o auto-merge e aguarde.
- Após o merge: apague a branch, feche a issue, atualize o Projects e notifique o `#feed`.

## Depois do merge

Commit novo não entra na `main` por push direto. Publicação em produção exige aprovação no
ambiente `production`, separada do merge.

No ambiente local, a limpeza de branches e worktrees já incorporados à `main` segue a
skill `limpeza-pos-merge`.

## Limites

Não mergeie com check pendente, com revisão de SHA anterior, com `hold` ativo ou com
conflito. Não contorne o ruleset com `--admin`. Se o merge falhar duas vezes pelo mesmo
motivo, pare e peça decisão humana.
