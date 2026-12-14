#!/usr/bin/env node
/**
 * Sobe a fábrica e o Worker do sandbox em modo local (wrangler dev).
 *
 * Os dois Workers rodam em um único `wrangler dev` com dois configs (modo
 * multi-worker): o da fábrica é o primário e o do sandbox é alcançado pelo
 * service binding. Ctrl+C encerra a árvore inteira (npm → wrangler → workerd).
 */
import { spawn } from 'node:child_process';

const args = [
  'wrangler',
  'dev',
  '-c',
  'factory/wrangler.jsonc',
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
