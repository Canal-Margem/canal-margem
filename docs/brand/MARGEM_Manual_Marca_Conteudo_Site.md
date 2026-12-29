# MARGEM — Manual de marca e conteúdo

Referência para identidade visual, linguagem editorial e peças de vídeo social. O comportamento e as páginas do site estão descritos na [experiência do site](../02-product-design.md); os requisitos técnicos ficam em [AGENTS.md](../../AGENTS.md). Os valores implementados na interface estão em `src/styles/tokens.css`.

## Identidade

**Assinatura:** POLÍTICA / ECONOMIA / PESSOAS

**Frase institucional:** POLÍTICA E ECONOMIA PELO LADO DE QUEM TRABALHA.

A MARGEM faz análise crítica do Brasil a partir da vida cotidiana: trabalho, renda, moradia, comida, transporte, cidade, serviços públicos, cultura e poder. O ponto de vista político é explícito; a comunicação deve ser clara, contextual e aberta à conferência das fontes.

A marca é crítica, humana, contemporânea, documental e acessível. A posição editorial se coloca ao lado da classe trabalhadora e não busca neutralidade entre trabalhadores e grupos que concentram riqueza e poder. Não use slogans de partido nem linguagem de campanha eleitoral; apresente conclusões apoiadas por evidências e responda aos argumentos contrários. Evite tom panfletário, professoral, moralista ou de clickbait.

Frases da marca:

- A riqueza é produzida pelo trabalho. Quem fica com ela é disputa política.
- Quem trabalha, quem decide, quem recebe.
- Dados com contexto. Análises com conclusão.
- Direitos e serviços públicos também são riqueza social.
- Política e economia pelo lado de quem trabalha.

## Linguagem editorial

Faça perguntas diretas, explique mecanismos materiais com evidência e dê contexto. Diga quem trabalha, quem decide, quem recebe os resultados e quem paga os custos. Apresente contrapontos honestos e responda a eles; não crie falsa equivalência entre interesses de classe. Encerre com uma conclusão clara dentro dos limites da apuração. Explique jargões e diferencie dado observado, exemplo e interpretação.

Ao citar uma medida ou fonte, informe período e unidade quando forem necessários à leitura. Diga o que a medida não mostra e não atribua causalidade apenas porque dois fatos ocorreram ao mesmo tempo.

Prefira títulos concretos, com duas a cinco palavras quando couber. Perguntas e conflitos específicos ajudam a aproximar o tema da vida cotidiana:

- **QUEM PAGA PELO TEMPO DO TRAJETO?**
- **QUEM GANHA QUANDO A ECONOMIA CRESCE?**
- **IMÓVEIS VAZIOS, MORADIA INACESSÍVEL**
- **QUEM CONTROLA A FILA DO APP?**

Não use uma fórmula fixa de roteiro. Organize cada texto em torno da pergunta, das evidências e dos limites daquela pauta.

## Temas editoriais

Os temas de navegação do site são:

1. Trabalho
2. Custo de vida
3. Habitação
4. Cidade
5. Tecnologia e trabalho
6. Tributação
7. Vida cotidiana
8. Guerra e soberania

Renda, indústria, descanso, serviços públicos, democracia, desigualdade e poder econômico atravessam esses temas; não exigem uma página própria.

## Identidade visual

### Cores

| Nome              | Cor       | Uso               |
| ----------------- | --------- | ----------------- |
| Papel             | `#E8E2D9` | Fundo principal   |
| Papel claro       | `#F2EEE7` | Áreas de leitura  |
| Vermelho queimado | `#8F2D24` | Acentos           |
| Carvão            | `#1F1F1F` | Texto e estrutura |
| Preto vídeo       | `#0D0D0D` | Peças de vídeo    |
| Concreto          | `#9A9A9A` | Apoio visual      |
| Tinta secundária  | `#66625D` | Texto secundário  |

Deixe papel e tons claros predominarem. Use carvão para estrutura e vermelho como marca-texto, não como fundo dominante.

### Tipografia

- **Bebas Neue:** títulos e chamadas curtas, em caixa alta.
- **Inter:** texto corrido e interface.
- **IBM Plex Mono:** datas, códigos e labels.

O site define famílias e fallbacks em `src/styles/tokens.css`.

### Logo, textura e fotografia

Use a marca principal `MARGEM|`. A barra vermelha permanece como acento. As variações `MARGEM/`, `M|` e o selo escuro servem a peças em que o formato exige uma versão compacta.

Texturas de papel, concreto, grunge e halftone são camadas discretas. Não use ruído forte atrás de texto longo nem combine texturas concorrentes.

Prefira fotografia documental de pessoas, trabalho, transporte, moradia, comércio e cidade. Evite imagens genéricas de escritório ou banco de imagens que afastem a pauta da vida cotidiana.

## Vídeos sociais

Estas orientações são para os vídeos publicados nos canais da MARGEM: YouTube, Instagram e TikTok.

- YouTube: formato horizontal 16:9.
- Shorts, Reels e TikTok: formato vertical 9:16, respeitando as áreas seguras de cada aplicativo.
- Abertura: 1,5 a 3 segundos como referência; comece o conteúdo sem uma introdução longa.
- Marca d'água: pequena, reconhecível e sem animação contínua.
- Legendas: até duas linhas; revise nomes, siglas, números e datas.
- Miniatura: uma ideia visual, uma frase curta, contraste legível em tela pequena e logo discreto.
- Identificador de episódio, se usado: `M / 021`.

Use chamadas coerentes com o destino: “Assista ao vídeo completo” para vídeos; “Leia a análise”, “Explore os temas” ou “Entenda os conceitos” para o site.

## Referências visuais

- [P01 — Identidade](MARGEM_Manual_P01_Identidade.png)
- [P02 — Vídeo social](MARGEM_Manual_P02_Video_Social.png)
