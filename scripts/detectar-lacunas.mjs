#!/usr/bin/env node
/**
 * Entrega propostas de lacunas editoriais ao Curador.
 *
 * Lê o acervo local e os assuntos acompanhados, consulta issues abertas via `gh`
 * antes de propor e imprime a saída. Nunca cria issues nem altera arquivos.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { detectarLacunas } from './lib/lacunas.mjs';

const AJUDA = process.argv.includes('--help') || process.argv.includes('-h');
const JSON_SAIDA = process.argv.includes('--json');
const opcoes = {
  raiz: process.cwd(),
  limite: 10,
  assuntos: null,
  repo: 'Canal-Margem/canal-margem',
};

for (let i = 2; i < process.argv.length; i++) {
  const arg = process.argv[i];
  if (arg === '--json' || arg === '--help' || arg === '-h') continue;
  if (arg === '--raiz') opcoes.raiz = resolve(process.argv[++i] ?? '');
  else if (arg === '--limite') opcoes.limite = Number(process.argv[++i]);
  else if (arg === '--assuntos') opcoes.assuntos = resolve(process.argv[++i] ?? '');
  else if (arg === '--repo') opcoes.repo = process.argv[++i] ?? '';
  else {
    console.error(`Opção desconhecida: ${arg}`);
    process.exit(2);
  }
}

const USO = `Uso: node scripts/detectar-lacunas.mjs [--limite N] [--raiz DIR] [--assuntos ARQUIVO] [--repo OWNER/REPO] [--json]

Lê links internos e menções do acervo local, consulta issues abertas com gh e
imprime até N propostas (padrão 10). Nunca cria issues nem edita arquivos.`;

if (AJUDA) {
  console.log(USO);
  process.exit(0);
}
if (!Number.isInteger(opcoes.limite) || opcoes.limite < 1) {
  console.error('O limite precisa ser um inteiro positivo.');
  process.exit(2);
}
if (!opcoes.repo) {
  console.error('Informe --repo OWNER/REPO.');
  process.exit(2);
}

const raiz = opcoes.raiz;
const caminhoAssuntos = opcoes.assuntos ?? join(raiz, 'scripts', 'lacunas-assuntos.json');

function corpoSemFrontmatter(texto) {
  if (!texto.startsWith('---')) return texto;
  const fim = texto.indexOf('\n---', 3);
  return fim === -1 ? texto : texto.slice(fim + 4);
}

function lerMarkdown(diretorio, prefixoRota) {
  const arquivos = [];
  const rotas = [];
  if (!existsSync(diretorio)) return { arquivos, rotas };
  for (const nome of readdirSync(diretorio)
    .filter((item) => item.endsWith('.md'))
    .sort()) {
    const caminho = join(diretorio, nome);
    arquivos.push({
      caminho: relative(raiz, caminho),
      corpo: corpoSemFrontmatter(readFileSync(caminho, 'utf8')),
    });
    rotas.push(`${prefixoRota}/${nome.slice(0, -3)}`);
  }
  return { arquivos, rotas };
}

const analises = lerMarkdown(join(raiz, 'src', 'content', 'analises'), '/analises');
const atualidades = lerMarkdown(join(raiz, 'src', 'content', 'atualidades'), '/atualidades');
const arquivos = [...analises.arquivos, ...atualidades.arquivos];
const rotas = [...analises.rotas, ...atualidades.rotas];
const caminhoConceitos = join(raiz, 'src', 'data', 'concepts.ts');
if (existsSync(caminhoConceitos)) {
  const conteudo = readFileSync(caminhoConceitos, 'utf8');
  for (const match of conteudo.matchAll(/slug:\s*'([^']+)'/g)) {
    rotas.push(`/entenda/${match[1]}`);
  }
}

let assuntos = [];
if (existsSync(caminhoAssuntos)) {
  try {
    assuntos = JSON.parse(readFileSync(caminhoAssuntos, 'utf8'));
    if (!Array.isArray(assuntos)) throw new Error('o JSON precisa ser uma lista');
  } catch (erro) {
    console.error(`Não foi possível ler assuntos em ${caminhoAssuntos}: ${erro.message}`);
    process.exit(1);
  }
}

const gh = spawnSync(
  'gh',
  [
    'issue',
    'list',
    '--repo',
    opcoes.repo,
    '--state',
    'open',
    '--limit',
    '100',
    '--json',
    'number,title,body',
  ],
  { encoding: 'utf8', timeout: 15000 },
);
if (gh.status !== 0) {
  console.error('Não foi possível consultar issues abertas; nenhuma proposta foi gerada.');
  process.exit(1);
}
let issuesAbertas;
try {
  const lista = JSON.parse((gh.stdout ?? '').trim() || '[]');
  if (!Array.isArray(lista)) throw new Error('resposta não é lista');
  issuesAbertas = lista.map((issue) => ({
    numero: issue.number,
    titulo: issue.title,
    corpo: issue.body,
  }));
} catch (erro) {
  console.error(`Resposta inválida de gh issue list: ${erro.message}`);
  process.exit(1);
}

const resultado = detectarLacunas({
  arquivos,
  rotasConhecidas: rotas,
  assuntos,
  issuesAbertas,
  limite: opcoes.limite,
});

if (JSON_SAIDA) {
  console.log(JSON.stringify(resultado, null, 2));
} else {
  console.log(
    `Propostas de lacunas: ${resultado.propostas.length} exibida(s) de ${resultado.total} (limite ${resultado.limite}; ${resultado.omitidas} omitida(s)).`,
  );
  for (const [indice, proposta] of resultado.propostas.entries()) {
    console.log(
      `${indice + 1}. [${proposta.prioridade}] ${proposta.assunto} → ${proposta.destino} (${proposta.frequencia} ocorrência(s) em ${proposta.arquivos} arquivo(s))`,
    );
    if (proposta.evidencias.length) console.log(`   origem: ${proposta.evidencias.join(', ')}`);
  }
  if (resultado.descartadas.length) {
    console.log('Descartadas por issue aberta:');
    for (const item of resultado.descartadas) {
      console.log(`- ${item.assunto} → ${item.destino} (issue #${item.issue})`);
    }
  }
}
