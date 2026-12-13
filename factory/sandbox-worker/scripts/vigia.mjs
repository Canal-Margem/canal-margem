/**
 * Vigia de orçamento: lê os eventos do agente e mata a rodada quando tokens
 * ou custo passam do limite. Roda dentro do container, ao lado do CLI.
 *
 * Uso: node vigia.mjs <pid> <maxTokens> <maxCusto>
 */
import fs from 'node:fs';
import { somarEventos } from './eventos.mjs';

const [pid, maxTokens, maxCusto] = process.argv.slice(2).map(Number);

const intervalo = setInterval(() => {
  let resumo = { tokens: 0, custo: 0 };
  try {
    resumo = somarEventos(fs.readFileSync('/workspace/agente.jsonl', 'utf8'));
  } catch {
    return;
  }

  const estourou =
    (maxTokens > 0 && resumo.tokens >= maxTokens) || (maxCusto > 0 && resumo.custo >= maxCusto);
  if (!estourou) return;

  fs.writeFileSync('/workspace/agente.motivo', `tokens=${resumo.tokens} custo=${resumo.custo}`);
  try {
    process.kill(pid, 'SIGTERM');
  } catch {}
  setTimeout(() => {
    try {
      process.kill(pid, 'SIGKILL');
    } catch {}
  }, 5000);
  clearInterval(intervalo);
}, 250);
