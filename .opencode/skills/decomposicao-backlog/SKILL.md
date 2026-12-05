---

name: Decomposição de backlog
description: Transforma épica ou pedido vago em issues pequenas, com critérios de aceite verificáveis, dependências e risco, prontas para aprovação humana.
---

# Decomposição de backlog

Backlog é proposta, não execução. Nada é criado no GitHub antes de aprovação humana.

## Formato da issue

```text
## Contexto
O que existe hoje e por que mudar.

## Resultado esperado
O que passa a ser verdade para quem lê o site.

## Critérios de aceite
- [ ] verificável por comando, URL ou inspeção objetiva
- [ ] o que não pode regredir

## Área
Conteúdo, página, busca, SEO, infra ou fábrica.

## Risco
low, medium ou high, com a justificativa.

## Dependências
Issues, decisões ou conteúdo que precisam existir antes.

## Fora do escopo
O que este card não faz.
```

## Regras

- Um card, um resultado observável. Se o título precisa de "e", provavelmente são dois.
- Critério de aceite é verificável. "Ficar melhor" não é critério.
- Toda issue nasce com área e risco.
- Dependência explícita: o que precisa estar pronto antes e o que pode andar em paralelo.
- Card de conteúdo cita a pauta, as fontes previstas e o tipo de página.
- Card de infraestrutura diz o que muda em CI, deploy ou permissões.
- Nada de detalhar solução de código no backlog; isso é decisão de implementação.

## Tamanho

Um card deve caber em um PR revisável: até 15 arquivos e cerca de 300 linhas. Acima
disso, divida por resultado, não por camada.

## Encaminhamento

- Técnico: Mantenedor aprova.
- Editorial: Editor aprova.
- Ambíguo ou caro: apresente alternativas e o custo de cada uma antes de propor.

## Saída

Publique a proposta no `#backlog` com um bloco por issue e botões de aprovar e rejeitar.
Só crie as issues depois da aprovação. Registre no D1 quem aprovou.
