# Segurança

## Como relatar

Não abra issue pública para vulnerabilidade. Use o canal privado do GitHub:

<https://github.com/Canal-Margem/canal-margem/security/advisories/new>

Se o relato envolver conteúdo publicado, inclua a URL e o trecho afetado.

## Escopo

O site é estático: HTML, CSS, JavaScript de navegação e um Worker que serve os assets. Os
pontos de atenção são a cadeia de dependências do build, o conteúdo embutido nas páginas,
o índice de busca gerado e a configuração de publicação na Cloudflare.

Credenciais de publicação ficam em secrets do GitHub e nunca no repositório. Se encontrar
uma credencial exposta, trate como incidente: não copie o valor no relato.

## O que esperar

O relato é lido e triado pelo mantenedor. Correções de segurança entram por PR com
mensagem `fix(seguranca):` e são publicadas depois dos checks obrigatórios.

## Escopo fora do repositório

Problemas em serviços de terceiros, como Cloudflare, GitHub ou Discord, devem ser
relatados diretamente aos fornecedores.
