import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  comandoReparo,
  criarPreflightDns,
  garantirDns,
  prepararDns,
} from '../sandbox-worker/src/dns';

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

function cenario(opcoes: { resolveComUseVc: boolean | 'sempre' }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dns-sandbox-'));
  tempDirs.push(dir);
  const resolv = path.join(dir, 'resolv.conf');
  fs.writeFileSync(resolv, 'nameserver 10.0.0.2\n');
  const getent = path.join(dir, 'getent');
  const condicao =
    opcoes.resolveComUseVc === 'sempre'
      ? 'exit 0'
      : opcoes.resolveComUseVc
        ? 'grep -qw use-vc "$RESOLV_TESTE" && exit 0'
        : 'exit 1';
  fs.writeFileSync(
    getent,
    `#!/usr/bin/env bash
touch "$GETENT_CHAMADO"
${condicao}
exit 1
`,
    { mode: 0o755 },
  );
  const marcador = path.join(dir, 'getent-chamado');
  const executar = (argv: string[]) =>
    spawnSync(argv[0] as string, argv.slice(1), {
      env: {
        ...process.env,
        PATH: `${dir}:${process.env.PATH ?? ''}`,
        RESOLV_TESTE: resolv,
        GETENT_CHAMADO: marcador,
      },
      encoding: 'utf8',
    });
  return { dir, resolv, executar, marcador };
}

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
      .mockResolvedValueOnce({ exitCode: 0 });

    await expect(garantirDns(executar)).resolves.toBe('reparado');
    expect(executar).toHaveBeenCalledTimes(2);
    const comando = (executar.mock.calls[1]?.[0] ?? []).join(' ');
    expect(comando).toContain('use-vc');
    expect(comando).toContain('/etc/resolv.conf');
  });

  it('falha quando o reparo TCP não confirma a resolução', async () => {
    const executar = vi
      .fn()
      .mockResolvedValueOnce({ exitCode: 2 })
      .mockResolvedValueOnce({ exitCode: 1 });

    await expect(garantirDns(executar)).rejects.toThrow('continua sem resolver');
  });

  it('executa o comando real, acrescenta use-vc e é idempotente', () => {
    const { resolv, executar, marcador } = cenario({ resolveComUseVc: true });
    const ajustado = comandoReparo(resolv).map((parte) =>
      parte.replaceAll('/etc/resolv.conf', resolv),
    );

    const primeira = executar(ajustado);
    expect(primeira.status).toBe(0);
    expect(fs.existsSync(marcador)).toBe(true);
    const conteudo = fs.readFileSync(resolv, 'utf8');
    expect(conteudo).toContain('use-vc');
    expect(conteudo).toContain('nameserver 10.0.0.2');

    const segunda = executar(ajustado);
    expect(segunda.status).toBe(0);
    expect(fs.readFileSync(resolv, 'utf8').match(/use-vc/g)).toHaveLength(1);
  });

  it('revalida a resolução dentro do script antes de alterar o arquivo', () => {
    const { resolv, executar } = cenario({ resolveComUseVc: 'sempre' });
    const ajustado = comandoReparo(resolv).map((parte) =>
      parte.replaceAll('/etc/resolv.conf', resolv),
    );

    expect(executar(ajustado).status).toBe(0);
    expect(fs.readFileSync(resolv, 'utf8')).toBe('nameserver 10.0.0.2\n');
  });

  it('restaura o resolv.conf original quando a sonda continua falhando', () => {
    const { resolv, executar } = cenario({ resolveComUseVc: false });
    const ajustado = comandoReparo(resolv).map((parte) =>
      parte.replaceAll('/etc/resolv.conf', resolv),
    );

    const resultado = executar(ajustado);
    expect(resultado.status).toBe(1);
    expect(fs.readFileSync(resolv, 'utf8')).toBe('nameserver 10.0.0.2\n');
  });

  it('rejeita caminho arbitrário no comando de reparo', () => {
    expect(() => comandoReparo('/etc/resolv.conf; rm -rf /')).toThrow('inválido');
  });

  it('não derruba a operação quando a sonda falha ou o executor rejeita', async () => {
    const eventos: Array<Record<string, unknown>> = [];
    const executar = vi.fn(async () => {
      throw new Error('execução falhou');
    });

    await expect(
      prepararDns({ executar, registrar: (e) => eventos.push(e) }),
    ).resolves.toBeUndefined();
    expect(eventos[0]).toMatchObject({ event: 'dns.falhou', erro: 'execução falhou' });

    const reparado: Array<Record<string, unknown>> = [];
    const executor = vi
      .fn()
      .mockResolvedValueOnce({ exitCode: 2 })
      .mockResolvedValueOnce({ exitCode: 0 });
    await prepararDns({ executar: executor, registrar: (e) => reparado.push(e) });
    expect(reparado).toEqual([{ event: 'dns.reparado', modo: 'reparado' }]);
  });

  it('serializa chamadas concorrentes do preflight', async () => {
    let resolver: (valor: { exitCode: number }) => void = () => {};
    const executar = vi.fn(
      () =>
        new Promise<{ exitCode: number }>((resolve) => {
          resolver = resolve;
        }),
    );
    const preflight = criarPreflightDns({ executar });

    const primeira = preflight();
    const segunda = preflight();
    expect(executar).toHaveBeenCalledTimes(1);
    resolver({ exitCode: 0 });
    await Promise.all([primeira, segunda]);

    executar.mockResolvedValueOnce({ exitCode: 0 });
    await preflight();
    expect(executar).toHaveBeenCalledTimes(2);
  });
});
