import { spawn, spawnSync } from 'node:child_process';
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
        ? `grep -Eq '^[[:space:]]*options[[:space:]]+(.*[[:space:]])?use-vc([[:space:]]|$)' "$RESOLV_TESTE" && exit 0`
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
  fs.writeFileSync(path.join(dir, 'timeout'), '#!/usr/bin/env bash\nshift\nexec "$@"\n', {
    mode: 0o755,
  });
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
    expect(executar).toHaveBeenCalledWith(['timeout', '10', 'getent', 'hosts', 'github.com']);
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
    expect(segunda.status).toBe(3);
    expect(fs.readFileSync(resolv, 'utf8').match(/use-vc/g)).toHaveLength(1);
  });

  it('acrescenta use-vc na linha options existente sem duplicar a diretiva', () => {
    const { resolv, executar } = cenario({ resolveComUseVc: true });
    fs.writeFileSync(resolv, 'nameserver 10.0.0.2\noptions timeout:2 attempts:2\n');
    const ajustado = comandoReparo(resolv).map((parte) =>
      parte.replaceAll('/etc/resolv.conf', resolv),
    );

    expect(executar(ajustado).status).toBe(0);
    const conteudo = fs.readFileSync(resolv, 'utf8');
    expect(conteudo).toContain('options timeout:2 attempts:2 use-vc');
    expect(conteudo).not.toContain('\noptions use-vc');
  });

  it('revalida a resolução dentro do script antes de alterar o arquivo', () => {
    const { resolv, executar } = cenario({ resolveComUseVc: 'sempre' });
    const ajustado = comandoReparo(resolv).map((parte) =>
      parte.replaceAll('/etc/resolv.conf', resolv),
    );

    expect(executar(ajustado).status).toBe(3);
    expect(fs.readFileSync(resolv, 'utf8')).toBe('nameserver 10.0.0.2\n');
  });

  it('trata sonda interna que já resolve como ok e preserva stderr na falha', async () => {
    const concorrente = vi
      .fn()
      .mockResolvedValueOnce({ exitCode: 2 })
      .mockResolvedValueOnce({ exitCode: 3 });
    await expect(garantirDns(concorrente)).resolves.toBe('ok');

    const falha = vi
      .fn()
      .mockResolvedValueOnce({ exitCode: 2 })
      .mockResolvedValueOnce({ exitCode: 1, stderr: 'backup em /tmp/x\n' });
    await expect(garantirDns(falha)).rejects.toThrow('backup em /tmp/x');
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

  it('rejeita caminho fora de resolv.conf ou com .. no comando de reparo', () => {
    expect(() => comandoReparo('/etc/passwd')).toThrow('inválido');
    expect(() => comandoReparo('/etc/resolv.conf; rm -rf /')).toThrow('inválido');
    expect(() => comandoReparo('/tmp/../etc/resolv.conf')).toThrow('inválido');
  });

  it('não trata use-vc comentado como opção ativa', () => {
    const { resolv, executar } = cenario({ resolveComUseVc: true });
    fs.writeFileSync(resolv, 'nameserver 10.0.0.2\n# options use-vc\n');
    const ajustado = comandoReparo(resolv).map((parte) =>
      parte.replaceAll('/etc/resolv.conf', resolv),
    );

    expect(executar(ajustado).status).toBe(0);
    expect(fs.readFileSync(resolv, 'utf8')).toContain('\noptions use-vc\n');
  });

  it('restaura o resolv.conf original ao receber sinal tratado', async () => {
    const { dir, resolv } = cenario({ resolveComUseVc: true });
    const getent = path.join(dir, 'getent');
    const pronto = path.join(dir, 'pronto');
    fs.writeFileSync(
      getent,
      `#!/usr/bin/env bash
if grep -Eq '^[[:space:]]*options.*use-vc' "$RESOLV_TESTE"; then
  touch "$PRONTO"
  sleep 30
  exit 0
fi
exit 1
`,
      { mode: 0o755 },
    );
    const ajustado = comandoReparo(resolv).map((parte) =>
      parte.replaceAll('/etc/resolv.conf', resolv),
    );
    const filho = spawn(ajustado[0] as string, ajustado.slice(1), {
      env: {
        ...process.env,
        PATH: `${dir}:${process.env.PATH ?? ''}`,
        RESOLV_TESTE: resolv,
        PRONTO: pronto,
      },
      detached: true,
      stdio: 'ignore',
    });
    const limite = Date.now() + 2000;
    while (!fs.existsSync(pronto) && Date.now() < limite) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    expect(fs.existsSync(pronto)).toBe(true);
    expect(fs.readFileSync(resolv, 'utf8')).toContain('options use-vc');
    process.kill(-(filho.pid as number), 'SIGTERM');
    await new Promise((resolve) => filho.once('close', resolve));
    expect(fs.readFileSync(resolv, 'utf8')).toBe('nameserver 10.0.0.2\n');
  });

  it('isola erro do registrador e não rejeita o preflight', async () => {
    const executar = vi
      .fn()
      .mockResolvedValueOnce({ exitCode: 2 })
      .mockResolvedValueOnce({ exitCode: 0 });
    await expect(
      prepararDns({
        executar,
        registrar: () => {
          throw new Error('logger quebrado');
        },
      }),
    ).resolves.toBeUndefined();
    expect(executar).toHaveBeenCalledTimes(2);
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
