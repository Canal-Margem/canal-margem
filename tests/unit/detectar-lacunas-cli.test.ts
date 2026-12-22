import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';

const SCRIPT = fileURLToPath(new URL('../../scripts/detectar-lacunas.mjs', import.meta.url));
const BASE = mkdtempSync(join(tmpdir(), 'detectar-lacunas-'));

afterAll(() => {
  rmSync(BASE, { recursive: true, force: true });
});

describe('CLI detectar-lacunas', () => {
  type Fixture = { ghStatus?: number; ghSaida?: string; assuntos?: string; semAssuntos?: boolean };
  const SAIDA_OK = '[{"number":77,"title":"content: cria orçamento público","body":""}]';

  function prepararFixture(opcoes: Fixture = {}): { raiz: string; log: string; bin: string } {
    const raiz = mkdtempSync(join(BASE, 'repo-'));
    mkdirSync(join(raiz, 'src', 'content', 'analises'), { recursive: true });
    mkdirSync(join(raiz, 'src', 'content', 'atualidades'), { recursive: true });
    mkdirSync(join(raiz, 'src', 'data'), { recursive: true });
    mkdirSync(join(raiz, 'scripts'), { recursive: true });
    writeFileSync(
      join(raiz, 'src', 'content', 'analises', 'a.md'),
      '---\ntitle: "A"\n---\n\nVeja [assunto novo](/conceitos/assunto-novo).\n',
    );
    writeFileSync(
      join(raiz, 'src', 'content', 'atualidades', 'b.md'),
      '---\ntitle: "B"\n---\n\nOrçamento público em debate.\n',
    );
    writeFileSync(
      join(raiz, 'src', 'data', 'concepts.ts'),
      "export const concepts = [{ slug: 'inflacao' }];\n",
    );
    if (!opcoes.semAssuntos) {
      writeFileSync(
        join(raiz, 'scripts', 'lacunas-assuntos.json'),
        opcoes.assuntos ??
          JSON.stringify([
            {
              assunto: 'Orçamento público',
              destino: '/conceitos/orcamento-publico',
              termos: ['orçamento público'],
              prioridade: 'alta',
            },
          ]),
      );
    }

    const bin = mkdtempSync(join(BASE, 'bin-'));
    const log = join(bin, 'gh.log');
    const gh = join(bin, 'gh');
    const status = opcoes.ghStatus ?? 0;
    const saida = (opcoes.ghSaida ?? SAIDA_OK).replace(/'/g, "'\\''");
    writeFileSync(
      gh,
      `#!/bin/sh
echo "$@" >> "${log}"
if [ "${status}" -eq 0 ]; then
  printf '%s' '${saida}'
fi
exit ${status}
`,
    );
    chmodSync(gh, 0o755);
    return { raiz, bin, log };
  }

  function executar(raiz: string, bin: string, ...args: string[]) {
    return spawnSync(process.execPath, [SCRIPT, '--raiz', raiz, '--repo', 'teste/repo', ...args], {
      encoding: 'utf8',
      env: { ...process.env, PATH: `${bin}:${process.env.PATH}` },
    });
  }

  it('imprime propostas com limite, linha correta e nunca chama gh issue create', () => {
    const { raiz, bin, log } = prepararFixture();
    const resultado = executar(raiz, bin, '--limite', '5', '--json');

    expect(resultado.status, resultado.stderr).toBe(0);
    const saida = JSON.parse(resultado.stdout);
    expect(saida.propostas).toEqual([
      expect.objectContaining({
        destino: '/conceitos/assunto-novo',
        frequencia: 1,
        arquivos: 1,
        evidencias: ['src/content/analises/a.md:5'],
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

  it('imprime resumo humano sem --json', () => {
    const { raiz, bin } = prepararFixture();
    const resultado = executar(raiz, bin, '--limite', '5');

    expect(resultado.status, resultado.stderr).toBe(0);
    expect(resultado.stdout).toContain('Propostas de lacunas: 1 exibida(s) de 1');
    expect(resultado.stdout).toContain('/conceitos/assunto-novo');
  });

  it.each([
    ['gh falha', { ghStatus: 1, ghSaida: '' }, /consultar issues abertas/],
    ['gh vazio', { ghStatus: 0, ghSaida: '' }, /resposta vazia/],
    ['gh JSON inválido', { ghStatus: 0, ghSaida: '{invalido' }, /Resposta inválida/],
    ['assuntos JSON inválido', { assuntos: '{invalido' }, /Não foi possível ler assuntos/],
    [
      'assunto malformado',
      { assuntos: '[{"assunto":"X","destino":"/conceitos/x","termos":"x"}]' },
      /lista de textos/,
    ],
    [
      'destino inválido',
      { assuntos: '[{"assunto":"X","destino":"/qualquer","termos":["x"]}]' },
      /Destino inválido/,
    ],
    ['assuntos ausente', { semAssuntos: true }, /Arquivo de assuntos ausente/],
    ['gh schema inválido objeto vazio', { ghSaida: '[{}]' }, /sem número inteiro positivo/],
    ['gh schema inválido item primitivo', { ghSaida: '[1]' }, /não é objeto/],
    [
      'gh schema inválido título',
      { ghSaida: '[{"number":1,"title":2,"body":""}]' },
      /sem título textual/,
    ],
  ])('falha fechado em %s', (_nome, opcoes, mensagem) => {
    const { raiz, bin, log } = prepararFixture(opcoes);
    const resultado = executar(raiz, bin, '--limite', '5', '--json');

    expect(resultado.status).toBe(1);
    expect(resultado.stderr).toMatch(mensagem);
    expect(resultado.stdout).toBe('');
    if (existsSync(log)) expect(readFileSync(log, 'utf8')).not.toContain('issue create');
  });

  it('rejeita argumento sem valor', () => {
    const { raiz, bin } = prepararFixture();
    const resultado = executar(raiz, bin, '--limite');
    expect(resultado.status).toBe(2);
    expect(resultado.stderr).toMatch(/Falta valor para --limite/);
  });

  it('falha fechado quando a consulta de issues atinge o teto de truncamento', () => {
    const milIssues = JSON.stringify(
      Array.from({ length: 1000 }, (_, indice) => ({
        number: indice + 1,
        title: `issue ${indice + 1}`,
        body: '',
      })),
    );
    const { raiz, bin } = prepararFixture({ ghSaida: milIssues });
    const resultado = executar(raiz, bin, '--limite', '5', '--json');

    expect(resultado.status).toBe(1);
    expect(resultado.stderr).toMatch(/truncamento/);
    expect(resultado.stdout).toBe('');
  });

  it('falha fechado quando acervo ou conceitos obrigatórios estão ausentes', () => {
    const { raiz, bin } = prepararFixture();
    rmSync(join(raiz, 'src', 'content', 'analises'), { recursive: true, force: true });
    const semAnalises = executar(raiz, bin, '--limite', '5', '--json');
    expect(semAnalises.status).toBe(1);
    expect(semAnalises.stderr).toMatch(/Diretório de conteúdo ausente/);

    const outro = prepararFixture();
    rmSync(join(outro.raiz, 'src', 'data', 'concepts.ts'), { force: true });
    const semConceitos = executar(outro.raiz, outro.bin, '--limite', '5', '--json');
    expect(semConceitos.status).toBe(1);
    expect(semConceitos.stderr).toMatch(/Arquivo de conceitos ausente/);
  });
});
