import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

const ALVOS_PADRAO = ['README.md', 'AGENTS.md', 'CONTRIBUTING.md', 'docs'];

function coletar(raiz, caminho) {
  const abs = join(raiz, caminho);
  let st;
  try {
    st = statSync(abs);
  } catch {
    return [];
  }
  if (st.isFile()) return abs.endsWith('.md') ? [abs] : [];
  const out = [];
  for (const nome of readdirSync(abs).sort()) {
    const filho = join(abs, nome);
    const s = statSync(filho);
    if (s.isDirectory()) out.push(...coletar(raiz, relative(raiz, filho)));
    else if (nome.endsWith('.md')) out.push(filho);
  }
  return out;
}

function extrairTagsHtml(linha) {
  const tags = [];
  let i = 0;
  while (i < linha.length) {
    if (linha[i] !== '<' || !/[A-Za-z/!]/.test(linha[i + 1] || '')) {
      i++;
      continue;
    }
    let j = i + 1;
    let quote = null;
    while (j < linha.length) {
      const ch = linha[j];
      if (quote) {
        if (ch === quote) quote = null;
        j++;
        continue;
      }
      if (ch === '"' || ch === "'") {
        quote = ch;
        j++;
        continue;
      }
      if (ch === '>') {
        j++;
        break;
      }
      j++;
    }
    tags.push(linha.slice(i, j));
    i = j;
  }
  return tags;
}

export function verificarMarkdownHtml(raiz = process.cwd(), alvos = ALVOS_PADRAO) {
  const arquivos = [...new Set(alvos.flatMap((a) => coletar(raiz, a)))].sort();
  const problemas = [];

  for (const arquivo of arquivos) {
    const texto = readFileSync(arquivo, 'utf8');
    const linhas = texto.split('\n');
    let emBlocoCodigo = false;

    for (let i = 0; i < linhas.length; i++) {
      const linha = linhas[i];
      if (/^```/.test(linha.trim())) {
        emBlocoCodigo = !emBlocoCodigo;
        continue;
      }
      if (emBlocoCodigo) continue;

      for (const tag of extrairTagsHtml(linha)) {
        const attrRegex = /\s[\w:-]+=(["'])([^"']*)\1/g;
        for (const a of tag.matchAll(attrRegex)) {
          const valor = a[2];
          if (/[<>]/.test(valor)) {
            problemas.push({
              arquivo: relative(raiz, arquivo),
              linha: i + 1,
              valor,
              tag: tag.slice(0, 120),
            });
          }
        }
      }
    }
  }

  return { arquivos, problemas };
}

export function executar(raiz = process.cwd(), alvos = ALVOS_PADRAO) {
  const { arquivos, problemas } = verificarMarkdownHtml(raiz, alvos);
  if (problemas.length > 0) {
    console.error('HTML inválido/frágil em Markdown (atributo com < ou > cru):');
    for (const p of problemas) {
      console.error(
        `- ${p.arquivo}:${p.linha} -> atributo contém caractere cru: ${JSON.stringify(p.valor)}`,
      );
    }
    return 1;
  }
  console.log(
    `OK: ${arquivos.length} arquivos Markdown verificados (sem < ou > crus em atributos HTML).`,
  );
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(executar());
}
