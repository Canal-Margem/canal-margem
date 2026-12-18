import type { Env } from './env';
import { tokenGithub } from './github-auth';
import { json } from './http';
import { auditar, log } from './observability';
import { moduloDoCaminho } from './risco';

/**
 * Rede de segurança pós-merge: CI vermelho na `main` abre um PR de revert
 * exato pelo GitHub App, sem bypass do ruleset. O revert passa pelo fluxo
 * normal de revisão/entrega e nunca usa push direto.
 */

const API_GITHUB = 'https://api.github.com';
const WORKFLOW_TESTES = 'Testes e publicação';

export interface PayloadWorkflowRun {
  action?: string;
  repository?: { full_name?: string };
  workflow_run?: {
    name?: string;
    event?: string;
    conclusion?: string | null;
    head_branch?: string;
    head_sha?: string;
  };
}

interface RespostaGithub<T> {
  ok: boolean;
  status: number;
  dados: T | null;
}

async function github<T>(
  token: string,
  caminho: string,
  init: { method?: string; body?: unknown } = {},
): Promise<RespostaGithub<T>> {
  const resposta = await fetch(`${API_GITHUB}${caminho}`, {
    method: init.method ?? 'GET',
    headers: {
      authorization: `Bearer ${token}`,
      accept: 'application/vnd.github+json',
      'content-type': 'application/json',
      'user-agent': 'canal-margem-fabrica',
    },
    ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
  });
  const dados = (await resposta.json().catch(() => null)) as T | null;
  return { ok: resposta.ok, status: resposta.status, dados };
}

const CHECKLIST = [
  'Ataquei a premissa inicial e confirmei no código real que esta mudança resolve a causa raiz e não apenas o sintoma?',
  'Consultei o histórico Git (`why`) para garantir que não estou reintroduzindo um bug antigo?',
  'Criei ou executei uma verificação empírica do fluxo real (além de unit tests mockados) e ela passou?',
  'Build, Typecheck, Linter e Security Scan rodaram sem nenhum erro ou warning novo?',
  'Todas as regras específicas listadas no `REVIEW.md` deste repositório foram conferidas item a item?',
  'Um subagente revisor independente (com contexto limpo e em no máximo 3 rodadas) aprovou o diff sem achados BLOCKER/HIGH/MEDIUM abertos?',
  'Se classificado como risco alto, a mudança é retrocompatível no estado/banco e está isolada por Feature Flag ou Smoke Test pós-merge?',
  'Este PR é atômico e pode ser revertido em 1 minuto sem corromper dados?',
];

export function corpoRevert(repo: string, sha: string, modulos: string[]): string {
  const curto = sha.slice(0, 12);
  return [
    '## Resumo Executivo (Para Auditoria Rápida do Fundador)',
    '',
    `- **Objetivo:** reverter o commit \`${curto}\` porque o workflow \`${WORKFLOW_TESTES}\` falhou na \`main\`.`,
    `- **Causa Raiz e Contexto Histórico (\`how\` & \`why\`):** falha pós-merge detectada em \`workflow_run\` no repositório \`${repo}\`; o revert restaura exatamente a árvore anterior ao squash merge.`,
    `- **Classificação Automática de Risco:** \`risk:high\` — **Motivo:** revert de emergência em \`main\`; módulos afetados: ${modulos.join(', ') || '(raiz)'}.`,
    '',
    '## Decisão Técnica (`arena`)',
    '',
    '- **Abordagem Escolhida:** PR de revert exato pelo GitHub App, sem bypass do ruleset, priorizado na revisão/entrega.',
    '- **Alternativas Descartadas:** push direto com bypass (aumenta privilégio e fura checks); `GITHUB_TOKEN` (PR criado por ele exige aprovação humana para rodar workflows).',
    '',
    '## Evidências Empíricas de Verificação',
    '',
    '- **Verification Skill / Comando Executado:** `workflow_run` concluído com falha na `main`; revert criado contra o commit imediatamente atual.',
    '- **Resultado Antes vs. Depois:** `main` com CI vermelho → PR de revert restaurando a árvore do commit pai; a CI do PR roda sobre o resultado do merge.',
    '',
    '## Plano de Rollback Imediato',
    '',
    '- **Feature Flag Associada:** N/A',
    '- **Comando/Procedimento de Revert:** `git revert <commit do revert>` — **Impacto em banco/estado ao reverter:** reaplica o commit original; migrações destrutivas exigem procedimento manual.',
    '',
    '## Checklist Binário Obrigatório (Todos devem ser [x] SIM para liberar Auto-Merge)',
    '',
    ...CHECKLIST.map((item) => `- [ ] **SIM:** ${item}`),
    '',
    '## Validação',
    '',
    '- CI do PR de revert (mesmo workflow) e revisão independente da fábrica.',
    '',
    '## Riscos',
    '',
    '- Revertizar o commit original reintroduz o estado anterior; a causa raiz deve virar regra no `REVIEW.md` e teste de regressão.',
  ].join('\n');
}

