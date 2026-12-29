# Do pedido à publicação

Guia do fluxo local de desenvolvimento do Canal Margem. Ele descreve o caminho completo de
um pedido — da conversa inicial até a publicação em produção — e aponta onde consultar as
regras detalhadas.

O desenvolvimento acontece na sessão local do OpenCode do responsável. A fábrica remota
foi encerrada e seus recursos Cloudflare foram excluídos; o código de orquestração foi
retirado da `main`; a decisão está registrada em
[ADR do fim da fábrica](05-adr-fim-da-fabrica.md).

Em uma frase: **o pedido nasce no chat, o agente investiga e implementa, a automação e um
revisor independente verificam, e o responsável autoriza o que vem depois do merge — a
publicação.**

## Quem faz o quê

| Papel                | Composição                                                                                       | Responsabilidade principal                                                                                               |
| -------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| Responsável          | Pessoa que abre o pedido e aprova exceções                                                       | Define prioridade e escopo; autoriza publicação, operações de risco e mudanças fora do escopo.                           |
| Agente implementador | Sessão principal (`build`) guiada por `AGENTS.md`                                                | Investiga, implementa, valida, abre o PR e faz o merge quando os gates estão verdes. Nunca aprova o próprio diff.        |
| Subagente revisor    | `revisor-codigo` e, quando houver conteúdo editorial, `revisor-editorial`; ambos somente leitura | Revisa com contexto limpo, postura adversarial e veredito preso ao SHA.                                                  |
| CI e ruleset         | GitHub Actions e `.github/rulesets/main.json`                                                    | Rodam os checks obrigatórios e a `Política de PR`; bloqueiam merge sem verificações verdes.                              |
| Publicação           | Workflow de release e Cloudflare                                                                 | Publica somente depois de release `site-*` autorizada no ambiente `production`; o responsável verifica o site publicado. |

## Passo a passo

### 1. Pedido e escopo

Um pedido pode chegar como correção, melhoria, pauta editorial ou ideia ainda vaga. Se for
vago ou grande demais para um PR, o agente usa `decomposicao-backlog` para propor issues
pequenas com critérios de aceite verificáveis, área, risco, dependências e fora de escopo;
nada é criado no GitHub antes da aprovação do responsável. Pedido claro entra direto no
ciclo, sem issue obrigatória. Antes de começar, o agente registra o escopo do PR, os
arquivos esperados e a mensagem de commit, e cria a branch a partir da `main`; commit
direto na `main` não é permitido e histórico publicado não é reescrito com force-push.

### 2. Investigação, reprodução e decisão técnica (Fases 0 a 3)

O protocolo operacional de `AGENTS.md` vale para qualquer demanda:

1. **Fase 0 — ataque à premissa:** confrontar as suposições do pedido com o código real
   para atacar a causa, não o sintoma.
2. **Fase 1 — investigação `how` + `why`:** rastrear o caminho real de execução e consultar
   `git log` e `git blame` do trecho para preservar as garantias históricas.
3. **Fase 2 — reprodução empírica:** em bug, reproduzir a falha antes da correção; em
   feature, definir o fluxo real, o sucesso e os casos de borda, com verificação reutilizável.
4. **Fase 3 — arena (condicional):** em bug não trivial, performance ou risco médio/alto,
   comparar três abordagens e registrar no PR a escolhida e as descartadas.

As skills `investigacao-how-why`, `verificacao-empirica` e `arena-solucoes` detalham cada
fase.

### 3. Implementação (Fase 4)

O diff fica atômico e limitado ao pedido; mudanças independentes viram PRs separados. A
skill `desenvolvimento-site` orienta mudanças no site, e `revisao-paginas-publicas` é
obrigatória antes de alterar rota, layout, conteúdo, navegação, referências ou estilos de
páginas públicas. Texto editorial segue `editorial-margem` e a regra permanente de SEO e
descoberta de `AGENTS.md`.

