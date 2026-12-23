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
e GitHub App) foram preservados para decisão futura; o código foi removido da `main` e permanece
no histórico Git. Enquanto o recurso existir, pode gerar custo do plano
Workers Paid.

Para conferir o estado do controle, consulte o D1 `canal-margem-fabrica` pela API da
Cloudflare com `SELECT name, value, updated_at, updated_by FROM controls WHERE name =
'kill_switch'`. O `factory/wrangler.jsonc` usado anteriormente está no histórico Git.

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
   curl -fsS https://canalmargem.com.br/ -o /dev/null -w '%{http_code}\n'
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

## Instrumentação edge-first

Procedimento das cinco ferramentas do épico #187, na opção OPT-A do
[ADR de instrumentação](decisions/ADR-instrumentacao-edge-first.md). Nenhuma delas
entra no bundle: a configuração fica nos painéis e a evidência datada (captura,
saída de `curl` e baseline) é anexada ao card correspondente. Nenhum token,
código de verificação ou segredo é escrito em issue, PR ou neste arquivo.

**Ordem obrigatória: privacidade → release `site-*` → Web Analytics.** A página
`/privacidade` e o link no rodapé precisam estar públicos antes do primeiro
painel de coleta. Antes de ligar qualquer recurso novo de medição, revisar a
política de privacidade antes de ativar — ferramenta nova exige atualização da
política e, quando mudar o desenho, novo ADR.

### Contas, titular e recuperação

| Ferramenta                                   | Conta canônica                  | Titular e recuperação                                    |
| -------------------------------------------- | ------------------------------- | -------------------------------------------------------- |
| Cloudflare (Web Analytics, AI Crawl Control) | `Contato.canalmargem@gmail.com` | Responsável do projeto; recuperação pelo e-mail da conta |
| Google Search Console                        | `contato.canalmargem@gmail.com` | Responsável do projeto; recuperação pelo e-mail da conta |
| Bing Webmaster Tools                         | `contato.canalmargem@gmail.com` | Responsável do projeto; recuperação pelo e-mail da conta |
| UptimeRobot                                  | `contato.canalmargem@gmail.com` | Responsável do projeto; recuperação pelo e-mail da conta |
| GitHub (registro e evidência)                | `Acauhi99`                      | Responsável do projeto                                   |

### Cloudflare Web Analytics

- **Ativação:** no painel da conta do projeto, adicionar o site
  `canalmargem.com.br` (já proxied) com o setup automático “Enable”. Existe um
  único modo: auto-injeção pelo edge, sem snippet manual no `BaseLayout`.
- **Verificação:** o HTML de produção tem exatamente um loader do beacon com
  `integrity`, o navegador faz POST para `/cdn-cgi/rum` com status 2xx e os dados
  aparecem no painel em até 15 minutos. O build local nunca mostra esse script.
- **Limites:** 7 dias sem amostragem na coleta, agregação posterior, acesso a
  6 meses, sem UTM nem eventos personalizados; bloqueadores podem obstruir o
  beacon. `Cache-Control` com `no-transform` bloqueia a injeção.

### Google Search Console

- **Ativação:** auditar primeiro a propriedade de domínio existente
  (`sc-domain:canalmargem.com.br`, verificação DNS já publicada) na conta
  canônica; não criar propriedade nova nem meta HTML sem necessidade comprovada.
  Confirmar a leitura de `https://canalmargem.com.br/sitemap-index.xml`.
- **Baseline:** registrar data, status do sitemap, Pages/indexação, Performance e
  disponibilidade do relatório de IA generativa (AI Overviews e AI Mode; não
  inclui o app Gemini e pode estar vazio sem impressões).
- **Desligamento:** remover a propriedade ou o acesso da conta no painel; sem
  mudança no site.

### Bing Webmaster Tools

- **Ativação:** importar ou verificar a partir do Search Console na conta
  canônica, sem tag HTML no site; conferir o sitemap e o Site Explorer.
- **Baseline:** registrar AI Performance (citações, páginas citadas e grounding
  queries) com data e captura, observando amostragem ou ausência de dados.
- **Desligamento:** remover a propriedade ou o acesso no painel; sem mudança no site.

### Cloudflare AI Crawl Control

- **Ativação:** modo observação, executado depois da privacidade pública: todos
  os crawlers em `Allow`, zero ações `Block`, robots.txt gerenciado desligado e
  nenhuma regra de WAF bloqueando agentes de busca ou IA. Decisão sobre
  treinamento versus busca/citação é só do responsável e exige decisão própria.
- **Verificação:** `robots.txt` de produção idêntico a `public/robots.txt` e
  requisições com User-Agents de buscador e de agente de IA retornando 200.
- **Baseline e limites:** janela de 24 horas com operadores, crawlers, caminhos e
  status; detecção por user agent, top referrers pago e sem histórico retroativo.

### UptimeRobot

- **Ativação:** conta canônica com monitores de 5 minutos e alerta por e-mail
  para o responsável: home com palavra-chave estável do HTML publicado,
  `/sitemap-index.xml` contendo `<sitemapindex` e `/busca.json` com
  palavra-chave estável do JSON.
- **Verificação:** alerta de teste efetivamente recebido, requisição do
  UptimeRobot não bloqueada na borda e monitores verdes após a configuração.
- **Limites:** intervalo de 5 minutos, sem executar JavaScript; disponibilidade
  externa não substitui RUM nem prova qual versão está publicada.

### Desligamento no painel e smoke pós-rollback

O desligamento no painel é independente do rollback do Worker: desligar o Web
Analytics, remover qualquer bloqueio do AI Crawl Control, pausar monitores do
UptimeRobot ou remover propriedades de GSC/BWT não exige deploy. Smoke pós-rollback:

```bash
curl -fsS https://canalmargem.com.br/ -o /dev/null -w '%{http_code}\n'
curl -fsS https://canalmargem.com.br/privacidade/ -o /dev/null -w '%{http_code}\n'
curl -fsS https://canalmargem.com.br/robots.txt | diff -u public/robots.txt -
```

Se o rollback for de código, some o revert em PR e nova release `site-*`
conforme “Rollback de release”; se for só de painel, basta o desligamento acima e
a repetição do smoke. Ferramenta sem evidência anexada ao card não é considerada ativa.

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
