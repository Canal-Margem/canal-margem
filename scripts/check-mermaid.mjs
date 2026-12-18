import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import mermaid from 'mermaid';

// Valida com o parser oficial do Mermaid (https://mermaid.js.org/config/usage.html#validation-errors-security).
const DIRETORIOS_IGNORADOS = new Set([
  '.astro',
  '.git',
  '.wrangler',
  'coverage',
  'dist',
  'node_modules',
  'playwright-report',
  'test-results',
]);

function coletar(raiz, caminho) {
  const abs = join(raiz, caminho);
  let st;
  try {
    st = statSync(abs);
  } catch {
    return [];
  }
  if (st.isFile()) return abs.endsWith('.md') ? [abs] : [];
  if (!st.isDirectory()) return [];
  const out = [];
  for (const nome of readdirSync(abs).sort()) {
    if (DIRETORIOS_IGNORADOS.has(nome)) continue;
    const filho = join(abs, nome);
    const s = statSync(filho);
    if (s.isDirectory()) out.push(...coletar(raiz, relative(raiz, filho)));
    else if (nome.endsWith('.md')) out.push(filho);
  }
  return out;
}

export function extrairBlocosMermaid(texto) {
  const linhas = texto.split('\n');
  const blocos = [];
  let aberto = null;

  for (let i = 0; i < linhas.length; i++) {
    const linha = linhas[i].replace(/\r$/, '');
    if (!aberto) {
      const abertura = linha.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
      if (!abertura) continue;
      const cerca = abertura[1];
      const info = abertura[2].trim();
      if (cerca[0] === '`' && info.includes('`')) continue;
      aberto = {
        caractere: cerca[0],
        tamanho: cerca.length,
        linguagem: info.split(/\s+/)[0]?.toLowerCase() ?? '',
        inicio: i + 1,
        linhas: [],
      };
      continue;
    }

    const fechamento = linha.match(/^ {0,3}(`{3,}|~{3,})[ \t]*$/);
    if (
      fechamento &&
      fechamento[1][0] === aberto.caractere &&
      fechamento[1].length >= aberto.tamanho
    ) {
      if (aberto.linguagem === 'mermaid') {
        blocos.push({ linha: aberto.inicio, codigo: aberto.linhas.join('\n'), fechado: true });
      }
      aberto = null;
      continue;
    }

    if (aberto.linguagem === 'mermaid') aberto.linhas.push(linha);
  }

  if (aberto?.linguagem === 'mermaid') {
    blocos.push({ linha: aberto.inicio, codigo: aberto.linhas.join('\n'), fechado: false });
  }

  return blocos;
}

export async function verificarMermaid(raiz = process.cwd(), alvos = ['.']) {
  const arquivos = [...new Set(alvos.flatMap((a) => coletar(raiz, a)))].sort();
  const problemas = [];
  let blocos = 0;

  mermaid.initialize({ startOnLoad: false });

  for (const arquivo of arquivos) {
    const texto = readFileSync(arquivo, 'utf8');
    for (const bloco of extrairBlocosMermaid(texto)) {
      blocos++;
      const relativo = relative(raiz, arquivo);
      if (!bloco.fechado) {
        problemas.push({
          arquivo: relativo,
          linha: bloco.linha,
          mensagem: 'bloco Mermaid não fechado',
        });
        continue;
      }
      try {
        const resultado = await mermaid.parse(bloco.codigo);
        if (!resultado) {
          problemas.push({
            arquivo: relativo,
            linha: bloco.linha,
            mensagem: 'parser oficial não reconheceu o diagrama',
          });
        }
      } catch (erro) {
        problemas.push({
          arquivo: relativo,
          linha: bloco.linha,
          mensagem: erro?.shortMessage ?? erro?.message ?? String(erro),
        });
      }
    }
  }

  return { arquivos, blocos, problemas };
}

export async function executar(raiz = process.cwd(), alvos = ['.']) {
  const { arquivos, blocos, problemas } = await verificarMermaid(raiz, alvos);
  if (problemas.length > 0) {
    console.error('Blocos Mermaid inválidos em Markdown:');
    for (const p of problemas) {
      console.error(`- ${p.arquivo}:${p.linha} -> ${p.mensagem}`);
    }
    return 1;
  }
  console.log(
    `OK: ${blocos} blocos Mermaid válidos em ${arquivos.length} arquivos Markdown (parser oficial Mermaid).`,
  );
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await executar();
}
