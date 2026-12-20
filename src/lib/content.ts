import { type CollectionEntry, getCollection, getEntry } from 'astro:content';
import { concepts } from '@/data/concepts';
import { type ResultadoGrafo, validarGrafo } from './editorial-graph';

export type LegacyVideo = CollectionEntry<'videos'>;
export type Article = CollectionEntry<'analises'>;
export type Atualidade = CollectionEntry<'atualidades'>;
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

/* ---------- atualidades ---------- */

export async function getAtualidades(): Promise<Atualidade[]> {
  const all = await getCollection('atualidades', isPublished);
  return all.sort(byDateDesc);
}

/** Publicações em ordem cronológica inversa. */
export async function getHomeAtualidades(limit = 4): Promise<Atualidade[]> {
  return (await getAtualidades()).slice(0, limit);
}

export async function getAtualidadesByTema(temaId: string): Promise<Atualidade[]> {
  return (await getAtualidades()).filter((item) => item.data.tema.id === temaId);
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
  const [articles, atualidades] = await Promise.all([getArticles(), getAtualidades()]);
  const counts = new Map<string, number>();
  for (const item of [...articles, ...atualidades]) {
    const id = item.data.tema.id;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}

/* ---------- rotas ---------- */

export const routes = {
  article: (entry: Article) => `/analises/${entry.id}`,
  atualidade: (entry: Atualidade) => `/atualidades/${entry.id}`,
  tema: (id: string) => `/temas/${id}`,
} as const;

/* ---------- grafo editorial ---------- */

let grafoDoBuild: Promise<ResultadoGrafo> | null = null;

/**
 * Monta e valida o grafo de aprofundamento/relacionados no build.
 * Erro de integridade derruba o build; órfão vira aviso.
 * Em dev, cada chamada revalida para refletir edição de conteúdo.
 */
export async function getGrafoEditorial(): Promise<ResultadoGrafo> {
  if (import.meta.env.DEV) return montarGrafo();
  grafoDoBuild ??= montarGrafo();
  return grafoDoBuild;
}

async function montarGrafo(): Promise<ResultadoGrafo> {
  const [analises, atualidades] = await Promise.all([getArticles(), getAtualidades()]);
  const resultado = validarGrafo({ analises, atualidades, conceitos: concepts });

  for (const aviso of resultado.avisos) console.warn(`[editorial] ${aviso}`);
  for (const lacuna of resultado.lacunas) console.warn(`[editorial] lacuna: ${lacuna}`);
  if (resultado.erros.length > 0) {
    throw new Error(`Grafo editorial inválido:\n- ${resultado.erros.join('\n- ')}`);
  }

  return resultado;
}
