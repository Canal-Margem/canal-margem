/**
 * Sinaliza que a etapa precisa esperar o CI do GitHub concluir.
 *
 * O `JobAgent` trata este erro como espera (alarme de 5 minutos, até o limite
 * de esperas) em vez de falha: a etapa roda de novo quando os checks
 * terminarem.
 */
export class AguardandoCi extends Error {}
