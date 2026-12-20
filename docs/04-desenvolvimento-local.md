# Do pedido à publicação

Guia do fluxo local de desenvolvimento do Canal Margem. Ele descreve o caminho completo de
um pedido — da conversa inicial até a publicação em produção — e aponta onde consultar as
regras detalhadas.

O desenvolvimento acontece na sessão local do OpenCode do responsável. A fábrica remota
está pausada e o código de orquestração foi retirado da `main`; a decisão está registrada
em [ADR do fim da fábrica](05-adr-fim-da-fabrica.md).

Em uma frase: **o pedido nasce no chat, o agente investiga e implementa, a automação e um
revisor independente verificam, e o responsável autoriza o que vem depois do merge — a
publicação.**

## Quem faz o quê

| Papel                | Composição                                                                                       | Responsabilidade principal                                                                                        |
| -------------------- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| Responsável          | Pessoa que abre o pedido e aprova exceções                                                       | Define prioridade e escopo; autoriza publicação, operações de risco e mudanças fora do escopo.                    |
| Agente implementador | Sessão principal (`build`) guiada por `AGENTS.md`                                                | Investiga, implementa, valida, abre o PR e faz o merge quando os gates estão verdes. Nunca aprova o próprio diff. |
| Subagente revisor    | `revisor-codigo` e, quando houver conteúdo editorial, `revisor-editorial`; ambos somente leitura | Revisa com contexto limpo, postura adversarial e veredito preso ao SHA.                                           |
| CI e ruleset         | GitHub Actions e `.github/rulesets/main.json`                                                    | Rodam os checks obrigatórios e a `Política de PR`; bloqueiam merge sem verificações verdes.                       |
| Publicação           | Workflow de release e Cloudflare                                                                 | Publica somente depois de release `site-*` autorizada no ambiente `production`.                                   |

## Mapa do processo

| #   | Etapa                  | Quem conduz            | Artefato ou saída                                                                                                     |
| --- | ---------------------- | ---------------------- | --------------------------------------------------------------------------------------------------------------------- |
| 1   | Pedido                 | Responsável            | Pedido no chat ou issue com o resultado esperado.                                                                     |
| 2   | Escopo e risco inicial | Agente                 | Entendimento do pedido, áreas afetadas e risco preliminar; issues propostas quando o pedido é vago.                   |
| 3   | Branch                 | Agente                 | Branch criada a partir da `main`.                                                                                     |
| 4   | Fases 0 a 3            | Agente                 | Premissas atacadas, causa raiz (`how` e `why`), reprodução do problema e, quando aplicável, comparação de abordagens. |
| 5   | Implementação (Fase 4) | Agente                 | Diff atômico, teste ou guarda de regressão e evidência antes/depois.                                                  |
| 6   | Validação local        | Agente                 | Comandos executados e saída real compatível com o tipo de mudança.                                                    |
| 7   | Commit, push e PR      | Agente                 | Commit em Conventional Commits, PR no template, label `risk:*` e descrição com evidências.                            |
| 8   | CI                     | GitHub Actions         | Checks obrigatórios e `Política de PR` verdes no SHA atual.                                                           |
| 9   | Revisão independente   | Subagente revisor      | Parecer no PR, referente ao SHA revisado, sem achados `BLOCKER`/`HIGH`/`MEDIUM` abertos.                              |
| 10  | Merge                  | Agente                 | Merge em squash na `main` depois de todos os gates, branch apagada e `main` local atualizada.                         |
| 11  | Publicação             | Responsável e workflow | Release `site-*` autorizada, deploy em produção e verificação pós-deploy.                                             |

## Passo a passo

### 1. Pedido e escopo

Um pedido pode chegar como correção, melhoria, pauta editorial ou ideia ainda vaga. Quando
o pedido é vago ou grande demais para um PR, o agente usa a skill `decomposicao-backlog`
para propor issues pequenas com critérios de aceite verificáveis, área, risco, dependências
e fora de escopo. Nada é criado no GitHub antes da aprovação do responsável.

Pedido claro entra direto no ciclo de implementação, sem issue obrigatória. O agente
registra o escopo do PR, os arquivos esperados e a mensagem de commit antes de começar.

### 2. Branch

A branch nasce da `main`; commit direto na `main` não é permitido. O histórico publicado
também não é reescrito com force-push.

### 3. Investigação, reprodução e decisão técnica (Fases 0 a 3)

O protocolo operacional de `AGENTS.md` vale para qualquer demanda:

1. **Fase 0 — ataque à premissa:** listar as suposições do pedido e confrontá-las com o
   código real para atacar a causa, não o sintoma.
