/** Vocabulário editorial de descoberta; não afirma equivalência entre medidas. */
export const conceptAliases: Record<string, string[]> = {
  inflacao: ['carestia', 'preços', 'dinheiro compra menos'],
  'renda-real': ['salário', 'salários', 'poder de compra', 'ganho real'],
  'renda-nominal': ['salário', 'salários', 'valor em reais'],
  pib: ['crescimento econômico', 'produção do país'],
  'pib-per-capita': ['produção por habitante', 'PIB por pessoa'],
  'divida-publica': ['dívida', 'dívidas', 'dívida do governo', 'contas públicas'],
  deficit: ['déficit', 'contas públicas', 'gastos do governo'],
  juros: ['empréstimo', 'empréstimos', 'parcelas', 'prestação', 'crédito', 'dívida', 'dívidas'],
  selic: ['taxa básica de juros', 'Banco Central', 'Copom'],
  informalidade: ['bico', 'bicos', 'sem carteira', 'trabalho informal'],
  desigualdade: ['distribuição de renda', 'ricos e pobres', 'Gini'],
  'orcamento-publico': ['ppa', 'ldo', 'loa', 'lei orçamentária', 'gastos do governo'],
  'jornada-de-trabalho': ['carga horária', 'horário de trabalho', 'expediente', 'horas extras'],
  tributos: ['imposto', 'impostos', 'carga tributária', 'regressividade', 'arrecadação'],
  propriedade: ['propriedades', 'domínio da terra', 'meios de produção'],
  lucro: ['lucros', 'excedente operacional bruto', 'sobra da empresa'],
};
