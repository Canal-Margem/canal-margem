import { gravarArtefato } from './artifacts';
import { bater } from './batedor';
import { CONTROLE_EDITORIAL, fabricaPausada, lerControle } from './controls';
import { curarIssue } from './curador';
import { revisarEditorial } from './editorial';
import { gerirEntrega, invalidarAutoMergeSeHold } from './entrega';
import type { Env } from './env';
import { AguardandoCi } from './espera';
import { executarERegistrar, podePromover, registrarAutonomiaEditorial } from './evals';
import { CASOS } from './evals-casos';
import { implementar } from './implementador';
import type { ExecutorModelo } from './model';
import { auditar, log } from './observability';
import { planejarIssue } from './planner';
import { verificarQualidade } from './qa';
import { revisarPullRequest } from './reviewer';
import { triarIssue } from './triador';

export type EstadoTarefa =
  | 'recebida'
  | 'em_execucao'
  | 'aguardando_retry'
  | 'aguardando_ci'
  | 'aguardando_humano'
  | 'pausada'
  | 'concluida'
  | 'bloqueada';

export interface Tarefa {
  id: string;
  repo: string;
  pullRequest: number;
  issue: number | null;
  sha: string;
  stage: string;
  state: EstadoTarefa;
  attempt: number;
  createdAt: string;
  updatedAt: string;
  nextAlarmAt: string | null;
  lastError: string | null;
  failUntilAttempt: number;
  prompt: string | null;
  fontes: string[] | null;
  budgetMinutes: number | null;
  budgetTokens: number | null;
  budgetCost: number | null;
  rodada: number;
  esperasCi: number;
}

export interface RespostaTarefa {
  ok: boolean;
  state?: EstadoTarefa;
  idempotente?: boolean;
  pausado?: boolean;
  bloqueado?: boolean;
  motivo?: string;
  retryAfter?: string;
  attempt?: number;
  erro?: string;
  artifactKey?: string;
  nextAlarmAt?: string | null;
}

interface Lock {
  owner: string;
  stageKey: string;
  expiresAt: string;
}

interface Etapa {
  status: 'done';
  attempt: number;
  finishedAt: string;
  artifactKey: string | null;
}

interface InvalidacaoSeguranca {
  repo: string;
  pullRequest: number;
  sha: string;
  motivo: string;
  tentativa: number;
  alarmeTarefa: number | null;
}

interface EntradaTarefa {
  id: string;
  repo: string;
  pullRequest: number;
  issue?: number;
  sha: string;
  stage: string;
  failUntilAttempt: number;
  prompt?: string;
  fontes?: string[];
  budgetMinutes?: number;
  budgetTokens?: number;
  budgetCost?: number;
  rodada?: number;
  seguranca?: boolean;
  motivoSeguranca?: string;
}

class OrcamentoExcedido extends Error {}

interface ProximaEtapa {
  tipo: 'executar' | 'escalar';
  stage?: string;
  rodada?: number;
  prompt?: string;
  esperaMs?: number;
}

const CHAVE_TAREFA = 'task';
const CHAVE_LOCK = 'lock';
const CHAVE_DELIVER_PENDENTE = 'deliver_pendente';
const CHAVE_REVIEW_PENDENTE = 'review_pendente';
const CHAVE_INVALIDACAO_SEGURANCA = 'invalidacao_seguranca';
const MAX_TENTATIVAS = 3;
const DURACAO_LOCK_MS = 60_000;
const BACKOFF_MS = [5_000, 30_000, 120_000];
const MAX_RODADAS_CORRECAO = 3;
const MAX_ESPERAS_CI = 12;
const CI_ESPERA_MS = 5 * 60_000;
const CORRECAO_ESPERA_MS = 2_000;

const ESTADOS_AUTOMATICOS = new Set<EstadoTarefa>([
  'recebida',
  'em_execucao',
  'aguardando_retry',
  'aguardando_ci',
]);
const ESTAGIOS_COM_DELIVER_PENDENTE = new Set(['review', 'editorial', 'qa', 'implement']);
const ESTAGIOS_COM_REVIEW_PENDENTE = new Set(['editorial', 'qa', 'implement']);

function deveAdiarDeliver(tarefa: Tarefa, proximoEstagio: string): boolean {
  if (proximoEstagio !== 'deliver' || tarefa.stage === 'deliver') return false;
  if (!ESTADOS_AUTOMATICOS.has(tarefa.state)) return false;
  return ESTAGIOS_COM_DELIVER_PENDENTE.has(tarefa.stage);
}

function deveAdiarReview(tarefa: Tarefa, proximoEstagio: string): boolean {
  if (proximoEstagio !== 'review' || tarefa.stage === 'review') return false;
  if (!ESTADOS_AUTOMATICOS.has(tarefa.state)) return false;
  return ESTAGIOS_COM_REVIEW_PENDENTE.has(tarefa.stage);
}

function ehObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function lerEntradaTarefa(valor: unknown): EntradaTarefa {
  if (!ehObjeto(valor)) throw new Error('tarefa inválida: esperado objeto');
  const { id, repo, sha } = valor;
  const pullRequest = valor.pullRequest;
  if (typeof id !== 'string' || !id) throw new Error('tarefa inválida: id');
  if (typeof repo !== 'string' || !repo) throw new Error('tarefa inválida: repo');
  if (typeof sha !== 'string' || !sha) throw new Error('tarefa inválida: sha');
  if (typeof pullRequest !== 'number' || !Number.isInteger(pullRequest)) {
    throw new Error('tarefa inválida: pullRequest');
  }
  return {
    id,
    repo,
    pullRequest,
    issue: typeof valor.issue === 'number' && valor.issue > 0 ? Math.floor(valor.issue) : undefined,
    sha,
    stage: typeof valor.stage === 'string' && valor.stage ? valor.stage : 'echo',
    failUntilAttempt:
      typeof valor.failUntilAttempt === 'number' && valor.failUntilAttempt > 0
        ? Math.floor(valor.failUntilAttempt)
        : 0,
    prompt: typeof valor.prompt === 'string' && valor.prompt ? valor.prompt : undefined,
    fontes: Array.isArray(valor.fontes)
      ? valor.fontes
          .filter((fonte): fonte is string => typeof fonte === 'string' && !!fonte)
          .slice(0, 10)
      : undefined,
    budgetMinutes:
      typeof valor.budgetMinutes === 'number' && valor.budgetMinutes > 0
        ? Math.floor(valor.budgetMinutes)
        : undefined,
    budgetTokens:
      typeof valor.budgetTokens === 'number' && valor.budgetTokens > 0
        ? Math.floor(valor.budgetTokens)
        : undefined,
    budgetCost:
      typeof valor.budgetCost === 'number' && valor.budgetCost > 0 ? valor.budgetCost : undefined,
    rodada:
      typeof valor.rodada === 'number' && valor.rodada >= 0 ? Math.floor(valor.rodada) : undefined,
    seguranca: valor.seguranca === true,
    motivoSeguranca:
      typeof valor.motivoSeguranca === 'string' && valor.motivoSeguranca
        ? valor.motivoSeguranca
        : undefined,
  };
}

