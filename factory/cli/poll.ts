/**
 * Poller local da fábrica.
 *
 * Lê issues e PRs abertos do GitHub com requisições condicionais (ETag) e
 * despacha os estágios correspondentes para a rota local `/tarefa`, com
 * concorrência limitada. Cobre o que o webhook faria no modo remoto: triagem de
 * issues abertas, revisão de PRs, transições de `hold`, encerramento/sync de
 * Projects e o Batedor periódico.
 *
 * É o gatilho do modo local: sem túnel, sem webhook, só tráfego de saída.
 *
 * @example
 * pnpm fabrica:poll --uma-vez --seco
 * pnpm fabrica:poll --intervalo 60
 * pnpm fabrica:poll --uma-vez --batedor-agora
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { executarComLimite } from '../src/paralelo.ts';
import {
  chaveDoPedido,
  type EstadoPr,
  esquecerPedidoFalho,
  estadosAposCiclo,
  filtrarPedidosNovos,
  type IssueGatilho,
  type PedidoEstagio,
  type PullGatilho,
  pedidosDasIssues,
  pedidosDeEntregaPorHold,
  pedidosDosPulls,
} from '../src/triggers.ts';

const API = 'https://api.github.com';
const CACHE = '.wrangler/fabrica-poll-cache.json';
const ESTADO = '.wrangler/fabrica-poll-estado.json';

const AJUDA = `Uso: pnpm fabrica:poll [opções]

  --repo <owner/repo>   repositório (padrão Canal-Margem/canal-margem)
  --intervalo <s>       segundos entre ciclos (padrão 60)
  --concorrencia <n>    despachos simultâneos (padrão 2)
  --url <url>           endpoint local (padrão http://127.0.0.1:8787/tarefa)
  --uma-vez             roda um ciclo e sai
  --seco                só mostra o que seria despachado
  --batedor-horas <n>   intervalo do Batedor em horas (padrão 24; 0 desliga)
  --batedor-agora       dispara o Batedor neste ciclo
  -h, --help            esta ajuda`;

const opcoes = {
  repo: 'Canal-Margem/canal-margem',
  intervalo: 60,
  concorrencia: 2,
  url: 'http://127.0.0.1:8787/tarefa',
  umaVez: false,
  seco: false,
  batedorHoras: 24,
  batedorAgora: false,
};

const args = process.argv.slice(2);
for (let indice = 0; indice < args.length; indice += 1) {
  const arg = args[indice];
  const valor = (): string => {
    const proximo = args[indice + 1];
    if (proximo === undefined) {
      console.error(`faltou valor para ${arg}`);
      process.exit(1);
    }
    indice += 1;
    return proximo;
  };

  if (arg === '--repo') opcoes.repo = valor();
  else if (arg === '--intervalo') opcoes.intervalo = Number(valor());
  else if (arg === '--concorrencia') opcoes.concorrencia = Number(valor());
  else if (arg === '--url') opcoes.url = valor();
  else if (arg === '--uma-vez') opcoes.umaVez = true;
  else if (arg === '--seco') opcoes.seco = true;
  else if (arg === '--batedor-horas') opcoes.batedorHoras = Number(valor());
  else if (arg === '--batedor-agora') opcoes.batedorAgora = true;
  else if (arg === '--help' || arg === '-h') {
    console.log(AJUDA);
    process.exit(0);
  } else {
    console.error(`opção desconhecida: ${arg}\n\n${AJUDA}`);
    process.exit(1);
  }
}

if (!Number.isFinite(opcoes.batedorHoras) || opcoes.batedorHoras < 0) {
  console.error('--batedor-horas precisa ser um número >= 0');
  process.exit(1);
}

/** Lê uma variável do ambiente ou de `factory/.dev.vars`. */
function lerVariavel(nome: string): string | null {
  if (process.env[nome]) return process.env[nome] as string;
  const arquivo = 'factory/.dev.vars';
  if (!fs.existsSync(arquivo)) return null;
  for (const linha of fs.readFileSync(arquivo, 'utf8').split('\n')) {
    const [chave, ...resto] = linha.split('=');
    if (chave?.trim() === nome) return resto.join('=').trim();
  }
  return null;
}

const tokenGithub =
  lerVariavel('GH_TOKEN') ??
  lerVariavel('GITHUB_TOKEN') ??
  execFileSync('gh', ['auth', 'token'], { encoding: 'utf8' }).trim();
const tokenStatus = lerVariavel('STATUS_TOKEN');

if (!opcoes.seco && !tokenStatus) {
  console.error('STATUS_TOKEN ausente: defina no ambiente ou em factory/.dev.vars');
  process.exit(1);
}

const cache: Record<string, { etag: string; corpo: unknown }> = fs.existsSync(CACHE)
  ? (JSON.parse(fs.readFileSync(CACHE, 'utf8')) as typeof cache)
  : {};

interface EstadoPoll {
  repo?: string;
  prs?: Record<string, EstadoPr>;
  ultimoBatedor?: number;
}

