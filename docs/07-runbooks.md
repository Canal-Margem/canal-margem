# Runbooks operacionais

Procedimentos para operar a fábrica e o site em produção. Todos assumem o diretório do projeto e as contas corretas (`AGENTS.md`):

```bash
pnpm exec wrangler whoami   # conta do projeto (Contato.canalmargem@gmail.com)
gh auth status             # Acauhi99
```

## Modo local da fábrica (2026-12-14)

Até o fluxo e as skills estarem validados, a fábrica roda na máquina do responsável, sem depender de webhook, cron ou deploy:

```bash
pnpm fabrica:local    # fábrica (:8787) + sandbox (Docker) em um único wrangler dev
pnpm fabrica:tarefa --prompt "Crie docs/exemplo.md com um parágrafo." --sem-validar
```

- Estado local: D1 em `.wrangler/state` (por config), segredos em `factory/.dev.vars` (gitignored).
- `--sem-validar` pula `pnpm install/check` no sandbox; use ao validar só o agente.
- Despacho paralelo: `pnpm fabrica:paralela --tarefas tarefas.json --concorrencia 2`, com `tarefas.json` no formato `[{ "id": "t1", "prompt": "...", "arquivos": ["factory/src"] }]`. O limite de concorrência protege a cota e os locks por área impedem duas tarefas de editarem os mesmos arquivos.
- Gatilho local: `pnpm fabrica:poll` lê issues e PRs abertos do GitHub com requisições condicionais (ETag) e despacha os estágios para `POST /tarefa`; `--seco` mostra o que faria e `--uma-vez` roda um ciclo. É o substituto do webhook no modo local, sem abrir porta nenhuma.
- O container local é Docker na sua máquina: não há start a frio da Cloudflare.
- Ctrl+C no `fabrica:local` encerra a árvore inteira (grupo de processos).

## Ruleset da main (versionado)

O ruleset de proteção da `main` (ID `28819958`) está versionado em `.github/rulesets/main.json`. Além do CI e da política de PR, ele exige os checks `agent/review` e `agent/delivery`, publicados pelo App `canal-margem-fabrica` (`integration_id` 6109098). O check `agent/editorial` não é obrigatório no ruleset: a Entrega o exige quando o controle `revisao_editorial` está ligado.

Aplicar (exige admin) e conferir:

```bash
gh api -X PUT repos/Canal-Margem/canal-margem/rulesets/28819958 --input .github/rulesets/main.json
gh api repos/Canal-Margem/canal-margem/rulesets/28819958 \
  --jq '.rules[] | select(.type=="required_status_checks") | .parameters.required_status_checks'
```

Ordem de rollout:

0. Confira os eventos do App `canal-margem-fabrica`: `gh api /apps/canal-margem-fabrica --jq .events` precisa incluir `check_run` e `pull_request_review` além de `pull_request` (ative-os nas configurações do App se faltarem; sem eles a Entrega não reavalia o gate após CI/review).
1. Confirme e habilite o auto-merge nativo do repositório:
   `gh api repos/Canal-Margem/canal-margem --jq .allow_auto_merge`
   Se responder `false`: `gh api -X PATCH repos/Canal-Margem/canal-margem -F allow_auto_merge=true` (use o login de quem executa em `updated_by` nos comandos SQL abaixo).
2. Aplique a migração `0006_auto_merge.sql` no D1 (`npx wrangler d1 migrations apply canal-margem-fabrica --remote --config factory/wrangler.jsonc`). O controle `auto_merge_nativo` nasce `off`.
3. Aplique o ruleset com o `PUT` acima. Com o controle ainda `off`, a Entrega usa o merge direto: publica o gate `agent/delivery: success` antes do merge REST e `failure` se o merge for recusado, então nenhum PR fica preso sem o check obrigatório.
4. Ligue o controle `auto_merge_nativo` para passar ao auto-merge nativo do GitHub:
   `npx wrangler d1 execute canal-margem-fabrica --remote --config factory/wrangler.jsonc --command "UPDATE controls SET value='on', updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'), updated_by='Acauhi99' WHERE name='auto_merge_nativo'"`
5. Confirme que um PR recebe o check `agent/delivery` e que `allow_auto_merge` continua habilitado (`gh api repos/Canal-Margem/canal-margem --jq .allow_auto_merge`).

Rollback do controle: desligar `auto_merge_nativo` (`value='off'`) volta ao merge direto com o gate, sem travar PRs nem exigir desativar o ruleset. Depois de aplicado, todo PR (inclusive humano) precisa do gate aprovado pela Entrega para mergear; não há `bypass_actors` configurado (`bypass_actors: []`), então uma emergência exige um admin editar ou desativar o ruleset. PRs humanos precisam de label `risk:*` e revisões de agente aprovadas para receber o gate. Em `risk:high` no modo 1, uma review humana `APPROVED` no PR destrava a Entrega (o evento `pull_request_review` reavalia o gate); sem ela o gate fica `failure`.

## Desligamento dos recursos externos (só depois de validar o local)

Não desligue nada antes de validar o fluxo local e exportar o que precisa ser guardado. Ordem sugerida:

