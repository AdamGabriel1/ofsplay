/*
 * Ofsplay — testes do backend e das páginas.
 *
 * Roda sem internet e sem o compilador de verdade: as partes que
 * precisam de um `ofs` usam o mock de tests/mock-ofs.js. Os testes de
 * integração com o compilador real pulam com aviso quando não há ofs
 * (mesmo contrato da Lapida: sem ofs no PATH e sem LAPIDA_OFS, pula;
 * com LAPIDA_OFS apontando para algo inválido, falha).
 *
 * Uso:  node servidor.teste.js
 */

"use strict";

const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { servidor, executarCodigo, caminhoSeguro, LIMITE_SAIDA_BYTES } = require("./servidor.js");

const MOCK = path.join(__dirname, "tests", "mock-ofs.js");

// ---------------------------------------------------------------- helpers
function ouvir() {
  return new Promise((resolve) => {
    servidor.listen(0, "127.0.0.1", () => {
      resolve(servidor.address().port);
    });
  });
}

function fechar() {
  return new Promise((resolve) => servidor.close(resolve));
}

async function post(porta, corpo) {
  return fetch(`http://127.0.0.1:${porta}/api/executar`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(corpo),
  });
}

/** Gate do compilador real (padrão da Lapida): variável explícita que
 *  aponta para um arquivo válido conta como disponível; variável
 *  explícita inválida falha o teste; sem ofs nenhum, pula com aviso.
 *
 *  Só LAPIDA_OFS (e o PATH) valem: OFSPLAY_OFS é setada pela PRÓPRIA
 *  suíte para apontar o mock — e o callback de test.before roda antes
 *  do resto do módulo no Node 24, então ela já estaria ocupada quando
 *  os testes reais fossem registrados. */
function ofsOuPula(contexto) {
  const explicitos = [process.env.LAPIDA_OFS].filter(
    (v) => v && v.trim() !== ""
  );
  for (const caminho of explicitos) {
    if (fs.existsSync(caminho)) return true;
  }
  const noPath = (process.env.PATH || "").split(path.delimiter).some((p) => {
    if (!p) return false;
    try {
      return fs.statSync(path.join(p, "ofs")).isFile();
    } catch {
      return false;
    }
  });
  if (noPath) return true;
  if (explicitos.length > 0) {
    assert.ok(
      false,
      `${explicitos.join(", ")} não aponta para um ofs executável (exigido por ${contexto})`
    );
  }
  process.stderr.write(`[IGNORADO] ${contexto}: ofs não encontrado no PATH nem em LAPIDA_OFS\n`);
  return false;
}

// decidido UMA vez, no load do módulo, antes de qualquer hook:
// o gate dos testes [ofs real] usa este valor fixo
const TEM_OFS_REAL = ofsOuPula("[ofs real]");

// ------------------------------------------------------------------ testes

// Um "ofs" de mentira precisa ser um executável que aceita [run, arq]:
// um wrapper de duas linhas chamando o mock com o node certo.
const os = require("node:os");

function wrapperMock() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ofsplay-mock-"));
  const caminho = path.join(dir, "ofs");
  fs.writeFileSync(
    caminho,
    `#!/bin/sh\nexec "${process.execPath}" "${MOCK}" "$@"\n`,
    { mode: 0o755 }
  );
  return { dir, caminho };
}

let MOCK_OFS;

test.before(() => {
  const w = wrapperMock();
  MOCK_OFS = w.caminho;
  process.env.OFSPLAY_OFS = MOCK_OFS;
});

test.after(() => {
  delete process.env.OFSPLAY_OFS;
  try {
    fs.rmSync(path.dirname(MOCK_OFS), { recursive: true, force: true });
  } catch {}
});

test("execução comum: código 0 e saída do programa", async () => {
  const r = await new Promise((resolve) =>
    executarCodigo("// olá\n", MOCK_OFS, resolve)
  );
  assert.strictEqual(r.codigo, 0);
  assert.ok(r.saida.includes("mock: // olá"), `saída estranha: ${r.saida}`);
  assert.strictEqual(r.truncado, false);
  assert.strictEqual(r.porTempo, false);
  assert.strictEqual(r.erros, "");
  assert.ok(Number.isFinite(r.duracaoMs));
});

test("limite de tempo: programa que dorme é morto aos 5 s", async () => {
  const inicio = Date.now();
  const r = await new Promise((resolve) =>
    executarCodigo("// DORME 60000\n", MOCK_OFS, resolve)
  );
  const decorrido = Date.now() - inicio;
  assert.strictEqual(r.porTempo, true);
  assert.strictEqual(r.codigo, null, "morto por sinal não tem código de saída");
  assert.ok(decorrido < 8000, `demorou ${decorrido} ms para derrubar`);
});

