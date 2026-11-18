/** Destinos editoriais para URLs antigas de indicadores, políticas, evidências e temas. */
export const retiredIndicatorRoutes = [
  { slug: 'rendimento-real', destination: '/entenda/renda-real' },
  { slug: 'salario-minimo-real', destination: '/entenda/renda-real' },
  { slug: 'desemprego', destination: '/temas/trabalho' },
  { slug: 'informalidade', destination: '/entenda/informalidade' },
  { slug: 'inflacao', destination: '/entenda/inflacao' },
  { slug: 'inflacao-alimentacao', destination: '/entenda/inflacao' },
  { slug: 'gasolina', destination: '/entenda/inflacao' },
  { slug: 'cesta-basica', destination: '/temas/custo-de-vida' },
  { slug: 'tempo-por-cesta', destination: '/entenda/renda-real' },
  { slug: 'onus-aluguel', destination: '/temas/habitacao' },
  { slug: 'comprometimento-renda', destination: '/entenda/juros' },
  { slug: 'pobreza', destination: '/entenda/desigualdade' },
  { slug: 'desigualdade', destination: '/entenda/desigualdade' },
  { slug: 'inseguranca-alimentar', destination: '/temas/custo-de-vida' },
  { slug: 'pib-por-pessoa', destination: '/entenda/pib-per-capita' },
  { slug: 'tr3', destination: '/temas/trabalho' },
  { slug: 'vf2', destination: '/entenda/juros' },
  { slug: 'context', destination: '/entenda/como-ler-os-dados' },
  { slug: 'tr2-input', destination: '/entenda/inflacao' },
  { slug: 'tr2-cv5-input', destination: '/entenda/renda-nominal' },
] as const;

export const retiredPolicyRoutes = [
  { slug: 'reforma-trabalhista-2017', destination: '/temas/trabalho' },
  { slug: 'reforma-previdenciaria-2019', destination: '/temas/vida-cotidiana' },
  { slug: 'valorizacao-salario-minimo-2024', destination: '/temas/trabalho' },
  { slug: 'bolsa-familia-2023', destination: '/temas/vida-cotidiana' },
] as const;

export const retiredEvidenceRoutes = [
  { slug: 'bolsa-familia-quinze-anos', destination: '/temas/vida-cotidiana' },
  { slug: 'bolsa-familia-inseguranca-2009-2013', destination: '/temas/custo-de-vida' },
  { slug: 'avaliacao-impacto-na-pratica', destination: '/entenda/como-ler-os-dados' },
] as const;

export const retiredThemeRoutes = [
  { slug: 'trabalho-e-renda', destination: '/temas/trabalho' },
  { slug: 'custo-de-vida', destination: '/temas/custo-de-vida' },
  { slug: 'vida-financeira', destination: '/temas/vida-cotidiana' },
  { slug: 'qualidade-de-vida', destination: '/temas/vida-cotidiana' },
  { slug: 'economia-e-estado', destination: '/temas/tributacao' },
] as const;