function lerEstado(): EstadoPoll {
  if (!fs.existsSync(ESTADO)) return {};
  try {
    const dados = JSON.parse(fs.readFileSync(ESTADO, 'utf8')) as EstadoPoll;
    if (dados.repo && dados.repo !== opcoes.repo) return {};
    return dados;
  } catch {
    return {};
  }
}

const estado: EstadoPoll = lerEstado();
const origem = new URL(opcoes.url).origin;

/** GET condicional: 304 reaproveita o corpo guardado e não gasta rate limit. */
async function buscar<T>(caminho: string): Promise<T> {
  const guardado = cache[caminho];
  const resposta = await fetch(`${API}${caminho}`, {
    headers: {
      authorization: `Bearer ${tokenGithub}`,
      accept: 'application/vnd.github+json',
      'user-agent': 'canal-margem-fabrica',
      ...(guardado?.etag ? { 'if-none-match': guardado.etag } : {}),
    },
  });

  if (resposta.status === 304 && guardado) return guardado.corpo as T;
  if (!resposta.ok) throw new Error(`github ${caminho}: ${resposta.status}`);

  const corpo = (await resposta.json()) as T;
  const etag = resposta.headers.get('etag');
  if (etag) cache[caminho] = { etag, corpo };
  return corpo;
}

const vistos = new Set<string>();

function cabecalhos(): Record<string, string> {
  return {
    authorization: `Bearer ${tokenStatus}`,
    'content-type': 'application/json',
  };
}

/** Sincroniza o card de um PR fechado/mergeado no Projects via rota local. */
async function sincronizarProjeto(numero: number, status: string): Promise<void> {
  if (!tokenStatus) throw new Error('STATUS_TOKEN ausente');
  const resposta = await fetch(`${origem}/projetos`, {
    method: 'POST',
    headers: cabecalhos(),
    body: JSON.stringify({
      repo: opcoes.repo,
      numero,
      tipo: 'pull_request',
      status,
    }),
  });
  if (!resposta.ok) {
    const erro = new Error(`projetos ${numero}: ${resposta.status}`) as Error & { status?: number };
    erro.status = resposta.status;
    throw erro;
  }
}

/** Dispara o Batedor (alertas de segurança + fontes configuradas). */
async function dispararBatedor(): Promise<void> {
  const fontes = (lerVariavel('BATEDOR_FONTES') ?? '')
    .split(',')
    .map((fonte) => fonte.trim())
    .filter(Boolean)
    .slice(0, 10);
  const resposta = await fetch(`${origem}/batedor`, {
    method: 'POST',
    headers: cabecalhos(),
    body: JSON.stringify({
      tarefa: `batedor-${Date.now()}`,
      repo: opcoes.repo,
      fontes,
    }),
  });
  if (!resposta.ok) {
    throw new Error(`batedor: ${resposta.status}`);
  }
  estado.ultimoBatedor = Date.now();
  console.log(`[poll] batedor despachado (${fontes.length} fonte(s))`);
}

/** Sincroniza PRs que fecharam; devolve os números que devem continuar no estado para retry. */
async function sincronizarFechados(
  anteriores: Readonly<Record<string, EstadoPr>>,
  pulls: readonly PullGatilho[],
): Promise<Set<string>> {
  const atuais = new Set(pulls.map((pull) => String(pull.number)));
  const manter = new Set<string>();
  for (const numero of Object.keys(anteriores)) {
    if (atuais.has(numero)) continue;
    try {
      const resposta = await fetch(`${API}/repos/${opcoes.repo}/pulls/${numero}`, {
        headers: {
          authorization: `Bearer ${tokenGithub}`,
          accept: 'application/vnd.github+json',
          'user-agent': 'canal-margem-fabrica',
        },
      });
      if (!resposta.ok) {
        // 403 pode ser rate limit; 429/5xx são transitórios. Demais 4xx são
        // permanentes e não podem prender o estado para sempre.
        if (resposta.status === 403 || resposta.status === 429 || resposta.status >= 500) {
          manter.add(numero);
        } else {
          console.error(`[poll] PR #${numero} não sincronizado (HTTP ${resposta.status})`);
        }
        continue;
      }
      const dados = (await resposta.json()) as { state?: string; merged?: boolean };
      if (dados.state !== 'closed') {
        manter.add(numero);
        continue;
      }
      const status = dados.merged ? 'Done' : 'Backlog';
      await sincronizarProjeto(Number(numero), status);
      console.log(`[poll] PR #${numero} fechado sincronizado como ${status}`);
    } catch (erro) {
      const status = (erro as { status?: number }).status;
      if (status === undefined || status === 403 || status === 429 || status >= 500) {
        manter.add(numero);
      }
      console.error(
        `[poll] falha ao sincronizar PR #${numero}: ${erro instanceof Error ? erro.message : String(erro)}`,
      );
    }
  }
  return manter;
}

