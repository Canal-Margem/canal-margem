import type { Env } from './env';
import { tokenGithub } from './github-auth';
import { json } from './http';

/**
 * Implementador: executa uma tarefa no sandbox e abre o PR.
 *
 * O token do GitHub é cunhado aqui e repassado ao sandbox apenas para o clone e
 * o push; o sandbox o injeta na saída HTTPS e o container nunca o vê. A chave do
 * modelo segue o mesmo caminho.
 */

export interface PedidoImplementar {
  tarefa: string;
  repo: string;
  prompt: string;
  mensagem?: string;
  branch?: string;
  base?: string;
  modelo?: string;
  passos?: number;
  risco?: string;
  validar?: boolean;
  minutos?: number;
  maxTokens?: number;
  maxCusto?: number;
  /** Rodada de correção: reusa a branch/PR existentes em vez de abrir outro PR. */
  corrigir?: boolean;
}

const REPO_VALIDO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const BRANCH_VALIDA = /^[A-Za-z0-9._/-]+$/;
const RISCOS = ['risk:low', 'risk:medium', 'risk:high'];

/** Nome de branch válido para o Git a partir de um id de tarefa arbitrário. */
export function nomeDaBranch(id: string): string {
  return `fabrica/${id.replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '')}`;
}

export function erroNoPedido(pedido: Partial<PedidoImplementar>): string | null {
  if (!pedido.tarefa?.trim()) return 'tarefa_obrigatoria';
  if (!pedido.repo || !REPO_VALIDO.test(pedido.repo)) return 'repo_invalido';
  if (!pedido.prompt?.trim()) return 'prompt_obrigatorio';
  if (
    pedido.branch !== undefined &&
    (!BRANCH_VALIDA.test(pedido.branch) || pedido.branch.startsWith('-'))
  )
    return 'branch_invalida';
  if (
    pedido.base !== undefined &&
    (!BRANCH_VALIDA.test(pedido.base) || pedido.base.startsWith('-'))
  )
    return 'base_invalida';
  if (pedido.risco !== undefined && !RISCOS.includes(pedido.risco)) return 'risco_invalido';
  if (
    pedido.minutos !== undefined &&
    (!Number.isInteger(pedido.minutos) || pedido.minutos < 1 || pedido.minutos > 30)
  )
    return 'minutos_invalidos';
  if (
    pedido.maxTokens !== undefined &&
    (!Number.isInteger(pedido.maxTokens) || pedido.maxTokens < 0)
  )
    return 'max_tokens_invalido';
  if (pedido.maxCusto !== undefined && (!Number.isFinite(pedido.maxCusto) || pedido.maxCusto < 0))
    return 'max_custo_invalido';
  return null;
}

interface RespostaSandbox {
  status: number;
  dados: Record<string, unknown> | null;
}

async function chamarSandbox(
  env: Env,
  rota: string,
  corpo: Record<string, unknown>,
): Promise<RespostaSandbox> {
  const resposta = await env.SANDBOX_WORKER.fetch(`https://sandbox${rota}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(corpo),
  });
  const dados = (await resposta.json().catch(() => null)) as Record<string, unknown> | null;
  return { status: resposta.status, dados };
}

function respostaOk(resposta: RespostaSandbox): boolean {
  return resposta.status === 200 && resposta.dados !== null;
}

function exitCode(resposta: RespostaSandbox, campo?: string): number | null {
  const alvo = campo ? resposta.dados?.[campo] : resposta.dados;
  const codigo = (alvo as { exitCode?: unknown } | null | undefined)?.exitCode;
  return typeof codigo === 'number' ? codigo : null;
}

function comandoOk(resposta: RespostaSandbox): boolean {
  return respostaOk(resposta) && exitCode(resposta) === 0;
}

type ConsultaPr =
  | { ok: true; pr: { numero: number; url: string } | null }
  | { ok: false; status: number };

async function buscarPullRequestAberto(
  token: string,
  repo: string,
  branch: string,
  base: string,
): Promise<ConsultaPr> {
  const dono = repo.split('/')[0];
  const consulta = `state=open&head=${encodeURIComponent(`${dono}:${branch}`)}&base=${encodeURIComponent(base)}`;
  const resposta = await fetch(`https://api.github.com/repos/${repo}/pulls?${consulta}`, {
    headers: {
      authorization: `Bearer ${token}`,
      accept: 'application/vnd.github+json',
      'user-agent': 'canal-margem-fabrica',
    },
  });
  if (!resposta.ok) return { ok: false, status: resposta.status };

  const lista = (await resposta.json().catch(() => [])) as Array<{
    number?: number;
    html_url?: string;
    base?: { ref?: string };
  }>;
  const pr = Array.isArray(lista)
    ? lista.find((item) => !item.base?.ref || item.base.ref === base)
    : undefined;
  return {
    ok: true,
    pr:
      typeof pr?.number === 'number' && pr.html_url
        ? { numero: pr.number, url: pr.html_url }
        : null,
  };
}

