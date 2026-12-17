import {
  CONTROLE_CURADORIA,
  CONTROLE_IMPLEMENTACAO,
  CONTROLE_PLANEJAMENTO,
  CONTROLE_REVISAO,
  CONTROLE_TRIAGEM,
  lerControle,
} from './controls';
import { cancelarAutoMerge, invalidarAutoMerge, marcarHold } from './entrega';
import type { Env } from './env';
import { tokenGithub } from './github-auth';
import { hexParaBytes, json } from './http';
import { notificarJobEnfileirado } from './notify';
import { log } from './observability';
import { despacharTarefa } from './orchestrator';
import { STATUS_PROJETO, sincronizarCardSeguro } from './projects';
import { apiGithub } from './reviewer';

const ACOES_DE_REVISAO = new Set(['opened', 'reopened', 'synchronize', 'ready_for_review']);
const LABEL_IMPLEMENTAR = 'pronto-para-implementar';
const LABEL_PLANEJAMENTO = 'para-planejamento';
const LABEL_CURADORIA = 'para-curadoria';
const LABELS_DE_PIPELINE = new Set([
  LABEL_IMPLEMENTAR,
  LABEL_PLANEJAMENTO,
  LABEL_CURADORIA,
  'aguardando-humano',
]);

interface PayloadGithub {
  action?: string;
  repository?: { full_name?: string };
  pull_request?: {
    node_id?: string;
    number?: number;
    merged?: boolean;
    head?: { sha?: string; ref?: string };
  };
  issue?: {
    number?: number;
    title?: string;
    body?: string | null;
    updated_at?: string;
    labels?: Array<{ name?: string }>;
    pull_request?: unknown;
  };
  label?: { name?: string };
  check_run?: {
    name?: string;
    conclusion?: string | null;
    head_sha?: string;
    pull_requests?: Array<{ number?: number; head?: { sha?: string; ref?: string } }>;
  };
  review?: { state?: string };
}

/**
 * Valida `X-Hub-Signature-256`, que é o HMAC-SHA256 do corpo com o segredo do webhook.
 */
export async function verificarAssinaturaGithub(
  segredo: string,
  corpo: string,
  cabecalho: string | null,
): Promise<boolean> {
  if (!cabecalho?.startsWith('sha256=')) return false;
  const assinatura = hexParaBytes(cabecalho.slice('sha256='.length));
  if (!assinatura) return false;

  const chave = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(segredo),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify'],
  );

  return crypto.subtle.verify('HMAC', chave, assinatura, new TextEncoder().encode(corpo));
}

