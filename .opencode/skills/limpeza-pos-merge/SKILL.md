---

name: Limpeza pós-merge
description: Limpa branches e worktrees locais já incorporados à main, com dry-run, detecção de squash merge e proteção de trabalho não commitado.
---

# Limpeza pós-merge

O GitHub apaga a branch remota no merge, mas a branch local, o worktree e a referência
`origin/*` antiga continuam na máquina. Esta rotina fecha essa lacuna sem apagar trabalho
que ainda não está na `main`.

## Quando usar

- No início de uma sessão local, depois de um merge na `main`.
- Quando o usuário pedir para limpar branches ou worktrees locais.
- Antes de criar um worktree novo, para não acumular diretórios antigos.

## Fluxo

1. Rode o dry-run:

   ```sh
   node scripts/limpar-trabalho-local.mjs
   ```

2. Leia o plano. Ele mostra o motivo de cada item: ancestral de `origin/main`, PR
   mergeado por squash, branch não incorporada, worktree atual, worktree com alterações
   ou worktree com arquivos locais protegidos (`.env`, `.dev.vars`, `.wrangler`, `.data`
   e outros ignorados que não sejam artefatos descartáveis).

3. Aplique somente quando os itens removíveis forem branches ou worktrees já
   incorporados e limpos:

   ```sh
   node scripts/limpar-trabalho-local.mjs --apply
   ```

4. Relate o que foi removido e o que foi mantido, com o motivo.

## O que o script faz

- `git fetch --prune origin`.
- Com `--apply`, atualiza a `main` local com `--ff-only` quando ela está no worktree
  atual e limpa, ou sem checkout quando não está em uso.
- Lista branches e worktrees locais.
- Remove branch incorporada a `origin/main` por ancestralidade ou por PR mergeado na
  `main` com o mesmo SHA local (cobre squash merge, que é o padrão do repositório).
- Remove worktree limpo de branch incorporada e apaga a branch.
- Mantém a `main`, o worktree atual, branch não incorporada, worktree com alteração não
  commitada, worktree com arquivos ignorados protegidos (`.env`, `.dev.vars`, `.wrangler`,
  `.data` e outros que não sejam artefatos descartáveis) e worktree com HEAD destacado.

## Limites

- O dry-run não atualiza a `main` local; ele busca `origin` e compara com `origin/main`.
- O script não apaga branch remota. Isso é responsabilidade do GitHub no merge.
- Não contorne a rotina com `--force`, `git worktree remove --force`, `git branch -D`
  manual, `git reset --hard` ou `git clean`. O script usa `git branch -D` somente depois
  de confirmar que a branch está em `origin/main` ou que o PR foi mergeado no mesmo SHA.
- Se `gh` não estiver disponível ou autenticado, branches com squash merge são mantidas.
  Use `--no-gh` para assumir esse comportamento de propósito.
- Artefatos ignorados de build e dependências (`node_modules`, `dist`, `.astro`, `coverage`,
  `test-results`, `playwright-report`, `*.log`, `.DS_Store`, `Thumbs.db`) são tratados como
  descartáveis e podem ser removidos junto com o worktree.
- Se o merge falhar, pare e relate; não tente apagar o worktree à força.
