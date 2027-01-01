/* MIHRABI - six small pieces of polish that never touch the mushaf page:
   1. nothing hides under the bottom bar (content clears it on every screen)
   2. a back-to-top button on long screens, after a real scroll
   3. a thin progress bar on every azkar card
   4. a «تم اليوم» tick on an azkar card that is finished
   5. the build the reader is actually running, at the foot of «المزيد»
   6. double-tap zoom off on the app shell (a stray second tap no longer zooms)
   11. one back-to-top button only (the older one is retired)
   12. the account chip in the header fits its icon and word instead of spilling off the edge */
(function () {
  'use strict';
  if (window.__mih35) return; window.__mih35 = 1;
  var AR = function () { try { return MIH.isAr ? MIH.isAr() : true; } catch (e) { return true; } };
  var doc = document;

  var css = doc.createElement('style');
  css.id = 'mih35-css';
  css.textContent = [
    /* 1. the bottom bar never sits on the last row of a screen */
    'body{padding-bottom:calc(var(--mih35-nav,64px) + env(safe-area-inset-bottom,0px))}',
    /* 2. back to top */
    '#mih35-top{position:fixed;inset-inline-start:14px;bottom:calc(var(--mih35-nav,64px) + 18px + env(safe-area-inset-bottom,0px));z-index:40;width:44px;height:44px;border-radius:50%;border:1px solid #d9b45b66;background:rgba(18,34,52,.92);color:#f4efe2;font-size:18px;line-height:1;display:none;place-items:center;box-shadow:0 6px 18px rgba(0,0,0,.28)}',
    '#mih35-top.on{display:grid}',
    /* 3. azkar progress */
    '.azkar-card{position:relative;overflow:hidden}',
    '.mih35-bar{position:absolute;left:0;right:0;bottom:0;height:3px;background:#ffffff1f}',
    '.mih35-bar i{display:block;height:100%;background:#d9b45b;width:0;transition:width .25s ease}',
    '.mih35-done{position:absolute;inset-inline-end:8px;top:8px;font-size:10.5px;font-weight:700;color:#12241E;background:#d9b45b;border-radius:999px;padding:2px 8px;line-height:1.4}',
    '.azkar-card.mih35-fin{padding-top:36px}',
    '.azkar-card.mih35-copied{outline:2px solid #d9b45b;outline-offset:-2px}',
    /* 5. build line */
    '#mih35-build{margin:18px 6px 6px;text-align:center;font-size:11.5px;color:#cdbf9d;opacity:.85}',
    /* 6. no double-tap zoom, no accidental pinch on the shell */
    'html{touch-action:manipulation}',
    /* 11. one back-to-top only: the old one from improve22 is retired */
    '#mih-top{display:none !important}',
    /* 12. the account chip holds an icon and a word, so it sizes to them instead of
       squeezing both into a 35px icon box (the word was spilling off the screen edge) */
    'html:root:root .topbar .icon-btn.acc-chip{width:auto !important;min-width:0 !important;max-width:none !important;flex:0 0 auto !important;padding:0 9px !important;gap:6px !important;overflow:hidden;white-space:nowrap}',
    'html:root:root .topbar .icon-btn.acc-chip>svg{width:20px !important;height:20px !important;min-width:20px !important;min-height:20px !important;flex:0 0 auto !important}',
    'html:root:root .topbar .icon-btn.acc-chip>.acc-nm{min-width:0 !important;min-height:0 !important;white-space:nowrap}',
    '@media (max-width:400px){html body .topbar{gap:4px !important;padding-left:12px !important;padding-right:12px !important}}'
  ].join('\n');
  doc.head.appendChild(css);

  function navH() {
    var n = doc.querySelector('.nav');
    var h = n ? Math.round(n.getBoundingClientRect().height) : 64;
    if (h > 20) doc.documentElement.style.setProperty('--mih35-nav', h + 'px');
  }

  /* 2. back to top */
  var top = doc.createElement('button');
  top.id = 'mih35-top';
  top.type = 'button';
  top.setAttribute('aria-label', AR() ? 'ارجع لأول الصفحة' : 'Back to top');
  top.textContent = '\u2191';
  top.addEventListener('click', function () {
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
    var app = doc.getElementById('app');
    if (app && app.scrollTop) app.scrollTop = 0;
  });
  doc.body.appendChild(top);

  function scrollBox() {
    var app = doc.getElementById('app');
    if (app && app.scrollHeight > app.clientHeight + 40) return app;
    return null;
  }
  function onScroll() {
    var h = location.hash || '';
    if (h.indexOf('mushaf') >= 0 || h.indexOf('#/quran') === 0) { top.classList.remove('on'); return; }
    var box = scrollBox();
    var y = box ? box.scrollTop : (window.scrollY || 0);
    if (y > 600) top.classList.add('on'); else top.classList.remove('on');
  }

  /* 3 + 4. azkar progress */
  function azkar() {
    var cards = doc.querySelectorAll('.azkar-card');
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      var m = /(\d+)\s*\/\s*(\d+)/.exec(c.textContent || '');
      if (!m) continue;
      var done = +m[1], total = +m[2];
      var bar = c.querySelector('.mih35-bar');
      if (!bar) {
        bar = doc.createElement('span');
        bar.className = 'mih35-bar';
        bar.appendChild(doc.createElement('i'));
        c.appendChild(bar);
      }
      var fill = bar.firstChild;
      var pct = total ? Math.max(0, Math.min(100, Math.round(done / total * 100))) : 0;
      if (fill.style.width !== pct + '%') fill.style.width = pct + '%';
      var tick = c.querySelector('.mih35-done');
      var finished = total > 0 && done >= total;
      if (finished && !tick) {
        tick = doc.createElement('span');
        tick.className = 'mih35-done';
        tick.textContent = AR() ? 'تم اليوم' : 'Done today';
        c.appendChild(tick);
        c.classList.add('mih35-fin');
      } else if (!finished && tick) {
        tick.parentNode.removeChild(tick);
        c.classList.remove('mih35-fin');
      }
    }
  }


  /* 5. a short haptic tick when the bottom bar is tapped: the bar answers the finger */
  try {
    doc.addEventListener('pointerdown', function (e) {
      var n = e.target && e.target.closest ? e.target.closest('.nav .nav-btn') : null;
      if (!n) return;
      try { if (navigator.vibrate) navigator.vibrate(8); } catch (x) { }
    }, true);
  } catch (e) { }


  /* 7. press and hold an azkar card: its text goes to the clipboard */
  try {
    var holdTimer = null;
    doc.addEventListener('pointerdown', function (e) {
      var c = e.target && e.target.closest ? e.target.closest('.azkar-card') : null;
      if (!c) return;
      holdTimer = setTimeout(function () {
        var txt = (c.querySelector('b') ? c.querySelector('b').textContent : '') + ' — ' + (c.textContent || '').trim();
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt);
        } catch (x) { }
        try { if (MIH.toast) MIH.toast(AR() ? 'اتنسخ اسم الذكر' : 'Copied'); } catch (x2) { }
        c.classList.add('mih35-copied');
        setTimeout(function () { c.classList.remove('mih35-copied'); }, 600);
      }, 550);
    }, true);
    doc.addEventListener('pointerup', function () { if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; } }, true);
    doc.addEventListener('pointercancel', function () { if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; } }, true);
  } catch (e) { }

  /* 8. respect the phone's "reduce motion": no slide, no pulse, just the state */
  try {
    var rm = doc.createElement('style');
    rm.id = 'mih35-motion';
    rm.textContent = '@media (prefers-reduced-motion: reduce){*,*::before,*::after{animation-duration:.001ms !important;animation-iteration-count:1 !important;transition-duration:.001ms !important;scroll-behavior:auto !important}}';
    doc.head.appendChild(rm);
  } catch (e) { }

  /* 9. every header icon is a finger-sized target (44x44), not a 30px chip */
  try {
    var big = doc.createElement('style');
    big.id = 'mih35-targets';
    big.textContent = 'html body .icon-btn,html body .icon-btn>*{min-width:44px !important;min-height:44px !important}html body .icon-btn{display:inline-flex !important;align-items:center !important;justify-content:center !important;padding:0 4px !important}';
    doc.head.appendChild(big);
  } catch (e) { }

  /* 9b. the bottom bar's own buttons are a full finger tall */
  try {
    var navbig = doc.createElement('style');
    navbig.id = 'mih35-navbig';
    navbig.textContent = 'html body .nav .nav-btn{min-height:56px !important}';
    doc.head.appendChild(navbig);
  } catch (e) { }

  /* 10b. a visible focus ring for keyboard and switch-control readers */
  try {
    var foc = doc.createElement('style');
    foc.id = 'mih35-focus';
    foc.textContent = 'html body :focus-visible{outline:2px solid #d9b45b !important;outline-offset:2px !important}';
    doc.head.appendChild(foc);
  } catch (e) { }

  /* 10. azkar and long text can be selected and copied, like any other text */
  try {
    var sel = doc.createElement('style');
    sel.id = 'mih35-select';
    sel.textContent = '.azkar-card,.zk-body,.dhikr-text,.tafsir-text{-webkit-user-select:text;user-select:text}';
    doc.head.appendChild(sel);
  } catch (e) { }

  function tick() {
    navH();
    try { azkar(); } catch (e) { }
    onScroll();
  }

  var pending = 0;
  function schedule() {
    if (pending) return;
    pending = requestAnimationFrame(function () { pending = 0; tick(); });
  }
  doc.addEventListener('DOMContentLoaded', tick);
  window.addEventListener('load', tick);
  window.addEventListener('resize', schedule);
  window.addEventListener('scroll', schedule, true);
  window.addEventListener('hashchange', function () { setTimeout(tick, 60); setTimeout(tick, 400); });
  try { new MutationObserver(schedule).observe(doc.body, { childList: true, subtree: true }); } catch (e) { }
  setInterval(tick, 1200);
  tick();
})();