/**
 * Estado durável de uma tarefa da fábrica.
 *
 * Serializa a execução por tarefa (lock), persiste cada etapa no SQLite do
 * objeto e retoma por alarme depois de falha transitória ou pausa de cota.
 * O orquestrador determinístico fica no Worker; este objeto não decide
 * política.
 */
export class JobAgent implements DurableObject {
  private readonly executor: ExecutorModelo;
  private filaEnfileiramento: Promise<void> = Promise.resolve();
  private readonly execucoesAtivas = new Map<string, number>();

  constructor(
    private readonly state: DurableObjectState,
    private readonly env: Env,
    deps: { executor?: ExecutorModelo } = {},
  ) {
    this.executor = deps.executor ?? {
      async executar(prompt) {
        const { criarExecutorOpenCode } = await import('./model');
        return criarExecutorOpenCode(env, state.storage).executar(prompt);
      },
    };
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    try {
      if (request.method === 'POST' && url.pathname === '/task') {
        const resultado = await this.receber(await request.json());
        return Response.json(resultado, { status: statusDaResposta(resultado) });
      }
      if (request.method === 'POST' && url.pathname === '/enqueue') {
        const resultado = await this.enfileirar(await request.json());
        return Response.json(resultado, { status: statusDaResposta(resultado) });
      }
      if (request.method === 'POST' && url.pathname === '/pause') {
        await this.pausar();
        return Response.json(await this.lerTarefa());
      }
      if (request.method === 'POST' && url.pathname === '/resume') {
        const resultado = await this.retomar();
        return Response.json(resultado, { status: statusDaResposta(resultado) });
      }
      if (request.method === 'GET' && url.pathname === '/state') {
        return Response.json(await this.lerTarefa());
      }
      if (request.method === 'POST' && url.pathname === '/spike') {
        const corpo = (await request.json().catch(() => ({}))) as { prompt?: string };
        const resultado = await this.executor.executar(
          corpo.prompt ?? 'Responda apenas com a palavra: ok',
        );
        return Response.json({ ok: true, ...resultado });
      }
      return Response.json({ error: 'rota_desconhecida' }, { status: 404 });
    } catch (erro) {
      const mensagem = erro instanceof Error ? erro.message : String(erro);
      log({ event: 'do.erro', level: 'error', erro: mensagem });
      return Response.json({ error: 'falha_interna', detalhe: mensagem }, { status: 500 });
    }
  }

  async alarm(): Promise<void> {
    const seguranca = await this.state.storage.get<InvalidacaoSeguranca>(
      CHAVE_INVALIDACAO_SEGURANCA,
    );
    if (seguranca) {
      const resultado = await invalidarAutoMergeSeHold(this.env, {
        repo: seguranca.repo,
        pullRequest: seguranca.pullRequest,
        sha: seguranca.sha,
        motivo: seguranca.motivo,
      }).catch((erro: unknown) => ({
        ok: false,
        erro: erro instanceof Error ? erro.message : String(erro),
      }));
      if (!resultado.ok) {
        const atual = await this.state.storage.get<InvalidacaoSeguranca>(
          CHAVE_INVALIDACAO_SEGURANCA,
        );
        const base = atual ?? seguranca;
        const tentativa = base.tentativa + 1;
        if (tentativa < MAX_TENTATIVAS) {
          await this.state.storage.put<InvalidacaoSeguranca>(CHAVE_INVALIDACAO_SEGURANCA, {
            ...base,
            tentativa,
          });
          const espera = BACKOFF_MS[Math.min(tentativa - 1, BACKOFF_MS.length - 1)] ?? 5_000;
          await this.state.storage.setAlarm(Date.now() + espera);
          log({
            event: 'seguranca.invalidacao_falhou',
            level: 'warn',
            pr: base.pullRequest,
            tentativa,
            erro: resultado.erro,
          });
          return;
        }
        log({
          event: 'seguranca.invalidacao_esgotada',
          level: 'error',
          pr: seguranca.pullRequest,
          erro: resultado.erro,
        });
      }
      const atualizada = await this.state.storage.get<InvalidacaoSeguranca>(
        CHAVE_INVALIDACAO_SEGURANCA,
      );
      await this.state.storage.delete(CHAVE_INVALIDACAO_SEGURANCA);
      const tarefaPos = await this.lerTarefa();
      if (tarefaPos && this.estaExecutandoLocalmente(tarefaPos)) return;
      const alarmeTarefa = atualizada ? atualizada.alarmeTarefa : seguranca.alarmeTarefa;
      if (alarmeTarefa !== null && alarmeTarefa > Date.now()) {
        await this.state.storage.setAlarm(alarmeTarefa);
        return;
      }
      await this.state.storage.deleteAlarm();
    }

    const tarefa = await this.lerTarefa();
    const estados = new Set(['recebida', 'aguardando_retry', 'aguardando_ci', 'em_execucao']);
    if (!tarefa || !estados.has(tarefa.state)) return;
    if (this.estaExecutandoLocalmente(tarefa)) return;
    await this.executar(tarefa);
  }

  private async agendarAlarmeTarefa(quando: number): Promise<void> {
    const seguranca = await this.state.storage.get<InvalidacaoSeguranca>(
      CHAVE_INVALIDACAO_SEGURANCA,
    );
    if (seguranca) {
      await this.state.storage.put<InvalidacaoSeguranca>(CHAVE_INVALIDACAO_SEGURANCA, {
        ...seguranca,
        alarmeTarefa: quando,
      });
      if ((await this.state.storage.getAlarm()) === null) {
        await this.state.storage.setAlarm(Date.now() + 500);
      }
      return;
    }
    await this.state.storage.setAlarm(quando);
  }

