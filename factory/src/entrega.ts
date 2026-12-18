import { CONTROLE_EDITORIAL, lerControle } from './controls';
import type { Env } from './env';
import { tokenGithub } from './github-auth';
import { auditar, log } from './observability';
import { type CheckQa, CONCLUSAO_FALHA } from './qa';
import { contarReverts24h } from './revert';
import { apiGithub } from './reviewer';
import { moduloDoCaminho, riscoEfetivo } from './risco';

/**
 * Gestor de Entrega da fábrica.
 *
 * Executa a política de merge: auto-merge squash quando o gate e os checks
 * obrigatórios passarem; o resto escala para humano com motivo. Nunca usa `--admin`.
 */

const API_GITHUB = 'https://api.github.com';
const API_GRAPHQL = 'https://api.github.com/graphql';
const MARCADOR = '<!-- fabrica-margem:entrega -->';
const CHECK_ENTREGA = 'agent/delivery';

function mensagemErro(erro: unknown): string {
  return erro instanceof Error ? erro.message : String(erro);
}

const HABILITAR_AUTO_MERGE = `
mutation HabilitarAutoMerge($id: ID!, $head: GitObjectID!) {
  enablePullRequestAutoMerge(input: { pullRequestId: $id, mergeMethod: SQUASH, expectedHeadOid: $head }) {
    pullRequest { number headRefOid autoMergeRequest { enabledAt } }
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
  node_id?: string;
  state?: string;
  merged?: boolean;
  mergeable?: boolean | null;
  mergeable_state?: string;
  labels?: Array<{ name?: string }>;
  head?: { sha?: string; ref?: string };
  auto_merge?: { merge_method?: string } | null;
  body?: string | null;
}

/** Falha transitória do GraphQL/REST: vale reagendar em vez de bloquear. */
const ERRO_TRANSITORIO =
  /rate limit|\b429\b|\b5\d\d\b|timeout|timed out|temporar|fetch failed|econnreset|econnrefused|etimedout|enotfound|network|socket hang up/i;

interface CheckBruto {
  name?: string;
  status?: string;
  conclusion?: string | null;
}

function riscoDoPr(
  arquivos: string[],
  labels: string[],
): { risco: string | null; ambiguo: boolean } {
  const { risco, ambiguo } = riscoEfetivo(arquivos, labels);
  return { risco: risco ? `risk:${risco}` : null, ambiguo };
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

async function habilitarAutoMerge(token: string, nodeId: string, headSha: string): Promise<void> {
  const dados = await graphql<{
    enablePullRequestAutoMerge?: {
      pullRequest?: {
        headRefOid?: string;
        autoMergeRequest?: { enabledAt?: string | null } | null;
      };
    };
  }>(token, HABILITAR_AUTO_MERGE, { id: nodeId, head: headSha });
  const pr = dados.enablePullRequestAutoMerge?.pullRequest;
  if (!pr?.autoMergeRequest?.enabledAt || pr.headRefOid !== headSha) {
    throw new Error('auto-merge não confirmado para o SHA avaliado');
  }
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
  esperado?: { repo: string; pullRequest: number; sha: string },
): Promise<{ ok: boolean; erro?: string }> {
  const token = await tokenGithub(env);
  if (!token) return { ok: false, erro: 'sem token do GitHub' };
  if (esperado) {
    try {
      const pr = await apiGithub<RespostaPr>(
        token,
        `/repos/${esperado.repo}/pulls/${esperado.pullRequest}`,
      );
      if (!pr.head?.sha) return { ok: false, erro: 'head do PR ausente' };
      if (pr.head.sha !== esperado.sha) return { ok: true };
    } catch (erro) {
      return { ok: false, erro: `falha ao reler PR: ${mensagemErro(erro)}` };
    }
  }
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

  try {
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
  } catch (erro) {
    return { ok: false, erro: erro instanceof Error ? erro.message : String(erro) };
  }
}

async function publicarGate(
  token: string,
  repo: string,
  sha: string,
  conclusao: 'success' | 'failure',
  resumo: string,
): Promise<void> {
  const cabecalhos = {
    authorization: `Bearer ${token}`,
    accept: 'application/vnd.github+json',
    'content-type': 'application/json',
    'user-agent': 'canal-margem-fabrica',
  };

  const consulta = await fetch(
    `${API_GITHUB}/repos/${repo}/commits/${sha}/check-runs?check_name=${CHECK_ENTREGA}&per_page=100`,
    { headers: cabecalhos },
  );
  if (!consulta.ok) throw new Error(`consulta check ${CHECK_ENTREGA}: ${consulta.status}`);
  const dados = (await consulta.json()) as {
    check_runs?: Array<{ id?: number; name?: string }>;
  };
  const existente = (dados.check_runs ?? []).find((check) => check.name === CHECK_ENTREGA);

  const saida = {
    title: conclusao === 'success' ? 'Entrega aprovada' : 'Entrega bloqueada',
    summary: resumo.slice(0, 60_000),
  };
  const resposta = await fetch(
    existente?.id
      ? `${API_GITHUB}/repos/${repo}/check-runs/${existente.id}`
      : `${API_GITHUB}/repos/${repo}/check-runs`,
    {
      method: existente?.id ? 'PATCH' : 'POST',
      headers: cabecalhos,
      body: JSON.stringify({
        ...(existente?.id ? { name: CHECK_ENTREGA } : { name: CHECK_ENTREGA, head_sha: sha }),
        status: 'completed',
        conclusion: conclusao,
        output: saida,
      }),
    },
  );
  if (!resposta.ok) throw new Error(`check ${CHECK_ENTREGA}: ${resposta.status}`);
}

/** Conclusão atual do gate no SHA, ou null se ausente; erro propaga para retry. */
async function gateConclusao(
  token: string,
  repo: string,
  sha: string,
): Promise<'success' | 'failure' | null> {
  const dados = await apiGithub<{
    check_runs?: Array<{ name?: string; conclusion?: string | null }>;
  }>(token, `/repos/${repo}/commits/${sha}/check-runs?check_name=${CHECK_ENTREGA}&per_page=100`);
  const atual = (dados.check_runs ?? []).find((check) => check.name === CHECK_ENTREGA);
  return atual?.conclusion === 'success' || atual?.conclusion === 'failure'
    ? atual.conclusion
    : null;
}

/** Invalida a Entrega de um PR: cancela auto-merge e reprova o gate do SHA. */
export async function invalidarAutoMerge(
  env: Env,
  entrada: { repo: string; nodeId: string; sha: string; motivo: string },
): Promise<{ ok: boolean; erro?: string }> {
  const token = await tokenGithub(env);
  if (!token) return { ok: false, erro: 'sem token do GitHub' };

  const problemas: string[] = [];
  const cancelamento = await desabilitarAutoMerge(token, entrada.nodeId);
  if (!cancelamento.ok) problemas.push(`falha ao cancelar auto-merge: ${cancelamento.erro}`);

  try {
    await publicarGate(token, entrada.repo, entrada.sha, 'failure', entrada.motivo);
  } catch (erro) {
    problemas.push(
      `falha ao publicar gate: ${erro instanceof Error ? erro.message : String(erro)}`,
    );
  }

  return problemas.length > 0 ? { ok: false, erro: problemas.join('; ') } : { ok: true };
}

/**
 * Retenta a invalidação de um PR ainda com `hold` no SHA avaliado, sem
 * executar a etapa de entrega nem depender da fila de estágios.
 */
export async function invalidarAutoMergeSeHold(
  env: Env,
  entrada: { repo: string; pullRequest: number; sha: string; motivo: string },
): Promise<{ ok: boolean; erro?: string }> {
  const token = await tokenGithub(env);
  if (!token) return { ok: false, erro: 'sem token do GitHub' };

  try {
    const pr = await apiGithub<RespostaPr>(
      token,
      `/repos/${entrada.repo}/pulls/${entrada.pullRequest}`,
    );
    if (pr.state === 'closed' || pr.merged) return { ok: true };
    if (!pr.head?.sha) return { ok: false, erro: 'head do PR ausente' };
    const labels = (pr.labels ?? []).flatMap((label) => (label.name ? [label.name] : []));
    if (!labels.includes('hold')) return { ok: true };
    if (!pr.node_id) return { ok: false, erro: 'node_id do PR ausente' };
    return await invalidarAutoMerge(env, {
      repo: entrada.repo,
      nodeId: pr.node_id,
      sha: pr.head.sha,
      motivo: entrada.motivo,
    });
  } catch (erro) {
    return { ok: false, erro: mensagemErro(erro) };
  }
}

const FILAS_ENTREGA = new Map<string, Promise<unknown>>();

/** Serializa entregas concorrentes do mesmo PR/SHA no isolate do Worker. */
async function comFilaEntrega<T>(chave: string, tarefa: () => Promise<T>): Promise<T> {
  const anterior = FILAS_ENTREGA.get(chave) ?? Promise.resolve();
  const atual = anterior.catch(() => undefined).then(tarefa);
  FILAS_ENTREGA.set(chave, atual);
  try {
    return await atual;
  } finally {
    if (FILAS_ENTREGA.get(chave) === atual) FILAS_ENTREGA.delete(chave);
  }
}

export async function gerirEntrega(env: Env, entrada: EntradaEntrega): Promise<ResultadoEntrega> {
  return comFilaEntrega(`${entrada.repo}#${entrada.pullRequest}@${entrada.sha}`, () =>
    gerirEntregaInterna(env, entrada),
  );
}

