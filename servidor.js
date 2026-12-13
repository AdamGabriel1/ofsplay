#!/usr/bin/env node
/*
 * Ofsplay — servidor do playground.
 *
 * Backend mínimo, Node puro (sem dependências): serve os arquivos
 * estáticos de `public/` e expõe `POST /api/executar`, que grava o
 * código num diretório temporário e roda `ofs run` com limite de
 * tempo (5 s) e limite de saída (64 KB).
 *
 * Isto NÃO é isolamento de segurança de verdade — ver LIMITES.md.
 * Para uso público, rode atrás de um container (exemplo no LIMITES.md).
 *
 * Uso:
 *   node servidor.js            # sobe em http://127.0.0.1:8765
 *   PORTA=9000 node servidor.js # porta pela variável PORTA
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

const servidor = http.createServer((req, res) => {
  const url = new URL(req.url, "http://ofsplay.local");

  if (req.method === "POST" && url.pathname === "/api/executar") {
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
      executarCodigo(r.corpo.codigo, ofs, (resultado) => {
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

// ------------------------------------------------------------ linha cmd

if (require.main === module) {
  const ofs = acharOfs();
  servidor.listen(PORTA, ENDERECO, () => {
    process.stdout.write(
      `Ofsplay no ar: http://${ENDERECO}:${PORTA}\n` +
        (ofs
          ? `compilador: ${ofs}\n`
          : "AVISO: compilador ofs não encontrado (defina OFSPLAY_OFS ou LAPIDA_OFS)\n")
    );
  });
}

module.exports = { servidor, executarCodigo, acharOfs, caminhoSeguro, LIMITE_TEMPO_MS, LIMITE_SAIDA_BYTES, LIMITE_CORPO_BYTES };
