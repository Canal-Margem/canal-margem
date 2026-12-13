/**
 * Soma tokens e custo dos eventos JSON do OpenCode (uma linha por evento).
 *
 * Compartilhado pelo vigia de orçamento e pelo resumo da rodada, para a regra
 * existir em um lugar só. Sem dependências: roda no Node do container e nos
 * testes.
 */
export function somarEventos(texto) {
  let tokens = 0;
  let custo = 0;
  let textoFinal = '';

  for (const linha of texto.split('\n')) {
    if (!linha) continue;
    let evento;
    try {
      evento = JSON.parse(linha);
    } catch {
      continue;
    }
    const parte = evento.part ?? evento;
    const t = parte.tokens;
    if (t) tokens += (t.input ?? 0) + (t.output ?? 0) + (t.reasoning ?? 0);
    if (typeof parte.cost === 'number') custo += parte.cost;
    if (evento.type === 'text' && typeof parte.text === 'string') textoFinal = parte.text;
  }

  return { tokens, custo, texto: textoFinal };
}
