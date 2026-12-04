import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { site } from '@/config/site';
import { getArticles, getAtualidades, routes } from '@/lib/content';
import { plainHeadline } from '@/lib/headline';

export async function GET(context: APIContext) {
  const [articles, atualidades] = await Promise.all([getArticles(), getAtualidades()]);
  const items = [
    ...articles.map((article) => ({
      title: plainHeadline(article.data.title),
      description: article.data.dek,
      pubDate: article.data.publishedAt,
      link: routes.article(article),
    })),
    ...atualidades.map((item) => ({
      title: plainHeadline(item.data.title),
      description: item.data.dek,
      pubDate: item.data.publishedAt,
      link: routes.atualidade(item),
    })),
  ].sort((a, b) => b.pubDate.valueOf() - a.pubDate.valueOf());

  return rss({
    title: `${site.name} — Atualidades e análises`,
    description: site.description,
    site: context.site ?? site.url,
    items,
    customData: '<language>pt-br</language>',
  });
}
