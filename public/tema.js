/* Modo claro/escuro. Carregado no <head> para não piscar; segue o sistema até a pessoa escolher. */
(function () {
  "use strict";
  var raiz = document.documentElement;
  var sistema = matchMedia("(prefers-color-scheme: dark)");
  var escolha = null;
  try { escolha = localStorage.getItem("ofsplay:tema"); } catch (e) { /* bloqueado: segue o sistema */ }
  if (escolha) raiz.dataset.tema = escolha;

  function escuro() { return (raiz.dataset.tema || (sistema.matches ? "escuro" : "claro")) === "escuro"; }

  document.addEventListener("DOMContentLoaded", function () {
    var botao = document.createElement("button");
    botao.type = "button";
    botao.className = "tema";
    botao.textContent = "Modo escuro";
    function marcar() { botao.setAttribute("aria-pressed", String(escuro())); }
    botao.addEventListener("click", function () {
      raiz.dataset.tema = escuro() ? "claro" : "escuro";
      try { localStorage.setItem("ofsplay:tema", raiz.dataset.tema); } catch (e) { /* vale só nesta página */ }
      marcar();
    });
    sistema.addEventListener("change", marcar);
    marcar();
    document.querySelector(".ceu, .topo-conteudo").prepend(botao);
  });
})();
