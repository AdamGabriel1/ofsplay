// Ambiente comum dos testes do interpretador WASM.
// Contrato igual ao de cliente/worker-ofs.js: exports memory, ofs_alloc, ofs_run
// (retorno < 0 = erro de compilacao), ofs_erro (ptr para string C) e, opcional, ofs_modo.
// Imports: env.js_write, env.js_write_err, env.js_exit, env.agora, env.aleatorio, env.memory.
// Caminho do .wasm: variavel OFS_INTERP_WASM, ou public/interp/ofs-interp.wasm.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const RAIZ = dirname(fileURLToPath(import.meta.url));
export const WASM = process.env.OFS_INTERP_WASM ?? join(RAIZ, '..', '..', 'public', 'interp', 'ofs-interp.wasm');
export const IMPORTS_PERMITIDOS = ['env.memory', 'env.js_write', 'env.js_write_err', 'env.js_exit', 'env.agora', 'env.aleatorio'];
export const CHAMADAS_PROIBIDAS = /dlopen|dlsym|system|fork/;

export function lerWasm() {
  if (!existsSync(WASM)) throw new Error(`build ausente: ${WASM} (faca o build ou defina OFS_INTERP_WASM)`);
  return readFileSync(WASM);
}

function biblioteca() {
  return JSON.parse(readFileSync(join(RAIZ, '..', '..', 'public', 'interp', 'biblioteca.json'), 'utf8'));
}

class Saida extends Error {
  constructor(codigo) { super(`js_exit(${codigo})`); this.codigo = codigo; }
}

function lerC(memoria, ptr) {
  const v = new Uint8Array(memoria.buffer);
  let fim = ptr;
  while (fim < v.length && v[fim] !== 0) fim++;
  return new TextDecoder().decode(v.subarray(ptr, fim));
}

// Roda o programa e devolve { stdout, stderr, codigo }. stderr inclui a mensagem de erro de compilacao.
// opcoes.modo ('refract' ou 'fossil') chama ofs_modo antes de ofs_run.
export async function executar(bytes, fonte, { modo } = {}) {
  const stdout = [];
  const stderr = [];
  const dec = new TextDecoder();
  const mod = new WebAssembly.Module(bytes);
  let memoria = null;
  const env = {
    js_write: (p, n) => stdout.push(dec.decode(new Uint8Array(memoria.buffer, p, n).slice())),
    js_write_err: (p, n) => stderr.push(dec.decode(new Uint8Array(memoria.buffer, p, n).slice())),
    js_exit: (c) => { throw new Saida(c); },
    agora: () => Date.now(),
    aleatorio: () => Math.random(),
  };
  if (WebAssembly.Module.imports(mod).some((i) => i.name === 'memory')) {
    env.memory = new WebAssembly.Memory({ initial: 256, maximum: 65536 });
  }
  const instance = await WebAssembly.instantiate(mod, { env });
  const x = instance.exports;
  memoria = env.memory ?? x.memory;
  for (const f of ['ofs_alloc', 'ofs_run']) {
    if (typeof x[f] !== 'function') throw new Error(`contrato: export ${f} ausente`);
  }

  // biblioteca dos exemplos no sistema virtual (como o worker da pagina)
  const enc = new TextEncoder();
  for (const [nome, texto] of Object.entries(biblioteca())) {
    const n = enc.encode(nome); const d = enc.encode(texto);
    const pn = Number(x.ofs_alloc(BigInt(n.length + 1)));
    new Uint8Array(memoria.buffer, pn, n.length + 1).set([...n, 0]);
    const pd = Number(x.ofs_alloc(BigInt(d.length + 1)));
    new Uint8Array(memoria.buffer, pd, d.length).set(d);
    x.ofs_vfs_put(pn, pd, BigInt(d.length));
  }

  const b = new TextEncoder().encode(fonte);
  let codigo;
  let erro = '';
  try {
    const p = Number(x.ofs_alloc(BigInt(b.length + 1)));
    new Uint8Array(memoria.buffer, p, b.length + 1).set([...b, 0]);
    if (modo) {
      if (typeof x.ofs_modo !== 'function') throw new Error('contrato: export ofs_modo ausente');
      const pm = Number(x.ofs_alloc(BigInt(modo.length)));
      new Uint8Array(memoria.buffer, pm, modo.length).set(new TextEncoder().encode(modo));
      x.ofs_modo(pm, BigInt(modo.length));
    }
    codigo = Number(x.ofs_run(p));
    if (codigo < 0 && typeof x.ofs_erro === 'function') erro = lerC(memoria, x.ofs_erro());
  } catch (e) {
    if (e instanceof Saida) codigo = e.codigo;
    else if (e instanceof WebAssembly.RuntimeError) { codigo = 1; erro = `trap: ${e.message}\n`; }
    else throw e;
  }
  return { stdout: stdout.join(''), stderr: stderr.join('') + erro, codigo };
}

// Esperado do ofs nativo: wasm/testes/esperados (gerado pelo ofs nativo).
export function esperadoDe(nome) {
  for (const dir of [join(RAIZ, 'esperados')]) {
    const out = join(dir, `${nome}.out`);
    if (existsSync(out)) {
      return {
        out: readFileSync(out, 'utf8').replace(/\n+$/, ''),
        code: Number(readFileSync(join(dir, `${nome}.code`), 'utf8').trim()),
      };
    }
  }
  throw new Error(`sem esperado para ${nome}`);
}
