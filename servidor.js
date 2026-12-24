#!/usr/bin/env node
/*
 * Ofsplay — servidor do playground.
 *
 * Backend mínimo, Node puro (sem dependências): serve os arquivos
 * estáticos de `public/` e expõe `GET /api/modo`. Com `--nativo`, também
 * `POST /api/executar`, que grava o código num diretório temporário e roda
 * `ofs run` com limite de tempo (5 s) e limite de saída (64 KB).
 *
 * Padrão: sem `--nativo` o playground roda o WASM no navegador e o
 * `/api/executar` responde 404. O modo nativo NÃO isola rede, CPU nem
 * memória — ver LIMITES.md. Para uso público, rode atrás de um container.
 *
 * Uso:
 *   node servidor.js            # WASM: só estáticos, sem execução no servidor
 *   node servidor.js --nativo   # também executa com o ofs nativo
 *   PORTA=9000 node servidor.js --nativo # porta pela variável PORTA
 *
 * O compilador é procurado em OFSPLAY_OFS, depois LAPIDA_OFS e, por
 * fim, `ofs` no PATH — o usuário instala o compilador, o Ofsplay não
 * traz um.
 */

"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");
const { spawn } = require("child_process");

// ---------------------------------------------------------------- config

const PORTA = Number(process.env.PORTA || 8765);
const ENDERECO = process.env.OFSPLAY_ENDERECO || "127.0.0.1";
const RAIZ = __dirname;
const PASTA_PUBLIC = path.join(RAIZ, "public");

const LIMITE_TEMPO_MS = 5_000; // 5 segundos de execução
const LIMITE_SAIDA_BYTES = 64 * 1024; // 64 KB de saída (stdout + stderr)
const LIMITE_CORPO_BYTES = 256 * 1024; // 256 KB de código enviado
// Teto de `ofs` simultâneos (máquina com 2 CPUs). Excedente recebe 503 em vez de fila.
const MAX_EXECUCOES = 2;
let execucoesAtivas = 0;
// Cabeçalhos em toda resposta: sem enquadramento de outro site e sem vazar a URL de origem.
const CABECALHOS_SEGURANCA = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "same-origin",
  "Content-Security-Policy": "frame-ancestors 'none'",
};
const TIMEOUT_REQUISICAO_MS = 15_000; // corpo lento não prende o servidor

// ------------------------------------------------------------ o compilador

/*
 * Acha o binário `ofs`: OFSPLAY_OFS, LAPIDA_OFS e então o PATH.
 * Segue o mesmo contrato da IDE Lapida: variável explícita que não
 * aponta para arquivo cai no PATH com aviso no stderr.
 */
function acharOfs() {
  for (const nome of ["OFSPLAY_OFS", "LAPIDA_OFS"]) {
    const valor = process.env[nome];
    if (valor && valor.trim() !== "") {
      if (fs.existsSync(valor)) return valor;
      process.stderr.write(
        `[ofsplay] ${nome}=${valor} não é um arquivo; procurando ofs no PATH\n`
      );
    }
  }
  const pastas = (process.env.PATH || "").split(path.delimiter);
  for (const pasta of pastas) {
    if (!pasta) continue;
    const candidato = path.join(pasta, "ofs");
    try {
      if (fs.statSync(candidato).isFile()) return candidato;
    } catch {
      // pasta inexistente no PATH: segue
    }
  }
  return null;
}

// --------------------------------------------------------------- executor

/*
 * Roda `ofs run` num diretório temporário.
 *
 * Limites de verdade que este processo consegue impor sozinho:
 *   - tempo: mata o GRUPO de processos (launcher, ofscc, clang) após
 *     LIMITE_TEMPO_MS — o launcher do ofs sobe filhos, matar só o
 *     filho direto deixaria netos vivos;
 *   - saída: para de contar ao atingir LIMITE_SAIDA_BYTES e mata o
 *     grupo — o programa não consegue encher a memória do servidor.
 *
 * O que este processo NÃO impõe: acesso à rede, sistema de arquivos
 * fora do temporário, CPU/memória. Ver LIMITES.md.
 */
