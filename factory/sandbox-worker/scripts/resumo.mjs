/**
 * Resumo da rodada do agente: lê os arquivos deixados pelo roteiro e imprime um
 * único JSON. Um arquivo de exit ausente conta como falha, nunca como sucesso.
 */
import fs from 'node:fs';
import { somarEventos } from './eventos.mjs';

const ler = (caminho) => (fs.existsSync(caminho) ? fs.readFileSync(caminho, 'utf8') : '');

const resumo = somarEventos(ler('/workspace/agente.jsonl'));
const codigoBruto = ler('/workspace/agente.exit').trim();
const codigo = codigoBruto === '' ? 1 : Number(codigoBruto);
const motivo = ler('/workspace/agente.motivo').trim();

process.stdout.write(
  JSON.stringify({
    exitCode: Number.isFinite(codigo) ? codigo : 1,
    tokens: resumo.tokens,
    custo: resumo.custo,
    texto: resumo.texto,
    excedido: motivo.length > 0,
    motivo,
    stderr: ler('/workspace/agente.err').slice(-4000),
  }),
);
