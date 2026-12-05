import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('home apresenta o projeto editorial, navegação curta e metadados de descoberta', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('main h1')).toContainText('Quem decide');
  await expect(page.locator('h1')).toHaveCount(1);
  const mobileMenu = page.getByRole('button', { name: 'Abrir menu' });
  if (await mobileMenu.isVisible()) {
    await mobileMenu.click();
    const navigation = page
      .getByRole('dialog', { name: 'Menu' })
      .getByRole('navigation', { name: 'Menu principal' });
    await expect(navigation.getByRole('link')).toHaveCount(6);
    for (const path of ['/atualidades', '/temas', '/entenda', '/analises', '/manifesto'])
      await expect(navigation.locator(`a[href="${path}"]`)).toBeVisible();
  } else {
    const navigation = page.getByRole('navigation', { name: 'Principal' });
    await expect(navigation.getByRole('link')).toHaveCount(5);
    for (const path of ['/atualidades', '/temas', '/entenda', '/analises', '/manifesto'])
      await expect(navigation.locator(`a[href="${path}"]`)).toBeVisible();
  }
  await expect(page.locator('main a[href^="/analises/"]').first()).toBeVisible();
  await expect(page.locator('main a[href^="/videos"]').first()).toHaveCount(0);
  await expect(page.locator('main a[href^="/indicador"]').first()).toHaveCount(0);
  await expect(page).toHaveTitle('Política, economia e vida cotidiana | MARGEM');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    /Atualidades e análises de política e economia do lado da classe trabalhadora/,
  );
  for (const selector of ['link[rel="canonical"]', 'meta[property="og:url"]']) {
    await expect(page.locator(selector)).toHaveAttribute(
      selector.startsWith('link') ? 'href' : 'content',
      'https://canal-margem.contato-canalmargem.workers.dev/',
    );
  }
  await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
  const schema = JSON.parse(
    (await page.locator('script[type="application/ld+json"]').textContent()) ?? '',
  );
  expect(schema['@type']).toBe('Organization');
  expect(schema.url).toBe('https://canal-margem.contato-canalmargem.workers.dev');
  await expect(page.locator('.hero__actions')).toHaveCSS('opacity', '1');
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
    ),
  ).toBe(true);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('CTA de atualidades continua disponível sem JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');
  await page.getByRole('link', { name: 'Acompanhar atualidades' }).click();
  await expect(page).toHaveURL(/\/atualidades\/?$/);
  await expect(page.locator('h1')).toHaveText('O presente também tem contexto');
  await context.close();
});
