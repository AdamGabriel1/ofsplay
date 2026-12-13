#!/usr/bin/env node
/*
 * Mock do compilador `ofs` para os testes do Ofsplay.
 *
 * Os testes precisam exercitar o limite de tempo, o limite de saída e
 * os códigos de erro SEM depender do compilador de verdade (a suíte
 * roda sem internet e sem ofs instalado). Este script recebe as mesmas
 * chamadas que o backend faz (`ofs run codigo.ofs`, no diretório do
 * arquivo) e age conforme as diretrizes escritas no próprio código:
 *
 *   // DORME 20000      dorme 20 s (para o teste de limite de tempo)
 *   // IMPRIME 200000   imprime 200.000 bytes (para o limite de saída)
 *   // ERRO 1           imprime no stderr e sai com código 1
 *   // ERRO_SINTAXE     simula erro de compilação (stdout) e sai com 1
 *
 * Sem diretriz: imprime "mock: " + primeira linha do arquivo e sai 0.
 * Exit 127 se chamado sem argumentos — o launcher de verdade também
 * rejeita chamadas sem subcomando.
 */

"use strict";

const fs = require("fs");
const path = require("path");

const args = process.argv.slice(2);

if (args.length === 0 || args[0] === "--version") {
  if (args[0] === "--version") {
    process.stdout.write("ofs 9.9.9-mock\n");
    process.exit(0);
  }
  process.exit(127);
}

if (args[0] !== "run") {
  process.stderr.write("mock: subcomando não suportado: " + args[0] + "\n");
  process.exit(127);
}

const arquivo = args[1] || "codigo.ofs";
let texto = "";
try {
  texto = fs.readFileSync(path.resolve(process.cwd(), arquivo), "utf8");
} catch {
  process.stderr.write("mock: nao foi possivel abrir arquivo: " + arquivo + "\n");
  process.exit(1);
}

const linhas = texto.split("\n");

if (linhas.some((l) => l.includes("ERRO_SINTAXE"))) {
  process.stdout.write("[ERRO SINTATICO codigo.ofs:2:1]: expected expression\n");
  process.exit(1);
}

const dorme = linhas.find((l) => l.includes("DORME"));
if (dorme) {
  const ms = Number(/DORME\s+(\d+)/.exec(dorme)[1]);
  // Atomics.wait com o tempo como 4º parâmetro (timeout) — não como
  // 3º (valor esperado), senão é espera infinita na hora exata
  const ta = new Int32Array(new SharedArrayBuffer(4));
  Atomics.wait(ta, 0, 0, ms);
  process.stdout.write("dormiu " + ms + " ms\n");
  process.exit(0);
}

const imprime = linhas.find((l) => l.includes("IMPRIME"));
if (imprime) {
  const n = Number(/IMPRIME\s+(\d+)/.exec(imprime)[1]);
  const pedaco = "x".repeat(8192);
  let faltando = n;
  while (faltando > 0) {
    process.stdout.write(faltando >= pedaco.length ? pedaco : "x".repeat(faltando));
    faltando -= pedaco.length;
  }
  process.stdout.write("\n");
  process.exit(0);
}

const erro = linhas.find((l) => l.includes("ERRO "));
if (erro) {
  const codigo = Number(/ERRO\s+(\d+)/.exec(erro)[1]);
  process.stderr.write("error: erro simulado para o teste (codigo.ofs:3)\n");
  process.exit(codigo);
}

process.stdout.write("mock: " + (linhas[0] || "") + "\n");
process.exit(0);
