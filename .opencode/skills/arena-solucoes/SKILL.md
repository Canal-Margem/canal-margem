---

name: Arena de soluções
description: Compara três abordagens técnicas independentes para bugs não triviais, gargalos e mudanças de risco médio ou alto, registrando a vencedora e as descartadas.
---

# Arena de soluções

Use para bugs não triviais, problemas de performance e mudanças de risco médio ou alto.
Para mudanças triviais de risco baixo, siga direto para a implementação.

## Passos

1. Descreva o problema com a evidência da investigação `how`/`why`.
2. Gere três abordagens realmente distintas, por exemplo:
   - **A**: corrigir a causa na origem (estado/contrato);
   - **B**: isolar a mudança atrás de flag ou camada compatível;
   - **C**: ajustar o ponto de consumo/interface para evitar o caminho problemático.
3. Compare cada uma por: resolve a causa raiz, complexidade, risco de regressão, impacto em
   UX/contrato, esforço de teste e reversibilidade.
4. Escolha uma e registre no PR, na seção "Decisão Técnica (`arena`)", por que as outras
   duas foram descartadas.

## Critérios binários

- A opção escolhida resolve a causa raiz e não apenas o sintoma?
- Introduz o menor número de peças novas necessárias?
- Pode ser revertida com `git revert` ou flag desligada?
- Tem estratégia de verificação empírica executável?
- Preserva garantias históricas encontradas no Git?

## Saída no PR

```markdown
## Decisão Técnica (`arena`)

- **Abordagem Escolhida:** ...
- **Alternativas Descartadas:** ...
```
