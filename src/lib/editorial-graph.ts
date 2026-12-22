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
  return `/conceitos/${slug}`;
}

const ROTA_CONTEUDO = /^\/(?:analises|atualidades|conceitos)\/[^/]+$/;
// Mantenha em sincronia com páginas públicas sob /conceitos/<slug> sem nó:
// src/pages/conceitos/[slug].astro (como-ler-os-dados) e scripts/audit-public-pages.mjs.
const ROTAS_PUBLICAS_SEM_NO = new Set(['/conceitos/como-ler-os-dados']);
const DEFINICAO_REFERENCIA =
  /^[ \t]{0,3}\[([^\]]+)\]:[ \t]*(?:<([^>\n]+)>|(\S+))(?:[ \t]+(?:"[^"\n]*"|'[^'\n]*'|\([^)\n]*\)))?[ \t]*$/gm;
const normalizarRotaInterna = (href: string): string | null => {
  if (!href.startsWith('/') || href.startsWith('//')) return null;
  return href.split(/[?#]/, 1)[0].replace(/\/+$/, '') || '/';
};
const desescaparDestino = (destino: string): string =>
  destino.replace(/\\([\\`*{}[\]()#+\-.!_>])/g, '$1');
const normalizarRotuloReferencia = (rotulo: string): string =>
  rotulo.trim().replace(/\s+/g, ' ').toLowerCase();
function mascararCodigoMarkdown(texto: string): string {
  let cerca = '';
  const semCercas = texto
    .split('\n')
    .map((linha) => {
      const marca = linha.match(/^ {0,3}(`{3,}|~{3,})/)?.[1];
      if (cerca) {
        if (marca && marca[0] === cerca[0] && marca.length >= cerca.length) cerca = '';
        return '';
      }
      if (marca) {
        cerca = marca;
        return '';
      }
      return linha;
    })
    .join('\n');
  let saida = '';
  for (let i = 0; i < semCercas.length; ) {
    if (semCercas[i] === '\\') {
      saida += semCercas.slice(i, i + 2);
      i += 2;
    } else if (semCercas[i] !== '`') {
      saida += semCercas[i++];
    } else {
      let n = 1;
      while (semCercas[i + n] === '`') n++;
      let j = i + n;
      while (j < semCercas.length) {
        if (semCercas[j] !== '`') {
          j++;
          continue;
        }
        let run = 1;
        while (semCercas[j + run] === '`') run++;
        if (run === n) break;
        j += run;
      }
      const fecha = j < semCercas.length;
      const fim = fecha ? j + n : i + n;
      const trecho = semCercas.slice(i, fim);
      saida += fecha ? trecho.replace(/[^\n]/g, ' ') : trecho;
      i = fim;
    }
  }
  return saida;
}
function fecharColchete(texto: string, inicio: number): number {
  let nivel = 0;
  for (let i = inicio; i < texto.length; i++) {
    if (texto[i] === '\\') i++;
    else if (texto[i] === '[') nivel++;
    else if (texto[i] === ']' && --nivel === 0) return i;
  }
  return -1;
}
function fecharParenteses(texto: string, inicio: number): number {
  let nivel = 0;
  let estado = '';
  for (let i = inicio; i < texto.length; i++) {
    const char = texto[i];
    if (char === '\\') {
      i++;
      continue;
    }
    if (estado) {
      if (char === (estado === '<' ? '>' : estado)) estado = '';
      continue;
    }
    if (char === '<' || char === '"' || char === "'") {
      estado = char;
      continue;
    }
    if (char === '(') nivel++;
    if (char === ')' && --nivel === 0) return i;
  }
  return -1;
}
function lerDestinoInline(conteudo: string): string | null {
  const texto = conteudo.trim();
  if (!texto) return null;
  if (texto[0] === '<') {
    const fim = texto.indexOf('>');
    return fim > 1 ? texto.slice(1, fim) : null;
  }
  let nivel = 0;
  for (let i = 0; i < texto.length; i++) {
    const char = texto[i];
    if (char === '\\') {
      i++;
      continue;
    }
    if (char === '(') nivel++;
    else if (nivel === 0 && (char === ')' || /\s/.test(char))) return texto.slice(0, i) || null;
    else if (char === ')') nivel--;
  }
  return texto;
}
function extrairLinksInternosDoCorpo(body: string): string[] {
  const texto = mascararCodigoMarkdown(body);
  const referencias = new Map<string, string>();
  const corpo = texto.replace(
    DEFINICAO_REFERENCIA,
    (_linha, rotulo: string, comAngulo?: string, semAngulo?: string) => {
      referencias.set(
        normalizarRotuloReferencia(rotulo),
        desescaparDestino(comAngulo ?? semAngulo ?? ''),
      );
      return '';
    },
  );
  const links = new Set<string>();
  const registrar = (destino: string): void => {
    const rota = normalizarRotaInterna(desescaparDestino(destino));
    if (rota) links.add(rota);
  };
  for (let i = 0; i < corpo.length; ) {
    const char = corpo[i];
    if (char === '\\') {
      i += 2;
      continue;
    }
    if (char !== '[' && !(char === '!' && corpo[i + 1] === '[')) {
      i++;
      continue;
    }
    const imagem = char === '!';
    const fim = fecharColchete(corpo, imagem ? i + 1 : i);
    if (fim < 0) {
      i = imagem ? i + 2 : i + 1;
      continue;
    }
    const rotulo = corpo.slice(imagem ? i + 2 : i + 1, fim);
    const proximo = corpo[fim + 1];
    const fechaInline = proximo === '(' ? fecharParenteses(corpo, fim + 1) : -1;
    const fechaRef = proximo === '[' ? corpo.indexOf(']', fim + 2) : -1;
    if (imagem) {
      i = (fechaInline >= 0 ? fechaInline : fechaRef >= 0 ? fechaRef : fim) + 1;
    } else if (fechaInline >= 0) {
      const destino = lerDestinoInline(corpo.slice(fim + 2, fechaInline));
      if (destino) registrar(destino);
      i = fechaInline + 1;
    } else if (fechaRef >= 0) {
      const destino = referencias.get(
        normalizarRotuloReferencia(corpo.slice(fim + 2, fechaRef) || rotulo),
      );
      if (destino) registrar(destino);
      i = fechaRef + 1;
    } else {
      const destino = referencias.get(normalizarRotuloReferencia(rotulo));
      if (destino) registrar(destino);
      i = fim + 1;
    }
  }
  for (const match of corpo.matchAll(/<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>/gi)) {
    if (match.index === undefined || corpo[match.index - 1] !== '\\') {
      registrar(match[1] ?? match[2] ?? '');
    }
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

export function conexoesDoConceito(
  resultado: ResultadoGrafo,
  rota: string,
  rotasRelacionadas: Iterable<string>,
): { aprofundamento: NoEditorial[]; citadoEm: NoEditorial[] } {
  const relacionadas = new Set(rotasRelacionadas);
  const semDuplicata = (itens: NoEditorial[]) =>
    itens.filter((item) => !relacionadas.has(item.rota));
  const no = resultado.porRota.get(rota);
  return {
    aprofundamento: semDuplicata(resolver(resultado, no?.aprofundamento ?? [])),
    citadoEm: semDuplicata(backlinks(resultado, rota)),
  };
}
