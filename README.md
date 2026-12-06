# MARGEM — site editorial

Política, economia e vida cotidiana. Site estático em [Astro](https://astro.build), orientado pelo manual de marca em [docs/brand](docs/brand/).

## Escopo atual

A MARGEM é um projeto editorial do lado da classe trabalhadora. Publica análises com fontes, contexto e conclusões sobre como política e economia distribuem renda, tempo, propriedade e direitos. As pautas atravessam indústria, trabalho, descanso e humanidades sem exigir uma página para cada assunto.

O site tem:

- Home editorial, manifesto, página sobre e canais sociais.
- Seção **Atualidades**, com linha do tempo de decisões e debates recentes.
- Índice de temas e páginas temáticas.
- Índice e páginas de análises.
- Seção **Entenda**, com 11 conceitos e um guia de leitura de índices.
- Busca por atualidades, análises, temas e conceitos, com catálogo navegável sem JavaScript.
- RSS de atualidades e análises, além de páginas estáticas com links rastreáveis.

Os vídeos curtos são publicados nos canais sociais. `src/content/videos/` mantém os slugs e temas usados para redirecionar URLs antigas para páginas editoriais.

## SEO e descoberta por IA

SEO é um requisito permanente para as páginas públicas: conteúdo principal em HTML semântico, acessível sem JavaScript, títulos e descrições adequados, canonical, metadados de compartilhamento, URLs estáveis, redirecionamentos, sitemap e `robots.txt`. Use dados estruturados quando corresponderem ao conteúdo, sem inventar informação.

Os critérios completos estão em [AGENTS.md](AGENTS.md). Antes de concluir mudanças de páginas, confira o HTML gerado, metadados, links internos e sitemap. Validação local não comprova indexação externa.

A revisão de cada tipo de página está documentada na [skill local de páginas públicas](.agents/skills/revisao-paginas-publicas/SKILL.md). O gate `pnpm audit:public`, executado após `pnpm build` e na CI, confere todas as páginas do sitemap.

## Fábrica de software

O projeto usa agentes de IA para planejar, implementar e revisar mudanças. A implementação é local; revisão de PR, aprovação e notificação rodam na Cloudflare, com o Discord como painel. Merge é automático por padrão e só `risk:high` exige aprovação humana. A arquitetura, a política de merge, os checks obrigatórios e os guardrails estão em [docs/04-fabrica-de-software.md](docs/04-fabrica-de-software.md).

## Desenvolvimento

Requer Node.js 22.13+ e a versão de pnpm declarada em `packageManager`.

```bash
pnpm install   # instala dependências e ativa hooks locais (.githooks)
pnpm dev       # http://localhost:4321
pnpm check     # lint, formatação e checagem do Astro
pnpm build     # check + build estático em dist/
pnpm preview   # serve o build local
```

O conteúdo público fica no repositório: temas em `src/content/temas.json`, atualidades em `src/content/atualidades/*.md`, análises em `src/content/analises/*.md`, conceitos em `src/data/concepts.ts`. Para redigir, consulte o [manual de marca](docs/brand/MARGEM_Manual_Marca_Conteudo_Site.md) e os arquivos de conteúdo existentes.

## Publicação

O site é publicado como Worker com assets estáticos na Cloudflare. A configuração fica em `wrangler.jsonc`: o build gera `dist/` e o deploy publica essa pasta no Worker `canal-margem`.

O workflow `Testes e publicação` roda lint, tipos, cobertura, build, auditoria de páginas públicas e testes de navegador. Um push na `main` que altere o site (conteúdo, páginas, estilos, configuração ou dependências) gera o candidato a publicação, mas **não vai ao ar sozinho**: o job de publicação usa o ambiente `production`, que exige aprovação humana. Mudanças apenas em testes, documentação ou CI não publicam. O workflow também pode ser iniciado manualmente pelo GitHub Actions na branch `main`. Configure estes secrets no repositório:

- `CLOUDFLARE_API_TOKEN`: token com permissão de edição de Workers, limitado à conta que hospeda o Worker.
- `CLOUDFLARE_ACCOUNT_ID`: ID da conta Cloudflare que hospeda o Worker.

```bash
pnpm build
pnpm deploy   # deploy manual; requer autenticação Wrangler na conta do Worker
```

O Node.js 24 está declarado em `.nvmrc`. O deploy automático usa a action oficial `cloudflare/wrangler-action` e as credenciais armazenadas nos secrets do GitHub.

## Validação automatizada

```bash
pnpm test:unit      # funções de busca, formatação, títulos e datas
pnpm test:coverage  # testes unitários com relatório de cobertura
pnpm test:e2e       # build e fluxos Playwright
pnpm audit:public   # verifica o HTML gerado, SEO e links das páginas públicas (após build)
pnpm test           # cobertura unitária + fluxos Playwright
```

Os testes descrevem a cobertura automatizada disponível; não significam que uma execução recente passou. A CI está em [`.github/workflows/tests.yml`](.github/workflows/tests.yml). Os testes de navegador usam o Chromium instalado pelo Playwright, e a publicação é pulada quando nenhum arquivo do site mudou.

## Dependências

O Dependabot abre semanalmente PRs agrupados em [`.github/dependabot.yml`](.github/dependabot.yml): Astro, Playwright, ferramentas e GitHub Actions. Atualizações de versão esperam 7 dias após a publicação, e versões maiores ficam em PRs separados. Cada PR passa pela pipeline antes do merge; nada é publicado sem revisão.

Um workflow separado, [`.github/workflows/seguranca.yml`](.github/workflows/seguranca.yml), roda o [OSV-Scanner](https://google.github.io/osv-scanner/) toda segunda-feira e falha quando encontra vulnerabilidade conhecida no lockfile.

A instalação aplica `minimumReleaseAge: 1440` em `pnpm-workspace.yaml`, então versões com menos de 24 horas de vida não entram. Para aplicar um patch de segurança urgente, adicione a versão em `minimumReleaseAgeExclude` no mesmo commit do bump.

## Licença

O código é [MIT](LICENSE). O texto editorial é [CC BY-NC-SA 4.0](LICENSE-CONTENT), com atribuição ao Canal Margem e sem uso comercial. Marca, nome, logotipo e identidade visual ficam fora das duas licenças. Imagens, vídeos e fontes de terceiros mantêm a licença de origem.

## Documentação

Consulte o [índice da documentação](docs/README.md) para a visão editorial, a experiência do site e a arquitetura.
Para contribuir e escrever mensagens de commit, consulte [CONTRIBUTING.md](CONTRIBUTING.md).
