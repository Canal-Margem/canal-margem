import { CONTROLE_MODO, lerControle } from './controls';
import type { Env } from './env';

/**
 * Modos de autonomia da fábrica (H.2/H.3 do plano).
 *
 * O modo efetivo vive no D1 (`modo_autonomia`, 1 a 4) e o padrão é o mais
 * conservador. Este módulo só aplica a matriz: subir de modo é decisão do
 * responsável, não do agente.
 */

export type ModoAutonomia = 1 | 2 | 3 | 4;
export const MODO_PADRAO: ModoAutonomia = 1;

export type AcaoFabrica =
  | 'criar_issue_tecnica'
  | 'criar_issue_editorial'
  | 'revisao_codigo'
  | 'revisao_editorial'
  | 'merge_low'
  | 'merge_high'
  | 'publicar_editorial'
  | 'criar_release'
  | 'deploy_producao'
  | 'alterar_segredo'
  | 'migracao_dados'
  | 'descartar_trabalho';

/** `executar` = o agente faz; `propor` = só propõe, humano/plataforma decide; `negar` = humano. */
export type Decisao = 'executar' | 'propor' | 'negar';

// Todas as faixas de risco são elegíveis para auto-merge quando cumprem as
// exigências automáticas do playbook. Deploy continua sendo o gate da
// plataforma (propor) e ações destrutivas continuam negadas.
const MATRIZ: Record<AcaoFabrica, [Decisao, Decisao, Decisao, Decisao]> = {
  criar_issue_tecnica: ['executar', 'executar', 'executar', 'executar'],
  criar_issue_editorial: ['propor', 'propor', 'propor', 'executar'],
  revisao_codigo: ['executar', 'executar', 'executar', 'executar'],
  revisao_editorial: ['executar', 'executar', 'executar', 'executar'],
  merge_low: ['executar', 'executar', 'executar', 'executar'],
  merge_high: ['executar', 'executar', 'executar', 'executar'],
  publicar_editorial: ['negar', 'negar', 'executar', 'executar'],
  criar_release: ['negar', 'negar', 'propor', 'propor'],
  deploy_producao: ['propor', 'propor', 'propor', 'propor'],
  alterar_segredo: ['negar', 'negar', 'negar', 'negar'],
  migracao_dados: ['negar', 'negar', 'negar', 'negar'],
  descartar_trabalho: ['negar', 'negar', 'negar', 'negar'],
};

export function decidir(modo: ModoAutonomia, acao: AcaoFabrica): Decisao {
  return MATRIZ[acao][modo - 1] ?? 'negar';
}

/** Lê o modo efetivo do D1; valor ausente ou inválido usa o padrão conservador. */
export async function modoAtual(env: Env): Promise<ModoAutonomia> {
  const valor = Number(await lerControle(env, CONTROLE_MODO));
  return valor === 2 || valor === 3 || valor === 4 ? valor : MODO_PADRAO;
}

export async function decidirAcao(env: Env, acao: AcaoFabrica): Promise<Decisao> {
  return decidir(await modoAtual(env), acao);
}
