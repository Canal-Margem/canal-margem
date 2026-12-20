---

name: Entrega local
description: Define as pré-condições, exigências proporcionais ao risco e o merge local após checks verdes e revisão independente aprovada.
---

# Entrega local

O merge é executado pelo agente local depois de checks verdes no SHA atual e revisão
independente aprovada. Não existe auto-merge nem gate publicado por Worker remoto. O risco
é calculado por regra sobre os caminhos e o tamanho do diff; a label `risk:*` pode subir o
risco, nunca derrubar. Caminho não reconhecido é alto.

## Pré-condições

Todas precisam valer, sempre:

1. O SHA revisado é o SHA atual do PR.
2. `Lint, tipos, cobertura, build e navegador` verde.
3. `Política de PR` verde, com template e checklist binário completos.
4. Revisão independente aprovada no SHA atual (subagente com contexto limpo); revisão
   editorial aprovada quando o diff tocar conteúdo ou páginas editoriais.
5. Nenhuma conversa não resolvida.
6. Sem conflito com a `main`.
7. Branch atualizada, quando o ruleset exigir.
8. Sem label `hold`.

Faltando qualquer uma, não mergeie. Commit novo invalida checks e aprovações do SHA
anterior.

## Exigências por risco

| Nível     | Exigências antes do merge                                                                                                                                                                                         |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Baixo** | CI verde, 1 revisor independente sem achados BLOCKER/HIGH/MEDIUM, security scan sem achado aberto, checklist binário 100% SIM                                                                                     |
| **Médio** | Tudo do baixo + verificação empírica do fluxo real + 2 leituras independentes com focos distintos (lógica/estado vs. contratos/bordas/segurança) + arena se complexo/performance + plano de revert descrito no PR |
| **Alto**  | Tudo do médio + cuidado extra de revisão de segurança/dados + feature flag de build/expand-contract quando a mudança for comportamental (ou justificativa explícita em governança/CI)                             |

## Cálculo de risco

O cálculo executável está em `scripts/lib/pr-risk.mjs`: a label precisa ser igual ou maior
que o risco mínimo dos caminhos. Arquivos removidos por completo não contam nos limites de
tamanho, mas continuam sujeitos ao risco mínimo. A tabela abaixo é a referência; caminho não
reconhecido é alto.

| Condição                                                                                                                                                                       | Risco |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----- |
| Apenas `docs/**`, `tests/**`, `*.md` (exceto arquivos de governança protegidos)                                                                                                | baixo |
| `src/components/**`, `src/styles/**`, `src/lib/**`, sem SEO nem layout                                                                                                         | médio |
| `src/content/**` ou `src/pages/**`                                                                                                                                             | alto  |
| `Seo.astro`, `BaseLayout.astro`, `src/layouts/**`, `src/components/layout/**`, `src/lib/seo*`, `src/lib/seo/**`, `astro.config.mjs`, `robots.txt`, `public/**`, redirect, slug | alto  |
| `.github/**`, `wrangler.jsonc`, `scripts/**`                                                                                                                                   | alto  |
| `AGENTS.md`, `CLAUDE.md`, `REVIEW.md`, `opencode.jsonc`, `.opencode/**`, `.agents/**`                                                                                          | alto  |
| `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`                                                                                                                        | alto  |
| Mais de 300 linhas ou 15 arquivos (excluindo removidos por completo)                                                                                                           | alto  |
| Caminho não reconhecido                                                                                                                                                        | alto  |

Gatilhos editoriais que sobem para alto: afirmação factual sem fonte, número sem origem,
citação, alegação jurídica, financeira ou de saúde, mudança de URL publicada.

## Preflight antes do PR

- Confira o tamanho do diff contra a `main` (`git diff --numstat origin/main...HEAD`).
  Arquivos removidos por completo não contam em linhas nem em quantidade; lockfiles gerados
  são ignorados apenas na contagem de linhas. Acima de 300 linhas ou 15 arquivos, divida o
  PR ou use `risk:high`; acima de 2000 linhas ou 60 arquivos, a única saída é dividir.
- Rode a validação local proporcional e registre a evidência real.
- Para toda afirmação sobre workflow, política, risco ou runbook, leia o arquivo-fonte
  atual; quando o detalhe for volátil, prefira apontar para a fonte a duplicá-lo.
- Antes de abrir o PR, antecipe os achados prováveis da revisão: teste de regressão que falha
  sem a correção e falha fechado em entrada vazia/malformada, rollback apontando o commit de
  squash ou revert via PR, evidências com comandos reais e risco coerente com os caminhos.
- Abra o PR com título, template, label `risk:*` e checklist coerente.

## Execução

- Depois do push, dispare imediatamente as leituras independentes aplicáveis em background
  — as duas em paralelo no risco médio/alto, com focos distintos — e acompanhe `gh pr checks`
  no mesmo momento, corrigindo falhas conhecidas enquanto a revisão independente roda em
  background; não encerre a execução em espera se houver check vermelho ou pendência acionável.
- Atualize corpo e checklist do PR em uma única edição depois da revisão para não disparar
  rodadas extras da `Política de PR`; se `gh pr edit` falhar por Projects classic, use
  `gh api --method PATCH repos/<owner>/<repo>/pulls/<numero> -F body=@<arquivo>` (pode exigir
  confirmação da policy local).
- Com todas as exigências cumpridas, faça o merge em squash, apague a branch e atualize a
  `main` local (`git switch main && git pull --ff-only`).
- Commit novo depois da revisão invalida a aprovação; peça nova revisão do diff incremental.
- Antes de mergear, registre o parecer da revisão no PR (comentário com marcador estável no
  SHA revisado) e marque o checklist binário 100% SIM.
- Após o merge: feche a issue quando houver vínculo e reporte SHA, checks e pendências.

## Pós-merge

- Falha na CI da `main` não tem revert automático: identifique o commit, abra PR normal de
  correção ou `git revert <sha>`, com evidência e teste de regressão, sem bypass do ruleset.
- Dois reverts no mesmo módulo em 24h elevam a revisão desse módulo a rigor alto até a causa
  virar regra em `REVIEW.md` e teste de regressão.
- Publicação em produção continua sendo release `site-*` autorizada, separada do merge.

## Limites

Não mergeie com check pendente, com revisão de SHA anterior, com `hold` ativo ou com
conflito. Não contorne o ruleset com `--admin`. Se o merge falhar duas vezes pelo mesmo
motivo, pare e peça decisão humana.
