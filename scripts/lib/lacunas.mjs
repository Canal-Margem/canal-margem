/**
 * Detector de lacunas editoriais (issue #34).
 *
 * Lê links internos e menções de assuntos sem nó, agrupa por destino, prioriza,
 * consulta issues abertas antes de propor e nunca cria issues.
 */

const ROTA_CONTEUDO = /^\/(?:analises|atualidades|conceitos)\/[^/]+$/;
const ROTA_DESTINO = /^\/(?:analises|atualidades|conceitos)\/[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ROTAS_PUBLICAS_SEM_NO = new Set(['/conceitos/como-ler-os-dados']);
const PRIORIDADES = new Set(['alta', 'media', 'baixa']);
const PESO_PRIORIDADE = { alta: 0, media: 1, baixa: 2 };
const DEFINICAO_REFERENCIA =
  /^[ \t]{0,3}\[([^\]]+)\]:[ \t]*(?:<([^>\n]+)>|(\S+))(?:[ \t]+[^\n]*)?$/gm;
const URL_COM_ESQUEMA = /(?<![\p{Letter}\p{Number}_-])(?:_+)?(?:https?:\/\/|\/\/|www\.)[^\s<]+/giu;
const DOMINIO_NU =
  /(?<![\p{Letter}\p{Number}_-])(?:_+)?(?:[\p{Letter}\p{Number}-]+\.)+[a-z]{2,6}(?::\d{1,5})?(?:[/?#][^\s<]*)?(?![\p{Letter}\p{Number}-])/gu;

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

function espacosPreservandoLinhas(trecho) {
  return trecho.replace(/[^\n]/g, ' ');
}

function mascararFrontmatter(texto) {
  if (!texto.startsWith('---')) return texto;
  const fim = texto.indexOf('\n---', 3);
  if (fim === -1) return texto.replace(/[^\n]/g, ' ');
  const corte = fim + 4;
  return texto.slice(0, corte).replace(/[^\n]/g, ' ') + texto.slice(corte);
}

function desescaparDestino(destino) {
  return destino.replace(/\\([\\`*{}[\]()#+\-.!_>])/g, '$1');
}

function removerTagsHtml(valor) {
  const texto = String(valor ?? '');
  let saida = '';
  for (let i = 0; i < texto.length; ) {
    if (texto.startsWith('<!--', i)) {
      const fim = texto.indexOf('-->', i + 4);
      const corte = fim === -1 ? texto.length : fim + 3;
      saida += texto.slice(i, corte).replace(/[^\n]/g, '');
      i = corte;
      continue;
    }
    if (texto[i] === '<') {
      const tag = texto.slice(i).match(/^<\/?[A-Za-z][A-Za-z0-9-]*(?:\s[^<>]*)?\/?>/);
      if (tag) {
        saida += tag[0].replace(/[^\n]/g, '');
        i += tag[0].length;
        continue;
      }
    }
    saida += texto[i++];
  }
  return saida;
}

function abreBlocoNaPosicao(texto, indice) {
  if (indice !== 0 && texto[indice - 1] !== '\n') return false;
  const fimLinha = texto.indexOf('\n', indice);
  const linha = texto.slice(indice, fimLinha === -1 ? texto.length : fimLinha);
  if (/^\s*$/.test(linha)) return true;
  if (/^ {0,3}(?:(?:\*[ \t]*){3,}|(?:-[ \t]*){3,}|(?:_[ \t]*){3,})$/.test(linha)) return true;
  return /^ {0,3}(?:`{3,}|~{3,}|<!--|#{1,6}(?:[ \t]|$)|>|(?:[-+*]|\d{1,9}[.)])(?:[ \t]|$))/.test(
    linha,
  );
}

function mascararCodigoMarkdown(texto) {
  const original = mascararFrontmatter(texto);
  const marcar = (trecho) => espacosPreservandoLinhas(trecho);
  let saida = '';
  let linhaAnteriorVazia = true;
  let linhaTemConteudo = false;
  let codigoIndentado = false;
  let i = 0;
  const consumir = (trecho, modo = 'normal') => {
    saida += trecho;
    let posicao = 0;
    while (posicao < trecho.length) {
      const quebra = trecho.indexOf('\n', posicao);
      const segmento = trecho.slice(posicao, quebra === -1 ? trecho.length : quebra);
      if (modo === 'conteudo' && segmento.length > 0) linhaTemConteudo = true;
      if (modo === 'normal' && segmento.trim() !== '') linhaTemConteudo = true;
      if (quebra === -1) break;
      linhaAnteriorVazia = !linhaTemConteudo;
      linhaTemConteudo = false;
      codigoIndentado = false;
      posicao = quebra + 1;
    }
  };
  while (i < original.length) {
    const inicioLinha = i === 0 || original[i - 1] === '\n';
    if (inicioLinha) {
      const fimLinha = original.indexOf('\n', i);
      const limiteLinha = fimLinha === -1 ? original.length : fimLinha;
      const linha = original.slice(i, limiteLinha);
      const abertura = linha.match(/^ {0,3}(`{3,}|~{3,})/)?.[1];
      if (abertura) {
        let j = fimLinha === -1 ? original.length : fimLinha + 1;
        let fimBloco = original.length;
        while (j < original.length) {
          const fimAtual = original.indexOf('\n', j);
          const linhaAtual = original.slice(j, fimAtual === -1 ? original.length : fimAtual);
          const fechamento = linhaAtual.match(/^ {0,3}(`{3,}|~{3,})[ \t]*$/)?.[1];
          if (fechamento && fechamento[0] === abertura[0] && fechamento.length >= abertura.length) {
            fimBloco = fimAtual === -1 ? original.length : fimAtual;
            break;
          }
          if (fimAtual === -1) break;
          j = fimAtual + 1;
        }
        saida += marcar(original.slice(i, fimBloco));
        i = fimBloco;
        linhaAnteriorVazia = false;
        linhaTemConteudo = true;
        codigoIndentado = false;
        continue;
      }
      const indentada = /^(?: {4}|\t)/.test(linha) && (linhaAnteriorVazia || codigoIndentado);
      if (indentada) {
        saida += marcar(linha);
        if (fimLinha !== -1) {
          saida += '\n';
          i = fimLinha + 1;
        } else {
          i = original.length;
        }
        codigoIndentado = true;
        linhaAnteriorVazia = false;
        linhaTemConteudo = false;
        continue;
      }
    }
    const char = original[i];
    if (char === '\\' && i + 1 < original.length) {
      consumir(original.slice(i, i + 2));
      i += 2;
      continue;
    }
    if (char === '`') {
      let n = 1;
      while (original[i + n] === '`') n++;
      let j = i + n;
      let fecha = -1;
      while (j < original.length) {
        if (abreBlocoNaPosicao(original, j)) break;
        if (original[j] !== '`') {
          j++;
          continue;
        }
        let run = 1;
        while (original[j + run] === '`') run++;
        if (run === n) {
          fecha = j;
          break;
        }
        j += run;
      }
      if (fecha !== -1) {
        consumir(marcar(original.slice(i, fecha + n)), 'conteudo');
        i = fecha + n;
      } else {
        consumir(original.slice(i, i + n));
        i += n;
      }
      continue;
    }
    if (original.startsWith('<!--', i)) {
      const fim = original.indexOf('-->', i + 4);
      const fimComentario = fim === -1 ? original.length : fim + 3;
      consumir(marcar(original.slice(i, fimComentario)), 'mascarado');
      i = fimComentario;
      continue;
    }
    if (char === '\n') {
      linhaAnteriorVazia = !linhaTemConteudo;
      linhaTemConteudo = false;
      codigoIndentado = false;
      saida += char;
      i++;
      continue;
    }
    if (char.trim() !== '') linhaTemConteudo = true;
    saida += char;
    i++;
  }
  return saida;
}

function fecharColchete(texto, inicio) {
  let nivel = 0;
  for (let i = inicio; i < texto.length; i++) {
    if (texto[i] === '\\') i++;
    else if (texto[i] === '[') nivel++;
    else if (texto[i] === ']' && --nivel === 0) return i;
  }
  return -1;
}

function fecharParenteses(texto, inicio) {
  let nivel = 0;
  let estado = '';
  let anterior = '';
  for (let i = inicio; i < texto.length; i++) {
    const char = texto[i];
    if (char === '\\') {
      i++;
      anterior = texto[i] ?? char;
      continue;
    }
    if (estado) {
      if (char === (estado === '<' ? '>' : estado)) estado = '';
      anterior = char;
      continue;
    }
    if (char === '<' && (i === inicio + 1 || /\s/.test(anterior))) {
      estado = char;
      anterior = char;
      continue;
    }
    if ((char === '"' || char === "'") && /\s/.test(anterior)) {
      estado = char;
      anterior = char;
      continue;
    }
    if (char === '(') nivel++;
    if (char === ')' && --nivel === 0) return i;
    anterior = char;
  }
  return -1;
}

function lerDestinoInline(conteudo) {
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

function lerHrefDeTagHtml(tag) {
  let i = 2;
  while (i < tag.length && /[A-Za-z0-9:-]/.test(tag[i])) i++;
  while (i < tag.length) {
    while (i < tag.length && /\s/.test(tag[i])) i++;
    if (i >= tag.length || tag[i] === '>' || tag[i] === '/') break;
    const inicioNome = i;
    while (i < tag.length && !/[\s=/>]/.test(tag[i])) i++;
    const nome = tag.slice(inicioNome, i).toLowerCase();
    while (i < tag.length && /\s/.test(tag[i])) i++;
    let valor = '';
    if (tag[i] === '=') {
      i++;
      while (i < tag.length && /\s/.test(tag[i])) i++;
      const aspas = tag[i];
      if (aspas === '"' || aspas === "'") {
        i++;
        const inicioValor = i;
        while (i < tag.length && tag[i] !== aspas) i++;
        valor = tag.slice(inicioValor, i);
        if (tag[i] === aspas) i++;
      } else {
        const inicioValor = i;
        while (i < tag.length && !/[\s>]/.test(tag[i])) i++;
        valor = tag.slice(inicioValor, i);
      }
    }
    if (nome === 'href') return valor;
  }
  return null;
}

function fimDaTagHtml(texto) {
  let aspas = '';
  for (let i = 1; i < texto.length; i++) {
    const char = texto[i];
    if (aspas) {
      if (char === aspas) aspas = '';
    } else if (char === '"' || char === "'") {
      aspas = char;
    } else if (char === '>') {
      return i;
    }
  }
  return -1;
}

function extrairLinks(corpo) {
  const texto = mascararCodigoMarkdown(corpo);
  const links = [];
  for (let i = 0; i < texto.length; ) {
    const char = texto[i];
    if (char === '\\') {
      i += 2;
      continue;
    }
    if (char === '!' && texto[i + 1] === '[') {
      const fim = fecharColchete(texto, i + 1);
      if (fim < 0) {
        i += 2;
        continue;
      }
      const proximo = texto[fim + 1];
      if (proximo === '(') {
        const fecha = fecharParenteses(texto, fim + 1);
        if (fecha >= 0) {
          links.push({
            rota: null,
            texto: '',
            indice: i,
            inicio: i,
            fim: fecha + 1,
          });
          i = fecha + 1;
          continue;
        }
      } else if (proximo === '[') {
        const fecha = texto.indexOf(']', fim + 2);
        if (fecha >= 0) {
          links.push({
            rota: null,
            texto: '',
            indice: i,
            inicio: i,
            fim: fecha + 1,
          });
          i = fecha + 1;
          continue;
        }
      } else {
        links.push({
          rota: null,
          texto: '',
          indice: i,
          inicio: i,
          fim: fim + 1,
        });
        i = fim + 1;
        continue;
      }
      i = fim + 1;
      continue;
    }
    if (char !== '[') {
      i++;
      continue;
    }
    const fim = fecharColchete(texto, i);
    if (fim < 0) {
      i++;
      continue;
    }
    const proximo = texto[fim + 1];
    if (proximo === '(') {
      const fecha = fecharParenteses(texto, fim + 1);
      if (fecha >= 0) {
        const destino = lerDestinoInline(texto.slice(fim + 2, fecha));
        links.push({
          rota: destino ? normalizarRota(desescaparDestino(destino)) : null,
          texto: texto.slice(i + 1, fim).trim(),
          indice: i,
          inicio: i,
          fim: fecha + 1,
        });
        i = fecha + 1;
        continue;
      }
    }
    i = fim + 1;
  }

  const definicoes = new Map();
  for (const match of texto.matchAll(DEFINICAO_REFERENCIA)) {
    const destino = desescaparDestino(match[2] ?? match[3] ?? '');
    definicoes.set(normalizarTexto(match[1]), destino);
  }
  for (const match of texto.matchAll(/\[([^\]]+)\]\[([^\]]*)\]/g)) {
    const indice = match.index ?? 0;
    const anterior = indice > 0 ? texto[indice - 1] : '';
    if (anterior === '!' || anterior === '\\') continue;
    const chave = normalizarTexto(match[2]?.trim() || match[1]);
    const destino = definicoes.get(chave);
    links.push({
      rota: destino ? normalizarRota(destino) : null,
      texto: match[1],
      indice,
      inicio: indice,
      fim: indice + match[0].length,
    });
  }
  for (const match of texto.matchAll(/(?<!\])\[([^\]]+)\](?!\(|\[|:)/g)) {
    const indice = match.index ?? 0;
    const anterior = indice > 0 ? texto[indice - 1] : '';
    if (anterior === '!' || anterior === '\\') continue;
    const chave = normalizarTexto(match[1]);
    if (!definicoes.has(chave)) continue;
    const destino = definicoes.get(chave);
    links.push({
      rota: destino ? normalizarRota(destino) : null,
      texto: match[1],
      indice,
      inicio: indice,
      fim: indice + match[0].length,
    });
  }

  const html = /<a\b(?:[^>"']|"[^"]*"|'[^']*')*>[\s\S]*?<\/a>/gi;
  for (const match of texto.matchAll(html)) {
    const fechamentoAbertura = fimDaTagHtml(match[0]);
    if (fechamentoAbertura < 0) continue;
    const href = lerHrefDeTagHtml(match[0].slice(0, fechamentoAbertura + 1));
    if (href === null) continue;
    const rota = normalizarRota(href);
    links.push({
      rota,
      texto: removerTagsHtml(match[0].slice(fechamentoAbertura + 1, match[0].length - 4)).trim(),
      indice: match.index ?? 0,
      inicio: match.index ?? 0,
      fim: (match.index ?? 0) + match[0].length,
    });
  }
  return links;
}

function textoParaMencoes(corpo, links) {
  let texto = mascararCodigoMarkdown(corpo);
  for (const link of [...links].sort((a, b) => b.inicio - a.inicio)) {
    texto =
      texto.slice(0, link.inicio) +
      espacosPreservandoLinhas(texto.slice(link.inicio, link.fim)) +
      texto.slice(link.fim);
  }
  texto = texto.replace(DEFINICAO_REFERENCIA, (trecho) => espacosPreservandoLinhas(trecho));
  return removerTagsHtml(texto).replace(URL_COM_ESQUEMA, ' ').replace(DOMINIO_NU, ' ');
}

function escaparRegex(valor) {
  return valor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function ocorrenciasTermos(textoNormalizado, termos) {
  const validos = [...new Set(termos.map(normalizarTexto).filter(Boolean))].sort(
    (a, b) => b.length - a.length,
  );
  if (!validos.length) return [];
  const padrao = validos.map(escaparRegex).join('|');
  const regex = new RegExp(
    `(?<![\\p{Letter}\\p{Number}])(${padrao})(?![\\p{Letter}\\p{Number}])`,
    'gu',
  );
  return [...textoNormalizado.matchAll(regex)];
}

function paragrafosComLinha(texto) {
  const linhas = texto.split('\n');
  const paragrafos = [];
  let acumuladas = [];
  let linhaInicial = 1;
  for (let i = 0; i < linhas.length; i++) {
    if (linhas[i].trim() === '') {
      if (acumuladas.length) {
        paragrafos.push({ texto: acumuladas.join('\n'), linhaInicial });
        acumuladas = [];
      }
      continue;
    }
    if (!acumuladas.length) linhaInicial = i + 1;
    acumuladas.push(linhas[i]);
  }
  if (acumuladas.length) paragrafos.push({ texto: acumuladas.join('\n'), linhaInicial });
  return paragrafos;
}

function normalizarComMapa(texto, linhaInicial) {
  let normalizado = '';
  const mapa = [];
  const linhas = texto.split('\n');
  for (let i = 0; i < linhas.length; i++) {
    const parte = normalizarTexto(linhas[i]);
    if (!parte) continue;
    if (normalizado) {
      normalizado += ' ';
      mapa.push(linhaInicial + i);
    }
    for (let j = 0; j < parte.length; j++) {
      normalizado += parte[j];
      mapa.push(linhaInicial + i);
    }
  }
  return { normalizado, mapa };
}

function validarListaDeTextos(valor, campo) {
  if (valor === undefined) return [];
  if (!Array.isArray(valor) || valor.some((item) => typeof item !== 'string' || !item.trim())) {
    throw new Error(`Campo ${campo} precisa ser uma lista de textos não vazios.`);
  }
  return valor;
}

function normalizarAssunto(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) {
    throw new Error('Assunto inválido: esperado objeto.');
  }
  if (item.assunto !== undefined && typeof item.assunto !== 'string') {
    throw new Error('Campo assunto precisa ser texto.');
  }
  if (item.destino !== undefined && typeof item.destino !== 'string') {
    throw new Error('Campo destino precisa ser texto.');
  }
  const assunto = String(item.assunto ?? '').trim();
  if (!assunto && !item.destino) throw new Error('Assunto precisa de nome ou destino.');
  const destino = normalizarRota(item.destino ?? `/conceitos/${slugify(assunto)}`);
  if (!destino || !ROTA_DESTINO.test(destino)) {
    throw new Error(`Destino inválido para assunto: ${destino ?? '(vazio)'}`);
  }
  const termos = [
    assunto,
    ...validarListaDeTextos(item.termos, 'termos'),
    ...validarListaDeTextos(item.aliases, 'aliases'),
  ]
    .map(normalizarTexto)
    .filter(Boolean);
  if (item.prioridade !== undefined && !PRIORIDADES.has(item.prioridade)) {
    throw new Error(`Prioridade inválida: ${item.prioridade}`);
  }
  const prioridade = item.prioridade ?? null;
  return { assunto: assunto || humanizarSlug(destino), destino, termos, prioridade };
}

function prioridadeComputada(gap) {
  if (gap.prioridade) return gap.prioridade;
  if (gap.temLink || gap.frequencia >= 8 || gap.arquivos.size >= 3) return 'alta';
  if (gap.frequencia >= 2) return 'media';
  return 'baixa';
}

function normalizarUrlsDoSite(textoBruto) {
  const urls =
    /(?<![\p{Letter}\p{Number}._=?!&@:/-])(?:_+)?(?:(?:(?:https?:)?\/\/|www\.)[^\s)]*|(?:www\.)?canalmargem\.com\.br(?![\p{Letter}\p{Number}._-])(?:\/[^\s)]*)?)/giu;
  return textoBruto.replace(urls, (valorBruto) => {
    const valor = valorBruto
      .replace(/^_+/, '')
      .replace(/_+(?=[.,;:!?…)\]}>"'”’»]*$)/, '')
      .replace(/[.,;:!?…)\]}>"'”’»]+$/, '');
    try {
      const url = valor.startsWith('//')
        ? `https:${valor}`
        : /^https?:\/\//i.test(valor)
          ? valor
          : `https://${valor}`;
      const { hostname, pathname } = new URL(url);
      return hostname === 'canalmargem.com.br' || hostname === 'www.canalmargem.com.br'
        ? pathname
        : ' ';
    } catch {
      return ' ';
    }
  });
}

