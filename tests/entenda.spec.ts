import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const slugs = [
  'inflacao',
  'renda-real',
  'renda-nominal',
  'pib',
  'pib-per-capita',
  'divida-publica',
  'deficit',
  'juros',
  'selic',
  'informalidade',
  'desigualdade',
];

test('índice Entenda lista conceitos e o guia sem JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/entenda');
  await expect(page.locator('h1')).toHaveText('Entenda política e economia');
  await expect(page.locator('.concept-card')).toHaveCount(11);
  for (const slug of slugs)
    await expect(page.locator(`main a[href="/entenda/${slug}"]`).first()).toBeVisible();
  await expect(page.locator('main a[href="/entenda/como-ler-os-dados"]')).toBeVisible();
  await expect(page.locator('main a[href^="/indicador/"]')).toHaveCount(0);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://canalmargem.com.br/entenda/',
  );
  await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
  await context.close();
});

for (const slug of slugs) {
  test(`conceito editorial tem conteúdo, fontes e SEO: ${slug}`, async ({ page }) => {
    await page.goto(`/entenda/${slug}`);
    await expect(page.locator('h1')).toHaveCount(1);
    for (const id of [
      'conceito',
      'importancia',
      'interpretacao',
      'limites',
      'acompanhar',
      'fontes',
      'aprofundar',
    ])
      await expect(page.locator(`#${id}`)).toBeVisible();
    const example = page.getByRole('complementary', { name: 'Exemplo', exact: true });
    await expect(example.locator('h3')).toHaveText('Exemplo');
    await expect(example.locator('p')).toHaveCount(1);
    expect(await page.locator('#fontes a[href^="https://"]').count()).toBeGreaterThanOrEqual(2);
    expect(await page.locator('#aprofundar a[href^="/analises/"]').count()).toBeGreaterThanOrEqual(
      2,
    );
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.+/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      `https://canalmargem.com.br/entenda/${slug}/`,
    );
    await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);

    const schema = JSON.parse(
      (await page.locator('script[type="application/ld+json"]').textContent()) ?? '[]',
    );
    expect(schema[0]['@type']).toBe('BreadcrumbList');
    expect(schema[1]['@type']).toBe('DefinedTerm');
    expect(schema[1].subjectOf.citation).toEqual(
      await page
        .locator('#fontes a')
        .evaluateAll((links) => links.map((link) => (link as HTMLAnchorElement).href)),
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      ),
    ).toBe(true);
  });
}

test('guia explica limites de leitura e declara o ponto de vista editorial', async ({ page }) => {
  await page.goto('/entenda/como-ler-os-dados');
  await expect(page.locator('h1')).toHaveText('Como ler índices econômicos');
  await expect(page.locator('section[aria-labelledby="periodo"]')).toContainText(
    'inflação menor significa que os preços sobem mais devagar',
  );
  await expect(page.locator('section[aria-labelledby="distribuicao"]')).toContainText(
    'Uma média pode subir',
  );
  await expect(page.locator('section[aria-labelledby="causalidade"]')).toContainText(
    'não prova causa',
  );
  const position = page.locator('section[aria-labelledby="posicao"]');
  await expect(position).toContainText(
    'A MARGEM parte das condições de vida da classe trabalhadora',
  );
  await expect(position.locator('a[href="/manifesto"]')).toBeVisible();
});

test('sitemap inclui as páginas Entenda e robots aponta para o sitemap', async () => {
  const sitemap = await readFile('dist/sitemap-0.xml', 'utf8');
  for (const route of [
    'entenda',
    'entenda/como-ler-os-dados',
    ...slugs.map((slug) => `entenda/${slug}`),
  ])
    expect(sitemap).toContain(`https://canalmargem.com.br/${route}/`);
  const robots = await readFile('dist/robots.txt', 'utf8');
  expect(robots).toContain('Sitemap: https://canalmargem.com.br/sitemap-index.xml');
  expect(robots).not.toMatch(/Disallow:\s*\/(?:entenda)?\s*$/m);
});

test('índice e conceito mantêm acessibilidade e largura em telas estreitas', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 851 });
  for (const path of ['/entenda', '/entenda/inflacao', '/entenda/informalidade']) {
    await page.goto(path);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      ),
    ).toBe(true);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
});

test('conceito exibe backlinks complementares sem duplicar leitura relacionada', async ({
  page,
}) => {
  await page.goto('/entenda/informalidade');
  const citado = page.locator('.conexoes__grupo[aria-labelledby="conexoes-citado"]');
  await expect(
    citado.locator('.conexoes__card[href="/analises/um-dia-de-descanso-nao-basta"]'),
  ).toBeVisible();
  await expect(
    citado.locator('.conexoes__card[href="/analises/quem-controla-a-fila-do-app"]'),
  ).toHaveCount(0);
  await expect(
    page.locator('#aprofundar .related-articles a[href="/analises/quem-controla-a-fila-do-app"]'),
  ).toBeVisible();

  await page.goto('/entenda/desigualdade');
  await expect(
    page
      .locator('.conexoes__grupo[aria-labelledby="conexoes-citado"]')
      .locator('.conexoes__card[href="/entenda/pib"]'),
  ).toBeVisible();

  for (const slug of slugs) {
    await page.goto(`/entenda/${slug}`);
    const hrefs = await page
      .locator(
        'section[aria-labelledby="conceitos-relacionados"] a, #aprofundar .related-articles a, .conexoes__card',
      )
      .evaluateAll((links) => links.map((link) => link.getAttribute('href')));
    expect(new Set(hrefs).size, slug).toBe(hrefs.length);
  }
});

test('conexões do conceito ficam no HTML sem JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/entenda/informalidade');
  await expect(
    page.locator('.conexoes__card[href="/analises/um-dia-de-descanso-nao-basta"]'),
  ).toBeVisible();
  await context.close();
});

test('verbete da Selic preserva hierarquia e respiro do design system', async ({ page }) => {
  await page.goto('/entenda/selic');
  const metrics = await page.evaluate(() => {
    const pageRoot = document.querySelector('.entenda-page');
    const section = document.querySelector('#conceito');
    const heading = section?.querySelector('h2');
    const related = document.querySelector('.related-articles');
    if (!pageRoot || !section || !heading || !related)
      throw new Error('Estrutura do verbete incompleta');
    return {
      pageGap: Number.parseFloat(getComputedStyle(pageRoot).rowGap),
      sectionPadding: Number.parseFloat(getComputedStyle(section).paddingTop),
      headingFont: getComputedStyle(heading).fontFamily,
      relatedGap: Number.parseFloat(getComputedStyle(related).rowGap),
    };
  });

  expect(metrics.pageGap).toBeGreaterThanOrEqual(64);
  expect(metrics.sectionPadding).toBeGreaterThanOrEqual(40);
  expect(metrics.headingFont).toContain('Bebas Neue');
  expect(metrics.relatedGap).toBeGreaterThanOrEqual(24);
});
