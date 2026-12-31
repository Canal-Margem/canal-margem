export type Concept = {
  slug: string;
  title: string;
  question: string;
  definition: string;
  importance: string;
  interpretation: string;
  example: string;
  pitfalls: string[];
  related: string[];
  relatedArticles: string[];
  aprofundamento?: string[];
  reviewedAt?: string;
  monitoring: string;
  sources: { name: string; url: string }[];
};

const inflation = { name: 'IBGE — Inflação', url: 'https://www.ibge.gov.br/explica/inflacao.php' };
const gdp = {
  name: 'IBGE — Produto Interno Bruto',
  url: 'https://www.ibge.gov.br/explica/pib.php',
};
const income = {
  name: 'IBGE — PNAD Contínua: rendimentos e notas de deflação',
  url: 'https://www.ibge.gov.br/estatisticas/sociais/trabalho/9173-pesquisa-nacional-por-amostra-de-domicilios-continua-trabalho-e-rendimento.html',
};
const fiscal = {
  name: 'Banco Central — Estatísticas fiscais',
  url: 'https://www.bcb.gov.br/estatisticas/estatisticasfiscais',
};
const ipcaPanel = {
  name: 'IBGE — Painel do IPCA: frequência, abrangência e resultados',
  url: 'https://www.ibge.gov.br/indicadores/indices-precos/ipca.html',
};
const pnadAnnual = {
  name: 'IBGE — PNAD Contínua: rendimentos e mercado de trabalho',
  url: 'https://www.ibge.gov.br/estatisticas/sociais/trabalho/17270-pnad-continua.html',
};
const nationalAccounts = {
  name: 'IBGE — Contas Nacionais Trimestrais: conceitos e métodos',
  url: 'https://www.ibge.gov.br/estatisticas/economicas/contas-nacionais/9300-contas-nacionaistrimestrais.html',
};
const debtReports = {
  name: 'Tesouro Transparente — Estatísticas e relatórios da dívida pública federal',
  url: 'https://www.tesourotransparente.gov.br/temas/divida-publica-federal/estatisticas-e-relatorios-da-divida-publica-federal',
};
const treasuryResult = {
  name: 'Tesouro Nacional — Resultado do Tesouro Nacional',
  url: 'https://www.gov.br/tesouronacional/pt-br/estatisticas-fiscais-e-planejamento/resultado-do-tesouro-nacional-rtn',
};
const loanRates = {
  name: 'Banco Central — Taxas de juros das operações de crédito',
  url: 'https://www.bcb.gov.br/estatisticas/txjuros',
};
const copom = {
  name: 'Banco Central — Comitê de Política Monetária (Copom)',
  url: 'https://www.bcb.gov.br/controleinflacao/copom',
};

export const conceptEditorial = { author: 'MARGEM', reviewedAt: '2026-12-03' };

