# Ofsplay

**Ofsplay** é o playground da linguagem **OFS** (Obsidian Fault Script):
você escreve código no navegador, aperta *Executar* e vê a saída. O
código viaja para um backend pequeno na sua máquina, que roda o
compilador `ofs` num diretório temporário com limite de tempo e de
saída.

O nome do produto é **Ofsplay**; "OFS" é apenas o nome da linguagem
(ver `NOTICE`).

## O que tem

* Editor com realce de sintaxe (mesma lista de palavras reservadas da
  referência da linguagem, usada também pela IDE Lapida) e numeração
  de linhas;
* 27 exemplos prontos (programas de console do acervo de exemplos do
  projeto upstream, sob Apache-2.0 — ver `NOTICE`);
* **Modo somente-HTML**: cada exemplo também tem uma página estática
  realçada em `exemplos-html/` que abre direto no navegador
  (`file://`), sem servidor;
* Botão *Executar* que roda o código no navegador (WASM), o padrão; o
  compilador nativo `ofs` só entra com `node servidor.js --nativo`;
* Acessível por teclado, contraste WCAG 2.1 AA e layout que funciona em
  celular.

## Requisitos

* Node.js 18 ou mais novo (só isso; nenhuma dependência npm);
Só para o modo nativo (`--nativo`):

* o compilador `ofs` instalado (o Ofsplay não traz compilador);
* o launcher do `ofs` precisa do `clang` no `PATH` em todas as
  execuções — inclusive `ofs run` interpretado (o launcher detecta
  recursos do LLVM ao subir; sem clang ele sai com código 127 sem
  imprimir nada). No Debian/Ubuntu: `sudo apt install clang`.

O compilador é procurado nesta ordem: variável **`OFSPLAY_OFS`**,
variável **`LAPIDA_OFS`** e, por fim, `ofs` no `PATH` (mesmo contrato
da IDE Lapida — a variável explícita que não apontar para um arquivo
cai no `PATH` com aviso no stderr).

## Como rodar

```bash
node servidor.js
# Ofsplay no ar: http://127.0.0.1:8765
# modo WASM (no navegador). Use --nativo para o compilador ofs.
```

Padrão: o código roda no navegador (WASM). O servidor só entrega as
páginas; `POST /api/executar` responde 404.

**Aviso — modo nativo.** `node servidor.js --nativo` executa o `ofs`
instalado na sua máquina, com o código recebido pela rede (no
loopback, por padrão). O modo nativo **não isola rede, CPU nem memória**:
o programa tem acesso à rede e ao disco com as permissões do usuário, e
pode consumir CPU e memória dentro dos 5 s. Só use em máquina de confiança
ou dentro de um container (ver `LIMITES.md`).

Variáveis opcionais: `PORTA` (padrão 8765) e `OFSPLAY_ENDERECO`
(padrão `127.0.0.1` — por padrão o servidor só aceita conexões
locais).

No modo nativo o backend grava o código recebido num diretório
temporário, roda `ofs run` ali com limite de **5 segundos** e limite de
saída de **64 KB**, e apaga o diretório no fim. O que isso significa de
segurança — e o que não significa — está em `LIMITES.md`.

## Executar no navegador (GitHub Pages)

O playground publicado em `https://adamgabriel1.github.io/ofsplay/` roda o
código **no próprio navegador**. O interpretador da linguagem OFS foi compilado
para WebAssembly (`public/interp/ofs-interp.wasm`) e executa dentro de um
worker (`public/ofs-worker.js`), com o mesmo limite de 5 segundos e 64 KB de
saída do servidor local.

O botão *Executar* escolhe o caminho sozinho:

* por padrão (Pages, servidor sem `--nativo`, ou HTML aberto por
  hospedagem estática), usa o interpretador WASM e mostra
  `navegador (WASM)` no estado;
* com `node servidor.js --nativo` rodando, usa o compilador `ofs` nativo
  e mostra `nativo (servidor local)`.

Diferenças do modo WASM: ele interpreta (não gera binário) e não tem as
funções que dependem de sistema operacional (`fork`, `system`, `dlopen`,
processos — respondem `nao suportado no playground`). `quartz` (assembly
inline) é rejeitado antes de rodar, com a linha do erro. `extern vein` só
funciona para as externs que o playground implementa (lista em
`wasm/README.md`). Os 27 programas de `exemplos/` dão a mesma saída que o
`ofs run` nativo. Arquivos `file://` não carregam o módulo: use o servidor
local ou a versão publicada.

