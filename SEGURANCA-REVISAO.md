# Ofsplay: revisão de segurança do servidor.js

Escopo: `servidor.js` e o que ele usa (`public/`, `exemplos-html/`, `LIMITES.md`).

## Corrigido nesta revisão

1. **POST cross-site sem CORS (executa código na máquina do visitante).**
   `POST /api/executar` aceitava qualquer `Content-Type` e lia o corpo como JSON.
   Um form HTML com `enctype="text/plain"` consegue mandar esse corpo de outro site,
   sem preflight. Correção: exige `Content-Type: application/json` (415 caso contrário).
   `application/json` não é "simple request", então o navegador faz preflight, e o
   servidor não responde com CORS, logo o pedido nem sai. O cliente `public/editor.js`
   já envia esse header.
2. **DNS rebinding.** Mesmo com o `Content-Type`, um site externo apontado para
   `127.0.0.1` vira "mesma origem". Correção: quando `OFSPLAY_ENDERECO` é loopback,
   recusa (403) requisições cujo `Host` não seja `127.0.0.1`, `localhost` ou `[::1]`.
   Se o usuário expõe o servidor de propósito (ex.: `0.0.0.0`), a checagem não se aplica.

Testes novos em `servidor.teste.js`: 415 para `text/plain`, 403 para `Host` estranho.
O teste de "corpo vazio é 400" passou a enviar `application/json` (senão daria 415).

## Decisões sobre os itens antes incertos

- **Cabeçalhos de segurança.** Corrigido: toda resposta leva `X-Frame-Options: DENY`,
  `Content-Security-Policy: frame-ancestors 'none'`, `Referrer-Policy: same-origin` e
  `X-Content-Type-Options: nosniff`. Não adicionei uma CSP completa: o editor usa scripts
  inline e WASM, e uma política mais dura quebraria o playground sem teste de regressão para isso.
- **Symlink em `public/` ou `exemplos-html/`.** Corrigido: `caminhoSeguro` confere o `realpath`
  contra o `realpath` da pasta base. Teste em `servidor.teste.js`.
- **Sem limite de concorrência.** Corrigido: no máximo 2 execuções de `ofs` ao mesmo tempo
  (máquina com 2 CPUs). O excedente recebe 503 com `Retry-After: 1`. Teste em `servidor.teste.js`.
- **Corpo lento.** Corrigido: `requestTimeout` de 15 s no servidor HTTP.
- **Bind em `0.0.0.0` sem autenticação.** Decisão: mantém o comportamento (é o uso pedido via
  `OFSPLAY_ENDERECO`), e agora o servidor imprime um aviso explícito ao subir fora de loopback.
- **`ofs` herda o ambiente e os privilégios do usuário.** Decisão: não é isolamento e continua
  documentado em LIMITES.md. Isolamento real está no projeto `ofs-sandbox`, que não é usado aqui.

## Verificado e sem problema

- Bind padrão em `127.0.0.1`.
- Limite de corpo de 256 KB (conta bytes reais, responde 413).
- `codigo` precisa ser string; JSON inválido e corpo vazio dão 400.
- `..`, `\0` e caminhos que escapam da base (inclusive `..%2F` e o irmão `public2`) são recusados.
- Sem CORS configurado: leitura cross-origin das respostas fica bloqueada pelo navegador.
- Métodos fora de GET/HEAD/POST dão 405.
