# ADR: fim da fábrica autônoma e retorno ao desenvolvimento local

> **Status:** aceito em 2026-12-19.
> **Área:** processo, agentes e automação.
> **Risco:** alto (processo de desenvolvimento).

## Contexto

A fábrica autônoma evoluiu para um conjunto grande de Worker remoto, Durable Objects,
sandbox em container, Discord, D1, R2, auto-merge e auto-revert. O tempo de iteração para
fechar um ciclo completo de implementação, revisão, merge e deploy ficou alto demais para o
tamanho atual do projeto. O Marco M1 provou o ciclo, mas a operação diária precisa de um
passo de cada vez.

O projeto real é o site editorial do Canal Margem. Antes de automatizar a operação em
infraestrutura remota, precisamos validar localmente os fluxos de que o site precisa:
mudança de UI/SEO/código, produção editorial, revisão e publicação.

## Decisão

1. A fábrica local é abandonada como forma de operação.
2. O Worker remoto da fábrica foi pausado pelo kill switch; D1, R2 e demais recursos são
   preservados por enquanto, sem exclusão, até decisão futura.
3. O código da fábrica foi removido da `main` em PR dedicado, permanecendo no histórico Git.
   O responsável autorizou explicitamente a remoção dos checks `agent/review` e
   `agent/delivery` do ruleset remoto antes do merge, já que o Worker pausado não os publica.
4. O desenvolvimento passa a usar agentes e skills locais do projeto no OpenCode do
   responsável, com os pedidos feitos diretamente na sessão.
5. O fluxo local inicial valida primeiro uma mudança de UI/SEO/código. Os fluxos editoriais
   e de release são validados em seguida, um por vez.
6. O merge pode ser feito pelo agente depois de checks verdes e revisão independente
   aprovada. A publicação em produção continua exigindo release `site-*` autorizada.
7. A rede de auto-revert remota deixa de existir; falha na CI da `main` é corrigida ou
   revertida por PR normal, sem bypass do ruleset.

## Consequências

- Menos infraestrutura e menos pontos de falha no ciclo diário.
- Iteração local mais rápida, usando as ferramentas e skills do próprio OpenCode.
- O ruleset da `main` deixa de exigir os checks `agent/review` e `agent/delivery`
  publicados pelo GitHub App da fábrica.
- Revisão independente continua obrigatória, agora via subagente local de contexto limpo.
- Os recursos remotos pausados ainda podem gerar custo até serem desligados ou excluídos;
  essa decisão fica registrada como pendência operacional.
- A regra permanente de SEO e descoberta, as policies de segurança e o gate de release
  permanecem inalterados.

## Evolução

Reativação da automação remota, se acontecer, exige novo ADR com evidência de tempo de ciclo
e qualidade dos fluxos locais. Mudança nas regras deste fluxo é `risk:high`.

## Atualização operacional (2026-12-29)

A pendência operacional registrada na decisão 2 foi encerrada pelo responsável. Em
2026-12-29 foram excluídos os Workers `canal-margem-fabrica` e
`canal-margem-fabrica-sandbox`, o container, os Durable Objects, o D1, o R2, o cron e o
domínio `fabrica.canalmargem.com.br`; o plano Workers Paid foi cancelado com término em
2027-01-08. O Worker `canal-margem`, o domínio `canalmargem.com.br` e os demais recursos do
site permanecem inalterados. A remoção das credenciais externas (GitHub App e Discord)
ainda depende de ação manual do responsável nos painéis de cada serviço. O texto acima
registra a decisão da época e não descreve mais o estado da infraestrutura.
