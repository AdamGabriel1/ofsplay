// M4: caminhos mortos rejeitados antes de executar, com mensagem clara e a linha do erro.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAIZ, executar, lerWasm } from './ambiente.mjs';

const mortos = [
  { arq: 'programas/mortos/quartz.ofs', linha: 4, termo: /quartz|assembly/i },
  { arq: 'programas/mortos/extern.ofs', linha: null, termo: /ofs_pow_nao_existe|nao suportado/i },
];

for (const { arq, linha, termo } of mortos) {
  test(`${arq}: rejeitado ${linha === null ? "sem linha definida" : `na linha ${linha}`} sem executar`, async () => {
    const r = await executar(lerWasm(), readFileSync(join(RAIZ, arq), 'utf8'));
    assert.notEqual(r.codigo, 0);
    assert.equal(r.stdout, '', 'nao pode imprimir nada antes de rejeitar');
    if (linha !== null) assert.match(r.stderr, new RegExp(`linha ${linha}\\b|:${linha}:\\d+`));
    assert.match(r.stderr, termo);
  });
}

// attach {magma} agora resolve pela biblioteca (stdlib/magma.ofs) e roda igual ao nativo
test('programas/attach_magma.ofs: roda e imprime 1 como o nativo', async () => {
  const r = await executar(lerWasm(), readFileSync(join(RAIZ, 'programas/attach_magma.ofs'), 'utf8'));
  assert.equal(r.codigo, 0);
  assert.equal(r.stdout, '1\n');
});

for (const modo of ['refract', 'fossil']) {
  test(`modo ${modo}: mensagem clara de nao suportado`, async () => {
    const r = await executar(lerWasm(), 'core main() {\n    echo(1);\n}\n', { modo });
    assert.notEqual(r.codigo, 0);
    assert.equal(r.stdout, '');
    assert.match(r.stderr, new RegExp(modo, 'i'));
    assert.match(r.stderr, /n[ãa]o\s+(é\s+)?suportad|indispon[ií]vel/i);
  });
}
