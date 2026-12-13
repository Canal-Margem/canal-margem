import { describe, expect, it } from 'vitest';
import { montarPromptBatedor } from '../src/batedor';
import { montarPromptCuradoria } from '../src/curador';
import { montarPromptPlano } from '../src/planner';
import { REGRA_SEM_FERRAMENTAS } from '../src/prompts';
import { montarPromptTriagem } from '../src/triador';

const contexto = { repo: 'a/b', numero: 1, titulo: 't', corpo: '', labels: [] };

describe('prompts dos agentes de texto', () => {
  it('todos instruem o modelo a responder sem ferramentas', () => {
    const prompts = [
      montarPromptTriagem(contexto),
      montarPromptCuradoria(contexto),
      montarPromptPlano({ ...contexto, instrucoes: '' }),
      montarPromptBatedor([{ fonte: 'https://x.test', texto: 't' }]),
    ];

    for (const prompt of prompts) expect(prompt).toContain(REGRA_SEM_FERRAMENTAS);
  });
});
