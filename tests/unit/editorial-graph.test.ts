import { describe, expect, it } from 'vitest';
import { backlinks, resolver, validarGrafo } from '@/lib/editorial-graph';

function analise(
  id: string,
  extra: {
    title?: string;
    aprofundamento?: string[];
    relacionados?: string[];
    body?: string;
  } = {},
) {
  return {
    id,
    body: extra.body,
    data: {
      title: extra.title ?? `Análise ${id}`,
      dek: `Descrição de ${id}`,
      aprofundamento: extra.aprofundamento ?? [],
      relacionados: extra.relacionados ?? [],
    },
  };
}

function atualidade(
  id: string,
  extra: {
    title?: string;
    aprofundamento?: string[];
    relacionados?: string[];
    body?: string;
  } = {},
) {
  return {
    id,
    body: extra.body,
    data: {
      title: extra.title ?? `Atualidade ${id}`,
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

  it('gera backlink para relacionados assimétricos e avisa a assimetria', () => {
    const resultado = validarGrafo({
      ...base,
      analises: [analise('a', { relacionados: ['/analises/b'] }), analise('b')],
      conceitos: [],
    });

    expect(resultado.erros).toEqual([]);
    expect(resultado.avisos).toContain('/analises/a: relacionados assimétrico com /analises/b');
    expect(backlinks(resultado, '/analises/b').map((no) => no.rota)).toEqual(['/analises/a']);
  });

  it('não avisa relacionados simétricos', () => {
    const resultado = validarGrafo({
      ...base,
      analises: [
        analise('a', { relacionados: ['/analises/b'] }),
        analise('b', { relacionados: ['/analises/a'] }),
      ],
      conceitos: [],
    });

    expect(resultado.avisos.some((aviso) => aviso.includes('assimétrico'))).toBe(false);
  });

  it('aceita entrada sem campos opcionais de grafo', () => {
    const resultado = validarGrafo({
      ...base,
      analises: [{ id: 'a', data: { title: 'Análise a', dek: 'Descrição' } }],
      conceitos: [],
    });

    expect(resultado.erros).toEqual([]);
    expect(resultado.porRota.get('/analises/a')?.aprofundamento).toEqual([]);
    expect(resultado.porRota.get('/analises/a')?.relacionados).toEqual([]);
  });

  it('avisa nó órfão', () => {
    const resultado = validarGrafo({ ...base, analises: [analise('a')], conceitos: [] });
    expect(resultado.avisos).toContain('/analises/a: órfão (sem arestas de entrada ou saída)');
  });

  it('registra link do corpo para rota inexistente como lacuna, não erro', () => {
    const resultado = validarGrafo({
      ...base,
      analises: [
        analise('a', {
          body: 'Veja o [conceito futuro](/entenda/nao-existe) e o [hub](/temas/trabalho).',
        }),
      ],
      conceitos: [],
    });

    expect(resultado.erros).toEqual([]);
    expect(resultado.lacunas).toEqual([
      '/analises/a: link para rota inexistente /entenda/nao-existe',
    ]);
  });

  it('não registra lacuna para nó existente, guia público ou link externo', () => {
    const resultado = validarGrafo({
      ...base,
      analises: [
        analise('a', {
          body: [
            'Veja [inflação](/entenda/inflacao/) e [o guia](/entenda/como-ler-os-dados#periodo).',
            'Fonte [externa](https://example.org) e [âncora](#secao).',
          ].join(' '),
        }),
      ],
      conceitos: [conceito('inflacao')],
    });

    expect(resultado.lacunas).toEqual([]);
  });

  it('registra lacuna no corpo de atualidade e deduplica rotas repetidas', () => {
    const resultado = validarGrafo({
      analises: [],
      atualidades: [
        atualidade('a', {
          body: 'Repete [destino](/analises/nao-existe) e [de novo](/analises/nao-existe/).',
        }),
      ],
      conceitos: [],
    });

    expect(resultado.lacunas).toEqual([
      '/atualidades/a: link para rota inexistente /analises/nao-existe',
    ]);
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