/* ================= إضافات الرئيسية والصلاة والأذكار والحديث =================
   كلها على الشاشات اللي بيفتحها كل يوم: الرئيسية، الصلاة، الأذكار، الحديث.
   مفيش نص ديني جديد هنا: الأرقام من بيانات التطبيق، والنصوص كما هي. */
(function () {
  var MIH = window.MIH; if (!MIH) return;
  var AR = '٠١٢٣٤٥٦٧٨٩';
  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function esc(x) { return MIH.esc(x); }
  function KEY() { return 'mih.x1'; }
  function S() {
    var s; try { s = JSON.parse(localStorage.getItem(KEY()) || '{}'); } catch (e) { s = {}; }
    s.goal = s.goal || 5; s.days = s.days || {}; s.favHad = s.favHad || []; s.all = s.all || []; s.azLast = s.azLast || null;
    return s;
  }
  function put(s) { try { localStorage.setItem(KEY(), JSON.stringify(s)); } catch (e) { } }
  function tk() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function day(s) { var k = tk(); s.days[k] = s.days[k] || { pages: [], tasbih: 0 }; return s.days[k]; }
  function bar(pct, col) {
    return '<div style="height:8px;border-radius:99px;background:rgba(127,127,127,.22);overflow:hidden;margin:10px 0 2px">' +
      '<div style="height:100%;width:' + pct + '%;background:' + (col || '#B08D4F') + ';border-radius:99px;transition:width .3s"></div></div>';
  }
  function card(inner) { return '<div class="card" style="margin:10px 0;padding:14px">' + inner + '</div>'; }
  function head(title, extra) {
    return '<div class="section-head" style="margin:14px 0 6px"><h2 class="h2">' + esc(title) + '</h2>' + (extra || '') + '</div>';
  }

  /* ---------- ٢) وردك النهاردة: صفحات اليوم وهدف ---------- */
  MIH.xPageCard = function () {
    var s = S(), d = day(s), n = d.pages.length, g = s.goal, pct = Math.min(100, Math.round(n / g * 100));
    return head(MIH.isAr() ? 'وردك النهاردة' : 'Today\u2019s reading',
      '<button class="btn btn-sm btn-ghost" data-x="goal">' + esc(MIH.isAr() ? 'غيّر الهدف' : 'Change goal') + '</button>') +
      card('<div class="rowflex" style="justify-content:space-between;align-items:baseline">' +
        '<b style="font-size:15px">' + esc(MIH.isAr() ? (ar(n) + ' من ' + ar(g) + ' صفحات') : (n + ' of ' + g + ' pages')) + '</b>' +
        '<span class="row-sub">' + esc(n >= g ? (MIH.isAr() ? 'تم ورد النهاردة' : 'Done for today') : (MIH.isAr() ? 'كمّل وردك' : 'Keep going')) + '</span></div>' +
        bar(pct) +
        '<button class="btn btn-sm" data-action="nav" data-to="#/mushaf-img" style="margin-top:10px">' + esc(MIH.isAr() ? 'افتح المصحف' : 'Open the mushaf') + '</button>');
  };

  /* ---------- ٣) مؤشر الختمة ---------- */
  MIH.xKhatmaCard = function () {
    var s = S(), n = s.all.length, pct = Math.min(100, Math.round(n / 604 * 100));
    if (!n) return '';
    return card('<div class="rowflex" style="justify-content:space-between;align-items:baseline">' +
      '<b style="font-size:15px">' + esc(MIH.isAr() ? 'ختمتك' : 'Your khatma') + '</b>' +
      '<span class="row-sub">' + esc(MIH.isAr() ? (ar(n) + ' من ٦٠٤ صفحة · ' + ar(pct) + '٪') : (n + ' of 604 pages · ' + pct + '%')) + '</span></div>' + bar(pct, '#1F7A4C') +
      '<button class="btn btn-sm btn-ghost" data-x="sharekhatma" style="margin-top:10px">' + esc(MIH.isAr() ? 'شارك تقدّمك' : 'Share progress') + '</button>');
  };

  /* ---------- ٤) بطاقة الجمعة ---------- */
  MIH.xFridayCard = function () {
    if (new Date().getDay() !== 5) return '';
    var pg = 0; try { pg = MIH.pageForAyah ? MIH.pageForAyah(18, 1) : 0; } catch (e) { }
    return card('<div class="rowflex" style="justify-content:space-between;align-items:center;gap:10px">' +
      '<div><b style="font-size:15px">' + esc(MIH.isAr() ? 'الجمعة · سورة الكهف' : 'Friday · Surat al-Kahf') + '</b>' +
      '<div class="row-sub" style="margin-top:4px">' + esc(MIH.isAr() ? 'من سنن الجمعة قراءتها' : 'Read on Friday') + '</div></div>' +
      '<button class="btn btn-sm" data-action="nav" data-to="#/mushaf-img" data-x-go="' + pg + '">' + esc(MIH.isAr() ? 'افتح' : 'Open') + '</button></div>');
  };

  /* ---------- ٥) سبّح: نفس عدّاد قسم السبحة، مش عدّاد تاني ---------- */
  function tbTotal() {
    try {
      var ch = MIH.tasbihChoices() || [], n = 0;
      ch.forEach(function (c) { n += MIH.tasbihToday(c.k) || 0; });
      return n;
    } catch (e) { return 0; }
  }
  MIH.xTasbihCard = function () {
    var n = tbTotal();
    return card('<div class="rowflex" style="justify-content:space-between;align-items:center;gap:10px">' +
      '<div><b style="font-size:15px">' + esc(MIH.isAr() ? 'سبّح' : 'Dhikr counter') + '</b>' +
      '<div class="row-sub" style="margin-top:4px" data-x-tb>' + esc(MIH.isAr() ? ('النهاردة ' + ar(n) + ' · نفس عدّاد السبحة') : ('Today ' + n + ' \u00b7 same count as the tasbih section')) + '</div></div>' +
      '<button class="btn" data-x="tasbih" style="min-width:96px;font-size:17px;padding:12px 18px">' + esc(MIH.isAr() ? 'سبّح' : 'Count') + '</button>' +
      '</div><a href="#/tasbih" class="row-sub" style="display:inline-block;margin-top:8px;text-decoration:none;color:inherit">' + esc(MIH.isAr() ? 'افتح السبحة ‹' : 'Open tasbih \u2039') + '</a>');
  };

  /* ---------- ٦) آخر ما فتحت: آخر خمس صفحات ---------- */
  MIH.xRecentCard = function () {
    var s = S(), all = s.all.slice(-5).reverse();
    if (all.length < 2) return '';
    var btns = all.map(function (n) {
      return '<button class="btn btn-sm" data-action="nav" data-to="#/mushaf-img" data-x-go="' + n + '" style="min-width:52px">' + esc(ar(n)) + '</button>';
    }).join('');
    return card('<b style="font-size:15px">' + esc(MIH.isAr() ? 'آخر ما فتحت' : 'Recently opened') + '</b>' +
      '<div class="rowflex" style="gap:8px;flex-wrap:wrap;margin-top:10px">' + btns + '</div>');
  };

  /* ---------- التالي في ختمتك: أول صفحة لسه ما فتحتهاش ---------- */
  MIH.xNextCard = function () {
    var s = S(); if (!s.all.length) return '';
    var have = {}; s.all.forEach(function (n) { have[n] = 1; });
    var nx = 0;
    for (var i = 1; i <= 604; i++) if (!have[i]) { nx = i; break; }
    if (!nx) return '';
    return card('<div class="rowflex" style="justify-content:space-between;align-items:center;gap:10px">' +
      '<div><b style="font-size:15px">' + esc(MIH.isAr() ? 'التالي في ختمتك' : 'Next in your khatma') + '</b>' +
      '<div class="row-sub" style="margin-top:4px">' + esc(MIH.isAr() ? ('صفحة ' + ar(nx)) : ('Page ' + nx)) + '</div></div>' +
      '<button class="btn btn-sm" data-action="nav" data-to="#/mushaf-img" data-x-go="' + nx + '">' + esc(MIH.isAr() ? 'افتح' : 'Open') + '</button></div>');
  };

  /* ---------- حالة الحفظ: كم سورة محفوظة ---------- */
  MIH.xHifzCard = function () {
    var s; try { s = JSON.parse(localStorage.getItem('mihrabi.hifz.v1') || '{}'); } catch (e) { s = {}; }
    var done = (s.done || []).length; if (!done) return '';
    var pct = Math.round(done / 114 * 100);
    return card('<div class="rowflex" style="justify-content:space-between;align-items:baseline">' +
      '<b style="font-size:15px">' + esc(MIH.isAr() ? 'حالة الحفظ' : 'Memorisation') + '</b>' +
      '<span class="row-sub">' + esc(MIH.isAr() ? (ar(done) + ' من ١١٤ سورة') : (done + ' of 114 surahs')) + '</span></div>' + bar(pct, '#2D5877') +
      '<a href="#/hifz" class="row-sub" style="display:inline-block;margin-top:8px;text-decoration:none;color:inherit">' + esc(MIH.isAr() ? 'افتح الحفظ ‹' : 'Open hifz ‹') + '</a>');
  };

  MIH.homeExtras = function () {
    try { return MIH.xKhatmaCard() + MIH.xNextCard() + MIH.xRecentCard() + MIH.xHifzCard() + MIH.xFridayCard() + MIH.xTasbihCard(); } catch (e) { return ''; }
  };

  /* ---------- ٦+٧) الصلاة: مواقيت الأسبوع والمشاركة ---------- */
  MIH.prayerExtras = function () {
    try {
      var now = MIH.cityNow(), rows = '', names = [['fajr', 'الفجر'], ['sunrise', 'الشروق'], ['dhuhr', 'الظهر'], ['asr', 'العصر'], ['maghrib', 'المغرب'], ['isha', 'العشاء']];
      var DAYN = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
      var txt = [];
      for (var i = 0; i < 7; i++) {
        var dt = new Date(Date.UTC(now.y, now.m - 1, now.d + i, 12));
        var parts = { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
        var t = MIH.times(parts);
        rows += '<tr' + (i === 0 ? ' style="font-weight:700"' : '') + '><td style="padding:6px 4px;white-space:nowrap">' +
          esc(i === 0 ? 'النهاردة' : DAYN[dt.getUTCDay()]) + '</td>' +
          names.map(function (x) { return '<td style="padding:6px 4px;white-space:nowrap">' + esc(MIH.fmt(t[x[0]])) + '</td>'; }).join('') + '</tr>';
        if (i === 0) txt.push(names.map(function (x) { return x[1] + ' ' + MIH.fmtWord(t[x[0]]); }).join(' · '));
      }
      return head(MIH.isAr() ? 'مواقيت الأسبوع' : 'This week',
        '<button class="btn btn-sm btn-ghost" data-x="shareprayer">' + esc(MIH.isAr() ? 'شارك مواقيت النهاردة' : 'Share today') + '</button>') +
        '<div class="card" style="padding:10px;overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:12.5px">' +
        '<tr><th></th>' + names.map(function (x) { return '<th style="padding:6px 4px;font-weight:600;opacity:.7;white-space:nowrap">' + esc(x[1]) + '</th>'; }).join('') + '</tr>' +
        rows + '</table></div>' +
        '<div data-x-sharetext="' + esc((MIH.state.city && MIH.state.city.ar ? MIH.state.city.ar + ' · ' : '') + txt[0]) + '"></div>';
    } catch (e) { return ''; }
  };

  /* مواقيت الأسبوع اتشالت: فيه تاب «الأسبوع» في شاشة الصلاة أصلاً، فما نكررش.
     المشاركة بتظهر في كارت الصلاة على الرئيسية عن طريق MIH.xShareTimes */
  MIH.xShareTimes = function () {
    try {
      var now = MIH.cityNow(), t = MIH.times(now), nm = [['fajr', 'الفجر'], ['dhuhr', 'الظهر'], ['asr', 'العصر'], ['maghrib', 'المغرب'], ['isha', 'العشاء']];
      var city = (MIH.state.city && MIH.state.city.ar) || '';
      return city + ' · ' + nm.map(function (x) { return x[1] + ' ' + MIH.fmtWord(t[x[0]]); }).join(' · ');
    } catch (e) { return ''; }
  };

  /* ---------- ٨) الأذكار: أكمل من حيث وقفت ---------- */
  /* أكتر من ملف بيستبدل شاشة الأذكار بعدنا، فأي لف على الدالة بيضيع. الحل إننا نحط
     الصف في الشاشة نفسها بعد الرسم (نفس أسلوب شاشة الانتظار): مراقب على #app. */
  var azOnePrev = MIH.views.azkarOne;
  if (azOnePrev) MIH.views.azkarOne = function (parts) {
    var out = azOnePrev.apply(this, arguments);
    try {
      var i = parseInt(parts, 10) || 0, list = MIH.azkar || window.MIH_AZKAR || [], it = list[i];
      var s = S(); s.azLast = { i: i, t: (it && (it.t || it.title || it.name)) || '' }; put(s);
    } catch (e) { }
    return out;
  };
  function azkarResume() {
    try {
      if ((location.hash || '').indexOf('#/azkar') !== 0) return;
      if (/#\/azkar\/.+/.test(location.hash)) return;
      var v = document.querySelector('#app .view'); if (!v || v.querySelector('[data-x-resume]')) return;
      var s = S(), last = s.azLast; if (!last || !last.i) return;
      var a = document.createElement('a');
      a.className = 'card'; a.href = '#/azkar/' + last.i; a.setAttribute('data-x-resume', '1');
      a.style.cssText = 'display:flex;justify-content:space-between;align-items:center;text-decoration:none;color:inherit;margin:10px 0;padding:12px';
      a.innerHTML = '<span><b style="font-size:14.5px">' + esc(MIH.isAr() ? 'أكمل من حيث وقفت' : 'Continue where you stopped') + '</b>' +
        (last.t ? '<span class="row-sub" style="display:block;margin-top:3px">' + esc(last.t) + '</span>' : '') + '</span><span class="row-chev">\u2039</span>';
      v.insertBefore(a, v.firstChild.nextSibling || v.firstChild);
    } catch (e) { }
  }
  try {
    var appEl2 = document.getElementById('app');
    if (appEl2 && window.MutationObserver) new MutationObserver(function () { azkarResume(); }).observe(appEl2, { childList: true });
  } catch (e) { }
  setTimeout(azkarResume, 600); setTimeout(azkarResume, 2000);

  /* ---------- ٩+١٠) الحديث: مفضلة ونسخ ---------- */
  var hadPrev = MIH.views.hadith;
  MIH.views.hadith = function () {
    var html = hadPrev.apply(this, arguments), s = S(), list = ((window.MIH_HADITH || {}).nawawi) || [];
    if (!s.favHad.length) return html;
    var rows = s.favHad.map(function (n) { return list.filter(function (h) { return h.n === n; })[0]; }).filter(Boolean).map(function (h) {
      var t = String(h.ar || '').replace(/\s+/g, ' ').trim();
      return '<div class="card" style="margin:8px 0;padding:12px"><div class="row-sub">' + esc('الحديث ' + ar(h.n)) + '</div>' +
        '<p style="margin:6px 0 0;font-size:14.5px;line-height:1.9">' + esc(t.length > 160 ? t.slice(0, 160) + '…' : t) + '</p></div>';
    }).join('');
    var blk = head(MIH.isAr() ? 'المفضلة' : 'Saved') + rows;
    return html.replace('<div class="view">', '<div class="view">' + blk);
  };

  /* ---------- الأحداث ---------- */
  document.addEventListener('click', function (e) {
    var go = e.target && e.target.closest ? e.target.closest('[data-x-go]') : null;
    if (go) {
      var gp = parseInt(go.getAttribute('data-x-go'), 10);
      if (gp >= 1 && gp <= 604) setTimeout(function () { try { MIH.mushafImgGo(gp); } catch (e0) { } }, 500);
    }
    var el = e.target && e.target.closest ? e.target.closest('[data-x]') : null;
    if (!el) return;
    var a = el.getAttribute('data-x'), s = S();
    if (a === 'tasbih') {
      try {
        var sel = (MIH.state.tasbih && MIH.state.tasbih.sel) || (MIH.tasbihChoices()[0] || {}).k;
        if (sel) MIH.tasbihAdd(sel, 1);
      } catch (e2) { }
      var sub = document.querySelector('[data-x-tb]');
      if (sub) sub.textContent = MIH.isAr() ? ('النهاردة ' + ar(tbTotal()) + ' · نفس عدّاد السبحة') : ('Today ' + tbTotal() + ' \u00b7 same count as the tasbih section');
      if (navigator.vibrate) { try { navigator.vibrate(8); } catch (e3) { } }
      return;
    }
    if (a === 'sharekhatma') {
      var n2 = S().all.length, txtk = MIH.isAr() ? ('قرأت ' + ar(n2) + ' من ٦٠٤ صفحة في مِحرابي') : ('I have read ' + n2 + ' of 604 pages in MIHRABI');
      if (navigator.share) navigator.share({ text: txtk }).catch(function () { });
      else if (navigator.clipboard) navigator.clipboard.writeText(txtk).then(function () { try { MIH.toast && MIH.toast('اتنسخ التقدم'); } catch (e4) { } });
      return;
    }
    if (a === 'goal') {
      var v = prompt(MIH.isAr() ? 'كم صفحة في اليوم؟' : 'Pages per day?', String(s.goal || 5));
      var n = parseInt(v, 10); if (n >= 1 && n <= 60) { s.goal = n; put(s); MIH.render(); }
      return;
    }
    if (a === 'shareprayer') {
      var box = document.querySelector('[data-x-sharetext]');
      var txt = box ? box.getAttribute('data-x-sharetext') : '';
      if (!txt) return;
      if (navigator.share) { navigator.share({ text: txt }).catch(function () { }); }
      else if (navigator.clipboard) { navigator.clipboard.writeText(txt).then(function () { try { MIH.toast && MIH.toast('اتنسخت المواقيت'); } catch (e3) { } }); }
      return;
    }
    if (a === 'favhad') {
      var hn = parseInt(el.getAttribute('data-n'), 10), k = s.favHad.indexOf(hn);
      if (k > -1) s.favHad.splice(k, 1); else s.favHad.push(hn);
      put(s); el.textContent = s.favHad.indexOf(hn) > -1 ? '★' : '☆';
      return;
    }
    if (a === 'copyhad') {
      var txt2 = el.getAttribute('data-t') || '';
      if (navigator.clipboard) navigator.clipboard.writeText(txt2).then(function () { try { MIH.toast && MIH.toast('اتنسخ الحديث'); } catch (e4) { } });
      return;
    }
  });

  /* تسجيل الصفحات المفتوحة (ورد اليوم ومؤشر الختمة) */
  var goPrev = MIH.mushafImgGo;
  if (goPrev) MIH.mushafImgGo = function (p) {
    try {
      var n = parseInt(p, 10); if (n >= 1 && n <= 604) {
        var s = S(), d = day(s);
        if (d.pages.indexOf(n) < 0) d.pages.push(n);
        if (s.all.indexOf(n) < 0) s.all.push(n);
        put(s);
      }
    } catch (e) { }
    return goPrev.apply(this, arguments);
  };
})();
