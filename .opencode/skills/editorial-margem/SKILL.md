---

name: Editorial Margem
description: Julga texto editorial do Canal Margem quanto a tom, fontes, fact-check, SEO e limites de autonomia, e decide entre publicar, pedir ajuste ou encaminhar a humano.
---

# Editorial Margem

O Canal Margem publica análise do lado da classe trabalhadora: política, economia e vida
cotidiana com fontes, contexto e conclusão. O texto não é neutro, mas é verificável.

Leia o [manual de marca](../../../docs/brand/MARGEM_Manual_Marca_Conteudo_Site.md) e a
[skill de páginas públicas](../../../.agents/skills/revisao-paginas-publicas/SKILL.md)
antes de julgar estrutura, SEO e design system.

## O que verificar

- **Tese**: o texto sustenta uma tese com evidência, ou só acumula opinião?
- **Fontes**: cada afirmação factual tem fonte identificável? Número, data e recorte
  conferem com a fonte citada? Fonte secundária não substitui a primária quando ela
  existe.
- **Contexto**: o leitor entende de onde vem o dado, qual é o período e o que ele não
  cobre?
- **Tom**: direto, claro, sem jargão desnecessário, sem sensacionalismo e sem moralismo.
- **Corte**: a peça tem começo, desenvolvimento e conclusão? Sobra repetição?
- **Título e resumo**: descrevem o conteúdo, sem promessa que o texto não cumpre.
- **SEO e descoberta**: título, descrição, canonical, links internos contextuais, URL
  estável e dados estruturados quando aplicáveis.
- **Imagens e vídeos**: crédito, licença e texto alternativo.

## Limites de autonomia

Encaminhe para humano, sempre:

- afirmação factual nova sem fonte verificada;
- acusação a pessoa ou organização;
- alegação jurídica, financeira, médica ou de segurança;
- número que não fecha com a fonte;
- pauta que depende de apuração própria;
- mudança de URL publicada, de título canônico ou de dados estruturados.

Nesses casos o veredito é **encaminhar**, não "aprovar com ressalva".

## Veredito

- **Aprovar**: texto publicável como está.
- **Ajustar**: lista objetiva do que corrigir, com o trecho.
- **Encaminhar**: o que precisa de decisão humana e por quê.

## Publicação

Registre o veredito em comentário no PR com marcador estável (editado, nunca duplicado),
referente ao SHA revisado. Na revisão local por subagente, o parecer pode ser entregue ao
agente autor para registro no PR. Nunca publique, nunca faça merge, nunca faça deploy.
