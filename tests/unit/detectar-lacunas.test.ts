import { describe, expect, it } from 'vitest';
import { detectarLacunas } from '../../scripts/lib/lacunas.mjs';

describe('detectarLacunas', () => {
  it('detecta link interno sem nó e agrupa por destino', () => {
    const resultado = detectarLacunas({
      arquivos: [
        {
          caminho: 'src/content/analises/a.md',
          corpo: 'Veja [jornada](/entenda/jornada-de-trabalho) e [fonte](https://example.org).',
        },
        {
          caminho: 'src/content/atualidades/b.md',
          corpo: 'Outra [jornada de trabalho](/entenda/jornada-de-trabalho).',
        },
      ],
      rotasConhecidas: ['/analises/a', '/atualidades/b'],
      assuntos: [],
      issuesAbertas: [],
    });

    expect(resultado.propostas).toEqual([
      {
        assunto: 'jornada',
        destino: '/entenda/jornada-de-trabalho',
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
            'Veja [inflação](/entenda/inflacao), [tema](/temas/trabalho) e [fora](https://example.org).',
            'Também [guia](/entenda/como-ler-os-dados) e ![imagem](/entenda/ignorar).',
          ].join(' '),
        },
      ],
      rotasConhecidas: ['/analises/a', '/entenda/inflacao'],
      assuntos: [],
      issuesAbertas: [],
    });

    expect(resultado.propostas).toEqual([]);
  });

  it('não conta destino de URL como menção', () => {
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo: 'Veja [tema](/temas/trabalho).' }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [{ assunto: 'Trabalho', destino: '/entenda/trabalho', termos: ['trabalho'] }],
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
        { assunto: 'Assunto A', destino: '/entenda/a', termos: ['termo a'], prioridade: 'media' },
        { assunto: 'Assunto B', destino: '/entenda/b', termos: ['termo b'], prioridade: 'alta' },
        { assunto: 'Assunto C', destino: '/entenda/c', termos: ['termo c'] },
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
          destino: '/entenda/jornada-de-trabalho',
          termos: ['jornada de trabalho'],
          prioridade: 'alta',
        },
        {
          assunto: 'Orçamento público',
          destino: '/entenda/orcamento-publico',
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
        destino: '/entenda/jornada-de-trabalho',
        issue: 99,
      }),
    ]);
  });

  it('não duplica frequência quando o texto do link coincide com o termo configurado', () => {
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo: '[Jornada de trabalho](/entenda/jornada-de-trabalho)' }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [
        {
          assunto: 'Jornada de trabalho',
          destino: '/entenda/jornada-de-trabalho',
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
      '[bloco](/entenda/bloco)',
      '```',
      '`[inline](/entenda/inline)`',
      '<a href="/entenda/em-html"><strong>HTML</strong></a>',
      '[link](/entenda/link_(x))',
      'https://exemplo.org/entenda/tributos',
    ].join('\n');
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [],
      issuesAbertas: [],
    });

    expect(resultado.propostas.map((item) => [item.destino, item.evidencias[0]])).toEqual([
      ['/entenda/em-html', 'a.md:5'],
      ['/entenda/link_(x)', 'a.md:6'],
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
      assuntos: [{ assunto: 'Tributos', destino: '/entenda/tributos', termos: ['tributos'] }],
      issuesAbertas: [],
    });

    expect(resultado.propostas).toEqual([]);
  });

  it('ignora links em comentário HTML e código indentado, preservando linha', () => {
    const corpo = [
      '    [codigo](/entenda/codigo)',
      '    tributos no código',
      '',
      '<!-- [rascunho](/entenda/rascunho) -->',
      '[real](/entenda/real)',
      '<!-- `tributos` --> texto em debate',
    ].join('\n');
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [{ assunto: 'Tributos', destino: '/entenda/tributos', termos: ['tributos'] }],
      issuesAbertas: [],
    });

    expect(resultado.propostas).toEqual([
      expect.objectContaining({
        destino: '/entenda/real',
        evidencias: ['a.md:5'],
        frequencia: 1,
      }),
    ]);
  });

  it('código com comentário HTML e fence com info string não escondem links reais', () => {
    const corpo = [
      'Use `<!--` e [tributos](/entenda/tributos) --> fim',
      '```md',
      '```js',
      '[falso](/entenda/falso)',
      '```',
      '[real](/entenda/real)',
    ].join('\n');
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [],
      issuesAbertas: [],
    });

    expect(resultado.propostas.map((item) => item.destino).sort()).toEqual([
      '/entenda/real',
      '/entenda/tributos',
    ]);
  });

  it('não trata destino escapado como lacuna e nem URL externa em query como dedupe', () => {
    const resultado = detectarLacunas({
      arquivos: [
        {
          caminho: 'a.md',
          corpo: '[x](/entenda/foo\\-bar) e [z](/entenda/query)',
        },
      ],
      rotasConhecidas: ['/analises/a', '/entenda/foo-bar'],
      assuntos: [],
      issuesAbertas: [
        {
          numero: 9,
          titulo: 'docs: exemplo',
          corpo: 'Veja https://exemplo.org/?u=/entenda/query#x.',
        },
      ],
    });

    expect(resultado.propostas.map((item) => item.destino)).toEqual(['/entenda/query']);
  });

  it('preserva menor literal seguido de tag HTML real', () => {
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo: 'renda<salário e tributos <em>x</em>' }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [{ assunto: 'Tributos', destino: '/entenda/tributos', termos: ['tributos'] }],
      issuesAbertas: [],
    });

    expect(resultado.propostas[0]).toMatchObject({
      destino: '/entenda/tributos',
      frequencia: 1,
    });
  });

  it('comentário HTML com backtick não esconde menção seguinte', () => {
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo: '<!-- ` --> tributos em debate' }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [{ assunto: 'Tributos', destino: '/entenda/tributos', termos: ['tributos'] }],
      issuesAbertas: [],
    });

    expect(resultado.propostas[0]).toMatchObject({
      destino: '/entenda/tributos',
      frequencia: 1,
      evidencias: ['a.md:1'],
    });
  });

  it('backtick solto na prosa não atravessa fence nem comentário para esconder link real', () => {
    const resultado = detectarLacunas({
      arquivos: [
        {
          caminho: 'fence.md',
          corpo: 'Use `solto e [real](/entenda/real)\n```md\n`\n```',
        },
        {
          caminho: 'comentario.md',
          corpo: 'Use `solto e [outro](/entenda/outro)\n<!-- ` -->',
        },
        {
          caminho: 'paragrafo.md',
          corpo: 'Use `solto\n\n[paragrafo](/entenda/paragrafo)\n\nfim `',
        },
      ],
      rotasConhecidas: ['/analises/a'],
      assuntos: [],
      issuesAbertas: [],
    });

    expect(resultado.propostas.map((item) => item.destino).sort()).toEqual([
      '/entenda/outro',
      '/entenda/paragrafo',
      '/entenda/real',
    ]);
  });

  it('estado de linha acompanha escape, comentário e código indentado', () => {
    const resultado = detectarLacunas({
      arquivos: [
        {
          caminho: 'escape.md',
          corpo: 'linha\\\n\n    [falso](/entenda/falso-escape)',
        },
        {
          caminho: 'comentario.md',
          corpo: '<!-- x -->\n    [falso](/entenda/falso-comentario)',
        },
        { caminho: 'real.md', corpo: '[real](/entenda/real)' },
      ],
      rotasConhecidas: ['/analises/a'],
      assuntos: [],
      issuesAbertas: [],
    });

    expect(resultado.propostas.map((item) => item.destino)).toEqual(['/entenda/real']);
  });

  it('mascara frontmatter na biblioteca e informa a linha da menção', () => {
    const corpo = ['---', 'title: "Tributos"', '---', '', 'Texto sobre tributos.'].join('\n');
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [{ assunto: 'Tributos', destino: '/entenda/tributos', termos: ['tributos'] }],
      issuesAbertas: [],
    });

    expect(resultado.propostas[0]).toMatchObject({
      destino: '/entenda/tributos',
      frequencia: 1,
      evidencias: ['a.md:5'],
    });
  });

  it('detecta link interno por referência completa e abreviada', () => {
    const corpo = [
      '[texto][ref] e [rótulo]',
      '[ref]: /entenda/nao-existe',
      '[rótulo]: /entenda/outro',
    ].join('\n');
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [],
      issuesAbertas: [],
    });

    expect(resultado.propostas.map((item) => item.destino).sort()).toEqual([
      '/entenda/nao-existe',
      '/entenda/outro',
    ]);
    expect(resultado.propostas.every((item) => item.frequencia === 1)).toBe(true);
  });

  it('não gera lacuna para imagens por referência nem referência escapada', () => {
    const corpo = [
      '![foto][ref] e ![foto][] e ![foto] e \\[escapada][ref]',
      '[ref]: /entenda/foto',
      '[foto]: /entenda/foto',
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
          destino: '/entenda/jornada-de-trabalho',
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
          destino: '/entenda/jornada-de-trabalho',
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
          destino: '/entenda/jornada-de-trabalho',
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
          destino: '/entenda/pof',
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
        { caminho: 'a.md', corpo: '[aqui](/entenda/renda) e [jornada](/entenda/jornada)' },
      ],
      rotasConhecidas: ['/analises/a'],
      assuntos: [],
      issuesAbertas: [
        {
          numero: 10,
          titulo: 'content: cria conceito de renda real',
          corpo: 'Relacionado a /entenda/jornada-de-trabalho.',
        },
      ],
    });

    expect(resultado.propostas.map((item) => item.destino).sort()).toEqual([
      '/entenda/jornada',
      '/entenda/renda',
    ]);
    expect(resultado.descartadas).toEqual([]);
  });

  it('reconhece rota em URL absoluta do site na deduplicação, mas ignora outro host', () => {
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo: '[x](/entenda/tributos) e [y](/entenda/outro)' }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [],
      issuesAbertas: [
        {
          numero: 5,
          titulo: 'content: cria conceito de tributos',
          corpo: 'Veja https://canalmargem.com.br/entenda/tributos/.',
        },
        {
          numero: 6,
          titulo: 'outro assunto',
          corpo:
            'Veja https://exemplo.org/entenda/outro e https://canalmargem.com.br.exemplo.org/entenda/outro.',
        },
      ],
    });

    expect(resultado.propostas.map((item) => item.destino)).toEqual(['/entenda/outro']);
    expect(resultado.descartadas[0]).toMatchObject({ issue: 5 });
  });

  it('reconhece domínio canônico sem esquema ou www, mas exige fronteira de host', () => {
    const resultado = detectarLacunas({
      arquivos: [
        {
          caminho: 'a.md',
          corpo: '[a](/entenda/tributos) [b](/entenda/outro) [c](/entenda/terceiro)',
        },
      ],
      rotasConhecidas: ['/analises/a'],
      assuntos: [],
      issuesAbertas: [
        {
          numero: 5,
          titulo: 'content: cria conceito de tributos',
          corpo: 'Veja canalmargem.com.br/entenda/tributos/.',
        },
        {
          numero: 6,
          titulo: 'outro assunto',
          corpo:
            'Veja outrocanalmargem.com.br/entenda/outro, sub.canalmargem.com.br/entenda/outro, canalmargem.com.br.exemplo.org/entenda/outro, exemplo.org/?u=/entenda/outro, exemplo.org/?redirect=canalmargem.com.br/entenda/outro, https://[bad]/entenda/outro e https://exemplo.org/?u=canalmargem.com.br/entenda/outro.',
        },
        {
          numero: 7,
          titulo: 'terceiro assunto',
          corpo: 'Veja www.canalmargem.com.br/entenda/terceiro.',
        },
      ],
    });

    expect(resultado.propostas.map((item) => item.destino)).toEqual(['/entenda/outro']);
    expect(resultado.descartadas.map((item) => [item.destino, item.issue]).sort()).toEqual([
      ['/entenda/terceiro', 7],
      ['/entenda/tributos', 5],
    ]);
  });

  it('reconhece rota entre backticks, ênfase, underscore ou tabela na deduplicação', () => {
    const resultado = detectarLacunas({
      arquivos: [
        {
          caminho: 'a.md',
          corpo: [
            '[a](/entenda/backtick)',
            '[b](/entenda/negrito)',
            '[c](/entenda/riscado)',
            '[d](/entenda/tabela)',
            '[e](/entenda/backtick-url)',
            '[f](/entenda/enfase)',
            '[g](/entenda/negrito-enfase)',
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
            'Veja `/entenda/backtick`, **/entenda/negrito**, ~~/entenda/riscado~~, | /entenda/tabela |, _/entenda/enfase_ e __/entenda/negrito-enfase__.',
        },
        {
          numero: 11,
          titulo: 'URL canônica em code span',
          corpo: 'Veja `https://canalmargem.com.br/entenda/backtick-url`.',
        },
      ],
    });

    expect(resultado.propostas).toEqual([]);
    expect(resultado.descartadas.map((item) => [item.destino, item.issue]).sort()).toEqual([
      ['/entenda/backtick', 10],
      ['/entenda/backtick-url', 11],
      ['/entenda/enfase', 10],
      ['/entenda/negrito', 10],
      ['/entenda/negrito-enfase', 10],
      ['/entenda/riscado', 10],
      ['/entenda/tabela', 10],
    ]);
  });

  it('não descarta rota quando underscore faz parte de slug maior', () => {
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo: '[a](/entenda/outro)' }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [],
      issuesAbertas: [
        {
          numero: 12,
          titulo: 'outro assunto',
          corpo: 'Veja /entenda/outro_extra e _/entenda/outro_extra_.',
        },
      ],
    });

    expect(resultado.propostas.map((item) => item.destino)).toEqual(['/entenda/outro']);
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
        { assunto: 'Tributos', destino: '/entenda/tributos', termos: ['tributos'] },
        { assunto: 'Exemplo', destino: '/entenda/exemplo', termos: ['exemplo'] },
        { assunto: 'Trabalho', destino: '/entenda/trabalho', termos: ['trabalho'] },
      ],
      issuesAbertas: [],
    });

    expect(resultado.propostas.map((item) => [item.destino, item.frequencia])).toEqual([
      ['/entenda/trabalho', 1],
      ['/entenda/tributos', 1],
    ]);
  });

  it('mascara domínios e URLs canônicas entre ênfase Markdown', () => {
    const resultado = detectarLacunas({
      arquivos: [
        {
          caminho: 'a.md',
          corpo:
            '_exemplo.org_ __exemplo.org__ _https://exemplo.org/_ e tributos.com.br; tributos em debate\n[a](/entenda/url-enfase)',
        },
        { caminho: 'b.md', corpo: '[b](/entenda/outro)' },
      ],
      rotasConhecidas: ['/analises/a'],
      assuntos: [
        { assunto: 'Exemplo', destino: '/entenda/exemplo', termos: ['exemplo'] },
        { assunto: 'Tributos', destino: '/entenda/tributos', termos: ['tributos'] },
      ],
      issuesAbertas: [
        {
          numero: 13,
          titulo: 'URL canônica em ênfase',
          corpo:
            'Veja _https://canalmargem.com.br/entenda/url-enfase_ e __canalmargem.com.br/entenda/url-enfase__.',
        },
      ],
    });

    expect(resultado.propostas.map((item) => item.destino)).toEqual([
      '/entenda/outro',
      '/entenda/tributos',
    ]);
    expect(resultado.descartadas.map((item) => [item.destino, item.issue])).toEqual([
      ['/entenda/url-enfase', 13],
    ]);
  });

  it('reconhece URL canônica em ênfase com barra final e pontuação', () => {
    const resultado = detectarLacunas({
      arquivos: [
        {
          caminho: 'a.md',
          corpo: '[a](/entenda/rota) e [b](/entenda/outra) e [c](/entenda/terceira)',
        },
      ],
      rotasConhecidas: ['/analises/a'],
      assuntos: [],
      issuesAbertas: [
        {
          numero: 15,
          titulo: 'URLs canônicas em ênfase',
          corpo:
            'Veja __https://canalmargem.com.br/entenda/rota/__. e __canalmargem.com.br/entenda/outra/__. e __https://canalmargem.com.br/entenda/terceira/__…',
        },
      ],
    });

    expect(resultado.propostas).toEqual([]);
    expect(resultado.descartadas.map((item) => [item.destino, item.issue]).sort()).toEqual([
      ['/entenda/outra', 15],
      ['/entenda/rota', 15],
      ['/entenda/terceira', 15],
    ]);
  });

  it('reconhece rota com barra final dentro de ênfase e rejeita underscore seguido de palavra', () => {
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo: '[a](/entenda/barra) e [b](/entenda/negada)' }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [],
      issuesAbertas: [
        {
          numero: 16,
          titulo: 'rotas com ênfase',
          corpo: 'Veja _/entenda/barra/_, __/entenda/barra/__ e _/entenda/negada/_extra.',
        },
      ],
    });

    expect(resultado.propostas.map((item) => item.destino)).toEqual(['/entenda/negada']);
    expect(resultado.descartadas.map((item) => [item.destino, item.issue])).toEqual([
      ['/entenda/barra', 16],
    ]);
  });

  it('extrai href HTML sem aspas e ignora href dentro de outros atributos', () => {
    const resultado = detectarLacunas({
      arquivos: [
        {
          caminho: 'a.md',
          corpo: [
            '<a href=/entenda/real>real</a>',
            '<a data-href="/entenda/falso" title="href=\'/entenda/outro\'" href="/temas/trabalho">ligação</a>',
            '<a title="a > b" href="/entenda/x?q=a>b">Real</A>',
            '<A href="/entenda/maiuscula">Maiúscula</A>',
          ].join('\n'),
        },
      ],
      rotasConhecidas: ['/analises/a'],
      assuntos: [{ assunto: 'Menção real', destino: '/entenda/mencao', termos: ['real'] }],
      issuesAbertas: [],
    });

    expect(resultado.propostas.map((item) => item.destino).sort()).toEqual([
      '/entenda/maiuscula',
      '/entenda/real',
      '/entenda/x',
    ]);
    expect(resultado.propostas.find((item) => item.destino === '/entenda/maiuscula')?.assunto).toBe(
      'Maiúscula',
    );
    expect(resultado.propostas.find((item) => item.destino === '/entenda/x')?.assunto).toBe('Real');
  });

  it('mantém a linha da menção com caractere astral antes no texto', () => {
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo: '𝐀\nx\ny' }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [{ assunto: 'X', destino: '/entenda/x', termos: ['x'] }],
      issuesAbertas: [],
    });

    expect(resultado.propostas[0]).toMatchObject({
      destino: '/entenda/x',
      evidencias: ['a.md:2'],
    });
  });

  it('aceita apóstrofo em destino de link sem contar o texto como menção', () => {
    const resultado = detectarLacunas({
      arquivos: [
        {
          caminho: 'a.md',
          corpo: "[tributos](https://exemplo.org/o'reilly) e [x](/entenda/o'reilly)",
        },
      ],
      rotasConhecidas: ['/analises/a'],
      assuntos: [{ assunto: 'Tributos', destino: '/entenda/tributos', termos: ['tributos'] }],
      issuesAbertas: [],
    });

    expect(resultado.propostas.map((item) => item.destino)).toEqual(["/entenda/o'reilly"]);
  });

  it('reconhece rota entre aspas tipográficas na deduplicação', () => {
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo: '[a](/entenda/aspas) e [b](/entenda/travessao)' }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [],
      issuesAbertas: [
        {
          numero: 14,
          titulo: 'aspas em português',
          corpo: 'Veja “/entenda/aspas” e —/entenda/travessao.',
        },
      ],
    });

    expect(resultado.propostas).toEqual([]);
    expect(resultado.descartadas.map((item) => [item.destino, item.issue]).sort()).toEqual([
      ['/entenda/aspas', 14],
      ['/entenda/travessao', 14],
    ]);
  });

  it('preserva linhas ao remover tags HTML multilinha', () => {
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo: '<div\n class="x">\ntributos em debate' }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [{ assunto: 'Tributos', destino: '/entenda/tributos', termos: ['tributos'] }],
      issuesAbertas: [],
    });

    expect(resultado.propostas[0]).toMatchObject({ evidencias: ['a.md:3'] });
  });

  it('não mascara domínio falso em prosa sem espaço depois do ponto', () => {
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo: 'renda.Trabalho em debate' }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [{ assunto: 'Trabalho', destino: '/entenda/trabalho', termos: ['trabalho'] }],
      issuesAbertas: [],
    });

    expect(resultado.propostas[0]).toMatchObject({
      destino: '/entenda/trabalho',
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
          destino: '/entenda/jornada-de-trabalho',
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
      '/entenda/jornada-de-trabalho',
    ]);
    expect(resultado.descartadas).toEqual([]);
  });

  it('mantém sinal de menor literal sem fechamento na contagem de menções', () => {
    const resultado = detectarLacunas({
      arquivos: [{ caminho: 'a.md', corpo: 'renda<salário e tributos em debate' }],
      rotasConhecidas: ['/analises/a'],
      assuntos: [{ assunto: 'Tributos', destino: '/entenda/tributos', termos: ['tributos'] }],
      issuesAbertas: [],
    });

    expect(resultado.propostas[0]).toMatchObject({ destino: '/entenda/tributos', frequencia: 1 });
  });

  it('rejeita assuntos malformados', () => {
    expect(() => detectarLacunas({ assuntos: [null] as never })).toThrow(/Assunto inválido/);
    expect(() =>
      detectarLacunas({
        assuntos: [{ assunto: 'X', destino: '/entenda/x', termos: 'x' }] as never,
      }),
    ).toThrow(/lista de textos/);
    expect(() =>
      detectarLacunas({
        assuntos: [{ assunto: 'X', destino: '/entenda/x', prioridade: 'urgente' }] as never,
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
      detectarLacunas({ assuntos: [{ assunto: 'X', destino: '/entenda/x/y' }] }),
    ).toThrow(/Destino inválido/);
    expect(() => detectarLacunas({ assuntos: [{ assunto: 'X', destino: '/entenda/..' }] })).toThrow(
      /Destino inválido/,
    );
    expect(() =>
      detectarLacunas({ assuntos: [{ assunto: 'X', destino: '/entenda/a b' }] }),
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
        { assunto: 'Alfa', destino: '/entenda/alfa', termos: ['alfa'], prioridade: 'baixa' },
        { assunto: 'Beta', destino: '/entenda/beta', termos: ['beta'], prioridade: 'alta' },
        { assunto: 'Gama', destino: '/entenda/gama', termos: ['gama'], prioridade: 'media' },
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
