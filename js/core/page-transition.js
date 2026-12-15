// js/core/page-transition.js
// Efek animasi halus saat berpindah halaman/menu (konten naik perlahan sambil memudar masuk).
// Hanya aktif saat judul halaman berubah, jadi mengetik di kolom cari atau menekan
// tombol di halaman yang sama tidak ikut beranimasi.
(function () {
  "use strict";

  var st = document.createElement("style");
  st.textContent =
    "@keyframes pgIn{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}" +
    "@keyframes pgTitle{from{opacity:0;transform:translateX(-10px)}to{opacity:1;transform:none}}" +
    "@keyframes pgPop{from{opacity:0;transform:translateY(10px) scale(.98)}to{opacity:1;transform:none}}" +
    ".page-enter .top h1{animation:pgTitle .35s cubic-bezier(.2,.7,.2,1) both}" +
    ".page-enter>:not(.top){animation:pgIn .42s cubic-bezier(.2,.7,.2,1) both}" +
    ".page-enter>:not(.top):nth-child(3){animation-delay:.04s}" +
    ".page-enter>:not(.top):nth-child(4){animation-delay:.08s}" +
    ".page-enter>:not(.top):nth-child(5){animation-delay:.12s}" +
    ".page-enter>:not(.top):nth-child(n+6){animation-delay:.16s}" +
    ".page-enter .grid>*,.page-enter .mk-grid>*,.page-enter .qa>*{animation:pgPop .45s cubic-bezier(.2,.7,.2,1) both}" +
    ".page-enter .grid>*:nth-child(2),.page-enter .mk-grid>*:nth-child(2),.page-enter .qa>*:nth-child(2){animation-delay:.05s}" +
    ".page-enter .grid>*:nth-child(3),.page-enter .mk-grid>*:nth-child(3),.page-enter .qa>*:nth-child(3){animation-delay:.10s}" +
    ".page-enter .grid>*:nth-child(4),.page-enter .mk-grid>*:nth-child(4),.page-enter .qa>*:nth-child(4){animation-delay:.15s}" +
    ".page-enter .grid>*:nth-child(n+5),.page-enter .mk-grid>*:nth-child(n+5),.page-enter .qa>*:nth-child(n+5){animation-delay:.20s}" +
    "@media (prefers-reduced-motion:reduce){.page-enter *{animation:none!important}}";
  document.head.appendChild(st);

  var last = null;

  function check(root) {
    var m = root.querySelector("main");
    if (!m) { last = null; return; }            // layar login / belum masuk
    var h = m.querySelector(".top h1");
    var t = h ? h.textContent : "";
    if (t === last) return;                      // render ulang di halaman yang sama
    var first = last === null;
    last = t;
    if (first && !m.querySelector(".top")) return;
    m.classList.add("page-enter");
  }

  function start() {
    var root = document.getElementById("root");
    if (!root) return;
    var obs = new MutationObserver(function () { check(root); });
    obs.observe(root, { childList: true });
    check(root);
  }

  if (document.getElementById("root")) start();
  else document.addEventListener("DOMContentLoaded", start);
})();
