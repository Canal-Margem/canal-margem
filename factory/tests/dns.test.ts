import { describe, expect, it, vi } from 'vitest';
import { garantirDns } from '../sandbox-worker/src/dns';

describe('DNS do sandbox', () => {
  it('não altera o resolv.conf quando github.com já resolve', async () => {
    const executar = vi.fn(async () => ({ exitCode: 0 }));

    await expect(garantirDns(executar)).resolves.toBe('ok');
    expect(executar).toHaveBeenCalledTimes(1);
    expect(executar).toHaveBeenCalledWith(['getent', 'hosts', 'github.com']);
  });

  it('força TCP e confirma a resolução quando ela falha', async () => {
    const executar = vi
      .fn()
      .mockResolvedValueOnce({ exitCode: 2 })
      .mockResolvedValueOnce({ exitCode: 0 })
      .mockResolvedValueOnce({ exitCode: 0 });

    await expect(garantirDns(executar)).resolves.toBe('reparado');
    expect(executar).toHaveBeenCalledTimes(3);

    const comando = (executar.mock.calls[1]?.[0] ?? []).join(' ');
    expect(comando).toContain('use-vc');
    expect(comando).toContain('/etc/resolv.conf');
    // Idempotência: não duplica a opção se ela já estiver no arquivo.
    expect(comando).toContain('grep -q use-vc');
  });

  it('falha quando o reparo não pode ser escrito', async () => {
    const executar = vi
      .fn()
      .mockResolvedValueOnce({ exitCode: 2 })
      .mockResolvedValueOnce({ exitCode: 1 });

    await expect(garantirDns(executar)).rejects.toThrow('reparo de DNS falhou');
  });

  it('falha quando a resolução continua quebrada depois do reparo', async () => {
    const executar = vi
      .fn()
      .mockResolvedValueOnce({ exitCode: 2 })
      .mockResolvedValueOnce({ exitCode: 0 })
      .mockResolvedValueOnce({ exitCode: 2 });

    await expect(garantirDns(executar)).rejects.toThrow('continua sem resolver');
  });
});
