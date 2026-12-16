import { decidirAcao } from './autonomia';
import type { Env } from './env';
import { tokenGithub } from './github-auth';
import { auditar, log } from './observability';
import { type CheckQa, CONCLUSAO_FALHA } from './qa';
import { apiGithub } from './reviewer';

/**
 * Gestor de Entrega da fábrica.
 *
 * Executa a política de merge: com `risk:low`/`risk:medium` e checks verdes,
 * habilita o auto-merge nativo do GitHub (squash), que mergeia quando os
 * checks obrigatórios do ruleset passarem. `risk:high`, check vermelho,
 * revisão pendente, conflito ou `hold` escalam para humano com motivo.
 * Nunca usa `--admin` nem força nada.
 */

const API_GITHUB = 'https://api.github.com';
const API_GRAPHQL = 'https://api.github.com/graphql';
const MARCADOR = '<!-- fabrica-margem:entrega -->';
const RISCOS = ['risk:low', 'risk:medium', 'risk:high'];

const HABILITAR_AUTO_MERGE = `
mutation HabilitarAutoMerge($id: ID!) {
  enablePullRequestAutoMerge(input: { pullRequestId: $id, mergeMethod: SQUASH }) {
    pullRequest { number autoMergeRequest { enabledAt } }
  }
}`;

const DESABILITAR_AUTO_MERGE = `
mutation DesabilitarAutoMerge($id: ID!) {
  disablePullRequestAutoMerge(input: { pullRequestId: $id }) {
    pullRequest { number }
  }
}`;

export type DecisaoEntrega =
  | 'auto_merge_habilitado'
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
  node_id?: string;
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

async function graphql<T>(
  token: string,
  query: string,
  variables: Record<string, unknown>,
): Promise<T> {
  const resposta = await fetch(API_GRAPHQL, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      accept: 'application/vnd.github+json',
      'content-type': 'application/json',
      'user-agent': 'canal-margem-fabrica',
    },
    body: JSON.stringify({ query, variables }),
  });
  const corpo = (await resposta.json().catch(() => ({}))) as {
    data?: T;
    errors?: Array<{ message?: string }>;
  };
  if (!resposta.ok || corpo.errors?.length) {
    throw new Error(
      `graphql ${resposta.status}: ${corpo.errors?.map((erro) => erro.message).join('; ') ?? 'sem detalhe'}`,
    );
  }
  return corpo.data as T;
}

async function habilitarAutoMerge(token: string, nodeId: string): Promise<void> {
  await graphql(token, HABILITAR_AUTO_MERGE, { id: nodeId });
}

async function desabilitarAutoMerge(
  token: string,
  nodeId: string,
): Promise<{ ok: boolean; erro?: string }> {
  try {
    await graphql(token, DESABILITAR_AUTO_MERGE, { id: nodeId });
    return { ok: true };
  } catch (erro) {
    const mensagem = erro instanceof Error ? erro.message : String(erro);
    // Já não habilitado não é erro: a operação é idempotente.
    if (/not (?:in|enabled)|no auto[- ]merge|already disabled/i.test(mensagem)) {
      return { ok: true };
    }
    return { ok: false, erro: mensagem };
  }
}

/** Cancela o auto-merge de um PR (chamado quando chega push novo no branch). */
export async function cancelarAutoMerge(
  env: Env,
  nodeId: string,
): Promise<{ ok: boolean; erro?: string }> {
  const token = await tokenGithub(env);
  if (!token) return { ok: false, erro: 'sem token do GitHub' };
  return desabilitarAutoMerge(token, nodeId);
}

