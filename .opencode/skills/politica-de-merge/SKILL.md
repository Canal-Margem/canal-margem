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
4. `agent/review` verde, quando publicado; enquanto não existir, revisão manual registrada
   no SHA revisado.
5. Nenhuma conversa não resolvida.
6. Sem conflito com a `main`.
7. Branch atualizada, quando o ruleset exigir.

Faltando qualquer uma, não mergeie.

## Cálculo de risco

O cálculo executável está em `scripts/lib/pr-risk.mjs`: a label precisa ser igual ou maior
que o risco mínimo dos caminhos. A tabela abaixo é a referência; caminho não reconhecido é
alto.

| Condição                                                                                                                                                                       | Risco |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----- |
| Apenas `docs/**`, `tests/**`, `*.md`                                                                                                                                           | baixo |
| `src/components/**`, `src/styles/**`, `src/lib/**`, sem SEO nem layout                                                                                                         | médio |
| `src/content/**` ou `src/pages/**`; mínimo alto enquanto `agent/editorial` não for publicado                                                                                   | alto  |
| `Seo.astro`, `BaseLayout.astro`, `src/layouts/**`, `src/components/layout/**`, `src/lib/seo*`, `src/lib/seo/**`, `astro.config.mjs`, `robots.txt`, `public/**`, redirect, slug | alto  |
| `.github/**`, `wrangler.jsonc`, `scripts/**`                                                                                                                                   | alto  |
| `AGENTS.md`, `opencode.jsonc`, `.opencode/**`, `.agents/**`                                                                                                                    | alto  |
| `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`                                                                                                                        | alto  |
| Mais de 300 linhas ou 15 arquivos                                                                                                                                              | alto  |
| Caminho não reconhecido                                                                                                                                                        | alto  |

Quando o `agent/editorial` estiver publicado e verde, o risco mínimo de conteúdo editorial
pode cair para `medium`; até lá, o padrão é `high`.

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
