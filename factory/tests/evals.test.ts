import { describe, expect, it } from 'vitest';
import type { Env } from '../src/env';
import {
  type CasoEval,
  executarEvals,
  podePromover,
  type ResultadoSuite,
  registrarEvals,
  VALIDADE_EVAL_MS,
} from '../src/evals';
import { CASOS } from '../src/evals-casos';
import { bancoFalso } from './helpers/fakes';

function caso(id: string, esperado: string): CasoEval {
  return {
    id,
    agente: 'revisor-codigo',
    descricao: 'teste',
    montarPrompt: () => 'prompt',
    interpretar: (texto) => ({ status: texto }),
    esperado: (resultado) => (resultado as { status: string }).status === esperado,
    motivo: () => 'motivo',
  };
}

const executor = {
  async executar(_prompt: string) {
    return { texto: 'bom', tokens: 1, minutos: 0 };
  },
};

describe('evals', () => {
  it('executa a suíte e reprova quando um caso falha', async () => {
    const suite = await executarEvals(executor, [caso('a', 'bom'), caso('b', 'ruim')]);

    expect(suite.aprovado).toBe(false);
    expect(suite.casos[0]).toMatchObject({ id: 'a', ok: true, motivo: 'ok' });
    expect(suite.casos[1]).toMatchObject({ id: 'b', ok: false, motivo: 'motivo' });
  });

  it('registra uma linha por agente com o consolidado', async () => {
    const { banco, chamadas } = bancoFalso();
    const suite: ResultadoSuite = {
      aprovado: false,
      executado_em: '2026-12-13T00:00:00Z',
      casos: [
        { id: '1', agente: 'a', ok: true, motivo: 'ok', tokens: 1 },
        { id: '2', agente: 'a', ok: false, motivo: 'x', tokens: 1 },
        { id: '3', agente: 'b', ok: true, motivo: 'ok', tokens: 1 },
      ],
    };

    await registrarEvals({ DB: banco } as unknown as Env, suite);

    const insercoes = chamadas.filter((chamada) => chamada.sql.includes('INSERT INTO eval_runs'));
    expect(insercoes).toHaveLength(2);
    expect(insercoes[0]?.args.slice(0, 4)).toEqual(['a', 0, 2, 1]);
    expect(insercoes[0]?.args[4]).toBe(2);
    expect(insercoes[1]?.args.slice(0, 4)).toEqual(['b', 1, 1, 0]);
  });

  it('gate de promoção exige eval aprovada e recente', async () => {
    const agora = Date.parse('2026-12-13T12:00:00Z');
    const recente = new Date(agora - 1000).toISOString();
    const velha = new Date(agora - VALIDADE_EVAL_MS - 1).toISOString();
    const com = (primeiro: unknown) => ({ DB: bancoFalso({ primeiro }).banco }) as unknown as Env;

    expect((await podePromover(com(null), 'x', agora)).ok).toBe(false);
    expect((await podePromover(com({ aprovado: 1, created_at: recente }), 'x', agora)).ok).toBe(
      true,
    );
    expect((await podePromover(com({ aprovado: 1, created_at: velha }), 'x', agora)).ok).toBe(
      false,
    );
    expect((await podePromover(com({ aprovado: 0, created_at: recente }), 'x', agora)).ok).toBe(
      false,
    );
    expect(
      (await podePromover(com({ aprovado: 1, created_at: recente, tokens: 500 }), 'x', agora, 100))
        .ok,
    ).toBe(false);
  });

  it('tem casos únicos e cobre os agentes de modelo', () => {
    const ids = new Set(CASOS.map((item) => item.id));
    expect(ids.size).toBe(CASOS.length);
    expect(CASOS.every((item) => item.montarPrompt().length > 50)).toBe(true);
    expect(new Set(CASOS.map((item) => item.agente))).toEqual(
      new Set(['revisor-codigo', 'triador', 'curador', 'planejador']),
    );
  });
});