function executarCodigo(codigo, ofs, cb) {
  fs.mkdtemp(path.join(os.tmpdir(), "ofsplay-"), (err, dir) => {
    if (err) return cb({ erro: "não consegui criar o diretório temporário" });
    const arquivo = path.join(dir, "codigo.ofs");
    fs.writeFile(arquivo, codigo, (errEscrita) => {
      if (errEscrita) {
        fs.rm(dir, { recursive: true, force: true }, () => {});
        return cb({ erro: "não consegui gravar o código" });
      }

      const inicio = process.hrtime.bigint();

      // Grupo próprio no POSIX: o kill derruba o launcher e os netos.
      const posix = process.platform !== "win32";
      const filho = spawn(ofs, ["run", "codigo.ofs"], {
        cwd: dir,
        stdio: ["ignore", "pipe", "pipe"], // sem entrada padrão
        detached: posix,
      });

      let saida = Buffer.alloc(0);
      let erros = Buffer.alloc(0);
      let truncado = false;
      let porTempo = false;
      let terminou = false;
      let codigoSaida = null;

      const teto = setTimeout(() => {
        porTempo = true;
        matarGrupo();
      }, LIMITE_TEMPO_MS);

      function matarGrupo() {
        try {
          if (posix && filho.pid) process.kill(-filho.pid, "SIGKILL");
          else filho.kill("SIGKILL");
        } catch {
          // processo já morreu
        }
      }

      function colher(pedaco, buffer) {
        if (buffer === "out" && !truncado) saida = anexar(saida, pedaco);
        if (buffer === "err" && !truncado) erros = anexar(erros, pedaco);
        if (saida.length + erros.length >= LIMITE_SAIDA_BYTES && !truncado) {
          truncado = true;
          matarGrupo(); // limite de saída atingido: encerra agora
        }
      }

      function anexar(atual, pedaco) {
        const espaco = LIMITE_SAIDA_BYTES - atual.length;
        if (espaco <= 0) return atual;
        if (pedaco.length <= espaco) return Buffer.concat([atual, pedaco]);
        return Buffer.concat([atual, pedaco.subarray(0, espaco)]);
      }

      function concluir() {
        if (terminou) return;
        terminou = true;
        clearTimeout(teto);
        const duracaoMs = Number(process.hrtime.bigint() - inicio) / 1e6;
        fs.rm(dir, { recursive: true, force: true }, () => {});
        cb({
          codigo: codigoSaida,
          duracaoMs: Math.round(duracaoMs),
          saida: saida.toString("utf8"),
          erros: erros.toString("utf8"),
          truncado,
          porTempo,
        });
      }

      filho.stdout.on("data", (d) => colher(d, "out"));
      filho.stderr.on("data", (d) => colher(d, "err"));
      filho.on("error", (e) => {
        // ofs não executou (permissão, binário quebrado...)
        codigoSaida = null;
        concluir();
        void e;
      });
      filho.on("close", (code) => {
        codigoSaida = code;
        concluir();
      });
    });
  });
}

// ------------------------------------------------------------------ http

const TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".woff2": "font/woff2",
  ".js": "text/javascript; charset=utf-8",
  ".ofs": "text/plain; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

function servirArquivo(res, caminho) {
  fs.readFile(caminho, (err, dados) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("arquivo não encontrado");
      return;
    }
    res.writeHead(200, {
      "Content-Type": TIPOS[path.extname(caminho)] || "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(dados);
  });
}

/* Segurança básica de servidor de arquivos: recusa caminho com ".."
 * ou absoluto e só serve dentro de public/ (e das páginas dos exemplos). */
function caminhoSeguro(base, url) {
  let relativo;
  try {
    relativo = decodeURIComponent(new URL(url, "http://ofsplay.local").pathname);
  } catch {
    return null;
  }
  if (relativo.includes("..") || relativo.includes("\0")) return null;
  const alvo = path.normalize(path.join(base, relativo));
  // separador final: sem ele, base "public" aceitaria o irmão "public2"
  if (alvo !== base && !alvo.startsWith(base + path.sep)) return null;
  // symlink dentro da pasta apontando para fora: o caminho real tem de continuar dentro
  try {
    const real = fs.realpathSync(alvo);
    const realBase = fs.realpathSync(base);
    if (real !== realBase && !real.startsWith(realBase + path.sep)) return null;
  } catch {
    // inexistente: segue e servirArquivo responde 404
  }
  return alvo;
}

function lerCorpoJson(req, cb) {
  let tam = 0;
  let recusado = false;
  let pedacos = [];
  req.on("data", (d) => {
    if (recusado) return; // drena o resto sem guardar (o cliente termina de enviar)
    tam += d.length;
    if (tam > LIMITE_CORPO_BYTES) {
      recusado = true;
      pedacos = null;
      cb({ status: 413, corpo: { erro: "código maior que o limite de 256 KB" } });
      return;
    }
    pedacos.push(d);
  });
  req.on("end", () => {
    if (recusado || !pedacos) return;
    if (pedacos.length === 0) {
      return cb({ status: 400, corpo: { erro: "corpo vazio" } });
    }
    try {
      const obj = JSON.parse(Buffer.concat(pedacos).toString("utf8"));
      if (typeof obj.codigo !== "string") {
        return cb({ status: 400, corpo: { erro: "campo 'codigo' faltando" } });
      }
      cb({ corpo: obj });
    } catch {
      cb({ status: 400, corpo: { erro: "JSON inválido" } });
    }
  });
  req.on("error", () => cb({ status: 400, corpo: { erro: "leitura interrompida" } }));
}

