#!/usr/bin/env node
/**
 * Entrega propostas de lacunas editoriais ao Curador.
 *
 * Lê o acervo local e os assuntos acompanhados, consulta issues abertas via `gh`
 * antes de propor e imprime a saída. Nunca cria issues nem altera arquivos.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { detectarLacunas } from './lib/lacunas.mjs';

let AJUDA = false;
const JSON_SAIDA = process.argv.includes('--json');
const opcoes = {
  raiz: process.cwd(),
  limite: 10,
  assuntos: null,
  repo: 'Canal-Margem/canal-margem',
};
const LIMITE_ISSUES = 1000;

function valorObrigatorio(indice, arg) {
  const valor = process.argv[indice + 1];
  if (valor === undefined || valor === '' || valor.startsWith('-')) {
    console.error(`Falta valor para ${arg}.`);
    process.exit(2);
  }
  return valor;
}

for (let i = 2; i < process.argv.length; i++) {
  const arg = process.argv[i];
  if (arg === '--json') continue;
  if (arg === '--help' || arg === '-h') {
    AJUDA = true;
    continue;
  }
  if (arg === '--raiz') {
    opcoes.raiz = resolve(valorObrigatorio(i, arg));
    i++;
  } else if (arg === '--limite') {
    opcoes.limite = Number(valorObrigatorio(i, arg));
    i++;
  } else if (arg === '--assuntos') {
    opcoes.assuntos = resolve(valorObrigatorio(i, arg));
    i++;
  } else if (arg === '--repo') {
    opcoes.repo = valorObrigatorio(i, arg);
    i++;
  } else {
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
if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(opcoes.repo)) {
  console.error('Informe --repo OWNER/REPO.');
  process.exit(2);
}

const raiz = opcoes.raiz;
const caminhoAssuntos = opcoes.assuntos ?? join(raiz, 'scripts', 'lacunas-assuntos.json');

function exigirDiretorio(caminho, rotulo) {
  if (!existsSync(caminho) || !statSync(caminho).isDirectory()) {
    console.error(`${rotulo} ausente ou inválido: ${caminho}`);
    process.exit(1);
  }
}

function exigirArquivo(caminho, rotulo) {
  if (!existsSync(caminho) || !statSync(caminho).isFile()) {
    console.error(`${rotulo} ausente ou inválido: ${caminho}`);
    process.exit(1);
  }
}

function lerMarkdown(diretorio, prefixoRota) {
  const arquivos = [];
  const rotas = [];
  exigirDiretorio(diretorio, 'Diretório de conteúdo');
  const entradas = readdirSync(diretorio, { withFileTypes: true })
    .filter((item) => item.isFile() && item.name.endsWith('.md'))
    .sort((a, b) => a.name.localeCompare(b.name));
  for (const entrada of entradas) {
    const caminho = join(diretorio, entrada.name);
    arquivos.push({
      caminho: relative(raiz, caminho),
      corpo: readFileSync(caminho, 'utf8'),
    });
    rotas.push(`${prefixoRota}/${entrada.name.slice(0, -3)}`);
  }
  return { arquivos, rotas };
}

const analises = lerMarkdown(join(raiz, 'src', 'content', 'analises'), '/analises');
const atualidades = lerMarkdown(join(raiz, 'src', 'content', 'atualidades'), '/atualidades');
const arquivos = [...analises.arquivos, ...atualidades.arquivos];
const rotas = [...analises.rotas, ...atualidades.rotas];
const caminhoConceitos = join(raiz, 'src', 'data', 'concepts.ts');
exigirArquivo(caminhoConceitos, 'Arquivo de conceitos');
const conteudoConceitos = readFileSync(caminhoConceitos, 'utf8');
for (const match of conteudoConceitos.matchAll(/slug:\s*'([^']+)'/g)) {
  rotas.push(`/conceitos/${match[1]}`);
}

exigirArquivo(caminhoAssuntos, 'Arquivo de assuntos');
let assuntos;
try {
  assuntos = JSON.parse(readFileSync(caminhoAssuntos, 'utf8'));
  if (!Array.isArray(assuntos)) throw new Error('o JSON precisa ser uma lista');
} catch (erro) {
  console.error(`Não foi possível ler assuntos em ${caminhoAssuntos}: ${erro.message}`);
  process.exit(1);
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
    String(LIMITE_ISSUES),
    '--json',
    'number,title,body',
  ],
  { encoding: 'utf8', timeout: 30000, maxBuffer: 10 * 1024 * 1024 },
);
if (gh.status !== 0) {
  console.error('Não foi possível consultar issues abertas; nenhuma proposta foi gerada.');
  process.exit(1);
}
let issuesAbertas;
try {
  const bruto = (gh.stdout ?? '').trim();
  if (!bruto) throw new Error('resposta vazia');
  const lista = JSON.parse(bruto);
  if (!Array.isArray(lista)) throw new Error('resposta não é lista');
  if (lista.length >= LIMITE_ISSUES) {
    throw new Error(`consulta atingiu o teto de ${LIMITE_ISSUES} issues; possível truncamento`);
  }
  issuesAbertas = lista.map((issue) => {
    if (!issue || typeof issue !== 'object' || Array.isArray(issue)) {
      throw new Error('item de issue não é objeto');
    }
    if (!Number.isInteger(issue.number) || issue.number < 1) {
      throw new Error('issue sem número inteiro positivo');
    }
    if (typeof issue.title !== 'string') throw new Error('issue sem título textual');
    if (issue.body !== null && issue.body !== undefined && typeof issue.body !== 'string') {
      throw new Error('issue com corpo inválido');
    }
    return { numero: issue.number, titulo: issue.title, corpo: issue.body ?? '' };
  });
} catch (erro) {
  console.error(`Resposta inválida de gh issue list: ${erro.message}`);
  process.exit(1);
}

let resultado;
try {
  resultado = detectarLacunas({
    arquivos,
    rotasConhecidas: rotas,
    assuntos,
    issuesAbertas,
    limite: opcoes.limite,
  });
} catch (erro) {
  console.error(`Não foi possível gerar propostas: ${erro.message}`);
  process.exit(1);
}

const limparSaida = (valor) => {
  let saida = '';
  for (const char of String(valor)) {
    const codigo = char.codePointAt(0) ?? 0;
    saida += codigo < 32 || codigo === 127 ? ' ' : char;
  }
  return saida;
};

if (JSON_SAIDA) {
  console.log(JSON.stringify(resultado, null, 2));
} else {
  console.log(
    `Propostas de lacunas: ${resultado.propostas.length} exibida(s) de ${resultado.total} (limite ${resultado.limite}; ${resultado.omitidas} omitida(s)).`,
  );
  const rotuloPrioridade = { alta: 'alta', media: 'média', baixa: 'baixa' };
  for (const [indice, proposta] of resultado.propostas.entries()) {
    console.log(
      `${indice + 1}. [${rotuloPrioridade[proposta.prioridade] ?? proposta.prioridade}] ${limparSaida(proposta.assunto)} → ${limparSaida(proposta.destino)} (${proposta.frequencia} ocorrência(s) em ${proposta.arquivos} arquivo(s))`,
    );
    if (proposta.evidencias.length) {
      console.log(`   origem: ${limparSaida(proposta.evidencias.join(', '))}`);
    }
  }
  if (resultado.descartadas.length) {
    console.log('Descartadas por issue aberta:');
    for (const item of resultado.descartadas) {
      console.log(
        `- ${limparSaida(item.assunto)} → ${limparSaida(item.destino)} (issue #${item.issue})`,
      );
    }
  }
}