1. **Guardar dados**: `wrangler d1 export canal-margem-fabrica --remote --output=fabrica-d1.sql -c factory/wrangler.jsonc` e baixar os artefatos do R2.
2. **Parar a fábrica**: remover o webhook do GitHub (`gh api -X DELETE repos/Canal-Margem/canal-margem/hooks/721163945`), desregistrar os comandos do Discord, apagar os segredos (`wrangler secret delete ... -c factory/wrangler.jsonc`) e apagar o Worker `canal-margem-fabrica`.
3. **Parar o sandbox**: apagar o Worker `canal-margem-fabrica-sandbox` e a aplicação de container (`wrangler containers delete aa4ddf08d0c443749a5ae2522aedfe75`), depois as imagens (`wrangler containers images list/delete`).
4. **Limpar dados remotos**: apagar o D1 e o R2 remotos só depois do passo 1.
5. **Plano Workers Paid (US$ 5)**: só cancelar depois que o site estiver confirmado no plano Free. O plano pago é exigido por Containers; o site pode continuar na Cloudflare (é o único recurso de produção que deve ficar).
6. **GitHub App e OpenCode Go**: sem custo; mantenha se for usar localmente (credenciais em `.dev.vars`) ou revogue a chave.
7. **Conferir**: `wrangler containers list` sem app da fábrica, `wrangler deployments list` sem Worker da fábrica, site respondendo 200.

## Contas do GitHub na mesma máquina

Contexto: `Acauhi99` para o Canal Margem e `acauhi-mateus` para o trabalho (Melhor Envio). Estratégia por diretório, sem trocar a conta global:

- **direnv**: `.envrc` no diretório pai dos repositórios do Melhor Envio exporta `GH_TOKEN`/`GITHUB_TOKEN` da conta do trabalho; no resto da máquina vale a conta ativa `Acauhi99`. O `GH_TOKEN` do ambiente vence a configuração global do `gh`.
- **Git**: `includeIf "gitdir:~/caminho/melhor-envio/"` no `~/.gitconfig` carregando um `.gitconfig-trabalho` com `user.email` do trabalho e `core.sshCommand` apontando para a chave SSH do trabalho (Host próprio no `~/.ssh/config`).
- **Conferir**: `gh auth status` e `git config user.email` dentro de um diretório de cada árvore.

## Deploy de uma release

1. Merge do PR na `main` (o merge é o candidato; nada sobe sozinho).
2. Publique a release com a tag do tipo certo: `fabrica-*` para a fábrica, `site-*` para o site.

   ```bash
   gh release create fabrica-2026.12.13.1 --target main --generate-notes
   ```
3. Acompanhe o run:

   ```bash
   gh run list --workflow tests.yml --limit 1
   gh run watch <id> --interval 30 --exit-status
   ```
4. Verifique o que subiu (o job de deploy já roda este passo):

   ```bash
   curl -fsS https://fabrica.canalmargem.com.br/health
   curl -fsS 'https://fabrica.canalmargem.com.br/verificacao?fresco=1'
   ```

## Rollback de release

Use quando a verificação falhar ou o comportamento novo piorar. O rollback do Worker é imediato e não mexe no D1.

```bash
# fábrica
pnpm exec wrangler rollback --config factory/wrangler.jsonc
# sandbox
pnpm exec wrangler rollback --config factory/sandbox-worker/wrangler.jsonc
# site
pnpm exec wrangler rollback
```

Depois, repita a verificação (`/health` e `/verificacao?fresco=1`). Se o problema for de dados (migração), o rollback de código não basta: ver “Restaurar D1/R2”. Releases são imutáveis; registre o incidente no Discord e abra issue com o que aconteceu.

## Rede pós-merge e auto-revert

- A CI roda em `push` na `main`. Falha nesse workflow é recebida pelo GitHub App em `workflow_run` (permissão `Actions: read`).
- O Worker cria um PR prioritário `revert/<sha>` com `git revert` exato do commit mergeado, sem bypass do ruleset. O revert passa por revisão/entrega e auto-merge nativo como qualquer PR.
- Se o CI global estiver indisponível e o revert não puder mergear, o PR fica aguardando intervenção humana e alerta; não há push direto nem `--admin`. Commit que já é revert não gera novo revert (evita loop), registra auditoria e dispara alerta no webhook de alertas.
- Reverts são registrados no D1 (`audit`). Dois ou mais reverts em 24 horas no mesmo módulo elevam o módulo temporariamente a risco alto até a causa virar regra em `REVIEW.md` e teste de regressão.
- Revisão cruzada no risco alto: revisor primário DeepSeek V4.1 Flash 1214 e revisor cruzado Muse Ember 1.1, ambos pelo OpenCode Go com a mesma `OPENCODE_API_KEY`. Se o modelo cruzado não estiver habilitado na workspace, o risco alto fica bloqueado (fail-closed).
- Operação manual: criar branch a partir da `main`, `git revert <sha>`, abrir PR com o template completo e label `risk:*` real, citando o incidente e o teste de regressão.

## Kill switch (parar novas execuções)

Via Discord (com cargo admin): `/pausar`. Ou direto no D1:

