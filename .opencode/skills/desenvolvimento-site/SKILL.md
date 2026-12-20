---

name: Desenvolvimento do site
description: Guia o fluxo local de uma mudança de UI, SEO, conteúdo ou código no site editorial, com validação proporcional e revisão independente.
---

# Desenvolvimento do site

Use este fluxo para mudanças no site editorial do Canal Margem (páginas, componentes,
estilos, busca, SEO, conteúdo, build ou scripts). A regra permanente de SEO e descoberta em
`AGENTS.md` vale para toda mudança que afete páginas públicas.

## Antes de editar

1. **Ataque à premissa** e investigação `how`/`why` (skill `investigacao-how-why`): leia o
   código real, o histórico Git do trecho e os testes existentes.
2. Se a mudança tocar rota, layout, conteúdo, navegação, metadados ou estilo público, carregue
   e aplique `revisao-paginas-publicas`.
3. Defina o critério de aceite verificável e, se for bug, reproduza o erro antes da correção
   (skill `verificacao-empirica`).
4. Para bug não trivial, performance ou risco médio/alto, compare três abordagens na arena
   (skill `arena-solucoes`).

## Implementação

- Crie branch a partir da `main`; nunca commite direto na `main`.
- Mantenha o diff atômico e focado no pedido.
- Preserve HTML semântico, conteúdo útil sem JavaScript, títulos/descrições, canonical,
  metadados sociais, links internos, sitemap, `robots.txt` e JSON-LD quando aplicável.
- Mudança de URL publicada exige redirecionamento permanente e atualização dos links.
- Reutilize tokens e componentes do design system; preserve `--leading-display` em títulos
  Bebas Neue.

## Verificação

Rode os comandos proporcionais ao que mudou:

```bash
pnpm check
pnpm test:unit
pnpm build && pnpm audit:public
pnpm exec playwright test
```

Para mudança em página, componente, conteúdo ou SEO, rode build + `audit:public` + os testes
Playwright relevantes e inspecione o HTML gerado em `dist/` (metadados, canonical, links
internos, JSON-LD, sitemap e `robots.txt`). Para código compartilhado, rode cobertura. Nunca
declare um check verde sem ter executado de verdade.

## Entrega

- Antes de abrir o PR, aplique o preflight de `entrega-local` e confira no arquivo-fonte
  atual toda afirmação sobre workflow, política, risco ou runbook; prefira apontar para a
  fonte a duplicar o detalhe volátil.
- Abra PR com título em Conventional Commits, corpo no template, label `risk:*` coerente com
  os caminhos e evidências reais (comando e resultado).
- Peça revisão independente ao subagente `revisor-codigo`; se houver conteúdo/página
  editorial, peça também a `revisor-editorial`.
- Só faça o merge seguindo a skill `entrega-local`, com checks verdes e revisão aprovada no
  SHA atual. A publicação exige release `site-*` autorizada; nunca deploye direto.
