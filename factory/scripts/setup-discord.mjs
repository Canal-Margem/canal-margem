#!/usr/bin/env node
/**
 * Configura a estrutura do servidor Discord da fábrica de forma idempotente.
 *
 * Cria cargos, categorias, canais, permissões e comandos de barra. Rodar de novo
 * atualiza o que já existe em vez de duplicar.
 *
 * Uso:
 *   DISCORD_BOT_TOKEN=... DISCORD_GUILD_ID=... node factory/scripts/setup-discord.mjs
 *
 * O token precisa ser de um app com o escopo `bot` e `applications.commands` já
 * convidado ao servidor. Nada é impresso além do resumo; o token nunca vai para
 * a saída.
 */

const API = 'https://discord.com/api/v10';
const TOKEN = process.env.DISCORD_BOT_TOKEN?.trim();
const GUILD_ID = process.env.DISCORD_GUILD_ID?.trim();
const DRY_RUN = process.env.DRY_RUN === '1';

if (!TOKEN || !GUILD_ID) {
  console.error('Defina DISCORD_BOT_TOKEN e DISCORD_GUILD_ID.');
  process.exit(1);
}

// Índice dos bits de permissão que este script usa.
const P = {
  KICK_MEMBERS: 1,
  ADMINISTRATOR: 3,
  MANAGE_CHANNELS: 4,
  MANAGE_GUILD: 5,
  ADD_REACTIONS: 6,
  VIEW_CHANNEL: 10,
  SEND_MESSAGES: 11,
  MANAGE_MESSAGES: 13,
  EMBED_LINKS: 14,
  ATTACH_FILES: 15,
  READ_MESSAGE_HISTORY: 16,
  MENTION_EVERYONE: 17,
  MANAGE_ROLES: 28,
  MANAGE_WEBHOOKS: 29,
  USE_APPLICATION_COMMANDS: 31,
  MANAGE_THREADS: 34,
  CREATE_PUBLIC_THREADS: 35,
  CREATE_PRIVATE_THREADS: 36,
  SEND_MESSAGES_IN_THREADS: 38,
  MODERATE_MEMBERS: 40,
};

function bit(...nomes) {
  return nomes.reduce((acc, nome) => acc | (1n << BigInt(P[nome])), 0n).toString();
}

const ESTILO = {
  admin: 0xe74c3c,
  mantenedor: 0x3498db,
  editor: 0x2ecc71,
  agente: 0x9b59b6,
  leitor: 0x95a5a6,
};

const CARGOS = [
  {
    name: 'Admin',
    color: ESTILO.admin,
    hoist: true,
    mentionable: true,
    permissions: bit('ADMINISTRATOR'),
  },
  {
    name: 'Mantenedor',
    color: ESTILO.mantenedor,
    hoist: true,
    mentionable: true,
    permissions: bit(
      'MANAGE_GUILD',
      'MANAGE_ROLES',
      'MANAGE_CHANNELS',
      'MANAGE_MESSAGES',
      'MANAGE_WEBHOOKS',
      'MANAGE_THREADS',
      'KICK_MEMBERS',
      'MODERATE_MEMBERS',
      'MENTION_EVERYONE',
      'VIEW_CHANNEL',
      'SEND_MESSAGES',
      'READ_MESSAGE_HISTORY',
      'CREATE_PUBLIC_THREADS',
      'CREATE_PRIVATE_THREADS',
      'EMBED_LINKS',
      'ATTACH_FILES',
      'ADD_REACTIONS',
      'USE_APPLICATION_COMMANDS',
      'SEND_MESSAGES_IN_THREADS',
    ),
  },
  {
    name: 'Editor',
    color: ESTILO.editor,
    hoist: true,
    mentionable: true,
    permissions: bit(
      'VIEW_CHANNEL',
      'SEND_MESSAGES',
      'EMBED_LINKS',
      'ATTACH_FILES',
      'ADD_REACTIONS',
      'READ_MESSAGE_HISTORY',
      'CREATE_PUBLIC_THREADS',
      'USE_APPLICATION_COMMANDS',
      'SEND_MESSAGES_IN_THREADS',
    ),
  },
  {
    name: 'Agente',
    color: ESTILO.agente,
    hoist: true,
    mentionable: true,
    permissions: bit(
      'VIEW_CHANNEL',
      'SEND_MESSAGES',
      'EMBED_LINKS',
      'ATTACH_FILES',
      'ADD_REACTIONS',
      'READ_MESSAGE_HISTORY',
      'CREATE_PUBLIC_THREADS',
      'USE_APPLICATION_COMMANDS',
      'SEND_MESSAGES_IN_THREADS',
    ),
  },
  {
    name: 'Leitor',
    color: ESTILO.leitor,
    hoist: false,
    mentionable: false,
    permissions: bit('VIEW_CHANNEL', 'READ_MESSAGE_HISTORY', 'ADD_REACTIONS'),
  },
];