2. **Fase 1 — investigação `how` + `why`:** rastrear o caminho real de execução e consultar
   `git log` e `git blame` do trecho para entender por que o código existe e quais
   garantias históricas precisam continuar valendo.
3. **Fase 2 — reprodução empírica:** em bug, reproduzir a falha antes da correção; em
   feature, definir o fluxo real, o sucesso e os casos de borda, com verificação reutilizável.
4. **Fase 3 — arena (condicional):** em bug não trivial, problema de performance ou mudança
   de risco médio/alto, comparar três abordagens diferentes e registrar no PR a escolhida e
   as descartadas.

As skills `investigacao-how-why`, `verificacao-empirica` e `arena-solucoes` detalham cada
fase.

### 4. Implementação (Fase 4)

O diff fica atômico e limitado ao pedido. Mudanças independentes viram PRs separados. A
skill `desenvolvimento-site` orienta mudanças no site; a skill `revisao-paginas-publicas`
é obrigatória antes de alterar rota, layout, conteúdo, navegação, referências ou estilos de
páginas públicas. Texto editorial segue `editorial-margem` e a regra permanente de SEO e
descoberta de `AGENTS.md`.

Toda falha corrigida deve ter causa identificada e uma guarda determinística que impeça a
recorrência, quando viável: teste, check, gate, validação ou regra em `REVIEW.md`. Se a
guarda não for viável, o PR registra o motivo e o risco residual.

### 5. Validação local

Rodar os comandos proporcionais ao que mudou e registrar comando e saída reais no PR. Nunca
declarar um check verde sem tê-lo executado. Em bug, o teste de regressão deve falhar sem a
correção.

```bash
pnpm check          # lint, formatação, HTML em Markdown e checagem do Astro
pnpm test:unit      # testes unitários
pnpm test:coverage  # unitários com cobertura
pnpm build          # build estático em dist/
pnpm test:e2e       # build + audit:public + Playwright
pnpm audit:public   # HTML/SEO/links das páginas públicas (após build)
pnpm test           # cobertura + Playwright
```

| Mudança                           | Verificação obrigatória                                          |
| --------------------------------- | ---------------------------------------------------------------- |
| Docs, texto, copy                 | `pnpm check`                                                     |
| Página, componente, conteúdo, SEO | `pnpm build && pnpm audit:public` + testes Playwright relevantes |
| Código compartilhado de site      | `pnpm test:coverage`, `pnpm build`, `pnpm audit:public`          |
| Dependências                      | lockfile do pnpm + OSV/CI                                        |

### 6. Commit, push e PR

Os commits seguem Conventional Commits em português, conforme `CONTRIBUTING.md`, e não
levam linha de atribuição a ferramenta, agente ou modelo.

O PR usa o template de `.github/pull_request_template.md`, com:

- resumo executivo, causa raiz e contexto histórico (`how` e `why`);
- decisão técnica da arena, quando aplicável;
- evidências empíricas com comando e resultado antes/depois;
- plano de rollback com comando de revert e impacto em estado ou dados;
- checklist binário de oito itens `SIM`;
- label `risk:*` igual ou maior que o risco mínimo calculado pelos caminhos do diff.

O risco mínimo vem de `scripts/lib/pr-risk.mjs`. A label pode subir o nível, nunca descer, e
caminho não reconhecido é tratado como risco alto. O checklist binário precisa estar 100%
`[x]` antes do merge; na abertura do PR, os itens que dependem da revisão independente podem
ficar desmarcados até o fechamento.

### 7. CI e Política de PR

Os checks obrigatórios no SHA atual são `Lint, tipos, cobertura, build e navegador` e
`Política de PR`. A política valida título, template, limite de tamanho, ausência de
atribuição e risco mínimo por caminho. O repositório também roda CodeQL e OSV-Scanner.

Mudanças que alteram apenas `docs/` ou arquivos `.md` pulam os passos pesados do workflow
— instalação, build, testes e navegador. Nesses casos, a validação local com `pnpm check` é
a prova do diff.

### 8. Revisão independente

O agente autor nunca aprova o próprio código. A revisão é feita por subagente independente
com contexto limpo, que recebe o diff, os arquivos relevantes, `REVIEW.md`, o card e as
evidências, sem o histórico de raciocínio de quem implementou. A skill de apoio é
`revisao-pr`.

- **Risco baixo:** uma leitura independente.
- **Risco médio:** duas leituras independentes com focos distintos, como lógica/estado e
  contratos/bordas/segurança.
- **Risco alto:** tudo do médio, com cuidado extra em segurança, dados e compatibilidade.

