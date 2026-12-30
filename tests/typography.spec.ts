import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const sitemap = readFileSync('dist/sitemap-0.xml', 'utf8');
const routes = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/gi)].map(
  ([, location]) => new URL(location).pathname,
);

test('títulos display mantêm espaço para acentos em todas as páginas públicas', async ({
  page,
}) => {
  test.slow();
  const issues: { route: string; text: string; ratio: number }[] = [];

  for (const route of routes) {
    await page.goto(route);
    const pageIssues = await page.locator('main').evaluate((main) => {
      const candidates = [...main.querySelectorAll('*')].filter((element) => {
        const style = getComputedStyle(element);
        const parent = element.parentElement;
        const parentIsDisplay = parent
          ? getComputedStyle(parent).fontFamily.includes('Bebas Neue')
          : false;
        return (
          style.fontFamily.includes('Bebas Neue') &&
          !parentIsDisplay &&
          Boolean(element.textContent?.trim())
        );
      });

      return candidates.flatMap((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        const lineTops = new Set(
          [...range.getClientRects()]
            .filter((rect) => rect.width > 0 && rect.height > 0)
            .map((rect) => Math.round(rect.top)),
        );
        if (lineTops.size < 2) return [];

        const style = getComputedStyle(element);
        const fontSize = Number.parseFloat(style.fontSize);
        const lineHeight = Number.parseFloat(style.lineHeight);
        const ratio = lineHeight / fontSize;
        return !Number.isFinite(ratio) || ratio < 1.04
          ? [{ text: element.textContent?.trim() ?? '', ratio }]
          : [];
      });
    });

    issues.push(...pageIssues.map((issue) => ({ route, ...issue })));
  }

  expect(issues).toEqual([]);
});