// deny padrão de quem só acompanha a fábrica.
const SO_LEITURA = {
  allow: ['VIEW_CHANNEL', 'READ_MESSAGE_HISTORY'],
  deny: ['SEND_MESSAGES', 'SEND_MESSAGES_IN_THREADS', 'CREATE_PUBLIC_THREADS'],
};

const ESTRUTURA = [
  {
    categoria: 'Informações',
    canais: [
      {
        name: 'regras',
        topic: 'Regras de convivência e de uso da fábrica. Leia antes de interagir.',
        everyone: {
          allow: ['VIEW_CHANNEL', 'READ_MESSAGE_HISTORY'],
          deny: ['SEND_MESSAGES', 'SEND_MESSAGES_IN_THREADS', 'CREATE_PUBLIC_THREADS'],
        },
        roles: {
          Admin: { allow: ['SEND_MESSAGES', 'ADD_REACTIONS'] },
          Mantenedor: { allow: ['SEND_MESSAGES', 'ADD_REACTIONS'] },
        },
      },
      {
        name: 'geral',
        topic: 'Conversa geral do Canal Margem.',
      },
    ],
  },
  {
    categoria: 'Fábrica',
    canais: [
      {
        name: 'painel',
        topic: 'Visão geral: fila, estado dos jobs e último deploy.',
        everyone: SO_LEITURA,
        roles: {
          Agente: { allow: ['SEND_MESSAGES', 'EMBED_LINKS'] },
          Mantenedor: { allow: ['SEND_MESSAGES', 'EMBED_LINKS'] },
          Admin: { allow: ['SEND_MESSAGES', 'EMBED_LINKS'] },
        },
      },
      {
        name: 'feed',
        topic: 'Fluxo de eventos da fábrica: PRs, revisões e merges.',
        everyone: SO_LEITURA,
        roles: {
          Agente: { allow: ['SEND_MESSAGES', 'EMBED_LINKS'] },
          Mantenedor: { allow: ['SEND_MESSAGES', 'EMBED_LINKS'] },
          Admin: { allow: ['SEND_MESSAGES', 'EMBED_LINKS'] },
        },
      },
      {
        name: 'alertas',
        topic: 'Falhas, bloqueios e jobs que precisam de atenção.',
        everyone: SO_LEITURA,
        roles: {
          Agente: { allow: ['SEND_MESSAGES', 'EMBED_LINKS'] },
          Mantenedor: { allow: ['SEND_MESSAGES', 'EMBED_LINKS'] },
          Admin: { allow: ['SEND_MESSAGES', 'EMBED_LINKS'] },
        },
      },
      {
        name: 'custo',
        topic: 'Consumo da cota do OpenCode Go e custos da infraestrutura.',
        everyone: SO_LEITURA,
        roles: {
          Agente: { allow: ['SEND_MESSAGES', 'EMBED_LINKS'] },
          Mantenedor: { allow: ['SEND_MESSAGES', 'EMBED_LINKS'] },
          Admin: { allow: ['SEND_MESSAGES', 'EMBED_LINKS'] },
        },
      },
      {
        name: 'aprovacoes',
        topic: 'Aprovações humanas de merge e de publicação.',
        everyone: { deny: ['VIEW_CHANNEL'] },
        roles: {
          Mantenedor: { allow: ['VIEW_CHANNEL', 'SEND_MESSAGES', 'EMBED_LINKS'] },
          Admin: { allow: ['VIEW_CHANNEL', 'SEND_MESSAGES', 'EMBED_LINKS'] },
          Agente: { allow: ['VIEW_CHANNEL', 'SEND_MESSAGES', 'EMBED_LINKS'] },
          Editor: { allow: ['VIEW_CHANNEL', 'READ_MESSAGE_HISTORY'] },
        },
      },
    ],
  },
  {
    categoria: 'Trabalho',
    canais: [
      {
        name: 'backlog',
        topic: 'Issues, cards e prioridades do projeto.',
        everyone: SO_LEITURA,
        roles: {
          Editor: { allow: ['SEND_MESSAGES', 'EMBED_LINKS', 'ATTACH_FILES'] },
          Agente: { allow: ['SEND_MESSAGES', 'EMBED_LINKS', 'ATTACH_FILES'] },
          Mantenedor: { allow: ['SEND_MESSAGES', 'EMBED_LINKS', 'ATTACH_FILES'] },
          Admin: { allow: ['SEND_MESSAGES', 'EMBED_LINKS', 'ATTACH_FILES'] },
        },
      },
      {
        name: 'editorial',
        topic: 'Pauta, revisão e publicação de conteúdo.',
        everyone: SO_LEITURA,
        roles: {
          Editor: { allow: ['SEND_MESSAGES', 'EMBED_LINKS', 'ATTACH_FILES'] },
          Agente: { allow: ['SEND_MESSAGES', 'EMBED_LINKS', 'ATTACH_FILES'] },
          Mantenedor: { allow: ['SEND_MESSAGES', 'EMBED_LINKS', 'ATTACH_FILES'] },
          Admin: { allow: ['SEND_MESSAGES', 'EMBED_LINKS', 'ATTACH_FILES'] },
        },
      },
      {
        name: 'pedidos',
        topic: 'Pedidos da comunidade e sugestões de melhoria.',
        everyone: {
          allow: [
            'VIEW_CHANNEL',
            'READ_MESSAGE_HISTORY',
            'SEND_MESSAGES',
            'ADD_REACTIONS',
            'CREATE_PUBLIC_THREADS',
          ],
        },
      },
    ],
  },
];

