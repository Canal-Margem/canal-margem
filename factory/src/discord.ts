import {
  CONTROLE_AUTONOMIA_EDITORIAL,
  CONTROLE_KILL_SWITCH,
  CONTROLE_MODO,
  definirControle,
} from './controls';
import type { Env, UsageSnapshot } from './env';
import { hexParaBytes, json } from './http';
import {
  ID_MODAL_IDEIA,
  type IdeiaRecebida,
  lerModalIdeia,
  MODAL_IDEIA,
  registrarIdeia,
} from './ideas';
import { auditar, log } from './observability';

interface EstadoJob {
  state: string;
  total: number;
}

export interface Resumo {
  jobs: EstadoJob[];
  pausados: Array<{ id: string; paused_until: string | null }>;
  uso: UsageSnapshot | null;
  autonomia_editorial: string | null;
  modo_autonomia: number;
  atualizado_em: string;
}

export async function resumir(env: Env): Promise<Resumo> {
  const jobs = await env.DB.prepare(
    'SELECT state, COUNT(*) AS total FROM jobs GROUP BY state ORDER BY state',
  ).all<EstadoJob>();

  const pausados = await env.DB.prepare(
    "SELECT id, paused_until FROM jobs WHERE state = 'paused_quota' ORDER BY updated_at LIMIT 10",
  ).all<{ id: string; paused_until: string | null }>();

  const uso = await env.DB.prepare(
    'SELECT status, rolling_percent, weekly_percent, monthly_percent, resets_at, captured_at FROM usage_snapshots ORDER BY id DESC LIMIT 1',
  ).first<UsageSnapshot>();

  const autonomia = await env.DB.prepare('SELECT value FROM controls WHERE name = ?')
    .bind(CONTROLE_AUTONOMIA_EDITORIAL)
    .first<{ value: string }>();

  const modo = await env.DB.prepare('SELECT value FROM controls WHERE name = ?')
    .bind(CONTROLE_MODO)
    .first<{ value: string }>();
  const modoNumero = Number(modo?.value);

  return {
    jobs: jobs.results,
    pausados: pausados.results,
    uso: uso ?? null,
    autonomia_editorial: autonomia?.value ?? null,
    modo_autonomia: modoNumero >= 1 && modoNumero <= 4 ? modoNumero : 1,
    atualizado_em: new Date().toISOString(),
  };
}

export function resumoEmTexto(resumo: Resumo): string {
  const estados = resumo.jobs.map((linha) => `${linha.state}: ${linha.total}`).join(' · ');
  const uso = resumo.uso
    ? `cota ${resumo.uso.status} — 5h ${pct(resumo.uso.rolling_percent)}, semana ${pct(resumo.uso.weekly_percent)}, mês ${pct(resumo.uso.monthly_percent)}`
    : 'cota ainda não registrada';

  const pausados =
    resumo.pausados.length === 0
      ? 'nenhum job pausado'
      : `${resumo.pausados.length} pausado(s) até ${resumo.pausados[0]?.paused_until ?? 'horário indefinido'}`;

  return `**Fila** ${estados || 'vazia'}\n**Cota** ${uso}\n**Pausas** ${pausados}\n**Modo de autonomia** ${resumo.modo_autonomia}\n**Autonomia editorial (critério de evals)** ${resumo.autonomia_editorial ?? 'não avaliada'}`;
}

function pct(valor: number | null): string {
  return typeof valor === 'number' ? `${Math.round(valor)}%` : '—';
}

