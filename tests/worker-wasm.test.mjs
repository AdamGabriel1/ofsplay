// Worker do navegador (public/ofs-worker.js) com o interpretador WASM real.
// Roda o worker num contexto vm (sem navegador): carrega o .wasm pelo mesmo
// caminho que a página usa e confere o contrato do resultado.
// Uso: node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(RAIZ, "public");
const worker = fs.readFileSync(path.join(PUBLIC, "ofs-worker.js"), "utf8");

// Simula self/postMessage do worker. Devolve um executor que espera a resposta "fim".
function subirWorker() {
  let aoReceber = null;
  const mensagens = [];
  const self = { onmessage: null, postMessage: null };
  self.postMessage = (m) => {
    mensagens.push(m);
    if (aoReceber && (m.tipo === "pronto" || m.tipo === "fim" || m.tipo === "falha")) {
      const f = aoReceber; aoReceber = null; f(m);
    }
  };
  const ctx = vm.createContext({
    self,
    fetch: async (url) => {
      const dados = fs.readFileSync(path.resolve(PUBLIC, url));
      return {
        ok: true,
        arrayBuffer: async () => dados.buffer.slice(dados.byteOffset, dados.byteOffset + dados.length),
        json: async () => JSON.parse(dados.toString("utf8")),
      };
    },
    TextEncoder, TextDecoder, WebAssembly, performance,
  });
  vm.runInContext(worker, ctx);
  const esperar = () => new Promise((ok) => { aoReceber = ok; });
  return {
    async carregar() {
      const p = esperar();
      self.onmessage({ data: { tipo: "carregar", url: "interp/ofs-interp.wasm" } });
      const m = await p;
      assert.equal(m.tipo, "pronto", JSON.stringify(m));
    },
    async executar(codigo) {
      const p = esperar();
      self.onmessage({ data: { tipo: "executar", id: 1, codigo } });
      const m = await p;
      assert.equal(m.tipo, "fim", JSON.stringify(m));
      return m.resultado;
    },
  };
}

test("programa imprime e termina com codigo 0", async () => {
  const w = subirWorker();
  await w.carregar();
  const r = await w.executar('core main() { echo("ola"); }');
  assert.equal(r.saida, "ola\n");
  assert.equal(r.codigo, 0);
  assert.equal(r.erros, "");
  assert.equal(r.truncado, false);
  assert.equal(typeof r.duracaoMs, "number");
});

test("erro de compilacao vai para erros, codigo null, sem saida", async () => {
  const w = subirWorker();
  await w.carregar();
  const r = await w.executar("!x");
  assert.equal(r.codigo, null);
  assert.equal(r.saida, "");
  assert.match(r.erros, /ERRO SINTATICO/);
});

test("saida acima de 64 KB e cortada e marcada como truncada", async () => {
  const w = subirWorker();
  await w.carregar();
  const r = await w.executar('core main() { forge i = 0; while (i < 20000) { echo("0123456789"); i++; } }');
  assert.equal(r.truncado, true);
  assert.equal(r.codigo, null);
  assert.ok(r.saida.length <= 64 * 1024);
});

test("programa com quartz e rejeitado antes de rodar (stdout vazio)", async () => {
  const w = subirWorker();
  await w.carregar();
  const r = await w.executar('core main() {\n    echo(1);\n    quartz { "nop" }\n}\n');
  assert.equal(r.saida, "");
  assert.notEqual(r.codigo, 0);
  assert.match(r.erros, /linha/);
});
