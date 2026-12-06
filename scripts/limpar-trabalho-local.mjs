#!/usr/bin/env node
/**
 * Limpa branches e worktrees locais já incorporados à `origin/main`.
 *
 * O padrão é dry-run. Use `--apply` para remover. A rotina nunca apaga a `main`,
 * o worktree atual, branch não incorporada ou worktree com trabalho local.
 */
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const APLICAR = process.argv.includes('--apply');
const USAR_GH = !process.argv.includes('--no-gh');
const AJUDA = process.argv.includes('--help') || process.argv.includes('-h');
const CONHECIDAS = new Set(['--apply', '--no-gh', '--help', '-h']);
const DESCONHECIDAS = process.argv.slice(2).filter((arg) => !CONHECIDAS.has(arg));

const USO = `Uso: node scripts/limpar-trabalho-local.mjs [--apply] [--no-gh]

Sempre busca origin e compara com origin/main.
Sem --apply, apenas mostra o que seria removido; a main local não é atualizada.
Com --apply, atualiza a main local quando seguro e remove branches e worktrees já
incorporados à origin/main.
Use --no-gh para não consultar PRs mergeados (branches com squash merge ficam de fora).`;

if (DESCONHECIDAS.length > 0) {
  console.error(`Opção desconhecida: ${DESCONHECIDAS.join(', ')}`);
  console.error(USO);
  process.exit(2);
}

if (AJUDA) {
  console.log(USO);
  process.exit(0);
}

let raiz = process.cwd();

function git(args, cwd = raiz) {
  const resultado = spawnSync('git', args, { cwd, encoding: 'utf8' });
  return {
    status: resultado.status ?? 1,
    stdout: (resultado.stdout ?? '').trimEnd(),
    stderr: (resultado.stderr ?? '').trimEnd(),
  };
}

function gitOk(args, cwd = raiz) {
  const resultado = git(args, cwd);
  if (resultado.status !== 0) {
    throw new Error(`git ${args.join(' ')} falhou: ${resultado.stderr || resultado.stdout}`);
  }
  return resultado.stdout;
}

function gh(args) {
  const resultado = spawnSync('gh', args, {
    cwd: raiz,
    encoding: 'utf8',
    timeout: 15000,
  });
  return {
    status: resultado.status ?? 1,
    stdout: (resultado.stdout ?? '').trimEnd(),
    stderr: (resultado.stderr ?? '').trimEnd(),
  };
}

function carregarPrsMergeados() {
  if (!USAR_GH) return new Map();

  const versao = spawnSync('gh', ['--version'], { encoding: 'utf8' });
  if (versao.status !== 0) {
    console.warn('aviso: gh indisponível; branches com squash merge não serão reconhecidas.');
    return new Map();
  }

  const repo = gh(['repo', 'view', '--json', 'nameWithOwner', '--jq', '.nameWithOwner']);
  if (repo.status !== 0) {
    console.warn(
      'aviso: não consegui identificar o repositório com gh; branches com squash merge não serão reconhecidas.',
    );
    return new Map();
  }

  const lista = gh([
    'pr',
    'list',
    '--state',
    'merged',
    '--base',
    'main',
    '--limit',
    '500',
    '--json',
    'number,headRefName,headRefOid,headRepository,mergedAt',
  ]);
  if (lista.status !== 0) {
    console.warn('aviso: gh pr list falhou; branches com squash merge não serão reconhecidas.');
    return new Map();
  }

  try {
    const mapa = new Map();
    const prs = JSON.parse(lista.stdout)
      .filter((pr) => pr.headRepository?.nameWithOwner === repo.stdout.trim())
      .sort((a, b) => new Date(b.mergedAt).getTime() - new Date(a.mergedAt).getTime());

    for (const pr of prs) {
      if (!pr.headRefName || !pr.headRefOid) continue;
      // Nomes de branch podem ser reutilizados; vale o PR mergeado mais recente.
      if (mapa.has(pr.headRefName)) continue;
      mapa.set(pr.headRefName, { numero: pr.number, sha: pr.headRefOid });
    }
    return mapa;
  } catch {
    console.warn(
      'aviso: resposta inválida do gh; branches com squash merge não serão reconhecidas.',
    );
    return new Map();
  }
}

