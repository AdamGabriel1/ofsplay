#!/usr/bin/env bash
# Gera public/interp/ofs-interp.wasm: o interpretador OFS compilado para WebAssembly.
#
# Entradas:
#   OFS_FONTE  pasta `ofs/` do repositorio do compilador OFS (Obsidian-Fault-Script).
#   OFSCC      compilador ofscc (padrao /usr/lib/ofs/ofscc).
#   llc, wasm-ld, clang do LLVM 23.
# As partes alteradas para wasm (wasm/ofscc/*.ofs e wasm/driver.ofs) sao sobrepostas
# sobre uma copia da arvore do compilador; o resto vem de OFS_FONTE, sem alteracao.
#
#   OFS_FONTE=/caminho/Obsidian-Fault-Script/ofs ./wasm/build.sh
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
RAIZ="$(cd "$HERE/.." && pwd)"
: "${OFS_FONTE:?defina OFS_FONTE com a pasta ofs/ do compilador OFS}"
OFSCC="${OFSCC:-/usr/lib/ofs/ofscc}"
TREE="$HERE/build/arvore"
SAIDA="$HERE/build/saida"
DESTINO="$RAIZ/public/interp/ofs-interp.wasm"

rm -rf "$TREE" "$SAIDA"
mkdir -p "$TREE" "$SAIDA" "$(dirname "$DESTINO")"
cp -r "$OFS_FONTE" "$TREE/ofs"
cp "$HERE/driver.ofs" "$TREE/driver.ofs"
cp "$HERE/ofscc/"*.ofs "$TREE/ofs/ofscc/"

cd "$TREE"
OFS_STDLIB_PATH="$TREE/ofs/stdlib" OFSCC_TARGET=wasm32-unknown-none OFSCC_MODE=ir \
  OFSCC_INPUT=driver.ofs OFSCC_C_OUT="$SAIDA/bruto.ll" "$OFSCC" >"$SAIDA/ofscc.log" 2>&1
python3 "$HERE/postprocess.py" "$SAIDA/bruto.ll" "$SAIDA/pos.ll"
llc -mtriple=wasm32-unknown-unknown -filetype=obj -O1 "$SAIDA/pos.ll" -o "$SAIDA/interp.o"
clang --target=wasm32-unknown-unknown -nostdlib -fno-builtin -O1 -c "$HERE/runtime/runtime.c" -o "$SAIDA/runtime.o"
clang --target=wasm32-unknown-unknown -nostdlib -fno-builtin -O1 -c "$HERE/runtime/stubs.c" -o "$SAIDA/stubs.o"
# --max-memory: teto de 128 MB por execucao (o alocador falha limpo ao chegar nele)
wasm-ld --no-entry --export=ofs_run --export=ofs_alloc --export=ofs_erro --export=ofs_modo --export=ofs_vfs_put \
  --export-memory --allow-undefined --max-memory=134217728 \
  -o "$DESTINO" "$SAIDA/interp.o" "$SAIDA/runtime.o" "$SAIDA/stubs.o" 2>"$SAIDA/link.log"
node "$RAIZ/wasm/testes/checar-imports.mjs" "$DESTINO"
echo "interpretador: $DESTINO"
