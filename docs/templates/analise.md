# Template de análise

Copie o bloco abaixo para `src/content/analises/<slug>.md` e adapte os campos do frontmatter ao texto. Preencha `updatedAt` somente quando houver atualização substantiva, nunca com a mesma data de `publishedAt`.

```text
---
title: "Título com [destaque]"
dek: "Resumo em uma frase: pergunta, evidência e conclusão."
author: "Redação MARGEM"
tema: custo-de-vida
aprofundamento: [] # rotas de nós existentes; deixe [] quando não houver
relacionados: [] # rotas de nós existentes; deixe [] quando não houver
publishedAt: 2026-01-01
cover: CHAVE_DA_FOTO_NOVA # crie a chave em src/data/photos.ts antes (alt fiel ao visível, crédito, creditUrl, assuntos, licença conferida na página do arquivo); nunca reusar a capa de outra análise
coverAssunto: alimentos # precisa constar em `assuntos` da foto; o teste tests/unit/fotos-analises.test.ts barra capa repetida ou assunto ausente. No PR, uma frase ligando o que o alt descreve ao tema; ilustração gerada entra rotulada como ilustração no crédito, nunca como fotografia
featured: false
sources:
  - { label: "Instituição — documento ou série", url: "https://exemplo.org/fonte-primaria" }
  - { label: "Instituição — segunda fonte verificável", url: "https://exemplo.org/segunda-fonte" }
draft: true
---

[Abertura: apresente a pergunta ou tese e diga por que ela importa. Em análise, pode começar pelo caso concreto; não anuncie apenas o tema.]

[Desenvolvimento: uma ideia por seção, com evidência, contexto e limites. Use de 2 a 4 seções.]

## Título da primeira seção

[Desenvolva a primeira ideia. Inclua pelo menos dois links internos contextuais no corpo, ligados a afirmações específicas do texto.]

## Título da segunda seção

[Desenvolva a segunda ideia com o mesmo cuidado de contexto e evidência.]

[Conclusão: responda à pergunta com a evidência apresentada, diga o que ainda precisa ser acompanhado e não prometa mais do que os dados permitem concluir.]
```
