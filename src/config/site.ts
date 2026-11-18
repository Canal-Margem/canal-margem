/**
 * Configuração central da marca e do site.
 * Textos institucionais seguem o manual em docs/brand.
 */

export const site = {
  name: 'MARGEM',
  url: 'https://margem.com.br',
  locale: 'pt-BR',
  signature: ['Política', 'Economia', 'Pessoas'],
  tagline: 'Outro ponto de vista é possível.',
  description:
    'Análises de política e economia a partir do trabalho, da renda, dos serviços públicos e da vida cotidiana.',
  positioning:
    'A MARGEM analisa política e economia a partir do trabalho, da renda, dos serviços públicos e da vida cotidiana.',
  shortDescription: 'Política e economia a partir do trabalho, da renda e da vida cotidiana.',
  motto: 'Partimos da vida cotidiana para analisar as decisões que a afetam.',
} as const;

export const hero = {
  headline: 'O que os números\n[não contam]',
  subheadline: 'Análises de política e economia a partir da vida cotidiana.',
  stack: ['Trabalho', 'Cidade', 'Renda', 'Democracia', 'Vida real'],
} as const;

export const keyPhrases = [
  'A vida real também é política.',
  'O que os números não contam.',
  'Economia é gente.',
  'Evidências, contexto e interpretação.',
  'Da margem também se constrói um país.',
  'Mesmas pessoas. Outras perguntas.',
] as const;

export type NavItem = { label: string; href: string };

export const primaryNav: NavItem[] = [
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
