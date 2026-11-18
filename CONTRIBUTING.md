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
