# Runbooks operacionais

Procedimentos para operar o site em produção. Todos assumem o diretório do projeto e as
contas corretas (`AGENTS.md`):

```bash
pnpm exec wrangler whoami   # conta do projeto (Contato.canalmargem@gmail.com)
gh auth status              # Acauhi99
```

## Fábrica remota pausada

Em 2026-12-19 o Worker da fábrica foi pausado pelo controle `kill_switch` no D1
`canal-margem-fabrica`, sem exclusão de dados. Os recursos remotos (Worker, sandbox, D1, R2
e GitHub App) foram preservados para decisão futura; o código saiu da `main` e continua no
histórico Git. Enquanto o recurso existir, pode gerar custo do plano Workers Paid.

Para conferir o estado do controle (o comando exige credencial da conta do projeto):

```bash
pnpm exec wrangler d1 execute canal-margem-fabrica --remote \
  --config factory/wrangler.jsonc \
  --command "SELECT name, value, updated_at, updated_by FROM controls WHERE name = 'kill_switch'"
```

O arquivo `factory/wrangler.jsonc` não está mais na `main`; o comando acima só se aplica se
o config for recuperado do histórico ou por outro acesso à API da Cloudflare.

## Ruleset da main

O ruleset de proteção da `main` (ID `28819958`) está versionado em
`.github/rulesets/main.json`. Ele exige apenas os checks de CI (`Lint, tipos, cobertura,
build e navegador` e `Política de PR`), sem checks publicados por agente remoto.

Aplicar (exige admin) e conferir:

```bash
gh api -X PUT repos/Canal-Margem/canal-margem/rulesets/28819958 --input .github/rulesets/main.json
gh api repos/Canal-Margem/canal-margem/rulesets/28819958 \
  --jq '.rules[] | select(.type=="required_status_checks") | .parameters.required_status_checks'
```

## Deploy de uma release do site

1. Merge do PR na `main` (o merge é o candidato; nada sobe sozinho).
2. Publique a release com tag `site-*`:

   ```bash
   gh release create site-2026.12.19.1 --target main --generate-notes
   ```

3. Acompanhe o run:

   ```bash
   gh run list --workflow tests.yml --limit 1
   gh run watch <id> --interval 30 --exit-status
   ```

4. Verifique o site publicado:

   ```bash
   curl -fsS https://canal-margem.com.br/ -o /dev/null -w '%{http_code}\n'
   ```

## Rollback de release

O rollback do Worker é imediato e não mexe em dados.

```bash
pnpm exec wrangler rollback
```

Depois, repita a verificação do site publicado. Se o problema vier de conteúdo ou build, o
rollback do Worker pode não bastar: abra um PR de revert do commit (`git revert <sha>`) pelo
fluxo normal e publique nova release `site-*`. Releases são imutáveis; registre o incidente e
abra issue com o que aconteceu.

## CI vermelha na main

Não há revert automático remoto. Se a CI da `main` ficar vermelha:

1. Identifique o commit que introduziu a falha.
2. Abra branch a partir da `main`, rode `git revert <sha>` ou corrija a causa com teste de
   regressão.
3. Abra PR normal com o template, passe por checks e revisão independente e faça merge.
4. Se o problema afetar produção, publique release de correção depois do merge.

Nunca faça push direto na `main` nem use `--admin` para contornar o ruleset.

## Rotação e revogação de tokens

| Credencial                 | Onde revogar/rotacionar | Onde atualizar                                |
| -------------------------- | ----------------------- | --------------------------------------------- |
| Token da API da Cloudflare | Dashboard da Cloudflare | `gh secret set CLOUDFLARE_API_TOKEN`          |
| Conta/ID da Cloudflare     | Dashboard da Cloudflare | `gh secret set CLOUDFLARE_ACCOUNT_ID`         |
| Credencial do OpenCode Go  | Console do OpenCode Go  | Configuração local do OpenCode (fora do repo) |

Após revogar, publique uma release `site-*` para o Worker novo valer e verifique o site.
Segredos nunca entram em issue, PR, log ou chat.

## Resposta a incidente

1. **Conter:** se houver suspeita de vazamento de credencial, revogue o token correspondente
   antes de corrigir o código.
2. **Medir:** status do site publicado, logs do workflow/Cloudflare e última release.
3. **Corrigir:** PR com causa identificada, correção e guarda de regressão (teste/gate),
   conforme `AGENTS.md`.
4. **Publicar:** release `site-*` nova e verificação do site.
5. **Registrar:** resumo com impacto, causa, correção e o que ficou pendente.

Severidade alta: produção fora do ar, credencial vazada ou publicação indevida. Severidade
baixa: falha de CI sem impacto público.
