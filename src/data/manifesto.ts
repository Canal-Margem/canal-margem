/**
 * Manifesto editorial — fonte única para a página /manifesto e o trecho da home.
 * Teses curtas (2–5 palavras no título), argumento antes de conclusão.
 */

export type Thesis = {
  title: string;
  body: string;
};

export const manifesto = {
  title: 'Outro ponto de vista é [possível]',
  opening:
    'O debate sobre política e economia costuma começar por indicadores, leis e decisões oficiais. A MARGEM também parte das condições que esses números resumem: trabalho, renda, moradia, serviços e tempo.',
  theses: [
    {
      title: 'A vida real também é política',
      body: 'Política aparece no preço da passagem, na fila do posto de saúde, no aluguel e na escala de trabalho. Começamos a análise por essas condições.',
    },
    {
      title: 'Economia é gente',
      body: 'Juros, índices e projeções afetam o que as pessoas podem comprar, onde vivem e quanto trabalham. Explicamos os números a partir dessas condições.',
    },
    {
      title: 'Perguntas e evidências',
      body: 'Começamos por perguntas concretas — quem paga, quem ganha, quem decide — e mostramos as evidências e o raciocínio que sustentam a conclusão.',
    },
    {
      title: 'Dado com contexto',
      body: 'Identificamos a fonte, o período, a população e o método. Também explicamos o que o dado não permite concluir.',
    },
    {
      title: 'Contraponto honesto',
      body: 'Apresentamos os argumentos contrários em sua forma mais consistente e respondemos ao que eles dizem. Quem lê pode avaliar o debate por conta própria.',
    },
    {
      title: 'Ponto de vista, sem bandeira',
      body: 'A MARGEM não tem vínculo partidário e declara seu ponto de vista: o de quem vive de salário, depende de serviços públicos e mora longe do centro das decisões.',
    },
    {
      title: 'Da margem se constrói um país',
      body: 'A perspectiva de quem vive à margem mostra efeitos que o centro do debate costuma ignorar. As decisões precisam considerar essas experiências.',
    },
  ] satisfies Thesis[],
  closing: 'Mesmas pessoas. Outras perguntas.',
} as const;

/** Critérios de revisão, não uma sequência obrigatória de seções. */
export const editorialChecks = [
  'Qual pergunta a análise responde?',
  'Que fontes sustentam os fatos?',
  'A que período, população e método os dados se referem?',
  'O que os dados não mostram?',
  'Que argumentos contrários merecem resposta?',
  'Onde termina a evidência e começa a interpretação?',
] as const;

export const voice = ['Crítico', 'Claro', 'Humano', 'Popular', 'Objetivo', 'Contextual'] as const;
