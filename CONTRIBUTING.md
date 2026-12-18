# Contribuição

## Mensagens de commit

Use o formato Conventional Commits:

```text
<tipo>(<escopo>): <descrição>
```

O escopo é opcional. Escreva a descrição em português, começando com verbo no imperativo, sem ponto final e com até 72 caracteres.

Use um commit por mudança coerente. Explique no corpo da mensagem o motivo ou o contexto quando o título não bastar.

### Tipos

- `feat`: adiciona ou altera uma capacidade visível.
- `fix`: corrige um comportamento incorreto.
- `docs`: altera documentação.
- `style`: altera formatação sem mudar comportamento.
- `refactor`: reorganiza código sem mudar comportamento.
- `perf`: melhora desempenho.
- `test`: altera testes.
- `build`: altera dependências ou configuração de build.
- `ci`: altera automação de integração e entrega.
- `chore`: manutenção que não se encaixa nos tipos anteriores.
- `revert`: desfaz outro commit.

### Mudanças incompatíveis

Marque com `!` quando a mudança quebrar uma interface ou um comportamento já usado por consumidores. Explique a quebra no corpo com `BREAKING CHANGE:`.

```text
feat(temas)!: altera o formato das URLs públicas

BREAKING CHANGE: links antigos precisam usar o novo padrão de URL.
```

### Exemplos

```text
feat(analises): adiciona análise sobre custo de vida
fix(busca): preserva o filtro ao abrir um resultado
docs: atualiza a descrição do site editorial
refactor(rotas): remove páginas sem uso
test(home): verifica a ordem das análises
ci: valida o build do site
```

O escopo deve nomear a área alterada, como `home`, `busca`, `temas`, `analises`, `seo`, `rotas`, `docs` ou `ci`. A convenção vale para novos commits; não reescreva o histórico para adaptá-lo.

Não adicione coautor, trailer `Co-Authored-By` ou qualquer linha de atribuição a ferramenta, agente ou modelo. A autoria é de quem assina o commit.

## Licenças

Código, scripts, testes e configuração entram sob a licença [MIT](LICENSE). Texto editorial entra sob [CC BY-NC-SA 4.0](LICENSE-CONTENT). Ao abrir um PR, você concorda com essas licenças para a parte que está contribuindo.

Imagens, vídeos e fontes de terceiros só entram com licença compatível e crédito explícito. Marca, nome e identidade visual não são licenciados.

## Revisão

Todo PR passa pelos checks obrigatórios descritos em [docs/04-fabrica-de-software.md](docs/04-fabrica-de-software.md) e pelo template de [.github/pull_request_template.md](.github/pull_request_template.md). PR de conteúdo também passa pela revisão editorial especializada.

A revisão é independente e adversarial, com contexto limpo, achados por severidade
(`BLOCKER`/`HIGH`/`MEDIUM`/`LOW`) e no máximo 3 rodadas. O agente autor nunca aprova o
próprio código. Regras binárias recorrentes ficam em [REVIEW.md](REVIEW.md).

**Todas as categorias de risco são elegíveis para auto-merge**, sem gate humano obrigatório
no merge, desde que cumpram as exigências automáticas proporcionais ao risco descritas em
[docs/08-playbook-operacional.md](docs/08-playbook-operacional.md) e na skill
`politica-de-merge`. A publicação em produção continua separada e exige release autorizada.
