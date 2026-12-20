# Template de conceito

Use este formato em `src/data/concepts.ts`. O verbete não é um arquivo Markdown: os campos abaixo são renderizados pela página de conceito.

```ts
{
  slug: 'nome-do-conceito',
  title: 'Nome do conceito',
  question: 'Pergunta direta que o conceito responde?',
  definition: 'O que o conceito é e qual medida ou classificação ele usa.',
  importance: 'Por que importa para quem trabalha e para a vida cotidiana.',
  interpretation: 'Como interpretar sem confundir taxa, período, universo ou unidade.',
  example: 'Exemplo didático e direto.',
  pitfalls: [
    'Limite ou erro comum 1.',
    'Limite ou erro comum 2.',
    'Limite ou erro comum 3.',
  ],
  related: ['outro-conceito'],
  relatedArticles: ['slug-de-analise', 'outro-slug-de-analise'],
  monitoring: 'O que acompanhar para saber se a leitura continua válida.',
  sources: [
    { name: 'Instituição — documento ou série', url: 'https://exemplo.org/fonte' },
    { name: 'Instituição — segunda fonte específica', url: 'https://exemplo.org/segunda-fonte' },
  ],
}
```

Antes de publicar, confira:

- definição, relevância, interpretação, exemplo, limites e “o que acompanhar” estão preenchidos;
- há pelo menos 2 fontes externas específicas;
- há pelo menos 2 análises relacionadas e conceitos próximos quando ajudarem a leitura;
- o texto diferencia o que a medida observa, o que deixa de fora e o que não permite concluir;
- o slug e o título preservam a URL publicada.
