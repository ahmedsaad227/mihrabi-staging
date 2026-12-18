/* MIHRABI image mushaf (behind the switch).
   Pages come from the public mirror of the Madinah 1441H plates.
   The text engine stays untouched and remains the default reader. */
(function () {
  'use strict';
  /* app.js may not have created MIH.views yet when this file runs, so wait for it
     instead of bailing out (that is why the route once rendered the empty state) */
  function boot(tries) {
    var MIH = window.MIH;
    if (!MIH || !MIH.views) {
      if ((tries || 0) < 100) setTimeout(function () { boot((tries || 0) + 1); }, 100);
      return;
    }
    start(MIH);
  }
  function start(MIH) {
  var BASE = 'https://ahmedsaad227.github.io/mihrabi-mushaf-pages/';
  var TOTAL = 604;
  var pre = {};
  function pad(n) { return ('000' + n).slice(-3); }
  function src(n) { return BASE + 'p/' + pad(n) + '.jpg'; }
  function preload(n) { if (n < 1 || n > TOTAL || pre[n]) return; var im = new Image(); im.decoding = 'async'; im.src = src(n); pre[n] = im; }
  function cur() { var p = parseInt((MIH.state && MIH.state.mushafImgPage) || 1, 10); return p >= 1 && p <= TOTAL ? p : 1; }
  function set(p) { p = Math.max(1, Math.min(TOTAL, p)); MIH.state.mushafImgPage = p; }

  MIH.views.mushafImg = function () {
    var p = cur();
    return '<div id="mvi" class="mvi">' +
      '<div class="mvi-top"><button class="mvi-ico" data-mvi="menu" aria-label="القائمة">⋮</button>' +
      '<div class="mvi-ttl"><b id="mvi-sura">المصحف</b><span id="mvi-sub">صفحة ' + p + ' من ' + TOTAL + '</span></div>' +
      '<button class="mvi-ico" data-mvi="back" aria-label="رجوع">‹</button></div>' +
      '<div class="mvi-stage" id="mvi-stage"><img id="mvi-img" src="' + src(p) + '" alt="صفحة ' + p + '"></div>' +
      '<div class="mvi-bot"><button class="mvi-ar" data-mvi="prev" aria-label="السابق">›</button>' +
      '<span class="mvi-pos" id="mvi-pos">' + p + ' / ' + TOTAL + '</span>' +
      '<button class="mvi-ar" data-mvi="next" aria-label="التالي">‹</button></div>' +
      '</div>';
  };

  var mounted = 0;
  function mount() {
    var root = document.getElementById('mvi');
    if (!root) { mounted = 0; return; }
    if (root.__mvi) return;
    root.__mvi = 1; mounted = 1;
    var img = root.querySelector('#mvi-img'), pos = root.querySelector('#mvi-pos'), sub = root.querySelector('#mvi-sub');
    function paint() {
      var p = cur();
      if (img.getAttribute('src') !== src(p)) img.src = src(p);
      img.alt = 'صفحة ' + p;
      if (pos) pos.textContent = p + ' / ' + TOTAL;
      if (sub) sub.textContent = 'صفحة ' + p + ' من ' + TOTAL;
      preload(p + 1); preload(p - 1); preload(p + 2);
      try { if (MIH.state) { MIH.state.mushafPage = p; if (MIH.save) MIH.save(); } } catch (e) { }
    }
    function go(d) { set(cur() + d); paint(); }
    root.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-mvi]') : null;
      if (!b) return;
      var what = b.getAttribute('data-mvi');
      if (what === 'next') go(1);
      else if (what === 'prev') go(-1);
      else if (what === 'back') { location.hash = '#/more'; }
      else if (what === 'menu') { location.hash = '#/mushaf'; }
    });
    /* a horizontal swipe is the natural page turn on a phone */
    var x0 = null, y0 = null;
    var stage = root.querySelector('#mvi-stage');
    stage.addEventListener('touchstart', function (e) { var t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; }, { passive: true });
    stage.addEventListener('touchend', function (e) {
      if (x0 == null) return;
      var t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
    }, { passive: true });
    /* keyboard, for the desktop check */
    document.addEventListener('keydown', function (e) {
      if (!document.getElementById('mvi')) return;
      if (e.key === 'ArrowLeft') go(1);
      if (e.key === 'ArrowRight') go(-1);
    });
    paint();
  }
  /* the app re-renders views under us; watch for the node instead of guessing when */
  setInterval(function () { if (document.getElementById('mvi')) { if (!mounted) mount(); } else if (mounted) { mounted = 0; } }, 400);
  MIH.mushafImgGo = function (p) { set(p); mount(); var i = document.getElementById('mvi-img'); if (i) i.src = src(cur()); var q = document.getElementById('mvi-pos'); if (q) q.textContent = cur() + ' / ' + TOTAL; };
    /* if the route was opened before this file registered, render it again now */
    try {
      if (location.hash.indexOf('#/mushaf-img') === 0 && MIH.render) setTimeout(function () { try { MIH.render(); } catch (e) { } }, 60);
    } catch (e0) { }
  }
  boot(0);
})();
