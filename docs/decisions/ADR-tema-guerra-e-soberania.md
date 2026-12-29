# ADR — Tema Guerra e soberania

- **Status:** aceito em 2026-12-29.
- **Área:** editorial, navegação e conteúdo.
- **Risco:** high (rota pública de tema, conteúdo e testes).
- **Contexto:** a atualidade sobre o bombardeio dos EUA a Cuba (28/12/2026) foi publicada em `vida-cotidiana` porque os sete temas existentes têm escopo doméstico. A série sobre Cuba e a cobertura de imperialismo, militarismo, bloqueios e soberania pedem um hub próprio.

## Decisão

Criar o oitavo tema **Guerra e soberania** (`/temas/guerra-e-soberania/`), com pergunta "Quem decide a guerra — e quem paga por ela?" e resumo sobre militarismo, imperialismo, bloqueios e resistência.

A decisão registrada em [Revisão dos temas](../10-revisao-temas-entenda.md) de manter sete temas valia para aquela etapa; este ADR a amplia sem alterar os temas existentes. A atualidade `ataque-dos-eua-a-cuba` é migrada de `vida-cotidiana` para o novo tema, mantendo URL, título, data e canonical.

### Fronteira com os demais temas

| Tema                  | Escopo                                                        | Fronteira com Guerra e soberania                                                                                                                                           |
| --------------------- | ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Trabalho              | Jornada, salários, informalidade, organização coletiva        | Condições de trabalho em geral ficam aqui; a economia da indústria militar e a coerção estatal entram em Guerra e soberania                                                |
| Custo de vida         | Preços, inflação, orçamento familiar e poder de compra        | Efeitos de bloqueios e sanções sobre preços podem ser tema de Custo de vida; a origem política do bloqueio, a soberania e a economia de guerra ficam em Guerra e soberania |
| Habitação             | Aluguel, déficit habitacional, acesso à moradia               | Sem sobreposição temática; conflitos por terra e território entram em Guerra e soberania quando o objeto for soberania ou ocupação                                         |
| Cidade                | Mobilidade, transporte, investimento urbano e acesso à cidade | Sem sobreposição temática; infraestrutura militar e territorial entra em Guerra e soberania                                                                                |
| Tecnologia e trabalho | Plataformas, gestão algorítmica e remuneração por tarefa      | Tecnologia de uso civil e regras de trabalho ficam no tema próprio; tecnologia militar, drones e indústria bélica entram em Guerra e soberania                             |
| Tributação            | Arrecadação, progressividade, orçamento público               | O orçamento militar é analisado como escolha política e econômica, ligado a `orcamento-publico`                                                                            |
| Vida cotidiana        | Efeitos de decisões econômicas no cotidiano                   | Guerra, bloqueio e soberania têm objeto próprio; quando o foco for a vida cotidiana sob sanções, o texto dialoga com este tema sem substituí-lo                            |

## Consequências

- `src/content/temas.json` recebe o tema `guerra-e-soberania` com `order: 8`;
- a capa do tema é uma foto nova e licenciada em `src/data/photos.ts`;
- `tests/themes.spec.ts` e `tests/search.spec.ts` passam a contar oito temas;
- a descrição da página `/temas` e o manual de marca listam o novo tema;
- a página do tema nasce com a atualidade sobre Cuba e recebe as análises da série.

## Critérios de aceite

- [x] Tema visível em `/temas` e rota `/temas/guerra-e-soberania/` com canonical e descrição;
- [x] Atualidade de Cuba listada no novo tema sem mudança de URL ou título;
- [x] Testes de temas, busca, acessibilidade e auditoria pública verdes;
- [x] Documentação vigente atualizada sem reescrever registros históricos.
