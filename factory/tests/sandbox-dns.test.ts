import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('cloudflare:workers', () => ({
  DurableObject: class {
    protected readonly ctx: unknown;
    protected readonly env: unknown;
    constructor(ctx: unknown, env: unknown) {
      this.ctx = ctx;
      this.env = env;
    }
  },
  WorkerEntrypoint: class {},
}));

import { Sandbox } from '../sandbox-worker/src/index';

afterEach(() => vi.unstubAllGlobals());

describe('integração do preflight de DNS no Sandbox', () => {
  it('executa a sonda de DNS antes do git push', async () => {
    const execs: string[][] = [];
    const container = {
      running: true,
      images: { base: 'imagem' },
      start: vi.fn(),
      setInactivityTimeout: vi.fn(async () => {}),
      monitor: vi.fn(async () => {}),
      interceptOutboundHttps: vi.fn(async () => {}),
      exec: vi.fn(async (argv: string[]) => {
        execs.push(argv);
        return {
          output: async () => ({
            exitCode: 0,
            stdout: new TextEncoder().encode(''),
            stderr: new TextEncoder().encode(''),
          }),
        };
      }),
    };
    const ctx = {
      container,
      exports: { GitGateway: () => 'gateway' },
      blockConcurrencyWhile: (fn: () => unknown) => fn(),
      waitUntil: vi.fn(),
      storage: {
        put: vi.fn(async () => {}),
        delete: vi.fn(async () => {}),
        setAlarm: vi.fn(async () => {}),
        deleteAlarm: vi.fn(async () => {}),
        get: vi.fn(async () => null),
      },
    };
    const sandbox = new Sandbox(ctx as never, {} as never);

    const resultado = await sandbox.push({
      tarefa: 'job-1',
      repo: 'Canal-Margem/canal-margem',
      token: 'tok',
      branch: 'fabrica/job-1',
    });

    expect(resultado.exitCode).toBe(0);
    expect(execs[0]).toEqual(['timeout', '10', 'getent', 'hosts', 'github.com']);
    expect(execs[1]?.slice(0, 5)).toEqual(['git', '-C', '/workspace/repo', 'push', 'origin']);
  });
});
