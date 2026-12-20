import { plainHeadline } from './headline';

/**
 * Grafo editorial definido em docs/06-arquitetura-editorial.md.
 *
 * `aprofundamento` é uma aresta dirigida (pai → filho) e forma um DAG.
 * `relacionados` é não dirigida; a assimetria é avisada e o backlink é gerado.
 * Tema é hub de organização e não entra como nó de profundidade.
 */

export type TipoNo = 'analise' | 'atualidade' | 'conceito';

export interface NoEditorial {
  rota: string;
  tipo: TipoNo;
  titulo: string;
  descricao: string;
  aprofundamento: string[];
  relacionados: string[];
}

export interface EntradaAnalise {
  id: string;
  body?: string;
  data: {
    title: string;
    dek: string;
    aprofundamento?: string[];
    relacionados?: string[];
  };
}

export interface EntradaAtualidade {
  id: string;
  body?: string;
  data: {
    title: string;
    dek: string;
    aprofundamento?: string[];
    relacionados?: string[];
  };
}

export interface EntradaConceito {
  slug: string;
  title: string;
  question: string;
  related?: string[];
  relatedArticles?: string[];
  aprofundamento?: string[];
}

export interface EntradasGrafo {
  analises: EntradaAnalise[];
  atualidades: EntradaAtualidade[];
  conceitos: EntradaConceito[];
}

export interface ResultadoGrafo {
  nos: NoEditorial[];
  porRota: Map<string, NoEditorial>;
  erros: string[];
  avisos: string[];
  lacunas: string[];
}

export function rotaAnalise(id: string): string {
  return `/analises/${id}`;
}

export function rotaAtualidade(id: string): string {
  return `/atualidades/${id}`;
}

export function rotaConceito(slug: string): string {
  return `/entenda/${slug}`;
}

const ROTA_CONTEUDO = /^\/(?:analises|atualidades|entenda)\/[^/]+$/;
const ROTAS_PUBLICAS_SEM_NO = new Set(['/entenda/como-ler-os-dados']);

function normalizarRotaInterna(href: string): string | null {
  if (!href.startsWith('/') || href.startsWith('//')) return null;
  const rota = href.split(/[?#]/, 1)[0];
  if (!rota || rota === '/') return rota;
  return rota.replace(/\/$/, '');
}

function extrairLinksInternosDoCorpo(body: string): string[] {
  const links = new Set<string>();
  const markdownLinks = /(?<!!)\[[^\]]*\]\(([^)\s]+)(?:\s+(?:"[^"]*"|'[^']*'))?\)/g;
  for (const match of body.matchAll(markdownLinks)) {
    const bruto = match[1].replace(/^<|>$/g, '');
    const rota = normalizarRotaInterna(bruto);
    if (rota) links.add(rota);
  }
  return [...links];
}

export function validarGrafo(entradas: EntradasGrafo): ResultadoGrafo {
  const nos: NoEditorial[] = [
    ...entradas.analises.map((item) => ({
      rota: rotaAnalise(item.id),
      tipo: 'analise' as const,
      titulo: plainHeadline(item.data.title),
      descricao: item.data.dek,
      aprofundamento: item.data.aprofundamento ?? [],
      relacionados: item.data.relacionados ?? [],
    })),
    ...entradas.atualidades.map((item) => ({
      rota: rotaAtualidade(item.id),
      tipo: 'atualidade' as const,
      titulo: plainHeadline(item.data.title),
      descricao: item.data.dek,
      aprofundamento: item.data.aprofundamento ?? [],
      relacionados: item.data.relacionados ?? [],
    })),
    ...entradas.conceitos.map((conceito) => ({
      rota: rotaConceito(conceito.slug),
      tipo: 'conceito' as const,
      titulo: conceito.title,
      descricao: conceito.question,
      aprofundamento: conceito.aprofundamento ?? [],
      relacionados: [
        ...(conceito.related ?? []).map(rotaConceito),
        ...(conceito.relatedArticles ?? []).map(rotaAnalise),
      ],
    })),
  ];

  const porRota = new Map(nos.map((no) => [no.rota, no]));
  const erros: string[] = [];
  const avisos: string[] = [];
  const lacunas: string[] = [];

  for (const no of nos) {
    for (const alvo of [...no.aprofundamento, ...no.relacionados]) {
      if (alvo === no.rota) erros.push(`${no.rota}: aponta para si mesmo`);
      else if (!porRota.has(alvo)) erros.push(`${no.rota}: alvo inexistente ${alvo}`);
    }
  }

  // Ciclo em aprofundamento é erro: o grafo de aprofundamento é um DAG.
  const visitando = new Set<string>();
  const visitados = new Set<string>();
  const pilha: string[] = [];

  const visitar = (rota: string): void => {
    if (visitando.has(rota)) {
      const inicio = pilha.indexOf(rota);
      erros.push(`aprofundamento com ciclo: ${[...pilha.slice(inicio), rota].join(' → ')}`);
      return;
    }
    if (visitados.has(rota)) return;
    visitando.add(rota);
    pilha.push(rota);
    for (const alvo of porRota.get(rota)?.aprofundamento ?? []) {
      if (porRota.has(alvo)) visitar(alvo);
    }
    pilha.pop();
    visitando.delete(rota);
    visitados.add(rota);
  };

  for (const no of nos) visitar(no.rota);

  // Relacionados é não dirigida: a assimetria é avisada e o backlink é gerado na leitura.
  for (const no of nos) {
    for (const alvo of no.relacionados) {
      if (alvo === no.rota || !porRota.has(alvo)) continue;
      if (!porRota.get(alvo)?.relacionados.includes(no.rota)) {
        avisos.push(`${no.rota}: relacionados assimétrico com ${alvo}`);
      }
    }
  }

  // Link no corpo para rota de conteúdo sem nó é lacuna editorial, não erro de build.
  // O gate público (`pnpm audit:public`) continua responsável por links mortos no HTML.
  const registrarLacunas = (origem: string, body?: string): void => {
    if (!body) return;
    for (const rota of extrairLinksInternosDoCorpo(body)) {
      if (!ROTA_CONTEUDO.test(rota)) continue;
      if (ROTAS_PUBLICAS_SEM_NO.has(rota)) continue;
      if (!porRota.has(rota)) lacunas.push(`${origem}: link para rota inexistente ${rota}`);
    }
  };

  for (const item of entradas.analises) registrarLacunas(rotaAnalise(item.id), item.body);
  for (const item of entradas.atualidades) registrarLacunas(rotaAtualidade(item.id), item.body);

  for (const no of nos) {
    const temAresta =
      no.aprofundamento.length > 0 ||
      no.relacionados.length > 0 ||
      nos.some(
        (outro) => outro.aprofundamento.includes(no.rota) || outro.relacionados.includes(no.rota),
      );
    if (!temAresta) avisos.push(`${no.rota}: órfão (sem arestas de entrada ou saída)`);
  }

  return {
    nos,
    porRota,
    erros: [...new Set(erros)],
    avisos: [...new Set(avisos)],
    lacunas: [...new Set(lacunas)],
  };
}

export function resolver(resultado: ResultadoGrafo, rotas: string[]): NoEditorial[] {
  return rotas
    .map((rota) => resultado.porRota.get(rota))
    .filter((no): no is NoEditorial => no !== undefined);
}

export function backlinks(resultado: ResultadoGrafo, rota: string): NoEditorial[] {
  return resultado.nos.filter(
    (no) =>
      no.rota !== rota && (no.aprofundamento.includes(rota) || no.relacionados.includes(rota)),
  );
}
