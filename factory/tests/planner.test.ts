import { afterEach, describe, expect, it, vi } from 'vitest';
import { decodificarBase64 } from '../src/base64';
import type { Env } from '../src/env';
import { interpretarPlano, montarComentarioPlano, planejarIssue } from '../src/planner';
import { bancoFalso } from './helpers/fakes';

afterEach(() => vi.unstubAllGlobals());

const jsonResponse = (dados: unknown): Response =>
  new Response(JSON.stringify(dados), { headers: { 'content-type': 'application/json' } });

const saidaPronta = `STATUS: pronto
RESUMO: Ajustar a rota.
ESCOPO:
- src/index.ts: adicionar rota
CRITERIOS:
- POST /x responde 200
TESTES:
- pnpm test
RISCOS:
- nenhum
PERGUNTAS:`;

describe('planejador', () => {
  it('interpreta o plano pronto', () => {
    const plano = interpretarPlano(saidaPronta);
    expect(plano).toMatchObject({
      status: 'pronto',
      escopo: ['src/index.ts: adicionar rota'],
      criterios: ['POST /x responde 200'],
    });
  });

  it('decodifica base64 do GitHub como UTF-8', () => {
    const original = 'Regra: ação e ção';
    const base64 = btoa(String.fromCharCode(...new TextEncoder().encode(original)));
    expect(decodificarBase64(base64)).toBe(original);
  });

  it('tolera markdown e seção com acento no protocolo', () => {
    const plano = interpretarPlano(
      '**STATUS:** pronto\n**RESUMO:** x\n**ESCOPO:**\n- a\n**CRITÉRIOS:**\n- b',
    );
    expect(plano).toMatchObject({ status: 'pronto', escopo: ['a'], criterios: ['b'] });
  });

  it('rejeita plano pronto sem escopo ou critério', () => {
    expect(interpretarPlano('STATUS: pronto\nRESUMO: x\nESCOPO:\nCRITERIOS:\n- a')).toBeNull();
    expect(interpretarPlano('STATUS: pronto\nRESUMO: x\nESCOPO:\n- a')).toBeNull();
  });

  it('mantém plano bloqueado com perguntas', () => {
    const plano = interpretarPlano(
      'STATUS: bloqueado\nRESUMO: falto informação\nPERGUNTAS:\n- qual página?',
    );
    expect(plano).toMatchObject({ status: 'bloqueado', perguntas: ['qual página?'] });
  });

  it('monta o comentário com marcador e número da issue', () => {
    const plano = interpretarPlano(saidaPronta);
    const comentario = montarComentarioPlano(plano as NonNullable<typeof plano>, 3);
    expect(comentario).toContain('<!-- fabrica-margem:plano -->');
    expect(comentario).toContain('#3');
    expect(comentario).toContain('Critérios de aceite');
  });

  it('publica o comentário e aplica o label quando pronto', async () => {
    const chamadas: Array<{ url: string; init?: RequestInit }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        const texto = String(url);
        chamadas.push({ url: texto, init });
        if (texto.includes('/contents/AGENTS.md')) {
          return jsonResponse({ content: btoa('# regras'), encoding: 'base64' });
        }
        if (texto.includes('/comments?per_page')) return jsonResponse([]);
        if (!init?.method) return jsonResponse({ title: 'T', body: 'B', labels: [] });
        return jsonResponse({});
      }),
    );

    const resultado = await planejarIssue(
      { GITHUB_TOKEN: 'ghs_teste', DB: bancoFalso().banco } as unknown as Env,
      { repo: 'Canal-Margem/canal-margem', issue: 3 },
      {
        async executar() {
          return { texto: saidaPronta, tokens: 10, minutos: 0.1 };
        },
      },
    );

    expect(resultado.labelAplicado).toBe(true);
    expect(
      chamadas.some(
        (chamada) => chamada.url.endsWith('/issues/3/labels') && chamada.init?.method === 'POST',
      ),
    ).toBe(true);
    expect(
      chamadas.some(
        (chamada) => chamada.url.endsWith('/issues/3/comments') && chamada.init?.method === 'POST',
      ),
    ).toBe(true);
  });

  it('não aplica label quando o plano está bloqueado', async () => {
    const chamadas: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        const texto = String(url);
        chamadas.push(texto);
        if (texto.includes('/contents/AGENTS.md')) return jsonResponse({ encoding: 'base64' });
        if (texto.includes('/comments?per_page')) return jsonResponse([]);
        if (!init?.method) return jsonResponse({ title: 'T', body: 'B', labels: [] });
        return jsonResponse({});
      }),
    );

    const resultado = await planejarIssue(
      { GITHUB_TOKEN: 'ghs_teste', DB: bancoFalso().banco } as unknown as Env,
      { repo: 'Canal-Margem/canal-margem', issue: 4 },
      {
        async executar() {
          return {
            texto: 'STATUS: bloqueado\nRESUMO: falta\nPERGUNTAS:\n- o que?',
            tokens: 1,
            minutos: 0,
          };
        },
      },
    );

    expect(resultado.labelAplicado).toBe(false);
    expect(chamadas.some((url) => url.endsWith('/labels'))).toBe(false);
  });
});
