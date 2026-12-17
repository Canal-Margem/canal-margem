import { DurableObject, WorkerEntrypoint } from 'cloudflare:workers';
import { montarConfigAgente } from './config';
import { prepararDns as prepararDnsSandbox } from './dns';
import {
  erroNoAgente,
  erroNoClone,
  erroNoPush,
  type PedidoAgente,
  type PedidoClone,
  type PedidoPush,
} from './validacao';

/**
 * Worker do sandbox: um Container Linux por tarefa, sem rota pública.
 *
 * O Worker da fábrica chama este Worker por service binding. Nenhum segredo é
 * guardado aqui: o token do GitHub chega por requisição, fica apenas na memória
 * do Durable Object e é injetado nas requisições HTTPS de saída pelo entrypoint
 * `GitGateway`. O container nunca vê o token.
 */

type Env = Record<string, unknown>;

const TEMPO_INATIVIDADE_MS = 30 * 60 * 1000;
const TEMPO_HEARTBEAT_MS = 4 * 60 * 1000;
const TEMPO_HEARTBEAT_MAX_MS = 40 * 60 * 1000;
const TEMPO_COMANDO_MS = 2 * 60 * 1000;
const TEMPO_INICIO_MS = 20 * 60 * 1000;
const TEMPO_CLONE_MS = 10 * 60 * 1000;
const TEMPO_AGENTE_MS = 20 * 60 * 1000;
const LIMITE_SAIDA = 200_000;
const CA_DOS_CONTAINERS = '/etc/cloudflare/certs/cloudflare-containers-ca.crt';
const MODELO_PADRAO = 'opencode-go/deepseek-v4.1-flash';
const SCRIPTS_FABRICA = '/opt/fabrica/scripts';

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

export interface ResultadoClone {
  clone: ResultadoComando;
  checkout: ResultadoComando | null;
}

export interface ResultadoDiff {
  status: string;
  stat: string;
  diff: string;
}

export interface ResultadoAgente extends ResultadoComando {
  tokens: number;
  custo: number;
  excedido: boolean;
  motivo: string;
}

interface StubSandbox {
  exec(
    argv: string[],
    cwd?: string,
    env?: Record<string, string>,
    timeoutMs?: number,
  ): Promise<ResultadoComando>;
  clone(pedido: PedidoClone): Promise<ResultadoClone>;
  agente(pedido: PedidoAgente): Promise<ResultadoAgente>;
  diff(): Promise<ResultadoDiff>;
  commit(mensagem: string): Promise<ResultadoComando>;
  push(pedido: PedidoPush): Promise<ResultadoComando>;
}

interface Exportacoes {
  Sandbox: { getByName(nome: string): StubSandbox };
  GitGateway: (opcoes?: { props?: PropsGitGateway }) => Fetcher;
  ModelGateway: (opcoes?: { props?: PropsModelGateway }) => Fetcher;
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

