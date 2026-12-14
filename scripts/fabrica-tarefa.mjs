#!/usr/bin/env node
/**
 * Dispara uma tarefa do Implementador na fábrica local.
 *
 * Exemplo:
 *   pnpm fabrica:tarefa --prompt "Crie docs/exemplo.md com um parágrafo."
 *
 * O token vem de STATUS_TOKEN no ambiente ou de factory/.dev.vars.
 */
import fs from 'node:fs';

const AJUDA = `Uso: pnpm fabrica:tarefa --prompt "..." [opções]

  --prompt <texto>   tarefa para o agente (obrigatório)
  --repo <owner/repo> repositório (padrão Canal-Margem/canal-margem)
  --branch <nome>     branch a criar (padrão fabrica/local-<timestamp>)
  --base <nome>       branch base (padrão main)
  --tarefa <id>       id da tarefa (padrão local-<timestamp>)
  --passos <n>        limite de passos do agente
  --minutos <n>       orçamento de tempo do agente (1-30)
  --sem-validar       pula pnpm install/check no sandbox
  --url <url>         endpoint (padrão http://127.0.0.1:8787/sandbox/implementar)
  -h, --help          esta ajuda`;

function lerStatusToken() {
  if (process.env.STATUS_TOKEN) return process.env.STATUS_TOKEN;
  const arquivo = 'factory/.dev.vars';
  if (!fs.existsSync(arquivo)) return null;
  for (const linha of fs.readFileSync(arquivo, 'utf8').split('\n')) {
    const [chave, ...resto] = linha.split('=');
    if (chave?.trim() === 'STATUS_TOKEN') return resto.join('=').trim();
  }
  return null;
}

const opcoes = {
  repo: 'Canal-Margem/canal-margem',
  base: 'main',
  validar: true,
  url: 'http://127.0.0.1:8787/sandbox/implementar',
};
const args = process.argv.slice(2);

for (let indice = 0; indice < args.length; indice += 1) {
  const arg = args[indice];
  const valor = () => {
    const proximo = args[indice + 1];
    if (proximo === undefined) {
      console.error(`faltou valor para ${arg}`);
      process.exit(1);
    }
    indice += 1;
    return proximo;
  };

  if (arg === '--prompt') opcoes.prompt = valor();
  else if (arg === '--repo') opcoes.repo = valor();
  else if (arg === '--branch') opcoes.branch = valor();
  else if (arg === '--base') opcoes.base = valor();
  else if (arg === '--tarefa') opcoes.tarefa = valor();
  else if (arg === '--passos') opcoes.passos = Number(valor());
  else if (arg === '--minutos') opcoes.minutos = Number(valor());
  else if (arg === '--sem-validar') opcoes.validar = false;
  else if (arg === '--url') opcoes.url = valor();
  else if (arg === '--help' || arg === '-h') {
    console.log(AJUDA);
    process.exit(0);
  } else {
    console.error(`opção desconhecida: ${arg}\n\n${AJUDA}`);
    process.exit(1);
  }
}

if (!opcoes.prompt) {
  console.error(`informe --prompt "..."\n\n${AJUDA}`);
  process.exit(1);
}

const token = lerStatusToken();
if (!token) {
  console.error('STATUS_TOKEN ausente: defina no ambiente ou em factory/.dev.vars');
  process.exit(1);
}

const agora = Date.now();
const tarefa = opcoes.tarefa ?? `local-${agora}`;

// Em algumas redes o DNS UDP do container é bloqueado; força TCP no resolv.conf
// (só no modo local, antes de despachar a tarefa no mesmo container).
const endereco = new URL(opcoes.url);
if (endereco.hostname === '127.0.0.1' || endereco.hostname === 'localhost') {
  await fetch(`${endereco.origin}/sandbox`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      tarefa,
      argv: [
        'bash',
        '-lc',
        'grep -q use-vc /etc/resolv.conf || printf "options use-vc\\n" >> /etc/resolv.conf',
      ],
    }),
  }).catch(() => null);
}

const corpo = {
  tarefa,
  repo: opcoes.repo,
  prompt: opcoes.prompt,
  branch: opcoes.branch ?? `fabrica/${tarefa}`,
  base: opcoes.base,
  validar: opcoes.validar,
  ...(opcoes.passos ? { passos: opcoes.passos } : {}),
  ...(opcoes.minutos ? { minutos: opcoes.minutos } : {}),
};

const resposta = await fetch(opcoes.url, {
  method: 'POST',
  headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
  body: JSON.stringify(corpo),
});
const dados = await resposta.json().catch(() => ({}));
console.log(JSON.stringify({ status: resposta.status, ...dados }, null, 2));
process.exit(resposta.ok ? 0 : 1);
