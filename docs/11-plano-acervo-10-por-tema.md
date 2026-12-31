# Plano de acervo: dez análises por tema

- **Data:** 2026-12-30.
- **Objetivo:** igualar os oito temas em **10 análises permanentes cada**, sem contar atualidades como parte da cota.
- **Meta:** 45 análises novas em `src/content/analises/`, chegando a 80 análises no total, 10 por tema. As duas atualidades existentes permanecem como portas de entrada e bônus editorial.

## Critério editorial

1. Classe trabalhadora como sujeito: cada texto pergunta quem decide, quem trabalha, quem paga e quem se apropria do resultado.
2. Fato antes da tese: pelo menos duas fontes externas por análise, com preferência por fontes primárias oficiais; nenhum dado numérico é afirmado sem conferência.
3. Ponto de vista explícito, sem falsa equivalência entre interesses de quem vive do salário e de quem concentra capital; limites e contra-argumentos entram no texto.
4. Estrutura de análise do [guia de uniformidade](08-guia-editorial.md): abertura com pergunta/tese, 2 a 4 seções, conclusão explícita, pelo menos dois links internos contextuais no corpo e 550–900 palavras.
5. Fronteiras dos temas preservadas conforme a [revisão dos temas](10-revisao-temas-entenda.md): Habitação trata do direito à moradia; Cidade, do território e dos serviços; Tecnologia e trabalho é recorte de plataformas e algoritmos; Vida cotidiana é lente transversal.

## Distribuição

| Tema                  | Análises antes |  Novas | Depois |
| --------------------- | -------------: | -----: | -----: |
| Trabalho              |              8 |      2 |     10 |
| Custo de vida         |              3 |      7 |     10 |
| Habitação             |              1 |      9 |     10 |
| Cidade                |              1 |      9 |     10 |
| Tecnologia e trabalho |              1 |      9 |     10 |
| Tributação            |              4 |      6 |     10 |
| Vida cotidiana        |              9 |      1 |     10 |
| Guerra e soberania    |              8 |      2 |     10 |
| **Total**             |         **35** | **45** | **80** |

## Clusters de conhecimento

- **Preço, renda e consumo:** `cesta-basica-quanto-custa-viver`, energia elétrica, combustível, alimentação fora, celular/internet, salário real, dívida doméstica; âncoras nos conceitos de inflação, renda real, POF, necessidade, salário mínimo e endividamento.
- **Moradia e direito à cidade:** nove análises de Habitação (déficit, vazios, favelas, ocupações, Minha Casa Minha Vida, financiamento, cortiços, locação social, regularização fundiária) e nove de Cidade (tarifa zero, trilhos, segregação, caminhar/pedalar, acidentes, saneamento, catadores, calor/sombra, praça/lazer).
- **Salário, jornada e organização:** terceirização e rotatividade completam Trabalho e conectam-se a sindicato, jornada, cuidado e salário mínimo.
- **Plataformas e controle algorítmico:** renda, vínculo, nota/bloqueio, custos, tempo logado, dados, IA, organização coletiva e teletrabalho completam Tecnologia e trabalho.
- **Quem financia o Estado:** imposto de renda, herança, renúncia/sonegação, reforma do consumo, ICMS e grandes fortunas completam Tributação.
- **Imperialismo, força e soberania:** Otan e bases militares ampliam Guerra e soberania para além de Cuba.

## Grafo e conceitos

- Os 45 textos serão ligados a conceitos existentes via `aprofundamento` e a análises existentes e novas via `relacionados`; os textos anteriores receberão os backlinks correspondentes, e as atualidades serão conectadas aos novos nós de análise.
- Quatro conceitos novos (sindicalismo, cesta básica, gestão algorítmica, direito à cidade) e seis conceitos de apoio (terceirização, mobilidade urbana, especulação imobiliária, reforma tributária, justiça fiscal, Otan) serão adicionados a `src/data/concepts.ts`.
- O grafo é validado pelo build (`src/lib/content.ts` e `src/lib/editorial-graph.ts`): alvos inexistentes e ciclos em `aprofundamento` derrubam o build; textos órfãos são reportados como aviso.
- Cada análise nova deve receber capa única no banco `src/data/photos.ts`, com `assuntos` contendo o `coverAssunto` declarado.

## Verificação

- `pnpm check`, `pnpm test:unit`, `pnpm build`, `pnpm audit:public` e os testes de navegador relevantes devem passar no commit de consolidação.
- A auditoria pública confere, no HTML gerado, as duas fontes externas e os dois links internos de cada análise, além de metadados, canonical, JSON-LD e sitemap.
- Números e fontes externas desta entrega foram tratados no nível institucional e normativo; a conferência de dados conjunturais continua sendo etapa editorial antes de qualquer atualização substantiva.
