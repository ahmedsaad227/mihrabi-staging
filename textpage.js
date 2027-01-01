
/* صفحة المصحف بالنص الحقيقي (اختيار «أ» — أحمد، 30 ديسمبر 18:39)
   خلفية كريمي، خط Uthmanic Hafs، سطور من data/mushaf-lines، دوائر مزخرفة للأرقام،
   شريط علوي (رجوع · السورة · المصحف · الجزء) وخانة رقم الصفحة تحت. بلا برواز مطبوع.
   كل حاجة ورا MIH_TEXT_PAGE: رجّعها false ترجع صفحة الصورة زي ما كانت. */
(function () {
  'use strict';
  var MIH = window.MIH; if (!MIH || !MIH.state) return;
  window.MIH_TEXT_PAGE = true;
  /* الوضع النصي ما يفتحش لوحده: بنسترجع آخر اختيار للمستخدم، والافتراضي صفحة الصورة */
  try {
    var savedMode = localStorage.getItem('mihrabi.view.mode');
    if (savedMode !== 'text') document.body.classList.add('tx-user-off');
    document.documentElement.style.setProperty('--mihrabi-paper', '#FFFCF7');
  } catch (eM) { }

  var CREAM = '#FFFCF7', INK = '#1A1A1A', GOLD = '#C9A24A';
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
  /* الميدالية المزخرفة زي المطبوع: U+06DD في خط Amiri Quran بيرسم الإطار،
     والأرقام اللي بعده بتتحط جواه. LRM بعد العلامة عشان الترتيب يطلع صح */
  function rosette(s, a, label) {
    return '<button type="button" class="tx-num" data-ayah="' + s + ':' + a + '" aria-label="' + esc(label) + '" style="background:none!important;box-shadow:none!important;border:0!important;-webkit-appearance:none">' +
      '<span class="tx-ros">\u06DD\u200E' + esc(label) + '\u200E</span></button>';
  }
  function render() {
    if (!window.MIH_TEXT_PAGE) return;
    /* صف «الوضع النصي» في القايمة بيقفل صفحة النص ويرجّع الصفحة المطبوعة */
    if (document.body.classList.contains('tx-user-off')) { if (ROOT) ROOT.style.display = 'none'; hideChrome(false); return; }
    try {
      if (!window.__txUserText) {
        var sm = localStorage.getItem('mihrabi.view.mode');
        if (sm !== 'text') { if (ROOT) { ROOT.style.display = 'none'; ROOT.style.opacity = '0'; } hideChrome(false); return; }
      }
    } catch (eSM) { }
    if (document.body.classList.contains('tx-drawer')) { if (ROOT) ROOT.style.opacity = '0'; return; }
    if (document.body.classList.contains('tx-plate')) { if (ROOT) ROOT.style.opacity = '0'; return; }
    if ((location.hash || '').indexOf('#/mushaf') !== 0) { if (ROOT) ROOT.style.display = 'none'; hideChrome(false); return; }
    var p = curPage(), st = host();
    if (!st) return;
    var r = rows(p), m = META[p] || { ayat: [] };
    if (!rows(p) && !TRIED[p]) { TRIED[p] = 1; loadLines(p, render); }
    if (!META[p] && !TRIED['m' + p]) { TRIED['m' + p] = 1; loadMeta(p, render); }
    if (!rows(p)) return;
    var box = ensureRoot(); if (!box) return;
    box.style.display = 'flex';
    box.style.opacity = '1';
    /* اللي العين شايفاه حوالين صفحة النص لازم يبقى كريمي زي الورق */
    try {
      ['mvi', 'mvi-stage', 'mvi-fit', 'mvi-c0', 'mvi-c1'].forEach(function (id) { var mv = document.getElementById(id); if (mv) mv.style.setProperty('background', '#FFFCF7', 'important'); });
      document.querySelectorAll('#mvi .mvi-cell').forEach(function (c) { c.style.setProperty('background', '#FFFCF7', 'important'); });
    } catch (eBg) { }
    hideChrome(true);
    var key = p + ':' + st.clientWidth + 'x' + st.clientHeight + ':' + ((META[p] && META[p].ayat) ? META[p].ayat.length : 0) + ':' + ((window.MIH_QURAN && window.MIH_QURAN.a && window.MIH_QURAN.a.length) ? 'q' : 'l');
    if (key === CURK && box.__p === p) return;
    CURK = key; box.__p = p;
    try { if (MIH.mviSetPage && MIH.mviCurrentPage && MIH.mviCurrentPage() !== p) MIH.mviSetPage(p); } catch (eS) { }
    var ayat = (m.ayat || []).slice(), ai = 0, sCur = (ayat.length ? ayat[0].surah : (surahOfPage(p) || 1)), lastN = 0;
    var JZ = ['الأول','الثاني','الثالث','الرابع','الخامس','السادس','السابع','الثامن','التاسع','العاشر','الحادي عشر','الثاني عشر','الثالث عشر','الرابع عشر','الخامس عشر','السادس عشر','السابع عشر','الثامن عشر','التاسع عشر','العشرون','الحادي والعشرون','الثاني والعشرون','الثالث والعشرون','الرابع والعشرون','الخامس والعشرون','السادس والعشرون','السابع والعشرون','الثامن والعشرون','التاسع والعشرون','الثلاثون'];
    var jzN = juzOf(p) || Math.min(30, Math.max(1, Math.ceil(p / 20.13)));
    var jzName = 'الجزء ' + (JZ[jzN - 1] || '');
    var suraN = sname(ayat.length ? ayat[0].surah : (surahOfPage(p) || sCur));
    /* الشكل من صورة أحمد (30 ديسمبر 21:56): ☰ يمين، الجزء، پيل «المصحف»، السورة صغيرة، سهم رجوع شمال */
    var hdr = '<div class="tx-hd">' +
      '<button type="button" class="tx-mn" id="tx-mn" aria-label="قائمة المصحف">\u2630</button>' +
      '<span class="tx-jz">' + esc(jzName) + '</span>' +
      '<button type="button" class="tx-pill" id="tx-pill">المصحف \u2304</button>' +
      '<span class="tx-sr">' + esc('سورة ' + suraN) + '</span>' +
      '<button type="button" class="tx-bk" aria-label="رجوع">\u2190</button>' +
      '<span id="tx-cd" class="tx-cd" style="display:none">تلقائي</span></div>';
    /* إعادة اللف (reflow): كلمات الصفحة بالترتيب في نص متصل بيلفّ على عرض الشاشة،
       مش سطور مصحف ثابتة. الدوائر الذهبية inline في مكانها جوه النص. */
    /* أرقام الآيات ونصها من قايمة آية الصفحة نفسها (مطابقة ٦٠٤/٦٠٤ لـayat.json):
       كل آية بتترسم من نصها الكامل ثم دايرتها — مش من علامات ۝ اللي في بيانات السطور،
       لأن علامة ناقصة هناك كانت بتزحزح ترقيم الصفحة كلها */
    var parts = [], fromQ = false;
    if (window.MIH_QURAN && window.MIH_QURAN.a && window.MIH_QURAN.a.length && ayat.length) {
      var qix = {}, okq = true, i0;
      for (i0 = 0; i0 < window.MIH_QURAN.a.length; i0++) { var rr = window.MIH_QURAN.a[i0]; qix[rr[1] + ':' + rr[2]] = rr[0]; }
      for (i0 = 0; i0 < ayat.length; i0++) { if (!qix[ayat[i0].surah + ':' + ayat[i0].ayah]) { okq = false; break; } }
      if (okq) {
        ayat.forEach(function (x) {
          var ws = String(qix[x.surah + ':' + x.ayah]).split(/\s+/);
          for (var j = 0; j < ws.length; j++) {
            if (!ws[j]) continue;
            parts.push('<span class="tx-w" data-ayah="' + x.surah + ':' + x.ayah + '">' + esc(ws[j]).replace(/\u06DF/g, '<span class="tx-z">\u06DF</span>') + '</span>');
          }
          parts.push(rosette(x.surah, x.ayah, ar(x.ayah)));
        });
        fromQ = true;
      }
    }
    if (!fromQ && !window.__txQWait) {
      /* نص القرآن بيتحمّل بعد أول رسم: نستنى وصوله ونعيد الرسم مرة واحدة
         عشان الترقيم يبقى من قايمة الصفحة مش من علامات السطور */
      window.__txQWait = 1;
      /* نص القرآن بيتحمّل عند الطلب — نطلبه بنفسنا مرة واحدة */
      if (!window.MIH_QURAN || !window.MIH_QURAN.a || !window.MIH_QURAN.a.length) {
        if (!window.__txQLoad) { window.__txQLoad = 1; var qs = document.createElement('script'); qs.src = 'data/quran-text.js'; document.head.appendChild(qs); }
      }
      var tries = 0, tq = setInterval(function () {
        tries++;
        if (window.MIH_QURAN && window.MIH_QURAN.a && window.MIH_QURAN.a.length) { clearInterval(tq); window.__txQWait = 0; CURK = ''; try { render(); } catch (e) { } }
        else if (tries > 60) { clearInterval(tq); window.__txQWait = 0; }
      }, 300);
    }
    if (!fromQ) r.forEach(function (ln) {
      ln.forEach(function (w) {
        var t = String(w);
        /* علامة نهاية الآية (۝) بيرسمها خط حفص كمدالية سودا — الدايرة الذهبية بتاعتنا بتغني عنها */
        if (/^[\u06DD\u06DE\u06E9\s]+$/.test(t)) {
          /* مؤقت: من غير أرقام لحد ما نص القرآن يوصل — الترقيم مايتخمّنش أبدًا */
          return;
        }
        var digits = t.replace(/[^0-9٠-٩۰-۹]/g, '');
        if (!digits.length || digits.length > 3 || t.length > 7) {
          /* ۟ (U+06DF) في خط حفص بيرسمها مدالية سودا، والمطبوع بيرسمها دايرة صغيرة مفتوحة —
             بنرسمها بخط قرآني تاني (Amiri Quran) عشان تطابق الصفحة المطبوعة */
          parts.push('<span class="tx-w">' + esc(t).replace(/\u06DF/g, '<span class="tx-z">\u06DF</span>') + '</span>');
          return;
        }
        return;
      });
    });
    var body = '<div class="tx-flow">' + parts.join(' ') + '</div>';
    box.innerHTML = hdr + '<div class="tx-bd">' + body + '</div>' +
      '<div class="tx-ft">' +
        '<button type="button" class="tx-ic tx-eye" aria-label="إخفاء الأدوات"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M1.8 12s3.7-6.2 10.2-6.2S22.2 12 22.2 12 18.5 18.2 12 18.2 1.8 12 1.8 12z"/><circle cx="12" cy="12" r="3"/></svg></button>' +
        '<button type="button" class="tx-ic tx-bkic" aria-label="الفهرس"><svg viewBox="0 0 40 40" fill="currentColor"><path d="M7 6.5h20a4 4 0 0 1 4 4v23H11a4 4 0 0 1-4-4z" opacity=".16"/><path d="M7 6.5h20a4 4 0 0 1 4 4v23H11a4 4 0 0 1-4-4z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M11 29.5h20" stroke="currentColor" stroke-width="1.6" fill="none"/></svg><b class="tx-pg">' + esc(ar(p)) + '</b></button>' +
      '</div>';
    /* مقاس قراية كبير، والنص بيلفّ بدل ما يتقص: مفيش سحب أفقي في الحجم الافتراضي */
    var bd = box.querySelector('.tx-bd');
    var vh = (window.innerHeight || 800);
    var fs = Math.round(Math.min(38, Math.max(26, Math.min((bd.clientWidth || 340) / 10.9, vh / 10))));
    bd.__fs = fs;
    bd.style.fontSize = fs + 'px';
    if (CUR !== p) { try { bd.scrollTop = 0; bd.scrollLeft = 0; } catch (e7) { } }
    applyZoom();
    box.style.background = CREAM;
    box.style.color = INK;
    var bk = box.querySelector('.tx-bk');
    var pv = null, nx = null;
    var pill = box.querySelector('#tx-pill');
    var eye = box.querySelector('.tx-eye');
    var bkic = box.querySelector('.tx-bkic');
    if (pv) pv.onclick = function (e) { e.preventDefault(); e.stopPropagation(); go(-1); };
    if (nx) nx.onclick = function (e) { e.preventDefault(); e.stopPropagation(); go(1); };
    wireSwipe(box);
    CUR = p;
  }
  /* الافتراضي مقاس قراية كبير (طلب أحمد 30 ديسمبر 19:46): عرض الصفحة = عرض الشاشة،
     والخط أكبر من اللي يدخل الشاشة، فالصفحة أطول من الشاشة وبتتسكرول رأسيًا.
     Z نسبة للحجم اللي بيَدخّل السطر في العرض. */
  var ZDEFAULT = 1;
  var Z = ZDEFAULT;
  function applyZoom() {
    var bd = document.querySelector('#txpage .tx-bd');
    /* التصغير لتحت الحجم الطبيعي بيرجّع «صفحة المصحف الكاملة» اللي تدخل الشاشة كلها
       (صفحة الصورة المطبوعة) — طلب أحمد 30 ديسمبر 20:21 */
    var full = Z <= 0.9;
    try { document.body.classList.toggle('tx-plate', full); } catch (e0) { }
    if (full) {
      /* الصفحة المطبوعة لازم تكون نفس صفحة النص الحالية، مش أول صفحة */
      try { if (MIH.mviGoPage) MIH.mviGoPage(curPage()); } catch (eG) { }
      try {
        ['mvi', 'mvi-stage', 'mvi-fit', 'mvi-c0', 'mvi-c1'].forEach(function (id) { var mv = document.getElementById(id); if (mv) { mv.style.setProperty('background', '#FFFCF7', 'important'); } });
        document.querySelectorAll('#mvi .mvi-cell').forEach(function (c) { c.style.setProperty('background', '#FFFCF7', 'important'); });
        document.body.style.setProperty('background', '#FFFCF7', 'important');
      } catch (eB) { }
      try { if (MIH.mviNumberHits) MIH.mviNumberHits(curPage()); } catch (e1) { }
      return;
    }
    if (!bd || !bd.__fs) return;
    bd.style.fontSize = Math.round(bd.__fs * Z) + 'px';
    try { document.body.classList.toggle('tx-zoomed', Z > 1.001); } catch (eZ) { }
  }

  /* إعادة الرسم لما القايمة أو وضع الصفحة الكاملة يتغيّروا — الصفحة ما تفضلش فاضية */
  try {
    var __lastCls = document.body.className;
    setInterval(function () {
      var c = document.body.className;
      if (c === __lastCls) return;
      __lastCls = c;
      if (!document.body.classList.contains('tx-drawer') && !document.body.classList.contains('tx-plate')) {
        CURK = ''; try { render(); } catch (e) { }
      }
    }, 400);
  } catch (e) { }

  /* بعد أي لمسة بإصبعين (بينش) بنمنع اللمسة المفردة اللي بعدها من إنها تفتح شيت
     أو تعمل تحديد — البينش مالوش علاقة بالشيتات */
  try {
    window.__txPinchT = 0;
    document.addEventListener('touchstart', function (e) { if (e.touches && e.touches.length > 1) window.__txPinchT = Date.now(); }, true);
    ['touchend', 'click'].forEach(function (ev) {
      document.addEventListener(ev, function (e) {
        if (window.__txPinchT && Date.now() - window.__txPinchT < 500) { e.stopPropagation(); e.preventDefault(); }
      }, true);
    });
  } catch (e) { }

  /* تنقل واضح في وضع النص: أزرار سابق/تالي، و‹ في الهيدر بترجع صفحة مش #/home،
     وسحب أفقي (يمين/شمال) بيقلّب الصفحة بدل ما يحدّد نص */
  function go(d) {
    var p = curPage() + d;
    if (p < 1 || p > 604) return;
    try { MIH.state.mvi.page = p; MIH.state.mushafImgPage = p; } catch (e) { }
    /* نفس مصدر الصفحة اللي الكارت والصورة بيقروا منه */
    try { if (MIH.mviSetPage) MIH.mviSetPage(p); } catch (e2) { }
    CURK = ''; try { render(); } catch (e) { }
  }
  function wireSwipe(box) {
    var bd = box.querySelector('.tx-bd'); if (!bd || bd.__sw) return;
    bd.__sw = 1; var x0 = 0, y0 = 0, t0 = 0, live = false;
    bd.addEventListener('touchstart', function (e) {
      if (!e.touches || e.touches.length !== 1) { live = false; return; }
      live = true; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; t0 = Date.now();
    }, { passive: true });
    bd.addEventListener('touchend', function (e) {
      if (!live) return; live = false;
      var t = (e.changedTouches && e.changedTouches[0]); if (!t) return;
      var dx = t.clientX - x0, dy = t.clientY - y0, dt = Date.now() - t0;
      if (dt > 700 || Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
      go(dx < 0 ? 1 : -1);
    }, { passive: true });
  }

  /* ☰ والرجوع والپيل والأيقونات: مستمع مفوّض على document في مرحلة الـcapture،
     بيتركّب مرة واحدة عند التحميل — فالرندر ما بيضيّعوش وأول دوسة بتشتغل */
  try {
    if (!window.__txHeadTap) {
      window.__txHeadTap = 1;
      var lastTap = 0;
      document.addEventListener('pointerdown', function (e) {
        var n = e.target;
        if (!n || !n.closest) return;
        /* هيت-تست بالمكان مش بالعنصر: ساعات طبقة تانية بتاخد اللمسة الأولى
           (سباق مع أول رندر) — المكان بيحدد إن المستخدم داس على ☰ */
        var mnEl = document.getElementById('tx-mn');
        var hitMn = n.closest('#tx-mn');
        if (!hitMn && mnEl && typeof e.clientX === 'number') {
          var rr = mnEl.getBoundingClientRect();
          if (rr.width && e.clientX >= rr.left - 6 && e.clientX <= rr.right + 6 && e.clientY >= rr.top - 6 && e.clientY <= rr.bottom + 6) hitMn = mnEl;
        }
        var bk = n.closest('#txpage .tx-bk');
        if (bk) {
          e.preventDefault(); e.stopPropagation();
          /* الرجوع = نرجع لوضع الصورة على نفس الصفحة */
          var cp = curPage();
          try { document.body.classList.add('tx-user-off'); window.__txUserText = false; localStorage.setItem('mihrabi.view.mode', 'image'); } catch (eB1) { }
          try { var tp2 = document.getElementById('txpage'); if (tp2) { tp2.style.display = 'none'; tp2.style.opacity = '0'; } } catch (eB2) { }
          try { hideChrome(false); } catch (eB3) { }
          try { if (MIH.mviGoPage) MIH.mviGoPage(cp); } catch (eB4) { }
          return;
        }
        var pill = n.closest('#tx-pill'), bki = n.closest('#txpage .tx-bkic');
        if (pill || bki) {
          e.preventDefault(); e.stopPropagation();
          try { if (MIH.mviSheetIndex) MIH.mviSheetIndex(); else if (MIH.mviDrawerOpen) MIH.mviDrawerOpen(); } catch (e2) { }
          return;
        }
        var eye = n.closest('#txpage .tx-eye');
        if (eye) {
          e.preventDefault(); e.stopPropagation();
          var tp = document.getElementById('txpage'); if (tp) tp.classList.toggle('tx-immersive');
          return;
        }
      }, true);
    }
  } catch (e) { }

  /* الدوس على نص الآية = شيت الآية، والدوس على الرقم = علامة. بنمسكها في capture
     على document عشان محدش تاني (قائمة الصورة) ياخدها قبلنا، وبتشتغل بالماوس واللمس */
  try {
    if (!window.__txBodyTap) {
      window.__txBodyTap = 1;
      var bodyTap = function (e) {
        var n = e.target;
        if (!n || !n.closest) return;
        var tp = document.getElementById('txpage');
        if (!tp || !tp.contains(n)) return;
        var num = n.closest('.tx-num');
        if (num) {
          e.preventDefault(); e.stopPropagation();
          var a1 = (num.getAttribute('data-ayah') || '').split(':');
          var s1 = parseInt(a1[0], 10), v1 = parseInt(a1[1], 10);
          if (s1 && v1) {
            try { if (MIH.ayahAct) MIH.ayahAct('mark', { s: s1, a: v1 }); } catch (er) { }
            try { if (MIH.toast) MIH.toast(isAr() ? 'علامة الآية' : 'Ayah marked'); } catch (er2) { }
          }
          return;
        }
        var w = n.closest('.tx-w');
        if (w) {
          e.preventDefault(); e.stopPropagation();
          var a2 = (w.getAttribute('data-ayah') || '').split(':');
          var s2 = parseInt(a2[0], 10), v2 = parseInt(a2[1], 10);
          if (s2 && v2) { try { if (MIH.ayahSheetOpen) MIH.ayahSheetOpen(s2, v2); } catch (er3) { } }
        }
      };
      /* click بس: pointerdown + click مع بعض كانوا بيعملوا toggle مرتين (العلامة تتحفظ وتتشال) */
      document.addEventListener('click', bodyTap, true);
    }
  } catch (e) { }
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
        var n = e.target;
        if (n && (n.id === 'tx-mn' || (n.closest && n.closest('#tx-mn')))) {
          e.preventDefault(); e.stopPropagation();
          try { if (MIH.mviDrawerOpen) MIH.mviDrawerOpen(); } catch (er) { }
          return;
        }
        /* الدوس على الرقم = حفظ علامة على طول (طلب أحمد ٢٣ ديسمبر) */
        var hitW = n && n.closest ? n.closest('.tx-w') : null;
        if (hitW) {
          e.preventDefault(); e.stopPropagation();
          var aw = (hitW.getAttribute('data-ayah') || '').split(':');
          var sw = parseInt(aw[0], 10), aa2 = parseInt(aw[1], 10);
          if (sw && aa2) { try { if (MIH.ayahSheetOpen) MIH.ayahSheetOpen(sw, aa2); } catch (er) { } }
          return;
        }
        var hitN = n && n.closest ? n.closest('.tx-num') : null;
        if (hitN) {
          e.preventDefault(); e.stopPropagation();
          var ay = (hitN.getAttribute('data-ayah') || '').split(':');
          var ss = parseInt(ay[0], 10), aa = parseInt(ay[1], 10);
          if (ss && aa) {
            try { if (MIH.ayahAct) MIH.ayahAct('mark', { s: ss, a: aa }); } catch (er) { }
            try { if (MIH.toast) MIH.toast(isAr() ? 'علامة الآية' : 'Ayah marked'); } catch (er2) { }
          }
          setTimeout(syncMarks, 400); setTimeout(syncMarks, 1200);
        }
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
        Z = Math.max(0.85, Math.min(1.8, z0 * dist(e.touches) / d0));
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
        /* مش إيقاف: وقفة تحت الصباع، والتصفح بيكمل أول ما يرفع من المكان اللي سابه */
        try { if (MIH.mviAutoOn && MIH.mviAutoOn() && MIH.mviAutoHold) MIH.mviAutoHold(true); } catch (er) { }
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
    window.addEventListener('touchend', function (e) {
      if (!e.touches || e.touches.length < 2) d0 = 0;
      /* رفع الصباع: التصفح يكمل من المكان اللي سابه */
      try { if (MIH.mviAutoHold && MIH.mviAutoOn && MIH.mviAutoOn()) MIH.mviAutoHold(false); } catch (eu) { }
    }, { capture: true, passive: true });
  }
  function countdown() {
    var el = document.getElementById('tx-cd'); if (!el) return;
    var A = window.__MIH_AUTO || {};
    var on = false; try { on = !!(MIH.mviAutoOn && MIH.mviAutoOn()); } catch (e) { }
    if (!on) { el.textContent = 'تلقائي متوقف'; el.setAttribute('aria-pressed', 'false'); return; }
    var left = Math.max(0, Math.round(((A.armedAt || 0) + (A.delay || 0) - Date.now()) / 1000));
    el.textContent = 'تلقائي · ' + Math.floor(left / 60) + ':' + ('0' + (left % 60)).slice(-2);
    el.setAttribute('aria-pressed', 'true');
  }
  /* التصفح التلقائي في الوضع النصي بيمشي مع الآيات: سكرول متدرّج لحد آخر الصفحة،
     وبعدين يقلّب الصفحة ويبدأ من أولها (طلب أحمد 30 ديسمبر 20:21) */
  var lastStep = 0;
  function autoScroll() {
    var on = false; try { on = !!(MIH.mviAutoOn && MIH.mviAutoOn()); } catch (e) { return; }
    if (!on) { lastStep = 0; return; }
    if (document.body.classList.contains('tx-plate') || document.body.classList.contains('tx-drawer')) { lastStep = 0; return; }
    var bd = document.querySelector('#txpage .tx-bd'); if (!bd) return;
    var A = window.__MIH_AUTO || {};
    var per = Math.max(4000, (A.delay || 30000) / 3);
    var now = Date.now();
    if (!lastStep) { lastStep = now; return; }
    if (now - lastStep < per) return;
    lastStep = now;
    var room = bd.scrollHeight - bd.clientHeight;
    if (room > 8 && bd.scrollTop < room - 8) {
      bd.scrollTop = Math.min(room, bd.scrollTop + Math.round(bd.clientHeight * 0.55));
      return;
    }
    /* آخر الصفحة: قلّب للصفحة الجاية وابدأ من أولها */
    var nx = document.querySelector('[data-mvi="a-next"]');
    if (nx) { try { nx.click(); } catch (e2) { } }
    setTimeout(function () { try { var b2 = document.querySelector('#txpage .tx-bd'); if (b2) { b2.scrollTop = 0; b2.scrollLeft = 0; } } catch (e3) { } }, 400);
  }
  function tick() { try { render(); pinchBind(); countdown(); syncMarks(); autoScroll(); } catch (e) { } }
  try {
    MIH.onMviDrawer = function (on) {
      document.body.classList.toggle('tx-drawer', !!on);
      /* الصفحة تفضل مركّبة بعرضها الحقيقي ورا الدرج — الدرج طبقة فوقها،
         مش سبب لتصفير مساحة القراءة */
      var b = document.getElementById('txpage');
      if (b) { b.style.opacity = on ? '0' : '1'; b.style.pointerEvents = on ? 'none' : ''; }
      if (!on) setTimeout(function () { try { render(); syncMarks(); } catch (e) { } }, 60);
    };
  } catch (e) { }
  window.MIH_txRender = render;
  window.MIH_txMeta = function(p){ return META[p] || null; };
  window.MIH_txDbg = function(){ return {page:curPage(), hash:location.hash, stage:!!host(), rows:!!rows(curPage()), meta:!!META[curPage()], tried:Object.keys(TRIED)}; };
  document.addEventListener('DOMContentLoaded', function () { setTimeout(tick, 600); setTimeout(tick, 1600); });
  window.addEventListener('hashchange', function () { setTimeout(tick, 350); });
  setInterval(tick, 1200);
})();
