# Revisão dos temas e nomenclatura de “Entenda”

- **Data:** 2026-12-22.
- **Card:** #35.
- **Insumos:** [visão editorial](01-project-vision.md), [experiência do site](02-product-design.md), [ADR de arquitetura editorial](06-arquitetura-editorial.md), [guia de uniformidade](08-guia-editorial.md), [auditoria de lacunas](09-auditoria-lacunas.md), [manual de marca](brand/MARGEM_Manual_Marca_Conteudo_Site.md), `src/content/temas.json` e o acervo de análises e atualidades.
- **Decisão:** manter os 7 temas e seus slugs; renomear a seção visível **Entenda** para **Conceitos**, migrando a rota `/entenda` para `/conceitos` em card próprio com redirecionamentos 301.

## Revisão dos 7 temas

Os nomes atuais foram mantidos porque cada tema responde a uma pergunta editorial própria e tem escopo reconhecível pelo leitor. O quadro registra a justificativa e a fronteira para evitar sobreposição.

| Tema                  | Nome e slug                                     | Pergunta e escopo justificados                                                                                                         | Sobreposição e limite                                                                                            |
| --------------------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Trabalho              | Trabalho (`trabalho`)                           | Quem controla o trabalho e recebe seus resultados? Reúne jornada, salários, informalidade, organização coletiva e disputa pelo tempo.  | “Tecnologia e trabalho” é recorte de plataformas; “Trabalho” permanece o guarda-chuva das relações de trabalho.  |
| Custo de vida         | Custo de vida (`custo-de-vida`)                 | Quem consegue acompanhar a alta dos preços? Trata preços, inflação, orçamento familiar e perda de poder de compra.                     | “Vida cotidiana” trata efeitos de decisões econômicas em rotina e serviços; aqui o foco é a relação preço–renda. |
| Habitação             | Habitação (`habitacao`)                         | Quem consegue morar perto de trabalho e serviços? Trata aluguel, déficit habitacional, imóveis vazios e acesso à moradia.              | “Cidade” trata mobilidade e acesso urbano; a localização da moradia é a ponte entre os dois.                     |
| Cidade                | Cidade (`cidade`)                               | Quem alcança empregos, serviços e espaços da cidade? Trata deslocamento, transporte, investimento público e desigualdade de acesso.    | Não substitui “Habitação”: moradia é um direito específico; cidade é o território e a mobilidade que o conectam. |
| Tecnologia e trabalho | Tecnologia e trabalho (`tecnologia-e-trabalho`) | Quem controla regras e dados do trabalho por aplicativo? Trata plataformas, gestão algorítmica, avaliação e remuneração por tarefa.    | Recorte temático de “Trabalho”; mantido separado pela centralidade de plataformas e dados no acervo.             |
| Tributação            | Tributação (`tributacao`)                       | Quem financia o Estado e quem recebe seus serviços? Trata tributos, progressividade, regressividade e orçamento público.               | Pode se conectar a “Custo de vida” e “Vida cotidiana”, mas o objeto é a arrecadação e a redistribuição.          |
| Vida cotidiana        | Vida cotidiana (`vida-cotidiana`)               | Como decisões econômicas mudam a vida de quem trabalha? Trata efeitos de política econômica, renda, serviços e segurança no cotidiano. | É uma lente transversal, não um resumo dos demais temas; cada texto deve ter pergunta e objeto próprios.         |

**Decisão sobre os temas:** nenhum rename de tema nem mudança de slug nesta etapa. A cobertura desigual do acervo é questão de pauta e de aprofundamento, não motivo para criar ou fundir hubs agora. Os limites acima orientam o Curador e a revisão editorial.

## Nomenclatura de “Entenda”

O manual de marca já usa “Entenda os conceitos” como **chamada para ação**, não como nome de categoria. O conteúdo é definido no código e na documentação como **conceito**: os verbetes vivem em `src/data/concepts.ts`, o guia editorial fala em “Conceito”, e o ADR define o nó de conteúdo como `conceito`.

**Decisão:** o nome visível passa a ser **Conceitos** e a rota principal passa a ser **`/conceitos`**, com os verbetes em `/conceitos/<slug>`. A chamada editorial “Entenda os conceitos” pode continuar onde funciona como ação.

Fundamento de clareza: “Conceitos” é substantivo plural, descritivo e paralelo a “Análises”, “Atualidades” e “Temas”; nomeia o que o leitor encontra em vez de descrever uma ação. A recomendação de arquitetura da informação é usar rótulos de navegação descritivos e reconhecíveis, evitando verbos genéricos ou termos abstratos como nome de categoria — Nielsen Norman Group, [“3 Common IA Mistakes (that Are All Due to Low Information Scent)”](https://www.nngroup.com/articles/3-ia-mistakes/) (2023) e [“5 Tips for Avoiding Confusing Category Names”](https://www.nngroup.com/articles/category-names-suck/) (2013).

## Migração de URL e SEO

A mudança de rota publicada exige card próprio de risco alto, com:

- redirecionamento permanente **301** de `/entenda` para `/conceitos`;
- **301** de cada `/entenda/<slug>` existente para `/conceitos/<slug>`, incluindo `/entenda/como-ler-os-dados`;
- atualização de navegação, breadcrumbs, canônicos, dados estruturados, busca, sitemap, links internos e referências de conteúdo;
- revisão dos destinos fixos em `astro.config.mjs`, `src/data/legacy-routes.ts`, `src/pages/busca.json.ts`, `src/lib/editorial-graph.ts`, `scripts/audit-public-pages.mjs`, `scripts/lib/lacunas.mjs` e nos testes, para evitar cadeias como `/calculadora → /entenda → /conceitos`;
- testes de navegação e auditoria pública cobrindo as URLs novas e os redirecionamentos antigos, sem cadeia ou loop;
- preservação dos 7 temas e slugs atuais, portanto sem mudança nas URLs de temas.

## Critérios de aceite do #35

- [x] Cada tema tem nome, pergunta e escopo justificados.
- [x] Duplicidade ou sobreposição apontada e delimitada.
- [x] Nome visível de “Entenda” decidido: **Conceitos**.
- [x] Mudança de URL separada em card próprio (PR de migração dedicado), com 301 e plano de SEO.
- [x] Nenhuma URL de tema muda; a migração de `/entenda` fica registrada para o card próprio.
