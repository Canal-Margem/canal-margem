import { decidirAcao } from './autonomia';
import type { Env } from './env';
import { tokenGithub } from './github-auth';
import { auditar, log } from './observability';
import { type CheckQa, CONCLUSAO_FALHA } from './qa';
import { apiGithub } from './reviewer';

/**
 * Gestor de Entrega da fábrica.
 *
 * Executa a política de merge: só mergeia `risk:low`/`risk:medium` com checks
 * verdes, revisão aprovada e PR mergeável. `risk:high`, check vermelho,
 * revisão pendente ou conflito escalam para humano com motivo. Nunca usa
 * `--admin` nem força nada.
 */

const API_GITHUB = 'https://api.github.com';
const MARCADOR = '<!-- fabrica-margem:entrega -->';
const RISCOS = ['risk:low', 'risk:medium', 'risk:high'];

export type DecisaoEntrega =
  | 'mergeado'
  | 'ja_mergeado'
  | 'aguardar_ci'
  | 'aguardar_humano'
  | 'bloqueado';

export interface EntradaEntrega {
  repo: string;
  pullRequest: number;
  sha: string;
}

export interface ResultadoEntrega {
  decisao: DecisaoEntrega;
  motivo: string;
  risco: string | null;
  checks: CheckQa[];
}

interface RespostaPr {
  state?: string;
  merged?: boolean;
  mergeable?: boolean | null;
  labels?: Array<{ name?: string }>;
  head?: { sha?: string };
}

interface CheckBruto {
  name?: string;
  status?: string;
  conclusion?: string | null;
}

function riscoDoPr(labels: string[]): { risco: string | null; ambiguo: boolean } {
  const presentes = RISCOS.filter((risco) => labels.includes(risco));
  if (presentes.length === 1) return { risco: presentes[0] ?? null, ambiguo: false };
  // Nenhuma label ou mais de uma: conservador, sempre escala.
  return { risco: presentes.length === 0 ? null : 'risk:high', ambiguo: presentes.length > 1 };
}

async function comentar(token: string, repo: string, pullRequest: number, corpo: string) {
  const existentes = await fetch(
    `${API_GITHUB}/repos/${repo}/issues/${pullRequest}/comments?per_page=100`,
    {
      headers: {
        authorization: `Bearer ${token}`,
        accept: 'application/vnd.github+json',
        'user-agent': 'canal-margem-fabrica',
      },
    },
  );
  const comentarios = existentes.ok
    ? ((await existentes.json()) as Array<{ id?: number; body?: string }>)
    : [];
  const anterior = comentarios.find((comentario) => (comentario.body ?? '').includes(MARCADOR));
  const url = anterior?.id
    ? `${API_GITHUB}/repos/${repo}/issues/comments/${anterior.id}`
    : `${API_GITHUB}/repos/${repo}/issues/${pullRequest}/comments`;

  await fetch(url, {
    method: anterior ? 'PATCH' : 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      accept: 'application/vnd.github+json',
      'content-type': 'application/json',
      'user-agent': 'canal-margem-fabrica',
    },
    body: JSON.stringify({ body: corpo }),
  });
}

