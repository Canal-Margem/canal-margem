/**
 * Contratos versionados dos agentes da fábrica.
 *
 * O envelope de entrada leva só o necessário para a tarefa; o de saída exige
 * evidência para qualquer conclusão. Ver docs/05-plano-fabrica-autonoma.md, E.1-E.2.
 */

export const VERSAO_CONTRATO = 'agent.v1' as const;

const STATUS_SAIDA = ['done', 'blocked', 'needs_human', 'failed'] as const;
export type StatusSaida = (typeof STATUS_SAIDA)[number];

const DESTINOS = [
  'planejador',
  'implementador',
  'revisor-codigo',
  'revisor-editorial',
  'verificador-qualidade',
  'gestor-entrega',
  'humano',
] as const;
export type Destino = (typeof DESTINOS)[number];

export interface OrcamentoAgente {
  tokens: number;
  minutes: number;
}

export interface EntradaAgente {
  contract: typeof VERSAO_CONTRATO;
  run_id: string;
  task_id: string;
  agent: string;
  objective: string;
  source: { type: string; url?: string };
  repo: { full_name: string; base_sha: string };
  inputs: Record<string, string>;
  constraints: string[];
  acceptance: string[];
  evidence_required: string[];
  output_schema: string;
  budget: OrcamentoAgente;
  deadline: string;
}

export interface Evidencia {
  claim: string;
  source: string;
}

export interface ArtefatoSaida {
  kind: string;
  uri: string;
}

export interface SaidaAgente {
  contract: typeof VERSAO_CONTRATO;
  status: StatusSaida;
  summary: string;
  artifacts: ArtefatoSaida[];
  evidence: Evidencia[];
  decisions: string[];
  open_questions: string[];
  next: Destino | null;
  cost: { tokens: number; minutes: number };
}

export type ResultadoValidacao<T> = { ok: true; valor: T } | { ok: false; erros: string[] };

function ehObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function textoNaoVazio(valor: unknown): valor is string {
  return typeof valor === 'string' && valor.trim().length > 0;
}

function listaDeTextos(valor: unknown): valor is string[] {
  return Array.isArray(valor) && valor.every(textoNaoVazio);
}

function numeroNaoNegativo(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isFinite(valor) && valor >= 0;
}

function validarOrcamento(valor: unknown, erros: string[], campo: string): void {
  if (!ehObjeto(valor)) {
    erros.push(`${campo} ausente`);
    return;
  }
  if (!numeroNaoNegativo(valor.tokens) || valor.tokens === 0)
    erros.push(`${campo}.tokens inválido`);
  if (!numeroNaoNegativo(valor.minutes) || valor.minutes === 0) {
    erros.push(`${campo}.minutes inválido`);
  }
}

export function validarEntrada(valor: unknown): ResultadoValidacao<EntradaAgente> {
  if (!ehObjeto(valor)) return { ok: false, erros: ['entrada precisa ser um objeto'] };

  const erros: string[] = [];
  if (valor.contract !== VERSAO_CONTRATO) erros.push(`contract deve ser ${VERSAO_CONTRATO}`);

  for (const campo of [
    'run_id',
    'task_id',
    'agent',
    'objective',
    'output_schema',
    'deadline',
  ] as const) {
    if (!textoNaoVazio(valor[campo])) erros.push(`${campo} ausente`);
  }

  if (!ehObjeto(valor.source) || !textoNaoVazio(valor.source.type))
    erros.push('source.type ausente');
  if (
    !ehObjeto(valor.repo) ||
    !textoNaoVazio(valor.repo.full_name) ||
    !textoNaoVazio(valor.repo.base_sha)
  ) {
    erros.push('repo.full_name e repo.base_sha são obrigatórios');
  }

  if (!ehObjeto(valor.inputs)) erros.push('inputs precisa ser um objeto');
  for (const campo of ['constraints', 'acceptance', 'evidence_required'] as const) {
    if (!listaDeTextos(valor[campo])) erros.push(`${campo} precisa ser lista de textos`);
  }
  validarOrcamento(valor.budget, erros, 'budget');

  return erros.length === 0
    ? { ok: true, valor: valor as unknown as EntradaAgente }
    : { ok: false, erros };
}

export function validarSaida(valor: unknown): ResultadoValidacao<SaidaAgente> {
  if (!ehObjeto(valor)) return { ok: false, erros: ['saída precisa ser um objeto'] };

  const erros: string[] = [];
  if (valor.contract !== VERSAO_CONTRATO) erros.push(`contract deve ser ${VERSAO_CONTRATO}`);
  if (!STATUS_SAIDA.includes(valor.status as StatusSaida)) {
    erros.push(`status deve ser um de ${STATUS_SAIDA.join(', ')}`);
  }
  if (!textoNaoVazio(valor.summary)) erros.push('summary ausente');

  if (!Array.isArray(valor.artifacts)) erros.push('artifacts precisa ser lista');
  if (
    !Array.isArray(valor.decisions) ||
    !valor.decisions.every((item) => typeof item === 'string')
  ) {
    erros.push('decisions precisa ser lista de textos');
  }
  if (!Array.isArray(valor.open_questions)) erros.push('open_questions precisa ser lista');

  const evidencia = valor.evidence;
  if (
    !Array.isArray(evidencia) ||
    !evidencia.every(
      (item) => ehObjeto(item) && textoNaoVazio(item.claim) && textoNaoVazio(item.source),
    )
  ) {
    erros.push('evidence precisa ser lista de {claim, source}');
  } else if (valor.status === 'done' && evidencia.length === 0) {
    erros.push('done sem evidência é inválido');
  }

  if (valor.next !== null && !DESTINOS.includes(valor.next as Destino)) {
    erros.push(`next deve ser null ou um de ${DESTINOS.join(', ')}`);
  }

  if (
    !ehObjeto(valor.cost) ||
    !numeroNaoNegativo(valor.cost.tokens) ||
    !numeroNaoNegativo(valor.cost.minutes)
  ) {
    erros.push('cost precisa de tokens e minutes não negativos');
  }

  return erros.length === 0
    ? { ok: true, valor: valor as unknown as SaidaAgente }
    : { ok: false, erros };
}

export function saidaValida(valor: unknown): valor is SaidaAgente {
  return validarSaida(valor).ok;
}
