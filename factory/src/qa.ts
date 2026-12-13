import type { Env } from './env';
import { tokenGithub } from './github-auth';

/**
 * Verificador de Qualidade da fábrica.
 *
 * Lê o CI real do PR (checks do SHA atual) e decide se a entrega pode seguir,
 * se precisa de uma rodada de correção ou se ainda há check pendente. A
 * cobertura é lida do artefato `test-results` do run do CI e entra no resultado
 * e no prompt de correção; o modelo não opina aqui.
 */

const API_GITHUB = 'https://api.github.com';
const LIMITE_RESUMO = 600;
const LIMITE_ARTEFATO = 20 * 1024 * 1024;
const LIMITE_COBERTURA = 2 * 1024 * 1024;
const CHECKS_IGNORADOS = new Set(['agent/review', 'agent/qa']);
export const CONCLUSAO_FALHA = new Set([
  'failure',
  'timed_out',
  'cancelled',
  'action_required',
  'startup_failure',
]);

export type StatusQa = 'aprovado' | 'corrigir' | 'pendente';

export interface EntradaQa {
  repo: string;
  pullRequest: number;
}

export interface CheckQa {
  name: string;
  status: string;
  conclusion: string | null;
}

export interface ResultadoQa {
  status: StatusQa;
  sha: string;
  resumo: string;
  bloqueios: string[];
  checks: CheckQa[];
  cobertura: Cobertura | null;
}

export interface Cobertura {
  linhas: number;
  statements: number;
  branches: number;
  functions: number;
}

interface CheckBruto {
  name?: string;
  status?: string;
  conclusion?: string | null;
  output?: { title?: string | null; summary?: string | null };
}

async function api<T>(token: string, caminho: string): Promise<T> {
  const resposta = await fetch(`${API_GITHUB}${caminho}`, {
    headers: {
      authorization: `Bearer ${token}`,
      accept: 'application/vnd.github+json',
      'user-agent': 'canal-margem-fabrica',
    },
  });
  if (!resposta.ok) throw new Error(`github ${caminho}: ${resposta.status}`);
  return (await resposta.json()) as T;
}

/** Lê `total` do `coverage-summary.json` do Vitest. */
export function interpretarCobertura(json: string): Cobertura | null {
  let dados: unknown;
  try {
    dados = JSON.parse(json);
  } catch {
    return null;
  }
  if (typeof dados !== 'object' || dados === null) return null;

  const total = (dados as { total?: Record<string, { pct?: number }> }).total;
  if (!total) return null;
  const linhas = total.lines?.pct;
  const statements = total.statements?.pct;
  const branches = total.branches?.pct;
  const functions = total.functions?.pct;
  if (
    typeof linhas !== 'number' ||
    typeof statements !== 'number' ||
    typeof branches !== 'number' ||
    typeof functions !== 'number'
  ) {
    return null;
  }
  return { linhas, statements, branches, functions };
}

/** Lê um fluxo com teto de bytes, cancelando ao passar do limite. */
async function lerComLimite(
  fluxo: ReadableStream<Uint8Array>,
  limite: number,
): Promise<Uint8Array | null> {
  const leitor = fluxo.getReader();
  const partes: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await leitor.read();
      if (done) break;
      total += value.length;
      if (total > limite) {
        await leitor.cancel();
        return null;
      }
      partes.push(value);
    }
  } catch {
    return null;
  }

  const saida = new Uint8Array(total);
  let deslocamento = 0;
  for (const parte of partes) {
    saida.set(parte, deslocamento);
    deslocamento += parte.length;
  }
  return saida;
}