Também passa por `revisor-editorial` a mudança que toca conteúdo ou página editorial.

Cada achado recebe severidade: `BLOCKER`, `HIGH` e `MEDIUM` bloqueiam o merge; `LOW` não
bloqueia. Problema antigo adjacente que o PR não introduziu recebe `[PRE-EXISTING]` e não
bloqueia o PR atual, podendo virar issue futura.

A rodada 1 revisa 100% do diff. As rodadas 2 e 3 revisam apenas o diff incremental e a
resolução dos pontos anteriores. O limite é de 3 rodadas; ao estourar, o PR vira
`needs-rethink` ou rascunho, não é mergeado e só pode tentar uma segunda abordagem em
branch limpa. O parecer fica registrado no PR em comentário com marcador estável, referente
ao SHA revisado.

### 9. Merge local

A skill `entrega-local` reúne as pré-condições. O merge só acontece quando todas valem:

- o SHA revisado é o SHA atual do PR;
- `Lint, tipos, cobertura, build e navegador` e `Política de PR` estão verdes;
- a revisão independente aprovou o SHA atual sem achados `BLOCKER`, `HIGH` ou `MEDIUM`
  abertos, e a revisão editorial aprovou quando aplicável;
- não há conversa aberta, conflito com a `main` ou label `hold`;
- o checklist binário está 100% `[x]` e o parecer da revisão foi registrado no PR.

Commit novo invalida checks e aprovações do SHA anterior. O merge é feito em squash, a
branch é apagada e a `main` local é atualizada com `git switch main && git pull --ff-only`.
Depois do merge, fecha-se a issue vinculada, quando houver, e reporta-se SHA, checks e
pendências. Branches e worktrees já incorporados são limpos com `limpeza-pos-merge`.

Nunca use `--admin`, bypass de ruleset, push direto na `main` ou force-push em histórico
publicado.

### 10. Publicação e pós-deploy

O merge gera um candidato; nada sobe sozinho para produção. A publicação só acontece por
release `site-*` autorizada pelo responsável, no ambiente `production`, seguida da
verificação do site publicado. Os comandos e o passo a passo estão em
[Runbooks](07-runbooks.md).

Se a CI da `main` ficar vermelha, não há revert automático remoto: identifique o commit e
abra um PR normal de correção ou revert, com causa, evidência e teste de regressão, sem
bypass do ruleset. Para desfazer uma publicação, o rollback do Worker é imediato; se o
problema vier de conteúdo ou build, faça o revert em PR e publique uma nova release
`site-*`.

## Como o caminho muda conforme o pedido

O nível de risco define a profundidade da revisão e as exigências antes do merge. As
exigências completas por nível estão em `entrega-local` e `revisao-pr`; o cálculo por
caminhos está em `scripts/lib/pr-risk.mjs`.

| Situação                                                           | O que muda no fluxo                                                                                                                                                                              |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Documentação, teste ou texto fora de arquivo protegido             | `risk:low`: uma revisão independente, `pnpm check`, sem arena.                                                                                                                                   |
| Componente, estilo ou `src/lib/**` sem SEO nem layout              | `risk:medium`: verificação empírica do fluxo real, arena e duas leituras independentes.                                                                                                          |
| Página, conteúdo, SEO, layout, configuração de site ou diff grande | `risk:high`: tudo do médio, cuidado extra com segurança e dados, e justificativa ou feature flag quando a mudança for comportamental. Mudanças editoriais também passam por `revisor-editorial`. |
| Governança, CI, scripts, configuração de agente ou dependências    | `risk:high`: autorização explícita do responsável para arquivos protegidos; nunca enfraquecer regra de segurança, check obrigatório ou policy de negação sem instrução explícita.                |

Páginas públicas também passam por `pnpm build && pnpm audit:public` e pelos testes
Playwright relevantes. A regra permanente de SEO e descoberta de `AGENTS.md` vale para toda
mudança que afete páginas públicas.

### O que é autônomo e o que precisa de autorização

Dentro do escopo do pedido, são autônomos: editar, formatar, rodar build e testes, criar
commits, fazer push de branch, abrir e atualizar PR, comentar revisão e fazer o merge depois
de checks verdes e revisão independente aprovada.

Dependem de autorização do responsável: deploy em produção, push na `main`, force-push ou
reescrita de histórico publicado, exclusão de trabalho não mergeado, acesso a segredo, ação
de admin na organização, mudança fora do escopo, check vermelho ou conflito. A publicação
em produção é liberada por uma release `site-*` autorizada.

## Exemplo: um pedido do início ao fim