/** Marca o PR com `hold` para que a Entrega cancele o auto-merge e espere humano. */
export async function marcarHold(
  env: Env,
  repo: string,
  pullRequest: number,
): Promise<{ ok: boolean; erro?: string }> {
  const token = await tokenGithub(env);
  if (!token) return { ok: false, erro: 'sem token do GitHub' };

  const resposta = await fetch(`${API_GITHUB}/repos/${repo}/issues/${pullRequest}/labels`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      accept: 'application/vnd.github+json',
      'content-type': 'application/json',
      'user-agent': 'canal-margem-fabrica',
    },
    body: JSON.stringify({ labels: ['hold'] }),
  });
  return resposta.ok ? { ok: true } : { ok: false, erro: `label hold: ${resposta.status}` };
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

  /**
   * Encerra sem habilitar: cancela qualquer auto-merge ativo e falha fechado
   * se o cancelamento não puder ser confirmado.
   */
  const encerrar = async (decisao: DecisaoEntrega, motivo: string): Promise<ResultadoEntrega> => {
    if (!pr.node_id) return { decisao, motivo, risco, checks };
    const cancelamento = await desabilitarAutoMerge(token, pr.node_id);
    if (!cancelamento.ok) {
      return {
        decisao: 'bloqueado',
        motivo: `${motivo}; falha ao cancelar auto-merge: ${cancelamento.erro}`,
        risco,
        checks,
      };
    }
    return { decisao, motivo, risco, checks };
  };

  if (labels.includes('hold')) {
    return encerrar('aguardar_humano', 'hold ativo');
  }

  const pendentes = checks.filter((check) => check.status !== 'completed');
  if (pendentes.length > 0) {
    return encerrar('aguardar_ci', `${pendentes.length} check(s) pendente(s)`);
  }

  const falhas = checks.filter(
    (check) => check.conclusion && CONCLUSAO_FALHA.has(check.conclusion),
  );
  if (falhas.length > 0) {
    return encerrar(
      'aguardar_humano',
      `check(s) falharam: ${falhas.map((check) => check.name).join(', ')}`,
    );
  }

  // Revisões são obrigatórias: sem os checks, ou com qualquer um não aprovado,
  // o merge automático não acontece.
  for (const nome of ['agent/review', 'agent/editorial']) {
    const check = checks.find((item) => item.name === nome);
    if (!check) {
      return encerrar('aguardar_humano', `revisão ausente: ${nome}`);
    }
    if (check.conclusion !== 'success') {
      return encerrar('aguardar_humano', `${nome}: ${check.conclusion ?? 'pendente'}`);
    }
  }

  if (ambiguo) {
    await comentar(
      token,
      entrada.repo,
      entrada.pullRequest,
      `${MARCADOR}\n## Entrega da fábrica\n\nMais de uma label \`risk:*\`; o merge precisa de humano.`,
    );
    return encerrar('aguardar_humano', 'labels de risco conflitantes');
  }

  if (!risco) {
    await comentar(
      token,
      entrada.repo,
      entrada.pullRequest,
      `${MARCADOR}\n## Entrega da fábrica\n\nSem label \`risk:*\`; o merge precisa de humano.`,
    );
    return encerrar('aguardar_humano', 'sem label de risco');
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
      return encerrar('aguardar_humano', 'risk:high exige aprovação');
    }
  }

  if (pr.mergeable === false) {
    return encerrar('aguardar_humano', 'PR com conflito');
  }

  if (!pr.node_id) {
    return { decisao: 'bloqueado', motivo: 'PR sem node_id para auto-merge', risco, checks };
  }

  // Fecha a corrida: um push entre a leitura dos checks e o enable poderia
  // habilitar o merge de um SHA ainda não avaliado.
  const atual = await apiGithub<RespostaPr>(
    token,
    `/repos/${entrada.repo}/pulls/${entrada.pullRequest}`,
  );
  if ((atual.head?.sha ?? sha) !== sha) {
    return encerrar('aguardar_ci', 'PR mudou durante a avaliação');
  }

  try {
    await habilitarAutoMerge(token, pr.node_id);
  } catch (erro) {
    const mensagem = erro instanceof Error ? erro.message : String(erro);
    if (/already (?:in auto[- ]merge|enabled)/i.test(mensagem)) {
      // Idempotente: já estava habilitado.
    } else if (/rate limit|graphql 5\d\d|timeout|temporar/i.test(mensagem)) {
      return {
        decisao: 'aguardar_ci',
        motivo: `auto-merge temporariamente indisponível: ${mensagem}`,
        risco,
        checks,
      };
    } else {
      return { decisao: 'bloqueado', motivo: `auto-merge recusado: ${mensagem}`, risco, checks };
    }
  }

  await auditar(env, {
    actor: 'gestor-entrega',
    action: 'entrega.auto_merge',
    target: `${entrada.repo}#${entrada.pullRequest}@${sha}`,
    detail: risco,
  });
  log({ event: 'entrega.auto_merge', pr: entrada.pullRequest, risco });
  return {
    decisao: 'auto_merge_habilitado',
    motivo: 'auto-merge squash habilitado',
    risco,
    checks,
  };
}
