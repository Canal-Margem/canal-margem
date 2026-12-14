import { describe, expect, it } from 'vitest';
import { criarLocks, executarComLimite, resumir } from '../src/paralelo';

describe('despacho paralelo', () => {
  it('respeita o limite de concorrência e devolve na ordem', async () => {
    let ativos = 0;
    let maximo = 0;

    const resultados = await executarComLimite([1, 2, 3, 4, 5], 2, async (item) => {
      ativos += 1;
      maximo = Math.max(maximo, ativos);
      await new Promise((resolver) => setTimeout(resolver, 5));
      ativos -= 1;
      return item * 2;
    });

    expect(maximo).toBeLessThanOrEqual(2);
    expect(resultados.map((resultado) => resultado.resultado)).toEqual([2, 4, 6, 8, 10]);
  });

  it('captura falha sem derrubar os demais', async () => {
    const resultados = await executarComLimite([1, 2, 3], 2, async (item) => {
      if (item === 2) throw new Error('falhou');
      return item;
    });

    expect(resultados[1]?.erro).toBe('falhou');
    expect(resultados[0]?.resultado).toBe(1);
    expect(resultados[2]?.resultado).toBe(3);
  });

  it('serializa tarefas que compartilham a mesma área', async () => {
    const locks = criarLocks();
    const eventos: string[] = [];

    const tarefa = (id: string, area: string) =>
      (async () => {
        const liberar = await locks.adquirir([area]);
        eventos.push(`inicio:${id}`);
        await new Promise((resolver) => setTimeout(resolver, 5));
        eventos.push(`fim:${id}`);
        liberar();
      })();

    await Promise.all([tarefa('a', 'src/lib'), tarefa('b', 'src/lib'), tarefa('c', 'docs')]);

    expect(eventos.indexOf('inicio:b')).toBeGreaterThan(eventos.indexOf('fim:a'));
  });

  it('libera área vazia na hora e resume os resultados', async () => {
    const locks = criarLocks();
    await expect(locks.adquirir([])).resolves.toBeTypeOf('function');
    expect(
      resumir([
        { item: 1, resultado: 'x' },
        { item: 2, erro: 'e' },
      ]),
    ).toEqual({ total: 2, ok: 1, falhas: 1 });
  });
});
