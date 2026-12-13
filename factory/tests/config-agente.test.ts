import { describe, expect, it } from 'vitest';
import { montarConfigAgente } from '../sandbox-worker/src/config';

describe('config do agente no sandbox', () => {
  it('aponta as skills do repositório, o modelo e os passos', () => {
    const config = montarConfigAgente('opencode-go/deepseek-v4.1-flash', 7);

    expect(config.model).toBe('opencode-go/deepseek-v4.1-flash');
    expect(config.agent.implementador.steps).toBe(7);
    expect(config.skills.paths).toEqual([
      '/workspace/repo/.opencode/skills',
      '/workspace/repo/.agents/skills',
    ]);
  });

  it('usa 40 passos por padrão e um placeholder de chave', () => {
    const config = montarConfigAgente('a/b');

    expect(config.agent.implementador.steps).toBe(40);
    expect(config.provider['opencode-go'].options.apiKey).toBe('injetado-pelo-worker');
  });
});