export interface ResultadoRevert {
  acao: 'revert_criado' | 'ignorado';
  motivo: string;
  pr?: number;
  branch?: string;
}

export async function contarReverts24h(
  env: Env,
  repo: string,
  modulo: string,
  agora = new Date(),
): Promise<number> {
  const corte = new Date(agora.getTime() - 24 * 60 * 60 * 1000).toISOString();
  const linha = await env.DB.prepare(
    `SELECT COUNT(*) AS total FROM audit
     WHERE action = 'revert.modulo' AND target = ? AND at >= ?`,
  )
    .bind(`${repo}@${modulo}`, corte)
    .first<{ total?: number }>();
  return Number(linha?.total ?? 0);
}

async function alertar(env: Env, mensagem: string): Promise<void> {
  const url = env.DISCORD_WEBHOOK_ALERTAS;
  if (!url) return;
  await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ content: mensagem.slice(0, 1900), allowed_mentions: { parse: [] } }),
  }).catch(() => undefined);
}

/**
 * Contabiliza o revert somente quando o PR de revert é realmente mergeado.
 * Lê a metadata gravada em `revert.criado` (target repo#PR) para não contar
 * PRs abertos/fechados e para evitar que o próprio revert infle a próxima contagem.
 */
export async function registrarMergeRevert(
  env: Env,
  repo: string,
  pullRequest: number,
  branch: string,
): Promise<{ registrado: boolean; modulos: string[] }> {
  if (!branch.startsWith('revert/')) return { registrado: false, modulos: [] };
  const linha = await env.DB.prepare(
    `SELECT action, detail FROM audit
     WHERE target = ? AND action IN ('revert.mergeado', 'revert.criado')
     ORDER BY id DESC LIMIT 1`,
  )
    .bind(`${repo}#${pullRequest}`)
    .first<{ action?: string; detail?: string }>();
  if (linha?.action !== 'revert.criado') return { registrado: false, modulos: [] };
  let modulos: string[] = [];
  try {
    const detalhe = JSON.parse(linha.detail ?? '{}') as { modulos?: unknown };
    if (Array.isArray(detalhe.modulos)) {
      modulos = detalhe.modulos.filter((item): item is string => typeof item === 'string');
    }
  } catch {
    modulos = [];
  }
  if (modulos.length === 0) return { registrado: false, modulos: [] };
  const agora = new Date();
  for (const modulo of modulos) {
    const anteriores = await contarReverts24h(env, repo, modulo, agora);
    await auditar(env, {
      actor: 'circuito',
      action: 'revert.modulo',
      target: `${repo}@${modulo}`,
      detail: `pr=${pullRequest};branch=${branch}`,
    });
    if (anteriores >= 1) {
      await auditar(env, {
        actor: 'circuito',
        action: 'circuito.risco_alto',
        target: `${repo}@${modulo}`,
        detail: `2+ reverts em 24h; PR ${pullRequest}`,
      });
      await alertar(
        env,
        `Circuito de risco alto ativado em \`${repo}@${modulo}\`: ${anteriores + 1} reverts em 24h (PR #${pullRequest}).`,
      );
      log({ event: 'circuito.risco_alto', repo, modulo, reverts: anteriores + 1 });
    }
  }
  await auditar(env, {
    actor: 'circuito',
    action: 'revert.mergeado',
    target: `${repo}#${pullRequest}`,
    detail: `branch=${branch};modulos=${modulos.join(',')}`,
  });
  log({ event: 'revert.mergeado', repo, pr: pullRequest, modulos });
  return { registrado: true, modulos };
}

export async function tratarWorkflowRun(env: Env, payload: PayloadWorkflowRun): Promise<Response> {
  const run = payload.workflow_run;
  const repo = payload.repository?.full_name;
  if (
    payload.action !== 'completed' ||
    run?.conclusion !== 'failure' ||
    run?.head_branch !== 'main' ||
    !run?.head_sha ||
    !repo ||
    (run?.event && run.event !== 'push')
  ) {
    return json({ ok: true, ignorado: 'workflow_run.fora_da_main' });
  }
  if (run.name && run.name !== WORKFLOW_TESTES) {
    return json({ ok: true, ignorado: 'workflow_run.outro_workflow' });
  }

  const resultado = await criarRevert(env, repo, run.head_sha);
  return json({ ok: true, ...resultado });
}

