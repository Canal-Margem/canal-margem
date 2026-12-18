/**
 * Valida a política de pull request: título em Conventional Commits, template
 * obrigatório do playbook, checklist binário todo SIM, ausência de atribuição de
 * agente, tamanho dentro do limite e risco mínimo por caminho.
 *
 * Roda na CI a partir do payload do evento e da lista de arquivos alterados, sem rede e
 * sem permissão de escrita.
 */
import { readFileSync } from 'node:fs';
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
const SECOES = [
  '## Resumo Executivo',
  '## Decisão Técnica',
  '## Evidências Empíricas',
  '## Plano de Rollback',
  '## Checklist Binário',
];
const RISCOS = new Set(['risk:low', 'risk:medium', 'risk:high']);
const BOTS_DEPENDENCIA = new Set(['dependabot[bot]', 'renovate[bot]']);
const CHECKLIST_MINIMO = 8;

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

/** Arquivos gerados: suas linhas não medem complexidade de revisão. */
const ARQUIVOS_GERADOS = [
  /(^|\/)(pnpm-lock\.yaml|package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|bun\.lockb?)$/,
  /(^|\/)(Cargo\.lock|poetry\.lock|uv\.lock|composer\.lock|Gemfile\.lock)$/,
];

async function carregarLinhas() {
  const caminho = process.env.PR_STATS_PATH;
  if (!caminho) return null;
  try {
    const conteudo = await readFile(caminho, 'utf8');
    if (!conteudo.trim()) return null;

    let linhas = 0;
    let ignoradas = 0;
    for (const linha of conteudo.split('\n')) {
      const [adicoes, remocoes, arquivo] = linha.split('\t');
      if (!arquivo) continue;
      const total =
        (Number.parseInt(adicoes ?? '', 10) || 0) + (Number.parseInt(remocoes ?? '', 10) || 0);
      if (ARQUIVOS_GERADOS.some((padrao) => padrao.test(arquivo))) ignoradas += total;
      else linhas += total;
    }
    return { linhas, ignoradas };
  } catch {
    return null;
  }
}

/** Lê os itens do checklist binário obrigatório. */
export function lerChecklist(corpo) {
  const linhas = corpo.split('\n');
  const inicio = linhas.findIndex((linha) => /^##\s+Checklist Binário/i.test(linha.trim()));
  if (inicio < 0) return [];
  const itens = [];
  for (const linha of linhas.slice(inicio + 1)) {
    if (/^##\s+/.test(linha.trim())) break;
    const encontrado = linha.match(/^\s*-\s*\[( |x|X)\]\s*(.*)$/);
    if (encontrado) {
      itens.push({ marcado: encontrado[1].toLowerCase() === 'x', texto: encontrado[2].trim() });
    }
  }
  return itens;
}

/** Textos canônicos dos 8 itens do template versionado do repositório. */
export function itensDoTemplate() {
  const template = readFileSync(
    new URL('../.github/pull_request_template.md', import.meta.url),
    'utf8',
  );
  return lerChecklist(template).map((item) => item.texto);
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
const botDependencia = BOTS_DEPENDENCIA.has(autor);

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
const estatisticas = await carregarLinhas();

if (!arquivos) {
  console.log('Sem lista de arquivos; risco por caminho não validado.');
}

if (botDependencia) {
  console.log(`Autor ${autor} é bot de dependências; template e tamanho não são exigidos.`);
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

  const checklist = lerChecklist(corpo);
  const esperados = itensDoTemplate();
  const minimoItens = Math.max(CHECKLIST_MINIMO, esperados.length);
  if (checklist.length < minimoItens) {
    erro(
      `Checklist binário com ${checklist.length} item(ns); o template exige pelo menos ${minimoItens}.`,
    );
  } else {
    const abertos = checklist.filter((item) => !item.marcado);
    if (abertos.length > 0) {
      erro(`Checklist binário tem ${abertos.length} item(ns) não marcado(s) como SIM.`);
    }
    const semSim = checklist.filter((item) => !/^\*\*SIM:\*\*/i.test(item.texto));
    if (semSim.length > 0) {
      erro('Cada item do checklist binário precisa começar com "**SIM:**".');
    }
    const textos = new Set(checklist.map((item) => item.texto));
    const faltantes = esperados.filter((texto) => !textos.has(texto));
    if (faltantes.length > 0) {
      erro(
        `Checklist binário diverge do template: faltam ${faltantes.length} item(ns) canônico(s).`,
      );
    }
    const esperadoSet = new Set(esperados);
    const inesperados = checklist.filter((item) => !esperadoSet.has(item.texto));
    if (inesperados.length > 0) {
      erro(`Checklist binário contém ${inesperados.length} item(ns) fora do template.`);
    }
  }

  const arquivosAlterados = pr.changed_files ?? 0;
  const linhas = estatisticas?.linhas ?? (pr.additions ?? 0) + (pr.deletions ?? 0);
  if (estatisticas && estatisticas.ignoradas > 0) {
    console.log(
      `${estatisticas.ignoradas} linha(s) de arquivo gerado (lockfile) não contam no limite de tamanho.`,
    );
  }

  if (arquivosAlterados > LIMITE_ARQUIVOS) {
    erro(`${arquivosAlterados} arquivos alterados; o limite é ${LIMITE_ARQUIVOS}. Divida o PR.`);
  }
  if (linhas > LIMITE_LINHAS) {
    erro(`${linhas} linhas alteradas; o limite é ${LIMITE_LINHAS}. Divida o PR.`);
  }
  if (arquivosAlterados > RISCO_ALTO_ARQUIVOS || linhas > RISCO_ALTO_LINHAS) {
    if (!riscos.includes('risk:high')) {
      erro(
        `Diff grande (${arquivosAlterados} arquivos, ${linhas} linhas): exige a label risk:high.`,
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
