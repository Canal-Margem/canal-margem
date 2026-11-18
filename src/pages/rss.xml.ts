import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { site } from '@/config/site';
import { getArticles, routes } from '@/lib/content';
import { plainHeadline } from '@/lib/headline';

export async function GET(context: APIContext) {
  const articles = await getArticles();
  const items = articles.map((article) => ({
    title: plainHeadline(article.data.title),
    description: article.data.dek,
    pubDate: article.data.publishedAt,
    link: routes.article(article),
  }));

  return rss({
    title: `${site.name} — ${site.signature.join(' / ')}`,
    description: site.description,
    site: context.site ?? site.url,
    items,
    customData: '<language>pt-br</language>',
  });
}
