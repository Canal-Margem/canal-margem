import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const legacySlugs = [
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
  'orcamento-publico',
  'jornada-de-trabalho',
  'tributos',
  'propriedade',
  'lucro',
  'mais-valia',
  'estado',
  'democracia',
  'servico-publico',
  'privatizacao',
  'federalismo',
  'trabalho',
  'merito',
  'cuidado',
  'aluguel',
  'trabalho-por-aplicativo',
  'pof',
  'salario-minimo',
  'produtividade',
  'endividamento',
  'tempo-livre',
  'necessidade',
  'imperialismo',
  'soberania',
  'bloqueio-economico',
  'neocolonialismo',
  'nacionalizacao',
  'doutrina-monroe',
  'complexo-militar-industrial',
  'guerra-fria',
  'desinformacao',
  'revolucao-socialista',
  'economia-planificada',
  'socialismo',
];

const slugs = [
  ...legacySlugs,
  'sindicalismo',
  'cesta-basica',
  'gestao-algoritmica',
  'direito-a-cidade',
  'terceirizacao',
  'mobilidade-urbana',
  'especulacao-imobiliaria',
  'reforma-tributaria',
  'justica-fiscal',
  'otan',
];

test('índice Conceitos lista conceitos e o guia sem JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/conceitos');
  await expect(page.locator('h1')).toHaveText('Conceitos de política e economia');
  await expect(page.locator('.concept-card')).toHaveCount(55);
  for (const slug of slugs)
    await expect(page.locator(`main a[href="/conceitos/${slug}"]`).first()).toBeVisible();
  await expect(page.locator('main a[href="/conceitos/como-ler-os-dados"]')).toBeVisible();
  await expect(page.locator('main a[href^="/indicador/"]')).toHaveCount(0);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://canalmargem.com.br/conceitos/',
  );
  await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
  await context.close();
});

for (const slug of slugs) {
  test(`conceito editorial tem conteúdo, fontes e SEO: ${slug}`, async ({ page }) => {
    await page.goto(`/conceitos/${slug}`);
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
      `https://canalmargem.com.br/conceitos/${slug}/`,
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
  await page.goto('/conceitos/como-ler-os-dados');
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

test('arquivo de redirects do Worker cobre todas as URLs antigas com 301', async () => {
  const redirects = await readFile('dist/_redirects', 'utf8');
  for (const slug of ['', 'como-ler-os-dados', ...slugs]) {
    const origem = slug ? `/entenda/${slug}` : '/entenda';
    const destino = slug ? `/conceitos/${slug}/` : '/conceitos/';
    expect(redirects).toContain(`${origem} ${destino} 301`);
    expect(redirects).toContain(`${origem}/ ${destino} 301`);
  }
  expect(redirects).not.toContain('/entenda/*');
});

test('sitemap inclui as páginas Conceitos e robots aponta para o sitemap', async () => {
  const sitemap = await readFile('dist/sitemap-0.xml', 'utf8');
  for (const route of [
    'conceitos',
    'conceitos/como-ler-os-dados',
    ...slugs.map((slug) => `conceitos/${slug}`),
  ])
    expect(sitemap).toContain(`https://canalmargem.com.br/${route}/`);
  expect(sitemap).not.toContain('https://canalmargem.com.br/entenda');
  const robots = await readFile('dist/robots.txt', 'utf8');
  expect(robots).toContain('Sitemap: https://canalmargem.com.br/sitemap-index.xml');
  expect(robots).not.toMatch(/Disallow:\s*\/(?:conceitos)?\s*$/m);
});

test('rotas antigas de Entenda redirecionam para Conceitos sem cadeia', async ({
  page,
  request,
}) => {
  for (const [origem, destino] of [
    ['/entenda', '/conceitos/'],
    ['/entenda/inflacao', '/conceitos/inflacao/'],
    ['/entenda/como-ler-os-dados', '/conceitos/como-ler-os-dados/'],
    ['/calculadora', '/conceitos/'],
    ['/indicador/inflacao', '/conceitos/inflacao/'],
    ['/indicador/cesta-basica', '/conceitos/cesta-basica/'],
  ] as const) {
    const resposta = await request.get(origem);
    const html = await resposta.text();
    expect(html).toContain(`content="0;url=${destino}"`);
    expect(html).toContain('content="noindex"');
    expect(html).not.toContain('url=/entenda');
    await page.goto(origem);
    await expect(page).toHaveURL(new RegExp(`${destino.replace(/\/$/, '')}/?$`));
  }
  const desconhecido = await request.get('/entenda/nao-existe');
  expect(desconhecido.status()).toBe(404);
});

test('índice e conceito mantêm acessibilidade e largura em telas estreitas', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 851 });
  for (const path of ['/conceitos', '/conceitos/inflacao', '/conceitos/informalidade']) {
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
  await page.goto('/conceitos/informalidade');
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

  await page.goto('/conceitos/desigualdade');
  await expect(
    page
      .locator('.conexoes__grupo[aria-labelledby="conexoes-citado"]')
      .locator('.conexoes__card[href="/conceitos/pib"]'),
  ).toBeVisible();

  for (const slug of slugs) {
    await page.goto(`/conceitos/${slug}`);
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
  await page.goto('/conceitos/informalidade');
  await expect(
    page.locator('.conexoes__card[href="/analises/um-dia-de-descanso-nao-basta"]'),
  ).toBeVisible();
  await context.close();
});

test('verbete da Selic preserva hierarquia e respiro do design system', async ({ page }) => {
  await page.goto('/conceitos/selic');
  const metrics = await page.evaluate(() => {
    const pageRoot = document.querySelector('.conceitos-page');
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

test('conceito com data de revisão própria exibe datetime coerente', async ({ page }) => {
  await page.goto('/conceitos/bloqueio-economico');
  const time = page.locator('#fontes time');
  await expect(time).toHaveAttribute('datetime', '2026-12-29');
  await expect(time).toHaveText('29 de dezembro de 2026');
});
