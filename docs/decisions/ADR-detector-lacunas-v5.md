# ADR — robustez do detector de lacunas

- **Status:** implementado em 2026-12-22.
- **Card:** #34 (detector recorrente de lacunas editoriais).
- **Contexto:** o detector precisa contar menções em prosa sem confundir URLs,
  domínios ou marcação Markdown com conteúdo editorial.

## Decisões

- O mascaramento separa URLs com esquema, `//` ou `www.` de domínios nus.
- Domínios nus aceitam porta e caminho opcionais, exigem TLD minúsculo plausível
  e removem o domínio completo antes da contagem de termos.
- A deduplicação por rota reconhece ênfase Markdown com `_` e `__` somente em
  fronteiras de ênfase, sem aceitar prefixo dentro de slug ou palavra maior.

## Invariantes protegidas

- `textoParaMencoes` nunca transforma URL ou domínio nu em menção editorial.
- `contemRota` só reconhece a rota inteira delimitada, preservando rotas
  canônicas do site e evitando descarte falso de lacunas.
- O detector continua puro e sem escrita: o CLI nunca chama `gh issue create` e
  falha fechado quando a consulta ao GitHub é inválida ou truncada.

## Armadilhas descobertas

- Uma regex ampla de domínio nu podia mascarar pontuação de prosa como
  `renda.Trabalho`; por isso o padrão de domínio nu não é case-insensitive.
- Permitir `_` como delimitador sem verificar o entorno faria `/entenda/outro`
  casar com `/entenda/outro_extra`.

## Verificação

- `pnpm test:unit -- tests/unit/detectar-lacunas.test.ts` passou com 178 testes.
- `pnpm check`, `pnpm build` e `pnpm audit:public` passaram.
- `node scripts/detectar-lacunas.mjs --limite 6` listou 6 propostas e não criou issue.
