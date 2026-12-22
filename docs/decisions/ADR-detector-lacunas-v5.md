# ADR — núcleo do detector de lacunas

- **Status:** implementado em 2026-12-22.
- **Card:** #34 (núcleo puro do detector; CLI em PR próprio).
- **Contexto:** o detector precisa contar menções em prosa sem confundir URLs,
  domínios ou marcação Markdown com conteúdo editorial.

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
- A biblioteca é pura e sem escrita; o CLI ficará em PR próprio, sem chamar
  `gh issue create` e falhando fechado em consulta inválida ou truncada.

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

## Verificação

- `pnpm test:unit` passou com 173 testes, incluindo a biblioteca pura.
- `pnpm check`, `pnpm build` e `pnpm audit:public` passaram.
- A execução real do CLI e a consulta ao GitHub ficam no PR seguinte do detector.
