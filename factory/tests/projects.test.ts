import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../src/env';
import {
  configuracaoProjeto,
  limparCacheProjetos,
  obterProjeto,
  sincronizarCard,
  sincronizarCardSeguro,
} from '../src/projects';

const envBase = {
  GITHUB_TOKEN: 'ghp_x',
  GITHUB_PROJECT_OWNER: 'Canal-Margem',
  GITHUB_PROJECT_NUMBER: '1',
} as unknown as Env;

interface Chamada {
  consulta: string;
  variaveis: Record<string, unknown>;
}

function resposta(dados: unknown, erros?: Array<{ message: string }>): Response {
  return new Response(JSON.stringify(erros ? { errors: erros } : { data: dados }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

function mockGraphql(handler: (chamada: Chamada) => Response) {
  const chamadas: Chamada[] = [];
  const fetchFalso = vi.fn(async (_url: string, init?: RequestInit) => {
    const corpo = JSON.parse(String(init?.body)) as {
      query?: string;
      variables?: Record<string, unknown>;
    };
    const chamada = {
      consulta: String(corpo.query ?? ''),
      variaveis: corpo.variables ?? {},
    };
    chamadas.push(chamada);
    return handler(chamada);
  });
  vi.stubGlobal('fetch', fetchFalso);
  return { chamadas, fetchFalso };
}

const projetoPadrao = {
  organization: {
    projectV2: {
      id: 'proj_1',
      title: 'Canal Margem',
      fields: {
        nodes: [
          {
            id: 'campo_1',
            name: 'Status',
            options: [
              { id: 'opt-backlog', name: 'Backlog' },
              { id: 'opt-review', name: 'In review' },
              { id: 'opt-done', name: 'Done' },
            ],
          },
        ],
      },
    },
  },
};

function responderPadrao(chamada: Chamada): Response {
  if (chamada.consulta.includes('query Projeto(')) return resposta(projetoPadrao);
  if (chamada.consulta.includes('query Itens(')) {
    return resposta({
      node: { items: { nodes: [], pageInfo: { hasNextPage: false, endCursor: null } } },
    });
  }
  if (chamada.consulta.includes('mutation Adicionar(')) {
    return resposta({ addProjectV2ItemById: { item: { id: 'item_1' } } });
  }
  if (chamada.consulta.includes('mutation Status(')) {
    return resposta({ updateProjectV2ItemFieldValue: { projectV2Item: { id: 'item_1' } } });
  }
  if (chamada.consulta.includes('query PR(')) {
    return resposta({ repository: { pullRequest: { id: 'pr_1' } } });
  }
  if (chamada.consulta.includes('query Issue(')) {
    return resposta({ repository: { issue: { id: 'issue_1' } } });
  }
  return resposta({});
}

afterEach(() => {
  vi.unstubAllGlobals();
  limparCacheProjetos();
});

describe('projeto do GitHub', () => {
  it('usa o mapa por repositório e cai no global', () => {
    const env = {
      ...envBase,
      GITHUB_PROJECTS: JSON.stringify({
        'Canal-Margem/canal-margem': { owner: 'Canal-Margem', number: 2 },
      }),
    } as unknown as Env;

    expect(configuracaoProjeto(env, 'Canal-Margem/canal-margem')).toEqual({
      owner: 'Canal-Margem',
      numero: 2,
    });
    expect(configuracaoProjeto(env, 'Canal-Margem/outro')).toEqual({
      owner: 'Canal-Margem',
      numero: 1,
    });
  });

  it('ignora JSON inválido e entra sem configuração', () => {
    const env = { ...envBase, GITHUB_PROJECTS: 'não é json' } as unknown as Env;
    expect(configuracaoProjeto(env, 'a/b')).toEqual({ owner: 'Canal-Margem', numero: 1 });
    expect(configuracaoProjeto({} as Env, 'a/b')).toBeNull();
  });

  it('usa o projeto do repositório no fluxo do card', async () => {
    const env = {
      ...envBase,
      GITHUB_PROJECTS: JSON.stringify({
        'Canal-Margem/outro': { owner: 'OutraOrg', number: 9 },
      }),
    } as unknown as Env;
    const { chamadas } = mockGraphql((chamada) => {
      if (chamada.consulta.includes('Projeto(')) {
        return resposta({
          organization: {
            projectV2: {
              id: 'p1',
              title: 'T',
              fields: {
                nodes: [{ id: 'f1', name: 'Status', options: [{ id: 'o1', name: 'In review' }] }],
              },
            },
          },
        });
      }
      if (chamada.consulta.includes('PR('))
        return resposta({ repository: { pullRequest: { id: 'c1' } } });
      if (chamada.consulta.includes('Itens(')) {
        return resposta({ node: { items: { nodes: [], pageInfo: { hasNextPage: false } } } });
      }
      if (chamada.consulta.includes('Adicionar(')) {
        return resposta({ addProjectV2ItemById: { item: { id: 'i1' } } });
      }
      if (chamada.consulta.includes('Status(')) {
        return resposta({ updateProjectV2ItemFieldValue: { projectV2Item: { id: 'i1' } } });
      }
      return resposta({});
    });

    await sincronizarCard(env, {
      repo: 'Canal-Margem/outro',
      numero: 3,
      tipo: 'pull_request',
      status: 'In review',
    });

    const projeto = chamadas.find((chamada) => chamada.consulta.includes('Projeto('));
    expect(projeto?.variaveis).toMatchObject({ owner: 'OutraOrg', numero: 9 });
  });

  it('lê os metadados e cacheia', async () => {
    const { chamadas } = mockGraphql(responderPadrao);

    const projeto = await obterProjeto(envBase);
    expect(projeto.id).toBe('proj_1');
    expect(projeto.campoStatus.opcoes.map((item) => item.name)).toEqual([
      'Backlog',
      'In review',
      'Done',
    ]);

    await obterProjeto(envBase);
    expect(chamadas).toHaveLength(1);
  });

  it('adiciona o card e define o status pelo nome', async () => {
    const { chamadas } = mockGraphql(responderPadrao);

    const resultado = await sincronizarCard(envBase, {
      repo: 'Canal-Margem/canal-margem',
      numero: 7,
      tipo: 'pull_request',
      status: 'In review',
    });

    expect(resultado).toEqual({ itemId: 'item_1', status: 'In review' });
    const status = chamadas.find((chamada) => chamada.consulta.includes('mutation Status('));
    expect(status?.variaveis).toMatchObject({
      item: 'item_1',
      campo: 'campo_1',
      opcao: 'opt-review',
    });
  });

  it('reaproveita o card existente', async () => {
    const { chamadas } = mockGraphql((chamada) =>
      chamada.consulta.includes('query Itens(')
        ? resposta({
            node: {
              items: {
                nodes: [{ id: 'item_existente', content: { id: 'pr_1' } }],
                pageInfo: { hasNextPage: false, endCursor: null },
              },
            },
          })
        : responderPadrao(chamada),
    );

    const resultado = await sincronizarCard(envBase, {
      repo: 'Canal-Margem/canal-margem',
      numero: 7,
      tipo: 'pull_request',
      status: 'In review',
    });

    expect(resultado?.itemId).toBe('item_existente');
    expect(chamadas.some((chamada) => chamada.consulta.includes('mutation Adicionar('))).toBe(
      false,
    );
  });

  it('explica as opções quando o status não existe', async () => {
    mockGraphql(responderPadrao);

    await expect(
      sincronizarCard(envBase, {
        repo: 'Canal-Margem/canal-margem',
        numero: 7,
        tipo: 'pull_request',
        status: 'Blocked',
      }),
    ).rejects.toThrow('não existe no projeto');
  });

  it('não chama a API sem configuração do projeto', async () => {
    const { fetchFalso } = mockGraphql(responderPadrao);

    const resultado = await sincronizarCard({ GITHUB_TOKEN: 'x' } as Env, {
      repo: 'Canal-Margem/canal-margem',
      numero: 7,
      tipo: 'pull_request',
      status: 'In review',
    });

    expect(resultado).toBeNull();
    expect(fetchFalso).not.toHaveBeenCalled();
  });

  it('não derruba o webhook quando o Projects falha', async () => {
    mockGraphql(() => resposta({}, [{ message: 'boom' }]));

    await expect(
      sincronizarCardSeguro(
        envBase,
        {
          repo: 'Canal-Margem/canal-margem',
          numero: 7,
          tipo: 'pull_request',
          status: 'In review',
        },
        'teste',
      ),
    ).resolves.toBeUndefined();
  });
});
