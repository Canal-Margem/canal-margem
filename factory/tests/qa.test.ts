import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../src/env';
import { extrairDoZip, interpretarCobertura, verificarQualidade } from '../src/qa';

afterEach(() => vi.unstubAllGlobals());

const jsonResponse = (dados: unknown): Response =>
  new Response(JSON.stringify(dados), { headers: { 'content-type': 'application/json' } });

/** ZIP mínimo com uma entrada, suficiente para o leitor do diretório central. */
function montarZip(nome: string, dados: Uint8Array, metodo: number): Uint8Array {
  const nomeBytes = new TextEncoder().encode(nome);

  const local = new Uint8Array(30 + nomeBytes.length + dados.length);
  const lv = new DataView(local.buffer);
  lv.setUint32(0, 0x04034b50, true);
  lv.setUint16(4, 20, true);
  lv.setUint16(8, metodo, true);
  lv.setUint32(18, dados.length, true);
  lv.setUint32(22, dados.length, true);
  lv.setUint16(26, nomeBytes.length, true);
  local.set(nomeBytes, 30);
  local.set(dados, 30 + nomeBytes.length);

  const central = new Uint8Array(46 + nomeBytes.length);
  const cv = new DataView(central.buffer);
  cv.setUint32(0, 0x02014b50, true);
  cv.setUint16(4, 20, true);
  cv.setUint16(6, 20, true);
  cv.setUint16(10, metodo, true);
  cv.setUint32(20, dados.length, true);
  cv.setUint32(24, dados.length, true);
  cv.setUint16(28, nomeBytes.length, true);
  central.set(nomeBytes, 46);

  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, 1, true);
  ev.setUint16(10, 1, true);
  ev.setUint32(12, central.length, true);
  ev.setUint32(16, local.length, true);

  const zip = new Uint8Array(local.length + central.length + eocd.length);
  zip.set(local, 0);
  zip.set(central, local.length);
  zip.set(eocd, local.length + central.length);
  return zip;
}

function zipSimples(nome: string, conteudo: string): Uint8Array {
  return montarZip(nome, new TextEncoder().encode(conteudo), 0);
}

async function zipDeflate(nome: string, conteudo: string): Promise<Uint8Array> {
  const fluxo = new Blob([new TextEncoder().encode(conteudo)])
    .stream()
    .pipeThrough(new CompressionStream('deflate-raw'));
  return montarZip(nome, new Uint8Array(await new Response(fluxo).arrayBuffer()), 8);
}

const resumoCobertura = JSON.stringify({
  total: {
    lines: { pct: 80 },
    statements: { pct: 75 },
    branches: { pct: 60 },
    functions: { pct: 50 },
  },
});

describe('cobertura na QA', () => {
  it('extrai o arquivo do ZIP e ignora entradas ausentes', async () => {
    const zip = zipSimples('coverage/coverage-summary.json', resumoCobertura);

    const arquivo = await extrairDoZip(zip, 'coverage/coverage-summary.json');
    expect(new TextDecoder().decode(arquivo as Uint8Array)).toBe(resumoCobertura);
    expect(await extrairDoZip(zip, 'outro.json')).toBeNull();
    expect(await extrairDoZip(new Uint8Array([1, 2, 3]), 'x')).toBeNull();
  });

  it('extrai entrada deflate do ZIP', async () => {
    const zip = await zipDeflate('coverage/coverage-summary.json', resumoCobertura);
    const arquivo = await extrairDoZip(zip, 'coverage/coverage-summary.json');
    expect(new TextDecoder().decode(arquivo as Uint8Array)).toBe(resumoCobertura);
  });

  it('degrada para nulo com ZIP corrompido', async () => {
    const lixo = new Uint8Array(30).fill(7);
    expect(await extrairDoZip(lixo, 'x')).toBeNull();
  });

  it('não baixa o artefato enquanto os checks estão pendentes', async () => {
    const chamadas: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request) => {
        const texto = String(url);
        chamadas.push(texto);
        if (texto.includes('/pulls/')) return jsonResponse({ head: { sha: 'sha1' } });
        if (texto.includes('/check-runs')) {
          return jsonResponse({
            check_runs: [{ name: 'lint', status: 'in_progress', conclusion: null }],
          });
        }
        return jsonResponse({});
      }),
    );

    const resultado = await verificarQualidade({ GITHUB_TOKEN: 'ghs_teste' } as unknown as Env, {
      repo: 'a/b',
      pullRequest: 1,
    });

    expect(resultado.status).toBe('pendente');
    expect(resultado.cobertura).toBeNull();
    expect(chamadas.some((url) => url.includes('/actions/'))).toBe(false);
  });

  it('consulta o artefato quando a QA aprova', async () => {
    const chamadas: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request) => {
        const texto = String(url);
        chamadas.push(texto);
        if (texto.includes('/pulls/')) return jsonResponse({ head: { sha: 'sha1' } });
        if (texto.includes('/check-runs')) {
          return jsonResponse({
            check_runs: [{ name: 'lint', status: 'completed', conclusion: 'success' }],
          });
        }
        return jsonResponse({});
      }),
    );

    const resultado = await verificarQualidade({ GITHUB_TOKEN: 'ghs_teste' } as unknown as Env, {
      repo: 'a/b',
      pullRequest: 1,
    });

    expect(resultado.status).toBe('aprovado');
    expect(chamadas.some((url) => url.includes('/actions/runs?'))).toBe(true);
  });

  it('interpreta o total do coverage-summary', () => {
    expect(interpretarCobertura(resumoCobertura)).toEqual({
      linhas: 80,
      statements: 75,
      branches: 60,
      functions: 50,
    });
    expect(interpretarCobertura('não é json')).toBeNull();
    expect(interpretarCobertura('{"total":{}}')).toBeNull();
  });

  it('inclui a cobertura no resultado e nos bloqueios da correção', async () => {
    const zip = zipSimples('coverage/coverage-summary.json', resumoCobertura);
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request) => {
        const texto = String(url);
        if (texto.includes('/pulls/')) return jsonResponse({ head: { sha: 'sha1' } });
        if (texto.includes('/check-runs')) {
          return jsonResponse({
            check_runs: [
              {
                name: 'lint',
                status: 'completed',
                conclusion: 'failure',
                output: { summary: 'falhou' },
              },
            ],
          });
        }
        if (texto.includes('/actions/runs?')) return jsonResponse({ workflow_runs: [{ id: 10 }] });
        if (texto.includes('/actions/runs/10/artifacts')) {
          return jsonResponse({ artifacts: [{ id: 20, name: 'test-results' }] });
        }
        if (texto.includes('/actions/artifacts/20/zip')) return new Response(zip);
        return jsonResponse({});
      }),
    );

    const resultado = await verificarQualidade({ GITHUB_TOKEN: 'ghs_teste' } as unknown as Env, {
      repo: 'Canal-Margem/canal-margem',
      pullRequest: 1,
    });

    expect(resultado.status).toBe('corrigir');
    expect(resultado.cobertura).toEqual({
      linhas: 80,
      statements: 75,
      branches: 60,
      functions: 50,
    });
    expect(resultado.bloqueios.some((bloqueio) => bloqueio.startsWith('cobertura:'))).toBe(true);
  });
});