export async function tratarWebhookGithub(
  request: Request,
  env: Env,
  ctx?: ExecutionContext,
): Promise<Response> {
  const segredo = env.GITHUB_WEBHOOK_SECRET;
  if (!segredo) return json({ error: 'webhook_nao_configurado' }, 500);

  const corpo = await request.text();
  const valido = await verificarAssinaturaGithub(
    segredo,
    corpo,
    request.headers.get('x-hub-signature-256'),
  );
  if (!valido) return json({ error: 'assinatura_invalida' }, 401);

  const tipo = request.headers.get('x-github-event') ?? 'desconhecido';
  if (tipo === 'ping') return json({ ok: true, tipo });

  const delivery = request.headers.get('x-github-delivery') ?? crypto.randomUUID();
  let payload: PayloadGithub;
  try {
    payload = JSON.parse(corpo) as PayloadGithub;
  } catch {
    return json({ error: 'json_invalido' }, 400);
  }

  const novo = await registrarEvento(env, delivery, tipo, payload);
  if (!novo) return json({ ok: true, duplicado: true });

  try {
    if (tipo === 'issues') return await tratarIssue(env, payload, ctx);
    if (tipo === 'check_run') return await tratarCheckRun(env, payload);
    if (tipo === 'pull_request_review') return await tratarRevisaoPr(env, payload);
    if (tipo !== 'pull_request') return json({ ok: true, ignorado: tipo });

    const numero = payload.pull_request?.number;
    const sha = payload.pull_request?.head?.sha;
    if (!numero || !sha) return json({ error: 'payload_invalido' }, 400);

    const acao = payload.action ?? 'desconhecida';

    if (acao === 'closed') {
      const status = payload.pull_request?.merged
        ? STATUS_PROJETO.concluido
        : STATUS_PROJETO.backlog;
      await sincronizarCardSeguro(
        env,
        {
          repo: payload.repository?.full_name ?? 'desconhecido',
          numero,
          tipo: 'pull_request',
          status,
        },
        'pull_request.closed',
      );
      return json({ ok: true, projeto: status });
    }

    const branchDoPr = payload.pull_request?.head?.ref ?? '';
    const shaDoPr = payload.pull_request?.head?.sha ?? '';

    if (
      (acao === 'labeled' || acao === 'unlabeled') &&
      payload.label?.name === 'hold' &&
      payload.pull_request?.node_id
    ) {
      const repoDoPr = payload.repository?.full_name ?? 'desconhecido';
      const despacharEntrega = () =>
        despacharTarefa(
          env,
          { repo: repoDoPr, pullRequest: numero, sha: shaDoPr, stage: 'deliver' },
          { duravel: true },
        );
      const atual = await lerPrGithub(env, repoDoPr, numero);
      if (!atual?.head?.sha) {
        // Sem estado atual confiável, reavalia pela Entrega em vez de invalidar às cegas.
        await despacharEntrega();
        return json({ ok: true, hold: acao, reavaliacao: true });
      }
      if (shaDoPr && atual.head.sha !== shaDoPr) {
        return json({ ok: true, ignorado: 'hold.head_mudou' });
      }
      const listaAtual = (atual.labels ?? []).flatMap((label) => (label.name ? [label.name] : []));
      if (acao === 'labeled' && !listaAtual.includes('hold')) {
        return json({ ok: true, ignorado: 'hold.label_ja_removida' });
      }
      if (acao === 'unlabeled' && listaAtual.includes('hold')) {
        return json({ ok: true, ignorado: 'hold.label_ainda_presente' });
      }
      if (acao === 'labeled') {
        const invalido = await invalidarAutoMerge(env, {
          repo: repoDoPr,
          nodeId: payload.pull_request.node_id,
          sha: atual.head.sha,
          motivo: 'hold adicionado',
        });
        if (!invalido.ok) {
          log({ event: 'auto_merge.invalidacao_falhou', pr: numero, erro: invalido.erro });
          await despacharEntrega();
        }
      } else {
        // Retirar o hold deve reavaliar a Entrega, não ficar parado.
        await despacharEntrega();
      }
      return json({ ok: true, hold: acao });
    }

    if (
      acao === 'synchronize' &&
      payload.pull_request?.node_id &&
      branchDoPr.startsWith('fabrica/')
    ) {
      // Push novo invalida a avaliação anterior: o auto-merge não pode
      // mergear um SHA que ainda não passou pelos gates. Só cancela se o head
      // atual ainda é o SHA deste evento; evento atrasado de push antigo não
      // desarma o SHA novo. O review→editorial→deliver disparado abaixo rearma
      // o auto-merge depois dos gates do SHA novo.
      const cancelamento = await cancelarAutoMerge(env, payload.pull_request.node_id, {
        repo: payload.repository?.full_name ?? 'desconhecido',
        pullRequest: numero,
        sha: shaDoPr,
      });
      if (!cancelamento.ok) {
        // Fail-closed em camadas: `hold` força a Entrega a cancelar de novo e
        // o SHA novo ainda precisa da própria revisão aprovada. Se até o hold
        // falhar, uma Entrega durável retenta o cancelamento por alarme.
        const hold = await marcarHold(env, payload.repository?.full_name ?? '', numero);
        log({
          event: 'auto_merge.cancelamento_falhou',
          pr: numero,
          erro: cancelamento.erro,
          hold: hold.ok,
        });
        await despacharTarefa(
          env,
          {
            repo: payload.repository?.full_name ?? 'desconhecido',
            pullRequest: numero,
            sha: shaDoPr,
            stage: 'deliver',
          },
          { duravel: true },
        );
      }
    }

    if (
      (acao === 'labeled' || acao === 'unlabeled') &&
      /^risk:(?:low|medium|high)$/.test(payload.label?.name ?? '') &&
      branchDoPr.startsWith('fabrica/')
    ) {
      await despacharTarefa(
        env,
        {
          repo: payload.repository?.full_name ?? 'desconhecido',
          pullRequest: numero,
          sha: shaDoPr,
          stage: 'deliver',
        },
        { duravel: true },
      );
      return json({ ok: true, entrega: `label.${acao}`, pr: numero }, 202);
    }

    if (!ACOES_DE_REVISAO.has(acao)) return json({ ok: true, ignorado: `pull_request.${acao}` });

    const job = await enfileirarJob(env, {
      repo: payload.repository?.full_name ?? 'desconhecido',
      pullRequest: numero,
      sha,
    });

    const stage = (await lerControle(env, CONTROLE_REVISAO)) === 'on' ? 'review' : 'echo';

    const trabalho = (async () => {
      const despacho = await despacharTarefa(
        env,
        {
          repo: job.repo,
          pullRequest: job.pullRequest,
          sha: job.sha,
          stage,
        },
        { duravel: true },
      );
      await Promise.allSettled([
        sincronizarCardSeguro(
          env,
          {
            repo: job.repo,
            numero: job.pullRequest,
            tipo: 'pull_request',
            status: STATUS_PROJETO.emRevisao,
          },
          'pull_request',
        ),
        notificarJobEnfileirado(env, job),
      ]);
      return despacho;
    })();

    if (ctx) {
      // GitHub exige resposta rápida; o DO segue o trabalho depois da resposta.
      ctx.waitUntil(trabalho);
      return json({ ok: true, job, stage, aceito: true }, 202);
    }

    const despacho = await trabalho;
    return json({ ok: true, job, stage, despacho }, 202);
  } catch (erro) {
    // Libera o delivery para retry do GitHub se o processamento falhar depois do lock.
    await env.DB.prepare('DELETE FROM events WHERE delivery = ?').bind(delivery).run();
    throw erro;
  }
}

