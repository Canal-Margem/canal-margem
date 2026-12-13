import { DurableObject, WorkerEntrypoint } from 'cloudflare:workers';

/**
 * Worker do sandbox: um Container Linux por tarefa, sem rota pública.
 *
 * O Worker da fábrica chama este Worker por service binding. Nenhum segredo é
 * guardado aqui: o token do GitHub chega por requisição, fica apenas na memória
 * do Durable Object e é injetado nas requisições HTTPS de saída pelo entrypoint
 * `GitGateway`. O container nunca vê o token.
 */

type Env = Record<string, unknown>;

const TEMPO_INATIVIDADE_MS = 10 * 60 * 1000;
const TEMPO_COMANDO_MS = 2 * 60 * 1000;
const TEMPO_CLONE_MS = 5 * 60 * 1000;
const TEMPO_AGENTE_MS = 20 * 60 * 1000;
const LIMITE_SAIDA = 200_000;
const CA_DOS_CONTAINERS = '/etc/cloudflare/certs/cloudflare-containers-ca.crt';
const MODELO_PADRAO = 'opencode-go/deepseek-v4.1-flash';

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
  timeoutMs?: number;
}

interface PropsGitGateway {
  repo: string;
  token: string;
  permitePush?: boolean;
}

interface PropsModelGateway {
  token: string;
}

interface PedidoAgente {
  tarefa: string;
  token: string;
  prompt: string;
  modelo?: string;
  passos?: number;
  timeoutMs?: number;
}

interface PedidoClone {
  tarefa: string;
  repo: string;
  token: string;
  dir?: string;
  branch?: string;
  depth?: number;
}

export interface ResultadoClone {
  clone: ResultadoComando;
  checkout: ResultadoComando | null;
}

export interface ResultadoDiff {
  status: string;
  stat: string;
  diff: string;
}

interface PedidoPush {
  tarefa: string;
  repo: string;
  token: string;
  branch: string;
}

interface StubSandbox {
  exec(
    argv: string[],
    cwd?: string,
    env?: Record<string, string>,
    timeoutMs?: number,
  ): Promise<ResultadoComando>;
  clone(pedido: PedidoClone): Promise<ResultadoClone>;
  agente(pedido: PedidoAgente): Promise<ResultadoComando>;
  diff(): Promise<ResultadoDiff>;
  commit(mensagem: string): Promise<ResultadoComando>;
  push(pedido: PedidoPush): Promise<ResultadoComando>;
}

interface Exportacoes {
  Sandbox: { getByName(nome: string): StubSandbox };
  GitGateway: (opcoes?: { props?: PropsGitGateway }) => Fetcher;
  ModelGateway: (opcoes?: { props?: PropsModelGateway }) => Fetcher;
}

const REPO_VALIDO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const DIR_VALIDO = /^\/workspace(\/[\w.-]+)+$/;
const BRANCH_VALIDA = /^[A-Za-z0-9._/-]+$/;
const MODELO_VALIDO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

function erroNoAgente(pedido: Partial<PedidoAgente>): string | null {
  if (!pedido.tarefa?.trim()) return 'tarefa_obrigatoria';
  if (!pedido.token) return 'token_obrigatorio';
  if (!pedido.prompt?.trim()) return 'prompt_obrigatorio';
  if (pedido.modelo !== undefined && !MODELO_VALIDO.test(pedido.modelo)) return 'modelo_invalido';
  if (
    pedido.passos !== undefined &&
    (!Number.isInteger(pedido.passos) || pedido.passos < 1 || pedido.passos > 200)
  )
    return 'passos_invalidos';
  if (
    pedido.timeoutMs !== undefined &&
    (!Number.isInteger(pedido.timeoutMs) ||
      pedido.timeoutMs < 1_000 ||
      pedido.timeoutMs > 1_800_000)
  )
    return 'timeout_invalido';
  return null;
}

function erroNoClone(pedido: Partial<PedidoClone>): string | null {
  if (!pedido.tarefa?.trim()) return 'tarefa_obrigatoria';
  if (!pedido.repo || !REPO_VALIDO.test(pedido.repo)) return 'repo_invalido';
  if (!pedido.token) return 'token_obrigatorio';
  if (pedido.dir !== undefined && !DIR_VALIDO.test(pedido.dir)) return 'dir_invalido';
  if (
    pedido.branch !== undefined &&
    (!BRANCH_VALIDA.test(pedido.branch) || pedido.branch.startsWith('-'))
  )
    return 'branch_invalida';
  if (
    pedido.depth !== undefined &&
    (!Number.isInteger(pedido.depth) || pedido.depth < 1 || pedido.depth > 100)
  )
    return 'depth_invalido';
  return null;
}