  private async limparAlarmeTarefa(): Promise<void> {
    const seguranca = await this.state.storage.get<InvalidacaoSeguranca>(
      CHAVE_INVALIDACAO_SEGURANCA,
    );
    if (seguranca) {
      await this.state.storage.put<InvalidacaoSeguranca>(CHAVE_INVALIDACAO_SEGURANCA, {
        ...seguranca,
        alarmeTarefa: null,
      });
      if ((await this.state.storage.getAlarm()) === null) {
        await this.state.storage.setAlarm(Date.now() + 500);
      }
      return;
    }
    await this.state.storage.deleteAlarm();
  }

  private async receber(valor: unknown): Promise<RespostaTarefa> {
    return this.executar(await this.preparar(valor));
  }

  private serializarEnfileiramento<T>(operacao: () => Promise<T>): Promise<T> {
    const resultado = this.filaEnfileiramento.then(operacao, operacao);
    this.filaEnfileiramento = resultado.then(
      () => undefined,
      () => undefined,
    );
    return resultado;
  }

  /**
   * Agenda a etapa no alarme em vez de executá-la na requisição do chamador.
   * É o caminho do webhook: o trabalho sobrevive ao fim do contexto HTTP.
   */
  private enfileirar(valor: unknown): Promise<RespostaTarefa> {
    return this.serializarEnfileiramento(() => this.enfileirarInterno(valor));
  }

  private async enfileirarInterno(valor: unknown): Promise<RespostaTarefa> {
    const entrada = lerEntradaTarefa(valor);
    const resposta = await this.enfileirarEntrada(valor, entrada);
    if (entrada.seguranca && entrada.stage === 'deliver') {
      await this.agendarInvalidacaoSeguranca(entrada);
    }
    return resposta;
  }

  private async agendarInvalidacaoSeguranca(entrada: EntradaTarefa): Promise<void> {
    const existente = await this.state.storage.get<InvalidacaoSeguranca>(
      CHAVE_INVALIDACAO_SEGURANCA,
    );
    const alarmeAtual = await this.state.storage.getAlarm();
    const alarmeTarefa = existente ? existente.alarmeTarefa : alarmeAtual;
    await this.state.storage.put<InvalidacaoSeguranca>(CHAVE_INVALIDACAO_SEGURANCA, {
      repo: entrada.repo,
      pullRequest: entrada.pullRequest,
      sha: entrada.sha,
      motivo: entrada.motivoSeguranca ?? 'hold adicionado ao PR',
      tentativa: existente ? existente.tentativa : 0,
      alarmeTarefa: alarmeTarefa ?? null,
    });
    await this.state.storage.setAlarm(Date.now() + 500);
  }

  private async enfileirarEntrada(valor: unknown, entrada: EntradaTarefa): Promise<RespostaTarefa> {
    const existente = await this.lerTarefa();
    if (existente?.state === 'pausada') {
      if (entrada.stage === 'deliver') {
        await this.state.storage.put(CHAVE_DELIVER_PENDENTE, true);
        return { ok: true, state: 'pausada', idempotente: true, motivo: 'deliver_agendado' };
      }
      if (entrada.stage === 'review') {
        await this.state.storage.put(CHAVE_REVIEW_PENDENTE, true);
        return { ok: true, state: 'pausada', idempotente: true, motivo: 'review_agendado' };
      }
      return { ok: false, pausado: true, state: 'pausada', motivo: 'tarefa_pausada' };
    }

    if (existente?.state === 'em_execucao') {
      if (!this.estaExecutandoLocalmente(existente)) {
        await this.agendarAlarmeTarefa(Date.now() + 500);
      }
      if (entrada.stage === existente.stage && entrada.stage !== 'deliver') {
        return { ok: true, state: existente.state, idempotente: true, motivo: 'em_execucao' };
      }
      if (entrada.stage === 'deliver') {
        await this.state.storage.put(CHAVE_DELIVER_PENDENTE, true);
        return {
          ok: true,
          state: existente.state,
          idempotente: true,
          motivo: 'deliver_agendado',
        };
      }
      if (entrada.stage === 'review') {
        await this.state.storage.put(CHAVE_REVIEW_PENDENTE, true);
        return {
          ok: true,
          state: existente.state,
          idempotente: true,
          motivo: 'review_agendado',
        };
      }
      if (entrada.stage === 'echo') {
        return { ok: true, state: existente.state, idempotente: true, motivo: 'em_execucao' };
      }
      return {
        ok: false,
        bloqueado: true,
        state: existente.state,
        motivo: 'em_execucao',
      };
    }

    if (existente?.state === 'aguardando_humano') {
      if (entrada.stage === 'deliver' || entrada.stage === 'review') {
        if (existente.stage === entrada.stage) {
          await this.state.storage.delete(
            `stage:${entrada.stage}:${existente.sha}:${existente.rodada}`,
          );
          await this.state.storage.delete(
            entrada.stage === 'deliver' ? CHAVE_DELIVER_PENDENTE : CHAVE_REVIEW_PENDENTE,
          );
          existente.state = 'recebida';
          existente.attempt = 0;
          existente.nextAlarmAt = null;
          existente.updatedAt = new Date().toISOString();
          await this.salvar(existente);
          await this.agendarAlarmeTarefa(Date.now() + 500);
          return { ok: true, state: 'recebida', motivo: `${entrada.stage}_reaberto` };
        }
        await this.state.storage.put(
          entrada.stage === 'deliver' ? CHAVE_DELIVER_PENDENTE : CHAVE_REVIEW_PENDENTE,
          true,
        );
        return {
          ok: true,
          state: existente.state,
          idempotente: true,
          motivo: `${entrada.stage}_agendado`,
        };
      }
      return {
        ok: false,
        bloqueado: true,
        state: existente.state,
        motivo: 'aguardando_humano',
      };
    }

    if (existente && deveAdiarReview(existente, entrada.stage)) {
      await this.state.storage.put(CHAVE_REVIEW_PENDENTE, true);
      if ((await this.state.storage.getAlarm()) === null) {
        await this.agendarAlarmeTarefa(Date.now() + 500);
      }
      return {
        ok: true,
        state: existente.state,
        idempotente: true,
        motivo: 'review_agendado',
      };
    }

    if (existente && deveAdiarDeliver(existente, entrada.stage)) {
      await this.state.storage.put(CHAVE_DELIVER_PENDENTE, true);
      if ((await this.state.storage.getAlarm()) === null) {
        await this.agendarAlarmeTarefa(Date.now() + 500);
      }
      return {
        ok: true,
        state: existente.state,
        idempotente: true,
        motivo: 'deliver_agendado',
      };
    }

    if (existente && entrada.stage === 'review') {
      await this.limparCachesRevisao(existente);
    }

    const tarefa = await this.preparar(valor);
    tarefa.state = 'recebida';
    tarefa.updatedAt = new Date().toISOString();
    await this.salvar(tarefa);
    await this.agendarAlarmeTarefa(Date.now() + 500);
    return { ok: true, state: 'recebida' };
  }

