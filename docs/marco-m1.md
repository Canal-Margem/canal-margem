# Marco M1

O Marco M1 é o primeiro card feito de ponta a ponta pela própria fábrica: um card pequeno, real e reversível que sai de uma ideia registrada e chega à `main` com evidência, sem revisão humana do código. O humano só observa e pode acionar `hold`.

Ver o [Plano da fábrica autônoma](05-plano-fabrica-autonoma.md).

## Estágios da pipeline usados

- **Triagem:** transforma a entrada em brief estruturado.
- **Curadoria:** mantém o backlog coerente, deduplicado, priorizado e registrado no GitHub Projects.
- **Planejamento:** transforma a issue aprovada em plano técnico executável.
- **Implementação:** executa o plano em branch isolada, produz testes e abre o PR.
- **QA:** executa e interpreta a validação, mede cobertura e aponta o que falta testar.
- **Entrega:** conduz o PR até o merge permitido, coordena a release e verifica produção.
