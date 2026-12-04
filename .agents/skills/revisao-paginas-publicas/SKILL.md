---

name: revisao-paginas-publicas
description: Revisar páginas públicas do Canal Margem quanto a conteúdo, referências, links internos, SEO, acessibilidade e design system.
---

# Revisão de páginas públicas da MARGEM

Use esta skill sempre que criar ou alterar uma página, conteúdo, layout, navegação, metadados, estrutura de URLs ou estilos destinados ao público. As regras obrigatórias de SEO e descoberta estão em `AGENTS.md`; preserve-as em qualquer refatoração.

## 1. Identifique o tipo de página e a rota ativa

- Confira as rotas públicas no sitemap gerado e as rotas legadas em `src/data/legacy-routes.ts` e `astro.config.mjs`. Um redirect não é uma página editorial ativa.
- Identifique se a entrega é um artigo de análise/atualidade, conceito de Entenda, índice, página temática, institucional ou utilitária. Não force referências externas em navegação, manifesto, busca ou páginas utilitárias quando elas não ajudam o leitor.
- Para rotas novas, preserve URLs estáveis. Se uma rota publicada precisar mudar, mantenha um redirecionamento permanente e atualize os links internos.

## 2. Artigos de análise e atualidade

- Escreva para leitores sem formação técnica avançada: explique termos na primeira ocorrência, desenvolva uma ideia por parágrafo, contextualize números e diferencie dado, interpretação e conclusão.
- Traga no corpo as informações necessárias para entender a pauta sem abrir outros sites. Identifique período, universo, unidade e limites dos dados quando forem relevantes.
- Inclua pelo menos duas fontes externas com URL, escolhidas por sustentarem as afirmações. Prefira a fonte primária responsável pelo dado, lei, decisão ou documento; complemente com pesquisa independente quando isso ajudar a contextualizar ou confrontar uma interpretação.
- Inclua pelo menos dois links internos contextuais no corpo, levando a análises, conceitos ou temas que aprofundem afirmações específicas. Evite listas artificiais de links e rótulos genéricos como “clique aqui”.
- Registre autoria, data de publicação e atualização quando houver mudança substantiva. Para fatos voláteis, confira a situação e a data antes de publicar.
- Preserve `Article` JSON-LD, datas, imagem social, título, descrição e canonical da rota. Não invente revisão, atualização, autoria ou dado estruturado.

## 3. Conceitos de Entenda

- Use `src/data/concepts.ts` como fonte editorial dos verbetes e `src/pages/entenda/[slug].astro` como template. Todo conceito deve explicar definição, relevância, interpretação, exemplo, limites e o que acompanhar.
- Mantenha ao menos duas fontes externas confiáveis e específicas ao conceito. Prefira páginas metodológicas ou estatísticas das instituições responsáveis; indique claramente o que a fonte sustenta.
- Relacione o verbete com pelo menos duas análises internas específicas e com conceitos próximos quando isso ajudar a leitura. Os links devem permanecer no HTML sem JavaScript.
- Diferencie taxa-meta e taxa observada, valores correntes e reais, períodos, universos e outros pares que possam confundir o leitor. Não apresente uma média como resultado individual.
- Preserve autoria/revisão e a data ISO da revisão editorial. A data da revisão do texto não deve ser apresentada como data de atualização das séries.
- Mantenha `DefinedTerm` e `BreadcrumbList` em JSON-LD compatível com o conteúdo.

## 4. Índices, temas e páginas institucionais

- Explique com clareza o propósito da página e conduza a páginas filhas por links descritivos e rastreáveis.
- Use fontes externas somente quando sustentarem uma explicação ou dado apresentado. Em páginas de listagem, priorize ligações internas úteis aos artigos, conceitos e temas.
- Mantenha hierarquia de títulos coerente, conteúdo principal em HTML semântico e útil sem JavaScript, descrição única, canonical, metadados sociais e dados estruturados apenas quando aplicáveis.

## 5. Design system e acessibilidade

- Consulte o [manual de marca e conteúdo](../../../docs/brand/MARGEM_Manual_Marca_Conteudo_Site.md), `docs/02-product-design.md`, `src/styles/base.css` e os componentes existentes antes de criar padrões novos.
- Reutilize tokens (`--space-*`, cores, tipografia, medidas e regras) e componentes compartilhados. Não replique valores visuais isolados se houver token equivalente.
- Use `--leading-display` em títulos e subtítulos com Bebas Neue, especialmente nos que podem quebrar linha. Não reduza a entrelinha para comprimir títulos: acentos e tils em caixa alta precisam de espaço vertical para não invadir a linha vizinha.
- Preserve contraste, foco visível, navegação por teclado, links com nome compreensível, alvos de toque adequados, texto alternativo informativo e layout sem overflow em telas estreitas.
- Confira ritmo e respiro entre título, abertura, autoria, mídia e blocos. Não compacte parágrafos nem use tipografia de display em texto corrido.
- Prefira HTML nativo e acessível; não dependa de JavaScript para texto, fontes, links internos ou navegação essencial.

## 6. Verificação obrigatória

Depois de editar, rode:

```bash
pnpm build
pnpm audit:public
pnpm exec playwright test
```

O gate `audit:public` percorre as URLs publicadas no sitemap e a página 404, conferindo HTML gerado, title, description, canonical, Open Graph, `noindex`, um `main` e um `h1`, imagens com `alt`, destinos internos e JSON-LD válido. Para artigos, exige duas fontes externas e dois links internos no corpo; para conceitos, exige duas fontes, duas análises relacionadas e a seção “O que acompanhar?”. A CI executa o mesmo gate após o build.

Além do gate, confira no navegador as páginas afetadas em desktop e celular, sem JavaScript quando o conteúdo for editorial, e rode as verificações de acessibilidade existentes. `tests/typography.spec.ts` percorre as URLs do sitemap nos dois tamanhos e sinaliza títulos Bebas Neue com linhas muito próximas. Revise também `robots.txt`, sitemap, redirecionamentos e URLs canônicas quando a mudança alterar rotas ou descoberta. Inspecione a saída real em `dist/`; passar no build não prova que fontes, dados e referências estão corretos.

Informe no resultado quais rotas e verificações foram cobertas. A validação local comprova apenas o HTML gerado localmente; indexação e rastreamento externos dependem da publicação e dos motores de busca.
