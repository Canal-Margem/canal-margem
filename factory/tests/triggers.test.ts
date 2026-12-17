import { describe, expect, it } from 'vitest';
import {
  chaveDoPedido,
  esquecerPedidoFalho,
  estadosAposCiclo,
  estagioDaIssue,
  filtrarPedidosNovos,
  type PedidoEstagio,
  pedidosDasIssues,
  pedidosDeEntregaPorHold,
  pedidosDosPulls,
  precisaTriagem,
} from '../src/triggers';

describe('gatilhos locais', () => {
  it('escolhe a label mais avançada do pipeline', () => {
    expect(estagioDaIssue(['para-curadoria'])).toBe('curate');
    expect(estagioDaIssue(['para-curadoria', 'para-planejamento'])).toBe('plan');
    expect(estagioDaIssue(['para-planejamento', 'pronto-para-implementar'])).toBe('implement');
    expect(estagioDaIssue(['bug'])).toBeNull();
  });

  it('identifica issues que precisam de triagem', () => {
    expect(precisaTriagem([])).toBe(true);
    expect(precisaTriagem(['tarefa', 'risk:low'])).toBe(true);
    expect(precisaTriagem(['batedor'])).toBe(true);
    expect(precisaTriagem(['para-curadoria'])).toBe(false);
    expect(precisaTriagem(['pronto-para-implementar'])).toBe(false);
    expect(precisaTriagem(['aguardando-humano'])).toBe(false);
    expect(precisaTriagem(['hold'])).toBe(false);
    expect(precisaTriagem(['aguardando-humano'])).toBe(false);
  });

  it('monta pedidos das issues com o SHA de atualização e tria as sem pipeline', () => {
    const pedidos = pedidosDasIssues('a/b', [
      { number: 3, labels: [{ name: 'para-curadoria' }], updated_at: '2026-12-14T10:00:00Z' },
      { number: 4, labels: [{ name: 'bug' }] },
      { number: 5, labels: [{ name: 'aguardando-humano' }] },
      { number: 6, labels: [{ name: 'batedor' }], updated_at: '2026-12-14T12:00:00Z' },
    ]);

    expect(pedidos).toEqual([
      { repo: 'a/b', stage: 'curate', issue: 3, sha: '2026-12-14T10:00:00Z' },
      { repo: 'a/b', stage: 'triage', issue: 4, sha: 'issue-4' },
      { repo: 'a/b', stage: 'triage', issue: 6, sha: '2026-12-14T12:00:00Z' },
    ]);
  });

  it('inclui o prompt na implementação', () => {
    const pedidos = pedidosDasIssues('a/b', [
      {
        number: 5,
        title: 'Ajustar página',
        body: 'Detalhes',
        labels: [{ name: 'pronto-para-implementar' }],
        updated_at: '2026-12-14T11:00:00Z',
      },
    ]);

    expect(pedidos[0]?.stage).toBe('implement');
    expect(pedidos[0]?.prompt).toContain('Implemente a issue 5: Ajustar página');
    expect(pedidos[0]?.prompt).toContain('Detalhes');
  });

  it('monta revisão só para PR aberto e não rascunho', () => {
    const pedidos = pedidosDosPulls('a/b', [
      { number: 1, state: 'open', draft: false, head: { sha: 'sha1' } },
      { number: 2, state: 'open', draft: true, head: { sha: 'sha2' } },
      { number: 3, state: 'closed', head: { sha: 'sha3' } },
    ]);

    expect(pedidos).toEqual([{ repo: 'a/b', stage: 'review', pullRequest: 1, sha: 'sha1' }]);
  });

  it('dispara entrega quando hold aparece, é removido ou já está no primeiro ciclo', () => {
    const pulso = (numero: number, labels: string[]) => ({
      number: numero,
      state: 'open',
      draft: false,
      head: { sha: 'sha1' },
      labels: labels.map((name) => ({ name })),
    });

    // Primeira observação sem hold: a revisão encadeia a Entrega, nada extra.
    const inicial = pedidosDeEntregaPorHold('a/b', [pulso(1, ['risk:low'])], {});
    expect(inicial.pedidos).toEqual([]);
    expect(inicial.estados).toEqual({ '1': { hold: false, sha: 'sha1' } });

    // Primeira observação com hold: precisa invalidar.
    const comHoldInicial = pedidosDeEntregaPorHold('a/b', [pulso(2, ['hold'])], {});
    expect(comHoldInicial.pedidos).toEqual([
      { repo: 'a/b', stage: 'deliver', pullRequest: 2, sha: 'sha1' },
    ]);

    // hold adicionado
    const adicionado = pedidosDeEntregaPorHold('a/b', [pulso(1, ['risk:low', 'hold'])], {
      '1': { hold: false, sha: 'sha1' },
    });
    expect(adicionado.pedidos).toEqual([
      { repo: 'a/b', stage: 'deliver', pullRequest: 1, sha: 'sha1' },
    ]);

    // hold removido
    const removido = pedidosDeEntregaPorHold('a/b', [pulso(1, ['risk:low'])], {
      '1': { hold: true, sha: 'sha1' },
    });
    expect(removido.pedidos).toEqual([
      { repo: 'a/b', stage: 'deliver', pullRequest: 1, sha: 'sha1' },
    ]);

    // sem mudança: não repete
    const estavel = pedidosDeEntregaPorHold('a/b', [pulso(1, ['risk:low', 'hold'])], {
      '1': { hold: true, sha: 'sha1' },
    });
    expect(estavel.pedidos).toEqual([]);
  });

  it('não avança estado quando a transição de hold falha, inclusive na primeira observação', () => {
    const pullComHold = {
      number: 2,
      state: 'open',
      draft: false,
      head: { sha: 'sha1' },
      labels: [{ name: 'hold' }],
    };
    const primeiro = pedidosDeEntregaPorHold('a/b', [pullComHold], {});
    const pedido = primeiro.pedidos[0] as PedidoEstagio;
    expect(pedido).toMatchObject({ stage: 'deliver', pullRequest: 2, sha: 'sha1' });

    // Falha na primeira observação: nada é gravado, então o ciclo seguinte
    // enxerga a transição de novo.
    const estados = estadosAposCiclo({}, primeiro.estados, primeiro.pedidos, () => true);
    expect(estados).toEqual({});
    const segundo = pedidosDeEntregaPorHold('a/b', [pullComHold], estados);
    expect(segundo.pedidos).toEqual([pedido]);

    // Sucesso grava o estado atual e encerra a transição.
    const gravado = estadosAposCiclo({}, primeiro.estados, primeiro.pedidos, () => false);
    expect(gravado).toEqual({ '2': { hold: true, sha: 'sha1' } });
    expect(pedidosDeEntregaPorHold('a/b', [pullComHold], gravado).pedidos).toEqual([]);

    // Falha numa transição com estado anterior preserva o estado anterior.
    const anterior = { '2': { hold: false, sha: 'sha1' } };
    expect(
      estadosAposCiclo(anterior, { '2': { hold: true, sha: 'sha1' } }, [pedido], () => true),
    ).toEqual(anterior);
  });

  it('não descarta transições de hold no mesmo SHA pelo filtro de vistos', () => {
    const vistos = new Set<string>();
    const pedido = {
      repo: 'a/b',
      stage: 'deliver',
      pullRequest: 1,
      sha: 'sha1',
    };
    expect(filtrarPedidosNovos([pedido], vistos)).toHaveLength(1);
    expect(filtrarPedidosNovos([pedido], vistos)).toHaveLength(1);

    const review = {
      repo: 'a/b',
      stage: 'review',
      pullRequest: 1,
      sha: 'sha1',
    };
    expect(filtrarPedidosNovos([review], vistos)).toHaveLength(1);
    expect(filtrarPedidosNovos([review], vistos)).toHaveLength(0);
  });

  it('esquece triagem falha para redespachar no próximo ciclo', () => {
    const vistos = new Set<string>();
    const pedido = { repo: 'a/b', stage: 'triage', issue: 5, sha: 'iso' };
    expect(filtrarPedidosNovos([pedido], vistos)).toHaveLength(1);
    expect(filtrarPedidosNovos([pedido], vistos)).toHaveLength(0);
    esquecerPedidoFalho(pedido, vistos);
    expect(filtrarPedidosNovos([pedido], vistos)).toHaveLength(1);
  });

  it('gera chave estável por alvo e SHA', () => {
    expect(chaveDoPedido({ repo: 'a/b', stage: 'review', pullRequest: 1, sha: 'sha1' })).toBe(
      'a/b:review:pr-1:sha1',
    );
    expect(chaveDoPedido({ repo: 'a/b', stage: 'plan', issue: 3, sha: 's' })).toBe(
      'a/b:plan:issue-3:s',
    );
  });
});
