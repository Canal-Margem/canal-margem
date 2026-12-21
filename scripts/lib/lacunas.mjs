/**
 * Detector de lacunas editoriais (issue #34).
 *
 * Lê links internos e menções de assuntos sem nó, agrupa por destino, prioriza,
 * consulta issues abertas antes de propor e nunca cria issues.
 */

const ROTA_CONTEUDO = /^\/(?:analises|atualidades|entenda)\/[^/]+$/;
const ROTAS_PUBLICAS_SEM_NO = new Set(['/entenda/como-ler-os-dados']);
const PRIORIDADES = new Set(['alta', 'media', 'baixa']);
const PESO_PRIORIDADE = { alta: 0, media: 1, baixa: 2 };

export function normalizarTexto(valor) {
  return String(valor ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^\p{Letter}\p{Number}]+/gu, ' ')
    .trim();
}

function normalizarRota(href) {
  if (!href.startsWith('/') || href.startsWith('//')) return null;
  const rota = href.split(/[?#]/, 1)[0].replace(/\/+$/, '');
  return rota || '/';
}

function slugify(valor) {
  return normalizarTexto(valor).replace(/\s+/g, '-');
}

function humanizarSlug(rota) {
  const slug = rota.split('/').filter(Boolean).at(-1) ?? rota;
  const texto = slug.replace(/-/g, ' ');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function linhaDoIndice(texto, indice) {
  return texto.slice(0, indice).split('\n').length;
}

function extrairLinksMarkdown(corpo) {
  const semCodigo = corpo
    .replace(/^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?^ {0,3}\1\s*$/gm, '')
    .replace(/`[^`]*`/g, '');
  const links = [];
  const markdown = /(!?)\[([^\]]*)\]\(\s*<?([^)>\s]+)>?(?:\s+[^)]*)?\)/g;
  for (const match of semCodigo.matchAll(markdown)) {
    if (match[1] === '!') continue;
    const rota = normalizarRota(match[3]);
    if (rota) links.push({ rota, texto: match[2].trim(), indice: match.index ?? 0 });
  }
  const html = /<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>([\s\S]*?)<\/a>/gi;
  for (const match of semCodigo.matchAll(html)) {
    const rota = normalizarRota(match[1] ?? match[2] ?? '');
    if (rota) {
      links.push({
        rota,
        texto: match[3].replace(/<[^>]*>/g, '').trim(),
        indice: match.index ?? 0,
      });
    }
  }
  return links;
}

function escaparRegex(valor) {
  return valor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function textoVisivelParaMencoes(corpo) {
  return corpo.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/<a\b[^>]*>([\s\S]*?)<\/a>/gi, '$1');
}

function contarTermos(textoNormalizado, termos) {
  const validos = [...new Set(termos.map(normalizarTexto).filter(Boolean))].sort(
    (a, b) => b.length - a.length,
  );
  if (!validos.length) return 0;
  const padrao = validos.map(escaparRegex).join('|');
  const regex = new RegExp(
    `(?<![\\p{Letter}\\p{Number}])(${padrao})(?![\\p{Letter}\\p{Number}])`,
    'gu',
  );
  return [...textoNormalizado.matchAll(regex)].length;
}

function normalizarAssunto(item) {
  const assunto = String(item.assunto ?? '').trim();
  const destino = normalizarRota(item.destino ?? `/entenda/${slugify(assunto)}`);
  if (!destino) throw new Error(`Assunto sem destino válido: ${assunto || '(vazio)'}`);
  const termos = [assunto, ...(item.termos ?? []), ...(item.aliases ?? [])]
    .map(normalizarTexto)
    .filter(Boolean);
  const prioridade = PRIORIDADES.has(item.prioridade) ? item.prioridade : null;
  return { assunto: assunto || humanizarSlug(destino), destino, termos, prioridade };
}

function prioridadeComputada(gap) {
  if (gap.prioridade) return gap.prioridade;
  if (gap.temLink || gap.frequencia >= 8 || gap.arquivos.size >= 3) return 'alta';
  if (gap.frequencia >= 2) return 'media';
  return 'baixa';
}

function issueRelacionada(gap, issuesAbertas) {
  const alvo = normalizarTexto(gap.assunto);
  const destinoBusca = normalizarTexto(gap.destino.replace(/^\/+/, '').replace(/\//g, ' '));
  for (const issue of issuesAbertas) {
    const texto = normalizarTexto(`${issue.titulo ?? ''} ${issue.corpo ?? ''}`);
    const caminho = `${issue.titulo ?? ''} ${issue.corpo ?? ''}`.toLowerCase();
    if ((alvo && texto.includes(alvo)) || (destinoBusca && texto.includes(destinoBusca))) {
      return issue.numero ?? null;
    }
    if (caminho.includes(gap.destino.toLowerCase())) return issue.numero ?? null;
  }
  return null;
}

/**
 * @param {{
 *   arquivos?: Array<{caminho: string, corpo?: string}>,
 *   rotasConhecidas?: Iterable<string>,
 *   assuntos?: Array<{assunto?: string, destino?: string, termos?: string[], aliases?: string[], prioridade?: string}>,
 *   issuesAbertas?: Array<{numero?: number, titulo?: string, corpo?: string}>,
 *   limite?: number,
 * }} entrada
 */
export function detectarLacunas(entrada = {}) {
  const arquivos = entrada.arquivos ?? [];
  const rotas = new Set(
    [...(entrada.rotasConhecidas ?? [])].map((rota) => normalizarRota(rota)).filter(Boolean),
  );
  const assuntos = (entrada.assuntos ?? []).map(normalizarAssunto);
  const issuesAbertas = entrada.issuesAbertas ?? [];
  const limite = entrada.limite ?? 10;
  if (!Number.isInteger(limite) || limite < 1) {
    throw new Error(`Limite inválido: ${entrada.limite}`);
  }

  const gaps = new Map();
  const obterGap = (destino, assuntoPadrao) => {
    if (!gaps.has(destino)) {
      gaps.set(destino, {
        assunto: assuntoPadrao,
        destino,
        frequencia: 0,
        arquivos: new Set(),
        evidencias: [],
        temLink: false,
        prioridade: null,
      });
    }
    return gaps.get(destino);
  };

  for (const arquivo of arquivos) {
    const corpo = arquivo.corpo ?? '';
    for (const link of extrairLinksMarkdown(corpo)) {
      if (!ROTA_CONTEUDO.test(link.rota) || rotas.has(link.rota)) continue;
      if (ROTAS_PUBLICAS_SEM_NO.has(link.rota)) continue;
      const gap = obterGap(link.rota, link.texto || humanizarSlug(link.rota));
      gap.frequencia += 1;
      gap.temLink = true;
      gap.arquivos.add(arquivo.caminho);
      if (gap.evidencias.length < 3) {
        gap.evidencias.push(`${arquivo.caminho}:${linhaDoIndice(corpo, link.indice)}`);
      }
    }
    const textoNormalizado = normalizarTexto(textoVisivelParaMencoes(corpo));
    for (const assunto of assuntos) {
      if (rotas.has(assunto.destino) || ROTAS_PUBLICAS_SEM_NO.has(assunto.destino)) continue;
      const ocorrencias = contarTermos(textoNormalizado, assunto.termos);
      if (!ocorrencias) continue;
      const gap = obterGap(assunto.destino, assunto.assunto);
      gap.frequencia += ocorrencias;
      gap.arquivos.add(arquivo.caminho);
      if (assunto.prioridade) gap.prioridade = assunto.prioridade;
      if (gap.evidencias.length < 3) gap.evidencias.push(arquivo.caminho);
    }
  }

  const descartadas = [];
  const propostas = [];
  for (const gap of gaps.values()) {
    const base = {
      assunto: gap.assunto,
      destino: gap.destino,
      frequencia: gap.frequencia,
      arquivos: gap.arquivos.size,
      prioridade: prioridadeComputada(gap),
      evidencias: gap.evidencias,
    };
    const issue = issueRelacionada(base, issuesAbertas);
    if (issue !== null) descartadas.push({ ...base, issue });
    else propostas.push(base);
  }

  propostas.sort(
    (a, b) =>
      PESO_PRIORIDADE[a.prioridade] - PESO_PRIORIDADE[b.prioridade] ||
      b.frequencia - a.frequencia ||
      b.arquivos - a.arquivos ||
      a.assunto.localeCompare(b.assunto, 'pt-BR'),
  );

  const total = propostas.length;
  const limitadas = propostas.slice(0, limite);
  return {
    propostas: limitadas,
    descartadas,
    total,
    limite,
    omitidas: total - limitadas.length,
  };
}