async function ciclo(): Promise<void> {
  const issues = await buscar<Array<IssueGatilho & { pull_request?: unknown }>>(
    `/repos/${opcoes.repo}/issues?state=open&per_page=100`,
  );
  const pulls = await buscar<PullGatilho[]>(`/repos/${opcoes.repo}/pulls?state=open&per_page=100`);

  const hold = pedidosDeEntregaPorHold(opcoes.repo, pulls, estado.prs ?? {});
  const pedidos: PedidoEstagio[] = [
    ...pedidosDasIssues(
      opcoes.repo,
      issues.filter((issue) => !issue.pull_request),
    ),
    ...pedidosDosPulls(opcoes.repo, pulls),
    ...hold.pedidos,
  ];
  const novos = filtrarPedidosNovos(pedidos, vistos);
  const intervaloBatedor = opcoes.batedorHoras * 3600 * 1000;
  const batedorDevido =
    opcoes.batedorHoras > 0 &&
    (opcoes.batedorAgora ||
      !estado.ultimoBatedor ||
      Date.now() - estado.ultimoBatedor >= intervaloBatedor);

  if (opcoes.seco) {
    console.log(JSON.stringify(novos, null, 2));
    const abertos = new Set(pulls.map((pull) => String(pull.number)));
    const fechados = Object.keys(estado.prs ?? {}).filter((numero) => !abertos.has(numero));
    if (fechados.length > 0) {
      console.log(`[poll] (seco) PRs fechados seriam sincronizados: ${fechados.join(', ')}`);
    }
    if (batedorDevido) console.log('[poll] (seco) batedor seria despachado');
    if (novos.length === 0 && fechados.length === 0 && !batedorDevido) {
      console.log(`[poll] nada novo (${pedidos.length} pedido(s) já vistos)`);
    }
    return;
  }

  const sucessoPorPedido = new Map<PedidoEstagio, boolean>();
  if (novos.length > 0) {
    const resultados = await executarComLimite(novos, opcoes.concorrencia, async (pedido) => {
      const resposta = await fetch(opcoes.url, {
        method: 'POST',
        headers: cabecalhos(),
        body: JSON.stringify(pedido),
      });
      const dados = (await resposta.json().catch(() => ({}))) as {
        despacho?: {
          aceito?: boolean;
          motivo?: string;
          resposta?: { state?: string; bloqueado?: boolean; pausado?: boolean };
        };
      };
      if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
      const despacho = dados.despacho;
      const estado = despacho?.resposta?.state ?? despacho?.motivo ?? null;
      if (despacho?.aceito === false) {
        const resultadoNormal =
          estado === 'aguardando_humano' ||
          estado === 'aguardando_ci' ||
          estado === 'aguardando_retry' ||
          estado === 'concluida';
        if (!resultadoNormal) throw new Error(`despacho recusado: ${estado ?? 'sem estado'}`);
      }
      return { status: resposta.status, estado };
    });
    for (const resultado of resultados) {
      const sucesso = resultado.erro === undefined;
      sucessoPorPedido.set(resultado.item, sucesso);
      if (!sucesso) esquecerPedidoFalho(resultado.item, vistos);
    }

    console.log(
      JSON.stringify(
        resultados.map((resultado) => ({
          pedido: chaveDoPedido(resultado.item),
          ...resultado.resultado,
          ...(resultado.erro ? { erro: resultado.erro } : {}),
        })),
        null,
        2,
      ),
    );
  } else {
    console.log(`[poll] nada novo (${pedidos.length} pedido(s) já vistos)`);
  }

  const anteriores = estado.prs ?? {};
  const fechadosMantidos = await sincronizarFechados(anteriores, pulls);
  // Falha no despacho da transição de hold não avança o estado (inclusive na
  // primeira observação): o próximo ciclo tenta de novo.
  const novoEstadoPrs = estadosAposCiclo(
    anteriores,
    hold.estados,
    hold.pedidos,
    (pedido) => sucessoPorPedido.get(pedido) === false,
  );
  for (const chave of fechadosMantidos) {
    const anterior = anteriores[chave];
    if (anterior) novoEstadoPrs[chave] = anterior;
  }
  estado.repo = opcoes.repo;
  estado.prs = novoEstadoPrs;

  if (batedorDevido) {
    try {
      await dispararBatedor();
      opcoes.batedorAgora = false;
    } catch (erro) {
      console.error(
        `[poll] falha ao disparar o batedor: ${erro instanceof Error ? erro.message : String(erro)}`,
      );
    }
  }
  fs.writeFileSync(ESTADO, JSON.stringify(estado));
}

fs.mkdirSync('.wrangler', { recursive: true });
for (;;) {
  try {
    await ciclo();
  } catch (erro) {
    console.error(`[poll] ${erro instanceof Error ? erro.message : String(erro)}`);
  }
  fs.writeFileSync(CACHE, JSON.stringify(cache));
  if (opcoes.umaVez) break;
  await new Promise((resolver) => setTimeout(resolver, opcoes.intervalo * 1000));
}
