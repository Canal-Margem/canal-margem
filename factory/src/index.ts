import { JobAgent } from './agent';
import { resumir, tratarInteracaoDiscord } from './discord';
import type { Env } from './env';
import { tratarWebhookGithub } from './github';
import { tokenGithub } from './github-auth';
import { compararSegredo, json } from './http';
import { erroNoPedido, implementar, type PedidoImplementar } from './implementador';
import { executarDigest } from './metricas';
import { log } from './observability';
import { despacharTarefa } from './orchestrator';
import { type NomeStatus, STATUS_PROJETO, sincronizarCard } from './projects';
import { verificarAlvos } from './verificacao';

export { JobAgent };

export default {
  async fetch(request: Request, env: Env, ctx?: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === 'GET' && url.pathname === '/health') {
      return json({
        status: 'ok',
        servico: 'canal-margem-fabrica',
        versao: env.CF_VERSION_METADATA?.id ?? null,
      });
    }

    if (request.method === 'GET' && url.pathname === '/verificacao') {
      const resultado = await verificarAlvos(
        env,
        undefined,
        url.searchParams.get('fresco') === '1',
      );
      return json(resultado, resultado.ok ? 200 : 502);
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

    if (request.method === 'POST' && url.pathname === '/sandbox/clone') {
      if (!env.STATUS_TOKEN) return json({ error: 'nao_configurado' }, 503);

      const autorizado = compararSegredo(
        env.STATUS_TOKEN,
        request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? null,
      );
      if (!autorizado) return json({ error: 'nao_autorizado' }, 401);

      let pedido: { tarefa?: string; repo?: string; branch?: string; dir?: string; depth?: number };
      try {
        pedido = (await request.json()) as typeof pedido;
      } catch {
        return json({ error: 'json_invalido' }, 400);
      }

      const tarefa = pedido.tarefa?.trim();
      if (!tarefa) return json({ error: 'tarefa_obrigatoria' }, 400);
      if (!pedido.repo) return json({ error: 'repo_obrigatorio' }, 400);

      const token = await tokenGithub(env);
      if (!token) return json({ error: 'github_nao_configurado' }, 503);

      return env.SANDBOX_WORKER.fetch('https://sandbox/clone', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...pedido, tarefa, token }),
      });
    }

    if (request.method === 'POST' && url.pathname === '/sandbox/agent') {
      if (!env.STATUS_TOKEN) return json({ error: 'nao_configurado' }, 503);

      const autorizado = compararSegredo(
        env.STATUS_TOKEN,
        request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? null,
      );
      if (!autorizado) return json({ error: 'nao_autorizado' }, 401);

      let pedido: { tarefa?: string; prompt?: string; modelo?: string; passos?: number };
      try {
        pedido = (await request.json()) as typeof pedido;
      } catch {
        return json({ error: 'json_invalido' }, 400);
      }

      const tarefa = pedido.tarefa?.trim();
      if (!tarefa) return json({ error: 'tarefa_obrigatoria' }, 400);
      if (!pedido.prompt?.trim()) return json({ error: 'prompt_obrigatorio' }, 400);
      if (!env.OPENCODE_API_KEY) return json({ error: 'modelo_nao_configurado' }, 503);

      return env.SANDBOX_WORKER.fetch('https://sandbox/agent', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...pedido, tarefa, token: env.OPENCODE_API_KEY }),
      });
    }

    if (request.method === 'POST' && url.pathname === '/sandbox/implementar') {
      if (!env.STATUS_TOKEN) return json({ error: 'nao_configurado' }, 503);

      const autorizado = compararSegredo(
        env.STATUS_TOKEN,
        request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? null,
      );
      if (!autorizado) return json({ error: 'nao_autorizado' }, 401);

      let pedido: Partial<PedidoImplementar>;
      try {
        pedido = (await request.json()) as Partial<PedidoImplementar>;
      } catch {
        return json({ error: 'json_invalido' }, 400);
      }

      const problema = erroNoPedido(pedido);
      if (problema) return json({ error: problema }, 400);

      const resultado = await implementar(env, pedido as PedidoImplementar);
      return json(resultado.corpo, resultado.status);
    }

    if (request.method === 'POST' && url.pathname === '/evals') {
      if (!env.STATUS_TOKEN) return json({ error: 'nao_configurado' }, 503);

      const autorizado = compararSegredo(
        env.STATUS_TOKEN,
        request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? null,
      );
      if (!autorizado) return json({ error: 'nao_autorizado' }, 401);

      let pedido: { repo?: string };
      try {
        pedido = (await request.json()) as typeof pedido;
      } catch {
        return json({ error: 'json_invalido' }, 400);
      }
      const repo = pedido.repo?.trim();
      if (!repo) return json({ error: 'repo_obrigatorio' }, 400);

      const despacho = await despacharTarefa(env, {
        repo,
        pullRequest: 0,
        sha: `evals-${Date.now()}`,
        stage: 'eval',
      });
      return json({ ok: true, despacho }, 202);
    }

    if (request.method === 'POST' && url.pathname === '/tarefa') {
      if (!env.STATUS_TOKEN) return json({ error: 'nao_configurado' }, 503);

      const autorizado = compararSegredo(
        env.STATUS_TOKEN,
        request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? null,
      );
      if (!autorizado) return json({ error: 'nao_autorizado' }, 401);

      let pedido: {
        repo?: string;
        stage?: string;
        pullRequest?: number;
        issue?: number;
        sha?: string;
        prompt?: string;
        fontes?: unknown;
        rodada?: number;
      };
      try {
        pedido = (await request.json()) as typeof pedido;
      } catch {
        return json({ error: 'json_invalido' }, 400);
      }

      const repo = pedido.repo?.trim();
      const stage = pedido.stage?.trim();
      if (!repo) return json({ error: 'repo_obrigatorio' }, 400);
      if (!stage) return json({ error: 'stage_obrigatorio' }, 400);
      if (pedido.rodada !== undefined && (!Number.isInteger(pedido.rodada) || pedido.rodada < 0)) {
        return json({ error: 'rodada_invalida' }, 400);
      }

      const despacho = await despacharTarefa(env, {
        repo,
        stage,
        pullRequest: pedido.pullRequest ?? 0,
        sha: pedido.sha ?? `${stage}-${Date.now()}`,
        ...(pedido.issue ? { issue: pedido.issue } : {}),
        ...(pedido.prompt ? { prompt: pedido.prompt } : {}),
        ...(Array.isArray(pedido.fontes)
          ? { fontes: pedido.fontes.filter((fonte): fonte is string => typeof fonte === 'string') }
          : {}),
        ...(pedido.rodada !== undefined ? { rodada: pedido.rodada } : {}),
      });
      return json({ ok: true, despacho }, 202);
    }

    if (request.method === 'POST' && url.pathname === '/batedor') {
      if (!env.STATUS_TOKEN) return json({ error: 'nao_configurado' }, 503);

      const autorizado = compararSegredo(
        env.STATUS_TOKEN,
        request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? null,
      );
      if (!autorizado) return json({ error: 'nao_autorizado' }, 401);

      let pedido: { tarefa?: string; repo?: string; fontes?: unknown };
      try {
        pedido = (await request.json()) as typeof pedido;
      } catch {
        return json({ error: 'json_invalido' }, 400);
      }

      const tarefa = pedido.tarefa?.trim();
      if (!tarefa) return json({ error: 'tarefa_obrigatoria' }, 400);
      if (!pedido.repo) return json({ error: 'repo_obrigatorio' }, 400);
      const fontes = pedido.fontes === undefined ? [] : pedido.fontes;
      if (
        !Array.isArray(fontes) ||
        fontes.length > 10 ||
        fontes.some((fonte) => typeof fonte !== 'string' || !fonte)
      ) {
        return json({ error: 'fontes_invalidas' }, 400);
      }

      const despacho = await despacharTarefa(env, {
        repo: pedido.repo,
        pullRequest: 0,
        sha: `batedor-${Date.now()}`,
        stage: 'scout',
        fontes: fontes as string[],
      });
      return json({ ok: true, despacho }, 202);
    }

    if (request.method === 'POST' && url.pathname === '/projetos') {
      if (!env.STATUS_TOKEN) return json({ error: 'nao_configurado' }, 503);

      const autorizado = compararSegredo(
        env.STATUS_TOKEN,
        request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? null,
      );
      if (!autorizado) return json({ error: 'nao_autorizado' }, 401);

      let pedido: Record<string, unknown>;
      try {
        const bruto = (await request.json()) as unknown;
        if (!bruto || typeof bruto !== 'object' || Array.isArray(bruto)) {
          return json({ error: 'json_invalido' }, 400);
        }
        pedido = bruto as Record<string, unknown>;
      } catch {
        return json({ error: 'json_invalido' }, 400);
      }

      const repo = typeof pedido.repo === 'string' ? pedido.repo.trim() : '';
      if (!repo) return json({ error: 'repo_obrigatorio' }, 400);
      const numero = pedido.numero;
      if (typeof numero !== 'number' || !Number.isInteger(numero) || numero <= 0) {
        return json({ error: 'numero_invalido' }, 400);
      }
      const tipo = pedido.tipo ?? 'pull_request';
      if (tipo !== 'pull_request' && tipo !== 'issue') {
        return json({ error: 'tipo_invalido' }, 400);
      }
      const statusValidos = Object.values(STATUS_PROJETO) as string[];
      if (typeof pedido.status !== 'string' || !statusValidos.includes(pedido.status)) {
        return json({ error: 'status_invalido' }, 400);
      }

      try {
        const card = await sincronizarCard(env, {
          repo,
          numero,
          tipo,
          status: pedido.status as NomeStatus,
        });
        return json({ ok: true, card });
      } catch (erro) {
        const mensagem = erro instanceof Error ? erro.message : String(erro);
        const statusErro = Number(mensagem.match(/graphql respondeu (\d{3})/)?.[1] ?? 0);
        const http =
          statusErro >= 400 && statusErro < 500
            ? statusErro
            : mensagem.includes('não encontrado')
              ? 404
              : 502;
        return json({ ok: false, error: mensagem }, http);
      }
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

      return env.SANDBOX_WORKER.fetch('https://sandbox/exec', {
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

  /**
   * Descoberta contínua: envia o digest e acorda o Batedor com as fontes
   * configuradas. O digest é barato; o Batedor só roda com repositório.
   */
  async scheduled(controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(
      executarDigest(env).catch((erro) => {
        log({
          event: 'digest.falhou',
          level: 'warn',
          erro: erro instanceof Error ? erro.message : String(erro),
        });
      }),
    );

    const fontes = (env.BATEDOR_FONTES ?? '')
      .split(',')
      .map((fonte) => fonte.trim())
      .filter(Boolean)
      .slice(0, 10);

    if (!env.BATEDOR_REPO) {
      log({ event: 'batedor.cron.ignorado', motivo: 'BATEDOR_REPO não configurado' });
      return;
    }

    ctx.waitUntil(
      despacharTarefa(env, {
        repo: env.BATEDOR_REPO,
        pullRequest: 0,
        sha: `cron-${controller.scheduledTime}`,
        stage: 'scout',
        fontes,
      }),
    );
  },
} satisfies ExportedHandler<Env>;
