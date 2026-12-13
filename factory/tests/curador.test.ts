import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  curarIssue,
  interpretarCuradoria,
  montarComentarioCuradoria,
  montarPromptCuradoria,
} from '../src/curador';
import type { Env } from '../src/env';
import { bancoFalso } from './helpers/fakes';

afterEach(() => vi.unstubAllGlobals());

const jsonResponse = (dados: unknown): Response =>
  new Response(JSON.stringify(dados), { headers: { 'content-type': 'application/json' } });

const saida = `STATUS: seguir
BRIEF: Publicar uma página de busca.
PROPOSTA:
- criar a rota /busca
CRITERIOS:
- a busca retorna resultados em HTML
FORA_DE_ESCOPO:
- indexação externa
PERGUNTAS:`;

describe('curador', () => {
  it('instrui o modelo a responder sem ferramentas', () => {
    const prompt = montarPromptCuradoria({
      repo: 'a/b',
      numero: 1,
      titulo: 't',
      corpo: '',
      labels: [],
    });
    expect(prompt).toContain('não há ferramentas');
  });

  it('interpreta a curadoria que segue para o Planejador', () => {
    expect(interpretarCuradoria(saida)).toMatchObject({
      status: 'seguir',
      brief: 'Publicar uma página de busca.',
      proposta: ['criar a rota /busca'],
      criterios: ['a busca retorna resultados em HTML'],
      foraDeEscopo: ['indexação externa'],
    });
  });

  it('mantém humano com perguntas quando falta informação', () => {
    const curadoria = interpretarCuradoria(
      'STATUS: humano\nBRIEF: indefinido\nPERGUNTAS:\n- qual conteúdo?',
    );
    expect(curadoria).toMatchObject({ status: 'humano', perguntas: ['qual conteúdo?'] });
  });

  it('força humano quando seguir não tem proposta ou critério', () => {
    expect(interpretarCuradoria('STATUS: seguir\nBRIEF: x\nCRITERIOS:\n- a')?.status).toBe(
      'humano',
    );
    expect(interpretarCuradoria('STATUS: seguir\nBRIEF: x\nPROPOSTA:\n- a')?.status).toBe('humano');
  });

  it('rejeita saída fora do protocolo', () => {
    expect(interpretarCuradoria('página de busca')).toBeNull();
    expect(interpretarCuradoria('STATUS: seguir')).toBeNull();
  });

  it('monta o comentário com marcador e encaminhamento', () => {
    const curadoria = interpretarCuradoria(saida);
    const comentario = montarComentarioCuradoria(curadoria as NonNullable<typeof curadoria>, 6);
    expect(comentario).toContain('<!-- fabrica-margem:curadoria -->');
    expect(comentario).toContain('Planejador');
    expect(comentario).toContain('Critérios de aceite');
  });

  it('publica o comentário e aplica para-planejamento quando segue', async () => {
    const chamadas: Array<{ url: string; init?: RequestInit }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        const texto = String(url);
        chamadas.push({ url: texto, init });
        if (texto.includes('/comments?per_page')) return jsonResponse([]);
        if (!init?.method) return jsonResponse({ title: 'T', body: 'B', labels: [] });
        return jsonResponse({});
      }),
    );

    const resultado = await curarIssue(
      { GITHUB_TOKEN: 'ghs_teste', DB: bancoFalso().banco } as unknown as Env,
      { repo: 'Canal-Margem/canal-margem', issue: 6 },
      {
        async executar() {
          return { texto: saida, tokens: 10, minutos: 0.1 };
        },
      },
    );

    expect(resultado.label).toBe('para-planejamento');
    const labels = chamadas.find(
      (chamada) => chamada.url.endsWith('/issues/6/labels') && chamada.init?.method === 'POST',
    );
    expect(String(labels?.init?.body)).toContain('para-planejamento');
    const removidos = chamadas
      .filter((chamada) => chamada.init?.method === 'DELETE')
      .map((chamada) => chamada.url);
    expect(removidos.some((url) => url.endsWith('/labels/para-curadoria'))).toBe(true);
    expect(removidos.some((url) => url.endsWith('/labels/aguardando-humano'))).toBe(true);
  });
});
