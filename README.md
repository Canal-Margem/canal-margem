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
- **Conceitos**: 44 conceitos e um guia de leitura de índices.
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
pnpm check     # lint, formatação e checagem do Astro
pnpm build     # check + build estático em dist/
pnpm preview   # serve o build local
```

Conteúdo público: temas em `src/content/temas.json`, atualidades em `src/content/atualidades/*.md`, análises em `src/content/analises/*.md`, conceitos em `src/data/concepts.ts`. Para redigir, consulte o [manual de marca](docs/brand/MARGEM_Manual_Marca_Conteudo_Site.md).

## Desenvolvimento local

Se você está chegando agora, comece por [Do pedido à publicação](docs/04-desenvolvimento-local.md):
o guia mostra o caminho completo de um pedido, da conversa inicial ao merge e à release.

O fluxo do projeto roda localmente pelas sessões do OpenCode do responsável. A fábrica
remota foi encerrada, seus recursos Cloudflare excluídos e o código de orquestração removido
da `main` em PR dedicado; a decisão está em [docs/05-adr-fim-da-fabrica.md](docs/05-adr-fim-da-fabrica.md).

Agentes e skills locais ficam em `.opencode/` e `.agents/`. As regras binárias recorrentes
de revisão ficam em [REVIEW.md](REVIEW.md).

## Publicação

O site é publicado como Worker com assets estáticos na Cloudflare (`wrangler.jsonc`; build em `dist/`, Worker `canal-margem`).

O workflow [Testes e publicação](.github/workflows/tests.yml) roda lint, tipos, cobertura, build, auditoria de páginas públicas e testes de navegador. Um push na `main` que altere o site gera candidato a publicação, mas **não vai ao ar sozinho**: a publicação usa o ambiente `production` e só ocorre por release autorizada (`site-*`). Mudanças só em testes, documentação ou CI não publicam.

Secrets necessários no repositório: `CLOUDFLARE_API_TOKEN` (edição de Workers, limitado à conta) e `CLOUDFLARE_ACCOUNT_ID`. Runbooks de deploy, rollback, ruleset e incidente em [docs/07-runbooks.md](docs/07-runbooks.md).

```bash
pnpm build
pnpm exec wrangler deploy   # deploy manual; bloqueado pela policy local
```

## Validação

```bash
pnpm test:unit      # testes unitários
pnpm test:coverage  # unitários com cobertura
pnpm test:e2e       # build + fluxos Playwright
pnpm audit:public   # HTML/SEO/links das páginas públicas (após build)
pnpm test           # cobertura + Playwright
```

Os comandos acima descrevem a cobertura automatizada disponível; não significam que uma execução recente passou.

## SEO e descoberta

SEO é requisito permanente nas páginas públicas: HTML semântico, conteúdo acessível sem JavaScript, títulos/descrições, canonical, metadados sociais, URLs estáveis, redirecionamentos, sitemap e `robots.txt`. Critérios completos em [AGENTS.md](AGENTS.md); checklist de página em [revisao-paginas-publicas](.agents/skills/revisao-paginas-publicas/SKILL.md). O gate `pnpm audit:public` roda após o build e na CI.

## Dependências e segurança

- Dependabot (`.github/dependabot.yml`): PRs semanais agrupados, com cooldown de 7 dias (30 para majors) antes de abrir atualização de versão.
- pnpm (`pnpm-workspace.yaml`): `minimumReleaseAge: 1440` (24h) bloqueia versões recém-publicadas na instalação; exceções só no mesmo commit do bump justificado.
- OSV-Scanner (`.github/workflows/seguranca.yml`): falha em vulnerabilidade conhecida no lockfile.
- CodeQL, secret scanning e actions pinadas por SHA protegem o repositório.

## Contribuir

Veja [CONTRIBUTING.md](CONTRIBUTING.md). Mensagens de commit seguem Conventional Commits em português; commits, push de branch e PR são autônomos dentro do escopo do pedido, e o merge e a release seguem o fluxo local.

## Licença

- Código: [MIT](LICENSE).
- Conteúdo editorial: [CC BY-NC-SA 4.0](LICENSE-CONTENT) (atribuição ao Canal Margem, sem uso comercial).
- Marca, nome, logotipo e identidade visual ficam fora dessas licenças. Materiais de terceiros mantêm a licença de origem.
