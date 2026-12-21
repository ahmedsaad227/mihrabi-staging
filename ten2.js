/* ten2.js - second set of small additions, one home each.
   Nothing here touches the mushaf page, its colours, its fill or its frame. */
(function () {
  'use strict';
  var MIH = window.MIH;
  if (!MIH || !MIH.views) return;
  function T(ar, en) { return MIH.isAr() ? ar : en; }
  function esc(x) { return MIH.esc ? MIH.esc(x) : String(x); }
  function num(n) { try { return MIH.arNum ? MIH.arNum(n) : String(n); } catch (e) { return String(n); } }
  function store(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function keep(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function buzz(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { } }
  function dayKey() { try { return MIH.dayKey ? MIH.dayKey() : new Date().toISOString().slice(0, 10); } catch (e) { return ''; } }
  function view() { return document.querySelector('.view'); }
  function after(anchor, html) { if (!anchor || !anchor.parentNode) return null; anchor.insertAdjacentHTML('afterend', html); return anchor.nextElementSibling; }

  var CSS = '' +
    '.t2-card{margin-bottom:12px}' +
    '.t2-lbl{font-size:11px;color:var(--muted);white-space:nowrap;font-weight:600;line-height:1.2}' +
    '.t2-wrap{display:flex;flex-direction:column;align-items:center;gap:3px;flex:0 0 auto}' +
    '.t2-line{display:flex;justify-content:space-between;align-items:baseline;gap:10px}' +
    '.t2-bar{display:block!important;height:6px!important;min-height:6px;border-radius:99px;background:rgba(18,34,52,.14)!important;margin:10px 0 2px;overflow:hidden}' +
    '.t2-bar>i{display:block!important;height:6px!important;border-radius:99px;background:#244b69!important;animation:t2-fill .9s cubic-bezier(.2,.7,.2,1) both}' +
    '@keyframes t2-fill{from{width:0}}' +
    '.t2-star{position:absolute;inset-inline-end:10px;inset-block-start:10px;width:32px;height:32px;border-radius:50%;border:1px solid rgba(176,138,62,.5);background:rgba(255,255,255,.85);color:#b08a3e;font-size:16px;line-height:1;display:grid;place-items:center;cursor:pointer}' +
    '.nm-top .t2-star{position:static;margin-inline-start:auto;flex:0 0 auto;width:28px;height:28px;font-size:14px}' +
    '#hadith-nawawi .t2-star,#hadith-qudsi .t2-star{position:static;float:left;width:26px;height:26px;font-size:13px;margin-top:-2px}' +
    '.t2-star.on{background:#b08a3e;color:#fff;border-color:#b08a3e;animation:t2-pop .4s cubic-bezier(.2,1.5,.4,1)}' +
    '@keyframes t2-pop{0%{transform:scale(.5)}60%{transform:scale(1.25)}100%{transform:scale(1)}}' +
    '.t2-pop{animation:t2-pop .45s cubic-bezier(.2,1.5,.4,1)}' +
    '.nm-card{position:relative}' +
    '.t2-week{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin-top:10px}' +
    '.t2-week .c{display:grid;place-items:center;gap:3px;font-size:10px;color:var(--muted)}' +
    '.t2-week .d{width:100%;aspect-ratio:1;border-radius:7px;background:rgba(18,34,52,.10)}' +
    '.t2-week .d.on{background:#244b69;animation:t2-rise .5s cubic-bezier(.2,.7,.2,1) both}' +
    '@keyframes t2-rise{from{transform:scaleY(.2);opacity:.3}}' +
    '.t2-bars{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;align-items:end;height:74px;margin-top:10px}' +
    '.t2-bars .b{display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:4px;height:100%}' +
    '.t2-bars .b i{display:block;width:100%;border-radius:6px 6px 3px 3px;background:#244b69;animation:t2-grow .6s cubic-bezier(.2,.7,.2,1) both}' +
    '.t2-bars .b span{font-size:10px;color:var(--muted)}' +
    '@keyframes t2-grow{from{height:0!important}}' +
    '.t2-grid7{display:grid;grid-template-columns:auto repeat(5,1fr);gap:4px;align-items:center;margin-top:10px;font-size:10px}' +
    '.t2-grid7 b{font-size:10px;color:var(--muted);font-weight:600;text-align:center}' +
    '.t2-grid7 .dot{width:100%;aspect-ratio:1;border-radius:5px;background:rgba(18,34,52,.10)}' +
    '.t2-grid7 .dot.ontime{background:#b08a3e}' +
    '.t2-grid7 .dot.late{background:#d8b46a}' +
    '.t2-grid7 .dot.missed{background:#b4534b}' +
    '.t2-today{animation:t2-ring 1.6s ease-out 2;box-shadow:0 0 0 2px #b08a3e;outline:2px solid #b08a3e;outline-offset:1px}' +
    '@keyframes t2-ring{0%{box-shadow:0 0 0 0 rgba(176,138,62,.55)}100%{box-shadow:0 0 0 9px rgba(176,138,62,0)}}' +
    '.t2-amin{margin-inline-start:auto;border:1px solid rgba(176,138,62,.5);background:rgba(255,255,255,.9);color:#244b69;border-radius:99px;padding:5px 12px;font-size:12px;cursor:pointer}' +
    '.t2-amin.on{background:#b08a3e;color:#fff;border-color:#b08a3e;animation:t2-pop .4s cubic-bezier(.2,1.5,.4,1)}' +
    '.hj-dots span.on{animation:t2-pop .35s cubic-bezier(.2,1.5,.4,1)}' +
    '@media (prefers-reduced-motion:reduce){.t2-bar>i,.t2-star.on,.t2-week .d.on,.t2-bars .b i,.t2-today,.t2-amin.on,.hj-dots span.on{animation:none}}';

  try { var st = document.createElement('style'); st.id = 'mih-ten2-css'; st.textContent = CSS; (document.head || document.documentElement).appendChild(st); } catch (e) { }

  /* ---------- 1. قضاء الفوائت: how much of the debt is paid ---------- */
  var _qada = MIH.views.qada;
  MIH.views.qada = function () {
    var h = _qada.apply(this, arguments);
    setTimeout(function () {
      try {
        var v = view(); if (!v) return;
        var rows = v.querySelectorAll('.qada-row');
        if (!rows.length) return;
        var owed = 0, made = 0;
        for (var i = 0; i < rows.length; i++) {
          var m = rows[i].querySelector('[data-m]'), q = rows[i].querySelector('[data-q]');
          owed += parseInt((m && m.textContent) || '0', 10) || 0;
          made += parseInt((q && q.textContent) || '0', 10) || 0;
        }
        var total = Math.max(owed, made);
        var pct = total ? Math.min(100, Math.round(made / total * 100)) : 0;
        var head = v.querySelector('.section-head') || v.firstElementChild;
        var card = '<div class="card t2-card" id="t2-qada"><div class="t2-line"><b>' + esc(T('قضيت من الفوائت', 'Made up so far')) + '</b>' +
          '<span class="num">' + num(made) + ' / ' + num(total) + ' · ' + num(pct) + '٪</span></div>' +
          '<span class="t2-bar"><i style="width:' + pct + '%"></i></span>' +
          '<div class="row-sub" style="margin-top:6px">' + esc(total === 0 ? T('ما عليك فوائت مسجلة', 'No missed prayers on record') : (made >= total ? T('ما عليك فوائت مسجلة', 'No missed prayers left on record') : T('الباقي ' + num(Math.max(0, total - made)) + ' صلاة', num(Math.max(0, total - made)) + ' prayers left'))) + '</div></div>';
        var old = document.getElementById('t2-qada'); if (old) old.remove();
        after(head, card);
        for (var r = 0; r < rows.length; r++) {
          var madeG = rows[r].querySelector('.qada-made');
          if (madeG && !madeG.parentNode.classList.contains('t2-wrap')) {
            var wrap = document.createElement('div');
            wrap.className = 't2-wrap';
            madeG.parentNode.insertBefore(wrap, madeG);
            wrap.appendChild(madeG);
            wrap.insertAdjacentHTML('beforeend', '<span class="t2-lbl">' + esc(T('قضيت', 'Made up')) + '</span>');
          }
          var nameG = rows[r].querySelector('.qada-name');
          if (nameG && !nameG.querySelector('.t2-lbl')) nameG.insertAdjacentHTML('beforeend', '<span class="t2-lbl">' + esc(T('فائتة', 'Missed')) + '</span>');
        }
      } catch (e) { }
    }, 0);
    return h;
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-action^="qada-"]');
    if (b && document.getElementById('t2-qada')) setTimeout(function () { try { MIH.views.qada && 0; } catch (x) { } }, 0);
  });

  /* ---------- 2. أسماء الله الحسنى: which ones you have learned ---------- */
  var NKEY = 'mihrabi.names.saved.v1';
  var _names = MIH.views.names;
  MIH.views.names = function () {
    var h = _names.apply(this, arguments);
    setTimeout(function () {
      try {
        var v = view(); if (!v) return;
        var grid = document.getElementById('names-grid'); if (!grid) return;
        var saved = store(NKEY, []); if (!Array.isArray(saved)) saved = [];
        var cards = grid.querySelectorAll('.nm-card');
        for (var i = 0; i < cards.length; i++) {
          var c = cards[i]; if (c.querySelector('.t2-star')) continue;
          var n = i + 1, on = saved.indexOf(n) >= 0;
          var host = c.querySelector('.nm-top') || c;
          host.insertAdjacentHTML('beforeend', '<button class="t2-star' + (on ? ' on' : '') + '" data-t2="nm" data-n="' + n + '" aria-pressed="' + on + '" aria-label="' + esc(T('حفظتها', 'Learned')) + '">★</button>');
        }
        var old = document.getElementById('t2-nm'); if (old) old.remove();
        var pct = Math.round(saved.length / Math.max(1, cards.length) * 100);
        grid.insertAdjacentHTML('beforebegin', '<div class="card t2-card" id="t2-nm"><div class="t2-line"><b>' + esc(T('حفظت من الأسماء', 'Names learned')) + '</b>' +
          '<span class="num">' + num(saved.length) + ' / ' + num(cards.length) + '</span></div><span class="t2-bar"><i style="width:' + pct + '%"></i></span></div>');
      } catch (e) { }
    }, 0);
    return h;
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-t2="nm"]');
    if (!b) return;
    try { e.preventDefault(); e.stopPropagation(); } catch (x) { }
    var n = parseInt(b.getAttribute('data-n'), 10) || 0, saved = store(NKEY, []);
    if (!Array.isArray(saved)) saved = [];
    var i = saved.indexOf(n);
    if (i >= 0) saved.splice(i, 1); else { saved.push(n); buzz(10); }
    keep(NKEY, saved);
    b.classList.toggle('on', saved.indexOf(n) >= 0);
    b.setAttribute('aria-pressed', saved.indexOf(n) >= 0);
    var card = document.getElementById('t2-nm');
    var grid = document.getElementById('names-grid');
    if (card && grid) {
      var total = grid.querySelectorAll('.nm-card').length;
      var sp = card.querySelector('.t2-line span'), bar = card.querySelector('.t2-bar>i');
      if (sp) sp.textContent = num(saved.length) + ' / ' + num(total);
      if (bar) bar.style.width = Math.round(saved.length / Math.max(1, total) * 100) + '%';
    }
  });

  /* ---------- 3. القصص: pick up where you stopped ---------- */
  var SK2 = 'mihrabi.t2.story.v1';
  window.addEventListener('hashchange', function () {
    try {
      var m = /^#\/stories\/([A-Za-z0-9_-]+)/.exec(location.hash || '');
      if (m && m[1] !== 'admin' && m[1] !== 's') { keep(SK2, m[1]); }
    } catch (e) { }
  });
  var _stories = MIH.views.stories;
  MIH.views.stories = function (parts) {
    var h = _stories.apply(this, arguments);
    try {
      if (parts && parts[0]) return h;
      var id = store(SK2, '');
      if (!id || typeof id !== 'string') return h;
      var title = '';
      try {
        var all = (window.MIH_STORIES && window.MIH_STORIES.stories) || [];
        for (var i = 0; i < all.length; i++) {
          if (all[i].id === id) { title = (all[i].title && (all[i].title.ar || all[i].title.en)) || all[i].title || ''; break; }
        }
      } catch (e) { }
      var card = '<div class="card t2-card" id="t2-sto"><div class="t2-line"><b>' + esc(T('كمّل القراءة', 'Continue reading')) + '</b>' +
        '<a class="chip" href="#/stories/' + esc(id) + '">' + esc(T('كمّل', 'Continue')) + '</a></div>' +
        '<div class="row-sub" style="margin-top:6px">' + esc(title || T('آخر قصة وقفت عندها', 'The last story you had open')) + '</div></div>';
      setTimeout(function () {
        try {
          var v = view(); if (!v || document.getElementById('t2-sto')) return;
          var head = v.querySelector('.section-head') || v.firstElementChild;
          after(head, card);
        } catch (x) { }
      }, 0);
    } catch (e) { }
    return h;
  };

  /* ---------- 4. تقدمي: the last seven days ---------- */
  var DKEY = 'mihrabi.sections.v1';
  var _prog = MIH.views.progress;
  MIH.views.progress = function () {
    var h = _prog.apply(this, arguments);
    setTimeout(function () {
      try {
        var v = view(); if (!v) return;
        var s = store(DKEY, {}) || {};
        var done = s.done || {};
        var now = new Date();
        var vals = [], max = 1;
        for (var d = 6; d >= 0; d--) {
          var dt = new Date(now.getTime() - d * 86400000);
          var k = '' + dt.getFullYear() + ('0' + (dt.getMonth() + 1)).slice(-2) + ('0' + dt.getDate()).slice(-2);
          var row = done[k] || {}, n = 0;
          for (var p in row) if (row[p]) n++;
          vals.push({ k: k, n: n, wd: dt.getDay() }); if (n > max) max = n;
        }
        var wd = MIH.isAr() ? ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'] : ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
        var bars = vals.map(function (x) {
          var hh = Math.max(3, Math.round(x.n / max * 46));
          return '<div class="b"><i style="height:' + hh + 'px"></i><span>' + num(x.n) + '</span><em style="font-size:9px;color:var(--muted);font-style:normal">' + wd[x.wd] + '</em></div>';
        }).join('');
        var card = '<div class="card t2-card" id="t2-wk"><div class="t2-line"><b>' + esc(T('آخر ٧ أيام', 'The last 7 days')) + '</b>' +
          '<span class="row-sub num">' + esc(T('أعمال أنجزتها', 'deeds done')) + '</span></div><div class="t2-bars">' + bars + '</div></div>';
        var anchor = v.querySelector('.sc-stats') || v.querySelector('.section-head') || v.firstElementChild;
        var old = document.getElementById('t2-wk'); if (old) old.remove();
        after(anchor, card);
      } catch (e) { }
    }, 0);
    return h;
  };

  /* ---------- 5. متابعة الصلوات: the week at a glance ---------- */
  var PR5 = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  var _trk = MIH.views.tracker;
  MIH.views.tracker = function () {
    var h = _trk.apply(this, arguments);
    setTimeout(function () {
      try {
        var v = view(); if (!v || !MIH.prayerStateOf || !MIH.addDays) return;
        var today = dayKey(); if (!today) return;
        try { if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) return; } catch (e) { return; }
        var days = [], now0 = new Date(today + 'T12:00:00');
        for (var d = 6; d >= 0; d--) { var dt0 = new Date(now0.getTime() - d * 86400000); days.push(dt0.getFullYear() + '-' + ('0' + (dt0.getMonth() + 1)).slice(-2) + '-' + ('0' + dt0.getDate()).slice(-2)); }
        var names = MIH.isAr() ? ['ف', 'ظ', 'ع', 'م', 'ش'] : ['F', 'D', 'A', 'M', 'I'];
        var html = '<div class="t2-grid7"><span></span>' + names.map(function (n) { return '<b>' + n + '</b>'; }).join('');
        days.forEach(function (dk) {
          var dn = parseInt(String(dk).slice(8, 10), 10);
          html += '<b class="num">' + num(dn) + '</b>';
          PR5.forEach(function (p) {
            var s = '';
            try { s = MIH.prayerStateOf(dk, p) || ''; } catch (e) { }
            html += '<span class="dot ' + esc(s) + '"></span>';
          });
        });
        html += '</div>';
        var card = '<div class="card t2-card" id="t2-grid"><div class="t2-line"><b>' + esc(T('أسبوعك', 'Your week')) + '</b>' +
          '<span class="row-sub">' + esc(T('في وقتها · متأخرة · فائتة', 'on time · late · missed')) + '</span></div>' + html + '</div>';
        var anchor = v.querySelector('.section-head') || v.firstElementChild;
        var old = document.getElementById('t2-grid'); if (old) old.remove();
        after(anchor, card);
      } catch (e) { }
    }, 0);
    return h;
  };

  /* ---------- 6. التقويم: today stands out ---------- */
  var _cal = MIH.views.calendar;
  MIH.views.calendar = function () {
    var h = _cal.apply(this, arguments);
    setTimeout(function () {
      try {
        var v = view(); if (!v) return;
        var sp = v.querySelectorAll('span[style*="aspect-ratio"]');
        for (var i = 0; i < sp.length; i++) {
          if (/badge-gold/.test(sp[i].className)) { sp[i].classList.add('t2-today'); break; }
        }
      } catch (e) { }
    }, 0);
    return h;
  };

  /* ---------- 7. الحديث: keep the ones you want back ---------- */
  var HKEY = 'mihrabi.hadith.saved.v1';
  var _had = MIH.views.hadith;
  MIH.views.hadith = function () {
    var h = _had.apply(this, arguments);
    setTimeout(function () {
      try {
        var v = view(); if (!v) return;
        var blocks = v.querySelectorAll('#hadith-nawawi, #hadith-qudsi');
        if (!blocks.length) return;
        var saved = store(HKEY, []); if (!Array.isArray(saved)) saved = [];
        var n = 0;
        for (var b = 0; b < blocks.length; b++) {
          var bid = blocks[b].id;
          var items = blocks[b].querySelectorAll('.card');
          if (!items.length) items = blocks[b].children;
          for (var i = 0; i < items.length; i++) {
            var it = items[i]; if (!it || it.querySelector('.t2-star')) continue;
            var key = bid + '#' + i, on = saved.indexOf(key) >= 0;
            var btn = '<button class="t2-star' + (on ? ' on' : '') + '" data-t2="hd" data-k="' + esc(key) + '" aria-pressed="' + on + '" aria-label="' + esc(T('احفظ الحديث', 'Save this hadith')) + '">★</button>';
            var sm = it.querySelector('summary');
            if (sm) sm.insertAdjacentHTML('afterbegin', btn);
            else { if (!it.style.position) it.style.position = 'relative'; it.insertAdjacentHTML('afterbegin', btn); }
            n++;
          }
        }
        var head = v.querySelector('.section-head');
        if (head && !document.getElementById('t2-hd')) {
          head.insertAdjacentHTML('beforeend', '<span class="badge badge-gold num" id="t2-hd">★ ' + num(saved.length) + '</span>');
        }
      } catch (e) { }
    }, 0);
    return h;
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-t2="hd"]');
    if (!b) return;
    try { e.preventDefault(); e.stopPropagation(); } catch (x) { }
    var k = b.getAttribute('data-k'), saved = store(HKEY, []);
    if (!Array.isArray(saved)) saved = [];
    var i = saved.indexOf(k);
    if (i >= 0) saved.splice(i, 1); else { saved.push(k); buzz(10); }
    keep(HKEY, saved);
    b.classList.toggle('on', saved.indexOf(k) >= 0);
    b.setAttribute('aria-pressed', saved.indexOf(k) >= 0);
    var chip = document.getElementById('t2-hd'); if (chip) chip.textContent = '★ ' + num(saved.length);
  });

  /* ---------- 8. الأطفال: a star lands where the eye is ---------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-action="kid-star"]');
    if (!b) return;
    buzz(14);
    setTimeout(function () {
      try {
        var card = b.closest('.card'); if (!card) return;
        var badge = card.querySelector('.badge');
        if (badge) { badge.classList.remove('t2-pop'); void badge.offsetWidth; badge.classList.add('t2-pop'); }
      } catch (x) { }
    }, 40);
  });

  /* ---------- 9. الأدعية: آمين, counted on your device ---------- */
  var AKEY = 'mihrabi.amin.v1';
  var _dua = MIH.views.dua;
  MIH.views.dua = function () {
    var h = _dua.apply(this, arguments);
    setTimeout(function () {
      try {
        var v = view(); if (!v) return;
        var items = v.querySelectorAll('.dua-item');
        if (!items.length) items = v.querySelectorAll('.view .card, .card');
        if (!items.length) return;
        var st = store(AKEY, {}) || {}, day = dayKey(), mine = st[day] || {};
        var added = 0;
        for (var i = 0; i < items.length; i++) {
          var it = items[i];
          if (!it || it.querySelector('.t2-amin') || it.classList.contains('t2-card')) continue;
          var on = !!mine[i];
          if (!it.style.position) it.style.position = 'relative';
          it.insertAdjacentHTML('beforeend', '<div style="display:flex;justify-content:flex-end;margin-top:8px"><button class="t2-amin' + (on ? ' on' : '') + '" data-t2="am" data-i="' + i + '" aria-pressed="' + on + '">' + esc(T('آمين', 'Amen')) + (on ? ' ✓' : '') + '</button></div>');
          added++;
        }
        if (!added) return;
        var head = v.querySelector('.section-head');
        if (head && !document.getElementById('t2-am')) {
          head.insertAdjacentHTML('beforeend', '<span class="badge badge-gold num" id="t2-am">' + num(Object.keys(mine).length) + '</span>');
        }
      } catch (e) { }
    }, 0);
    return h;
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-t2="am"]');
    if (!b) return;
    try { e.preventDefault(); e.stopPropagation(); } catch (x) { }
    var i = b.getAttribute('data-i'), st = store(AKEY, {}) || {}, day = dayKey();
    st[day] = st[day] || {};
    if (st[day][i]) delete st[day][i]; else { st[day][i] = 1; buzz(10); }
    keep(AKEY, st);
    var on = !!st[day][i];
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on);
    b.textContent = (T('آمين', 'Amen')) + (on ? ' ✓' : '');
    var chip = document.getElementById('t2-am'); if (chip) chip.textContent = num(Object.keys(st[day]).length);
  });

  /* ---------- 10. عداد الطواف والسعي: it answers in the hand ---------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-hj="tap"], [data-hj="undo"]');
    if (!b) return;
    buzz(12);
    setTimeout(function () {
      try {
        var dots = document.querySelectorAll('.hj-dots span.on');
        if (dots.length) { var d = dots[dots.length - 1]; d.classList.remove('t2-pop'); void d.offsetWidth; d.classList.add('t2-pop'); }
      } catch (x) { }
    }, 40);
  });
})();
