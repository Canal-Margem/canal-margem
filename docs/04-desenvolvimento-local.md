# Desenvolvimento local do site

O Canal Margem desenvolve o site diretamente pela sessão local do OpenCode do responsável.
A fábrica remota está pausada e o código de orquestração foi retirado do fluxo ativo; a
decisão está registrada em [ADR do fim da fábrica](05-adr-fim-da-fabrica.md).

O princípio é simples: **o pedido nasce no chat, o agente investiga e implementa, a
automática verifica, um subagente independente revisa e o responsável autoriza o que vem
depois do merge — a publicação.**

## Fluxo de um pedido

1. **Branch:** criar branch a partir da `main`; nunca commitar direto na `main`.
2. **Fases obrigatórias:** ataque à premissa, investigação `how` + `why`, reprodução
   empírica, arena quando aplicável e implementação com evidências
   ([AGENTS.md](../AGENTS.md)).
3. **Validação local:** rodar os comandos proporcionais ao que mudou, com evidência real.
4. **Push e PR:** por branch, com título em Conventional Commits, corpo no template e uma
   label `risk:*` igual ou maior que o risco mínimo dos caminhos.
5. **CI:** os checks `Lint, tipos, cobertura, build e navegador` e `Política de PR` precisam
   ficar verdes no SHA atual.
6. **Revisão independente:** subagente revisor com contexto limpo revisa o diff contra
   `REVIEW.md` e publica veredito. Mudança editorial também passa pela revisão editorial.
7. **Merge:** depois de checks verdes e revisão aprovada sem achados bloqueantes, o agente
   pode fazer o merge em squash e apagar a branch. Commit novo invalida a revisão anterior.
8. **Release:** o merge gera candidato; a publicação em produção só acontece por release
   `site-*` autorizada, com verificação pós-deploy.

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
- `entrega-local`: pré-condições, risco e merge local após checks + revisão aprovada.
- `desenvolvimento-site`: fluxo local de mudança em UI, SEO, conteúdo ou código.
- `editorial-margem`: tom, fontes, fact-check e SEO de texto editorial.
- `revisao-paginas-publicas`: checklist de páginas públicas.
- `decomposicao-backlog`: transforma pedido vago em issues verificáveis.
- `limpeza-pos-merge`: limpa branches e worktrees locais já mergeados.

## Checks e validação

Comandos principais:

```bash
pnpm check          # lint, formatação, tipos e checagem do Astro
pnpm test:unit      # testes unitários
pnpm test:coverage  # unitários com cobertura
pnpm build          # build estático em dist/
pnpm test:e2e       # build + audit:public + Playwright
pnpm audit:public   # HTML/SEO/links das páginas públicas (após build)
pnpm test           # cobertura + Playwright
```

Matriz mínima por tipo de mudança:

| Mudança                           | Verificação obrigatória                                          |
| --------------------------------- | ---------------------------------------------------------------- |
| Docs, texto, copy                 | `pnpm check`                                                     |
| Página, componente, conteúdo, SEO | `pnpm build && pnpm audit:public` + testes Playwright relevantes |
| Código compartilhado de site      | `pnpm test:coverage`, `pnpm build`, `pnpm audit:public`          |
| Dependências                      | lockfile do pnpm + OSV/CI                                        |

A CI roda ainda CodeQL e OSV. `Política de PR` valida título, template, limite de tamanho,
ausência de atribuição e risco mínimo por caminho (`scripts/lib/pr-risk.mjs`).

## Revisão e merge

- O agente autor nunca aprova o próprio código: a revisão é feita por subagente
  independente, com contexto limpo.
- Severidade: `BLOCKER`, `HIGH` e `MEDIUM` bloqueiam; `LOW` não bloqueia; problema antigo
  adjacente recebe `[PRE-EXISTING]`.
- Máximo de 3 rodadas; rodadas 2 e 3 revisam só o diff incremental.
- O merge é permitido quando o SHA atual tem checks verdes, revisão aprovada, sem conversa
  aberta, sem conflito e sem `hold`.
- Nunca usar `--admin`, bypass de ruleset, push direto na `main` ou force-push em histórico
  publicado.

## Publicação

O site é publicado como Worker com assets estáticos na Cloudflare (`wrangler.jsonc`). O
merge não publica: a publicação ocorre por release `site-*` autorizada, no ambiente
`production`, seguida da verificação pós-deploy. O passo a passo e o rollback estão em
[Runbooks](07-runbooks.md).

## Histórico da fábrica

O código da antiga fábrica (Worker, Durable Objects, sandbox, Discord e automações) foi
removido da `main` em PR dedicado. O Worker remoto foi pausado pelo kill switch e seus
dados foram preservados para eventual decisão futura. O histórico Git continua disponível
para consulta.
