#!/usr/bin/env node
/*
 * Monta o site estático do Ofsplay em _site/ (usado pelo GitHub Pages).
 *
 *   node montar-site.js
 *
 * Mantém o mesmo layout do repositório, para que os links relativos
 * funcionem igual no Pages e no disco:
 *   _site/index.html          redireciona para public/
 *   _site/public/             o playground
 *   _site/public/exemplos-html/  link "Ver exemplos sem servidor" do playground
 *   _site/exemplos-html/      as páginas dos exemplos (apontam para ../public/)
 *
 * A pasta de exemplos aparece duas vezes porque o playground e as páginas
 * apontam para lugares diferentes; cópia é mais simples que reescrever links.
 *
 * Sem dependências. No Pages, o Executar roda o interpretador WASM
 * (ver public/editor.js).
 */
"use strict";

const fs = require("fs");
const path = require("path");

const RAIZ = __dirname;
const SAIDA = path.join(RAIZ, "_site");

function copiarPasta(origem, destino) {
  fs.mkdirSync(destino, { recursive: true });
  for (const nome of fs.readdirSync(origem)) {
    const de = path.join(origem, nome);
    const para = path.join(destino, nome);
    if (fs.statSync(de).isDirectory()) copiarPasta(de, para);
    else fs.copyFileSync(de, para);
  }
}

function montar() {
  fs.rmSync(SAIDA, { recursive: true, force: true });
  fs.mkdirSync(SAIDA, { recursive: true });

  copiarPasta(path.join(RAIZ, "public"), path.join(SAIDA, "public"));
  copiarPasta(path.join(RAIZ, "exemplos-html"), path.join(SAIDA, "exemplos-html"));
  copiarPasta(path.join(RAIZ, "exemplos-html"), path.join(SAIDA, "public", "exemplos-html"));

  const copia = path.join(SAIDA, "public", "exemplos-html");
  for (const nome of fs.readdirSync(copia)) {
    const arquivo = path.join(copia, nome);
    fs.writeFileSync(arquivo, fs.readFileSync(arquivo, "utf8").replaceAll('href="../public/index.html', 'href="../index.html').replaceAll("url(../public/", "url(../").replaceAll('src="../public/', 'src="../'));
  }

  fs.writeFileSync(
    path.join(SAIDA, "index.html"),
    '<!doctype html><html lang="pt-BR"><meta charset="utf-8">' +
      '<meta http-equiv="refresh" content="0; url=public/index.html">' +
      '<title>Ofsplay</title>' +
      '<link rel="canonical" href="public/index.html">' +
      '<p><a href="public/index.html">Abrir o Ofsplay</a></p></html>\n'
  );
  // o Pages publica tudo; sem isso o Jekyll ignoraria pastas com _
  fs.writeFileSync(path.join(SAIDA, ".nojekyll"), "");

  return SAIDA;
}

if (require.main === module) {
  const destino = montar();
  console.log(`site montado em ${destino}`);
}

module.exports = { montar };
