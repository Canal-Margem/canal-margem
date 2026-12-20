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
// Mantenha em sincronia com páginas públicas sob /entenda/<slug> que não são nós do grafo:
// src/pages/entenda/[slug].astro (como-ler-os-dados) e scripts/audit-public-pages.mjs.
const ROTAS_PUBLICAS_SEM_NO = new Set(['/entenda/como-ler-os-dados']);
const DEFINICAO_REFERENCIA =
  /^[ \t]{0,3}\[([^\]]+)\]:[ \t]*(?:<([^>\n]+)>|(\S+))(?:[ \t]+(?:"[^"\n]*"|'[^'\n]*'|\([^)\n]*\)))?[ \t]*$/gm;

function normalizarRotaInterna(href: string): string | null {
  if (!href.startsWith('/') || href.startsWith('//')) return null;
  const rota = href.split(/[?#]/, 1)[0];
  if (!rota) return null;
  if (rota === '/') return rota;
  return rota.replace(/\/+$/, '') || '/';
}

function desescaparDestino(destino: string): string {
  return destino.replace(/\\([\\`*{}[\]()#+\-.!_>])/g, '$1');
}

function normalizarRotuloReferencia(rotulo: string): string {
  return rotulo.trim().replace(/\s+/g, ' ').toLowerCase();
}

function mascararCodigoMarkdown(texto: string): string {
  let cerca: string | null = null;
  const semCercas = texto
    .split('\n')
    .map((linha) => {
      const abertura = linha.match(/^ {0,3}(`{3,}|~{3,})/);
      if (cerca) {
        if (abertura && abertura[1][0] === cerca[0] && abertura[1].length >= cerca.length) {
          cerca = null;
        }
        return '';
      }
      if (abertura) {
        cerca = abertura[1];
        return '';
      }
      return linha;
    })
    .join('\n');

  let resultado = '';
  let i = 0;
  while (i < semCercas.length) {
    const atual = semCercas[i];
    if (atual === '\\' && i + 1 < semCercas.length) {
      resultado += atual + semCercas[i + 1];
      i += 2;
      continue;
    }
    if (atual === '`') {
      let tamanho = 0;
      while (semCercas[i + tamanho] === '`') tamanho++;
      let j = i + tamanho;
      let fechamento = -1;
      while (j < semCercas.length) {
        if (semCercas[j] === '`') {
          let run = 0;
          while (semCercas[j + run] === '`') run++;
          if (run === tamanho) {
            fechamento = j;
            break;
          }
          j += run;
        } else {
          j++;
        }
      }
      if (fechamento !== -1) {
        resultado += semCercas.slice(i, fechamento + tamanho).replace(/[^\n]/g, ' ');
        i = fechamento + tamanho;
      } else {
        resultado += semCercas.slice(i, i + tamanho);
        i += tamanho;
      }
      continue;
    }
    resultado += atual;
    i++;
  }
  return resultado;
}

function acharFechamentoColchete(texto: string, inicio: number): number {
  let profundidade = 0;
  for (let i = inicio; i < texto.length; i++) {
    const char = texto[i];
    if (char === '\\') {
      i++;
      continue;
    }
    if (char === '[') profundidade++;
    else if (char === ']') {
      profundidade--;
      if (profundidade === 0) return i;
    }
  }
  return -1;
}

function acharFechamentoParenteses(texto: string, inicio: number): number {
  let profundidade = 0;
  let emAngulo = false;
  for (let i = inicio; i < texto.length; i++) {
    const char = texto[i];
    if (char === '\\') {
      i++;
      continue;
    }
    if (emAngulo) {
      if (char === '>') emAngulo = false;
      continue;
    }
    if (char === '<') {
      emAngulo = true;
      continue;
    }
    if (char === '(') profundidade++;
    else if (char === ')') {
      profundidade--;
      if (profundidade === 0) return i;
    }
  }
  return -1;
}

function lerDestinoInline(conteudo: string): string | null {
  const texto = conteudo.trim();
  if (!texto) return null;
  if (texto.startsWith('<')) {
    const fim = texto.indexOf('>');
    return fim > 1 ? texto.slice(1, fim) : null;
  }
  let profundidade = 0;
  let fim = texto.length;
  for (let i = 0; i < texto.length; i++) {
    const char = texto[i];
    if (char === '\\') {
      i++;
      continue;
    }
    if (char === '(') profundidade++;
    else if (char === ')') {
      if (profundidade === 0) {
        fim = i;
        break;
      }
      profundidade--;
    } else if (/\s/.test(char) && profundidade === 0) {
      fim = i;
      break;
    }
  }
  const destino = texto.slice(0, fim);
  return destino || null;
}

function extrairLinksInternosDoCorpo(body: string): string[] {
  const mascarado = mascararCodigoMarkdown(body);
  const referencias = new Map<string, string>();
  const texto = mascarado.replace(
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

  let i = 0;
  while (i < texto.length) {
    const char = texto[i];
    if (char === '\\') {
      i += 2;
      continue;
    }
    if (char === '!' && texto[i + 1] === '[') {
      const fimRotulo = acharFechamentoColchete(texto, i + 1);
      if (fimRotulo === -1) {
        i += 2;
        continue;
      }
      const proximo = texto[fimRotulo + 1];
      if (proximo === '(') {
        const fim = acharFechamentoParenteses(texto, fimRotulo + 1);
        i = fim === -1 ? fimRotulo + 1 : fim + 1;
      } else if (proximo === '[') {
        const fim = texto.indexOf(']', fimRotulo + 2);
        i = fim === -1 ? fimRotulo + 1 : fim + 1;
      } else {
        i = fimRotulo + 1;
      }
      continue;
    }
    if (char !== '[') {
      i++;
      continue;
    }
    const fimRotulo = acharFechamentoColchete(texto, i);
    if (fimRotulo === -1) {
      i++;
      continue;
    }
    const rotulo = texto.slice(i + 1, fimRotulo);
    const proximo = texto[fimRotulo + 1];
    if (proximo === '(') {
      const fim = acharFechamentoParenteses(texto, fimRotulo + 1);
      if (fim !== -1) {
        const destino = lerDestinoInline(texto.slice(fimRotulo + 2, fim));
        if (destino) registrar(destino);
        i = fim + 1;
        continue;
      }
    } else if (proximo === '[') {
      const fimReferencia = texto.indexOf(']', fimRotulo + 2);
      if (fimReferencia !== -1) {
        const chave = normalizarRotuloReferencia(
          texto.slice(fimRotulo + 2, fimReferencia) || rotulo,
        );
        const destino = referencias.get(chave);
        if (destino) registrar(destino);
        i = fimReferencia + 1;
        continue;
      }
    } else {
      const destino = referencias.get(normalizarRotuloReferencia(rotulo));
      if (destino) {
        registrar(destino);
        i = fimRotulo + 1;
        continue;
      }
    }
    i = fimRotulo + 1;
  }

  const htmlLinks = /<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>/gi;
  for (const match of texto.matchAll(htmlLinks)) {
    registrar(match[1] ?? match[2] ?? '');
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
