import { describe, expect, it, vi } from 'vitest';
import { garantirDns } from '../sandbox-worker/src/dns';

describe('DNS do sandbox', () => {
  it('não altera o resolv.conf quando github.com já resolve', async () => {
    const executar = vi.fn(async () => ({ exitCode: 0 }));

    await expect(garantirDns(executar)).resolves.toBe('ok');
    expect(executar).toHaveBeenCalledTimes(1);
    expect(executar).toHaveBeenCalledWith(['getent', 'hosts', 'github.com']);
  });

  it('força TCP quando a resolução falha', async () => {
    const executar = vi
      .fn()
      .mockResolvedValueOnce({ exitCode: 2 })
      .mockResolvedValueOnce({ exitCode: 0 });

    await expect(garantirDns(executar)).resolves.toBe('reparado');
    expect(executar).toHaveBeenCalledTimes(2);
    const comando = (executar.mock.calls[1]?.[0] ?? []).join(' ');
    expect(comando).toContain('use-vc');
    expect(comando).toContain('/etc/resolv.conf');
  });

  it('falha quando não consegue reparar', async () => {
    const executar = vi
      .fn()
      .mockResolvedValueOnce({ exitCode: 2 })
      .mockResolvedValueOnce({ exitCode: 1 });

    await expect(garantirDns(executar)).rejects.toThrow('reparo de DNS falhou');
  });
});