function enfaseAntesDaRota(texto, indice) {
  let inicio = indice;
  while (inicio > 0 && texto[inicio - 1] === '_') inicio--;
  if (inicio === indice) return false;
  const anterior = texto[inicio - 1];
  return anterior === undefined || !/[\p{Letter}\p{Number}_\\]/u.test(anterior);
}

function enfaseDepoisDaRota(texto, indice) {
  let fim = indice;
  while (texto[fim] === '_') fim++;
  if (fim === indice) return false;
  const proximo = texto[fim];
  return proximo === undefined || !/[\p{Letter}\p{Number}_-]/u.test(proximo);
}

function contemRota(textoBruto, destino) {
  const alvo = destino.toLowerCase();
  const texto = normalizarUrlsDoSite(textoBruto).toLowerCase();
  let inicio = 0;
  while (inicio !== -1) {
    const posicao = texto.indexOf(alvo, inicio);
    if (posicao === -1) return false;
    const antes = texto[posicao - 1] ?? ' ';
    const depois = texto[posicao + alvo.length] ?? ' ';
    const depoisProx = texto[posicao + alvo.length + 1] ?? ' ';
    const antesOk =
      posicao === 0 ||
      /[\s([{"'<`*~>|“‘«–—]/u.test(antes) ||
      (antes === '_' && enfaseAntesDaRota(texto, posicao));
    const depoisOk =
      depois === '_'
        ? enfaseDepoisDaRota(texto, posicao + alvo.length)
        : !/[\p{Letter}\p{Number}_\-/]/u.test(depois) ||
          (depois === '/' &&
            (!/[\p{Letter}\p{Number}_-]/u.test(depoisProx) ||
              (depoisProx === '_' && enfaseDepoisDaRota(texto, posicao + alvo.length + 1))));
    if (antesOk && depoisOk) return true;
    inicio = posicao + 1;
  }
  return false;
}

function contemFrase(texto, frase) {
  if (!frase) return false;
  const padrao = new RegExp(`(?:^| )${frase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?: |$)`, 'u');
  return padrao.test(texto);
}

function contemPalavraNoTitulo(titulo, palavra) {
  if (!palavra) return false;
  const padrao = new RegExp(`(?:^| )${palavra.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?: |$)`, 'u');
  return padrao.test(titulo);
}

function issueRelacionada(gap, issuesAbertas) {
  for (const issue of issuesAbertas) {
    const bruto = `${issue.titulo ?? ''} ${issue.corpo ?? ''}`;
    const titulo = normalizarTexto(issue.titulo ?? '');
    if (contemRota(bruto, gap.destino)) return issue.numero ?? null;
    for (const termo of gap.termosDedupe) {
      const palavras = termo.split(' ').filter(Boolean).length;
      if (!palavras) continue;
      if (titulo === termo) return issue.numero ?? null;
      if (palavras >= 2 && contemFrase(titulo, termo)) return issue.numero ?? null;
      if (palavras === 1 && contemPalavraNoTitulo(titulo, termo)) return issue.numero ?? null;
    }
  }
  return null;
}

/**
 * @param {{
 *   arquivos?: Array<{caminho: string, corpo?: string}>,
 *   rotasConhecidas?: Iterable<string>,
 *   assuntos?: Array<{assunto?: string, destino?: string, termos?: string[], aliases?: string[], prioridade?: 'alta' | 'media' | 'baixa'}>,
 *   issuesAbertas?: Array<{numero: number, titulo: string, corpo?: string}>,
 *   limite?: number,
 * }} entrada
 */
export function detectarLacunas(entrada = {}) {
  const arquivos = entrada.arquivos ?? [];
  const rotas = new Set(
    [...(entrada.rotasConhecidas ?? [])].map((rota) => normalizarRota(rota)).filter(Boolean),
  );
  const assuntos = (entrada.assuntos ?? []).map(normalizarAssunto);
  const issuesAbertas = (entrada.issuesAbertas ?? []).map((issue) => {
    if (!issue || typeof issue !== 'object' || Array.isArray(issue)) {
      throw new Error('Issue inválida: esperado objeto.');
    }
    if (!Number.isInteger(issue.numero) || issue.numero < 1) {
      throw new Error('Issue inválida: número inteiro positivo obrigatório.');
    }
    if (typeof issue.titulo !== 'string') {
      throw new Error('Issue inválida: título textual obrigatório.');
    }
    if (issue.corpo !== undefined && issue.corpo !== null && typeof issue.corpo !== 'string') {
      throw new Error('Issue inválida: corpo precisa ser texto.');
    }
    return { numero: issue.numero, titulo: issue.titulo, corpo: issue.corpo ?? '' };
  });
  const limite = entrada.limite ?? 10;
  if (!Number.isInteger(limite) || limite < 1) {
    throw new Error(`Limite inválido: ${entrada.limite}`);
  }

  const candidatosPorDestino = new Map(assuntos.map((assunto) => [assunto.destino, assunto]));
  const gaps = new Map();
  const obterGap = (destino, assuntoPadrao) => {
    if (!gaps.has(destino)) {
      const candidato = candidatosPorDestino.get(destino);
      const termoSlug = normalizarTexto(humanizarSlug(destino));
      const termosDedupe = candidato?.termos ?? (termoSlug.includes(' ') ? [termoSlug] : []);
      gaps.set(destino, {
        assunto: candidato?.assunto ?? assuntoPadrao,
        termosDedupe,
        destino,
        frequencia: 0,
        arquivos: new Set(),
        evidencias: [],
        temLink: false,
        prioridade: candidato?.prioridade ?? null,
      });
    }
    return gaps.get(destino);
  };

  for (const arquivo of arquivos) {
    const corpo = mascararFrontmatter(arquivo.corpo ?? '');
    const links = extrairLinks(corpo);
    for (const link of links) {
      if (!link.rota || !ROTA_CONTEUDO.test(link.rota) || rotas.has(link.rota)) continue;
      if (ROTAS_PUBLICAS_SEM_NO.has(link.rota)) continue;
      const gap = obterGap(link.rota, link.texto || humanizarSlug(link.rota));
      gap.frequencia += 1;
      gap.temLink = true;
      gap.arquivos.add(arquivo.caminho);
      if (gap.evidencias.length < 3) {
        gap.evidencias.push(`${arquivo.caminho}:${linhaDoIndice(corpo, link.indice)}`);
      }
    }
    const textoMencoes = textoParaMencoes(corpo, links);
    const paragrafos = paragrafosComLinha(textoMencoes).map((paragrafo) => ({
      ...paragrafo,
      ...normalizarComMapa(paragrafo.texto, paragrafo.linhaInicial),
    }));
    for (const assunto of assuntos) {
      if (rotas.has(assunto.destino) || ROTAS_PUBLICAS_SEM_NO.has(assunto.destino)) continue;
      let ocorrencias = 0;
      let linhaEvidencia = 1;
      for (const paragrafo of paragrafos) {
        const encontradas = ocorrenciasTermos(paragrafo.normalizado, assunto.termos);
        if (!encontradas.length) continue;
        if (ocorrencias === 0) {
          linhaEvidencia = paragrafo.mapa[encontradas[0].index ?? 0] ?? paragrafo.linhaInicial;
        }
        ocorrencias += encontradas.length;
      }
      if (!ocorrencias) continue;
      const gap = obterGap(assunto.destino, assunto.assunto);
      gap.frequencia += ocorrencias;
      gap.arquivos.add(arquivo.caminho);
      if (assunto.prioridade) gap.prioridade = assunto.prioridade;
      gap.assunto = assunto.assunto;
      gap.termosDedupe = assunto.termos;
      if (gap.evidencias.length < 3) {
        gap.evidencias.push(`${arquivo.caminho}:${linhaEvidencia}`);
      }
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
    const issue = issueRelacionada(gap, issuesAbertas);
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
