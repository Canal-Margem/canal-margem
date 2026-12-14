/**
 * Reparo de DNS do container do sandbox.
 *
 * Fica fora do `index.ts` para ser testado sem carregar as classes de Durable
 * Object e Container.
 */

/** Resultado mínimo de um comando executado no container. */
export interface ResultadoDns {
  exitCode: number;
}

/** Executa um comando no container e devolve o código de saída. */
export type ExecutarDns = (argv: string[]) => Promise<ResultadoDns>;

const SONDA = ['getent', 'hosts', 'github.com'];
const FORCAR_TCP = [
  'bash',
  '-lc',
  'grep -q use-vc /etc/resolv.conf || printf "options use-vc\\n" >> /etc/resolv.conf',
];

/**
 * Garante que `github.com` resolve dentro do container.
 *
 * Em redes que bloqueiam DNS UDP a resolução falha; nesse caso força TCP
 * (`use-vc`) no `resolv.conf`. Quando já resolve, não altera nada.
 *
 * @param executar - Executor de comandos do container.
 * @returns `ok` quando já resolvia; `reparado` quando o TCP foi forçado.
 */
export async function garantirDns(executar: ExecutarDns): Promise<'ok' | 'reparado'> {
  const sonda = await executar(SONDA);
  if (sonda.exitCode === 0) return 'ok';

  const reparo = await executar(FORCAR_TCP);
  if (reparo.exitCode !== 0) {
    throw new Error(`reparo de DNS falhou (exit ${reparo.exitCode})`);
  }
  return 'reparado';
}
