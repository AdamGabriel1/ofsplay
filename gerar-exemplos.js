#!/usr/bin/env node
/*
 * Ofsplay — gerador dos dados de exemplos.
 *
 * Lê os programas `.ofs` de exemplos/ e produz:
 *
 *   1. public/dados-exemplos.js  — a lista que o playground usa no menu
 *      (gerada, não editar à mão: rodar `node gerar-exemplos.js`);
 *   2. exemplos-html/<nome>.html — uma página estática por exemplo, com
 *      o código já realçado — o "modo somente-HTML": abre direto no
 *      navegador (file://) sem servidor nenhum;
 *   3. exemplos-html/indice.html — o índice das páginas acima.
 *
 * O realce das páginas estáticas usa exatamente o mesmo módulo do
 * editor ao vivo (public/realce.js), então as cores não divergem.
 */

"use strict";

const fs = require("fs");
const path = require("path");

const REALCE = require("./public/realce.js");

const PASTA_EXEMPLOS = path.join(__dirname, "exemplos");
const PASTA_DADOS = path.join(__dirname, "public");
const PASTA_HTML = path.join(__dirname, "exemplos-html");

// Biblioteca de apoio anexada por attach_file_demo: não é um exemplo
// (não tem main), só acompanha o que a anexa.
const ARQUIVOS_APOIO = new Set(["attach_local_lib.ofs"]);

// Descrições curtas de cada exemplo (exibidas no menu e nas páginas).
const DESCRICOES = {
  attach_file_demo: "anexa uma biblioteca local com #attach",
  baremetal_minimal: "programa mínimo para o perfil bare-metal",
  bedrock_gateway: "monta pacotes de rede no estilo Bedrock",
  calculator: "funções de calculadora com tipos anotados",
  collections: "listas e iteração com cycle … in",
  extern_func: "declarações de funções externas do runtime",
  factorial: "fatorial recursivo com vein",
  fizzbuzz: "o clássico FizzBuzz de 1 a 20",
  hello: "o primeiro programa de todo mundo",
  hybrid_fault_console: "captura de erros com rift e bedrock",
  magma_cast_demo: "carrega um mod em OFS durante a execução",
  math_ops: "potência, raiz e teste de primalidade",
  monolith_advanced: "estrutura avançada com métodos (monolith)",
  packages_demo: "usa pacotes instalados (cores no terminal)",
  pointers: "ponteiros com fracture e shard",
  recursion: "Fibonacci recursivo",
  refract_demo: "base para edição ao vivo (Fault Refract)",
  saudacao: "lê texto digitado com etch",
  showcase: "tour geral pela linguagem",
  small_ints: "inteiros de largura fixa (u8, i16…)",
  string_ops: "operações com strings",
  structs: "estruturas de dados com monolith",
  test_webserver_simple: "servidor web mínimo",
  type_cast: "conversões de tipo",
  variables: "variáveis e tipos básicos",
  webserver_demo: "servidor web com rotas",
  while_loop: "laço while clássico",
};

function nomeBonito(id) {
  return id
    .split("_")
    .map((p) => (p === "demo" ? "demo" : p.charAt(0).toUpperCase() + p.slice(1)))
    .join(" ");
}

// ------------------------------------------------------------- HTML base

// Mesma paleta e tokens do estilo.css (ofs-libs design system; contraste WCAG AA).
const CSS = `
:root{color-scheme:light;--page:#fff;--surface:#fff;--surface-muted:#f7f4fb;--ink:#21172b;
--muted:#5f566d;--line:#e7e0ee;--accent:#7c3aed;--accent-hover:#6d28d9;--focus:#6d28d9;
--syn-reservada:#7e2fd0;--syn-tipo:#6a4bd0;--syn-string:#8a4b0f;--syn-numero:#a31bb0;
--syn-comentario:#5f566d;--syn-anexo:#0f6a7a;--mono:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;
--font:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){color-scheme:dark;--page:#111;
--surface:#1a1a1a;--surface-muted:#242424;--ink:#f5f5f5;--muted:#b3b3b3;--line:#383838;
--accent:#c084fc;--accent-hover:#d8b4fe;--focus:#d8b4fe;--syn-reservada:#c084fc;--syn-tipo:#a78bfa;
--syn-string:#f5b56a;--syn-numero:#f0abfc;--syn-comentario:#a3a3a3;--syn-anexo:#67e8f9}}
*{box-sizing:border-box}body{margin:0;background:var(--page);color:var(--ink);font-family:var(--font);line-height:1.55}
a{color:var(--accent)}
.topo{background:var(--surface);border-bottom:1px solid var(--line)}
.topo-conteudo,.corpo{max-width:980px;margin:0 auto;padding:1rem 1.25rem}
h1{margin:0;font-size:1.4rem;font-weight:800;letter-spacing:-.02em}.desc{color:var(--muted);margin:.3rem 0 0}
nav{margin-top:.6rem;font-size:.92rem}
pre{margin:0;background:var(--surface-muted);border:1px solid var(--line);border-radius:10px;
padding:1rem;overflow:auto;font:.9rem/1.5 var(--mono);tab-size:4;color:var(--ink)}
.r-reservada{color:var(--syn-reservada);font-weight:650}.r-tipo{color:var(--syn-tipo)}
.r-string{color:var(--syn-string)}.r-numero{color:var(--syn-numero)}
.r-comentario{color:var(--syn-comentario);font-style:italic}.r-anexo{color:var(--syn-anexo)}
.rodape{color:var(--muted);font-size:.85rem}
:focus-visible{outline:3px solid var(--focus);outline-offset:2px;border-radius:4px}
`;