  private async preparar(valor: unknown): Promise<Tarefa> {
    const entrada = lerEntradaTarefa(valor);
    const agora = new Date().toISOString();
    const existente = await this.lerTarefa();
    if (entrada.stage === 'deliver') {
      await this.state.storage.delete(CHAVE_DELIVER_PENDENTE);
    }
    const tarefa: Tarefa = existente ?? {
      id: entrada.id,
      repo: entrada.repo,
      pullRequest: entrada.pullRequest,
      issue: entrada.issue ?? null,
      sha: entrada.sha,
      stage: entrada.stage,
      state: 'recebida',
      attempt: 0,
      createdAt: agora,
      updatedAt: agora,
      nextAlarmAt: null,
      lastError: null,
      failUntilAttempt: entrada.failUntilAttempt,
      prompt: entrada.prompt ?? null,
      fontes: entrada.fontes ?? null,
      budgetMinutes: entrada.budgetMinutes ?? null,
      budgetTokens: entrada.budgetTokens ?? null,
      budgetCost: entrada.budgetCost ?? null,
      rodada: 0,
      esperasCi: 0,
    };

    tarefa.stage = entrada.stage;
    if (entrada.issue) tarefa.issue = entrada.issue;
    if (entrada.failUntilAttempt > 0) tarefa.failUntilAttempt = entrada.failUntilAttempt;
    if (entrada.prompt) tarefa.prompt = entrada.prompt;
    if (entrada.fontes) tarefa.fontes = entrada.fontes;
    if (entrada.budgetMinutes) tarefa.budgetMinutes = entrada.budgetMinutes;
    if (entrada.budgetTokens) tarefa.budgetTokens = entrada.budgetTokens;
    if (entrada.budgetCost) tarefa.budgetCost = entrada.budgetCost;
    if (entrada.rodada !== undefined) tarefa.rodada = entrada.rodada;
    tarefa.updatedAt = agora;
    await this.salvar(tarefa);
    return tarefa;
  }

  private chaveEtapaLocal(tarefa: Pick<Tarefa, 'stage' | 'sha' | 'rodada'>): string {
    return `${tarefa.stage}:${tarefa.sha}:${tarefa.rodada}`;
  }

  private estaExecutandoLocalmente(tarefa: Pick<Tarefa, 'stage' | 'sha' | 'rodada'>): boolean {
    return (this.execucoesAtivas.get(this.chaveEtapaLocal(tarefa)) ?? 0) > 0;
  }

  private async limparCachesRevisao(tarefa: Pick<Tarefa, 'sha' | 'rodada'>): Promise<void> {
    for (const etapa of ['review', 'editorial', 'deliver']) {
      await this.state.storage.delete(`stage:${etapa}:${tarefa.sha}:${tarefa.rodada}`);
    }
  }

  private async executar(tarefa: Tarefa): Promise<RespostaTarefa> {
    const chave = this.chaveEtapaLocal(tarefa);
    this.execucoesAtivas.set(chave, (this.execucoesAtivas.get(chave) ?? 0) + 1);
    try {
      return await this.executarInterno(tarefa);
    } finally {
      const restantes = (this.execucoesAtivas.get(chave) ?? 1) - 1;
      if (restantes <= 0) this.execucoesAtivas.delete(chave);
      else this.execucoesAtivas.set(chave, restantes);
    }
  }

