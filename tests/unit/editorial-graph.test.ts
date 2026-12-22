import { describe, expect, it } from 'vitest';
import { backlinks, conexoesDoConceito, resolver, validarGrafo } from '@/lib/editorial-graph';

function analise(
  id: string,
  extra: { title?: string; aprofundamento?: string[]; relacionados?: string[]; body?: string } = {},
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
      analises: [analise('a', { aprofundamento: ['/conceitos/inflacao'] })],
      conceitos: [conceito('inflacao')],
    });

    expect(resultado.erros).toEqual([]);
    expect(resultado.porRota.get('/analises/a')?.titulo).toBe('Análise a');
    expect(resolver(resultado, ['/conceitos/inflacao']).map((no) => no.rota)).toEqual([
      '/conceitos/inflacao',
    ]);
  });

  it('acusa alvo inexistente', () => {
    const resultado = validarGrafo({
      ...base,
      analises: [analise('a', { aprofundamento: ['/conceitos/nao-existe'] })],
      conceitos: [],
    });

    expect(resultado.erros).toContain('/analises/a: alvo inexistente /conceitos/nao-existe');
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

  it('gera backlink para relacionados assimétricos e avisa só a assimetria', () => {
    const resultado = validarGrafo({
      ...base,
      analises: [
        analise('a', { relacionados: ['/analises/b'] }),
        analise('b'),
        analise('c', { relacionados: ['/analises/d'] }),
        analise('d', { relacionados: ['/analises/c'] }),
      ],
      conceitos: [],
    });
    expect(resultado.erros).toEqual([]);
    expect(resultado.avisos.filter((aviso) => aviso.includes('assimétrico'))).toEqual([
      '/analises/a: relacionados assimétrico com /analises/b',
    ]);
    expect(backlinks(resultado, '/analises/b').map((no) => no.rota)).toEqual(['/analises/a']);
  });

  it('aceita entradas sem body ou campos opcionais de grafo', () => {
    const r = validarGrafo({
      analises: [{ id: 'a', data: { title: 'Análise a', dek: 'Descrição' } }],
      atualidades: [{ id: 'b', data: { title: 'Atualidade b', dek: 'Descrição' } }],
      conceitos: [{ slug: 'c', title: 'Conceito c', question: 'Pergunta?' }],
    });
    expect(r.erros).toEqual([]);
    expect(r.lacunas).toEqual([]);
    expect(r.porRota.get('/analises/a')).toMatchObject({ aprofundamento: [], relacionados: [] });
    expect(r.porRota.get('/atualidades/b')?.aprofundamento).toEqual([]);
    expect(r.porRota.get('/conceitos/c')?.relacionados).toEqual([]);
  });

  it('avisa nó órfão', () => {
    const resultado = validarGrafo({ ...base, analises: [analise('a')], conceitos: [] });
    expect(resultado.avisos).toContain('/analises/a: órfão (sem arestas de entrada ou saída)');
  });

  it('registra link do corpo para rota inexistente como lacuna, não erro', () => {
    const body = 'Veja o [conceito futuro](/conceitos/nao-existe) e o [hub](/temas/trabalho).';
    const r = validarGrafo({ ...base, analises: [analise('a', { body })], conceitos: [] });
    expect(r.erros).toEqual([]);
    expect(r.lacunas).toEqual(['/analises/a: link para rota inexistente /conceitos/nao-existe']);
  });

  it('não registra lacuna para nó existente, guia público ou link externo', () => {
    const body =
      'Veja [inflação](/conceitos/inflacao/) e [o guia](/conceitos/como-ler-os-dados#periodo). Fonte [externa](https://example.org) e [âncora](#secao).';
    const r = validarGrafo({
      ...base,
      analises: [analise('a', { body })],
      conceitos: [conceito('inflacao')],
    });
    expect(r.lacunas).toEqual([]);
  });

  it('registra lacuna no corpo de atualidade e deduplica rotas repetidas', () => {
    const body = 'Repete [destino](/analises/nao-existe) e [de novo](/analises/nao-existe/).';
    const r = validarGrafo({
      analises: [],
      atualidades: [{ id: 'a', body, data: { title: 'Atualidade a', dek: 'Descrição' } }],
      conceitos: [],
    });
    expect(r.lacunas).toEqual(['/atualidades/a: link para rota inexistente /analises/nao-existe']);
  });

  it('extrai imagem clicável, título, referência, espaços e HTML; ignora código e escape', () => {
    const body = [
      '[![alt](/imagens/x.png)](/conceitos/imagem-clicavel)',
      '[com título](/analises/com-titulo (um título))',
      '[com espaços]( /analises/com-espacos )',
      '[texto][ref]',
      '[ref]: /conceitos/por-referencia',
      '<a href="/conceitos/em-html">HTML</a>',
      '`[texto](/conceitos/em-codigo)` e \\[escapado](/conceitos/escapado)',
      '```md',
      '[bloco](/conceitos/em-bloco)',
      '```',
    ].join('\n');
    const r = validarGrafo({ ...base, analises: [analise('a', { body })], conceitos: [] });
    expect(r.erros).toEqual([]);
    expect(r.lacunas).toEqual([
      '/analises/a: link para rota inexistente /conceitos/imagem-clicavel',
      '/analises/a: link para rota inexistente /analises/com-titulo',
      '/analises/a: link para rota inexistente /analises/com-espacos',
      '/analises/a: link para rota inexistente /conceitos/por-referencia',
      '/analises/a: link para rota inexistente /conceitos/em-html',
    ]);
  });

  it('deriva relações de conceitos', () => {
    const resultado = validarGrafo({
      ...base,
      analises: [analise('a')],
      conceitos: [conceito('inflacao', { related: ['renda-real'], relatedArticles: ['a'] })],
    });

    expect(resultado.porRota.get('/conceitos/inflacao')?.relacionados).toEqual([
      '/conceitos/renda-real',
      '/analises/a',
    ]);
  });

  it('filtra aprofundamento e backlinks de conceito contra conexões já exibidas', () => {
    const resultado = validarGrafo({
      ...base,
      analises: [
        analise('a', { aprofundamento: ['/conceitos/inflacao'] }),
        analise('b', { relacionados: ['/conceitos/inflacao'] }),
      ],
      conceitos: [
        conceito('inflacao', {
          aprofundamento: ['/conceitos/selic', '/analises/a'],
          related: ['renda-real'],
          relatedArticles: ['a'],
        }),
        conceito('renda-real'),
        conceito('selic'),
      ],
    });
    const conexoes = conexoesDoConceito(resultado, '/conceitos/inflacao', [
      '/conceitos/renda-real',
      '/analises/a',
    ]);

    expect(conexoes.aprofundamento.map((no) => no.rota)).toEqual(['/conceitos/selic']);
    expect(conexoes.citadoEm.map((no) => no.rota)).toEqual(['/analises/b']);
  });
});