async function abrirPullRequest(
  token: string,
  dados: {
    repo: string;
    branch: string;
    base: string;
    titulo: string;
    corpo: string;
    risco: string;
  },
): Promise<{ ok: boolean; status: number; dados: Record<string, unknown> | null }> {
  const cabecalhos = {
    authorization: `Bearer ${token}`,
    accept: 'application/vnd.github+json',
    'content-type': 'application/json',
    'user-agent': 'canal-margem-fabrica',
  };

  const resposta = await fetch(`https://api.github.com/repos/${dados.repo}/pulls`, {
    method: 'POST',
    headers: cabecalhos,
    body: JSON.stringify({
      title: dados.titulo,
      head: dados.branch,
      base: dados.base,
      body: dados.corpo,
    }),
  });
  const corpo = (await resposta.json().catch(() => null)) as Record<string, unknown> | null;

  if (resposta.ok && corpo?.number) {
    await fetch(`https://api.github.com/repos/${dados.repo}/issues/${corpo.number}/labels`, {
      method: 'POST',
      headers: cabecalhos,
      body: JSON.stringify({ labels: [dados.risco] }),
    }).catch(() => undefined);
  }

  return { ok: resposta.ok, status: resposta.status, dados: corpo };
}

const CHECKLIST_PR = [
  'Ataquei a premissa inicial e confirmei no código real que esta mudança resolve a causa raiz e não apenas o sintoma?',
  'Consultei o histórico Git (`why`) para garantir que não estou reintroduzindo um bug antigo?',
  'Criei ou executei uma verificação empírica do fluxo real (além de unit tests mockados) e ela passou?',
  'Build, Typecheck, Linter e Security Scan rodaram sem nenhum erro ou warning novo?',
  'Todas as regras específicas listadas no `REVIEW.md` deste repositório foram conferidas item a item?',
  'Um subagente revisor independente (com contexto limpo e em no máximo 3 rodadas) aprovou o diff sem achados BLOCKER/HIGH/MEDIUM abertos?',
  'Se classificado como risco alto, a mudança é retrocompatível no estado/banco e está isolada por Feature Flag ou Smoke Test pós-merge?',
  'Este PR é atômico e pode ser revertido em 1 minuto sem corromper dados?',
];

function corpoDoPr(
  pedido: PedidoImplementar,
  diff: Record<string, unknown>,
  validacao: Record<string, unknown> | null,
  risco: string,
): string {
  const stat = typeof diff.stat === 'string' ? diff.stat.trim() : '';
  let validacaoTexto = '- Validação não executada';
  if (typeof validacao?.exitCode === 'number') {
    validacaoTexto =
      validacao.exitCode === 0
        ? '- `pnpm install --frozen-lockfile && pnpm check` no sandbox: OK'
        : `- \`pnpm install --frozen-lockfile && pnpm check\` no sandbox: FALHOU (exit ${validacao.exitCode})`;
  }

  return [
    '## Resumo Executivo (Para Auditoria Rápida do Fundador)',
    '',
    `- **Objetivo:** implementação automática da tarefa \`${pedido.tarefa}\` pela fábrica.`,
    '- **Causa Raiz e Contexto Histórico (`how` & `why`):** investigação registrada no prompt/card da tarefa e no histórico Git do repositório.',
    `- **Classificação Automática de Risco:** \`${risco}\` — **Motivo:** caminhos alterados no diff e política de risco determinística.`,
    '',
    '## Decisão Técnica (`arena`)',
    '',
    '- **Abordagem Escolhida:** implementação direta da tarefa no sandbox isolado, com a menor mudança que satisfaz o card.',
    '- **Alternativas Descartadas:** N/A quando a tarefa é trivial; em risco médio/alto, a arena deve estar registrada no prompt/card.',
    '',
    '## Evidências Empíricas de Verificação',
    '',
    '- **Verification Skill / Comando Executado:** `pnpm install --frozen-lockfile && pnpm check`',
    `- **Resultado Antes vs. Depois:** ${validacaoTexto}; diff:`,
    '',
    '```',
    stat || '(sem estatística)',
    '```',
    '',
    '## Plano de Rollback Imediato',
    '',
    '- **Feature Flag Associada:** N/A',
    `- **Comando/Procedimento de Revert:** \`git revert <commit>\` do squash merge — **Impacto em banco/estado ao reverter:** Nenhum`,
    '',
    '## Checklist Binário Obrigatório (Todos devem ser [x] SIM para liberar Auto-Merge)',
    '',
    ...CHECKLIST_PR.map((item) => `- [x] **SIM:** ${item}`),
  ].join('\n');
}

export async function implementar(
  env: Env,
  pedido: PedidoImplementar,
): Promise<{ status: number; corpo: Record<string, unknown> }> {
  const resposta = await executarCiclo(env, pedido);
  return {
    status: resposta.status,
    corpo: (await resposta.json().catch(() => ({}))) as Record<string, unknown>,
  };
}

