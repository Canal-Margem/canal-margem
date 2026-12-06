/**
 * Valida a política de pull request: título em Conventional Commits, corpo com as seções
 * do template, ausência de atribuição de agente, tamanho dentro do limite e risco mínimo
 * por caminho.
 *
 * Roda na CI a partir do payload do evento e da lista de arquivos alterados, sem rede e
 * sem permissão de escrita.
 */
import { readFile } from 'node:fs/promises';
import { arquivosComRisco, labelAtende, riscoMinimo } from './lib/pr-risk.mjs';

const TIPOS = [
  'feat',
  'fix',
  'docs',
  'style',
  'refactor',
  'perf',
  'test',
  'build',
  'ci',
  'chore',
  'revert',
];

const TITULO = new RegExp(`^(${TIPOS.join('|')})(\\([a-z0-9-]+\\))?!?: \\S.{2,}$`);
const ATRIBUICAO = /(co-authored-by:|generated with \[?(claude|chatgpt|codex|opencode)|🤖)/i;
const SECOES = ['## Resumo', '## Validação', '## Riscos'];
const RISCOS = new Set(['risk:low', 'risk:medium', 'risk:high']);

const LIMITE_ARQUIVOS = 60;
const LIMITE_LINHAS = 2000;
const RISCO_ALTO_ARQUIVOS = 15;
const RISCO_ALTO_LINHAS = 300;

const problemas = [];

function erro(mensagem) {
  problemas.push(mensagem);
  console.log(`::error::${mensagem}`);
}

async function carregarEvento() {
  const caminho = process.env.GITHUB_EVENT_PATH;
  if (!caminho) return null;
  try {
    return JSON.parse(await readFile(caminho, 'utf8'));
  } catch {
    return null;
  }
}

async function carregarArquivos() {
  const caminho = process.env.PR_FILES_PATH;
  if (!caminho) return null;
  try {
    const conteudo = await readFile(caminho, 'utf8');
    return conteudo
      .split('\n')
      .map((linha) => linha.trim())
      .filter(Boolean);
  } catch {
    return null;
  }
}

const evento = await carregarEvento();
const pr = evento?.pull_request;

if (!pr) {
  console.log('Evento sem pull_request; nada a validar.');
  process.exit(0);
}

const titulo = pr.title ?? '';
const corpo = pr.body ?? '';
const autor = pr.user?.login ?? '';
const bot = autor.endsWith('[bot]');

if (!TITULO.test(titulo)) {
  erro(
    `Título fora do padrão: "${titulo}". Use <tipo>(<escopo>): <descrição>, com tipo entre ${TIPOS.join(', ')}.`,
  );
}

if (titulo.length > 100) {
  erro(`Título com ${titulo.length} caracteres; o limite é 100.`);
}

if (ATRIBUICAO.test(`${titulo}\n${corpo}`)) {
  erro('Título ou corpo contém atribuição a ferramenta, agente ou modelo. Remova a linha.');
}

const labels = (pr.labels ?? []).map((label) => label?.name).filter(Boolean);
const riscos = labels.filter((label) => RISCOS.has(label));
const arquivos = await carregarArquivos();
const minimo = arquivos ? riscoMinimo(arquivos) : null;

if (!arquivos) {
  console.log('Sem lista de arquivos; risco por caminho não validado.');
}

if (bot) {
  console.log(`Autor ${autor} é bot; seções e tamanho não são exigidos.`);
} else {
  const minusculo = corpo.toLowerCase();
  for (const secao of SECOES) {
    if (!minusculo.includes(secao.toLowerCase())) {
      erro(`Corpo sem a seção "${secao}"; use o template do repositório.`);
    }
  }

  if (corpo.trim().length < 60) {
    erro('Corpo do PR curto demais; explique o que muda, como validou e o risco.');
  }

  const arquivos = pr.changed_files ?? 0;
  const linhas = (pr.additions ?? 0) + (pr.deletions ?? 0);

  if (arquivos > LIMITE_ARQUIVOS) {
    erro(`${arquivos} arquivos alterados; o limite é ${LIMITE_ARQUIVOS}. Divida o PR.`);
  }
  if (linhas > LIMITE_LINHAS) {
    erro(`${linhas} linhas alteradas; o limite é ${LIMITE_LINHAS}. Divida o PR.`);
  }
  if (arquivos > RISCO_ALTO_ARQUIVOS || linhas > RISCO_ALTO_LINHAS) {
    if (!riscos.includes('risk:high')) {
      erro(
        `Diff grande (${arquivos} arquivos, ${linhas} linhas): exige a label risk:high e aprovação humana.`,
      );
    }
  }
}

if (minimo && riscos.length === 1 && !labelAtende(riscos[0], minimo)) {
  const exigentes = arquivosComRisco(arquivos, minimo);
  const amostra = exigentes.slice(0, 5).join(', ');
  const restante = exigentes.length > 5 ? ` e mais ${exigentes.length - 5}` : '';
  erro(
    `Label ${riscos[0]} é menor que o risco mínimo risk:${minimo} exigido por: ${amostra}${restante}.`,
  );
}

if (riscos.length !== 1) {
  erro(
    `PR precisa de exatamente uma label de risco (${[...RISCOS].join(', ')}); encontrado: ${riscos.join(', ') || 'nenhuma'}.`,
  );
}

if (problemas.length > 0) {
  console.log(`\n${problemas.length} problema(s) de política de PR.`);
  process.exit(1);
}

console.log('Política de PR atendida.');
