# Auditoria de lacunas do acervo editorial

Auditoria manual do acervo na `main` em 21 de dezembro de 2026 (commit `9188109`), conforme o [ADR de arquitetura editorial](06-arquitetura-editorial.md) e a issue #33. O acervo tem 7 temas, 9 análises, 11 conceitos em `src/data/concepts.ts` e 1 atualidade. O ADR registra 12 conceitos; a contagem real na `data` é 11.

O objetivo é produzir uma proposta de backlog para o Curador, sem criar issues automaticamente. As contagens são ocorrências no corpo dos textos, sem frontmatter e sem destinos de URL, encontradas por busca textual insensível a maiúsculas e títulos de seção; o plural regular entra apenas quando o termo pesquisado está indicado com `(s)` (por exemplo, `orçamento(s)`), e formas irregulares ou derivadas não entram.

A prioridade combina frequência, número de textos e cobertura do tema: **alta** para termos recorrentes em vários textos e centrais para uma pauta; **média** para recorrência concentrada ou importante para um tema com pouco texto; **baixa** para apoio metodológico ou explicação já contida em verbete existente. A decisão final permanece com o Curador.

## Resultado geral

- **Links internos quebrados:** nenhum link interno do corpo aponta para rota inexistente. O build e o `pnpm audit:public` passam; o validador do grafo também não registrou lacuna de rota no acervo atual.
- **Temas sem texto:** nenhum. A cobertura é desigual: Trabalho, Custo de vida, Habitação, Cidade e Tecnologia e trabalho têm 1 texto cada; Tributação tem 2; Vida cotidiana tem 3. Essa discussão de escopo pertence ao #35 e não vira card duplicado aqui.
- **Conceitos citados sem página própria:** há seis candidatos com recorrência suficiente para proposta (abaixo), além de assuntos avaliados e descartados como verbete separado.

## Propostas de backlog

### 1. Conceito: Jornada de trabalho

- **Origem e trecho:**
  - `src/content/analises/um-dia-de-descanso-nao-basta.md:34` — “O ganho de tempo depende de como a jornada é distribuída.”
  - `src/content/analises/um-dia-de-descanso-nao-basta.md:36` — “Por isso, a redução da jornada precisa ser acompanhada de escala previsível, pausas e fiscalização.”
  - `src/content/analises/quem-controla-a-fila-do-app.md:26` — “a promessa de autonomia precisa ser avaliada junto com jornada, renda por hora e proteção social”.
  - `src/content/analises/duas-horas-por-dia.md:22` — “O tempo que fica fora da jornada”.
  - `src/content/analises/economia-e-gente.md:30` — “é preciso observar distribuição por faixas, mediana, emprego, jornada, renda real e acesso a serviços”.
