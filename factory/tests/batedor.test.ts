import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  bater,
  coletarAlertasSeguranca,
  coletarFontes,
  interpretarPropostas,
  normalizarTitulo,
  proporIssues,
  textoDeHtml,
} from '../src/batedor';
import type { Env } from '../src/env';
import { bancoFalso } from './helpers/fakes';

afterEach(() => vi.unstubAllGlobals());

const jsonResponse = (dados: unknown, status = 200): Response =>
  new Response(JSON.stringify(dados), {
    status,
    headers: { 'content-type': 'application/json' },
  });

describe('batedor técnico', () => {
  it('coleta só https e tolera erro da fonte', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request) => {
        const texto = String(url);
        if (texto.includes('falha')) return new Response('nada', { status: 500 });
        return new Response('<html><style>x</style><p>Alerta: dependência y</p></html>', {
          headers: { 'content-type': 'text/html' },
        });
      }),
    );

    const coletadas = await coletarFontes([
      'http://inseguro',
      'https://ok.test',
      'https://falha.test',
    ]);

    expect(coletadas[0]?.texto).toContain('https');
    expect(coletadas[1]?.texto).toContain('Alerta: dependência y');
    expect(coletadas[1]?.texto).not.toContain('<p>');
    expect(coletadas[2]?.texto).toContain('500');
  });

  it('limpa HTML com script e style, inclusive tags fechadas com espaço', () => {
    const texto = textoDeHtml(
      '<html><body><script>malicioso()</script ><style>x{}</style><p>Conteúdo <b>real</b></p></body></html>',
    );
    expect(texto).toContain('Conteúdo real');
    expect(texto).not.toContain('malicioso');
    expect(texto).not.toContain('x{}');
  });

  it('interpreta blocos válidos e ignora inválidos', () => {
    const texto = [
      'TITULO: Atualizar dependência x',
      'TIPO: dependencia',
      'IMPACTO: alto',
      'EVIDENCIA: fonte 1: CVE-2026-0001',
      'ACAO: subir para 2.0',
      '---',
      'TITULO: sem tipo',
      'IMPACTO: alto',
      'EVIDENCIA: x',
      'ACAO: y',
    ].join('\n');

    const propostas = interpretarPropostas(texto);
    expect(propostas).toHaveLength(1);
    expect(propostas[0]).toMatchObject({ titulo: 'Atualizar dependência x', tipo: 'dependencia' });
    expect(interpretarPropostas('SEM_ACHADOS')).toEqual([]);
  });

  it('normaliza o título para deduplicar', () => {
    expect(normalizarTitulo('Atualizar Dependência X!')).toBe('atualizar dependencia x');
  });

  it('não cria issue duplicada e cria as novas', async () => {
    const chamadas: Array<{ url: string; init?: RequestInit }> = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        const texto = String(url);
        chamadas.push({ url: texto, init });
        if (texto.includes('/issues?state=open')) {
          return jsonResponse([{ title: 'Atualizar dependência x' }]);
        }
        if (texto.endsWith('/issues')) return jsonResponse({ number: 42 }, 201);
        return jsonResponse({});
      }),
    );

    const criadas = await proporIssues(
      { GITHUB_TOKEN: 'ghs_teste' } as unknown as Env,
      'Canal-Margem/canal-margem',
      [
        {
          titulo: 'Atualizar dependência X',
          tipo: 'dependencia',
          impacto: 'alto',
          evidencia: 'e',
          acao: 'a',
        },
        { titulo: 'Corrigir bug y', tipo: 'bug', impacto: 'medio', evidencia: 'e', acao: 'a' },
      ],
    );

    expect(criadas[0]).toMatchObject({ existente: true });
    expect(criadas[1]).toMatchObject({ existente: false, numero: 42 });
    expect(chamadas.filter((chamada) => chamada.init?.method === 'POST')).toHaveLength(1);
  });

  it('converte alertas de segurança em fontes', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request) => {
        const texto = String(url);
        if (texto.includes('/dependabot/alerts')) {
          return jsonResponse([
            {
              number: 1,
              html_url: 'https://github.com/x/y/security/dependabot/1',
              dependency: { package: { name: 'pacote-x' }, manifest_path: 'pnpm-lock.yaml' },
              security_advisory: { ghsa_id: 'GHSA-1', severity: 'high', summary: 'falha x' },
              security_vulnerability: {
                vulnerable_version_range: '< 2.0',
                first_patched_version: { identifier: '2.0' },
              },
            },
          ]);
        }
        if (texto.includes('/code-scanning/alerts')) {
          return jsonResponse([
            {
              number: 2,
              html_url: 'https://github.com/x/y/security/code-scanning/2',
              rule: { id: 'js/x', severity: 'warning', description: 'possível x' },
              most_recent_instance: { location: { path: 'src/a.ts', start_line: 3 } },
            },
          ]);
        }
        return jsonResponse({});
      }),
    );

    const fontes = await coletarAlertasSeguranca(
      { GITHUB_TOKEN: 'ghs_teste' } as unknown as Env,
      'Canal-Margem/canal-margem',
    );

    expect(fontes).toHaveLength(2);
    expect(fontes[0]?.fonte).toContain('dependabot:GHSA-1');
    expect(fontes[0]?.texto).toContain('pacote-x');
    expect(fontes[0]?.texto).toContain('< 2.0');
    expect(fontes[1]?.fonte).toContain('code-scanning:js/x');
    expect(fontes[1]?.texto).toContain('src/a.ts:3');
  });

  it('usa o token alternativo quando o primeiro não tem permissão', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        const texto = String(url);
        const auth = new Headers(init?.headers).get('authorization');
        if (texto.includes('/dependabot/alerts')) {
          if (auth !== 'Bearer local-token') return jsonResponse({}, 403);
          return jsonResponse([{ number: 3, security_advisory: { ghsa_id: 'GHSA-3' } }]);
        }
        if (texto.includes('/code-scanning/alerts')) {
          if (auth !== 'Bearer local-token') return jsonResponse({}, 403);
          return jsonResponse([]);
        }
        return jsonResponse({});
      }),
    );

    const { listarAlertasSeguras } = await import('../src/batedor');
    const dependabot = await listarAlertasSeguras<{ number?: number }>(
      ['app-token', 'local-token'],
      '/repos/a/b/dependabot/alerts',
    );
    expect(dependabot).toHaveLength(1);
    expect(dependabot?.[0]?.number).toBe(3);
  });

  it('cai para GITHUB_TOKEN quando o token do App lança', async () => {
    const auths: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
        if (String(url).includes('/alerts')) {
          auths.push(new Headers(init?.headers).get('authorization') ?? '');
          return jsonResponse([]);
        }
        return jsonResponse({ errors: [] }, 500);
      }),
    );

    const fontes = await coletarAlertasSeguranca(
      {
        GITHUB_APP_ID: '1',
        GITHUB_APP_PRIVATE_KEY: 'chave-invalida',
        GITHUB_INSTALLATION_ID: '1',
        GITHUB_TOKEN: 'local-token',
      } as unknown as Env,
      'a/b',
    );

    expect(fontes).toEqual([]);
    expect(auths.length).toBeGreaterThan(0);
    expect(auths.every((auth) => auth === 'Bearer local-token')).toBe(true);
  });

  it('degrada para vazio quando não há permissão para os alertas', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response('{}', {
            status: 403,
            headers: { 'content-type': 'application/json' },
          }),
      ),
    );

    expect(
      await coletarAlertasSeguranca({ GITHUB_TOKEN: 'ghs_teste' } as unknown as Env, 'a/b'),
    ).toEqual([]);
  });

  it('pagina os alertas até acabar', async () => {
    const paginas: Record<string, unknown[]> = {
      'page=1': Array.from({ length: 100 }, (_, indice) => ({ number: indice })),
      'page=2': [{ number: 100 }],
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request) => {
        const texto = String(url);
        if (!texto.includes('/dependabot/alerts')) return jsonResponse([]);
        const pagina = texto.match(/[?&]page=(\d+)/)?.[1];
        return jsonResponse(pagina && paginas[`page=${pagina}`] ? paginas[`page=${pagina}`] : []);
      }),
    );

    const fontes = await coletarAlertasSeguranca(
      { GITHUB_TOKEN: 'ghs_teste' } as unknown as Env,
      'Canal-Margem/canal-margem',
    );

    expect(fontes).toHaveLength(101);
  });

  it('propaga erro que não é de permissão', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response('{}', {
            status: 500,
            headers: { 'content-type': 'application/json' },
          }),
      ),
    );

    await expect(
      coletarAlertasSeguranca({ GITHUB_TOKEN: 'ghs_teste' } as unknown as Env, 'a/b'),
    ).rejects.toThrow();
  });

  it('bate ponta a ponta com executor falso', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL | Request) => {
        const texto = String(url);
        if (texto.includes('fonte.test')) {
          return new Response('achado z', { headers: { 'content-type': 'text/plain' } });
        }
        if (texto.includes('/dependabot/alerts')) return jsonResponse([]);
        if (texto.includes('/code-scanning/alerts')) return jsonResponse([]);
        if (texto.includes('/issues?state=open')) return jsonResponse([]);
        if (texto.endsWith('/issues')) return jsonResponse({ number: 7 }, 201);
        return jsonResponse({});
      }),
    );

    const resultado = await bater(
      { GITHUB_TOKEN: 'ghs_teste', DB: bancoFalso().banco } as unknown as Env,
      { repo: 'Canal-Margem/canal-margem', fontes: ['https://fonte.test'] },
      {
        async executar() {
          return {
            texto: 'TITULO: Corrigir z\nTIPO: bug\nIMPACTO: alto\nEVIDENCIA: fonte\nACAO: corrigir',
            tokens: 10,
            minutos: 0.1,
          };
        },
      },
    );

    expect(resultado.propostas).toHaveLength(1);
    expect(resultado.criadas[0]?.numero).toBe(7);
  });
});
