<div align="center">
  <img src="public/favicon.svg" alt="MARGEM" width="96" height="96" />
  <h1>MARGEM</h1>
  <p><strong>Política, economia e vida cotidiana.</strong></p>
  <p>Site editorial estático da MARGEM, do lado da classe trabalhadora. Publica análises com fontes, contexto e conclusões sobre como política e economia distribuem renda, tempo, propriedade e direitos.</p>

  <p>
    <a href="docs/README.md">Documentação por tarefa</a> ·
    <a href="docs/02-product-design.md">Experiência do site</a> ·
    <a href="docs/brand/MARGEM_Manual_Marca_Conteudo_Site.md">Manual de marca</a> ·
    <a href="CONTRIBUTING.md">Contribuir</a>
  </p>

  <p>
    <a href=".github/workflows/tests.yml"><img alt="CI: Testes e publicação" src="https://github.com/Canal-Margem/canal-margem/actions/workflows/tests.yml/badge.svg" /></a>
    <a href="LICENSE"><img alt="Licença do código: MIT" src="https://img.shields.io/badge/c%C3%B3digo-MIT-1f1f1f" /></a>
    <a href="LICENSE-CONTENT"><img alt="Licença do conteúdo: CC BY-NC-SA 4.0" src="https://img.shields.io/badge/conte%C3%BAdo-CC%20BY--NC--SA%204.0-1f1f1f" /></a>
    <img alt="Node &gt;=22.23.4" src="https://img.shields.io/badge/node-%3E%3D22.23.4-1f1f1f" />
    <img alt="pnpm 11.22.0" src="https://img.shields.io/badge/pnpm-11.22.0-1f1f1f" />
  </p>
</div>

---

## O que tem no site

- **Home editorial**, manifesto, sobre e canais sociais.
- **Atualidades**: linha do tempo de decisões e debates recentes, com fontes e contexto.
- **Temas**: pautas e textos publicados em cada uma.
- **Análises**: textos de aprofundamento com autoria, data e fontes.
- **Entenda**: 12 conceitos e um guia de leitura de índices.
- **Busca** por atualidades, análises, temas e conceitos, com catálogo navegável sem JavaScript.
- **RSS** de atualidades e análises, além de páginas estáticas com links rastreáveis.

Os vídeos curtos são publicados nos canais sociais. `src/content/videos/` mantém slugs/temas usados para redirecionar URLs antigas para páginas editoriais.

## Comece pelo índice

Para economizar contexto, use o [índice de documentação por tarefa](docs/README.md): ele aponta o documento certo para conteúdo, página pública, código, PR, CI/deploy ou setup.

## Quick start

Requer Node.js **>= 22.23.4** (`.nvmrc` fixa 24 para desenvolvimento/CI) e pnpm **11.22.0** (`packageManager`).

```bash
pnpm install   # instala dependências e ativa hooks locais (.githooks)
pnpm dev       # http://localhost:4321
pnpm check     # lint, formatação, HTML/Mermaid em Markdown e checagem do Astro
pnpm build     # check + build estático em dist/
pnpm preview   # serve o build local
```

Conteúdo público: temas em `src/content/temas.json`, atualidades em `src/content/atualidades/*.md`, análises em `src/content/analises/*.md`, conceitos em `src/data/concepts.ts`. Para redigir, consulte o [manual de marca](docs/brand/MARGEM_Manual_Marca_Conteudo_Site.md).

## Publicação

O site é publicado como Worker com assets estáticos na Cloudflare (`wrangler.jsonc`; build em `dist/`, Worker `canal-margem`).

O workflow [Testes e publicação](.github/workflows/tests.yml) roda lint, tipos, cobertura, build, auditoria de páginas públicas e testes de navegador. Um push na `main` que altere o site gera candidato a publicação, mas **não vai ao ar sozinho**: a publicação usa o ambiente `production` e só ocorre por release autorizada (`site-*`). Mudanças só em testes, documentação ou CI não publicam.