```bash
pnpm exec wrangler d1 execute canal-margem-fabrica --remote --config factory/wrangler.jsonc \
  --command "INSERT INTO controls (name, value, updated_at, updated_by) VALUES ('kill_switch', 'on', datetime('now'), 'runbook') ON CONFLICT(name) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by;"
```

O estado dos jobs é preservado; o kill switch impede o início de novas execuções.

## Pausa e retomada

- Pausar: `/pausar` (Discord) ou o SQL acima.
- Retomar: `/retomar` (exige `DISCORD_ADMIN_ROLE_IDS`) ou o mesmo SQL com `'off'`.
- Confirmar:

  ```bash
  pnpm exec wrangler d1 execute canal-margem-fabrica --remote --config factory/wrangler.jsonc \
    --command "SELECT name, value, updated_at FROM controls"
  ```
- Tarefas paradas individualmente: estado `aguardando_humano` no D1; aprove/segure pelos botões do Discord ou reenvie um evento de revisão/entrega pela fila durável do Durable Object (`/enqueue`). Evite `/task` direto, que sobrescreve a etapa atual e fica reservado ao despacho manual.

## Inspeção e logs

```bash
pnpm exec wrangler tail --config factory/wrangler.jsonc
pnpm exec wrangler d1 execute canal-margem-fabrica --remote --config factory/wrangler.jsonc \
  --command "SELECT id, stage, state, tokens, cost, error FROM runs ORDER BY id DESC LIMIT 20"
pnpm exec wrangler d1 execute canal-margem-fabrica --remote --config factory/wrangler.jsonc \
  --command "SELECT at, actor, action, target, detail FROM audit ORDER BY id DESC LIMIT 20"
```

## Rotação e revogação de tokens

| Credencial                   | Onde revogar/rotacionar                   | Onde atualizar                                                         |
| ---------------------------- | ----------------------------------------- | ---------------------------------------------------------------------- |
| Chave do GitHub App          | Organização → Settings → Apps → Key pairs | `wrangler secret put GITHUB_APP_PRIVATE_KEY -c factory/wrangler.jsonc` |
| Credencial do OpenCode Go    | Console do OpenCode Go                    | `wrangler secret put OPENCODE_API_KEY -c factory/wrangler.jsonc`       |
| Chave de dev (`fabrica-dev`) | Console do OpenCode Go                    | `.dev.vars` local (gitignored)                                         |
| Token da API da Cloudflare   | Dashboard da Cloudflare                   | `gh secret set CLOUDFLARE_API_TOKEN`                                   |
| `STATUS_TOKEN`               | —                                         | `wrangler secret put STATUS_TOKEN` + quem consome                      |
| Chave pública do Discord     | Developer portal                          | `wrangler secret put DISCORD_PUBLIC_KEY`                               |

Após revogar, publique uma release para o Worker novo valer e verifique `/health`. Segredos nunca entram em issue, PR, log ou chat.

## Restaurar D1/R2

1. Exporte o estado atual antes de qualquer restauração:

   ```bash
   pnpm exec wrangler d1 export canal-margem-fabrica --remote --config factory/wrangler.jsonc \
     --output=/tmp/fabrica-d1-atual.sql
   ```
2. Para restaurar, prefira um banco novo (importar por cima do existente pode duplicar linhas):

   ```bash
   pnpm exec wrangler d1 create canal-margem-fabrica-restaurado
   pnpm exec wrangler d1 execute canal-margem-fabrica-restaurado --remote --file=/tmp/fabrica-d1-backup.sql
   ```
3. Troque o `database_id` em `factory/wrangler.jsonc` pelo do banco restaurado, publique uma release e verifique.
4. R2 (artefatos):

   ```bash
   pnpm exec wrangler r2 object get canal-margem-fabrica/<chave> --file=/tmp/artefato
   pnpm exec wrangler r2 object put canal-margem-fabrica/<chave> --file=/tmp/artefato
   ```
5. Verifique contagens antes de descartar o banco antigo:

   ```bash
   pnpm exec wrangler d1 execute canal-margem-fabrica --remote --config factory/wrangler.jsonc \
     --command "SELECT (SELECT COUNT(*) FROM jobs) AS jobs, (SELECT COUNT(*) FROM runs) AS runs, (SELECT COUNT(*) FROM audit) AS audit"
   ```

## Resposta a incidente

1. **Parar:** acione o kill switch (`/pausar`) antes de investigar.
2. **Medir:** `/health`, `/verificacao?fresco=1`, `wrangler tail` e as últimas linhas de `audit`.
3. **Conter:** se houver suspeita de vazamento de credencial, revogue o token correspondente (tabela acima) antes de corrigir o código.
4. **Corrigir:** PR com causa identificada, correção e guarda de regressão (teste/gate), conforme `AGENTS.md`.
5. **Retomar:** release nova, verificação verde, e só então `/retomar`.
6. **Registrar:** resumo no Discord com impacto, causa, correção e o que ficou pendente.

Severidade alta: fábrica executando com credencial indevida, push/merge indevido ou produção fora do ar. Severidade baixa: etapa parada em `aguardando_humano` com motivo claro.
