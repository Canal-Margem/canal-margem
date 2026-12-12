import { DurableObject } from 'cloudflare:workers';

/**
 * Worker do sandbox: um Container Linux por tarefa, sem rota pública.
 *
 * O Worker da fábrica chama este Worker por service binding. Nenhum segredo é
 * guardado aqui; a credencial de modelo e de repositório é injetada na saída
 * HTTP pelo Worker chamador quando o Implementador entrar.
 */

type Env = Record<string, unknown>;

const TEMPO_INATIVIDADE_MS = 10 * 60 * 1000;
const TEMPO_COMANDO_MS = 2 * 60 * 1000;
const LIMITE_SAIDA = 200_000;

export interface ResultadoComando {
  exitCode: number;
  stdout: string;
  stderr: string;
}

interface PedidoExec {
  tarefa: string;
  argv: string[];
  cwd?: string;
  env?: Record<string, string>;
}

interface Exportacoes {
  Sandbox: {
    getByName(nome: string): {
      exec(argv: string[], cwd?: string, env?: Record<string, string>): Promise<ResultadoComando>;
    };
  };
}

function cortarSaida(texto: string): string {
  return texto.length > LIMITE_SAIDA ? `${texto.slice(0, LIMITE_SAIDA)}\n[saída truncada]` : texto;
}

export class Sandbox extends DurableObject<Env> {
  private iniciando: Promise<void> | undefined;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    const container = ctx.container;
    if (container?.running) {
      void ctx.blockConcurrencyWhile(() => container.setInactivityTimeout(TEMPO_INATIVIDADE_MS));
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
    let timer: ReturnType<typeof setTimeout> | undefined;
    const limite = new Promise<never>((_, rejeitar) => {
      timer = setTimeout(() => {
        (processo as { kill?: () => void }).kill?.();
        rejeitar(new Error('comando excedeu o tempo limite'));
      }, TEMPO_COMANDO_MS);
    });

    try {
      const saida = await Promise.race([processo.output(), limite]);
      const decodificador = new TextDecoder();

      return {
        exitCode: saida.exitCode,
        stdout: cortarSaida(decodificador.decode(saida.stdout)),
        stderr: cortarSaida(decodificador.decode(saida.stderr)),
      };
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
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
}

export default {
  async fetch(request: Request, _env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    if (request.method !== 'POST' || url.pathname !== '/exec') {
      return Response.json({ error: 'rota_desconhecida' }, { status: 404 });
    }

    const pedido = (await request.json()) as Partial<PedidoExec>;
    if (!pedido.tarefa?.trim()) {
      return Response.json({ error: 'tarefa_obrigatoria' }, { status: 400 });
    }
    if (!Array.isArray(pedido.argv) || pedido.argv.length === 0) {
      return Response.json({ error: 'argv_obrigatorio' }, { status: 400 });
    }

    const sandbox = (ctx.exports as unknown as Exportacoes).Sandbox.getByName(pedido.tarefa.trim());

    try {
      return Response.json(await sandbox.exec(pedido.argv, pedido.cwd, pedido.env));
    } catch (erro) {
      return Response.json(
        {
          error: 'falha_no_sandbox',
          detalhe: erro instanceof Error ? erro.message : String(erro),
        },
        { status: 500 },
      );
    }
  },
} satisfies ExportedHandler<Env>;