Para montar o site localmente: `node montar-site.js`, depois sirva a pasta
`_site/` com qualquer servidor estático.

Para reconstruir o interpretador WASM (a partir da pasta `ofs/` do
compilador OFS e do LLVM 23): veja `wasm/README.md`.

## Como testar

```bash
node servidor.teste.js
```

A suíte roda **sem internet** e não precisa do compilador: os casos
de limite de tempo, limite de saída e códigos de erro usam um mock
(`tests/mock-ofs.js`). Os três testes marcados `[ofs real]` usam o
compilador de verdade quando ele está disponível (`LAPIDA_OFS` ou
`ofs` no `PATH`) e pulam com aviso no stderr quando não está — mesmo
comportamento da suíte da Lapida. Com `LAPIDA_OFS` definida e
inválida, a suíte falha (alguém pediu o compilador explicitamente).

Cobertura da suíte: execução comum, limite de tempo (programa que
dorme morre aos 5 s, grupo de processos inteiro), limite de saída
(200 KB truncados em 64 KB), erro em tempo de execução (código 1 +
stderr), erro de compilação (código 1 + diagnóstico), limpeza do
temporário, respostas de erro do servidor (400/413/500), travessia de
caminho (`..`) recusada, e varredura das páginas garantindo que
nenhum arquivo servido contém caminhos locais, nome de usuário ou
e-mail.

## Como os exemplos são gerados

`public/dados-exemplos.js` e as páginas de `exemplos-html/` são
gerados a partir de `exemplos/`:

```bash
node gerar-exemplos.js
```

Adicione ou edite um `.ofs` em `exemplos/` e rode o gerador. As
páginas estáticas usam exatamente o mesmo módulo de realce do editor
ao vivo (`public/realce.js`), então as cores não divergem.

## Estrutura

```
servidor.js            backend: arquivos estáticos + POST /api/executar
servidor.teste.js      testes (node:test; sem internet)
gerar-exemplos.js      gera dados-exemplos.js e exemplos-html/
montar-site.js         monta _site/ para o GitHub Pages
wasm/                  interpretador OFS em WebAssembly: fontes, build e testes
.github/workflows/     publicação no GitHub Pages
public/
  index.html           o playground
  editor.js            realce ao vivo, numeração, Executar
  realce.js            regras de realce (navegador e Node)
  dados-exemplos.js    (gerado) exemplos do menu
  estilo.css           tema claro e escuro, baseado no design system do ofs-libs, com contraste AA
exemplos/              27 programas .ofs de console + 1 biblioteca anexada
exemplos-html/         (gerado) uma página estática por exemplo + índice
tests/mock-ofs.js      mock do compilador para os testes
```

## Acessibilidade

* Contraste verificado em WCAG 2.1 nível AA (a paleta e as razões
  estão comentadas em `public/estilo.css`);
* Tudo operável por teclado: editor, menu de exemplos, Executar
  (`Ctrl+Enter`), foco sempre visível;
* Rótulos em todos os controles (`aria-label`, `aria-keyshortcuts`,
  `aria-live` na área de saída);
* Layout responsivo: uma coluna em telas estreitas, alvos de toque de
  44 px.

## Licença e atribuição

Apache-2.0 (texto integral em `LICENSE`). Detalhes de marca e dos
conteúdos de terceiros em `NOTICE`.

## Versão WebAssembly (`wasm/`)

O interpretador OFS em WebAssembly, o runtime e os testes de paridade com o compilador nativo ficam em `wasm/`. Esta pasta foi unificada com o antigo repositório `ofsplay-wasm`.

Testes (rodar na raiz deste repositório):

```
node --test wasm/testes/              # paridade wasm x ofs nativo (49 testes)
node wasm/cliente/teste/ofs_run.teste.mjs   # worker com o mock de interpretador
```

- `wasm/testes/gerar-esperado.sh` usa os exemplos de `exemplos/`. Para outro caminho, defina `OFSPLAY_EXEMPLOS`.
- O `ofs_run_mock.wasm` é gerado a partir de `ofs_run_mock.c`; o comando de build está no próprio arquivo.
- Pastas de pesquisa e saídas de build não estão no repositório (ver `wasm/README-GITIGNORE.md`).
