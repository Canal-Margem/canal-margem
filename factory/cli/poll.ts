/**
 * Poller local da fábrica.
 *
 * Lê issues e PRs abertos do GitHub com requisições condicionais (ETag) e
 * despacha os estágios correspondentes para a rota local `/tarefa`, com
 * concorrência limitada. É o gatilho do modo local: sem túnel, sem webhook,
 * só tráfego de saída.
 *
 * @example
 * pnpm fabrica:poll --uma-vez --seco
 * pnpm fabrica:poll --intervalo 60
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { executarComLimite } from '../src/paralelo.ts';
import {
  chaveDoPedido,
  type IssueGatilho,
  type PedidoEstagio,
  type PullGatilho,
  pedidosDasIssues,
  pedidosDosPulls,
} from '../src/triggers.ts';

const API = 'https://api.github.com';
const CACHE = '.wrangler/fabrica-poll-cache.json';

const AJUDA = `Uso: pnpm fabrica:poll [opções]

  --repo <owner/repo>   repositório (padrão Canal-Margem/canal-margem)
  --intervalo <s>       segundos entre ciclos (padrão 60)
  --concorrencia <n>    despachos simultâneos (padrão 2)
  --url <url>           endpoint local (padrão http://127.0.0.1:8787/tarefa)
  --uma-vez             roda um ciclo e sai
  --seco                só mostra o que seria despachado
  -h, --help            esta ajuda`;

const opcoes = {
  repo: 'Canal-Margem/canal-margem',
  intervalo: 60,
  concorrencia: 2,
  url: 'http://127.0.0.1:8787/tarefa',
  umaVez: false,
  seco: false,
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
  else if (arg === '--help' || arg === '-h') {
    console.log(AJUDA);
    process.exit(0);
  } else {
    console.error(`opção desconhecida: ${arg}\n\n${AJUDA}`);
    process.exit(1);
  }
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

async function ciclo(): Promise<void> {
  const issues = await buscar<Array<IssueGatilho & { pull_request?: unknown }>>(
    `/repos/${opcoes.repo}/issues?state=open&per_page=100`,
  );
  const pulls = await buscar<PullGatilho[]>(`/repos/${opcoes.repo}/pulls?state=open&per_page=100`);

  const pedidos: PedidoEstagio[] = [
    ...pedidosDasIssues(
      opcoes.repo,
      issues.filter((issue) => !issue.pull_request),
    ),
    ...pedidosDosPulls(opcoes.repo, pulls),
  ];
  const novos = pedidos.filter((pedido) => {
    const chave = chaveDoPedido(pedido);
    if (vistos.has(chave)) return false;
    vistos.add(chave);
    return true;
  });

  if (novos.length === 0) {
    console.log(`[poll] nada novo (${pedidos.length} pedido(s) já vistos)`);
    return;
  }

  if (opcoes.seco) {
    console.log(JSON.stringify(novos, null, 2));
    return;
  }

  const resultados = await executarComLimite(novos, opcoes.concorrencia, async (pedido) => {
    const resposta = await fetch(opcoes.url, {
      method: 'POST',
      headers: { authorization: `Bearer ${tokenStatus}`, 'content-type': 'application/json' },
      body: JSON.stringify(pedido),
    });
    const dados = (await resposta.json().catch(() => ({}))) as {
      despacho?: { resposta?: { state?: string }; motivo?: string };
    };
    return {
      status: resposta.status,
      estado: dados.despacho?.resposta?.state ?? dados.despacho?.motivo ?? null,
    };
  });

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
