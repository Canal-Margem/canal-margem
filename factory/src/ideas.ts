import type { Env } from './env';
import { auditar, log } from './observability';

export const ID_MODAL_IDEIA = 'ideia:novo';

export const MODAL_IDEIA = {
  custom_id: ID_MODAL_IDEIA,
  title: 'Nova ideia para a fábrica',
  components: [
    {
      type: 1,
      components: [
        {
          type: 4,
          custom_id: 'ideia:resumo',
          label: 'Resumo',
          style: 1,
          min_length: 10,
          max_length: 200,
          placeholder: 'Em uma frase, o que você quer?',
          required: true,
        },
      ],
    },
    {
      type: 1,
      components: [
        {
          type: 4,
          custom_id: 'ideia:links',
          label: 'Links e referências',
          style: 2,
          max_length: 1000,
          placeholder: 'URLs, vídeos, documentos',
          required: false,
        },
      ],
    },
    {
      type: 1,
      components: [
        {
          type: 4,
          custom_id: 'ideia:intencao',
          label: 'O que deve existir no fim?',
          style: 2,
          max_length: 1000,
          placeholder: 'Resultado esperado, público, urgência',
          required: false,
        },
      ],
    },
  ],
};

export interface IdeiaRecebida {
  discordUser: string;
  resumo: string;
  links: string | null;
  intencao: string | null;
}

interface ComponenteModal {
  custom_id?: string;
  value?: string;
}

interface LinhaModal {
  components?: ComponenteModal[];
}

/**
 * Lê o envio do modal. O conteúdo é dado do usuário: é gravado como texto,
 * nunca interpretado como instrução.
 */
export function lerModalIdeia(dados: unknown): IdeiaRecebida | null {
  if (typeof dados !== 'object' || dados === null) return null;
  const registro = dados as Record<string, unknown>;
  if (registro.custom_id !== ID_MODAL_IDEIA) return null;

  const valores = new Map<string, string>();
  const linhas = Array.isArray(registro.components) ? (registro.components as LinhaModal[]) : [];
  for (const linha of linhas) {
    for (const componente of linha.components ?? []) {
      if (componente.custom_id && typeof componente.value === 'string') {
        valores.set(componente.custom_id, componente.value);
      }
    }
  }

  const resumo = valores.get('ideia:resumo')?.trim() ?? '';
  if (resumo.length < 10) return null;

  return {
    discordUser: '',
    resumo,
    links: valores.get('ideia:links')?.trim() || null,
    intencao: valores.get('ideia:intencao')?.trim() || null,
  };
}

export async function registrarIdeia(env: Env, ideia: IdeiaRecebida): Promise<number | null> {
  const resultado = await env.DB.prepare(
    `INSERT INTO ideas (discord_user, resumo, links, intencao, state, created_at)
     VALUES (?, ?, ?, ?, 'recebida', ?)`,
  )
    .bind(ideia.discordUser, ideia.resumo, ideia.links, ideia.intencao, new Date().toISOString())
    .run();

  const id = resultado.meta.last_row_id ?? null;
  await auditar(env, {
    actor: ideia.discordUser || 'discord',
    action: 'idea.registrada',
    target: id === null ? null : String(id),
    detail: ideia.resumo,
  });
  log({ event: 'idea.registrada', id, user: ideia.discordUser });
  return id;
}
