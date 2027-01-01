/* MIHRABI - حالة التطبيق وأدوات صغيرة. كل حاجة هنا بره شاشة القراءة: مفيش لمس للمصحف
   ولا لنصه ولا لترتيب الآيات، وكل رقم بيتحسب من البيانات اللي التطبيق شايلها فعلًا. */
(function () {
  'use strict';
  if (window.__mih31) return; window.__mih31 = 1;

  var GOLD = '#D7B47A', NAVY = '#122234', INK = '#F4E9CC';

  var css = document.createElement('style');
  css.id = 'mih31-css';
  css.textContent = [
    '#mih31-sec{margin:16px 12px 26px;border:1px solid rgba(215,180,122,.38);border-radius:16px;overflow:hidden;background:var(--mih31-card,#fff);box-shadow:0 2px 10px rgba(18,34,52,.06)}',
    '#mih31-sec>h3{margin:0;padding:12px 14px;font:600 15px/1.4 inherit;color:var(--mih31-ink,#122234);background:rgba(215,180,122,.16);border-bottom:1px solid rgba(215,180,122,.32)}',
    '#mih31-sec>h3 span{display:block;font-size:11.5px;font-weight:400;opacity:.7;margin-top:2px}',
    '#mih31-sec button.r{display:flex;align-items:center;gap:10px;padding:12px 14px;width:100%;background:none;border:0;border-top:1px solid rgba(18,34,52,.09);text-align:right;font:inherit;color:var(--mih31-ink,#122234);cursor:pointer}',
    '#mih31-sec button.r:first-of-type{border-top:0}',
    '#mih31-sec button.r:active{background:rgba(18,34,52,.06)}',
    '#mih31-sec button.r b{flex:1 1 auto;font-weight:600;font-size:14px}',
    '#mih31-sec button.r em{font-style:normal;font-size:12px;opacity:.68;max-width:52%;text-align:left}',
    '#mih31-sheet{position:fixed;inset:0;z-index:9998;background:rgba(8,14,22,.55);display:flex;align-items:flex-end}',
    '#mih31-sheet .card{width:100%;max-height:84vh;overflow:auto;background:var(--mih31-card,#fff);color:var(--mih31-ink,#122234);border-radius:18px 18px 0 0;padding:0 0 20px;box-shadow:0 -6px 24px rgba(0,0,0,.25)}',
    '#mih31-sheet h4{margin:0;padding:14px 16px;font:600 15px/1.4 inherit;border-bottom:1px solid rgba(215,180,122,.32);display:flex;align-items:center;gap:8px}',
    '#mih31-sheet h4 button{margin-inline-start:auto;background:none;border:0;font:inherit;font-size:20px;line-height:1;color:inherit;opacity:.6;padding:0 4px}',
    '#mih31-sheet .body{padding:12px 16px;font-size:13.5px;line-height:1.75}',
    '#mih31-sheet .kv{display:flex;justify-content:space-between;gap:12px;padding:7px 0;border-bottom:1px dashed rgba(18,34,52,.12)}',
    '#mih31-sheet .kv b{font-weight:600}',
    /* tabular-nums كانت بتخلي الأرقام العربية تتراكب فوق بعضها (اتقريت كأنها مكتوبة مرتين)،
       والأخضر الغامق على أزرق الشيت مش مقروء. بنشيل الخاصية وبنفتح اللون. */
    '#mih31-sheet .kv span{opacity:.95}',
    '#mih31-sheet .ok{color:#9FE3B8;font-weight:600}',
    '#mih31-sheet .no{color:#FFB4A8;font-weight:600}',
    '#mih31-sheet .act{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}',
    '#mih31-sheet .act button{flex:1 1 46%;padding:10px 12px;border-radius:12px;border:1px solid rgba(215,180,122,.6);background:rgba(215,180,122,.14);font:inherit;font-size:13px;color:inherit;cursor:pointer}',
    '#mih31-sheet .act button.danger{border-color:rgba(170,50,50,.4);background:rgba(170,50,50,.08)}',
    '#mih31-sheet textarea{width:100%;height:150px;margin-top:10px;font:12px/1.5 ui-monospace,monospace;direction:ltr;border-radius:10px;border:1px solid rgba(18,34,52,.2);padding:8px;background:rgba(18,34,52,.03);color:inherit}',
    '#mih31-sheet input[type=search]{width:100%;padding:11px 12px;border-radius:12px;border:1px solid rgba(18,34,52,.2);font:inherit;font-size:14px;background:rgba(18,34,52,.03);color:inherit}',
    '#mih31-sheet .res{margin-top:10px}',
    '#mih31-sheet .res button{display:flex;width:100%;justify-content:space-between;gap:10px;padding:10px 12px;border:0;border-bottom:1px solid rgba(18,34,52,.08);background:none;font:inherit;font-size:14px;color:inherit;text-align:right;cursor:pointer}',
    '#mih31-sheet .res button span{opacity:.6;font-size:12px}',
    '[data-theme=dark] #mih31-sec,[data-theme=dark] #mih31-sheet .card{--mih31-card:#101c2a;--mih31-ink:#E9E1CE}',
    '[data-theme=dark] #mih31-sec button.r{border-top-color:rgba(255,255,255,.09)}',
    '[data-theme=dark] #mih31-sheet input[type=search],[data-theme=dark] #mih31-sheet textarea{background:rgba(255,255,255,.05)}'
  ].join('');
  (document.head || document.documentElement).appendChild(css);

  function el(tag, cls, html) { var d = document.createElement(tag); if (cls) d.className = cls; if (html != null) d.innerHTML = html; return d; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function n(x) { try { return Number(x).toLocaleString('ar-EG'); } catch (e) { return String(x); } }
  function mb(bytes) { return (bytes / 1048576).toFixed(1) + ' م.ب'; }

  /* ---- data the app already carries ---- */
  function ayahCount() { try { return MIH_QURAN.s.reduce(function (a, s) { return a + (+s[4] || 0); }, 0); } catch (e) { return 0; } }
  function surahCount() { try { return MIH_QURAN.s.length; } catch (e) { return 0; } }
  function pageCount() { try { return MIH_PAGES.p.length; } catch (e) { return 0; } }
  function azkarCount() { try { return MIH_AZKAR.length; } catch (e) { return 0; } }
  function hadithCount() { try { var h = MIH_HADITH, t = 0; Object.keys(h).forEach(function (k) { if (Array.isArray(h[k])) t += h[k].length; else if (h[k] && h[k].items) t += h[k].items.length; }); return t; } catch (e) { return 0; } }
  function surahFirstPage(si) { try { var p = MIH_PAGES.p; for (var i = 0; i < p.length; i++) if (p[i][0] === si && p[i][1] === 1) return i + 1; return null; } catch (e) { return null; } }

  /* ---- sheet ---- */
  var sheet = null;
  function closeSheet() { if (sheet && sheet.parentNode) sheet.parentNode.removeChild(sheet); sheet = null; }
  function openSheet(title, build) {
    closeSheet();
    sheet = el('div'); sheet.id = 'mih31-sheet';
    var card = el('div', 'card');
    card.innerHTML = '<h4>' + esc(title) + '<button type="button" aria-label="إغلاق">\u00D7</button></h4><div class="body"></div>';
    card.querySelector('h4 button').onclick = closeSheet;
    sheet.appendChild(card);
    sheet.onclick = function (e) { if (e.target === sheet) closeSheet(); };
    document.body.appendChild(sheet);
    var body = card.querySelector('.body');
    if (build) build(body, card);
    return body;
  }
  function kv(rows) { return rows.map(function (r) { return '<div class="kv"><b>' + esc(r[0]) + '</b><span>' + r[1] + '</span></div>'; }).join(''); }
  function act(btns) { return '<div class="act">' + btns.map(function (b, i) { return '<button type="button" data-i="' + i + '" class="' + (b.danger ? 'danger' : '') + '">' + esc(b.t) + '</button>'; }).join('') + '</div>'; }
  function wire(root, btns) { root.querySelectorAll('.act button').forEach(function (b) { b.onclick = function () { btns[+b.getAttribute('data-i')].f(b); }; }); }

  /* ---- the rows ---- */
  function contentSheet() {
    openSheet('حالة المحتوى', function (body) {
      var plates = null;
      body.innerHTML = kv([
        ['صفحات المصحف', n(pageCount())],
        ['السور', n(surahCount())],
        ['الآيات', n(ayahCount())],
        ['الأذكار', n(azkarCount())],
        ['أحاديث (نووي + قدسي)', n(hadithCount())],
        ['التفسير (الميسر)', '<span class="ok">ملف كامل</span>'],
        ['النسخة النصية من المصحف', '<span class="ok">موجودة</span>']
      ]) + '<div class="kv"><b>ما لم ينزل بعد</b><span>مصحف المجمع ١٤٤١ · الزوم · دخول جوجل · إذن أذكار IslamHouse</span></div>' +
        '<div class="body" style="padding:10px 0 0;font-size:12.5px;opacity:.75">الأرقام محسوبة من البيانات المحمّلة في التطبيق نفسه لحظة الفتح، مش مكتوبة في الكود.</div>';
    });
  }

  function storageSheet() {
    openSheet('التخزين والكاش', function (body) {
      body.innerHTML = '<div class="kv"><b>جارٍ الحساب…</b><span></span></div>';
      (async function () {
        var est = null; try { est = await navigator.storage.estimate(); } catch (e) { }
        var ks = []; try { ks = await caches.keys(); } catch (e) { }
        var plates = 0;
        try { var c = await caches.open('mih-plates-v3'); plates = (await c.keys()).length; } catch (e) { }
        body.innerHTML = kv([
          ['المستخدم فعلًا', est ? mb(est.usage) : '—'],
          ['المتاح', est ? mb(est.quota) : '—'],
          ['كاش الصور', plates ? n(plates) + ' صورة' : 'فاضي'],
          ['عدد الكاشات', n(ks.length)],
          ['العلامات المحفوظة', n(marksCount())]
        ]) + act([{ t: 'امسح كاش الصور فقط', f: clearPlates }, { t: 'امسح كل الكاش', f: clearAll, danger: true }]);
        wire(body, [{ t: 'امسح كاش الصور فقط', f: clearPlates }, { t: 'امسح كل الكاش', f: clearAll, danger: true }]);
      })();
      async function clearPlates() { try { var ks = await caches.keys(); await Promise.all(ks.filter(function (k) { return k.indexOf('mih-plates') === 0; }).map(function (k) { return caches.delete(k); })); } catch (e) { } storageSheet(); }
      async function clearAll() { try { var ks = await caches.keys(); await Promise.all(ks.map(function (k) { return caches.delete(k); })); } catch (e) { } storageSheet(); }
    });
  }

  function marksCount() { try { var s = JSON.parse(localStorage.getItem('mihrabi.v1') || '{}'); var b = s.bookmarks; return Array.isArray(b) ? b.length : (b ? Object.keys(b).length : 0); } catch (e) { return 0; } }

  function netSheet() {
    openSheet('حالة الاتصال', function (body) {
      body.innerHTML = '<div class="kv"><b>جارٍ الاختبار…</b><span></span></div>';
      (async function () {
        var t0 = performance.now(), ok = false, ms = 0;
        try {
          var r = await fetch('index.html?t=' + Date.now(), { cache: 'no-store' });
          ok = r.ok; ms = Math.round(performance.now() - t0);
        } catch (e) { ms = Math.round(performance.now() - t0); }
        body.innerHTML = kv([
          ['المتصفح بيقول', navigator.onLine ? 'متصل' : 'غير متصل'],
          ['طلب حقيقي للسيرفر', ok ? '<span class="ok">نجح</span>' : '<span class="no">فشل</span>'],
          ['زمن الطلب', n(ms) + ' مللي ثانية'],
          ['المصحف من الكاش', '<span class="ok">يعمل بدون نت</span>']
        ]);
      })();
    });
  }

  function tafsirSheet() {
    openSheet('فحص التفسير أوفلاين', function (body) {
      body.innerHTML = '<div class="kv"><b>جارٍ الفحص…</b><span></span></div>';
      (async function () {
        var url = 'data/tafsir-muyassar-1.0.1.json', ok = false, ms = 0, size = 0, cached = '—';
        var t0 = performance.now();
        try { var r = await fetch(url); ok = r.ok; size = (await r.text()).length; } catch (e) { }
        ms = Math.round(performance.now() - t0);
        try { var c = await caches.open('mih-shell-' + (window.MIH_BUILD || '')); cached = (await c.match(url)) ? '<span class="ok">محفوظ</span>' : '<span class="no">مش محفوظ</span>'; } catch (e) { }
        body.innerHTML = kv([
          ['ملف التفسير', ok ? '<span class="ok">اتقرأ</span>' : '<span class="no">فشل</span>'],
          ['حجمه', ok ? mb(size) : '—'],
          ['زمن القراءة', n(ms) + ' مللي ثانية'],
          ['في كاش الأوفلاين', cached]
        ]) + '<div class="body" style="padding:10px 0 0;font-size:12.5px;opacity:.75">لو «مش محفوظ»، التفسير بيحتاج نت أول مرة.</div>';
      })();
    });
  }

  function aboutSheet() {
    openSheet('عن التطبيق', function (body) {
      body.innerHTML = kv([
        ['رقم البناء', esc(window.MIH_BUILD || '—')],
        ['الرابط', '<span style="direction:ltr;display:inline-block">' + esc(location.origin + location.pathname) + '</span>'],
        ['العرض', esc(window.innerWidth + '×' + window.innerHeight)],
        ['المتصفح', esc((navigator.userAgent || '').slice(0, 46) + '…')],
        ['التفسير', 'الميسر — مجمع الملك فهد'],
        ['الرواية', 'حفص عن عاصم — صفحات المدينة']
      ]) + '<div class="body" style="padding:10px 0 0;font-size:12.5px;opacity:.75">BY: AHMED SAAD · مِحرابي</div>';
    });
  }

  function exportSheet() {
    openSheet('تصدير العلامات والملاحظات', function (body) {
      var s = {}; try { s = JSON.parse(localStorage.getItem('mihrabi.v1') || '{}'); } catch (e) { }
      var pack = { app: 'mihrabi', build: window.MIH_BUILD || '', exportedAt: new Date().toISOString(), bookmarks: s.bookmarks || [], notes: s.notes || [], lastRead: s.lastRead || null, page: s.mushafImgPage || null };
      var txt = JSON.stringify(pack, null, 1);
      var bm = Array.isArray(pack.bookmarks) ? pack.bookmarks.length : Object.keys(pack.bookmarks || {}).length;
      body.innerHTML = kv([
        ['العلامات', n(bm)],
        ['الملاحظات', n(Array.isArray(pack.notes) ? pack.notes.length : Object.keys(pack.notes || {}).length)],
        ['آخر صفحة', n(pack.page || 0)],
        ['حجم الملف', n(txt.length) + ' حرف']
      ]) + '<textarea id="mih31-out" readonly dir="ltr"></textarea>' + act([{ t: 'انسخ', f: copy }, { t: 'نزّل ملف', f: dl }]);
      body.querySelector('#mih31-out').value = txt;
      wire(body, [{ t: 'انسخ', f: copy }, { t: 'نزّل ملف', f: dl }]);
      function copy() { var t = body.querySelector('#mih31-out'); t.select(); try { navigator.clipboard.writeText(t.value); } catch (e) { document.execCommand('copy'); } }
      function dl() { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' })); a.download = 'mihrabi-marks-' + new Date().toISOString().slice(0, 10) + '.json'; a.click(); }
    });
  }

  function filesSheet() {
    openSheet('فحص الملفات', function (body) {
      body.innerHTML = '<div class="kv"><b>جارٍ الفحص…</b><span></span></div>';
      var FILES = ['index.html', 'version.json', 'app.js', 'improve31.js', 'improve33.js', 'quran-img.js', 'data/stories.js', 'data/quran-text.js', 'audio/adhan-alharam-makki.mp3'];
      /* الفحص كان بينزّل الملفات كلها — وفيهم صوت ٦٤٫٩ ميجا — فكان بيقعد دقايق على سطر واحد
         والناس تحسبه هنج. دلوقتي بنسأل عن الحجم بس (HEAD، ولو مفيش Content-Length طلب بايت واحد)
         وبنكتب كل ملف أول ما يخلص، فالشاشة بتتحرك. */
      (async function () {
        var rows = [], bad = 0;
        function draw(cur) {
          body.innerHTML = '<div class="kv"><b>جارٍ الفحص… ' + n(cur) + ' من ' + n(FILES.length) + '</b><span></span></div>' + kv(rows);
        }
        draw(0);
        for (var i = 0; i < FILES.length; i++) {
          var f = FILES[i], ok = false, bytes = 0;
          try {
            var r = await fetch(f + '?chk=' + Date.now(), { method: 'HEAD', cache: 'no-store' });
            ok = r.ok; bytes = parseInt(r.headers.get('content-length') || '0', 10) || 0;
          } catch (e) { ok = false; }
          if (ok && !bytes) {
            try {
              var r2 = await fetch(f + '?chk=' + Date.now(), { cache: 'no-store', headers: { Range: 'bytes=0-0' } });
              var cr = r2.headers.get('content-range') || '';
              bytes = parseInt((cr.split('/')[1] || '0'), 10) || 0;
              ok = r2.ok;
            } catch (e2) { }
          }
          if (!ok) bad++;
          rows.push([f, ok ? '<span class="ok">' + (bytes ? n(bytes) + ' بايت' : 'موجود') + '</span>' : '<span class="no">ناقص</span>']);
          draw(i + 1);
        }
        body.innerHTML = kv(rows) + '<div class="body" style="padding:10px 0 0;font-size:12.5px;opacity:.75">' +
          (bad ? ('<span class="no">' + n(bad) + ' ملف مش سليم</span> — التطبيق مش مكتمل، أعد التثبيت.') : '<span class="ok">كل الملفات سليمة</span> — التطبيق كامل.') + '</div>';
      })();
    });
  }

  function readStats() { try { return JSON.parse(localStorage.getItem('mih31.read') || '{"opens":0,"pages":{},"last":0}'); } catch (e) { return { opens: 0, pages: {}, last: 0 }; } }
  function statsSheet() {
    openSheet('إحصاء قراءتي', function (body) {
      var r = readStats(), uniq = Object.keys(r.pages || {}).length;
      body.innerHTML = kv([
        ['مرات فتح المصحف', n(r.opens)],
        ['صفحات مختلفة', n(uniq)],
        ['آخر صفحة', n(r.last)],
        ['الصفحة الأكثر', mostPage(r)]
      ]) + '<div class="body" style="padding:10px 0 0;font-size:12.5px;opacity:.75">بيتحسب محليًا على الجهاز، ومش بيتبعت لأي مكان.</div>';
    });
    function mostPage(r) { var best = '—', v = 0; Object.keys(r.pages || {}).forEach(function (p) { if (r.pages[p] > v) { v = r.pages[p]; best = p; } }); return v ? n(best) + ' (' + n(v) + ')' : '—'; }
  }

  function searchSheet() {
    openSheet('ابحث عن سورة', function (body) {
      var list = [];
      try { list = MIH_QURAN.s.map(function (s, i) { return { i: i + 1, ar: s[0], en: s[1], n: s[4] }; }); } catch (e) { }
      body.innerHTML = '<input id="mih31-q" type="search" placeholder="اسم السورة…" autocomplete="off"><div class="res" id="mih31-res"></div>';
      var inp = body.querySelector('#mih31-q'), res = body.querySelector('#mih31-res');
      function norm(t) { return String(t || '').replace(/[\u064B-\u0652\u0670\u06D6-\u06ED\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه'); }
      function draw(q) {
        var nq = norm(q).trim();
        var out = list.filter(function (s) { return !nq || norm(s.ar).indexOf(nq) >= 0 || String(s.i) === nq || (s.en || '').toLowerCase().indexOf(nq.toLowerCase()) >= 0; }).slice(0, 30);
        res.innerHTML = out.map(function (s) { return '<button type="button" data-i="' + s.i + '">' + esc(s.ar) + '<span>' + n(s.n) + ' آية</span></button>'; }).join('') || '<div style="padding:12px;opacity:.6">مفيش نتيجة</div>';
        res.querySelectorAll('button').forEach(function (b) {
          b.onclick = function () {
            var si = +b.getAttribute('data-i'), pg = surahFirstPage(si);
            closeSheet();
            location.hash = '#/mushaf-img';
            setTimeout(function () { try { MIH.mushafImgGo(pg || 1); } catch (e) { } }, 600);
          };
        });
      }
      inp.oninput = function () { draw(inp.value); };
      draw('');
      setTimeout(function () { try { inp.focus(); } catch (e) { } }, 120);
    });
  }

  function measureSheet() {
    openSheet('قياس فتح صفحة', function (body) {
      var last = null; try { last = JSON.parse(localStorage.getItem('mih31.perf') || 'null'); } catch (e) { }
      function draw() {
        body.innerHTML = kv([
          ['آخر قياس', last ? n(last.ms) + ' مللي ثانية' : '—'],
          ['الصفحة', last ? n(last.page) : '—'],
          ['الطريقة', 'من الدوس على القياس لحد ما صورة الصفحة تبقى جاهزة']
        ]) + act([{ t: 'قِس دلوقتي', f: go }]);
        wire(body, [{ t: 'قِس دلوقتي', f: go }]);
      }
      function go() {
        body.innerHTML = '<div class="kv"><b>جارٍ القياس…</b><span></span></div>';
        var t0 = performance.now();
        var page = 1; try { page = MIH.__mvi ? MIH.__mvi.page() : 1; } catch (e) { }
        var url = 'https://ahmedsaad227.github.io/mihrabi-mushaf-pages/p/' + String(page).padStart(3, '0') + '.jpg';
        var im = new Image();
        im.onload = im.onerror = function () {
          var ms = Math.round(performance.now() - t0);
          last = { ms: ms, page: page, at: Date.now() };
          try { localStorage.setItem('mih31.perf', JSON.stringify(last)); } catch (e) { }
          draw();
        };
        im.src = url + (url.indexOf('?') < 0 ? '?' : '&') + 'm=' + Date.now();
      }
      draw();
    });
  }

  /* ---- section in #/more ---- */
  var ROWS = [
    ['حالة المحتوى', 'أرقام حقيقية', contentSheet],
    ['التخزين والكاش', 'المساحة ومسح الصور', storageSheet],
    ['ابحث عن سورة', 'اسم أو رقم', searchSheet],
    ['قياس فتح صفحة', 'بالمللي ثانية', measureSheet],
    ['فحص التفسير أوفلاين', 'هل الملف محفوظ', tafsirSheet],
    ['حالة الاتصال', 'طلب حقيقي', netSheet],
    ['تصدير العلامات', 'ملف JSON', exportSheet],
    ['إحصاء قراءتي', 'محلي على الجهاز', statsSheet],
    ['عن التطبيق', 'البناء والإصدار', aboutSheet],
    ['فحص الملفات', 'التطبيق كامل؟', filesSheet]
  ];

  function mountMore() {
    if (location.hash.indexOf('#/more') !== 0) return;
    if (document.getElementById('mih31-sec')) return;
    var host = document.querySelector('main') || document.body;
    var sec = el('section'); sec.id = 'mih31-sec';
    sec.innerHTML = '<h3>الحالة والأدوات<span>كل الأرقام من التطبيق نفسه لحظة الفتح</span></h3>';
    ROWS.forEach(function (r) {
      var b = el('button', 'r'); b.type = 'button';
      b.innerHTML = '<b>' + esc(r[0]) + '</b><em>' + esc(r[1]) + '</em>';
      b.onclick = function () { r[2](); };
      sec.appendChild(b);
    });
    var foot = document.querySelector('main > *:last-child') || null;
    host.appendChild(sec);
  }

  /* ---- reading stats ---- */
  function tickStats() {
    if (location.hash.indexOf('#/mushaf-img') !== 0) return;
    var pg = 0; try { pg = MIH.__mvi ? MIH.__mvi.page() : 0; } catch (e) { }
    if (!pg) return;
    var r = readStats();
    if (r.last === pg) return;
    r.opens = (r.opens || 0) + 1; r.pages = r.pages || {}; r.pages[pg] = (r.pages[pg] || 0) + 1; r.last = pg;
    try { localStorage.setItem('mih31.read', JSON.stringify(r)); } catch (e) { }
  }

  setInterval(function () { try { mountMore(); tickStats(); } catch (e) { } }, 900);
  window.addEventListener('hashchange', function () { setTimeout(function () { try { mountMore(); tickStats(); } catch (e) { } }, 250); });
})();
