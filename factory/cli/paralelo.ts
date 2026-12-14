/**
 * Despacha tarefas do Implementador em paralelo na fábrica local.
 *
 * Lê a lista de tarefas de um JSON, limita a concorrência e segura locks por
 * área de arquivo para duas tarefas não editarem os mesmos arquivos ao mesmo
 * tempo. O resultado de cada tarefa vai para o resumo final.
 *
 * @example
 * pnpm fabrica:paralela --tarefas tarefas.json --concorrencia 2
 */
import fs from 'node:fs';
import { criarLocks, executarComLimite, resumir, type TarefaParalela } from '../src/paralelo.ts';

const AJUDA = `Uso: pnpm fabrica:paralela --tarefas <arquivo.json> [opções]

  --tarefas <arquivo>  JSON com [{ id, prompt, repo?, branch?, arquivos?, validar? }]
  --concorrencia <n>   tarefas simultâneas (padrão 2)
  --url <url>          endpoint (padrão http://127.0.0.1:8787/sandbox/implementar)
  -h, --help           esta ajuda`;

/**
 * Lê o `STATUS_TOKEN` do ambiente ou de `factory/.dev.vars`.
 *
 * @returns O token, ou `null` quando não configurado.
 */
function lerStatusToken(): string | null {
  if (process.env.STATUS_TOKEN) return process.env.STATUS_TOKEN;
  const arquivo = 'factory/.dev.vars';
  if (!fs.existsSync(arquivo)) return null;
  for (const linha of fs.readFileSync(arquivo, 'utf8').split('\n')) {
    const [chave, ...resto] = linha.split('=');
    if (chave?.trim() === 'STATUS_TOKEN') return resto.join('=').trim();
  }
  return null;
}

const opcoes: { tarefas?: string; concorrencia: number; url: string } = {
  concorrencia: 2,
  url: 'http://127.0.0.1:8787/sandbox/implementar',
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

  if (arg === '--tarefas') opcoes.tarefas = valor();
  else if (arg === '--concorrencia') opcoes.concorrencia = Number(valor());
  else if (arg === '--url') opcoes.url = valor();
  else if (arg === '--help' || arg === '-h') {
    console.log(AJUDA);
    process.exit(0);
  } else {
    console.error(`opção desconhecida: ${arg}\n\n${AJUDA}`);
    process.exit(1);
  }
}

if (!opcoes.tarefas) {
  console.error(`informe --tarefas <arquivo.json>\n\n${AJUDA}`);
  process.exit(1);
}

const token = lerStatusToken();
if (!token) {
  console.error('STATUS_TOKEN ausente: defina no ambiente ou em factory/.dev.vars');
  process.exit(1);
}

const tarefas = JSON.parse(fs.readFileSync(opcoes.tarefas, 'utf8')) as TarefaParalela[];
if (!Array.isArray(tarefas) || tarefas.some((tarefa) => !tarefa.id || !tarefa.prompt)) {
  console.error('cada tarefa precisa de id e prompt');
  process.exit(1);
}

const locks = criarLocks();
const resultados = await executarComLimite(tarefas, opcoes.concorrencia, async (tarefa) => {
  const liberar = await locks.adquirir(tarefa.arquivos ?? []);
  try {
    const resposta = await fetch(opcoes.url, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({
        tarefa: tarefa.id,
        repo: tarefa.repo ?? 'Canal-Margem/canal-margem',
        prompt: tarefa.prompt,
        ...(tarefa.branch ? { branch: tarefa.branch } : {}),
        validar: tarefa.validar ?? true,
      }),
    });
    const dados = (await resposta.json().catch(() => ({}))) as Record<string, unknown>;
    if (!resposta.ok)
      throw new Error(`HTTP ${resposta.status}: ${JSON.stringify(dados).slice(0, 300)}`);
    return dados;
  } finally {
    liberar();
  }
});

const resumo = resumir(resultados);
console.log(
  JSON.stringify(
    {
      ...resumo,
      tarefas: resultados.map((resultado) => ({
        id: resultado.item.id,
        ok: resultado.erro === undefined,
        estado: resultado.resultado?.estado ?? resultado.erro,
        pr: resultado.resultado?.pr ?? null,
      })),
    },
    null,
    2,
  ),
);
process.exit(resumo.falhas === 0 ? 0 : 1);