function erroNoPush(pedido: Partial<PedidoPush>): string | null {
  if (!pedido.tarefa?.trim()) return 'tarefa_obrigatoria';
  if (!pedido.repo || !REPO_VALIDO.test(pedido.repo)) return 'repo_invalido';
  if (!pedido.token) return 'token_obrigatorio';
  if (!pedido.branch || !BRANCH_VALIDA.test(pedido.branch) || pedido.branch.startsWith('-'))
    return 'branch_invalida';
  return null;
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
    timeoutMs = TEMPO_COMANDO_MS,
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
      }, timeoutMs);
    });

    try {
      const saida = await Promise.race([processo.output(), limite]);
      const decodificador = new TextDecoder();

      return {
        exitCode: saida.exitCode,
        stdout: cortarSaida(decodificador.decode(saida.stdout)),
        stderr: cortarSaida(decodificador.decode(saida.stderr)),
      };
    } catch (erro) {
      // Timeout vira um resultado comum (código 124, como o `timeout` do Linux)
      // para o chamador distinguir orçamento esgotado de falha do comando.
      if (erro instanceof Error && erro.message === 'comando excedeu o tempo limite') {
        return { exitCode: 124, stdout: '', stderr: erro.message };
      }
      throw erro;
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  }

  /**
   * Clona o repositório em `dir` sem entregar o token ao container.
   *
   * O Git fala com `github.com`, que é interceptado pelo `GitGateway`; o
   * gateway valida o caminho e injeta a credencial na requisição de saída.
   */
  async clone(pedido: PedidoClone): Promise<ResultadoClone> {
    const dir = pedido.dir ?? '/workspace/repo';
    const depth = pedido.depth ?? 1;

    await this.iniciar();
    const container = this.ctx.container;
    if (!container) throw new Error('container não configurado');

    const gateway = (this.ctx.exports as unknown as Exportacoes).GitGateway({
      props: { repo: pedido.repo, token: pedido.token },
    });
    await container.interceptOutboundHttps('github.com', gateway);

    await this.exec(['rm', '-rf', dir]);

    const env = { GIT_SSL_CAINFO: CA_DOS_CONTAINERS, GIT_TERMINAL_PROMPT: '0' };
    const clone = await this.exec(
      ['git', 'clone', '--depth', String(depth), `https://github.com/${pedido.repo}.git`, dir],
      '/workspace',
      env,
      TEMPO_CLONE_MS,
    );

    let checkout: ResultadoComando | null = null;
    if (clone.exitCode === 0 && pedido.branch) {
      checkout = await this.exec(['git', '-C', dir, 'switch', '-c', pedido.branch], dir, env);
    }

    return { clone, checkout };
  }

  /**
   * Roda o OpenCode no repositório com a chave do Go injetada na saída.
   *
   * A configuração fica fora do repositório (`/workspace/opencode.json`) para
   * não poluir o diff. A chave real nunca entra no container: o `ModelGateway`
   * substitui a credencial nas requisições para `opencode.ai`.
   */
  async agente(pedido: PedidoAgente): Promise<ResultadoComando> {
    await this.iniciar();
    const container = this.ctx.container;
    if (!container) throw new Error('container não configurado');

    const gateway = (this.ctx.exports as unknown as Exportacoes).ModelGateway({
      props: { token: pedido.token },
    });
    await container.interceptOutboundHttps('opencode.ai', gateway);

    const modelo = pedido.modelo ?? MODELO_PADRAO;
    const config = {
      $schema: 'https://opencode.ai/config.json',
      model: modelo,
      provider: { 'opencode-go': { options: { apiKey: 'injetado-pelo-worker' } } },
      agent: { implementador: { mode: 'primary', steps: pedido.passos ?? 40 } },
    };

    const escrita = await this.exec(
      ['bash', '-lc', 'printf %s "$OPENCODE_CONFIG_JSON" > /workspace/opencode.json'],
      '/workspace',
      { OPENCODE_CONFIG_JSON: JSON.stringify(config) },
    );
    if (escrita.exitCode !== 0) return escrita;

    return this.exec(
      [
        'opencode',
        'run',
        '--model',
        modelo,
        '--agent',
        'implementador',
        '--auto',
        '--pure',
        pedido.prompt,
      ],
      '/workspace/repo',
      {
        OPENCODE_CONFIG: '/workspace/opencode.json',
        OPENCODE_API_KEY: 'injetado-pelo-worker',
        OPENCODE_DISABLE_PROJECT_CONFIG: '1',
        OPENCODE_DISABLE_AUTOUPDATE: '1',
        OPENCODE_DISABLE_LSP_DOWNLOAD: '1',
        NODE_EXTRA_CA_CERTS: CA_DOS_CONTAINERS,
        HOME: '/workspace',
      },
      pedido.timeoutMs ?? TEMPO_AGENTE_MS,
    );
  }
  /**
   * Captura o estado e o diff completo do repositório, já com tudo staged.
   *
   * `git diff` sozinho não vê arquivos novos; o `git add -A` antes garante que
   * o diff represente exatamente o que será commitado.
   */
  async diff(): Promise<ResultadoDiff> {
    const env = { GIT_TERMINAL_PROMPT: '0' };
    const add = await this.exec(['git', '-C', '/workspace/repo', 'add', '-A'], '/workspace', env);
    if (add.exitCode !== 0) throw new Error(`git add falhou: ${add.stderr.trim()}`);

    const status = await this.exec(
      ['git', '-C', '/workspace/repo', 'status', '--porcelain'],
      '/workspace',
      env,
    );
    const stat = await this.exec(
      ['git', '-C', '/workspace/repo', 'diff', '--cached', '--stat'],
      '/workspace',
      env,
    );
    const diff = await this.exec(
      ['git', '-C', '/workspace/repo', 'diff', '--cached'],
      '/workspace',
      env,
    );

    return { status: status.stdout, stat: stat.stdout, diff: diff.stdout };
  }

  /** Commita o que está staged, com a identidade da fábrica. */
  async commit(mensagem: string): Promise<ResultadoComando> {
    return this.exec(
      [
        'git',
        '-C',
        '/workspace/repo',
        '-c',
        'user.name=canal-margem-fabrica[bot]',
        '-c',
        'user.email=canal-margem-fabrica[bot]@users.noreply.github.com',
        'commit',
        '-m',
        mensagem,
      ],
      '/workspace',
      { GIT_TERMINAL_PROMPT: '0' },
    );
  }

  /**
   * Empurra a branch da tarefa. O `GitGateway` é re-registrado liberando
   * `git-receive-pack`; o token de escrita continua fora do container.
   */
  async push(pedido: PedidoPush): Promise<ResultadoComando> {
    await this.iniciar();
    const container = this.ctx.container;
    if (!container) throw new Error('container não configurado');

    const gateway = (this.ctx.exports as unknown as Exportacoes).GitGateway({
      props: { repo: pedido.repo, token: pedido.token, permitePush: true },
    });
    await container.interceptOutboundHttps('github.com', gateway);

    return this.exec(
      ['git', '-C', '/workspace/repo', 'push', 'origin', `HEAD:refs/heads/${pedido.branch}`],
      '/workspace',
      { GIT_SSL_CAINFO: CA_DOS_CONTAINERS, GIT_TERMINAL_PROMPT: '0' },
      TEMPO_CLONE_MS,
    );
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

/**
 * Entrypoint que recebe as requisições HTTPS do container para `github.com`.
 *
 * Aceita apenas as requisições do repositório configurado e injeta a
 * credencial. Push (`git-receive-pack`) só é liberado quando `permitePush` está
 * ligado; qualquer outro repositório ou rota recebe 403.
 */
export class GitGateway extends WorkerEntrypoint<Env, PropsGitGateway> {
  async fetch(request: Request): Promise<Response> {
    const { repo, token, permitePush } = this.ctx.props ?? {};
    if (!repo || !token) return new Response('Forbidden', { status: 403 });

    const url = new URL(request.url);
    const caminho = `/${repo}.git`;
    const buscaRepositorio =
      (request.method === 'GET' &&
        url.pathname === `${caminho}/info/refs` &&
        url.search === '?service=git-upload-pack') ||
      (request.method === 'POST' && url.pathname === `${caminho}/git-upload-pack`) ||
      (permitePush &&
        request.method === 'GET' &&
        url.pathname === `${caminho}/info/refs` &&
        url.search === '?service=git-receive-pack') ||
      (permitePush && request.method === 'POST' && url.pathname === `${caminho}/git-receive-pack`);

    if (url.hostname !== 'github.com' || !buscaRepositorio) {
      return new Response('Forbidden', { status: 403 });
    }

    const headers = new Headers(request.headers);
    headers.set('Authorization', `Basic ${btoa(`x-access-token:${token}`)}`);

    return fetch(new Request(request, { headers }));
  }
}

/**
 * Entrypoint que injeta a chave do OpenCode Go nas requisições do modelo.
 *
 * Só aceita o host `opencode.ai` e caminhos de inferência do Go. Qualquer outra
 * rota recebe 403, então a chave não serve como credencial geral.
 */
export class ModelGateway extends WorkerEntrypoint<Env, PropsModelGateway> {
  async fetch(request: Request): Promise<Response> {
    const { token } = this.ctx.props ?? {};
    if (!token) return new Response('Forbidden', { status: 403 });

    const url = new URL(request.url);
    if (url.hostname !== 'opencode.ai' || !url.pathname.startsWith('/inference/go/')) {
      return new Response('Forbidden', { status: 403 });
    }

    const headers = new Headers(request.headers);
    headers.set('Authorization', `Bearer ${token}`);

    return fetch(new Request(request, { headers }));
  }
}

export default {
  async fetch(request: Request, _env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    if (request.method !== 'POST') {
      return Response.json({ error: 'rota_desconhecida' }, { status: 404 });
    }

    const exportacoes = ctx.exports as unknown as Exportacoes;

    if (url.pathname === '/clone') {
      const pedido = (await request.json()) as Partial<PedidoClone>;
      const problema = erroNoClone(pedido);
      if (problema) return Response.json({ error: problema }, { status: 400 });

      const sandbox = exportacoes.Sandbox.getByName((pedido.tarefa as string).trim());
      try {
        return Response.json(await sandbox.clone(pedido as PedidoClone));
      } catch (falha) {
        return Response.json(
          {
            error: 'falha_no_clone',
            detalhe: falha instanceof Error ? falha.message : String(falha),
          },
          { status: 500 },
        );
      }
    }

    if (url.pathname === '/agent') {
      const pedido = (await request.json()) as Partial<PedidoAgente>;
      const problema = erroNoAgente(pedido);
      if (problema) return Response.json({ error: problema }, { status: 400 });

      const sandbox = exportacoes.Sandbox.getByName((pedido.tarefa as string).trim());
      try {
        return Response.json(await sandbox.agente(pedido as PedidoAgente));
      } catch (falha) {
        return Response.json(
          {
            error: 'falha_no_agente',
            detalhe: falha instanceof Error ? falha.message : String(falha),
          },
          { status: 500 },
        );
      }
    }

    if (url.pathname === '/diff') {
      const pedido = (await request.json()) as { tarefa?: string };
      if (!pedido.tarefa?.trim())
        return Response.json({ error: 'tarefa_obrigatoria' }, { status: 400 });

      const sandbox = exportacoes.Sandbox.getByName(pedido.tarefa.trim());
      try {
        return Response.json(await sandbox.diff());
      } catch (falha) {
        return Response.json(
          {
            error: 'falha_no_diff',
            detalhe: falha instanceof Error ? falha.message : String(falha),
          },
          { status: 500 },
        );
      }
    }

    if (url.pathname === '/commit') {
      const pedido = (await request.json()) as { tarefa?: string; mensagem?: string };
      if (!pedido.tarefa?.trim())
        return Response.json({ error: 'tarefa_obrigatoria' }, { status: 400 });
      if (!pedido.mensagem?.trim())
        return Response.json({ error: 'mensagem_obrigatoria' }, { status: 400 });

      const sandbox = exportacoes.Sandbox.getByName(pedido.tarefa.trim());
      try {
        return Response.json(await sandbox.commit(pedido.mensagem.trim()));
      } catch (falha) {
        return Response.json(
          {
            error: 'falha_no_commit',
            detalhe: falha instanceof Error ? falha.message : String(falha),
          },
          { status: 500 },
        );
      }
    }

    if (url.pathname === '/push') {
      const pedido = (await request.json()) as Partial<PedidoPush>;
      const problema = erroNoPush(pedido);
      if (problema) return Response.json({ error: problema }, { status: 400 });

      const sandbox = exportacoes.Sandbox.getByName((pedido.tarefa as string).trim());
      try {
        return Response.json(await sandbox.push(pedido as PedidoPush));
      } catch (falha) {
        return Response.json(
          {
            error: 'falha_no_push',
            detalhe: falha instanceof Error ? falha.message : String(falha),
          },
          { status: 500 },
        );
      }
    }

    if (url.pathname !== '/exec') {
      return Response.json({ error: 'rota_desconhecida' }, { status: 404 });
    }

    const pedido = (await request.json()) as Partial<PedidoExec>;
    if (!pedido.tarefa?.trim()) {
      return Response.json({ error: 'tarefa_obrigatoria' }, { status: 400 });
    }
    if (!Array.isArray(pedido.argv) || pedido.argv.length === 0) {
      return Response.json({ error: 'argv_obrigatorio' }, { status: 400 });
    }
    if (
      pedido.timeoutMs !== undefined &&
      (!Number.isInteger(pedido.timeoutMs) ||
        pedido.timeoutMs < 1_000 ||
        pedido.timeoutMs > 1_800_000)
    ) {
      return Response.json({ error: 'timeout_invalido' }, { status: 400 });
    }

    const sandbox = exportacoes.Sandbox.getByName(pedido.tarefa.trim());

    try {
      return Response.json(
        await sandbox.exec(pedido.argv, pedido.cwd, pedido.env, pedido.timeoutMs),
      );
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
