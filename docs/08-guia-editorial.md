# Guia de uniformidade editorial

Guia operacional para análise, atualidade e conceito. Ele traduz em rotina as decisões do [ADR de arquitetura editorial](06-arquitetura-editorial.md) e complementa a [visão editorial](01-project-vision.md), o [manual de marca](brand/MARGEM_Manual_Marca_Conteudo_Site.md) e a [skill de revisão de páginas públicas](../.agents/skills/revisao-paginas-publicas/SKILL.md).

Uniformidade aqui é **estrutura de leitura**, não limite rígido de linhas. A extensão serve de referência para calibrar o esforço editorial e evitar tanto texto raso quanto repetição.

## 1. Faixa-alvo de extensão

As faixas foram definidas a partir do acervo existente em dezembro de 2026: 9 análises (587–726 palavras), 1 atualidade (991) e 11 conceitos (cerca de 228–268). A contagem é aproximada e considera o corpo editorial, sem frontmatter; no conceito, soma os textos dos campos.

| Tipo       | Faixa-alvo         | Referência atual | Quando a exceção se justifica                                                            |
| ---------- | ------------------ | ---------------- | ---------------------------------------------------------------------------------------- |
| Análise    | 550–900 palavras   | 587–726          | Série longa, comparação entre períodos ou reconstrução histórica que não caiba sem perda |
| Atualidade | 800–1.200 palavras | 991              | Pauta com muitos documentos, datas ou atores cuja leitura exija mais contexto            |
| Conceito   | 220–320 palavras   | 228–268          | Conceito com muitos usos, limites ou distinções que precisem de exemplos adicionais      |

Uma exceção precisa ser justificada no card ou no PR. Textos publicados antes deste guia não precisam ser reescritos apenas para entrar na faixa.

## 2. Estrutura obrigatória

### Análise e atualidade

- **Abertura:** apresenta a pergunta ou tese e por que ela importa. Em análise, pode começar pelo caso concreto; em atualidade, informa o fato confirmado e o período de apuração.
- **Desenvolvimento:** de 2 a 4 seções, com uma ideia por seção. Cada seção sustenta a afirmação com evidência, contexto e limites.
- **Conclusão:** responde à pergunta com a evidência apresentada, diz o que ainda precisa ser acompanhado e não promete mais do que os dados permitem concluir.
- **Fontes:** pelo menos 2 fontes externas com URL, preferindo a fonte primária responsável pelo dado, lei, decisão ou documento.
- **Links internos:** pelo menos 2 links contextuais no corpo, ligados a afirmações específicas do texto — não uma lista artificial no rodapé nem rótulos como “clique aqui”.
- **Atualidade:** separa fato confirmado, interpretação e expectativa; informa a data de apuração e o período dos dados.

### Conceito (Conceitos)

O verbete vive em `src/data/concepts.ts` e é renderizado pela página de conceito. A estrutura precisa cobrir:

- definição;
- relevância;
- interpretação;
- exemplo;
- limites e erros comuns;
- o que acompanhar;
- pelo menos 2 fontes externas específicas;
- pelo menos 2 análises relacionadas e conceitos próximos quando ajudarem a leitura.

Diferencie o que a medida observa, o que deixa de fora e o que não permite concluir. Exemplos didáticos devem ser apresentados diretamente, sem adjetivos ou avisos desnecessários.

## 3. Checklist antes de abrir o PR

### Análise e atualidade

- [ ] Título e descrição correspondem ao conteúdo e não prometem mais do que o texto entrega.
- [ ] A abertura apresenta a pergunta ou tese e explica por que ela importa.
- [ ] O desenvolvimento tem de 2 a 4 seções com uma ideia principal em cada uma.
- [ ] A conclusão é explícita e está ligada à evidência apresentada.
- [ ] Há pelo menos 2 fontes externas com URL, preferindo fontes primárias.
- [ ] Há pelo menos 2 links internos contextuais no corpo do texto.
- [ ] Números, períodos, unidades e universos estão identificados e conferem com as fontes.
- [ ] O texto diferencia dado observado, exemplo didático e interpretação.
- [ ] Em atualidade, fato confirmado, interpretação e expectativa estão separados, com período e data de apuração.
- [ ] `updatedAt` só aparece quando houve atualização substantiva; não é preenchido igual a `publishedAt`.
- [ ] A extensão está na faixa-alvo ou a exceção está justificada no card ou no PR.
- [ ] O frontmatter está completo, com `sources` válidos e relações de grafo conferidas quando existirem.
- [ ] O slug e o título preservam a URL publicada; mudança de URL exige card próprio com 301 e plano de SEO.

### Conceito

- [ ] O verbete tem definição, relevância, interpretação, exemplo, limites e “o que acompanhar”.
- [ ] Há pelo menos 2 fontes externas específicas e confiáveis para o conceito.
- [ ] Há pelo menos 2 análises relacionadas e conceitos próximos quando ajudarem a leitura.
- [ ] A definição distingue o que a medida observa, o que deixa de fora e o que não permite concluir.
- [ ] O exemplo é apresentado diretamente e, quando houver risco concreto de confusão com dado publicado, previsão ou caso real, a distinção fica explícita.
- [ ] A extensão está na faixa-alvo ou a exceção está justificada no card ou no PR.
- [ ] O slug e o título preservam a URL publicada; mudança de URL exige card próprio com 301 e plano de SEO.

## 4. Exemplos

### Exemplo que passa

```text
Título: "Quem paga a conta do aluguel?"
Descrição: "O reajuste do contrato e o peso da moradia no orçamento explicam por que o mesmo aumento atinge famílias de formas diferentes."
Abertura: pergunta direta e tese em dois parágrafos.
Desenvolvimento: 3 seções — o contrato e o índice de reajuste; o peso no orçamento; o que os dados municipais mostram e deixam de fora.
Conclusão: responde quem paga o custo e registra o limite da série.
Fontes: 2 fontes primárias com URL.
Links internos: 2 links contextuais no corpo, um para um conceito e outro para uma análise.
Extensão: 680 palavras, dentro da faixa de análise.
```

Esse exemplo passa porque a estrutura sustenta uma única tese, cada seção tem uma ideia, as fontes estão no nível exigido, os links internos são contextuais e a conclusão fica dentro do que a evidência permite afirmar.

### Exemplo que falha

```text
Título: "Uma reflexão sobre moradia"
Descrição: "O problema do aluguel no Brasil precisa ser discutido com urgência."
Abertura: anuncia o tema sem formular pergunta ou tese.
Desenvolvimento: 2 seções que repetem a mesma denúncia sem apresentar dados ou explicar o mecanismo.
Conclusão: afirma que a medida do governo vai resolver o problema, sem evidência sobre o efeito.
Fontes: nenhuma fonte primária e apenas uma matéria de opinião.
Links internos: um link para a página inicial no rodapé.
Extensão: 1.800 palavras sem justificativa no card.
```

Esse exemplo falha em abertura, foco, conclusão, fontes, links internos e extensão. Não basta ter as seções: cada uma precisa cumprir a função editorial correspondente.

## 5. Templates

- [Template de análise](templates/analise.md)
- [Template de atualidade](templates/atualidade.md)
- [Template de conceito](templates/conceito.md)
