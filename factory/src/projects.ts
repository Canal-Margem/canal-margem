import type { Env } from './env';
import { tokenGithub } from './github-auth';
import { log } from './observability';

/**
 * Integração com o GitHub Projects V2 pela API GraphQL.
 *
 * O projeto é a camada de coordenação: issues e PRs continuam a fonte da
 * verdade. O card é adicionado uma vez e o campo Status é atualizado conforme
 * o ciclo. Ver docs/05-plano-fabrica-autonoma.md, B.4 e D.5.
 */

const API_GRAPHQL = 'https://api.github.com/graphql';
const VALIDADE_CACHE_MS = 10 * 60 * 1000;
const MAX_PAGINAS = 10;

export const STATUS_PROJETO = {
  backlog: 'Backlog',
  pronto: 'Ready',
  emProgresso: 'In progress',
  emRevisao: 'In review',
  bloqueado: 'Blocked',
  concluido: 'Done',
} as const;

export type NomeStatus = (typeof STATUS_PROJETO)[keyof typeof STATUS_PROJETO];

interface OpcaoCampo {
  id: string;
  name: string;
}

interface Projeto {
  id: string;
  titulo: string;
  campoStatus: { id: string; nome: string; opcoes: OpcaoCampo[] };
}

interface CacheProjeto {
  expiraEm: number;
  projeto: Projeto;
}

// Um projeto por chave: dois repositórios com boards diferentes não se misturam.
const cache = new Map<string, CacheProjeto>();

/** Só para testes: limpa o cache de metadados dos projetos. */
export function limparCacheProjetos(): void {
  cache.clear();
}

/**
 * Projeto do GitHub Projects para um repositório.
 *
 * `GITHUB_PROJECTS` (JSON `{"owner/repo": {"owner": "...", "number": 1}}`)
 * permite um board por repositório; sem entrada, vale o par global
 * `GITHUB_PROJECT_OWNER`/`GITHUB_PROJECT_NUMBER`.
 */
export function configuracaoProjeto(
  env: Env,
  repo?: string,
): { owner: string; numero: number } | null {
  if (repo && env.GITHUB_PROJECTS) {
    try {
      const mapa = JSON.parse(env.GITHUB_PROJECTS) as Record<
        string,
        { owner?: string; number?: number }
      >;
      const config = mapa[repo];
      if (config?.owner && Number.isInteger(config.number) && (config.number ?? 0) > 0) {
        return { owner: config.owner, numero: config.number as number };
      }
    } catch {
      // JSON inválido: cai na configuração global.
    }
  }

  const owner = env.GITHUB_PROJECT_OWNER;
  const numero = Number(env.GITHUB_PROJECT_NUMBER ?? '');
  if (!owner || !Number.isInteger(numero) || numero <= 0) return null;
  return { owner, numero };
}

async function graphql<T>(
  env: Env,
  consulta: string,
  variaveis: Record<string, unknown>,
): Promise<T> {
  const token = await tokenGithub(env);
  if (!token) throw new Error('sem token do GitHub');

  const resposta = await fetch(API_GRAPHQL, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
      'user-agent': 'canal-margem-fabrica',
    },
    body: JSON.stringify({ query: consulta, variables: variaveis }),
  });
  if (!resposta.ok) throw new Error(`graphql respondeu ${resposta.status}`);

  const dados = (await resposta.json()) as {
    data?: T;
    errors?: Array<{ message?: string }>;
  };
  if (dados.errors?.length) {
    throw new Error(`graphql: ${dados.errors.map((erro) => erro.message ?? 'erro').join('; ')}`);
  }
  if (!dados.data) throw new Error('graphql: resposta sem data');
  return dados.data;
}

const CONSULTA_PROJETO = `query Projeto($owner: String!, $numero: Int!) {
  organization(login: $owner) {
    projectV2(number: $numero) {
      id
      title
      fields(first: 50) {
        nodes {
          ... on ProjectV2SingleSelectField { id name options { id name } }
        }
      }
    }
  }
}`;

interface RespostaProjeto {
  organization?: {
    projectV2?: {
      id: string;
      title: string;
      fields: {
        nodes: Array<{ id?: string; name?: string; options?: OpcaoCampo[] }>;
      };
    };
  };
}

export async function obterProjeto(env: Env, repo?: string): Promise<Projeto> {
  const config = configuracaoProjeto(env, repo);
  if (!config) {
    throw new Error(
      'Projects não configurado: defina GITHUB_PROJECT_OWNER e GITHUB_PROJECT_NUMBER',
    );
  }

  const chave = `${config.owner}#${config.numero}`;
  const guardado = cache.get(chave);
  if (guardado && guardado.expiraEm > Date.now()) return guardado.projeto;

  const dados = await graphql<RespostaProjeto>(env, CONSULTA_PROJETO, {
    owner: config.owner,
    numero: config.numero,
  });
  const projeto = dados.organization?.projectV2;
  if (!projeto) throw new Error(`projeto ${chave} não encontrado`);

  const campo = projeto.fields.nodes.find(
    (item) => item.name === 'Status' && Array.isArray(item.options) && item.id,
  );
  if (!campo?.id || !campo.options) {
    throw new Error('campo Status não encontrado no projeto');
  }

  const resultado: Projeto = {
    id: projeto.id,
    titulo: projeto.title,
    campoStatus: { id: campo.id, nome: campo.name ?? 'Status', opcoes: campo.options },
  };
  cache.set(chave, { expiraEm: Date.now() + VALIDADE_CACHE_MS, projeto: resultado });
  return resultado;
}

