---

name: Verificação empírica
description: Reproduz o problema antes da correção, valida o fluxo real de ponta a ponta e coleta evidência antes/depois para o PR.
---

# Verificação empírica

Testes unitários mockados não bastam sozinhos: eles tendem a espelhar a implementação. Antes
de declarar pronto, produza evidência executável do fluxo real.

## Fluxo

1. **Antes da correção (bug):** execute o teste, script, E2E, sandbox ou chamada HTTP que
   reproduz o erro. Registre comando e saída.
2. **Nova feature:** defina o fluxo completo, incluindo entrada real, sucesso, caso de borda
   e erro relevante.
3. **Implementação:** mantenha o diff focado.
4. **Depois:** rode a mesma verificação e compare com o estado anterior.
5. **Colete no PR:** comando exato, saída/métricas/tempo/URL/screenshot e limitações
   (o que não foi possível verificar localmente).

## Matriz mínima de comandos

| Mudança                                  | Verificação obrigatória                                           |
| ---------------------------------------- | ----------------------------------------------------------------- |
| Docs, texto, copy                        | `pnpm check`                                                      |
| Página, componente, conteúdo, SEO        | `pnpm build && pnpm audit:public` + `pnpm exec playwright test`   |
| Código compartilhado de site             | `pnpm test:coverage`, `pnpm build`, `pnpm audit:public`           |
| Fábrica, Worker, Durable Object, entrega | `pnpm factory:test`, `pnpm check` e teste de integração com fakes |
| Fluxo completo da fábrica                | `pnpm fabrica:tarefa --prompt "..."` (comando real e resultado)   |
| Dependências                             | lockfile do pnpm + OSV/CI                                         |

Para bug, o teste de regressão criado deve falhar sem a correção. Para mudança de risco
médio/alto, registre também o plano de revert (`git revert <sha>` e impacto em estado/dados).

## Regras

- Não invente saída de comando nem marque check não executado como verde.
- Distinga falha de ambiente de falha de código e diga qual foi.
- Se o fluxo real não puder ser executado localmente, diga o que ficou para a CI/produção.
- Evidência de produção só existe após release e verificação pública (`/health`,
  `/verificacao`, `pnpm audit:public` no domínio publicado quando aplicável).
