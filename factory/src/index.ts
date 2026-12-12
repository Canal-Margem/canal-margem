import { JobAgent } from './agent';
import { resumir, tratarInteracaoDiscord } from './discord';
import type { Env } from './env';
import { tratarWebhookGithub } from './github';
import { compararSegredo, json } from './http';
import { Sandbox } from './sandbox';

export { JobAgent, Sandbox };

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

    if (request.method === 'POST' && url.pathname === '/spike') {
      if (!env.STATUS_TOKEN) return json({ error: 'nao_configurado' }, 503);
      const autorizado = compararSegredo(
        env.STATUS_TOKEN,
        request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? null,
      );
      if (!autorizado) return json({ error: 'nao_autorizado' }, 401);
      const stub = env.JOBS.get(env.JOBS.idFromName('spike-modelo'));
      const corpo = await request.text();
      return stub.fetch('https://job/spike', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: corpo,
      });
    }

    if (request.method === 'POST' && url.pathname === '/sandbox') {
      if (!env.STATUS_TOKEN) return json({ error: 'nao_configurado' }, 503);

      const autorizado = compararSegredo(
        env.STATUS_TOKEN,
        request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? null,
      );
      if (!autorizado) return json({ error: 'nao_autorizado' }, 401);

      const corpo = await request.text();
      let pedido: { tarefa?: string };
      try {
        pedido = JSON.parse(corpo) as { tarefa?: string };
      } catch {
        return json({ error: 'json_invalido' }, 400);
      }

      const tarefa = pedido.tarefa?.trim();
      if (!tarefa) return json({ error: 'tarefa_obrigatoria' }, 400);

      const stub = env.SANDBOX.get(env.SANDBOX.idFromName(tarefa));
      return stub.fetch('https://sandbox/exec', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: corpo,
      });
    }

    if (request.method === 'POST' && url.pathname === '/github') {
      return tratarWebhookGithub(request, env, ctx);
    }

    if (request.method === 'POST' && url.pathname === '/discord') {
      return tratarInteracaoDiscord(request, env, ctx);
    }

    return json({ error: 'rota_desconhecida' }, 404);
  },
} satisfies ExportedHandler<Env>;