const CONSULTA_ITENS = `query Itens($projeto: ID!, $cursor: String) {
  node(id: $projeto) {
    ... on ProjectV2 {
      items(first: 100, after: $cursor) {
        nodes { id content { ... on Issue { id } ... on PullRequest { id } } }
        pageInfo { hasNextPage endCursor }
      }
    }
  }
}`;

interface RespostaItens {
  node?: {
    items?: {
      nodes: Array<{ id: string; content?: { id?: string } | null }>;
      pageInfo?: { hasNextPage?: boolean; endCursor?: string | null };
    };
  };
}

export async function encontrarItem(
  env: Env,
  projeto: Projeto,
  conteudoId: string,
): Promise<string | null> {
  let cursor: string | null = null;

  for (let pagina = 0; pagina < MAX_PAGINAS; pagina += 1) {
    const dados: RespostaItens = await graphql<RespostaItens>(env, CONSULTA_ITENS, {
      projeto: projeto.id,
      cursor,
    });
    const itens = dados.node?.items;
    const achado = (itens?.nodes ?? []).find((item) => item.content?.id === conteudoId);
    if (achado) return achado.id;
    if (!itens?.pageInfo?.hasNextPage) return null;
    cursor = itens.pageInfo.endCursor ?? null;
    if (!cursor) return null;
  }

  return null;
}

const MUTACAO_ADICIONAR = `mutation Adicionar($projeto: ID!, $conteudo: ID!) {
  addProjectV2ItemById(input: { projectId: $projeto, contentId: $conteudo }) {
    item { id }
  }
}`;

async function adicionarItem(
  env: Env,
  projeto: Projeto,
  conteudoId: string,
): Promise<string | null> {
  const dados = await graphql<{ addProjectV2ItemById?: { item?: { id?: string } } }>(
    env,
    MUTACAO_ADICIONAR,
    { projeto: projeto.id, conteudo: conteudoId },
  );
  return dados.addProjectV2ItemById?.item?.id ?? null;
}

const MUTACAO_STATUS = `mutation Status($projeto: ID!, $item: ID!, $campo: ID!, $opcao: String!) {
  updateProjectV2ItemFieldValue(input: {
    projectId: $projeto
    itemId: $item
    fieldId: $campo
    value: { singleSelectOptionId: $opcao }
  }) {
    projectV2Item { id }
  }
}`;

export async function definirStatus(
  env: Env,
  projeto: Projeto,
  itemId: string,
  status: NomeStatus,
): Promise<void> {
  const opcao = projeto.campoStatus.opcoes.find((item) => item.name === status);
  if (!opcao) {
    const disponiveis = projeto.campoStatus.opcoes.map((item) => item.name).join(', ');
    throw new Error(`status "${status}" não existe no projeto; opções: ${disponiveis}`);
  }

  await graphql(env, MUTACAO_STATUS, {
    projeto: projeto.id,
    item: itemId,
    campo: projeto.campoStatus.id,
    opcao: opcao.id,
  });
}

const CONSULTA_PR = `query PR($owner: String!, $repo: String!, $numero: Int!) {
  repository(owner: $owner, name: $repo) { pullRequest(number: $numero) { id } }
}`;

const CONSULTA_ISSUE = `query Issue($owner: String!, $repo: String!, $numero: Int!) {
  repository(owner: $owner, name: $repo) { issue(number: $numero) { id } }
}`;

interface RespostaConteudo {
  repository?: { pullRequest?: { id?: string }; issue?: { id?: string } };
}

export interface SincronizacaoCard {
  repo: string;
  numero: number;
  tipo: 'pull_request' | 'issue';
  status: NomeStatus;
}

export async function sincronizarCard(
  env: Env,
  entrada: SincronizacaoCard,
): Promise<{ itemId: string; status: NomeStatus } | null> {
  if (!configuracaoProjeto(env, entrada.repo)) return null;

  const [owner, repo] = entrada.repo.split('/');
  if (!owner || !repo) throw new Error(`repositório inválido: ${entrada.repo}`);

  const projeto = await obterProjeto(env, entrada.repo);
  const conteudo = await graphql<RespostaConteudo>(
    env,
    entrada.tipo === 'pull_request' ? CONSULTA_PR : CONSULTA_ISSUE,
    { owner, repo, numero: entrada.numero },
  );
  const conteudoId =
    entrada.tipo === 'pull_request'
      ? conteudo.repository?.pullRequest?.id
      : conteudo.repository?.issue?.id;
  if (!conteudoId) {
    throw new Error(`${entrada.tipo} ${entrada.repo}#${entrada.numero} não encontrado`);
  }

  const itemId =
    (await encontrarItem(env, projeto, conteudoId)) ??
    (await adicionarItem(env, projeto, conteudoId));
  if (!itemId) throw new Error('não foi possível adicionar o card ao projeto');

  await definirStatus(env, projeto, itemId, entrada.status);
  return { itemId, status: entrada.status };
}

/** Versão para dentro do webhook: falha de Projects não derruba a entrega. */
export async function sincronizarCardSeguro(
  env: Env,
  entrada: SincronizacaoCard,
  origem: string,
): Promise<void> {
  try {
    await sincronizarCard(env, entrada);
  } catch (erro) {
    log({
      event: 'projects.falhou',
      level: 'warn',
      origem,
      card: `${entrada.repo}#${entrada.numero}`,
      erro: erro instanceof Error ? erro.message : String(erro),
    });
  }
}
