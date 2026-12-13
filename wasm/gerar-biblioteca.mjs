// Gera public/interp/biblioteca.json: os arquivos que os `attach` dos exemplos alcancam
// (stdlib do OFS e bibliotecas locais), no mesmo caminho virtual que o compilador usa.
//   OFS_FONTE=/caminho/ofs node wasm/gerar-biblioteca.mjs
// Caminhos virtuais: "/main.ofs" e a pasta raiz; "/stdlib/x.ofs" e a stdlib (OFS_STDLIB_PATH).
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const RAIZ = resolve(HERE, '..');
const FONTE = process.env.OFS_FONTE;
if (!FONTE) { console.error('defina OFS_FONTE (pasta ofs/ do compilador)'); process.exit(2); }
const STD = join(FONTE, 'stdlib');
const EXEMPLOS = join(RAIZ, 'exemplos');
const SAIDA = join(RAIZ, 'public', 'interp', 'biblioteca.json');

// normaliza um caminho virtual absoluto ("..", "." e barras repetidas)
function norm(p) {
  const seg = [];
  for (const s of p.split('/')) {
    if (!s || s === '.') continue;
    if (s === '..') { seg.pop(); continue; }
    seg.push(s);
  }
  return '/' + seg.join('/');
}
const dir = (p) => p.slice(0, p.lastIndexOf('/')) || '/';

// caminho virtual -> arquivo de origem
function fonteDe(v) {
  if (v.startsWith('/stdlib/')) return join(STD, v.slice('/stdlib/'.length));
  return join(EXEMPLOS, v.slice(1));
}

const ATTACH = /(?:^|\n)[ \t]*[#$]?attach[ \t]*\{[ \t]*([^}]+?)[ \t]*\}/g;
const arquivos = {};
const fila = [];

// alvos de um arquivo: attach {F:x} (relativo a pasta do arquivo) e attach {x} (stdlib)
function alvos(v, texto) {
  const out = [];
  for (const m of texto.matchAll(ATTACH)) {
    const alvo = m[1].trim();
    if (alvo.startsWith('F:')) out.push(norm(dir(v) + '/' + alvo.slice(2)));
    else out.push('/stdlib/' + alvo.replaceAll('-', '_') + '.ofs');
  }
  return out;
}

// raiz: todo exemplo .ofs
for (const f of readdirSync(EXEMPLOS).filter((x) => x.endsWith('.ofs'))) {
  const txt = readFileSync(join(EXEMPLOS, f), 'utf8');
  for (const t of alvos('/main.ofs', txt)) fila.push(t);
}

while (fila.length) {
  const v = fila.shift();
  if (v in arquivos) continue;
  const f = fonteDe(v);
  if (!existsSync(f)) { console.warn('ausente (ficara de fora):', v); continue; }
  const texto = readFileSync(f, 'utf8');
  arquivos[v] = texto;
  for (const t of alvos(v, texto)) fila.push(t);
}

mkdirSync(dirname(SAIDA), { recursive: true });
writeFileSync(SAIDA, JSON.stringify(arquivos));
const total = Object.values(arquivos).reduce((a, t) => a + Buffer.byteLength(t), 0);
console.log(`biblioteca: ${Object.keys(arquivos).length} arquivos, ${total} bytes -> ${SAIDA}`);
console.log(Object.keys(arquivos).sort().join('\n'));
