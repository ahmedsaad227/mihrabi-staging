/* MIHRABI - the side menu gets the app logo and «الرئيسية», its «الفهرس» opens the full index page,
   and the «لون مصحفك» row is taken out of it. Every colour below is written on '#mvi .mih-dwh' only,
   so the navy menu and its white/gold text never reach another screen.
   Two pieces of UI around the reader. quran-img.js, quran-v2.css and the mushaf page itself are not touched:
   the header is added into the drawer from outside, and the index button is caught before the reader sees it. */
(function () {
  'use strict';
  var HOME = '#/';
  var INDEX = '#/quran/index';
  var LOGO = 'icon-192.png';

  var CSS =
    '#mvi .mih-dwh{display:flex;align-items:center;gap:10px;padding:0 2px 10px;margin:0 0 6px;border-bottom:1px solid rgba(215,180,122,.18)}' +
    '#mvi .mih-dwh button{border:0;background:transparent;color:inherit;font:inherit;padding:0;cursor:pointer;-webkit-tap-highlight-color:transparent}' +
    '#mvi .mih-dwh .mih-dwh-logo{flex:0 0 auto;width:46px;height:46px;border-radius:12px;display:block;line-height:0}' +
    '#mvi .mih-dwh .mih-dwh-logo img{width:46px;height:46px;border-radius:12px;display:block}' +
    '#mvi .mih-dwh .mih-dwh-home{flex:1 1 auto;min-height:44px;display:flex;align-items:center;font-size:17px;font-weight:700;color:#E8C888;text-align:right;justify-content:flex-start}' +
    '#mvi .mih-dwh button:active{opacity:.65}';

  function style() {
    if (document.getElementById('mih-dwh-css')) return;
    var s = document.createElement('style');
    s.id = 'mih-dwh-css';
    s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }

  function head() {
    var h = document.createElement('div');
    h.className = 'mih-dwh';
    h.innerHTML =
      '<button type="button" class="mih-dwh-logo" data-mih-home="1" aria-label="الرئيسية"><img src="' + LOGO + '" alt="مِحرابي"></button>' +
      '<button type="button" class="mih-dwh-home" data-mih-home="1">الرئيسية</button>';
    return h;
  }

  function ensure() {
    var d = document.getElementById('mvi-dw');
    if (!d || !d.firstChild) return;
    /* «لون مصحفك» is taken out of the menu as the drawer is built, so the rows under it move up
       and no empty slot is left behind. The reader keeps its own setting; only the row is gone. */
    var tint = d.querySelector('[data-mvi="d-tint"]');
    if (tint && tint.parentNode) tint.parentNode.removeChild(tint);
    for (var i = 0; i < d.children.length; i++) {
      if (d.children[i].className === 'mih-dwh') return;
    }
    d.insertBefore(head(), d.firstChild);
    style();
  }

  /* the drawer is rebuilt every time it opens, so watch the node instead of running once */
  var seen = null, obs = null;
  setInterval(function () {
    var d = document.getElementById('mvi-dw');
    if (!d) return;
    if (d !== seen) {
      seen = d;
      if (obs) obs.disconnect();
      obs = new MutationObserver(ensure);
      obs.observe(d, { childList: true });
    }
    ensure();
  }, 400);

  function go(h) {
    try {
      if (location.hash === h) { if (window.MIH && window.MIH.render) window.MIH.render(); }
      else location.hash = h;
    } catch (e) { }
  }
  function shut() {
    try { if (window.MIH && window.MIH.mviClosePanels) window.MIH.mviClosePanels(); } catch (e) { }
  }

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('[data-mih-home]')) {
      e.preventDefault(); e.stopPropagation();
      shut(); go(HOME);
      return;
    }
    if (t.closest('#mvi-dw [data-mvi="d-index"]')) {
      e.preventDefault(); e.stopPropagation();
      shut(); go(INDEX);
    }
  }, true);
})();