function paginaExemplo(ex, apoio) {
  const listaApoio = apoio
    .map((a) => `<li><a href="${a.id}.html">${REALCE.escapar(a.nome)}</a> (arquivo anexado por este exemplo)</li>`)
    .join("");
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${REALCE.escapar(ex.nome)} — exemplo de OFS (Ofsplay)</title>
<style>${CSS}</style>
</head>
<body>
<header class="topo">
  <div class="topo-conteudo">
    <h1>${REALCE.escapar(ex.nome)}</h1>
    <p class="desc">${REALCE.escapar(ex.descricao)}</p>
    <nav aria-label="Navegação dos exemplos">
      <a href="indice.html">Índice de exemplos</a> ·
      <a href="../public/index.html?exemplo=${REALCE.escapar(ex.id)}">Abrir no playground</a> ·
      <a href="../public/index.html">Playground</a>
    </nav>
  </div>
</header>
<main class="corpo">
  <h2 class="visually-hidden" style="position:absolute;left:-9999px">Código</h2>
  <pre><code>${REALCE.realcarHtml(ex.codigo)}</code></pre>
  ${apoio.length ? `<h2>Arquivos de apoio</h2><ul>${listaApoio}</ul>` : ""}
</main>
<footer class="corpo rodape">
  <p>Página estática do Ofsplay: mostra o código sem precisar de servidor.
  Para executar, use o playground (precisa do backend).</p>
</footer>
</body>
</html>
`;
}

function paginaIndice(exemplos) {
  const itens = exemplos
    .map(
      (ex) =>
        `<li><a href="${ex.id}.html">${REALCE.escapar(ex.nome)}</a> — ${REALCE.escapar(ex.descricao)}</li>`
    )
    .join("\n");
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Exemplos de OFS (modo somente-HTML) — Ofsplay</title>
<style>${CSS}</style>
</head>
<body>
<header class="topo">
  <div class="topo-conteudo">
    <h1>Exemplos de OFS</h1>
    <p class="desc">Modo somente-HTML: cada página mostra o código de um exemplo,
    realçado, sem precisar de servidor. Para executar os programas, use o
    <a href="../public/index.html">playground</a>.</p>
  </div>
</header>
<main class="corpo">
  <ul>
${itens}
  </ul>
</main>
<footer class="corpo rodape">
  <p>Ofsplay é um produto independente; OFS é a linguagem que estes exemplos usam.</p>
</footer>
</body>
</html>
`;
}

// ------------------------------------------------------------ geração

function main() {
  const arquivos = fs
    .readdirSync(PASTA_EXEMPLOS)
    .filter((f) => f.endsWith(".ofs") && !ARQUIVOS_APOIO.has(f))
    .sort();

  const exemplos = [];
  const apoio = [];
  for (const arquivo of arquivos) {
    const id = arquivo.replace(/\.ofs$/, "");
    const codigo = fs.readFileSync(path.join(PASTA_EXEMPLOS, arquivo), "utf8");
    exemplos.push({
      id,
      nome: nomeBonito(id),
      descricao: DESCRICOES[id] || "exemplo da linguagem",
      codigo,
    });
  }
  for (const arquivo of ARQUIVOS_APOIO) {
    const caminho = path.join(PASTA_EXEMPLOS, arquivo);
    if (!fs.existsSync(caminho)) continue;
    const id = arquivo.replace(/\.ofs$/, "");
    apoio.push({
      id,
      nome: arquivo,
      codigo: fs.readFileSync(caminho, "utf8"),
    });
  }

  // 1. dados do menu do playground
  const dados =
    "/* Gerado por gerar-exemplos.js — não editar à mão. */\n" +
    "window.OFSPLAY_EXEMPLOS = " +
    JSON.stringify(exemplos, null, 2) +
    ";\n";
  fs.writeFileSync(path.join(PASTA_DADOS, "dados-exemplos.js"), dados);

  // 2. uma página estática por exemplo
  fs.mkdirSync(PASTA_HTML, { recursive: true });
  for (const ex of exemplos) {
    const anexados = ex.id === "attach_file_demo" ? apoio : [];
    fs.writeFileSync(
      path.join(PASTA_HTML, ex.id + ".html"),
      paginaExemplo(ex, anexados)
    );
  }

  // 3. índice
  fs.writeFileSync(path.join(PASTA_HTML, "indice.html"), paginaIndice(exemplos));

  process.stdout.write(
    `gerados: public/dados-exemplos.js (${exemplos.length} exemplos) e ` +
      `${exemplos.length + 1} páginas em exemplos-html/\n`
  );
}

main();
