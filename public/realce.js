/*
 * Realce de sintaxe da linguagem OFS para o Ofsplay.
 *
 * A lista de palavras reservadas e de tipos vem da referência da
 * linguagem (upstream v3.0.13), a mesma usada pelo realce da IDE Lapida.
 * Funciona no navegador (window.OfsRealce) e no Node (module.exports),
 * para que o gerador das páginas estáticas use exatamente as mesmas
 * regras que o editor usa ao vivo.
 */
(function (raiz, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    raiz.OfsRealce = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // Palavras reservadas da referência da linguagem.
  var RESERVADAS = [
    "core", "vein", "forge", "fog", "monolith", "fracture", "abyss",
    "cycle", "if", "else", "return", "echo", "in", "shard", "true",
    "false", "null", "break", "continue", "stone", "crystal", "obsidian",
    "bool", "void", "attach", "while", "extern", "rift", "as", "match",
    "case", "default", "basalt", "bast", "const", "strata", "tremor",
    "seismic", "catch", "throw", "quake", "tectonic", "bedrock",
    "anchor", "seal", "quartz", "namespace", "grotto", "impl", "inlay",
    "assay", "intent", "layout", "shatter", "erode", "mine",
  ];

  // Nomes que só valem como tipo (não são reservados): nomes temáticos
  // e inteiros de largura fixa, mais Array e f32.
  var TIPOS = [
    "ingot", "rune", "molten", "dull", "flux", "glyph", "f32",
    "u8", "u16", "u32", "u64", "i8", "i16", "i32", "i64", "Array",
  ];

  var CONJ_RESERVADAS = {};
  RESERVADAS.forEach(function (p) { CONJ_RESERVADAS[p] = 1; });
  var CONJ_TIPOS = {};
  TIPOS.forEach(function (p) { CONJ_TIPOS[p] = 1; });

  // Classes emitidas (ver estilo.css para as cores, contraste AA).
  var CLASSE = {
    reservada: "r-reservada",
    tipo: "r-tipo",
    string: "r-string",
    numero: "r-numero",
    comentario: "r-comentario",
    anexo: "r-anexo", // formas #attach e $attach
  };

  function eh_letra(c) {
    return (c >= "a" && c <= "z") || (c >= "A" && c <= "Z") || c === "_";
  }

  function eh_digito(c) {
    return c >= "0" && c <= "9";
  }

  function eh_espaco(c) {
    return c === " " || c === "\t" || c === "\r" || c === "\n";
  }

  /*
   * Realca uma linha e devolve { spans, emComentario }.
   * spans: lista de { inicio, fim, classe } em índices de caracteres
   * (UTF-16), prontos para fatiar a linha e embrulhar em <span>.
   * emComentario: se a linha terminou dentro de um /* ... *​/ aberto
   * (o comentário continua na linha seguinte).
   */
  function realcarLinha(linha, emComentario) {
    var spans = [];
    var i = 0;
    var n = linha.length;
    var comeco;

    function emite(inicio, fim, classe) {
      if (fim > inicio) spans.push({ inicio: inicio, fim: fim, classe: classe });
    }

    while (i < n) {
      var c = linha[i];

      if (emComentario) {
        // procura o fechamento */
        comeco = i;
        var fimBloco = linha.indexOf("*/", i);
        if (fimBloco === -1) {
          emite(comeco, n, CLASSE.comentario);
          return { spans: spans, emComentario: true };
        }
        emite(comeco, fimBloco + 2, CLASSE.comentario);
        i = fimBloco + 2;
        emComentario = false;
        continue;
      }

      if (c === " " || c === "\t" || c === "\r" || c === "\n") {
        i++;
        continue;
      }

      // comentário de linha
      if (c === "/" && linha[i + 1] === "/") {
        emite(i, n, CLASSE.comentario);
        return { spans: spans, emComentario: false };
      }

      // comentário de bloco que abre aqui
      if (c === "/" && linha[i + 1] === "*") {
        var fim = linha.indexOf("*/", i + 2);
        if (fim === -1) {
          emite(i, n, CLASSE.comentario);
          return { spans: spans, emComentario: true };
        }
        emite(i, fim + 2, CLASSE.comentario);
        i = fim + 2;
        continue;
      }

      // formas #attach e $attach
      if ((c === "#" || c === "$") &&
          linha.slice(i + 1, i + 7) === "attach" &&
          !eh_letra(linha[i + 7] || "")) {
        emite(i, i + 7, CLASSE.anexo);
        i += 7;
        continue;
      }

      // string com aspas duplas
      if (c === '"') {
        comeco = i;
        i++;
        while (i < n) {
          if (linha[i] === "\\") { i += 2; continue; } // escape \xHH \uXXXX \"
          if (linha[i] === '"') { i++; break; }
          i++;
        }
        emite(comeco, i, CLASSE.string);
        continue;
      }

      // número (decimal, expoente, hexadecimal)
      if (eh_digito(c) || (c === "." && eh_digito(linha[i + 1] || ""))) {
        comeco = i;
        if (c === "0" && (linha[i + 1] === "x" || linha[i + 1] === "X")) {
          i += 2;
          while (i < n && /[0-9a-fA-F]/.test(linha[i])) i++;
        } else {
          while (i < n && eh_digito(linha[i])) i++;
          if (linha[i] === ".") { i++; while (i < n && eh_digito(linha[i])) i++; }
          if (linha[i] === "e" || linha[i] === "E") {
            var salvar = i;
            i++;
            if (linha[i] === "+" || linha[i] === "-") i++;
            if (eh_digito(linha[i] || "")) {
              while (i < n && eh_digito(linha[i])) i++;
            } else {
              i = salvar; // não era expoente (ex.: identificador "e...")
            }
          }
        }
        emite(comeco, i, CLASSE.numero);
        continue;
      }

      // identificador / palavra reservada / tipo
      if (eh_letra(c)) {
        comeco = i;
        while (i < n && (eh_letra(linha[i]) || eh_digito(linha[i]))) i++;
        var palavra = linha.slice(comeco, i);
        if (CONJ_RESERVADAS[palavra] === 1) {
          emite(comeco, i, CLASSE.reservada);
        } else if (CONJ_TIPOS[palavra] === 1) {
          emite(comeco, i, CLASSE.tipo);
        }
        // identificadores comuns não ganham cor: continuam sem span
        continue;
      }

      // qualquer outro símbolo
      i++;
    }
    return { spans: spans, emComentario: emComentario };
  }

  /*
   * Realca um texto inteiro e devolve HTML seguro (todo o conteúdo é
   * escapado antes de receber as classes). Usado pelas páginas estáticas
   * dos exemplos; o editor ao vivo usa realcarLinha por linha.
   */
  function realcarHtml(texto) {
    var linhas = texto.split("\n");
    var emComentario = false;
    var html = [];
    for (var l = 0; l < linhas.length; l++) {
      var r = realcarLinha(linhas[l], emComentario);
      emComentario = r.emComentario;
      var linha = linhas[l];
      var saida = "";
      var pos = 0;
      for (var s = 0; s < r.spans.length; s++) {
        var sp = r.spans[s];
        saida += escapar(linha.slice(pos, sp.inicio));
        saida += '<span class="' + sp.classe + '">' +
          escapar(linha.slice(sp.inicio, sp.fim)) + "</span>";
        pos = sp.fim;
      }
      saida += escapar(linha.slice(pos));
      html.push(saida === "" ? "" : saida);
    }
    return html.join("\n");
  }

  function escapar(t) {
    return t
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  return {
    realcarLinha: realcarLinha,
    realcarHtml: realcarHtml,
    escapar: escapar,
    RESERVADAS: RESERVADAS,
    TIPOS: TIPOS,
  };
});