export async function criarRevert(env: Env, repo: string, sha: string): Promise<ResultadoRevert> {
  const token = await tokenGithub(env);
  if (!token) throw new Error('sem token do GitHub');

  const principal = await github<{ object?: { sha?: string } }>(
    token,
    `/repos/${repo}/git/ref/heads/main`,
  );
  if (!principal.ok) throw new Error(`ler main: ${principal.status}`);
  if (principal.dados?.object?.sha !== sha) {
    const motivo = 'main avançou; não reverte automaticamente um commit que não é o head';
    await auditar(env, {
      actor: 'circuito',
      action: 'revert.ignorado',
      target: `${repo}@${sha}`,
      detail: motivo,
    });
    log({ event: 'revert.ignorado', repo, sha, motivo });
    return { acao: 'ignorado', motivo };
  }

  const branch = `revert/${sha.slice(0, 12)}`;
  const existente = await github(token, `/repos/${repo}/git/ref/heads/${branch}`);
  if (existente.ok) {
    return { acao: 'ignorado', motivo: 'PR de revert já existe', branch };
  }

  const commit = await github<{
    message?: string;
    tree?: { sha?: string };
    parents?: Array<{ sha?: string }>;
  }>(token, `/repos/${repo}/git/commits/${sha}`);
  if (!commit.ok) throw new Error(`ler commit do revert: ${commit.status}`);
  if (/^revert\b/i.test(commit.dados?.message ?? '')) {
    const motivo =
      'commit já é um revert; aborta para não entrar em loop revert-do-revert e escalar alerta';
    await auditar(env, {
      actor: 'circuito',
      action: 'revert.ignorado',
      target: `${repo}@${sha}`,
      detail: motivo,
    });
    await alertar(env, `Auto-revert bloqueado em \`${repo}@${sha.slice(0, 12)}\`: ${motivo}`);
    return { acao: 'ignorado', motivo };
  }
  const pai = commit.dados?.parents?.[0]?.sha;
  if (!commit.ok || !pai || (commit.dados?.parents?.length ?? 0) !== 1) {
    const motivo = 'commit não tem um único pai; revert automático exige squash merge simples';
    await auditar(env, {
      actor: 'circuito',
      action: 'revert.ignorado',
      target: `${repo}@${sha}`,
      detail: motivo,
    });
    return { acao: 'ignorado', motivo };
  }
  const commitPai = await github<{ tree?: { sha?: string } }>(
    token,
    `/repos/${repo}/git/commits/${pai}`,
  );
  const treePai = commitPai.dados?.tree?.sha;
  if (!commitPai.ok || !treePai) throw new Error(`ler commit pai: ${commitPai.status}`);

  const arquivos = await github<{ files?: Array<{ filename?: string }> }>(
    token,
    `/repos/${repo}/commits/${sha}`,
  );
  if (!arquivos.ok) throw new Error(`ler arquivos do commit: ${arquivos.status}`);
  const modulos = [
    ...new Set(
      (arquivos.dados?.files ?? [])
        .map((arquivo) => arquivo.filename)
        .filter((nome): nome is string => Boolean(nome))
        .map(moduloDoCaminho),
    ),
  ];

  const novo = await github<{ sha?: string }>(token, `/repos/${repo}/git/commits`, {
    method: 'POST',
    body: {
      message: `revert: desfaz ${sha.slice(0, 12)} após falha na main`,
      tree: treePai,
      parents: [sha],
    },
  });
  const novoSha = novo.dados?.sha;
  if (!novo.ok || !novoSha) throw new Error(`criar commit de revert: ${novo.status}`);

  const ref = await github(token, `/repos/${repo}/git/refs`, {
    method: 'POST',
    body: { ref: `refs/heads/${branch}`, sha: novoSha },
  });
  if (!ref.ok) throw new Error(`criar branch de revert: ${ref.status}`);

  const pr = await github<{ number?: number }>(token, `/repos/${repo}/pulls`, {
    method: 'POST',
    body: {
      title: `revert: desfaz ${sha.slice(0, 12)} por falha na main`,
      head: branch,
      base: 'main',
      body: corpoRevert(repo, sha, modulos),
    },
  });
  const numero = pr.dados?.number;
  if (!pr.ok || typeof numero !== 'number') throw new Error(`abrir PR de revert: ${pr.status}`);

  const label = await github(token, `/repos/${repo}/issues/${numero}/labels`, {
    method: 'POST',
    body: { labels: ['risk:high'] },
  });
  if (!label.ok) {
    await github(token, `/repos/${repo}/pulls/${numero}`, {
      method: 'PATCH',
      body: { state: 'closed' },
    }).catch(() => undefined);
    await alertar(
      env,
      `PR de revert #${numero} em \`${repo}\` foi fechado porque o label risk:high falhou (status ${label.status}).`,
    );
    throw new Error(`aplicar label risk:high no revert: ${label.status}`);
  }

  await auditar(env, {
    actor: 'circuito',
    action: 'revert.criado',
    target: `${repo}#${numero}`,
    detail: JSON.stringify({
      sha,
      branch,
      modulos: modulos.length > 0 ? modulos : ['(raiz)'],
    }),
  });
  log({ event: 'revert.criado', repo, sha, pr: numero, branch });
  return { acao: 'revert_criado', motivo: 'PR de revert aberto', pr: numero, branch };
}