test("limite de saída: 200 KB são truncados em 64 KB", async () => {
  const r = await new Promise((resolve) =>
    executarCodigo("// IMPRIME 200000\n", MOCK_OFS, resolve)
  );
  assert.strictEqual(r.truncado, true);
  assert.ok(
    r.saida.length <= LIMITE_SAIDA_BYTES,
    `saída veio com ${r.saida.length} bytes`
  );
  assert.strictEqual(r.porTempo, false);
});

test("erro em tempo de execução: código 1 e stderr", async () => {
  const r = await new Promise((resolve) =>
    executarCodigo("// ERRO 1\n", MOCK_OFS, resolve)
  );
  assert.strictEqual(r.codigo, 1);
  assert.ok(r.erros.includes("erro simulado"), `stderr: ${r.erros}`);
  assert.ok(r.erros.includes("codigo.ofs"), "mensagem cita o arquivo");
});

test("erro de compilação: código 1 e diagnóstico", async () => {
  const r = await new Promise((resolve) =>
    executarCodigo("// ERRO_SINTAXE\n", MOCK_OFS, resolve)
  );
  assert.strictEqual(r.codigo, 1);
  assert.ok(r.saida.includes("ERRO SINTATICO"), `saída: ${r.saida}`);
});

test("limpeza: o diretório temporário não vaza", async () => {
  const antes = fs.readdirSync(os.tmpdir()).filter((d) => d.startsWith("ofsplay-")).length;
  await new Promise((resolve) => executarCodigo("// x\n", MOCK_OFS, resolve));
  await new Promise((resolve) => setTimeout(resolve, 300));
  const depois = fs.readdirSync(os.tmpdir()).filter((d) => d.startsWith("ofsplay-")).length;
  assert.ok(depois <= antes, `temporários antes=${antes} depois=${depois}`);
});

// ------------------------------------------------------------- servidor

test("servidor: POST executa e devolve JSON", async (t) => {
  const porta = await ouvir();
  t.after(() => fechar());

  const resp = await post(porta, { codigo: "// oi\n" });
  assert.strictEqual(resp.status, 200);
  const corpo = await resp.json();
  assert.strictEqual(corpo.codigo, 0);
  assert.ok(corpo.saida.includes("mock: // oi"));
});

test("servidor: corpo sem campo codigo é 400", async (t) => {
  const porta = await ouvir();
  t.after(() => fechar());
  const resp = await post(porta, { semCampo: true });
  assert.strictEqual(resp.status, 400);
});

test("servidor: corpo vazio é 400", async (t) => {
  const porta = await ouvir();
  t.after(() => fechar());
  const resp = await fetch(`http://127.0.0.1:${porta}/api/executar`, {
    method: "POST",
    body: "",
  });
  assert.strictEqual(resp.status, 400);
});

test("servidor: código gigante é recusado com 413", async (t) => {
  const porta = await ouvir();
  t.after(() => fechar());
  const resp = await post(porta, { codigo: "// " + "x".repeat(300 * 1024) });
  assert.strictEqual(resp.status, 413);
});

test("servidor: GET / serve a página do playground", async (t) => {
  const porta = await ouvir();
  t.after(() => fechar());
  const resp = await fetch(`http://127.0.0.1:${porta}/`);
  assert.strictEqual(resp.status, 200);
  assert.ok(resp.headers.get("content-type").includes("text/html"));
  const html = await resp.text();
  assert.ok(html.includes("Ofsplay"));
});

test("servidor: /exemplos-html/ e /public/ servem as páginas estáticas", async (t) => {
  const porta = await ouvir();
  t.after(() => fechar());
  for (const caminho of ["/exemplos-html/hello.html", "/public/index.html", "/public/realce.js"]) {
    const resp = await fetch(`http://127.0.0.1:${porta}${caminho}`);
    assert.strictEqual(resp.status, 200, `${caminho} deveria existir`);
    const corpo = await resp.text();
    assert.ok(corpo.length > 100, `${caminho} veio vazio`);
    assert.ok(!corpo.includes("arquivo não encontrado"));
  }
});

test("servidor: caminho com .. é recusado", async (t) => {
  const porta = await ouvir();
  t.after(() => fechar());
  const resp = await fetch(`http://127.0.0.1:${porta}/../servidor.js`);
  assert.ok([400, 404].includes(resp.status));
  const texto = await resp.text();
  assert.ok(!texto.includes("acharOfs"), "não pode vazar código do servidor");
});

test("caminhoSeguro: '..' codificado para o irmão 'public2' é recusado", () => {
  const base = path.join(__dirname, "public");
  assert.strictEqual(caminhoSeguro(base, "/..%2Fpublic2/x.html"), null);
  // o parser de URL normaliza "/../" literal, então o resultado fica dentro da base
  assert.ok(caminhoSeguro(base, "/../public2/x.html").startsWith(base + path.sep));
  assert.strictEqual(caminhoSeguro(base, "/index.html"), path.join(base, "index.html"));
});