Toda falha corrigida deve ter causa identificada e guarda determinística contra recorrência,
quando viável: teste, check, gate, validação ou regra em `REVIEW.md`. Se a guarda não for
viável, o PR registra o motivo e o risco residual.

### 4. Validação local

Rodar os comandos proporcionais ao que mudou e registrar comando e saída reais no PR. Nunca
declarar um check verde sem tê-lo executado. Em bug, o teste de regressão deve falhar sem a
correção. Os comandos estão no [README](../README.md) e a matriz mínima é:

| Mudança                           | Verificação obrigatória                                          |
| --------------------------------- | ---------------------------------------------------------------- |
| Docs, texto, copy                 | `pnpm check`                                                     |
| Página, componente, conteúdo, SEO | `pnpm build && pnpm audit:public` + testes Playwright relevantes |
| Código compartilhado de site      | `pnpm test:coverage`, `pnpm build`, `pnpm audit:public`          |
| Dependências                      | lockfile do pnpm + OSV/CI                                        |

### 5. Commit, push e PR

Os commits seguem Conventional Commits em português, conforme `CONTRIBUTING.md`, e não
levam linha de atribuição a ferramenta, agente ou modelo.

O PR usa o template de `.github/pull_request_template.md`, com resumo executivo e causa raiz
(`how` e `why`), decisão técnica da arena quando aplicável, evidências com comando e
resultado antes/depois, plano de rollback com comando de revert e impacto em estado ou
dados, checklist binário de oito itens `SIM` e label `risk:*`.

O risco mínimo vem dos caminhos em `scripts/lib/pr-risk.mjs` e dos limites de tamanho de
`scripts/pr-policy.mjs`, detalhados no preflight de `entrega-local`. A label pode subir o
nível, nunca descer, e caminho não reconhecido é tratado como risco alto. O checklist
binário precisa estar 100% `[x]` antes do merge; na abertura do PR, os itens que dependem
da revisão independente podem ficar desmarcados até o fechamento. Antes de abrir o PR,
aplique o preflight de `entrega-local`. Depois da revisão, atualize corpo e checklist em uma
única edição para evitar rodada extra da `Política de PR`; se `gh pr edit` falhar por
Projects classic, use
`gh api --method PATCH repos/<owner>/<repo>/pulls/<numero> -F body=@<arquivo>` (pode exigir
confirmação da policy local).

### 6. CI e Política de PR

Os checks obrigatórios no SHA atual são `Lint, tipos, cobertura, build e navegador` e
`Política de PR`. A política valida título, template, limite de tamanho, ausência de
atribuição e risco mínimo por caminho; o repositório também roda CodeQL e OSV-Scanner.

Em `pull_request`, o workflow sempre roda a validação completa. O atalho que pula
instalação, build, testes e navegador vale apenas para `push` na `main` que altere somente
`docs/` ou arquivos `.md`.

Depois do push, dispare as leituras independentes aplicáveis em background — as duas em
paralelo no risco médio/alto — e acompanhe `gh pr checks` no mesmo momento, corrigindo
falhas conhecidas, conforme o fluxo de execução de `entrega-local`.

### 7. Revisão independente

O agente autor nunca aprova o próprio código. A revisão é feita por subagente independente
com contexto limpo, que recebe o diff, os arquivos relevantes, `REVIEW.md`, o card e as
evidências, sem o histórico de raciocínio de quem implementou. A skill de apoio é
`revisao-pr`.

- **Risco baixo:** uma leitura independente.
- **Risco médio:** duas leituras independentes com focos distintos, como lógica/estado e
  contratos/bordas/segurança.
- **Risco alto:** tudo do médio, com cuidado extra em segurança, dados e compatibilidade.

No risco médio/alto, as duas leituras são disparadas em paralelo logo após o push, com focos
distintos. Cada uma pode revisar o diff enquanto o CI roda, mas o veredito final só sai
depois de conferir os checks reais verdes no SHA revisado.