export const concepts: Concept[] = [
  {
    slug: 'inflacao',
    title: 'Inflação',
    question: 'Por que o dinheiro compra menos?',
    definition:
      'Inflação é o aumento generalizado dos preços de bens e serviços ao longo do tempo. O IPCA acompanha uma cesta de consumo com itens e pesos definidos a partir dos gastos da população de referência; não mede a compra de uma família específica.',
    importance:
      'Quando preços sobem acima dos rendimentos, o salário compra menos. O impacto varia conforme a renda e a parte do orçamento destinada a itens essenciais: uma família que gasta quase tudo com comida, moradia e transporte tem menos margem para absorver aumentos.',
    interpretation:
      'Confira qual índice e período estão sendo comparados. Inflação mensal e acumulada em 12 meses são medidas diferentes. Uma taxa positiva menor significa que os preços sobem mais devagar, não que caíram; compare também a evolução da renda real e os pesos de cada grupo de consumo.',
    example:
      'Uma cesta de R$ 100 que sobe 10% passa a R$ 110. Se depois sobe 5%, chega a R$ 115,50: a inflação diminuiu, mas a cesta não ficou mais barata.',
    pitfalls: [
      'Confundir inflação menor com queda de preços.',
      'Somar taxas mensais para obter a acumulada; as variações se compõem.',
      'Tratar o IPCA como a mudança exata dos gastos de toda família.',
      'Concluir que a população ganhou poder de compra sem comparar preços, salários e transferências.',
    ],
    related: ['renda-real', 'renda-nominal', 'selic'],
    relatedArticles: [
      'a-inflacao-nao-pesa-igual',
      'quem-paga-a-conta',
      'cesta-basica-quanto-custa-viver',
      'energia-eletrica-quem-paga-a-luz',
      'combustivel-quem-decide-o-preco',
      'alimentacao-fora-quem-pode-almocar',
      'celular-e-internet-essencial-ou-luxo',
      'salario-real-o-reajuste-repoe-a-perda',
      'divida-domestica-quanto-da-renda-vai-ao-banco',
      'reforma-tributaria-do-consumo-quem-ganha-com-o-cashback',
    ],
    monitoring:
      'Compare a variação mensal com a acumulada em 12 meses e veja quais grupos de produtos puxaram o resultado. Leia IPCA e INPC conforme a população de referência de cada índice. Para saber o efeito no orçamento, compare os preços com renda real e despesas por faixa de rendimento.',
    sources: [inflation, ipcaPanel],
  },
  {
    slug: 'renda-real',
    title: 'Renda real',
    question: 'Ganhar mais significa comprar mais?',
    definition:
      'Renda real é o rendimento ajustado pela variação de preços para expressar poder de compra em uma base comum. O cálculo converte valores nominais de períodos diferentes, usando um índice e um método definidos.',
    importance:
      'Um aumento no contracheque pode apenas recompor uma parte da inflação. A renda real ajuda a identificar se o rendimento compra mais, mas a média de um grupo não garante que cada trabalhador tenha recebido o mesmo ganho.',
    interpretation:
      'Compare valores na mesma base e confira o deflator, a população e a definição de rendimento. O resultado pode variar entre faixas de renda, ocupações e regiões; leia médias junto com mediana, distribuição e jornada de trabalho.',
    example:
      'Se a renda passa de R$ 1.000 para R$ 1.100 e os preços da referência sobem 10%, o poder de compra fica igual. Os R$ 100 adicionais não são ganho real.',
    pitfalls: [
      'Comparar reais de bases diferentes.',
      'Trocar o deflator de uma série sem preservar seu método.',
      'Confundir a média dos ocupados com o ganho de cada pessoa.',
      'Tratar poder de compra como medida suficiente de segurança no trabalho ou acesso a serviços.',
    ],
    related: ['renda-nominal', 'inflacao', 'desigualdade'],
    relatedArticles: [
      'a-inflacao-nao-pesa-igual',
      'duas-horas-por-dia',
      'salario-real-o-reajuste-repoe-a-perda',
      'bolsa-familia-quanto-pesa-na-renda',
      'quanto-ganha-quem-roda-por-app',
    ],
    monitoring:
      'Confira o período, a população e o índice usado para descontar a inflação. Compare rendimento habitual e efetivamente recebido, além de observar mediana e faixas de renda. Um ganho médio não mostra sozinho se trabalhadores de diferentes ocupações e regiões ganharam poder de compra.',
    sources: [income, inflation, pnadAnnual],
  },
  {
    slug: 'renda-nominal',
    title: 'Renda nominal',
    question: 'O que o valor em reais conta?',
    definition:
      'Renda nominal é o valor em dinheiro recebido ou definido em determinado período, sem descontar mudanças de preços. Pode ser salário, rendimento de trabalho, benefício ou renda domiciliar; essas medidas não são intercambiáveis.',
    importance:
      'É o valor que aparece no orçamento e no pagamento das contas. Para saber se trabalhadores ganharam poder de compra, é preciso compará-lo com os preços e observar quem recebeu os aumentos, não apenas a média nacional.',
    interpretation:
      'Confira se o dado é bruto ou líquido, habitual ou efetivamente recebido, individual ou domiciliar. Compare rendimentos e preços no mesmo intervalo e pergunte como salários, lucros, aluguéis e transferências compõem a renda observada.',
    example:
      'Uma renda que passa de R$ 2.000 para R$ 2.100 aumenta 5% em termos nominais. Sem a mudança dos preços, esse dado não informa se houve ganho de poder de compra.',
    pitfalls: [
      'Chamar todo aumento nominal de ganho real.',
      'Confundir salário mínimo com rendimento médio.',
      'Misturar renda individual com renda domiciliar por pessoa.',
      'Usar crescimento da renda média para afirmar que todos os grupos foram beneficiados.',
    ],
    related: ['renda-real', 'inflacao'],
    relatedArticles: ['a-inflacao-nao-pesa-igual', 'duas-horas-por-dia'],
    monitoring:
      'Observe se o valor é bruto ou líquido, mensal ou por hora, habitual ou recebido no mês. Compare o mesmo conceito em períodos equivalentes e veja sua distribuição por ocupação e faixa de renda. Para saber se o aumento melhorou a vida material, confronte o valor nominal com preços e jornada.',
    sources: [income, pnadAnnual],
  },
  {
    slug: 'pib',
    title: 'PIB',
    question: 'O que significa a economia crescer?',
    definition:
      'O Produto Interno Bruto mede o valor dos bens e serviços finais produzidos em um território durante um período. É uma medida de produção e renda gerada, não um estoque de riqueza nem uma contagem de quanto cada pessoa recebeu.',
    importance:
      'Ajuda a acompanhar se a produção se expandiu ou recuou. Mas a atividade econômica é organizada por relações de trabalho e propriedade: o PIB não mostra sozinho quanto foi para salários, lucros, juros ou serviços públicos.',
    interpretation:
      'Separe valores a preços correntes de mudanças em volume, que descontam a variação dos preços. Confira período, setor e revisões da série; depois compare o resultado com emprego, salários reais, produtividade, distribuição de renda e investimento público.',
    example:
      'Se a produção mantém a quantidade e apenas seus preços dobram, seu valor nominal dobra. Isso não significa que o volume produzido dobrou.',
    pitfalls: [
      'Tratar o PIB como dinheiro disponível para gastar.',
      'Confundir crescimento nominal com crescimento em volume.',
      'Concluir que toda pessoa ganhou renda quando o PIB cresceu.',
      'Apresentar o PIB per capita como pagamento recebido por cada habitante.',
    ],
    related: ['pib-per-capita', 'desigualdade', 'economia-planificada'],
    relatedArticles: ['economia-e-gente', 'quem-decide-a-politica-economica'],
    monitoring:
      'Separe o valor corrente do índice de volume, que procura medir a mudança na quantidade produzida. Confira o período e as revisões da série e observe os componentes do PIB, como consumo das famílias, investimento e gasto público. Depois compare crescimento com salários, emprego e distribuição.',
    sources: [gdp, nationalAccounts],
  },
  {
    slug: 'pib-per-capita',
    title: 'PIB per capita',
    question: 'Produção por pessoa é renda de cada pessoa?',
    definition:
      'PIB per capita é o PIB dividido pela população. Expressa a produção média por habitante, mas não revela como essa produção e a renda gerada são distribuídas entre trabalhadores, proprietários e grupos sociais.',
    importance:
      'Permite comparar o valor médio da produção levando em conta o tamanho da população. É útil para algumas comparações, mas médias podem conviver com pobreza e concentração de renda, inclusive quando o indicador cresce.',
    interpretation:
      'Separe produção média de rendimento efetivamente recebido. Leia o indicador junto com salários, renda domiciliar por faixa, pobreza, acesso a serviços e distribuição patrimonial; nenhum valor médio mostra por si quem controla os recursos.',
    example:
      'Uma economia com produção de R$ 1.000 e dez habitantes tem PIB per capita de R$ 100. Isso não significa que cada habitante recebeu R$ 100.',
    pitfalls: [
      'Ler a média como pagamento recebido por cada pessoa.',
      'Ignorar diferenças de distribuição da renda.',
      'Comparar taxas em volume com valores em reais correntes.',
      'Usar melhora do indicador para encerrar o debate sobre desigualdade e condições de vida.',
    ],
    related: ['pib', 'desigualdade'],
    relatedArticles: ['economia-e-gente', 'quem-paga-a-conta'],
    monitoring:
      'Confira o ano de referência, a população usada na divisão e se o valor está em reais correntes ou em termos reais. Compare a média com renda domiciliar, pobreza, emprego e acesso a serviços. O indicador pode crescer sem que cada pessoa receba essa parcela da produção.',
    sources: [gdp, nationalAccounts],
  },
  {
    slug: 'divida-publica',
    title: 'Dívida pública',
    question: 'O que o governo deve e como se financia?',
    definition:
      'Dívida pública é o conjunto de obrigações financeiras de governos em determinada data. Pode incluir títulos e contratos com prazos e formas de remuneração diferentes; o conceito e a abrangência mudam conforme a estatística consultada.',
    importance:
      'A dívida financia compromissos públicos e tem custos que entram no orçamento. Juros e vencimentos afetam as escolhas fiscais; quem detém os títulos também importa, porque o pagamento de juros transfere renda pública aos credores.',
    interpretation:
      'Confira se o dado é dívida bruta, líquida, federal ou de outro conjunto de governos. Diferencie estoque, medido numa data, de déficit, medido ao longo de um período. Para avaliar efeitos, observe juros pagos, perfil dos credores, prazo, moeda, receitas e composição do gasto público.',
    example:
      'Refinanciar R$ 100 que vencem, emitindo outros R$ 100, substitui uma obrigação. O valor emitido, sozinho, não revela o aumento líquido da dívida.',
    pitfalls: [
      'Confundir dívida do governo com dívidas das famílias.',
      'Tratar toda emissão como novo gasto.',
      'Comparar percentuais do PIB sem observar também o denominador.',
      'Apresentar a dívida como se fosse, por si só, prova de que serviços públicos devem ser cortados.',
    ],
    related: ['deficit', 'juros', 'pib'],
    relatedArticles: ['como-o-orcamento-vira-politica', 'quem-decide-a-politica-economica'],
    monitoring:
      'Leia junto a medida usada — dívida bruta ou líquida, Governo Federal ou Governo Geral — e sua data de referência. Observe juros, vencimentos, moeda, indexadores e quem detém os títulos. A razão dívida/PIB também muda quando o PIB nominal cresce ou cai, mesmo sem emissão líquida equivalente.',
    sources: [debtReports, fiscal],
  },
  {
    slug: 'deficit',
    title: 'Déficit',
    question: 'Qual é a diferença entre déficit e dívida?',
    definition:
      'Déficit é o resultado negativo das contas públicas durante um período. O resultado primário compara receitas e despesas sem juros; o nominal também incorpora os juros nominais apropriados.',
    importance:
      'Indica uma necessidade de financiamento segundo um recorte contábil, mas não explica sozinho por que o saldo ocorreu nem quem se beneficiou das despesas. Cortes e aumento de receitas têm efeitos diferentes sobre emprego, renda e serviços.',
    interpretation:
      'Confira se o número é primário ou nominal, o período, as instituições incluídas e como foram tratados os juros. Compare receitas e despesas por função: um mesmo saldo pode resultar de menos arrecadação, juros maiores ou expansão de serviços e investimento.',
    example:
      'Se receitas e despesas primárias se igualam, o resultado primário é zero. Com R$ 10 de juros líquidos apropriados, o resultado nominal pode ser deficitário em R$ 10.',
    pitfalls: [
      'Usar déficit primário e nominal como sinônimos.',
      'Confundir o resultado de um mês com o acumulado do ano.',
      'Inferir qualidade de cada gasto apenas pelo saldo agregado.',
      'Tratar qualquer déficit como justificativa automática para cortar políticas sociais.',
    ],
    related: ['divida-publica', 'juros', 'pib'],
    relatedArticles: ['como-o-orcamento-vira-politica', 'quem-paga-a-conta'],
    monitoring:
      'Identifique se o resultado é primário ou nominal, qual esfera de governo abrange e se o período é mensal, anual ou acumulado em 12 meses. Compare receitas e despesas por categoria e acompanhe separadamente os juros. O saldo agregado não informa quais serviços foram prestados nem quem pagou a conta.',
    sources: [fiscal, treasuryResult],
  },
  {
    slug: 'juros',
    title: 'Juros',
    question: 'Quanto custa usar dinheiro ao longo do tempo?',
    definition:
      'Juros são a remuneração pelo uso do dinheiro durante um período. Para quem toma crédito, são custo; para quem empresta ou mantém certos títulos, podem ser rendimento. A taxa contratada, o prazo, as tarifas e os riscos alteram o valor final.',
    importance:
      'Afetam dívidas de famílias e empresas, investimento e remuneração de ativos financeiros. A mesma taxa não afeta todos da mesma forma: devedores podem pagar mais, enquanto credores recebem renda financeira, e as mudanças se espalham pela economia com ritmos diferentes.',
    interpretation:
      'Leia taxa e periodicidade juntas, compare o custo efetivo total e confira se a taxa é nominal ou real. Para interpretar os efeitos sociais, identifique quem toma crédito, quem recebe juros e que atividade está sendo financiada.',
    example:
      'R$ 100 a 10% ao mês, sem pagamentos, tornam-se R$ 110 após um mês e R$ 121 após dois, sob juros compostos.',
    pitfalls: [
      'Comparar taxa mensal com anual diretamente.',
      'Confundir taxa de juros com o custo total do empréstimo.',
      'Achar que a Selic é a taxa cobrada em todo crédito.',
      'Falar de juros como se fossem somente um preço técnico, sem identificar devedor e credor.',
    ],
    related: ['selic', 'inflacao', 'divida-publica'],
    relatedArticles: [
      'quem-decide-a-politica-economica',
      'quem-paga-a-conta',
      'divida-domestica-quanto-da-renda-vai-ao-banco',
      'financiamento-da-casa-propria-quem-paga-o-juro',
    ],
    monitoring:
      'Compare taxas mensais e anuais da mesma modalidade e confira o Custo Efetivo Total, que reúne juros e outros encargos do contrato. Identifique quem toma crédito e quem recebe a remuneração. Taxas médias ajudam a comparar modalidades, mas variam conforme prazo, garantia e perfil de risco.',
    sources: [
      {
        name: 'Banco Central — Caderno de Educação Financeira',
        url: 'https://www.bcb.gov.br/content/cidadaniafinanceira/documentos_cidadania/Cuidando_do_seu_dinheiro_Gestao_de_Financas_Pessoais/caderno_cidadania_financeira.pdf',
      },
      loanRates,
    ],
  },
  {
    slug: 'selic',
    title: 'Selic',
    question: 'Por que a taxa básica aparece nas notícias?',
    definition:
      'A Selic é a taxa básica de juros do Brasil. O Copom define uma meta para a taxa Selic, e o Banco Central atua para manter a taxa efetiva das operações de referência próxima desse alvo.',
    importance:
      'Ela influencia outras taxas, o crédito, o custo de financiar o Estado e decisões de consumo e investimento. A política monetária afeta preços e atividade, mas seus custos não recaem igualmente sobre trabalhadores, devedores, empresas e detentores de ativos.',
    interpretation:
      'Diferencie meta e taxa efetiva, confira a data de vigência e não atribua toda mudança de preços à Selic. Analise inflação, atividade, crédito, emprego e distribuição de renda; os efeitos variam por setor, contrato e posição econômica.',
    example:
      'Uma mudança na meta não altera automaticamente, na mesma proporção, a prestação de um contrato já firmado. As condições do contrato também importam.',
    pitfalls: [
      'Confundir Selic com juros do cartão ou de qualquer financiamento.',
      'Tratar meta e taxa efetiva como a mesma série.',
      'Atribuir toda mudança da inflação apenas à Selic.',
      'Tratar uma decisão do Copom como neutra quanto a emprego, renda e pagamento de juros da dívida pública.',
    ],
    related: ['juros', 'inflacao'],
    relatedArticles: ['quem-decide-a-politica-economica', 'como-o-orcamento-vira-politica'],
    monitoring:
      'Acompanhe a meta definida pelo Copom e a taxa efetiva observada no mercado, sem tratá-las como uma só medida. Veja também as taxas de crédito por modalidade, a inflação e a atividade econômica. A transmissão leva tempo e os efeitos variam entre devedores, credores, empresas e trabalhadores.',
    sources: [
      {
        name: 'Banco Central — Taxa Selic',
        url: 'https://www.bcb.gov.br/controleinflacao/taxaselic',
      },
      copom,
    ],
  },
  {
    slug: 'informalidade',
    title: 'Informalidade',
    question: 'Estar trabalhando significa ter proteção?',
    definition:
      'Na classificação da PNAD Contínua, a informalidade reúne grupos como empregados privados e domésticos sem carteira, empregadores e trabalhadores por conta própria sem CNPJ e trabalhadores familiares auxiliares. É uma definição estatística específica, não uma avaliação moral de quem trabalha.',
    importance:
      'Revela uma dimensão que a taxa de desemprego não mostra. Estar ocupado não garante carteira assinada, contribuição previdenciária, renda estável ou poder de negociar condições; esses efeitos aparecem na vida de quem trabalha e na proteção social coletiva.',
    interpretation:
      'A taxa usa a população ocupada como denominador. Compare a mesma classificação, universo e período; leia junto com rendimento real, jornada, contribuição previdenciária, setor e posição na ocupação. A classificação não explica sozinha por que o vínculo é informal.',
    example:
      'Se quatro de dez pessoas ocupadas forem classificadas como informais, a taxa será 40%. As pessoas desocupadas não entram nesse denominador.',
    pitfalls: [
      'Confundir informalidade com desemprego.',
      'Classificar todo trabalho por conta própria como informal.',
      'Concluir que a taxa mede a renda ou toda a proteção de cada pessoa.',
      'Responsabilizar individualmente quem trabalha sem direitos sem examinar oferta de empregos, organização produtiva e fiscalização.',
    ],
    related: ['renda-real', 'desigualdade'],
    relatedArticles: [
      'quem-controla-a-fila-do-app',
      'duas-horas-por-dia',
      'terceirizacao-quem-contrata-quem',
      'rotatividade-por-que-a-porta-gira',
      'corticos-e-aluguel-informal-a-moradia-fora-do-contrato',
      'lixo-e-catadores-quem-cuida-da-cidade',
      'motorista-e-entregador-empregado-ou-autonomo',
      'sindicato-de-entregador-negociar-com-algoritmo',
    ],
    monitoring:
      'Confira a definição de informalidade, o trabalho principal observado e o total de pessoas ocupadas que serve de denominador. Compare por atividade, posição na ocupação, região e perfil dos trabalhadores. Rendimento, contribuição previdenciária e jornada ajudam a descrever outras dimensões que a taxa não resume.',
    sources: [
      {
        name: 'IBGE — PNAD Contínua: classificação da informalidade',
        url: 'https://www.ibge.gov.br/estatisticas/sociais/trabalho/9173-informalidade.html',
      },
      pnadAnnual,
    ],
  },
  {
    slug: 'desigualdade',
    title: 'Desigualdade',
    question: 'Como a renda se distribui?',
    definition:
      'Desigualdade de renda descreve como os rendimentos se distribuem entre pessoas ou famílias. O índice de Gini resume uma dimensão dessa distribuição numa escala de zero a um: valores menores indicam menor desigualdade medida, conforme a definição e o universo usados.',
    importance:
      'A distribuição mostra quem participa dos resultados da produção e das políticas públicas. Uma média pode subir enquanto trabalhadores de baixa renda ficam para trás; renda, patrimônio e acesso a serviços também são dimensões distintas da desigualdade.',
    interpretation:
      'Confira qual renda, período, população e unidade entram no cálculo. Compare o indicador com parcelas por faixa de renda, pobreza, salários, patrimônio e dados por raça, gênero e região, quando disponíveis. O número agregado não revela sozinho a origem da desigualdade.',
    example:
      'Duas populações podem ter a mesma renda média e distribuições diferentes: em uma, todos recebem valores próximos; na outra, poucos concentram a maior parte.',
    pitfalls: [
      'Confundir menor desigualdade com menor pobreza em qualquer situação.',
      'Usar Gini para identificar o ganho de cada grupo.',
      'Comparar índices de rendas e universos diferentes.',
      'Reduzir desigualdade a diferenças individuais sem observar propriedade, remuneração do trabalho e concentração patrimonial.',
    ],
    related: ['renda-real', 'pib-per-capita', 'socialismo'],
    relatedArticles: [
      'a-inflacao-nao-pesa-igual',
      'quem-paga-a-conta',
      'imposto-de-renda-quem-paga-e-quem-deixa-de-pagar',
      'heranca-e-patrimonio-quanto-o-estado-cobra',
      'grandes-fortunas-por-que-o-imposto-nao-existe',
      'quem-mora-onde-segregacao-e-distancia',
      'acidentes-de-transito-quem-morre-nas-ruas',
      'calor-e-sombra-quem-tem-arvore-na-rua',
      'otan-quem-paga-a-conta-da-alianca-militar',
      'bases-militares-quem-hospeda-a-forca-dos-eua',
      'regularizacao-fundiaria-titulo-resolve',
      'celular-e-internet-essencial-ou-luxo',
    ],
    monitoring:
      'Leia o Gini junto com a renda por faixa, a participação dos grupos no total, a pobreza e a distribuição de patrimônio. Confira a população e o conceito de renda de cada pesquisa antes de comparar períodos. Uma medida agregada não mostra quem ganhou ou perdeu nem explica sozinha a origem da desigualdade.',
    sources: [
      {
        name: 'IBGE — Indicadores Sociais Mínimos: conceito de Gini',
        url: 'https://www.ibge.gov.br/estatisticas/sociais/populacao/17374-indicadores-sociaisminimos.html',
      },
      {
        name: 'Ipea — Distribuição de renda, desigualdade e pobreza (1995–2024)',
        url: 'https://www.ipea.gov.br/portal/publicacao-item?id=f84595e0-a9fe-44e2-805b-cada6da354c9',
      },
    ],
  },
  {
    slug: 'orcamento-publico',
    title: 'Orçamento público',
    question: 'O que o orçamento público autoriza — e o que ele não é?',
    definition:
      'Orçamento público é a lei que estima as receitas e autoriza as despesas de um governo para um exercício. Não é dinheiro guardado nem gasto já realizado: é a programação aprovada que organiza quem pode gastar, em quê e até quanto.',
    importance:
      'O orçamento transforma prioridades de governo em valores por função e programa. Ele conecta arrecadação, serviços e investimento — e é onde se vê, em lei, quais compromissos disputam o mesmo bolo no ano.',
    interpretation:
      'Leia o ciclo em etapas: o PPA define diretrizes, objetivos e metas por quatro anos, do segundo ano de um mandato ao primeiro ano do mandato seguinte; a LDO fixa prioridades e orienta a elaboração da LOA do exercício; a LOA estima a receita e fixa a despesa anual. No governo federal, o Executivo propõe e executa; o Congresso aprova e fiscaliza, com apoio do TCU. Autorizado não é executado: entre a dotação e o serviço há empenho, liquidação e pagamento. O orçamento observa o programado e autorizado; não mostra, sozinho, o serviço entregue nem quem se beneficiou da execução.',
    example:
      'Exemplo: a LOA autoriza R$ 100 para merenda escolar. Se o governo empenhar, liquidar e pagar só R$ 60, o gasto executado é R$ 60 — a autorização era o teto, não uma entrega.',
    pitfalls: [
      'Tratar o orçamento como cofre: autorização de gasto não é dinheiro separado nem aplicado.',
      'Confundir autorizado com executado e pago.',
      'Ler só a LOA do ano e perder PPA e LDO, que amarram prioridades, metas e regras fiscais.',
      'Supor que o orçamento prova o resultado: ele programa e autoriza, mas não demonstra serviço entregue nem efeito da política.',
    ],
    related: ['deficit', 'divida-publica', 'complexo-militar-industrial'],
    relatedArticles: [
      'como-o-orcamento-vira-politica',
      'quem-decide-a-politica-economica',
      'renuncia-fiscal-e-sonegacao-o-que-se-deixa-de-arrecadar',
      'trilhos-e-periferia-onde-o-investimento-chega',
      'otan-quem-paga-a-conta-da-alianca-militar',
      'bolsa-familia-quanto-pesa-na-renda',
    ],
    monitoring:
      'Acompanhe a tramitação do PPA, da LDO e da LOA e a execução por função nos relatórios oficiais; compare aprovado, empenhado, liquidado e pago antes de concluir que um serviço recebeu o valor anunciado.',
    sources: [
      {
        name: 'Câmara dos Deputados — Orçamento (guia para jornalistas)',
        url: 'https://www2.camara.leg.br/comunicacao/assessoria-de-imprensa/guia-para-jornalistas/orcamento',
      },
      {
        name: 'Ministério do Planejamento e Orçamento — Plano Plurianual',
        url: 'https://www.gov.br/planejamento/pt-br/assuntos/planejamento/plano-plurianual/',
      },
      {
        name: 'Constituição Federal — arts. 70–71 (controle externo) e 165–167 (orçamentos)',
        url: 'https://www.planalto.gov.br/ccivil_03/constituicao/constituicao.htm',
      },
      {
        name: 'Lei nº 4.320/1964 — normas de finanças públicas (estágios da despesa)',
        url: 'https://www.planalto.gov.br/ccivil_03/leis/l4320.htm',
      },
    ],
  },
  {
    slug: 'jornada-de-trabalho',
    title: 'Jornada de trabalho',
    question: 'Quanto dura o trabalho — e o que a escala muda?',
    definition:
      'Jornada é a duração do trabalho fixada em contrato, lei ou negociação coletiva. Escala organiza quando essas horas ocorrem: turnos, trabalho e folga.',
    importance:
      'A jornada limita o tempo à disposição do empregador e organiza salário, descanso e intensificação: definir duração e distribuição é disputar o tempo de vida.',
    interpretation:
      'Distinga quatro medidas. Normal: fixada em lei ou convenção (a CLT limita a duração normal a oito horas diárias, salvo limite diverso). Contratual: a do contrato individual, que pode ser menor. Efetivamente trabalhadas: tempo no trabalho na semana de referência, incluídas espera inerente e pausas curtas, excluídos deslocamento, pausas para refeição e pausas longas e ausências. Extras: além da normal, até duas por dia por acordo individual, convenção ou acordo coletivo, ou compensadas em banco de horas. Horas pagas incluem feriados e férias pagos. Para quem está na informalidade, sem jornada contratual registrada, a PNAD observa horas habitualmente/efetivamente trabalhadas das pessoas ocupadas na semana de referência. Deslocamento, cuidado não remunerado e disponibilidade fora do local de trabalho ficam fora desse recorte — e a média semanal não conclui a jornada de cada pessoa.',
    example:
      'Exemplo: contrato de 40 horas semanais em escala 5×2. Numa semana com feriado pago e quatro extras, as trabalhadas são 36 (40 − 8 + 4) — diferentes das pagas.',
    pitfalls: [
      'Usar escala como sinônimo de jornada: a escala distribui as horas; a jornada as dura.',
      'Confundir horas pagas com horas trabalhadas: feriado pago não é trabalho, e hora extra não paga é trabalho sem pagamento no período.',
      'Ler a média semanal de horas trabalhadas como jornada contratual de todas as pessoas ocupadas.',
      'Somar deslocamento e cuidado não remunerado como se fossem horas trabalhadas na mesma medida.',
    ],
    related: ['informalidade', 'renda-real'],
    relatedArticles: [
      'um-dia-de-descanso-nao-basta',
      'quem-controla-a-fila-do-app',
      'duas-horas-por-dia',
      'tempo-logado-e-espera-quando-o-app-paga',
      'teletrabalho-quem-paga-o-escritorio-em-casa',
    ],
    monitoring:
      'Compare jornada normal, horas habitualmente e efetivamente trabalhadas, pagas e extras, conferindo semana de referência, população ocupada e pausas. Redução negociada só é efetiva se as horas trabalhadas caem sem intensificação.',
    sources: [
      {
        name: 'IBGE — PNAD Contínua: trabalho e rendimento',
        url: 'https://www.ibge.gov.br/estatisticas/sociais/trabalho/17270-pnad-continua.html',
      },
      {
        name: 'OIT — Resolução sobre a medição do tempo de trabalho (18ª CIET)',
        url: 'https://www.ilo.org/media/270681/download',
      },
      {
        name: 'CLT — arts. 58–59 (duração normal e horas suplementares)',
        url: 'https://www.planalto.gov.br/ccivil_03/decreto-lei/del5452.htm',
      },
      {
        name: 'ILOSTAT — Wages and Working Time Statistics: concepts and definitions',
        url: 'https://ilostat.ilo.org/methods/concepts-and-definitions/description-wages-and-working-time-statistics',
      },
    ],
  },
  {
    slug: 'tributos',
    title: 'Tributos',
    question: 'Quem paga a conta do Estado — e em que proporção?',
    definition:
      'Tributo é o pagamento obrigatório ao Estado para financiar serviços e transferências. Imposto não tem destino vinculado; taxa remunera serviço público específico e divisível; contribuição financia um fim definido, como a seguridade social.',
    importance:
      'A forma de tributar decide quem sustenta o Estado. Quando a arrecadação pesa sobre o consumo, quem ganha menos paga parcela maior da própria renda.',
    interpretation:
      'Quem recolhe nem sempre é quem arca: no consumo (indiretos), o imposto embutido no preço sai do bolso do consumidor. O tributo é progressivo quando a alíquota efetiva sobe com a renda, proporcional quando se mantém, regressivo quando cai. Sobre o consumo, os dados pré-reforma (POF 2017–2018) mostram tendência à regressividade: quem ganha menos gasta quase toda a renda. Sobre renda e patrimônio (diretos), pode ser progressivo, mas isenções no topo achatam a curva — o Ipea (2024) estimou a alíquota efetiva média do IR, incluído o imposto sobre o lucro, com máximo de cerca de 14%, caindo acima de R$ 1 milhão/ano: pesam dividendos isentos e a menor tributação efetiva do lucro (Simples, presumido). A reforma do consumo (EC 132/2023; LC 214/2025) muda a cobrança sem garantir progressividade — e a "carga tributária" não mostra quem paga nem quem recebe.',
    example:
      'Exemplo: duas pessoas compram os mesmos R$ 900, com R$ 90 de imposto embutido. Para quem ganha R$ 1.000, são 9% da renda; para quem ganha R$ 10.000, 0,9%. É dez vezes mais sobre a menor renda.',
    pitfalls: [
      'Confundir alíquota legal com carga efetiva: isenções e deduções mudam quanto se paga de fato.',
      'Tratar imposto como gasto voluntário: é obrigação legal, não escolha.',
      'Ler "carga tributária" como resposta completa: não diz quem paga nem quem recebe.',
      'Supor que quem recolhe é quem paga: no consumo, o custo recai sobre quem compra.',
    ],
    related: ['inflacao', 'desigualdade'],
    relatedArticles: [
      'quem-paga-a-conta',
      'como-o-orcamento-vira-politica',
      'imposto-de-renda-quem-paga-e-quem-deixa-de-pagar',
      'heranca-e-patrimonio-quanto-o-estado-cobra',
      'renuncia-fiscal-e-sonegacao-o-que-se-deixa-de-arrecadar',
      'reforma-tributaria-do-consumo-quem-ganha-com-o-cashback',
      'icms-e-guerra-fiscal-quem-paga-o-incentivo',
      'grandes-fortunas-por-que-o-imposto-nao-existe',
    ],
    monitoring:
      'Acompanhe a carga efetiva por faixa de renda, separando consumo, renda e patrimônio, e compare alíquota legal com efetiva na transição da reforma — sem prever resultados antes de medidos.',
    sources: [
      {
        name: 'Ipea — Tributação indireta e distribuição da renda',
        url: 'https://www.ipea.gov.br/cartadeconjuntura/wp-content/uploads/2023/07/230706_cc_60_nota_01_reforma_tributaria.pdf',
      },
      {
        name: 'Ipea — Progressividade tributária: diagnóstico para uma proposta de reforma',
        url: 'https://www.ipea.gov.br/cartadeconjuntura/index.php/2024/10/progressividade-tributaria-diagnostico-para-uma-proposta-de-reforma/',
      },
      {
        name: 'Receita Federal — Reforma Tributária do Consumo: marcos regulatórios',
        url: 'https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/reforma-tributaria-do-consumo/legislacao/principais-marcos-regulatorios/',
      },
    ],
  },
  {
    slug: 'propriedade',
    title: 'Propriedade',
    question: 'Quem pode usar, excluir e decidir sobre o quê?',
    definition:
      'Propriedade é o feixe de direitos de usar, gozar (desfrutar), dispor de um bem e reavê-lo de quem o possua injustamente (CC, art. 1.228). Não é posse — usar de fato sem ser dono — nem só imóvel: alcança terra, empresa e meios de produção.',
    importance:
      'Quem detém meios de produção e terra decide onde investir, quanto cobrar de aluguel e quem fica de fora. Concentrada, vira renda de poucos e moradia cara.',
    interpretation:
      'A Constituição garante a propriedade (art. 5º, XXII), mas manda que ela atenda à função social (XXIII): na cidade, às exigências do plano diretor (art. 182, § 2º); no campo, ao aproveitamento racional, ao meio ambiente e às leis trabalhistas (art. 186). O Código Civil (§ 1º) exige exercício em consonância com finalidades econômicas e sociais. Distinga bens de consumo, que servem ao uso de quem os detém, de meios de produção — terra, máquinas, empresas —, cujo controle comanda a produção e a renda de outros. A concentração aparece na renda — aluguéis e lucros de quem detém —, no preço da moradia e no poder político: quem detém terra influencia zoneamento, plano diretor e os usos permitidos.',
    example:
      'Exemplo: duas famílias disputam o mesmo imóvel. O proprietário fixa o aluguel e escolhe o inquilino; o locatário paga para usar por prazo limitado, sem transferir o domínio. A diferença não é a casa — é quem detém os direitos.',
    pitfalls: [
      'Reduzir propriedade a imóvel: empresa e terra produtiva também são propriedade.',
      'Confundir propriedade com contrato: alugar ou usar não transfere o domínio do bem.',
      'Supor direito absoluto: função social, zoneamento e lei trabalhista limitam o exercício.',
      'Tratar posse como propriedade: ocupar não torna o bem seu de imediato — usucapião é exceção com prazo e condições.',
    ],
    related: [
      'desigualdade',
      'imperialismo',
      'neocolonialismo',
      'nacionalizacao',
      'revolucao-socialista',
      'economia-planificada',
      'socialismo',
    ],
    relatedArticles: [
      'o-preco-do-aluguel',
      'quem-paga-a-conta',
      'ocupacoes-e-despejos-quem-tem-direito-de-ficar',
      'regularizacao-fundiaria-titulo-resolve',
      'heranca-e-patrimonio-quanto-o-estado-cobra',
      'grandes-fortunas-por-que-o-imposto-nao-existe',
      'imoveis-vazios-por-que-tantos',
    ],
    monitoring:
      'Acompanhe a concentração de terra e imóveis, o peso do aluguel na renda e as regras de função social (plano diretor, IPTU progressivo): quem decide os usos da cidade e do campo.',
    sources: [
      {
        name: 'Constituição Federal — arts. 5º, 182 e 186',
        url: 'https://www.planalto.gov.br/ccivil_03/constituicao/constituicao.htm',
      },
      {
        name: 'Código Civil — Lei nº 10.406/2002, art. 1.228 (função social da propriedade)',
        url: 'https://www.planalto.gov.br/ccivil_03/leis/2002/l10406compilada.htm',
      },
    ],
  },
  {
    slug: 'lucro',
    title: 'Lucro',
    question: 'Depois de pagos custos e impostos, quem fica com a sobra?',
    definition:
      'Lucro é a sobra da empresa no período: receitas menos custos, despesas e impostos. Nas Contas Nacionais, o parente próximo é o excedente operacional bruto (EOB) — saldo do valor adicionado após remuneração dos empregados e impostos sobre a produção.',
    importance:
      'O lucro decide investimentos, preços e a repartição do que foi produzido. Onde nasce — trabalho, mercado cativo, posição financeira — muda quem ganha com o crescimento.',
    interpretation:
      'Separe a medida da empresa e a da economia. O lucro contábil é o resultado registrado pela firma. O EOB é o saldo da geração da renda das empresas: remuneração do capital após empregados e impostos sobre a produção. O rendimento misto é o saldo das famílias produtoras — autônomos e empregadores sem sociedade —, e mistura trabalho e capital próprios; daí o nome separado. O lucro não tem causa única: vem de inovação, escala, poder de mercado, posição financeira (juros, aluguel) e apropriação do trabalho alheio. Ele mostra a sobra, não as vias nem quem a apropriou.',
    example:
      'Exemplo: uma firma vende R$ 100 mil, paga R$ 60 mil de insumos e salários, R$ 10 mil de impostos e R$ 5 mil de juros. A sobra é R$ 25 mil — o lucro do período, não o faturamento de R$ 100 mil.',
    pitfalls: [
      'Confundir faturamento com lucro: receita alta com custo maior pode gerar sobra zero ou negativa.',
      'Ler o lucro do dono como salário: no autônomo, o rendimento misto mistura trabalho e capital.',
      'Atribuir todo lucro à eficiência: poder de mercado e posição financeira também geram sobra.',
      'Supor que lucro alto é sempre produtividade: preço maior sem produzir mais também eleva a sobra.',
    ],
    related: ['propriedade', 'desigualdade'],
    relatedArticles: ['economia-e-gente', 'quem-paga-a-conta'],
    monitoring:
      'Compare EOB, rendimento misto e remuneração dos empregados nas Contas Nacionais: a sobra agregada não diz, sozinha, se veio de produtividade, de preços ou de salários contidos.',
    sources: [
      {
        name: 'IBGE — Sistema de Contas Nacionais: Brasil (geração e distribuição primária da renda)',
        url: 'https://www.ibge.gov.br/estatisticas/economicas/contas-nacionais/9052-sistema-de-contas-nacionais-brasil.html',
      },
      {
        name: 'IBGE — Produto Interno Bruto',
        url: 'https://www.ibge.gov.br/explica/pib.php',
      },
    ],
  },
  {
    slug: 'mais-valia',
    title: 'Mais-valia',
    question: 'Quem produz o valor — e quem fica com a sobra?',
    definition:
      'Mais-valia é o trabalho excedente: o tempo que produz valor acima do custo de reproduzir a força de trabalho — além do salário. É categoria analítica de Marx, não um xingamento a um empregador concreto.',
    importance:
      'Nomeia a diferença entre o que o trabalho produz e o que volta como salário — a pergunta de onde vem a sobra que financia lucros, juros e aluguéis.',
    interpretation:
      'Para Marx, o salário cobre a reprodução da força de trabalho. Mas um dia inteiro produz mais valor do que esses bens custam. O tempo necessário repõe o salário; o excedente, apropriado sem equivalente, é a mais-valia — fonte do lucro no marco marxiano. A crítica marginalista rejeita a teoria do valor-trabalho (o trabalho é heterogêneo; terra e matéria-prima têm preço sem produção) e lê o lucro como retorno ao capital e à produtividade. Cohen e Roemer respondem sem depender dela: exploração é a troca desigual — mais horas trabalhadas do que as incorporadas nos bens que o salário compra. As Contas Nacionais não a isolam: remuneração, rendimento misto e EOB não separam a origem da sobra. Mais-valia, assim, não é lucro contábil nem EOB: é a explicação proposta para a origem da sobra.',
    example:
      'Exemplo: se os bens de um dia de vida custam 4 horas de trabalho socialmente necessário, metade de uma jornada de 8 horas repõe o salário; a outra metade é trabalho excedente.',
    pitfalls: [
      'Tratar mais-valia como sinônimo de lucro: é a explicação marxiana da sobra, não a sobra medida.',
      'Lê-la como acusação moral: descreve uma relação econômica, não a intenção de um patrão.',
      'Confundir com salário baixo pontual: no marco, haveria excedente mesmo com salário de mercado.',
      'Supor que as Contas Nacionais a medem: o EOB agrega fontes que o conceito separa analiticamente.',
    ],
    related: ['propriedade', 'lucro'],
    relatedArticles: [
      'economia-e-gente',
      'um-dia-de-descanso-nao-basta',
      'terceirizacao-quem-contrata-quem',
      'custos-do-trabalho-por-app-quem-paga',
    ],
    monitoring:
      'Acompanhe remuneração, rendimento misto e EOB nas Contas Nacionais e salários frente à produtividade: o conceito se discute na repartição, não num índice oficial.',
    sources: [
      {
        name: 'Stanford Encyclopedia of Philosophy — Karl Marx (teoria do valor e exploração)',
        url: 'https://plato.stanford.edu/entries/marx/',
      },
      {
        name: 'IBGE — Sistema de Contas Nacionais: Brasil',
        url: 'https://www.ibge.gov.br/estatisticas/economicas/contas-nacionais/9052-sistema-de-contas-nacionais-brasil.html',
      },
    ],
  },
  {
    slug: 'estado',
    title: 'Estado',
    question: 'Quem decide — e com que poder sobre o território?',
    definition:
      'Estado é o conjunto de instituições que, num território, arrecada, legisla e impõe decisões — na formulação de Weber, reivindica o monopólio do uso legítimo da força. Não é o governo de plantão nem um bloco único.',
    importance:
      'Quem diz "o Estado" sem distinguir os órgãos esconde quem decidiu. Separar Estado, governo, país e nação permite cobrar a decisão certa — e ver arrecadação, serviço e coerção como funções disputadas, não de um prestador neutro.',
    interpretation:
      'A Constituição forma a República pela união de Estados e Municípios, funda-a na soberania e na cidadania (art. 1º) e reparte o poder entre Legislativo, Executivo e Judiciário (art. 2º). Governo é quem ocupa o Executivo num período e muda a cada eleição; o Estado permanece. País é território e população; nação é a comunidade política que se reconhece como tal — nenhum dos dois é sinônimo de Estado. Nem o Estado age como bloco: Congresso autoriza o orçamento, o Executivo o executa, o Judiciário pode invalidar atos. Nas Contas Nacionais, "governo" é o setor que arrecada e gasta; mas o Estado também define moeda, lei e coerção — não se resume ao gasto público.',
    example:
      'Exemplo: o orçamento anual vira lei no Congresso, é executado por ministérios e pago pelo Tesouro; se um órgão é omisso, outro pode ser cobrado judicialmente. Dizer "o Estado falhou" apaga essa cadeia — e quem nela falhou.',
    pitfalls: [
      'Confundir Estado com governo: o segundo passa; o primeiro é o arranjo institucional que permanece.',
      'Tratar como bloco homogêneo: poderes e entes federativos divergem e se limitam.',
      'Reduzir a prestador de serviços: além de serviços, tributa, legisla, regula e usa coerção.',
      'Misturar país, nação e Estado: território, identidade e instituição política não são sinônimos.',
    ],
    related: [
      'divida-publica',
      'deficit',
      'imperialismo',
      'soberania',
      'revolucao-socialista',
      'economia-planificada',
    ],
    relatedArticles: [
      'quem-decide-a-politica-economica',
      'como-o-orcamento-vira-politica',
      'ocupacoes-e-despejos-quem-tem-direito-de-ficar',
      'minha-casa-minha-vida-para-quem-funciona',
      'locacao-social-quem-entra-na-fila',
      'renuncia-fiscal-e-sonegacao-o-que-se-deixa-de-arrecadar',
    ],
    monitoring:
      'Diante de uma decisão pública, pergunte qual órgão decidiu, com que receita e sob qual lei — e siga o orçamento e a execução, não uma vontade única.',
    sources: [
      {
        name: 'Constituição Federal — arts. 1º a 4º',
        url: 'https://www.planalto.gov.br/ccivil_03/constituicao/constituicao.htm',
      },
      {
        name: 'Stanford Encyclopedia of Philosophy — Max Weber (definição de Estado)',
        url: 'https://plato.stanford.edu/entries/weber/',
      },
      {
        name: 'IBGE — Sistema de Contas Nacionais: Brasil (setor institucional governo)',
        url: 'https://www.ibge.gov.br/estatisticas/economicas/contas-nacionais/9052-sistema-de-contas-nacionais-brasil.html',
      },
      {
        name: 'Portal da Transparência — Orçamento Nacional',
        url: 'https://www.gov.br/pt-br/temas/transparencia-fiscal-orcamento-nacional',
      },
    ],
  },
  {
    slug: 'democracia',
    title: 'Democracia',
    question: 'Quem decide — e quem pode contestar a decisão?',
    definition:
      'Democracia é o regime em que decisões coletivas são tomadas com igualdade política essencial: os governados elegem representantes, contestam o governo e podem substituí-lo. No Brasil, pelo sufrágio universal e voto direto e secreto, de igual valor — e também por plebiscito, referendo e iniciativa popular (CF, art. 14).',
    importance:
      'O regime decide como orçamento, serviços e juros são escolhidos e contestados. Sem ele, governantes não são trocados pelo voto; com ele, ainda é preciso que a igualdade do voto vire igualdade de influência.',
    interpretation:
      'Separe regime de resultado. Como regime, democracia exige eleições livres e periódicas, liberdades de expressão e associação, separação de poderes (CF, art. 2º) e oposição com chance real de vencer. Igualdade e bem-estar são resultados substantivos: um regime democrático pode não entregá-los, e um governo autoritário pode entregar um benefício pontual — nenhum dos dois fatos redefine o regime. Entre voto e decisão há mediações — representação, financiamento de campanha, informação — que pesam desigualmente; por isso o TSE divulga candidaturas e contas eleitorais. Eleições são necessárias, mas insuficientes: sem elas não há soberania popular (art. 14); com elas, quem vota pode seguir sem tempo, recursos ou informação para influenciar o orçamento entre pleitos.',
    example:
      'Exemplo: dois candidatos com o mesmo tempo de propaganda, mas orçamentos de campanha muito diferentes. O voto vale igual; ser ouvido, não. A prestação de contas do TSE torna essa distância mensurável.',
    pitfalls: [
      'Chamar de democrático só o resultado aprovado: regime e resultado não se confundem.',
      'Reduzir democracia ao dia da eleição: contestação e controle entre pleitos são parte do regime.',
      'Supor voto igual = influência igual: financiamento e informação distribuem a voz.',
      'Confundir maioria eleitoral com maioria em cada política: a representação filtra decisões.',
    ],
    related: ['estado', 'desigualdade', 'desinformacao', 'revolucao-socialista'],
    relatedArticles: ['quem-decide-a-politica-economica', 'como-o-orcamento-vira-politica'],
    monitoring:
      'Acompanhe regras, financiamento e contas eleitorais (TSE) e quem é eleito: o regime se mede nas garantias de contestar, não num pleito isolado.',
    sources: [
      {
        name: 'Constituição Federal — arts. 1º, 14 e 61',
        url: 'https://www.planalto.gov.br/ccivil_03/constituicao/constituicao.htm',
      },
      {
        name: 'Stanford Encyclopedia of Philosophy — Democracy',
        url: 'https://plato.stanford.edu/entries/democracy/',
      },
      {
        name: 'TSE — Portal de Dados Abertos',
        url: 'https://dadosabertos.tse.jus.br/',
      },
      {
        name: 'TSE — Divulgação de Candidaturas e Contas Eleitorais',
        url: 'https://divulgacandcontas.tse.jus.br/',
      },
    ],
  },
  {
    slug: 'servico-publico',
    title: 'Serviço público',
    question: 'Quem deve garantir — e quem paga a conta do serviço?',
    definition:
      'Serviço público é a atividade que a Constituição encarrega ao Poder Público: prestá-la diretamente ou delegá-la por concessão ou permissão, delegação sempre mediante licitação (art. 175). Público qualifica a incumbência e o regime: não quer dizer estatal, nem gratuito.',
    importance:
      'Saúde, saneamento, transporte e energia chegam à vida por essa categoria. Quem paga — tributo geral ou tarifa — e sob quais princípios muda quem consegue usar, com que continuidade e a que preço.',
    interpretation:
      'Toda concessão ou permissão pressupõe serviço adequado — regularidade, continuidade, eficiência, segurança, atualidade, generalidade, cortesia e modicidade das tarifas (Lei 8.987/95, art. 6º e § 1º). Na saúde, a Lei 8.080/90 impõe universalidade e integralidade (art. 7º, I e II) a um sistema que inclui serviços privados contratados ou conveniados. Financiado por tributos, o custo se distribui pela arrecadação — mais ou menos progressiva conforme o tributo; por tarifa, paga quem usa, o que pode excluir quem não pode pagar, salvo subsídio e tarifa social em lei e contrato. Atividade econômica explorada pelo Estado, por empresa pública ou sociedade de economia mista, submete-se em regra ao regime jurídico próprio das empresas privadas (CF, art. 173, § 1º, II); serviço público, mesmo delegado, carrega deveres de continuidade e modicidade.',
    example:
      'Exemplo: o SUS atende qualquer pessoa sem cobrar no balcão — universalidade financiada por tributos; já o transporte coletivo delegado cobra tarifa. Nos dois casos a incumbência é pública; o pagamento muda.',
    pitfalls: [
      'Supor que público significa estatal: concessão e permissão são delegações previstas no art. 175.',
      'Supor que público significa gratuito: serviço tarifado continua público sob regime legal.',
      'Tratar concessão como venda: há prazo, fiscalização e caducidade previstos em lei e contrato.',
      'Ignorar quem paga: tributo dilui o custo; tarifa concentra em quem usa.',
    ],
    related: ['estado', 'tributos'],
    relatedArticles: [
      'como-o-orcamento-vira-politica',
      'quem-paga-a-conta',
      'tarifa-zero-quem-paga-o-onibus',
      'saneamento-agua-e-esgoto-como-fronteira',
      'praca-parque-e-lazer-quem-acessa',
      'minha-casa-minha-vida-para-quem-funciona',
      'locacao-social-quem-entra-na-fila',
      'renuncia-fiscal-e-sonegacao-o-que-se-deixa-de-arrecadar',
      'favelas-como-o-estado-conta-e-intervem',
    ],
    monitoring:
      'Acompanhe cobertura, continuidade, tarifas e subsídios por serviço: o princípio no papel só aparece no acesso real de cada grupo.',
    sources: [
      {
        name: 'Constituição Federal — arts. 6º, 173, 175 e 196 e seguintes',
        url: 'https://www.planalto.gov.br/ccivil_03/constituicao/constituicao.htm',
      },
      {
        name: 'Lei nº 8.987/1995 — concessões e permissões de serviços públicos',
        url: 'https://www.planalto.gov.br/ccivil_03/leis/l8987cons.htm',
      },
      {
        name: 'Lei nº 8.080/1990 — Lei Orgânica da Saúde (SUS)',
        url: 'https://www.planalto.gov.br/ccivil_03/leis/l8080.htm',
      },
    ],
  },
  {
    slug: 'privatizacao',
    title: 'Privatização',
    question: 'Vendeu o controle, delegou o serviço — ou só abriu o capital?',
    definition:
      'Privatização é transferir ao setor privado o controle de uma estatal ou a execução de um serviço. Desestatização é o nome legal do processo (Lei 9.491/97): alienar o controle acionário, abrir o capital ou delegar o serviço.',
    importance:
      'O formato decide o que muda: quem controla, quem recebe as receitas, quanto se paga e quais empregos ficam. Chamar tudo de "venda" mistura formatos com efeitos distintos sobre preço e regulação.',
    interpretation:
      'A Lei 9.491/97 define desestatização como alienar a preponderância e a maioria dos administradores, ou transferir serviços ao setor privado (art. 2º, § 1º). Modalidades: alienação de controle, abertura de capital — que pode manter o controle público — e concessão (art. 4º). Concessão pode ser desestatização do serviço sem venda de controle: serviço público delegado por prazo, com tarifa e fiscalização. Permissão é delegação precária, por contrato de adesão revogável (Lei 8.987/95, arts. 2º, IV, e 40). PPP: patrocinada soma contraprestação pública à tarifa; administrativa é paga pelo Poder Público (Lei 11.079/2004, art. 2º). Na venda, mudam acionistas, gestão e receitas, e o comprador pode reorganizar empregos na lei trabalhista; na concessão, mudam executor e remuneração, mas titularidade e regulação ficam públicas.',
    example:
      'Exemplo: vender o controle de uma estatal transfere ações e gestão ao comprador; conceder uma rodovia mantém serviço público sob contrato, prazo e tarifa regulada. "Privatizou" sozinho não diz qual dos dois.',
    pitfalls: [
      'Chamar toda concessão de privatização: sem alienação de controle, há delegação, não venda.',
      'Supor que vender dispensa regulação: setor regulado continua sob agência, lei e contrato.',
      'Usar um caso como regra: controle, prazo, tarifa e emprego mudam caso a caso.',
      'Confundir abertura de capital com perda de controle: são operações distintas.',
    ],
    related: ['estado', 'servico-publico'],
    relatedArticles: [
      'como-o-orcamento-vira-politica',
      'quem-decide-a-politica-economica',
      'saneamento-agua-e-esgoto-como-fronteira',
    ],
    monitoring:
      'Identifique o formato no ato oficial e acompanhe controle, tarifa, subsídio e empregos.',
    sources: [
      {
        name: 'Lei nº 9.491/1997 — Programa Nacional de Desestatização',
        url: 'https://www.planalto.gov.br/ccivil_03/leis/l9491.htm',
      },
      {
        name: 'Lei nº 8.987/1995 — concessões e permissões de serviços públicos',
        url: 'https://www.planalto.gov.br/ccivil_03/leis/l8987cons.htm',
      },
      {
        name: 'Lei nº 11.079/2004 — parcerias público-privadas',
        url: 'https://www.planalto.gov.br/ccivil_03/_ato2004-2006/2004/lei/l11079.htm',
      },
    ],
  },
  {
    slug: 'federalismo',
    title: 'Federalismo',
    question: 'Quem arrecada, quem recebe e quem executa o serviço?',
    definition:
      'Federalismo é o arranjo em que União, estados, Distrito Federal e municípios são autônomos, cada um com competências próprias e partilhadas sobre território, leis, tributos e serviços (CF, art. 18). Autonomia não é soberania separada: é autogoverno dentro de uma federação.',
    importance:
      'Ele decide quem arrecada, quem recebe transferências e quem executa saúde, escola e transporte. Sem entender a repartição, parece que o município "não fez" o serviço — quando faltou recurso transferido, não vontade local.',
    interpretation:
      'A Constituição atribui impostos a cada ente (arts. 153 a 156) e reparte receitas: a União entrega 21,5% da arrecadação de IR/IPI ao FPE e 22,5% ao FPM (art. 159, I), e estados transferem 25% do ICMS aos municípios (art. 158, IV). Competência tributária é o poder de instituir e cobrar o imposto; arrecadação é o que se recolhe na base econômica de cada ente; repartição é a parcela transferida por regra constitucional. Como a base econômica é desigual, quem arrecada mais não é quem mais precisa gastar: o município executa atenção básica e ensino fundamental com receita própria pequena e transferências grandes.',
    example:
      'Exemplo: uma UBS é mantida pelo município, mas financiada por transferências federais e estaduais e por receita própria repartida. Cobrar a prefeitura como se ela arrecadasse como a União ignora o desenho federativo.',
    pitfalls: [
      'Tratar descentralização como autonomia financeira: executar sem arrecadar na mesma proporção é descentralizar o gasto.',
      'Supor que quem mais tributa é quem mais executa: a repartição existe porque a base é desigual.',
      'Confundir competência tributária com arrecadação: ter o imposto não garante a mesma base econômica.',
      'Ler transferência como favor: FPE e FPM são repartição constitucional, não repasse discricionário.',
    ],
    related: ['estado', 'tributos'],
    relatedArticles: [
      'como-o-orcamento-vira-politica',
      'quem-paga-a-conta',
      'tarifa-zero-quem-paga-o-onibus',
      'trilhos-e-periferia-onde-o-investimento-chega',
      'icms-e-guerra-fiscal-quem-paga-o-incentivo',
    ],
    monitoring:
      'Acompanhe, por ente, receita própria, transferências recebidas e gasto executado em saúde e educação: autonomia se mede nos três.',
    sources: [
      {
        name: 'Constituição Federal — arts. 18 a 33 e 145 a 162',
        url: 'https://www.planalto.gov.br/ccivil_03/constituicao/constituicao.htm',
      },
      {
        name: 'Portal da Transparência — Orçamento Nacional',
        url: 'https://www.gov.br/pt-br/temas/transparencia-fiscal-orcamento-nacional',
      },
      {
        name: 'IBGE — Sistema de Contas Nacionais: Brasil',
        url: 'https://www.ibge.gov.br/estatisticas/economicas/contas-nacionais/9052-sistema-de-contas-nacionais-brasil.html',
      },
    ],
  },
  {
    slug: 'trabalho',
    title: 'Trabalho',
    question: 'Trabalhar é só ter emprego com salário?',
    definition:
      'Trabalho é produzir bens ou prestar serviços para si ou para terceiros — remunerado ou não. Emprego é uma forma: trabalho para outrem em troca de pagamento ou lucro. Cuidado e afazeres não remunerados, produção para autoconsumo e voluntariado são trabalho, mas não emprego.',
    importance:
      'A taxa de desemprego mede emprego e procura por ele. O trabalho sem salário — casa, cuidado, autoconsumo — sustenta a vida sem entrar na ocupação: a pessoa só é desocupada se disponível e procurando inserção.',
    interpretation:
      'A PNAD Contínua mede o trabalho em ocupação: remunerado em dinheiro ou benefícios, ou sem remuneração direta em ajuda à atividade econômica de membro do domicílio. Separadamente, investiga outras formas — produção para o próprio consumo e construção para o próprio uso, afazeres domésticos e cuidado não remunerados, voluntariado (19ª CIET/OIT). Elas não entram na ocupação; na taxa de desemprego, contam as pessoas sem ocupação, disponíveis e procurando inserção — mesmo que façam trabalho não remunerado. Logo, "ocupado" não é sinônimo de "trabalhou": quem só fez trabalho não remunerado está fora da ocupação.',
    example:
      'Exemplo: quem cozinha, lava roupa e cuida dos filhos o dia todo, sem salário, trabalhou o dia inteiro — mas, sem procurar inserção remunerada, não é ocupada nem desocupada na PNAD: seu trabalho aparece em outras formas.',
    pitfalls: [
      'Chamar de "não trabalha" quem faz cuidado e afazeres: é trabalho não remunerado, invisível só à taxa de emprego.',
      'Confundir ocupação com emprego formal: conta própria e ajuda familiar sem remuneração direta também ocupam.',
      'Ler a taxa de desemprego como termômetro do trabalho total: ela ignora autoconsumo e cuidado.',
      'Supor uma forma por vez: a mesma pessoa combina emprego e trabalho não remunerado em casa.',
    ],
    related: ['informalidade', 'jornada-de-trabalho'],
    relatedArticles: [
      'quem-controla-a-fila-do-app',
      'duas-horas-por-dia',
      'terceirizacao-quem-contrata-quem',
      'rotatividade-por-que-a-porta-gira',
      'motorista-e-entregador-empregado-ou-autonomo',
      'custos-do-trabalho-por-app-quem-paga',
      'ia-e-automacao-os-empregos-de-quem',
      'sindicato-de-entregador-negociar-com-algoritmo',
      'acidentes-de-transito-quem-morre-nas-ruas',
      'quem-decide-a-nota-e-o-bloqueio',
    ],
    monitoring:
      'Leia a ocupação junto das outras formas: horas de cuidado, afazeres e autoconsumo — o trabalho total é maior que o emprego.',
    sources: [
      {
        name: 'IBGE — PNAD Contínua: trabalho e rendimento',
        url: 'https://www.ibge.gov.br/estatisticas/sociais/trabalho/17270-pnad-continua.html',
      },
      {
        name: 'IBGE — PNAD Contínua: Outras formas de trabalho 2025 (informativo)',
        url: 'https://biblioteca.ibge.gov.br/visualizacao/livros/liv102383_informativo.pdf',
      },
      {
        name: 'ILOSTAT — Measuring unpaid domestic and care work',
        url: 'https://ilostat.ilo.org/topics/unpaid-work/measuring-unpaid-domestic-and-care-work',
      },
    ],
  },
  {
    slug: 'merito',
    title: 'Mérito',
    question: 'Esforço basta para explicar quem ganha o quê?',
    definition:
      'Mérito é a combinação de esforço e talento que, numa distribuição, justificaria recompensar mais quem mais contribuiu. Merecer é ter direito a um resultado por agir de certo modo; como as recompensas são distribuídas é outra questão — de oportunidade, necessidade e poder.',
    importance:
      'A palavra aparece para justificar salário, vaga e nota: "mereceu". Sem separar esforço, talento e circunstâncias, o elogio vira explicação completa da desigualdade — e a crítica vira negação de que esforço conte.',
    interpretation:
      'Posições diferentes disputam o mesmo termo. Meritocratas leem mérito como esforço e talento aplicados, com largada igual para todos — na metáfora da corrida, medalha para quem chega primeiro sem vantagem de saída. Rawls objeta que talentos e família são loterias naturais e sociais: ninguém merece as bases do próprio merecimento. Os igualitaristas da sorte (Cohen, Roemer) distinguem circunstâncias — que a pessoa não escolhe: família, país, saúde, discriminação — de escolhas pelas quais responde; desigualdades legítimas viriam só das segundas. Nem por isso o esforço some: ele explica diferenças dentro de circunstâncias parecidas, mas não carrega sozinho a justificativa da distribuição inteira.',
    example:
      'Exemplo: numa corrida com largada igual, vencer por treino merece a medalha. Se alguns largam metros à frente por nascimento, a mesma vitória não prova esforço maior — prova também vantagem de saída.',
    pitfalls: [
      'Tratar mérito como número único: esforço, talento, contribuição e custo são bases diferentes de merecimento.',
      'Atribuir o resultado inteiro ao esforço: ignora família, saúde, herança e discriminação.',
      'Dizer "mobilidade zero": mobilidade existe e varia; o problema é quanto a origem prediz o destino.',
      'Concluir "ninguém merece nada": negar qualquer papel do esforço apaga agência e escolhas reais.',
    ],
    related: ['desigualdade', 'renda-real'],
    relatedArticles: ['economia-e-gente', 'quem-paga-a-conta'],
    monitoring:
      'Ao ler uma justificativa por mérito, pergunte: esforço de quem, medido como, a partir de qual largada — e o que a origem explica.',
    sources: [
      {
        name: 'Stanford Encyclopedia of Philosophy — Meritocracy',
        url: 'https://plato.stanford.edu/entries/meritocracy/',
      },
      {
        name: 'Stanford Encyclopedia of Philosophy — Distributive Justice',
        url: 'https://plato.stanford.edu/entries/justice-distributive/',
      },
      {
        name: 'IBGE — PNAD Contínua: trabalho e rendimento',
        url: 'https://www.ibge.gov.br/estatisticas/sociais/trabalho/17270-pnad-continua.html',
      },
    ],
  },
  {
    slug: 'cuidado',
    title: 'Cuidado',
    question: 'Quem sustenta a vida diária — e por que isso não aparece no PIB?',
    definition:
      'Cuidado é o trabalho de produzir bem-estar a outras pessoas: alimentar, dar banho ou remédio, acompanhar à escola ou ao médico. Direto quando é atenção à pessoa; indireto, quando sustenta quem cuida — cozinhar, limpar, lavar. Pode ser remunerado ou não.',
    importance:
      'Sem cuidado não há quem estude, trabalhe ou descanse: ele reproduz a vida diária. Mas, sem salário, fica fora do PIB e recai desproporcionalmente sobre as mulheres.',
    interpretation:
      'O cuidado não remunerado fica fora da fronteira de produção das Contas Nacionais: o SCN 2008 conta serviços vendidos no mercado — inclusive o cuidado pago contratado —, mas não os serviços domésticos e de cuidado sem remuneração no domicílio ou para parentes. A PNAD Contínua mede essas outras formas à parte. Em 2025, entre quem realizou trabalho doméstico ou de cuidado não remunerado, as mulheres dedicaram 25,0 horas semanais e os homens, 12,9; o cuidado foi realizado por 29,0% das mulheres e 14,9% dos homens de 14 anos ou mais. Os dados mostram distribuição desigual de tempo, não intensidade nem qualidade.',
    example:
      'Exemplo: acompanhar uma criança à escola, dar remédio a um idoso e preparar a comida são cuidado direto e indireto — sem salário, não entram no PIB; com cuidadora contratada, entram como serviço pago.',
    pitfalls: [
      'Reduzir cuidado a carinho ou vocação: é trabalho com tarefas e desgaste, tenha ou não vínculo afetivo.',
      'Chamar de "ajuda" o trabalho não remunerado: sustenta a casa e quem sai para o emprego.',
      'Supor que só mulheres cuidam "naturalmente": a divisão é social, mensurável e varia por cor e renda.',
      'Ler "fora do PIB" como "sem valor": a fronteira descreve a medida, não a importância.',
    ],
    related: ['informalidade', 'jornada-de-trabalho'],
    relatedArticles: [
      'por-que-o-cuidado-nao-aparece-no-pib',
      'duas-horas-por-dia',
      'corticos-e-aluguel-informal-a-moradia-fora-do-contrato',
      'teletrabalho-quem-paga-o-escritorio-em-casa',
    ],
    monitoring:
      'Acompanhe horas e taxas de cuidado não remunerado por sexo e cor na PNAD: sem isso, o tempo de quem cuida segue invisível.',
    sources: [
      {
        name: 'IBGE — PNAD Contínua: Outras formas de trabalho 2025 (informativo)',
        url: 'https://biblioteca.ibge.gov.br/visualizacao/livros/liv102383_informativo.pdf',
      },
      {
        name: 'IBGE — Agência de Notícias: trabalho doméstico e de cuidado em 2025',
        url: 'https://agenciadenoticias.ibge.gov.br/agencia-noticias/2012-agencia-de-noticias/noticias/49093-mulheres-gastaram-12-horas-semanais-a-mais-que-os-homens-com-trabalho-domestico-e-de-cuidado-em-2025',
      },
      {
        name: 'ILOSTAT — Measuring unpaid domestic and care work',
        url: 'https://ilostat.ilo.org/topics/unpaid-work/measuring-unpaid-domestic-and-care-work',
      },
    ],
  },
  {
    slug: 'aluguel',
    title: 'Aluguel e moradia',
    question: 'Quanto do orçamento fica com o teto — e por quê?',
    definition:
      'Aluguel é o preço do uso temporário de um imóvel: paga-se por morar ou trabalhar nele por um prazo, sem transferir a propriedade. Ônus excessivo é quando esse preço passa de 30% da renda familiar, no recorte usado pelo déficit habitacional.',
    importance:
      'Para quem não é proprietário, o aluguel é a maior linha do orçamento — e a que mais pressiona comida, transporte e poupança. Entender as medidas de moradia evita somar fenômenos distintos como se fossem um só.',
    interpretation:
      'Separe quatro coisas. Aluguel é preço de uso, fixado em contrato e reajustado por índice e prazo. Ônus excessivo é proporção da renda: a Fundação João Pinheiro conta domicílios urbanos de até três salários mínimos gastando mais de 30% em aluguel — 3.587.777 em 2024, maior componente do déficit habitacional (5.773.983 domicílios, 7,4% dos ocupados). Déficit soma ônus excessivo, habitação precária e coabitação: mede famílias sem moradia adequada. Domicílio vago, no Censo 2022, é unidade sem morador habitual — pode estar em reforma, disputa ou fora do alcance da renda; vagos e déficit não se cancelam.',
    example:
      'Exemplo: família com renda de R$ 3.000 e aluguel de R$ 1.050 gasta 35% em moradia — ônus excessivo pelo recorte. Outra, com o mesmo aluguel sobre R$ 6.000, gasta 17,5%: o preço é igual, o ônus não.',
    pitfalls: [
      'Somar déficit e domicílios vagos como se se cancelassem: fenômenos diferentes, em lugares diferentes.',
      'Tratar aluguel como preço de venda: um é uso por prazo; o outro, transferência da propriedade.',
      'Usar a média nacional como preço da cidade: localização e condições do imóvel mudam o valor.',
      'Concluir que imóvel vazio resolve o déficit: pode estar em disputa, reforma ou fora do alcance da renda.',
    ],
    related: ['inflacao', 'renda-real', 'desigualdade'],
    relatedArticles: [
      'o-preco-do-aluguel',
      'a-inflacao-nao-pesa-igual',
      'deficit-habitacional-o-que-o-numero-mede',
      'imoveis-vazios-por-que-tantos',
      'favelas-como-o-estado-conta-e-intervem',
      'ocupacoes-e-despejos-quem-tem-direito-de-ficar',
      'minha-casa-minha-vida-para-quem-funciona',
      'financiamento-da-casa-propria-quem-paga-o-juro',
      'corticos-e-aluguel-informal-a-moradia-fora-do-contrato',
      'locacao-social-quem-entra-na-fila',
      'regularizacao-fundiaria-titulo-resolve',
      'quem-mora-onde-segregacao-e-distancia',
    ],
    monitoring:
      'Acompanhe déficit e ônus excessivo (FJP), vagos (Censo/PNAD) e o peso do aluguel por faixa de renda.',
    sources: [
      {
        name: 'Fundação João Pinheiro — Déficit Habitacional no Brasil 2024',
        url: 'https://fjp.mg.gov.br/deficit-habitacional-recua-34-no-brasil-e-soma-5-773-983-domicilios/',
      },
      {
        name: 'IBGE — Censo Demográfico 2022: População e domicílios — primeiros resultados',
        url: 'https://www.ibge.gov.br/biblioteca/visualizacao/livros/liv102011.pdf',
      },
      {
        name: 'Estatuto da Cidade — Lei nº 10.257/2001',
        url: 'https://www.planalto.gov.br/ccivil_03/leis/leis_2001/l10257.htm',
      },
    ],
  },
  {
    slug: 'trabalho-por-aplicativo',
    title: 'Trabalho por aplicativo',
    question: 'Escolher quando abrir o app é o mesmo que controlar o trabalho?',
    definition:
      'Trabalho por aplicativo é aquele em que uma plataforma digital organiza o encontro entre quem presta o serviço e quem o procura: distribui tarefas, define preço e pagamento, registra avaliações e pode limitar o acesso às próximas chamadas. É classificação estatística e arranjo de controle — não decide, por si, se há vínculo de emprego.',
    importance:
      'Em 2025, plataformizados no trabalho principal trabalharam 44,7 horas semanais contra 39,3 dos não plataformizados do setor privado, com rendimento mensal médio praticamente igual (R$ 3.147 e R$ 3.148) — logo, menos por hora: R$ 16,20 contra R$ 18,40 (IBGE, estatísticas experimentais, que não mostram diferenças entre ocupações e plataformas nem provam causa).',
    interpretation:
      'A plataforma controla acesso, preço, prazo e reputação; em transporte e entrega, por exemplo, o trabalhador pode arcar com veículo, combustível, manutenção, telefone e tempo de espera. Por isso a renda precisa ser lida depois dos custos e por hora, não só por mês ou por corrida. Nem "autonomia total" nem ausência de qualquer escolha: quem escolhe quando se conectar ainda pode ter pouco controle sobre preço, avaliação e desativação. A classificação do IBGE não se equipara à informalidade: há plataformizados com e sem proteção, e o rótulo estatístico não resolve a natureza jurídica de cada relação.',
    example:
      'Exemplo: um entregador fica duas horas conectado para completar dez entregas. Se o app paga por entrega, as horas de espera diluem o ganho por hora — invisível no valor mensal, visível na jornada.',
    pitfalls: [
      'Chamar de "autônomo" e encerrar a conversa: autonomia de horário não é controle sobre preço e regras.',
      'Tratar o app como só um intermédio neutro: ele distribui tarefas e registra avaliações que afetam o acesso.',
      'Ler o rendimento mensal sem dividir pelas horas e custos: a conta muda.',
      'Confundir classificação estatística com vínculo jurídico: são perguntas diferentes.',
    ],
    related: ['informalidade', 'renda-real'],
    relatedArticles: [
      'quem-controla-a-fila-do-app',
      'um-dia-de-descanso-nao-basta',
      'quanto-ganha-quem-roda-por-app',
      'motorista-e-entregador-empregado-ou-autonomo',
      'quem-decide-a-nota-e-o-bloqueio',
      'custos-do-trabalho-por-app-quem-paga',
      'tempo-logado-e-espera-quando-o-app-paga',
      'dados-e-vigilancia-o-que-o-app-sabe',
      'ia-e-automacao-os-empregos-de-quem',
      'sindicato-de-entregador-negociar-com-algoritmo',
      'teletrabalho-quem-paga-o-escritorio-em-casa',
    ],
    monitoring:
      'Acompanhe jornada, rendimento por hora e custos do IBGE e as regras de distribuição e desativação das plataformas.',
    sources: [
      {
        name: 'IBGE — PNAD Contínua: trabalho por meio de plataformas digitais 2025',
        url: 'https://www.ibge.gov.br/estatisticas/sociais/trabalho/17270-pnad-continua.html?=&t=publicacoes',
      },
      {
        name: 'IBGE — Trabalho por meio de plataformas digitais 2024',
        url: 'https://agenciadenoticias.ibge.gov.br/media/com_mediaibge/arquivos/59722d4ac24bd853f52f54f12b9514f7.pdf',
      },
      {
        name: 'OIT — Gestão algorítmica do trabalho',
        url: 'https://www.ilo.org/publications/algorithmic-management-work-and-its-implications-different-contexts',
      },
    ],
  },
  {
    slug: 'pof',
    title: 'POF (Pesquisa de Orçamentos Familiares)',
    question: 'Quem mede quanto as famílias gastam — e em quê?',
    definition:
      'POF é a Pesquisa de Orçamentos Familiares do IBGE: levanta rendimentos, despesas e condições de vida das famílias por um período, para saber como vivem e gastam — não para medir variação de preços.',
    importance:
      'É a base para saber quanto do orçamento vai para comida, moradia e saúde em cada faixa de renda — e para ponderar índices de preços como o IPCA. Sem ela, discutimos inflação média sem saber para quem ela pesa.',
    interpretation:
      'Separe as perguntas. A POF registra quanto as famílias ganham, gastam e em quê — participação de cada grupo no total, por faixa de renda. O IPCA mede quanto os preços mudaram no tempo. As Contas Nacionais somam produção e renda da economia inteira; o Censo conta população e domicílios. A edição 2017–2018 e os primeiros resultados de 2024–2025 não se misturam sem nota: a comparação publicada (alimentação de 13,1% para 14% da despesa total) é participação, não taxa de inflação. A POF descreve médias de grupos; não retrata cada domicílio nem prova causa.',
    example:
      'Exemplo: no grupo de menor rendimento, habitação e alimentação somavam 36,2% e 20,9% das despesas em 2024–2025; no de maior, 19,1% e 8,1%. O mesmo aumento do aluguel pesa diferente — a POF mostra o peso, o IPCA, a variação.',
    pitfalls: [
      'Usar a POF como IPCA: uma mede gasto e renda; o outro, variação de preços no tempo.',
      'Tratar a despesa média como consumo de todos: médias de grupo escondem diferenças dentro do grupo.',
      'Comparar edições sem nota metodológica: questionário e contexto mudam entre 2017–2018 e 2024–2025.',
      'Ler participação no gasto como inflação do item: peso no orçamento não é taxa de variação de preço.',
    ],
    related: ['inflacao', 'renda-real', 'desigualdade'],
    relatedArticles: [
      'a-inflacao-nao-pesa-igual',
      'economia-e-gente',
      'quem-paga-a-conta',
      'cesta-basica-quanto-custa-viver',
      'alimentacao-fora-quem-pode-almocar',
      'bolsa-familia-quanto-pesa-na-renda',
    ],
    monitoring:
      'Ao citar a POF, fixe edição, faixa de renda e se é participação ou valor — e cruze com o IPCA quando a pergunta for preço.',
    sources: [
      {
        name: 'IBGE — POF 2024–2025: primeiros resultados',
        url: 'https://www.ibge.gov.br/pof2024/',
      },
      {
        name: 'IBGE — POF 2017–2018: despesas com alimentação e habitação',
        url: 'https://agenciadenoticias.ibge.gov.br/agencia-sala-de-imprensa/2013-agencia-de-noticias/releases/25598-pof-2017-2018-familias-com-ate-r-1-9-mil-destinam-61-2-de-seus-gastos-a-alimentacao-e-habitacao',
      },
    ],
  },
  {
    slug: 'salario-minimo',
    title: 'Salário mínimo',
    question: 'Qual é o menor salário legal — e quanto ele vale de verdade?',
    definition:
      'Salário mínimo é o piso legal nacional de salário: quem trabalha em jornada integral não pode receber menos por mês — em 2026, R$ 1.621 (R$ 54,04/dia; R$ 7,37/hora). Difere do salário médio, do piso estadual e do piso de categoria, que só valem para seu grupo.',
    importance:
      'Ele é referência de milhões de salários e do piso de benefícios vinculados — por isso cada reajuste move renda e gasto público. Mas é piso, não média: quem está acima não é descrito por ele.',
    interpretation:
      'O reajuste anual aplica em sequência o INPC dos 12 meses até novembro, que repõe preços, e o crescimento real do PIB de dois anos antes, limitado pelo arcabouço fiscal a no máximo 2,5% de ganho real (Lei 14.663/2023; LC 200/2023; Lei 15.077/2024). Se o PIB cai, vale só o INPC. Nominal é o número no contracheque; real é a parcela acima da inflação do período. O efeito sobre emprego e informalidade não sai da regra: depende de produtividade, demanda e custos — não se conclui que o reajuste, sozinho, reduz o emprego nem que é sem custo.',
    example:
      'Exemplo: com INPC de 4,18% e ganho real limitado a 2,5% — percentuais arredondados —, aplicar os dois em sequência sobre R$ 1.518 dá 6,7845% e R$ 1.620,99; arredondado para cima, R$ 1.621 em 2026 — alta efetiva de 6,79%. O salário vê 6,79%; o poder de compra, cerca de 2,5% acima da inflação.',
    pitfalls: [
      'Confundir piso com salário médio: é o menor valor legal, não o centro da distribuição.',
      'Ler nominal como ganho real: sem descontar a inflação, não há ganho de compra.',
      'Tratar piso de categoria ou estadual como mínimo nacional: valem só para o grupo ou o estado.',
      'Afirmar efeito único sobre o emprego: o piso interage com produtividade, demanda e informalidade.',
    ],
    related: ['renda-real', 'inflacao', 'informalidade'],
    relatedArticles: [
      'a-inflacao-nao-pesa-igual',
      'um-dia-de-descanso-nao-basta',
      'cesta-basica-quanto-custa-viver',
      'salario-real-o-reajuste-repoe-a-perda',
      'quanto-ganha-quem-roda-por-app',
    ],
    monitoring:
      'Acompanhe decreto anual, INPC, PIB de dois anos antes e o limite fiscal; e emprego e horas na PNAD após cada reajuste.',
    sources: [
      {
        name: 'Constituição Federal — art. 7º, IV e V',
        url: 'https://www.planalto.gov.br/ccivil_03/constituicao/constituicao.htm',
      },
      {
        name: 'Decreto nº 12.797/2025 — salário mínimo em 2026 (R$ 1.621)',
        url: 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/decreto/d12797.htm',
      },
      {
        name: 'DIEESE — Impactos do salário mínimo (nota técnica)',
        url: 'https://www.dieese.org.br/notatecnica/2026/notaTec294SM.pdf',
      },
      {
        name: 'IBGE — PNAD Contínua: rendimentos e notas de deflação',
        url: 'https://www.ibge.gov.br/estatisticas/sociais/trabalho/9173-pesquisa-nacional-por-amostra-de-domicilios-continua-trabalho-e-rendimento.html',
      },
    ],
  },
  {
    slug: 'produtividade',
    title: 'Produtividade',
    question: 'Produzir mais por hora significa ganhar mais?',
    definition:
      'Produtividade do trabalho é a razão entre a produção — em valor ou volume — e o insumo de trabalho: horas trabalhadas ou pessoas ocupadas. Não é PIB per capita: esse divide a produção pela população inteira, ocupada ou não.',
    importance:
      'Ela qualifica a frase "é preciso produzir mais": produzir mais por hora pode vir de tecnologia, organização, jornada ou intensidade — e o ganho pode ficar com lucros, preços ou salários. Medir a razão não diz quem captura a diferença.',
    interpretation:
      'Medir por hora exige jornada consistente: horas habituais e efetivamente trabalhadas diferem, e PNAD e ILOSTAT têm recortes próprios — comparar séries exige a mesma definição. Produtividade total dos fatores é outra razão, que tenta separar o papel conjunto de capital e trabalho; aqui fica só o contraste com o PIB per capita. Ganho de produtividade não vira salário automaticamente: medeiam poder de negociação, informalidade, preços relativos e a parcela do excedente. Um setor pode elevar a produção por hora com demissão e intensificação, sem elevar o salário de quem ficou.',
    example:
      'Exemplo: se um grupo produz 100 unidades em 1.000 horas e passa a 120 em 1.000 horas, a produtividade por hora sobe 20%. Se a jornada cai para 800 horas com as mesmas 120 unidades, sobe 50% por hora — sem necessariamente produzir mais no total.',
    pitfalls: [
      'Confundir produtividade com PIB per capita: denominadores diferentes — horas e ocupados contra população total.',
      'Tratar produtividade como esforço individual: tecnologia, capital e organização entram na razão.',
      'Supor repasse automático ao salário: negociação, informalidade e preços medeiam a partilha.',
      'Comparar horas de fontes distintas como se fossem uma só medida.',
    ],
    related: ['pib', 'renda-real'],
    relatedArticles: [
      'economia-e-gente',
      'quem-controla-a-fila-do-app',
      'ia-e-automacao-os-empregos-de-quem',
    ],
    monitoring:
      'Leia produtividade por hora junto de jornada habitual, salário real e informalidade: a razão sozinha não conta a partilha.',
    sources: [
      {
        name: 'IBGE — Sistema de Contas Nacionais Trimestrais',
        url: 'https://www.ibge.gov.br/estatisticas/economicas/contas-nacionais/9300-contas-nacionais-trimestrais.html',
      },
      {
        name: 'IBGE — PNAD Contínua: trabalho e rendimento',
        url: 'https://www.ibge.gov.br/estatisticas/sociais/trabalho/17270-pnad-continua.html',
      },
      {
        name: 'ILOSTAT — Wages and Working Time Statistics: concepts and definitions',
        url: 'https://ilostat.ilo.org/methods/concepts-and-definitions/description-wages-and-working-time-statistics',
      },
    ],
  },
  {
    slug: 'endividamento',
    title: 'Endividamento',
    question: 'Quanto da renda já tem dono antes do mês começar?',
    definition:
      'Endividamento das famílias é o estoque de dívidas com o sistema financeiro dividido pela renda acumulada em doze meses. Comprometimento de renda é o fluxo: quanto do salário mensal — em média móvel trimestral — vai para o serviço da dívida (parcelas de principal e juros).',
    importance:
      'Em setembro de 2026, o endividamento foi de 50,0% e o comprometimento, de 29,0% (BCB). Atrás da média, quem tem menos renda compromete proporção maior — e a taxa de juros decide quanta renda vira serviço em vez de consumo.',
    interpretation:
      'As razões do BCB comparam orçamentos diferentes: estoque contra renda anual acumulada, no endividamento; parcela mensal (principal + juros) contra renda mensal média, no comprometimento. Crédito habitacional alonga o prazo e reduz a parcela para o mesmo estoque; rotativo e pessoal não consignado, curtos e caros, pesam mais no fluxo mensal; consignado desconta na fonte. A média nacional esconde a desigualdade por renda e não mede superendividamento de nenhuma família: agregado alto pode conviver com famílias sem dívida, e vice-versa.',
    example:
      'Exemplo: com renda de R$ 3.000/mês e dívida total de R$ 18.000, o estoque equivale a 50% da renda de doze meses (R$ 36.000). Se as parcelas somam R$ 900/mês, o comprometimento é 30% da renda mensal.',
    pitfalls: [
      'Somar endividamento e comprometimento como um indicador só: um é estoque; o outro, fluxo mensal.',
      'Ler a média nacional como a situação de cada família: ela esconde desigualdade por renda.',
      'Ignorar juros e prazo: a mesma dívida pesa diferente conforme a parcela.',
      'Tratar todo crédito como igual: habitacional longo não pesa no mês como rotativo curto.',
    ],
    related: ['juros', 'renda-real', 'inflacao'],
    relatedArticles: [
      'a-inflacao-nao-pesa-igual',
      'quem-decide-a-politica-economica',
      'divida-domestica-quanto-da-renda-vai-ao-banco',
      'financiamento-da-casa-propria-quem-paga-o-juro',
    ],
    monitoring:
      'Acompanhe endividamento e comprometimento do BCB por modalidade e a inadimplência das famílias: estoque, fluxo e atraso contam histórias diferentes.',
    sources: [
      {
        name: 'Banco Central — Estatísticas monetárias e de crédito',
        url: 'https://www.bcb.gov.br/estatisticas/estatisticasmonetariascredito',
      },
      {
        name: 'Banco Central — Relatório de Estabilidade Financeira (outubro de 2026)',
        url: 'https://www.bcb.gov.br/content/publicacoes/ref/202610/RELESTAB202610-refPub.pdf',
      },
    ],
  },
  {
    slug: 'tempo-livre',
    title: 'Tempo livre',
    question: 'Depois de trabalhar, deslocar e cuidar, o que sobra do dia?',
    definition:
      'Tempo livre é o que resta depois do trabalho remunerado, do deslocamento, do trabalho não remunerado, do sono e das necessidades básicas. Não é todo tempo não trabalhado: o de quem procura emprego não é descanso escolhido. Ócio é um uso possível desse resto — não o resto inteiro.',
    importance:
      'A Declaração Universal reconhece repouso e lazer, com limitação razoável da jornada e férias periódicas remuneradas (art. 24). Mas o resto do dia é menor para quem tem trajeto longo, jornada extensa e cuidado sem ajuda — o direito é um, o tempo efetivo não.',
    interpretation:
      'Separe três relógios. O da jornada mede horas habituais e efetivas (ILOSTAT). O da casa mede afazeres e cuidado não remunerados, investigados à parte pela PNAD: em 2025, entre quem os realizou (14 anos ou mais), mulheres dedicaram, em média, 25,0 horas semanais e homens, 12,9. O do trajeto soma o deslocamento. Tempo livre é o resíduo dos três, mais sono e necessidades — por isso é desigualmente distribuído; e tempo não trabalhado por desemprego não é livre: falta renda e sobra procura.',
    example:
      'Exemplo: de 24 horas, 8 de sono, 8 de trabalho pago, 2 de deslocamento, 3 de cuidado e afazeres e 2 de comer, higiene e imprevistos sobram 1 hora. É uma conta didática, não dado populacional — com outros tempos, o resto muda.',
    pitfalls: [
      'Chamar de livre o tempo de quem procura emprego: sem renda, é busca, não descanso escolhido.',
      'Esquecer deslocamento e cuidado: o resto do dia encolhe antes do lazer.',
      'Confundir ócio escolhido com tempo não trabalhado: um é descanso; o outro pode ser privação.',
      'Ler a média como a vida de cada um: jornada, trajeto e cuidado variam.',
    ],
    related: ['jornada-de-trabalho', 'informalidade'],
    relatedArticles: [
      'um-dia-de-descanso-nao-basta',
      'duas-horas-por-dia',
      'alimentacao-fora-quem-pode-almocar',
      'praca-parque-e-lazer-quem-acessa',
      'tempo-logado-e-espera-quando-o-app-paga',
      'teletrabalho-quem-paga-o-escritorio-em-casa',
    ],
    monitoring:
      'Acompanhe jornada habitual e efetiva, tempo de deslocamento e horas de cuidado não remunerado: o tempo livre se lê na soma, não numa variável só.',
    sources: [
      {
        name: 'ONU — Declaração Universal dos Direitos Humanos, art. 24',
        url: 'https://www.un.org/en/about-us/universal-declaration-of-human-rights',
      },
      {
        name: 'ILOSTAT — Wages and Working Time Statistics: concepts and definitions',
        url: 'https://ilostat.ilo.org/methods/concepts-and-definitions/description-wages-and-working-time-statistics',
      },
      {
        name: 'IBGE — PNAD Contínua: Outras formas de trabalho 2025 (informativo)',
        url: 'https://biblioteca.ibge.gov.br/visualizacao/livros/liv102383_informativo.pdf',
      },
    ],
  },
  {
    slug: 'necessidade',
    title: 'Necessidade',
    question: 'Necessário para quê — e para quem?',
    definition:
      'Necessidade é o que um padrão de vida considera indispensável para viver com dignidade num lugar e época — comida, moradia, saúde, transporte, educação. Não é só o mínimo fisiológico: inclui o que a sociedade espera para participar dela.',
    importance:
      'A cesta do "necessário" aparece em índices de preços, linhas de pobreza e no salário mínimo. Sem explicitar o padrão, a discussão vira troca de números: necessário para quem, medido como?',
    interpretation:
      'Separe necessidade de desejo — e os dois do mínimo biológico. Necessidades são social e historicamente variáveis: telefone e internet viraram condição de trabalho e estudo. A POF registra o gasto de cada faixa de renda; o IPCA o transforma em pesos de uma cesta e mede a variação de preços. Em 2024–2025, no grupo de até dois salários mínimos, habitação e alimentação representavam, respectivamente, 36,2% e 20,9% das despesas; no de mais de 25 salários, 19,1% e 8,1%. São participações na POF, não pesos do IPCA — a mesma inflação pesa diferente conforme a renda. Tratar a cesta como universal naturaliza o padrão de um grupo; tratá-la como gosto individual apaga que necessidades são produzidas socialmente.',
    example:
      'Exemplo: para uma família sem carro, ônibus é necessidade de acesso ao trabalho; para outra, o carro pode ser exigência do emprego. A necessidade não está no objeto, está na vida que se leva — por isso muda com lugar, época e renda.',
    pitfalls: [
      'Naturalizar a linha de pobreza como mínimo biológico: ela embute um padrão de vida, não só calorias.',
      'Tratar consumo como escolha individual: preço, oferta e jornada limitam as opções.',
      'Usar a cesta do IPCA como a cesta de todos: ela é uma média ponderada por gasto, com pesos da POF.',
      'Confundir necessidade com desejo: nem tudo que se quer é condição de participação social.',
    ],
    related: ['inflacao', 'renda-real', 'desigualdade'],
    relatedArticles: [
      'a-inflacao-nao-pesa-igual',
      'quem-paga-a-conta',
      'cesta-basica-quanto-custa-viver',
      'energia-eletrica-quem-paga-a-luz',
      'alimentacao-fora-quem-pode-almocar',
      'bolsa-familia-quanto-pesa-na-renda',
      'celular-e-internet-essencial-ou-luxo',
    ],
    monitoring:
      'Ao ler uma cesta ou linha de pobreza, pergunte: quais itens, de qual ano-base, para qual faixa de renda — e quem ficou fora.',
    sources: [
      {
        name: 'IBGE — POF 2024–2025: primeiros resultados',
        url: 'https://www.ibge.gov.br/pof2024/',
      },
      {
        name: 'IBGE — IPCA: indicador e painel',
        url: 'https://www.ibge.gov.br/indicadores/indices-precos/ipca.html',
      },
      {
        name: 'IBGE — POF 2017–2018: despesas com alimentação e habitação',
        url: 'https://agenciadenoticias.ibge.gov.br/agencia-sala-de-imprensa/2013-agencia-de-noticias/releases/25598-pof-2017-2018-familias-com-ate-r-1-9-mil-destinam-61-2-de-seus-gastos-a-alimentacao-e-habitacao',
      },
    ],
  },
  {
    slug: 'imperialismo',
    title: 'Imperialismo',
    question: 'Como centros de poder dominam economias e territórios?',
    definition:
      'Imperialismo é a dominação econômica, política e militar de um país ou conjunto de países sobre outros, combinando interesses de capital, controle de mercados e recursos e uso da força. Não é sinônimo de qualquer influência cultural nem se reduz à conquista territorial.',
    importance:
      'Nomear o imperialismo ajuda a distinguir troca comercial de coerção: quem decide as regras, quem controla a terra, os bancos, a energia e as rotas comerciais, e quem paga a conta quando a ordem é contestada.',
    interpretation:
      'A análise de Lenin (escrita em 1916, publicada em 1917) liga o imperialismo à concentração do capital, aos monopólios, ao capital financeiro (a fusão do capital bancário com o industrial), à exportação de capitais e à partilha do mundo — tanto a divisão econômica entre associações capitalistas quanto a partilha territorial entre potências. A Doutrina Monroe (1823) inscreveu a América Latina numa esfera de influência dos EUA; no século XX, seu corolário reivindicou para Washington o direito de intervir no continente. Nos casos concretos, confira quem lucra, quais instituições organizam a dependência e como a resistência é tratada: a dominação pode ser direta ou atravessar bancos, sanções e tratados.',
    example:
      'Exemplo: quando uma potência impede um país de comprar combustível ou de negociar com terceiros para forçar mudanças internas, a disputa deixa de ser apenas comercial e passa a envolver soberania — como nos bloqueios e nas bases mantidas pelos EUA no Caribe desde o século XX.',
    pitfalls: [
      'Chamar de imperialismo qualquer diferença de tamanho ou influência entre países.',
      'Reduzir o conceito a uma única explicação econômica, ignorando política e força.',
      'Ignorar a agência dos países periféricos e das elites locais que se beneficiam da dependência.',
      'Tratar o termo como insulto em vez de categoria de análise.',
    ],
    related: [
      'estado',
      'propriedade',
      'bloqueio-economico',
      'doutrina-monroe',
      'soberania',
      'neocolonialismo',
      'complexo-militar-industrial',
      'guerra-fria',
      'desinformacao',
      'revolucao-socialista',
    ],
    relatedArticles: [
      'por-que-os-eua-bloquearam-cuba',
      'o-que-era-cuba-antes-da-revolucao',
      'por-que-os-eua-entram-em-guerra',
      'quanto-a-industria-militar-pesa-na-economia-dos-eua',
      'otan-quem-paga-a-conta-da-alianca-militar',
      'bases-militares-quem-hospeda-a-forca-dos-eua',
    ],
    monitoring:
      'Acompanhe sanções, bases militares, dívida externa, controle de recursos e votos em organismos internacionais: o conceito se verifica nas relações concretas de poder.',
    sources: [
      {
        name: 'V. I. Lenin — Imperialismo, fase superior do capitalismo (escrito em 1916, publicado em 1917)',
        url: 'https://www.marxists.org/portugues/lenin/1916/imperialismo/',
      },
      {
        name: 'Arquivo Nacional dos EUA — Doutrina Monroe (1823)',
        url: 'https://www.archives.gov/milestone-documents/monroe-doctrine',
      },
    ],
  },
  {
    slug: 'soberania',
    title: 'Soberania',
    question: 'Quem decide os rumos de um território?',
    definition:
      'Soberania é a autoridade de um Estado para decidir sobre seu território e sua população sem subordinação a outro poder. Na ordem internacional, envolve independência, igualdade jurídica entre Estados, não intervenção e autodeterminação dos povos.',
    importance:
      'Sem soberania, leis, eleições, recursos naturais e política econômica podem ser decididos de fora. A disputa aparece quando uma potência impõe sanções, ocupa bases ou alega o direito de intervir em nome da segurança.',
    interpretation:
      'A Carta da ONU determina que os Estados se abstenham da ameaça ou do uso da força contra a integridade territorial ou a independência política de outro Estado (art. 2º, §4º) e que a própria ONU não intervenha em assuntos essencialmente domésticos (art. 2º, §7º). A Resolução 2625 da Assembleia Geral (1970) detalha o dever de não intervenção entre os Estados e o direito à autodeterminação. Pela Carta, o uso da força só é admitido em legítima defesa (art. 51) ou com autorização do Conselho de Segurança; Estados também estão limitados pelo direito internacional dos direitos humanos.',
    example:
      'Exemplo: quando um governo estrangeiro decide quais dirigentes de outro país devem sair e ameaça represálias econômicas para forçar essa saída, ele age contra o princípio da não intervenção — ainda que não envie tropas.',
    pitfalls: [
      'Confundir soberania com independência formal no papel.',
      'Usar soberania para bloquear críticas a violações de direitos humanos.',
      'Achar que soberania autoriza qualquer uso da força contra outro Estado.',
      'Tratar intervenção econômica como se fosse simples cooperação.',
    ],
    related: [
      'estado',
      'imperialismo',
      'bloqueio-economico',
      'doutrina-monroe',
      'nacionalizacao',
      'complexo-militar-industrial',
      'guerra-fria',
      'desinformacao',
    ],
    relatedArticles: [
      'por-que-os-eua-bloquearam-cuba',
      'do-que-cuba-sobrevive-hoje',
      'por-que-os-eua-entram-em-guerra',
      'o-que-era-cuba-antes-da-revolucao',
      'otan-quem-paga-a-conta-da-alianca-militar',
      'bases-militares-quem-hospeda-a-forca-dos-eua',
    ],
    monitoring:
      'Acompanhe sanções, bases militares, votos em organismos internacionais e tratados: a soberania se mede nas decisões que um Estado pode tomar sem coerção.',
    sources: [
      {
        name: 'ONU — Carta das Nações Unidas (art. 2º)',
        url: 'https://www.un.org/en/about-us/un-charter',
      },
      {
        name: 'ONU — Resolução 2625 (XXV) da Assembleia Geral (1970)',
        url: 'https://www.un.org/en/ga/search/view_doc.asp?symbol=A/RES/2625(XXV)',
      },
      {
        name: 'Itamaraty — Nota à imprensa nº 400: Ataque dos Estados Unidos a Cuba',
        url: 'https://www.gov.br/mre/pt-br/canais_atendimento/imprensa/notas-a-imprensa/ataque-dos-estados-unidos-a-cuba',
      },
    ],
  },
  {
    slug: 'bloqueio-economico',
    title: 'Bloqueio econômico',
    question: 'Qual a diferença entre embargo, bloqueio e sanções?',
    definition:
      'Bloqueio econômico é o uso coordenado de restrições comerciais, financeiras e de transporte para coagir outro país a mudar seu comportamento. Difere do embargo (proibição de comércio) e das sanções (punições econômicas e financeiras, setoriais ou individuais): o bloqueio enfatiza o cerco amplo e, no caso cubano, extraterritorial, atingindo empresas e bancos de terceiros países.',
    importance:
      'Em vez de uma tarifa ou de uma disputa comercial comum, o bloqueio atinge comércio, finanças, transporte e serviços. No caso cubano, a CEPAL documenta a crise do sistema elétrico e a queda das importações, e a BBC relata escassez de combustível, alimentos e medicamentos.',
    interpretation:
      'A palavra é usada de forma diferente pelos dois lados no caso cubano. Cuba fala em “bloqueio” para destacar o caráter total e extraterritorial das medidas; os EUA preferem “embargo”. A Lei Helms-Burton (1996), lei americana, ampliou as sanções a empresas de outros países com negócios em propriedades nacionalizadas em Cuba. A Assembleia Geral da ONU aprova resoluções pedindo o fim do embargo desde 1992; a de outubro de 2026 teve 130 votos a favor, 17 contra e 25 abstenções.',
    example:
      'Exemplo: se um país proíbe bancos de terceiros de processar pagamentos ligados a outro Estado, não está apenas deixando de comprar dele: está usando o sistema financeiro para fechar o comércio de um país inteiro.',
    pitfalls: [
      'Tratar bloqueio, embargo e sanções como sinônimos.',
      'Dizer que o bloqueio explica sozinho toda a crise econômica de Cuba.',
      'Supor que sanções atingem apenas governantes e não a população.',
      'Ignorar o caráter extraterritorial das medidas americanas.',
    ],
    reviewedAt: '2026-12-29',
    related: ['soberania', 'imperialismo', 'economia-planificada'],
    relatedArticles: [
      'por-que-os-eua-bloquearam-cuba',
      'do-que-cuba-sobrevive-hoje',
      'socialismo-e-mercado-o-que-cuba-revela',
      'bases-militares-quem-hospeda-a-forca-dos-eua',
    ],
    monitoring:
      'Acompanhe votos na ONU, decisões do Tesouro americano, multas a empresas estrangeiras e dados de importação de alimentos, remédios e combustível.',
    sources: [
      {
        name: 'ONU — General Assembly Adopts Resolution to Lift United States Embargo of Cuba (28/10/2026)',
        url: 'https://press.un.org/en/2026/ga12801.doc.htm',
      },
      {
        name: 'Council on Foreign Relations — Timeline: U.S.-Cuba Relations',
        url: 'https://www.cfr.org/articles/us-cuba-relations',
      },
      {
        name: 'Itamaraty — Nota à imprensa nº 400: Ataque dos Estados Unidos a Cuba',
        url: 'https://www.gov.br/mre/pt-br/canais_atendimento/imprensa/notas-a-imprensa/ataque-dos-estados-unidos-a-cuba',
      },
      {
        name: 'CEPAL — Evolución macroeconómica de Cuba en 2025 y perspectivas para 2026',
        url: 'https://repositorio.cepal.org/server/api/core/bitstreams/a0a99768-5340-4661-86a6-e3340a877dba/content',
      },
      {
        name: 'BBC News Brasil — Ataque dos EUA a Cuba: cobertura ao vivo',
        url: 'https://www.bbc.com/portuguese/live/cqm22yw9m1jpt',
      },
    ],
  },
  {
    slug: 'neocolonialismo',
    title: 'Neocolonialismo',
    question: 'O que é independência sem autonomia?',
    definition:
      'Neocolonialismo é a situação em que um país tem independência política formal, mas seu sistema econômico e suas decisões estratégicas continuam dirigidos de fora. O conceito foi formulado por Kwame Nkrumah em 1965 para descrever países recém-independentes cuja política econômica continuava comandada por potências estrangeiras — não necessariamente as antigas metrópoles.',
    importance:
      'Ajuda a ler a Cuba de 1902–1958: o país tinha bandeira, hino e governo próprio, mas a Emenda Platt autorizava a intervenção dos EUA e manteve a base de Guantánamo mesmo depois de 1934. A economia seguia dependente das exportações de açúcar e dos vínculos comerciais com os Estados Unidos. Soberania no papel não garantia soberania real.',
    interpretation:
      'Diferencie colonialismo — domínio formal, tropas e administração estrangeira — de neocolonialismo, em que a subordinação passa pelo capital, pelo comércio, pela dívida, por bases militares e por pressão política. Nem todo investimento estrangeiro é neocolonial: o que define é a assimetria de poder para fixar termos, transferir riqueza e limitar decisões. Nkrumah escrevia sobre a África recém-independente; o conceito também ilumina a Cuba de 1902–1958, onde a Emenda Platt (1901), revogada em 1934 mas mantendo Guantánamo, combinou tutela jurídica e dependência econômica.',
    example:
      'Exemplo: um país independente cujas principais lavouras, bancos e serviços de telefonia pertencem a empresas estrangeiras e cuja exportação depende de um único comprador tem soberania formal, mas pouca margem para decidir seu próprio desenvolvimento.',
    pitfalls: [
      'Confundir neocolonialismo com qualquer relação comercial internacional.',
      'Tratar independência formal como sinônimo de autonomia real.',
      'Ignorar elites locais que lucram com a dependência.',
      'Usar o termo como rótulo moral em vez de analisar relações de poder.',
    ],
    reviewedAt: '2026-12-29',
    related: ['imperialismo', 'propriedade'],
    relatedArticles: ['o-que-era-cuba-antes-da-revolucao', 'quem-foram-os-parceiros-de-cuba'],
    monitoring:
      'Acompanhe propriedade estrangeira dos setores-chave, concentração das exportações, dívida externa, bases militares e cláusulas de tratados: a autonomia se mede nessas relações.',
    sources: [
      {
        name: 'Kwame Nkrumah — Neocolonialism: The Last Stage of Imperialism (1965)',
        url: 'https://www.marxists.org/subject/africa/nkrumah/neo-colonialism/',
      },
      {
        name: 'Arquivo Nacional dos EUA — Platt Amendment (1901)',
        url: 'https://www.archives.gov/milestone-documents/platt-amendment',
      },
      {
        name: 'BBC News — Cuba profile: Timeline',
        url: 'https://www.bbc.com/news/world-latin-america-19576144',
      },
      {
        name: 'ASCE/Cuba Economy Database — Carmelo Mesa-Lago: Economic and Social Balance of 50 Years of Cuban Revolution',
        url: 'https://ascecubadatabase.org/asce_proceedings/economic-and-social-balance-of-50-years-of-cuban-revolution/',
      },
    ],
  },
  {
    slug: 'nacionalizacao',
    title: 'Nacionalização',
    question: 'O que acontece quando o Estado assume uma empresa?',
    definition:
      'Nacionalização é a transferência ao Estado de empresas, terras ou recursos que estavam em mãos privadas. Pode ser ampla ou setorial e envolve a discussão sobre indenização, interesse público e soberania sobre os recursos naturais.',
    importance:
      'Em Cuba, a reforma agrária de 1959 e as nacionalizações de bancos, refinarias e empresas estrangeiras, incluindo as americanas, em 1960 mudaram a estrutura da propriedade e desencadearam a reação dos EUA que levaria ao bloqueio. A disputa sobre quem decide o uso da terra e dos recursos é o coração do episódio.',
    interpretation:
      'A Resolução 1803 da Assembleia Geral da ONU (1962) afirma o direito dos povos de dispor de seus recursos naturais e prevê indenização em caso de desapropriação, conforme as regras nacionais e o direito internacional. O alcance e a indenização variam em cada caso, e nacionalizar não é uma política automática de bem-estar: o resultado depende de como o Estado administra o ativo, da gestão e da distribuição dos ganhos.',
    example:
      'Exemplo: quando um governo assume uma companhia de eletricidade de capital estrangeiro e passa a decidir tarifas e investimentos, a pergunta política deixa de ser “quem lucra com a conta de luz?” e passa a ser “quem define a política energética?”.',
    pitfalls: [
      'Achar que toda nacionalização é igual: variam o alcance, a indenização e o controle público.',
      'Supor que a indenização resolve sozinha a disputa política.',
      'Tratar a nacionalização como garantia automática de serviço melhor ou mais barato.',
      'Ignorar que a propriedade estatal também pode ser gerida em benefício de uma elite.',
    ],
    reviewedAt: '2026-12-29',
    related: ['propriedade', 'soberania'],
    relatedArticles: [
      'o-que-era-cuba-antes-da-revolucao',
      'socialismo-e-mercado-o-que-cuba-revela',
    ],
    monitoring:
      'Acompanhe quais ativos são transferidos, qual o critério de indenização, quem passa a administrar e como os preços e serviços mudam depois: nacionalizar é uma decisão, não um resultado.',
    sources: [
      {
        name: 'ONU — Resolução 1803 (XVII) da Assembleia Geral: soberania permanente sobre recursos naturais (1962)',
        url: 'https://docs.un.org/en/A/RES/1803(XVII)',
      },
      {
        name: 'BBC News — Cuba profile: Timeline',
        url: 'https://www.bbc.com/news/world-latin-america-19576144',
      },
      {
        name: 'Council on Foreign Relations — Timeline: U.S.-Cuba Relations',
        url: 'https://www.cfr.org/articles/us-cuba-relations',
      },
    ],
  },
  {
    slug: 'doutrina-monroe',
    title: 'Doutrina Monroe',
    question: 'O que foi a política “América para os americanos”?',
    definition:
      'A Doutrina Monroe foi uma declaração de política externa dos EUA feita pelo presidente James Monroe em 1823. Ela afirmava que o continente americano não seria mais aberto à colonização europeia e que intervenções europeias nas Américas seriam tratadas como ameaça aos Estados Unidos.',
    importance:
      'A doutrina ajudou a construir a ideia de que o hemisfério ocidental era uma área de influência de Washington. No século XX, governos dos EUA invocaram essa lógica para justificar intervenções no Caribe e na América Latina; a Emenda Platt (1901), por exemplo, deu aos EUA o direito de intervir em Cuba e manteve a base de Guantánamo.',
    interpretation:
      'A frase “América para os americanos” resume uma política de esfera de influência, não um programa anti-imperialista: Washington reservava para si o direito de agir no continente e não reconhecia a mesma autonomia aos vizinhos. No início do século XX, governos dos EUA ampliaram essa lógica para justificar intervenções no Caribe e na América Latina, como a tutela sobre Cuba prevista na Emenda Platt (1901) e a manutenção da base de Guantánamo após 1934. A doutrina nunca foi lei internacional nem consenso latino-americano; foi contestada por governos que defendiam a não intervenção.',
    example:
      'Exemplo: quando um governo dos EUA justifica agir militarmente ou economicamente em um país latino-americano em nome da estabilidade do hemisfério, está acionando uma lógica que remonta à Doutrina Monroe.',
    pitfalls: [
      'Ler a doutrina como defesa da soberania dos países latino-americanos.',
      'Tratá-la como política isolacionista: ela combinava não intervenção europeia com expansão da influência americana.',
      'Ignorar as práticas de intervenção do século XX que se apoiaram nessa lógica.',
      'Achar que a política externa dos EUA no continente foi sempre igual desde 1823.',
    ],
    reviewedAt: '2026-12-29',
    related: ['imperialismo', 'soberania'],
    relatedArticles: [
      'por-que-os-eua-bloquearam-cuba',
      'o-que-era-cuba-antes-da-revolucao',
      'por-que-os-eua-entram-em-guerra',
    ],
    monitoring:
      'Observe discursos presidenciais, doutrinas de política externa, intervenções e bases militares: a doutrina se atualiza conforme os interesses de Washington mudam.',
    sources: [
      {
        name: 'Arquivo Nacional dos EUA — Monroe Doctrine (1823)',
        url: 'https://www.archives.gov/milestone-documents/monroe-doctrine',
      },
      {
        name: 'Office of the Historian (EUA) — Monroe Doctrine, 1823',
        url: 'https://history.state.gov/milestones/1801-1829/monroe',
      },
      {
        name: 'Arquivo Nacional dos EUA — Platt Amendment (1901/1903)',
        url: 'https://www.archives.gov/milestone-documents/platt-amendment',
      },
    ],
  },
  {
    slug: 'complexo-militar-industrial',
    title: 'Complexo militar-industrial',
    question: 'Quem lucra quando a guerra se torna um negócio permanente?',
    definition:
      'Complexo militar-industrial é a rede de interesses entrelaçados entre Forças Armadas, empresas contratadas, Congresso e centros de pesquisa que influencia gastos, programas de armas e decisões de guerra. O termo foi popularizado pelo presidente dos EUA Dwight Eisenhower em 1961.',
    importance:
      'Nomear essa rede ajuda a entender por que orçamentos militares resistem a cortes, por que programas caros se perpetuam e por que empresas, regiões e políticos têm interesse ativo em conflitos.',
    interpretation:
      'No discurso de despedida, em 17 de janeiro de 1961, Eisenhower alertou contra a aquisição de influência “injustificada, buscada ou não” pelo complexo militar-industrial. Não se trata de uma conspiração secreta, mas de um sistema de incentivos: contratos federais sustentam empresas, empregos e cidades, e criam dependência mútua entre o Pentágono, o Congresso e as contratistas. O gasto militar mundial chegou a US$ 2,887 trilhões em 2025, segundo o SIPRI, e as 100 maiores empresas de armas tiveram US$ 766 bilhões em receitas com armas e serviços militares no mesmo ano.',
    example:
      'Exemplo: quando um programa de caça ou uma base naval é justificado por segurança nacional, parlamentares e trabalhadores de uma região temem perder contratos e votam por mantê-lo, mesmo quando chefes militares defendem cortes.',
    pitfalls: [
      'Tratar o termo como prova de uma conspiração secreta.',
      'Reduzir a economia dos EUA a uma “economia de guerra”.',
      'Ignorar que gastos militares também geram empregos e pesquisa.',
      'Achar que só militares lucram, esquecendo empresas privadas e políticos.',
    ],
    reviewedAt: '2026-12-29',
    related: ['imperialismo', 'soberania', 'orcamento-publico', 'guerra-fria'],
    relatedArticles: [
      'quanto-a-industria-militar-pesa-na-economia-dos-eua',
      'por-que-os-eua-entram-em-guerra',
      'otan-quem-paga-a-conta-da-alianca-militar',
    ],
    monitoring:
      'Acompanhe o orçamento de defesa, contratos, fusões, lobbying e a lista SIPRI das maiores empresas de armas: o conceito se verifica nos números e nas decisões do Congresso.',
    sources: [
      {
        name: 'Arquivo Nacional dos EUA — Presidente Dwight D. Eisenhower, Farewell Address (1961)',
        url: 'https://www.archives.gov/milestone-documents/president-dwight-d-eisenhowers-farewell-address',
      },
      {
        name: 'SIPRI — Trends in World Military Expenditure, 2025 (fact sheet, 2026)',
        url: 'https://www.sipri.org/publications/2026/sipri-fact-sheets/trends-world-military-expenditure-2025',
      },
      {
        name: 'SIPRI — The SIPRI Top 100 Arms-producing and Military Services Companies, 2025 (fact sheet, 2026)',
        url: 'https://www.sipri.org/publications/2026/sipri-fact-sheets/sipri-top-100-arms-producing-and-military-services-companies-2025',
      },
    ],
  },
  {
    slug: 'guerra-fria',
    title: 'Guerra Fria',
    question: 'Como a rivalidade entre EUA e URSS moldou o mundo depois de 1945?',
    definition:
      'Guerra Fria é a rivalidade política, econômica, ideológica e militar entre os Estados Unidos e a União Soviética e seus aliados, iniciada depois da Segunda Guerra Mundial e encerrada com o colapso soviético em 1991. Foi marcada por corrida armamentista, propaganda, alianças e guerras por procuração, sem confronto armado direto entre as duas superpotências.',
    importance:
      'A Guerra Fria reorganizou a política mundial por quase meio século, dividiu a Europa e moldou intervenções na América Latina, na Ásia e na África. Cuba foi um dos focos mais perigosos dessa disputa, e o alinhamento a Moscou ajuda a explicar o embargo, a crise dos mísseis e a dependência econômica da ilha.',
    interpretation:
      'No fim da década de 1940, Washington adotou a política de contenção, formulada pelo diplomata George Kennan para limitar a expansão soviética. A disputa ia de alianças militares e corrida nuclear a propaganda e apoio a governos e movimentos armados. Em 1962, a instalação de mísseis soviéticos em Cuba levou o mundo à beira de uma guerra nuclear; a crise terminou com a retirada dos mísseis soviéticos da ilha e com o compromisso privado dos EUA de retirar seus mísseis Júpiter da Turquia, concluído em 1963. Em 1991, a dissolução da URSS encerrou a rivalidade — e deixou Cuba sem seu principal parceiro.',
    example:
      'Exemplo: em 1962, um acordo sobre mísseis instalados em Cuba envolveu também mísseis dos EUA na Turquia, do outro lado do mundo — sinal de que, na Guerra Fria, conflitos regionais viravam peças de um tabuleiro global.',
    pitfalls: [
      'Tratar a Guerra Fria como um conflito só entre Moscou e Washington, ignorando países do Sul Global.',
      'Achar que ela terminou em 1962, com a crise dos mísseis.',
      'Reduzi-la a propaganda, sem as dimensões militar e econômica.',
      'Ignorar que governos e elites locais também usaram a disputa em benefício próprio.',
    ],
    reviewedAt: '2026-12-29',
    related: ['imperialismo', 'soberania', 'complexo-militar-industrial'],
    relatedArticles: [
      'por-que-os-eua-bloquearam-cuba',
      'quem-foram-os-parceiros-de-cuba',
      'o-que-era-cuba-antes-da-revolucao',
      'por-que-os-eua-entram-em-guerra',
    ],
    monitoring:
      'Acompanhe sanções, alianças militares, ajuda externa e discursos de segurança: a lógica de blocos reaparece quando potências tratam conflitos locais como parte de uma disputa global.',
    sources: [
      {
        name: 'Office of the Historian (EUA) — Kennan and Containment, 1947',
        url: 'https://history.state.gov/milestones/1945-1952/kennan',
      },
      {
        name: 'Office of the Historian (EUA) — The Cuban Missile Crisis, October 1962',
        url: 'https://history.state.gov/milestones/1961-1968/cuban-missile-crisis',
      },
      {
        name: 'BBC News — Cuba profile: Timeline',
        url: 'https://www.bbc.com/news/world-latin-america-19576144',
      },
    ],
  },
  {
    slug: 'desinformacao',
    title: 'Desinformação',
    question: 'Como informações falsas se espalham e por que enganam?',
    definition:
      'Desinformação é informação falsa ou enganosa criada e circulada com a intenção de enganar, manipular ou influenciar. Diferencia-se do erro honesto e da opinião: envolve produzir, apresentar fora de contexto ou amplificar conteúdo sabidamente falso.',
    importance:
      'Em crises políticas, guerras e eleições, a desinformação altera a percepção pública, estimula medo e ódio e atrapalha a apuração dos fatos. Saber reconhecer seus mecanismos é parte de qualquer leitura crítica da política.',
    interpretation:
      'A desinformação não é exclusividade de um grupo nem de uma época. O DW Fact Check mostrou vídeos antigos que voltaram a circular como se fossem do ataque dos EUA a Cuba em 2026; a EFE Verifica apontou indícios de imagens geradas por inteligência artificial no mesmo episódio. Em 2021, após os protestos de 11 de julho, a Newsweek registrou boatos sobre fuga de dirigentes e envio de tropas estrangeiras. Governos, partidos, redes de ativistas e empresas podem produzir ou amplificar conteúdo falso; verificar exige checar data, local, fonte primária, autoria e intenção.',
    example:
      'Exemplo: um vídeo de uma explosão ocorrida anos antes reaparece no dia de um bombardeio e é compartilhado como se fosse novo; sem conferir a data e a origem, o público toma uma imagem emprestada por prova.',
    pitfalls: [
      'Chamar de desinformação qualquer notícia de que você discorda.',
      'Tratar erro jornalístico honesto como mentira deliberada.',
      'Achar que só governos autoritários produzem ou espalham boatos.',
      'Compartilhar conteúdo com aparência realista sem verificar data e fonte.',
    ],
    reviewedAt: '2026-12-29',
    related: ['imperialismo', 'soberania', 'democracia'],
    relatedArticles: ['fake-news-sobre-cuba', 'por-que-os-eua-entram-em-guerra'],
    monitoring:
      'Antes de compartilhar, confira data, local, fonte primária e autoria; acompanhe o trabalho de agências de checagem e pergunte a quem interessa a narrativa.',
    sources: [
      {
        name: 'DW Fact Check — Old videos falsely linked to US attack on Cuba',
        url: 'https://www.dw.com/en/fact-check-old-videos-falsely-linked-to-us-attack-on-cuba/a-80311775',
      },
      {
        name: 'EFE Verifica — Desinformación tras el ataque de Estados Unidos a Cuba',
        url: 'https://verifica.efe.com/desinformacion-ataque-estados-unidos-cuba',
      },
      {
        name: 'Newsweek — Cuba Becomes Battlefield in Fake News War',
        url: 'https://www.newsweek.com/cuba-becomes-battlefield-fake-news-war-twitter-facebook-1611433',
      },
    ],
  },
  {
    slug: 'revolucao-socialista',
    title: 'Revolução socialista',
    question: 'O que muda quando trabalhadores tomam o poder?',
    definition:
      'Revolução socialista é um processo de ruptura política e econômica que busca substituir a propriedade privada dos meios de produção pela propriedade social e reorganizar o Estado em favor das classes trabalhadoras. Pode ser pensada como teoria e como experiências históricas concretas.',
    importance:
      'Cuba é um dos casos mais citados: a revolução de 1959 transformou a propriedade e a posição do país no mundo. Entender o conceito ajuda a discutir mudança social sem confundir projeto, processo e resultado.',
    interpretation:
      'Na tradição marxista, a revolução socialista aparece como resposta à exploração do trabalho e à concentração de riqueza, mas as estratégias variam: reformas graduais, partidos de massa ou vanguardas, insurreição e transformação do Estado. Em Cuba, a queda de Batista em 1959 abriu um processo de nacionalizações: em 1960, empresas americanas foram nacionalizadas sem compensação, e em 1961 Fidel Castro proclamou o país comunista, segundo a cronologia da BBC. O resultado combinou transformações sociais, restrições de liberdade e forte dependência de um aliado externo.',
    example:
      'Exemplo: quando um governo surgido de uma revolução nacionaliza terras e empresas e concentra o poder em um partido único, a experiência mostra que transformar a economia e transformar a política são processos diferentes.',
    pitfalls: [
      'Reduzir revolução socialista a golpe ou troca de governantes.',
      'Confundir socialismo com qualquer política de redistribuição.',
      'Ignorar os custos autoritários e as disputas internas de experiências concretas.',
      'Achar que todas as revoluções socialistas seguiram o mesmo roteiro.',
    ],
    reviewedAt: '2026-12-29',
    related: ['imperialismo', 'propriedade', 'estado', 'democracia', 'socialismo'],
    relatedArticles: [
      'o-que-era-cuba-antes-da-revolucao',
      'socialismo-e-mercado-o-que-cuba-revela',
      'quem-foram-os-parceiros-de-cuba',
    ],
    monitoring:
      'Acompanhe quem controla a terra, as fábricas e o Estado, quais direitos são ampliados ou restringidos e como o país se relaciona com potências externas.',
    sources: [
      {
        name: 'BBC News — Cuba profile: Timeline',
        url: 'https://www.bbc.com/news/world-latin-america-19576144',
      },
      {
        name: 'Council on Foreign Relations — Timeline: U.S.-Cuba Relations',
        url: 'https://www.cfr.org/articles/us-cuba-relations',
      },
      {
        name: 'Stanford Encyclopedia of Philosophy — Karl Marx',
        url: 'https://plato.stanford.edu/entries/marx/',
      },
    ],
  },
  {
    slug: 'economia-planificada',
    title: 'Economia planificada',
    question: 'Quem decide o que a economia deve produzir?',
    definition:
      'Economia planificada é um sistema em que o Estado define metas de produção, investimentos, preços e salários por meio de planos, em vez de deixar essas decisões ao mercado. Pode combinar empresas estatais, controles administrativos e espaços limitados de mercado.',
    importance:
      'Foi o modelo adotado em Cuba depois da revolução de 1959, e entender seus mecanismos ajuda a explicar a crise atual, as reformas de mercado e o peso do Estado na distribuição de recursos.',
    interpretation:
      'Na economia planificada, agências estatais decidem o que produzir, quanto investir e como distribuir bens e serviços; na prática, o plano pode conviver com mercados paralelos, escassez e ajustes. Em Cuba, o modelo se apoiou no comércio com o bloco soviético — o país entrou no Comecon em 1972 — e no controle estatal; após o colapso soviético de 1991, a ilha introduziu reformas de mercado, como cooperativas e trabalho autônomo, e em 2011 aprovou medidas para ampliar a iniciativa privada, segundo a BBC. Segundo a CEPAL, em junho de 2026 o governo anunciou 176 transformações econômicas, com mais espaço para o setor privado, conversão de estatais em sociedades mercantis e descentralização de preços e salários; a economia havia caído 3,8% em 2025.',
    example:
      'Exemplo: quando o Estado fixa preços e cotas de produção sem acompanhar oferta e demanda, pode surgir escassez — e um mercado paralelo para contorná-la.',
    pitfalls: [
      'Achar que planejamento e mercado são opostos absolutos.',
      'Confundir economia planificada com qualquer regulação pública.',
      'Ignorar que planos dependem de informação confiável e instituições capazes.',
      'Atribuir todos os problemas de Cuba só ao bloqueio ou só ao planejamento.',
    ],
    reviewedAt: '2026-12-29',
    related: ['estado', 'propriedade', 'bloqueio-economico', 'pib', 'socialismo'],
    relatedArticles: [
      'socialismo-e-mercado-o-que-cuba-revela',
      'do-que-cuba-sobrevive-hoje',
      'o-que-era-cuba-antes-da-revolucao',
    ],
    monitoring:
      'Acompanhe metas de produção, preços administrados, reformas, dados do PIB e indicadores de escassez: o planejamento se avalia pelas prioridades que define e pelos resultados que entrega.',
    sources: [
      {
        name: 'CEPAL — Evolución macroeconómica de Cuba en 2025 y perspectivas para 2026',
        url: 'https://repositorio.cepal.org/server/api/core/bitstreams/a0a99768-5340-4661-86a6-e3340a877dba/content',
      },
      {
        name: 'BBC News — Cuba profile: Timeline',
        url: 'https://www.bbc.com/news/world-latin-america-19576144',
      },
      {
        name: 'Council on Foreign Relations — Timeline: U.S.-Cuba Relations',
        url: 'https://www.cfr.org/articles/us-cuba-relations',
      },
    ],
  },
  {
    slug: 'socialismo',
    title: 'Socialismo',
    question: 'O que diferentes correntes chamam de socialismo?',
    definition:
      'Socialismo é uma tradição de teorias e práticas que critica a apropriação capitalista da riqueza e defende que a maior parte dos meios de produção fique sob controle efetivo dos próprios trabalhadores, e não de uma classe proprietária. As correntes divergem sobre métodos, instituições e fins.',
    importance:
      'O conceito organizou partidos e governos no mundo inteiro, incluindo a Cuba revolucionária. Entender suas diferentes versões ajuda a debater igualdade, liberdade e propriedade sem reduzir tudo a um único exemplo.',
    interpretation:
      'A tradição socialista reúne correntes que vão de reformas graduais a projetos revolucionários, com divergências sobre planejamento estatal, mercados, autogestão e democracia. Para a Stanford Encyclopedia of Philosophy, o socialismo se define em contraste com o capitalismo e abrange visões muito diferentes sobre economia, transformação e os ideais de liberdade, igualdade e solidariedade. Em Cuba, a revolução de 1959 levou Fidel Castro ao poder, segundo o CFR; em 1960, empresas americanas foram nacionalizadas, e em 1961 Castro proclamou o país comunista, enquanto em 2002 a Constituição tornou o sistema socialista permanente, segundo a cronologia da BBC. Após o colapso soviético em 1991, a ilha introduziu reformas de mercado a partir de 1993, com cooperativas e trabalho autônomo, e ampliou a iniciativa privada em 2011, também segundo a BBC.',
    example:
      'Exemplo: quando um governo nacionaliza empresas e amplia direitos sociais, mas concentra as decisões políticas, igualdade econômica e liberdade política precisam ser avaliadas separadamente.',
    pitfalls: [
      'Tratar socialismo como sinônimo de um único governo ou experiência histórica.',
      'Confundir socialismo com assistencialismo ou caridade.',
      'Achar que a propriedade social resolve sozinha os problemas de liberdade e de poder.',
      'Ler o termo como insulto ou elogio automático, em vez de conceito em disputa.',
    ],
    reviewedAt: '2026-12-29',
    related: ['propriedade', 'desigualdade', 'revolucao-socialista', 'economia-planificada'],
    relatedArticles: [
      'socialismo-e-mercado-o-que-cuba-revela',
      'o-que-era-cuba-antes-da-revolucao',
      'do-que-cuba-sobrevive-hoje',
    ],
    monitoring:
      'Observe quem controla os meios de produção, como se decide o investimento, o peso dos serviços públicos e quais liberdades civis existem: o socialismo se verifica nessas instituições, não só no discurso.',
    sources: [
      {
        name: 'Stanford Encyclopedia of Philosophy — Socialism',
        url: 'https://plato.stanford.edu/entries/socialism/',
      },
      {
        name: 'BBC News — Cuba profile: Timeline',
        url: 'https://www.bbc.com/news/world-latin-america-19576144',
      },
      {
        name: 'Council on Foreign Relations — Timeline: U.S.-Cuba Relations',
        url: 'https://www.cfr.org/articles/us-cuba-relations',
      },
    ],
  },
  {
    slug: 'sindicalismo',
    title: 'Sindicalismo',
    question: 'Por que trabalhadores se organizam em sindicatos?',
    definition:
      'Sindicalismo é a organização coletiva de trabalhadores em entidades que representam a categoria diante do patronato e do Estado, com instrumentos como convenção coletiva, negociação e greve. No Brasil, a Constituição reconhece a liberdade de associação profissional e sindical e o direito de greve, mas mantém regras específicas de organização, como a unicidade por categoria e base territorial.',
    importance:
      'A ação sindical transforma força individual em poder coletivo: fica mais difícil demitir, pressionar ou rebaixar condições quando a categoria negocia em bloco. Também disputa salários, jornada, saúde e segurança, além de dar voz a quem não senta à mesa de negociação.',
    interpretation:
      'A liberdade sindical, como nas Convenções nº 87 e nº 98 da OIT, significa que trabalhadores podem criar e filiar-se a organizações sem controle do empregador ou do Estado e que a negociação coletiva deve ser voluntária. No Brasil, o art. 8º da Constituição fixa a unicidade sindical e trata das contribuições, e o art. 9º garante o direito de greve. Esses arranjos, porém, não eliminam o problema da distância entre direção e base. Sindicatos também enfrentam desafios para alcançar trabalhadores informais, terceirizados e por aplicativo, cuja relação de trabalho não se encaixa facilmente no modelo de categoria.',
    example:
      'Exemplo: se cada entregador negocia sozinho com o aplicativo, uma mudança no valor por entrega parece imutável; organizados, eles podem discutir regras de pagamento e de bloqueio numa mesa de negociação, que ainda precisará ser reconhecida pela plataforma.',
    pitfalls: [
      'Reduzir sindicato a sindicalismo de Estado ou a um único partido.',
      'Confundir liberdade sindical com filiação obrigatória.',
      'Tratar a unicidade brasileira como regra universal.',
      'Ignorar trabalhadores sem vínculo formal na negociação coletiva.',
    ],
    reviewedAt: '2026-12-30',
    related: ['trabalho', 'informalidade', 'democracia'],
    relatedArticles: [
      'por-que-existe-sindicato',
      'terceirizacao-quem-contrata-quem',
      'sindicato-de-entregador-negociar-com-algoritmo',
    ],
    monitoring:
      'Acompanhe taxa de sindicalização, convenções coletivas, acordos e greves, além de quem está fora da representação: terceirizados, informais e plataformizados. Verifique se a direção do sindicato presta contas e se as decisões passam pela base.',
    sources: [
      {
        name: 'OIT — Convenção nº 87: liberdade sindical',
        url: 'https://www.ilo.org/pt-pt/resource/c087-liberdade-sindical-e-protecao-ao-direito-de-sindicalizacao',
      },
      {
        name: 'OIT — Convenção nº 98: negociação coletiva',
        url: 'https://www.ilo.org/pt-pt/resource/c098-direito-de-sindicalizacao-e-de-negociacao-coletiva',
      },
      {
        name: 'Constituição Federal — arts. 8º e 9º',
        url: 'https://www.planalto.gov.br/ccivil_03/constituicao/constituicao.htm',
      },
    ],
  },
  {
    slug: 'cesta-basica',
    title: 'Cesta básica',
    question: 'O que a cesta básica mede e o que deixa de fora?',
    definition:
      'Cesta básica é a lista de alimentos considerados necessários para a alimentação de uma pessoa por um período, calculada com base em uma referência populacional e em preços coletados em cidades. É a base do cálculo do salário mínimo necessário feito pelo DIEESE, que compara o custo desses itens com o mínimo vigente.',
    importance:
      'A cesta básica mostra quanto custa garantir o mínimo alimentar e ajuda a medir o abismo entre esse custo e o salário mínimo pago. Como a comparação é feita apenas com alimentos, ela revela só uma parte do orçamento familiar: moradia, transporte, saúde, educação e cuidado ficam de fora.',
    interpretation:
      'A metodologia do DIEESE acompanha a variação de preços de itens em cada cidade e estima o tempo de trabalho necessário para comprá-los. Já a POF do IBGE pesquisa o orçamento completo das famílias, incluindo habitação, alimentação, transporte e despesas diversas. Comparar cesta básica com salário mínimo é útil, mas exige lembrar que o salário também precisa cobrir outros gastos; por isso o mínimo necessário é bem maior que o custo alimentar. O conceito não substitui o orçamento completo nem deve ser lido como custo total de viver.',
    example:
      'Exemplo: se a cesta básica de uma cidade custa mais que o salário mínimo líquido, falta dinheiro só para comer; quanto mais alto o custo da cesta em relação ao salário, mais apertado o orçamento fica para moradia e transporte.',
    pitfalls: [
      'Tratar a cesta básica como orçamento completo.',
      'Comparar cidades sem conferir a metodologia e a data.',
      'Confundir salário mínimo vigente com salário mínimo necessário.',
      'Usar a variação da cesta como inflação geral.',
    ],
    reviewedAt: '2026-12-30',
    related: ['salario-minimo', 'pof', 'necessidade', 'inflacao'],
    relatedArticles: [
      'cesta-basica-quanto-custa-viver',
      'salario-minimo-quem-paga-o-reajuste',
      'bolsa-familia-quanto-pesa-na-renda',
    ],
    monitoring:
      'Acompanhe custo da cesta por cidade, variação mensal e relação com o salário mínimo, além da POF e do salário mínimo necessário. Verifique metodologia, itens e período antes de comparar séries.',
    sources: [
      {
        name: 'DIEESE — Salário mínimo nominal e necessário',
        url: 'https://www.dieese.org.br/analisecestabasica/salarioMinimo.html',
      },
      {
        name: 'IBGE — POF 2024–2025',
        url: 'https://www.ibge.gov.br/pof2024/',
      },
      {
        name: 'IBGE — POF 2017–2018: alimentação e habitação',
        url: 'https://agenciadenoticias.ibge.gov.br/agencia-sala-de-imprensa/2013-agencia-de-noticias/releases/25598-pof-2017-2018-familias-com-ate-r-1-9-mil-destinam-61-2-de-seus-gastos-a-alimentacao-e-habitacao',
      },
    ],
  },
  {
    slug: 'gestao-algoritmica',
    title: 'Gestão algorítmica',
    question: 'Quem decide a nota, a fila e o bloqueio no aplicativo?',
    definition:
      'Gestão algorítmica é a organização do trabalho por sistemas automatizados que distribuem tarefas, definem preços, avaliam desempenho e aplicam punições. Na prática, o algoritmo funciona como um gerente invisível, que mede, classifica e pune trabalhadores a partir de dados coletados pelo aplicativo.',
    importance:
      'Em aplicativos, a gestão algorítmica decide quem recebe corrida ou pedido, quanto paga e quem é bloqueado. Como essas decisões moldam renda e jornada, a falta de transparência vira exercício privado de poder: o trabalhador não sabe quem decidiu, com base em quê, nem como recorrer.',
    interpretation:
      'A OIT trata a gestão algorítmica como forma de controle que combina coleta de dados, pontuação e automação, com efeitos diferentes conforme o contexto. No Brasil, o IBGE pesquisou trabalho por plataformas digitais, mostrando sua importância e heterogeneidade. A ANPD é a autoridade de proteção de dados, tema central quando o app vigia localização, tempo e comportamento. Fiscalizar exige saber quem define regras, quais dados alimentam o sistema, se há explicabilidade e canais de contestação; sem isso, a punição algorítmica se confunde com a ordem natural do app.',
    example:
      'Exemplo: um entregador recebe notas baixas sem entender o critério; ao contestar, só obtém resposta automática. A punição parece técnica, mas foi decidida por regras comerciais.',
    pitfalls: [
      'Chamar o algoritmo de neutro ou objetivo.',
      'Confundir transparência com publicar código-fonte.',
      'Ignorar que dados e métricas foram escolhidos por alguém.',
      'Tratar bloqueio e desligamento como decisão automática sem responsável.',
    ],
    reviewedAt: '2026-12-30',
    related: ['trabalho-por-aplicativo', 'trabalho', 'jornada-de-trabalho'],
    relatedArticles: [
      'quem-controla-a-fila-do-app',
      'quem-decide-a-nota-e-o-bloqueio',
      'tempo-logado-e-espera-quando-o-app-paga',
      'dados-e-vigilancia-o-que-o-app-sabe',
    ],
    monitoring:
      'Acompanhe relatórios da OIT e da ANPD, pesquisas do IBGE sobre plataformas, termos de uso e mudanças nas métricas dos apps. Observe se existem canal de recurso, explicação de critérios e obrigação legal de revisão.',
    sources: [
      {
        name: 'OIT — Gestão algorítmica do trabalho',
        url: 'https://www.ilo.org/publications/algorithmic-management-work-and-its-implications-different-contexts',
      },
      {
        name: 'IBGE — Trabalho por meio de plataformas digitais 2024',
        url: 'https://agenciadenoticias.ibge.gov.br/media/com_mediaibge/arquivos/59722d4ac24bd853f52f54f12b9514f7.pdf',
      },
      {
        name: 'ANPD',
        url: 'https://www.gov.br/anpd/pt-br',
      },
    ],
  },
  {
    slug: 'direito-a-cidade',
    title: 'Direito à cidade',
    question: 'Quem tem direito de acessar a cidade produzida coletivamente?',
    definition:
      'Direito à cidade é o direito de todos os habitantes de acessar, usar e participar da cidade — moradia digna, transporte, serviços públicos, áreas verdes e lazer —, não apenas de circular por ela. Trata a distribuição do espaço urbano como questão de justiça, e não como favor do mercado.',
    importance:
      'A cidade é produzida por trabalho coletivo, mas seus frutos são desigualmente distribuídos. Quem vive longe do centro ou do emprego perde tempo e dinheiro no deslocamento, e quem tem menos renda enfrenta pior acesso a saúde, educação, saneamento e lazer. Reconhecer o direito à cidade permite cobrar política urbana que reduza essas distâncias.',
    interpretation:
      'O Estatuto da Cidade (Lei nº 10.257/2001) regulamenta a função social da propriedade urbana e prevê instrumentos como plano diretor, IPTU progressivo e regularização. A Política Nacional de Mobilidade Urbana (Lei nº 12.587/2012) inclui o transporte coletivo e não motorizado e a acessibilidade entre diretrizes. O Censo 2022 do IBGE investiga tempos de deslocamento para trabalho e estudo, indicando como a cidade distribui oportunidades. O conceito é disputado: pode servir tanto a projetos de inclusão popular quanto a discursos de revitalização que expulsam moradores pobres. Não se reduz a obras nem a melhores calçadas.',
    example:
      'Exemplo: duas famílias moram na mesma cidade; uma tem escola, posto de saúde e ônibus perto de casa; outra gasta horas e dinheiro para chegar ao trabalho. O problema não é falta de cidade, mas de acesso desigual a ela.',
    pitfalls: [
      'Reduzir o conceito a construir mais viadutos ou parques.',
      'Ignorar quem é expulso quando a cidade passa por revitalização.',
      'Separar moradia de transporte e de serviços públicos.',
      'Tratar o direito à cidade como direito individual de consumo.',
    ],
    reviewedAt: '2026-12-30',
    related: ['servico-publico', 'desigualdade', 'federalismo'],
    relatedArticles: [
      'duas-horas-por-dia',
      'quem-mora-onde-segregacao-e-distancia',
      'praca-parque-e-lazer-quem-acessa',
      'caminhar-e-pedalar-a-cidade-para-quem',
    ],
    monitoring:
      'Acompanhe planos diretores, licenciamento urbano, investimentos por região, tempos de deslocamento do Censo e déficit de serviços. Verifique quem participa das decisões e quem é afetado por remoções e valorização.',
    sources: [
      {
        name: 'Estatuto da Cidade — Lei nº 10.257/2001',
        url: 'https://www.planalto.gov.br/ccivil_03/leis/leis_2001/l10257.htm',
      },
      {
        name: 'Lei nº 12.587/2012 — Política Nacional de Mobilidade Urbana',
        url: 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2012/lei/l12587.htm',
      },
      {
        name: 'IBGE — Censo 2022: deslocamentos para trabalho e estudo',
        url: 'https://www.ibge.gov.br/estatisticas/Sociais/populacao/22827-censo-demografico-2022.html?edicao=44665',
      },
    ],
  },
  {
    slug: 'terceirizacao',
    title: 'Terceirização',
    question: 'Quem contrata e quem responde quando o trabalho é terceirizado?',
    definition:
      'Terceirização é a contratação de serviços por uma empresa tomadora junto a outra, prestadora, que fornece trabalhadores ou realiza parte de uma atividade. A relação de emprego passa a ser com a prestadora, enquanto o trabalho beneficia a tomadora.',
    importance:
      'A terceirização fragmenta a cadeia de comando e responsabilidade: quem define metas, fiscaliza e usa o serviço muitas vezes não é quem assina a carteira. Isso tende a rebaixar salários e direitos, dificultar a organização sindical e espalhar riscos entre empresas.',
    interpretation:
      'A Lei nº 13.429/2017 reescreveu a Lei nº 6.019/1974 e passou a admitir a contratação de serviços determinados e específicos; a Lei nº 13.467/2017 incluiu no art. 4º-A a execução de quaisquer atividades, inclusive a principal, e o STF validou a terceirização da atividade-fim na ADPF 324, mudando o debate que distinguia atividade-meio e atividade-fim. Na prática, a responsabilidade da tomadora depende do contrato, da fiscalização e da interpretação da Justiça do Trabalho, e trabalhadores terceirizados convivem com diferentes salários e benefícios para funções semelhantes. A PNAD Contínua do IBGE acompanha o mercado de trabalho, mas a terceirização não aparece como categoria simples; por isso é preciso cuidado ao medir o fenômeno. Nem toda contratação de serviço é terceirização: comprar um produto ou contratar um profissional autônomo não é o mesmo que subcontratar mão de obra.',
    example:
      'Exemplo: uma empresa contrata uma prestadora para cuidadoras de idosos; as cuidadoras seguem a rotina da casa, mas o vínculo formal e parte dos direitos ficam na prestadora, que pode ganhar a disputa por ser mais barata.',
    pitfalls: [
      'Chamar toda compra de serviço de terceirização.',
      'Supor que a tomadora nunca tem responsabilidade.',
      'Achar que terceirização é apenas problema administrativo.',
      'Ignorar a diferença de condições entre efetivos e terceirizados.',
    ],
    reviewedAt: '2026-12-30',
    related: ['trabalho', 'informalidade', 'mais-valia'],
    relatedArticles: [
      'terceirizacao-quem-contrata-quem',
      'rotatividade-por-que-a-porta-gira',
      'lixo-e-catadores-quem-cuida-da-cidade',
    ],
    monitoring:
      'Acompanhe contratos de prestação de serviços, decisões da Justiça do Trabalho, dados da PNAD Contínua sobre vínculos e o número de terceirizados em serviços públicos e privados. Verifique quem responde por salários e acidentes.',
    sources: [
      {
        name: 'Lei nº 13.429/2017',
        url: 'https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2017/lei/l13429.htm',
      },
      {
        name: 'Lei nº 13.467/2017 — reforma trabalhista',
        url: 'https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2017/lei/l13467.htm',
      },
      {
        name: 'Lei nº 6.019/1974 — trabalho temporário e terceirização (consolidada)',
        url: 'https://www.planalto.gov.br/ccivil_03/leis/l6019.htm',
      },
      {
        name: 'STF — ADPF 324 (terceirização da atividade-fim)',
        url: 'https://portal.stf.jus.br/processos/detalhe.asp?incidente=4620584',
      },
      {
        name: 'IBGE — PNAD Contínua: trabalho e rendimento',
        url: 'https://www.ibge.gov.br/estatisticas/sociais/trabalho/17270-pnad-continua.html',
      },
    ],
  },
  {
    slug: 'mobilidade-urbana',
    title: 'Mobilidade urbana',
    question: 'Quem paga e quem perde tempo para se deslocar?',
    definition:
      'Mobilidade urbana é o conjunto de deslocamentos de pessoas e cargas na cidade, por diferentes modos: a pé, bicicleta, ônibus, metrô, carro, moto e aplicativo. Envolve infraestrutura, tarifas, tempo de viagem, segurança e a distribuição desses custos entre a população.',
    importance:
      'O deslocamento condiciona acesso a emprego, escola, saúde e lazer. Quando o transporte é caro, lento ou inseguro, quem mora na periferia paga mais em tempo e dinheiro. A mobilidade também organiza a economia: define onde há comércio, serviços e valorização imobiliária.',
    interpretation:
      'A Lei nº 12.587/2012 institui a Política Nacional de Mobilidade Urbana, com diretrizes de inclusão social, sustentabilidade e prioridade ao transporte coletivo e não motorizado. O sistema da ANTP reúne dados de municípios sobre viagens, frota e modos, enquanto o Censo 2022 do IBGE investiga tempo de deslocamento para trabalho e estudo. Ler esses dados exige separar viagens por motivo, modo e região, e não projetar médias nacionais sobre todas as cidades. Investir em vias para carros pode aumentar o trânsito; priorizar ônibus, trilhos e ciclovias muda a distribuição de tempo e recursos. Tarifa zero é uma escolha de financiamento, não apenas de preço.',
    example:
      'Exemplo: uma trabalhadora que mora na periferia gasta parte de seu salário em condução e horas em baldeações; para ela, a cidade é menor do que para quem mora perto do centro e caminha até o trabalho.',
    pitfalls: [
      'Medir mobilidade só por velocidade média dos carros.',
      'Tratar tempo de viagem como escolha individual.',
      'Ignorar modos ativos e transporte coletivo no planejamento.',
      'Comparar cidades sem olhar território, renda e tarifa.',
    ],
    reviewedAt: '2026-12-30',
    related: ['servico-publico', 'desigualdade', 'tempo-livre'],
    relatedArticles: [
      'duas-horas-por-dia',
      'tarifa-zero-quem-paga-o-onibus',
      'trilhos-e-periferia-onde-o-investimento-chega',
      'caminhar-e-pedalar-a-cidade-para-quem',
    ],
    monitoring:
      'Acompanhe tempo médio de deslocamento, divisão por modo, tarifa, subsídio, investimento e acidentes. Verifique se os dados consideram periferia e trabalho informal, e se o planejamento prioriza transporte coletivo.',
    sources: [
      {
        name: 'Lei nº 12.587/2012',
        url: 'https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2012/lei/l12587.htm',
      },
      {
        name: 'ANTP — Sistema de Informações da Mobilidade Urbana',
        url: 'https://antp.org.br/sistema-de-informacoes-da-mobilidade/apresentacao.html',
      },
      {
        name: 'IBGE — Censo 2022: deslocamentos',
        url: 'https://www.ibge.gov.br/estatisticas/Sociais/populacao/22827-censo-demografico-2022.html?edicao=44665',
      },
    ],
  },
  {
    slug: 'especulacao-imobiliaria',
    title: 'Especulação imobiliária',
    question: 'Quando a moradia vira reserva de valor?',
    definition:
      'Especulação imobiliária é a retenção de terra ou imóvel como reserva de valor, esperando que a valorização futura — muitas vezes causada por investimento público e privado no entorno — gere lucro. O imóvel deixa de servir à moradia para funcionar como ativo financeiro.',
    importance:
      'Quando terrenos e casas ficam vazios à espera de preço maior, a cidade cresce para as bordas, o aluguel e a venda encarecem e aumenta o déficit habitacional. A especulação também privatiza a valorização produzida coletivamente e expulsa famílias pobres de áreas servidas.',
    interpretation:
      'O Estatuto da Cidade (Lei nº 10.257/2001) prevê instrumentos como o IPTU progressivo no tempo e a desapropriação com pagamento em títulos para fazer valer a função social da propriedade urbana. O Censo 2022 do IBGE registra domicílios vagos e de uso ocasional, enquanto a Fundação João Pinheiro estima o déficit habitacional: vazios e falta de moradia coexistem e precisam ser lidos com cuidado, pois nem todo imóvel vazio é especulativo — pode ser segunda moradia, imóvel em inventário ou em obra. Também não convém tratar todo proprietário como especulador: pequenos locadores e herdeiros não têm o mesmo poder de mercado que grandes incorporadoras. O problema central é o uso de imóveis como reserva de valor.',
    example:
      'Exemplo: um terreno vazio em bairro que recebeu metrô e asfalto fica décadas sem construção enquanto o dono espera uma incorporadora; famílias que precisam morar perto do trabalho pagam aluguel mais caro.',
    pitfalls: [
      'Igualar todo proprietário a especulador.',
      'Contar imóvel vazio como déficit direto.',
      'Achar que especulação é só terreno vazio, ignorando retenção de aluguéis.',
      'Esquecer que investimento público valoriza o terreno sem retorno à coletividade.',
    ],
    reviewedAt: '2026-12-30',
    related: ['aluguel', 'propriedade', 'tributos'],
    relatedArticles: [
      'o-preco-do-aluguel',
      'imoveis-vazios-por-que-tantos',
      'deficit-habitacional-o-que-o-numero-mede',
      'regularizacao-fundiaria-titulo-resolve',
    ],
    monitoring:
      'Acompanhe domicílios vagos e de uso ocasional, aluguel, déficit habitacional, IPTU progressivo e uso efetivo dos instrumentos do plano diretor. Verifique quem se beneficia da valorização urbana.',
    sources: [
      {
        name: 'Estatuto da Cidade — Lei nº 10.257/2001',
        url: 'https://www.planalto.gov.br/ccivil_03/leis/leis_2001/l10257.htm',
      },
      {
        name: 'IBGE — Censo Demográfico 2022: População e domicílios — primeiros resultados',
        url: 'https://www.ibge.gov.br/biblioteca/visualizacao/livros/liv102011.pdf',
      },
      {
        name: 'Fundação João Pinheiro — Déficit Habitacional 2024',
        url: 'https://fjp.mg.gov.br/deficit-habitacional-recua-34-no-brasil-e-soma-5-773-983-domicilios/',
      },
    ],
  },
  {
    slug: 'reforma-tributaria',
    title: 'Reforma tributária',
    question: 'Quem paga a conta da reforma do consumo?',
    definition:
      'Reforma tributária é a mudança nas regras de arrecadação e distribuição de impostos. Na versão aprovada no Brasil, ela substitui tributos sobre o consumo por um Imposto sobre Bens e Serviços (IBS) e uma Contribuição sobre Bens e Serviços (CBS), com regras de transição e previsão de devolução a famílias de baixa renda, o cashback.',
    importance:
      'O consumo é a base de grande parte da arrecadação, e impostos sobre consumo pesam proporcionalmente mais para quem ganha menos. Por isso, a reforma levanta uma pergunta central: quem paga a conta e quem recebe o alívio? Regras de cashback e de alíquotas podem reduzir a regressividade, mas dependem de regulamentação e fiscalização.',
    interpretation:
      'A Emenda Constitucional nº 132/2023 criou IBS e CBS e determinou transição. A Lei Complementar nº 214/2025 e atos da Receita Federal regulamentam pontos como base de cálculo, alíquotas e cashback. Ainda há decisões em debate, como o desenho final das alíquotas e a extensão das exceções; portanto, não trate regras provisórias como definitivas. O Ipea discute a tributação indireta e sua distribuição, mostrando que a regressividade varia conforme a cesta consumida e o mecanismo de alívio. Avaliar a reforma exige olhar a arrecadação total, a cesta dos mais pobres, a cobrança sobre renda e patrimônio e a capacidade de administrar devoluções.',
    example:
      'Exemplo: se um imposto sobre alimentos encarece na mesma proporção o feijão e o produto importado, a mordida é maior para a família que gasta toda a renda em consumo do que para quem poupa ou investe.',
    pitfalls: [
      'Chamar qualquer mudança de alíquota de reforma.',
      'Tratar cashback como renda ou garantia automática.',
      'Ignorar a transição e os regimes diferenciados.',
      'Avaliar a reforma só pelo consumo, sem olhar renda e patrimônio.',
    ],
    reviewedAt: '2026-12-30',
    related: ['tributos', 'desigualdade', 'inflacao'],
    relatedArticles: [
      'reforma-tributaria-do-consumo-quem-ganha-com-o-cashback',
      'quem-paga-a-conta',
      'imposto-de-renda-quem-paga-e-quem-deixa-de-pagar',
    ],
    monitoring:
      'Acompanhe a regulamentação da LC nº 214/2025, as alíquotas em transição, a arrecadação da Receita Federal e os estudos do Ipea e do IBGE. Verifique quem recebe o cashback e se os preços baixam de fato.',
    sources: [
      {
        name: 'Emenda Constitucional nº 132/2023',
        url: 'https://www.planalto.gov.br/ccivil_03/constituicao/emendas/emc/emc132.htm',
      },
      {
        name: 'Lei Complementar nº 214/2025',
        url: 'https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm',
      },
      {
        name: 'Receita Federal — Reforma Tributária do Consumo: marcos regulatórios',
        url: 'https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/reforma-tributaria-do-consumo/legislacao/principais-marcos-regulatorios/',
      },
      {
        name: 'Ipea — Tributação indireta e distribuição da renda',
        url: 'https://www.ipea.gov.br/cartadeconjuntura/wp-content/uploads/2023/07/230706_cc_60_nota_01_reforma_tributaria.pdf',
      },
    ],
  },
  {
    slug: 'justica-fiscal',
    title: 'Justiça fiscal',
    question: 'Quem deve contribuir proporcionalmente mais?',
    definition:
      'Justiça fiscal é o princípio de que cada contribuinte deve pagar proporcionalmente à sua capacidade econômica, com impostos progressivos sobre renda e patrimônio e menor peso sobre o consumo. Discute não só quanto o Estado arrecada, mas de quem cobra e quem deixa de pagar.',
    importance:
      'A estrutura tributária define quem financia o Estado e seus serviços. Quando o consumo é a base principal, os mais pobres contribuem com uma parcela maior de sua renda; quando a cobrança recai sobre renda e patrimônio elevados, a distribuição fica menos desigual. A justiça fiscal também depende de combater a evasão e as renúncias fiscais.',
    interpretation:
      'A Constituição Federal, no art. 145, § 1º, prevê que, sempre que possível, os impostos sejam graduados conforme a capacidade econômica do contribuinte, princípio que orienta a progressividade. A progressividade significa alíquotas maiores em bases maiores; a regressividade é o oposto, quando o imposto pesa mais em quem ganha menos. Comparar bases exige cuidado: renda, patrimônio e consumo têm pontos de incidência diferentes e não se somam automaticamente. O Ipea analisa a progressividade do sistema brasileiro, e a Receita Federal divulga arrecadação, renúncias e dados sobre contribuintes. Eficiência e evasão também importam: um imposto desejável pode ser difícil de administrar, e benefícios fiscais reduzem a base efetiva. Justiça fiscal não é apenas cobrar mais, mas cobrar de forma coerente com a capacidade de cada um.',
    example:
      'Exemplo: duas famílias compram a mesma cesta de comida e transporte, mas uma tem renda menor e a outra, maior; um imposto sobre o consumo pesa mais sobre a renda da família mais pobre. Já um imposto progressivo sobre grandes patrimônios cobra mais de quem concentra riqueza.',
    pitfalls: [
      'Confundir justiça fiscal com aumento geral de impostos.',
      'Olhar um tributo isolado e não o sistema inteiro.',
      'Ignorar que evasão e renúncias reduzem a arrecadação efetiva.',
      'Tratar toda sonegação como problema individual de moral.',
    ],
    reviewedAt: '2026-12-30',
    related: ['tributos', 'desigualdade', 'estado'],
    relatedArticles: [
      'imposto-de-renda-quem-paga-e-quem-deixa-de-pagar',
      'heranca-e-patrimonio-quanto-o-estado-cobra',
      'grandes-fortunas-por-que-o-imposto-nao-existe',
      'renuncia-fiscal-e-sonegacao-o-que-se-deixa-de-arrecadar',
    ],
    monitoring:
      'Acompanhe arrecadação por base, alíquotas efetivas, renúncias fiscais, sonegação e dados da Receita Federal e do Ipea. Compare o peso dos tributos sobre consumo, renda e patrimônio e verifique quem paga.',
    sources: [
      {
        name: 'Ipea — Progressividade tributária',
        url: 'https://www.ipea.gov.br/cartadeconjuntura/index.php/2024/10/progressividade-tributaria-diagnostico-para-uma-proposta-de-reforma/',
      },
      {
        name: 'Constituição Federal — art. 145, § 1º (capacidade contributiva)',
        url: 'https://www.planalto.gov.br/ccivil_03/constituicao/constituicao.htm',
      },
    ],
  },
  {
    slug: 'otan',
    title: 'Otan',
    question: 'O que é a Otan e quem paga a conta da aliança militar?',
    definition:
      'A Organização do Tratado do Atlântico Norte (Otan) é uma aliança político-militar criada pelo Tratado de Washington, de 1949. Reúne países da América do Norte e da Europa e estabelece o princípio de defesa coletiva: um ataque armado contra um membro é considerado ataque contra todos.',
    importance:
      'A Otan é peça central da segurança europeia e da projeção de poder dos Estados Unidos. Seus gastos militares, padrões de contribuição e ampliações pressionam orçamentos públicos e reforçam o complexo militar-industrial. Cada país decide o que está disposto a pagar em defesa, o que afeta política social e soberania.',
    interpretation:
      'O artigo 5º do Tratado do Atlântico Norte define que um ataque armado contra uma ou mais partes na Europa ou América do Norte será considerado ataque contra todas, e que cada uma assistirá a parte atacada com os meios que julgar necessários, inclusive o uso da força. A aliança organiza gastos, comandos e padrões de investimento em defesa; a página da Otan sobre despesas militares reúne dados de cada membro, que variam conforme definição e moeda. O SIPRI estima gastos militares mundiais e mostra como os países da Otan têm peso no ranking global, mas comparações exigem cautela por causa de métodos e flutuações cambiais. A Otan não é um governo mundial nem um exército único: é uma aliança interestatal liderada pelos EUA, com dependência de armas, bases e logística. O debate sobre imperialismo e soberania passa por não confundir defesa coletiva com submissão automática.',
    example:
      'Exemplo: quando um país da Otan amplia o orçamento militar para cumprir metas da aliança, esse dinheiro disputa espaço com saúde, educação e transporte; quem decide essa prioridade é o parlamento nacional, sob pressão política e militar.',
    pitfalls: [
      'Achar que a Otan é um país ou exército próprio.',
      'Tratar o artigo 5º como obrigação automática de guerra.',
      'Comparar gastos militares entre países sem checar método e câmbio.',
      'Confundir defesa coletiva declarada com o que a aliança faz na prática.',
    ],
    reviewedAt: '2026-12-30',
    related: ['imperialismo', 'soberania', 'complexo-militar-industrial'],
    relatedArticles: [
      'otan-quem-paga-a-conta-da-alianca-militar',
      'bases-militares-quem-hospeda-a-forca-dos-eua',
      'por-que-os-eua-entram-em-guerra',
    ],
    monitoring:
      'Acompanhe comunicados dos membros, dados de despesas militares da Otan, relatórios do SIPRI, decisões sobre ampliação e bases. Verifique o que é gasto em defesa e quem arca com essa conta.',
    sources: [
      {
        name: 'Otan — Defence expenditure',
        url: 'https://www.nato.int/cps/en/natohq/topics_49198.htm',
      },
      {
        name: 'Tratado do Atlântico Norte (Washington, 1949)',
        url: 'https://www.nato.int/cps/en/natohq/official_texts_17120.htm',
      },
      {
        name: 'SIPRI — Trends in World Military Expenditure, 2025',
        url: 'https://www.sipri.org/publications/2026/sipri-fact-sheets/trends-world-military-expenditure-2025',
      },
    ],
  },
];
