import { describe, expect, it } from 'vitest';
import { backlinks, resolver, validarGrafo } from '@/lib/editorial-graph';

function analise(
  id: string,
  extra: { title?: string; aprofundamento?: string[]; relacionados?: string[] } = {},
) {
  return {
    id,
    data: {
      title: extra.title ?? `Análise ${id}`,
      dek: `Descrição de ${id}`,
      aprofundamento: extra.aprofundamento ?? [],
      relacionados: extra.relacionados ?? [],
    },
  };
}

function conceito(
  slug: string,
  extra: { related?: string[]; relatedArticles?: string[]; aprofundamento?: string[] } = {},
) {
  return {
    slug,
    title: `Conceito ${slug}`,
    question: `Pergunta de ${slug}?`,
    related: extra.related ?? [],
    relatedArticles: extra.relatedArticles ?? [],
    aprofundamento: extra.aprofundamento ?? [],
  };
}

const base = { atualidades: [] };

describe('grafo editorial', () => {
  it('monta rotas e resolve alvos', () => {
    const resultado = validarGrafo({
      ...base,
      analises: [analise('a', { aprofundamento: ['/entenda/inflacao'] })],
      conceitos: [conceito('inflacao')],
    });

    expect(resultado.erros).toEqual([]);
    expect(resultado.porRota.get('/analises/a')?.titulo).toBe('Análise a');
    expect(resolver(resultado, ['/entenda/inflacao']).map((no) => no.rota)).toEqual([
      '/entenda/inflacao',
    ]);
  });

  it('acusa alvo inexistente', () => {
    const resultado = validarGrafo({
      ...base,
      analises: [analise('a', { aprofundamento: ['/entenda/nao-existe'] })],
      conceitos: [],
    });

    expect(resultado.erros).toContain('/analises/a: alvo inexistente /entenda/nao-existe');
  });

  it('acusa ciclo em aprofundamento', () => {
    const resultado = validarGrafo({
      ...base,
      analises: [
        analise('a', { aprofundamento: ['/analises/b'] }),
        analise('b', { aprofundamento: ['/analises/a'] }),
      ],
      conceitos: [],
    });

    expect(resultado.erros.some((erro) => erro.includes('ciclo'))).toBe(true);
  });

  it('gera backlink para relacionados assimétricos', () => {
    const resultado = validarGrafo({
      ...base,
      analises: [analise('a', { relacionados: ['/analises/b'] }), analise('b')],
      conceitos: [],
    });

    expect(resultado.erros).toEqual([]);
    expect(backlinks(resultado, '/analises/b').map((no) => no.rota)).toEqual(['/analises/a']);
  });

  it('avisa nó órfão', () => {
    const resultado = validarGrafo({ ...base, analises: [analise('a')], conceitos: [] });
    expect(resultado.avisos).toContain('/analises/a: órfão (sem arestas de entrada ou saída)');
  });

  it('deriva relações de conceitos', () => {
    const resultado = validarGrafo({
      ...base,
      analises: [analise('a')],
      conceitos: [conceito('inflacao', { related: ['renda-real'], relatedArticles: ['a'] })],
    });

    expect(resultado.porRota.get('/entenda/inflacao')?.relacionados).toEqual([
      '/entenda/renda-real',
      '/analises/a',
    ]);
  });
});