const COMANDOS = [
  {
    name: 'status',
    description: 'Mostra a fila, as pausas e a cota da fábrica.',
    type: 1,
  },
  {
    name: 'fila',
    description: 'Lista o estado atual dos jobs da fábrica.',
    type: 1,
  },
  {
    name: 'ideia',
    description: 'Registra uma ideia para a fábrica.',
    type: 1,
  },
];

async function esperar(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function api(caminho, opcoes = {}) {
  for (let tentativa = 0; tentativa < 5; tentativa += 1) {
    const resposta = await fetch(`${API}${caminho}`, {
      ...opcoes,
      headers: {
        authorization: `Bot ${TOKEN}`,
        'content-type': 'application/json',
        'user-agent': 'DiscordBot (canal-margem, 0.1.0)',
        ...(opcoes.headers ?? {}),
      },
    });

    if (resposta.status === 429) {
      const dados = await resposta.json().catch(() => ({}));
      await esperar(Math.ceil((dados.retry_after ?? 2) * 1000));
      continue;
    }

    if (!resposta.ok) {
      const corpo = await resposta.text().catch(() => '');
      throw new Error(`${opcoes.method ?? 'GET'} ${caminho} falhou (${resposta.status}): ${corpo}`);
    }

    if (resposta.status === 204) return null;
    return resposta.json();
  }
  throw new Error(`${caminho} continuou limitado por taxa após 5 tentativas.`);
}

function overwritesDe(guildId, idsPorCargo, spec) {
  const lista = [];
  const todos = spec.everyone ?? {};
  if (todos.allow?.length || todos.deny?.length) {
    lista.push({
      id: guildId,
      type: 0,
      allow: bit(...(todos.allow ?? [])),
      deny: bit(...(todos.deny ?? [])),
    });
  }
  for (const [nome, permissoes] of Object.entries(spec.roles ?? {})) {
    const id = idsPorCargo[nome];
    if (!id) continue;
    lista.push({
      id,
      type: 0,
      allow: bit(...(permissoes.allow ?? [])),
      deny: bit(...(permissoes.deny ?? [])),
    });
  }
  return lista;
}

async function garantirCargos() {
  const existentes = await api(`/guilds/${GUILD_ID}/roles`);
  const porNome = new Map(existentes.map((cargo) => [cargo.name, cargo]));
  const ids = {};

  for (const cargo of CARGOS) {
    const atual = porNome.get(cargo.name);
    if (atual) {
      if (!DRY_RUN) {
        await api(`/guilds/${GUILD_ID}/roles/${atual.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            color: cargo.color,
            hoist: cargo.hoist,
            mentionable: cargo.mentionable,
            permissions: cargo.permissions,
          }),
        });
      }
      ids[cargo.name] = atual.id;
      console.log(`cargo mantido: ${cargo.name}`);
    } else if (DRY_RUN) {
      ids[cargo.name] = `dry-${cargo.name}`;
      console.log(`cargo criaria: ${cargo.name}`);
    } else {
      const criado = await api(`/guilds/${GUILD_ID}/roles`, {
        method: 'POST',
        body: JSON.stringify(cargo),
      });
      ids[cargo.name] = criado.id;
      console.log(`cargo criado: ${cargo.name}`);
    }
  }

  return ids;
}

async function garantirCanais(idsPorCargo) {
  const existentes = await api(`/guilds/${GUILD_ID}/channels`);
  const porNome = new Map(existentes.map((canal) => [canal.name, canal]));

  for (const bloco of ESTRUTURA) {
    let categoriaId = porNome.get(bloco.categoria)?.id;

    if (!categoriaId) {
      if (DRY_RUN) {
        categoriaId = `dry-${bloco.categoria}`;
        console.log(`categoria criaria: ${bloco.categoria}`);
      } else {
        const criada = await api(`/guilds/${GUILD_ID}/channels`, {
          method: 'POST',
          body: JSON.stringify({ name: bloco.categoria, type: 4, position: 0 }),
        });
        categoriaId = criada.id;
        console.log(`categoria criada: ${bloco.categoria}`);
      }
    }

    for (const canal of bloco.canais) {
      const corpo = {
        name: canal.name,
        type: 0,
        parent_id: categoriaId,
        topic: canal.topic,
        permission_overwrites: overwritesDe(GUILD_ID, idsPorCargo, canal),
      };

      const atual = porNome.get(canal.name);
      if (atual) {
        if (!DRY_RUN) {
          await api(`/channels/${atual.id}`, {
            method: 'PATCH',
            body: JSON.stringify(corpo),
          });
        }
        console.log(`canal mantido: #${canal.name}`);
      } else if (DRY_RUN) {
        console.log(`canal criaria: #${canal.name}`);
      } else {
        await api(`/guilds/${GUILD_ID}/channels`, {
          method: 'POST',
          body: JSON.stringify(corpo),
        });
        console.log(`canal criado: #${canal.name}`);
      }
    }
  }
}

async function garantirComandos() {
  const aplicacao = await api('/applications/@me');
  if (DRY_RUN) {
    console.log(`comandos registraria: ${COMANDOS.map((c) => `/${c.name}`).join(', ')}`);
    return;
  }
  await api(`/applications/${aplicacao.id}/commands`, {
    method: 'PUT',
    body: JSON.stringify(COMANDOS),
  });
  console.log(`comandos registrados: ${COMANDOS.map((c) => `/${c.name}`).join(', ')}`);
}

async function principal() {
  const guilda = await api(`/guilds/${GUILD_ID}`);
  console.log(`servidor: ${guilda.name} (${GUILD_ID})${DRY_RUN ? ' [simulação]' : ''}`);

  const idsPorCargo = await garantirCargos();
  await garantirCanais(idsPorCargo);
  await garantirComandos();

  console.log('\nresumo de IDs');
  for (const [nome, id] of Object.entries(idsPorCargo)) {
    console.log(`  cargo ${nome}: ${id}`);
  }
}

principal().catch((erro) => {
  console.error(erro.message);
  process.exit(1);
});
