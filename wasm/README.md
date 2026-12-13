# Interpretador OFS em WebAssembly

O playground roda programas OFS no navegador com `public/interp/ofs-interp.wasm`.
É o interpretador do próprio compilador OFS, compilado para `wasm32` pelo
`ofscc` (modo IR) e ligado com um runtime mínimo em C.

## Arquivos

| Arquivo | Papel |
|---|---|
| `build.sh` | Gera `public/interp/ofs-interp.wasm` e roda o verificador. |
| `postprocess.py` | Ajusta o IR do `ofscc` para o LLVM 23 (ver abaixo). |
| `driver.ofs` | Ponto de entrada: `ofs_run(texto)` faz lex → parse → checagem → interpretação. |
| `ofscc/*.ofs` | Partes do compilador alteradas para wasm, sobrepostas sobre a árvore upstream. |
| `runtime/runtime.c` | Alocador, strings, arrays, formatação de números. |
| `runtime/stubs.c` | Ponte de E/S (`write`, `ofs_erro`), stubs de sistema, `ofs_modo`, `exit`. |
| `testes/` | Testes do interpretador (Node). Ver "Testes". |

## Construir

Precisa do compilador `ofscc` (`/usr/lib/ofs/ofscc`, ou `OFSCC=...`) e do LLVM 23
(`llc`, `wasm-ld`, `clang`). Aponte `OFS_FONTE` para a pasta `ofs/` do repositório
do compilador OFS:

```bash
OFS_FONTE=/caminho/Obsidian-Fault-Script/ofs ./wasm/build.sh
```

O build copia `OFS_FONTE`, sobrepõe `ofscc/*.ofs` e `driver.ofs`, gera o IR
(~3 min), pós-processa, compila e liga. No fim roda `testes/checar-imports.mjs`,
que reprova o módulo se tiver import ou export fora do contrato.

## Contrato com a página

- Exports: `memory`, `ofs_alloc(i64) -> ptr`, `ofs_run(ptr) -> i64`, `ofs_erro() -> ptr`, `ofs_modo(ptr, i64)`.
- `ofs_run` recebe o texto do programa terminado em NUL, na memória alocada por
  `ofs_alloc`. Devolve o código de saída (≥ 0) ou −1 se houve erro de compilação
  (a mensagem sai por `ofs_erro`).
- Imports (`env`): `js_write(ptr, len)` (stdout), `js_write_err(ptr, len)`
  (stderr), `js_exit(code)`, `agora() -> f64`, `aleatorio() -> f64`.
- Cada execução instancia o módulo do zero (no worker, `public/ofs-worker.js`).

## Limites do modo WASM

- Interpreta; não gera binário.
- Sem sistema operacional: `fork`, `system`, `dlopen`, arquivos e processos
  respondem `nao suportado no playground: <nome>`.
- Rejeitados antes de rodar, com linha: `quartz` (assembly inline). `refract` e
  `fossil` são recusados por `ofs_modo`.
- `extern vein`: funciona só para as externs implementadas no despachante
  (`wasm_call_extern` em `ofscc/interpreter.ofs`): `ofs_pow`, `ofs_sqrt`,
  `ofs_str_*`, `ofs_alloc`/`ofs_free`, `strlen`, `getenv`, `puts`,
  `ofs_echo_color`, `echo_obsidian_nn`, `ofs_read_line` (sempre fim de entrada),
  `ofs_input_eof`, `xen_open` (responde "não existe"), `opendir` (nulo). Qualquer
  outra extern falha na chamada com `extern '<nome>' nao suportado no playground`.
- `attach`: resolve pela biblioteca embutida (`public/interp/biblioteca.json`),
  com a mesma ordem de busca do nativo. Um arquivo fora dela falha na expansão
  com a mesma mensagem de erro de attach do nativo.
- Memória: teto de 128 MB por execução (`--max-memory`). Ao chegar nele, o
  alocador encerra com a mensagem "memoria esgotada (limite do playground)".
- Saída: 64 KB somados (stdout + stderr). Tempo: 5 s, aplicado pelo runner (`public/runner.js`).

## Alocador

Blocos por classe de potência de 2, com cabeçalho de 8 bytes. `ofs_free` devolve
à lista só blocos vivos do próprio heap (acima de `__heap_base`); literais do
programa e double free são ignorados. Upgrade previsto: alocador com coalescência.

## Correções do IR (postprocess.py)

1. Remove `nocapture`, que o verificador do LLVM 23 rejeita.
2. Recalcula o tamanho das constantes de string em bytes UTF-8.
3. Chama `__ofs_init_globals` no começo de `ofs_run`. O `ofs_run` do IR vira
   `ofs_run_ir`, e o export `ofs_run` é o wrapper em `stubs.c` (que recusa modos).

## Testes

```bash
node --test wasm/testes/        # 49: imports, hello, núcleo, exemplos, M4 (rejeições)
node --test tests/              # 4: worker do navegador com o .wasm real
node wasm/testes/checar-imports.mjs public/interp/ofs-interp.wasm
```

Os esperados de `wasm/testes/esperados/` foram gerados pelo `ofs` nativo.
