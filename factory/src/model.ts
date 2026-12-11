import { OpenCodeWorkerd } from '@opencode/sdk/workerd';
import type { Env } from './env';

/**
 * Executor de modelo da fábrica.
 *
 * O host do OpenCode roda dentro do Durable Object (perfil workerd), com a
 * sessão e o estado no SQLite do próprio objeto. O modelo vem do OpenCode Go.
 */

export const MODELO_PADRAO = 'opencode-go/deepseek-v4.1-flash';

export interface ResultadoModelo {
  texto: string;
  tokens: number;
  minutos: number;
}

export interface ExecutorModelo {
  executar(prompt: string): Promise<ResultadoModelo>;
}

export function criarExecutorOpenCode(env: Env, storage: DurableObjectStorage): ExecutorModelo {
  let host: Promise<OpenCodeWorkerd.Interface> | null = null;

  const abrir = (): Promise<OpenCodeWorkerd.Interface> => {
    host ??= OpenCodeWorkerd.create({
      storage,
      config: {
        model: MODELO_PADRAO,
        ...(env.OPENCODE_API_KEY
          ? {
              providers: {
                'opencode-go': { settings: { apiKey: env.OPENCODE_API_KEY } },
              },
            }
          : {}),
      },
    });
    return host;
  };

  return {
    async executar(prompt) {
      const opencode = await abrir();
      const sessao = await opencode.sessions.create({
        location: { directory: '/workspace' },
      });
      const inicio = Date.now();
      const resultado = await opencode.sessions.generate({
        sessionID: sessao.id,
        prompt,
      });

      return {
        texto: resultado.text,
        tokens: resultado.tokens.input + resultado.tokens.output + resultado.tokens.reasoning,
        minutos: (Date.now() - inicio) / 60_000,
      };
    },
  };
}