test("servidor: /api/executar sem ofs devolve erro claro (500)", async (t) => {
  const porta = await ouvir();
  t.after(() => fechar());
  const salvo = process.env.OFSPLAY_OFS;
  delete process.env.OFSPLAY_OFS;
  const salvoLapida = process.env.LAPIDA_OFS;
  delete process.env.LAPIDA_OFS;
  const salvoPath = process.env.PATH;
  process.env.PATH = "/caminho/vazio";
  try {
    const resp = await post(porta, { codigo: "// x\n" });
    assert.strictEqual(resp.status, 500);
    const corpo = await resp.json();
    assert.ok(corpo.erro.includes("ofs"));
  } finally {
    process.env.PATH = salvoPath;
    if (salvo) process.env.OFSPLAY_OFS = salvo;
    if (salvoLapida) process.env.LAPIDA_OFS = salvoLapida;
  }
});

// ------------------------------------------------- HTML sem dados pessoais

const PADROES_VEDADOS = [
  /\/home\/[a-z]/i, // caminhos de usuário Unix
  /\/Users\//, // macOS
  /C:\\Users\\/i, // Windows
  /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i, // e-mails
];

const PASTAS_PARA_VARRER = [
  ["public", ["index.html", "estilo.css", "editor.js", "realce.js", "dados-exemplos.js"]],
];

test("páginas: nenhum arquivo público tem caminho local ou e-mail", () => {
  for (const [pasta, arquivos] of PASTAS_PARA_VARRER) {
    for (const nome of arquivos) {
      const conteudo = fs.readFileSync(path.join(__dirname, pasta, nome), "utf8");
      for (const padrao of PADROES_VEDADOS) {
        assert.ok(
          !padrao.test(conteudo),
          `${pasta}/${nome} bateu no padrão ${padrao}`
        );
      }
    }
  }
});

test("páginas estáticas dos exemplos: sem dados pessoais e com realce", () => {
  const pasta = path.join(__dirname, "exemplos-html");
  const arquivos = fs.readdirSync(pasta).filter((f) => f.endsWith(".html"));
  const paginasCodigo = arquivos.filter((f) => f !== "indice.html");
  assert.ok(paginasCodigo.length >= 27, `só ${paginasCodigo.length} páginas geradas`);
  for (const nome of arquivos) {
    const conteudo = fs.readFileSync(path.join(pasta, nome), "utf8");
    for (const padrao of PADROES_VEDADOS) {
      assert.ok(!padrao.test(conteudo), `${nome} bateu em ${padrao}`);
    }
    assert.ok(conteudo.includes("<span") || nome === "indice.html", `${nome} sem realce`);
    if (nome === "indice.html") {
      assert.ok(conteudo.includes("<li>"), "índice sem lista de exemplos");
    }
    assert.ok(conteudo.includes("lang=\"pt-BR\""), `${nome} sem idioma`);
  }
});

// --------------------------------------------- integração com ofs de verdade

test("[ofs real] hello devolve código 0 e Hello, World!", { skip: !TEM_OFS_REAL }, async () => {
  const ofs = process.env.LAPIDA_OFS || "ofs";
  const r = await new Promise((resolve) =>
    executarCodigo('core main() {\n    echo("Hello, World!");\n}\n', ofs, resolve)
  );
  assert.strictEqual(r.codigo, 0, `stderr: ${r.erros}`);
  assert.ok(r.saida.includes("Hello, World!"), `saída: ${r.saida}`);
  assert.strictEqual(r.truncado, false);
});

test("[ofs real] erro de sintaxe devolve código 1", { skip: !TEM_OFS_REAL }, async () => {
  const ofs = process.env.LAPIDA_OFS || "ofs";
  const r = await new Promise((resolve) =>
    executarCodigo("core main() {\n    echo(1\n}\n", ofs, resolve)
  );
  assert.strictEqual(r.codigo, 1);
  assert.ok(
    r.saida.includes("ERRO") || r.erros.includes("error"),
    `sem diagnóstico: saida=${r.saida} erros=${r.erros}`
  );
});

test("[ofs real] loop infinito morre no limite de tempo", { skip: !TEM_OFS_REAL }, async () => {
  const ofs = process.env.LAPIDA_OFS || "ofs";
  const r = await new Promise((resolve) =>
    executarCodigo(
      "core main() {\n    forge i = 0;\n    while (true) { i++; }\n}\n",
      ofs,
      resolve
    )
  );
  assert.strictEqual(r.porTempo, true);
  assert.strictEqual(r.codigo, null);
});
