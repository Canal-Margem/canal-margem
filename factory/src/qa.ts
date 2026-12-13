import type { Env } from './env';
import { tokenGithub } from './github-auth';

/**
 * Verificador de Qualidade da fábrica.
 *
 * Lê o CI real do PR (checks do SHA atual) e decide se a entrega pode seguir,
 * se precisa de uma rodada de correção ou se ainda há check pendente. A
 * cobertura entra pelo resumo dos checks que falharam; o modelo não opina aqui.
 */

const API_GITHUB = 'https://api.github.com';
const LIMITE_RESUMO = 600;
const CHECKS_IGNORADOS = new Set(['agent/review', 'agent/qa']);
const CONCLUSAO_FALHA = new Set([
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
    };
  }

  const pendentes = brutos.filter((check) => check.status !== 'completed');
  if (pendentes.length > 0) {
    return {
      status: 'pendente',
      sha,
      resumo: `${pendentes.length} check(s) pendente(s)`,
      bloqueios: [],
      checks,
    };
  }

  const falhas = brutos.filter(
    (check) => check.conclusion && CONCLUSAO_FALHA.has(check.conclusion),
  );
  if (falhas.length > 0) {
    return {
      status: 'corrigir',
      sha,
      resumo: `${falhas.length} check(s) falharam`,
      bloqueios: falhas.map((check) => {
        const resumo = (check.output?.summary ?? '').replace(/\s+/g, ' ').trim();
        return `check ${check.name ?? '?'}: ${check.conclusion}${resumo ? ` — ${resumo.slice(0, LIMITE_RESUMO)}` : ''}`;
      }),
      checks,
    };
  }

  return { status: 'aprovado', sha, resumo: 'todos os checks passaram', bloqueios: [], checks };
}
