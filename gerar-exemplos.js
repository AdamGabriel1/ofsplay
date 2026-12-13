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

// Mesma paleta do estilo.css (contraste WCAG AA — ver README).
const CSS = `
:root{--fundo:#10141b;--painel:#171d26;--borda:#2a3444;--texto:#e8ecf3;
--suave:#a8b3c4;--reservada:#82c4ff;--tipo:#7ce0b3;--string:#ffb86c;
--numero:#d2a8ff;--comentario:#8b95a7;--anexo:#6ee7ff;--acento:#1d4ed8;
--acento-foco:#60a5fa;--mono:ui-monospace,"SF Mono",Menlo,Consolas,monospace}
*{box-sizing:border-box}body{margin:0;background:var(--fundo);color:var(--texto);
font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;line-height:1.55}
a{color:var(--acento-foco)}
.topo{background:var(--painel);border-bottom:1px solid var(--borda)}
.topo-conteudo,.corpo{max-width:980px;margin:0 auto;padding:1rem 1.25rem}
h1{margin:0;font-size:1.5rem}.desc{color:var(--suave);margin:.3rem 0 0}
nav{margin-top:.6rem;font-size:.95rem}
pre{margin:0;background:var(--painel);border:1px solid var(--borda);border-radius:8px;
padding:1rem;overflow:auto;font:.9rem/1.5 var(--mono);tab-size:4}
.r-reservada{color:var(--reservada);font-weight:600}.r-tipo{color:var(--tipo)}
.r-string{color:var(--string)}.r-numero{color:var(--numero)}
.r-comentario{color:var(--comentario);font-style:italic}.r-anexo{color:var(--anexo)}
.rodape{color:var(--suave);font-size:.85rem}
a:focus-visible{outline:3px solid var(--acento-foco);outline-offset:2px}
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
