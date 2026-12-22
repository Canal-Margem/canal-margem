# ADR — detector de lacunas

- **Status:** implementado em 2026-12-22.
- **Card:** #34 (biblioteca pura e CLI recorrente do detector).
- **Contexto:** o detector precisa contar menções em prosa sem confundir URLs,
  domínios ou marcação Markdown com conteúdo editorial, e entregar propostas
  ao Curador sem criar issues.

## Decisões

- O mascaramento separa URLs com esquema, `//` ou `www.` de domínios nus.
- Domínios nus aceitam porta e caminho opcionais, exigem TLD minúsculo plausível
  e removem o domínio completo antes da contagem de termos.
- A deduplicação por rota reconhece ênfase Markdown com `_` e `__` somente em
  fronteiras de ênfase, sem aceitar prefixo dentro de slug ou palavra maior,
  inclusive com barra final e pontuação Unicode.
- HTML de âncora é lido por parser de atributos, aceitando `href` sem aspas,
  fechamento `</A>` maiúsculo e `>` dentro de valor entre aspas, sem capturar
  `href` em outros atributos.
- Evidência de menção usa mapa UTF-16, preservando linhas com caracteres astrais.

## Invariantes protegidas

- `textoParaMencoes` nunca transforma URL ou domínio nu em menção editorial.
- `contemRota` só reconhece a rota inteira delimitada, preservando rotas
  canônicas do site e evitando descarte falso de lacunas.
- A biblioteca é pura e sem escrita; o CLI lê apenas arquivos, consulta
  `gh issue list` sem shell, nunca chama `gh issue create` e falha fechado em
  argumento, consulta inválida ou truncamento.

## Armadilhas descobertas

- Uma regex ampla de domínio nu podia mascarar pontuação de prosa como
  `renda.Trabalho`; por isso o padrão de domínio nu não é case-insensitive.
- Permitir `_` como delimitador sem verificar o entorno faria `/entenda/outro`
  casar com `/entenda/outro_extra`.
- A ênfase Markdown pode envolver URLs e domínios (`_exemplo.org_`), e destinos
  de link podem conter apóstrofo sem iniciar título; ambos os casos precisam ser
  reconhecidos sem criar menções falsas.
- Aspas tipográficas (`“…”`, `—`) delimitam rotas em prosa e exigem o mesmo
  tratamento de fronteira que aspas ASCII.
- URL canônica em ênfase pode terminar com barra e pontuação (`/rota/__.`); a
  pontuação e o fechamento de ênfase precisam sair antes do `new URL`.
- Tags HTML multilinha devem ser removidas preservando quebras de linha para não
  deslocar a evidência da menção.
- Evidência de menção multi-palavra usa o deslocamento real do match, permitindo
  quebra simples de linha, mas não travessia de parágrafos separados por linha
  vazia.
- O CLI deve validar diretórios, `concepts.ts` e assuntos antes de consultar o
  GitHub e manter stdout vazio quando aborta.

## Verificação

- `pnpm test:unit` passou com 188 testes em 12 arquivos, incluindo biblioteca e CLI.
- `pnpm check`, `pnpm build` e `pnpm audit:public` passaram.
- `node scripts/detectar-lacunas.mjs --limite 6` listou 6 propostas e não criou issue.
