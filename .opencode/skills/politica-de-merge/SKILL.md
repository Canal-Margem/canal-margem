---

name: Política de merge
description: Calcula o risco determinístico por caminho, exige as verificações proporcionais ao risco e executa auto-merge com idempotência e auditoria.
---

# Política de merge

Todas as categorias de risco são elegíveis para auto-merge, desde que cumpram as exigências
automáticas proporcionais ao risco. Não há gate humano obrigatório no merge. O risco é
calculado por regra sobre os arquivos e o tamanho do diff; a label do agente pode subir o
risco, nunca derrubar. Caminho não reconhecido é alto.

## Pré-condições

Todas precisam valer, sempre:

1. O SHA revisado é o SHA atual do PR.
2. `Lint, tipos, cobertura, build e navegador` verde.
3. `Política de PR` verde, com template e checklist binário completos.
4. `agent/review` verde no SHA atual (quando publicado; enquanto não existir, revisão
   independente registrada por comentário no SHA revisado); `agent/editorial` verde quando
   o diff tocar conteúdo ou páginas editoriais.
5. Nenhuma conversa não resolvida.
6. Sem conflito com a `main`.
7. Branch atualizada, quando o ruleset exigir.
8. Sem `hold` e com kill switch da fábrica desligado.

Faltando qualquer uma, não mergeie. Commit novo invalida checks e aprovações do SHA
anterior.

## Exigências por risco

| Nível     | Exigências antes do auto-merge                                                                                                                                                                                             | Exigências depois do merge                                                      |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| **Baixo** | CI verde, 1 revisor independente sem achados BLOCKER/HIGH/MEDIUM, security scan sem achado aberto, checklist binário 100% SIM                                                                                              | CI da `main` verde; falha dispara revert PR prioritário                         |
| **Médio** | Tudo do baixo + verificação empírica do fluxo real documentada + 2 revisores independentes com focos distintos + arena documentada se bug complexo/performance + plano de revert                                           | CI da `main` verde; reversão registrada e freio dinâmico por módulo             |
| **Alto**  | Tudo do médio + consenso estrito com revisor de outra família de modelo + flag de build/expand-contract quando a mudança for comportamental (ou justificativa explícita para governança/CI) + invalidação total por commit | Smoke pós-merge no CI da `main`; falha abre revert PR e dispara circuit breaker |

## Cálculo de risco

O cálculo executável está em `scripts/lib/pr-risk.mjs`: a label precisa ser igual ou maior
que o risco mínimo dos caminhos. A tabela abaixo é a referência; caminho não reconhecido é
alto.

| Condição                                                                                                                                                                       | Risco |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----- |
| Apenas `docs/**`, `tests/**`, `*.md` (exceto arquivos de governança protegidos)                                                                                                | baixo |
| `src/components/**`, `src/styles/**`, `src/lib/**`, sem SEO nem layout                                                                                                         | médio |
| `src/content/**` ou `src/pages/**`; mínimo alto enquanto `agent/editorial` não for publicado                                                                                   | alto  |
| `Seo.astro`, `BaseLayout.astro`, `src/layouts/**`, `src/components/layout/**`, `src/lib/seo*`, `src/lib/seo/**`, `astro.config.mjs`, `robots.txt`, `public/**`, redirect, slug | alto  |
| `.github/**`, `wrangler.jsonc`, `scripts/**`, `factory/**`                                                                                                                     | alto  |
| `AGENTS.md`, `CLAUDE.md`, `REVIEW.md`, `opencode.jsonc`, `.opencode/**`, `.agents/**`                                                                                          | alto  |
| `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`                                                                                                                        | alto  |
| Mais de 300 linhas ou 15 arquivos                                                                                                                                              | alto  |
| Caminho não reconhecido                                                                                                                                                        | alto  |

Quando o `agent/editorial` estiver publicado e verde, o risco mínimo de conteúdo editorial
pode cair para `medium`; até lá, o padrão é `high`.

Gatilhos editoriais que sobem para alto mesmo com `agent/editorial` verde: afirmação
factual sem fonte, número sem origem, citação, alegação jurídica, financeira ou de saúde,
mudança de URL publicada.

## Execução

- **Baixo, médio e alto**: habilite auto-merge com squash quando todas as exigências do
  nível estiverem comprovadas. A Entrega calcula o risco pelos arquivos, publica o gate
  `agent/delivery` no SHA e usa auto-merge nativo quando disponível.
- Se alguém aplicar `hold` ou usar `/segurar`, cancele o auto-merge e aguarde.
- Após o merge: apague a branch, feche a issue, atualize o Projects e notifique o `#feed`.

## Rede pós-merge

- CI da `main` vermelho gera um PR de revert exato pelo GitHub App, sem bypass do ruleset,
  priorizado na fila de revisão/entrega. O revert também passa pelos checks e pelo
  revisor; se o CI global estiver indisponível, o PR fica com `hold` e alerta.
- Dois ou mais reverts em 24 horas no mesmo módulo elevam o módulo a risco alto
  temporariamente até a causa virar regra em `REVIEW.md` e teste de regressão.
- Publicação em produção continua sendo release autorizada (`site-*`/`fabrica-*`),
  separada do merge.

## Limites

Não mergeie com check pendente, com revisão de SHA anterior, com `hold` ativo ou com
conflito. Não contorne o ruleset com `--admin`. Se o merge falhar duas vezes pelo mesmo
motivo, pare e peça decisão humana.
