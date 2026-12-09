import { describe, expect, it } from 'vitest';
import { gravarArtefato, lerArtefato } from '../src/artifacts';
import type { Env } from '../src/env';
import { r2Falso } from './helpers/fakes';

describe('artefatos', () => {
  it('grava uma vez e deduplica pelo conteúdo', async () => {
    const r2 = r2Falso();
    const env = { ARTIFACTS: r2.bucket } as unknown as Env;

    const primeira = await gravarArtefato(env, {
      runId: 'run-1',
      kind: 'echo',
      conteudo: '{"a":1}',
    });
    const segunda = await gravarArtefato(env, {
      runId: 'run-1',
      kind: 'echo',
      conteudo: '{"a":1}',
    });

    expect(segunda.key).toBe(primeira.key);
    expect(segunda.deduplicado).toBe(true);
    expect(r2.objetos.size).toBe(1);
    expect(await lerArtefato(env, primeira.key)).toBe('{"a":1}');
  });

  it('falha sem o binding', async () => {
    const env = {} as Env;
    await expect(gravarArtefato(env, { runId: 'r', kind: 'echo', conteudo: '{}' })).rejects.toThrow(
      'ARTIFACTS',
    );
  });
});