async function gerirEntregaInterna(env: Env, entrada: EntradaEntrega): Promise<ResultadoEntrega> {
  const token = await tokenGithub(env);
  if (!token) throw new Error('sem token do GitHub');
  const autoMerge = (await lerControle(env, 'auto_merge_nativo')) === 'on';

  const pr = await apiGithub<RespostaPr>(
    token,
    `/repos/${entrada.repo}/pulls/${entrada.pullRequest}`,
  );
  const labels = (pr.labels ?? []).flatMap((label) => (label.name ? [label.name] : []));
  const sha = pr.head?.sha ?? entrada.sha;

  let arquivosPr: string[];
  try {
    arquivosPr = [];
    let paginasCompletas = false;
    for (let pagina = 1; pagina <= 20; pagina += 1) {
      const lote = await apiGithub<Array<{ filename?: string }>>(
        token,
        `/repos/${entrada.repo}/pulls/${entrada.pullRequest}/files?per_page=100&page=${pagina}`,
      );
      arquivosPr.push(
        ...lote.map((arquivo) => arquivo.filename).filter((nome): nome is string => Boolean(nome)),
      );
      if (lote.length < 100) {
        paginasCompletas = true;
        break;
      }
    }
    if (!paginasCompletas) throw new Error('PR com mais de 2000 arquivos');
  } catch {
    return {
      decisao: 'aguardar_ci',
      motivo: 'não foi possível ler os arquivos do PR',
      risco: null,
      checks: [],
    };
  }
  const classificacao = riscoDoPr(arquivosPr, labels);
  const { ambiguo } = classificacao;
  let { risco } = classificacao;

  // Freio dinâmico: 2+ reverts em 24h no mesmo módulo elevam o módulo a risco alto.
  if (risco !== 'risk:high') {
    const modulos = new Set(arquivosPr.map(moduloDoCaminho));
    for (const modulo of modulos) {
      try {
        if ((await contarReverts24h(env, entrada.repo, modulo)) >= 2) {
          risco = 'risk:high';
          log({ event: 'entrega.freio_dinamico', repo: entrada.repo, modulo });
          break;
        }
      } catch {
        // Controle de segurança falha fechado: sem histórico de reverts, não mergeia.
        log({ event: 'entrega.freio_indisponivel', level: 'warn', repo: entrada.repo, modulo });
        return {
          decisao: 'aguardar_ci',
          motivo: 'não foi possível ler o freio dinâmico de reverts',
          risco,
          checks: [],
        };
      }
    }
  }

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
  const checks: CheckQa[] = checksBrutos
    .filter((check) => check.name !== CHECK_ENTREGA)
    .map((check) => ({
      name: check.name ?? '?',
      status: check.status ?? '?',
      conclusion: check.conclusion ?? null,
    }));

  if (pr.merged) return { decisao: 'ja_mergeado', motivo: 'PR já mergeado', risco, checks };
  if (pr.state !== 'open') {
    return { decisao: 'bloqueado', motivo: `PR ${pr.state ?? 'desconhecido'}`, risco, checks };
  }
  let falhaGateInicial: string | null = null;
  try {
    await gateConclusao(token, entrada.repo, sha);
  } catch (erro) {
    falhaGateInicial = mensagemErro(erro);
  }

  const lerPr = async (): Promise<{ ok: true; pr: RespostaPr } | { ok: false; erro: string }> => {
    try {
      return {
        ok: true,
        pr: await apiGithub<RespostaPr>(
          token,
          `/repos/${entrada.repo}/pulls/${entrada.pullRequest}`,
        ),
      };
    } catch (erro) {
      return { ok: false, erro: mensagemErro(erro) };
    }
  };
  const temHold = (pr: RespostaPr): boolean =>
    (pr.labels ?? []).some((label) => label.name === 'hold');

  const encerrar = async (decisao: DecisaoEntrega, motivo: string): Promise<ResultadoEntrega> => {
    const problemas: string[] = [];
    if (falhaGateInicial) problemas.push(`falha ao ler gate inicial: ${falhaGateInicial}`);

    if (pr.node_id) {
      let cabeCancelar = true;
      const leitura = await lerPr();
      if (leitura.ok) {
        cabeCancelar = !leitura.pr.head?.sha || leitura.pr.head.sha === sha;
      } else {
        problemas.push(`falha ao reler o PR antes de cancelar auto-merge: ${leitura.erro}`);
      }
      if (cabeCancelar) {
        const cancelamento = await desabilitarAutoMerge(token, pr.node_id);
        if (!cancelamento.ok) problemas.push(`falha ao cancelar auto-merge: ${cancelamento.erro}`);
      }
    }

    try {
      await publicarGate(token, entrada.repo, sha, 'failure', motivo);
    } catch (erro) {
      problemas.push(`falha ao publicar gate: ${mensagemErro(erro)}`);
    }

    if (problemas.length > 0) {
      return {
        decisao: 'aguardar_ci',
        motivo: `${motivo}; ${problemas.join('; ')}`,
        risco,
        checks,
      };
    }
    return { decisao, motivo, risco, checks };
  };

  const publicarFalhaGate = async (
    motivo: string,
    decisao: DecisaoEntrega,
  ): Promise<ResultadoEntrega> => {
    try {
      await publicarGate(token, entrada.repo, sha, 'failure', motivo);
      return { decisao, motivo, risco, checks };
    } catch (erro) {
      return {
        decisao: 'aguardar_ci',
        motivo: `${motivo}; falha ao publicar gate failure: ${mensagemErro(erro)}`,
        risco,
        checks,
      };
    }
  };

  if (labels.includes('hold')) {
    return encerrar('aguardar_humano', 'hold ativo');
  }

  if (typeof pr.body === 'string' && /-\s*\[ \]\s*\*\*SIM:\*\*/i.test(pr.body)) {
    return encerrar('aguardar_humano', 'checklist binário ainda tem item pendente');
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
  // o merge automático não acontece. O editorial só é exigido quando ligado.
  const exigeEditorial = (await lerControle(env, CONTROLE_EDITORIAL)) === 'on';
  for (const nome of ['agent/review', ...(exigeEditorial ? ['agent/editorial'] : [])]) {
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
      `${MARCADOR}\n## Entrega da fábrica\n\nSem risco classificável; o merge precisa de humano.`,
    );
    return encerrar('aguardar_humano', 'sem risco classificável');
  }

  if (pr.mergeable === false) {
    return encerrar('aguardar_humano', 'PR com conflito');
  }
  if (pr.mergeable_state === 'behind') {
    await comentar(
      token,
      entrada.repo,
      entrada.pullRequest,
      `${MARCADOR}\n## Entrega da fábrica\n\nO PR está atrás da \`main\` e o ruleset exige checks estritos; atualize a branch antes do merge.`,
    );
    return encerrar('aguardar_humano', 'PR atrás da main (strict required checks)');
  }

  if (!autoMerge) {
    const antes = await lerPr();
    if (!antes.ok) {
      const transitorio = ERRO_TRANSITORIO.test(antes.erro);
      return publicarFalhaGate(
        `falha ao reler o PR antes do gate: ${antes.erro}`,
        transitorio ? 'aguardar_ci' : 'bloqueado',
      );
    }
    if (!antes.pr.head?.sha || antes.pr.head.sha !== sha) {
      return encerrar('aguardar_ci', 'PR mudou (ou SHA do head ausente) antes do gate');
    }
    if (temHold(antes.pr)) return encerrar('aguardar_humano', 'hold ativo');

    try {
      await publicarGate(
        token,
        entrada.repo,
        sha,
        'success',
        `Política de risco aprovada (${risco}).`,
      );
    } catch (erro) {
      const mensagem = mensagemErro(erro);
      return {
        decisao: ERRO_TRANSITORIO.test(mensagem) ? 'aguardar_ci' : 'bloqueado',
        motivo: `falha ao publicar gate: ${mensagem}`,
        risco,
        checks,
      };
    }

    const aposGate = await lerPr();
    if (!aposGate.ok) {
      const transitorio = ERRO_TRANSITORIO.test(aposGate.erro);
      return publicarFalhaGate(
        `falha ao revalidar o PR após publicar o gate: ${aposGate.erro}`,
        transitorio ? 'aguardar_ci' : 'bloqueado',
      );
    }
    if (!aposGate.pr.head?.sha || aposGate.pr.head.sha !== sha) {
      return encerrar('aguardar_ci', 'PR mudou (ou SHA do head ausente) após o gate');
    }
    if (temHold(aposGate.pr)) return encerrar('aguardar_humano', 'hold apareceu após o gate');

    let resposta: Response;
    try {
      resposta = await fetch(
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
    } catch (erro) {
      const motivo = `merge temporariamente indisponível: ${mensagemErro(erro)}`;
      return publicarFalhaGate(motivo, 'aguardar_ci');
    }
    const corpo = (await resposta.json().catch(() => ({}))) as {
      message?: string;
      merged?: boolean;
    };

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

    const motivo = `merge recusado (${resposta.status}): ${corpo.message ?? 'sem detalhe'}`;
    return publicarFalhaGate(
      motivo,
      resposta.status === 405 || resposta.status === 409 ? 'aguardar_ci' : 'bloqueado',
    );
  }

  if (!pr.node_id) {
    return encerrar('bloqueado', 'PR sem node_id para auto-merge');
  }
  const nodeId = pr.node_id;

  const falharComCancelamento = async (
    motivo: string,
    transitorio: boolean,
  ): Promise<ResultadoEntrega> => {
    const problemas: string[] = [];
    let cabeCancelar = true;
    const leitura = await lerPr();
    if (leitura.ok) {
      cabeCancelar = !leitura.pr.head?.sha || leitura.pr.head.sha === sha;
    } else {
      problemas.push(`falha ao reler o PR antes de cancelar auto-merge: ${leitura.erro}`);
    }
    if (cabeCancelar) {
      const cancelamento = await desabilitarAutoMerge(token, nodeId);
      if (!cancelamento.ok) problemas.push(`falha ao cancelar auto-merge: ${cancelamento.erro}`);
    }

    try {
      await publicarGate(token, entrada.repo, sha, 'failure', motivo);
    } catch (falhaGate) {
      problemas.push(`falha ao publicar gate: ${mensagemErro(falhaGate)}`);
    }

    return {
      decisao: transitorio || problemas.length > 0 ? 'aguardar_ci' : 'bloqueado',
      motivo: problemas.length > 0 ? `${motivo}; ${problemas.join('; ')}` : motivo,
      risco,
      checks,
    };
  };

  const atual = await lerPr();
  if (!atual.ok) return encerrar('aguardar_ci', `falha ao reler o PR: ${atual.erro}`);
  if (!atual.pr.head?.sha || atual.pr.head.sha !== sha) {
    return encerrar('aguardar_ci', 'PR mudou (ou SHA do head ausente) durante a avaliação');
  }
  if (temHold(atual.pr)) return encerrar('aguardar_humano', 'hold ativo');

  if (atual.pr.auto_merge) {
    const cancelamento = await desabilitarAutoMerge(token, nodeId);
    if (!cancelamento.ok) {
      return encerrar('bloqueado', `falha ao cancelar auto-merge existente: ${cancelamento.erro}`);
    }
  }

  try {
    await publicarGate(
      token,
      entrada.repo,
      sha,
      'success',
      `Política de risco aprovada (${risco}).`,
    );
  } catch (erro) {
    const mensagem = mensagemErro(erro);
    return {
      decisao: ERRO_TRANSITORIO.test(mensagem) ? 'aguardar_ci' : 'bloqueado',
      motivo: `falha ao publicar gate: ${mensagem}`,
      risco,
      checks,
    };
  }

  const depois = await lerPr();
  if (!depois.ok) {
    return falharComCancelamento(
      `falha ao revalidar o PR após publicar o gate: ${depois.erro}`,
      ERRO_TRANSITORIO.test(depois.erro),
    );
  }
  if (!depois.pr.head?.sha || depois.pr.head.sha !== sha) {
    return encerrar('aguardar_ci', 'PR mudou (ou SHA do head ausente) após publicar o gate');
  }
  if (temHold(depois.pr)) {
    return encerrar('aguardar_humano', 'hold apareceu durante a publicação do gate');
  }

  let armado = false;
  for (let tentativa = 0; tentativa < 2 && !armado; tentativa += 1) {
    try {
      await habilitarAutoMerge(token, nodeId, sha);
      armado = true;
    } catch (erro) {
      const mensagem = mensagemErro(erro);
      if (!/already (?:in auto[- ]merge|enabled)/i.test(mensagem)) {
        const transitorio = ERRO_TRANSITORIO.test(mensagem);
        const motivo = transitorio
          ? `auto-merge temporariamente indisponível: ${mensagem}`
          : `auto-merge recusado: ${mensagem}`;
        return falharComCancelamento(motivo, transitorio);
      }

      const leituraEstado = await lerPr();
      if (!leituraEstado.ok) {
        return falharComCancelamento(
          `falha ao reler o PR após auto-merge já armado: ${leituraEstado.erro}`,
          ERRO_TRANSITORIO.test(leituraEstado.erro),
        );
      }
      if (!leituraEstado.pr.head?.sha || leituraEstado.pr.head.sha !== sha) {
        return encerrar(
          'aguardar_ci',
          'PR mudou (ou SHA do head ausente) após auto-merge já armado',
        );
      }
      if (leituraEstado.pr.auto_merge?.merge_method === 'squash') {
        armado = true;
        break;
      }

      const metodo = leituraEstado.pr.auto_merge?.merge_method ?? 'desconhecido';
      const cancelamento = await desabilitarAutoMerge(token, nodeId);
      if (!cancelamento.ok) {
        return encerrar(
          'bloqueado',
          `auto-merge armado em ${metodo} e falha ao cancelar: ${cancelamento.erro}`,
        );
      }
      if (tentativa === 1) {
        return encerrar('bloqueado', `auto-merge não confirma SQUASH após rearmar (${metodo})`);
      }
    }
  }
  if (!armado) {
    return encerrar('bloqueado', 'não foi possível confirmar o auto-merge em SQUASH');
  }

  const final = await lerPr();
  if (!final.ok) {
    return falharComCancelamento(
      `falha ao revalidar o PR após habilitar o auto-merge: ${final.erro}`,
      ERRO_TRANSITORIO.test(final.erro),
    );
  }
  if (!final.pr.head?.sha || final.pr.head.sha !== sha) {
    return encerrar('aguardar_ci', 'PR mudou (ou SHA do head ausente) após habilitar o auto-merge');
  }
  if (temHold(final.pr)) {
    return encerrar('aguardar_humano', 'hold adicionado durante a avaliação');
  }
  if (!final.pr.merged && final.pr.auto_merge?.merge_method !== 'squash') {
    return falharComCancelamento('auto-merge não confirmou SQUASH após habilitar', false);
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