  /** Log estruturado do sandbox; nunca inclui env nem credenciais. */
  private registrar(dados: Record<string, unknown>): void {
    console.log(JSON.stringify({ origem: 'sandbox', ...dados }));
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

    const inicio = Date.now();
    const rotulo = argv.slice(0, 3).join(' ');
    this.registrar({ event: 'exec.inicio', cmd: rotulo, cwd, timeoutMs });

    const processo = await container.exec(argv, { cwd, env }).catch((erro) => {
      this.registrar({
        event: 'exec.erro',
        cmd: rotulo,
        ms: Date.now() - inicio,
        erro: erro instanceof Error ? erro.message : String(erro),
      });
      throw erro;
    });

    // Heartbeat por alarme mantém a instância viva enquanto o comando roda,
    // mesmo que o Durable Object reinicie no meio (o timeout não sobrevive).
    await this.iniciarHeartbeat();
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
      this.registrar({
        event: 'exec.fim',
        cmd: rotulo,
        ms: Date.now() - inicio,
        exitCode: saida.exitCode,
      });

      return {
        exitCode: saida.exitCode,
        stdout: cortarSaida(decodificador.decode(saida.stdout)),
        stderr: cortarSaida(decodificador.decode(saida.stderr)),
      };
    } catch (erro) {
      // Timeout vira um resultado comum (código 124, como o `timeout` do Linux)
      // para o chamador distinguir orçamento esgotado de falha do comando.
      if (erro instanceof Error && erro.message === 'comando excedeu o tempo limite') {
        this.registrar({ event: 'exec.timeout', cmd: rotulo, ms: Date.now() - inicio, timeoutMs });
        return { exitCode: 124, stdout: '', stderr: erro.message };
      }
      this.registrar({
        event: 'exec.erro',
        cmd: rotulo,
        ms: Date.now() - inicio,
        erro: erro instanceof Error ? erro.message : String(erro),
      });
      throw erro;
    } finally {
      if (timer !== undefined) clearTimeout(timer);
      await this.pararHeartbeat();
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
    await this.prepararDns();
    const container = this.ctx.container;
    if (!container) throw new Error('container não configurado');

    const gateway = (this.ctx.exports as unknown as Exportacoes).GitGateway({
      props: { repo: pedido.repo, token: pedido.token },
    });
    await container.interceptOutboundHttps('github.com', gateway);

    this.registrar({
      event: 'clone.inicio',
      repo: pedido.repo,
      branch: pedido.branch ?? null,
      existente: pedido.existente === true,
    });

    try {
      // O primeiro exec de um container frio inclui o start (pull da imagem),
      // que pode passar de 5 min; aquece antes de qualquer comando cronometrado.
      const aquecimento = await this.exec(['true'], '/workspace', {}, TEMPO_INICIO_MS);
      this.registrar({ event: 'clone.aquecimento', exitCode: aquecimento.exitCode });

      // Restos de uma tentativa anterior (o timeout mata o shell, não os filhos)
      // impedem o clone no mesmo diretório; limpa e confirma que sumiu.
      const limpeza = await this.exec(
        [
          'bash',
          '-lc',
          [
            "pkill -9 -f 'open[c]ode' 2>/dev/null || true",
            "pkill -9 -f 'pnp[m]' 2>/dev/null || true",
            "pkill -9 -f 'gi[t] clone' 2>/dev/null || true",
            'sleep 1',
            'rm -rf "$1"',
            'test ! -e "$1"',
          ].join('\n'),
          'limpeza',
          dir,
        ],
        '/workspace',
        {},
        TEMPO_COMANDO_MS,
      );
      if (limpeza.exitCode !== 0) {
        throw new Error(
          `workspace não pôde ser limpo (exit ${limpeza.exitCode}): ${limpeza.stderr.trim() || 'processo ainda usando o diretório'}`,
        );
      }

      const env = { GIT_SSL_CAINFO: CA_DOS_CONTAINERS, GIT_TERMINAL_PROMPT: '0' };
      const clone = pedido.existente
        ? await this.exec(
            [
              'git',
              'clone',
              '--depth',
              String(depth),
              '--branch',
              pedido.branch ?? 'main',
              `https://github.com/${pedido.repo}.git`,
              dir,
            ],
            '/workspace',
            env,
            TEMPO_CLONE_MS,
          )
        : await this.exec(
            [
              'git',
              'clone',
              '--depth',
              String(depth),
              `https://github.com/${pedido.repo}.git`,
              dir,
            ],
            '/workspace',
            env,
            TEMPO_CLONE_MS,
          );

      let checkout: ResultadoComando | null = null;
      if (!pedido.existente && clone.exitCode === 0 && pedido.branch) {
        checkout = await this.exec(['git', '-C', dir, 'switch', '-c', pedido.branch], dir, env);
      }

      this.registrar({ event: 'clone.fim', exitCode: clone.exitCode });
      return { clone, checkout };
    } catch (erro) {
      this.registrar({
        event: 'clone.erro',
        erro: erro instanceof Error ? erro.message : String(erro),
      });
      throw erro;
    }
  }