export async function tratarInteracaoDiscord(
  request: Request,
  env: Env,
  ctx?: ExecutionContext,
): Promise<Response> {
  const chave = env.DISCORD_PUBLIC_KEY;
  if (!chave) return json({ error: 'discord_nao_configurado' }, 500);

  const timestamp = request.headers.get('x-signature-timestamp');
  const assinatura = request.headers.get('x-signature-ed25519');
  const corpo = await request.text();

  if (!timestamp || !assinatura) return json({ error: 'assinatura_ausente' }, 401);

  const valida = await verificarAssinaturaDiscord(chave, timestamp, corpo, assinatura);
  if (!valida) return json({ error: 'assinatura_invalida' }, 401);

  let interacao: {
    type?: number;
    data?: { name?: string; custom_id?: string; components?: unknown };
    member?: { user?: { id?: string }; roles?: string[] };
    user?: { id?: string };
    application_id?: string;
    token?: string;
  };
  try {
    interacao = JSON.parse(corpo);
  } catch {
    return json({ error: 'json_invalido' }, 400);
  }

  if (interacao.type === 1) return json({ type: 1 });

  if (interacao.type === 2) {
    const comando = interacao.data?.name ?? '';
    if (comando === 'status' || comando === 'fila') {
      return efemero(resumoEmTexto(await resumir(env)));
    }
    if (comando === 'ideia') {
      return json({ type: 9, data: MODAL_IDEIA });
    }
    if (comando === 'pausar' || comando === 'retomar') {
      const autorizacao = autorizarControle(env, interacao, comando);
      if (autorizacao !== true) return efemero(autorizacao);

      const ator = atorDaInteracao(interacao);
      const pausar = comando === 'pausar';
      await definirControle(env, CONTROLE_KILL_SWITCH, pausar ? 'on' : 'off', ator);
      await auditar(env, {
        actor: ator,
        action: pausar ? 'kill_switch.pausar' : 'kill_switch.retomar',
        target: 'fabrica',
      });
      return efemero(
        pausar
          ? 'Fábrica pausada. Novas execuções não começam; o estado é mantido. Use /retomar para reabrir.'
          : 'Fábrica retomada.',
      );
    }
    return efemero('Comando ainda não disponível nesta fase da fábrica.');
  }

  if (interacao.type === 5) {
    if (interacao.data?.custom_id !== ID_MODAL_IDEIA) {
      return efemero('Formulário desconhecido; nada foi registrado.');
    }

    const ideia = lerModalIdeia(interacao.data);
    if (!ideia) return efemero('Ideia inválida: o resumo precisa ter ao menos 10 caracteres.');

    ideia.discordUser = atorDaInteracao(interacao);

    if (!ctx) {
      return efemero(mensagemIdeia(await registrarIdeia(env, ideia)));
    }

    // Discord exige resposta em até 3 s: confirma o recebimento e conclui em segundo plano.
    ctx.waitUntil(
      registrarEPublicar(env, ideia, {
        applicationId: interacao.application_id ?? '',
        token: interacao.token ?? '',
      }),
    );
    return json({ type: 5, data: { flags: 64 } });
  }

  if (interacao.type === 3) {
    return tratarBotao(env, interacao);
  }

  return json({ error: 'interacao_desconhecida' }, 400);
}

/**
 * Botão de aprovação: `aprovar:<id da tarefa>` retoma o DO, `segurar:<id>`
 * pausa. O id viaja no custom_id (limite de 100 chars do Discord); decisões
 * ficam registradas em `approvals` e na auditoria.
 */
async function tratarBotao(
  env: Env,
  interacao: {
    data?: { custom_id?: string };
    member?: { user?: { id?: string }; roles?: string[] };
    user?: { id?: string };
  },
): Promise<Response> {
  const customId = interacao.data?.custom_id ?? '';
  const separador = customId.indexOf(':');
  const acao = customId.slice(0, separador);
  const tarefaId = customId.slice(separador + 1);

  if ((acao !== 'aprovar' && acao !== 'segurar') || !tarefaId) {
    return efemero('Botão desconhecido; nada foi alterado.');
  }

  const cargo = temCargoAdmin(env, interacao);
  if (cargo === false) return efemero('Sem permissão para aprovar ou segurar a tarefa.');

  const ator = atorDaInteracao(interacao);
  const stub = env.JOBS.get(env.JOBS.idFromName(tarefaId));
  const resposta = await stub.fetch(`https://job/${acao === 'aprovar' ? 'resume' : 'pause'}`, {
    method: 'POST',
  });
  const estado = (await resposta.json().catch(() => null)) as { state?: string } | null;

  await env.DB.prepare(
    'INSERT INTO approvals (job_id, action, actor_discord, created_at) VALUES (?, ?, ?, ?)',
  )
    .bind(tarefaId, acao, ator, new Date().toISOString())
    .run();
  await auditar(env, {
    actor: ator,
    action: `aprovacao.${acao}`,
    target: tarefaId,
    detail: estado?.state ?? String(resposta.status),
  });

  return efemero(
    acao === 'aprovar'
      ? `Aprovado: tarefa retomada (${estado?.state ?? resposta.status}).`
      : `Segurado: tarefa pausada (${estado?.state ?? resposta.status}).`,
  );
}

