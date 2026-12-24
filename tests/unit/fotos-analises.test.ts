import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { photos } from '../../src/data/photos';

const arquivos = readdirSync(new URL('../../src/content/analises/', import.meta.url)).filter(
  (file) => file.endsWith('.md'),
);

function campo(conteudo: string, nome: string): string | undefined {
  return conteudo
    .match(new RegExp(`^${nome}:\\s*(.+)$`, 'm'))?.[1]
    ?.trim()
    .replaceAll("'", '');
}

describe('capas das análises', () => {
  it('toda análise tem capa única, com assunto declarado e presente na foto', () => {
    const capas = new Map<string, string>();
    for (const arquivo of arquivos) {
      const conteudo = readFileSync(
        new URL(`../../src/content/analises/${arquivo}`, import.meta.url),
        'utf8',
      );
      const capa = campo(conteudo, 'cover');
      const assunto = campo(conteudo, 'coverAssunto');
      expect(capa, `${arquivo}: cover ausente`).toBeTruthy();
      expect(assunto, `${arquivo}: coverAssunto ausente`).toBeTruthy();
      if (!capa || !assunto) continue;
      expect(capas.get(capa), `capa repetida: ${capa}`).toBeUndefined();
      capas.set(capa, arquivo);
      expect(photos[capa as keyof typeof photos], `${arquivo}: capa fora do banco`).toBeTruthy();
      expect(
        photos[capa as keyof typeof photos].assuntos,
        `${arquivo}: coverAssunto "${assunto}" fora dos assuntos de ${capa}`,
      ).toContain(assunto);
    }
    expect(capas.size).toBe(arquivos.length);
  });

  it('toda foto do banco tem assuntos não vazios, sem duplicar, com alt e crédito completos', () => {
    for (const [chave, foto] of Object.entries(photos)) {
      expect(foto.assuntos.length, `${chave}: assuntos vazio`).toBeGreaterThan(0);
      expect(new Set(foto.assuntos).size, `${chave}: assuntos duplicados`).toBe(
        foto.assuntos.length,
      );
      expect(foto.alt.trim(), `${chave}: alt vazio`).not.toBe('');
      expect(foto.credit.trim(), `${chave}: crédito vazio`).not.toBe('');
      expect(foto.creditUrl, `${chave}: creditUrl ausente`).toBeTruthy();
    }
  });
});
