import { describe, expect, it } from 'vitest';
import { somarEventos } from '../sandbox-worker/scripts/eventos.mjs';

const evento = (dados: unknown): string => JSON.stringify(dados);

describe('soma de eventos do OpenCode', () => {
  it('soma tokens e custo e guarda o último texto', () => {
    const linhas = [
      evento({ type: 'step_start' }),
      evento({
        type: 'step_finish',
        part: { tokens: { input: 100, output: 20, reasoning: 5 }, cost: 0.01 },
      }),
      evento({ type: 'text', part: { text: 'primeiro' } }),
      evento({ type: 'step_finish', part: { tokens: { input: 50, output: 10 }, cost: 0.005 } }),
      evento({ type: 'text', part: { text: 'final' } }),
    ].join('\n');

    const resumo = somarEventos(linhas);
    expect(resumo.tokens).toBe(185);
    expect(resumo.custo).toBeCloseTo(0.015);
    expect(resumo.texto).toBe('final');
  });

  it('ignora linhas inválidas e eventos sem tokens', () => {
    const texto = ['não é json', evento({ type: 'step_start' })].join('\n');
    expect(somarEventos(texto)).toEqual({ tokens: 0, custo: 0, texto: '' });
  });
});