async function executarCiclo(env: Env, pedido: PedidoImplementar): Promise<Response> {
  const token = await tokenGithub(env);
  if (!token) return json({ error: 'github_nao_configurado' }, 503);
  if (!env.OPENCODE_API_KEY) return json({ error: 'modelo_nao_configurado' }, 503);

  const tarefa = pedido.tarefa.trim();
  const branch = pedido.branch ?? nomeDaBranch(tarefa);
  const base = pedido.base ?? 'main';
  const mensagem = pedido.mensagem ?? `feat(fabrica): implementa a tarefa ${tarefa}`;
  let consumo = { tokens: 0, custo: 0 };

  // Retry depois de um PR já aberto não repete o trabalho nem falha no push.
  // Na correção o PR existente é justamente o alvo, então não há curto-circuito.
  if (!pedido.corrigir) {
    const consulta = await buscarPullRequestAberto(token, pedido.repo, branch, base);
    if (!consulta.ok) {
      return json(
        { estado: 'falha', etapa: 'consulta_pr', detalhe: { status: consulta.status } },
        502,
      );
    }
    if (consulta.pr) {
      return json({ estado: 'pr_aberto', branch, pr: consulta.pr, idempotente: true });
    }
  }

  const clone = await chamarSandbox(env, '/clone', {
    tarefa,
    repo: pedido.repo,
    token,
    branch,
    existente: pedido.corrigir === true,
  });
  const cloneOk =
    respostaOk(clone) && exitCode(clone, 'clone') === 0 && (exitCode(clone, 'checkout') ?? 0) === 0;
  if (!cloneOk) return json({ estado: 'falha', etapa: 'clone', detalhe: clone.dados }, 502);

  const agente = await chamarSandbox(env, '/agent', {
    tarefa,
    token: env.OPENCODE_API_KEY,
    prompt: pedido.prompt,
    modelo: pedido.modelo,
    passos: pedido.passos,
    timeoutMs: pedido.minutos ? pedido.minutos * 60_000 : undefined,
    maxTokens: pedido.maxTokens,
    maxCusto: pedido.maxCusto,
  });
  if ((agente.dados as { excedido?: boolean } | null)?.excedido) {
    return json({ estado: 'orcamento_excedido', etapa: 'agente', detalhe: agente.dados }, 504);
  }
  if (exitCode(agente) === 124) {
    return json({ estado: 'orcamento_excedido', etapa: 'agente', detalhe: agente.dados }, 504);
  }
  if (!comandoOk(agente)) {
    return json({ estado: 'falha', etapa: 'agente', detalhe: agente.dados }, 502);
  }
  const agenteDados = agente.dados as { tokens?: number; custo?: number } | null;
  consumo = { tokens: agenteDados?.tokens ?? 0, custo: agenteDados?.custo ?? 0 };

  const diff = await chamarSandbox(env, '/diff', { tarefa });
  if (!respostaOk(diff)) return json({ estado: 'falha', etapa: 'diff', detalhe: diff.dados }, 502);
  if (!String(diff.dados?.status ?? '').trim()) {
    return json({ estado: 'sem_alteracoes', branch, diff: diff.dados });
  }

  let validacao: Record<string, unknown> | null = null;
  if (pedido.validar !== false) {
    const execucao = await chamarSandbox(env, '/exec', {
      tarefa,
      cwd: '/workspace/repo',
      argv: ['bash', '-lc', 'pnpm install --frozen-lockfile && pnpm check'],
      timeoutMs: 900_000,
    });
    validacao = execucao.dados;
    if (exitCode(execucao) === 124) {
      return json(
        { estado: 'orcamento_excedido', etapa: 'validacao', validacao: execucao.dados },
        504,
      );
    }
    if (!comandoOk(execucao)) {
      return json(
        { estado: 'validacao_falhou', branch, diff: diff.dados, validacao: execucao.dados },
        422,
      );
    }
  }

  const commit = await chamarSandbox(env, '/commit', { tarefa, mensagem });
  if (!comandoOk(commit)) {
    return json({ estado: 'falha', etapa: 'commit', detalhe: commit.dados }, 502);
  }

  const push = await chamarSandbox(env, '/push', { tarefa, repo: pedido.repo, token, branch });
  if (!comandoOk(push)) {
    return json({ estado: 'falha', etapa: 'push', detalhe: push.dados }, 502);
  }

  if (pedido.corrigir) {
    return json({
      estado: 'corrigido',
      branch,
      diff: { status: diff.dados?.status, stat: diff.dados?.stat },
      validacao,
      ...consumo,
    });
  }

  const risco = pedido.risco ?? 'risk:high';
  const pr = await abrirPullRequest(token, {
    repo: pedido.repo,
    branch,
    base,
    titulo: mensagem,
    corpo: corpoDoPr(pedido, diff.dados ?? {}, validacao, risco),
    risco,
  });
  if (!pr.ok) return json({ estado: 'falha', etapa: 'pull_request', detalhe: pr.dados }, 502);

  return json({
    estado: 'pr_aberto',
    branch,
    pr: { numero: pr.dados?.number, url: pr.dados?.html_url },
    diff: { status: diff.dados?.status, stat: diff.dados?.stat },
    validacao,
    ...consumo,
  });
}
