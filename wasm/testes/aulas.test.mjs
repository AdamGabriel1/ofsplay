// Toda aula precisa ser possível: o começo não passa, a solução passa no interpretador real.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const AULAS = createRequire(import.meta.url)("../../public/aulas.js");
const modulo = await WebAssembly.compile(readFileSync(new URL("../../public/interp/ofs-interp.wasm", import.meta.url)));

function rodar(fonte) {
  let saida = "", x;
  class Saiu extends Error { constructor(c) { super("exit"); this.c = c; } }
  const dec = new TextDecoder();
  x = new WebAssembly.Instance(modulo, { env: {
    js_write: (p, n) => { saida += dec.decode(new Uint8Array(x.memory.buffer, p, n).slice()); },
    js_write_err: () => {}, js_exit: (c) => { throw new Saiu(c); }, agora: () => 0, aleatorio: () => 0,
  } }).exports;
  const b = new TextEncoder().encode(fonte), p = Number(x.ofs_alloc(BigInt(b.length + 1)));
  new Uint8Array(x.memory.buffer, p, b.length + 1).set([...b, 0]);
  try { return { codigo: Number(x.ofs_run(p)), saida }; } catch (e) { return { codigo: e.c ?? -1, saida }; }
}

for (const a of AULAS) {
  test(`aula ${a.id}: o começo não passa e a solução passa`, () => {
    assert.equal(a.concluida(a.codigo, rodar(a.codigo)), false, "o código inicial já cumpre a aula");
    const r = rodar(a.solucao);
    assert.equal(r.saida.trim(), a.espera);
    assert.equal(a.concluida(a.solucao, r), true);
  });
}
test("escrever a resposta direto, ou só num comentário, não conclui", () => {
  const cycle = AULAS.find((a) => a.id === "cycle"), fonte = 'core main() { // cycle\n echo("3\\n2\\n1\\nFogo!"); }';
  assert.equal(cycle.concluida(fonte, { codigo: 0, saida: "3\n2\n1\nFogo!\n" }), false);
});