Secrets necessários no repositório: `CLOUDFLARE_API_TOKEN` (edição de Workers, limitado à conta) e `CLOUDFLARE_ACCOUNT_ID`.

```bash
pnpm build
pnpm deploy   # deploy manual; requer autenticação Wrangler
```

## Validação

```bash
pnpm test:unit      # testes unitários
pnpm test:coverage  # unitários com cobertura
pnpm test:e2e       # build + fluxos Playwright
pnpm audit:public   # HTML/SEO/links das páginas públicas (após build)
pnpm test           # cobertura + Playwright
pnpm check:mermaid  # valida blocos Mermaid em Markdown com o parser oficial
```

Os comandos acima descrevem a cobertura automatizada disponível; não significam que uma execução recente passou.

## SEO e descoberta

SEO é requisito permanente nas páginas públicas: HTML semântico, conteúdo acessível sem JavaScript, títulos/descrições, canonical, metadados sociais, URLs estáveis, redirecionamentos, sitemap e `robots.txt`. Critérios completos em [AGENTS.md](AGENTS.md); checklist de página em [revisao-paginas-publicas](.agents/skills/revisao-paginas-publicas/SKILL.md). O gate `pnpm audit:public` roda após o build e na CI.

## Fábrica de software

Agentes na Cloudflare conduzem o ciclo: triagem, backlog, planejamento, implementação em sandbox, revisão independente, QA e entrega. A revisão humana sai do fluxo normal e fica para direção de produto e exceções; o deploy em produção continua no gate da release e o merge segue a política de risco. Detalhes: [docs/04-fabrica-de-software.md](docs/04-fabrica-de-software.md), [playbook operacional](docs/08-playbook-operacional.md) e [plano da fábrica autônoma](docs/05-plano-fabrica-autonoma.md).

### Fluxo ponta a ponta

```mermaid
flowchart TD
  A["Demanda / card / issue / prompt"] --> B["Fase 0: ataque à premissa"]
  B --> C["Fase 1: investigação how + why<br/>código real + git log / blame"]
  C --> D["Fase 2: reprodução empírica<br/>bug antes/depois; feature E2E"]
  D --> E{"Risco médio/alto<br/>ou bug complexo?"}
  E -- Sim --> F["Fase 3: Arena<br/>3 abordagens; registrar escolhida e descartadas"]
  E -- Não --> G["Fase 4: Implementador no sandbox<br/>diff atômico + validação"]
  F --> G
  G --> H["Abre PR com template completo<br/>evidências, rollback, checklist 8x SIM"]
  H --> I["CI: lint, tipos, cobertura, build,<br/>audit:public, E2E, factory:test, OSV/CodeQL"]
  I --> J["agent/review independente<br/>contexto limpo + REVIEW.md"]
  J --> K{"Risco"}
  K -- Baixo --> L["1 revisor"]
  K -- Médio --> M["2 revisores<br/>lógica + contratos"]
  K -- Alto --> N["2 revisores + consenso cruzado<br/>DeepSeek V4.1 Flash 1214 + Muse Ember 1.1"]
  L --> O{"Achado BLOCKER/HIGH/MEDIUM?"}
  M --> O
  N --> O
  O -- Sim --> P["Correção em até 3 rodadas<br/>rodada 2+ só diff incremental"]
  P --> J
  O -- Não --> Q{"Conteúdo editorial?"}
  Q -- Sim --> R["agent/editorial<br/>fontes, tom, SEO, limites"]
  Q -- Não --> S["Gestor de Entrega"]
  R --> S
  S --> T["Calcula risco pelos arquivos<br/>label só sobe + freio 2 reverts/24h por módulo"]
  T --> U{"Checks verdes, revisão verde,<br/>sem hold, sem conflito, SHA atual?"}
  U -- Não --> V["Bloqueia / aguarda / publica gate failure"]
  U -- Sim --> W["Publica gate agent/delivery<br/>e habilita auto-merge SQUASH"]
  W --> X["Merge na main"]
```

