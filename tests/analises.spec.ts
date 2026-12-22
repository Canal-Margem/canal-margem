import { readdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const slugs = readdirSync(new URL('../src/content/analises/', import.meta.url))
  .filter((file) => file.endsWith('.md'))
  .map((file) => file.slice(0, -3));

for (const slug of slugs) {
  test(`análise tem referências, aprofundamento e SEO: ${slug}`, async ({ page }) => {
    await page.goto(`/analises/${slug}`);
    const article = page.locator('article.article');
    await expect(article.locator('h1')).toHaveCount(1);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.+/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `https://canalmargem.com.br/analises/${slug}/`,
    );
    expect(
      await article.locator('.article__sources a[href^="https://"]').count(),
    ).toBeGreaterThanOrEqual(2);
    expect(await article.locator('.article__body a[href^="/"]').count()).toBeGreaterThanOrEqual(2);

    const schema = await page
      .locator('script[type="application/ld+json"]')
      .evaluate((element) => JSON.parse(element.textContent ?? '{}'));
    expect(schema['@type']).toBe('Article');
  });
}

test('análise exibe aprofundamento descritivo sem duplicar conexões', async ({ page }) => {
  await page.goto('/analises/a-inflacao-nao-pesa-igual');
  const aprofundar = page.locator('.conexoes__grupo[aria-labelledby="conexoes-aprofundar"]');
  await expect(aprofundar.locator('.conexoes__card[href="/conceitos/inflacao"]')).toContainText(
    'Inflação',
  );
  const hrefs = await page
    .locator('.conexoes__card')
    .evaluateAll((cards) => cards.map((card) => card.getAttribute('href')));
  expect(new Set(hrefs).size).toBe(hrefs.length);
});
