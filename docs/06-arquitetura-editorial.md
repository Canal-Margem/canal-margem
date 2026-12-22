# ADR 0001: arquitetura editorial em árvores, funil e uniformidade

> **Status:** aceito em 2026-12-07.
> **Área:** conteúdo, página, SEO e arquitetura.
> **Risco:** low (documentação).
> **Contexto:** acervo com 7 temas, 9 análises, 12 conceitos e 1 atualidade. Conceitos já têm `related` e `relatedArticles`; análises e atualidades têm `tema` e `sources`, mas a conexão entre artigos é só link livre no corpo.

## 1. Contexto

O editorial precisa de três coisas ao mesmo tempo:

1. **Uniformidade de leitura:** todo artigo apresenta, desenvolve e conclui uma ideia, independentemente da complexidade.
2. **Aprofundamento progressivo:** um assunto pode ser mencionado sem ser desenvolvido, e o leitor segue para um texto dedicado.
3. **Fundamentação:** as folhas da navegação chegam a fontes externas confiáveis.

Hoje o site tem tipos de conteúdo (`analises`, `atualidades`, `temas`, conceitos em `src/data/concepts.ts`), mas não tem um grafo editorial explícito nem uma regra verificável de uniformidade.

## 2. Decisões

### 2.1 Nós e arestas

- **Nós de conteúdo:** `analise`, `atualidade` e `conceito`.
- **`aprofundamento`:** aresta dirigida, pai → filho. Representa “este artigo menciona um assunto que é desenvolvido naquele”. É um **DAG**: ciclo é erro.
- **`relacionados`:** aresta não dirigida. Representa conexão lateral entre assuntos ou árvores. Ciclo é permitido e gera backlink.
- **`tema`:** hub de organização, não nível de profundidade. Um nó pode pertencer a um tema e se conectar a outros.
- **`fonte`:** referência terminal externa. Não é nó do grafo; é a base do conhecimento na folha.

### 2.2 Funil de descoberta

```text
Atualidade (porta de entrada)
  → Análise (nó da árvore)
    → Tema (hub de organização)
      → Conceitos (fundamento conceitual)
        → Fonte externa (referência terminal)
```

O funil é orientação de descoberta, não sequência obrigatória. Qualquer nó pode ser a porta de entrada, inclusive por busca externa ou agente de IA. A árvore é o caminho de aprofundamento disponível a partir de qualquer nó.

### 2.3 Uniformidade editorial

Uniformidade é estrutura, não contagem de linhas.

**Análise e atualidade:**

- Abertura que apresenta a pergunta ou tese e por que ela importa.
- 2 a 4 seções de desenvolvimento, uma ideia por seção.
- Conclusão explícita, ligada ao manifesto e à evidência apresentada.
- Pelo menos 2 fontes externas com URL, preferindo a primária.
- Pelo menos 2 links internos contextuais no corpo.
- Faixa-alvo de extensão a definir; exceção precisa de justificativa no card. Proposta inicial: 1.200 a 2.500 palavras.

**Conceito (Conceitos):**

- Definição, relevância, interpretação, exemplo, limites e “o que acompanhar”.
- Pelo menos 2 fontes externas específicas.
- Pelo menos 2 análises relacionadas e conceitos próximos.
- Diferencia o que a medida observa, o que deixa de fora e o que não permite concluir.

**Atualidade:** separa fato confirmado, interpretação e expectativa; informa período e data de apuração.

### 2.4 Regras de validação no build

1. Todo alvo de `aprofundamento` e `relacionados` existe e é um nó público.
2. `aprofundamento` não tem ciclo e não aponta para si mesmo.
3. `relacionados` é simétrico: se A relaciona B, B relaciona A (o build pode gerar o backlink).
4. Toda `fonte` externa tem rótulo e URL.
5. Todo `tema` existe em `src/content/temas.json`.
6. Nó sem nenhuma aresta é listado como **órfão**; no início é aviso, depois vira erro.
7. Link interno no corpo para rota de conteúdo inexistente é registrado como **lacuna**, não como erro de build.
8. Toda página preserva canonical, metadados sociais, JSON-LD aplicável, sitemap e `robots.txt` coerentes.
9. Mudança de URL publicada exige redirecionamento permanente e atualização dos links internos.

### 2.5 Nomenclatura

- `Entenda` manteve a URL `/entenda` nesta fase; a decisão posterior do card #35 renomeou a seção para **Conceitos** em `/conceitos`, com migração 301 registrada em [Revisão dos temas](10-revisao-temas-entenda.md).
- Os 7 temas serão revisados em card próprio; nenhum rename entra no M1.

### 2.6 Lacunas e backlog

Uma **lacuna** é:

- link interno para assunto que ainda não tem nó; ou
- conceito citado repetidamente sem página própria.

O detector **propõe** ao Curador. Nunca cria issue sozinho. A primeira rodada é auditoria manual do acervo; a automação vem depois.

## 3. Consequências

- O schema de conteúdo ganha campos opcionais de grafo; o build ganha validação.
- As páginas ganham blocos de aprofundamento e backlinks.
- O SEO ganha links internos consistentes; qualquer rename preserva redirect.
- O Curador ganha uma fonte objetiva de backlog: lacunas detectadas.
- O acervo atual precisa ser migrado aos poucos, sem quebrar URLs.
- O modelo de grafo precisa conviver com links livres no corpo; a divergência entre frontmatter e corpo é sinalizada, não bloqueada no início.

## 4. Critérios de aceite

- [x] Define nó e aresta.
- [x] Diz onde Análises entra no funil.
- [x] Decide relações explícitas e links no corpo.
- [x] Define ciclos: proibidos em `aprofundamento`, permitidos em `relacionados`.
- [x] Traduz uniformidade em regra verificável, sem limite rígido de linhas.
- [x] Define folha e ligação com fontes externas.
- [x] Preserva a regra permanente de SEO e prevê redirect.
- [x] Lista lacunas do acervo como insumo do backlog.

## 5. Backlog derivado

| #   | Card                                                        | Tipo      | Risco         | Depende de |
| --- | ----------------------------------------------------------- | --------- | ------------- | ---------- |
| 1   | ADR: arquitetura editorial em árvores, funil e uniformidade | doc       | low           | —          |
| 2   | Guia de uniformidade e template de artigo                   | doc       | low           | 1          |
| 3   | Schema de relações de aprofundamento                        | código    | high          | 1          |
| 4   | Navegação de aprofundamento e backlinks                     | código/UI | high          | 3          |
| 5   | Validação de árvore no build (órfãos, alvos, ciclos)        | teste     | medium        | 3          |
| 6   | Auditoria de lacunas do acervo atual                        | conteúdo  | medium        | 1          |
| 7   | Detector de lacunas e alimentação do Curador                | código    | medium        | 3, 6       |
| 8   | Revisão dos 7 temas e nomenclatura de Entenda               | produto   | low; URL alta | 1          |

## 6. Questões em aberto

- Faixa-alvo de palavras por tipo de texto.
- Se atualidades são nós permanentes da árvore ou apenas portas de entrada.
- Se conceito e análise compartilham o mesmo grafo ou dois grafos conectados.
- Nome visível de “Entenda”.
- Se os 7 temas serão mantidos, renomeados ou reorganizados.

## 7. Evolução

Este ADR é um registro. Mudança de decisão cria um novo ADR, não reescreve este. Mudança de skill ou guardrail continua sendo `risk:high`.
