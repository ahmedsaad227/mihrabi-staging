/* MIHRABI — two small things on top of the app, kept out of the main bundle:
   1) «كمّل من حيث وقفت» on home, when there is a last read.
   2) a plain offline bar with a retry, instead of a screen that silently shows nothing.
   Nothing here touches the mushaf plate or any approved design: it adds one card on home
   and one bar that only appears when the connection is actually gone. */
(function () {
  'use strict';
  var M = window.MIH || {};
  function L(a, e) { return (M.isAr && !M.isAr()) ? e : a; }
  function esc(s) { return (M.esc ? M.esc(s) : String(s == null ? '' : s)); }
  function arNum(n) { return M.arNum ? M.arNum(n) : String(n); }
  function css() {
    if (document.getElementById('cn28-css')) return;
    var st = document.createElement('style');
    st.id = 'cn28-css';
    st.textContent =
      '#cnt-card{margin:10px 0;padding:14px 16px;display:flex;align-items:center;gap:12px}' +
      '#cnt-card .cnt-t{flex:1;min-width:0}' +
      '#cnt-card .cnt-h{font-size:15px;font-weight:700;margin:0 0 3px}' +
      '#cnt-card .cnt-s{font-size:13px;opacity:.78;margin:0}' +
      '#cnt-card button{border:1px solid rgba(201,162,74,.55);background:rgba(201,162,74,.14);color:inherit;border-radius:12px;padding:10px 16px;font:inherit;font-weight:700;min-height:44px}' +
      '#net-bar{position:fixed;inset-inline:0;bottom:64px;z-index:60;display:none;align-items:center;gap:10px;padding:10px 14px;background:#7a1c1c;color:#fff;font:600 14px/1.3 system-ui,-apple-system,"Segoe UI",sans-serif;box-shadow:0 -4px 16px rgba(0,0,0,.25)}' +
      '#net-bar.on{display:flex}' +
      '#net-bar .nb-t{flex:1;min-width:0}' +
      '#net-bar button{background:#fff;color:#7a1c1c;border:0;border-radius:10px;padding:10px 14px;font:700 14px/1 system-ui,sans-serif;min-height:44px}';
    document.head.appendChild(st);
  }

  /* ---------- 1) continue where you stopped ---------- */
  function pageOf(s, a) {
    try { if (M.pageOfAyah) return M.pageOfAyah(s, a); } catch (e) { }
    try {
      var G = window.MIH_PAGES && window.MIH_PAGES.p;
      if (G) for (var i = 0; i < G.length; i++) {
        var p = G[i]; if (!p) continue;
        if (p.s < s || (p.s === s && p.a <= a)) { if (!p.e || p.e.s > s || (p.e.s === s && p.e.a >= a)) return i + 1; }
      }
    } catch (e2) { }
    return (M.state && M.state.mushafImgPage) || 1;
  }
  function build() {
    if ((location.hash || '').indexOf('#/home') !== 0) return;
    if (document.getElementById('cnt-card')) return;
    var lr = M.state && M.state.lastRead;
    if (!lr || !lr.s) return;
    var host = document.querySelector('.view');
    if (!host) return;
    var anchor = document.querySelector('.hero') || host.firstElementChild;
    if (!anchor || !anchor.parentNode) return;
    var p = pageOf(lr.s, lr.a);
    var card = document.createElement('div');
    card.className = 'card';
    card.id = 'cnt-card';
    card.innerHTML = '<div class="cnt-t"><p class="cnt-h">' + esc(L('كمّل من حيث وقفت', 'Continue where you stopped')) + '</p>' +
      '<p class="cnt-s">' + esc((M.surahName ? M.surahName(lr.s) : '') + ' · ' + L('آية ', 'ayah ') + arNum(lr.a) + ' · ' + L('صفحة ', 'page ') + arNum(p)) + '</p></div>' +
      '<button type="button" data-cnt-go="' + p + '">' + esc(L('فتح', 'Open')) + '</button>';
    anchor.parentNode.insertBefore(card, anchor.nextSibling);
    card.addEventListener('click', function (e) {
      var b = e.target.closest('[data-cnt-go]'); if (!b) return;
      location.hash = '#/mushaf-img';
      try { if (M.__mvi && M.__mvi.goPage) M.__mvi.goPage(parseInt(b.getAttribute('data-cnt-go'), 10)); } catch (x) { }
    });
  }

  /* ---------- 2) no connection ---------- */
  function netBar() {
    var bar = document.getElementById('net-bar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'net-bar';
      bar.setAttribute('role', 'status');
      bar.innerHTML = '<span class="nb-t">' + esc(L('مفيش اتصال بالإنترنت — اللي محفوظ على جهازك شغال عادي.', 'No internet — what is saved on your device still works.')) + '</span>' +
        '<button type="button" id="net-retry">' + esc(L('إعادة المحاولة', 'Retry')) + '</button>';
      document.body.appendChild(bar);
      bar.querySelector('#net-retry').addEventListener('click', function () {
        if (navigator.onLine === false) { bar.querySelector('.nb-t').textContent = L('لسه مفيش اتصال. جرّب تاني بعد شوية.', 'Still offline. Try again in a moment.'); return; }
        location.reload();
      });
    }
    bar.classList.toggle('on', navigator.onLine === false);
  }

  function tick() { css(); build(); netBar(); }
  window.addEventListener('online', tick);
  window.addEventListener('offline', tick);
  window.addEventListener('hashchange', function () { setTimeout(tick, 220); setTimeout(tick, 800); });
  setTimeout(tick, 900); setTimeout(tick, 1900);
  setInterval(tick, 1800);
})();
