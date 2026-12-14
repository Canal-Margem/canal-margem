/**
 * Peças puras do despacho paralelo de tarefas da fábrica.
 *
 * O trabalho real é I/O (modelo e sandbox), então o que importa aqui é
 * limitar a concorrência e não deixar duas tarefas mexerem na mesma área de
 * arquivos ao mesmo tempo. Nada neste módulo depende do runtime do Worker.
 */

/** Tarefa do despacho paralelo. */
export interface TarefaParalela {
  /** Identificador único, usado como nome da tarefa no Durable Object. */
  id: string;
  /** Prompt entregue ao Implementador. */
  prompt: string;
  /** Repositório alvo (`owner/repo`). */
  repo?: string;
  /** Branch a criar; o padrão da fábrica usa o id. */
  branch?: string;
  /** Áreas de arquivo que a tarefa pode tocar; viram locks. */
  arquivos?: string[];
  /** Se `false`, pula instalação e checks no sandbox. */
  validar?: boolean;
}

/** Resultado de uma tarefa: sucesso com valor ou falha com mensagem. */
export interface ResultadoItem<T, R> {
  item: T;
  resultado?: R;
  erro?: string;
}

/**
 * Executa `executar` para cada item com no máximo `limite` em andamento.
 *
 * @param itens - Itens a processar, na ordem.
 * @param limite - Máximo de execuções simultâneas (mínimo efetivo: 1).
 * @param executar - Função assíncrona de cada item.
 * @returns Um resultado por item, na mesma ordem da entrada.
 */
export async function executarComLimite<T, R>(
  itens: readonly T[],
  limite: number,
  executar: (item: T) => Promise<R>,
): Promise<Array<ResultadoItem<T, R>>> {
  const resultados = new Array<ResultadoItem<T, R>>(itens.length);
  let proximo = 0;

  const trabalhadores = Array.from(
    { length: Math.max(1, Math.min(Math.floor(limite) || 1, itens.length)) },
    async () => {
      while (true) {
        const indice = proximo;
        proximo += 1;
        if (indice >= itens.length) return;

        const item = itens[indice] as T;
        try {
          resultados[indice] = { item, resultado: await executar(item) };
        } catch (erro) {
          resultados[indice] = {
            item,
            erro: erro instanceof Error ? erro.message : String(erro),
          };
        }
      }
    },
  );

  await Promise.all(trabalhadores);
  return resultados;
}

/** Gerenciador de exclusão mútua por área de arquivo. */
export interface Locks {
  /** Espera todas as áreas e devolve a função que as libera. */
  adquirir(areas: readonly string[]): Promise<() => void>;
}

/**
 * Duas áreas conflitam quando uma contém a outra no caminho
 * (`factory/src` × `factory/src/agent.ts`) ou são iguais.
 */
export function areasConflitam(a: string, b: string): boolean {
  const normalizar = (area: string): string => area.replace(/\/+$/, '');
  const primeira = normalizar(a);
  const segunda = normalizar(b);
  if (!primeira || !segunda) return false;
  return (
    primeira === segunda || primeira.startsWith(`${segunda}/`) || segunda.startsWith(`${primeira}/`)
  );
}

/**
 * Cria um conjunto de locks em memória, com fila justa o suficiente para não
 * deixar tarefas presas quando uma área é liberada.
 */
export function criarLocks(): Locks {
  const ocupadas = new Set<string>();
  const fila: Array<{ areas: string[]; liberar: () => void }> = [];

  const conflita = (areas: string[]): boolean =>
    areas.some((area) => [...ocupadas].some((ocupada) => areasConflitam(area, ocupada)));

  const tentar = (): void => {
    for (let indice = 0; indice < fila.length; ) {
      const pedido = fila[indice];
      if (!pedido) break;
      if (conflita(pedido.areas)) {
        indice += 1;
        continue;
      }

      fila.splice(indice, 1);
      for (const area of pedido.areas) ocupadas.add(area);
      pedido.liberar();
    }
  };

  return {
    adquirir(areas) {
      const unicas = [...new Set(areas.filter(Boolean))].sort();
      if (unicas.length === 0) return Promise.resolve(() => undefined);

      return new Promise<() => void>((resolver) => {
        fila.push({
          areas: unicas,
          liberar: () => {
            let liberado = false;
            resolver(() => {
              if (liberado) return;
              liberado = true;
              for (const area of unicas) ocupadas.delete(area);
              tentar();
            });
          },
        });
        tentar();
      });
    },
  };
}

/** Contagem final de uma rodada paralela. */
export interface ResumoParalelo {
  total: number;
  ok: number;
  falhas: number;
}

/** Corpo do pedido enviado à rota `/sandbox/implementar`. */
export function montarPedido(tarefa: TarefaParalela): Record<string, unknown> {
  return {
    tarefa: tarefa.id,
    repo: tarefa.repo ?? 'Canal-Margem/canal-margem',
    prompt: tarefa.prompt,
    ...(tarefa.branch ? { branch: tarefa.branch } : {}),
    validar: tarefa.validar ?? true,
  };
}

/** Resume os resultados em total, sucessos e falhas. */
export function resumir<T, R>(resultados: ReadonlyArray<ResultadoItem<T, R>>): ResumoParalelo {
  const falhas = resultados.filter((resultado) => resultado.erro !== undefined).length;
  return { total: resultados.length, ok: resultados.length - falhas, falhas };
}
