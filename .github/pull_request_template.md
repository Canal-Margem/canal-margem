## Resumo Executivo (Para Auditoria Rápida do Fundador)

- **Objetivo:** <!-- 1-2 frases do que mudou e por quê -->
- **Causa Raiz e Contexto Histórico (`how` & `why`):** <!-- O que causava o problema e por que o código antigo era assim -->
- **Classificação Automática de Risco:** <!-- risk:low | risk:medium | risk:high --> — **Motivo:** <!-- arquivos/fluxos tocados -->

## Decisão Técnica (`arena`)

- **Abordagem Escolhida:** <!-- descrição objetiva; "N/A - risco baixo trivial" quando for o caso -->
- **Alternativas Descartadas:** <!-- por que as opções B e C não foram usadas -->

## Evidências Empíricas de Verificação

- **Verification Skill / Comando Executado:** `<!-- comando exato para reproduzir e validar -->`
- **Resultado Antes vs. Depois:** <!-- logs, métricas de tempo/CPU, saída E2E ou captura de tela -->

## Plano de Rollback Imediato

- **Feature Flag Associada:** <!-- nome da flag ou N/A -->
- **Comando/Procedimento de Revert:** `git revert <commit>` — **Impacto em banco/estado ao reverter:** <!-- Nenhum / Compatível -->

## Checklist Binário Obrigatório (Todos devem ser [x] SIM para liberar Auto-Merge)

- [ ] **SIM:** Ataquei a premissa inicial e confirmei no código real que esta mudança resolve a causa raiz e não apenas o sintoma?
- [ ] **SIM:** Consultei o histórico Git (`why`) para garantir que não estou reintroduzindo um bug antigo?
- [ ] **SIM:** Criei ou executei uma verificação empírica do fluxo real (além de unit tests mockados) e ela passou?
- [ ] **SIM:** Build, Typecheck, Linter e Security Scan rodaram sem nenhum erro ou warning novo?
- [ ] **SIM:** Todas as regras específicas listadas no `REVIEW.md` deste repositório foram conferidas item a item?
- [ ] **SIM:** Um subagente revisor independente (com contexto limpo e em no máximo 3 rodadas) aprovou o diff sem achados BLOCKER/HIGH/MEDIUM abertos?
- [ ] **SIM:** Se classificado como risco alto, a mudança é retrocompatível no estado/banco e está isolada por Feature Flag ou Smoke Test pós-merge?
- [ ] **SIM:** Este PR é atômico e pode ser revertido em 1 minuto sem corromper dados?
