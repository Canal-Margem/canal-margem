# Playbook operacional de engenharia, verificação e auto-merge

Protocolo obrigatório para agentes do Canal Margem em operação solo 100% autônoma com
auto-merge. O humano define o objetivo de negócio; os agentes investigam, implementam,
verificam, revisam e fazem merge conforme as travas abaixo. Regras específicas do
repositório continuam em [AGENTS.md](../AGENTS.md) e [REVIEW.md](../REVIEW.md).

## Princípios inegociáveis

1. **Verificação > geração (regra dos 70%).** A maior parte do esforço vai para reproduzir
   o estado real, executar fluxos completos, coletar evidências e validar. Teste unitário
   mockado, sozinho, não comprova o fluxo.
2. **Nova pergunta de revisão.** Como não há leitura humana linha a linha antes do merge,
   responda: "o que pode dar errado nesta mudança e qual checagem automática ou trava de
   runtime isola essa falha?".
3. **Critérios binários.** Nada de "parece seguro" ou "ficou mais limpo". Todo requisito
   vira SIM/NÃO verificável por execução ou inspeção objetiva, no checklist do PR e em
   `REVIEW.md`.
4. **Ambição estrutural.** Antes de codificar, ataque a premissa contra o código real e
   busque a causa raiz; não aplique remendo de 10%.
5. **Autonomia auditável.** O PR auto-mergeado deixa evidências, justificativa, decisão da
   arena, plano de revert e instruções imediatas de desfazer. Ação externa irreversível
   fora do Git (deploy em produção, e-mail em massa, cobrança real) continua fora dos testes
   de agente e sujeita à autorização vigente.

## Fases obrigatórias

### Fase 0 — ataque à premissa

Liste as suposições, valide cada uma no código real e pergunte onde está o erro fatal da
abordagem. Se o pedido tiver premissa incorreta, ajuste a estratégia e registre a decisão
no PR.

### Fase 1 — investigação dupla (`how` + `why`)

Use a skill [`investigacao-how-why`](../.opencode/skills/investigacao-how-why/SKILL.md).
Rastreie o caminho real de execução e consulte `git log`/`git blame` no trecho afetado.
A mudança não pode desfazer garantia histórica nem gerar efeito cascata.

### Fase 2 — reprodução empírica

Use [`verificacao-empirica`](../.opencode/skills/verificacao-empirica/SKILL.md). Em bug,
reproduza antes da correção. Em feature, defina o fluxo de ponta a ponta e casos de borda.
Crie ou reutilize script, teste de integração/E2E, sandbox ou skill reutilizável. Cole
comando e resultado real no PR.

### Fase 3 — arena (condicional por risco)

Use [`arena-solucoes`](../.opencode/skills/arena-solucoes/SKILL.md) para bug não trivial,
gargalo de performance ou mudança de risco médio/alto: gere três abordagens, compare
trade-offs, escolha uma e registre por que as outras duas foram descartadas no PR.

### Fase 4 — implementação e evidência

Diff atômico e focado; suíte local (`pnpm check`, testes, `build`, `audit:public`,
`test:e2e`, `factory:test`); checklist binário item a item; provas concretas no PR (logs,
tempo/CPU antes/depois, status HTTP, E2E ou screenshot). Qualquer NÃO obrigatório corrige
antes do merge.

## Revisão independente e antiloop

Use [`revisao-pr`](../.opencode/skills/revisao-pr/SKILL.md).

- **Contexto limpo:** o revisor recebe apenas diff, contexto dos arquivos, `REVIEW.md`, card
  e evidências; nunca o histórico de raciocínio do autor.
- **Postura adversarial:** assuma que o diff contém defeitos reais e encontre-os.
- **Votação:** risco baixo = 1 revisor; médio = 2 revisores independentes com focos
  distintos; alto = consenso estrito com um revisor de outra família de modelo (primário
  DeepSeek V4.1 Flash 1214; cruzado Muse Ember 1.1 via OpenCode Go). Se o modelo cruzado não estiver
  disponível, o alto risco fica bloqueado (fail-closed).
- **Filtro de estilo:** comentário puramente estético é proibido; pertence ao linter.
- **Severidade:** `BLOCKER`, `HIGH`, `MEDIUM`, `LOW`. Só LOW não bloqueia.
- **`[PRE-EXISTING]`:** problema antigo adjacente que o PR não introduziu não bloqueia;
  pode virar issue futura.
- **Resolução obrigatória:** o merge fica travado enquanto houver achado BLOCKER/HIGH/MEDIUM
  aberto. Fecha-se com commit de correção ou justificativa técnica objetiva validada pelo
  revisor na rodada seguinte.
- **Segurança:** revisão obrigatória de segredos, injeção, auth/autorização e dependências,
  apoiada em secret scanning/push protection, CodeQL e OSV.

### Travas antiloop

1. **Máximo de 3 rodadas.** Na terceira ainda aberta, o PR vira `needs-rethink`/rascunho;
   nunca force-merge. Pode tentar uma vez a segunda melhor opção da arena em branch limpa;
   se falhar, estaciona para humano.
