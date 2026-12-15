import { describe, expect, it, vi } from 'vitest';
import { comandoNameserver, garantirDns } from '../sandbox-worker/src/dns';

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

  it('falha quando o TCP não resolve e não há fallback', async () => {
    const executar = vi
      .fn()
      .mockResolvedValueOnce({ exitCode: 2 })
      .mockResolvedValueOnce({ exitCode: 0 })
      .mockResolvedValueOnce({ exitCode: 2 });

    await expect(garantirDns(executar)).rejects.toThrow('continua sem resolver');
  });

  it('usa o nameserver de fallback e confirma a resolução', async () => {
    const executar = vi
      .fn()
      .mockResolvedValueOnce({ exitCode: 2 })
      .mockResolvedValueOnce({ exitCode: 1 })
      .mockResolvedValueOnce({ exitCode: 0 })
      .mockResolvedValueOnce({ exitCode: 0 });

    await expect(garantirDns(executar, '172.17.0.1')).resolves.toBe('fallback');
    expect(executar).toHaveBeenCalledTimes(4);

    const comando = (executar.mock.calls[2]?.[0] ?? []).join('\n');
    expect(comando).toContain('nameserver 172.17.0.1');
    expect(comando).toContain('/etc/resolv.conf');
  });

  it('rejeita nameserver de fallback inválido antes de executar', async () => {
    const executar = vi
      .fn()
      .mockResolvedValueOnce({ exitCode: 2 })
      .mockResolvedValueOnce({ exitCode: 1 });

    await expect(garantirDns(executar, 'dns.example.com; rm -rf /')).rejects.toThrow('inválido');
    expect(executar).toHaveBeenCalledTimes(2);
  });

  it('falha quando o nameserver de fallback não pode ser escrito', async () => {
    const executar = vi
      .fn()
      .mockResolvedValueOnce({ exitCode: 2 })
      .mockResolvedValueOnce({ exitCode: 1 })
      .mockResolvedValueOnce({ exitCode: 1 });

    await expect(garantirDns(executar, '172.17.0.1')).rejects.toThrow(
      'não consegui configurar o nameserver',
    );
  });

  it('monta o comando do nameserver de forma idempotente', () => {
    const comando = comandoNameserver('172.17.0.1').join(' ');
    expect(comando).toContain('grep -q "^nameserver 172.17.0.1$"');
  });
});
