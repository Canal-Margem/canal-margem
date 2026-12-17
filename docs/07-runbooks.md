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
- `pnpm fabrica:local` aplica as migrações D1 locais (`wrangler d1 migrations apply --local`) e semeia os controles do modo autônomo (`revisao_editorial`, `triagem_automatica`, `curadoria_automatica`, `planejamento_automatico`, `implementacao_automatica` como `on` sem sobrescrever valores já existentes). O `auto_merge_nativo` não é semeado por esse comando e só deve ser ligado após aplicar o ruleset.
- `--sem-validar` pula `pnpm install/check` no sandbox; use ao validar só o agente.
- Despacho paralelo: `pnpm fabrica:paralela --tarefas tarefas.json --concorrencia 2`, com `tarefas.json` no formato `[{ "id": "t1", "prompt": "...", "arquivos": ["factory/src"] }]`. O limite de concorrência protege a cota e os locks por área impedem duas tarefas de editarem os mesmos arquivos.
- Gatilho local: `pnpm fabrica:poll` lê issues e PRs abertos do GitHub com requisições condicionais (ETag) e despacha os estágios para `POST /tarefa`; `--seco` mostra o que faria e `--uma-vez` roda um ciclo. É o substituto do webhook no modo local, sem abrir porta nenhuma.
  - Issues abertas sem label de pipeline entram em `triage` (exceto `aguardando-humano` e `hold`); as labels `para-curadoria`, `para-planejamento` e `pronto-para-implementar` seguem o pipeline.
  - PRs abertos são revisados por SHA; quando `hold` aparece, é removido ou já existe no primeiro ciclo, a Entrega é despachada para invalidar/reavaliar o gate e o auto-merge. PRs que somem da lista aberta são consultados e sincronizados no Projects como `Done`/`Backlog` pela rota `POST /projetos`.
  - O Batedor roda a cada 24 h (`--batedor-horas <n>`, `0` desliga; `--batedor-agora` força no ciclo). Sem fontes configuradas ele só tria alertas de Dependabot/code scanning; como as issues criadas usam a label `batedor`, entram na triagem no ciclo seguinte.
  - Alertas de segurança usam o token do App; se ele responder 403/404, o Batedor tenta o `GITHUB_TOKEN` de `factory/.dev.vars` e registra `batedor.alertas_sem_permissao` se nenhum funcionar. O fallback só lê alertas se esse token local tiver permissão de leitura. Em produção, conceda ao App leitura de Dependabot/code scanning ou configure o segredo `GITHUB_TOKEN`.
  - Os controles locais ficam na tabela `controls` do D1 local (chave `name`). Para consultar: `npx wrangler d1 execute canal-margem-fabrica --local -c factory/wrangler.jsonc --command "SELECT name,value FROM controls"`. Para ajustar um controle: `npx wrangler d1 execute canal-margem-fabrica --local -c factory/wrangler.jsonc --command "UPDATE controls SET value='off', updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'), updated_by='operador' WHERE name='revisao_editorial'"`.
- O container local é Docker na sua máquina: não há start a frio da Cloudflare.
- Ctrl+C no `fabrica:local` encerra a árvore inteira (grupo de processos).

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
- Tarefas paradas individualmente: estado `aguardando_humano` no D1; aprove/segure pelos botões do Discord ou reenvie `/task` ao Durable Object.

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
