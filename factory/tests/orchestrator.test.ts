import { afterEach, describe, expect, it, vi } from 'vitest';
import { JobAgent } from '../src/agent';
import type { Env } from '../src/env';
import { despacharTarefa, idDaTarefa } from '../src/orchestrator';
import { bancoFalso, estadoDoFalso, namespaceFalso, r2Falso } from './helpers/fakes';

afterEach(() => vi.unstubAllGlobals());

function montar(controles?: Map<string, string>) {
  const banco = bancoFalso({ controles });
  const r2 = r2Falso();
  const estado = estadoDoFalso();
  const envBase = { DB: banco.banco, ARTIFACTS: r2.bucket } as unknown as Env;
  const agente = new JobAgent(estado.state, envBase);
  const jobs = namespaceFalso(agente);
  const env = { ...envBase, JOBS: jobs.namespace } as Env;

  return { env, banco, r2, jobs, estado };
}

describe('orquestrador', () => {
  it('usa a issue e o estágio no id quando a tarefa vem de uma issue', () => {
    expect(idDaTarefa({ repo: 'a/b', pullRequest: 0, issue: 5, sha: 'x' })).toBe(
      'a/b#issue-5-implement@x',
    );
    expect(idDaTarefa({ repo: 'a/b', pullRequest: 0, issue: 5, stage: 'plan', sha: 'x' })).toBe(
      'a/b#issue-5-plan@x',
    );
    expect(idDaTarefa({ repo: 'a/b', pullRequest: 7, sha: 'x' })).toBe('a/b#7@x');
  });

  it('leva o evento sintético até o DO, R2 e D1', async () => {
    const { env, banco, r2, jobs } = montar();

    const resultado = await despacharTarefa(env, {
      repo: 'Canal-Margem/canal-margem',
      pullRequest: 7,
      sha: 'deadbeef',
    });

    expect(resultado.aceito).toBe(true);
    expect(jobs.chamadas).toHaveLength(1);
    expect(jobs.chamadas[0]).toContain('Canal-Margem/canal-margem#7@deadbeef');
    expect(r2.objetos.size).toBe(1);
    expect(banco.chamadas.some((chamada) => chamada.args.includes('task.executada'))).toBe(true);
  });

  it('despacha de forma durável quando pedido', async () => {
    const { env, jobs } = montar();

    const resultado = await despacharTarefa(
      env,
      { repo: 'Canal-Margem/canal-margem', pullRequest: 5, sha: 'abc' },
      { duravel: true },
    );

    expect(resultado.aceito).toBe(true);
    expect(jobs.urls[0]).toContain('/enqueue');
  });

  it('não inicia tarefa com o kill switch ligado', async () => {
    const { env, banco, jobs } = montar(new Map([['kill_switch', 'on']]));

    const resultado = await despacharTarefa(env, {
      repo: 'Canal-Margem/canal-margem',
      pullRequest: 1,
      sha: 'abc',
    });

    expect(resultado.aceito).toBe(false);
    expect(resultado.motivo).toBe('kill_switch');
    expect(jobs.chamadas).toHaveLength(0);
    expect(banco.chamadas.some((chamada) => chamada.args.includes('task.retida'))).toBe(true);
  });
});
