# Fábrica de software

Como o Canal Margem usa agentes de IA para planejar, implementar, revisar e publicar sem
transformar o repositório em um experimento sem controle.

O princípio é simples: **agente propõe, automação verifica, pessoa decide o que importa**.
A direção aprovada é que os agentes na Cloudflare conduzam o ciclo, incluindo a
implementação em sandbox; a revisão humana sai do fluxo normal e fica para direção de
produto e exceções. O plano, as etapas e as pendências estão em
[Plano da fábrica autônoma](05-plano-fabrica-autonoma.md).

## Decisões

| Tema                | Decisão                                                                                |
| ------------------- | -------------------------------------------------------------------------------------- |
| Repositório         | Público, no plano GitHub Free                                                          |
| Runtime dos agentes | OpenCode Go com DeepSeek V4.1 Flash 1214 em modo `high`                                |
| Implementação       | Agentes na Cloudflare; sandbox para shell, git, testes e build                         |
| Infra remota        | Cloudflare Workers Paid: Worker, Durable Objects, D1, R2, Workflows, Containers e Cron |
| Merge               | Automático por padrão; `risk:high` pelo agente autorizado pela política                |
| Conteúdo editorial  | Automático quando a revisão editorial especializada passa                              |
| Licença             | Código MIT, conteúdo CC BY-NC-SA 4.0, marca reservada                                  |

## Arquitetura

```mermaid
flowchart LR
  L[Agentes na Cloudflare: OpenCode + Go] -->|push, PR| G[GitHub]
  G -->|webhook| W[Worker]
  W --> D[Durable Object por PR]
  D -->|sessão| O[OpenCode Go / DeepSeek]
  W --> Q[(D1: índice)]
  W --> R[(R2: logs)]
  W <-->|interactions e webhooks| X[Discord]
  C[Cron] --> W
```

- **Agentes**: planejam, escrevem o código em sandbox (rodando `pnpm check`,
  `test:coverage`, `build`, `audit:public` e e2e), revisam de forma independente e abrem o
  PR; só o Gestor de Entrega aplica a política de merge.
- **Cloudflare**: recebe eventos do GitHub, orquestra as etapas duráveis, mantém o estado
  de cada tarefa, executa os agentes e conversa com o Discord.
- **GitHub**: fonte da verdade de issues, PRs, checks, revisões e histórico. O Projects é
  a visão humana do backlog.
- **Discord**: feed, aprovações e comandos. Não é fonte da verdade.

### Durable Object por PR

Cada PR em revisão tem um Durable Object `job:{repo}:{pr}:{sha}`. O SQLite do objeto
guarda etapa atual, tentativas, veredito, consumo e a sessão do OpenCode. Um alarme
agendado retoma o trabalho quando a cota volta. Quando o objeto é despejado, o estado
volta do SQLite; nada depende de processo vivo.

Eventos concorrentes de `review` e `deliver` no mesmo PR/SHA não sobrescrevem a etapa em
andamento: ficam em chaves duráveis próprias, são drenados ao fim da etapa atual e
invalidam caches de etapas downstream quando a reexecução muda o fluxo. `review` tem
prioridade antes de um `deliver` apenas agendado ou reaberto. Tarefa persistida como
`em_execucao` sem execução local agenda recuperação por alarme, e falha ao invalidar
`hold` agenda uma invalidação segura fora da fila de etapas.

O handler de alarme tem 15 minutos de parede. Se uma revisão passar disso, o job grava
checkpoint e reagenda. Revisões de PR neste site cabem com folga nessa janela.

### Pausa e retomada por cota

1. O webhook cria ou atualiza o job.
2. Antes de chamar o modelo, o job consulta `GET /inference/go/v1/usage`.
3. Se `rolling`, `weekly` ou `monthly` estiver `rate-limited`, o estado vira
   `paused_quota`, o `resetsAt` é gravado, um alarme é agendado e o Discord avisa.