- **Frequência:** 12 ocorrências de `jornada(s)` no corpo de 4 análises.
- **Destino proposto:** novo conceito `/conceitos/jornada-de-trabalho`, explicando duração, escala, pausas e descanso, horas extras e negociação coletiva, com links para as análises acima.
- **Prioridade:** alta.
- **Deduplicação:** nenhuma issue aberta propõe este verbete; a revisão dos 7 temas (#35), incluindo o hub Trabalho, não cria este nó.

### 2. Conceito: Orçamento público

- **Origem e trecho:**
  - `src/content/analises/como-o-orcamento-vira-politica.md:20` — “O orçamento é o plano anual que prevê quanto o governo espera arrecadar e autoriza quanto poderá gastar em diferentes áreas.”
  - `src/content/analises/como-o-orcamento-vira-politica.md:26` — “O planejamento federal usa três instrumentos. O Plano Plurianual (PPA)… A Lei de Diretrizes Orçamentárias (LDO)… A Lei Orçamentária Anual (LOA)…”
  - `src/content/analises/quem-decide-a-politica-economica.md:44` — “PPA, LDO e LOA seguem para análise do Congresso”.
  - `src/content/atualidades/trabuco-na-fazenda.md:46` — “o orçamento federal é proposto pelo Executivo, analisado e aprovado pelo Congresso”.
- **Frequência:** 29 ocorrências do termo comum `orçamento(s)` no corpo de 7 textos (6 análises e 1 atualidade): 9 em `como-o-orcamento-vira-politica.md`, 6 em `quem-decide-a-politica-economica.md` (não conta o nome próprio “Ministério do Planejamento e Orçamento”), 4 em `trabuco-na-fazenda.md`, 4 em `a-inflacao-nao-pesa-igual.md`, 3 em `quem-paga-a-conta.md`, 2 em `duas-horas-por-dia.md` e 1 em `um-dia-de-descanso-nao-basta.md`; a contagem inclui plural regular e títulos de seção.
- **Destino proposto:** novo conceito `/conceitos/orcamento-publico`, cobrindo receitas, despesas, PPA/LDO/LOA, execução, fiscalização e escolhas distributivas; linkar a partir de `como-o-orcamento-vira-politica.md` e `quem-decide-a-politica-economica.md`.
- **Prioridade:** alta.
- **Deduplicação:** não há issue aberta correspondente; a revisão dos 7 temas (#35), incluindo o hub Tributação, pode absorver a navegação, mas não o verbete.

### 3. Conceito: Tributos e regressividade

- **Origem e trecho:**
  - `src/content/analises/quem-paga-a-conta.md:20` — “Imposto não é uma conta que chega separada para cada pessoa. Parte aparece diretamente no contracheque ou na declaração de renda; outra parte está embutida no preço…”
  - `src/content/analises/quem-paga-a-conta.md:24` — “Esse efeito é chamado de regressividade.”
  - `src/content/analises/quem-paga-a-conta.md:30` — “Há tributos sobre renda, lucro, propriedade e patrimônio, com regras e bases diferentes.”
  - `src/content/atualidades/trabuco-na-fazenda.md:46` — “O Ministério da Fazenda tem responsabilidades importantes sobre tributos…”.
  - `src/content/analises/como-o-orcamento-vira-politica.md:46` — “elevar um tributo sobre consumo tem efeitos distintos de cobrar mais de rendas e patrimônios elevados”.
- **Frequência:** 20 ocorrências somando `tributo(s)` e `imposto(s)` no corpo de 5 textos; `regressividade` aparece de forma explícita em `quem-paga-a-conta.md:24`.
- **Destino proposto:** novo conceito `/conceitos/tributos` (alternativa de slug mais estreito: `/conceitos/regressividade-tributaria`), distinguindo tributos diretos e indiretos, progressividade e regressividade, e ligando à análise `quem-paga-a-conta.md`.
- **Prioridade:** alta.
- **Deduplicação:** não há issue aberta para o verbete; a revisão dos 7 temas (#35), incluindo o hub Tributação, não cria este nó.

### 4. Conceito: Aluguel e moradia

- **Origem e trecho:**
  - `src/content/analises/o-preco-do-aluguel.md:17` — “Nas cidades brasileiras, domicílios vagos coexistem com famílias sem moradia adequada ou pressionadas pelo aluguel.”
  - `src/content/analises/o-preco-do-aluguel.md:19` — “O componente mais numeroso foi o ônus excessivo com aluguel urbano: 3.587.777 domicílios.”
  - `src/content/analises/o-preco-do-aluguel.md:29` — “Quando o aluguel sobe mais rápido que a renda, a moradia absorve uma parcela maior do salário.”
  - `src/content/analises/duas-horas-por-dia.md:18` — “Esse custo depende também de onde a moradia cabe no orçamento”.
  - `src/content/analises/a-inflacao-nao-pesa-igual.md:30` — “Se comida, aluguel, energia e transporte já consomem quase toda a renda…”.
- **Frequência:** 12 ocorrências de `aluguel` em 3 análises e 17 de `moradia` em 5 análises; `déficit habitacional` aparece 2 vezes em `o-preco-do-aluguel.md`.
- **Destino proposto:** novo conceito `/conceitos/aluguel`, explicando ônus excessivo, reajuste, déficit habitacional e domicílios vagos como medidas distintas; absorver “déficit habitacional” como seção do verbete em vez de criar card separado.
- **Prioridade:** média.
- **Deduplicação:** não há issue aberta; a revisão dos 7 temas (#35), incluindo o hub Habitação, pode absorver a navegação.

### 5. Conceito: Trabalho por aplicativo

- **Origem e trecho:**
  - `src/content/analises/quem-controla-a-fila-do-app.md:18` — “Um aplicativo pode parecer apenas uma ferramenta que conecta cliente e trabalhador. Na prática, a plataforma também organiza o acesso às tarefas…”
  - `src/content/analises/quem-controla-a-fila-do-app.md:26` — “a promessa de autonomia precisa ser avaliada junto com jornada, renda por hora e proteção social”.
  - `src/content/analises/quem-controla-a-fila-do-app.md:38` — “A classificação estatística do IBGE identifica trabalho realizado por meio de plataformas; ela não decide se há vínculo de emprego”.
- **Frequência:** 11 ocorrências somando `aplicativo(s)` (4) e `plataforma(s)` (7) no corpo de 1 análise; o tema Tecnologia e trabalho tem apenas esse texto e nenhum conceito.
- **Destino proposto:** novo conceito `/conceitos/trabalho-por-aplicativo`, separando classificação estatística, controle algorítmico, custos do trabalho e vínculo; ligar à análise e ao verbete `informalidade`.
- **Prioridade:** média.
- **Deduplicação:** não há issue aberta; a análise existente não é duplicata, mas o verbete cria o nó de aprofundamento que falta ao tema.

### 6. Conceito: POF (Pesquisa de Orçamentos Familiares)

- **Origem e trecho:**
  - `src/content/analises/a-inflacao-nao-pesa-igual.md:22` — “Os primeiros resultados da POF 2024–2025 ajudam a dimensionar essa diferença.”
  - `src/content/analises/a-inflacao-nao-pesa-igual.md:38` — “A POF também não substitui o IPCA: é uma pesquisa sobre rendimentos, despesas e condições de vida”.
  - `src/content/analises/economia-e-gente.md:36` — “a POF descreve como rendas e patrimônio aparecem nos domicílios; as Contas Nacionais registram produção e renda em outro sistema estatístico”.
  - `src/content/analises/quem-paga-a-conta.md:26` — “O Ipea analisou a distribuição dos tributos indiretos a partir de dados da POF 2017–2018.”
- **Frequência:** 5 ocorrências de `POF` no corpo de 3 análises.
- **Destino proposto:** novo conceito `/conceitos/pof` ou seção metodológica equivalente em `/conceitos/como-ler-os-dados`, explicando renda, despesa e patrimônio das famílias e a diferença em relação ao IPCA e às Contas Nacionais.
- **Prioridade:** baixa.
- **Deduplicação:** não há issue aberta; se o Curador preferir evitar verbete metodológico, o destino alternativo é `como-ler-os-dados`.

## Avaliados e não convertidos em card

- **IPCA:** 3 ocorrências em `a-inflacao-nao-pesa-igual.md`, mas já explicado no verbete `inflacao` (`src/data/concepts.ts:65-80`) e sustentado pelo painel do IBGE. Proposta: manter como seção do verbete e reforçar o link interno quando houver atualização, sem página própria por enquanto.
- **Meta de inflação e Copom:** 3 ocorrências de “meta de inflação” em 2 textos e 1 de “Copom” em `quem-decide-a-politica-economica.md`; o verbete `selic` já define Copom e meta da Selic. Proposta: ampliar a explicação dentro de `selic`/`inflacao`, sem novo nó por enquanto.
- **Déficit habitacional:** 2 ocorrências em `o-preco-do-aluguel.md`; fica dentro da proposta de Aluguel e moradia para evitar página curta e sobreposição.
- **Cobertura dos 7 temas e nome da seção de conceitos:** já é escopo da issue #35; não gerar card duplicado.
- **Automação do detector de lacunas:** já é escopo da issue #34; esta auditoria entrega a proposta manual que a antecede.

## Detector recorrente

O detector da issue #34 automatiza a leitura de links internos e menções sem criar issues:

```bash
node scripts/detectar-lacunas.mjs --limite 10
```

Ele lê as análises em `src/content/analises/`, as atualidades em `src/content/atualidades/`, os conceitos em `src/data/concepts.ts`, os assuntos acompanhados em `scripts/lacunas-assuntos.json` e consulta `gh issue list --state open` (até 1000 issues; se atingir o teto, aborta por possível truncamento) antes de propor. Requer `gh` autenticado. Lacunas com issue aberta correspondente são descartadas; a saída mostra no máximo `--limite` propostas ordenadas por prioridade e frequência, com o número de propostas omitidas no resumo e no campo `omitidas` do JSON (`--json`). Sem prioridade explícita no JSON, a regra é: **alta** para link sem nó, 8 ou mais ocorrências ou 3 ou mais arquivos; **média** para 2 ou mais ocorrências; **baixa** caso contrário. O nome do assunto também entra nos termos contados. As contagens seguem os termos configurados no JSON e podem diferir da auditoria manual porque o detector mascara menções dentro de links, imagens, código e comentários HTML, conta links como ocorrência própria e trata plurais/nomes próprios conforme os termos configurados. Se a consulta ao GitHub falhar, o stdout vier vazio/inválido ou um diretório/arquivo obrigatório faltar, o comando aborta sem gerar proposta; ele nunca chama `gh issue create` nem altera o repositório.

## Limites

A contagem textual é um ponto de partida: nomes alternativos, plurais e termos correlatos podem alterar a frequência. Esta auditoria não cria issues, não altera verbetes nem decide prioridade final; cada proposta acima deve ser aprovada pelo Curador antes de virar card.
