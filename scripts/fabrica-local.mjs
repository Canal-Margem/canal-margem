#!/usr/bin/env node
/**
 * Sobe a fábrica e o Worker do sandbox em modo local (wrangler dev).
 *
 * Antes de subir, aplica as migrações D1 locais e garante os controles padrão
 * do modo autônomo local (sem sobrescrever valores já alterados por quem
 * opera). Os dois Workers rodam em um único `wrangler dev` com dois configs
 * (modo multi-worker): o da fábrica é o primário e o do sandbox é alcançado
 * pelo service binding. Ctrl+C encerra a árvore inteira (npm → wrangler →
 * workerd).
 */
import { spawn, spawnSync } from 'node:child_process';

const CONFIG_FABRICA = 'factory/wrangler.jsonc';
const BANCO = 'canal-margem-fabrica';

/** Controles necessários para o pipeline local ficar autônomo sem sobrescrever ajustes. */
const CONTROLES_LOCAIS = {
  revisao_editorial: 'on',
  triagem_automatica: 'on',
  curadoria_automatica: 'on',
  planejamento_automatico: 'on',
  implementacao_automatica: 'on',
};

function rodarWrangler(args) {
  const resultado = spawnSync('npx', ['wrangler', ...args], { stdio: 'inherit' });
  if (resultado.status !== 0) {
    console.error(
      `fabrica:local: comando falhou (${resultado.status ?? 'sinal'}): wrangler ${args.join(' ')}`,
    );
    process.exit(resultado.status ?? 1);
  }
}

console.log('Fábrica local: aplicando migrações D1 locais…');
rodarWrangler(['d1', 'migrations', 'apply', BANCO, '--local', '-c', CONFIG_FABRICA]);

const sql = Object.entries(CONTROLES_LOCAIS)
  .map(
    ([nome, valor]) =>
      `INSERT OR IGNORE INTO controls (name, value, updated_at, updated_by) VALUES ('${nome}', '${valor}', strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), 'fabrica-local');`,
  )
  .join(' ');
rodarWrangler(['d1', 'execute', BANCO, '--local', '-c', CONFIG_FABRICA, '--command', sql]);

const args = [
  'wrangler',
  'dev',
  '-c',
  CONFIG_FABRICA,
  '-c',
  'factory/sandbox-worker/wrangler.jsonc',
  '--port',
  '8787',
];

let encerrando = false;
const filho = spawn('npx', args, { stdio: 'inherit', detached: true });

function encerrar(codigo = 0) {
  if (encerrando) return;
  encerrando = true;

  try {
    process.kill(-filho.pid, 'SIGTERM');
  } catch {
    // processo já saiu
  }

  setTimeout(() => {
    try {
      process.kill(-filho.pid, 'SIGKILL');
    } catch {
      // processo já saiu
    }
    process.exit(codigo);
  }, 1500).unref();
}

filho.on('exit', (codigo) => {
  if (!encerrando) encerrar(codigo ?? 1);
});

process.on('SIGINT', () => encerrar(0));
process.on('SIGTERM', () => encerrar(0));

console.log(
  'Fábrica local: http://127.0.0.1:8787 (sandbox via service binding) · Ctrl+C encerra tudo',
);
