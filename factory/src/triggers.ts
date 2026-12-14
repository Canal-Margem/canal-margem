/**
 * Regras puras dos gatilhos locais: transformam o estado do GitHub em
 * pedidos de estágio para a rota local `/tarefa`.
 *
 * Sem dependência de runtime, para rodar no CLI e nos testes.
 */

/** Estágios que podem partir de uma issue. */
export type EstagioIssue = 'curate' | 'plan' | 'implement';

/** Labels do pipeline, da primeira à última etapa. */
export const LABELS_PIPELINE = [
  'para-curadoria',
  'para-planejamento',
  'pronto-para-implementar',
] as const;

/**
 * Escolhe o estágio pela label mais avançada presente.
 *
 * Labels anteriores não são removidas por todos os estágios, então a ordem de
 * precedência é a do fim do pipeline.
 *
 * @param labels - Labels atuais da issue.
 * @returns O estágio, ou `null` se a issue não está no pipeline.
 */
export function estagioDaIssue(labels: readonly string[]): EstagioIssue | null {
  if (labels.includes('pronto-para-implementar')) return 'implement';
  if (labels.includes('para-planejamento')) return 'plan';
  if (labels.includes('para-curadoria')) return 'curate';
  return null;
}

/** Pedido de estágio enviado à rota local. */
export interface PedidoEstagio {
  repo: string;
  stage: string;
  issue?: number;
  pullRequest?: number;
  sha: string;
  prompt?: string;
}

/** Issue mínima que o gatilho precisa. */
export interface IssueGatilho {
  number: number;
  title?: string;
  body?: string | null;
  labels: Array<{ name?: string }>;
  updated_at?: string;
}

/** Pull request mínimo que o gatilho precisa. */
export interface PullGatilho {
  number: number;
  state?: string;
  draft?: boolean;
  head?: { sha?: string };
}

/**
 * Prompt do Implementador a partir da issue (mesmo texto do webhook).
 *
 * @param issue - Issue com título e corpo.
 */
export function promptDaIssue(issue: IssueGatilho): string {
  return [
    `Implemente a issue ${issue.number}: ${issue.title ?? ''}`.trim(),
    '',
    issue.body ?? '(sem descrição)',
    '',
    'Leia AGENTS.md e as skills aplicáveis antes de editar. Entregue a menor mudança que satisfaz a issue, com testes, e abra o PR.',
  ].join('\n');
}

/**
 * Monta os pedidos de estágio a partir das issues abertas.
 *
 * @param repo - `owner/repo`.
 * @param issues - Issues abertas com labels.
 */
export function pedidosDasIssues(repo: string, issues: readonly IssueGatilho[]): PedidoEstagio[] {
  const pedidos: PedidoEstagio[] = [];

  for (const issue of issues) {
    const labels = issue.labels.flatMap((label) => (label.name ? [label.name] : []));
    const stage = estagioDaIssue(labels);
    if (!stage) continue;
    pedidos.push({
      repo,
      stage,
      issue: issue.number,
      sha: issue.updated_at ?? `issue-${issue.number}`,
      ...(stage === 'implement' ? { prompt: promptDaIssue(issue) } : {}),
    });
  }

  return pedidos;
}

/**
 * Monta os pedidos de revisão a partir dos PRs abertos (não rascunho).
 *
 * @param repo - `owner/repo`.
 * @param pulls - Pull requests abertos.
 */
export function pedidosDosPulls(repo: string, pulls: readonly PullGatilho[]): PedidoEstagio[] {
  return pulls
    .filter((pull) => pull.state !== 'closed' && !pull.draft && pull.head?.sha)
    .map((pull) => ({
      repo,
      stage: 'review',
      pullRequest: pull.number,
      sha: pull.head?.sha as string,
    }));
}

/**
 * Chave estável de deduplicação de um pedido.
 *
 * @param pedido - Pedido de estágio.
 */
export function chaveDoPedido(pedido: PedidoEstagio): string {
  const alvo = pedido.issue ? `issue-${pedido.issue}` : `pr-${pedido.pullRequest}`;
  return `${pedido.repo}:${pedido.stage}:${alvo}:${pedido.sha}`;
}
