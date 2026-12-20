---

name: Manutenção do repositório
description: Audita e limpa branches, worktrees, alertas de segurança e dependências do repositório em modo somente leitura por padrão, com limpeza segura e correções via PR somente quando autorizadas.
---

# Manutenção do repositório

Uma única passada de manutenção deve responder o que está sujo, o que está vulnerável e o
que precisa de decisão. A skill é orquestração leve: reutiliza `limpeza-pos-merge`,
`entrega-local`, `verificacao-empirica`, `revisao-pr` e, quando houver site,
`desenvolvimento-site`; não cria bot, Worker, fábrica nem novo gate de merge.

## Quando usar

- Ao iniciar ou encerrar uma sessão local depois de merges na `main`.
- Quando o responsável pedir para limpar branches, worktrees ou referências antigas.
- Ao revisar Dependabot, code scanning, OSV-Scanner, CodeQL ou secret scanning.
- Para verificar se a análise de segurança da `main` está atualizada.
- Para atualizar dependência necessária dentro de um escopo de manutenção autorizado.

## Modos e autonomia

| Modo             | Ações permitidas                                                                                                                                                               | Limite                                                                                                        |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `audit` (padrão) | Somente leitura do GitHub e dos arquivos; pode executar `git fetch --prune origin` e o dry-run do script local, que atualiza refs remotas locais sem apagar branch ou worktree | Não apaga branch/worktree, não altera arquivo, configuração, alerta ou workflow e não escreve no GitHub       |
| `apply-safe`     | `limpar-trabalho-local.mjs --apply` para branches/worktrees locais já incorporados; disparar OSV na `main` quando a análise estiver defasada (regra abaixo)                    | Não apaga branch remota, nunca altera `.github/**`, configuração protegida, não faz force-push nem deploy     |
| `fix`            | Com problema concreto no escopo do pedido, cria branch e PR atômicos seguindo o fluxo normal                                                                                   | Não mistura correções independentes; não contorna check, revisão, ruleset ou autorização de arquivo protegido |

Se o responsável não disser o modo, comece por `audit`. `apply-safe` e `fix` só podem ser
executados quando o pedido autorizar a manutenção correspondente. A exclusão de branch remota
não é executada pela skill: o GitHub já apaga a branch no merge, e branches órfãs são
relatadas para decisão do responsável, sem contornar policy de negação.

## Coleta

Use `gh auth status` e confirme a conta `Acauhi99` antes de qualquer escrita. Consulte o
estado real; não confie em relato anterior. O dry-run do script local executa
`git fetch --prune origin` e atualiza apenas refs remotas locais; não apaga branch nem
worktree. Os comandos de leitura principais são:

- `git status --short --branch`, `git branch -vv`, `git worktree list`,
  `git for-each-ref refs/remotes/origin`, `git ls-remote --heads origin`;
- `node scripts/limpar-trabalho-local.mjs` para o dry-run local;
- `gh pr list --state open --limit 100 --json number,state,headRefName,headRefOid,headRepository,mergedAt,url`
  e `gh pr list --state all --limit 200 --json number,state,headRefName,headRefOid,headRepository,mergedAt,url`;
  para cada branch remota candidata, confirme com `gh pr list --state all --head <branch> --limit 20 --json number,state,headRefName,headRefOid,headRepository,mergedAt,url`
  para não depender do limite global;
- `gh api repos/<owner>/<repo>/dependabot/alerts?state=open --paginate`;
- `gh api repos/<owner>/<repo>/code-scanning/alerts?state=open --paginate`;
- `gh api repos/<owner>/<repo>/secret-scanning/alerts?state=open --paginate` (se a API
  responder erro de permissão ou indisponibilidade, registre isso; não reporte zero);
- `gh api 'repos/<owner>/<repo>/code-scanning/analyses?ref=refs/heads/main&tool_name=osv-scanner&per_page=3'`;
- `gh run list --workflow seguranca.yml --branch main --limit 10 --json databaseId,event,status,conclusion,headSha,createdAt`;
- `git log -1 --format=%H origin/main -- package.json pnpm-lock.yaml pnpm-workspace.yaml .github/workflows/seguranca.yml`
  para localizar o último commit em `origin/main` que tocou caminhos filtrados pelo workflow,
  depois do `git fetch --prune origin`;
