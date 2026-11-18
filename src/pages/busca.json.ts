import type { APIRoute } from 'astro';
import { concepts } from '@/data/concepts';
import { conceptAliases } from '@/data/search-aliases';
import { getArticles, getTemas, routes } from '@/lib/content';
import { formatDateMono } from '@/lib/format';
import { plainHeadline } from '@/lib/headline';
import type { SearchItem } from '@/lib/search';

/** Índice estático para a busca no cliente. Gerado no build, sem servidor. */
export const GET: APIRoute = async () => {
  const [articles, temas] = await Promise.all([getArticles(), getTemas()]);
  const temaName = new Map(temas.map((t) => [t.id, t.data.name]));

  const items: SearchItem[] = [
    ...articles.map((article) => ({
      type: 'Análise' as const,
      title: plainHeadline(article.data.title),
      text: `${article.data.dek} ${article.body ?? ''}`,
      url: routes.article(article),
      meta: [temaName.get(article.data.tema.id), formatDateMono(article.data.publishedAt)].join(
        ' / ',
      ),
    })),
    ...temas.map((tema) => ({
      type: 'Tema' as const,
      title: tema.data.name,
      text: `${tema.data.question} ${tema.data.summary}`,
      url: routes.tema(tema.id),
      meta: 'Tema',
    })),
    ...concepts.map((concept) => ({
      type: 'Entenda' as const,
      title: concept.title,
      text: `${concept.question} ${concept.definition} ${concept.importance} ${concept.interpretation}`,
      url: `/entenda/${concept.slug}`,
      meta: 'Conceito',
      aliases: conceptAliases[concept.slug] ?? [],
    })),
    {
      type: 'Entenda' as const,
      title: 'Como ler índices econômicos',
      text: 'O que um índice mede, quem inclui, período, unidade, distribuição e causalidade.',
      url: '/entenda/como-ler-os-dados',
      meta: 'Guia de leitura',
      aliases: ['como interpretar um índice', 'limites dos dados', 'o que o índice não mostra'],
    },
  ];

  return new Response(JSON.stringify(items), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