4. Um 429 ou 403 no meio da execução faz o mesmo: checkpoint, pausa, alarme.
5. O alarme reconsulta; se ainda limitado, reagenda em 15 min, 1 h e 6 h, sem passar do
   `resetsAt`. Liberado, retoma do último passo.
6. Efeitos no GitHub são idempotentes: o check é atualizado e o comentário usa marcador
   para ser editado, nunca duplicado.

Enquanto pausado, Worker, bot, `/status` e a fila continuam respondendo. Só a chamada ao
modelo para. Não há teto extra de tokens: o único limite de cota é o do plano.

## Worker da fábrica

O plano de controle fica em `factory/`, um Worker separado do site.

| Rota            | Função                                                                                                                      |
| --------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `GET /health`   | verificação de vida, sem detalhe interno                                                                                    |
| `GET /status`   | fila, pausas e último snapshot de cota; exige `STATUS_TOKEN` quando configurado                                             |
| `POST /github`  | webhook com validação HMAC do GitHub; enfileira job em `pull_request` aberto, reaberto, sincronizado ou pronto para revisão |
| `POST /discord` | interactions com validação Ed25519; responde `PING` e os comandos `/status` e `/fila`                                       |

Estrutura:

- `factory/src/index.ts`: rotas.
- `factory/src/github.ts`: assinatura HMAC e enfileiramento.
- `factory/src/discord.ts`: assinatura Ed25519, comandos e resumo.
- `factory/src/agent.ts`: Durable Object `JobAgent`, com estado em SQLite, lock por tarefa e alarme de retomada.
- `factory/src/orchestrator.ts`: despacho determinístico da tarefa ao Durable Object.
- `factory/src/contracts.ts`: contratos versionados de entrada e saída dos agentes.
- `factory/src/artifacts.ts`: artefatos no R2 endereçados por conteúdo.
- `factory/src/controls.ts`: kill switch e controles operacionais.
- `factory/src/observability.ts`: log estruturado e trilha de auditoria.
- `factory/src/github-auth.ts`: JWT RS256 do GitHub App e token de instalação com cache.
- `factory/sandbox-worker/`: Worker separado do sandbox, com `Sandbox` em `src/index.ts`, `exports` próprio e imagem em `Dockerfile` (Node 24, pnpm, git, ripgrep e OpenCode). A fábrica o chama por service binding. Tokens do GitHub e do OpenCode Go chegam por requisição e são injetados na saída HTTPS pelos entrypoints `GitGateway` e `ModelGateway`; o container nunca recebe as credenciais.
- `factory/migrations/`: schema D1 (`jobs`, `events`, `approvals`, `usage_snapshots`, `audit`, `controls`, `stage_events`, `runs`, `artifacts`).

### Rodar localmente

```bash
cp factory/.dev.vars.example factory/.dev.vars
pnpm factory:dev     # Worker local com D1 local
pnpm factory:test    # testes de assinatura, rotas e fila
pnpm factory:check   # tipos do Worker
```

O deploy usa `wrangler` com o `factory/wrangler.jsonc`. O `database_id` precisa ser preenchido com o ID real do D1 antes do primeiro deploy; o arquivo mantém um placeholder para não publicar por acidente.

### Servidor do Discord

A estrutura do servidor é criada por script, não à mão, para ficar reproduzível:

```bash
DISCORD_BOT_TOKEN=... DISCORD_GUILD_ID=... node factory/scripts/setup-discord.mjs
```

O script é idempotente: reaproveita cargos e canais existentes e só atualiza o que mudou.
Cria os cargos `Admin`, `Mantenedor`, `Editor`, `Agente` e `Leitor`, as categorias
`Informações`, `Fábrica` e `Trabalho`, os canais `#regras`, `#geral`, `#painel`, `#feed`,
`#alertas`, `#custo`, `#aprovacoes`, `#backlog`, `#editorial` e `#pedidos`, e registra os
comandos `/status` e `/fila`. Use `DRY_RUN=1` para ver o plano sem alterar o servidor.

