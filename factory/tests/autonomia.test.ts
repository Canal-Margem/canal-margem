import { describe, expect, it } from 'vitest';
import { decidir, decidirAcao, MODO_PADRAO, modoAtual } from '../src/autonomia';
import type { Env } from '../src/env';
import { bancoFalso } from './helpers/fakes';

function comModo(valor: string): Env {
  return {
    DB: bancoFalso({ controles: new Map([['modo_autonomia', valor]]) }).banco,
  } as unknown as Env;
}

describe('modos de autonomia', () => {
  it('aplica a matriz H.3', () => {
    expect(decidir(1, 'merge_high')).toBe('executar');
    expect(decidir(2, 'merge_high')).toBe('executar');
    expect(decidir(1, 'publicar_editorial')).toBe('negar');
    expect(decidir(3, 'publicar_editorial')).toBe('executar');
    expect(decidir(1, 'criar_release')).toBe('negar');
    expect(decidir(3, 'criar_release')).toBe('propor');
    expect(decidir(4, 'alterar_segredo')).toBe('negar');
    expect(decidir(4, 'descartar_trabalho')).toBe('negar');
  });

  it('usa o modo do D1 com padrão conservador', async () => {
    expect(await modoAtual({ DB: bancoFalso().banco } as unknown as Env)).toBe(MODO_PADRAO);
    expect(await modoAtual(comModo('3'))).toBe(3);
    expect(await modoAtual(comModo('9'))).toBe(MODO_PADRAO);
    expect(await decidirAcao(comModo('2'), 'merge_high')).toBe('executar');
  });
});