  private async executarInterno(tarefa: Tarefa): Promise<RespostaTarefa> {
    const stageKey = `${tarefa.stage}:${tarefa.sha}:${tarefa.rodada}`;
    const chaveEtapa = `stage:${stageKey}`;
    const etapa = await this.state.storage.get<Etapa>(chaveEtapa);
    if (etapa?.status === 'done') {
      const reviewPendente =
        (await this.state.storage.get<boolean>(CHAVE_REVIEW_PENDENTE)) === true;
      const deliverPendente =
        (await this.state.storage.get<boolean>(CHAVE_DELIVER_PENDENTE)) === true;
      if (reviewPendente || deliverPendente) {
        const proximoEstagio = reviewPendente ? 'review' : 'deliver';
        if (reviewPendente) {
          await this.limparCachesRevisao(tarefa);
          await this.state.storage.delete(chaveEtapa);
          await this.state.storage.delete(CHAVE_REVIEW_PENDENTE);
        } else {
          await this.state.storage.delete(`stage:deliver:${tarefa.sha}:${tarefa.rodada}`);
          await this.state.storage.delete(chaveEtapa);
          await this.state.storage.delete(CHAVE_DELIVER_PENDENTE);
        }
        await this.state.storage.delete(`stage:${proximoEstagio}:${tarefa.sha}:${tarefa.rodada}`);
        const espera = CORRECAO_ESPERA_MS;
        tarefa.stage = proximoEstagio;
        tarefa.state = 'aguardando_retry';
        tarefa.attempt = 0;
        tarefa.updatedAt = new Date().toISOString();
        tarefa.nextAlarmAt = new Date(Date.now() + espera).toISOString();
        await this.salvar(tarefa);
        await this.agendarAlarmeTarefa(Date.now() + espera);
        return {
          ok: false,
          state: tarefa.state,
          nextAlarmAt: tarefa.nextAlarmAt,
          erro: 'próxima etapa agendada',
        };
      }
      return {
        ok: true,
        idempotente: true,
        state: 'concluida',
        artifactKey: etapa.artifactKey ?? undefined,
      };
    }

    if (
      tarefa.stage === 'deliver' &&
      (await this.state.storage.get<boolean>(CHAVE_REVIEW_PENDENTE)) === true
    ) {
      await this.limparCachesRevisao(tarefa);
      await this.state.storage.delete(chaveEtapa);
      await this.state.storage.delete(CHAVE_REVIEW_PENDENTE);
      const espera = CORRECAO_ESPERA_MS;
      tarefa.stage = 'review';
      tarefa.state = 'aguardando_retry';
      tarefa.attempt = 0;
      tarefa.updatedAt = new Date().toISOString();
      tarefa.nextAlarmAt = new Date(Date.now() + espera).toISOString();
      await this.salvar(tarefa);
      await this.agendarAlarmeTarefa(Date.now() + espera);
      return {
        ok: false,
        state: tarefa.state,
        nextAlarmAt: tarefa.nextAlarmAt,
        erro: 'próxima etapa agendada',
      };
    }

    if (tarefa.stage === 'review') await this.state.storage.delete(CHAVE_REVIEW_PENDENTE);
    if (tarefa.stage === 'deliver') await this.state.storage.delete(CHAVE_DELIVER_PENDENTE);

    if (await fabricaPausada(this.env)) {
      tarefa.state = 'pausada';
      tarefa.updatedAt = new Date().toISOString();
      await this.salvar(tarefa);
      return { ok: false, pausado: true, state: tarefa.state };
    }

    const lock = await this.state.storage.get<Lock>(CHAVE_LOCK);
    const agora = Date.now();
    if (lock && Date.parse(lock.expiresAt) > agora && lock.stageKey !== stageKey) {
      return {
        ok: false,
        bloqueado: true,
        motivo: 'lock_ativo',
        retryAfter: lock.expiresAt,
      };
    }

    await this.state.storage.put<Lock>(CHAVE_LOCK, {
      owner: crypto.randomUUID(),
      stageKey,
      expiresAt: new Date(agora + DURACAO_LOCK_MS).toISOString(),
    });

    tarefa.state = 'em_execucao';
    tarefa.updatedAt = new Date().toISOString();
    await this.salvar(tarefa);

    const runId = `${tarefa.id}#${tarefa.attempt}`;
    const agoraIso = new Date().toISOString();

    try {
      await this.env.DB.prepare(
        `INSERT OR IGNORE INTO runs (id, task_id, stage, agent, state, started_at)
         VALUES (?, ?, ?, ?, 'running', ?)`,
      )
        .bind(runId, tarefa.id, tarefa.stage, agenteDaEtapa(tarefa.stage), agoraIso)
        .run();
      if (tarefa.attempt < tarefa.failUntilAttempt) {
        throw new Error(`falha simulada na tentativa ${tarefa.attempt + 1}`);
      }

      let conteudo: string;
      let rotulo: string;
      let proximaEtapa: ProximaEtapa | null = null;
      let tokens = 0;
      let custo = 0;
      if (tarefa.stage === 'implement') {
        if (!tarefa.prompt) throw new Error('tarefa de implementação sem prompt');
        const corrigindo = tarefa.rodada > 0;

        const resultado = await implementar(this.env, {
          tarefa: tarefa.id,
          repo: tarefa.repo,
          prompt: tarefa.prompt,
          corrigir: corrigindo,
          ...(tarefa.budgetMinutes ? { minutos: tarefa.budgetMinutes } : {}),
          ...(tarefa.budgetTokens ? { maxTokens: tarefa.budgetTokens } : {}),
          ...(tarefa.budgetCost ? { maxCusto: tarefa.budgetCost } : {}),
        });
        const estado = String(resultado.corpo.estado ?? 'falha');
        conteudo = JSON.stringify(resultado.corpo);
        rotulo = `implement:${estado}`;
        tokens = Number((resultado.corpo as { tokens?: number }).tokens ?? 0);
        custo = Number((resultado.corpo as { custo?: number }).custo ?? 0);

        if (estado === 'pr_aberto') {
          const pr = resultado.corpo.pr as { numero?: number } | undefined;
          if (typeof pr?.numero === 'number') tarefa.pullRequest = pr.numero;
          proximaEtapa = { tipo: 'executar', stage: 'qa', esperaMs: CI_ESPERA_MS };
        } else if (estado === 'corrigido') {
          proximaEtapa = { tipo: 'executar', stage: 'qa', esperaMs: CI_ESPERA_MS };
        } else if (estado === 'orcamento_excedido') {
          throw new OrcamentoExcedido('orçamento de execução esgotado');
        } else if (estado !== 'sem_alteracoes') {
          throw new Error(`implementação falhou: ${estado} ${conteudo.slice(0, 1000)}`);
        }
      } else if (tarefa.stage === 'triage') {
        if (!tarefa.issue) throw new Error('etapa triage sem issue');

        const triagem = await triarIssue(
          this.env,
          { repo: tarefa.repo, issue: tarefa.issue },
          this.executor,
        );
        conteudo = JSON.stringify(triagem.triagem);
        rotulo = `triagem:${triagem.triagem.status}`;
        tokens = triagem.tokens;
      } else if (tarefa.stage === 'curate') {
        if (!tarefa.issue) throw new Error('etapa curate sem issue');

        const curadoria = await curarIssue(
          this.env,
          { repo: tarefa.repo, issue: tarefa.issue },
          this.executor,
        );
        conteudo = JSON.stringify(curadoria.curadoria);
        rotulo = `curadoria:${curadoria.curadoria.status}`;
        tokens = curadoria.tokens;
      } else if (tarefa.stage === 'scout') {
        if (!tarefa.fontes || tarefa.fontes.length === 0) throw new Error('etapa scout sem fontes');

        const batedor = await bater(
          this.env,
          { repo: tarefa.repo, fontes: tarefa.fontes },
          this.executor,
        );
        conteudo = JSON.stringify(batedor);
        rotulo = `batedor:${batedor.propostas.length}`;
        tokens = batedor.tokens;
      } else if (tarefa.stage === 'plan') {
        if (!tarefa.issue) throw new Error('etapa plan sem issue');

        const plano = await planejarIssue(
          this.env,
          { repo: tarefa.repo, issue: tarefa.issue },
          this.executor,
        );
        conteudo = JSON.stringify(plano.plano);
        rotulo = `plan:${plano.plano.status}`;
        tokens = plano.tokens;
      } else if (tarefa.stage === 'qa') {
        if (!tarefa.pullRequest) throw new Error('etapa qa sem PR');

        const qa = await verificarQualidade(this.env, {
          repo: tarefa.repo,
          pullRequest: tarefa.pullRequest,
        });
        conteudo = JSON.stringify(qa);
        rotulo = `qa:${qa.status}`;

        if (qa.status === 'pendente') {
          throw new AguardandoCi(qa.resumo);
        }
        if (qa.status === 'corrigir') {
          proximaEtapa =
            tarefa.rodada >= MAX_RODADAS_CORRECAO
              ? { tipo: 'escalar' }
              : {
                  tipo: 'executar',
                  stage: 'implement',
                  rodada: tarefa.rodada + 1,
                  prompt: montarPromptCorrecao(tarefa.prompt, qa.bloqueios),
                  esperaMs: CORRECAO_ESPERA_MS,
                };
        }
        if (qa.status === 'aprovado') {
          proximaEtapa = { tipo: 'executar', stage: 'deliver', esperaMs: CORRECAO_ESPERA_MS };
        }
      } else if (tarefa.stage === 'eval') {
        const suite = await executarERegistrar(this.env, this.executor, CASOS);
        const teto = Number(this.env.EVAL_MAX_TOKENS ?? '');
        const agentes = [...new Set(suite.casos.map((caso) => caso.agente))];
        const gates = [];
        for (const agente of agentes) {
          gates.push({
            agente,
            ...(await podePromover(
              this.env,
              agente,
              Date.now(),
              Number.isFinite(teto) && teto > 0 ? teto : undefined,
            )),
          });
        }
        conteudo = JSON.stringify({
          ...suite,
          gates,
          autonomia: await registrarAutonomiaEditorial(
            this.env,
            Number.isFinite(teto) && teto > 0 ? teto : undefined,
          ),
        });
        rotulo = `evals:${suite.casos.filter((caso) => caso.ok).length}/${suite.casos.length}`;
        tokens = suite.casos.reduce((soma, caso) => soma + caso.tokens, 0);
        if (!suite.aprovado || gates.some((gate) => !gate.ok)) proximaEtapa = { tipo: 'escalar' };
      } else if (tarefa.stage === 'deliver') {
        if (!tarefa.pullRequest) throw new Error('etapa deliver sem PR');

        const entrega = await gerirEntrega(this.env, {
          repo: tarefa.repo,
          pullRequest: tarefa.pullRequest,
          sha: tarefa.sha,
        });
        conteudo = JSON.stringify(entrega);
        rotulo = `entrega:${entrega.decisao}`;

        if (entrega.decisao === 'aguardar_ci') throw new AguardandoCi(entrega.motivo);
        if (entrega.decisao === 'aguardar_humano') proximaEtapa = { tipo: 'escalar' };
        if (entrega.decisao === 'bloqueado')
          throw new Error(`entrega bloqueada: ${entrega.motivo}`);
      } else if (tarefa.stage === 'editorial') {
        const editorial = await revisarEditorial(
          this.env,
          { repo: tarefa.repo, pullRequest: tarefa.pullRequest, sha: tarefa.sha },
          this.executor,
        );
        conteudo = JSON.stringify(editorial.veredito);
        rotulo = `agent/editorial:${editorial.veredito.status}`;
        tokens = editorial.tokens;
        proximaEtapa = { tipo: 'executar', stage: 'deliver', esperaMs: CORRECAO_ESPERA_MS };
      } else if (tarefa.stage === 'review') {
        const revisao = await revisarPullRequest(
          this.env,
          {
            repo: tarefa.repo,
            pullRequest: tarefa.pullRequest,
            sha: tarefa.sha,
            rodada: tarefa.rodada + 1,
          },
          this.executor,
        );
        conteudo = JSON.stringify(revisao.veredito);
        rotulo = `agent/review:${revisao.veredito.status}`;
        tokens = revisao.tokens;
        await this.env.DB.prepare('UPDATE jobs SET verdict = ?, updated_at = ? WHERE id = ?')
          .bind(revisao.veredito.status, new Date().toISOString(), tarefa.id)
          .run();

        const abertos = revisao.veredito.bloqueios.filter((bloqueio) => {
          if (bloqueio.preexistente) return false;
          return (bloqueio.severidade ?? 'HIGH') !== 'LOW';
        });
        if (abertos.length > 0 && tarefa.rodada >= MAX_RODADAS_CORRECAO) {
          proximaEtapa = { tipo: 'escalar' };
        } else if ((await lerControle(this.env, CONTROLE_EDITORIAL)) === 'on') {
          proximaEtapa = {
            tipo: 'executar',
            stage: 'editorial',
            esperaMs: CORRECAO_ESPERA_MS,
          };
        } else {
          // Sem editorial, a Entrega segue direto para publicar o gate.
          proximaEtapa = { tipo: 'executar', stage: 'deliver', esperaMs: CORRECAO_ESPERA_MS };
        }
      } else {
        conteudo = JSON.stringify({
          task: tarefa.id,
          stage: tarefa.stage,
          sha: tarefa.sha,
          attempt: tarefa.attempt,
        });
        rotulo = tarefa.stage;
      }

      const artefato = this.env.ARTIFACTS
        ? await gravarArtefato(this.env, {
            runId,
            kind: `etapa-${tarefa.stage}`,
            conteudo,
          })
        : null;

      const agoraEtapa = new Date().toISOString();
      await this.env.DB.prepare(
        `INSERT OR IGNORE INTO stage_events (task_id, stage, status, attempt, detail, created_at)
         VALUES (?, ?, 'done', ?, ?, ?)`,
      )
        .bind(tarefa.id, tarefa.stage, tarefa.attempt, artefato?.key ?? rotulo, agoraEtapa)
        .run();
      if (artefato) {
        await this.env.DB.prepare(
          `INSERT OR IGNORE INTO artifacts (id, run_id, kind, r2_key, sha256, bytes, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        )
          .bind(
            `${runId}:${artefato.sha256}`,
            runId,
            `etapa-${tarefa.stage}`,
            artefato.key,
            artefato.sha256,
            artefato.bytes,
            agoraEtapa,
          )
          .run();
      }
      await this.env.DB.prepare(
        "UPDATE runs SET state = 'done', finished_at = ?, tokens = ?, cost = ? WHERE id = ?",
      )
        .bind(agoraEtapa, tokens, custo, runId)
        .run();
      await auditar(this.env, {
        actor: 'agente',
        action: `stage.${tarefa.stage}`,
        target: tarefa.id,
        detail: artefato?.key ?? rotulo,
      });
      await this.avisarDiscord(tarefa, artefato?.key ?? rotulo);

      const vaiEscalar = proximaEtapa?.tipo === 'escalar';
      const reviewPendente =
        !vaiEscalar && (await this.state.storage.get<boolean>(CHAVE_REVIEW_PENDENTE)) === true;
      const deliverPendente =
        !vaiEscalar && (await this.state.storage.get<boolean>(CHAVE_DELIVER_PENDENTE)) === true;
      if (!vaiEscalar && tarefa.stage === 'deliver' && (reviewPendente || deliverPendente)) {
        await this.state.storage.delete(chaveEtapa);
      } else {
        await this.state.storage.put<Etapa>(chaveEtapa, {
          status: 'done',
          attempt: tarefa.attempt,
          finishedAt: new Date().toISOString(),
          artifactKey: artefato?.key ?? null,
        });
      }
      await this.state.storage.delete(CHAVE_LOCK);
      await this.limparAlarmeTarefa();

      tarefa.state = 'concluida';
      tarefa.attempt = 0;
      tarefa.nextAlarmAt = null;
      tarefa.lastError = null;
      tarefa.updatedAt = new Date().toISOString();
      await this.salvar(tarefa);

      log({
        event: 'stage.concluida',
        task: tarefa.id,
        stage: tarefa.stage,
        artifact: artefato?.key ?? null,
      });

      if (reviewPendente) {
        await this.limparCachesRevisao(tarefa);
        await this.state.storage.delete(chaveEtapa);
        await this.state.storage.delete(CHAVE_REVIEW_PENDENTE);
        proximaEtapa = {
          tipo: 'executar',
          stage: 'review',
          esperaMs: CORRECAO_ESPERA_MS,
        };
      } else if (deliverPendente) {
        if (!proximaEtapa || tarefa.stage === 'deliver') {
          proximaEtapa = {
            tipo: 'executar',
            stage: 'deliver',
            esperaMs: CORRECAO_ESPERA_MS,
          };
        }
        if (proximaEtapa.stage === 'deliver') {
          await this.state.storage.delete(`stage:deliver:${tarefa.sha}:${tarefa.rodada}`);
          await this.state.storage.delete(CHAVE_DELIVER_PENDENTE);
        }
      }

      if (proximaEtapa?.tipo === 'escalar') {
        tarefa.state = 'aguardando_humano';
        tarefa.nextAlarmAt = null;
        tarefa.updatedAt = new Date().toISOString();
        await this.salvar(tarefa);
        await this.avisarAprovacao(tarefa);
        log({ event: 'stage.escalado', task: tarefa.id, stage: tarefa.stage });
        return { ok: false, state: tarefa.state, erro: 'correções esgotadas' };
      }

      if (proximaEtapa?.tipo === 'executar' && proximaEtapa.stage) {
        const espera = proximaEtapa.esperaMs ?? CORRECAO_ESPERA_MS;
        tarefa.stage = proximaEtapa.stage;
        if (proximaEtapa.rodada !== undefined) tarefa.rodada = proximaEtapa.rodada;
        if (proximaEtapa.prompt) tarefa.prompt = proximaEtapa.prompt;
        tarefa.state = 'aguardando_retry';
        tarefa.nextAlarmAt = new Date(Date.now() + espera).toISOString();
        tarefa.updatedAt = new Date().toISOString();
        await this.salvar(tarefa);
        await this.agendarAlarmeTarefa(Date.now() + espera);
        return {
          ok: false,
          state: tarefa.state,
          nextAlarmAt: tarefa.nextAlarmAt,
          erro: 'próxima etapa agendada',
        };
      }

      return {
        ok: true,
        state: 'concluida',
        ...(artefato?.key ? { artifactKey: artefato.key } : {}),
        ...(artefato?.deduplicado ? { idempotente: true } : {}),
      };
    } catch (erro) {
      if (erro instanceof AguardandoCi) {
        tarefa.esperasCi += 1;
        tarefa.lastError = erro.message;
        tarefa.updatedAt = new Date().toISOString();
        await this.state.storage.delete(CHAVE_LOCK);
        if (tarefa.esperasCi >= MAX_ESPERAS_CI) {
          tarefa.state = 'aguardando_humano';
          tarefa.nextAlarmAt = null;
          await this.limparAlarmeTarefa();
          await this.avisarAprovacao(tarefa);
        } else {
          tarefa.state = 'aguardando_ci';
          tarefa.nextAlarmAt = new Date(Date.now() + CI_ESPERA_MS).toISOString();
          await this.agendarAlarmeTarefa(Date.now() + CI_ESPERA_MS);
        }
        await this.salvar(tarefa);
        await this.env.DB.prepare('DELETE FROM runs WHERE id = ?').bind(runId).run();
        return {
          ok: false,
          state: tarefa.state,
          erro: erro.message,
          nextAlarmAt: tarefa.nextAlarmAt,
        };
      }

      const mensagem = erro instanceof Error ? erro.message : String(erro);
      const estagioQueFalhou = tarefa.stage;
      tarefa.attempt += 1;
      tarefa.lastError = mensagem;
      tarefa.updatedAt = new Date().toISOString();
      await this.state.storage.delete(CHAVE_LOCK);

      if (erro instanceof OrcamentoExcedido) {
        tarefa.state = 'aguardando_humano';
        tarefa.nextAlarmAt = null;
        await this.limparAlarmeTarefa();
        await this.avisarAprovacao(tarefa);
      } else if (tarefa.attempt >= MAX_TENTATIVAS) {
        tarefa.state = 'bloqueada';
        tarefa.nextAlarmAt = null;
        await this.limparAlarmeTarefa();
      } else {
        tarefa.state = 'aguardando_retry';
        const espera = BACKOFF_MS[Math.min(tarefa.attempt - 1, BACKOFF_MS.length - 1)] ?? 5_000;
        tarefa.nextAlarmAt = new Date(Date.now() + espera).toISOString();
        await this.agendarAlarmeTarefa(Date.now() + espera);
      }

      await this.salvar(tarefa);
      await this.env.DB.prepare(
        "UPDATE runs SET state = 'failed', finished_at = ?, error = ? WHERE id = ?",
      )
        .bind(new Date().toISOString(), mensagem, runId)
        .run();
      await auditar(this.env, {
        actor: 'agente',
        action: 'stage.falhou',
        target: tarefa.id,
        detail: mensagem,
      });
      log({
        event: 'stage.falhou',
        level: 'warn',
        task: tarefa.id,
        stage: estagioQueFalhou,
        attempt: tarefa.attempt,
        erro: mensagem,
      });

      return {
        ok: false,
        state: tarefa.state,
        attempt: tarefa.attempt,
        erro: mensagem,
        nextAlarmAt: tarefa.nextAlarmAt,
      };
    }
  }

  private async avisarDiscord(tarefa: Tarefa, artifactKey: string): Promise<void> {
    const url = this.env.DISCORD_WEBHOOK_FEED;
    if (!url) return;

    const chaveAviso = `notify:${tarefa.stage}:${tarefa.sha}`;
    if (await this.state.storage.get(chaveAviso)) return;

    // Marca antes de enviar: uma falha depois perde o aviso, mas nunca duplica.
    await this.state.storage.put(chaveAviso, new Date().toISOString());

    const alvo = tarefa.issue
      ? `https://github.com/${tarefa.repo}/issues/${tarefa.issue}`
      : `https://github.com/${tarefa.repo}/pull/${tarefa.pullRequest}`;
    const rotulo = tarefa.issue ? `#${tarefa.issue}` : `#${tarefa.pullRequest}`;
    const resposta = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        content: `✅ Etapa \`${tarefa.stage}\` concluída: [${tarefa.repo}${rotulo}](${alvo}) (\`${tarefa.sha.slice(0, 12)}\`) — artefato \`${artifactKey}\``,
        allowed_mentions: { parse: [] },
      }),
    });

