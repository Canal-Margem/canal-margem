import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { decodeEntities } from './lib/decode-entities.mjs';

const dist = path.resolve('dist');
// Domínio canônico do site.
const siteOrigin = 'https://canalmargem.com.br';
const failures = [];

function tags(html, name) {
  return [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'gi'))].map((match) => match[0]);
}

function attr(tag, name) {
  const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return match ? decodeEntities(match[1] ?? match[2] ?? match[3] ?? '') : undefined;
}

function routeHtmlPath(pathname) {
  const decoded = decodeURIComponent(pathname);
  const relative = decoded.replace(/^\/+/, '');
  if (!relative) return path.join(dist, 'index.html');
  if (decoded.endsWith('/')) return path.join(dist, relative, 'index.html');
  if (path.extname(decoded)) return path.join(dist, relative);
  return path.join(dist, relative, 'index.html');
}

async function exists(filePath) {
  try {
    return (await stat(filePath)).isFile();
  } catch {
    return false;
  }
}

function linksWithin(html) {
  return tags(html, 'a').map((tag) => ({ tag, href: attr(tag, 'href') ?? '' }));
}

function isInternal(href, pageUrl) {
  if (!href || /^(?:#|mailto:|tel:|javascript:|data:)/i.test(href)) return false;
  try {
    return new URL(href, pageUrl).origin === siteOrigin;
  } catch {
    return false;
  }
}

function fail(url, message) {
  failures.push(`${url}: ${message}`);
}

const robots = await readFile(path.join(dist, 'robots.txt'), 'utf8');
if (!robots.includes(`Sitemap: ${siteOrigin}/sitemap-index.xml`)) {
  fail('robots.txt', 'não aponta para o sitemap canônico');
}
if (/^Disallow:\s*\/\s*$/im.test(robots)) fail('robots.txt', 'bloqueia todo o site');
const disallowedPrefixes = [...robots.matchAll(/^Disallow:\s*(\/[^\s]*)/gim)].map(
  (match) => match[1],
);

const sitemapIndex = await readFile(path.join(dist, 'sitemap-index.xml'), 'utf8');
const sitemapFiles = [...sitemapIndex.matchAll(/<loc>([^<]+)<\/loc>/gi)].map(
  (match) => new URL(decodeEntities(match[1]), siteOrigin),
);
if (sitemapFiles.length === 0) fail('sitemap-index.xml', 'não contém sitemaps');

const pageUrls = [];
for (const sitemapUrl of sitemapFiles) {
  if (sitemapUrl.origin !== siteOrigin) {
    fail(sitemapUrl.href, 'sitemap hospedado fora do domínio canônico');
    continue;
  }
  const sitemapPath = routeHtmlPath(sitemapUrl.pathname);
  if (!(await exists(sitemapPath))) {
    fail(sitemapUrl.pathname, `arquivo do sitemap ausente: ${path.relative(dist, sitemapPath)}`);
    continue;
  }
  const xml = await readFile(sitemapPath, 'utf8');
  for (const match of xml.matchAll(/<loc>([^<]+)<\/loc>/gi)) {
    const url = new URL(decodeEntities(match[1]), siteOrigin);
    if (url.origin !== siteOrigin) fail(url.href, 'URL do sitemap fora do domínio canônico');
    else {
      if (disallowedPrefixes.some((prefix) => prefix === '/' || url.pathname.startsWith(prefix)))
        fail(url.pathname, 'URL pública do sitemap está bloqueada por robots.txt');
      pageUrls.push(url);
    }
  }
}

const uniquePages = [...new Map(pageUrls.map((url) => [url.href, url])).values()];
if (uniquePages.length === 0) fail('sitemap', 'nenhuma página pública encontrada');

// Segunda rede da unicidade de capa: nenhuma análise pode repetir a og:image de outra.
const ogImagesAnalises = new Map();

for (const pageUrl of uniquePages) {
  const htmlPath = routeHtmlPath(pageUrl.pathname);
  if (!(await exists(htmlPath))) {
    fail(pageUrl.pathname, `HTML não encontrado: ${path.relative(dist, htmlPath)}`);
    continue;
  }

  const html = await readFile(htmlPath, 'utf8');
  const title = html.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.trim();
  const mainMatches = [...html.matchAll(/<main\b[^>]*>([\s\S]*?)<\/main>/gi)];
  const main = mainMatches[0]?.[1] ?? '';
  const descriptions = tags(html, 'meta').filter(
    (tag) => attr(tag, 'name')?.toLowerCase() === 'description',
  );
  const canonical = tags(html, 'link').find(
    (tag) => attr(tag, 'rel')?.toLowerCase() === 'canonical',
  );
  const og = (name) =>
    tags(html, 'meta').find((tag) => attr(tag, 'property')?.toLowerCase() === name);
  const metaByName = (name) =>
    tags(html, 'meta').find((tag) => attr(tag, 'name')?.toLowerCase() === name);

  if (!title) fail(pageUrl.pathname, 'title ausente');
  if (descriptions.length !== 1 || !attr(descriptions[0] ?? '', 'content')?.trim())
    fail(pageUrl.pathname, 'description ausente, vazia ou duplicada');
  if (attr(canonical ?? '', 'href') !== pageUrl.href)
    fail(pageUrl.pathname, `canonical divergente (esperado ${pageUrl.href})`);
  if (
    !og('og:title') ||
    !og('og:description') ||
    attr(og('og:url') ?? '', 'content') !== pageUrl.href
  )
    fail(pageUrl.pathname, 'metadados Open Graph incompletos ou URL divergente');
  if (!attr(og('og:image:alt') ?? '', 'content')?.trim())
    fail(pageUrl.pathname, 'og:image:alt ausente ou vazio');
  if (!attr(metaByName('twitter:image:alt') ?? '', 'content')?.trim())
    fail(pageUrl.pathname, 'twitter:image:alt ausente ou vazio');
  if (/name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html))
    fail(pageUrl.pathname, 'página indexável marcada como noindex');
  if (mainMatches.length !== 1)
    fail(pageUrl.pathname, `esperado um main; encontrados ${mainMatches.length}`);
  if ([...main.matchAll(/<h1\b/gi)].length !== 1)
    fail(pageUrl.pathname, 'main deve conter exatamente um h1');

  for (const image of tags(main, 'img')) {
    if (attr(image, 'alt') === undefined) fail(pageUrl.pathname, 'imagem sem atributo alt');
  }

  for (const { href } of linksWithin(main)) {
    if (!isInternal(href, pageUrl)) continue;
    const target = new URL(href, pageUrl);
    const targetPath = routeHtmlPath(target.pathname);
    if (!(await exists(targetPath))) fail(pageUrl.pathname, `link interno sem destino: ${href}`);
    else if (!path.extname(target.pathname)) {
      const targetHtml = await readFile(targetPath, 'utf8');
      if (/<meta\b[^>]*http-equiv=["']refresh["']/i.test(targetHtml))
        fail(pageUrl.pathname, `link interno aponta para uma URL redirecionada: ${href}`);
    }
  }

  const jsonLdScripts = tags(html, 'script').filter(
    (tag) => attr(tag, 'type') === 'application/ld+json',
  );
  const schemas = [];
  for (const script of jsonLdScripts) {
    const closeTag = html.indexOf('</script>', html.indexOf(script)) + '</script>'.length;
    const openTag = html.indexOf(script) + script.length;
    try {
      const parsed = JSON.parse(html.slice(openTag, closeTag - '</script>'.length));
      schemas.push(...(Array.isArray(parsed) ? parsed : [parsed]));
    } catch {
      fail(pageUrl.pathname, 'JSON-LD inválido');
    }
  }

  const pathname = pageUrl.pathname.replace(/\/$/, '');
  if (/^\/analises\/[^/]+$/.test(pathname)) {
    const ogImage = attr(og('og:image') ?? '', 'content')?.trim();
    if (ogImage) {
      const anterior = ogImagesAnalises.get(ogImage);
      if (anterior) fail(pathname, `og:image duplicada com ${anterior}: ${ogImage}`);
      else ogImagesAnalises.set(ogImage, pathname);
    }
  }

  if (/^\/(?:analises|atualidades)\/[^/]+$/.test(pathname)) {
    const sources =
      html.match(
        /<section[^>]*class="[^"]*article__sources[^"]*"[^>]*>([\s\S]*?)<\/section>/i,
      )?.[1] ?? '';
    const sourceLinks = linksWithin(sources).filter(({ href }) => /^https:\/\//i.test(href));
    const articleBody =
      html.match(
        /<div[^>]*class="article__body"[^>]*>([\s\S]*?)<\/div>\s*<\/div>\s*<\/article>/i,
      )?.[1] ?? '';
    const bodyInternalLinks = linksWithin(articleBody).filter(({ href }) =>
      isInternal(href, pageUrl),
    );
    if (sourceLinks.length < 2)
      fail(pageUrl.pathname, 'artigo deve listar ao menos duas fontes externas');
    if (bodyInternalLinks.length < 2)
      fail(pageUrl.pathname, 'corpo do artigo deve conter ao menos dois links internos');
    if (!schemas.some((schema) => schema['@type'] === 'Article'))
      fail(pageUrl.pathname, 'JSON-LD Article ausente');
  }

  if (/^\/conceitos\/[^/]+$/.test(pathname) && pathname !== '/conceitos/como-ler-os-dados') {
    const sourceSection =
      html.match(/<section[^>]*id="fontes"[^>]*>([\s\S]*?)<\/section>/i)?.[1] ?? '';
    const sourceLinks = linksWithin(sourceSection).filter(({ href }) => /^https:\/\//i.test(href));
    const articleLinks = linksWithin(
      html.match(/<section[^>]*id="aprofundar"[^>]*>([\s\S]*?)<\/section>/i)?.[1] ?? '',
    ).filter(({ href }) => href.startsWith('/analises/'));
    if (sourceLinks.length < 2)
      fail(pageUrl.pathname, 'conceito deve listar ao menos duas fontes externas');
    if (articleLinks.length < 2)
      fail(pageUrl.pathname, 'conceito deve apontar para ao menos duas análises');
    if (!html.includes('id="acompanhar"'))
      fail(pageUrl.pathname, 'seção “O que acompanhar?” ausente');
    if (!schemas.some((schema) => schema['@type'] === 'DefinedTerm'))
      fail(pageUrl.pathname, 'JSON-LD DefinedTerm ausente');
  }
}

const notFoundPath = path.join(dist, '404.html');
if (!(await exists(notFoundPath))) {
  fail('404.html', 'página de erro ausente');
} else {
  const notFoundHtml = await readFile(notFoundPath, 'utf8');
  const main = notFoundHtml.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] ?? '';
  if (!/<title>[^<]+<\/title>/i.test(notFoundHtml)) fail('404.html', 'title ausente');
  if (
    !tags(notFoundHtml, 'meta').some(
      (tag) => attr(tag, 'name') === 'description' && attr(tag, 'content'),
    )
  )
    fail('404.html', 'description ausente');
  if (!/name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(notFoundHtml))
    fail('404.html', 'página de erro deve ser noindex');
  if ([...notFoundHtml.matchAll(/<main\b/gi)].length !== 1) fail('404.html', 'esperado um main');
  if ([...main.matchAll(/<h1\b/gi)].length !== 1)
    fail('404.html', 'main deve conter exatamente um h1');
  for (const image of tags(main, 'img')) {
    if (attr(image, 'alt') === undefined) fail('404.html', 'imagem sem atributo alt');
  }
  for (const { href } of linksWithin(main)) {
    if (!isInternal(href, new URL('/404/', siteOrigin))) continue;
    const targetPath = routeHtmlPath(new URL(href, siteOrigin).pathname);
    if (!(await exists(targetPath))) fail('404.html', `link interno sem destino: ${href}`);
  }
}

if (failures.length > 0) {
  console.error(
    `Auditoria reprovada: ${failures.length} problema(s) em ${uniquePages.length} páginas.`,
  );
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log(
    `Auditoria aprovada: ${uniquePages.length} páginas públicas e página 404, com metadados, JSON-LD, imagens e links internos.`,
  );
}
