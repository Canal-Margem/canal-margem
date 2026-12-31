/** Destinos editoriais para URLs antigas de indicadores, políticas, evidências e temas. */
export const retiredIndicatorRoutes = [
  { slug: 'rendimento-real', destination: '/conceitos/renda-real/' },
  { slug: 'salario-minimo-real', destination: '/conceitos/renda-real/' },
  { slug: 'desemprego', destination: '/temas/trabalho' },
  { slug: 'informalidade', destination: '/conceitos/informalidade/' },
  { slug: 'inflacao', destination: '/conceitos/inflacao/' },
  { slug: 'inflacao-alimentacao', destination: '/conceitos/inflacao/' },
  { slug: 'gasolina', destination: '/conceitos/inflacao/' },
  { slug: 'cesta-basica', destination: '/conceitos/cesta-basica/' },
  { slug: 'tempo-por-cesta', destination: '/conceitos/renda-real/' },
  { slug: 'onus-aluguel', destination: '/temas/habitacao' },
  { slug: 'comprometimento-renda', destination: '/conceitos/juros/' },
  { slug: 'pobreza', destination: '/conceitos/desigualdade/' },
  { slug: 'desigualdade', destination: '/conceitos/desigualdade/' },
  { slug: 'inseguranca-alimentar', destination: '/temas/custo-de-vida' },
  { slug: 'pib-por-pessoa', destination: '/conceitos/pib-per-capita/' },
  { slug: 'tr3', destination: '/temas/trabalho' },
  { slug: 'vf2', destination: '/conceitos/juros/' },
  { slug: 'context', destination: '/conceitos/como-ler-os-dados/' },
  { slug: 'tr2-input', destination: '/conceitos/inflacao/' },
  { slug: 'tr2-cv5-input', destination: '/conceitos/renda-nominal/' },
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
  { slug: 'avaliacao-impacto-na-pratica', destination: '/conceitos/como-ler-os-dados/' },
] as const;

export const retiredThemeRoutes = [
  { slug: 'trabalho-e-renda', destination: '/temas/trabalho' },
  { slug: 'custo-de-vida', destination: '/temas/custo-de-vida' },
  { slug: 'vida-financeira', destination: '/temas/vida-cotidiana' },
  { slug: 'qualidade-de-vida', destination: '/temas/vida-cotidiana' },
  { slug: 'economia-e-estado', destination: '/temas/tributacao' },
] as const;
