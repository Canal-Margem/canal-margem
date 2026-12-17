/**
 * Regras puras dos gatilhos locais: transformam o estado do GitHub em
 * pedidos de estágio para a rota local `/tarefa`.
 *
 * Sem dependência de runtime, para rodar no CLI e nos testes.
 */

/** Estágios que podem partir de uma issue. */
export type EstagioIssue = 'triage' | 'curate' | 'plan' | 'implement';

/** Labels do pipeline, da primeira à última etapa. */
export const LABELS_PIPELINE = [
  'para-curadoria',
  'para-planejamento',
  'pronto-para-implementar',
] as const;

/** Label de escalonamento humano: não deve ser triada de novo. */
export const LABEL_HUMANO = 'aguardando-humano';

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

/**
 * Issue aberta sem label de pipeline (nem `aguardando-humano`/`hold`) deve
 * passar pela triagem. O Triador sempre termina aplicando `para-curadoria` ou
 * `aguardando-humano`, então uma triagem concluída não volta ao estágio; só
 * falha antes de aplicar a label permanece elegível para retry.
 *
 * @param labels - Labels atuais da issue.
 */
export function precisaTriagem(labels: readonly string[]): boolean {
  if (labels.includes(LABEL_HUMANO) || labels.includes('hold')) return false;
  return !LABELS_PIPELINE.some((label) => labels.includes(label));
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
  labels?: Array<{ name?: string }>;
}

/** Prompt do Implementador a partir da issue (mesmo texto do webhook). */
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
 * Issues sem label de pipeline entram como `triage`; as que já estão no
 * pipeline seguem para `curate`/`plan`/`implement`.
 *
 * @param repo - `owner/repo`.
 * @param issues - Issues abertas com labels.
 */
export function pedidosDasIssues(repo: string, issues: readonly IssueGatilho[]): PedidoEstagio[] {
  const pedidos: PedidoEstagio[] = [];

  for (const issue of issues) {
    const labels = issue.labels.flatMap((label) => (label.name ? [label.name] : []));
    const sha = issue.updated_at ?? `issue-${issue.number}`;
    const stage = estagioDaIssue(labels);
    if (stage) {
      pedidos.push({
        repo,
        stage,
        issue: issue.number,
        sha,
        ...(stage === 'implement' ? { prompt: promptDaIssue(issue) } : {}),
      });
      continue;
    }
    if (precisaTriagem(labels)) {
      pedidos.push({ repo, stage: 'triage', issue: issue.number, sha });
    }
  }

  return pedidos;
}

/**
 * Monta pedidos de revisão a partir dos PRs abertos (não rascunho).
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

/** Estado observado de um PR para detectar transições de `hold` no modo local. */
export interface EstadoPr {
  hold: boolean;
  sha: string;
}

/**
 * Dispara a Entrega quando `hold` aparece ou é removido, ou quando um PR já
 * contém `hold` na primeira observação. Sem webhook, é isso que invalida o
 * auto-merge/gate ao adicionar `hold` e reavalia ao remover.
 *
 * @param repo - `owner/repo`.
 * @param pulls - PRs abertos coletados no ciclo.
 * @param anteriores - Estado dos PRs no ciclo anterior.
 */
export function pedidosDeEntregaPorHold(
  repo: string,
  pulls: readonly PullGatilho[],
  anteriores: Readonly<Record<string, EstadoPr>>,
): { pedidos: PedidoEstagio[]; estados: Record<string, EstadoPr> } {
  const pedidos: PedidoEstagio[] = [];
  const estados: Record<string, EstadoPr> = {};

  for (const pull of pulls) {
    if (pull.state !== 'open' || pull.draft || !pull.head?.sha) continue;
    const labels = (pull.labels ?? []).flatMap((label) => (label.name ? [label.name] : []));
    const hold = labels.includes('hold');
    const chave = String(pull.number);
    const anterior = anteriores[chave];
    const transicionou = anterior ? anterior.hold !== hold : hold;
    if (transicionou) {
      pedidos.push({
        repo,
        stage: 'deliver',
        pullRequest: pull.number,
        sha: pull.head.sha,
      });
    }
    estados[chave] = { hold, sha: pull.head.sha };
  }

  return { pedidos, estados };
}

/**
 * Avança o estado por PR depois do ciclo, sem perder transições que falharam.
 *
 * Se o despacho da transição de `hold` falhou, mantém o estado anterior; na
 * primeira observação (sem estado anterior), omite a chave para que o próximo
 * ciclo detecte a transição de novo. Sem falha, grava o estado atual.
 *
 * @param anteriores - Estado persistido do ciclo anterior.
 * @param estados - Estado observado neste ciclo.
 * @param pedidos - Pedidos de `deliver` gerados pelas transições deste ciclo.
 * @param falhou - Indica se o despacho de um pedido falhou.
 */
export function estadosAposCiclo(
  anteriores: Readonly<Record<string, EstadoPr>>,
  estados: Readonly<Record<string, EstadoPr>>,
  pedidos: readonly PedidoEstagio[],
  falhou: (pedido: PedidoEstagio) => boolean,
): Record<string, EstadoPr> {
  const proximos: Record<string, EstadoPr> = {};
  for (const [chave, atual] of Object.entries(estados)) {
    const pedido = pedidos.find((item) => item.pullRequest === Number(chave));
    if (pedido && falhou(pedido)) {
      const anterior = anteriores[chave];
      if (anterior) proximos[chave] = anterior;
      continue;
    }
    proximos[chave] = atual;
  }
  return proximos;
}

/**
 * Filtra pedidos já vistos no processo. `deliver` não é deduplicado por SHA:
 * adicionar e remover `hold` sem novo commit gera duas transições com o mesmo
 * SHA, e o estado por PR já garante uma transição por mudança real.
 *
 * @param pedidos - Pedidos do ciclo.
 * @param vistos - Chaves já despachadas neste processo (mutado).
 */
export function filtrarPedidosNovos(
  pedidos: readonly PedidoEstagio[],
  vistos: Set<string>,
): PedidoEstagio[] {
  return pedidos.filter((pedido) => {
    if (pedido.stage === 'deliver') return true;
    const chave = chaveDoPedido(pedido);
    if (vistos.has(chave)) return false;
    vistos.add(chave);
    return true;
  });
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

/** Remove o pedido falho de `vistos` para que o próximo ciclo o despache de novo. */
export function esquecerPedidoFalho(pedido: PedidoEstagio, vistos: Set<string>): void {
  if (pedido.stage !== 'deliver') vistos.delete(chaveDoPedido(pedido));
}