2. **Diff incremental:** rodada 1 revisa 100%; rodadas 2+ revisam só o diff novo e a
   resolução dos pontos anteriores.
3. **Por classe de erro:** agrupar achados da mesma classe para correção em lote.
4. **Sem repetição:** proibido reabrir item corrigido ou justificado validamente.
5. **Invalidação por commit:** todo commit novo reinicia checks e aprovações do SHA anterior.

## Matriz de risco e auto-merge

O classificador determinístico lê os arquivos e o tamanho do diff; a label do agente pode
subir o risco, nunca derrubar. Caminho desconhecido é `high`. **Todas as categorias são
elegíveis para auto-merge**, com exigências proporcionais:

| Nível     | Entram                                                                                                                                                                        | Exigências automáticas antes e depois do merge                                                                                                                                                                                                    |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Baixo** | documentação, textos, estilos isolados, testes, refatoração interna sem contrato, código inativo atrás de flag desligada                                                      | CI completo verde, 1 revisor independente, security scan sem achado, checklist 100% SIM; CI da `main` verde                                                                                                                                       |
| **Médio** | feature ativa ao usuário, correção de bug de produto, mudança de estado/API interna, query comum                                                                              | tudo do baixo + verificação empírica do fluxo + 2 revisores independentes (lógica vs. contratos/bordas) + arena quando complexo/performance + plano de revert testado/descrito no PR                                                              |
| **Alto**  | auth/permissões, pagamentos, migração destrutiva, CI/CD, dependências core, governança de IA (`AGENTS.md`, `CLAUDE.md`, `REVIEW.md`, skills), SEO/layout e páginas editoriais | tudo do médio + consenso cruzado multi-modelo com tolerância zero a alerta de segurança/perda de dados + feature flag de build/expand-contract para comportamento (ou justificativa explícita em governança/CI) + smoke pós-merge com auto-revert |

**Trava especial de auto-modificação:** ao editar arquivos que controlam o comportamento dos
próprios agentes (`AGENTS.md`, `CLAUDE.md`, `REVIEW.md`, skills) ou pipelines de CI, nunca
afrouxar regra de segurança, remover check obrigatório ou desativar auto-revert sem
instrução explícita do responsável no prompt original. A revisão independente e os gates de
governança cobram essa trava.

## Rede de segurança pós-merge

1. **Commits atômicos e reversíveis:** merge por squash para que um `git revert <sha>`
   desfaça 100% da mudança.
2. **Auto-revert automático:** CI/smoke da `main` vermelho dispara um PR de revert exato
   pelo GitHub App, priorizado, sem bypass do ruleset. Se o CI global estiver indisponível,
   o revert recebe `hold` e alerta; não se contorna o ruleset.
3. **Circuit breaker / freio dinâmico:** 2+ reverts automáticos em 24h no mesmo módulo
   elevam temporariamente os PRs daquele módulo para rigor de risco alto até a causa virar
   regra em `REVIEW.md` e teste de regressão.
4. **Preservação do modelo mental:** o PR mantém resumo arquitetural conciso e decisão da
   arena; quando o responsável pedir "me explique o módulo X", gerar explainer a partir do
   estado real do código, destacando fluxo, decisões recentes e pontos de atenção.
5. **Feature flag em site estático:** usar flag de build (`astro:env`/variável de ambiente)
   e expand/contract para URLs e conteúdo. Não criar serviço de flag em runtime para um
   site cujas mudanças só chegam à produção por release.

## Memória evolutiva

- Erro recorrente (2+ vezes) ou revert → nova regra binária em `REVIEW.md` + teste de
  regressão permanente. Regras devem dizer o que verificar e o que o revisor pode ignorar.
- Bug real vira caso de evals/testes; mudança em prompt/skill passa contra os casos
  históricos sem gerar falso positivo em código limpo.

## Template obrigatório de PR

Nenhum PR recebe auto-merge sem preencher integralmente
[.github/pull_request_template.md](../.github/pull_request_template.md): resumo executivo
com causa raiz `how`/`why` e risco, decisão técnica da arena, evidências empíricas,
plano de rollback e checklist binário todos SIM.

## Decisões operacionais fixas deste repositório

- **Auto-revert:** PR de revert pelo GitHub App, sem bypass do ruleset. O App já tem
  `Actions: read`, `Contents: write` e `Pull requests: write`; o evento é `workflow_run`.
  `GITHUB_TOKEN` não serve porque PR criado por ele exige aprovação humana para rodar
  workflows.
- **Revisão cruzada:** DeepSeek V4.1 Flash 1214 (primário) + Muse Ember 1.1 (cruzado) via OpenCode Go,
  compartilhando a mesma chave e allowance. Modelo cruzado indisponível = alto risco
  bloqueado.
- **Feature flag:** build-time via Astro + expand/contract; sem flag de runtime.
- **Deploy:** merge não publica; produção continua exigindo release autorizada
  `site-*`/`fabrica-*`, com smoke pós-deploy existente.
