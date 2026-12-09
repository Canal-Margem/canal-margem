import type { Env } from './env';

export type NivelLog = 'info' | 'warn' | 'error';

/** Log estruturado em uma linha JSON, como o Worker já registra na Cloudflare. */
export function log(evento: { event: string; level?: NivelLog } & Record<string, unknown>): void {
  const { level = 'info', ...resto } = evento;
  console.log(JSON.stringify({ ts: new Date().toISOString(), level, ...resto }));
}

export interface Auditoria {
  actor: string;
  action: string;
  target?: string | null;
  detail?: string | null;
}

/** Trilha de auditoria durável em D1. */
export async function auditar(env: Env, entrada: Auditoria): Promise<void> {
  await env.DB.prepare(
    'INSERT INTO audit (at, actor, action, target, detail) VALUES (?, ?, ?, ?, ?)',
  )
    .bind(
      new Date().toISOString(),
      entrada.actor,
      entrada.action,
      entrada.target ?? null,
      entrada.detail ?? null,
    )
    .run();
}