// Com o servidor preso ao loopback, recusa Host estranho (DNS rebinding:
// um site externo apontado para 127.0.0.1 ainda seria "mesma origem").
const LOCAIS = ["127.0.0.1", "localhost", "::1", "[::1]"];
function hostPermitido(req) {
  if (!LOCAIS.includes(ENDERECO)) return true; // exposto de propósito via OFSPLAY_ENDERECO
  const host = (req.headers.host || "").replace(/:\d+$/, "");
  return LOCAIS.includes(host);
}

function criarServidor({ nativo = false } = {}) {
  const srv = http.createServer((req, res) => {
    for (const [k, v] of Object.entries(CABECALHOS_SEGURANCA)) res.setHeader(k, v);
    const url = new URL(req.url, "http://ofsplay.local");

    if (!hostPermitido(req)) {
      res.writeHead(403);
      res.end();
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/modo") {
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ modo: nativo ? "nativo" : "wasm" }));
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/executar") {
      if (!nativo) {
        res.writeHead(404, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ erro: "modo nativo desativado: inicie com --nativo" }));
        return;
      }
      // form HTML (enctype text/plain) envia POST cross-site sem CORS; JSON
      // exige preflight, que este servidor não aprova: só aceita application/json
      if (!(req.headers["content-type"] || "").startsWith("application/json")) {
        res.writeHead(415, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ erro: "use Content-Type: application/json" }));
        return;
      }
      const ofs = acharOfs();
      if (!ofs) {
        res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
        res.end(
          JSON.stringify({
            erro:
              "compilador ofs não encontrado: instale o ofs e/ou defina OFSPLAY_OFS ou LAPIDA_OFS",
          })
        );
        return;
      }
      lerCorpoJson(req, (r) => {
        if (r.status) {
          res.writeHead(r.status, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify(r.corpo));
          return;
        }
        if (execucoesAtivas >= MAX_EXECUCOES) {
          res.writeHead(503, { "Content-Type": "application/json; charset=utf-8", "Retry-After": "1" });
          res.end(JSON.stringify({ erro: "servidor ocupado: tente de novo em instantes" }));
          return;
        }
        execucoesAtivas++;
        executarCodigo(r.corpo.codigo, ofs, (resultado) => {
          execucoesAtivas--;
          res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify(resultado));
        });
      });
      return;
    }

    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { Allow: "GET, HEAD, POST" });
      res.end();
      return;
    }

    // páginas estáticas dos exemplos ficam ao lado de public/; o alias
    // /public/ existe para os links "../public/index.html" das páginas
    // estáticas funcionarem tanto via servidor quanto via file://
    let base = PASTA_PUBLIC;
    let caminho;
    if (url.pathname.startsWith("/exemplos-html/")) {
      base = path.join(RAIZ, "exemplos-html");
      caminho = caminhoSeguro(base, url.pathname.slice("/exemplos-html".length));
    } else if (url.pathname.startsWith("/public/")) {
      caminho = caminhoSeguro(PASTA_PUBLIC, url.pathname.slice("/public".length));
    } else {
      caminho = caminhoSeguro(PASTA_PUBLIC, url.pathname === "/" ? "/index.html" : url.pathname);
    }
    if (!caminho) {
      res.writeHead(400);
      res.end();
      return;
    }
    servirArquivo(res, caminho);
  });
  srv.requestTimeout = TIMEOUT_REQUISICAO_MS;
  return srv;
}

// ------------------------------------------------------------ linha cmd

if (require.main === module) {
  const nativo = process.argv.includes("--nativo");
  const ofs = nativo ? acharOfs() : null;
  criarServidor({ nativo }).listen(PORTA, ENDERECO, () => {
    const cabeca =
      `Ofsplay no ar: http://${ENDERECO}:${PORTA}\n` +
      (LOCAIS.includes(ENDERECO)
        ? ""
        : `AVISO: exposto na rede (${ENDERECO}). Sem autenticação: qualquer host que alcançar este endereço executa código como este usuário.\n`);
    if (!nativo) {
      process.stdout.write(cabeca + "modo WASM (no navegador). Use --nativo para o compilador ofs.\n");
      return;
    }
    process.stdout.write(
      cabeca +
        "AVISO: modo NATIVO. O programa NAO e isolado: rede, disco, CPU e memoria sao livres (ver LIMITES.md).\n" +
        (ofs
          ? `compilador: ${ofs}\n`
          : "AVISO: compilador ofs não encontrado (defina OFSPLAY_OFS ou LAPIDA_OFS)\n")
    );
  });
}

module.exports = { criarServidor, executarCodigo, acharOfs, caminhoSeguro, LIMITE_TEMPO_MS, LIMITE_SAIDA_BYTES, LIMITE_CORPO_BYTES };