    if (!resposta.ok) {
      await this.state.storage.delete(chaveAviso);
      throw new Error(`discord respondeu ${resposta.status}`);
    }
  }

  /**
   * Pede decisão humana no Discord com botões Aprovar/Seguir. O custom_id
   * carrega o id da tarefa (limite de 100 chars do Discord); acima disso,
   * envia só o aviso.
   */
  private async avisarAprovacao(tarefa: Tarefa): Promise<void> {
    const url = this.env.DISCORD_WEBHOOK_FEED;
    if (!url) return;

    const alvo = tarefa.issue
      ? `https://github.com/${tarefa.repo}/issues/${tarefa.issue}`
      : `https://github.com/${tarefa.repo}/pull/${tarefa.pullRequest}`;
    const aprovar = `aprovar:${tarefa.id}`;
    const segurar = `segurar:${tarefa.id}`;
    const cabemBotoes = aprovar.length <= 100 && segurar.length <= 100;

    await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        content: `⏸️ A fábrica precisa de decisão na etapa \`${tarefa.stage}\`: [${tarefa.repo}#${tarefa.issue ?? tarefa.pullRequest}](${alvo})`,
        ...(cabemBotoes
          ? {
              components: [
                {
                  type: 1,
                  components: [
                    { type: 2, style: 3, label: 'Aprovar', custom_id: aprovar },
                    { type: 2, style: 4, label: 'Segurar', custom_id: segurar },
                  ],
                },
              ],
            }
          : {}),
        allowed_mentions: { parse: [] },
      }),
    }).catch(() => undefined);
  }

  private async lerTarefa(): Promise<Tarefa | null> {
    const tarefa = (await this.state.storage.get<Tarefa>(CHAVE_TAREFA)) ?? null;
    if (!tarefa) return null;
    tarefa.issue ??= null;
    tarefa.fontes ??= null;
    tarefa.rodada ??= 0;
    tarefa.esperasCi ??= 0;
    return tarefa;
  }

  private async salvar(tarefa: Tarefa): Promise<void> {
    await this.state.storage.put(CHAVE_TAREFA, tarefa);
  }

  private async pausar(): Promise<void> {
    const tarefa = await this.lerTarefa();
    if (!tarefa) return;
    tarefa.state = 'pausada';
    tarefa.updatedAt = new Date().toISOString();
    await this.salvar(tarefa);
    await this.limparAlarmeTarefa();
  }

  private async retomar(): Promise<RespostaTarefa> {
    const tarefa = await this.lerTarefa();
    if (!tarefa) return { ok: false, motivo: 'tarefa_inexistente' };
    tarefa.state = 'aguardando_retry';
    tarefa.updatedAt = new Date().toISOString();
    await this.salvar(tarefa);
    return this.executar(tarefa);
  }
}