O bot precisa dos escopos `bot` e `applications.commands` e entra com permissão de
administrador apenas durante a montagem; depois a permissão pode ser reduzida ao conjunto
que o Worker realmente usa (enviar mensagens, embeds, webhooks e ler histórico).

### Segredos do Worker

| Nome                      | Uso                                                                            |
| ------------------------- | ------------------------------------------------------------------------------ |
| `GITHUB_WEBHOOK_SECRET`   | valida `X-Hub-Signature-256`                                                   |
| `DISCORD_PUBLIC_KEY`      | valida `X-Signature-Ed25519`                                                   |
| `STATUS_TOKEN`            | protege `/status`                                                              |
| `GITHUB_TOKEN`            | alternativa de compatibilidade enquanto a auth por App não estiver configurada |
| `GITHUB_APP_ID`           | identifica o GitHub App                                                        |
| `GITHUB_APP_PRIVATE_KEY`  | autentica o GitHub App                                                         |
| `GITHUB_INSTALLATION_ID`  | instalação do App no repositório                                               |
| `OPENCODE_API_KEY`        | chama o OpenCode Go                                                            |
| `DISCORD_ADMIN_ROLE_IDS`  | cargos autorizados a pausar/retomar, separados por vírgula                     |
| `DISCORD_WEBHOOK_FEED`    | notifica fila e eventos no `#feed`                                             |
| `DISCORD_WEBHOOK_ALERTAS` | notifica falhas e pausas no `#alertas`                                         |
| `DISCORD_WEBHOOK_PAINEL`  | atualiza o resumo no `#painel`                                                 |

## Agentes remotos

O Revisor de Código e o Revisor Editorial rodam dentro de um Durable Object e **não têm
shell**. Eles leem o card, o diff, os arquivos, os checks e os logs do CI pela API do
GitHub, aplicam a rubrica das skills e publicam o veredito.

O Implementador e o Verificador de Qualidade rodam em sandbox/container, com shell, git,
pnpm, Node e navegador instalado por run quando o e2e exigir, em branch isolada e com token escopado. A especificação de cada
agente está em [Plano da fábrica autônoma](05-plano-fabrica-autonoma.md), seção B.

### Modo local (2026-12-14)

Enquanto o fluxo é validado, a fábrica roda na máquina do responsável: `pnpm fabrica:local` sobe o Worker da fábrica e o do sandbox (Docker) em um único `wrangler dev`, e `pnpm fabrica:tarefa --prompt "..."` dispara o ciclo do Implementador; `pnpm fabrica:paralela --tarefas <arquivo>` despacha várias com limite de concorrência e locks por área. O D1 é local (`.wrangler/state`) e não há webhook, cron nem deploy da fábrica. O site continua publicado na Cloudflare. Detalhes e o checklist de desligamento dos recursos externos estão em [Runbooks](07-runbooks.md).

**TypeScript**: o site usa TypeScript 6 porque o `astro check` ainda não suporta o 7; a fábrica usa TypeScript 7 pelo alias `typescript-7`, chamado por caminho explícito nos scripts (`factory:check` e `check`).

### Rotas internas do sandbox

O Worker `canal-margem-fabrica-sandbox` não tem rota pública; a fábrica o chama pelo service binding `SANDBOX_WORKER`. Todas as rotas são `POST` com JSON:

| Rota      | Uso                                                                                              |
| --------- | ------------------------------------------------------------------------------------------------ |
| `/exec`   | Executa `argv` no container, com `cwd`, `env` e `timeoutMs` (máx. 30 min; timeout vira 124)      |
| `/clone`  | Clona `repo` em `/workspace/repo` e cria a branch                                                |
| `/agent`  | Roda o OpenCode no repositório; `passos`, `timeoutMs`, `maxTokens` e `maxCusto` limitam a rodada |
| `/diff`   | Stageia tudo e devolve `status`, `stat` e `diff`                                                 |
| `/commit` | Commita o staged com a identidade da fábrica                                                     |
| `/push`   | Empurra `HEAD` para a branch; `git-receive-pack` só é liberado neste gateway                     |

