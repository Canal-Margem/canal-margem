import { describe, expect, it } from 'vitest';
import { chaveDoPedido, estagioDaIssue, pedidosDasIssues, pedidosDosPulls } from '../src/triggers';

describe('gatilhos locais', () => {
  it('escolhe a label mais avançada do pipeline', () => {
    expect(estagioDaIssue(['para-curadoria'])).toBe('curate');
    expect(estagioDaIssue(['para-curadoria', 'para-planejamento'])).toBe('plan');
    expect(estagioDaIssue(['para-planejamento', 'pronto-para-implementar'])).toBe('implement');
    expect(estagioDaIssue(['bug'])).toBeNull();
  });

  it('monta pedidos das issues com o SHA de atualização', () => {
    const pedidos = pedidosDasIssues('a/b', [
      { number: 3, labels: [{ name: 'para-curadoria' }], updated_at: '2026-12-14T10:00:00Z' },
      { number: 4, labels: [{ name: 'bug' }] },
    ]);

    expect(pedidos).toEqual([
      { repo: 'a/b', stage: 'curate', issue: 3, sha: '2026-12-14T10:00:00Z' },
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

  it('gera chave estável por alvo e SHA', () => {
    expect(chaveDoPedido({ repo: 'a/b', stage: 'review', pullRequest: 1, sha: 'sha1' })).toBe(
      'a/b:review:pr-1:sha1',
    );
    expect(chaveDoPedido({ repo: 'a/b', stage: 'plan', issue: 3, sha: 's' })).toBe(
      'a/b:plan:issue-3:s',
    );
  });
});