function statusDaResposta(resultado: RespostaTarefa): number {
  if (resultado.ok) return 200;
  if (resultado.pausado) return 423;
  if (resultado.bloqueado) return 409;
  return 500;
}

function agenteDaEtapa(stage: string): string {
  if (stage === 'review') return 'revisor';
  if (stage === 'implement') return 'implementador';
  if (stage === 'qa') return 'verificador';
  if (stage === 'plan') return 'planejador';
  if (stage === 'triage') return 'triador';
  if (stage === 'curate') return 'curador';
  if (stage === 'editorial') return 'revisor-editorial';
  if (stage === 'deliver') return 'gestor-entrega';
  if (stage === 'scout') return 'batedor';
  if (stage === 'eval') return 'avaliador';
  return 'echo';
}

function montarPromptCorrecao(prompt: string | null, bloqueios: string[]): string {
  return [
    'A entrega anterior foi reprovada pelo Verificador de Qualidade. Corrija os pontos abaixo na mesma branch; o PR existente recebe o novo commit.',
    '',
    '## Bloqueios',
    ...(bloqueios.length > 0
      ? bloqueios.map((bloqueio) => `- ${bloqueio}`)
      : ['- (ver resumo da QA)']),
    '',
    '## Contexto original da tarefa',
    prompt ?? '(sem contexto)',
  ].join('\n');
}