### Revisão, rodadas e consenso

```mermaid
flowchart LR
  subgraph R1[Rodada 1]
    A1["100% do diff"]
  end
  subgraph R2[Rodada 2]
    A2["Só diff incremental +<br/>resolução dos pontos anteriores"]
  end
  subgraph R3[Rodada 3]
    A3["Só diff incremental"]
  end
  R1 --> R2 --> R3
  R3 -->|Ainda há bloqueio| R4["PR vira needs-rethink/rascunho<br/>não mergeia"]
```

### Pós-merge e produção

```mermaid
flowchart TD
  M["Merge squash na main"] --> CI["CI roda em push main"]
  CI --> OK{"Passou?"}
  OK -- Sim --> REL["Fim: candidato verde<br/>produção continua aguardando release"]
  OK -- Não --> WR["workflow_run com falha na main"]
  WR --> RP["Criar PR de revert exato<br/>branch revert-SHA pelo GitHub App"]
  RP --> RV["Normal: revisão + checks + entrega<br/>sem bypass do ruleset"]
  RV --> AUD["Registra revert no D1<br/>por módulo"]
  AUD --> BR{"2+ reverts no módulo<br/>em 24h?"}
  BR -- Sim --> HI["Habilita risco alto<br/>no módulo até virar regra no REVIEW.md + teste"]
  BR -- Não --> FIM["Fim"]
  REL --> GATE{"Release autorizada<br/>site-* ou fabrica-*"}
  GATE -- Sim --> DEPLOY["Deploy Cloudflare"]
  DEPLOY --> VER["/health e /verificacao"]
```

### Matriz de risco que decide o caminho

```mermaid
flowchart TD
  P["PR aberto"] --> C["Classificador por caminhos do diff"]
  C --> LOW["Baixo<br/>docs, testes, copy, isolado"]
  C --> MED["Médio<br/>componentes, lib sem SEO/layout"]
  C --> HIGH["Alto<br/>CI, scripts, factory, governança,<br/>SEO/layout, conteúdo, auth, deps, diff grande"]
  LOW --> L1["1 revisor + CI + gate"]
  MED --> L2["2 revisores + verificação empírica<br/>+ arena se complexo + rollback"]
  HIGH --> L3["Consenso cruzado + flag/expand-contract<br/>ou justificativa em governança/CI<br/>+ smoke pós-merge"]
  L1 --> M["Auto-merge"]
  L2 --> M
  L3 --> M
```

## Dependências e segurança

- Dependabot (`.github/dependabot.yml`): PRs semanais agrupados, com cooldown de 7 dias (30 para majors) antes de abrir atualização de versão.
- pnpm (`pnpm-workspace.yaml`): `minimumReleaseAge: 1440` (24h) bloqueia versões recém-publicadas na instalação; exceções só no mesmo commit do bump justificado.
- OSV-Scanner (`.github/workflows/seguranca.yml`): falha em vulnerabilidade conhecida no lockfile.
- Segurança do repo (CodeQL, secret scanning, actions pinadas por SHA): ver [Fábrica de software](docs/04-fabrica-de-software.md#segurança-do-repositório).

## Contribuir

Veja [CONTRIBUTING.md](CONTRIBUTING.md). Mensagens de commit seguem Conventional Commits em português; commits, push de branch e PR são autônomos dentro do escopo do card, e o merge segue a política de risco.

## Licença

- Código: [MIT](LICENSE).
- Conteúdo editorial: [CC BY-NC-SA 4.0](LICENSE-CONTENT) (atribuição ao Canal Margem, sem uso comercial).
- Marca, nome, logotipo e identidade visual ficam fora dessas licenças. Materiais de terceiros mantêm a licença de origem.
