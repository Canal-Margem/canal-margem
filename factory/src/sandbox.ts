import type { Env } from './env';

/**
 * Sandbox de execução da fábrica: um Container Linux por tarefa.
 *
 * O código executado aqui é tratado como não confiável. O Worker decide o que
 * entra (comandos, arquivos, rede) e lê a saída de volta. Ver docs/05, Etapa 4.
 */

const TEMPO_INATIVIDADE_MS = 10 * 60 * 1000;

export interface ResultadoComando {
  exitCode: number;
  stdout: string;
  stderr: string;
}

interface PedidoExec {
  argv: string[];
  cwd?: string;
  env?: Record<string, string>;
}

export class Sandbox implements DurableObject {
  constructor(
    private readonly ctx: DurableObjectState,
    private readonly env: Env,
  ) {
    const container = ctx.container;
    if (container?.running) {
      void ctx.blockConcurrencyWhile(() => container.setInactivityTimeout(TEMPO_INATIVIDADE_MS));
    }
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (request.method !== 'POST' || url.pathname !== '/exec') {
      return Response.json({ error: 'rota_desconhecida' }, { status: 404 });
    }

    const pedido = (await request.json()) as Partial<PedidoExec>;
    if (!Array.isArray(pedido.argv) || pedido.argv.length === 0) {
      return Response.json({ error: 'argv_obrigatorio' }, { status: 400 });
    }

    try {
      return Response.json(await this.exec(pedido.argv, pedido.cwd, pedido.env));
    } catch (erro) {
      return Response.json(
        {
          error: 'falha_no_sandbox',
          detalhe: erro instanceof Error ? erro.message : String(erro),
        },
        { status: 500 },
      );
    }
  }

  async exec(
    argv: string[],
    cwd = '/workspace',
    env: Record<string, string> = {},
  ): Promise<ResultadoComando> {
    await this.iniciar();
    const container = this.ctx.container;
    if (!container) throw new Error('container não configurado');

    const processo = await container.exec(argv, { cwd, env });
    const saida = await processo.output();
    const decodificador = new TextDecoder();

    return {
      exitCode: saida.exitCode,
      stdout: decodificador.decode(saida.stdout),
      stderr: decodificador.decode(saida.stderr),
    };
  }

  private async iniciar(): Promise<void> {
    const container = this.ctx.container;
    if (!container) throw new Error('container não configurado');

    this.iniciando ??= (async () => {
      if (!container.running) {
        container.start({
          image: container.images.base,
          instance: 'lite',
          enableInternet: true,
        });
      }
      await container.setInactivityTimeout(TEMPO_INATIVIDADE_MS);
      this.ctx.waitUntil(container.monitor().catch(() => undefined));
    })().finally(() => {
      this.iniciando = undefined;
    });

    await this.iniciando;
  }

  private iniciando: Promise<void> | undefined;
}
