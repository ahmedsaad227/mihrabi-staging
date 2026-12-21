/* ten.js — small additions with a home of their own. Nothing here touches the mushaf page,
   its colours, its fill or its frame. Each block is inserted into an existing screen. */
(function () {
  'use strict';
  var MIH = window.MIH;
  if (!MIH || !MIH.views) return;
  function T(ar, en) { return MIH.isAr() ? ar : en; }
  function esc(x) { return MIH.esc ? MIH.esc(x) : String(x); }
  function dayKey() { try { return MIH.dayKey ? MIH.dayKey() : new Date().toISOString().slice(0, 10); } catch (e) { return new Date().toISOString().slice(0, 10); } }
  function num(n) { try { return MIH.arNum ? MIH.arNum(n) : String(n); } catch (e) { return String(n); } }

  var CSS = '' +
    '.mih-ten{margin-bottom:12px}' +
    '.mih-ten .mih-line{display:flex;justify-content:space-between;align-items:baseline;gap:10px}' +
    '.mih-ten .mih-bar{display:block!important;height:6px!important;min-height:6px;border-radius:99px;background:rgba(18,34,52,.14)!important;margin:10px 0 2px;overflow:hidden}' +
    '.mih-ten .mih-bar>i{display:block!important;height:6px!important;border-radius:99px;background:#244b69!important;animation:mih-fill .9s cubic-bezier(.2,.7,.2,1) both}' +
    '@keyframes mih-fill{from{width:0}}' +
    '.mih-ten .mih-adddua{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:10px;text-decoration:none;color:inherit}' +
    '.mih-done.card{margin-bottom:12px;display:flex;align-items:center;gap:10px}' +
    '.mih-done .mih-tick{flex:0 0 auto;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;background:#b08a3e;color:#fff;font-size:15px;animation:mih-land .45s cubic-bezier(.2,1.4,.4,1) both}' +
    '@keyframes mih-land{from{opacity:0;transform:scale(.4) translateY(-6px)}}' +
    '.view.ten-filtering>*:not(.ten-keep){display:none!important}' +
    '@keyframes mih-in{from{opacity:0;transform:translateY(6px)}}' +
    '@media (prefers-reduced-motion:reduce){.mih-bar>i,.mih-done .mih-tick{animation:none}}';

  function afterTitle(h, word) {
    try {
      var t = h.indexOf(word);
      if (t < 0) return -1;
      var i = h.indexOf('</div>', t);
      if (i < 0) return -1;
      return h.indexOf('>', i) + 1;
    } catch (e) { return -1; }
  }
  /* a card that must sit right under the screen's own header, moved into place once the
     view is on the page (string surgery inside a header's flex row was a bad idea) */
  function underHead(html, id, card) {
    setTimeout(function () {
      try {
        var slot = document.getElementById(id);
        if (!slot) return;
        var view = document.querySelector('.view') || document.body;
        var head = view.querySelector('.section-head');
        var box = document.createElement('div');
        box.innerHTML = card;
        var el = box.firstElementChild;
        if (!el) return;
        if (head && head.parentNode) head.parentNode.insertBefore(el, head.nextSibling);
        else if (slot.parentNode) slot.parentNode.insertBefore(el, slot.nextSibling);
        if (slot.parentNode) slot.parentNode.removeChild(slot);
      } catch (e) { }
    }, 0);
    return '<div id="' + id + '" style="display:none"></div>' + html;
  }
  function style() {
    try {
      if (document.getElementById('mih-ten-css')) return;
      var s = document.createElement('style');
      s.id = 'mih-ten-css'; s.textContent = CSS;
      (document.head || document.documentElement).appendChild(s);
    } catch (e) { }
  }
  style();

  /* ---- 1. the daily portion, and a door into the dua journal ---- */
  function wirdBlock() {
    var w = MIH.state.wird || {};
    var target = Math.max(1, parseInt(w.target, 10) || 20);
    var done = (w.date === dayKey() ? (parseInt(w.done, 10) || 0) : 0);
    var pct = Math.min(100, Math.round(done / target * 100));
    return '<div class="card mih-ten">' +
      '<div class="mih-line"><b>' + T('ورد اليوم', 'Today’s portion') + '</b>' +
      '<span class="num" style="opacity:.8">' + num(done) + ' ' + T('آية من', 'verses of') + ' ' + num(target) + '</span></div>' +
      '<div role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '" style="display:block;position:static;height:6px;border-radius:99px;background:rgba(128,128,128,.28);margin:12px 0 0;overflow:hidden">' +
      '<span style="display:block;height:6px;border-radius:99px;background:currentColor;opacity:.55;width:' + pct + '%;animation:mih-fill .9s cubic-bezier(.2,.7,.2,1) both"></span></div>' +
      listenRow() +
      '<a class="mih-adddua" href="#/dua-journal" style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:16px;padding-top:12px;border-top:1px solid rgba(18,34,52,.10);text-decoration:none;color:inherit">' +
      '<span><b style="display:block">' + T('أضف دعوة', 'Add a dua') + '</b>' +
      '<span class="row-sub">' + T('يفتح دفتر الدعاء جاهز للكتابة', 'Opens the dua journal ready to type') + '</span></span><span aria-hidden="true">›</span></a>' +
      '</div>';
  }
  var _home = MIH.views.home;
  MIH.views.home = function () {
    var h = _home.apply(this, arguments);
    try {
      var at = h.indexOf('id="home-quick"');
      if (at < 0) return h;
      var i = h.lastIndexOf('<', at);
      if (i < 0) return h;
      return h.slice(0, i) + wirdBlock() + h.slice(i);
    } catch (e) { return h; }
  };

  /* the shell may already have painted home before this file ran */
  setTimeout(function () { try { if (document.querySelector('.mih-ten') || (location.hash || '').indexOf('#/home') < 0) return; MIH.render(); } catch (e) { } }, 60);


  /* the last place he listened, straight from the reader's own record */
  function listenRow() {
    try {
      var p = (MIH.state.rdrAudio || {}).pos;
      if (!p || !p.n) return '';
      var n = parseInt(p.n, 10) || 0; if (!n) return '';
      var t = parseInt(p.t, 10) || 0;
      var mm = Math.floor(t / 60), ss = t % 60;
      var at = mm + ':' + (ss < 10 ? '0' : '') + ss;
      var name = '';
      try { name = MIH.surahName ? MIH.surahName(n) : ''; } catch (e) { name = ''; }
      if (!name) name = T('سورة', 'Surah') + ' ' + num(n);
      return '<button data-ten="listen" data-n="' + n + '" style="display:flex;width:100%;justify-content:space-between;align-items:center;gap:10px;margin-top:12px;padding-top:12px;border:0;border-top:1px solid rgba(18,34,52,.10);background:transparent;color:inherit;font:inherit;text-align:start;animation:mih-in .5s ease-out both">' +
        '<span><b style="display:block">' + T('متابعة الاستماع', 'Carry on listening') + '</b>' +
        '<span class="row-sub">' + esc(name) + ' · ' + T('من', 'from') + ' ' + esc(at) + '</span></span><span aria-hidden="true">›</span></button>';
    } catch (e) { return ''; }
  }

  /* one tap from the settings screen: the app's own backup file */
  /* the settings screen is rendered by settingsHub, not by views.settings */
  function withBackup(h) {
    try {
      var card = '<div class="card" style="margin-bottom:12px;display:flex;justify-content:space-between;align-items:center;gap:10px">' +
        '<span><b style="display:block">' + T('نسخة احتياطية الآن', 'Back up now') + '</b>' +
        '<span class="row-sub">' + T('بينزّل ملف واحد فيه إعداداتك وأذكارك ووردك', 'Downloads one file with your settings, adhkar and portion') + '</span></span>' +
        '<button class="btn btn-sm btn-primary" data-ten="backup" style="flex:0 0 auto">' + T('نزّل', 'Download') + '</button></div>';
      return underHead(h, 'ten-slot-st', card);
    } catch (e) { return h; }
  }
  if (MIH.settingsHub) {
    var _hub = MIH.settingsHub;
    MIH.settingsHub = function () { return withBackup(_hub.apply(this, arguments)); };
  } else {
    var _settings = MIH.views.settings;
    MIH.views.settings = function () { return withBackup(_settings.apply(this, arguments)); };
  }

  /* a hadith for today, from the collections the screen already carries */
  var _hadith = MIH.views.hadith;
  MIH.views.hadith = function () {
    var h = _hadith.apply(this, arguments);
    try {
      var H = window.MIH_HADITH || {};
      var all = (H.nawawi || []).concat(H.qudsi || []);
      if (!all.length) return h;
      var d = new Date();
      var doy = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 86400000);
      var it = all[doy % all.length];
      var body = String(it.ar || '');
      var short = body.length > 220 ? body.slice(0, 220) + '…' : body;
      var card = '<div class="card" style="margin-bottom:12px">' +
        '<div class="rowflex" style="justify-content:space-between;align-items:baseline"><b>' + T('حديث اليوم', 'Hadith of the day') + '</b>' +
        '<span class="num" style="opacity:.65">' + num(it.n) + '</span></div>' +
        '<div style="margin-top:8px;line-height:1.95">' + esc(short) + '</div>' +
        '<div class="row-sub" style="margin-top:8px">' + T('من الأربعين النووية والأحاديث القدسية', 'From the Forty and the Qudsi hadiths') + '</div></div>';
      return underHead(h, 'ten-slot-hd', card);
    } catch (e) { return h; }
  };

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-ten]');
    if (!b) return;
    var a = b.getAttribute('data-ten');
    if (a === 'listen') {
      var n = parseInt(b.getAttribute('data-n'), 10) || 1;
      try { MIH.rdrBar.open(n); } catch (er) { try { MIH.toast(T('الصوت مش متاح دلوقتي', 'Audio is not available right now')); } catch (e2) { } }
    }
    if (a === 'backup') {
      try {
        var ok = MIH.backupExport();
        try { MIH.toast(ok ? T('اتنزّل ملف النسخة', 'The backup file downloaded') : T('تعذر تنزيل النسخة', 'Could not download the backup')); } catch (e3) { }
      } catch (er2) { }
    }
  });


  /* ---- the last few searches, as chips under the box ---- */
  function searches() {
    var a = MIH.state.tenSearches;
    return Array.isArray(a) ? a.filter(function (x) { return typeof x === 'string' && x; }) : [];
  }
  function remember(q) {
    q = String(q || '').trim();
    if (q.length < 2) return;
    var a = searches().filter(function (x) { return x !== q; });
    a.unshift(q);
    MIH.state.tenSearches = a.slice(0, 5);
    try { MIH.save(); } catch (e) { }
  }
  function searchInput() { return document.getElementById('mx-q') || document.getElementById('gs-q'); }
  document.addEventListener('input', function (e) {
    if (!e.target || (e.target.id !== 'gs-q' && e.target.id !== 'mx-q')) return;
    clearTimeout(window.__tenQ);
    var v = e.target.value;
    window.__tenQ = setTimeout(function () { if (String(v).trim().length >= 3) remember(v); }, 900);
  });
  document.addEventListener('keydown', function (e) {
    if (e.target && (e.target.id === 'gs-q' || e.target.id === 'mx-q') && e.key === 'Enter') remember(e.target.value);
  });
  function chipsHtml() {
    var a = searches();
    if (!a.length) return '';
    return '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">' +
      a.map(function (q) {
        return '<button data-ten="again" data-q="' + esc(q).replace(/"/g, '&quot;') + '" class="chip" style="padding:7px 12px;border-radius:99px;border:1px solid rgba(18,34,52,.14);background:transparent;color:inherit;font:inherit;font-size:.92em">' + esc(q) + '</button>';
      }).join('') + '</div>';
  }
  function withChips(h, anchor) {
    try {
      var c = chipsHtml();
      if (!c) return h;
      var at = h.indexOf(anchor);
      if (at < 0) return h;
      return h.slice(0, at) + c + h.slice(at);
    } catch (e) { return h; }
  }
  var _mx = MIH.views.mxSearch;
  if (_mx) MIH.views.mxSearch = function () { return withChips(_mx.apply(this, arguments), '<div id="mx-sres"'); };
  var _gs = MIH.views.gsearch;
  if (_gs) MIH.views.gsearch = function () { return withChips(_gs.apply(this, arguments), '<div id="gs-res"'); };

  /* ---- how long is left until the next prayer, on the prayer screen ---- */
  function pmin(v) {
    if (typeof v === 'number') return v < 24 ? Math.round(v * 60) : v;
    var p = String(v || '0:0').split(':');
    return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0);
  }
  function nextLeft() {
    try {
      var now = MIH.cityNow ? MIH.cityNow() : new Date();
      var t = MIH.times(now);
      if (!t) return null;
      var cur = (now.h || 0) * 60 + (now.mi || 0);
      var list = [
        ['الفجر', 'Fajr', t.fajr], ['الشروق', 'Sunrise', t.sunrise], ['الظهر', 'Dhuhr', t.dhuhr],
        ['العصر', 'Asr', t.asr], ['المغرب', 'Maghrib', t.maghrib], ['العشاء', 'Isha', t.isha]
      ].map(function (x) { return { ar: x[0], en: x[1], at: pmin(x[2]) }; }).filter(function (x) { return x.at > 0; });
      for (var i = 0; i < list.length; i++) { if (list[i].at > cur) return { name: T(list[i].ar, list[i].en), left: list[i].at - cur }; }
      if (list.length) return { name: T(list[0].ar, list[0].en), left: 1440 - cur + list[0].at };
    } catch (e) { }
    return null;
  }
  function leftText(m) {
    var hh = Math.floor(m / 60), mm = m % 60;
    if (hh <= 0) return num(mm) + ' ' + T('دقيقة', 'min');
    return num(hh) + ' ' + T('ساعة', 'h') + (mm ? ' و' + num(mm) + ' ' + T('دقيقة', 'min') : '');
  }
  var _prayer = MIH.views.prayer;
  MIH.views.prayer = function () {
    var h = _prayer.apply(this, arguments);
    try {
      var n = nextLeft();
      if (!n) return h;
      var card = '<div class="card" id="ten-left" style="margin-bottom:12px;display:flex;justify-content:space-between;align-items:baseline;gap:10px">' +
        '<b>' + T('باقي على', 'Time left until') + ' ' + esc(n.name) + '</b>' +
        '<span class="num" style="opacity:.85">' + leftText(n.left) + '</span></div>';
      var i = h.indexOf('>');
      if (i < 0) return h;
      return h.slice(0, i + 1) + card + h.slice(i + 1);
    } catch (e) { return h; }
  };
  setInterval(function () {
    try {
      var el = document.getElementById('ten-left');
      if (!el) return;
      var n = nextLeft(); if (!n) return;
      var sp = el.querySelector('.num');
      if (sp) sp.textContent = leftText(n.left);
    } catch (e) { }
  }, 30000);

  document.addEventListener('click', function (e) {
    var x = e.target.closest && e.target.closest('#ten-more-x');
    if (!x) return;
    var i2 = document.getElementById('ten-more-q');
    if (!i2) return;
    i2.value = '';
    i2.dispatchEvent(new Event('input', { bubbles: true }));
    i2.focus();
  });

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-ten="again"]');
    if (!b) return;
    var q = b.getAttribute('data-q') || '';
    var inp = document.getElementById('mx-q') || document.getElementById('gs-q');
    if (!inp) return;
    inp.value = q;
    inp.focus();
    try { inp.dispatchEvent(new Event('input', { bubbles: true })); } catch (er) { }
  });


  /* ---- the tasbih: how far today's dhikr has got, as a bar under the counter ---- */
  var _tasbih = MIH.views.tasbih;
  MIH.views.tasbih = function () {
    var h = _tasbih.apply(this, arguments);
    try {
      var tb = MIH.state.tasbih || {};
      var sel = tb.sel;
      if (!sel) return h;
      var n = 0;
      try { n = MIH.tasbihToday ? (MIH.tasbihToday(sel) || 0) : 0; } catch (e) { n = 0; }
      var target = 0;
      try {
        (MIH.tasbihChoices ? MIH.tasbihChoices() : []).forEach(function (c) { if (c && c.k === sel) target = parseInt(c.n, 10) || 0; });
      } catch (e) { target = 0; }
      if (!target) return h;
      var pct = Math.max(0, Math.min(100, Math.round(n / target * 100)));
      var block = '<div class="ten-ts" style="margin:10px 2px 2px">' +
        '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px">' +
        '<span class="row-sub">' + T('النهاردة', 'Today') + '</span>' +
        '<span class="row-sub num">' + num(n) + ' / ' + num(target) + '</span></div>' +
        '<div style="display:block;position:static;height:6px;border-radius:99px;background:rgba(128,128,128,.28);margin:8px 0 0;overflow:hidden">' +
        '<span style="display:block;height:6px;border-radius:99px;background:currentColor;opacity:.55;width:' + pct + '%;animation:mih-fill .9s cubic-bezier(.2,.7,.2,1) both"></span></div></div>';
      var at = h.indexOf('<div class="ts-tabs"');
      if (at < 0) return h;
      return h.slice(0, at) + block + h.slice(at);
    } catch (e) { return h; }
  };


  /* ---- find a screen: a filter over the rows the «المزيد» page already lists ---- */
  var _more = MIH.views.more;
  MIH.views.more = function () {
    var h = _more.apply(this, arguments);
    try {
      var box = '<div class="ten-keep" style="margin:0 0 12px">' +
        '<div class="row-sub" style="margin:0 2px 6px">' + T('دوّر على شاشة', 'Find a screen') + '</div>' +
        '<div style="display:flex;align-items:center;gap:8px;padding:0 12px;border:1px solid rgba(18,34,52,.22);border-radius:14px;background:var(--surface,#fff);box-shadow:inset 0 1px 2px rgba(0,0,0,.04)">' +
        '<svg width="16" height="16" aria-hidden="true" style="flex:0 0 auto;opacity:.5"><use href="#i-search"/></svg>' +
        '<input id="ten-more-q" type="search" autocomplete="off" placeholder="' + T('اسم الشاشة…', 'Screen name…') + '" aria-label="' + T('دوّر على شاشة', 'Find a screen') + '" style="flex:1;min-width:0;border:0;outline:0;background:transparent;padding:12px 0;font:inherit;color:inherit">' +
        '<button id="ten-more-x" type="button" aria-label="' + T('امسح الكتابة', 'Clear') + '" style="display:none;flex:0 0 auto;border:0;background:transparent;color:inherit;opacity:.55;font:inherit;padding:6px;line-height:1">\u2715</button>' +
        '</div>' +
        '<div id="ten-more-res" style="display:none"></div></div>';
      return underHead(h, 'ten-more-slot', box);
    } catch (e) { return h; }
  };
  document.addEventListener('input', function (e) {
    if (!e.target || e.target.id !== 'ten-more-q') return;
    try {
      var q = String(e.target.value || '').trim();
      var view = document.querySelector('.view');
      var res = document.getElementById('ten-more-res');
      if (!view || !res) return;
      var xb = document.getElementById('ten-more-x');
      if (xb) xb.style.display = q ? 'block' : 'none';
      if (!q) {
        view.classList.remove('ten-filtering');
        res.style.display = 'none'; res.innerHTML = '';
        return;
      }
      var seen = {}, out = [];
      [].slice.call(view.querySelectorAll('a[href^="#/"], [data-to]')).forEach(function (a) {
        var txt = (a.innerText || a.textContent || '').replace(/\s+/g, ' ').trim();
        var href = a.getAttribute('href') || a.getAttribute('data-to');
        if (!txt || !href || seen[href]) return;
        if (txt.indexOf(q) < 0) return;
        seen[href] = 1;
        out.push({ t: txt, h: href });
      });
      res.innerHTML = out.length
        ? out.slice(0, 20).map(function (r) {
          return '<a class="card" href="' + esc(r.h) + '" style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:8px;text-decoration:none;color:inherit"><span>' + esc(r.t) + '</span><span aria-hidden="true">›</span></a>';
        }).join('')
        : '<div class="card"><span class="row-sub">' + T('مفيش شاشة بالاسم ده', 'No screen by that name') + '</span></div>';
      res.style.display = 'block';
      view.classList.add('ten-filtering');
    } catch (er) { }
  });

  /* ---- 2. a set of adhkar that is finished today wears a tick ---- */
  function doneSets() {
    var out = [];
    try {
      if (MIH.state.azkarDay !== dayKey()) return out;
      var c = MIH.state.azkarCounts || {};
      Object.keys(c).forEach(function (k) {
        var arr = c[k];
        if (!arr || !arr.length) return;
        var all = true;
        for (var i = 0; i < arr.length; i++) { if ((parseInt(arr[i], 10) || 0) > 0) { all = false; break; } }
        if (!all) return;
        var cat = MIH.azkar && MIH.azkar[parseInt(k, 10)];
        var name = cat && (cat.n || cat.name || cat.t) ? (cat.n || cat.name || cat.t) : '';
        if (!name) return;
        out.push(name);
      });
    } catch (e) { }
    return out;
  }
  var _azkar = MIH.views.azkar;
  MIH.views.azkar = function () {
    var h = _azkar.apply(this, arguments);
    try {
      var names = doneSets();
      if (!names.length) return h;
      var strip = '<div class="card mih-done"><span class="mih-tick" aria-hidden="true">✓</span>' +
        '<span><b style="display:block">' + T('تم اليوم', 'Done today') + '</b>' +
        '<span class="row-sub">' + esc(names.join(' · ')) + '</span></span></div>';
      return underHead(h, 'ten-slot-az', strip);
    } catch (e) { return h; }
  };
})();
