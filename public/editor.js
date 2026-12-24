/*
 * Ofsplay — editor ao vivo: realce, numeração, Executar, aulas, código
 * guardado no navegador e link para compartilhar.
 *
 * Sem dependências: realce.js (regras de cor), dados-exemplos.js
 * (gerado por gerar-exemplos.js), aulas.js e este arquivo. O Executar roda o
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
  var AULAS = window.OFSPLAY_AULAS;
  var errosNaLinha = {}; // número da linha -> true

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
    for (var n = 1; n <= linhasTexto.length; n++) {
      numeros.push(errosNaLinha[n] ? '<span class="com-erro">' + n + "</span>" : n);
    }
    linhas.innerHTML = numeros.join("\n");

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

  area.addEventListener("input", function () {
    errosNaLinha = {};
    renderizar();
    guardar("codigo:" + lugar, area.value);
  });

  // Tab vira 4 espaços (o padrão do formatador oficial do ofs).
  // Esc solta o Tab, para quem navega por teclado não ficar preso.
  var tabSolto = false;
  area.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") { tabSolto = true; return; }
    if (tabSolto && (ev.key === "Tab" || ev.key === "Shift")) return;
    tabSolto = false;
    if (ev.key === "Enter" && !ev.ctrlKey && !ev.metaKey && !ev.isComposing) {
      // a linha nova repete o recuo da atual, e abre um nível depois de {
      var antes = area.value.slice(0, area.selectionStart);
      var recuo = /[^\n]*$/.exec(antes)[0].match(/^ */)[0] + (/\{\s*$/.test(antes) ? "    " : "");
      ev.preventDefault();
      document.execCommand("insertText", false, "\n" + recuo); // mantém o desfazer do navegador
    }
    if (ev.key === "Tab" && !ev.shiftKey && !ev.ctrlKey && !ev.altKey && !ev.metaKey) {
      ev.preventDefault();
      document.execCommand("insertText", false, "    ");
    }
  });

  // ---------------------------------------------------------- guardados

  function guardar(chave, valor) {
    try { localStorage.setItem("ofsplay:" + chave, valor); } catch (e) { /* sem espaço ou bloqueado: segue sem guardar */ }
  }
  function guardado(chave) {
    try { return localStorage.getItem("ofsplay:" + chave); } catch (e) { return null; }
  }
  function esquecer(chave) {
    try { localStorage.removeItem("ofsplay:" + chave); } catch (e) { /* idem */ }
  }

  // ------------------------------------------------------ aulas e exemplos

  var LIVRE = 'core main() {\n    echo("Pode cavar.");\n}\n';
  var lugar = "livre"; // id da aula, "livre", "exemplo" ou "link"
  var aula = null;
  var original = LIVRE;

  function porCodigo(texto) {
    area.value = texto;
    errosNaLinha = {};
    limparResultado();
    renderizar();
  }

  // `código` dentro do texto das aulas vira <code>
  function paragrafo(texto) {
    var p = document.createElement("p");
    texto.split("`").forEach(function (parte, i) {
      p.appendChild(i % 2 ? Object.assign(document.createElement("code"), { textContent: parte }) : document.createTextNode(parte));
    });
    return p;
  }

  function mostrarLicao(nome, textos, pede, cor) {
    $("licao-nome").textContent = nome;
    $("licao-texto").replaceChildren.apply($("licao-texto"), textos.map(paragrafo));
    $("licao-pede").textContent = pede;
    document.documentElement.style.setProperty("--camada", cor);
    $("solucao").hidden = !aula;
    $("livre").setAttribute("aria-pressed", String(lugar === "livre"));
    if (lugar !== "exemplo") select.value = "";
    pintarCamadas();
  }

  function abrirAula(a) {
    aula = a;
    lugar = a.id;
    original = a.codigo;
    mostrarLicao(a.nome, a.texto, a.pede, a.cor);
    porCodigo(guardado("codigo:" + a.id) || a.codigo);
    guardar("lugar", a.id);
    history.replaceState(null, "", "#" + a.id);
  }

  function abrirLivre() {
    aula = null;
    lugar = "livre";
    original = LIVRE;
    mostrarLicao("Por sua conta", ["Aqui não tem tarefa. Escreva o que quiser e execute."], "", "#ff5a1f");
    porCodigo(guardado("codigo:livre") || LIVRE);
    guardar("lugar", "livre");
    history.replaceState(null, "", "#livre");
  }

  function carregarExemplo(ex) {
    aula = null;
    lugar = "exemplo";
    original = ex.codigo;
    mostrarLicao(ex.nome, [ex.descricao.charAt(0).toUpperCase() + ex.descricao.slice(1) + "."], "", "#ff5a1f");
    select.value = ex.id;
    porCodigo(ex.codigo);
    history.replaceState(null, "", "?exemplo=" + ex.id);
  }

  function pintarCamadas() {
    AULAS.forEach(function (a, i) {
      var li = $("camadas").children[i];
      li.classList.toggle("atual", aula === a);
      li.classList.toggle("feita", guardado("feita:" + a.id) === "1");
      var b = li.firstChild;
      if (aula === a) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
      b.setAttribute("aria-label", a.nome + ", camada " + a.camada + (guardado("feita:" + a.id) === "1" ? ", concluída" : ""));
    });
  }

  function montarCamadas() {
    AULAS.forEach(function (a, i) {
      var li = document.createElement("li"), b = document.createElement("button");
      var nome = document.createElement("strong"), camada = document.createElement("small");
      if (a.clara) li.className = "clara";
      nome.textContent = a.nome;
      camada.textContent = a.camada;
      b.type = "button";
      b.style.setProperty("--c", a.cor);
      // borda de cima irregular, diferente em cada camada
      var pontos = [];
      for (var x = 0; x <= 8; x++) pontos.push(x * 12.5 + "% " + (((x * 7 + i * 5) % 9) + (x % 2 ? 0 : 1)) + "px");
      b.style.setProperty("--borda", pontos.join(","));
      b.append(nome, camada);
      b.addEventListener("click", function () { abrirAula(a); });
      li.appendChild(b);
      $("camadas").appendChild(li);
    });
  }

  // O código vai no endereço, depois do #: não passa por servidor nenhum.
  function paraEndereco(texto) {
    var bytes = new TextEncoder().encode(texto), s = "";
    bytes.forEach(function (b) { s += String.fromCharCode(b); });
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function doEndereco(t) {
    try {
      var s = atob(t.replace(/-/g, "+").replace(/_/g, "/"));
      return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(s, function (c) { return c.charCodeAt(0); }));
    } catch (e) { return null; }
  }

  function abrirPeloEndereco() {
    var exemplos = window.OFSPLAY_EXEMPLOS || [];
    var alvo = window.location.hash.slice(1);
    if (alvo.indexOf("c=") === 0) {
      var codigo = doEndereco(alvo.slice(2));
      aula = null;
      lugar = "link";
      original = codigo || LIVRE;
      mostrarLicao(codigo ? "Código recebido" : "Link incompleto", [codigo
        ? "Este programa veio pelo link. Leia antes de executar. Suas mudanças não alteram o link de quem enviou."
        : "Não consegui ler o código deste link. Peça para copiarem de novo."], "", "#ff5a1f");
      porCodigo(original);
      return;
    }
    // ?exemplo=ola vem dos links das páginas estáticas
    var pedido = new URLSearchParams(window.location.search).get("exemplo");
    var ex = exemplos.filter(function (e) { return e.id === pedido; })[0];
    if (ex && !alvo) return carregarExemplo(ex);
    var id = alvo || guardado("lugar");
    if (id === "livre") return abrirLivre();
    abrirAula(AULAS.filter(function (a) { return a.id === id; })[0] || AULAS[0]);
  }

  function montarLista() {
    var exemplos = window.OFSPLAY_EXEMPLOS || [];
    exemplos.forEach(function (ex) {
      var op = document.createElement("option");
      op.value = ex.id;
      op.textContent = ex.nome + ": " + ex.descricao;
      select.appendChild(op);
    });
    select.addEventListener("change", function () {
      var achado = exemplos.filter(function (e) { return e.id === select.value; })[0];
      if (achado) carregarExemplo(achado);
    });
  }

  $("livre").addEventListener("click", abrirLivre);
  $("recomecar").addEventListener("click", function () {
    if (area.value === original) return;
    var antes = area.value;
    porCodigo(original);
    esquecer("codigo:" + lugar);
    definirEstado("Voltou ao começo. ", "");
    var b = Object.assign(document.createElement("button"), { type: "button", className: "leve", textContent: "Desfazer" });
    b.addEventListener("click", function () { porCodigo(antes); guardar("codigo:" + lugar, antes); area.focus(); });
    estado.appendChild(b);
  });
  $("solucao").addEventListener("click", function () {
    var antes = area.value;
    porCodigo(aula.solucao);
    definirEstado("Esta é uma solução possível. ", "");
    var b = Object.assign(document.createElement("button"), { type: "button", className: "leve", textContent: "Voltar ao meu código" });
    b.addEventListener("click", function () { porCodigo(antes); area.focus(); });
    estado.appendChild(b);
  });
  $("compartilhar").addEventListener("click", function () {
    var link = location.href.split(/[?#]/)[0] + "#c=" + paraEndereco(area.value);
    navigator.clipboard.writeText(link).then(function () {
      definirEstado("Link copiado. O código vai dentro dele.", "ok");
    }, function () {
      history.replaceState(null, "", link);
      definirEstado("Não pude copiar. O link está na barra de endereço.", "aviso");
    });
  });
  $("proxima").addEventListener("click", function () {
    var i = AULAS.indexOf(aula);
    if (i === AULAS.length - 1) abrirLivre(); else abrirAula(AULAS[i + 1]);
    $("oficina").scrollIntoView();
    area.focus({ preventScroll: true });
  });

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

  function limparResultado() {
    saida.textContent = "";
    erros.textContent = "";
    tituloErros.hidden = true;
    $("passou").hidden = true;
    definirEstado("Pronto.", "");
  }

  // "[ERRO SINTATICO /main.ofs:2:15]: mensagem" e a dica que vem embaixo
  function lerErros(texto) {
    var achados = [], vistas = {}, m;
    var re = /\[ERRO [^\]]*?main\.ofs:(\d+):(\d+)\]: ([^\n]*)/g;
    while ((m = re.exec(texto))) {
      if (vistas[m[1]]) continue; // o primeiro erro da linha costuma causar os outros
      vistas[m[1]] = true;
      achados.push({ linha: +m[1], coluna: +m[2], texto: m[3] });
    }
    return achados;
  }

  function irPara(linha, coluna) {
    var pos = area.value.split("\n").slice(0, linha - 1).join("\n").length + (linha > 1 ? 1 : 0) + coluna - 1;
    area.focus();
    area.setSelectionRange(pos, pos);
  }

  function mostrarErros(texto) {
    erros.textContent = texto;
    tituloErros.hidden = false;
    var achados = lerErros(texto);
    errosNaLinha = {};
    achados.forEach(function (e) { errosNaLinha[e.linha] = true; });
    $("lista-erros").replaceChildren.apply($("lista-erros"), achados.slice(0, 5).map(function (e) {
      var li = document.createElement("li"), b = document.createElement("button"), onde = document.createElement("b");
      b.type = "button";
      onde.textContent = "Linha " + e.linha;
      b.append(onde, e.texto);
      b.addEventListener("click", function () { irPara(e.linha, e.coluna); });
      li.appendChild(b);
      return li;
    }));
    tituloErros.querySelector("details").open = !achados.length;
    renderizar();
  }

  function conferirAula(r) {
    if (!aula || !aula.concluida(area.value, r)) return;
    guardar("feita:" + aula.id, "1");
    guardar("codigo:" + aula.id, area.value);
    var ultima = AULAS.indexOf(aula) === AULAS.length - 1;
    $("passou").firstElementChild.textContent = ultima ? "Você chegou ao leito de rocha." : "Camada aberta.";
    $("proxima").textContent = ultima ? "Explorar por conta própria" : "Cavar mais fundo";
    $("passou").hidden = false;
    pintarCamadas();
  }

  function mostrarResultado(r, origem) {
    saida.textContent = r.saida || (r.erros || r.porTempo ? "" : "O programa rodou e não escreveu nada.");
    var avisos = [];
    if (r.porTempo) avisos.push("passou de 5 segundos, talvez um laço sem fim");
    if (r.truncado) avisos.push("a saída passou de 64 KB");
    var base = avisos.length ? "Parou: " + avisos.join(" e ") + "."
      : r.codigo === 0 ? "Rodou em " + r.duracaoMs + " ms, " + origem + "."
      : r.erros && r.codigo === null ? "Não compilou."
      : "Terminou com código " + r.codigo + ", " + origem + ".";
    if (r.erros) mostrarErros(r.erros);
    definirEstado(base, r.codigo === 0 && !avisos.length ? "ok" : "aviso");
    conferirAula(r);
  }

  function executarNoNavegador() {
    definirEstado("Executando…", "");
    return carregarRunner()
      .then(function (run) { return run.executar(area.value); })
      .then(function (r) { mostrarResultado(r, "no seu navegador"); })
      .catch(function (e) {
        definirEstado("Não consegui executar no navegador (" + e.message + ").", "erro");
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
    definirEstado("Executando no servidor local…", "");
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
      .then(function (r) { mostrarResultado(r, "no servidor local, modo nativo"); })
      .catch(function (e) {
        definirEstado("Erro do servidor (" + e.message + ").", "erro");
      });
  }

  function executar() {
    if (botao.disabled) return;
    botao.disabled = true;
    errosNaLinha = {};
    limparResultado();
    renderizar();
    definirEstado("Executando…", "");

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

  montarCamadas();
  montarLista();
  abrirPeloEndereco();
  window.addEventListener("hashchange", abrirPeloEndereco);
  // a largura da letra muda quando a fonte termina de carregar
  if (document.fonts) document.fonts.ready.then(renderizar);
})();
