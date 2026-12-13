/**
 * Validações puras dos pedidos do Worker do sandbox.
 *
 * Ficam fora do `index.ts` para serem testadas sem carregar as classes de
 * Durable Object e Container.
 */

export interface PedidoAgente {
  tarefa: string;
  token: string;
  prompt: string;
  modelo?: string;
  passos?: number;
  timeoutMs?: number;
  maxTokens?: number;
  maxCusto?: number;
}

export interface PedidoClone {
  tarefa: string;
  repo: string;
  token: string;
  dir?: string;
  branch?: string;
  depth?: number;
  /** Clona uma branch já existente (correção) em vez de criar uma nova. */
  existente?: boolean;
}

export interface PedidoPush {
  tarefa: string;
  repo: string;
  token: string;
  branch: string;
}

const REPO_VALIDO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const SEGMENTO_VALIDO = /^[\w.-]+$/;
const BRANCH_VALIDA = /^[A-Za-z0-9._/-]+$/;
const MODELO_VALIDO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

/** Aceita só caminhos dentro de /workspace, sem `.` ou `..` em nenhum segmento. */
function dirValido(dir: string): boolean {
  const partes = dir.split('/');
  return (
    partes[0] === '' &&
    partes[1] === 'workspace' &&
    partes.length > 2 &&
    partes.slice(2).every((parte) => SEGMENTO_VALIDO.test(parte) && parte !== '.' && parte !== '..')
  );
}

export function erroNoAgente(pedido: Partial<PedidoAgente>): string | null {
  if (!pedido.tarefa?.trim()) return 'tarefa_obrigatoria';
  if (!pedido.token) return 'token_obrigatorio';
  if (!pedido.prompt?.trim()) return 'prompt_obrigatorio';
  if (pedido.modelo !== undefined && !MODELO_VALIDO.test(pedido.modelo)) return 'modelo_invalido';
  if (
    pedido.passos !== undefined &&
    (!Number.isInteger(pedido.passos) || pedido.passos < 1 || pedido.passos > 200)
  )
    return 'passos_invalidos';
  if (
    pedido.timeoutMs !== undefined &&
    (!Number.isInteger(pedido.timeoutMs) ||
      pedido.timeoutMs < 1_000 ||
      pedido.timeoutMs > 1_800_000)
  )
    return 'timeout_invalido';
  if (
    pedido.maxTokens !== undefined &&
    (!Number.isInteger(pedido.maxTokens) || pedido.maxTokens < 0)
  )
    return 'max_tokens_invalido';
  if (pedido.maxCusto !== undefined && (!Number.isFinite(pedido.maxCusto) || pedido.maxCusto < 0))
    return 'max_custo_invalido';
  return null;
}

export function erroNoClone(pedido: Partial<PedidoClone>): string | null {
  if (!pedido.tarefa?.trim()) return 'tarefa_obrigatoria';
  if (!pedido.repo || !REPO_VALIDO.test(pedido.repo)) return 'repo_invalido';
  if (!pedido.token) return 'token_obrigatorio';
  if (pedido.dir !== undefined && !dirValido(pedido.dir)) return 'dir_invalido';
  if (
    pedido.branch !== undefined &&
    (!BRANCH_VALIDA.test(pedido.branch) || pedido.branch.startsWith('-'))
  )
    return 'branch_invalida';
  if (
    pedido.depth !== undefined &&
    (!Number.isInteger(pedido.depth) || pedido.depth < 1 || pedido.depth > 100)
  )
    return 'depth_invalido';
  return null;
}

export function erroNoPush(pedido: Partial<PedidoPush>): string | null {
  if (!pedido.tarefa?.trim()) return 'tarefa_obrigatoria';
  if (!pedido.repo || !REPO_VALIDO.test(pedido.repo)) return 'repo_invalido';
  if (!pedido.token) return 'token_obrigatorio';
  if (!pedido.branch || !BRANCH_VALIDA.test(pedido.branch) || pedido.branch.startsWith('-'))
    return 'branch_invalida';
  return null;
}