O Worker da fábrica expõe `POST /sandbox*` protegido por `STATUS_TOKEN`; ele cunha os tokens (GitHub App e OpenCode Go) e os repassa por requisição. O container nunca recebe as credenciais: os entrypoints `GitGateway` e `ModelGateway` as injetam nas requisições HTTPS interceptadas. `/sandbox/implementar` executa o ciclo completo com orçamento opcional em `minutos` (1 a 30), `maxTokens` e `maxCusto`, e abre o PR.

O CI do GitHub é o verificador autoritativo. O revisor confere o **SHA revisado**, o
resultado real dos checks e o conteúdo do diff; não aceita o relato do implementador.

## Política de merge

Todas as categorias de risco são elegíveis para **auto-merge**, sem gate humano obrigatório
no merge. O critério é proporcional ao risco, calculado por regra determinística sobre os
arquivos e o tamanho do diff; a label do agente pode subir o risco, nunca derrubar. O que a
regra não souber classificar vira `high`. O protocolo completo está em
[Playbook operacional](08-playbook-operacional.md) e as regras binárias recorrentes em
[REVIEW.md](../REVIEW.md).

O cálculo executável está em `scripts/lib/pr-risk.mjs` e roda no check `Política de PR`:
a label precisa ser igual ou maior que o risco mínimo dos caminhos alterados. A tabela
abaixo é a referência; caminho não reconhecido é `high`.

| Categoria                         | Caminhos ou condição                                                                                                                                                                       | Risco |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----- |
| Documentação, testes, comentários | `docs/**`, `tests/**`, `*.md` (exceto governança protegida)                                                                                                                                | baixo |
| Código isolado                    | `src/components/**`, `src/styles/**`, `src/lib/**`                                                                                                                                         | médio |
| Conteúdo editorial                | `src/content/**`, `src/pages/**`; mínimo alto enquanto `agent/editorial` não for publicado                                                                                                 | alto  |
| Sinalização editorial             | afirmação factual sem fonte, número, citação, alegação jurídica, financeira ou de saúde                                                                                                    | alto  |
| SEO e estrutura                   | `Seo.astro`, `BaseLayout.astro`, `src/layouts/**`, `src/components/layout/**`, `src/lib/seo*`, `src/lib/seo/**`, `astro.config.mjs`, `robots.txt`, `public/**`, redirects, mudança de slug | alto  |
| Infra e CI                        | `.github/**`, `wrangler.jsonc`, `scripts/**`, `factory/**`                                                                                                                                 | alto  |
| Configuração de agentes           | `AGENTS.md`, `CLAUDE.md`, `REVIEW.md`, `opencode.jsonc`, `.opencode/**`, `.agents/**`                                                                                                      | alto  |
| Dependências                      | `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`                                                                                                                                    | alto  |
| Diff grande                       | mais de 300 linhas ou 15 arquivos                                                                                                                                                          | alto  |
| Não classificado                  | regra não reconheceu                                                                                                                                                                       | alto  |

Exigências por nível:

- **Baixo:** CI verde, 1 revisor independente sem achado `BLOCKER`/`HIGH`/`MEDIUM`,
  security scan sem achado aberto, checklist binário 100% SIM.
- **Médio:** tudo do baixo + verificação empírica do fluxo real + 2 revisores independentes
  (lógica vs. contratos/bordas) + arena documentada em bug complexo/performance + plano de
  revert descrito/testado no PR.
- **Alto:** tudo do médio + consenso estrito com revisor de outra família de modelo
  (DeepSeek V4.1 Flash 1214 + Muse Ember 1.1 via OpenCode Go; indisponibilidade bloqueia) + feature
  flag de build/expand-contract quando a mudança for comportamental, ou justificativa
  explícita em governança/CI + invalidação total por commit + smoke pós-merge com
  auto-revert.

