/**
 * Reparo de DNS do container do sandbox.
 *
 * Fica fora do `index.ts` para ser testado sem carregar as classes de Durable
 * Object e Container. A integração com o `Sandbox` depende do runtime de
 * Workers; os testes cobrem a lógica com o executor injetado.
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
const ENDERECO_VALIDO = /^[0-9a-fA-F.:]+$/;

/**
 * Comando que coloca um nameserver no topo do `resolv.conf`, sem duplicar.
 *
 * @param nameserver - Endereço do servidor DNS de fallback.
 */
export function comandoNameserver(nameserver: string): string[] {
  return [
    'bash',
    '-lc',
    [
      `grep -q "^nameserver ${nameserver}$" /etc/resolv.conf && exit 0`,
      'cp /etc/resolv.conf /tmp/resolv.fabrica',
      `printf "nameserver ${nameserver}\\n" > /etc/resolv.conf`,
      'cat /tmp/resolv.fabrica >> /etc/resolv.conf',
    ].join('\n'),
  ];
}

/**
 * Garante que `github.com` resolve dentro do container.
 *
 * Tenta, nesta ordem: forçar TCP (`use-vc`), útil quando só o DNS UDP é
 * bloqueado; e usar o nameserver de fallback, para redes em que a porta 53
 * externa é bloqueada mas há um encaminhador local. Cada tentativa só é
 * aceita depois de uma nova sonda confirmar a resolução.
 *
 * @param executar - Executor de comandos do container.
 * @param nameserverFallback - Servidor DNS alcançável pelo container, se houver.
 * @returns `ok` quando já resolvia; o modo que reparou, quando precisou.
 */
export async function garantirDns(
  executar: ExecutarDns,
  nameserverFallback?: string,
): Promise<'ok' | 'reparado' | 'fallback'> {
  const sonda = await executar(SONDA);
  if (sonda.exitCode === 0) return 'ok';

  const tcp = await executar(FORCAR_TCP);
  if (tcp.exitCode === 0 && (await executar(SONDA)).exitCode === 0) return 'reparado';

  if (nameserverFallback) {
    if (!ENDERECO_VALIDO.test(nameserverFallback)) {
      throw new Error(`nameserver de fallback inválido: ${nameserverFallback}`);
    }

    const escrito = await executar(comandoNameserver(nameserverFallback));
    if (escrito.exitCode !== 0) {
      throw new Error(
        `não consegui configurar o nameserver ${nameserverFallback} (exit ${escrito.exitCode})`,
      );
    }
    if ((await executar(SONDA)).exitCode === 0) return 'fallback';
  }

  throw new Error('github.com continua sem resolver no container');
}