Também passa por `revisor-editorial` a mudança que toca conteúdo ou página editorial.

Cada achado recebe severidade: `BLOCKER`, `HIGH` e `MEDIUM` bloqueiam o merge; `LOW` não
bloqueia. Problema antigo adjacente que o PR não introduziu recebe `[PRE-EXISTING]` e não
bloqueia o PR atual, podendo virar issue futura.

A rodada 1 revisa 100% do diff; as rodadas 2 e 3 revisam apenas o diff incremental e a
resolução dos pontos anteriores, e as duas leituras incrementais também podem rodar em
paralelo no mesmo SHA. Ao estourar o limite de 3 rodadas, o PR vira
`needs-rethink` ou rascunho, não é mergeado e só pode tentar uma segunda abordagem em
branch limpa. O parecer fica registrado no PR em comentário com marcador estável, referente
ao SHA revisado.

### 8. Merge local

A skill `entrega-local` reúne as pré-condições. O merge só acontece quando todas valem:

- o SHA revisado é o SHA atual do PR;
- `Lint, tipos, cobertura, build e navegador` e `Política de PR` estão verdes;
- a revisão independente aprovou o SHA atual sem achados `BLOCKER`, `HIGH` ou `MEDIUM`
  abertos, e a revisão editorial aprovou quando aplicável;
- não há conversa aberta, conflito com a `main` ou label `hold`;
- a branch está atualizada com a `main` quando o ruleset exigir;
- o checklist binário está 100% `[x]` e o parecer da revisão foi registrado no PR.

Commit novo invalida checks e aprovações do SHA anterior. O merge é feito em squash, a
branch é apagada e a `main` local é atualizada com `git switch main && git pull --ff-only`.
Depois do merge, fecha-se a issue vinculada, quando houver, e reporta-se SHA, checks e
pendências. Branches e worktrees já incorporados são limpos com `limpeza-pos-merge`.

Nunca use `--admin`, bypass de ruleset, push direto na `main` ou force-push em histórico
publicado.

### 9. Publicação e pós-deploy

O merge gera um candidato; nada sobe sozinho para produção. A publicação só acontece por
release `site-*` autorizada pelo responsável, no ambiente `production`; depois do run, o
responsável verifica o site publicado conforme [Runbooks](07-runbooks.md).

Se a CI da `main` ficar vermelha, não há revert automático remoto: identifique o commit e
abra um PR normal de correção ou revert, com causa, evidência e teste de regressão, sem
bypass do ruleset. Para desfazer uma publicação, o rollback do Worker é imediato; se o
problema vier de conteúdo ou build, faça o revert em PR e publique uma nova release
`site-*`.

## Como o caminho muda conforme o pedido

O nível de risco define a profundidade da revisão e as exigências antes do merge. As
exigências completas por nível estão em `entrega-local` e `revisao-pr`; o risco mínimo
combina os caminhos de `scripts/lib/pr-risk.mjs` com o limite de tamanho de
`scripts/pr-policy.mjs`.

| Situação                                                           | O que muda no fluxo                                                                                                                                                                                                                          |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Documentação, teste ou texto fora de arquivo protegido             | `risk:low`: uma revisão independente, `pnpm check`, sem arena.                                                                                                                                                                               |
| Componente, estilo ou `src/lib/**` sem SEO nem layout              | `risk:medium`: verificação empírica do fluxo real, arena e duas leituras independentes.                                                                                                                                                      |
| Página, conteúdo, SEO, layout, configuração de site ou diff grande | `risk:high`: tudo do médio, cuidado extra com segurança e dados e, quando comportamental, feature flag de build ou expand-contract (justificativa explícita só em governança/CI). Mudanças editoriais também passam por `revisor-editorial`. |
| Governança, CI, scripts, configuração de agente ou dependências    | `risk:high`: autorização explícita do responsável para arquivos protegidos; nunca enfraquecer regra de segurança, check obrigatório ou policy de negação sem instrução explícita.                                                            |

