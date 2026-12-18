# Documentação

Índice por tarefa para carregar só o contexto necessário. O [README principal](../README.md) cobre setup, comandos e publicação.

## Por tarefa

| Se você vai mexer em...                       | Leia                                                                                                                                                                                          | Evite carregar                     |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Texto, pauta ou critério editorial            | [Visão editorial](01-project-vision.md) e [Manual de marca](brand/MARGEM_Manual_Marca_Conteudo_Site.md)                                                                                       | Fábrica e arquitetura              |
| Página pública (UI, conteúdo, SEO, navegação) | [AGENTS.md](../AGENTS.md), [skill de revisão de páginas públicas](../.agents/skills/revisao-paginas-publicas/SKILL.md) e [Experiência do site](02-product-design.md)                          | Fábrica e manual de marca completo |
| Código, componente, rota, busca ou build      | [Arquitetura técnica](03-technical-architecture.md); [Experiência do site](02-product-design.md) se afetar UX                                                                                 | Brand e fábrica                    |
| PR, revisão, merge, risco ou autonomia        | [Fábrica de software](04-fabrica-de-software.md) e a skill do caso (`.opencode/skills/politica-de-merge/`, `revisao-pr/`, `editorial-margem/`, `decomposicao-backlog/`, `limpeza-pos-merge/`) | Brand e conteúdo                   |
| CI, deploy, segurança, Cloudflare ou Discord  | [Fábrica de software](04-fabrica-de-software.md) + o workflow/arquivo específico, [Runbooks](07-runbooks.md)                                                                                  | Docs editoriais                    |
| Automação da fábrica, agentes, orquestração   | [Plano da fábrica autônoma](05-plano-fabrica-autonoma.md) e [Fábrica de software](04-fabrica-de-software.md)                                                                                  | Brand e conteúdo                   |
| Arquitetura editorial, árvores e funil        | [ADR de arquitetura editorial](06-arquitetura-editorial.md)                                                                                                                                   | Fábrica e brand                    |
| Setup local ou comandos                       | [README principal](../README.md)                                                                                                                                                              | Docs longos                        |

## Documentos

- [Visão editorial](01-project-vision.md): propósito e critérios de publicação.
- [Experiência do site](02-product-design.md): páginas, navegação e comportamento esperado.
- [Arquitetura técnica](03-technical-architecture.md): conteúdo, build, busca e descoberta.
- [Fábrica de software](04-fabrica-de-software.md): agentes, política de merge, Discord e operação.
- [Plano da fábrica autônoma](05-plano-fabrica-autonoma.md): diagnóstico, agentes, orquestração, infraestrutura, fluxos, implantação e ativação. Em 2026-12-14 a execução da fábrica passou para o modo local até validação.
- [ADR de arquitetura editorial](06-arquitetura-editorial.md): nós, arestas, funil, uniformidade, validação e backlog derivado.
- [Runbooks operacionais](07-runbooks.md): deploy e rollback, kill switch, pausa/retomada, rotação de tokens, restauração de D1/R2 e resposta a incidente.
- [Playbook operacional](08-playbook-operacional.md): fases de investigação/verificação/arena, revisão adversarial, auto-merge por risco, auto-revert e memória evolutiva.
- [Manual de marca](brand/MARGEM_Manual_Marca_Conteudo_Site.md): identidade visual, linguagem e vídeos sociais.

## Referências operacionais

- [AGENTS.md](../AGENTS.md): instruções permanentes, SEO, autonomia e autorização.
- [REVIEW.md](../REVIEW.md): regras binárias de revisão, severidade e regressões históricas.
- [CONTRIBUTING.md](../CONTRIBUTING.md): contribuição e Conventional Commits.
- [Skill de revisão de páginas públicas](../.agents/skills/revisao-paginas-publicas/SKILL.md): checklist de páginas públicas.
