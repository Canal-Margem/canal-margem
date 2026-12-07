import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { verificarMarkdownHtml } from '../../scripts/check-markdown-html.mjs';

function criarFixture(arquivos: Record<string, string>) {
  const raiz = mkdtempSync(join(tmpdir(), 'md-html-'));
  for (const [nome, conteudo] of Object.entries(arquivos)) {
    const caminho = join(raiz, nome);
    mkdirSync(join(caminho, '..'), { recursive: true });
    writeFileSync(caminho, conteudo);
  }
  return raiz;
}

describe('verificarMarkdownHtml', () => {
  it('detecta > cru em atributo HTML', () => {
    const raiz = criarFixture({
      'README.md': '<img alt="Node >=22.23.4" src="https://x.test/badge.svg" />\n',
    });
    const { problemas } = verificarMarkdownHtml(raiz, ['README.md']);
    expect(problemas).toHaveLength(1);
    expect(problemas[0].arquivo).toBe('README.md');
    rmSync(raiz, { recursive: true, force: true });
  });

  it('aceita entidade HTML escapada', () => {
    const raiz = criarFixture({
      'README.md': '<img alt="Node &gt;=22.23.4" src="https://x.test/badge.svg" />\n',
    });
    const { problemas } = verificarMarkdownHtml(raiz, ['README.md']);
    expect(problemas).toHaveLength(0);
    rmSync(raiz, { recursive: true, force: true });
  });

  it('ignora bloco de código cercado', () => {
    const raiz = criarFixture({
      'README.md': '```\n<img alt="Node >=22.23.4" src="x" />\n```\n',
    });
    const { problemas } = verificarMarkdownHtml(raiz, ['README.md']);
    expect(problemas).toHaveLength(0);
    rmSync(raiz, { recursive: true, force: true });
  });

  it('ignora markdown sem HTML inline problemático', () => {
    const raiz = criarFixture({
      'README.md': '# Título\n\nTexto com `a > b` em código inline.\n',
    });
    const { problemas } = verificarMarkdownHtml(raiz, ['README.md']);
    expect(problemas).toHaveLength(0);
    rmSync(raiz, { recursive: true, force: true });
  });
});
