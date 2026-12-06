import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';

const SCRIPT = fileURLToPath(new URL('../../scripts/limpar-trabalho-local.mjs', import.meta.url));
const BASE = mkdtempSync(join(tmpdir(), 'limpar-trabalho-local-'));

afterAll(() => {
  rmSync(BASE, { recursive: true, force: true });
});

function git(cwd: string, ...args: string[]): string {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

function criarRepo(): string {
  const raiz = mkdtempSync(join(BASE, 'repo-'));
  const remoto = `${mkdtempSync(join(BASE, 'remoto-'))}.git`;

  execFileSync('git', ['init', '--bare', remoto], { stdio: 'ignore' });
  execFileSync('git', ['init', '-b', 'main', raiz], { stdio: 'ignore' });

  git(raiz, 'config', 'user.name', 'Teste');
  git(raiz, 'config', 'user.email', 'teste@example.com');
  writeFileSync(join(raiz, '.gitignore'), '.env\n.dev.vars\n.wrangler/\n.data/\nnode_modules/\n');
  writeFileSync(join(raiz, 'README.md'), 'inicial\n');
  git(raiz, 'add', '.');
  git(raiz, 'commit', '-m', 'chore: inicial');
  git(raiz, 'remote', 'add', 'origin', remoto);
  git(raiz, 'push', '-u', 'origin', 'HEAD');

  return raiz;
}

function criarBranchIncorporada(raiz: string, nome: string) {
  git(raiz, 'switch', '-c', nome, 'main');
  writeFileSync(join(raiz, `${nome}.txt`), `${nome}\n`);
  git(raiz, 'add', '.');
  git(raiz, 'commit', '-m', `feat: ${nome}`);
  git(raiz, 'switch', 'main');
  git(raiz, 'merge', '--no-ff', nome, '-m', `merge ${nome}`);
}

function criarBranchNaoIncorporada(raiz: string, nome: string) {
  git(raiz, 'switch', '-c', nome, 'main');
  writeFileSync(join(raiz, `${nome}.txt`), `${nome}\n`);
  git(raiz, 'add', '.');
  git(raiz, 'commit', '-m', `feat: ${nome}`);
  git(raiz, 'switch', 'main');
}

function executar(raiz: string, ...args: string[]) {
  const resultado = spawnSync(process.execPath, [SCRIPT, ...args], {
    cwd: raiz,
    encoding: 'utf8',
  });
  return { status: resultado.status, saida: `${resultado.stdout}${resultado.stderr}` };
}

type PrMergeado = {
  numero: number;
  branch: string;
  sha: string;
  repo: string;
};

function criarGhFalso(prs: PrMergeado[]): string {
  const dir = mkdtempSync(join(BASE, 'bin-'));
  const caminho = join(dir, 'gh');
  const repo = prs[0]?.repo ?? 'teste/repo';
  const json = JSON.stringify(
    prs.map((pr) => ({
      number: pr.numero,
      headRefName: pr.branch,
      headRefOid: pr.sha,
      headRepository: { nameWithOwner: pr.repo },
      mergedAt: '2026-12-06T00:00:00Z',
    })),
  );

  writeFileSync(
    caminho,
    `#!/bin/sh
if [ "$1" = "--version" ]; then
  echo "gh version 2.0.0"
  exit 0
fi
if [ "$1" = "repo" ] && [ "$2" = "view" ]; then
  echo "${repo}"
  exit 0
fi
if [ "$1" = "pr" ] && [ "$2" = "list" ]; then
  case " $* " in
    *" --base main "*) ;;
    *) exit 1 ;;
  esac
  cat <<'EOF'
${json}
EOF
  exit 0
fi
exit 1
`,
  );
  chmodSync(caminho, 0o755);
  return dir;
}

function executarComGh(raiz: string, bin: string, ...args: string[]) {
  const resultado = spawnSync(process.execPath, [SCRIPT, ...args], {
    cwd: raiz,
    encoding: 'utf8',
    env: { ...process.env, PATH: `${bin}${delimiter}${process.env.PATH ?? ''}` },
  });
  return { status: resultado.status, saida: `${resultado.stdout}${resultado.stderr}` };
}

function caminhoWorktree(nome: string): string {
  return join(BASE, `wt-${nome}-${Math.random().toString(36).slice(2)}`);
}

describe('limpeza do trabalho local', () => {
  it('mostra o plano sem alterar branches', () => {
    const raiz = criarRepo();
    criarBranchIncorporada(raiz, 'merged');
    git(raiz, 'push', 'origin', 'HEAD');
    criarBranchNaoIncorporada(raiz, 'unmerged');

    const { status, saida } = executar(raiz);

    expect(status).toBe(0);
    expect(saida).toContain('removeria: branch merged');
    expect(saida).toContain('mantido: branch unmerged — não está na main');
    expect(git(raiz, 'branch', '--list', 'merged')).toContain('merged');
  });

  it('remove branch incorporada e mantém a não incorporada', () => {
    const raiz = criarRepo();
    criarBranchIncorporada(raiz, 'merged');
    git(raiz, 'push', 'origin', 'HEAD');
    criarBranchNaoIncorporada(raiz, 'unmerged');

    const { status, saida } = executar(raiz, '--apply');

    expect(status).toBe(0);
    expect(saida).toContain('apagada: branch merged');
    expect(git(raiz, 'branch', '--list', 'merged')).toBe('');
    expect(git(raiz, 'branch', '--list', 'unmerged')).toContain('unmerged');
  });

  it('remove worktree limpo e mantém worktree sujo ou com estado local', () => {
    const raiz = criarRepo();
    for (const nome of ['wt-limpo', 'wt-sujo', 'wt-env', 'wt-estado']) {
      criarBranchIncorporada(raiz, nome);
    }
    git(raiz, 'push', 'origin', 'HEAD');

    const limpo = caminhoWorktree('limpo');
    const sujo = caminhoWorktree('sujo');
    const comEnv = caminhoWorktree('env');
    const comEstado = caminhoWorktree('estado');
    git(raiz, 'worktree', 'add', limpo, 'wt-limpo');
    git(raiz, 'worktree', 'add', sujo, 'wt-sujo');
    git(raiz, 'worktree', 'add', comEnv, 'wt-env');
    git(raiz, 'worktree', 'add', comEstado, 'wt-estado');
    writeFileSync(join(sujo, 'sujo.txt'), 'sujo\n');
    mkdirSync(join(comEnv, 'factory'), { recursive: true });
    writeFileSync(join(comEnv, 'factory', '.dev.vars'), 'SEGREDO=1\n');
    mkdirSync(join(comEstado, '.wrangler', 'state'), { recursive: true });
    writeFileSync(join(comEstado, '.wrangler', 'state', 'x'), 'estado\n');
    mkdirSync(join(comEstado, '.data'), { recursive: true });
    writeFileSync(join(comEstado, '.data', 'relatorio.json'), '{}\n');

    const { status, saida } = executar(raiz, '--apply');

    expect(status).toBe(0);
    expect(saida).toContain('removido: worktree');
    expect(saida).toContain('worktree com alterações');
    expect(saida).toContain('worktree com arquivos locais protegidos');
    expect(existsSync(limpo)).toBe(false);
    expect(existsSync(sujo)).toBe(true);
    expect(existsSync(comEnv)).toBe(true);
    expect(existsSync(comEstado)).toBe(true);
    expect(git(raiz, 'branch', '--list', 'wt-limpo')).toBe('');
    expect(git(raiz, 'branch', '--list', 'wt-sujo')).toContain('wt-sujo');
    expect(git(raiz, 'branch', '--list', 'wt-env')).toContain('wt-env');
    expect(git(raiz, 'branch', '--list', 'wt-estado')).toContain('wt-estado');
  });

  it('não remove o worktree atual', () => {
    const raiz = criarRepo();
    criarBranchIncorporada(raiz, 'atual');
    git(raiz, 'push', 'origin', 'HEAD');
    git(raiz, 'switch', 'atual');

    const { status, saida } = executar(raiz, '--apply');

    expect(status).toBe(0);
    expect(saida).toContain('worktree atual');
    expect(git(raiz, 'branch', '--list', 'atual')).toContain('atual');
  });

  it('reconhece squash merge pelo PR mergeado na main', () => {
    const raiz = criarRepo();
    criarBranchNaoIncorporada(raiz, 'squash');
    const sha = git(raiz, 'rev-parse', 'squash');
    const bin = criarGhFalso([{ numero: 42, branch: 'squash', sha, repo: 'teste/repo' }]);

    const { status, saida } = executarComGh(raiz, bin, '--apply');

    expect(status).toBe(0);
    expect(saida).toContain('apagada: branch squash — PR #42 mergeado (squash)');
    expect(git(raiz, 'branch', '--list', 'squash')).toBe('');
  });

  it('mantém branch quando o PR mergeado tem SHA diferente do local', () => {
    const raiz = criarRepo();
    criarBranchNaoIncorporada(raiz, 'squash');
    const shaAntigo = git(raiz, 'rev-parse', 'squash');
    git(raiz, 'switch', 'squash');
    writeFileSync(join(raiz, 'extra.txt'), 'extra\n');
    git(raiz, 'add', '.');
    git(raiz, 'commit', '-m', 'feat: extra');
    git(raiz, 'switch', 'main');
    const bin = criarGhFalso([
      { numero: 43, branch: 'squash', sha: shaAntigo, repo: 'teste/repo' },
    ]);

    const { status, saida } = executarComGh(raiz, bin, '--apply');

    expect(status).toBe(0);
    expect(saida).toContain('PR #43 mergeado, mas a branch local está em');
    expect(git(raiz, 'branch', '--list', 'squash')).toContain('squash');
  });
});
