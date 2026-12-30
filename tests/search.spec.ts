import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('busca conceitos e textos por palavras do cotidiano', async ({ page }) => {
  await page.goto(`/busca?q=${encodeURIComponent('carestia')}`);
  const results = page.locator('[data-search-results]');
  await expect(page.getByRole('status')).toContainText(/\d+ resultados? para/);
  await expect(results.locator('a[href="/conceitos/inflacao"]')).toBeVisible();
  await expect(results.locator('.result__type').first()).toHaveText('Conceitos');
  await results.locator('a[href="/conceitos/inflacao"]').click();
  await expect(page).toHaveURL(/\/conceitos\/inflacao\/?$/);
  await expect(page.locator('h1')).toHaveText('Inflação');
});

test('filtros e parâmetros da busca acompanham a navegação', async ({ page }) => {
  await page.goto('/busca');
  const type = page.getByLabel('Buscar em', { exact: true });
  const input = page.getByRole('searchbox');
  await page.getByRole('link', { name: 'salário', exact: true }).click();
  await expect(input).toHaveValue('salário');
  await type.selectOption('conceitos');
  await expect(page).toHaveURL(/tipo=conceitos/);
  await expect(page.locator('[data-search-results] .result__type').first()).toHaveText('Conceitos');
  await expect(page.locator('[data-search-results] a[href="/conceitos/renda-real"]')).toBeVisible();
  await page.goto('/busca?q=sal%C3%A1rio&tipo=entenda');
  await expect(type).toHaveValue('conceitos');
  await expect(page.locator('[data-search-results] .result__type').first()).toHaveText('Conceitos');
  await type.selectOption('analises');
  await expect(page).toHaveURL(/tipo=analises/);
  await expect(page.locator('[data-search-results] .result__type').first()).toHaveText('Análise');
  await input.fill('zzzxqv');
  await expect(page.getByRole('status')).toContainText('Nada encontrado');
  await expect(page.locator('[data-search-suggest]')).toBeVisible();
  await input.fill('');
  await expect(page).toHaveURL(/\/busca\?tipo=analises$/);
  await expect(page.getByRole('status')).toBeEmpty();
});

test('limpar busca preserva o filtro e devolve o catálogo', async ({ page }) => {
  await page.goto('/busca?q=sal%C3%A1rio&tipo=conceitos');
  const input = page.getByRole('searchbox');
  const clear = page.getByRole('button', { name: 'Limpar busca', exact: true });
  const results = page.locator('[data-search-results]');
  const catalog = page.locator('[data-search-suggest]');
  await expect(results.locator('a[href="/conceitos/renda-real"]')).toBeVisible();
  await expect(clear).toBeVisible();
  await clear.click();
  await expect(input).toHaveValue('');
  await expect(input).toBeFocused();
  await expect(page).toHaveURL(/\/busca\?tipo=conceitos$/);
  await expect(clear).toBeHidden();
  await expect(results.locator('li')).toHaveCount(0);
  await expect(catalog).toBeVisible();
});

test('falha HTTP permite tentar novamente', async ({ page }) => {
  let requests = 0;
  await page.route('**/busca.json', async (route) => {
    if (++requests === 1) await route.fulfill({ status: 503, body: 'indisponível' });
    else await route.continue();
  });
  await page.goto('/busca?q=sal%C3%A1rio');
  await expect(page.getByRole('status')).toContainText('Não foi possível carregar');
  await expect(page.getByRole('button', { name: 'Tentar novamente' })).toBeVisible();
  await page.getByRole('button', { name: 'Tentar novamente' }).click();
  await expect(page.getByRole('status')).toContainText('resultados para');
  await expect(page.getByRole('button', { name: 'Tentar novamente' })).toBeHidden();
  expect(requests).toBe(2);
});

test('resultados não interpretam HTML e a página mantém acessibilidade', async ({ page }) => {
  await page.goto('/busca');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.goto('/busca?q=aluguel');
  await expect(page.getByRole('status')).toContainText('resultados para');
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    ),
  ).toBe(true);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.goto('/busca?q=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E');
  await expect(page.getByRole('status')).toContainText('Nada encontrado');
  await expect(page.locator('[data-search-status] img')).toHaveCount(0);
});

test.describe('catálogo sem JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('temas, atualidades, análises e conceitos permanecem como links e no sitemap', async ({
    page,
  }) => {
    await page.goto('/busca');
    await expect(page.locator('noscript p')).toContainText('explorar os temas, textos e conceitos');
    const catalog = page.locator('[data-search-suggest]');
    await expect(catalog.locator('a[href^="/temas/"]')).toHaveCount(8);
    await expect(catalog.locator('a[href^="/atualidades/"]')).toHaveCount(2);
    await expect(catalog.locator('a[href^="/analises/"]')).toHaveCount(71);
    await expect(catalog.locator('a[href^="/conceitos/"]')).toHaveCount(46);
    await expect(catalog.locator('a[href^="/videos/"]')).toHaveCount(0);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://canalmargem.com.br/busca/',
    );
    await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
    const sitemap = await readFile('dist/sitemap-0.xml', 'utf8');
    expect(sitemap).toContain('https://canalmargem.com.br/busca/');
    expect(sitemap).toContain('https://canalmargem.com.br/atualidades/trabuco-na-fazenda/');
    expect(sitemap).toContain('https://canalmargem.com.br/atualidades/ataque-dos-eua-a-cuba/');
    expect(sitemap).toContain('https://canalmargem.com.br/temas/guerra-e-soberania/');
    expect(sitemap).not.toContain('https://canalmargem.com.br/dados');
    expect(sitemap).not.toContain('/videos/');
    expect(await readFile('dist/robots.txt', 'utf8')).toContain(
      'Sitemap: https://canalmargem.com.br/sitemap-index.xml',
    );
  });
});
