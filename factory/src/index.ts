import { JobAgent } from './agent';
import { resumir, tratarInteracaoDiscord } from './discord';
import type { Env } from './env';
import { tratarWebhookGithub } from './github';
import { compararSegredo, json } from './http';

export { JobAgent };

export default {
  async fetch(request: Request, env: Env, ctx?: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === 'GET' && url.pathname === '/health') {
      return json({ status: 'ok', servico: 'canal-margem-fabrica' });
    }

    if (request.method === 'GET' && url.pathname === '/status') {
      const autorizado = compararSegredo(
        env.STATUS_TOKEN,
        request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? null,
      );
      if (env.STATUS_TOKEN && !autorizado) return json({ error: 'nao_autorizado' }, 401);
      return json(await resumir(env));
    }

    if (request.method === 'POST' && url.pathname === '/github') {
      return tratarWebhookGithub(request, env);
    }

    if (request.method === 'POST' && url.pathname === '/discord') {
      return tratarInteracaoDiscord(request, env, ctx);
    }

    return json({ error: 'rota_desconhecida' }, 404);
  },
} satisfies ExportedHandler<Env>;