**Exemplo:** no chat, o responsável escreve: "o filtro de busca se perde quando volto de um
resultado; corrige".

1. **Entendimento e branch.** O agente identifica que a mudança toca `src/lib/search.ts`,
   classifica o caminho como risco médio e cria `fix/busca-preserva-filtro` a partir da
   `main`.
2. **Investigação e reprodução.** Confere no código e no histórico Git como o filtro é lido
   da URL, cria um teste de regressão que falha antes da correção e registra comando e
   saída.
3. **Arena e implementação.** Como o risco é médio, compara três abordagens, escolhe a que
   preserva o estado na URL sem duplicar o contrato e registra a escolha e as descartadas na
   seção `Decisão Técnica (arena)` do PR. Implementa o diff mínimo e mantém o teste de
   regressão.
4. **Validação local.** Roda `pnpm test:coverage`, `pnpm build` e `pnpm audit:public`; se o
   fluxo de página for afetado, roda também `pnpm exec playwright test`. Compara a saída
   antes e depois.
5. **Commit e PR.** Cria o commit `fix(busca): preserva filtro ao voltar de um resultado` e
   abre o PR com o template, evidências, plano de revert e a label `risk:medium`.
6. **CI e revisão.** Espera `Lint, tipos, cobertura, build e navegador` e `Política de PR`
   verdes. Pede revisão independente ao `revisor-codigo`; com risco médio, são duas leituras
   independentes com focos distintos. O parecer fica no PR referente ao SHA atual.
7. **Merge.** Com checks verdes, revisão aprovada sem achados bloqueantes, checklist 100%
   `[x]`, sem conflito e sem `hold`, faz o merge em squash, apaga a branch e atualiza a
   `main` local.
8. **Publicação.** O merge é só o candidato. Quando o responsável autoriza a publicação,
   cria a release `site-*`; o workflow publica e verifica o site. Se precisar desfazer, segue
   o runbook de rollback: `wrangler rollback` ou PR de revert mais nova release.

## Termos usados neste guia

| Termo            | Significado no fluxo                                                                                      |
| ---------------- | --------------------------------------------------------------------------------------------------------- |
| `how` e `why`    | Caminho real de execução no código e história Git que explica as decisões do trecho.                      |
| Fases 0 a 4      | Protocolo operacional obrigatório: premissa, investigação, reprodução, arena condicional e implementação. |
| Arena            | Comparação de três abordagens para registrar a escolhida e as descartadas no PR.                          |
| Contexto limpo   | Revisão independente que recebe diff, arquivos, regras, card e evidências, sem o raciocínio do autor.     |
| SHA revisado     | Commit exato ao qual o parecer da revisão se refere; commit novo invalida a revisão anterior.             |
| `[PRE-EXISTING]` | Bug antigo adjacente que o PR não introduziu e que não bloqueia o merge atual.                            |
| Candidato        | Estado já mergeado na `main` que pode gerar publicação, mas ainda não foi publicado.                      |
| Release `site-*` | Release autorizada que dispara a publicação em produção e a verificação do site.                          |

## Agentes e skills locais

Os agentes locais ficam em `.opencode/agents/` e as skills em `.opencode/skills/` e
`.agents/skills/`. Agentes:

- `build` (principal embutido): executa o pedido direto na sessão, guiado por `AGENTS.md`.
- `revisor-codigo` (subagente, somente leitura): revisão adversarial com contexto limpo.
- `revisor-editorial` (subagente, somente leitura): tom, fontes, fact-check e páginas
  públicas, com acesso a `webfetch`.

Principais skills operacionais:

- `investigacao-how-why`: causa raiz no código e história Git antes de mudar.
- `verificacao-empirica`: reprodução e prova do fluxo real.
- `arena-solucoes`: comparação de três abordagens em risco médio/alto.
- `revisao-pr`: rubrica adversarial e protocolo de rodadas.
- `entrega-local`: pré-condições, risco e merge local após checks e revisão aprovada.
- `desenvolvimento-site`: fluxo local de mudança em UI, SEO, conteúdo ou código.
- `editorial-margem`: tom, fontes, fact-check e SEO de texto editorial.
- `revisao-paginas-publicas`: checklist de páginas públicas.
- `decomposicao-backlog`: transforma pedido vago em issues verificáveis.
- `limpeza-pos-merge`: limpa branches e worktrees locais já mergeados.

## Histórico da fábrica

O código da antiga fábrica (Worker, Durable Objects, sandbox, Discord e automações) foi
removido da `main` em PR dedicado. O Worker remoto foi pausado pelo kill switch e seus
dados foram preservados para eventual decisão futura. O histórico Git continua disponível
para consulta.
