// App instalável: registra o service worker e oferece "Instalar app" quando o navegador permite.
(function () {
  "use strict";
  if (!("serviceWorker" in navigator)) return;
  var base = new URL("../../paginas/", document.currentScript.src); // sw.js mora em /paginas/, escopo do app
  window.addEventListener("load", function () { navigator.serviceWorker.register(new URL("sw.js", base)).catch(function () {}); });

  var instalado = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  var FECHADO = "medki-instalar-fechado";
  if (instalado || localStorage.getItem(FECHADO)) return;

  var ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;
  var pedido = null;
  var botao = document.createElement("div");
  botao.className = "instalar";
  botao.hidden = true;
  botao.innerHTML = '<button type="button" class="instalar__btn"><img src="' + new URL("../assets/img/app/icone-192.png", base) + '" alt="" width="22" height="22">Instalar app</button>' +
    '<button type="button" class="instalar__fechar" aria-label="Não mostrar de novo">✕</button>';
  document.addEventListener("DOMContentLoaded", function () { document.body.appendChild(botao); if (ios) botao.hidden = false; });

  // Android e computador: o navegador avisa que dá para instalar
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); pedido = e; botao.hidden = false; });
  window.addEventListener("appinstalled", function () { botao.remove(); });

  botao.querySelector(".instalar__btn").addEventListener("click", function () {
    if (pedido) {
      pedido.prompt();
      pedido.userChoice.then(function () { pedido = null; botao.hidden = true; });
    } else if (window.MedKiToast) {
      // iPhone não tem o pedido automático: o caminho é pelo menu do Safari
      window.MedKiToast("No Safari, toque em Compartilhar e depois em “Adicionar à Tela de Início”.");
    }
  });
  botao.querySelector(".instalar__fechar").addEventListener("click", function () { localStorage.setItem(FECHADO, "1"); botao.remove(); });
})();