async function inflar(dados: Uint8Array): Promise<Uint8Array | null> {
  try {
    const fluxo = new Blob([dados]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return await lerComLimite(fluxo, LIMITE_COBERTURA);
  } catch {
    return null;
  }
}

/**
 * Extrai um arquivo de um ZIP lendo o diretório central (métodos stored e
 * deflate). Sem dependência: o runtime fornece o `DecompressionStream`.
 */
export async function extrairDoZip(
  zip: Uint8Array,
  nomeProcurado: string,
): Promise<Uint8Array | null> {
  try {
    return await extrairDoZipInterno(zip, nomeProcurado);
  } catch {
    return null;
  }
}

async function extrairDoZipInterno(
  zip: Uint8Array,
  nomeProcurado: string,
): Promise<Uint8Array | null> {
  const visao = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  let eocd = -1;
  const minimo = Math.max(0, zip.length - 22 - 65535);
  for (let indice = zip.length - 22; indice >= minimo; indice -= 1) {
    if (visao.getUint32(indice, true) === 0x06054b50) {
      eocd = indice;
      break;
    }
  }
  if (eocd < 0) return null;

  const total = visao.getUint16(eocd + 10, true);
  let deslocamento = visao.getUint32(eocd + 16, true);

  for (let entrada = 0; entrada < total; entrada += 1) {
    if (visao.getUint32(deslocamento, true) !== 0x02014b50) return null;
    const metodo = visao.getUint16(deslocamento + 10, true);
    const comprimido = visao.getUint32(deslocamento + 20, true);
    const tamanhoNome = visao.getUint16(deslocamento + 28, true);
    const tamanhoExtra = visao.getUint16(deslocamento + 30, true);
    const tamanhoComentario = visao.getUint16(deslocamento + 32, true);
    const local = visao.getUint32(deslocamento + 42, true);
    const nome = new TextDecoder().decode(
      zip.subarray(deslocamento + 46, deslocamento + 46 + tamanhoNome),
    );

    if (nome === nomeProcurado) {
      const nomeLocal = visao.getUint16(local + 26, true);
      const extraLocal = visao.getUint16(local + 28, true);
      const declarado = visao.getUint32(deslocamento + 24, true);
      if (declarado > LIMITE_COBERTURA || comprimido > LIMITE_ARTEFATO) return null;
      const inicio = local + 30 + nomeLocal + extraLocal;
      const dados = zip.subarray(inicio, inicio + comprimido);
      if (metodo === 0) return dados.length > LIMITE_COBERTURA ? null : dados;
      if (metodo === 8) return inflar(dados);
      return null;
    }

    deslocamento += 46 + tamanhoNome + tamanhoExtra + tamanhoComentario;
  }
  return null;
}

async function baixarArtefato(
  token: string,
  repo: string,
  artefato: number,
): Promise<Uint8Array | null> {
  const resposta = await fetch(`${API_GITHUB}/repos/${repo}/actions/artifacts/${artefato}/zip`, {
    headers: {
      authorization: `Bearer ${token}`,
      accept: 'application/vnd.github+json',
      'user-agent': 'canal-margem-fabrica',
    },
  }).catch(() => null);
  if (!resposta?.ok || !resposta.body) return null;
  return lerComLimite(resposta.body, LIMITE_ARTEFATO);
}

/** Baixa o `coverage-summary.json` do artefato `test-results` do SHA. */
async function lerCobertura(token: string, repo: string, sha: string): Promise<Cobertura | null> {
  const runs = await api<{ workflow_runs?: Array<{ id?: number }> }>(
    token,
    `/repos/${repo}/actions/runs?head_sha=${sha}&per_page=10`,
  ).catch(() => null);

  for (const run of runs?.workflow_runs ?? []) {
    if (!run.id) continue;
    const artefatos = await api<{ artifacts?: Array<{ id?: number; name?: string }> }>(
      token,
      `/repos/${repo}/actions/runs/${run.id}/artifacts`,
    ).catch(() => null);
    const artefato = artefatos?.artifacts?.find((item) => item.name === 'test-results');
    if (!artefato?.id) continue;

    const zip = await baixarArtefato(token, repo, artefato.id);
    if (!zip) continue;
    const arquivo = await extrairDoZip(zip, 'coverage/coverage-summary.json');
    if (!arquivo) continue;
    const cobertura = interpretarCobertura(new TextDecoder().decode(arquivo));
    if (cobertura) return cobertura;
  }
  return null;
}

export interface SituacaoChecks {
  situacao: 'ok' | 'pendente' | 'falha';
  pendentes: CheckQa[];
  falhas: CheckQa[];
}

/** Regra única de classificação dos checks, usada pela QA e pelas evals. */
export function classificarChecks(checks: CheckQa[]): SituacaoChecks {
  const pendentes = checks.filter((check) => check.status !== 'completed');
  if (pendentes.length > 0) return { situacao: 'pendente', pendentes, falhas: [] };

  const falhas = checks.filter(
    (check) => check.conclusion && CONCLUSAO_FALHA.has(check.conclusion),
  );
  return { situacao: falhas.length > 0 ? 'falha' : 'ok', pendentes, falhas };
}

export async function verificarQualidade(env: Env, entrada: EntradaQa): Promise<ResultadoQa> {
  const token = await tokenGithub(env);
  if (!token) throw new Error('sem token do GitHub');

  const pr = await api<{ head?: { sha?: string } }>(
    token,
    `/repos/${entrada.repo}/pulls/${entrada.pullRequest}`,
  );
  const sha = pr.head?.sha;
  if (!sha) throw new Error('PR sem SHA de cabeça');

  const dados = await api<{ check_runs?: CheckBruto[] }>(
    token,
    `/repos/${entrada.repo}/commits/${sha}/check-runs?per_page=100`,
  );
  const brutos = (dados.check_runs ?? []).filter(
    (check) => !CHECKS_IGNORADOS.has(check.name ?? ''),
  );
  const checks: CheckQa[] = brutos.map((check) => ({
    name: check.name ?? '?',
    status: check.status ?? '?',
    conclusion: check.conclusion ?? null,
  }));

  if (brutos.length === 0) {
    return {
      status: 'pendente',
      sha,
      resumo: 'nenhum check reportado ainda',
      bloqueios: [],
      checks,
      cobertura: null,
    };
  }

  const classificacao = classificarChecks(checks);
  if (classificacao.situacao === 'pendente') {
    return {
      status: 'pendente',
      sha,
      resumo: `${classificacao.pendentes.length} check(s) pendente(s)`,
      bloqueios: [],
      checks,
      cobertura: null,
    };
  }

  // Fora do poll de pendente, lê uma vez: alimenta a correção e o relatório final.
  const cobertura = await lerCobertura(token, entrada.repo, sha);

  if (classificacao.situacao === 'falha') {
    const bloqueios = classificacao.falhas.map((check) => {
      const bruto = brutos.find((item) => (item.name ?? '?') === check.name);
      const resumo = (bruto?.output?.summary ?? '').replace(/\s+/g, ' ').trim();
      return `check ${check.name}: ${check.conclusion}${resumo ? ` — ${resumo.slice(0, LIMITE_RESUMO)}` : ''}`;
    });
    if (cobertura) {
      bloqueios.push(
        `cobertura: linhas ${cobertura.linhas}% · statements ${cobertura.statements}% · branches ${cobertura.branches}% · funções ${cobertura.functions}%`,
      );
    }
    return {
      status: 'corrigir',
      sha,
      resumo: `${classificacao.falhas.length} check(s) falharam`,
      bloqueios,
      checks,
      cobertura,
    };
  }

  return {
    status: 'aprovado',
    sha,
    resumo: 'todos os checks passaram',
    bloqueios: [],
    checks,
    cobertura,
  };
}