function listarWorktrees() {
  const saida = gitOk(['worktree', 'list', '--porcelain']);
  return saida
    .split('\n\n')
    .filter(Boolean)
    .map((bloco) => {
      const linhas = bloco.split('\n');
      const caminho = linhas.find((linha) => linha.startsWith('worktree '))?.slice(9) ?? '';
      const branchRef = linhas.find((linha) => linha.startsWith('branch '));
      const branch = branchRef ? branchRef.slice(7).replace(/^refs\/heads\//, '') : null;
      return { caminho, branch };
    });
}

function listarBranches() {
  return gitOk(['for-each-ref', '--format=%(refname:short)', 'refs/heads'])
    .split('\n')
    .filter(Boolean);
}

function estaNaMain(branch) {
  const resultado = git(['merge-base', '--is-ancestor', branch, 'origin/main']);
  if (resultado.status === 0) return true;
  if (resultado.status === 1) return false;
  throw new Error(`git merge-base falhou para ${branch}: ${resultado.stderr || resultado.stdout}`);
}

function estaIncorporada(branch, prsMergeados) {
  if (estaNaMain(branch)) {
    return { incorporada: true, motivo: 'ancestral de origin/main' };
  }

  const pr = prsMergeados.get(branch);
  if (!pr) return { incorporada: false, motivo: 'não está na main' };

  const shaLocal = gitOk(['rev-parse', branch]);
  if (shaLocal === pr.sha) {
    return { incorporada: true, motivo: `PR #${pr.numero} mergeado (squash)` };
  }

  return {
    incorporada: false,
    motivo: `PR #${pr.numero} mergeado, mas a branch local está em ${shaLocal.slice(0, 7)}`,
  };
}

function estaLimpo(caminho) {
  const resultado = git(['status', '--porcelain', '--untracked-files=normal'], caminho);
  return resultado.status === 0 && resultado.stdout === '';
}

// Arquivos ignorados que não são artefatos descartáveis contam como estado local.
const IGNORADOS_DESCARTAVEIS = [
  ':(exclude,glob)**/node_modules/**',
  ':(exclude,glob)**/dist/**',
  ':(exclude,glob)**/.astro/**',
  ':(exclude,glob)**/coverage/**',
  ':(exclude,glob)**/test-results/**',
  ':(exclude,glob)**/playwright-report/**',
  ':(exclude,glob)**/*.log',
  ':(exclude,glob)**/.DS_Store',
  ':(exclude,glob)**/Thumbs.db',
];

function temArquivoProtegido(caminho) {
  const resultado = git(
    [
      'ls-files',
      '--others',
      '--ignored',
      '--exclude-standard',
      '--',
      '.',
      ...IGNORADOS_DESCARTAVEIS,
    ],
    caminho,
  );
  if (resultado.status !== 0) {
    // Não consegui verificar: mantenha o worktree para não perder nada.
    return true;
  }

  return resultado.stdout !== '';
}

function atualizarMain() {
  const atual = gitOk(['branch', '--show-current']);
  const worktrees = listarWorktrees();
  const mainEmOutroWorktree = worktrees.find(
    (worktree) => worktree.branch === 'main' && resolve(worktree.caminho) !== resolve(raiz),
  );

  if (atual === 'main') {
    if (gitOk(['status', '--porcelain']) !== '') {
      return 'main tem alterações locais; não atualizei.';
    }
    const pull = git(['pull', '--ff-only']);
    if (pull.status !== 0) {
      return `main não atualizada: ${pull.stderr || pull.stdout}`;
    }
    return 'main atualizada com --ff-only.';
  }

  if (mainEmOutroWorktree) {
    return `main está em ${mainEmOutroWorktree.caminho}; não atualizei outro worktree.`;
  }

  const fetchMain = git(['fetch', 'origin', 'main:main']);
  if (fetchMain.status !== 0) {
    return `main não atualizada: ${fetchMain.stderr || fetchMain.stdout}`;
  }
  return 'main atualizada sem checkout.';
}

function descrever(plano) {
  const alvo = plano.branch ? `branch ${plano.branch}` : 'worktree com HEAD destacado';
  return plano.caminho ? `${alvo} em ${plano.caminho}` : alvo;
}

try {
  raiz = gitOk(['rev-parse', '--show-toplevel']);

  const fetch = git(['fetch', '--prune', 'origin']);
  if (fetch.status !== 0) {
    throw new Error(`git fetch --prune origin falhou: ${fetch.stderr || fetch.stdout}`);
  }

  const mainRemoto = git(['rev-parse', '--verify', 'origin/main']);
  if (mainRemoto.status !== 0) {
    throw new Error('origin/main não existe; faça o push da main antes de limpar.');
  }

  if (APLICAR) {
    console.log(atualizarMain());
  } else {
    console.log('Dry-run: main local não atualizada; a comparação usa origin/main.');
  }

  const branches = listarBranches();
  const worktrees = listarWorktrees();
  const prsMergeados = carregarPrsMergeados();
  const worktreePorBranch = new Map(
    worktrees.filter((worktree) => worktree.branch).map((worktree) => [worktree.branch, worktree]),
  );

  const planos = [];

  for (const branch of branches) {
    if (branch === 'main') continue;

    const worktree = worktreePorBranch.get(branch);

    if (worktree && resolve(worktree.caminho) === resolve(raiz)) {
      planos.push({ acao: 'manter', branch, caminho: worktree.caminho, motivo: 'worktree atual' });
      continue;
    }

    const situacao = estaIncorporada(branch, prsMergeados);
    if (!situacao.incorporada) {
      planos.push({
        acao: 'manter',
        branch,
        caminho: worktree?.caminho,
        motivo: situacao.motivo,
      });
      continue;
    }

    if (worktree) {
      if (!estaLimpo(worktree.caminho)) {
        planos.push({
          acao: 'manter',
          branch,
          caminho: worktree.caminho,
          motivo: 'worktree com alterações',
        });
      } else if (temArquivoProtegido(worktree.caminho)) {
        planos.push({
          acao: 'manter',
          branch,
          caminho: worktree.caminho,
          motivo: 'worktree com arquivos locais protegidos',
        });
      } else {
        planos.push({
          acao: 'remover-worktree',
          branch,
          caminho: worktree.caminho,
          motivo: situacao.motivo,
        });
      }
      continue;
    }

    planos.push({ acao: 'apagar-branch', branch, motivo: situacao.motivo });
  }

  for (const worktree of worktrees) {
    if (!worktree.branch && resolve(worktree.caminho) !== resolve(raiz)) {
      planos.push({
        acao: 'manter',
        caminho: worktree.caminho,
        motivo: 'worktree com HEAD destacado',
      });
    }
  }

  let removidos = 0;
  let mantidos = 0;
  let falhas = 0;
  const removiveis = planos.filter((plano) => plano.acao !== 'manter').length;

  for (const plano of planos) {
    if (plano.acao === 'manter') {
      mantidos += 1;
      console.log(`mantido: ${descrever(plano)} — ${plano.motivo}`);
      continue;
    }

    if (!APLICAR) {
      console.log(`removeria: ${descrever(plano)} — ${plano.motivo}`);
      continue;
    }

    if (plano.acao === 'remover-worktree') {
      const remocao = git(['worktree', 'remove', plano.caminho]);
      if (remocao.status !== 0) {
        falhas += 1;
        console.error(
          `erro: não removi o worktree ${plano.caminho}: ${remocao.stderr || remocao.stdout}`,
        );
        continue;
      }
    }

    const exclusao = git(['branch', '-D', plano.branch]);
    if (exclusao.status !== 0) {
      falhas += 1;
      console.error(
        `erro: não apaguei a branch ${plano.branch}: ${exclusao.stderr || exclusao.stdout}`,
      );
      continue;
    }

    removidos += 1;
    if (plano.acao === 'remover-worktree') {
      console.log(`removido: worktree ${plano.caminho} (branch ${plano.branch}) — ${plano.motivo}`);
    } else {
      console.log(`apagada: branch ${plano.branch} — ${plano.motivo}`);
    }
  }

  if (!APLICAR) {
    console.log(
      `\nDry-run: ${removiveis} item(ns) removível(is), ${mantidos} mantido(s). Use --apply para executar.`,
    );
  } else {
    console.log(`\nLimpeza concluída: ${removidos} removido(s), ${mantidos} mantido(s).`);
  }

  if (falhas > 0) process.exit(1);
} catch (erro) {
  console.error(`erro: ${erro instanceof Error ? erro.message : String(erro)}`);
  process.exit(1);
}
