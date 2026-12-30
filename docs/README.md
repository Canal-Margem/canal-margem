# Documentação

Índice por tarefa para carregar só o contexto necessário. O [README principal](../README.md) cobre setup, comandos e publicação.

## Por tarefa

| Se você vai mexer em...                       | Leia                                                                                                                                                                                                                                                                           | Evite carregar                  |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------- |
| Entender o processo do pedido à publicação    | [Do pedido à publicação](04-desenvolvimento-local.md)                                                                                                                                                                                                                          | Detalhes de módulos específicos |
| Texto, pauta ou critério editorial            | [Visão editorial](01-project-vision.md), [Guia de uniformidade](08-guia-editorial.md), templates de [análise](templates/analise.md), [atualidade](templates/atualidade.md) e [conceito](templates/conceito.md) e [Manual de marca](brand/MARGEM_Manual_Marca_Conteudo_Site.md) | Arquitetura e operação          |
| Página pública (UI, conteúdo, SEO, navegação) | [AGENTS.md](../AGENTS.md), [skill de revisão de páginas públicas](../.agents/skills/revisao-paginas-publicas/SKILL.md) e [Experiência do site](02-product-design.md)                                                                                                           | Manual de marca completo        |
| Código, componente, rota, busca ou build      | [Arquitetura técnica](03-technical-architecture.md); [Experiência do site](02-product-design.md) se afetar UX                                                                                                                                                                  | Brand e editorial               |
| PR, revisão, merge ou autonomia               | [Do pedido à publicação](04-desenvolvimento-local.md), [REVIEW.md](../REVIEW.md) e as skills `.opencode/skills/revisao-pr/` e afins                                                                                                                                            | Docs editoriais                 |
| CI, deploy, segurança ou Cloudflare           | [Do pedido à publicação](04-desenvolvimento-local.md) + o workflow/arquivo específico e [Runbooks](07-runbooks.md)                                                                                                                                                             | Docs editoriais                 |
| Arquitetura editorial, árvores e funil        | [ADR de arquitetura editorial](06-arquitetura-editorial.md) e [Auditoria de lacunas](09-auditoria-lacunas.md)                                                                                                                                                                  | Brand e operação                |
| Setup local ou comandos                       | [README principal](../README.md)                                                                                                                                                                                                                                               | Docs longos                     |

## Documentos

- [Visão editorial](01-project-vision.md): propósito e critérios de publicação.
- [Experiência do site](02-product-design.md): páginas, navegação e comportamento esperado.
- [Arquitetura técnica](03-technical-architecture.md): conteúdo, build, busca e descoberta.
- [Do pedido à publicação](04-desenvolvimento-local.md): fluxo completo do pedido à publicação, agentes, skills, validação, revisão, merge e release.
- [ADR do fim da fábrica](05-adr-fim-da-fabrica.md): decisão de abandonar a fábrica e voltar ao fluxo local.
- [ADR de arquitetura editorial](06-arquitetura-editorial.md): nós, arestas, funil, uniformidade, validação e backlog derivado.
- [Runbooks operacionais](07-runbooks.md): deploy e rollback, ruleset, CI vermelha, rotação de tokens e incidente.
- [Guia de uniformidade editorial](08-guia-editorial.md): estrutura, extensão, checklists e exemplos para análise, atualidade e conceito.
- [Auditoria de lacunas do acervo](09-auditoria-lacunas.md): lacunas de conceitos, origens, destinos propostos, deduplicação com issues abertas e detector recorrente.
- [Revisão dos temas e nomenclatura de Entenda](10-revisao-temas-entenda.md): justificativa dos 7 temas, fronteiras e decisão de renomear a seção para Conceitos.
- [Plano de acervo: dez análises por tema](11-plano-acervo-10-por-tema.md): distribuição, clusters, conceitos e critérios da expansão para 10 análises em cada tema.
- [ADR do tema Guerra e soberania](decisions/ADR-tema-guerra-e-soberania.md): criação do oitavo tema, fronteira com os demais e migração da atualidade sobre Cuba.
- [ADR do detector de lacunas](decisions/ADR-detector-lacunas-v5.md): decisões de mascaramento de domínios, deduplicação por rota e verificação.
- [ADR da rota de Conceitos](decisions/ADR-conceitos-rota.md): migração de `/entenda` para `/conceitos`, redirecionamentos e compatibilidade da busca.
- [ADR de instrumentação edge-first](decisions/ADR-instrumentacao-edge-first.md): medição por painéis externos sem script no bundle, ordem privacidade → release → coleta e rollback separado de código e painel.
- [ADR da expansão editorial](decisions/ADR-expansao-editorial.md): PRs sequenciais por tarefa, slugs decididos, invariantes de medida e publicação gated.
- [Manual de marca](brand/MARGEM_Manual_Marca_Conteudo_Site.md): identidade visual, linguagem e vídeos sociais.

## Referências operacionais

- [AGENTS.md](../AGENTS.md): instruções permanentes, SEO, autonomia e autorização.
- [REVIEW.md](../REVIEW.md): regras binárias de revisão, severidade e regressões históricas.
- [CONTRIBUTING.md](../CONTRIBUTING.md): contribuição e Conventional Commits.
- [Skill de revisão de páginas públicas](../.agents/skills/revisao-paginas-publicas/SKILL.md): checklist de páginas públicas.
