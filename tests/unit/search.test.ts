import { afterEach, describe, expect, it, vi } from 'vitest';
import { concepts } from '../../src/data/concepts';
import { conceptAliases } from '../../src/data/search-aliases';
import {
  indexSearchItems,
  normalizeSearch,
  type SearchItem,
  searchFilter,
  searchItems,
  searchTypes,
} from '../../src/lib/search';
import { createSearch } from '../../src/scripts/search';

const editorial: SearchItem = {
  type: 'Análise',
  title: 'Comida na mesa',
  text: 'Aluguel, salário e habitação no orçamento.',
  url: '/analises/comida',
  meta: 'Habitação / 02.10.2026',
};
const topic: SearchItem = {
  type: 'Tema',
  title: 'Habitação',
  text: 'Aluguel, moradia e o custo de viver na cidade.',
  url: '/temas/habitacao',
  meta: 'Tema',
};
const actuality: SearchItem = {
  type: 'Atualidade',
  title: 'Trabuco na Fazenda',
  text: 'Debate sobre banco, orçamento e economia.',
  url: '/atualidades/trabuco-na-fazenda',
  meta: 'Atualidade / 03.12.2026',
};
const catalog: SearchItem[] = [
  actuality,
  editorial,
  topic,
  ...concepts.map((concept) => ({
    type: 'Conceitos' as const,
    title: concept.title,
    text: `${concept.question} ${concept.definition} ${concept.importance}`,
    url: `/conceitos/${concept.slug}`,
    meta: 'Conceito',
    aliases: conceptAliases[concept.slug] ?? [],
  })),
];
const index = indexSearchItems(catalog);
const urls = (query: string) => searchItems(index, query).map((item) => item.url);

afterEach(() => vi.unstubAllGlobals());

describe('busca editorial em linguagem cotidiana', () => {
  it('todo conceito possui ao menos um alias de busca', () => {
    for (const concept of concepts)
      expect(conceptAliases[concept.slug]?.length, concept.slug).toBeGreaterThan(0);
  });

  it('usa aliases nos conceitos e texto nos artigos e temas', () => {
    expect(urls('carestia')).toContain('/conceitos/inflacao');
    expect(urls('salário')).toContain('/conceitos/renda-real');
    expect(urls('aluguel')).toContain(editorial.url);
    expect(urls('aluguel')).toContain(topic.url);
  });

  it('normaliza acentos, caixa, espaços e pontuação', () => {
    expect(urls('SALÁRIO!')).toEqual(urls('salario'));
    expect(normalizeSearch('  INFLAÇÃO — alimentação ')).toBe('inflacao alimentacao');
    expect(urls('dívida pública')).toContain('/conceitos/divida-publica');
  });

  it('exige todos os termos úteis e não inventa resultados', () => {
    for (const query of ['', ' ', 'a', 'de e para', '!!!', 'zzzxqv', 'comida zzzxqv'])
      expect(urls(query)).toEqual([]);
    expect(urls('salário inexistente')).toEqual([]);
  });

  it('filtra por análises, atualidades, temas e explicações', () => {
    for (const [filter, type, query] of [
      ['analises', 'Análise', 'aluguel'],
      ['atualidades', 'Atualidade', 'trabuco'],
      ['conceitos', 'Conceitos', 'salário'],
      ['temas', 'Tema', 'aluguel'],
    ] as const) {
      const results = searchItems(index, query, filter);
      expect(results.length).toBeGreaterThan(0);
      expect(results.every((item) => item.type === type)).toBe(true);
    }
    expect(searchTypes).toEqual(['Atualidade', 'Análise', 'Tema', 'Conceitos']);
    expect(searchFilter('desconhecido')).toBe('');
    expect(searchFilter(null)).toBe('');
    expect(searchFilter('conceitos')).toBe('conceitos');
    expect(searchFilter('entenda')).toBe('conceitos');
    expect(searchFilter('analises')).toBe('analises');
    expect(searchFilter('atualidades')).toBe('atualidades');
    expect(searchFilter('temas')).toBe('temas');
  });
});

describe('carregamento do índice', () => {
  it('compartilha o carregamento entre consultas e reutiliza o índice', async () => {
    const request = vi.fn().mockResolvedValue(new Response(JSON.stringify(catalog)));
    vi.stubGlobal('fetch', request);
    const search = createSearch('/busca.json');
    expect(await search(' ')).toEqual([]);
    expect(request).not.toHaveBeenCalled();
    const results = await Promise.all([search('comida'), search('dívida')]);
    expect(results.every((items) => items.length > 0)).toBe(true);
    expect(await search('salario', 'conceitos')).toEqual(
      searchItems(indexSearchItems(catalog), 'salario', 'conceitos'),
    );
    expect(request).toHaveBeenCalledTimes(1);
  });

  it.each([
    () => Promise.reject(new Error('offline')),
    () => Promise.resolve(new Response('indisponível', { status: 503 })),
    () => Promise.resolve(new Response('json inválido')),
    () => Promise.resolve(new Response(JSON.stringify({ items: [] }))),
    () =>
      Promise.resolve(new Response(JSON.stringify([{ ...editorial, url: 'javascript:alert(1)' }]))),
    () => Promise.resolve(new Response(JSON.stringify([{ ...editorial, url: '//externo.test' }]))),
    () => Promise.resolve(new Response(JSON.stringify([{ ...editorial, url: '/\\externo.test' }]))),
    () => Promise.resolve(new Response(JSON.stringify([{ ...editorial, aliases: [null] }]))),
  ])('rejeita falhas e índices inválidos e permite nova tentativa', async (failure) => {
    const request = vi
      .fn()
      .mockImplementationOnce(failure)
      .mockResolvedValueOnce(new Response(JSON.stringify(catalog)));
    vi.stubGlobal('fetch', request);
    const search = createSearch('/busca.json');
    await expect(search('comida')).rejects.toThrow();
    expect((await search('comida')).length).toBeGreaterThan(0);
    expect(request).toHaveBeenCalledTimes(2);
  });
});