  /**
   * Roda o OpenCode no repositório com a chave do Go injetada na saída.
   *
   * A configuração fica fora do repositório (`/workspace/opencode.json`) para
   * não poluir o diff. A chave real nunca entra no container: o `ModelGateway`
   * substitui a credencial nas requisições para `opencode.ai`.
   */
  async agente(pedido: PedidoAgente): Promise<ResultadoAgente> {
    await this.iniciar();
    await this.prepararDns();
    const container = this.ctx.container;
    if (!container) throw new Error('container não configurado');

    const gateway = (this.ctx.exports as unknown as Exportacoes).ModelGateway({
      props: { token: pedido.token },
    });
    await container.interceptOutboundHttps('opencode.ai', gateway);

    const modelo = pedido.modelo ?? MODELO_PADRAO;
    const config = montarConfigAgente(modelo, pedido.passos);

    const preparo = await this.exec(
      ['bash', '-lc', 'printf %s "$OPENCODE_CONFIG_JSON" > /workspace/opencode.json'],
      '/workspace',
      { OPENCODE_CONFIG_JSON: JSON.stringify(config) },
    );
    if (preparo.exitCode !== 0)
      return { ...preparo, tokens: 0, custo: 0, excedido: false, motivo: '' };

    const roteiro = [
      'cd /workspace/repo',
      'stdbuf -oL -eL opencode run --format json --model "$MODELO" --agent implementador --auto --pure "$1" > /workspace/agente.jsonl 2> /workspace/agente.err &',
      'pid=$!',
      `node ${SCRIPTS_FABRICA}/vigia.mjs "$pid" "$MAX_TOKENS" "$MAX_CUSTO" &`,
      'vigia=$!',
      'wait "$pid"',
      'echo $? > /workspace/agente.exit',
      'kill "$vigia" 2>/dev/null',
      'exit 0',
    ].join('\n');

    const rodada = await this.exec(
      ['bash', '-lc', roteiro, 'implementador', pedido.prompt],
      '/workspace',
      {
        MODELO: modelo,
        MAX_TOKENS: String(pedido.maxTokens ?? 0),
        MAX_CUSTO: String(pedido.maxCusto ?? 0),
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
    if (rodada.exitCode === 124) {
      return { ...rodada, tokens: 0, custo: 0, excedido: true, motivo: 'tempo limite' };
    }

    const resumo = await this.exec(['node', `${SCRIPTS_FABRICA}/resumo.mjs`], '/workspace');
    if (resumo.exitCode !== 0) {
      return {
        exitCode: 1,
        stdout: '',
        stderr: `resumo falhou: ${resumo.stderr.trim()}`,
        tokens: 0,
        custo: 0,
        excedido: false,
        motivo: '',
      };
    }

    const dados = JSON.parse(resumo.stdout) as {
      exitCode: number;
      tokens: number;
      custo: number;
      texto: string;
      excedido: boolean;
      motivo: string;
      stderr: string;
    };
    return {
      exitCode: dados.exitCode,
      stdout: cortarSaida(dados.texto),
      stderr: cortarSaida(dados.stderr),
      tokens: dados.tokens,
      custo: dados.custo,
      excedido: dados.excedido,
      motivo: dados.motivo,
    };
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
    await this.prepararDns();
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

  private heartbeats = 0;

  private async iniciarHeartbeat(): Promise<void> {
    this.heartbeats += 1;
    // TTL: se o comando se perder, o alarme para em vez de manter a instância viva.
    await this.ctx.storage.put('heartbeat', Date.now() + TEMPO_HEARTBEAT_MAX_MS);
    await this.ctx.storage.setAlarm(Date.now() + TEMPO_HEARTBEAT_MS);
  }

  private async pararHeartbeat(): Promise<void> {
    this.heartbeats = Math.max(0, this.heartbeats - 1);
    if (this.heartbeats > 0) return;
    await this.ctx.storage.delete('heartbeat');
    await this.ctx.storage.deleteAlarm();
  }

  /**
   * Heartbeat: reativa o timeout de inatividade e se reagenda enquanto houver
   * comando rodando e o prazo máximo não tiver acabado.
   */
  async alarm(): Promise<void> {
    const ate = await this.ctx.storage.get<number>('heartbeat');
    if (!ate || Date.now() > ate) {
      await this.ctx.storage.delete('heartbeat');
      return;
    }

    const container = this.ctx.container;
    if (!container?.running) {
      await this.ctx.storage.delete('heartbeat');
      return;
    }

    await container.setInactivityTimeout(TEMPO_INATIVIDADE_MS);
    await this.ctx.storage.setAlarm(Date.now() + TEMPO_HEARTBEAT_MS);
  }

  private dnsEmAndamento: Promise<void> | null = null;

  /**
   * Em algumas redes o DNS UDP do container é bloqueado. Se `github.com` não
   * resolver, força TCP (`use-vc`) no `resolv.conf` e reverte se a nova sonda
   * falhar. Serializa o preflight no Durable Object para não duplicar o reparo
   * em clone/agente/push concorrentes.
   */
  private async prepararDns(): Promise<void> {
    if (!this.dnsEmAndamento) {
      this.dnsEmAndamento = prepararDnsSandbox({
        executar: (argv) => this.exec(argv, '/workspace', {}),
        registrar: (evento) => this.registrar(evento),
      }).finally(() => {
        this.dnsEmAndamento = null;
      });
    }
    await this.dnsEmAndamento;
  }

  private async iniciar(): Promise<void> {
    const container = this.ctx.container;
    if (!container) throw new Error('container não configurado');

    const precisouIniciar = !container.running && this.iniciando === undefined;
    const inicio = Date.now();
    if (precisouIniciar) this.registrar({ event: 'container.start' });

    this.iniciando ??= (async () => {
      if (!container.running) {
        container.start({
          image: container.images.base,
          instance: 'basic',
          enableInternet: true,
        });
      }
      await container.setInactivityTimeout(TEMPO_INATIVIDADE_MS);
      this.ctx.waitUntil(container.monitor().catch(() => undefined));
    })().finally(() => {
      this.iniciando = undefined;
    });

    await this.iniciando;
    if (precisouIniciar) this.registrar({ event: 'container.iniciado', ms: Date.now() - inicio });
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