function efemero(conteudo: string): Response {
  return json({ type: 4, data: { content: conteudo, flags: 64 } });
}

function mensagemIdeia(id: number | null): string {
  return id === null
    ? 'Ideia registrada para triagem.'
    : `Ideia #${id} registrada para triagem. Acompanhe propostas no #backlog.`;
}

async function registrarEPublicar(
  env: Env,
  ideia: IdeiaRecebida,
  alvo: { applicationId: string; token: string },
): Promise<void> {
  let mensagem: string;
  try {
    mensagem = mensagemIdeia(await registrarIdeia(env, ideia));
  } catch (erro) {
    log({
      event: 'idea.falhou',
      level: 'error',
      erro: erro instanceof Error ? erro.message : String(erro),
    });
    mensagem = 'Não foi possível registrar a ideia; tente novamente.';
  }

  try {
    await editarRespostaOriginal(alvo, mensagem);
  } catch (erro) {
    log({
      event: 'discord.edit.falhou',
      level: 'warn',
      erro: erro instanceof Error ? erro.message : String(erro),
    });
  }
}

async function editarRespostaOriginal(
  alvo: { applicationId: string; token: string },
  conteudo: string,
): Promise<void> {
  if (!alvo.applicationId || !alvo.token) return;

  const resposta = await fetch(
    `https://discord.com/api/v10/webhooks/${alvo.applicationId}/${alvo.token}/messages/@original`,
    {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ content: conteudo }),
    },
  );
  if (!resposta.ok) throw new Error(`discord edit respondeu ${resposta.status}`);
}

function atorDaInteracao(interacao: {
  member?: { user?: { id?: string } };
  user?: { id?: string };
}): string {
  return interacao.member?.user?.id ?? interacao.user?.id ?? 'desconhecido';
}

function temCargoAdmin(env: Env, interacao: { member?: { roles?: string[] } }): boolean | null {
  const exigidos = (env.DISCORD_ADMIN_ROLE_IDS ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);

  if (exigidos.length === 0) return null;
  const cargos = interacao.member?.roles ?? [];
  return exigidos.some((id) => cargos.includes(id));
}

function autorizarControle(
  env: Env,
  interacao: { member?: { roles?: string[] } },
  acao: 'pausar' | 'retomar',
): true | string {
  const cargo = temCargoAdmin(env, interacao);
  if (cargo === null) {
    return acao === 'pausar' ? true : 'Configure DISCORD_ADMIN_ROLE_IDS para permitir /retomar.';
  }
  return cargo ? true : `Sem permissão para ${acao} a fábrica.`;
}

export async function verificarAssinaturaDiscord(
  chavePublicaHex: string,
  timestamp: string,
  corpo: string,
  assinaturaHex: string,
): Promise<boolean> {
  const chave = hexParaBytes(chavePublicaHex);
  const assinatura = hexParaBytes(assinaturaHex);
  if (!chave || !assinatura) return false;

  const chaveImportada = await crypto.subtle.importKey('raw', chave, { name: 'Ed25519' }, false, [
    'verify',
  ]);

  return crypto.subtle.verify(
    'Ed25519',
    chaveImportada,
    assinatura,
    new TextEncoder().encode(`${timestamp}${corpo}`),
  );
}
