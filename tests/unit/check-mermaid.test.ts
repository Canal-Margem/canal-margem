import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { extrairBlocosMermaid, verificarMermaid } from '../../scripts/check-mermaid.mjs';

function criarFixture(arquivos: Record<string, string>) {
  const raiz = mkdtempSync(join(tmpdir(), 'md-mermaid-'));
  for (const [nome, conteudo] of Object.entries(arquivos)) {
    const caminho = join(raiz, nome);
    mkdirSync(join(caminho, '..'), { recursive: true });
    writeFileSync(caminho, conteudo);
  }
  return raiz;
}

describe('extrairBlocosMermaid', () => {
  it('extrai apenas cercas com linguagem mermaid', () => {
    const texto = [
      '# Exemplo',
      '',
      '````text',
      '```mermaid',
      'flowchart LR',
      '  A --> B',
      '```',
      '````',
      '',
      '```mermaid',
      'flowchart LR',
      '  A --> B',
      '```',
      '',
    ].join('\n');

    const blocos = extrairBlocosMermaid(texto);
    expect(blocos).toHaveLength(1);
    expect(blocos[0]).toMatchObject({ linha: 10, fechado: true });
    expect(blocos[0].codigo).toContain('flowchart LR');
  });

  it('reconhece cerca mais longa e til', () => {
    const texto =
      '````mermaid\nflowchart LR\n  A --> B\n````\n\n~~~mermaid\nflowchart LR\n  C --> D\n~~~\n';
    const blocos = extrairBlocosMermaid(texto);
    expect(blocos).toHaveLength(2);
    expect(blocos.every((bloco) => bloco.fechado)).toBe(true);
  });
});

describe('verificarMermaid', () => {
  it('aceita diagrama válido com o parser oficial', async () => {
    const raiz = criarFixture({
      'README.md': '```mermaid\nflowchart TD\n  A["ok"] --> B["ok"]\n```\n',
    });
    const { blocos, problemas } = await verificarMermaid(raiz, ['README.md']);
    expect(blocos).toBe(1);
    expect(problemas).toHaveLength(0);
    rmSync(raiz, { recursive: true, force: true });
  });

  it('detecta a regressão do diagrama quebrado do README', async () => {
    const raiz = criarFixture({
      'README.md': '```mermaid\nflowchart TD\n  DEPLOY --> VER[/health e /verificacao]\n```\n',
    });
    const { problemas } = await verificarMermaid(raiz, ['README.md']);
    expect(problemas).toHaveLength(1);
    expect(problemas[0]).toMatchObject({ arquivo: 'README.md', linha: 1 });
    expect(problemas[0].mensagem).toContain('Unexpected character');
    rmSync(raiz, { recursive: true, force: true });
  });

  it('detecta bloco mermaid não fechado', async () => {
    const raiz = criarFixture({
      'docs/guia.md': '```mermaid\nflowchart TD\n  A --> B\n',
    });
    const { problemas } = await verificarMermaid(raiz, ['docs']);
    expect(problemas).toHaveLength(1);
    expect(problemas[0].mensagem).toBe('bloco Mermaid não fechado');
    rmSync(raiz, { recursive: true, force: true });
  });
});
