/*
 * Ofsplay — editor ao vivo: realce, numeração de linhas e Executar.
 *
 * Sem dependências: realce.js (regras de cor), dados-exemplos.js
 * (gerado por gerar-exemplos.js) e este arquivo. O Executar roda o
 * interpretador OFS em WebAssembly no navegador (runner.js), salvo se o
 * servidor local foi iniciado com --nativo (ver servidor.js).
 */
(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };

  var area = $("codigo");
  var realceCodigo = $("realce-codigo");
  var linhas = $("linhas");
  var saida = $("saida");
  var erros = $("erros");
  var tituloErros = $("titulo-erros");
  var estado = $("estado");
  var select = $("exemplo");
  var botao = $("executar");

  var REALCE = window.OfsRealce;

  // ------------------------------------------------------------- render

  /* Redesenha o realce completo e a numeração. O realce é recalculado
   * linha a linha com o estado de comentário de bloco carregado da
   * linha anterior — igual ao editor da Lapida. */
  function renderizar() {
    var texto = area.value;
    var linhasTexto = texto.split("\n");

    var emComentario = false;
    var html = [];
    for (var i = 0; i < linhasTexto.length; i++) {
      var r = REALCE.realcarLinha(linhasTexto[i], emComentario);
      emComentario = r.emComentario;
      var linha = "";
      var pos = 0;
      for (var s = 0; s < r.spans.length; s++) {
        var sp = r.spans[s];
        linha += REALCE.escapar(linhasTexto[i].slice(pos, sp.inicio));
        linha += '<span class="' + sp.classe + '">' +
          REALCE.escapar(linhasTexto[i].slice(sp.inicio, sp.fim)) + "</span>";
        pos = sp.fim;
      }
      linha += REALCE.escapar(linhasTexto[i].slice(pos));
      html.push(linha);
    }
    realceCodigo.innerHTML = html.join("\n") || REALCE.escapar(texto);

    var numeros = [];
    for (var n = 1; n <= linhasTexto.length; n++) numeros.push(n);
    linhas.textContent = numeros.join("\n");

    // sem rolagem interna: a área cresce até o conteúdo e o painel rola
    // inteiro, então numeração, realce e digitação nunca saem do lugar
    var maior = 0;
    for (var m = 0; m < linhasTexto.length; m++) {
      maior = Math.max(maior, linhasTexto[m].replace(/\t/g, "    ").length);
    }
    var largura = (maior + 2) + "ch";
    area.style.width = largura;
    area.style.height = "auto";
    area.style.height = area.scrollHeight + "px";
    area.parentElement.style.width = largura;
    area.parentElement.style.height = area.style.height;
  }

  area.addEventListener("input", renderizar);

  // Tab vira 4 espaços (o padrão do formatador oficial do ofs)
  area.addEventListener("keydown", function (ev) {
    if (ev.key === "Tab" && !ev.shiftKey && !ev.ctrlKey && !ev.altKey && !ev.metaKey) {
      ev.preventDefault();
      var ini = area.selectionStart;
      var fim = area.selectionEnd;
      area.setRangeText("    ", ini, fim, "end");
      renderizar();
    }
  });

  // ------------------------------------------------------------ exemplos

  function carregarExemplo(ex) {
    area.value = ex.codigo;
    renderizar();
    definirEstado("exemplo carregado: " + ex.nome, "ok");
  }

  function montarLista() {
    var exemplos = window.OFSPLAY_EXEMPLOS || [];
    exemplos.forEach(function (ex) {
      var op = document.createElement("option");
      op.value = ex.id;
      op.textContent = ex.nome + " — " + ex.descricao;
      select.appendChild(op);
    });
    select.addEventListener("change", function () {
      var achado = exemplos.filter(function (e) { return e.id === select.value; })[0];
      if (achado) carregarExemplo(achado);
    });
    // ?exemplo=ola vem dos links das páginas estáticas
    var pedido = new URLSearchParams(window.location.search).get("exemplo");
    var inicial = exemplos.filter(function (e) { return e.id === pedido; })[0] || exemplos[0];
    if (inicial) {
      select.value = inicial.id;
      carregarExemplo(inicial);
    }
  }

  // ------------------------------------------------------------ executar

  function definirEstado(texto, classe) {
    estado.textContent = texto;
    estado.className = "estado" + (classe ? " " + classe : "");
  }

  // Executar padrão: interpretador WASM no navegador (runner.js).
  var runnerPromise = null;

  function carregarRunner() {
    if (!runnerPromise) {
      runnerPromise = import("./runner.js").then(function (m) {
        return m.criarRunner("interp/ofs-interp.wasm");
      });
      // se o carregamento falhar, a próxima tentativa refaz
      runnerPromise.catch(function () { runnerPromise = null; });
    }
    return runnerPromise;
  }

  function mostrarResultado(r, origem) {
    saida.textContent = r.saida || "(sem saída)";
    var avisos = [];
    if (r.porTempo) avisos.push("passou do tempo");
    if (r.truncado) avisos.push("saída truncada em 64 KB");
    var base = "código " + (r.codigo === null ? "—" : r.codigo) +
      " · " + r.duracaoMs + " ms · " + origem +
      (avisos.length ? " · " + avisos.join(" · ") : "");
    if (r.erros) {
      erros.textContent = r.erros;
      erros.hidden = false;
      tituloErros.hidden = false;
    }
    definirEstado(base, r.codigo === 0 && !avisos.length ? "ok" : "aviso");
  }

  function executarNoNavegador() {
    definirEstado("executando no navegador…", "");
    return carregarRunner()
      .then(function (run) { return run.executar(area.value); })
      .then(function (r) { mostrarResultado(r, "navegador (WASM)"); })
      .catch(function (e) {
        definirEstado("não consegui executar no navegador (" + e.message + ").", "erro");
      });
  }

  // Só o servidor iniciado com --nativo responde "nativo"; em qualquer outro
  // caso (Pages, file://, servidor padrão) o pedido cai no WASM.
  function modoNativo() {
    return fetch("/api/modo")
      .then(function (resp) { return resp.ok ? resp.json() : {}; })
      .then(function (j) { return j.modo === "nativo"; })
      .catch(function () { return false; });
  }

  function executarNoServidor() {
    definirEstado("executando no servidor (nativo)…", "");
    return fetch("/api/executar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ codigo: area.value }),
    })
      .then(function (resp) {
        return resp.json().then(function (j) {
          if (!resp.ok) throw new Error(j.erro || "erro do servidor");
          return j;
        });
      })
      .then(function (r) { mostrarResultado(r, "nativo (servidor local)"); })
      .catch(function (e) {
        definirEstado("erro do servidor (" + e.message + ").", "erro");
      });
  }

  function executar() {
    if (botao.disabled) return;
    botao.disabled = true;
    definirEstado("executando…", "");
    saida.textContent = "";
    erros.textContent = "";
    erros.hidden = true;
    tituloErros.hidden = true;

    modoNativo()
      .then(function (nativo) { return nativo ? executarNoServidor() : executarNoNavegador(); })
      .finally(function () { botao.disabled = false; });
  }

  botao.addEventListener("click", executar);

  document.addEventListener("keydown", function (ev) {
    if ((ev.ctrlKey || ev.metaKey) && ev.key === "Enter") {
      ev.preventDefault();
      executar();
    }
  });

  montarLista();

  renderizar();
})();
