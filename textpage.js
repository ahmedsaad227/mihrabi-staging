
/* صفحة المصحف بالنص الحقيقي (اختيار «أ» — أحمد، 30 ديسمبر 18:39)
   خلفية كريمي، خط Uthmanic Hafs، سطور من data/mushaf-lines، دوائر مزخرفة للأرقام،
   شريط علوي (رجوع · السورة · المصحف · الجزء) وخانة رقم الصفحة تحت. بلا برواز مطبوع.
   كل حاجة ورا MIH_TEXT_PAGE: رجّعها false ترجع صفحة الصورة زي ما كانت. */
(function () {
  'use strict';
  var MIH = window.MIH; if (!MIH || !MIH.state) return;
  window.MIH_TEXT_PAGE = true;

  var CREAM = '#F6EEDC', INK = '#1A1A1A', GOLD = '#C9A24A';
  var LINES = {}, LP = {}, META = {}, ROOT = null, CUR = 0, CURK = '', TRIED = {};

  function chunk(p) { return Math.floor((p - 1) / 40); }
  function curPage() { try { return (MIH.state.mvi && MIH.state.mvi.page) || 1; } catch (e) { return 1; } }
  function isAr() { try { return MIH.isAr ? MIH.isAr() : true; } catch (e) { return true; } }
  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }); }
  function sname(s) { try { return MIH.surahName ? MIH.surahName(s) : ('سورة ' + s); } catch (e) { return 'سورة ' + s; } }
  function esc(x) { return MIH.esc ? MIH.esc(x) : String(x); }

  function CH() { return window.MIH_LINES_CHUNK || (window.MIH_LINES_CHUNK = {}); }
  function loadLines(p, cb) {
    var c = chunk(p);
    if (CH()[c]) { cb && cb(); return; }
    if (LP[c]) { cb && LP[c].push(cb); return; }
    LP[c] = cb ? [cb] : [];
    var s = document.createElement('script');
    s.src = 'data/mushaf-lines-c' + c + '.js';
    s.onload = s.onerror = function () {
      var q = LP[c] || []; delete LP[c];
      for (var i = 0; i < q.length; i++) { try { q[i] && q[i](); } catch (e) { } }
    };
    document.head.appendChild(s);
  }
  function rows(p) { var c = CH()[chunk(p)]; return c ? (c[p] || c[String(p)] || null) : null; }
  function loadMeta(p, cb) {
    if (META[p]) { cb && cb(); return; }
    try {
      var x = new XMLHttpRequest();
      x.open('GET', 'data/ayahs/page_' + ('000' + p).slice(-3) + '.json', true);
      x.onload = function () { try { META[p] = JSON.parse(x.responseText); } catch (e) { META[p] = { ayat: [] }; } cb && cb(); };
      x.onerror = function () { META[p] = { ayat: [] }; cb && cb(); };
      x.send();
    } catch (e) { META[p] = { ayat: [] }; cb && cb(); }
  }
  function surahOfPage(p) {
    var R = window.MIH_RUB; var rowsArr = R && (R.rows || R);
    if (!rowsArr || !rowsArr.length) return 0;
    var s = 0;
    for (var i = 0; i < rowsArr.length; i++) { if (rowsArr[i][1] <= p) s = rowsArr[i][2] || s; }
    return s;
  }
  function juzOf(p) {
    var R = window.MIH_RUB; if (!R) return 0;
    var rowsArr = R.rows || R;
    if (!rowsArr || !rowsArr.length) return 0;
    var j = 0;
    for (var i = 0; i < rowsArr.length; i++) { if (rowsArr[i][1] <= p) j = rowsArr[i][5] || j; }
    return j;
  }
  function host() {
    var st = document.getElementById('mvi-stage');
    return st || null;
  }
  function hideChrome(on) {
    try { document.body.classList.toggle('txpage-on', !!on); } catch (e) { }
  }
  function ensureRoot() {
    ROOT = document.getElementById('txpage');
    if (!ROOT) {
      ROOT = document.createElement('div');
      ROOT.id = 'txpage';
      ROOT.setAttribute('dir', 'rtl');
      document.body.appendChild(ROOT);
    }
    return ROOT;
  }
  function rosette(s, a, label) {
    return '<button type="button" class="mvi-numhit tx-num" data-ayah="' + s + ':' + a + '" aria-label="' + esc(label) + '" style="background:none!important;box-shadow:none!important;border:0!important;-webkit-appearance:none">' +
      '<svg viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="15.2" fill="none" stroke="' + GOLD + '" stroke-width="1.6"/>' +
      '<circle cx="17" cy="17" r="12.2" fill="none" stroke="' + GOLD + '" stroke-width=".7" opacity=".75"/></svg>' +
      '<span>' + esc(label) + '</span></button>';
  }
  function render() {
    if (!window.MIH_TEXT_PAGE) return;
    if ((location.hash || '').indexOf('#/mushaf') !== 0) { if (ROOT) ROOT.style.display = 'none'; hideChrome(false); return; }
    var p = curPage(), st = host();
    if (!st) return;
    var r = rows(p), m = META[p] || { ayat: [] };
    if (!rows(p) && !TRIED[p]) { TRIED[p] = 1; loadLines(p, render); }
    if (!META[p] && !TRIED['m' + p]) { TRIED['m' + p] = 1; loadMeta(p, render); }
    if (!rows(p)) return;
    var box = ensureRoot(); if (!box) return;
    box.style.display = 'flex';
    hideChrome(true);
    var key = p + ':' + st.clientWidth + 'x' + st.clientHeight + ':' + ((META[p] && META[p].ayat) ? META[p].ayat.length : 0);
    if (key === CURK && box.__p === p) return;
    CURK = key; box.__p = p;
    var ayat = (m.ayat || []).slice(), ai = 0, sCur = (ayat.length ? ayat[0].surah : (surahOfPage(p) || 1)), lastN = 0;
    var hdr = '<div class="tx-hd">' +
      '<button type="button" class="tx-bk" aria-label="رجوع">‹</button>' +
      '<span class="tx-sr">' + esc(sname(ayat.length ? ayat[0].surah : (surahOfPage(p) || sCur))) + '</span>' +
      '<span class="tx-tt">المصحف</span>' +
      '<button type="button" id="tx-ab" class="tx-ab" aria-label="التصفح التلقائي"><span id="tx-cd">تلقائي</span></button>' +
      '<span class="tx-jz">الجزء ' + esc(ar(juzOf(p) || Math.min(30, Math.max(1, Math.ceil(p / 20.13))))) + ' / ' + esc(ar(30)) + '</span></div>';
    var body = r.map(function (ln) {
      var html = ln.map(function (w) {
        var t = String(w);
        /* علامة نهاية الآية (۝) بيرسمها خط حفص كمدالية سودا — الدايرة الذهبية بتاعتنا بتغني عنها */
        if (/^[\u06DD\u06DE\u06E9\s]+$/.test(t)) {
          var nx = ayat[ai]; ai++;
          if (!nx) return '';
          lastN = nx.ayah; sCur = nx.surah;
          return rosette(nx.surah, nx.ayah, ar(nx.ayah));
        }
        var digits = t.replace(/[^0-9٠-٩۰-۹]/g, '');
        if (!digits.length || digits.length > 3 || t.length > 7) return '<span>' + esc(t) + '</span>';
        var want = digits.replace(/[٠-٩۰-۹]/g, function (d) { var i = '٠١٢٣٤٥٦٧٨٩'.indexOf(d); if (i < 0) i = '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); return String(i); });
        var n = parseInt(want, 10) || 0;
        if (n === 1 && lastN > 1) sCur++;
        if (n > 0) lastN = n;
        return rosette(sCur, n, ar(n));
      }).join('');
      return '<div class="tx-l">' + html + '</div>';
    }).join('');
    box.innerHTML = hdr + '<div class="tx-bd">' + body + '</div>' +
      '<div class="tx-ft"><span class="tx-pg">' + esc(ar(p)) + '</span></div>';
    /* الخط والحجم: ١٥ سطر تملأ الطول */
    var bd = box.querySelector('.tx-bd');
    var n = r.length || 15;
    var h = bd.clientHeight || (st.clientHeight - 90);
    var fs = Math.max(15, Math.min(46, Math.floor(h / n * 0.62)));
    bd.style.fontSize = fs + 'px';
    bd.style.lineHeight = Math.floor(h / n) + 'px';
    /* صغّر لحد ما أوسع سطر يدخل الشاشة */
    for (var k = 0; k < 14; k++) {
      var wide = 0, ls = bd.querySelectorAll('.tx-l');
      for (var i2 = 0; i2 < ls.length; i2++) wide = Math.max(wide, ls[i2].scrollWidth);
      if (!wide || wide <= bd.clientWidth + 1) break;
      fs = Math.max(13, Math.floor(fs * (bd.clientWidth / wide) * 0.98));
      bd.style.fontSize = fs + 'px';
      bd.style.lineHeight = Math.floor(h / n) + 'px';
    }
    bd.__fs = fs; bd.__lh = Math.floor(h / n);
    /* السطر القصير (زي الفاتحة) يتساب بتباعده الطبيعي بدل ما يتوزّع على العرض كله */
    var ls2 = bd.querySelectorAll('.tx-l');
    for (var i3 = 0; i3 < ls2.length; i3++) {
      var sum = 0, ch = ls2[i3].children;
      for (var c2 = 0; c2 < ch.length; c2++) sum += ch[c2].getBoundingClientRect().width;
      ls2[i3].style.justifyContent = (sum < bd.clientWidth * 0.82) ? 'flex-start' : 'space-between';
      if (sum < bd.clientWidth * 0.82) ls2[i3].style.gap = '0.18em';
    }
    applyZoom();
    box.style.background = CREAM;
    box.style.color = INK;
    var bk = box.querySelector('.tx-bk');
    if (bk) bk.onclick = function (e) { e.preventDefault(); e.stopPropagation(); location.hash = '#/home'; };
    CUR = p;
  }
  var Z = 1;
  function applyZoom() {
    var bd = document.querySelector('#txpage .tx-bd'); if (!bd || !bd.__fs) return;
    bd.style.fontSize = Math.floor(bd.__fs * Z) + 'px';
    bd.style.lineHeight = Math.floor(bd.__lh * Z) + 'px';
  }
  function onMushaf() { return (location.hash || '').indexOf('#/mushaf') === 0 && !!window.MIH_TEXT_PAGE; }
  /* حلقة الآية المحفوظة بتترسم على عنصر الرقم نفسه في الصفحة النصية،
     مش على طبقة البليت (#mvi-numlayer) اللي إحداثياتها من صورة مش موجودة هنا */
  function marks() {
    var mk = {};
    try { mk = JSON.parse(localStorage.getItem('mihrabi.ayah.marks.v1') || '{}') || {}; } catch (e) { mk = {}; }
    return mk;
  }
  function syncMarks() {
    if (!onMushaf()) return;
    var mk = marks(), ns = document.querySelectorAll('#txpage .tx-num');
    for (var i = 0; i < ns.length; i++) {
      var k = ns[i].getAttribute('data-ayah') || '';
      var on = !!mk[k];
      if (on !== ns[i].classList.contains('tx-marked')) ns[i].classList.toggle('tx-marked', on);
    }
  }
  function pinchBind() {
    if (window.__txpb) return; window.__txpb = 1;
    var d0 = 0, z0 = 1, mid = 0, cy0 = 0, px = 0, py = 0, totX = 0, totY = 0, paused = 0;
    function bd() { return document.querySelector('#txpage .tx-bd'); }
    function dist(t) { return Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY); }
    /* زرار التصفح التلقائي في الهيدر: تفويض على الحاوية عشان ما يضيعش لو الرندر جدّد الـDOM */
    var box = document.getElementById('txpage');
    if (box && !box.__txclk) {
      box.__txclk = 1;
      box.addEventListener('click', function (e) {
        var t = e.target; while (t && t !== box && !(t.id === 'tx-ab')) t = t.parentNode;
        if (t && t.id === 'tx-ab') {
          e.preventDefault(); e.stopPropagation();
          var on = false; try { on = !!(MIH.mviAutoOn && MIH.mviAutoOn()); } catch (er) { }
          try { if (on) { MIH.mviAutoStop && MIH.mviAutoStop(); } else { MIH.mviAutoPlay && MIH.mviAutoPlay(); } } catch (er2) { }
          try { countdown(); } catch (er3) { }
          return;
        }
        var n = e.target;
        if (n && n.classList && n.classList.contains('tx-num')) { setTimeout(syncMarks, 250); setTimeout(syncMarks, 700); }
      }, true);
    }
    /* capture phase: the plate's own touch handlers swallow events before they bubble */
    window.addEventListener('touchstart', function (e) {
      if (!onMushaf() || !e.touches) return;
      if (e.touches.length === 2) {
        d0 = dist(e.touches); z0 = Z;
        cy0 = (e.touches[0].clientY + e.touches[1].clientY) / 2;
        var b = bd(); mid = b ? (cy0 - b.getBoundingClientRect().top + b.scrollTop) : 0;
      } else if (e.touches.length === 1) {
        px = e.touches[0].clientX; py = e.touches[0].clientY; totX = 0; totY = 0; paused = 0;
      }
    }, { capture: true, passive: true });
    window.addEventListener('touchmove', function (e) {
      if (!onMushaf() || !e.touches) return;
      if (e.touches.length === 2 && d0) {
        Z = Math.max(1, Math.min(2.6, z0 * dist(e.touches) / d0));
        applyZoom();
        var b = bd();
        if (b && z0) { b.scrollTop = mid * (Z / z0) - (cy0 - b.getBoundingClientRect().top); }
        if (e.cancelable) e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (e.touches.length !== 1) return;
      var x = e.touches[0].clientX, y = e.touches[0].clientY;
      var dx = px - x, dy = py - y; px = x; py = y;
      totX += Math.abs(dx); totY += Math.abs(dy);
      if (!paused && totX + totY > 12) {
        paused = 1;
        try { if (MIH.mviAutoOn && MIH.mviAutoOn() && MIH.mviAutoStop) MIH.mviAutoStop(); } catch (er) { }
      }
      var b1 = bd(); if (!b1) return;
      var canV = b1.scrollHeight > b1.clientHeight + 2, canH = b1.scrollWidth > b1.clientWidth + 2;
      var rtl = true; try { rtl = getComputedStyle(b1).direction === 'rtl'; } catch (e0) { }
      if (canH && totX > totY) {
        /* RTL: scrollLeft بيمشي بالسالب من اليمين، فالإشارة معكوسة */
        b1.scrollLeft += (rtl ? -dx : dx);
        if (e.cancelable) e.preventDefault(); e.stopPropagation();
      } else if (canV) {
        b1.scrollTop += dy;
        if (e.cancelable) e.preventDefault(); e.stopPropagation();
      }
    }, { capture: true, passive: false });
    window.addEventListener('touchend', function (e) { if (!e.touches || e.touches.length < 2) d0 = 0; }, { capture: true, passive: true });
  }
  function countdown() {
    var el = document.getElementById('tx-cd'), btn = document.getElementById('tx-ab'); if (!el || !btn) return;
    var A = window.__MIH_AUTO || {};
    var on = false; try { on = !!(MIH.mviAutoOn && MIH.mviAutoOn()); } catch (e) { }
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (btn.__b !== 1) {
      btn.__b = 1;
      btn.onclick = function (e) {
        e.preventDefault(); e.stopPropagation();
        var now = false; try { now = !!(MIH.mviAutoOn && MIH.mviAutoOn()); } catch (er) { }
        try { if (now) { if (MIH.mviAutoStop) MIH.mviAutoStop(); else if (MIH.state && MIH.state.mvi) { MIH.state.mvi.auto = false; MIH.state.mvi.autoRun = false; } } else { MIH.mviAutoPlay && MIH.mviAutoPlay(); } } catch (er2) { }
        countdown();
      };
    }
    if (!on) { el.textContent = 'تلقائي ▶'; return; }
    var left = Math.max(0, Math.round(((A.armedAt || 0) + (A.delay || 0) - Date.now()) / 1000));
    el.textContent = '⏸ ' + Math.floor(left / 60) + ':' + ('0' + (left % 60)).slice(-2);
  }
  function tick() { try { render(); pinchBind(); countdown(); syncMarks(); } catch (e) { } }
  window.MIH_txRender = render;
  window.MIH_txMeta = function(p){ return META[p] || null; };
  window.MIH_txDbg = function(){ return {page:curPage(), hash:location.hash, stage:!!host(), rows:!!rows(curPage()), meta:!!META[curPage()], tried:Object.keys(TRIED)}; };
  document.addEventListener('DOMContentLoaded', function () { setTimeout(tick, 600); setTimeout(tick, 1600); });
  window.addEventListener('hashchange', function () { setTimeout(tick, 350); });
  setInterval(tick, 1200);
})();
