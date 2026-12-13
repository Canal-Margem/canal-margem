/**
 * Configuração do OpenCode dentro do sandbox.
 *
 * Fica fora do `index.ts` para ser testada sem carregar as classes de Durable
 * Object e Container.
 */

export interface ConfigAgente {
  $schema: string;
  model: string;
  provider: { 'opencode-go': { options: { apiKey: string } } };
  skills: { paths: string[] };
  agent: { implementador: { mode: 'primary'; steps: number } };
}

/**
 * O config do projeto (formato V2) é desligado no sandbox, então as skills do
 * repositório precisam ser apontadas explicitamente. A chave é um placeholder:
 * o `ModelGateway` injeta a credencial real na saída HTTPS.
 */
export function montarConfigAgente(modelo: string, passos = 40): ConfigAgente {
  return {
    $schema: 'https://opencode.ai/config.json',
    model: modelo,
    provider: { 'opencode-go': { options: { apiKey: 'injetado-pelo-worker' } } },
    skills: { paths: ['/workspace/repo/.opencode/skills', '/workspace/repo/.agents/skills'] },
    agent: { implementador: { mode: 'primary', steps: passos } },
  };
}
