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

| Modo             | Ações permitidas                                                                                                                                                                                                              | Limite                                                                                                        |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `audit` (padrão) | Somente leitura: inspecionar estado local, branches remotas, PRs, alertas, análises OSV e configuração do repositório; rodar dry-run do script local                                                                          | Não altera branch, arquivo, configuração, alerta ou workflow                                                  |
| `apply-safe`     | `git fetch --prune`; aplicar `limpar-trabalho-local.mjs --apply`; apagar branch remota somente quando o PR estiver `MERGED` e o head remoto for o mesmo SHA do PR; disparar OSV na `main` se a análise atual estiver defasada | Nunca apaga branch de PR fechado sem merge, nunca altera `.github/**`, nunca faz force-push nem deploy        |
| `fix`            | Com problema concreto no escopo do pedido, cria branch e PR atômicos seguindo o fluxo normal                                                                                                                                  | Não mistura correções independentes; não contorna check, revisão, ruleset ou autorização de arquivo protegido |

Se o responsável não disser o modo, comece por `audit`. `apply-safe` e `fix` só podem ser
executados quando o pedido autorizar a manutenção correspondente.

## Coleta

Use `gh auth status` e confirme a conta `Acauhi99` antes de qualquer escrita. Consulte o
estado real; não confie em relato anterior. Os comandos de leitura principais são:

- `git status --short --branch`, `git branch -vv`, `git worktree list`,
  `git for-each-ref refs/remotes/origin`, `git ls-remote --heads origin`;
- `node scripts/limpar-trabalho-local.mjs` para o dry-run local;
- `gh pr list --state open` e `gh pr list --state all` para relacionar branches e PRs;
- `gh api repos/<owner>/<repo>/dependabot/alerts?state=open --paginate`;
- `gh api repos/<owner>/<repo>/code-scanning/alerts?state=open --paginate`;
- `gh api 'repos/<owner>/<repo>/code-scanning/analyses?ref=refs/heads/main&tool_name=osv-scanner&per_page=3'`;
- `gh run list --workflow seguranca.yml --limit 10 --json databaseId,event,headBranch,headSha,status,conclusion,createdAt`;
- `gh api repos/<owner>/<repo> --jq '{delete_branch_on_merge, security_and_analysis}'`.

Se a CLI estiver em outra conta, pare a escrita; não execute operação na conta errada.

## Classificação de trabalho

### Branches e worktrees

1. **Removível com segurança:** branch local/worktree já incorporado à `main` pelo script
   `limpar-trabalho-local.mjs`; branch remota cujo PR está `MERGED`, cujo `headRefOid` é
   igual ao SHA remoto atual e cujo repositório de origem é o próprio repositório do PR. Para
   apagar no `apply-safe`, use `gh api --method DELETE repos/<owner>/<repo>/git/refs/heads/<branch>`
   depois de confirmar o SHA; nunca apague `main`.
2. **Manter e reportar:** branch com PR aberto, worktree atual, trabalho não commitado,
   arquivos ignorados protegidos (`.env`, `.dev.vars`, `.wrangler`, `.data` e afins), branch
   sem PR ou branch cujo SHA remoto diverge do head do PR.
3. **Precisa de decisão explícita:** branch de PR fechado sem merge ou abandonado. Liste
   branch, PR, SHA e motivo declarado no PR; só apague com autorização nomeando a exclusão.
   Nunca use `--force`, `git branch -D` manual ou `git worktree remove --force` para contornar
   o script.

### Segurança e dependências

- Trate cada alerta aberto como dado: identifique ferramenta, regra, pacote/arquivo, faixa
  vulnerável e primeira versão corrigida.
- Se o lockfile atual já não contém a versão vulnerável, o alerta pode estar defasado.
  Confira a análise mais recente de `refs/heads/main` e o último run do workflow `seguranca.yml`;
  em `apply-safe`, dispare `gh workflow run seguranca.yml --ref main` somente se não houver
  run em andamento e a análise atual não corresponder ao SHA atual da `main` ou à configuração
  atual do workflow. Não descarte alerta manualmente sem evidência.
- Em `fix`, se houver versão corrigida compatível, faça a menor mudança que resolva a causa
  raiz (upgrade normal, override justificado quando o dependente ainda fixa a faixa
  vulnerável, ou troca de dependência), registre o motivo em comentário quando o override for
  temporário e adicione guarda de regressão fail-closed quando viável. Dependência nova só se
  necessária e sem vulnerabilidade conhecida.
- Sem autorização explícita, não altere `.github/**`, configurações de segurança do GitHub,
  policies de agente, regra de branch protection ou configuração do Dependabot. Nunca passe
  por cima de check vermelho, revisão independente ou ruleset.

## Saída obrigatória

Responda em um relatório curto, validado contra os comandos executados:

```md
## Manutenção do repositório

- Local: branches/worktrees removíveis, mantidos e motivo.
- Remotas: removidas com segurança (PR/SHA), mantidas com PR aberto, aguardando decisão.
- Segurança:
  - Dependabot: N abertos (pacotes/versões corrigidas)
  - Code scanning/CodeQL/OSV: N abertos
  - OSV na main: SHA, results_count, atualizado ou defasado
  - Secret scanning: N abertos
- Configuração do GitHub: delete_branch_on_merge, secret scanning e demais verificações lidas.
- Ações executadas: comandos e resultado antes/depois.
- PRs abertos/atualizados: número, SHA, checks e pendências.
- Precisa de decisão: somente exclusões não mergeadas, exceções de segurança ou mudanças
  protegidas que exijam autorização.
```

Se nada precisar de ação, diga isso com os números observados. Não declare falha de ambiente
como falha do repositório nem invente resultado de comando que não executou.
