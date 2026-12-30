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
  /* Arabic-Indic digits in Arabic, Western digits in every other language */
  function num(n) { return (M.isAr && M.isAr()) ? arNum(n) : String(n); }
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
  /* MIH_PAGES.p is [surah, first ayah on that page, page] in mushaf order: the page of an
     ayah is the last row that starts at or before it. */
  function pageOf(s, a) {
    try {
      var G = window.MIH_PAGES && window.MIH_PAGES.p, best = 0;
      if (G) for (var i = 0; i < G.length; i++) {
        var r = G[i];
        if (!r) continue;
        if (r[0] < s || (r[0] === s && r[1] <= a)) best = r[2];
        else if (r[0] > s) break;
      }
      if (best) return best;
    } catch (e) { }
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
      '<p class="cnt-s">' + esc((M.surahName ? M.surahName(lr.s) : '') + ' · ' + L('آية ', 'ayah ') + num(lr.a)) + '</p></div>' +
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
      '<span style="font-size:13px;opacity:.8">' + num(n) + ' / ' + num(TOTAL_PAGES) + ' ' + esc(L('صفحة', 'pages')) + '</span></div>' +
      '<div style="height:10px;border-radius:6px;background:rgba(127,127,127,.22);margin:10px 0 6px;overflow:hidden"><i style="display:block;height:100%;width:' + Math.min(100, pct) + '%;background:#c9a24a"></i></div>' +
      '<div style="font-size:13px;opacity:.8">' + esc(L('قرأت ', 'Read ')) + num(n) + esc(L(' صفحة من ٦٠٤ — ', ' of 604 pages — ')) + num(pct) + '%</div>';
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
    var txt = L('آية اليوم', 'Ayah of the day') + (ay ? ' — ' + (M.surahName ? M.surahName(ay.s) : '') + ' ' + num(ay.a) : '');
    try { if (window.Notification && Notification.permission === 'granted') new Notification('محرابي', { body: txt }); else if (M.toast) M.toast(txt); } catch (e2) { }
  }


  /* ---------- 5) one downloads screen: what is on the device, how big, and delete ---------- */
  function mb(b) { var v = (b || 0) / 1048576; return (v >= 10 ? Math.round(v) : Math.round(v * 10) / 10) + ' MB'; }
  function dls() { try { return (M.state && M.state.downloads) || {}; } catch (e) { return {}; } }
  function dlCard() {
    var h = location.hash || '';
    if (h.indexOf('#/audio') !== 0 && h.indexOf('#/downloads') !== 0) return;
    var host = document.querySelector('.view');
    if (!host || document.getElementById('dl-card')) return;
    var d = dls(), keys = Object.keys(d).filter(function (k) { return d[k] && d[k].total; });
    var card = document.createElement('div');
    card.className = 'card'; card.id = 'dl-card';
    var rows = keys.length ? keys.map(function (k) {
      var r = d[k], done = r.state === 'done', nm = (M.surahName ? M.surahName(+k) : ('#' + k));
      var pct = Math.round((r.got || 0) / (r.total || 1) * 100);
      return '<div class="dl-row" data-k="' + k + '" style="display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid rgba(127,127,127,.18)">' +
        '<div style="flex:1;min-width:0"><div style="font-size:14px;font-weight:700">' + esc(nm) + (done ? ' <span style="font-size:11px;font-weight:700;color:#2e7d32">' + esc(L('متاح بدون نت', 'Offline')) + '</span>' : '') + '</div>' +
        '<div style="font-size:12px;opacity:.75">' + (done ? mb(r.bytes) : pct + '% · ' + num(r.got || 0) + '/' + num(r.total)) + '</div></div>' +
        '<button type="button" class="dl-del" data-del="' + k + '" style="border:1px solid rgba(180,60,60,.5);background:transparent;color:inherit;border-radius:10px;padding:9px 13px;font:inherit;min-height:44px">' + esc(L('حذف', 'Delete')) + '</button></div>';
    }).join('') : '<div style="font-size:13px;opacity:.75">' + esc(L('مفيش سور محمّلة على الجهاز.', 'No surahs saved on this device yet.')) + '</div>';
    var total = keys.reduce(function (n, k) { return n + ((d[k].bytes || 0)); }, 0);
    card.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:baseline"><b style="font-size:15px">' + esc(L('المحمّل', 'Downloads')) + '</b>' +
      '<span style="font-size:13px;opacity:.8">' + num(keys.length) + ' ' + esc(L('سورة', 'surahs')) + ' · ' + mb(total) + '</span></div>' + rows;
    var anchor = host.querySelector('.card') || host.firstElementChild;
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(card, anchor);
    card.addEventListener('click', function (e) {
      var b = e.target.closest('[data-del]'); if (!b) return;
      var n = parseInt(b.getAttribute('data-del'), 10);
      try { if (M.downloads && M.downloads.remove) M.downloads.remove(n); } catch (x) { }
      card.remove(); setTimeout(dlCard, 300);
    });
  }


  /* ---------- 6) the whole mushaf on the device, with pause and resume ---------- */
  var MK = 'mihrabi.mushaf.dl.v1', MCACHE = 'mihrabi-mushaf-img', mRunning = false;
  function mState() { try { return JSON.parse(localStorage.getItem(MK) || '{"done":0}'); } catch (e) { return { done: 0 }; } }
  function mSave(o) { try { localStorage.setItem(MK, JSON.stringify(o)); } catch (e) { } }
  function pad3(n) { return ('000' + n).slice(-3); }
  async function mushafRun() {
    if (mRunning) return;
    mRunning = true;
    var st = mState();
    try {
      var cache = await caches.open(MCACHE);
      for (var p = (st.done || 0) + 1; p <= TOTAL_PAGES; p++) {
        if (!mRunning) break;
        var u = 'pages/' + pad3(p) + '.webp';
        try { var hit = await cache.match(u); if (!hit) { var res = await fetch(u); if (res.ok) await cache.put(u, res.clone()); } } catch (e) { }
        mSave({ done: p, at: Date.now() });
        if (p % 5 === 0) mPaint();
      }
      if (mRunning) { mSave({ done: TOTAL_PAGES, at: Date.now(), full: true }); }
    } catch (e2) { }
    mRunning = false; mPaint();
  }
  function mPaint() {
    var bar = document.getElementById('mush-dl-bar'), lab = document.getElementById('mush-dl-lab'), btn = document.getElementById('mush-dl-btn');
    if (!bar) return;
    var st = mState(), pct = Math.round((st.done || 0) / TOTAL_PAGES * 100);
    bar.style.width = Math.min(100, pct) + '%';
    if (lab) lab.textContent = num(st.done || 0) + ' / ' + num(TOTAL_PAGES) + ' · ' + num(pct) + '%';
    if (btn) btn.textContent = mRunning ? L('إيقاف', 'Pause') : (st.done >= TOTAL_PAGES ? L('محمّل بالكامل', 'Fully saved') : L('تحميل', 'Download'));
  }
  function mushafCard() {
    var h = location.hash || '';
    if (h.indexOf('#/audio') !== 0 && h.indexOf('#/downloads') !== 0) return;
    var host = document.querySelector('.view');
    if (!host || document.getElementById('mush-card')) return;
    var card = document.createElement('div');
    card.className = 'card'; card.id = 'mush-card';
    card.innerHTML = '<div style="display:flex;align-items:center;gap:10px">' +
      '<div style="flex:1"><div style="font-size:15px;font-weight:700">' + esc(L('المصحف كامل على الجهاز', 'The whole mushaf on this device')) + '</div>' +
      '<div id="mush-dl-lab" style="font-size:12px;opacity:.78;margin-top:3px">' + num(mState().done || 0) + ' / ' + num(TOTAL_PAGES) + '</div></div>' +
      '<button type="button" id="mush-dl-btn" style="border:1px solid rgba(201,162,74,.55);background:rgba(201,162,74,.16);color:inherit;border-radius:12px;padding:10px 16px;font:inherit;font-weight:700;min-height:44px">' + esc(L('تحميل', 'Download')) + '</button></div>' +
      '<div style="height:8px;border-radius:5px;background:rgba(127,127,127,.22);margin-top:10px;overflow:hidden"><i id="mush-dl-bar" style="display:block;height:100%;width:0%;background:#c9a24a;transition:width .3s"></i></div>' +
      '<div style="font-size:12px;opacity:.7;margin-top:7px">' + esc(L('٦٠٤ صفحة — بيتحفظ على جهازك ويفتح بدون نت.', '604 pages — saved on your device and opens offline.')) + '</div>';
    var anchor = host.querySelector('.card') || host.firstElementChild;
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(card, anchor);
    card.addEventListener('click', function (e) {
      if (!e.target.closest('#mush-dl-btn')) return;
      if (mRunning) { mRunning = false; mPaint(); return; }
      if (mState().done >= TOTAL_PAGES) return;
      mushafRun();
      setTimeout(mPaint, 60);
    });
    mPaint();
  }


  /* ---------- 7) reachability: 48 px targets and a name for every icon button ---------- */
  function a11y() {
    if (!document.getElementById('a11y-css')) {
      var st = document.createElement('style');
      st.id = 'a11y-css';
      st.textContent =
        /* the mushaf plate is untouched: this is about the app's own screens */
        '.view button,.view a.btn,.view select,.view input[type="text"],.view input[type="email"],.view input[type="password"]{min-height:48px}' +
        '.view button.chip{min-height:44px}' +
        '.tabbar a,.tabbar button{min-height:52px}';
      document.head.appendChild(st);
    }
    var btns = document.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      if (b.closest('#mvi')) continue;                 /* the mushaf plate keeps its own labels */
      if (b.getAttribute('aria-label') || b.getAttribute('aria-labelledby')) continue;
      var t = (b.textContent || '').replace(/\s+/g, ' ').trim();
      if (t.length > 1) continue;                       /* it already says what it is */
      var act = b.getAttribute('data-action') || b.getAttribute('data-to') || '';
      var lbl = L('زر', 'Button');
      if (act) lbl = act.replace(/[-_]/g, ' ');
      b.setAttribute('aria-label', lbl);
    }
  }


  /* ---------- 8) what left the bar lives in ☰: dark mode and the downloads ---------- */
  function drawerRows() {
    var dr = document.getElementById('dr');
    if (!dr || dr.querySelector('#dr-extra')) return;
    var card = document.createElement('div');
    card.className = 'dr-card'; card.id = 'dr-extra';
    card.innerHTML = '<h4>' + esc(L('أدوات', 'Tools')) + '</h4>' +
      '<button class="dr-row" type="button" data-drx="theme"><span>' + esc(L('الوضع الليلي', 'Dark mode')) + '</span></button>' +
      '<button class="dr-row" type="button" data-drx="dl"><span>' + esc(L('التنزيلات المحفوظة', 'Downloads')) + '</span></button>';
    dr.insertBefore(card, dr.firstChild);   /* at the top: a tool nobody scrolls to is a tool nobody finds */
    card.addEventListener('click', function (e) {
      var b = e.target.closest('[data-drx]'); if (!b) return;
      e.preventDefault(); e.stopPropagation();
      var k = b.getAttribute('data-drx');
      if (k === 'theme') {
        var tmp = document.createElement('button');
        tmp.setAttribute('data-action', 'toggle-theme'); tmp.style.display = 'none';
        document.body.appendChild(tmp); tmp.click(); tmp.remove();
        return;
      }
      if (k === 'dl') {
        if (window.MIH_DLSHOW) { window.MIH_DLSHOW(); return; }
        location.hash = '#/audio';
      }
    });
  }

  function tick() { css(); build(); netBar(); trackPage(); khatmaCard(); ayahRow(); ayahFire(); dlCard(); mushafCard(); a11y(); drawerRows(); }
  window.addEventListener('online', tick);
  window.addEventListener('offline', tick);
  window.addEventListener('hashchange', function () { setTimeout(tick, 220); setTimeout(tick, 800); });
  setTimeout(tick, 900); setTimeout(tick, 1900);
  setInterval(tick, 1800);
})();
