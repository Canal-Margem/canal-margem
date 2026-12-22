import { describe, expect, it } from 'vitest';
import { detectarLacunas } from '../../scripts/lib/lacunas.mjs';

describe('detectarLacunas', () => {
  it('detecta link interno sem nó e agrupa por destino', () => {
    const resultado = detectarLacunas({
      arquivos: [
        {
          caminho: 'src/content/analises/a.md',
          corpo: 'Veja [jornada](/conceitos/jornada-de-trabalho) e [fonte](https://example.org).',
        },
        {
          caminho: 'src/content/atualidades/b.md',
          corpo: 'Outra [jornada de trabalho](/conceitos/jornada-de-trabalho).',
        },
      ],
      rotasConhecidas: ['/analises/a', '/atualidades/b'],
      assuntos: [],
      issuesAbertas: [],
    });

    expect(resultado.propostas).toEqual([
      {
        assunto: 'jornada',
        destino: '/conceitos/jornada-de-trabalho',
        frequencia: 2,
        arquivos: 2,
        prioridade: 'alta',
        evidencias: ['src/content/analises/a.md:1', 'src/content/atualidades/b.md:1'],
      },
    ]);
    expect(resultado.descartadas).toEqual([]);
  });

  it('ignora rota existente, hub e link externo', () => {
    const resultado = detectarLacunas({
      arquivos: [
        {
          caminho: 'src/content/analises/a.md',
          corpo: [
            'Veja [inflação](/conceitos/inflacao), [tema](/temas/trabalho) e [fora](https://example.org).',
            'Também [guia](/conceitos/como-ler-os-dados) e ![imagem](/conceitos/ignorar).',
          ].join(' '),
        },
      ],
      rotasConhecidas: ['/analises/a', '/conceitos/inflacao'],
      assuntos: [],
      issuesAbertas: [],
    });

    expect(resultado.propostas).toEqual([]);
  });

  it('não conta destino de URL como menção', () => {
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo: 'Veja [tema](/temas/trabalho).' }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [{ assunto: 'Trabalho', destino: '/conceitos/trabalho', termos: ['trabalho'] }],
      issuesAbertas: [],
    });

    expect(resultado.propostas).toEqual([]);
  });

  it('agrupa menções, calcula prioridade e ordena por prioridade e frequência', () => {
    const resultado = detectarLacunas({
      arquivos: [
        {
          caminho: 'a.md',
          corpo: 'termo a termo a termo a termo a termo b termo c termo c',
        },
        { caminho: 'b.md', corpo: 'termo c termo a' },
      ],
      rotasConhecidas: ['/analises/a'],
      assuntos: [
        { assunto: 'Assunto A', destino: '/conceitos/a', termos: ['termo a'], prioridade: 'media' },
        { assunto: 'Assunto B', destino: '/conceitos/b', termos: ['termo b'], prioridade: 'alta' },
        { assunto: 'Assunto C', destino: '/conceitos/c', termos: ['termo c'] },
      ],
      issuesAbertas: [],
    });

    expect(
      resultado.propostas.map((item) => [item.assunto, item.prioridade, item.frequencia]),
    ).toEqual([
      ['Assunto B', 'alta', 1],
      ['Assunto A', 'media', 5],
      ['Assunto C', 'media', 3],
    ]);
  });

  it('descarta lacuna que já aparece em issue aberta', () => {
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo: 'jornada de trabalho e orçamento público' }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [
        {
          assunto: 'Jornada de trabalho',
          destino: '/conceitos/jornada-de-trabalho',
          termos: ['jornada de trabalho'],
          prioridade: 'alta',
        },
        {
          assunto: 'Orçamento público',
          destino: '/conceitos/orcamento-publico',
          termos: ['orçamento público'],
          prioridade: 'alta',
        },
      ],
      issuesAbertas: [
        { numero: 99, titulo: 'content: cria conceito de jornada de trabalho', corpo: '' },
      ],
    });

    expect(resultado.propostas.map((item) => item.assunto)).toEqual(['Orçamento público']);
    expect(resultado.descartadas).toEqual([
      expect.objectContaining({
        assunto: 'Jornada de trabalho',
        destino: '/conceitos/jornada-de-trabalho',
        issue: 99,
      }),
    ]);
  });

  it('não duplica frequência quando o texto do link coincide com o termo configurado', () => {
    const resultado = detectarLacunas({
      arquivos: [
        { caminho: 'a.md', corpo: '[Jornada de trabalho](/conceitos/jornada-de-trabalho)' },
      ],
      rotasConhecidas: ['/analises/a'],
      assuntos: [
        {
          assunto: 'Jornada de trabalho',
          destino: '/conceitos/jornada-de-trabalho',
          termos: ['jornada de trabalho', 'jornada'],
          prioridade: 'alta',
        },
      ],
      issuesAbertas: [],
    });

    expect(resultado.propostas[0]).toMatchObject({
      assunto: 'Jornada de trabalho',
      frequencia: 1,
      arquivos: 1,
    });
  });

  it('extrai link HTML, preserva linha após código e reconhece parênteses no destino', () => {
    const corpo = [
      '```md',
      '[bloco](/conceitos/bloco)',
      '```',
      '`[inline](/conceitos/inline)`',
      '<a href="/conceitos/em-html"><strong>HTML</strong></a>',
      '[link](/conceitos/link_(x))',
      'https://exemplo.org/conceitos/tributos',
    ].join('\n');
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [],
      issuesAbertas: [],
    });

    expect(resultado.propostas.map((item) => [item.destino, item.evidencias[0]])).toEqual([
      ['/conceitos/em-html', 'a.md:5'],
      ['/conceitos/link_(x)', 'a.md:6'],
    ]);
  });

  it('não conta código, HTML, URL, imagem, referência ou links externos/relativos como menção', () => {
    const corpo = [
      '```md',
      'tributos no bloco',
      '```',
      '`tributos` e <!-- tributos em comentário -->',
      'https://exemplo.org/tributos',
      '[link](https://exemplo.org/a_(b)/tributos)',
      '[tributos](https://exemplo.org/x)',
      '[tributos][t] e [tributos]',
      '[t]: https://exemplo.org/tributos',
      '[tributos]: https://exemplo.org/tributos',
      '![tributos](/img/tributos.png) e ![tributos]',
      '[veja](../tributos) e [x](//cdn/tributos)',
      '//cdn/tributos e exemplo.org/tributos e canalmargem.com.br/endenta/tributos',
      '<a href="/temas/tributos">tributos</a>',
    ].join('\n');
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [{ assunto: 'Tributos', destino: '/conceitos/tributos', termos: ['tributos'] }],
      issuesAbertas: [],
    });

    expect(resultado.propostas).toEqual([]);
  });

  it('ignora links em comentário HTML e código indentado, preservando linha', () => {
    const corpo = [
      '    [codigo](/conceitos/codigo)',
      '    tributos no código',
      '',
      '<!-- [rascunho](/conceitos/rascunho) -->',
      '[real](/conceitos/real)',
      '<!-- `tributos` --> texto em debate',
    ].join('\n');
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [{ assunto: 'Tributos', destino: '/conceitos/tributos', termos: ['tributos'] }],
      issuesAbertas: [],
    });

    expect(resultado.propostas).toEqual([
      expect.objectContaining({
        destino: '/conceitos/real',
        evidencias: ['a.md:5'],
        frequencia: 1,
      }),
    ]);
  });

  it('código com comentário HTML e fence com info string não escondem links reais', () => {
    const corpo = [
      'Use `<!--` e [tributos](/conceitos/tributos) --> fim',
      '```md',
      '```js',
      '[falso](/conceitos/falso)',
      '```',
      '[real](/conceitos/real)',
    ].join('\n');
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [],
      issuesAbertas: [],
    });

    expect(resultado.propostas.map((item) => item.destino).sort()).toEqual([
      '/conceitos/real',
      '/conceitos/tributos',
    ]);
  });

  it('não trata destino escapado como lacuna e nem URL externa em query como dedupe', () => {
    const resultado = detectarLacunas({
      arquivos: [
        {
          caminho: 'a.md',
          corpo: '[x](/conceitos/foo\\-bar) e [z](/conceitos/query)',
        },
      ],
      rotasConhecidas: ['/analises/a', '/conceitos/foo-bar'],
      assuntos: [],
      issuesAbertas: [
        {
          numero: 9,
          titulo: 'docs: exemplo',
          corpo: 'Veja https://exemplo.org/?u=/conceitos/query#x.',
        },
      ],
    });

    expect(resultado.propostas.map((item) => item.destino)).toEqual(['/conceitos/query']);
  });

  it('preserva menor literal seguido de tag HTML real', () => {
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo: 'renda<salário e tributos <em>x</em>' }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [{ assunto: 'Tributos', destino: '/conceitos/tributos', termos: ['tributos'] }],
      issuesAbertas: [],
    });

    expect(resultado.propostas[0]).toMatchObject({
      destino: '/conceitos/tributos',
      frequencia: 1,
    });
  });

  it('comentário HTML com backtick não esconde menção seguinte', () => {
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo: '<!-- ` --> tributos em debate' }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [{ assunto: 'Tributos', destino: '/conceitos/tributos', termos: ['tributos'] }],
      issuesAbertas: [],
    });

    expect(resultado.propostas[0]).toMatchObject({
      destino: '/conceitos/tributos',
      frequencia: 1,
      evidencias: ['a.md:1'],
    });
  });

  it('backtick solto na prosa não atravessa fence nem comentário para esconder link real', () => {
    const resultado = detectarLacunas({
      arquivos: [
        {
          caminho: 'fence.md',
          corpo: 'Use `solto e [real](/conceitos/real)\n```md\n`\n```',
        },
        {
          caminho: 'comentario.md',
          corpo: 'Use `solto e [outro](/conceitos/outro)\n<!-- ` -->',
        },
        {
          caminho: 'paragrafo.md',
          corpo: 'Use `solto\n\n[paragrafo](/conceitos/paragrafo)\n\nfim `',
        },
      ],
      rotasConhecidas: ['/analises/a'],
      assuntos: [],
      issuesAbertas: [],
    });

    expect(resultado.propostas.map((item) => item.destino).sort()).toEqual([
      '/conceitos/outro',
      '/conceitos/paragrafo',
      '/conceitos/real',
    ]);
  });

  it('estado de linha acompanha escape, comentário e código indentado', () => {
    const resultado = detectarLacunas({
      arquivos: [
        {
          caminho: 'escape.md',
          corpo: 'linha\\\n\n    [falso](/conceitos/falso-escape)',
        },
        {
          caminho: 'comentario.md',
          corpo: '<!-- x -->\n    [falso](/conceitos/falso-comentario)',
        },
        { caminho: 'real.md', corpo: '[real](/conceitos/real)' },
      ],
      rotasConhecidas: ['/analises/a'],
      assuntos: [],
      issuesAbertas: [],
    });

    expect(resultado.propostas.map((item) => item.destino)).toEqual(['/conceitos/real']);
  });

  it('mascara frontmatter na biblioteca e informa a linha da menção', () => {
    const corpo = ['---', 'title: "Tributos"', '---', '', 'Texto sobre tributos.'].join('\n');
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [{ assunto: 'Tributos', destino: '/conceitos/tributos', termos: ['tributos'] }],
      issuesAbertas: [],
    });

    expect(resultado.propostas[0]).toMatchObject({
      destino: '/conceitos/tributos',
      frequencia: 1,
      evidencias: ['a.md:5'],
    });
  });

  it('detecta link interno por referência completa e abreviada', () => {
    const corpo = [
      '[texto][ref] e [rótulo]',
      '[ref]: /conceitos/nao-existe',
      '[rótulo]: /conceitos/outro',
    ].join('\n');
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [],
      issuesAbertas: [],
    });

    expect(resultado.propostas.map((item) => item.destino).sort()).toEqual([
      '/conceitos/nao-existe',
      '/conceitos/outro',
    ]);
    expect(resultado.propostas.every((item) => item.frequencia === 1)).toBe(true);
  });

  it('não gera lacuna para imagens por referência nem referência escapada', () => {
    const corpo = [
      '![foto][ref] e ![foto][] e ![foto] e \\[escapada][ref]',
      '[ref]: /conceitos/foto',
      '[foto]: /conceitos/foto',
    ].join('\n');
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [],
      issuesAbertas: [],
    });

    expect(resultado.propostas).toEqual([]);
  });

  it('informa linha válida quando menção multi-palavra cruza linhas', () => {
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo: 'jornada\nde trabalho' }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [
        {
          assunto: 'Jornada de trabalho',
          destino: '/conceitos/jornada-de-trabalho',
          termos: ['jornada de trabalho'],
        },
      ],
      issuesAbertas: [],
    });

    expect(resultado.propostas[0]).toMatchObject({
      frequencia: 1,
      evidencias: ['a.md:1'],
    });
  });

  it('informa linha da frase mesmo quando a primeira palavra aparece antes', () => {
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo: 'A jornada muda.\nOutra jornada\nde trabalho.' }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [
        {
          assunto: 'Jornada de trabalho',
          destino: '/conceitos/jornada-de-trabalho',
          termos: ['jornada de trabalho'],
        },
      ],
      issuesAbertas: [],
    });

    expect(resultado.propostas[0]).toMatchObject({
      frequencia: 1,
      evidencias: ['a.md:2'],
    });
  });

  it('não conta menção multi-palavra entre parágrafos separados por linha vazia', () => {
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo: 'jornada\n\nde trabalho' }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [
        {
          assunto: 'Jornada de trabalho',
          destino: '/conceitos/jornada-de-trabalho',
          termos: ['jornada de trabalho'],
        },
      ],
      issuesAbertas: [],
    });

    expect(resultado.propostas).toEqual([]);
  });

  it('descarta issue aberta que cita termo configurado no título', () => {
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo: 'POF em debate' }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [
        {
          assunto: 'POF (Pesquisa de Orçamentos Familiares)',
          destino: '/conceitos/pof',
          termos: ['POF'],
          prioridade: 'baixa',
        },
      ],
      issuesAbertas: [{ numero: 3, titulo: 'content: cria conceito de POF', corpo: '' }],
    });

    expect(resultado.propostas).toEqual([]);
    expect(resultado.descartadas[0]).toMatchObject({ issue: 3 });
  });

  it('não descarta lacuna por texto-pai nem por prefixo de rota em issue', () => {
    const resultado = detectarLacunas({
      arquivos: [
        { caminho: 'a.md', corpo: '[aqui](/conceitos/renda) e [jornada](/conceitos/jornada)' },
      ],
      rotasConhecidas: ['/analises/a'],
      assuntos: [],
      issuesAbertas: [
        {
          numero: 10,
          titulo: 'content: cria conceito de renda real',
          corpo: 'Relacionado a /conceitos/jornada-de-trabalho.',
        },
      ],
    });

    expect(resultado.propostas.map((item) => item.destino).sort()).toEqual([
      '/conceitos/jornada',
      '/conceitos/renda',
    ]);
    expect(resultado.descartadas).toEqual([]);
  });

  it('reconhece rota em URL absoluta do site na deduplicação, mas ignora outro host', () => {
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo: '[x](/conceitos/tributos) e [y](/conceitos/outro)' }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [],
      issuesAbertas: [
        {
          numero: 5,
          titulo: 'content: cria conceito de tributos',
          corpo: 'Veja https://canalmargem.com.br/conceitos/tributos/.',
        },
        {
          numero: 6,
          titulo: 'outro assunto',
          corpo:
            'Veja https://exemplo.org/conceitos/outro e https://canalmargem.com.br.exemplo.org/conceitos/outro.',
        },
      ],
    });

    expect(resultado.propostas.map((item) => item.destino)).toEqual(['/conceitos/outro']);
    expect(resultado.descartadas[0]).toMatchObject({ issue: 5 });
  });

  it('reconhece domínio canônico sem esquema ou www, mas exige fronteira de host', () => {
    const resultado = detectarLacunas({
      arquivos: [
        {
          caminho: 'a.md',
          corpo: '[a](/conceitos/tributos) [b](/conceitos/outro) [c](/conceitos/terceiro)',
        },
      ],
      rotasConhecidas: ['/analises/a'],
      assuntos: [],
      issuesAbertas: [
        {
          numero: 5,
          titulo: 'content: cria conceito de tributos',
          corpo: 'Veja canalmargem.com.br/conceitos/tributos/.',
        },
        {
          numero: 6,
          titulo: 'outro assunto',
          corpo:
            'Veja outrocanalmargem.com.br/conceitos/outro, sub.canalmargem.com.br/conceitos/outro, canalmargem.com.br.exemplo.org/conceitos/outro, exemplo.org/?u=/conceitos/outro, exemplo.org/?redirect=canalmargem.com.br/conceitos/outro, https://[bad]/conceitos/outro e https://exemplo.org/?u=canalmargem.com.br/conceitos/outro.',
        },
        {
          numero: 7,
          titulo: 'terceiro assunto',
          corpo: 'Veja www.canalmargem.com.br/conceitos/terceiro.',
        },
      ],
    });

    expect(resultado.propostas.map((item) => item.destino)).toEqual(['/conceitos/outro']);
    expect(resultado.descartadas.map((item) => [item.destino, item.issue]).sort()).toEqual([
      ['/conceitos/terceiro', 7],
      ['/conceitos/tributos', 5],
    ]);
  });

  it('reconhece rota entre backticks, ênfase, underscore ou tabela na deduplicação', () => {
    const resultado = detectarLacunas({
      arquivos: [
        {
          caminho: 'a.md',
          corpo: [
            '[a](/conceitos/backtick)',
            '[b](/conceitos/negrito)',
            '[c](/conceitos/riscado)',
            '[d](/conceitos/tabela)',
            '[e](/conceitos/backtick-url)',
            '[f](/conceitos/enfase)',
            '[g](/conceitos/negrito-enfase)',
          ].join(' '),
        },
      ],
      rotasConhecidas: ['/analises/a'],
      assuntos: [],
      issuesAbertas: [
        {
          numero: 10,
          titulo: 'rotas em Markdown',
          corpo:
            'Veja `/conceitos/backtick`, **/conceitos/negrito**, ~~/conceitos/riscado~~, | /conceitos/tabela |, _/conceitos/enfase_ e __/conceitos/negrito-enfase__.',
        },
        {
          numero: 11,
          titulo: 'URL canônica em code span',
          corpo: 'Veja `https://canalmargem.com.br/conceitos/backtick-url`.',
        },
      ],
    });

    expect(resultado.propostas).toEqual([]);
    expect(resultado.descartadas.map((item) => [item.destino, item.issue]).sort()).toEqual([
      ['/conceitos/backtick', 10],
      ['/conceitos/backtick-url', 11],
      ['/conceitos/enfase', 10],
      ['/conceitos/negrito', 10],
      ['/conceitos/negrito-enfase', 10],
      ['/conceitos/riscado', 10],
      ['/conceitos/tabela', 10],
    ]);
  });

  it('não descarta rota quando underscore faz parte de slug maior', () => {
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo: '[a](/conceitos/outro)' }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [],
      issuesAbertas: [
        {
          numero: 12,
          titulo: 'outro assunto',
          corpo: 'Veja /conceitos/outro_extra e _/conceitos/outro_extra_.',
        },
      ],
    });

    expect(resultado.propostas.map((item) => item.destino)).toEqual(['/conceitos/outro']);
    expect(resultado.descartadas).toEqual([]);
  });

  it('mascara domínios nus com e sem porta sem contaminar menções em prosa', () => {
    const resultado = detectarLacunas({
      arquivos: [
        {
          caminho: 'a.md',
          corpo:
            'tributos.com.br, exemplo.org:8080, HTTPS://EXEMPLO.ORG/tributos e renda.Trabalho; tributos em debate.',
        },
      ],
      rotasConhecidas: ['/analises/a'],
      assuntos: [
        { assunto: 'Tributos', destino: '/conceitos/tributos', termos: ['tributos'] },
        { assunto: 'Exemplo', destino: '/conceitos/exemplo', termos: ['exemplo'] },
        { assunto: 'Trabalho', destino: '/conceitos/trabalho', termos: ['trabalho'] },
      ],
      issuesAbertas: [],
    });

    expect(resultado.propostas.map((item) => [item.destino, item.frequencia])).toEqual([
      ['/conceitos/trabalho', 1],
      ['/conceitos/tributos', 1],
    ]);
  });

  it('mascara domínios e URLs canônicas entre ênfase Markdown', () => {
    const resultado = detectarLacunas({
      arquivos: [
        {
          caminho: 'a.md',
          corpo:
            '_exemplo.org_ __exemplo.org__ _https://exemplo.org/_ e tributos.com.br; tributos em debate\n[a](/conceitos/url-enfase)',
        },
        { caminho: 'b.md', corpo: '[b](/conceitos/outro)' },
      ],
      rotasConhecidas: ['/analises/a'],
      assuntos: [
        { assunto: 'Exemplo', destino: '/conceitos/exemplo', termos: ['exemplo'] },
        { assunto: 'Tributos', destino: '/conceitos/tributos', termos: ['tributos'] },
      ],
      issuesAbertas: [
        {
          numero: 13,
          titulo: 'URL canônica em ênfase',
          corpo:
            'Veja _https://canalmargem.com.br/conceitos/url-enfase_ e __canalmargem.com.br/conceitos/url-enfase__.',
        },
      ],
    });

    expect(resultado.propostas.map((item) => item.destino)).toEqual([
      '/conceitos/outro',
      '/conceitos/tributos',
    ]);
    expect(resultado.descartadas.map((item) => [item.destino, item.issue])).toEqual([
      ['/conceitos/url-enfase', 13],
    ]);
  });

  it('reconhece URL canônica em ênfase com barra final e pontuação', () => {
    const resultado = detectarLacunas({
      arquivos: [
        {
          caminho: 'a.md',
          corpo: '[a](/conceitos/rota) e [b](/conceitos/outra) e [c](/conceitos/terceira)',
        },
      ],
      rotasConhecidas: ['/analises/a'],
      assuntos: [],
      issuesAbertas: [
        {
          numero: 15,
          titulo: 'URLs canônicas em ênfase',
          corpo:
            'Veja __https://canalmargem.com.br/conceitos/rota/__. e __canalmargem.com.br/conceitos/outra/__. e __https://canalmargem.com.br/conceitos/terceira/__…',
        },
      ],
    });

    expect(resultado.propostas).toEqual([]);
    expect(resultado.descartadas.map((item) => [item.destino, item.issue]).sort()).toEqual([
      ['/conceitos/outra', 15],
      ['/conceitos/rota', 15],
      ['/conceitos/terceira', 15],
    ]);
  });

  it('reconhece rota com barra final dentro de ênfase e rejeita underscore seguido de palavra', () => {
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo: '[a](/conceitos/barra) e [b](/conceitos/negada)' }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [],
      issuesAbertas: [
        {
          numero: 16,
          titulo: 'rotas com ênfase',
          corpo: 'Veja _/conceitos/barra/_, __/conceitos/barra/__ e _/conceitos/negada/_extra.',
        },
      ],
    });

    expect(resultado.propostas.map((item) => item.destino)).toEqual(['/conceitos/negada']);
    expect(resultado.descartadas.map((item) => [item.destino, item.issue])).toEqual([
      ['/conceitos/barra', 16],
    ]);
  });

  it('extrai href HTML sem aspas e ignora href dentro de outros atributos', () => {
    const resultado = detectarLacunas({
      arquivos: [
        {
          caminho: 'a.md',
          corpo: [
            '<a href=/conceitos/real>real</a>',
            '<a data-href="/conceitos/falso" title="href=\'/conceitos/outro\'" href="/temas/trabalho">ligação</a>',
            '<a title="a > b" href="/conceitos/x?q=a>b">Real</A>',
            '<A href="/conceitos/maiuscula">Maiúscula</A>',
          ].join('\n'),
        },
      ],
      rotasConhecidas: ['/analises/a'],
      assuntos: [{ assunto: 'Menção real', destino: '/conceitos/mencao', termos: ['real'] }],
      issuesAbertas: [],
    });

    expect(resultado.propostas.map((item) => item.destino).sort()).toEqual([
      '/conceitos/maiuscula',
      '/conceitos/real',
      '/conceitos/x',
    ]);
    expect(
      resultado.propostas.find((item) => item.destino === '/conceitos/maiuscula')?.assunto,
    ).toBe('Maiúscula');
    expect(resultado.propostas.find((item) => item.destino === '/conceitos/x')?.assunto).toBe(
      'Real',
    );
  });

  it('mantém a linha da menção com caractere astral antes no texto', () => {
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo: '𝐀\nx\ny' }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [{ assunto: 'X', destino: '/conceitos/x', termos: ['x'] }],
      issuesAbertas: [],
    });

    expect(resultado.propostas[0]).toMatchObject({
      destino: '/conceitos/x',
      evidencias: ['a.md:2'],
    });
  });

  it('aceita apóstrofo em destino de link sem contar o texto como menção', () => {
    const resultado = detectarLacunas({
      arquivos: [
        {
          caminho: 'a.md',
          corpo: "[tributos](https://exemplo.org/o'reilly) e [x](/conceitos/o'reilly)",
        },
      ],
      rotasConhecidas: ['/analises/a'],
      assuntos: [{ assunto: 'Tributos', destino: '/conceitos/tributos', termos: ['tributos'] }],
      issuesAbertas: [],
    });

    expect(resultado.propostas.map((item) => item.destino)).toEqual(["/conceitos/o'reilly"]);
  });

  it('reconhece rota entre aspas tipográficas na deduplicação', () => {
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo: '[a](/conceitos/aspas) e [b](/conceitos/travessao)' }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [],
      issuesAbertas: [
        {
          numero: 14,
          titulo: 'aspas em português',
          corpo: 'Veja “/conceitos/aspas” e —/conceitos/travessao.',
        },
      ],
    });

    expect(resultado.propostas).toEqual([]);
    expect(resultado.descartadas.map((item) => [item.destino, item.issue]).sort()).toEqual([
      ['/conceitos/aspas', 14],
      ['/conceitos/travessao', 14],
    ]);
  });

  it('preserva linhas ao remover tags HTML multilinha', () => {
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo: '<div\n class="x">\ntributos em debate' }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [{ assunto: 'Tributos', destino: '/conceitos/tributos', termos: ['tributos'] }],
      issuesAbertas: [],
    });

    expect(resultado.propostas[0]).toMatchObject({ evidencias: ['a.md:3'] });
  });

  it('não mascara domínio falso em prosa sem espaço depois do ponto', () => {
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo: 'renda.Trabalho em debate' }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [{ assunto: 'Trabalho', destino: '/conceitos/trabalho', termos: ['trabalho'] }],
      issuesAbertas: [],
    });

    expect(resultado.propostas[0]).toMatchObject({
      destino: '/conceitos/trabalho',
      frequencia: 1,
      evidencias: ['a.md:1'],
    });
  });

  it('não descarta lacuna por menção incidental no corpo de issue não relacionada', () => {
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo: 'jornada de trabalho' }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [
        {
          assunto: 'Jornada de trabalho',
          destino: '/conceitos/jornada-de-trabalho',
          termos: ['jornada de trabalho'],
        },
      ],
      issuesAbertas: [
        {
          numero: 8,
          titulo: 'docs: revisa guia editorial',
          corpo: 'O texto cita jornada de trabalho como exemplo.',
        },
      ],
    });

    expect(resultado.propostas.map((item) => item.destino)).toEqual([
      '/conceitos/jornada-de-trabalho',
    ]);
    expect(resultado.descartadas).toEqual([]);
  });

  it('mantém sinal de menor literal sem fechamento na contagem de menções', () => {
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo: 'renda<salário e tributos em debate' }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [{ assunto: 'Tributos', destino: '/conceitos/tributos', termos: ['tributos'] }],
      issuesAbertas: [],
    });

    expect(resultado.propostas[0]).toMatchObject({ destino: '/conceitos/tributos', frequencia: 1 });
  });

  it('rejeita assuntos malformados', () => {
    expect(() => detectarLacunas({ assuntos: [null] as never })).toThrow(/Assunto inválido/);
    expect(() =>
      detectarLacunas({
        assuntos: [{ assunto: 'X', destino: '/conceitos/x', termos: 'x' }] as never,
      }),
    ).toThrow(/lista de textos/);
    expect(() =>
      detectarLacunas({
        assuntos: [{ assunto: 'X', destino: '/conceitos/x', prioridade: 'urgente' }] as never,
      }),
    ).toThrow(/Prioridade inválida/);
    expect(() => detectarLacunas({ assuntos: [{}] })).toThrow(/nome ou destino/);
    expect(() => detectarLacunas({ assuntos: [{ assunto: 'X', destino: '/qualquer' }] })).toThrow(
      /Destino inválido/,
    );
    expect(() => detectarLacunas({ assuntos: [{ assunto: 'X', destino: '/' }] })).toThrow(
      /Destino inválido/,
    );
    expect(() =>
      detectarLacunas({ assuntos: [{ assunto: 'X', destino: '/conceitos/x/y' }] }),
    ).toThrow(/Destino inválido/);
    expect(() =>
      detectarLacunas({ assuntos: [{ assunto: 'X', destino: '/conceitos/..' }] }),
    ).toThrow(/Destino inválido/);
    expect(() =>
      detectarLacunas({ assuntos: [{ assunto: 'X', destino: '/conceitos/a b' }] }),
    ).toThrow(/Destino inválido/);
    expect(() => detectarLacunas({ issuesAbertas: [{ titulo: 'sem número' }] as never })).toThrow(
      /número inteiro positivo/,
    );
    expect(() => detectarLacunas({ issuesAbertas: [{ numero: 1, titulo: 2 }] as never })).toThrow(
      /título textual/,
    );
  });

  it('aplica limite por ciclo e informa o que foi omitido', () => {
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo: 'alfa beta gama' }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [
        { assunto: 'Alfa', destino: '/conceitos/alfa', termos: ['alfa'], prioridade: 'baixa' },
        { assunto: 'Beta', destino: '/conceitos/beta', termos: ['beta'], prioridade: 'alta' },
        { assunto: 'Gama', destino: '/conceitos/gama', termos: ['gama'], prioridade: 'media' },
      ],
      issuesAbertas: [],
      limite: 2,
    });

    expect(resultado.propostas.map((item) => item.assunto)).toEqual(['Beta', 'Gama']);
    expect(resultado).toMatchObject({ total: 3, limite: 2, omitidas: 1 });
  });

  it('rejeita limite inválido', () => {
    expect(() => detectarLacunas({ limite: 0 })).toThrow(/Limite inválido/);
  });
});
