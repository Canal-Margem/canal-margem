import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { detectarLacunas } from '../../scripts/lib/lacunas.mjs';

const SCRIPT = fileURLToPath(new URL('../../scripts/detectar-lacunas.mjs', import.meta.url));
const BASE = mkdtempSync(join(tmpdir(), 'detectar-lacunas-'));

afterAll(() => {
  rmSync(BASE, { recursive: true, force: true });
});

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

describe('CLI detectar-lacunas', () => {
  function prepararFixture(): { raiz: string; log: string } {
    const raiz = mkdtempSync(join(BASE, 'repo-'));
    mkdirSync(join(raiz, 'src', 'content', 'analises'), { recursive: true });
    mkdirSync(join(raiz, 'src', 'content', 'atualidades'), { recursive: true });
    mkdirSync(join(raiz, 'src', 'data'), { recursive: true });
    mkdirSync(join(raiz, 'scripts'), { recursive: true });
    writeFileSync(
      join(raiz, 'src', 'content', 'analises', 'a.md'),
      '---\ntitle: "A"\n---\n\nVeja [assunto novo](/entenda/assunto-novo).\n',
    );
    writeFileSync(
      join(raiz, 'src', 'content', 'atualidades', 'b.md'),
      '---\ntitle: "B"\n---\n\nOrçamento público em debate.\n',
    );
    writeFileSync(
      join(raiz, 'src', 'data', 'concepts.ts'),
      "export const concepts = [{ slug: 'inflacao' }];\n",
    );
    writeFileSync(
      join(raiz, 'scripts', 'lacunas-assuntos.json'),
      JSON.stringify([
        {
          assunto: 'Orçamento público',
          destino: '/entenda/orcamento-publico',
          termos: ['orçamento público'],
          prioridade: 'alta',
        },
      ]),
    );

    const bin = mkdtempSync(join(BASE, 'bin-'));
    const log = join(bin, 'gh.log');
    const gh = join(bin, 'gh');
    writeFileSync(
      gh,
      `#!/bin/sh
echo "$@" >> "${log}"
if [ "$1" = "issue" ] && [ "$2" = "list" ]; then
  printf '%s\\n' '[{"number":77,"title":"content: cria orçamento público","body":""}]'
  exit 0
fi
exit 9
`,
    );
    chmodSync(gh, 0o755);
    return { raiz, log };
  }

  it('imprime propostas com limite e nunca chama gh issue create', () => {
    const { raiz, log } = prepararFixture();
    const bin = join(log, '..');
    const resultado = spawnSync(
      process.execPath,
      [SCRIPT, '--raiz', raiz, '--repo', 'teste/repo', '--limite', '5', '--json'],
      { encoding: 'utf8', env: { ...process.env, PATH: `${bin}:${process.env.PATH}` } },
    );

    expect(resultado.status, resultado.stderr).toBe(0);
    const saida = JSON.parse(resultado.stdout);
    expect(saida.propostas).toEqual([
      expect.objectContaining({
        destino: '/entenda/assunto-novo',
        frequencia: 1,
        arquivos: 1,
      }),
    ]);
    expect(saida.descartadas).toEqual([
      expect.objectContaining({
        assunto: 'Orçamento público',
        issue: 77,
      }),
    ]);
    const chamadas = readFileSync(log, 'utf8');
    expect(chamadas).toContain('issue list --repo teste/repo');
    expect(chamadas).not.toContain('issue create');
  });
});
