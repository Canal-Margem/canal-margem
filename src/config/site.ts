/**
 * Configuração central da marca e do site.
 * Textos institucionais seguem o manual em docs/brand.
 */

// Domínio provisório enquanto canalmargem.com não existe.
export const site = {
  name: 'MARGEM',
  url: 'https://canal-margem.contato-canalmargem.workers.dev',
  locale: 'pt-BR',
  signature: ['Política', 'Economia', 'Pessoas'],
  tagline: 'Política e economia pelo lado de quem trabalha.',
  description:
    'Atualidades e análises de política, economia e políticas públicas a partir da classe trabalhadora, com evidências, referências e conclusões.',
  positioning:
    'A MARGEM analisa política, economia e políticas públicas do lado da classe trabalhadora. Investiga quem trabalha, quem decide, quem concentra recursos e como as decisões distribuem renda, tempo e direitos.',
  shortDescription: 'Política e economia do lado da classe trabalhadora.',
  motto: 'A riqueza é produzida pelo trabalho. Quem fica com ela é disputa política.',
} as const;

export const hero = {
  headline: 'Quem decide\n[quem ganha?]',
  subheadline: 'Análises de política e economia do lado da classe trabalhadora.',
  stack: ['Trabalho', 'Cidade', 'Renda', 'Democracia', 'Vida real'],
} as const;

export const keyPhrases = [
  'A riqueza é produzida pelo trabalho. Quem fica com ela é disputa política.',
  'Quem trabalha, quem decide, quem recebe.',
  'Dados com contexto. Análises com conclusão.',
  'Direitos e serviços públicos também são riqueza social.',
  'Política e economia pelo lado de quem trabalha.',
  'Sem falsa neutralidade diante da desigualdade.',
] as const;

export type NavItem = { label: string; href: string };

export const primaryNav: NavItem[] = [
  { label: 'Atualidades', href: '/atualidades' },
  { label: 'Temas', href: '/temas' },
  { label: 'Entenda', href: '/entenda' },
  { label: 'Análises', href: '/analises' },
  { label: 'Manifesto', href: '/manifesto' },
];

export type SocialChannel = {
  id: 'youtube' | 'instagram' | 'tiktok';
  label: string;
  href: string;
  description: string;
};

export const socials: SocialChannel[] = [
  {
    id: 'youtube',
    label: 'YouTube',
    href: 'https://www.youtube.com/channel/UCiuYaTHW5WLhCbAN86v4PRw',
    description: 'Assista aos vídeos da MARGEM.',
  },
  {
    id: 'instagram',
    label: 'Instagram',
    href: 'https://www.instagram.com/canalmargem',
    description: 'Acompanhe publicações e vídeos da MARGEM.',
  },
  {
    id: 'tiktok',
    label: 'TikTok',
    href: 'https://www.tiktok.com/@canalmargem',
    description: 'Acompanhe publicações e vídeos da MARGEM.',
  },
];

export const contact = {
  email: 'contato.canalmargem@gmail.com',
} as const;
