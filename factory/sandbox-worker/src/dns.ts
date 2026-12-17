/**
 * Reparo de DNS do container do sandbox.
 *
 * Fica fora do `index.ts` para ser testado sem carregar as classes de Durable
 * Object e Container. A integração com o `Sandbox` depende do runtime de
 * Workers; os testes cobrem a lógica com o executor injetado e o comando
 * shell contra um arquivo temporário.
 */

/** Resultado mínimo de um comando executado no container. */
export interface ResultadoDns {
  exitCode: number;
  stderr?: string;
}

/** Executa um comando no container e devolve o código de saída. */
export type ExecutarDns = (argv: string[]) => Promise<ResultadoDns>;

const SONDA = ['timeout', '10', 'getent', 'hosts', 'github.com'];

/**
 * Comando que força DNS TCP (`use-vc`) e confirma a resolução.
 *
 * Quando `github.com` já resolve, mantém o arquivo como está. Caso contrário,
 * guarda o conteúdo original em um arquivo temporário único, acrescenta a
 * opção, testa de novo e restaura o original em falha ou sinal tratado.
 *
 * @param arquivo - Caminho do `resolv.conf` (configurável só para teste).
 */
export function comandoReparo(arquivo = '/etc/resolv.conf'): string[] {
  if (
    !arquivo.endsWith('/resolv.conf') ||
    arquivo.includes('..') ||
    !/^\/[A-Za-z0-9._/-]+$/.test(arquivo)
  ) {
    throw new Error(`caminho de resolv.conf inválido: ${arquivo}`);
  }
  const script = `set -euo pipefail
arquivo="${arquivo}"
if timeout 10 getent hosts github.com >/dev/null 2>&1; then
  exit 3
fi
if grep -Eq '^[[:space:]]*options[[:space:]]+(.*[[:space:]])?use-vc([[:space:]]|$)' "$arquivo"; then
  exit 1
fi
backup="$(mktemp)"
novo="$(mktemp)"
alterado=0
limpar() {
  if [ "$alterado" = 1 ]; then
    if ! cp "$backup" "$arquivo"; then
      printf 'falha ao restaurar %s; backup em %s\\n' "$arquivo" "$backup" >&2
      exit 1
    fi
  fi
  rm -f "$backup" "$novo"
}
trap limpar EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
trap 'exit 129' HUP
cp "$arquivo" "$backup"
alterado=1
awk -v tem=0 '
  /^[[:space:]]*options[[:space:]]/ && tem == 0 { print $0 " use-vc"; tem = 1; next }
  { print }
  END { if (tem == 0) print "options use-vc" }
' "$arquivo" > "$novo"
cp "$novo" "$arquivo"
if timeout 10 getent hosts github.com >/dev/null 2>&1; then
  alterado=0
  exit 0
fi
exit 1`;
  return ['bash', '-c', script];
}

/**
 * Garante que `github.com` resolve dentro do container.
 *
 * Quando a sonda falha, tenta forçar TCP (`use-vc`); se a resolução não for
 * confirmada, o comando restaura o `resolv.conf` original e o erro é lançado.
 *
 * @param executar - Executor de comandos do container.
 * @returns `ok` quando já resolvia; `reparado` quando precisou e confirmou.
 */
export async function garantirDns(executar: ExecutarDns): Promise<'ok' | 'reparado'> {
  const sonda = await executar(SONDA);
  if (sonda.exitCode === 0) return 'ok';

  const reparo = await executar(comandoReparo());
  if (reparo.exitCode === 3) return 'ok';
  if (reparo.exitCode === 0) return 'reparado';

  const detalhe = reparo.stderr?.trim();
  throw new Error(`github.com continua sem resolver no container${detalhe ? `: ${detalhe}` : ''}`);
}

/**
 * Preflight de DNS best-effort para o sandbox.
 *
 * Falha do executor ou do reparo é registrada e não derruba clone/agente/push:
 * em rede normal um erro de sonda não pode parar a operação, e em rede com DNS
 * bloqueado o próprio comando Git reporta o erro real.
 */
export async function prepararDns(opcoes: {
  executar: ExecutarDns;
  registrar?: (evento: Record<string, unknown>) => void;
}): Promise<void> {
  const registrar = (evento: Record<string, unknown>) => {
    try {
      opcoes.registrar?.(evento);
    } catch {
      // Logger nunca derruba o preflight best-effort.
    }
  };
  try {
    const resultado = await garantirDns(opcoes.executar);
    if (resultado !== 'ok') registrar({ event: 'dns.reparado', modo: resultado });
  } catch (erro) {
    registrar({
      event: 'dns.falhou',
      erro: erro instanceof Error ? erro.message : String(erro),
    });
  }
}

/** Serializa o preflight: chamadas concorrentes compartilham a mesma execução. */
export function criarPreflightDns(opcoes: {
  executar: ExecutarDns;
  registrar?: (evento: Record<string, unknown>) => void;
}): () => Promise<void> {
  let emAndamento: Promise<void> | null = null;
  return () => {
    if (!emAndamento) {
      emAndamento = prepararDns(opcoes).finally(() => {
        emAndamento = null;
      });
    }
    return emAndamento;
  };
}