/** Lê o estado atual do PR (head/labels); falha devolve `null` para reavaliar. */
async function lerPrGithub(
  env: Env,
  repo: string,
  numero: number,
): Promise<{ head?: { sha?: string }; labels?: Array<{ name?: string }> } | null> {
  const token = await tokenGithub(env);
  if (!token) return null;
  try {
    return await apiGithub<{ head?: { sha?: string }; labels?: Array<{ name?: string }> }>(
      token,
      `/repos/${repo}/pulls/${numero}`,
    );
  } catch {
    return null;
  }
}

/**
 * Check concluído com sucesso (reexecução de CI, por exemplo): reavalia a
 * Entrega para atualizar o gate `agent/delivery` que tinha ficado `failure`.
 * Checks da própria fábrica são ignorados para evitar laço.
 */
async function tratarCheckRun(env: Env, payload: PayloadGithub): Promise<Response> {
  if (payload.action !== 'completed') {
    return json({ ok: true, ignorado: `check_run.${payload.action ?? 'desconhecido'}` });
  }
  if (payload.check_run?.conclusion !== 'success') {
    return json({ ok: true, ignorado: 'check_run.sem_sucesso' });
  }
  const nome = payload.check_run.name ?? '';
  if (!nome || nome.startsWith('agent/')) {
    return json({ ok: true, ignorado: 'check_da_fabrica' });
  }
  const pr = payload.check_run.pull_requests?.[0];
  const numero = pr?.number;
  const sha = payload.check_run.head_sha ?? pr?.head?.sha;
  if (!numero || !sha) return json({ ok: true, ignorado: 'check_run.sem_pr' });
  if (!pr?.head?.ref?.startsWith('fabrica/')) {
    return json({ ok: true, ignorado: 'check_run.fora_da_fabrica' });
  }

  await despacharTarefa(
    env,
    {
      repo: payload.repository?.full_name ?? 'desconhecido',
      pullRequest: numero,
      sha,
      stage: 'deliver',
    },
    { duravel: true },
  );
  return json({ ok: true, entrega: 'check_run', pr: numero }, 202);
}

/**
 * Review submetida (aprovação humana posterior): reavalia a Entrega para
 * destravar o gate quando a condição humana for atendida.
 */
async function tratarRevisaoPr(env: Env, payload: PayloadGithub): Promise<Response> {
  if (payload.action !== 'submitted') {
    return json({ ok: true, ignorado: `pull_request_review.${payload.action ?? 'desconhecido'}` });
  }
  if (payload.review?.state !== 'approved') {
    return json({ ok: true, ignorado: `review.${payload.review?.state ?? 'sem_estado'}` });
  }
  const numero = payload.pull_request?.number;
  const sha = payload.pull_request?.head?.sha;
  if (!numero || !sha) return json({ ok: true, ignorado: 'review.sem_pr' });
  if (!payload.pull_request?.head?.ref?.startsWith('fabrica/')) {
    return json({ ok: true, ignorado: 'review.fora_da_fabrica' });
  }

  await despacharTarefa(
    env,
    {
      repo: payload.repository?.full_name ?? 'desconhecido',
      pullRequest: numero,
      sha,
      stage: 'deliver',
    },
    { duravel: true },
  );
  return json({ ok: true, entrega: 'review', pr: numero }, 202);
}

/**
 * Pipeline de issues:
 *
 * - `opened`/`reopened`: o Planejador lê a issue, publica o plano e, se estiver
 *   pronto, aplica `pronto-para-implementar` (controle `planejamento_automatico`).
 * - `labeled` com essa label: o Implementador roda (controle
 *   `implementacao_automatica`).
 *
 * Cada estágio tem seu próprio Durable Object (o id inclui o estágio), porque o
 * plano aplica a label enquanto ainda está executando.
 */