Quando o `agent/editorial` estiver publicado e verde, o risco mínimo de conteúdo editorial
pode cair para `medium`; o cálculo automático só fará essa redução quando puder verificar o
check. Até lá, o padrão é `high`.

O limite de tamanho continua conservador: um diff grande exige `risk:high` mesmo que os
caminhos sejam de baixo risco. Isso protege o revisor enquanto não existe uma label de
tamanho separada.

Fluxo:

1. Confere SHA revisado, checks verdes, conversas resolvidas, revisão sem achados abertos e
   ausência de conflito.
2. Calcula o risco pelos arquivos; a label só pode subir.
3. Todas as faixas: habilita auto-merge, faz squash, apaga a branch, fecha a issue,
   atualiza o Projects e notifica, após comprovar as exigências do nível.
4. Commit novo depois da revisão invalida o check e reinicia o ciclo.
5. CI/smoke da `main` vermelho dispara PR de revert exato pelo GitHub App, priorizado, sem
   bypass do ruleset; 2 reverts em 24h no mesmo módulo elevam o módulo a risco alto.

Não existe janela de veto nem aprovação humana obrigatória para risco alto. Os freios são
o label `hold`, o comando `/segurar <pr>` antes dos checks fecharem, o kill switch
`/pausar` e a revisão independente com limite de 3 rodadas.

### Checks obrigatórios

