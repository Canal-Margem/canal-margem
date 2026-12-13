import type { Env } from '../../src/env';

export interface ChamadaBanco {
  sql: string;
  args: unknown[];
}

export interface OpcoesBanco {
  changes?: number;
  resultados?: unknown[];
  primeiro?: unknown;
  controles?: Map<string, string>;
}

export function bancoFalso(opcoes: OpcoesBanco = {}) {
  const chamadas: ChamadaBanco[] = [];
  const controles = opcoes.controles ?? new Map<string, string>();

  const banco = {
    prepare(sql: string) {
      let args: unknown[] = [];
      const stmt = {
        bind(...valores: unknown[]) {
          args = valores;
          return stmt;
        },
        async run() {
          chamadas.push({ sql, args });
          return { success: true, meta: { changes: opcoes.changes ?? 1 }, results: [] };
        },
        async all() {
          chamadas.push({ sql, args });
          return { success: true, meta: {}, results: opcoes.resultados ?? [] };
        },
        async first() {
          chamadas.push({ sql, args });
          if (sql.includes('FROM controls')) {
            const valor = controles.get(String(args[0]));
            return valor === undefined ? null : { value: valor };
          }
          return opcoes.primeiro ?? null;
        },
      };
      return stmt;
    },
  };

  return { banco: banco as unknown as D1Database, chamadas, controles };
}

export function r2Falso() {
  const objetos = new Map<string, { conteudo: string; size: number }>();

  const bucket = {
    async head(key: string) {
      const objeto = objetos.get(key);
      return objeto ? { key, size: objeto.size } : null;
    },
    async put(key: string, valor: string) {
      objetos.set(key, { conteudo: valor, size: new TextEncoder().encode(valor).byteLength });
      return { key };
    },
    async get(key: string) {
      const objeto = objetos.get(key);
      return objeto
        ? {
            async text() {
              return objeto.conteudo;
            },
          }
        : null;
    },
  };

  return { bucket: bucket as unknown as R2Bucket, objetos };
}

export function estadoDoFalso() {
  const mapa = new Map<string, unknown>();
  let alarme: number | null = null;

  const storage = {
    async get<T>(chave: string): Promise<T | undefined> {
      return mapa.get(chave) as T | undefined;
    },
    async put<T>(chave: string, valor: T): Promise<void> {
      mapa.set(chave, valor);
    },
    async delete(chave: string): Promise<boolean> {
      return mapa.delete(chave);
    },
    async setAlarm(quando: number | Date): Promise<void> {
      alarme = typeof quando === 'number' ? quando : quando.getTime();
    },
    async deleteAlarm(): Promise<void> {
      alarme = null;
    },
    async getAlarm(): Promise<number | null> {
      return alarme;
    },
  };

  return {
    state: { storage } as unknown as DurableObjectState,
    storage,
    mapa,
    alarme: () => alarme,
  };
}

export function namespaceFalso(agente?: { fetch(request: Request): Promise<Response> }) {
  const chamadas: string[] = [];
  const urls: string[] = [];

  const namespace = {
    idFromName(name: string) {
      return { name };
    },
    get(id: { name: string }) {
      chamadas.push(id.name);
      return {
        async fetch(url: string, init?: RequestInit) {
          urls.push(url);
          if (!agente) {
            return new Response(JSON.stringify({ ok: true }), {
              headers: { 'content-type': 'application/json' },
            });
          }
          return agente.fetch(new Request(url, init));
        },
      };
    },
  } as unknown as DurableObjectNamespace;

  return { namespace, chamadas, urls };
}

export function ambienteFalso(extra: Partial<Env> = {}): Env {
  return { ...extra } as Env;
}
