import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../src/env';
import { interpretarTriagem, montarComentarioTriagem, triarIssue } from '../src/triador';
import { bancoFalso } from './helpers/fakes';

afterEach(() => vi.unstubAllGlobals());

const jsonResponse = (dados: unknown): Response =>
  new Response(JSON.stringify(dados), { headers: { 'content-type': 'application/json' } });

const saidaSeguir = `STATUS: seguir
TIPO: pagina
INTENCAO: criar uma página de busca.
CONFIANCA: alta
RESUMO: Pedido claro e acionável.
MOTIVOS:
- rota definida
PERGUNTAS:`;

describe('triador', () => {
  it('interpreta uma triagem que segue para o Curador', () => {
    expect(interpretarTriagem(saidaSeguir)).toMatchObject({
      status: 'seguir',
      tipo: 'pagina',
      confianca: 'alta',
      motivos: ['rota definida'],
    });
  });

  it('mantém humano com perguntas quando falta informação', () => {
    const triagem = interpretarTriagem(
      'STATUS: humano\nTIPO: duvida\nINTENCAO: entender\nCONFIANCA: baixa\nRESUMO: vago\nPERGUNTAS:\n- qual página?',
    );
    expect(triagem).toMatchObject({ status: 'humano', perguntas: ['qual página?'] });
  });

  it('força humano quando seguir vem com baixa confiança ou tipo não acionável', () => {
    expect(
      interpretarTriagem('STATUS: seguir\nTIPO: infra\nINTENCAO: x\nCONFIANCA: baixa\nRESUMO: y')
        ?.status,
    ).toBe('humano');
    expect(
      interpretarTriagem(
        'STATUS: seguir\nTIPO: fora-de-escopo\nINTENCAO: x\nCONFIANCA: alta\nRESUMO: y',
      )?.status,
    ).toBe('humano');
  });

  it('rejeita saída fora do protocolo', () => {
    expect(interpretarTriagem('acho que é uma página')).toBeNull();
    expect(
      interpretarTriagem('STATUS: seguir\nTIPO: nada\nINTENCAO: x\nCONFIANCA: alta\nRESUMO: y'),
    ).toBeNull();
  });

  it('monta o comentário com marcador e encaminhamento', () => {
    const triagem = interpretarTriagem(saidaSeguir);
    const comentario = montarComentarioTriagem(triagem as NonNullable<typeof triagem>, 5);
    expect(comentario).toContain('<!-- fabrica-margem:triagem -->');
    expect(comentario).toContain('Curador');
    expect(comentario).toContain('#5');
  });

  it('publica o comentário e aplica o label do encaminhamento', async () => {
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

    const resultado = await triarIssue(
      { GITHUB_TOKEN: 'ghs_teste', DB: bancoFalso().banco } as unknown as Env,
      { repo: 'Canal-Margem/canal-margem', issue: 5 },
      {
        async executar() {
          return { texto: saidaSeguir, tokens: 10, minutos: 0.1 };
        },
      },
    );

    expect(resultado.label).toBe('para-curadoria');
    const labels = chamadas.find((chamada) => chamada.url.endsWith('/issues/5/labels'));
    expect(labels?.init?.method).toBe('POST');
    expect(String(labels?.init?.body)).toContain('para-curadoria');
  });
});