| Check                                       | O que garante                                                                                                                                                    |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Lint, tipos, cobertura, build e navegador` | lint, tipos, testes unitários, build, auditoria de páginas públicas e Playwright                                                                                 |
| `Política de PR`                            | título em Conventional Commits, corpo preenchido, sem atribuição de agente, exatamente uma label `risk:*`, tamanho dentro do limite e `risk:high` em diff grande |
| `agent/review`                              | revisão técnica com rubrica, vinculada ao SHA                                                                                                                    |
| `agent/editorial`                           | revisão editorial especializada, exigida quando o diff toca conteúdo ou páginas editoriais                                                                       |

`agent/review` e `agent/editorial` são publicados pelo Worker. Enquanto o Worker não os
publicar, a revisão técnica é manual e registrada em comentário no SHA revisado; o
`agent/editorial` é aplicado pela skill editorial quando o diff toca conteúdo ou páginas.
O ruleset exige os dois checks de CI; os checks do agente passam a ser exigidos quando
existirem.

### Revisão e produção no modo solo

O ruleset da `main` não exige aprovação humana e o ambiente `production` não tem revisor
obrigatório. O merge é automatizado por risco; a release publicada continua sendo o gate
humano do deploy. A compensação é o gate de CI, a revisão independente registrada no SHA
(contexto limpo, severidade, arena, verificação empírica, limite de 3 rodadas), os testes
de governança e o deploy separado do merge. Quando entrar um segundo
mantenedor, a configuração passa a exigir 1 aprovação, `require_last_push_approval` e
`prevent_self_review` no `production`.

### Segurança do repositório

Ativos: CodeQL default setup, OSV com SARIF, private vulnerability reporting e Dependabot
com `risk:high`. As actions estão pinadas por SHA com a versão em comentário; o Dependabot
continua atualizando as referências, mas não gera alertas de vulnerabilidade para actions
pinadas por SHA. O CodeQL e o OSV cobrem o restante do repositório.

O repositório tem configuração de segurança da organização anexada (`Canal-Margem-org-config-1`,
id `307974`, não aplicada por enforcement), com `secret_scanning_non_provider_patterns` e
`secret_scanning_validity_checks` habilitados. A configuração global “GitHub recommended”
(id `17`) permanece na organização sem anexo direto.

### Gate local (agnóstico de agente)

Hooks versionados em `.githooks/` bloqueiam commit na `main`/`master` (`pre-commit`) e push
direto para `main`/`master` (`pre-push`). A ativação é automática no `pnpm install` via
script `prepare` (`core.hooksPath=.githooks`, mecanismo nativo do Git); para configurar
manualmente: `pnpm setup:hooks`. Isso evita erro local por qualquer agente/ferramenta; o
bloqueio absoluto permanece no ruleset remoto da `main` (PR + checks obrigatórios, sem
bypass). Hooks locais podem ser ignorados com `--no-verify` (ação explícita), mas o push
ainda é barrado pelo ruleset.

### Limpeza do trabalho local

O GitHub apaga a branch remota no merge, mas branches locais, worktrees e referências
`origin/*` antigas continuam na máquina. A rotina `scripts/limpar-trabalho-local.mjs`
fecha essa lacuna:

1. `git fetch --prune origin`.
2. Com `--apply`, atualiza a `main` com `--ff-only` quando ela está no worktree atual e
   limpa, ou sem checkout quando não está em uso; se estiver em outro worktree, não mexe.
3. Lista branches e worktrees locais.
4. Remove apenas o que já está em `origin/main` por ancestralidade ou por PR mergeado na
   `main` com o mesmo SHA local. Isso cobre o squash merge, que é o padrão do repositório.
5. Mantém a `main`, o worktree atual, branch não incorporada, alteração não commitada,
   arquivos ignorados que não sejam artefatos descartáveis (`.env`, `.dev.vars`,
   `.wrangler`, `.data` e configuração local) e worktree com HEAD destacado.

Artefatos de build e dependências (`node_modules`, `dist`, `.astro`, `coverage`,
`test-results`, `playwright-report`, `*.log`, `.DS_Store`, `Thumbs.db`) são tratados como
descartáveis e podem ser removidos junto com o worktree.

O padrão é dry-run. Para aplicar:

```sh
node scripts/limpar-trabalho-local.mjs --apply
```

A skill [`limpeza-pos-merge`](../.opencode/skills/limpeza-pos-merge/SKILL.md) descreve o
uso pelo agente. O script não apaga branch remota e não usa `--force`.

## Discord

Servidor **Canal Margem**, com o bot separado dos humanos e sem gateway: o bot usa só o
endpoint HTTP de interactions, com verificação Ed25519, allowlist de guild e canal e
checagem de cargo.

### Cargos

| Cargo      | Pode                                                                     |
| ---------- | ------------------------------------------------------------------------ |
| Admin      | tudo: política, permissões, guardrails                                   |
| Mantenedor | aprovar merge `high` de infra, pausar e retomar, aprovar backlog técnico |
| Editor     | aprovar merge `high` de conteúdo e pautas editoriais                     |
| Agente     | enviar embeds e componentes nos canais da fábrica                        |
| Leitor     | ler canais liberados                                                     |

### Canais

| Canal         | Escrita | Função                                             |
| ------------- | ------- | -------------------------------------------------- |
| `#painel`     | bot     | fila, cota, próximos jobs, última execução, pausas |
| `#feed`       | webhook | PR aberto, revisão concluída, merge, issue criada  |
| `#aprovacoes` | bot     | botões de backlog e de merge `high`                |
| `#alertas`    | webhook | CI vermelho, cota esgotada, erro do Worker, deploy |
| `#custo`      | bot     | uso diário e semanal do Go, allowance por job      |
| `#backlog`    | bot     | propostas de decomposição, uma thread por épica    |
| `#editorial`  | bot     | auditorias de links, SEO e conteúdo                |

### Comandos

`/status`, `/fila`, `/custo`, `/pausar`, `/retomar`, `/segurar <pr>`, `/revisar <pr>`,
`/backlog <issue>`, `/ajuda`.

Botões: `approve:backlog:<id>`, `reject:backlog:<id>`, `approve:merge:<pr>`,
`hold:merge:<pr>`, `resume`.

Toda aprovação é registrada no D1 com o ID do Discord e o handle do GitHub, e comentada
no PR.

## Guardrails

Da camada mais rígida para a mais flexível:

1. **Ruleset e CI**: autoridade final. Nada entra na `main` com check vermelho.
2. **Permissions e policies do OpenCode**: bloqueiam ações perigosas sem depender do
   humor do modelo. Policy não pergunta e vale mais que aprovação salva.
3. **Hooks e plugins**: validam caminhos, comandos, commits e diff durante a execução.
4. **Skills**: padronizam o julgamento. Ficam em `.opencode/skills/` e `.agents/skills/`.
5. **Templates, labels e CODEOWNERS**: reduzem ambiguidade e direcionam o fluxo.

O agente local carrega as skills do working tree. O agente remoto usa uma cópia pinada
por SHA, empacotada no Worker: um PR não pode alterar o próprio revisor.

### Skills

| Skill                      | Uso                                                                           |
| -------------------------- | ----------------------------------------------------------------------------- |
| `investigacao-how-why`     | causa raiz no código real + arqueologia Git antes de editar                   |
| `verificacao-empirica`     | reprodução antes/depois, fluxo real e evidência para o PR                     |
| `arena-solucoes`           | três abordagens comparadas em bug não trivial, performance e risco médio/alto |
| `revisao-pr`               | rubrica adversarial, severidade, votação, `REVIEW.md`, SEO e acessibilidade   |
| `politica-de-merge`        | matriz de risco, exigências proporcionais, auto-merge e rede pós-merge        |
| `decomposicao-backlog`     | formato de issue, critérios de aceite e dependências                          |
| `editorial-margem`         | tom, fontes, fact-check e limites de autonomia editorial                      |
| `revisao-paginas-publicas` | padrão de página pública, com links internos e design system                  |
| `limpeza-pos-merge`        | limpeza de branches e worktrees locais já incorporados à `main`               |

### Autonomia e autorização

O contrato operacional está no [`AGENTS.md`](../AGENTS.md). Em resumo: dentro do escopo do
card, commits, push de branch, PR, revisão e merge são autônomos. O agente registra o plano
de commits uma vez e só pede nova autorização se o escopo, o risco ou o plano mudar.
Permanecem fora do escopo: push na `main`, deploy em produção, force-push em histórico
publicado, exclusão de trabalho não mergeado, acesso a segredo, ação de admin na
organização, check vermelho ou conflito.

O objetivo é a fábrica autônoma. O contrato não substitui os gates: o risco por caminho, o
ruleset, os checks e as exigências proporcionais continuam valendo. `risk:high` também é
auto-merge quando cumpre consenso cruzado, isolamento e smoke pós-merge. `agent/review` e
`agent/editorial` entram no mesmo fluxo quando publicados; enquanto um deles não existir,
a revisão correspondente é registrada por comentário no SHA revisado.

## Operação

- Logs estruturados em JSON no Worker, com job, PR, SHA, etapa, modelo, tokens,
  `allowance`, duração e resultado. Retenção em R2.
- D1 com `jobs`, `reviews`, `approvals`, `runs`, `usage_snapshots` e `audit`.
- `/status` e `/health` públicos. Heartbeat por Cron a cada 15 minutos, mais um monitor
  externo gratuito batendo em `/health`.
- Alertas: PR aberto, revisão iniciada e concluída, veredito, merge, CI vermelho, cota em
  80%, pausa, retomada, erro e deploy.
- Métricas: latência de revisão, concordância com revisão humana, falsos aprovados, custo
  por revisão, cota consumida, merges e reversões.

### Deploy

Merge na `main` não publica em produção: o push na `main` só valida e guarda o build
candidato. A publicação é feita por release, que é o gate humano do deploy.

- Tags: `site-AAAA.MM.DD` para o Worker do site e `fabrica-AAAA.MM.DD` para o Worker da
  fábrica, com sufixo `.N` quando houver mais de uma no mesmo dia. A release é criada a
  partir da `main` com `gh release create site-AAAA.MM.DD --generate-notes`.
- O workflow `Testes e publicação` também roda em `release: published`; o job de publicação
  só executa para tags `site-*`. O ambiente `production` não pede aprovação manual: a
  release publicada autoriza o deploy, e a política de branches/tags do ambiente aceita
  `main`, `site-*` e `fabrica-*`.
- Republicar ou reverter: `gh workflow run tests.yml --ref site-AAAA.MM.DD` (o dispatch
  precisa apontar para a tag, não para a `main`).
- O ruleset "Proteção das tags de release" impede apagar ou mover tags `site-*`/`fabrica-*`
  e restringe o nome ao padrão acima.
- O Worker da fábrica é publicado pelo workflow na release `fabrica-*` (job
  `publicar-fabrica`). Deploy local é bloqueado pela policy do OpenCode; a release é o único
  caminho.
- Não usamos GitHub Packages: não há pacote consumido por outros projetos; a release já
  cumpre o papel de versionar e reter o artefato publicável.

## Licenças

| Escopo                                                                    | Licença                      |
| ------------------------------------------------------------------------- | ---------------------------- |
| Código (`src/**` exceto conteúdo, `scripts/**`, `tests/**`, configuração) | MIT                          |
| Texto editorial (`src/content/**` e texto das páginas)                    | CC BY-NC-SA 4.0              |
| Marca, nome, logotipo e identidade visual                                 | Todos os direitos reservados |

Detalhes em [LICENSE](../LICENSE), [LICENSE-CONTENT](../LICENSE-CONTENT) e na seção de
licença do [README](../README.md). Imagens e vídeos de terceiros mantêm a licença de
origem.

## Fases

O plano vigente substitui a tabela de fases anterior e está detalhado em
[Plano da fábrica autônoma](05-plano-fabrica-autonoma.md), seção G:

| Etapa | Foco                                                                               |
| ----- | ---------------------------------------------------------------------------------- |
| 0     | Inventário e alinhamento: estado externo comprovado, decisões e documentos         |
| 1     | Fundação de orquestração: contratos, D1, R2, Workflow, DO por tarefa e kill switch |
| 2     | Ingestão e backlog: Discord, transcrição, Triador, Curador, Batedor e Projects     |
| 3     | Planejamento e revisão remota: Planejador, Revisor de Código e Revisor Editorial   |
| 4     | Implementação em sandbox: imagem, Implementador, token escopado e orçamento        |
| 5     | QA e loop de correção: Verificador de Qualidade, rodadas limitadas e escalonamento |
| 6     | Integração e entrega: Gestor de Entrega, merge, release e verificação pós-deploy   |
| M1    | Primeiro card feito pela própria fábrica, sem revisão humana do diff               |
| 7     | Descoberta contínua: Cron, triagem de segurança, digest e métricas                 |
| 8     | Expansão e evals: multi-repo, autonomia editorial ampliada e runbooks              |

## Custos

| Item                             | Mensal              |
| -------------------------------- | ------------------- |
| GitHub Free, repositório público | US$ 0               |
| OpenCode Go                      | US$ 10              |
| Cloudflare Workers Paid          | US$ 5               |
| Discord                          | US$ 0               |
| **Total**                        | **cerca de US$ 15** |

## Riscos conhecidos

| Risco                                               | Mitigação                                                                             |
| --------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Auto-merge sem veto depende inteiramente dos checks | Matriz fail-closed, `agent/editorial` obrigatório para conteúdo, `hold` e kill switch |
| SDK do OpenCode para Cloudflare é novo              | Spike antes do resto; alternativa é Container ou VPS mínima                           |
| Check obrigatório que nunca roda trava o merge      | `paths-ignore` removido do `pull_request`; passos pesados condicionais                |
| Conteúdo automático publicar erro factual           | Revisor editorial obrigatório, gatilhos de risco alto e `hold`                        |
| Injeção de prompt em issue ou PR público            | Conteúdo tratado como dado, sem shell no remoto, menor privilégio                     |
| Cota do Go compartilhada entre local e remoto       | Revisões têm prioridade; Go Plus se a cota apertar                                    |
| Acoplamento à Cloudflare                            | Skills e prompts no repositório, adaptadores finos, logs exportáveis                  |