export async function gerirEntrega(env: Env, entrada: EntradaEntrega): Promise<ResultadoEntrega> {
  const token = await tokenGithub(env);
  if (!token) throw new Error('sem token do GitHub');

  const pr = await apiGithub<RespostaPr>(
    token,
    `/repos/${entrada.repo}/pulls/${entrada.pullRequest}`,
  );
  const labels = (pr.labels ?? []).flatMap((label) => (label.name ? [label.name] : []));
  const { risco, ambiguo } = riscoDoPr(labels);
  const sha = pr.head?.sha ?? entrada.sha;

  let checksBrutos: CheckBruto[];
  try {
    const dados = await apiGithub<{ check_runs?: CheckBruto[] }>(
      token,
      `/repos/${entrada.repo}/commits/${sha}/check-runs?per_page=100`,
    );
    checksBrutos = dados.check_runs ?? [];
  } catch {
    // Sem leitura confiável dos checks, nunca mergeia.
    return {
      decisao: 'aguardar_ci',
      motivo: 'não foi possível ler os checks do GitHub',
      risco,
      checks: [],
    };
  }
  const checks: CheckQa[] = checksBrutos.map((check) => ({
    name: check.name ?? '?',
    status: check.status ?? '?',
    conclusion: check.conclusion ?? null,
  }));

  if (pr.merged) return { decisao: 'ja_mergeado', motivo: 'PR já mergeado', risco, checks };
  if (pr.state !== 'open') {
    return { decisao: 'bloqueado', motivo: `PR ${pr.state ?? 'desconhecido'}`, risco, checks };
  }

  const pendentes = checks.filter((check) => check.status !== 'completed');
  if (pendentes.length > 0) {
    return {
      decisao: 'aguardar_ci',
      motivo: `${pendentes.length} check(s) pendente(s)`,
      risco,
      checks,
    };
  }

  const falhas = checks.filter(
    (check) => check.conclusion && CONCLUSAO_FALHA.has(check.conclusion),
  );
  if (falhas.length > 0) {
    return {
      decisao: 'aguardar_humano',
      motivo: `check(s) falharam: ${falhas.map((check) => check.name).join(', ')}`,
      risco,
      checks,
    };
  }

  // Revisões são obrigatórias: sem os checks, ou com qualquer um não aprovado,
  // o merge automático não acontece.
  for (const nome of ['agent/review', 'agent/editorial']) {
    const check = checks.find((item) => item.name === nome);
    if (!check) {
      return {
        decisao: 'aguardar_humano',
        motivo: `revisão ausente: ${nome}`,
        risco,
        checks,
      };
    }
    if (check.conclusion !== 'success') {
      return {
        decisao: 'aguardar_humano',
        motivo: `${nome}: ${check.conclusion ?? 'pendente'}`,
        risco,
        checks,
      };
    }
  }

  if (ambiguo) {
    await comentar(
      token,
      entrada.repo,
      entrada.pullRequest,
      `${MARCADOR}\n## Entrega da fábrica\n\nMais de uma label \`risk:*\`; o merge precisa de humano.`,
    );
    return { decisao: 'aguardar_humano', motivo: 'labels de risco conflitantes', risco, checks };
  }

  if (!risco) {
    await comentar(
      token,
      entrada.repo,
      entrada.pullRequest,
      `${MARCADOR}\n## Entrega da fábrica\n\nSem label \`risk:*\`; o merge precisa de humano.`,
    );
    return { decisao: 'aguardar_humano', motivo: 'sem label de risco', risco, checks };
  }
  if (risco === 'risk:high') {
    const decisao = await decidirAcao(env, 'merge_high');
    if (decisao !== 'executar') {
      await comentar(
        token,
        entrada.repo,
        entrada.pullRequest,
        `${MARCADOR}\n## Entrega da fábrica\n\n\`risk:high\`: o merge segue a política vigente e precisa de aprovação humana.`,
      );
      return { decisao: 'aguardar_humano', motivo: 'risk:high exige aprovação', risco, checks };
    }
  }

  if (pr.mergeable === false) {
    return { decisao: 'aguardar_humano', motivo: 'PR com conflito', risco, checks };
  }

  const resposta = await fetch(
    `${API_GITHUB}/repos/${entrada.repo}/pulls/${entrada.pullRequest}/merge`,
    {
      method: 'PUT',
      headers: {
        authorization: `Bearer ${token}`,
        accept: 'application/vnd.github+json',
        'content-type': 'application/json',
        'user-agent': 'canal-margem-fabrica',
      },
      body: JSON.stringify({ merge_method: 'squash', sha }),
    },
  );
  const corpo = (await resposta.json().catch(() => ({}))) as { message?: string; merged?: boolean };

  if (resposta.ok && corpo.merged) {
    await auditar(env, {
      actor: 'gestor-entrega',
      action: 'entrega.mergeada',
      target: `${entrada.repo}#${entrada.pullRequest}@${sha}`,
      detail: risco,
    });
    log({ event: 'entrega.mergeada', pr: entrada.pullRequest, risco });
    return { decisao: 'mergeado', motivo: 'merge squash executado', risco, checks };
  }

  return {
    decisao: resposta.status === 405 || resposta.status === 409 ? 'aguardar_ci' : 'bloqueado',
    motivo: `merge recusado (${resposta.status}): ${corpo.message ?? 'sem detalhe'}`,
    risco,
    checks,
  };
}
