import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const analyticsHosts = [
  'cloudflareinsights.com',
  'googletagmanager.com',
  'google-analytics.com',
  'clarity.ms',
  'hotjar.com',
  'contentsquare.net',
  'posthog.com',
  'plausible.io',
  'umami',
  'matomo',
];

function htmlFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return htmlFiles(full);
    return entry.isFile() && entry.name.endsWith('.html') ? [full] : [];
  });
}

function footerPrivacyLinks(html: string): number {
  const footer = html.match(/<footer\b[^>]*>([\s\S]*?)<\/footer>/i)?.[1] ?? '';
  return [...footer.matchAll(/href="\/privacidade\/?"/g)].length;
}

function scriptSrcs(html: string): string[] {
  return [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/gi)].map((match) => match[1]);
}

function sitemapRoutes(): string[] {
  const index = readFileSync('dist/sitemap-index.xml', 'utf8');
  const parts = [...index.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) =>
    path.join('dist', new URL(match[1]).pathname.replace(/^\//, '')),
  );
  return parts.flatMap((file) =>
    [...readFileSync(file, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) =>
      match[1].replace('https://canalmargem.com.br', ''),
    ),
  );
}

test('dist não carrega script externo nem host de analytics em nenhum HTML', () => {
  for (const file of htmlFiles('dist')) {
    const html = readFileSync(file, 'utf8');
    for (const src of scriptSrcs(html)) {
      expect(src.startsWith('/') && !src.startsWith('//'), `${file}: ${src}`).toBe(true);
    }
    for (const host of analyticsHosts) {
      expect(html.toLowerCase(), `${file} referencia ${host}`).not.toContain(host);
    }
  }
});

test('toda página do sitemap e a 404 têm exatamente um link de rodapé para /privacidade', () => {
  const routes = sitemapRoutes();
  expect(routes).toContain('/privacidade/');
  const files = [
    ...routes.map((route) =>
      path.join('dist', route === '/' ? 'index.html' : `${route.replace(/^\//, '')}index.html`),
    ),
    path.join('dist', '404.html'),
  ];
  for (const file of files) {
    const html = readFileSync(file, 'utf8');
    expect(footerPrivacyLinks(html), file).toBe(1);
  }
});

test('HTML de /privacidade no dist tem canonical, og:url, sem noindex e seções obrigatórias', () => {
  const html = readFileSync('dist/privacidade/index.html', 'utf8');
  const canonical = html.match(/<link\b[^>]*rel="canonical"[^>]*>/i)?.[0] ?? '';
  const ogUrl = html.match(/<meta\b[^>]*property="og:url"[^>]*>/i)?.[0] ?? '';
  expect(canonical).toContain('href="https://canalmargem.com.br/privacidade/"');
  expect(ogUrl).toContain('content="https://canalmargem.com.br/privacidade/"');
  expect(html).not.toMatch(/noindex/i);
  expect([...html.matchAll(/<h1\b/gi)]).toHaveLength(1);
  expect([...html.matchAll(/<main\b/gi)]).toHaveLength(1);
  for (const id of ['controlador', 'dados', 'cookies', 'retencao', 'direitos']) {
    expect(html).toContain(`id="${id}"`);
  }
  for (const fornecedor of ['Cloudflare', 'Google', 'Microsoft', 'UptimeRobot']) {
    expect(html).toContain(fornecedor);
  }
});

test('página de privacidade tem conteúdo, seções e acessibilidade', async ({ page }) => {
  await page.goto('/privacidade');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('h1')).toContainText('Privacidade');
  for (const id of ['controlador', 'dados', 'cookies', 'retencao', 'direitos']) {
    await expect(page.locator(`#${id}`)).toBeVisible();
  }
  for (const fornecedor of ['Cloudflare', 'Google', 'Microsoft', 'UptimeRobot']) {
    await expect(page.locator('main')).toContainText(fornecedor);
  }
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('link de privacidade do rodapé é único, focável por teclado e navega', async ({ page }) => {
  await page.goto('/');
  const link = page.locator('footer a[href="/privacidade"]');
  await expect(link).toHaveCount(1);
  await page.locator('footer a[href="/sobre#creditos"]').focus();
  await page.keyboard.press('Shift+Tab');
  await expect(link).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/privacidade\/?$/);
  await expect(page.locator('footer a[href="/privacidade"]')).toHaveCount(1);
});

test.describe('sem JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('página de privacidade e link do rodapé funcionam sem JavaScript', async ({ page }) => {
    await page.goto('/privacidade');
    await expect(page.locator('h1')).toContainText('Privacidade');
    await expect(page.locator('#direitos')).toBeVisible();
    await page.locator('footer a[href="/privacidade"]').click();
    await expect(page).toHaveURL(/\/privacidade\/?$/);
    await expect(page.locator('#direitos')).toBeVisible();
  });
});
