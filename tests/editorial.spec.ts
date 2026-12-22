import { expect, test } from '@playwright/test';

test('menu mobile permite navegar por teclado e fecha ao sair', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 851 });
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Abrir menu', exact: true });
  const menu = page.getByRole('dialog', { name: 'Menu', exact: true });
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(menu).toBeVisible();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(menu.getByRole('button', { name: 'Fechar menu' })).toBeFocused();
  for (const name of ['Atualidades', 'Temas', 'Conceitos', 'Análises', 'Manifesto', 'Busca']) {
    await page.keyboard.press('Tab');
    await expect(menu.getByRole('link', { name: new RegExp(name) })).toBeFocused();
  }
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(trigger).toBeFocused();
  await trigger.click();
  const analyses = menu.getByRole('link', { name: /Análises/ });
  await analyses.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/analises\/?$/);
  await expect(menu).toBeHidden();
});

test('menu mobile fecha ao mudar para a largura de desktop', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 851 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Abrir menu', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Menu', exact: true })).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 1000 });
  await expect(page.getByRole('dialog', { name: 'Menu', exact: true })).toBeHidden();
  await expect(page.getByRole('navigation', { name: 'Principal', exact: true })).toBeVisible();
});

test('busca com e sem acentos abre o mesmo tema', async ({ page }) => {
  const results = page.locator('[data-search-results]');
  await page.goto(`/busca?q=${encodeURIComponent('habitação')}`);
  await expect(page.getByRole('status')).toContainText(/\d+ resultados? para/);
  const accented = await results
    .locator('a')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href')));
  await page.goto('/busca?q=habitacao');
  await expect(page.getByRole('status')).toContainText(/\d+ resultados? para/);
  expect(
    await results
      .locator('a')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href'))),
  ).toEqual(accented);
  await results.locator('a[href="/temas/habitacao"]').click();
  await expect(page).toHaveURL(/\/temas\/habitacao\/?$/);
});

test('a antiga página de design system encaminha para Sobre', async ({ page }) => {
  await page.goto('/design-system');
  await expect(page).toHaveURL(/\/sobre\/?$/);
  await expect(page.locator('main h1')).toContainText('Mesmas pessoas');
});

test('página 404 informa o erro, oferece saídas e não entra no índice', async ({ page }) => {
  const response = await page.goto('/rota-que-nao-existe');
  expect(response?.status()).toBe(404);
  await expect(page.locator('main h1')).toContainText('à margem');
  await expect(page.locator('main a[href="/"]')).toBeVisible();
  await expect(page.locator('main a[href="/busca"]')).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow');
});
