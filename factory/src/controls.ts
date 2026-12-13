import type { Env } from './env';

export const CONTROLE_KILL_SWITCH = 'kill_switch';
export const CONTROLE_REVISAO = 'revisao_automatica';
export const CONTROLE_IMPLEMENTACAO = 'implementacao_automatica';
export const CONTROLE_PLANEJAMENTO = 'planejamento_automatico';
export const CONTROLE_TRIAGEM = 'triagem_automatica';
export const CONTROLE_CURADORIA = 'curadoria_automatica';
export const CONTROLE_AUTONOMIA_EDITORIAL = 'autonomia_editorial_criterio';
export const CONTROLE_MODO = 'modo_autonomia';
export const CONTROLE_EDITORIAL = 'revisao_editorial';

export async function lerControle(env: Env, nome: string): Promise<string | null> {
  const linha = await env.DB.prepare('SELECT value FROM controls WHERE name = ?')
    .bind(nome)
    .first<{ value: string }>();
  return linha?.value ?? null;
}

export async function definirControle(
  env: Env,
  nome: string,
  valor: string,
  ator: string,
): Promise<void> {
  const agora = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO controls (name, value, updated_at, updated_by) VALUES (?, ?, ?, ?)
     ON CONFLICT(name) DO UPDATE SET
       value = excluded.value,
       updated_at = excluded.updated_at,
       updated_by = excluded.updated_by`,
  )
    .bind(nome, valor, agora, ator)
    .run();
}

/** O kill switch para novas execuções; o estado dos jobs é preservado. */
export async function fabricaPausada(env: Env): Promise<boolean> {
  return (await lerControle(env, CONTROLE_KILL_SWITCH)) === 'on';
}
