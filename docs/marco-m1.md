# Marco M1

## Definição

O Marco M1 é o primeiro card feito de ponta a ponta pela própria fábrica: um card pequeno, real e reversível, com o objetivo de provar o ciclo completo sem revisão humana de código ([Plano da fábrica autônoma](05-plano-fabrica-autonoma.md#marco-m1--o-primeiro-card-feito-pela-própria-fábrica); [issue #93](https://github.com/Canal-Margem/canal-margem/issues/93)).

O card sugerido no plano é uma mudança de documentação ou teste que não altere comportamento público, podendo vir depois uma página pequena ([Plano da fábrica autônoma](05-plano-fabrica-autonoma.md#marco-m1--o-primeiro-card-feito-pela-própria-fábrica); [issue #93](https://github.com/Canal-Margem/canal-margem/issues/93)).

Os entregáveis registrados no plano são: issue rastreável, plano, branch, PR, check de revisão por agente, QA, merge e verificação ([Plano da fábrica autônoma](05-plano-fabrica-autonoma.md#marco-m1--o-primeiro-card-feito-pela-própria-fábrica); [issue #93](https://github.com/Canal-Margem/canal-margem/issues/93)).

A conclusão descrita no plano é que o card sai de uma ideia registrada e chega à `main` com evidência, sem humano revisar o diff, enquanto o humano observa e pode acionar `hold` ([Plano da fábrica autônoma](05-plano-fabrica-autonoma.md#marco-m1--o-primeiro-card-feito-pela-própria-fábrica); [issue #93](https://github.com/Canal-Margem/canal-margem/issues/93)).

O plano registra como fora do escopo do Marco M1 conteúdo editorial sensível, infraestrutura e deploy autônomo ([Plano da fábrica autônoma](05-plano-fabrica-autonoma.md#marco-m1--o-primeiro-card-feito-pela-própria-fábrica); [issue #93](https://github.com/Canal-Margem/canal-margem/issues/93)).

O Marco M1 não está registrado como concluído no plano; o documento apenas define seu objetivo, entregáveis, conclusão esperada, validação e escopo excluído ([Plano da fábrica autônoma](05-plano-fabrica-autonoma.md#marco-m1--o-primeiro-card-feito-pela-própria-fábrica); [issue #93](https://github.com/Canal-Margem/canal-margem/issues/93)).

## Governança

No modo 1 (Autônomo estreito), o plano prevê que o agente execute um tipo de card de baixo risco de ponta a ponta, incluindo revisão por agente, enquanto o humano define o escopo, observa e pode acionar `hold` ([Plano da fábrica autônoma](05-plano-fabrica-autonoma.md#h1-modos-de-operação); [issue #93](https://github.com/Canal-Margem/canal-margem/issues/93)).

O plano registra que nenhum modo autoriza push na `main`, `--admin`, force-push em histórico publicado, alteração de segredo ou ação de admin na organização, e que o deploy depende do gate da plataforma ([Plano da fábrica autônoma](05-plano-fabrica-autonoma.md#h1-modos-de-operação); [issue #93](https://github.com/Canal-Margem/canal-margem/issues/93)).

Na matriz de decisão do modo 1, o agente faz o merge de `low`/`medium` e de `high` apenas no tipo estreito, enquanto criar release permanece com o humano e o deploy em produção permanece no gate da plataforma ([Plano da fábrica autônoma](05-plano-fabrica-autonoma.md#h3-matriz-de-decisão-por-modo); [issue #93](https://github.com/Canal-Margem/canal-margem/issues/93)).

Qualquer promoção de modo exige evidência segundo os critérios de promoção do plano, e qualquer incidente grave volta um modo e exige postmortem ([Plano da fábrica autônoma](05-plano-fabrica-autonoma.md#h2-critérios-de-promoção); [issue #93](https://github.com/Canal-Margem/canal-margem/issues/93)).

O plano descreve `hold` no PR como mecanismo que cancela o auto-merge e `/pausar` no Discord como mecanismo que interrompe novas execuções e mantém o estado ([Plano da fábrica autônoma](05-plano-fabrica-autonoma.md#h4-kill-switch-rollback-e-saída); [issue #93](https://github.com/Canal-Margem/canal-margem/issues/93)).

## Escopo da issue #93

A [issue #93](https://github.com/Canal-Margem/canal-margem/issues/93) tem escopo exclusivamente documental: atualizar este documento em `docs/marco-m1.md`, sem mudanças de código ([issue #93](https://github.com/Canal-Margem/canal-margem/issues/93); [Plano da fábrica autônoma](05-plano-fabrica-autonoma.md#marco-m1--o-primeiro-card-feito-pela-própria-fábrica)).

Esta alteração não muda código e se limita à revisão editorial deste documento, conforme o escopo registrado na [issue #93](https://github.com/Canal-Margem/canal-margem/issues/93) e a definição do Marco M1 no [Plano da fábrica autônoma](05-plano-fabrica-autonoma.md#marco-m1--o-primeiro-card-feito-pela-própria-fábrica).

## Estágios da pipeline usados

- **Triagem:** transforma a entrada em brief estruturado ([Plano da fábrica autônoma](05-plano-fabrica-autonoma.md#e5-catálogo-de-skills); [issue #93](https://github.com/Canal-Margem/canal-margem/issues/93)).
- **Curadoria:** mantém o backlog coerente, deduplicado, priorizado e registrado no GitHub Projects ([Plano da fábrica autônoma](05-plano-fabrica-autonoma.md#f1-fluxo-principal-discord--produção); [issue #93](https://github.com/Canal-Margem/canal-margem/issues/93)).
- **Planejamento:** transforma a issue aprovada em plano técnico executável ([Plano da fábrica autônoma](05-plano-fabrica-autonoma.md#f1-fluxo-principal-discord--produção); [issue #93](https://github.com/Canal-Margem/canal-margem/issues/93)).
- **Implementação:** executa o plano em branch isolada, produz testes e abre o PR ([Plano da fábrica autônoma](05-plano-fabrica-autonoma.md#f1-fluxo-principal-discord--produção); [issue #93](https://github.com/Canal-Margem/canal-margem/issues/93)).
- **QA:** executa e interpreta a validação, mede cobertura e aponta o que falta testar ([Plano da fábrica autônoma](05-plano-fabrica-autonoma.md#etapa-5--qa-e-loop-de-correção); [issue #93](https://github.com/Canal-Margem/canal-margem/issues/93)).
- **Entrega:** conduz o PR até o merge permitido, coordena a release e verifica produção ([Plano da fábrica autônoma](05-plano-fabrica-autonoma.md#etapa-6--integração-e-entrega); [issue #93](https://github.com/Canal-Margem/canal-margem/issues/93)).

Os estágios e limites acima seguem o registrado no [Plano da fábrica autônoma](05-plano-fabrica-autonoma.md) e não ampliam a autonomia descrita para o Marco M1 ([issue #93](https://github.com/Canal-Margem/canal-margem/issues/93)).
