# Runbooks operacionais

Procedimentos para operar a fábrica e o site em produção. Todos assumem o diretório do projeto e as contas corretas (`AGENTS.md`):

```bash
pnpm exec wrangler whoami   # conta do projeto (Contato.canalmargem@gmail.com)
gh auth status             # Acauhi99
```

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
