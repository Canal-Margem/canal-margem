import { describe, expect, it } from 'vitest';
import { erroNoAgente, erroNoClone, erroNoPush } from '../sandbox-worker/src/validacao';

describe('validação do sandbox', () => {
  const clone = {
    tarefa: 'job-1',
    repo: 'Canal-Margem/canal-margem',
    token: 'x',
    branch: 'fabrica/job-1',
  };

  it('aceita clone válido e no limite de profundidade', () => {
    expect(erroNoClone(clone)).toBeNull();
    expect(erroNoClone({ ...clone, depth: 100 })).toBeNull();
  });

  it('rejeita destino fora de /workspace', () => {
    expect(erroNoClone({ ...clone, dir: '/etc' })).toBe('dir_invalido');
    expect(erroNoClone({ ...clone, dir: '/workspace/../etc' })).toBe('dir_invalido');
  });

  it('rejeita branch começando com hífen', () => {
    expect(erroNoClone({ ...clone, branch: '-x' })).toBe('branch_invalida');
  });

  it('aceita timeout do agente até 30 minutos e rejeita acima', () => {
    const agente = { tarefa: 'job-1', token: 'x', prompt: 'p' };
    expect(erroNoAgente({ ...agente, timeoutMs: 1_800_000 })).toBeNull();
    expect(erroNoAgente({ ...agente, timeoutMs: 1_800_001 })).toBe('timeout_invalido');
    expect(erroNoAgente({ ...agente, timeoutMs: 999 })).toBe('timeout_invalido');
  });

  it('rejeita orçamento de tokens ou custo inválido', () => {
    const agente = { tarefa: 'job-1', token: 'x', prompt: 'p' };
    expect(erroNoAgente({ ...agente, maxTokens: 1000, maxCusto: 1 })).toBeNull();
    expect(erroNoAgente({ ...agente, maxTokens: -1 })).toBe('max_tokens_invalido');
    expect(erroNoAgente({ ...agente, maxCusto: -0.1 })).toBe('max_custo_invalido');
  });

  it('rejeita push sem branch', () => {
    expect(erroNoPush({ tarefa: 'job-1', repo: 'a/b', token: 'x' })).toBe('branch_invalida');
  });
});
