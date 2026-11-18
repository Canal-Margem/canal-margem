import { type CollectionEntry, getCollection, getEntry } from 'astro:content';

export type LegacyVideo = CollectionEntry<'videos'>;
export type Article = CollectionEntry<'analises'>;
export type Tema = CollectionEntry<'temas'>;

const isPublished = ({ data }: { data: { draft?: boolean } }) => import.meta.env.DEV || !data.draft;

const byDateDesc = (a: { data: { publishedAt: Date } }, b: { data: { publishedAt: Date } }) =>
  b.data.publishedAt.valueOf() - a.data.publishedAt.valueOf();

/* ---------- redirecionamentos legados de vídeo ---------- */

export async function getLegacyVideoEntries(): Promise<LegacyVideo[]> {
  return getCollection('videos', isPublished);
}

/* ---------- análises ---------- */

export async function getArticles(): Promise<Article[]> {
  const all = await getCollection('analises', isPublished);
  return all.sort(byDateDesc);
}

/** Destaque primeiro, depois as mais recentes. */
export async function getHomeArticles(limit = 4): Promise<Article[]> {
  const articles = await getArticles();
  const lead = articles.find((a) => a.data.featured) ?? articles[0];
  if (!lead) return [];
  return [lead, ...articles.filter((a) => a.id !== lead.id)].slice(0, limit);
}

/* ---------- temas ---------- */

export async function getTemas(): Promise<Tema[]> {
  const temas = await getCollection('temas');
  return temas.sort((a, b) => a.data.order - b.data.order);
}

export async function getTema(id: string): Promise<Tema> {
  const tema = await getEntry('temas', id);
  if (!tema) throw new Error(`Tema não encontrado: ${id}`);
  return tema;
}

export async function getContentByTema(temaId: string) {
  return (await getArticles()).filter((article) => article.data.tema.id === temaId);
}

/** Quantidade de textos publicados por tema. */
export async function getTemaCounts(): Promise<Map<string, number>> {
  const articles = await getArticles();
  const counts = new Map<string, number>();
  for (const article of articles) {
    const id = article.data.tema.id;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}

/* ---------- rotas ---------- */

export const routes = {
  article: (entry: Article) => `/analises/${entry.id}`,
  tema: (id: string) => `/temas/${id}`,
} as const;
