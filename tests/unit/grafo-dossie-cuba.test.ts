import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { concepts } from '../../src/data/concepts';

const dossierConceitos = [
  'imperialismo',
  'soberania',
  'bloqueio-economico',
  'neocolonialismo',
  'nacionalizacao',
  'doutrina-monroe',
  'complexo-militar-industrial',
  'guerra-fria',
  'desinformacao',
  'revolucao-socialista',
  'economia-planificada',
  'socialismo',
];

const dossierAnalises = [
  'o-que-era-cuba-antes-da-revolucao',
  'do-que-cuba-sobrevive-hoje',
  'por-que-os-eua-bloquearam-cuba',
  'por-que-os-eua-entram-em-guerra',
  'quanto-a-industria-militar-pesa-na-economia-dos-eua',
  'quem-foram-os-parceiros-de-cuba',
  'fake-news-sobre-cuba',
  'socialismo-e-mercado-o-que-cuba-revela',
];

const arquivos = readdirSync(new URL('../../src/content/analises/', import.meta.url)).filter(
  (file) => file.endsWith('.md'),
);

function relacionados(conteudo: string): string[] {
  const bloco = conteudo.match(/^relacionados:\n((?: {2}- .+\n)+)/m)?.[1] ?? '';
  return bloco
    .split('\n')
    .map((linha) =>
      linha
        .replace(/^ {2}- /, '')
        .replace('/analises/', '')
        .trim(),
    )
    .filter(Boolean);
}

describe('grafo do Dossiê Cuba', () => {
  it('mantém recíprocos os related dos conceitos do dossiê', () => {
    const porSlug = new Map(concepts.map((conceito) => [conceito.slug, conceito]));
    const assimetricos: string[] = [];
    for (const slug of dossierConceitos) {
      const conceito = porSlug.get(slug);
      expect(conceito, slug).toBeDefined();
      for (const alvo of conceito?.related ?? []) {
        const outro = porSlug.get(alvo);
        if (outro && !outro.related?.includes(slug)) assimetricos.push(`${slug} -> ${alvo}`);
      }
    }
    expect(assimetricos).toEqual([]);
  });

  it('mantém recíprocos os relacionados das análises do dossiê', () => {
    const porSlug = new Map(
      arquivos.map((arquivo) => [
        arquivo.replace(/\.md$/, ''),
        relacionados(
          readFileSync(new URL(`../../src/content/analises/${arquivo}`, import.meta.url), 'utf8'),
        ),
      ]),
    );
    const assimetricos: string[] = [];
    for (const slug of dossierAnalises) {
      for (const alvo of porSlug.get(slug) ?? []) {
        if (!(porSlug.get(alvo) ?? []).includes(slug)) assimetricos.push(`${slug} -> ${alvo}`);
      }
    }
    expect(assimetricos).toEqual([]);
  });
});
