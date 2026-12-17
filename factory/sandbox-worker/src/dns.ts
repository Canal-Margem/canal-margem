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
}

/** Executa um comando no container e devolve o código de saída. */
export type ExecutarDns = (argv: string[]) => Promise<ResultadoDns>;

const SONDA = ['getent', 'hosts', 'github.com'];

/**
 * Comando transacional que força DNS TCP (`use-vc`) e confirma a resolução.
 *
 * Se `github.com` já resolve, mantém o arquivo como está. Caso contrário,
 * guarda o conteúdo original em um arquivo temporário único, acrescenta a
 * opção, testa de novo e restaura o original se a sonda continuar falhando.
 *
 * @param arquivo - Caminho do `resolv.conf` (configurável só para teste).
 */
export function comandoReparo(arquivo = '/etc/resolv.conf'): string[] {
  const script = `set -euo pipefail
arquivo="${arquivo}"
if grep -qw use-vc "$arquivo"; then
  getent hosts github.com >/dev/null 2>&1
  exit $?
fi
backup="$(mktemp)"
trap 'rm -f "$backup"' EXIT
cp "$arquivo" "$backup"
printf "\\noptions use-vc\\n" >> "$arquivo"
if getent hosts github.com >/dev/null 2>&1; then
  exit 0
fi
cp "$backup" "$arquivo"
exit 1`;
  return ['bash', '-lc', script];
}

/**
 * Garante que `github.com` resolve dentro do container.
 *
 * Quando a sonda falha, tenta forçar TCP (`use-vc`) de forma transacional:
 * se a resolução não for confirmada, restaura o `resolv.conf` original e
 * lança erro.
 *
 * @param executar - Executor de comandos do container.
 * @returns `ok` quando já resolvia; `reparado` quando precisou e confirmou.
 */
export async function garantirDns(executar: ExecutarDns): Promise<'ok' | 'reparado'> {
  const sonda = await executar(SONDA);
  if (sonda.exitCode === 0) return 'ok';

  const reparo = await executar(comandoReparo());
  if (reparo.exitCode === 0) return 'reparado';

  throw new Error('github.com continua sem resolver no container');
}