async function tratarIssue(
  env: Env,
  payload: PayloadGithub,
  ctx?: ExecutionContext,
): Promise<Response> {
  const acao = payload.action ?? 'desconhecida';
  const issue = payload.issue;

  if (!issue?.number || issue.pull_request) {
    return json({ ok: true, ignorado: 'issue_invalida' });
  }

  if (acao === 'labeled' && payload.label?.name === LABEL_IMPLEMENTAR) {
    if ((await lerControle(env, CONTROLE_IMPLEMENTACAO)) !== 'on') {
      return json({ ok: true, ignorado: 'implementacao_desligada' });
    }

    const repo = payload.repository?.full_name ?? 'desconhecido';
    const prompt = [
      `Implemente a issue ${repo}#${issue.number}: ${issue.title ?? ''}`,
      '',
      issue.body ?? '(sem descrição)',
      '',
      'Leia AGENTS.md e as skills aplicáveis antes de editar. Entregue a menor mudança que satisfaz a issue, com testes, e abra o PR.',
    ].join('\n');

    return despacharIssue(env, payload, ctx, {
      stage: 'implement',
      prompt,
      budgetMinutes: 20,
    });
  }

  if (acao === 'labeled' && payload.label?.name === LABEL_CURADORIA) {
    if ((await lerControle(env, CONTROLE_CURADORIA)) !== 'on') {
      return json({ ok: true, ignorado: 'curadoria_desligada' });
    }
    return despacharIssue(env, payload, ctx, { stage: 'curate', budgetMinutes: 10 });
  }

  if (acao === 'labeled' && payload.label?.name === LABEL_PLANEJAMENTO) {
    if ((await lerControle(env, CONTROLE_PLANEJAMENTO)) !== 'on') {
      return json({ ok: true, ignorado: 'planejamento_desligado' });
    }
    return despacharIssue(env, payload, ctx, { stage: 'plan', budgetMinutes: 10 });
  }

  if (acao === 'opened' || acao === 'reopened') {
    const labels = (issue.labels ?? []).flatMap((label) => (label.name ? [label.name] : []));
    if (labels.some((label) => LABELS_DE_PIPELINE.has(label))) {
      return json({ ok: true, ignorado: 'ja_no_pipeline' });
    }
    if ((await lerControle(env, CONTROLE_TRIAGEM)) !== 'on') {
      return json({ ok: true, ignorado: 'triagem_desligada' });
    }
    return despacharIssue(env, payload, ctx, { stage: 'triage', budgetMinutes: 10 });
  }

  return json({ ok: true, ignorado: `issues.${acao}` });
}

function despacharIssue(
  env: Env,
  payload: PayloadGithub,
  ctx: ExecutionContext | undefined,
  opcoes: { stage: string; prompt?: string; budgetMinutes?: number },
): Promise<Response> | Response {
  const issue = payload.issue as { number: number; updated_at?: string };
  const tarefa = despacharTarefa(
    env,
    {
      repo: payload.repository?.full_name ?? 'desconhecido',
      pullRequest: 0,
      issue: issue.number,
      sha: issue.updated_at ?? `issue-${issue.number}`,
      ...opcoes,
    },
    { duravel: true },
  );

  if (ctx) {
    ctx.waitUntil(tarefa);
    return json({ ok: true, issue: issue.number, stage: opcoes.stage, aceito: true }, 202);
  }

  return tarefa.then((despacho) =>
    json({ ok: true, issue: issue.number, stage: opcoes.stage, despacho }, 202),
  );
}

async function registrarEvento(
  env: Env,
  delivery: string,
  tipo: string,
  payload: PayloadGithub,
): Promise<boolean> {
  const resultado = await env.DB.prepare(
    'INSERT OR IGNORE INTO events (delivery, kind, repo, number, received_at) VALUES (?, ?, ?, ?, ?)',
  )
    .bind(
      delivery,
      tipo,
      payload.repository?.full_name ?? null,
      payload.pull_request?.number ?? null,
      new Date().toISOString(),
    )
    .run();
  return (resultado.meta.changes ?? 0) > 0;
}

export async function enfileirarJob(
  env: Env,
  entrada: { repo: string; pullRequest: number; sha: string },
) {
  const agora = new Date().toISOString();
  const id = `${entrada.repo}#${entrada.pullRequest}@${entrada.sha}`;

  await env.DB.prepare(
    `INSERT INTO jobs (id, repo, pull_request, sha, state, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'queued', ?, ?)
     ON CONFLICT(repo, pull_request, sha)
     DO UPDATE SET state = CASE
       WHEN jobs.state IN ('done', 'merged', 'rejected') THEN jobs.state
       ELSE 'queued'
     END, updated_at = excluded.updated_at`,
  )
    .bind(id, entrada.repo, entrada.pullRequest, entrada.sha, agora, agora)
    .run();

  return {
    id,
    repo: entrada.repo,
    pullRequest: entrada.pullRequest,
    sha: entrada.sha,
    state: 'queued',
  };
}
