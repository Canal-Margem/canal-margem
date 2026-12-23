# ADR — instrumentação edge-first

- **Status:** aceito em 2026-12-22; implementação pelos cards #188–#197 do épico #187.
- **Dossiê:** `instrumentacao-edge-first` (modo architecture, validado mecanicamente;
  opções, sondas de produção e ataques do Red Team registrados no dossiê da decisão).
- **Contexto:** o site é um artefato estático servido atrás do proxy Cloudflare e hoje
  não tem analytics nem página de privacidade. A medição precisa de audiência,
  indexação, citações por agentes de IA e disponibilidade sem colocar script de
  terceiros no bundle, sem cookies de analytics e sem CMP.

## Decisão

Adotar a opção **OPT-A (edge-first)**: cinco ferramentas gratuitas operadas nos
painéis, sem dependência nova e sem script de analytics no repositório. A única
mudança de produto no código é transparência: página `/privacidade` e link no
rodapé de todas as páginas.

- Cloudflare Web Analytics por auto-injeção no edge (setup automático do painel);
  snippet manual no layout está proibido neste desenho.
- Google Search Console sobre a verificação DNS já existente.
- Bing Webmaster Tools importado a partir do Search Console.
- Cloudflare AI Crawl Control em modo observação, sem bloqueio.
- UptimeRobot com checagem HTTP externa por palavra-chave.

Contas canônicas: Cloudflare `Contato.canalmargem@gmail.com`; GitHub `Acauhi99`;
Google, Microsoft e UptimeRobot em `contato.canalmargem@gmail.com`, com recuperação
pelo responsável do projeto. Nenhum token é registrado em issue, PR ou runbook.

## Opções avaliadas

### OPT-A — edge-first incremental (escolhida)

Uma rota pública nova, um link no rodapé, testes e documentação; nenhum script de
analytics no bundle. Rollback trivial: revert do PR e desligamento no painel.
Custo: configuração fora do Git e beacon invisível no build local, o que exige
smoke de produção e disciplina de evidência por ferramenta.

### OPT-B — camada de instrumentação no repositório (descartada)

Componente de analytics com snippet manual, consentimento e flags versionados no
layout base. Seria testável localmente, mas colocaria script de terceiros em todas
as páginas, arriscaria duplicar o beacon automático e exigiria gerenciar CSP/SRI e
superfície de privacidade por uma única ferramenta cookieless.

### OPT-C — product analytics completo (descartada)

GA4, Clarity, Contentsquare ou PostHog como camada primária, com CMP. Daria funis,
replay e heatmaps, mas traria cookies, banner de consentimento, custo de
performance e risco LGPD muito maiores que o problema. Só pode voltar com novo
dossiê e aprovação explícita do responsável.

## Ordem obrigatória

Privacidade publicada antes de qualquer coleta: merge de #189 e #190, release
`site-*` autorizada (#191) e só então ativação dos painéis (#192–#196). Ligar
painel antes da release publica coleta sobre o site antigo; rollback do Worker
não desliga painel, e as duas operações são registradas separadamente no runbook.

## Invariantes protegidas

- O HTML gerado localmente continua sem script de analytics de terceiros e o
  `package.json` sem dependência de tracking (o beacon só existe no edge).
- `robots.txt` de produção idêntico a `public/robots.txt`; nenhum bloqueio de
  buscador ou agente de IA em borda, WAF ou robots gerenciado.
- Um único modo de beacon: auto-injeção, exatamente um loader em produção.
- Nenhum workflow de CI/CD é alterado pelo épico; publicação só por release `site-*`.
- Conteúdo e links essenciais seguem em HTML sem JavaScript, com a regra
  permanente de SEO e descoberta de `AGENTS.md` intacta.
- Configuração externa sem evidência datada não conta como ferramenta ativa.

## Armadilhas

- Ativar auto-injeção e snippet manual juntos duplica os beacons e infla métricas.
- `Cache-Control: no-transform` bloqueia a auto-injeção; o build local nunca mostra
  o beacon, então a prova é o HTML de produção e o POST para `/cdn-cgi/rum`.
- AI Crawl Control com `Block` ou robots gerenciado injetaria `Disallow` invisível
  ao `audit:public` local, que só lê `dist/`.
- O link de privacidade fora do rodapé passaria despercebido pelo audit, que só
  valida links dentro de `<main>`; ele fica no bloco de base do rodapé, fora da
  navegação principal, para não quebrar a contagem de links do menu.
- A política de privacidade não pode afirmar “sem cookies” em absoluto: cookies
  estritamente necessários de segurança da Cloudflare podem existir.
- Monitor só por HTTP 200 fica verde com deploy antigo no ar; disponibilidade exige
  palavra-chave real, alerta de teste recebido e página publicada conferida.
- Desligar o Worker não desliga coleta nem bloqueio de painel: rollback tem duas
  metades, revert/release no repo e desligamento no painel.
- A página nova e o link de rodapé precisam de cobertura própria de acessibilidade
  (desktop/mobile, teclado, foco e sem JavaScript) dentro da suíte Playwright já
  executada pelo CI, sem alterar workflow (#190).

## Rollback

- Código: revert do PR em branch normal (`git revert <sha>` de squash) e nova
  release `site-*`, sem migração de dados.
- Painéis: desligar no próprio painel (Web Analytics, AI Crawl Control, monitores
  do UptimeRobot, acesso de propriedade em GSC/BWT) e repetir o smoke público.
- Nenhum rollback usa `--admin`, push direto na `main` ou alteração de workflow.

## Verificação

Cada etapa tem card próprio com evidência datada (checklist TEST-1 a TEST-8 do
dossiê): contrato estático sem analytics no bundle (#190), presença e unicidade do
link de rodapé e da página no sitemap (#189/#190), acessibilidade com e sem
JavaScript (#190), `robots.txt` de produção idêntico ao repositório (#195/#197),
beacon único e POST 2xx em produção (#192), propriedades e linha de base em GSC e
BWT (#193/#194), monitores com alerta recebido (#196) e fechamento integrado com
rotina mensal (#197). A revisão da política de privacidade é obrigatória antes de
ligar qualquer recurso novo de medição.