- `gh api repos/<owner>/<repo> --jq '{delete_branch_on_merge, security_and_analysis}'`.

Se a CLI estiver em outra conta, pare a escrita; não execute operação na conta errada.

## Classificação de trabalho

### Branches e worktrees

1. **Removível com segurança (somente reportar; não apagar automaticamente):** branch
   local/worktree já incorporado à `main` pelo script `limpar-trabalho-local.mjs`, removível
   apenas pelo `apply-safe`; branch remota cujo PR está `MERGED`, cujo `headRefOid` é igual ao
   SHA remoto atual e cujo repositório de origem é o próprio repositório do PR. Nunca apague
   `main`. A exclusão remota fica com o auto-delete do GitHub ou com o responsável; não
   documente nem execute comando de exclusão remota que contorne policy de negação.
2. **Manter e reportar:** branch com PR aberto, worktree atual, trabalho não commitado,
   arquivos ignorados protegidos (`.env`, `.dev.vars`, `.wrangler`, `.data` e afins), branch
   sem PR ou branch cujo SHA remoto diverge do head do PR.
3. **Precisa de decisão explícita:** branch de PR fechado sem merge ou abandonado. Liste
   branch, PR, SHA e motivo declarado no PR; só uma autorização nomeando a exclusão permite
   que o responsável remova a branch. Nunca use `--force`, `git branch -D` manual ou
   `git worktree remove --force` para contornar o script.

### Segurança e dependências

- Trate cada alerta aberto como dado: identifique ferramenta, regra, pacote/arquivo, faixa
  vulnerável e primeira versão corrigida.
- Se o lockfile atual já não contém a versão vulnerável, o alerta pode estar defasado.
  Considere a análise OSV de `refs/heads/main` defasada quando não existir análise ou quando
  o `commit_sha` da análise mais recente não for igual nem descendente do último commit em
  `origin/main` que tocou `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml` ou
  `.github/workflows/seguranca.yml`. Use o SHA retornado por
  `git log -1 --format=%H origin/main -- ...` e confirme com
  `git merge-base --is-ancestor <ultimo_commit> <commit_sha_da_analise>`; se o comando falhar
  ou o commit da análise não estiver disponível, trate como defasada. Em `apply-safe`, dispare
  `gh workflow run seguranca.yml --ref main` somente se não houver run do workflow em
  `queued`, `requested`, `pending`, `in_progress` ou `waiting`. Não descarte alerta manualmente
  sem evidência.
- Em `fix`, se houver versão corrigida compatível, faça a menor mudança que resolva a causa
  raiz (upgrade normal, override justificado quando o dependente ainda fixa a faixa
  vulnerável, ou troca de dependência), registre o motivo em comentário quando o override for
  temporário e adicione guarda de regressão fail-closed quando viável. Dependência nova só se
  necessária e sem vulnerabilidade conhecida.
- Sem autorização explícita, não altere `.github/**`, `AGENTS.md`, `CLAUDE.md`, `REVIEW.md`,
  `opencode.jsonc`, `.opencode/**`, `.agents/**`, `wrangler.jsonc`, `package.json`,
  configurações de segurança do GitHub, regra de branch protection ou configuração do
  Dependabot. Nunca passe por cima de check vermelho, revisão independente ou ruleset.

## Saída obrigatória

Responda em um relatório curto, validado contra os comandos executados:

```md
## Manutenção do repositório

- Local: branches/worktrees removíveis, mantidos e motivo.
- Remotas: removíveis com segurança (PR/SHA, para decisão), mantidas com PR aberto,
  aguardando decisão.
- Segurança:
  - Dependabot: N abertos (pacotes/versões corrigidas)
  - Code scanning/CodeQL/OSV: N abertos
  - OSV na main: SHA, results_count, atualizado ou defasado
  - Secret scanning: N abertos ou API indisponível
- Configuração do GitHub: delete_branch_on_merge, secret scanning e demais verificações lidas.
- Ações executadas: comandos e resultado antes/depois.
- PRs abertos/atualizados: número, SHA, checks e pendências.
- Precisa de decisão: exclusões remotas, exclusões não mergeadas, exceções de segurança ou
  mudanças protegidas que exijam autorização.
```

Se nada precisar de ação, diga isso com os números observados. Não declare falha de ambiente
como falha do repositório nem invente resultado de comando que não executou.
