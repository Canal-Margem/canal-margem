import { OpenCodeWorkerd } from '@opencode/sdk/workerd';
import type { Env } from './env';

/**
 * Executor de modelo da fábrica.
 *
 * O host do OpenCode roda dentro do Durable Object (perfil workerd), com a
 * sessão e o estado no SQLite do próprio objeto. O modelo vem do OpenCode Go.
 */

export const MODELO_PADRAO = 'opencode-go/deepseek-v4.1-flash';
export const MODELO_REVISOR_CRUZADO = 'opencode-go/muse-ember-1.1';

export interface ResultadoModelo {
  texto: string;
  tokens: number;
  minutos: number;
}

export interface ExecutorModelo {
  executar(prompt: string, opcoes?: { modelo?: string }): Promise<ResultadoModelo>;
}

export function criarExecutorOpenCode(env: Env, storage: DurableObjectStorage): ExecutorModelo {
  const hosts = new Map<string, Promise<OpenCodeWorkerd.Interface>>();

  const abrir = (modelo: string): Promise<OpenCodeWorkerd.Interface> => {
    let host = hosts.get(modelo);
    if (!host) {
      host = OpenCodeWorkerd.create({
        storage,
        config: {
          model: modelo,
          default_agent: 'revisor',
          agents: {
            revisor: {
              description: 'Revisor da fábrica: responde em texto, sem executar ferramentas',
              mode: 'primary',
              steps: 4,
              permissions: [{ action: 'tool.use', resource: '*', effect: 'deny' }],
            },
          },
          ...(env.OPENCODE_API_KEY
            ? {
                providers: {
                  'opencode-go': { settings: { apiKey: env.OPENCODE_API_KEY } },
                },
              }
            : {}),
        },
      });
      hosts.set(modelo, host);
    }
    return host;
  };

  return {
    async executar(prompt, opcoes) {
      const opencode = await abrir(opcoes?.modelo ?? MODELO_PADRAO);
      let ultimo: ResultadoModelo = { texto: '', tokens: 0, minutos: 0 };

      // Resposta vazia acontece de forma intermitente; tenta de novo antes de falhar.
      for (let tentativa = 0; tentativa < 2; tentativa += 1) {
        const sessao = await opencode.sessions.create({
          location: { directory: '/workspace' },
        });
        const inicio = Date.now();
        const resultado = await opencode.sessions.generate({
          sessionID: sessao.id,
          prompt,
        });

        ultimo = {
          texto: resultado.text.trim(),
          tokens: resultado.tokens.input + resultado.tokens.output + resultado.tokens.reasoning,
          minutos: (Date.now() - inicio) / 60_000,
        };
        if (ultimo.texto) return ultimo;

        try {
          const mensagens = await opencode.sessions.context({ sessionID: sessao.id });
          const assistente = [...mensagens].reverse().find((item) => item.type === 'assistant');
          console.log(
            JSON.stringify({
              event: 'modelo.vazio',
              tentativa,
              tokens: ultimo.tokens,
              mensagens: mensagens.map((item) => item.type),
              finish: assistente?.type === 'assistant' ? (assistente.finish ?? null) : null,
              partes:
                assistente?.type === 'assistant'
                  ? assistente.content.map((parte) => parte.type)
                  : [],
            }),
          );
        } catch (erro) {
          console.log(
            JSON.stringify({
              event: 'modelo.vazio',
              tentativa,
              tokens: ultimo.tokens,
              erro: erro instanceof Error ? erro.message : String(erro),
            }),
          );
        }
      }

      throw new Error(`modelo respondeu vazio após 2 tentativas (tokens: ${ultimo.tokens})`);
    },
  };
}