Páginas públicas também passam por `pnpm build && pnpm audit:public` e pelos testes
Playwright relevantes. A regra permanente de SEO e descoberta de `AGENTS.md` vale para toda
mudança que afete páginas públicas.

### O que é autônomo e o que precisa de autorização

Dentro do escopo, são autônomos editar, formatar, rodar build e testes, criar commits, fazer
push de branch, abrir e atualizar PR, comentar revisão e fazer o merge após checks verdes e
revisão independente aprovada. Dependem do responsável: deploy em produção, push na `main`,
force-push ou reescrita de histórico publicado, exclusão de trabalho não mergeado, segredo,
admin na organização, mudança fora do escopo, check vermelho ou conflito; a publicação em
produção é liberada por release `site-*` autorizada.

## Exemplo: um pedido do início ao fim

**Exemplo:** no chat, o responsável escreve: "o filtro de busca se perde quando volto de um
resultado; corrige".

1. **Entendimento e reprodução.** O agente vê que a mudança toca `src/lib/search.ts`,
   classifica o caminho como risco médio, cria `fix/busca-preserva-filtro` e reproduz a falha
   com um teste de regressão que falha antes da correção.
2. **Arena e implementação.** Compara três abordagens e registra em `Decisão Técnica (arena)`
   a que preserva o estado na URL sem duplicar o contrato; implementa o diff mínimo e mantém
   o teste. Roda `pnpm test:coverage`, `pnpm build`, `pnpm audit:public` e, se afetar página,
   `pnpm exec playwright test`.
3. **Commit e PR.** Cria o commit `fix(busca): preserva filtro ao voltar de um resultado` e
   abre o PR com template, evidências, revert e label `risk:medium`.
4. **CI, revisão e merge.** Com `Lint, tipos, cobertura, build e navegador` e `Política de
   PR` verdes e revisão independente aprovada (duas leituras por ser risco médio), faz o
   merge em squash, apaga a branch e atualiza a `main`.
5. **Publicação.** O merge é só o candidato: com release `site-*` autorizada, o workflow
   publica e o responsável verifica a URL pública; para desfazer, `wrangler rollback` ou PR
   de revert mais nova release.

## Agentes e skills locais

Agentes: `build` é o principal embutido do OpenCode; `revisor-codigo` e `revisor-editorial`
ficam em `.opencode/agents/`. Skills em `.opencode/skills/` e `.agents/skills/`:
`investigacao-how-why`, `verificacao-empirica`, `arena-solucoes`, `revisao-pr`, `entrega-local`,
`desenvolvimento-site`, `editorial-margem`, `revisao-paginas-publicas`, `decomposicao-backlog`,
`limpeza-pos-merge` e `manutencao-repositorio`; cada arquivo descreve quando carregar e a saída
esperada.

A skill `manutencao-repositorio` concentra a auditoria periódica de branches, worktrees,
alertas de segurança, análise OSV da `main` e dependências. O modo padrão (`audit`) não apaga
branches/worktrees nem escreve no GitHub; o dry-run local pode atualizar refs remotas locais
com `git fetch --prune`. O `apply-safe` aplica a limpeza local já incorporada pelo script
existente e dispara OSV defasado quando não há run em andamento. Branches remotas órfãs são
relatadas para decisão do responsável, sem exclusão remota pela skill; exclusão de branch de
PR fechado sem merge, alteração de configuração protegida e correções de dependência seguem o
fluxo normal de autorização, PR, revisão independente e checks.

## Histórico da fábrica

O código da antiga fábrica (Worker, Durable Objects, sandbox, Discord e automações) foi
removido da `main` em PR dedicado. Em 2026-12-29 os recursos Cloudflare foram excluídos e o
plano Workers Paid foi cancelado. O histórico Git continua disponível para consulta.
