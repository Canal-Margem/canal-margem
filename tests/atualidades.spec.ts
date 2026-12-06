import { expect, test } from '@playwright/test';

test('artigo de atualidades preserva contexto, fontes, SEO e ritmo editorial', async ({ page }) => {
  await page.goto('/atualidades/trabuco-na-fazenda');

  const article = page.locator('article.article');
  await expect(article.locator('h1')).toHaveText('Trabuco na Fazenda?');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    /A escolha para 2027/,
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://canal-margem.contato-canalmargem.workers.dev/atualidades/trabuco-na-fazenda/',
  );
  const schema = await page
    .locator('script[type="application/ld+json"]')
    .evaluate((element) => JSON.parse(element.textContent ?? '{}'));
  expect(schema['@type']).toBe('Article');

  await expect(article.locator('.article__cover img')).toHaveAttribute(
    'alt',
    'Vista aérea de uma avenida larga cercada de prédios altos em São Paulo',
  );
  await expect(article.locator('.article__byline time')).toHaveCount(1);
  await expect(article.locator('.article__sources a')).toHaveCount(5);
  await expect(article.locator('.article__body a[href^="/analises/"]')).toHaveCount(4);
  await expect(article.locator('.article__body a[href^="/entenda/"]')).toHaveCount(2);

  const spacing = await article.evaluate((element) => {
    const styleFor = (selector: string) => {
      const target = element.querySelector(selector);
      if (!target) throw new Error(`Elemento ausente: ${selector}`);
      return getComputedStyle(target);
    };
    const header = styleFor('.article__header');
    const title = styleFor('.article__title');
    const byline = styleFor('.article__byline');
    const cover = styleFor('.article__cover');
    const layout = styleFor('.article__layout');
    return {
      headerGap: header.rowGap,
      titleFont: title.fontFamily,
      bylineDisplay: byline.display,
      bylineGap: byline.gap,
      coverMargin: cover.marginBottom,
      columns: layout.gridTemplateColumns.split(' ').length,
    };
  });

  expect(spacing.headerGap).toBe('40px');
  expect(spacing.titleFont).toContain('Bebas Neue');
  expect(spacing.bylineDisplay).toBe('flex');
  expect(spacing.bylineGap).toBe('16px 40px');
  expect(spacing.coverMargin).toBe('64px');
  expect(spacing.columns).toBe((page.viewportSize()?.width ?? 0) >= 1080 ? 2 : 1);
});

test('texto, referências e aprofundamentos continuam no HTML sem JavaScript', async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/atualidades/trabuco-na-fazenda');

  await expect(page.locator('main h1')).toHaveText('Trabuco na Fazenda?');
  await expect(page.locator('.article__body')).toContainText('A escolha abriu um debate');
  await expect(page.locator('.article__sources a')).toHaveCount(5);
  await expect(
    page.locator('.related__card[href="/analises/quem-decide-a-politica-economica"]'),
  ).toBeVisible();
  await expect(
    page.locator('.related__card[href="/analises/como-o-orcamento-vira-politica"]'),
  ).toBeVisible();
  await context.close();
});
