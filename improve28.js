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


  /* ---------- 3) khatma progress by page ---------- */
  var PK = 'mihrabi.pages.read.v1', TOTAL_PAGES = 604;
  function pagesRead() { try { return JSON.parse(localStorage.getItem(PK) || '[]'); } catch (e) { return []; } }
  function markPage(p) {
    if (!(p >= 1 && p <= TOTAL_PAGES)) return;
    var a = pagesRead();
    if (a.indexOf(p) >= 0) return;
    a.push(p); try { localStorage.setItem(PK, JSON.stringify(a)); } catch (e) { }
  }
  function trackPage() {
    try {
      var h = location.hash || '';
      if (h.indexOf('#/mushaf') !== 0) return;
      var p = (M.__mvi && M.__mvi.page) ? M.__mvi.page() : (M.state && M.state.mushafImgPage);
      markPage(parseInt(p, 10));
    } catch (e) { }
  }
  function khatmaCard() {
    var h = location.hash || '';
    if (h.indexOf('#/khatma') !== 0 && h.indexOf('#/progress') !== 0) return;
    var host = document.querySelector('.view');
    if (!host || document.getElementById('khp-card')) return;
    var n = pagesRead().length, pct = Math.round(n / TOTAL_PAGES * 1000) / 10;
    var card = document.createElement('div');
    card.className = 'card'; card.id = 'khp-card';
    card.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px">' +
      '<b style="font-size:15px">' + esc(L('تقدّم الختمة', 'Khatma progress')) + '</b>' +
      '<span style="font-size:13px;opacity:.8">' + arNum(n) + ' / ' + arNum(TOTAL_PAGES) + ' ' + esc(L('صفحة', 'pages')) + '</span></div>' +
      '<div style="height:10px;border-radius:6px;background:rgba(127,127,127,.22);margin:10px 0 6px;overflow:hidden"><i style="display:block;height:100%;width:' + Math.min(100, pct) + '%;background:#c9a24a"></i></div>' +
      '<div style="font-size:13px;opacity:.8">' + esc(L('قرأت ', 'Read ')) + arNum(n) + esc(L(' صفحة من ٦٠٤ — ', ' of 604 pages — ')) + arNum(pct) + '%</div>';
    var anchor = host.querySelector('.card') || host.firstElementChild;
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(card, anchor);
  }


  /* ---------- 4) a daily-ayah reminder at a time he picks ---------- */
  var AK = 'mihrabi.dailyAyah.v1';
  function ayahCfg() { try { return JSON.parse(localStorage.getItem(AK) || '{"on":false,"h":8,"m":0}'); } catch (e) { return { on: false, h: 8, m: 0 }; } }
  function saveCfg(c) { try { localStorage.setItem(AK, JSON.stringify(c)); } catch (e) { } }
  function ayahToday() {
    try { var d = M.mxDailyAyah ? M.mxDailyAyah() : null; return d ? { s: d[0], a: d[1] } : null; } catch (e) { return null; }
  }
  function ayahRow() {
    if ((location.hash || '').indexOf('#/reminder') !== 0) return;
    var host = document.querySelector('.view');
    if (!host || document.getElementById('day-card')) return;
    var c = ayahCfg();
    var card = document.createElement('div');
    card.className = 'card'; card.id = 'day-card';
    var hh = '', mm = '';
    for (var i = 0; i < 24; i++) hh += '<option value="' + i + '"' + (i === c.h ? ' selected' : '') + '>' + (i < 10 ? '0' + i : i) + '</option>';
    for (var j = 0; j < 60; j += 5) mm += '<option value="' + j + '"' + (j === c.m ? ' selected' : '') + '>' + (j < 10 ? '0' + j : j) + '</option>';
    card.innerHTML = '<div style="display:flex;align-items:center;gap:10px">' +
      '<div style="flex:1"><div style="font-size:15px;font-weight:700">' + esc(L('تنبيه آية اليوم', 'Daily ayah reminder')) + '</div>' +
      '<div style="font-size:13px;opacity:.78;margin-top:3px">' + esc(L('توصلك آية اليوم في الوقت اللي تختاره.', 'The ayah of the day arrives at the time you pick.')) + '</div></div>' +
      '<button type="button" id="day-tog" style="border:1px solid rgba(201,162,74,.55);background:' + (c.on ? 'rgba(201,162,74,.22)' : 'transparent') + ';color:inherit;border-radius:99px;padding:10px 16px;font:inherit;font-weight:700;min-height:44px">' + esc(c.on ? L('شغال', 'On') : L('متوقف', 'Off')) + '</button></div>' +
      '<div id="day-time" style="display:flex;gap:8px;align-items:center;margin-top:10px">' +
      '<select id="day-h" style="min-height:44px;border-radius:10px;padding:8px 10px;font:inherit">' + hh + '</select><b>:</b>' +
      '<select id="day-m" style="min-height:44px;border-radius:10px;padding:8px 10px;font:inherit">' + mm + '</select></div>' +
      '<div id="day-note" style="font-size:12px;opacity:.7;margin-top:8px">' + esc(L('التنبيه بيشتغل والتطبيق مفتوح. الإشعار والتطبيق مقفول محتاج دعم في نسخة الأندرويد.', 'The reminder fires while the app is open. A notification with the app closed needs the Android build.')) + '</div>';
    var anchor = host.querySelector('.card') || host.firstElementChild;
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(card, anchor);
    card.addEventListener('click', function (e) {
      if (!e.target.closest('#day-tog')) return;
      var c2 = ayahCfg(); c2.on = !c2.on;
      if (c2.on) { try { if (window.Notification && Notification.permission === 'default') Notification.requestPermission(); } catch (x) { } }
      saveCfg(c2);
      var b = card.querySelector('#day-tog');
      b.textContent = c2.on ? L('شغال', 'On') : L('متوقف', 'Off');
      b.style.background = c2.on ? 'rgba(201,162,74,.22)' : 'transparent';
    });
    card.addEventListener('change', function () {
      var c3 = ayahCfg();
      c3.h = parseInt((card.querySelector('#day-h') || {}).value, 10) || 0;
      c3.m = parseInt((card.querySelector('#day-m') || {}).value, 10) || 0;
      saveCfg(c3);
    });
  }
  function ayahFire() {
    var c = ayahCfg();
    if (!c.on) return;
    var now = new Date();
    if (now.getHours() !== c.h || now.getMinutes() !== c.m) return;
    var day = now.toISOString().slice(0, 10);
    if (localStorage.getItem('mihrabi.dailyAyah.fired') === day) return;
    try { localStorage.setItem('mihrabi.dailyAyah.fired', day); } catch (e) { }
    var ay = ayahToday();
    var txt = L('آية اليوم', 'Ayah of the day') + (ay ? ' — ' + (M.surahName ? M.surahName(ay.s) : '') + ' ' + arNum(ay.a) : '');
    try { if (window.Notification && Notification.permission === 'granted') new Notification('محرابي', { body: txt }); else if (M.toast) M.toast(txt); } catch (e2) { }
  }

  function tick() { css(); build(); netBar(); trackPage(); khatmaCard(); ayahRow(); ayahFire(); }
  window.addEventListener('online', tick);
  window.addEventListener('offline', tick);
  window.addEventListener('hashchange', function () { setTimeout(tick, 220); setTimeout(tick, 800); });
  setTimeout(tick, 900); setTimeout(tick, 1900);
  setInterval(tick, 1800);
})();
