---

name: Investigação how e why
description: Investiga causa raiz no código real (how) e a história Git do trecho (why) antes de alterar qualquer arquivo.
---

# Investigação how e why

Use antes de implementar qualquer correção, feature ou refatoração. O objetivo é separar
diagnóstico de implementação e impedir que a mudança trate sintoma ou desfaça uma garantia
histórica.

## Fase 0 — Ataque à premissa

- Liste explicitamente as suposições do pedido.
- Confirme ou refute cada uma lendo o código real, tipos, testes e dados existentes.
- Pergunte: "onde está o erro fatal desta abordagem?" e "estou atacando causa ou sintoma?".
- Se o pedido contradizer o comportamento real do repositório, adapte a estratégia e
  registre a decisão no PR.

## How — caminho real de execução

1. Rastreie entrada → UI/rota/endpoint → chamada interna → IO/rede → persistência/estado.
2. Localize o ponto de extensão ou a causa com arquivo e linha.
3. Leia testes existentes e checks que cobrem o trecho.
4. Reproduza empiricamente com o comando/teste/skill da fase de verificação.

## Why — arqueologia Git

```bash
git log --oneline -20 -- <caminho>
git blame -L <inicio>,<fim> -- <arquivo>
git show <commit>
```

Responda no PR ou na nota de investigação:

- Por que esse código foi escrito assim? Qual bug/decisão ele protegia?
- A mudança proposta preserva essa garantia ou a remove conscientemente?
- Existe invariante testado que precisa continuar valendo?

## Saída

- Hipótese de causa raiz com evidência do código.
- Decisão técnica tomada e riscos de regressão.
- Comando de reprodução (se bug) e obrigação de teste de regressão.
