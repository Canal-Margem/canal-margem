/**
 * Manifesto editorial — fonte única para a página /manifesto e o trecho da home.
 * Teses editoriais: posição explícita, argumento e conclusão.
 */

export type Thesis = {
  title: string;
  body: string;
};

export const manifesto = {
  title: 'Do lado de quem [trabalha]',
  opening:
    'A política e a economia organizam a vida material: definem quem trabalha, quem controla recursos, quem recebe os resultados e quem arca com os custos. A MARGEM parte das condições da classe trabalhadora e assume posição diante dessas disputas.',
  theses: [
    {
      title: 'A vida real é política',
      body: 'Política aparece no preço da passagem, na fila do posto de saúde, no aluguel, no salário e na escala de trabalho. Essas condições são produzidas por decisões sobre orçamento, propriedade e organização do trabalho; não são fatos isolados da vida privada.',
    },
    {
      title: 'Quem produz, quem controla',
      body: 'O trabalho produz bens, serviços e riqueza; a propriedade e as regras econômicas organizam quem decide sobre a produção e quem se apropria de seus resultados. A análise começa por essa relação e por seus efeitos na renda, no tempo e nos direitos.',
    },
    {
      title: 'Perguntas concretas, conclusões claras',
      body: 'Perguntamos quem paga, quem ganha, quem decide e quem trabalha. Apresentamos as evidências e o raciocínio, respondemos aos argumentos contrários e concluímos o que os dados permitem afirmar.',
    },
    {
      title: 'Dados com contexto e limites',
      body: 'Identificamos fonte, período, população e método. Explicamos o que cada indicador mede, quem fica de fora e quais conclusões ele sustenta — e não usamos seus limites para fugir de uma conclusão bem fundamentada.',
    },
    {
      title: 'Contraponto com resposta',
      body: 'Apresentamos argumentos contrários em sua forma mais consistente e respondemos ao que eles dizem. Não fingimos que interesses de trabalhadores e grandes grupos econômicos são equivalentes nem chamamos ausência de posição de equilíbrio.',
    },
    {
      title: 'Posição de classe, sem campanha',
      body: 'A MARGEM não é órgão de partido nem espaço de campanha eleitoral. Seu ponto de vista é declarado: estamos ao lado da classe trabalhadora, de quem vive do próprio trabalho e depende de direitos e serviços públicos. Não defendemos a neutralidade entre quem trabalha e quem concentra riqueza e poder.',
    },
    {
      title: 'A margem constrói o país',
      body: 'A perspectiva de quem vive à margem mostra quem arca com os custos que o centro do debate costuma ignorar. Uma política deve ser julgada também pelo efeito concreto que produz na vida da maioria trabalhadora.',
    },
  ] satisfies Thesis[],
  closing: 'Mesmas pessoas. Outras perguntas.',
} as const;

/** Critérios de revisão, não uma sequência obrigatória de seções. */
export const editorialChecks = [
  'Qual conflito material e qual pergunta a análise esclarece?',
  'Quem trabalha, quem decide e quem se apropria dos resultados?',
  'Quem paga os custos e quem recebe os benefícios?',
  'Que fontes, período, população e método sustentam os fatos?',
  'Que argumento contrário merece resposta e o que a evidência responde?',
  'Qual conclusão está sustentada e quais são os limites da interpretação?',
] as const;

export const voice = [
  'Crítico',
  'Claro',
  'Humano',
  'Popular',
  'Posicionado',
  'Conclusivo',
] as const;
