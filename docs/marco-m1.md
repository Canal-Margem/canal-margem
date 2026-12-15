# Marco M1

## Definição

O Marco M1 está definido no [Plano da fábrica autônoma](05-plano-fabrica-autonoma.md) e na [issue #93](https://github.com/Canal-Margem/canal-margem/issues/93) como um card pequeno, real e reversível, com o objetivo de provar o ciclo completo sem revisão humana de código.

O card sugerido no plano é uma mudança de documentação ou teste que não altere comportamento público, podendo vir depois uma página pequena.

Os entregáveis registrados no plano são: issue rastreável, plano, branch, PR, check de revisão por agente, QA, merge e verificação.

O plano descreve o Marco M1 como um objetivo a validar, com critérios de validação e escopo excluído, sem registrá-lo como concluído. O humano observa e pode acionar `hold`.

O plano registra como fora do escopo do Marco M1 conteúdo editorial sensível, infraestrutura e deploy autônomo.

## Governança

No modo 1 (Autônomo estreito), o plano prevê que o agente execute um tipo de card de baixo risco de ponta a ponta, incluindo revisão por agente, enquanto o humano define o escopo, observa e pode acionar `hold`.

O plano registra que nenhum modo autoriza push na `main`, `--admin`, force-push em histórico publicado, alteração de segredo ou ação de admin na organização, e que o deploy depende do gate da plataforma.

Na matriz de decisão do modo 1, o agente faz o merge de `low`/`medium` e de `high` apenas no tipo estreito, enquanto criar release permanece com o humano e o deploy em produção permanece no gate da plataforma.

Qualquer promoção de modo exige evidência segundo os critérios de promoção do plano, e qualquer incidente grave volta um modo e exige postmortem.

O plano descreve `hold` no PR como mecanismo que cancela o auto-merge e `/pausar` no Discord como mecanismo que interrompe novas execuções e mantém o estado.

## Escopo documental

Esta alteração tem escopo exclusivamente documental: atualizar este documento em `docs/marco-m1.md`, sem mudanças de código e sem alterar comportamento público. Limita-se à revisão editorial deste documento, conforme o escopo registrado na issue #93 e a definição do Marco M1 no plano.

## Estágios da pipeline previstos no plano

O plano descreve os seguintes estágios previstos para a pipeline, aqui apresentados como previsão e não como estágios usados:

- **Triagem:** transforma a entrada em brief estruturado.
- **Curadoria:** mantém o backlog coerente, deduplicado, priorizado e registrado no GitHub Projects.
- **Planejamento:** transforma a issue aprovada em plano técnico executável.
- **Implementação:** executa o plano em branch isolada, produz testes e abre o PR.
- **QA:** executa e interpreta a validação, mede cobertura e aponta o que falta testar.
- **Entrega:** conduz o PR até o merge permitido, coordena a release e verifica produção.

Os estágios e limites acima seguem o previsto no plano e não ampliam a autonomia descrita para o Marco M1.
