import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const topics = [
  'trabalho',
  'custo-de-vida',
  'habitacao',
  'cidade',
  'tecnologia-e-trabalho',
  'tributacao',
  'vida-cotidiana',
  'guerra-e-soberania',
] as const;

test('índice apresenta os temas editoriais e links rastreáveis', async ({ page }) => {
  await page.goto('/temas');
  await expect(page.locator('h1')).toContainText('Política começa');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://canalmargem.com.br/temas/',
  );
  for (const slug of topics)
    await expect(page.locator(`a[href="/temas/${slug}"]`).first()).toBeVisible();
  await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
});

for (const slug of topics) {
  test(`página temática publica só textos disponíveis e preserva SEO: ${slug}`, async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto(`/temas/${slug}`);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.getByRole('navigation', { name: 'Outros temas' })).toBeVisible();
    await expect(page.locator('main')).not.toContainText(
      /episódios|cortes|indicadores publicados/i,
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `https://canalmargem.com.br/temas/${slug}/`,
    );
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.+/);
    await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      ),
    ).toBe(true);
    const accessibleContext = await browser.newContext({ javaScriptEnabled: true });
    const accessiblePage = await accessibleContext.newPage();
    await accessiblePage.goto(page.url());
    expect((await new AxeBuilder({ page: accessiblePage }).analyze()).violations).toEqual([]);
    await accessibleContext.close();
    await context.close();
  });
}

test('tema Guerra e soberania lista a atualidade de Cuba, que aponta para o novo tema', async ({
  page,
}) => {
  await page.goto('/temas/guerra-e-soberania');
  await expect(
    page.locator('main a[href="/atualidades/ataque-dos-eua-a-cuba"]').first(),
  ).toBeVisible();

  await page.goto('/temas/vida-cotidiana');
  await expect(page.locator('main a[href="/atualidades/ataque-dos-eua-a-cuba"]')).toHaveCount(0);

  await page.goto('/atualidades/ataque-dos-eua-a-cuba');
  await expect(page.locator('main a[href="/temas/guerra-e-soberania"]').first()).toBeVisible();
});

test('rota antiga de tema encaminha para a página editorial correspondente', async ({ page }) => {
  await page.goto('/tema/custo-de-vida');
  await expect(page).toHaveURL(/\/temas\/custo-de-vida\/?$/);
  await expect(page.locator('h1')).toContainText('Custo de vida');
});
