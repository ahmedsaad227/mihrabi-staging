/* MIHRABI image mushaf (behind the switch).
   Pages come from the public mirror of the Madinah 1441H plates.
   The text engine stays untouched and remains the default reader.

   Everything here is self-contained: the top bar, the drawer, the ayah card,
   the player strip, the vertical flow, the zoom and the page download queue.
   Nothing is drawn from memory: the ayah text is the app's Tanzil text, the
   translation is a public-domain one already in the app, and tafsir/word
   meanings are shown as "not available" because no licensed text exists. */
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
    /* a running auto-browse must never survive a reload: a stale flag made every tap on the
       paper read as "stop the run" instead of opening the ayah menu */
    try { var vInit = st(); if (vInit.autoRun) { vInit.autoRun = 0; vInit.auto = 0; save(); } } catch (eInit) { }
    /* the 604 pages ship with the app (pages/NNN.webp). The reader used to pull 843 px
       jpgs from the github.io pages repo, so a phone with no connection - or a slow one -
       got an empty mushaf. Local first, the repo only as a fallback. */
    var BASE = 'https://ahmedsaad227.github.io/mihrabi-mushaf-pages/';
    var LOCAL_PAGES = true;
    var TOTAL = 604, IMG_CACHE = 'mihrabi-mushaf-img';
    var MEM = {}, MEMQ = [];
    var AY = null, AYASK = false, G2S = null;
    var S = MIH.state || (MIH.state = {});
    var esc = MIH.esc || function (x) { return String(x == null ? '' : x); };

    function pad(n) { return ('000' + n).slice(-3); }
    function src(n) { return LOCAL_PAGES ? ('pages/' + pad(n) + '.webp') : (BASE + 'p/' + pad(n) + '.jpg'); }
    function srcRemote(n) { return BASE + 'p/' + pad(n) + '.jpg'; }
    function ar(n) { return MIH.arNum ? MIH.arNum(n) : String(n); }
    function T(a, e) { return (MIH.isAr && !MIH.isAr()) ? e : a; }
    function save() { try { MIH.save(); } catch (e) { } }
    function st() {
      if (!S.mvi || typeof S.mvi !== 'object') S.mvi = {};
      var v = S.mvi;
      if (!v.page) v.page = parseInt(S.mushafImgPage, 10) || 1;
      if (!v.mode) v.mode = 'page';
      if (!v.zoom) v.zoom = 1;
      var tintSaved = null;
      try { tintSaved = localStorage.getItem('mihrabi.mvi.tint'); } catch (e) { }
      if (tintSaved) v.tint = tintSaved; else if (!v.tint) v.tint = 'navy';
      if (typeof v.marks !== 'boolean') v.marks = true;
      if (!v.tr) v.tr = 'yusufali';
      return v;
    }
    function page() { var p = parseInt(st().page, 10) || 1; return p >= 1 && p <= TOTAL ? p : 1; }
    function setPage(p) { p = Math.max(1, Math.min(TOTAL, p)); st().page = p; S.mushafImgPage = p; save(); try { wirdMark(p); } catch (eW) { } }

    /* ---------------- page facts, from the app's own tables ---------------- */
    function pageInfo(p) {
      var P = window.MIH_PAGES, r = P && P.p && P.p[p - 1];
      var printed = GEO && GEO[p] && GEO[p].rows[0];
      var s = printed ? printed[0] : r ? r[0] : 1, a = printed ? printed[1] : r ? r[1] : 1;
      var j = (r && r[2]) || 1;
      if (printed && P && P.j) { for (var k = 0; k < P.j.length; k++) { var start = P.j[k]; if (start[0] < s || start[0] === s && start[1] <= a) j = k + 1; else break; } }
      return { s: s, a: a, j: j };
    }
    function surahName(s) { try { return MIH.surahName(s); } catch (e) { return String(s); } }
    /* the page's own first ayah decides the surah, the same source the ayah menu
       uses: the header can never drift from the plate he is looking at */
    function pageFacts(p) {
      var inf = pageInfo(p), rows = pageAyahs(p);
      if (rows.length && rows[0].s) inf = { s: rows[0].s, a: rows[0].a, j: inf.j };
      return inf;
    }
    function juzName(j) { return T('الجزء ' + ar(j), 'Juz ' + j); }
    /* the surahs a page carries, in reading order */
    function pageSurahs(p) {
      var a = pageInfo(p).s, b = p < TOTAL ? pageInfo(p + 1).s : a;
      var out = [];
      for (var s = a; s <= b; s++) out.push(s);
      return out;
    }
    function firstPageOfSurah(s) {
      if (GEP[s + ':1']) return GEP[s + ':1'];
      if (MIH.pageForAyah) { var p = MIH.pageForAyah(s, 1); if (p) return p; }
      return 1;
    }

    /* ---------------- ayat.json: where each rosette sits on the plate --------- */
    function loadAyat(cb) {
      if (AY) { cb(AY); return; }
      if (AYASK) { setTimeout(function () { loadAyat(cb); }, 120); return; }
      AYASK = true;
      fetch(BASE + 'ayat.json').then(function (r) { return r.json(); }).then(function (j) {
        AY = (j && j.pages) || {};
        cb(AY);
      }).catch(function () { AY = {}; cb(AY); });
    }
    function g2s(g) {
      if (!G2S) {
        G2S = [];
        var q = window.MIH_QURAN;
        if (q && q.a) for (var i = 0; i < q.a.length; i++) G2S[i + 1] = { s: q.a[i][1], a: q.a[i][2] };
      }
      return G2S[g] || null;
    }
    /* ---------------- the printed lines: where the ink actually is ----------------
       The page image is a photograph of paper: most of it is margin. The lines of print
       are already measured for the text view (data/mushaf-lines.json), so the reader uses
       the same measure to decide whether a finger landed on an ayah at all. */
    var LINES = null, linesLoading = false;
    function loadLines() {
      if (LINES || linesLoading) return;
      linesLoading = true;
      fetch('data/mushaf-lines.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        if (j && j['1'] && j['1'].lines) LINES = j;
      }).catch(function () { }).then(function () {
        linesLoading = false;
        /* the cartouches are drawn from this data: once it lands, draw them */
        try { if (q('mvi')) { frameFit(); refreshFlowCartouches(); } } catch (e) { }
      });
    }
    function onInk(p, ix, iy) {
      var L = LINES && LINES[p]; if (!L || !L.lines) return true;   /* no data: never block a tap */
      var n = natSize(p), sx = (L.W ? L.W / n.w : 1), sy = (L.H ? L.H / n.h : 1);
      var x = ix * sx, y = iy * sy, padX = 10, padY = 7;
      for (var i = 0; i < L.lines.length; i++) {
        var l = L.lines[i];
        if (y >= l[0] - padY && y <= l[1] + padY && x >= l[2] - padX && x <= l[3] + padX) return true;
      }
      return false;
    }
    var GEO = null, GEP = {}, GROWS = {}, geometryLoading = false;
    function loadGeometry() {
      loadRosettes();
      if (GEO || geometryLoading) return;
      geometryLoading = true;
      fetch('data/framed-ayahs-v1.json').then(function (r) { if (!r.ok) throw new Error('Geometry unavailable'); return r.json(); }).then(function (j) {
        if (!j || !j.pages || Object.keys(j.pages).length !== TOTAL) return;
        GEO = j.pages;
        GROWS = {};
        Object.keys(GEO).forEach(function (p) { GEO[p].rows.forEach(function (r) { GEP[r[0] + ':' + r[1]] = +p; }); });

        if (q('mvi')) paint();
        /* the two opening pages are so heavily ornamented that the base dataset could not
           register bands there. Their bands are registered separately and merged in. */
        return fetch('data/framed-ayahs-p12.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (sup) {
          if (!sup || !sup.pages) return;
          Object.keys(sup.pages).forEach(function (p) {
            var row = sup.pages[p];
            if (!GEO[p] || !row || !row.rows || !row.image) return;
            GEO[p] = row;
            delete GROWS[p];
          });
          GROWS = {};
          if (q('mvi')) paint();
        }).catch(function () { });
      }).catch(function () { /* use the framed rosette index when offline before first download */ }).then(function () { geometryLoading = false; });
    }
    /* The printed ayah numbers, measured on these plates: one centre per printed rosette, in
       plate pixels. A page the measurement could not be trusted on is absent from the file and
       gets no number at all, never a guessed one. */
    var RP = null, rpLoading = false;
    function loadRosettes() {
      if (RP || rpLoading) return;
      rpLoading = true;
      fetch('data/rosette-points.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (j) { if (j) return j; return fetch('data/rosette-points-' + (window.MIH_BUILD || 'v1') + '.json').then(function (r2) { return r2.ok ? r2.json() : null; }); }).then(function (j) {
        if (!j || !j.pages) return;
        RP = j.pages; GROWS = {};
        if (q('mvi')) paint();
      }).catch(function () { }).then(function () { rpLoading = false; });
    }
    function withRosettes(p, out) {
      var mine = RP[p];
      if (!mine) return out.map(function (r) { return {s: r.s, a: r.a, x: null, y: null, space: 'framed', bands: r.bands || []}; });
      var by = {};
      out.forEach(function (r) { by[r.s + ':' + r.a] = r; });
      return mine.map(function (t) {
        var o = by[t[0] + ':' + t[1]];
        return {s: t[0], a: t[1], x: t[2], y: t[3], space: 'plate', bands: (o && o.bands) || []};
      });
    }
    function pageAyahs(p) {
      if (GROWS[p]) return GROWS[p];
      var out = pageAyahsRaw(p);
      if (RP) out = withRosettes(p, out);
      GROWS[p] = out;
      return out;
    }
    function pageAyahsRaw(p) {
      var old = (AY && AY[p] || []).map(function (r) {
        var x = g2s(r.aya); return {g:r.aya,s:x ? x.s : 0,a:x ? x.a : 0,x:r.x + 15,y:r.y + 21,bands:[]};
      }).filter(function (r) { return r.s; });
      var src = GEO && GEO[p];
      if (!src) return old;
      var n = natSize(p);
      if (src.image[0] !== n.w || src.image[1] !== n.h) return old;
      var out = src.rows.map(function (r) {
        if (r.length >= 4) return {s:r[0],a:r[1],x:r[2],y:r[3],bands:r[4] || []};
        for (var i=0;i<old.length;i++) if (old[i].s===r[0] && old[i].a===r[1]) return old[i];
        return {s:r[0],a:r[1],x:null,y:null,bands:[]};
      });
      return out;
    }

    /* ---------------- the images: cache first, then the network -------------- */
    function keep(p, u) {
      MEM[p] = u; MEMQ.push(p);
      while (MEMQ.length > 30) { var old = MEMQ.shift(); if (old !== p && MEM[old] && MEM[old].indexOf('blob:') === 0) { try { URL.revokeObjectURL(MEM[old]); } catch (e) { } delete MEM[old]; } }
    }
    function getURL(p) {
      if (MEM[p]) return Promise.resolve(MEM[p]);
      return caches.open(IMG_CACHE).then(function (c) { return c.match(src(p)); }).then(function (res) {
        if (!res) return src(p);
        return res.blob().then(function (b) { var u = URL.createObjectURL(b); keep(p, u); return u; });
      }).catch(function () { return src(p); });
    }
    function showPlateFailure(el, p) {
      var host = el.parentElement;
      if (!host) return;
      var note = host.querySelector('.mvi-plate-fail');
      if (note) return;
      note = document.createElement('div');
      note.className = 'mvi-plate-fail';
      note.setAttribute('role', 'status');
      note.textContent = T('تعذّر تحميل الصفحة', 'Page did not load');
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = T('إعادة المحاولة', 'Try again');
      btn.onclick = function () { setPlate(el, p, src(p) + '?retry=' + Date.now()); };
      note.appendChild(btn);
      host.appendChild(note);
    }
    function setPlate(el, p, url) {
      if (!el || el.getAttribute('data-p') !== String(p)) return;
      var key = el.__plateKey = (el.__plateKey || 0) + 1, tries = 0, timer = null;
      function valid() { return el.__plateKey === key && el.getAttribute('data-p') === String(p); }
      function note() { return document.querySelector('.mvi-plate-note'); }
      function clearNote() { var n = note(); if (n) n.parentNode.removeChild(n); }
      /* صفحة مش واصلة ما تسيبش الشاشة بيضا في صمت: علامة واضحة وسط الشاشة،
         وإعادة محاولة تلقائية بفواصل بتطول لحد ما توصل، وتختفي لوحدها أول ما توصل */
      function showNote() {
        if (!valid() || note()) return;
        var n = document.createElement('button');
        n.type = 'button';
        n.className = 'mvi-plate-note';
        n.innerHTML = '<b>' + esc(T('الصفحة لم تصل بعد', 'The page has not arrived')) + '</b>' +
          '<span>' + esc(T('بنحاول تاني… دوس لإعادة المحاولة دلوقتي', 'Retrying… tap to retry now')) + '</span>';
        /* نقول السبب الحقيقي: ملف مش موجود ولا السيرفر رفض الطلب ولا الاتصال اتقطع */
        try {
          fetch(el.currentSrc || el.src, { cache: 'no-store' }).then(function (r) {
            var sp = n.querySelector('span'); if (!sp) return;
            var st = r.status;
            sp.textContent = st === 404 ? T('ملف الصفحة مش موجود على السيرفر', 'That page file is not on the server')
              : (st === 429 || st === 403) ? T('السيرفر رفض الطلب — بنحاول تاني', 'The server refused the request - retrying')
              : T('بنحاول تاني… دوس لإعادة المحاولة دلوقتي', 'Retrying… tap to retry now');
          }).catch(function () {
            var sp = n.querySelector('span'); if (sp) sp.textContent = T('الاتصال اتقطع — بنحاول تاني', 'Connection dropped - retrying');
          });
        } catch (e) { }
        n.onclick = function () { tries = 0; clearTimeout(timer); failed(); };
        document.body.appendChild(n);
      }
      function failed() {
        clearTimeout(timer);
        if (!valid() || !el.isConnected || el.naturalWidth) { clearNote(); return; }
        tries++;
        if (tries >= 2) showNote();
        var delay = Math.min(15000, Math.round(700 * Math.pow(1.7, Math.min(7, tries - 1))));
        timer = setTimeout(function () {
          if (!valid() || !el.isConnected || el.naturalWidth) { clearNote(); return; }
          el.src = src(p) + '?retry=' + Date.now() + '-' + tries;
        }, delay);
      }
      el.onerror = failed;
      el.onload = function () { clearTimeout(timer); tries = 0; if (!valid()) return; clearNote(); paintMarks(); };
      timer = setTimeout(function () { if (!el.naturalWidth) failed(); }, 12000);
      el.src = url;
    }
    function putImg(el, p) {
      /* صورة بتوصل = ارتفاع البلوك ممكن يتغير، فالمواضع المخزنة تتلغى وتتقاس تاني */
      try { FLOWPOS = null; } catch (eFP) { }
      getURL(p).then(function (u) { setPlate(el, p, u); });
    }

    /* ---------------- the download queue (same shape as the audio one) ------- */
    function dl() {
      var v = st();
      if (!v.dl || typeof v.dl !== 'object') v.dl = { state: 'idle', got: 0, total: 0, done: {} };
      if (!v.dl.done) v.dl.done = {};
      return v.dl;
    }
    var dlRunning = false;
    function dlList(what, n) {
      var out = [], p;
      if (what === 'all') { for (p = 1; p <= TOTAL; p++) out.push(p); }
      else if (what === 'juz') { for (p = 1; p <= TOTAL; p++) if ((MIH.juzOfPage ? MIH.juzOfPage(p) : pageInfo(p).j) === n) out.push(p); }
      else if (what === 'surah') {
        var s0 = firstPageOfSurah(n), s1 = n < 114 ? firstPageOfSurah(n + 1) - 1 : TOTAL;
        for (p = s0; p <= s1; p++) out.push(p);
      } else if (what === 'page') { out.push(n); }
      return out;
    }
    function dlRun(what, n) {
      var list = dlList(what, n), d = dl();
      if (!list.length || dlRunning) return;
      dlRunning = true;
      d.state = 'running'; d.total = list.length; d.got = 0; d.what = what; d.n = n; d.err = '';
      save(); paint();
      (function next(i) {
        if (i >= list.length || d.state !== 'running') {
          d.state = d.state === 'running' ? 'done' : d.state; save(); paint(); dlRunning = false; return;
        }
        var p = list[i];
        caches.open(IMG_CACHE).then(function (c) {
          return c.match(src(p)).then(function (hit) {
            if (hit) return hit;
            return fetch(src(p)).then(function (r) {
              if (!r.ok) throw new Error('http ' + r.status);
              return c.put(src(p), r.clone());
            });
          });
        }).then(function () {
          d.done[p] = 1; d.got = i + 1; save(); paint(); next(i + 1);
        }).catch(function (e) {
          d.state = 'failed'; d.err = String((e && e.message) || e); save(); paint(); dlRunning = false;
        });
      })(0);
    }
    function dlStop() { var d = dl(); if (d.state === 'running') { d.state = 'stopped'; save(); paint(); } }
    function dlSummary() {
      var d = dl(), got = Object.keys(d.done || {}).length;
      if (d.state === 'running') return ar(d.got) + ' / ' + ar(d.total);
      if (d.state === 'failed') return T('تعذّر', 'Failed');
      if (d.state === 'stopped') return T('متوقف', 'Stopped');
      return got ? ar(got) + ' / ' + ar(TOTAL) : T('غير منزّل', 'Not saved');
    }

    /* ---------------- the shell ---------------- */
    function bookmarkedOnPage(p) { return marksOn(p).length > 0; }

    MIH.views.mushafImg = function () {
      var v = st();
      /* الصفحة و☰ بس: الشريطين مقفولين من أول رسم، مش بعد التحميل */
      return '<div id="mvi" class="mvi view no-chrome" data-mode="' + esc(v.mode) + '" data-tint="' + esc(v.tint) + '">' +
        '<div class="mvi-top">' +
        '<button class="mvi-ico" data-mvi="menu" aria-label="' + esc(T('قائمة المصحف', 'Mushaf menu')) + '">\u2630</button>' +
        '<div class="mvi-ttl"><b id="mvi-sura"></b><span id="mvi-sub"></span></div>' +
        '<button class="mvi-ico" data-mvi="bm" id="mvi-bm" aria-label="' + esc(T('علامة على هذه الصفحة', 'Bookmark this page')) + '">\u2606</button>' +
        '</div>' +
        '<div class="mvi-stage" id="mvi-stage"></div>' +
        '<div class="mvi-auto2" id="mvi-auto2">' +
        '<button class="a2-b" id="mvi-a2play" data-mvi="a2play" aria-label="' + esc(T('تشغيل التصفح التلقائي', 'Start auto-browse')) + '">\u25B6</button>' +
        '<button class="a2-b" id="mvi-a2set" data-mvi="a2set" aria-label="' + esc(T('مدة قراءة الجزء', 'Juz reading time')) + '">\u2699</button>' +
        '<span class="a2-mini" id="mvi-a2mini" hidden>' +
        '<button type="button" data-a2step="-1" aria-label="' + esc(T('أقل', 'Less')) + '">\u2212</button>' +
        '<b id="mvi-a2minv">' + ar(30) + '</b>' +
        '<button type="button" data-a2step="1" aria-label="' + esc(T('أكثر', 'More')) + '">+</button></span>' +
        '<button class="a2-b a2-stop" id="mvi-a2stop" data-mvi="a2stop" aria-label="' + esc(T('إيقاف التصفح التلقائي', 'Stop auto-browse')) + '">\u23F8</button>' +
        '<div class="a2-arrows" id="mvi-larrows" style="display:none;flex-direction:column;gap:10px;margin-top:4px">' +
        '<button class="a2-b" data-mvi="lnext" aria-label="' + esc(T('الصفحة التالية', 'Next page')) + '">\u2039</button>' +
        '<button class="a2-b" data-mvi="lprev" aria-label="' + esc(T('الصفحة السابقة', 'Previous page')) + '">\u203A</button>' +
        '</div>' +
        '</div>' +
        '<div class="mvi-bars" id="mvi-bars">' +
        '<div class="mvi-nav" id="mvi-nav">' +
        '<button class="mvi-seg" data-mvi="seg" data-seg="surah"><span></span></button>' +
        '<button class="mvi-seg on" data-mvi="seg" data-seg="page"><span></span></button>' +
        '<button class="mvi-seg" data-mvi="seg" data-seg="juz"><span></span></button>' +
        '<div class="mvi-step"><button data-mvi="stepb" aria-label="' + esc(T('خطوة للخلف', 'Step back')) + '">\u203A</button>' +
        '<button data-mvi="stepf" aria-label="' + esc(T('خطوة للأمام', 'Step forward')) + '">\u2039</button></div>' +
        '</div>' +
        '<div class="mvi-play" id="mvi-play">' +
        '<button class="mvi-rec" data-mvi="reciter"><span id="mvi-recname"></span></button>' +
        '<button class="mvi-pb2" data-mvi="aprev" aria-label="' + esc(T('الآية السابقة', 'Previous ayah')) + '">\u23EE</button>' +
        '<button class="mvi-pb" data-mvi="aplay" id="mvi-aplay" aria-label="' + esc(T('تشغيل', 'Play')) + '">\u25B6</button>' +
        '<button class="mvi-pb2" data-mvi="anext" aria-label="' + esc(T('الآية التالية', 'Next ayah')) + '">\u23ED</button>' +
        '<span class="mvi-pg" id="mvi-pg"></span>' +
        '<button class="mvi-pb2" data-mvi="pset" aria-label="' + esc(T('إعدادات الاستماع', 'Listening settings')) + '">\u2699</button>' +
        '</div></div>' +
        '<div class="mvi-aprog" id="mvi-aprog" hidden><i></i></div>' +
        '<div class="mvi-veil" id="mvi-veil" data-mvi="veil" hidden></div>' +
        '<aside class="mvi-dw" id="mvi-dw" hidden></aside>' +
        '<div class="mvi-card" id="mvi-card" hidden></div>' +
        '<div class="mvi-toast" id="mvi-toast" hidden></div>' +
        '<button class="mvi-fab" id="mvi-fab" data-mvi="menu" aria-label="' + esc(T('قائمة المصحف', 'Mushaf menu')) + '">\u2630</button>' +
        '<style>' +
        /* الصفحة و☰ بس: مفيش شريط فوق ولا تحت، والقائمة زر عايم فوق الصفحة */
        '#mvi.no-chrome .mvi-top{display:none!important}#mvi.no-chrome .mvi-bars{display:none!important}' +
        '#mvi .mvi-fab{position:fixed;top:calc(env(safe-area-inset-top,0px) + 10px);inset-inline-start:10px;z-index:7;width:44px;height:44px;border-radius:15px;border:1px solid #d9b45b66;background:rgba(18,34,52,.86);color:#f4efe2;font-size:20px;line-height:1;display:grid;place-items:center;cursor:pointer;backdrop-filter:blur(6px);box-shadow:0 6px 18px rgba(0,0,0,.22)}' +
        '#mvi .mvi-auto2{display:flex;align-items:center;justify-content:center;gap:16px;padding:5px 0 7px;flex:0 0 auto;position:absolute;left:0;right:0;bottom:calc(6px + env(safe-area-inset-bottom,0px));z-index:9}' +
        '#mvi .mvi-auto2 .a2-b{width:44px;height:44px;border-radius:50%;border:1px solid #d9b45b66;background:rgba(18,34,52,.9);color:#f4efe2;font-size:17px;line-height:1;display:flex;align-items:center;justify-content:center;padding:0}' +
        '#mvi .mvi-auto2 .a2-b.on{background:#A2804F;border-color:#D7B47A;color:#FFF3DF}' +
        /* الأفقي: التشغيل والإعدادات في صفين كاملين، والسهمين جانب بعض */
        '#mvi.ah-scroll .mvi-auto2 > #mvi-a2play,#mvi.ah-scroll .mvi-auto2 > #mvi-a2set{grid-column:1 / -1;width:36px;height:36px;font-size:14px}' +
        '#mvi.ah-scroll #mvi-larrows{grid-column:1 / -1;flex-direction:row;gap:8px;width:auto;height:auto}' +
        '#mvi.ah-scroll #mvi-larrows .a2-b{width:24px;height:24px;font-size:12px}' +
        '#mvi .mvi-auto2 .a2-b:active{transform:scale(.96)}' +
        '#mvi .a2-b.a2-stop{display:none}' +
        '#mvi .a2-mini{display:inline-flex;align-items:center;gap:2px;height:32px;padding:0 2px;border-radius:12px;border:1px solid #d9b45b66;background:rgba(18,34,52,.92);color:#F4E9CC;vertical-align:middle}' +
        '#mvi .a2-mini[hidden]{display:none}' +
        '#mvi .a2-mini button{width:26px;height:26px;border:0;border-radius:8px;background:#ffffff14;color:#F4E9CC;font:700 15px/1 Cairo,sans-serif;padding:0}' +
        '#mvi .a2-mini b{min-width:22px;text-align:center;font:700 13px/1 Cairo,sans-serif;color:#FFF3DF}' +
        '#mvi .mvi-auto2.running #mvi-a2set{display:none}' +
        '#mvi .mvi-auto2.running #mvi-a2play{display:flex;background:#A2804F;border-color:#D7B47A;color:#FFF3DF}' +
        '#mvi .mvi-auto2.running .a2-b.a2-stop{display:none}' +
        '#mvi-a2sheet .a2s-row{display:flex;align-items:center;justify-content:center;gap:18px;margin:6px 0 10px}' +
        '#mvi-a2sheet .a2s-row button{width:46px;height:46px;border-radius:14px;border:1px solid #ffffff26;background:#ffffff0d;color:#F4E9CC;font:700 22px/1 Cairo,sans-serif}' +
        '#mvi-a2sheet .a2s-row b{min-width:96px;text-align:center;font:700 20px/1.2 Cairo,sans-serif;color:#FFF3DF}' +
        '#mvi-a2sheet .a2s-f{display:flex;justify-content:center;margin-top:4px}' +
        '#mvi-a2sheet .a2s-f button{padding:10px 26px;border-radius:12px;border:0;background:#A2804F;color:#FFF3DF;font:700 15px/1 Cairo,sans-serif}' +
        '#mvi-a2sheet{position:absolute;left:12px;right:12px;top:50%;transform:translateY(-50%);z-index:12;background:#122234;border:1px solid var(--mv-line);border-radius:16px;padding:10px 12px 12px;max-height:60vh;overflow:auto;box-shadow:0 10px 28px rgba(0,0,0,.45)}' +
        '#mvi-a2sheet .a2s-h{font:700 13px/1.4 Cairo,sans-serif;color:#F4E9CC;margin:2px 0 9px;text-align:center}' +
        '#mvi-a2sheet .a2s-g{display:grid;grid-template-columns:repeat(5,1fr);gap:6px}' +
        '#mvi-a2sheet .a2s-g button{padding:9px 0;border-radius:10px;border:1px solid #ffffff1f;background:#ffffff0d;color:#F4E9CC;font:700 13px/1 Cairo,sans-serif}' +
        '#mvi-a2sheet .a2s-g button.on{background:#A2804F;border-color:#D7B47A;color:#FFF3DF}' +
        '#mvi.no-fab .mvi-fab{display:none}' +
        /* ☰ بيخف بحركة ناعمة بدوسة على الصفحة، ويرجع بدوسة تانية أو بدوسة على مكانه */
        '#mvi .mvi-fab{transition:opacity .22s ease,transform .22s ease}' +
        '#mvi.fab-away .mvi-fab{opacity:0;transform:translateY(-8px);pointer-events:none}' +
        /* خط التقدم الذهبي ٣px فوق */
        '#mvi .mvi-aprog{position:absolute!important;top:0!important;bottom:auto!important;left:0!important;width:100%!important;height:3px!important;background:rgba(255,255,255,.14);z-index:6;pointer-events:none;border-radius:0}' +
        '#mvi .mvi-aprog i{display:block;height:100%;background:#d9b45b;border-radius:0}' +
        /* في العرض الأفقي الصفحة بتتوسّط، فالفراغ على الجنبين ياخد لون محيط الصفحة
           نفسه بدل ما يبان مستطيل أبيض بلون تالت */
        '#mvi.ah-framed{--ah-fw:0px;--ah-fh:0px;--ah-fx:0px;--ah-fy:0px;--ah-ix:0px;--ah-iy:0px;--ah-iw:0px;--ah-ih:0px;--ah-bt:0px;--ah-bb:0px}' +
        '#mvi .ah-fr{display:none}' +
        '#mvi.ah-framed .ah-fr{display:block;position:absolute;left:0;top:0;width:100%;height:100%;z-index:7;pointer-events:none}' +
        '#mvi.ah-framed .ah-fr>img{display:none}' +
        /* الشريط العلوي والسفلي بيتقصّوا من صورة الفريم نفسها: الزخرفة تخرج برّه الشاشة،
           وأما الشريط اللي فيه اسم السورة والأرقام يفضل كامل. الصفحة بتاخد العرض كله */
        '#mvi .ah-band{display:none}' +
        '#mvi.ah-framed .ah-band{display:block;position:absolute;left:0;right:0;overflow:hidden;z-index:6;pointer-events:none}' +
        '#mvi.ah-framed .ah-band>img{position:absolute;display:block;max-width:none;max-height:none;margin:0}' +
        '#mvi.ah-framed .ah-band-top{top:0;height:var(--ah-bt)}' +
        '#mvi.ah-framed .ah-band-bot{top:calc(var(--ah-vh) - var(--ah-bb));height:var(--ah-bb)}' +
        '#mvi .ah-plate{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);height:100%;aspect-ratio:750/1195;pointer-events:none;z-index:50}' +
        '#mvi .ah-plate .ah-ct{position:absolute;display:flex;align-items:center;justify-content:center;pointer-events:none}' +
        '#mvi .ah-plate .ah-ct>img{position:absolute;left:0;top:0;width:100%;height:100%;display:block}' +
        '#mvi .ah-plate .ah-ct>b{position:relative;z-index:1}' +
        '#mvi .ah-plate .ah-ct b{font-family:\'Reem Kufi\',Cairo,sans-serif;font-weight:700;color:#1E1206;line-height:1;white-space:nowrap;direction:rtl;' +
          'font-size:calc(var(--pw,100vw) * var(--bw,0.25) * var(--k,0.7))}' +
        '#mvi[data-mode="flow"] .mvi-blk .ah-plate{height:100%}' +
        '#mvi[data-mode="flow"] .mvi-blk .ah-ct b{font-size:calc(100vw * var(--bw,0.25) * var(--k,0.7))}' +
        '#mvi.ah-framed .ah-su,#mvi.ah-framed .ah-pn{position:absolute;left:0;right:0;display:flex;align-items:center;justify-content:center;text-align:center;font-family:\'Reem Kufi\',\'Cairo\',sans-serif;font-weight:700;color:#1E1206;font-size:calc(var(--ah-fh)*0.0345);letter-spacing:0;line-height:1;white-space:nowrap;overflow:hidden;direction:rtl;text-shadow:0 1px 0 rgba(255,255,255,.35)}' +
        '#mvi.ah-framed .ah-su{top:calc(var(--ah-bt)*0.50);height:max(18px,calc(var(--ah-bt)*0.34));left:calc(var(--ah-fw)*0.39);right:calc(var(--ah-fw)*0.39);font-size:calc(var(--ah-bt)*0.44);font-family:Cairo,\'Reem Kufi\',sans-serif;font-weight:700}' +
        /* الجزء والحزب: سطر صغير ذهبي جوّه كارتوش اسم السورة، تحت الاسم — مفيش صناديق على الفريم */
        '#mvi.ah-framed .ah-js{display:none!important}' +
        '#mvi.ah-framed .ah-pn{top:calc(var(--ah-vh) - var(--ah-bb) + var(--ah-bb)*0.20);height:calc(var(--ah-bb)*0.60);font-size:calc(var(--ah-bb)*0.54)}' +
        '#mvi.ah-framed .ah-jz,#mvi.ah-framed .ah-hz{position:absolute;top:calc(var(--ah-bt)*0.50);height:max(18px,calc(var(--ah-bt)*0.34));display:flex;align-items:center;' +
        'font-family:Cairo,\'Reem Kufi\',sans-serif;font-weight:700;color:#8A6A2A;line-height:1;white-space:nowrap;direction:rtl;pointer-events:none;z-index:2;' +
        'box-sizing:border-box;overflow:hidden;padding:0;justify-content:center;' +
        /* كارتوش مصغّر بنفس منحنى كارتوش رقم الصفحة: مستطيل بحد ذهبي رفيع وطرف مدبب صغير
           من الناحيتين، وورق الصفحة الكريمي جوّه — معلومات ثانوية، أهدى حاجة في الشريط */
        /* الجزء والحزب على الميداليتين الزرقاوين على جنب الكارتوش: حبر كريمي بظل خفيف،
           مش شريحة بيضا فوق الزخرفة — الكتابة تتقرا والزخرفة تفضل باينة */
        /* جوّه الكارتونة الكريمية نفسها: حبر غامق على ورق الصفحة، زي اسم السورة بالظبط */
        'font-size:calc(var(--ah-bt)*0.24);color:#1E1206;text-shadow:0 1px 0 rgba(255,255,255,.35)}' +
        '#mvi.ah-framed .ah-jz,#mvi.ah-framed .ah-hz{z-index:3}' +
        '#mvi.ah-framed .ah-su{z-index:1}' +
        /* الحقل الداخلي للميداليتين بيتفضّى كريمي بالماسك اللي على مقاس الفريم الأصلي،
           والحد الذهبي والزخرفة اللي برّه بيفضلوا زي ما هم */
        '#mvi.ah-framed .ah-fld{position:absolute;display:none;pointer-events:none;background:#FFFFFF;z-index:1;' +
        '-webkit-mask-image:url(medallion-field-mask.png);mask-image:url(medallion-field-mask.png);' +
        '-webkit-mask-size:100% 100%;mask-size:100% 100%;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat}' +
        '#mvi .mvi-plate-note,#mvi-plate-note{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:60;display:flex;flex-direction:column;gap:4px;align-items:center;padding:14px 20px;border-radius:16px;border:1px solid #B8933F;background:#FBF3E2;color:#1E1206;font:inherit;text-align:center;box-shadow:0 10px 26px rgba(12,22,32,.28);cursor:pointer}' +
        '#mvi .mvi-plate-note b,#mvi-plate-note b{font-size:14.5px}' +
        '#mvi .mvi-plate-note span,#mvi-plate-note span{font-size:12px;opacity:.75}' +
'#mvi.ah-framed .ah-jz{right:calc(var(--ah-fw)*0.272)}' +
        /* ☰ جوّه الكارتونة اليمين، عند الحد الداخلي لمربّع الجزء: منطقة لمس ٤٤×٤٤
           شفافة، والدايرة البصرية ٣٠ جوّاها — فما بتزحمش النص وما بتغطيهوش */
        '#mvi.ah-framed .mvi-fab{width:44px;height:44px;min-width:44px;min-height:44px;top:0;inset-inline-start:auto;right:auto;left:0;padding:0;border:0;border-radius:0;background:transparent;box-shadow:none;backdrop-filter:none;color:#F4EFE2;font-size:18px;line-height:1;z-index:8;' +
        'background-image:radial-gradient(circle at 50% 50%,rgba(18,34,52,.92) 0 13.5px,rgba(217,180,91,.55) 13.5px 15px,rgba(0,0,0,0) 15px)}' +
        '#mvi.ah-framed .ah-hz{left:calc(var(--ah-fw)*0.272)}' +
        '#mvi.ah-framed[data-mode="page"] .mvi-fit{position:absolute!important;left:var(--ah-ix)!important;top:var(--ah-iy)!important;width:var(--ah-iw)!important;height:var(--ah-ih)!important;display:block!important;z-index:4!important}' +
        '#mvi.ah-framed[data-mode="page"] .mvi-stage:not(.is-zoom) .mvi-cell,#mvi.ah-framed[data-mode="page"] .mvi-cell{position:absolute!important;inset:0!important;padding:0!important;box-sizing:border-box!important;overflow:hidden!important;height:100%!important}' +
        '#mvi.ah-framed[data-mode="page"] .mvi-stage:not(.is-zoom) .mvi-cell img,#mvi.ah-framed[data-mode="page"] .mvi-cell img{width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;object-fit:contain!important;transform:none!important;margin:0!important}' +
        /* الأفقي: الصفحة بتاخد العرض كله وبتبقى أطول من الشاشة، فبتتقرأ بالسكرول جوّه نافذتها */
        '#mvi.ah-framed[data-mode="page"].ah-scroll .mvi-fit{overflow-y:auto!important;overflow-x:hidden!important;-webkit-overflow-scrolling:touch!important;touch-action:pan-y!important}' +
        '#mvi.ah-framed[data-mode="page"].ah-scroll .mvi-cell{inset:0 0 auto 0!important;height:var(--ah-ph)!important}' +
        '#mvi.ah-framed[data-mode="page"].ah-scroll .mvi-cell img{width:100%!important;height:100%!important;object-fit:fill!important}' +
        '#mvi.ah-framed[data-mode="flow"] .mvi-blk{content-visibility:auto;contain-intrinsic-size:auto 620px}' +
        /* وضع ليلي لصفحة المصحف: الورق يبقى داكن والحبر فاتح، والنص يفضل مقروء */
        'html[data-theme="dark"] #mvi.ah-framed[data-mode="page"] .mvi-cell img{filter:invert(1) hue-rotate(180deg) contrast(.9) brightness(.95)!important}' +
        /* the paper-coloured patch that covers a printed surah name must invert with the
           page, or it stays a white block on the night page */
        'html[data-theme="dark"] #mvi.ah-framed[data-mode="page"] .ah-cv{filter:invert(1) hue-rotate(180deg) contrast(.9) brightness(.95)!important}' +
        /* علامة الحفظ: لسان في شريط الفريم بره الصفحة، ومفيش أي علامة فوق رقم الآية */
        '#mvi .mvi-numhit[data-marked="1"] .mvi-glow{display:none!important}' +
        /* المرجعية على الرقم نفسه: الرقم المطبوع بيتغطى بورق الصفحة، ومكانه بيقعد مصحف
           صغير (كحلي/ذهبي مطفي) بنفس الحجم — ما بيغطيش كلمة ولا بيزحزح سطر */
        '.mvi-numhit .mvi-bk{display:none!important;position:absolute;left:50%;top:50%;width:60%;height:60%;transform:translate(-50%,-50%);pointer-events:none;z-index:2;background:url(bookmark-medallion.png) center/contain no-repeat;filter:drop-shadow(0 1px 2px rgba(0,0,0,.35))}' +
        
        '.mvi-numhit[data-marked="1"] .mvi-bk{display:block!important}' +
        '.mvi-numhit[data-marked="1"]::before{content:"";position:absolute;left:50%;top:50%;width:46%;height:46%;transform:translate(-50%,-50%);border-radius:50%;z-index:1;' +
          'background:radial-gradient(circle,#FAF3E1 0 56%,rgba(250,243,225,.95) 72%,rgba(250,243,225,0) 100%)}' +
        'html[data-theme="dark"] .mvi-numhit .mvi-bk{filter:drop-shadow(0 1px 1.5px rgba(0,0,0,.45))}' +
        'html[data-theme="dark"] .mvi-numhit[data-marked="1"]::before{background:radial-gradient(circle,#1C1913 0 56%,rgba(28,25,19,.95) 72%,rgba(28,25,19,0) 100%)}' +
        
        '#mvi-mkbar{position:absolute;left:14px;bottom:30px;display:flex;align-items:center;gap:6px;z-index:7;pointer-events:none;direction:rtl}' +
        '#mvi-mkbar img{width:18px;height:18px;display:block}' +
        '#mvi-mkbar b{font-size:13px;font-weight:600;color:#122234;white-space:nowrap}' +
        /* الآية اللي بيتدوس على سطرها بتتظلل بإطار ذهبي رفيع على شكلها على السطور (موكاب ج) */
        '.mvi-hl-band{position:absolute;display:block;box-sizing:border-box;pointer-events:none;border:1.3px solid rgba(176,138,56,.9);border-radius:999px}' +
        'html[data-theme="dark"] .mvi-hl-band{border-color:rgba(215,180,122,.95)}' +
        /* رأسي: اللسان لازم يتقري على الفريم الزخرفي — شيب فاتح صغير وظل يفصله عن الرسومات،
           والرقم مكتوب جنب الميدالية، والحجم أكبر من النقطة اللي كانت بتغرق في الزخرفة */
        /* اللسان قاعد على الفريم مش على الورقة، فالخلفية الكريمي تفضل زي ما هي في الليل كمان */
        '#mvi.ah-framed:not(.ah-scroll) #mvi-mkbar{left:auto;right:14px;bottom:calc((var(--ah-bb) - 36px)/2);z-index:9;gap:7px;' +
          'background:rgba(247,241,228,.97);border:1px solid rgba(184,134,43,.8);border-radius:999px;' +
          'padding:5px 9px 5px 7px;box-shadow:0 2px 9px rgba(6,14,24,.38)}' +
        '#mvi.ah-framed:not(.ah-scroll) #mvi-mkbar img{width:24px;height:24px}' +
        '#mvi.ah-framed:not(.ah-scroll) #mvi-mkbar b{font-size:14px;font-weight:700;color:#1B2B3A;line-height:1}' +
        /* في الأفقي الصفحة بتاخد العرض كله والشريط السفلي واقع فوقها، فاللسان بيقعد في
           العمود الكريم على اليمين تحت الأزرار — بره الصفحة تمامًا */
        '#mvi.ah-scroll #mvi-mkbar{left:auto;right:6px;top:36px;bottom:auto;font-size:10.5px}' +
        '#mvi.ah-framed[data-mode="flow"] #mvi-mkbar{display:none}' +
        'html[data-theme="dark"] #mvi .mvi-stage{background:#0E1A24!important}' +
        'html[data-theme="dark"] #mvi.ah-framed .mvi-fit{background:#0E1A24!important}' +
        /* تعتيم الشاشة جوّه القارئ: طبقة سوداء شفافة فوق كل حاجة، محفوظة مع حالته */
        '#mvi-dim{position:fixed;inset:0;background:#000;pointer-events:none;z-index:2147483000;opacity:0;transition:opacity .15s}' +
        '#mvi.ah-framed[data-mode="flow"] .ah-fr{display:none}' +
        '#mvi.ah-framed[data-mode="flow"] .ah-band{display:none}' +
        '#mvi .mvi-blk .ah-fimg,#mvi .mvi-blk .ah-fsu,#mvi .mvi-blk .ah-fpn{display:none}' +
        '#mvi[data-mode="flow"] .mvi-blk{position:relative;aspect-ratio:672/1343!important;height:auto!important;padding:0!important;overflow:hidden}' +
        '#mvi[data-mode="flow"] .mvi-blk .mvi-pl{position:absolute!important;left:0!important;top:11.384%!important;width:100%!important;height:76.86%!important;line-height:0;overflow:hidden}' +
        '#mvi[data-mode="flow"] .mvi-blk .mvi-pl>img{width:100%!important;height:100%!important;object-fit:cover!important;display:block}' +
        '#mvi[data-mode="flow"] .mvi-blk .ah-fimg{display:block;position:absolute;left:0;right:0;top:-3.943%;width:100%;height:107.664%;pointer-events:none;z-index:3}' +
        '#mvi[data-mode="flow"] .mvi-blk .ah-fsu,#mvi[data-mode="flow"] .mvi-blk .ah-fpn{display:flex;position:absolute;left:0;right:0;align-items:center;justify-content:center;font-family:\'Reem Kufi\',Cairo,sans-serif;font-weight:700;color:#1E1206;line-height:1;white-space:nowrap;pointer-events:none;z-index:4;direction:rtl}' +
        '#mvi[data-mode="flow"] .mvi-blk .ah-fsu{top:5.692%;height:5.114%;font-size:calc(8.05vw * var(--fs,1))}' +
        '#mvi[data-mode="flow"] .mvi-blk .ah-fpn{top:89.024%;height:5.006%;font-size:7.86vw}' +
        '#mvi[data-mode="flow"] .mvi-blk .mvi-med,#mvi[data-mode="flow"] .mvi-blk .mvi-med span{display:none!important}' +
        '</style>' +
        '</div>';
    };

    /* ---------------- chrome ---------------- */
    function q(id) { return document.getElementById(id); }
    function toast(msg) {
      var t = q('mvi-toast'); if (!t) return;
      t.textContent = msg; t.hidden = false; t.classList.add('on');
      clearTimeout(t.__t); t.__t = setTimeout(function () { t.classList.remove('on'); t.hidden = true; }, 1900);
    }
    function paint() {
      /* the tap test reads the printed lines; without them the first tap on an ayah does
         nothing at all (it only starts the load). Ask for them when the page is drawn. */
      try { loadLines(page()); } catch (ePL) { }
      if (q('mvi')) setTimeout(autoUI, 0);
      if (q('mvi')) setTimeout(autoProg, 0);
      var root = q('mvi'); if (!root) return;
      var p = page(), inf = pageFacts(p), v = st();
      /* الوضع اللي على الشاشة هو الأصل: الحفظ ممكن يرجّع نسخة قديمة مكتوب فيها page،
         وساعتها أي إعادة رسم (علامة، مفضلة، أي حاجة) كانت بترجّع القارئ لأول الصفحة */
      var liveMode = root.getAttribute('data-mode');
      if (liveMode && liveMode !== v.mode) v.mode = liveMode;
      root.setAttribute('data-mode', v.mode);
      try { frameFit(); } catch (eF) { }
      root.setAttribute('data-tint', v.tint);
      applyTint(root, v.tint);
      var su = q('mvi-sura'), sub = q('mvi-sub');
      if (su) su.textContent = surahName(inf.s);
      if (sub) sub.textContent = T('صفحة ' + ar(p) + ' · ' + juzName(inf.j), 'Page ' + p + ' · ' + juzName(inf.j));
      var bm = q('mvi-bm');
      if (bm) { var on = bookmarkedOnPage(p); bm.textContent = on ? '\u2605' : '\u2606'; bm.classList.toggle('on', on); }
      var seg = root.querySelectorAll('[data-mvi="seg"]');
      for (var i = 0; i < seg.length; i++) {
        var k = seg[i].getAttribute('data-seg'), sp = seg[i].querySelector('span');
        if (!sp) continue;
        if (k === 'surah') sp.textContent = surahName(inf.s);
        else if (k === 'page') sp.textContent = ar(p);
        else sp.textContent = ar(inf.j);
      }
      var pg = q('mvi-pg');
      if (pg) pg.textContent = ar(p) + ' / ' + ar(TOTAL);
      var rn = q('mvi-recname');
      if (rn) rn.textContent = recName();
      var ap = q('mvi-aplay');
      if (ap) { var pl = MIH.ayahPlaying && MIH.ayahPlaying(); ap.textContent = (pl && !pl.paused) ? '\u23F8' : '\u25B6'; }
      if (v.mode === 'flow') { flowSync(); holdFlowTop(); }
      paintMarks();
      if (root.__dw) drawDrawer();
    }
    function recName() {
      var id = (S && S.ayahReciter) || 'ar.alafasy', list = MIH.ayahReciters || [];
      for (var i = 0; i < list.length; i++) if (list[i][0] === id) return (MIH.isAr && !MIH.isAr()) ? (list[i][3] || list[i][2]) : list[i][2];
      return T('مشاري العفاسي', 'al-Afasy');
    }

    /* ---------------- the official frame (Ahmed's own) ---------------- */
    /* One image, 672x1447, with an empty cartouche top and bottom. The printed page sits
       inside its window, the surah name goes in the top cartouche and the page number in
       the bottom one. The window is 0.6360 and the plate 0.6276, so the plate is fitted by
       height: a hair of margin at each side, and not one printed line is cut. */
    var FRAME_ASPECT = 672 / 1447, FR_IN = { x: 0.0104167, y: 0.1423635, w: 0.9776786, h: 0.7138908 };
    function surahsStartingOn(p) {
      var out = [];
      if (!MIH.pageForAyah) return out;
      for (var s = 1; s <= 114; s++) { try { if (MIH.pageForAyah(s, 1) === p) out.push(s); } catch (e) { } }
      return out;
    }
    /* the cartouche is a fixed cream shape: the word has to sit inside it, so the size
       is the largest that still fits this page's name - big, but never spilling over */
    /* نص أي شارة بيتقاس على عرض خانته بالظبط، فمستحيل يتعدى حدوده أو يزحم اللي جنبه */
    function fitPill(el, boxW, maxPx) {
      try { window.__fp = (window.__fp || []); window.__fp.push([el ? el.id : 'null', Math.round(boxW), Math.round(maxPx)]); } catch (e0) { }
      if (!el || !(boxW > 0)) return;
      var txt = el.textContent || '';
      var cv = fitPill._c || (fitPill._c = document.createElement('canvas'));
      var ctx = cv.getContext('2d');
      function measure(px) { ctx.font = '700 ' + px.toFixed(1) + 'px "Reem Kufi", Cairo, sans-serif'; return ctx.measureText(txt).width; }
      var avail = boxW * 0.86;
      var size = Math.min(maxPx || 40, boxW * 0.9);
      var w = measure(size);
      if (w > avail && w > 0) size = size * avail / w;
      size = Math.max(10, size);
      el.style.fontSize = size.toFixed(1) + 'px';
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () {
        try { var w2 = measure(parseFloat(el.style.fontSize) || size); if (w2 > avail && w2 > 0) el.style.fontSize = Math.max(10, (parseFloat(el.style.fontSize) || size) * avail / w2).toFixed(1) + 'px'; } catch (e) { }
      });
    }
    function fitCartouche(el, fw, ratio) {
      if (!el) return;
      var avail = fw * 0.45 * 0.92, max = Math.max(14, (fw / 0.4645) * ratio);
      var cv = fitCartouche._c || (fitCartouche._c = document.createElement('canvas'));
      var ctx = cv.getContext('2d');
      function measure(px) { ctx.font = '700 ' + px.toFixed(1) + 'px "Reem Kufi", Cairo, sans-serif'; return ctx.measureText(el.textContent || '').width; }
      var size = max, w = measure(size);
      if (w > avail && w > 0) size = Math.max(15, max * avail / w);
      el.style.fontSize = size.toFixed(1) + 'px';
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () {
        try { var w2 = measure(parseFloat(el.style.fontSize) || size); if (w2 > avail && w2 > 0) el.style.fontSize = Math.max(15, (parseFloat(el.style.fontSize) || size) * avail / w2).toFixed(1) + 'px'; } catch (e) { }
      });
    }
    /* how much of the base cartouche size this name needs: the cream shape is 0.45 of the
       frame width, and both the text and the shape scale with the screen, so one ratio
       per name is enough for every width */
    var CARTOUCHE_REF = 474.8;
    /* the printed line is narrow: the name has to sit inside the plaque's cream area,
       which is about 0.72 of its width */
    function cartoucheFit(label) {
      try {
        var cv = cartoucheFit._c || (cartoucheFit._c = document.createElement('canvas'));
        var ctx = cv.getContext('2d');
        ctx.font = '700 100px "Reem Kufi", Cairo, sans-serif';
        var w = ctx.measureText(label || '').width;
        return w > 0 ? (72 / w).toFixed(4) : 0.7;
      } catch (e) { return 0.7; }
    }
    function cartoucheScale(label) {
      try {
        var cv = cartoucheScale._c || (cartoucheScale._c = document.createElement('canvas'));
        var ctx = cv.getContext('2d');
        ctx.font = '700 100px "Reem Kufi", Cairo, sans-serif';
        var w = ctx.measureText(label || '').width;
        return w > 0 ? Math.min(1, CARTOUCHE_REF / w).toFixed(3) : 1;
      } catch (e) { return 1; }
    }
    /* the printed surah line inside the page: an ink line with no ayah words, narrow and
       centred, sitting right above the basmala. The reader wants the frame's cartouche there
       instead of the small printed name - over that line only, never over a verse. */
    /* the ink geometry of every page, one file: the cartouches need it before the
       per-page word chunks are around */
    var GEO = null, GEOP = null;
    function loadGeo() {
      if (GEO || GEOP) return;
      GEOP = [];
      fetch('data/mushaf-lines.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        GEO = j || {};
      }).catch(function () { GEO = {}; }).then(function () {
        GEOP = null;
        try { if (q('mvi')) { frameFit(); refreshFlowCartouches(); } } catch (e) { }
      });
    }
    var CARTO = null, CARTOLOAD = false;
    function loadCarto() {
      if (CARTO || CARTOLOAD) return; CARTOLOAD = true;
      fetch('data/cartouche-boxes.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        CARTO = j || {};
      }).catch(function () { CARTO = {}; }).then(function () {
        try { if (q('mvi')) { frameFit(); refreshFlowCartouches(); } } catch (e) { }
      });
    }
    /* the printed surah line inside the page, as boxes over the plate (750x1195):
       precomputed from the ink geometry so nothing depends on a chunk being loaded */
    function headerBoxes(p) {
      if (!CARTO) { loadCarto(); return []; }
      var b = CARTO[p] || CARTO[String(p)]; if (!b) return [];
      var out = [];
      for (var i = 0; i < b.length; i++) out.push({ x0: b[i][0], y0: b[i][1], x1: b[i][2], y1: b[i][3] });
      return out;
    }
    function refreshFlowCartouches() {
      var flow = q('mvi-flow'); if (!flow) return;
      var blks = flow.querySelectorAll('.mvi-blk');
      for (var i = 0; i < blks.length; i++) {
        var pl = blks[i].querySelector('.mvi-pl'); if (!pl || pl.querySelector('.ah-plate')) continue;
        var html = cartoucheHTML(+blks[i].getAttribute('data-p'));
        if (html) { var box = document.createElement('div'); box.innerHTML = html; pl.appendChild(box.firstChild); }
      }
    }
    function cartoucheHTML(p) {
      var boxes = headerBoxes(p); if (!boxes.length) return '';
      var starts = surahsStartingOn(p), names = [];
      for (var i = 0; i < starts.length; i++) names.push('سورة ' + surahName(starts[i]));
      /* only a surah that really begins on this page gets a cartouche: a page that carries
         on with the same surah has no header line of its own to cover */
      if (!names.length) return '';
      if (boxes.length > names.length) boxes = boxes.slice(0, names.length);
      var h = '';
      for (var j = 0; j < boxes.length; j++) {
        var b = boxes[j], nm = names[j];
        /* السورة الأولى في الصفحة اسمها فوق في كارتونة الفريم — جوّه الصفحة بنغطي
           سطرها المطبوع بمساحة من لون الورق نفسه، بدون إطار ولا ظل، عشان ميبقاش
           فيه اسم بالخط العادي ولا كارتونة فاضية معلّقة */
        if (j === 0) {
          /* حدود الحبر الحقيقية + لون الورق المقاس من البكسل المجاور (في ملف المربعات) */
          var col = b[4] || '#ffffff';
          /* سطر الاسم لو في أول الصفحة، اللي فوقه ورق فاضي — الغطا يطلع لحد أول الصفحة
             عشان أي طرف حرف طالع فوق المربع يتغطى */
          var topLine = b.y0 < 60;
          var cx0 = topLine ? 0 : b.x0, cx1 = topLine ? 750 : b.x1, cy0 = topLine ? 0 : b.y0;
          h += '<span class="ah-cv" style="left:' + (cx0 / 7.5).toFixed(2) + '%;top:' + (cy0 / 11.95).toFixed(2) + '%;' +
               'width:' + ((cx1 - cx0) / 7.5).toFixed(2) + '%;height:' + ((b.y1 - cy0) / 11.95).toFixed(2) + '%;' +
               'position:absolute;background:' + col + ';border:0;box-shadow:none;pointer-events:none"></span>';
          continue;
        }
        h += '<span class="ah-ct" style="left:' + (b.x0 / 7.5).toFixed(2) + '%;top:' + (b.y0 / 11.95).toFixed(2) + '%;' +
             'width:' + ((b.x1 - b.x0) / 7.5).toFixed(2) + '%;height:' + ((b.y1 - b.y0) / 11.95).toFixed(2) + '%;' +
             '--bw:' + ((b.x1 - b.x0) / 750).toFixed(4) + ';--k:' + cartoucheFit(nm) + '">' +
             '<img src="cartouche-cream.png" alt=""><b>' + esc(nm) + '</b></span>';
      }
      return '<div class="ah-plate">' + h + '</div>';
    }
    /* the four header labels, all read from the page on screen: surah, page, juz, hizb */
    function hizbOfPage(p) {
      var t = window.MIH_RUB; if (!t || !p) return null;
      var r = null;
      for (var i = 0; i < t.length; i++) { if (t[i][1] <= p) r = t[i]; else break; }
      return r ? { hizb: r[4], juz: r[5] } : null;
    }
    /* ---------------- علامة الحفظ: لسان صغير في شريط الفريم، بره صفحة المصحف ---------------- */
    /* The page itself has no free space: every line band fills the text width and the gaps are
       smaller than a marker. So the bookmark is a small tab in the app's own bottom strip, next
       to the printed page number, naming the ayah it belongs to. It never touches the page. */
    function markTab(p) {
      var host = q('ah-fr'); if (!host) return;
      var el = q('mvi-mkbar');
      var rows = pageAyahs(p), bm = S.bookmarks || [], last = null, count = 0;
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        if (r.x == null) continue;
        if (bm.some(function (b) { return b.s === r.s && b.a === r.a; })) { last = r; count++; }
      }
      if (!last) { if (el) el.style.display = 'none'; return; }
      if (!el) {
        el = document.createElement('span');
        el.id = 'mvi-mkbar';
        el.setAttribute('aria-hidden', 'true');
        host.appendChild(el);
      }
      el.style.display = '';
      var label = T('آية ', 'Ayah ') + ar(last.a) + (count > 1 ? T(' (+' + ar(count - 1) + ')', ' (+' + (count - 1) + ')') : '');
      var h = '<img src="hifz-medallion-256.png" alt=""><b>' + esc(label) + '</b>';
      if (el.__h !== h) { el.innerHTML = h; el.__h = h; }
    }
    function frameText(p, fw) {
      var inf = pageInfo(p), hz = hizbOfPage(p);
      /* المعلومتين تحت اسم السورة في الكارتوش، مش على الفريم */
      try {
        var suEl = q('ah-su'), js = q('ah-js');
        if (suEl && !js) { js = document.createElement('div'); js.className = 'ah-js'; js.id = 'ah-js'; js.setAttribute('aria-hidden', 'true'); suEl.parentNode.insertBefore(js, suEl.nextSibling); }
        if (js) js.textContent = T('الجزء ' + ar(hz ? hz.juz : inf.j), 'Juz ' + (hz ? hz.juz : inf.j)) + ' · ' + T('الحزب ' + ar(hz ? hz.hizb : inf.j * 2), 'Hizb ' + (hz ? hz.hizb : inf.j * 2));
      } catch (eJS) { }
      if (!fw) { var fr0 = q('ah-fr'); fw = fr0 ? fr0.clientWidth : 0; }
      var su = q('ah-su'), pn = q('ah-pn'), jz = q('ah-jz'), hb = q('ah-hz');
      if (su) su.textContent = 'سُورَةُ ' + surahName(inf.s);
      if (pn) pn.textContent = ar(p);
      if (jz) jz.textContent = T('الجزء ' + ar(hz ? hz.juz : inf.j), 'Juz ' + (hz ? hz.juz : inf.j));
      if (hb) hb.textContent = T('الحزب ' + ar(hz ? hz.hizb : inf.j * 2), 'Hizb ' + (hz ? hz.hizb : inf.j * 2));
      /* the bookmark tab lives in this strip, outside the page: keep it in step */
      try { markTab(p); } catch (eMK) { }
      /* the name may never outgrow its cartouche: measured, not guessed */
      fitFrameLabels(fw);
      /* something repaints the labels right after a page change, so fit again once the
         layout has settled: the last word on the size has to be the measurement */
      try { requestAnimationFrame(function () { fitFrameLabels(fw); }); } catch (eRA) { }
      try { setTimeout(function () { fitFrameLabels(fw); }, 220); } catch (eST) { }
    }
    /* سطر الفريم: الجزء ☰ اسم السورة الحزب — كله بفونت واحد. خط Reem Kufi بيرسم
       ح بنقطة تحتها فتتقرا ج (و«الحزب» بتطلع «الجزب»)، فالسطر كله على Cairo.
       الجزء والحزب بنفس الحجم بالظبط، أصغر من اسم السورة، والزرار ☰ جوّه الكارتونة
       عند الحد الداخلي لمربّع الجزء. */
    var HEAD_FF = 'Cairo, "Reem Kufi", sans-serif';
    function headW(t, px) {
      var cv = headW._c || (headW._c = document.createElement('canvas'));
      var ctx = cv.getContext('2d');
      ctx.font = '700 ' + px.toFixed(1) + 'px ' + HEAD_FF;
      return ctx.measureText(t || '').width;
    }
    function layoutFrameRow(fw, su, jz, hb) {
      var fr = q('ah-fr'); if (!fr || !su || !jz || !hb) return false;
      var bt = 0;
      try { bt = parseFloat(getComputedStyle(fr).getPropertyValue('--ah-bt')) || 0; } catch (eBT) { bt = 0; }
      if (!(bt > 0)) return false;
      /* حدود الكارتونة الكريمية: ٠.٢٧٢ من كل ناحية، والداخل المتاح للسطر كله */
      var pad = fw * 0.272, inner = fw - pad * 2;
      if (!(inner > 24)) return false;
      /* ☰ مش في السطر: هو على طرف الشريط اليمين فوق الميدالية، فما بياخدش من عرض
         الكارتونة. اسم السورة بيقعد بحجمه اللي أحمد وافق عليه، والجزء والحزب
         هما اللي بيصغروا لو السطر زحم — وفيه ٨ بكسل على الأقل بين الاسم وكل لابل */
      var namePx = Math.min(bt * 0.44, fw * 0.0505);
      var st = su.textContent || '', jt = jz.textContent || '', ht = hb.textContent || '';
      /* قياس الكانفس بيقل شوية عن اللي بيترسم (التشكيل بيوسّع)، فبناخد هامش ٣٪ */
      var nW = headW(st, namePx) * 1.03 + 1;
      var rightEdge = fw - pad, leftEdge = pad;
      /* الجزء والحزب جوه حقل الميدالية اللي اتفضّى كريمي بالماسك: Cairo 700 أسود،
         متوسط على مركز الحقل بالظبط، ومقاسه ٣٫٨٧٪ من عرض الصفحة (٢٦px عند ٦٧٢).
         المركز بيتقاس من موضع شريحة الفريم المرسومة فعلاً، مش من رقم محسوب. */
      var fldRx = fw * 0.8616, fldRy = bt * 0.5, fldLx = fw * 0.1362, fldLy = bt * 0.5;
      try {
        var bti = q('ah-bt-i');
        if (bti && bti.getBoundingClientRect().width) {
          var r1 = bti.getBoundingClientRect(), r2 = fr.getBoundingClientRect();
          var kx = r1.width / 672, ky = r1.height / 1447;
          fldRx = (r1.left - r2.left) + 579 * kx; fldRy = (r1.top - r2.top) + 162.5 * ky;
          fldLx = (r1.left - r2.left) + 91.5 * kx; fldLy = fldRy;
        }
      } catch (eFLD2) { }
      var nameCx = fw * 0.5, nameCy = fldRy;
      try {
        var bti2 = q('ah-bt-i');
        if (bti2 && bti2.getBoundingClientRect().width) {
          var r3 = bti2.getBoundingClientRect(), r4 = fr.getBoundingClientRect();
          nameCx = (r3.left - r4.left) + 336 * (r3.width / 672);
          nameCy = (r3.top - r4.top) + 162.5 * (r3.height / 1447);
        }
      } catch (eNMC) { }
      var labPx = Math.min(22, Math.max(12.4, fw * 0.0387));
      if (fw <= 330) labPx = Math.max(labPx, 14);
      su.style.setProperty('font-size', namePx.toFixed(1) + 'px', 'important');
      var fieldCss = function (el, cx, cy) {
        el.style.setProperty('font-size', labPx.toFixed(1) + 'px', 'important');
        el.style.setProperty('font-family', 'Cairo, sans-serif', 'important');
        el.style.setProperty('font-weight', '700', 'important');
        el.style.setProperty('color', '#141A24', 'important');
        el.style.setProperty('background', 'transparent', 'important');
        el.style.setProperty('border', '0', 'important');
        el.style.setProperty('box-shadow', 'none', 'important');
        el.style.setProperty('text-shadow', 'none', 'important');
        el.style.setProperty('height', 'auto', 'important');
        el.style.setProperty('width', 'auto', 'important');
        el.style.setProperty('max-width', 'none', 'important');
        el.style.setProperty('padding', '0', 'important');
        el.style.setProperty('line-height', '1.05', 'important');
        el.style.setProperty('left', cx.toFixed(1) + 'px', 'important');
        el.style.setProperty('right', 'auto', 'important');
        el.style.setProperty('top', cy.toFixed(1) + 'px', 'important');
        el.style.setProperty('transform', 'translate(-50%,-50%)', 'important');
        el.style.setProperty('white-space', 'nowrap', 'important');
      };
      fieldCss(jz, fldRx, fldRy); fieldCss(hb, fldLx, fldLy);
      /* اسم السورة متوسّط على مركز كارتونته بالظبط (أفقياً ورأسياً) */
      su.style.setProperty('right', 'auto', 'important');
      su.style.setProperty('left', nameCx.toFixed(1) + 'px', 'important');
      su.style.setProperty('top', nameCy.toFixed(1) + 'px', 'important');
      su.style.setProperty('transform', 'translate(-50%,-50%)', 'important');
      su.style.setProperty('width', 'auto', 'important');
      su.style.setProperty('height', 'auto', 'important');
      su.style.setProperty('white-space', 'nowrap', 'important');
      su.style.setProperty('line-height', '1.05', 'important');
      su.style.setProperty('overflow', 'visible', 'important');
      su.style.setProperty('min-height', '0', 'important');
      su.style.setProperty('padding', '0', 'important');
      var fab = q('mvi-fab');
      if (fab) {
        var touch = 44;
        /* الدايرة لازم تدخل جوّه مربّع اللمس ٤٤: في الأفقي العرض أكبر فالحساب القديم
           كان بيطلّع دايرة ٥٦ مقصوصة، فبتتقري مربّع بزوايا مدورة */
        var visW = Math.min(34, Math.round(fw * 0.0631));
        var cxFab = fw - Math.max(6, fw * 0.015) - touch / 2;
        fab.style.setProperty('width', touch + 'px', 'important');
        fab.style.setProperty('height', touch + 'px', 'important');
        fab.style.setProperty('min-width', touch + 'px', 'important');
        fab.style.setProperty('min-height', touch + 'px', 'important');
        fab.style.setProperty('border-radius', '0', 'important');
        fab.style.setProperty('font-size', Math.max(11, Math.round(visW * 0.64)) + 'px', 'important');
        var rr = visW / 2, rg = rr + 1.5;
        fab.style.setProperty('background-image', 'radial-gradient(circle at 50% 50%,rgba(18,34,52,.94) 0 ' + rr.toFixed(1) + 'px,rgba(217,180,91,.75) ' + rr.toFixed(1) + 'px ' + rg.toFixed(1) + 'px,rgba(0,0,0,0) ' + rg.toFixed(1) + 'px)', 'important');
        fab.style.setProperty('left', (cxFab - touch / 2).toFixed(1) + 'px', 'important');
        fab.style.setProperty('right', 'auto', 'important');
        fab.style.setProperty('inset-inline-start', 'auto', 'important');
        fab.style.setProperty('top', ((bt - touch) / 2).toFixed(1) + 'px', 'important');
      }
      return true;
    }
    function fitFrameLabels(fw) {
      var su = q('ah-su'), pn = q('ah-pn'), jz = q('ah-jz'), hb = q('ah-hz');
      if (!fw) { var fr0 = q('ah-fr'); fw = fr0 ? fr0.clientWidth : 0; }
      if (!fw) return;
      var framed = false, row = false;
      try { var m0 = q('mvi'); framed = !!(m0 && m0.classList && m0.classList.contains('ah-framed')); } catch (eFR) { framed = false; }
      if (framed) { try { row = layoutFrameRow(fw, su, jz, hb); } catch (eRW) { row = false; } }
      [pn, row ? null : su, row ? null : jz, row ? null : hb].forEach(function (el) {
        if (!el) return;
        el.style.fontSize = '';
        /* كل شارة بتتقاس على عرض خانتها هي، مش على خانة واحدة للكل:
           السورة ورقم الصفحة ٤٠٪ من العرض، والجزء والحزب ٢٧٪ لكل واحد */
        var slot = (el === jz || el === hb) ? (fw * 0.10) : (fw * 0.22);
        var lim = slot * 0.86;
        if (!lim) return;
        /* سقف مضمون: الشارة عمرها ما تبدأ أكبر من إنها تخرج من خانتها، وبعد كده
           القياس بيصغّرها لو لسه محتاجة */
        var cap = slot * ((el === jz || el === hb) ? 0.42 : 0.42);
        /* السقف كمان بيتحدد بارتفاع الشريط: في الأفقي الشريط رفيع والعرض واسع،
           فقياس على العرض لوحده بيطلّع خط يقصّه الشريط من فوق */
        var hCap = (el.clientHeight || 0) * 0.78;
        if (hCap > 0) cap = Math.min(cap, hCap);
        el.style.setProperty('font-size', cap.toFixed(1) + 'px', 'important');
        for (var it = 0; it < 6; it++) {
          void el.offsetWidth;
          var w = 0;
          try { var rg = document.createRange(); rg.selectNodeContents(el); w = rg.getBoundingClientRect().width; } catch (eRG) { w = 0; }
          if (!w) w = el.scrollWidth;
          if (!w || w <= lim) break;
          var cur = parseFloat(getComputedStyle(el).fontSize) || 16;
          el.style.setProperty('font-size', Math.max(8, cur * lim / w * 0.99).toFixed(1) + 'px', 'important');
        }
      });
    }
    /* المقاس الحقيقي هو اللي المستخدم شايفه: على كروم أندرويد شريط العنوان بياكل جزء،
       وvisualViewport هو اللي بيقوله. الفريم بيغطي المستطيل ده بالحرف، والصفحة بتتظبط
       جوّاه كاملة — ولا حرف بيتقص */
    var PAGE_ASPECT = 750 / 1195;
    var PAPER = '#F7F1E4';   /* ورق الفريم: بيستخدم لملء الجنبين في الأفقي */
    /* الوضع اللي اختاره من القايمة (رأسي/أفقي) — بيتقرأ من التخزين عند كل رسم،
       فالصفحة بتفتح على اللي اختاره حتى بعد قفل التطبيق وفتحه */
    function layoutPref() { try { return localStorage.getItem('mih.mpLayout') === 'h' ? 'h' : 'v'; } catch (e) { return 'v'; } }
    /* مؤقت قلب الصفحة التلقائي في مكان واحد: الرقم بالسكندات، وصفر = مقفول */
    /* قلب الصفحة التلقائي: هو اللي يظبط العداد. الافتراضي ١٠ ثوانٍ، والاختيار بيتحفظ
       مع بقية حالة القارئ، فيرجع زي ما سيبه. */
    var AUTO_TURN_DEFAULT = 10;
    var AUTO_TURN_CHOICES = [5, 10, 15, 20, 30, 60];
    function autoTurnSec() {
      var s = +st().autoTurnSec;
      if (!(s >= 3)) s = AUTO_TURN_DEFAULT;
      return Math.max(3, Math.min(300, Math.round(s)));
    }
    function visibleBox() {
      var vv = window.visualViewport;
      var w = Math.round((vv && vv.width) || window.innerWidth || document.documentElement.clientWidth || 360);
      var h = Math.round((vv && vv.height) || window.innerHeight || document.documentElement.clientHeight || 640);
      return { w: w, h: h, top: Math.round((vv && vv.offsetTop) || 0) };
    }
    function frameFit() {
      var root = q('mvi'); if (!root) return;
      root.classList.add('ah-framed');
      var vb = visibleBox(), vw = vb.w, vh = vb.h;
      var st = root.style;
      st.setProperty('--ah-vh', vh + 'px');
      /* الصفحة بتاخد العرض كله — مفيش فراغ يمين ولا شمال. الشرايط بتاخد اللي فضل،
         والزخرفة اللي فوق وتحت بتخرج برّه حدود الشاشة (زخرفة، مش نص) */
      /* الشريطين العلوي والسفلي لازم يفضل فيهم مكان لاسم السورة والجزء والحزب،
         وإلا بيتقصّوا على شاشة قصيرة زي ٣٢٠×٥٦٨. أقل ارتفاع شريط ٥٦ بكسل،
         والصفحة بتصغر بالقد اللي يحقق ده وبتفضل في النص. */
      var MINBAND = 56;
      /* الصفحة بتتقاس على العرض في الرأسي. في الأفقي بتتقاس على الارتفاع كامل،
         والشريطين بيفضلوا رقيقين — الصفحة نفسها ما بتتقصّش في الحالتين */
      var pw = vw, ph = pw / PAGE_ASPECT;
      var land = vw > vh;
      if (land) {
        /* في الأفقي الصفحة بتاخد العرض كله (ما عدا عمود الأزرار)، وارتفاعها بيطلع
           أطول من الشاشة، فبتتقرأ بالسكرول جوّه نافذتها بدل ما تتصغّر لتنطبق */
        /* الأزرار بقت شريط تحت زي الرأسي، فمفيش عمود على اليمين: الصفحة تاخد العرض كله */
        var CTRL = 0;
        pw = Math.max(160, vw - CTRL);
        ph = pw / PAGE_ASPECT;
        try { root.classList.add('ah-scroll'); } catch (eSC) { }
      } else {
        try { root.classList.remove('ah-scroll'); } catch (eSC2) { }
        ['mvi-c0', 'mvi-c1'].forEach(function (id) {
          var c = q(id); if (!c) return; c.style.removeProperty('height'); c.style.removeProperty('width');
          var im = c.querySelector('img');
          if (im) { im.style.removeProperty('width'); im.style.removeProperty('height'); im.style.removeProperty('object-fit'); }
        });
        if (ph > vh - 40) { ph = vh - 40; pw = ph * PAGE_ASPECT; }
        if (vw <= vh && (vh - ph) / 2 < MINBAND && vh > MINBAND * 2 + 120) {
          ph = vh - MINBAND * 2; pw = ph * PAGE_ASPECT;
          if (pw > vw) { pw = vw; ph = pw / PAGE_ASPECT; }
        }
      }
      var px = (vw - pw) / 2, py = (vh - ph) / 2, bt = py, bb = vh - py - ph;
      /* رأسي: الشريطين أنحف من الفراغ اللي بيسيبه الورق — الشريط مش لازم ياخد كل الفراغ */
      if (!land) {
        var bandCap = Math.round(vh * 0.095);
        if (bt > bandCap) { bt = bandCap; bb = bandCap; }
      }
      if (land) {
        /* النافذة: عرض الصفحة كامل، وارتفاعها هو اللي بين الشريطين، والباقي بالسكرول */
        /* الشريطين بنفس مقاس الرأسي اللي اتقبل: ٥٦ بكسل، عشان الكارتو والرقم يفضلوا
           بحجمهم المقروء. الصفحة تاخد اللي بينهم، ولو قلّ يبقى أقل — الشريط مش بيتصغّر */
        /* الفريم بس هو اللي بيرفّع في الأفقي: الشريطين فوق وتحت بيرقّوا، والصفحة والكلام
           زي ما هما بالظبط (عرض الصفحة والتكبير ما اتغيروش)، والمساحة المتاحة للصفحة تزيد */
        /* شريط الهيدر بارتفاع الفريم زي الرأسي: نسبة من العرض مش من الارتفاع،
           وإلا الكارتونة والاسم بيتقصّوا من تحت */
        var band = Math.max(56, Math.round(vw * 0.1493));
        var GAPTOP = 0, GAPBOT = 0;
        bt = band; bb = band;
        px = 0; py = bt + GAPTOP;
        st.setProperty('--ah-ph', ph.toFixed(2) + 'px');
        st.setProperty('--ah-ih', Math.max(60, vh - bt - bb - GAPTOP - GAPBOT).toFixed(2) + 'px');
        /* الارتفاع بيتكتب inline بـ!important: قاعدة الستايل بتفرض height:100% على الخلية
           ومحدش يقدر يغلبها من ورقة ستايل، فالخانة بتاخد طول الصفحة كله والسكرول يشتغل */
        /* التكبير في الأفقي بيكبّر عرض الصفحة: أكتر من ١٠٠٪ بتزيد عن النافذة،
           فبتتسحب أفقيًا، والسحب الأفقي ساعتها بيتحرك مش بيقلب الصفحة */
        /* في الافقي الخط أكبر افتراضيًا: الصفحة بتزيد عن عرض الشاشة ٤٠٪، فالسطر بيكبر
           والسحب الجانبي بيتحرك فيها. اللي عايز العرض الكامل بيرجّعها من القائمة */
        var bigL = !!((S.mvi || {}).landBig === 1);
        var zL = Math.max(0.6, Math.min(3, (bigL ? 1.51 : 1) * (Number((S.mvi || {}).zoom) || 1)));
        var pwz = pw * zL, phz = ph * zL;
        ['mvi-c0', 'mvi-c1'].forEach(function (id) {
          var c = q(id); if (!c) return;
          c.style.setProperty('height', phz.toFixed(2) + 'px', 'important');
          c.style.setProperty('width', pwz.toFixed(2) + 'px', 'important');
          var im = c.querySelector('img');
          if (im) { im.style.setProperty('width', '100%', 'important'); im.style.setProperty('height', '100%', 'important'); im.style.setProperty('object-fit', 'fill', 'important'); }
        });
        var fitL = q('mvi-fit');
        var wideL = pwz > pw + 2;
        if (fitL) {
          fitL.style.setProperty('touch-action', wideL ? 'pan-x pan-y' : 'pan-y', 'important');
          fitL.style.setProperty('overflow-x', wideL ? 'auto' : 'hidden', 'important');
        }
        /* لمّا الصفحة تبقى أوسع من الشاشة، السحب الأفقي بيحرّك مش بيقلّب — فالتقليب
           ليه زرارين واضحين في العمود على اليمين، وما ينفعش يتلخبط مع السحب */
        var arL = q('mvi-larrows');
        if (arL) arL.style.display = wideL ? 'flex' : 'none';
      }
      var fw = vw, fh = vh;
      st.setProperty('--ah-fw', fw.toFixed(2) + 'px'); st.setProperty('--ah-fh', fh.toFixed(2) + 'px');
      st.setProperty('--ah-bt', bt.toFixed(2) + 'px'); st.setProperty('--ah-bb', bb.toFixed(2) + 'px');
      /* زر القائمة على ورق الصفحة الفاضي تحت الشريط، مش على الشريط: ما يلمسش أي كلمة ولا شارة.
         مكتوب inline لأنه بيغلب أي قاعدة في الستايل */
      var fab = q('mvi-fab');
      if (fab) {
        if (root.getAttribute('data-mode') === 'flow') {
          ['top', 'inset-inline-start', 'width', 'height', 'border-radius'].forEach(function (k) { fab.style.removeProperty(k); });
        } else if (root.classList && root.classList.contains('ah-framed')) {
          /* ☰ جوّه كارتونة الجزء في سطر الفريم: layoutFrameRow هو اللي بيحطّه،
             فمينفعش frameFit يكتب فوقه */
          try { layoutFrameRow(fw, q('ah-su'), q('ah-jz'), q('ah-hz')); } catch (eFB) { }
        } else {
          if (land) {
            /* في الأفقي الزرار ما يقفش على الكلام: بيروح تحت عمود الأزرار على اليمين */
            /* ☰ في العمود اليمين تحت صف الأسهم، بمسافة ١٢ بكسل — بره الصفحة تمامًا */
            var fs = 28;
            var barR = q('mvi-auto2');
            var barTop = barR ? barR.getBoundingClientRect().top : (vh / 2);
            var barBot = barR ? barR.getBoundingClientRect().bottom : (vh / 2);
            var topPx = Math.round(barBot + 12);
            if (topPx + fs > vh - 4) topPx = Math.max(Math.round(barBot + 6), vh - 4 - fs);
            fab.style.setProperty('top', topPx + 'px', 'important');
            fab.style.setProperty('bottom', 'auto', 'important');
            fab.style.setProperty('inset-inline-start', 'auto', 'important');
            fab.style.setProperty('left', 'auto', 'important');
            fab.style.setProperty('right', '12px', 'important');
            fab.style.setProperty('width', fs + 'px', 'important');
            fab.style.setProperty('height', fs + 'px', 'important');
            fab.style.setProperty('font-size', '15px', 'important');
          } else {
            /* ☰ جوّه شريط الفريم فوق، وحدّه السفلي ٨ بكسل فوق أول صورة الصفحة —
               ما يغطيش ولا كلمة، ولو الشريط قصير بيطلع لفوق بدل ما ينزل على الورق */
            var fsP = 32;
            /* المرجع هو حد الصورة نفسه (py) مش الشريط: في ٣٢٠ الشريط أطول من الفراغ
               فوق الورق، فالاعتماد على الشريط بينزّل الزرار على أول سطر */
            if (py - 16 - fsP < 2) fsP = Math.max(20, Math.round(py - 18));
            var topP = Math.max(2, py - 16 - fsP);
            fab.style.setProperty('top', topP.toFixed(1) + 'px', 'important');
            fab.style.setProperty('inset-inline-start', '8px', 'important');
            fab.style.setProperty('width', fsP + 'px', 'important');
            fab.style.setProperty('height', fsP + 'px', 'important');
            /* القاعدة العامة بتفرض حد أدنى للمس ٤٤ بكسل، وmin-height بيغلب height،
               فالصندوق كان بيطلع ٤٨ وأنا بحسبه ٣٢ */
            fab.style.setProperty('min-width', fsP + 'px', 'important');
            fab.style.setProperty('min-height', fsP + 'px', 'important');
            fab.style.setProperty('font-size', '15px', 'important');
            fab.style.setProperty('border-radius', '11px', 'important');
          }
          if (land) {
            fab.style.setProperty('width', '36px', 'important');
            fab.style.setProperty('height', '36px', 'important');
            fab.style.setProperty('border-radius', '12px', 'important');
          }
        }
      }
      /* الشريطين بيتقصّوا من صورة الفريم نفسها: صف اسم السورة فوق، وصف رقم الصفحة تحت،
         والباقي (الزخرفة) برّه الشاشة. مفيش قص على أي كلمة ولا على رقم */
      var IMG_W = 672, IMG_H = 1447;
      var WINT = FR_IN.y * IMG_H, WINB = (FR_IN.y + FR_IN.h) * IMG_H;
      var sx = vw / (IMG_W * FR_IN.w);
      /* الزخرفة ما بتتسحقش: الصورة بتترسم بمقياس واحد أفقي ورأسي (sx)، والشريط بياخد
         شريحة منها بالارتفاع اللي عايزينه — القص بدل التمدد */
      var syT = sx, syB = sx;
      var sliceT = bt / sx, sliceB = bb / sx;
      var bT = q('ah-bt-i'), bB = q('ah-bb-i');
      if (bT) {
        bT.style.width = (IMG_W * sx).toFixed(2) + 'px'; bT.style.height = (IMG_H * syT).toFixed(2) + 'px';
        bT.style.left = (-IMG_W * FR_IN.x * sx).toFixed(2) + 'px';
        bT.style.top = (-(WINT - Math.min(sliceT, WINT)) * syT).toFixed(2) + 'px';
      }
      if (bB) {
        /* الحد الذهبي السفلي للفريم لازم يقع على حد الشاشة: نافذة القص بتتزحزح ٢٠ بكسل
           لتحت، فالحد يبقى آخر حاجة والميدالية وصف الزخرفة اللي تحته ما يبانوش مقطوعين */
        var shiftB = 20 / (syB || 1);
        bB.style.width = (IMG_W * sx).toFixed(2) + 'px'; bB.style.height = (IMG_H * syB).toFixed(2) + 'px';
        bB.style.left = (-IMG_W * FR_IN.x * sx).toFixed(2) + 'px'; bB.style.top = (-(WINB - shiftB) * syB).toFixed(2) + 'px';
      }
      /* الماسك بنفس هندسة شريحة الفريم بالظبط، ومراكز الحقلين على مقياس ٦٧٢×١٤٤٧ */
      try {
        var fldEl = q('ah-fld');
        if (fldEl && bT) {
          fldEl.style.display = 'block';
          fldEl.style.width = bT.style.width; fldEl.style.height = bT.style.height;
          fldEl.style.left = bT.style.left; fldEl.style.top = bT.style.top;
          var bl = parseFloat(bT.style.left) || 0, bt0 = parseFloat(bT.style.top) || 0;
          st.setProperty('--ah-fldr-x', (bl + 579 * sx).toFixed(1) + 'px');
          st.setProperty('--ah-fldr-y', (bt0 + 162.5 * syT).toFixed(1) + 'px');
          st.setProperty('--ah-fldl-x', (bl + 91.5 * sx).toFixed(1) + 'px');
          st.setProperty('--ah-fldl-y', (bt0 + 162.5 * syT).toFixed(1) + 'px');
        }
      } catch (eFLD) { }
      st.setProperty('--ah-iw', pw.toFixed(2) + 'px');
      st.setProperty('--ah-ih', (land ? Math.max(60, vh - bt - bb) : ph).toFixed(2) + 'px');
      st.setProperty('--ah-ix', px.toFixed(2) + 'px'); st.setProperty('--ah-iy', py.toFixed(2) + 'px');
      /* الأزرار العايمة (الترس والتشغيل) عمرها ما تقع على كلمة:
         في الأفقي بتقف في الهامش الكريمي على جنب الصفحة، وفي الرأسي في الشريط تحت الصفحة */
      try {
        var bar = q('mvi-auto2');
        if (bar) {
          var stl = bar.style;
          stl.left = ''; stl.right = ''; stl.top = ''; stl.bottom = ''; stl.width = '';
          stl.transform = ''; stl.flexDirection = ''; stl.justifyContent = '';
          stl.paddingInlineEnd = ''; stl.paddingInlineStart = '';
          stl.display = ''; stl.gridTemplateColumns = ''; stl.justifyItems = '';
          if (false && vw > vh) {
            var rm = vw - (px + pw), lm = px, need = land ? 44 : 96;
            if (rm >= need) { stl.left = 'auto'; stl.right = '0px'; stl.width = Math.floor(rm) + 'px'; }
            else if (lm >= need) { stl.left = '0px'; stl.right = 'auto'; stl.width = Math.floor(lm) + 'px'; }
            stl.top = '50%'; stl.bottom = 'auto'; stl.transform = 'translateY(-50%)';
            /* العمود بقى قصير: الأزرار الكبيرة فوق بعض، والسهمين ‹ › في صف واحد جانب بعض
               بدل ما ياخدوا أربع صفوف على شاشة صغيرة */
            stl.display = 'grid'; stl.gridTemplateColumns = '24px 24px';
            stl.gridTemplateRows = '34px 34px 26px';
            stl.justifyItems = 'center'; stl.alignItems = 'center';
            stl.gap = '6px'; stl.padding = '0';
            /* السهمين ‹ › في صف واحد بدل عمود، والأزرار الكبيرة أصغر شوية: العمود بيقصر */
            var ar2 = q('mvi-larrows');
            if (ar2) {
              ar2.style.setProperty('flex-direction', 'row', 'important');
              ar2.style.setProperty('gap', '6px', 'important');
              ar2.style.setProperty('width', 'auto', 'important');
              ar2.style.setProperty('height', 'auto', 'important');
              ar2.style.setProperty('grid-column', '1 / -1', 'important');
              ar2.style.setProperty('padding', '0', 'important');
              ar2.style.setProperty('min-height', '0', 'important');
              [].forEach.call(ar2.querySelectorAll('.a2-b'), function (b2) {
                b2.style.setProperty('width', '22px', 'important');
                b2.style.setProperty('height', '22px', 'important');
                b2.style.setProperty('font-size', '11px', 'important');
                b2.style.setProperty('padding', '0', 'important');
                b2.style.setProperty('line-height', '1', 'important');
              });
            }
            var pg2 = q('mvi-a2play'), sg2 = q('mvi-a2set');
            [pg2, sg2].forEach(function (b3) {
              if (!b3) return;
              b3.style.setProperty('width', '32px', 'important');
              b3.style.setProperty('height', '32px', 'important');
              b3.style.setProperty('font-size', '13px', 'important');
              b3.style.setProperty('padding', '0', 'important');
              b3.style.setProperty('line-height', '1', 'important');
            });
          } else {
            var bandB = (vw > vh) ? bb : (vh - (py + ph));
            stl.bottom = (bandB >= 62 ? Math.round((bandB - 56) / 2) + 4 : 4) + 'px';
            stl.top = 'auto'; stl.transform = '';
            stl.flexDirection = 'row'; stl.gap = '14px';
            /* في الرأسي الشريط تحت الصفحة فيه رقم الصفحة في النص: الأزرار بتقف على اليمين
               فما تغطّيش الرقم ولا أي كلمة */
            stl.justifyContent = 'flex-end';
            stl.paddingInlineEnd = '16px';
            stl.paddingInlineStart = '0px';
          }
        }
      } catch (eBar) { }
      var p = page(), first = pageFacts(p).s, starts = surahsStartingOn(p);
      try {
        var fit = q('mvi-fit');
        if (fit) {
          var oldc = fit.querySelector('.ah-plate'); if (oldc) oldc.parentNode.removeChild(oldc);
          var html = cartoucheHTML(p);
          if (html) { var box = document.createElement('div'); box.innerHTML = html; var el = box.firstChild; fit.appendChild(el);
            el.style.setProperty('--pw', (el.clientWidth || 320) + 'px'); }
        }
      } catch (eC) { }

      frameText(p, fw);
      var su = q('ah-su'), pn = q('ah-pn'), jz = q('ah-jz'), hz = q('ah-hz');
      fitFrameLabels(fw);
      /* الخط بيوصل بعد أول رسم، والنص بيبقى أعرض بعده: لازم قياس تاني بعد ما يحمّل،
         وإلا شارة الجزء بتعدي حدود خانتها وتتقص على حرف الشاشة */
      try { if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { try { fitFrameLabels(fw); } catch (eF2) { } }); } catch (eF1) { }
      setTimeout(function () { try { fitFrameLabels(fw); } catch (eF3) { } }, 800);
      try { autoTurnApply(); } catch (eAT2) { }
      try { dimApply(); } catch (eDim) { }
    }
    var vvTimer = null;
    function vvAgain() { clearTimeout(vvTimer); vvTimer = setTimeout(function () { try { if (q('mvi')) { frameFit(); refreshFlowCartouches(); } } catch (e) { } }, 120); }
    window.addEventListener('resize', vvAgain);
    try {
      if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', vvAgain);
        window.visualViewport.addEventListener('scroll', vvAgain);
      }
    } catch (eV) { }
    window.addEventListener('orientationchange', function () { setTimeout(function () { try { frameFit(); } catch (e) { } }, 250); });

    /* ---------------- the stage: page mode ---------------- */
    var curCell = 0, turning = false;
    function flowBox() { return q('mvi-flowwrap'); }
    function buildStage() {
      var stage = q('mvi-stage'); if (!stage || stage.__built) return;
      stage.__built = 1;
      var p = page();
      stage.innerHTML =
        '<div class="mvi-fit" id="mvi-fit">' +
        '<div class="mvi-cell on" id="mvi-c0"><img id="mvi-img" data-p="' + p + '" alt=""></div>' +
        '<div class="mvi-cell" id="mvi-c1"><img id="mvi-img2" alt=""></div>' +
        '<div class="mvi-mk" id="mvi-mk"></div>' +
        '</div>' +
        '<div class="ah-band ah-band-top" id="ah-bt" aria-hidden="true"><img id="ah-bt-i" src="frame-ahmed-672.png" alt=""><i class="ah-fld" id="ah-fld" aria-hidden="true"></i></div>' +
        '<div class="ah-band ah-band-bot" id="ah-bb" aria-hidden="true"><img id="ah-bb-i" src="frame-ahmed-672.png" alt=""></div>' +
        '<div class="ah-fr" id="ah-fr" aria-hidden="true"><img src="frame-ahmed-672.png" alt="">' +
        '<span class="ah-jz" id="ah-jz"></span><span class="ah-su" id="ah-su"></span>' +
        '<span class="ah-hz" id="ah-hz"></span><span class="ah-pn" id="ah-pn"></span></div>' +
        '<div class="mvi-flowwrap" id="mvi-flowwrap"></div>';
      putImg(q('mvi-img'), p);
      applyZoom();
      /* دوسة مزدوجة على الصفحة = تكبير، وتانية = رجوع. مستقلة عن هاندلر السحب
         عشان ما تتلخبطش مع فتح منيو الآية أو التقليب */
      (function () {
        var stg = q('mvi-stage'); if (!stg || stg.__dblZoom) return;
        stg.__dblZoom = 1;
        /* the double tap is heard on the document, not on the stage: the reader rebuilds
           the stage when it re-fits, and a listener on the replaced node never fires again
           (that is what swallowed the first double tap in portrait). */
        if (!document.__mihDblDoc) {
          document.__mihDblDoc = 1;
          document.addEventListener('dblclick', function (e) {
            var t = e.target;
            if (!t || !t.closest || !t.closest('#mvi')) return;
            clearTimeout(tapDeferT); tapDeferT = 0;
            try { dblZoomToggle(e.clientX, e.clientY); } catch (eDC) { }
          }, { passive: true });
        }
      })();
      setTimeout(warmAround,0);
    }
    /* ---------------- تعتيم الشاشة (سطوع القارئ) ---------------- */
    function dimApply() {
      var d = document.getElementById('mvi-dim');
      if (!d) { d = document.createElement('div'); d.id = 'mvi-dim'; document.body.appendChild(d); }
      var v = Math.max(0, Math.min(0.7, Number((S.mvi || {}).dim) || 0));
      d.style.opacity = String(v);
    }
    MIH.mviDim = function (v) { S.mvi = S.mvi || {}; S.mvi.dim = Math.max(0, Math.min(0.7, Number(v) || 0)); save(); dimApply(); return S.mvi.dim; };
    function sheetDim() {
      var v = Math.round((Number((S.mvi || {}).dim) || 0) * 100);
      var html = '<div style="display:flex;align-items:center;gap:10px;margin:6px 0 4px">' +
        '<span style="font-size:13px;color:#e8d7a8">' + esc(T('أقل', 'Less')) + '</span>' +
        '<input id="mvi-dim-r" type="range" min="0" max="70" step="5" value="' + v + '" style="flex:1" aria-label="' + esc(T('سطوع الشاشة', 'Screen brightness')) + '">' +
        '<span style="font-size:13px;color:#e8d7a8">' + esc(T('أكثر', 'More')) + '</span>' +
        '</div><div class="mvi-hint" id="mvi-dim-v">' + esc(T('تعتيم ', 'Dim ') + ar(v) + '%') + '</div>' +
        '<div class="mvi-hint">' + esc(T('بيعتّم الشاشة جوّه المصحف بس، ومحفوظ زي ما سيبه.', 'Dims the screen inside the reader only, and stays the way you leave it.')) + '</div>';
      var w = sheet2(T('سطوع الشاشة', 'Screen brightness'), html);
      var r = w.querySelector('#mvi-dim-r');
      if (r) {
        r.addEventListener('input', function () {
          var val = +r.value; MIH.mviDim(val / 100);
          var lab = w.querySelector('#mvi-dim-v'); if (lab) lab.textContent = T('تعتيم ', 'Dim ') + ar(val) + '%';
        });
      }
    }
    /* ---------------- الانتقال لصفحة برقم ---------------- */
    function sheetGoPage() {
      var p = page();
      var html = '<div style="display:flex;gap:8px;align-items:center;margin:10px 0 6px">' +
        '<input id="mvi-gp-in" type="tel" inputmode="numeric" value="' + p + '" aria-label="' + esc(T('رقم الصفحة', 'Page number')) + '" ' +
        'style="flex:1;padding:13px;border-radius:12px;border:1px solid #ffffff2a;background:#ffffff0d;color:#f4efe2;font:inherit;font-size:19px;text-align:center">' +
        '<button id="mvi-gp-go" style="padding:13px 18px;border-radius:12px;border:0;background:#d9b45b;color:#122234;font:inherit;font-weight:700">' + esc(T('اذهب', 'Go')) + '</button>' +
        '</div><div class="mvi-hint">' + esc(T('اكتب رقم الصفحة من ١ إلى ٦٠٤ — نفس ترقيم المصحف الورقي.', 'Type a page number from 1 to 604 - the same numbering as the printed mushaf.')) + '</div>';
      var w = sheet2(T('انتقل لصفحة', 'Go to page'), html);
      var inp = w.querySelector('#mvi-gp-in'), go = w.querySelector('#mvi-gp-go');
      function run() {
        var raw = String((inp && inp.value) || '').replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); }).replace(/[^0-9]/g, '');
        var n = parseInt(raw, 10);
        if (!(n >= 1 && n <= TOTAL)) { toast(T('رقم غير صحيح', 'Not a valid page')); return; }
        closeSheet2(); closeDrawer(1); goPage(n);
      }
      if (go) go.addEventListener('click', run);
      if (inp) inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') run(); });
    }
    /* ---------------- البحث جوّه السورة اللي هو فيها ---------------- */
    function surahAyahPages(s) {
      var out = [], lo = firstPageOfSurah(s), hi = s < 114 ? firstPageOfSurah(s + 1) - 1 : TOTAL;
      for (var p = lo; p <= hi; p++) {
        var rows = pageAyahs(p) || [];
        for (var i = 0; i < rows.length; i++) { var r = rows[i]; if (r && r.s === s) out.push({ a: r.a, p: p }); }
      }
      return out;
    }
    function ssKey(x) {
      var s = String(x || '');
      try { s = (MIH.loose || function (v) { return v; })(s); } catch (e) { }
      return s.replace(/[\u0627\u0623\u0625\u0622\u0671]/g, '').replace(/[\u064B-\u0652\u0670\u06D6-\u06ED\u0640]/g, '').replace(/\s+/g, ' ').trim();
    }
    function sheetSurahSearch() {
      var s = pageInfo(page()).s;
      var html = '<div style="display:flex;gap:8px;margin:10px 0 6px">' +
        '<input id="mvi-ss-in" type="search" placeholder="' + esc(T('كلمة في سورة ', 'A word in ') + surahName(s)) + '" ' +
        'style="flex:1;padding:13px;border-radius:12px;border:1px solid #ffffff2a;background:#ffffff0d;color:#f4efe2;font:inherit;font-size:15px">' +
        '<button id="mvi-ss-go" style="padding:13px 16px;border-radius:12px;border:0;background:#d9b45b;color:#122234;font:inherit;font-weight:700">' + esc(T('ابحث', 'Find')) + '</button>' +
        '</div><div id="mvi-ss-res" class="mvi-list"></div>';
      var w = sheet2(T('البحث جوّه السورة', 'Search in this surah') + ' · ' + surahName(s), html);
      var inp = w.querySelector('#mvi-ss-in'), btn = w.querySelector('#mvi-ss-go'), res = w.querySelector('#mvi-ss-res');
      function run() {
        var q0 = (inp && inp.value || '').trim();
        if (!q0) { if (res) res.innerHTML = '<div class="mvi-hint">' + esc(T('اكتب كلمة الأول.', 'Type a word first.')) + '</div>'; return; }
        var nq = ssKey(q0);
        if (!nq) { if (res) res.innerHTML = '<div class="mvi-hint">' + esc(T('اكتب كلمة الأول.', 'Type a word first.')) + '</div>'; return; }
        var hits = [], list = surahAyahPages(s), seen = {};
        for (var i = 0; i < list.length; i++) {
          var it = list[i], txt = '';
          try { var row = MIH.ayahOf(s, it.a); txt = row ? row[0] : ''; } catch (e) { }
          if (!txt) continue;
          if (ssKey(txt).indexOf(nq) < 0) continue;
          if (seen[it.a]) continue; seen[it.a] = 1;
          hits.push({ a: it.a, p: it.p, t: txt });
          if (hits.length >= 40) break;
        }
        if (!res) return;
        if (!hits.length) { res.innerHTML = '<div class="mvi-hint">' + esc(T('مفيش آية فيها الكلمة دي في السورة.', 'No ayah in this surah has that word.')) + '</div>'; return; }
        res.innerHTML = hits.map(function (h) {
          return '<button data-mvi="go" data-p="' + h.p + '"><span>' + esc('آية ' + ar(h.a) + ' · ' + h.t.slice(0, 70)) + '</span><i>' + esc(T('صفحة ', 'p. ') + ar(h.p)) + '</i></button>';
        }).join('');
      }
      if (btn) btn.addEventListener('click', run);
      if (inp) inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') run(); });
    }
    /* ---------------- مشاركة الصفحة المطبوعة كصورة ---------------- */
    function sharePageImage() {
      var p = page(), inf = pageInfo(p);
      var img = new Image();
      img.onload = function () {
        try {
          var cv = document.createElement('canvas');
          cv.width = img.naturalWidth; cv.height = img.naturalHeight + 92;
          var g = cv.getContext('2d');
          g.fillStyle = '#FBF6EC'; g.fillRect(0, 0, cv.width, cv.height);
          g.drawImage(img, 0, 0);
          g.fillStyle = '#122234';
          g.textAlign = 'center';
          g.font = '600 ' + Math.round(cv.width * 0.045) + 'px serif';
          g.fillText('سورة ' + surahName(inf.s) + ' · صفحة ' + ar(p), cv.width / 2, cv.height - 34);
          cv.toBlob(function (blob) {
            if (!blob) { toast(T('تعذّر تجهيز الصورة', 'Could not make the image')); return; }
            var f = new File([blob], 'mihrabi-page-' + p + '.png', { type: 'image/png' });
            if (navigator.canShare && navigator.canShare({ files: [f] })) {
              navigator.share({ files: [f], title: T('صفحة ', 'Page ') + ar(p) }).catch(function () { });
            } else {
              var u = URL.createObjectURL(blob), a = document.createElement('a');
              a.href = u; a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
              setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
              toast(T('اتحفظت الصورة على جهازك', 'The image was saved to your device'));
            }
          }, 'image/png');
        } catch (e) { toast(T('تعذّر تجهيز الصورة', 'Could not make the image')); }
      };
      img.onerror = function () { toast(T('الصفحة مش محمّلة، جرّب تاني', 'The page is not loaded, try again')); };
      img.src = src(p);
    }
    /* ---------------- ورد الصفحات اليومي: يختار عدد صفحات ويتابع إنجازه النهاردة ---------------- */
    function wirdDay() { var t = new Date(); return t.getFullYear() + '-' + (t.getMonth() + 1) + '-' + t.getDate(); }
    function wirdState() {
      S.mvi = S.mvi || {};
      var w = S.mvi.pwird;
      if (!w || w.day !== wirdDay()) { w = S.mvi.pwird = { day: wirdDay(), target: (w && w.target) || 0, pages: [] }; }
      if (!(w.target > 0)) w.target = 0;
      if (!w.pages || !w.pages.length) w.pages = [];
      return w;
    }
    /* كل صفحة يفتحها بتتحسب مرة واحدة في ورد النهاردة */
    function wirdMark(p) {
      try {
        var w = wirdState(); p = +p;
        if (!(p >= 1 && p <= TOTAL)) return;
        if (w.pages.indexOf(p) >= 0) return;
        w.pages.push(p); save();
      } catch (e) { }
    }
    function sheetWird() {
      var w = wirdState(), n = w.pages.length, tgt = w.target;
      var html = '<div style="text-align:center;padding:4px 0 8px">' +
        '<div style="font-size:34px;font-weight:700;color:#f4efe2">' + (tgt ? ar(n) + ' / ' + ar(tgt) : ar(n)) + '</div>' +
        '<div style="font-size:12.5px;color:#b8c7d4;margin-top:4px">' +
        esc(tgt ? T('صفحة من ورد النهاردة', 'pages of today\'s wird') : T('صفحة اتقرأت النهاردة', 'pages read today')) + '</div>' +
        (tgt ? '<div style="height:8px;border-radius:6px;background:#ffffff22;margin:12px 4px 0;overflow:hidden">' +
          '<i style="display:block;height:100%;width:' + Math.min(100, Math.round(n / tgt * 100)) + '%;background:#d9b45b"></i></div>' : '') +
        '</div>' +
        '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:14px 0 8px">';
      [1, 2, 3, 5, 10, 20].forEach(function (c) {
        var sel = c === tgt;
        html += '<button data-mvi="wset" data-n="' + c + '" aria-pressed="' + (sel ? 'true' : 'false') + '" ' +
          'style="padding:11px 6px;border-radius:14px;border:1px solid ' + (sel ? '#d9b45b' : '#ffffff1a') + ';background:' + (sel ? '#d9b45b' : '#ffffff0d') + ';color:' + (sel ? '#122234' : '#f4efe2') + ';font:inherit;font-size:14px;font-weight:' + (sel ? '700' : '400') + '">' +
          esc(ar(c) + ' ' + T('صفحة', 'page')) + '</button>';
      });
      html += '</div><div class="mvi-hint">' + esc(T('اختار عدد الصفحات اللي عايز تقراها النهاردة، وكل صفحة تفتحها بتتضاف لوحدها. بيتصفّر مع يوم جديد.', 'Pick how many pages you want today; every page you open counts itself. It resets with a new day.')) + '</div>';
      sheet2(T('ورد الصفحات', 'Daily pages'), html);
    }
    /* ---------------- عدّاد الاستغفار: مستقل، لمسة = واحدة، ومحفوظ ---------------- */
    function istgState() {
      S.mvi = S.mvi || {};
      var t = new Date(); var day = t.getFullYear() + '-' + (t.getMonth() + 1) + '-' + t.getDate();
      var o = S.mvi.istg;
      if (!o || o.day !== day) { o = S.mvi.istg = { day: day, n: 0, total: (o && o.total) || 0 }; }
      return o;
    }
    function sheetIstighfar() {
      var o = istgState();
      var html = '<div style="text-align:center;padding:6px 0 2px">' +
        '<div style="font-size:15px;color:#e8d7a8;line-height:1.9">' + esc(T('أستغفر الله وأتوب إليه', 'I seek Allah\'s forgiveness and turn to Him')) + '</div>' +
        '<div id="mvi-istg-n" style="font-size:44px;font-weight:700;color:#f4efe2;margin:10px 0 2px">' + ar(o.n) + '</div>' +
        '<div style="font-size:12px;color:#b8c7d4" id="mvi-istg-t">' + esc(T('النهاردة · الإجمالي ', 'Today · total ') + ar(o.total)) + '</div>' +
        '</div>' +
        '<button id="mvi-istg-tap" style="width:100%;padding:26px;border-radius:22px;border:1px solid #d9b45b66;background:#1f5a4a;color:#f4efe2;font:inherit;font-size:19px;font-weight:700;margin:12px 0">' +
        esc(T('دوسة = استغفار', 'Tap = one')) + '</button>' +
        '<div class="mvi-list"><button id="mvi-istg-reset"><span>' + esc(T('ابدأ من جديد', 'Start over')) + '</span><i>' + esc(T('النهاردة', 'Today')) + '</i></button></div>';
      var w = sheet2(T('عدّاد الاستغفار', 'Istighfar counter'), html);
      var n = w.querySelector('#mvi-istg-n'), tot = w.querySelector('#mvi-istg-t');
      function paint() {
        var o2 = istgState();
        if (n) n.textContent = ar(o2.n);
        if (tot) tot.textContent = T('النهاردة · الإجمالي ', 'Today · total ') + ar(o2.total);
      }
      var btn = w.querySelector('#mvi-istg-tap');
      if (btn) btn.addEventListener('click', function () { var o2 = istgState(); o2.n++; o2.total++; save(); paint(); try { if (navigator.vibrate) navigator.vibrate(8); } catch (e) { } });
      var rs = w.querySelector('#mvi-istg-reset');
      if (rs) rs.addEventListener('click', function () { var o2 = istgState(); o2.n = 0; save(); paint(); });
    }
    /* التكبير بلمسة مزدوجة: في الرأسي حوالين مكان الدوسة، وفي الأفقي خطوة تكبير */
    function dblZoomToggle(cx, cy) {
      /* the double tap arrives from more than one path (touch detection and the browser's
         own dblclick). One lock so a single double tap toggles exactly once. */
      var nowD0 = Date.now();
      if (nowD0 - (window.__mihDblAt || 0) < 500) return;
      window.__mihDblAt = nowD0;
      clearTimeout(tapDeferT); tapDeferT = 0;
      try { if (CARD) closeCard(); } catch (eCD) { }
      var stage = q('mvi-stage'); if (!stage || st().mode !== 'page') return;
      var landD = false;
      try { landD = q('mvi').classList.contains('ah-scroll'); } catch (eLD) { }
      if (landD) {
        var vd = st(); vd.zoom = (Number(vd.zoom) || 1) > 1.05 ? 1 : 1.5; save();
        try { frameFit(); } catch (eFD) { }
        try { var lvD = q('mvi-zoomv'); if (lvD) lvD.textContent = Math.round(vd.zoom * 100) + '%'; } catch (eFL) { }
        return;
      }
      if (viewScale() > (pageSize(stage, page(), 0).min || 1) + 0.02) {
        var vz = st(); vz.plateZoom = 0; vz.plateX = 0; vz.plateY = 0; save();
        applyZoom(); paintMarks(); return;
      }
      var mnD = pageSize(stage, page(), 0).min || 1;
      zoomTo(Math.min(3, mnD * 2.2), cx, cy);
    }
    /* flow is built the first time he opens it, then kept: switching modes must not
       rebuild 604 blocks while he watches */
    function ensureFlow() {
      var w = flowBox(); if (!w || w.__built) return;
      w.__built = 1; w.innerHTML = flowHTML(); flowBind();
      try { setTimeout(function () { try { flowNumberHits(); } catch (e) { } }, 400); } catch (e0) { }
    }
    function setMode() {
      stopFlowAuto(); cancelPageTurn();
      var v = st(), root = q('mvi');
      if (root) root.setAttribute('data-mode', v.mode);
      if (v.mode === 'flow') {
        /* the fixed number layer belongs to the single-page reader: left over, its buttons
           sat invisibly over the vertical page and swallowed taps meant for the words */
        try { var nl0 = q('mvi-numlayer'); if (nl0) { nl0.innerHTML = ''; nl0.__h = ''; nl0.style.display = 'none'; } } catch (eNL) { }
        ensureFlow();
        var f = flowBox();
        if (f) { var el = f.querySelector('.mvi-blk[data-p="' + page() + '"]'); if (el) f.scrollTop = el.offsetTop;
          /* the plates arrive after the first paint; re-snap so the top of the page is never cut */
          setTimeout(function () { try { var e2 = f.querySelector('.mvi-blk[data-p="' + page() + '"]'); if (e2) f.scrollTop = e2.offsetTop; } catch (e3) { } }, 420); }
      } else {
        try { var nl1 = q('mvi-numlayer'); if (nl1) nl1.style.display = ''; } catch (eNL2) { }
        /* come back to the page he was on, in the front layer, with the turn state reset */
        var cells = [q('mvi-c0'), q('mvi-c1')];
        curCell = 0; turning = false;
        if (cells[0] && cells[1]) {
          cells[1].classList.remove('on'); cells[1].style.transform = '';
          var i1 = cells[1].querySelector('img'); if (i1) { i1.removeAttribute('src'); i1.removeAttribute('data-p'); }
          cells[0].classList.add('on'); cells[0].style.transform = '';
          var i0 = cells[0].querySelector('img');
          if (i0) { i0.setAttribute('data-p', page()); putImg(i0, page()); }
        }
      }
      applyZoom();
      paintMarks();
      if (v.mode==='page') setTimeout(warmAround,0);
    }
    /* The moving cells have their dimensions and image pixels prepared off the hot path. */
    /* ---- page-turn direction: the only place it is decided ----
       TURN_DIR = 1  : a rightward swipe advances, the next page enters from the left
       TURN_DIR = -1 : a leftward swipe advances, the next page enters from the right */
    var TURN_DIR = 1;
    var warm = {}, turnSerial = 0, moving = [];
    function warmPlate(p) {
      if (p < 1 || p > TOTAL || st().mode !== 'page') return null;
      if (warm[p]) return warm[p];
      var img = new Image(), entry = {img:img,ready:false,ok:false};
      warm[p] = entry;
      img.decoding = 'async'; img.setAttribute('data-p',p); img.alt = T('صفحة ' + p, 'Page ' + p);
      fitImg(img,p);
      entry.promise = getURL(p).then(function (url) {
        return new Promise(function (resolve) {
          var settled = false, timeout = setTimeout(function () { leave(false); }, 10000);
          function leave(ok) { if (settled) return; settled=true; clearTimeout(timeout); resolve(ok); }
          img.onload = function () {
            if (img.decode) img.decode().then(function () { leave(true); },function () { leave(img.complete && !!img.naturalWidth); });
            else leave(!!img.naturalWidth);
          };
          img.onerror = function () {
            /* a page that is missing locally still comes from the repo */
            if (LOCAL_PAGES && img.getAttribute('data-fb') !== '1') {
              img.setAttribute('data-fb', '1');
              img.src = srcRemote(p);
              return;
            }
            leave(false);
          };
          img.src = url;
        });
      }).then(function (ok) { entry.ready=true; entry.ok=ok; return ok; });
      return entry;
    }
    function warmAround() {
      if (!q('mvi') || st().mode !== 'page' || turning) return;
      var p = page();
      Object.keys(warm).forEach(function (k) { if (Math.abs(+k-p)>1) delete warm[k]; });
      var entry = warmPlate(p+1); warmPlate(p-1);
      if (!entry) return;
      entry.promise.then(function (ok) {
        if (ok && !turning && page()===p && st().mode==='page') placeWarm(entry,1-curCell);
      });
    }
    function placeWarm(entry,index) {
      var cell=q(index ? 'mvi-c1' : 'mvi-c0');
      if (!cell) return;
      if (entry.img.parentElement===cell) return;
      var former=cell.querySelector('img');
      if (former) { entry.img.id=former.id; former.id=''; cell.replaceChild(entry.img,former); }
      else { entry.img.id=index ? 'mvi-img2' : 'mvi-img'; cell.appendChild(entry.img); }
    }
    function cancelPageTurn() {
      turnSerial++; turning=false; warm={};
      moving.forEach(function (a) { a.cancel(); }); moving=[];
      var c0=q('mvi-c0'),c1=q('mvi-c1');
      if (c0) c0.classList.toggle('on',curCell===0);
      if (c1) c1.classList.toggle('on',curCell===1);
    }
    function turn(dir) {
      if (turning || st().mode !== 'page') return false;
      var p=page()+dir, entry=warmPlate(p), old=curCell;
      var from=q(old ? 'mvi-c1' : 'mvi-c0'), to=q(old ? 'mvi-c0' : 'mvi-c1');
      if (!entry || !from || !to) return false;
      var serial=++turnSerial;
      turning=true;
      function animate(ok) {
        if (serial!==turnSerial || !q('mvi') || st().mode!=='page') return;
        if (!ok) { delete warm[p]; turning=false; toast(T('تعذّر تحميل الصفحة. حاول مرة أخرى.', 'Page did not load. Try again.')); return; }
        placeWarm(entry,1-old);
        to.classList.add('on');
        var incoming=dir*TURN_DIR>0 ? '-100%' : '100%', outgoing=dir*TURN_DIR>0 ? '100%' : '-100%';
        var finished=false;
        function done() {
          if (finished || serial!==turnSerial) return;
          finished=true; from.classList.remove('on'); curCell=1-old; turning=false;
          moving.forEach(function (a) { a.cancel(); }); moving=[];
          to.style.transform=''; from.style.transform='';
          setPage(p); paintChromeOnly();
          if (window.requestIdleCallback) requestIdleCallback(warmAround,{timeout:300}); else setTimeout(warmAround,30);
        }
        if (to.animate) {
          var timing={duration:220,easing:'cubic-bezier(.22,.61,.36,1)',fill:'both'};
          moving=[from.animate([{transform:'translate3d(0,0,0)'},{transform:'translate3d(' + outgoing + ',0,0)'}],timing),
                  to.animate([{transform:'translate3d(' + incoming + ',0,0)'},{transform:'translate3d(0,0,0)'}],timing)];
          moving[1].onfinish=done; setTimeout(done,350);
        } else done();
      }
      if (entry.ready) animate(entry.ok); else entry.promise.then(animate);
      return true;
    }
    var PRE = {};
    function preload(n) {
      if (n < 1 || n > TOTAL || PRE[n]) return;
      PRE[n] = 1; var im = new Image(); im.decoding = 'async'; im.src = src(n);
    }
    function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi,n)); }
    function pageSize(stage, p, z) {
      var n = natSize(p), w = stage.clientWidth, h = stage.clientHeight;
      var fitHeight = h / n.h, fitWhole = Math.min(w / n.w, fitHeight);
      var scale = clamp(z, fitHeight ? fitWhole / fitHeight : 1, 3) * fitHeight;
      var iw = n.w * scale, ih = n.h * scale;
      return {w:iw,h:ih,x:Math.max(0,(iw-w)/2),y:Math.max(0,(ih-h)/2),min:fitHeight ? fitWhole / fitHeight : 1};
    }
    function viewScale() { return Number(st().plateZoom) || 0; } /* default to the complete framed page */
    /* الحبر في السكن مش في النص: كل صفحة فيها هامش شمال أقل من اليمين (١٤.٦ مقابل ٢٥.١
       في المتوسط على ٦٠٤ صفحات). من غير تصحيح، النص بيبان مايل شمال وملزوق في الحد.
       التصحيح: نزحزح الصورة لليمين بمقدار فرق الهامشين، ونكبّرها بنسبة صغيرة عشان
       الحد الشمال يفضل متغطي وما يظهرش فراغ. الحساب من جدول القياس لكل صفحة. */
    function inkFix(p, box) {
      loadCrop();
      var b = CROP && CROP[String(p)];
      if (!b || !box || !box.w) return { dx: 0, k: 1 };
      var nw = natSize(p).w || 750;
      var c = box.w / nw;
      var d = c * (b[2] - b[0]) / 2;          /* قد إيه الحبر بعيد عن نص الصورة */
      if (!isFinite(d) || Math.abs(d) < 0.2) return { dx: 0, k: 1 };
      var k = box.w / Math.max(1, box.w - 2 * Math.abs(d));
      if (!isFinite(k) || k > 1.25) return { dx: 0, k: 1 };
      return { dx: d * k, k: k };
    }
    function fitImg(img, p) {
      var stage = q('mvi-stage'), v = st();
      if (!stage || !img || v.mode !== 'page' || !p) return;
      var scrollMode = false;
      try { scrollMode = !!(q('mvi') && q('mvi').classList.contains('ah-scroll')); } catch (eSM) { }
      if (scrollMode) {
        /* الصفحة في الأفقي بتتملى عرض النافذة وارتفاعها بالسكرول: مفيش قص ولا نزح،
           لأن الصورة هي الصندوق نفسه */
        img.style.width = '100%'; img.style.height = '100%';
        img.style.setProperty('transform', 'none', 'important');
        return;
      }
      var box = pageSize(stage,p,viewScale());
      img.style.width = box.w + 'px'; img.style.height = box.h + 'px';
      var panX = -box.x * clamp(v.plateX || 0,-1,1), panY = -box.y * clamp(v.plateY || 0,-1,1);
      var ink = (viewScale() === 0) ? inkFix(p, box) : { dx: 0, k: 1 };
      /* التصحيح بيتحسب حوالين مركز الصورة، والقاعدة الافتراضية بتحسب من الركن،
         فلازم نثبّت المركز هنا وإلا النزح يتضاعف في اتجاه واحد */
      if (ink.k !== 1) img.style.setProperty('transform-origin', '50% 50%', 'important');
      else img.style.removeProperty('transform-origin');
      var tx = panX + ink.dx;
      var tr = 'translate3d(' + tx.toFixed(2) + 'px,' + panY.toFixed(2) + 'px,0)' + (ink.k !== 1 ? ' scale(' + ink.k.toFixed(5) + ')' : '');
      var crop = plateCrop(p, img, box);
      /* القاعدة في الستايل بتفرض transform:none على صورة الصفحة بـ!important،
         فالنزح والتصحيح لازم يتكتبوا بنفس الأولوية وإلا بيتلغوا */
      img.style.setProperty('transform', crop ? crop + ' ' + tr : tr, 'important');
    }
    /* ---- the printed page fills the paper it is drawn on ----
       Some plates carry a wide white margin of their own (page 1 and 2 are the extreme:
       the printed page is 461x592 inside a 750x1195 scan). While the whole plate is on
       screen we scale it so that the INK fills the cell, and the cell clips the margin.
       Nothing is cut: the box we fit is the ink's own bounding box, measured per page.
       Only the whole-page fit does this; once he zooms, the plain fit is back. */
    var CROP = null, CROPQ = false;
    function loadCrop() {
      if (CROP || CROPQ) return;
      CROPQ = true;
      try {
        var f = new XMLHttpRequest();
        f.open('GET', 'data/plate-crop-v1.json', true);
        f.onload = function () {
          try { var d = JSON.parse(f.responseText); CROP = d && d.pages ? d.pages : {}; } catch (e) { CROP = {}; }
          /* the table can land before or after the plate is drawn: re-fit on both sides of
             the image load so a cold open gets the same crop a resize does */
          var refit = function () {
            try { applyZoom(); } catch (e2) { }
            /* the number layer is measured from the plate's own rect: after a fit it has to be
               laid out again, or a bookmark ring keeps the place it had before the crop */
            try { numberHits(page(), q('mvi-img')); } catch (e3) { }
          };
          refit();
          setTimeout(refit, 120); setTimeout(refit, 400); setTimeout(refit, 900);
        };
        f.onerror = function () { CROP = {}; };
        f.send();
      } catch (e) { CROP = {}; }
    }
    function plateCrop(p, img, box) {
      /* held back: the fit is applied when the crop table lands after the plate is already
         drawn, so on a fresh 360x800 load it silently does nothing. Not shipping a crop that
         only shows up after a resize; the fit below is finished in the next run. */
      var CROP_READY = false; /* المصحف رجع لسلوك ما قبل القص (أحمد 30 Dec 13:02: «القديم» = f3a91cb6). رجّعها true ترجع قص الجوانب */
      if (!CROP_READY) return null;
      loadCrop();
      if (!CROP) return null;
      var b = CROP[String(p)];
      if (!b) return null;
      var cell = img.parentElement;
      if (!cell) return null;
      var nw = img.naturalWidth, nh = img.naturalHeight;
      if (!nw || !nh) return null;
      var c = box.w / nw;                       /* the whole plate's current scale */
      var cs = getComputedStyle(cell);
      var pw = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
      var ph = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
      var cw = cell.clientWidth - pw, ch = cell.clientHeight - ph;
      if (!(cw > 0 && ch > 0)) return null;
      var cwI = nw - b[0] - b[2], chI = nh - b[1] - b[3];
      if (cwI <= 0 || chI <= 0) return null;
      /* الطول كامل: الصورة تتقاس على ارتفاع الخلية بالظبط، والقص في العرض بس (بياض الجوانب) */
      var s = ch / nh;
      if (!(s > 0)) return null;
      /* only while the whole page is on screen: a zoom is his own framing, not ours.
         The test is the drawn box against the cell, not a float compare against a
         recomputed fit, so it cannot flip between two calls for the same page. */
      if (box.w > cw + 1 || box.h > ch + 1) return null;
      var k = s / c;
      if (k < 1.01) return null;                /* nothing to gain: leave the plain fit alone */
      /* measure the layout box with no transform on it: a rect read while an earlier
         transform is still applied would carry that transform into the new one */
      var keep = img.style.transform;
      img.style.transform = 'none';
      var ir = img.getBoundingClientRect(), cr = cell.getBoundingClientRect();
      var baseL = ir.left - cr.left - parseFloat(cs.paddingLeft);
      var baseT = ir.top - cr.top - parseFloat(cs.paddingTop);
      img.style.transform = keep;
      var tx = (cw - cwI * s) / 2 - baseL - b[0] * c * k;
      var ty = -baseT;   /* مفيش أي إزاحة رأسية: أعلى الصفحة على أعلى الخلية، والطول زي ما هو */
      return 'translate3d(' + tx.toFixed(2) + 'px,' + ty.toFixed(2) + 'px,0) scale(' + k.toFixed(5) + ')';
    }
    /* drag the enlarged plate with two fingers: only plateX/plateY change */
    function panBy(dx, dy) {
      var stage = q('mvi-stage'), v = st();
      if (!stage || v.mode !== 'page') return;
      var box = pageSize(stage, page(), viewScale());
      if (!box.x && !box.y) return;
      if (box.x) v.plateX = clamp((v.plateX || 0) - dx / box.x, -1, 1);
      if (box.y) v.plateY = clamp((v.plateY || 0) - dy / box.y, -1, 1);
      fitImg(q('mvi-img'), page());
      fitImg(q('mvi-img2'), page());
    }
    function applyZoom() {
      var a = q('mvi-img'), b = q('mvi-img2');
      if (a) fitImg(a,+a.getAttribute('data-p'));
      if (b) fitImg(b,+b.getAttribute('data-p'));
      Object.keys(warm).forEach(function (p) { var im=warm[p].img; if (!im.isConnected) fitImg(im,+p); });
    }
    function zoomTo(z, cx, cy) {
      var stage = q('mvi-stage'), v = st();
      if (!stage) return;
      if (v.mode === 'flow') {
        var flow = q('mvi-flow'), box = flowBox(), z0 = v.zoom || 1;
        if (!flow || !box) return;
        z = clamp(z,1,3);
        var blk = flow.querySelector('.mvi-blk[data-p="' + page() + '"]');
        var off = blk ? (box.scrollTop - blk.offsetTop) : 0;
        v.zoom = z; save(); applyFlowZoom();
        if (blk) box.scrollTop = blk.offsetTop + off * (z / z0);
        paintMarks(); return;
      }
      var img = visiblePlate();
      if (!img || turning) return;
      var r = stage.getBoundingClientRect(), ir = img.getBoundingClientRect();
      if (!r.width || !r.height || !ir.width || !ir.height) return;
      if (cx == null) cx = r.left + r.width/2;
      if (cy == null) cy = r.top + r.height/2;
      var fx = clamp((cx-ir.left)/ir.width,0,1), fy = clamp((cy-ir.top)/ir.height,0,1);
      var bx = (cx-r.left)/r.width*stage.clientWidth, by = (cy-r.top)/r.height*stage.clientHeight;
      var next = pageSize(stage,page(),z);
      v.plateZoom = clamp(z,next.min,3);
      v.plateX = next.x ? clamp(((stage.clientWidth-next.w)/2+fx*next.w-bx)/next.x,-1,1) : 0;
      v.plateY = next.y ? clamp(((stage.clientHeight-next.h)/2+fy*next.h-by)/next.y,-1,1) : 0;
      applyZoom(); paintMarks();
    }

    /* ---------------- the sharp text layer ----------------
       The plate is 807 px wide and cannot be made sharper, so at zoom the words are
       drawn again as text in the same line breaks, over the plate's own text area.
       Same Uthmanic Hafs font, vector edges at any zoom, ornament untouched. */
    var LINES = window.MIH_LINES_CHUNK || (window.MIH_LINES_CHUNK = {});
    var LINEP = {};
    function linesChunk(p) { return Math.floor((p - 1) / 40); }
    function loadLines(p, cb) {
      /* p arrives as NaN on a cold start with no page yet: that asked for
         data/mushaf-lines-cNaN.js, a 404 on every load */
      if (!(p >= 1 && p <= TOTAL)) { if (cb) { try { cb(); } catch (e) { } } return; }
      var c = linesChunk(p);
      if (LINES[c]) { cb && cb(); return; }
      if (LINEP[c]) { if (cb) LINEP[c].push(cb); return; }
      LINEP[c] = cb ? [cb] : [];
      var s = document.createElement('script');
      s.src = 'data/mushaf-lines-c' + c + '.js?v=1';
      s.onload = s.onerror = function () {
        var q = LINEP[c] || []; delete LINEP[c];
        for (var i = 0; i < q.length; i++) { try { q[i](); } catch (e) { } }
        paintTx();
        try { if (q('mvi')) { frameFit(); refreshFlowCartouches(); } } catch (eL) { }
      };
      document.head.appendChild(s);
    }
    function pageLines(p) {
      var c = LINES[linesChunk(p)];
      return c ? (c[p] || c[String(p)] || null) : null;
    }
    /* the plate's text area, measured from the artwork itself (807x1205 pages) */
    var TX = { x0: 48 / 807, x1: 757 / 807, y0: 143 / 1205, y1: 1131 / 1205, lines: 15, fs: 34 / 807 };
    function buildTx() {
      var fit = q('mvi-fit');
      if (!fit || q('mvi-tx')) return;
      var d = document.createElement('div');
      d.id = 'mvi-tx';
      d.setAttribute('aria-hidden', 'true');
      fit.appendChild(d);
    }
    function paintTx() {
      /* OFF until the plate's own line breaks are known: the layout sources publish 15
         lines and this plate has 16, so the layer lands on the wrong line. Nothing here
         may draw until that is solved. */
      return;
      var d = q('mvi-tx'), stage = q('mvi-stage'), img = visiblePlate();
      if (!d || !stage || !img) return;
      var on = st().mode === 'page' && (st().plateZoom || 0) > 1.04;
      if (!on) { d.style.display = 'none'; d.__p = 0; return; }
      var p = page();
      var rows = pageLines(p);
      if (!rows) { loadLines(p); d.style.display = 'none'; return; }
      if (d.__p !== p) {
        d.__p = p;
        d.innerHTML = rows.map(function (ln) {
          return '<div class="txl">' + ln.map(function (w) { return '<span>' + esc(w) + '</span>'; }).join('') + '</div>';
        }).join('');
      }
      /* sit exactly on the plate: same box, same transform, so pan and zoom carry it */
      var cell = img.parentNode;
      if (!cell) return;
      if (d.parentNode !== cell) cell.appendChild(d);
      var ow = img.offsetWidth || img.clientWidth, oh = img.offsetHeight || img.clientHeight;
      if (!ow || !oh) return;
      var cs = window.getComputedStyle(img);
      d.style.display = 'block';
      d.style.left = (img.offsetLeft + TX.x0 * ow) + 'px';
      d.style.top = (img.offsetTop + TX.y0 * oh) + 'px';
      d.style.width = ((TX.x1 - TX.x0) * ow) + 'px';
      d.style.height = ((TX.y1 - TX.y0) * oh) + 'px';
      d.style.transform = cs.transform && cs.transform !== 'none' ? cs.transform : '';
      d.style.transformOrigin = '50% 50%';
      d.style.fontSize = (ow * TX.fs) + 'px';
      d.style.lineHeight = (((TX.y1 - TX.y0) * oh) / TX.lines) + 'px';
    }

    /* ---------------- the stage: vertical flow ---------------- */
    function flowHTML() {
      var out = '';
      for (var p = 1; p <= TOTAL; p++) {
        var label = 'سورة ' + surahName(pageFacts(p).s);
        out += '<div class="mvi-blk" data-p="' + p + '"><div class="mvi-pl"><img data-p="' + p + '" alt="' + esc(T('صفحة ' + p, 'Page ' + p)) + '"><div class="mvi-mk"></div>' + cartoucheHTML(p) + '</div>' +
          '<img class="ah-fimg" src="frame-ahmed-672.png" alt="" aria-hidden="true">' +
          '<span class="ah-fsu" style="--fs:' + cartoucheScale(label) + '">' + esc(label) + '</span>' +
          '<span class="ah-fpn">' + ar(p) + '</span>' +
          '<div class="mvi-med"><span>' + ar(p) + '</span></div></div>';
      }
      return '<div class="mvi-flow" id="mvi-flow">' + out + '</div>';
    }
    var FIO = null, WARMED = {};
    /* الصفحة اللي جاية بتتفكّ (decode) قبل ما تبان: بدل ما تفضل بيضا وهي بتتفك */
    /* تحميل مسبق صامت لصفحة (مش بيرجّع حاجة). الاسم القديم كان warmPlate وكان
       بيغطي على warmPlate الحقيقي اللي بيرجّع الصفحة الجاهزة، فـturn() كانت
       بتلاقي undefined وترجع من غير ما تقلب — يعني السحب ما كانش بيقلب صفحة. */
    function warmAhead(p) {
      if (!p || p < 1 || p > TOTAL || WARMED[p]) return;
      WARMED[p] = 1;
      try {
        getURL(p).then(function (u) {
          var im = new Image();
          try { im.decoding = 'async'; } catch (e1) { }
          im.src = u;
          if (im.decode) { try { im.decode().catch(function () { }); } catch (e2) { } }
        }).catch(function () { });
      } catch (e) { }
    }
    MIH.__warmPlate = warmAhead;
    function flowBind() {
      var stage = flowBox(), flow = q('mvi-flow');
      if (!stage || !flow) return;
      stage.classList.add('is-flow');
      /* الصباع بيمشي بالصفحة مباشرة في المصحف الرأسي: سكرول متصل عبر حدود الصفحات،
         شغال التصفح التلقائي أو واقف — مفيش هاندلر تاني يخطف الحركة قبلنا */
      if (!stage.__finger) {
        stage.__finger = 1;
        var fy = null;
        stage.addEventListener('touchstart', function (e) {
          if (e.touches.length === 1) { fy = e.touches[0].clientY; flowHold = true; if (st().autoRun) gestureHeld = true; }
          else fy = null;
        }, { passive: true });
        stage.addEventListener('touchmove', function (e) {
          if (fy == null || e.touches.length !== 1) return;
          var y = e.touches[0].clientY, dy = y - fy; fy = y;
          if (!dy) return;
          stage.scrollTop = stage.scrollTop - dy;
          if (e.cancelable) e.preventDefault();
        }, { passive: false });
        stage.addEventListener('touchend', function (e) {
          if (!e.touches.length) { fy = null; if (flowHold) { flowHold = false; setTimeout(function () { gestureHeld = false; }, 400); } }
        }, { passive: true });
      }
      if (FIO) { try { FIO.disconnect(); } catch (e) { } }
      if (window.IntersectionObserver) {
        FIO = new IntersectionObserver(function (es) {
          es.forEach(function (e) { if (e.isIntersecting) { var p = +e.target.getAttribute('data-p'); if (!e.target.__got) { e.target.__got = 1; var im = e.target.querySelector('img'); if (im) putImg(im, p); } warmAhead(p + 1); warmAhead(p + 2); } });
        }, { root: stage, rootMargin: '900px 0px' });
        var b = flow.querySelectorAll('.mvi-blk'); for (var i = 0; i < b.length; i++) FIO.observe(b[i]);
      } else {
        var b2 = flow.querySelectorAll('.mvi-blk'); for (var j = 0; j < b2.length; j++) { var im2 = b2[j].querySelector('img'); if (im2) putImg(im2, +b2[j].getAttribute('data-p')); }
      }
      stage.onscroll = flowScroll;
      stage.addEventListener('wheel',function () { if (st().autoRun) autoPause(); },{passive:true});
      applyFlowZoom();
      var start = flow.querySelector('.mvi-blk[data-p="' + page() + '"]');
      if (start) stage.scrollTop = start.offsetTop;
    }
    function applyFlowZoom() {
      var flow = q('mvi-flow'), stage = flowBox(), v = st();
      if (!flow || !stage) return;
      flow.style.setProperty('width', Math.round((stage.clientWidth - 8) * (v.zoom || 1)) + 'px', 'important');
    }
    /* مواضع البلوكات بتتقاس مرة واحدة وتتخزن: قبل كده كل سكرول كان بيقرأ offsetTop
       لـ٦٠٤ بلوك، وده كان بيجبر المتصفح يعمل layout كامل مع كل حركة صباع */
    var FLOWPOS = null;
    function flowPosBuild(flow) {
      var blk = flow.querySelectorAll('.mvi-blk');
      FLOWPOS = { n: blk.length, tops: [], pages: [] };
      for (var i = 0; i < blk.length; i++) { FLOWPOS.tops.push(blk[i].offsetTop); FLOWPOS.pages.push(+blk[i].getAttribute('data-p')); }
    }
    function flowSync() {
      var flow = q('mvi-flow'), stage = flowBox();
      if (!flow || !stage) return;
      var n = flow.children.length;
      if (!FLOWPOS || FLOWPOS.n !== n) flowPosBuild(flow);
      var y = stage.scrollTop + Math.round(stage.clientHeight * 0.4);
      /* بحث ثنائي على المواضع المخزنة: log2(604) قراءة بدل ٦٠٤ */
      var lo = 0, hi = FLOWPOS.tops.length - 1, best = -1;
      while (lo <= hi) { var mid = (lo + hi) >> 1; if (FLOWPOS.tops[mid] <= y) { best = mid; lo = mid + 1; } else hi = mid - 1; }
      if (best >= 0) { var p = FLOWPOS.pages[best]; if (p !== page()) { st().page = p; S.mushafImgPage = p; save(); paintChromeOnly(); } }
      /* load a couple of pages either side of the visible one */
      for (var k = -1; k <= 1; k++) { var el = flow.querySelector('.mvi-blk[data-p="' + (page() + k) + '"]'); if (el && !el.__got) { el.__got = 1; var im = el.querySelector('img'); if (im) putImg(im, page() + k); } }
    }
    /* السكرول بينادي flowSync مرة واحدة في الفرAME، مش مع كل حدث */
    var flowSyncRaf = 0;
    function flowSyncSoon() {
      if (flowSyncRaf) return;
      flowSyncRaf = requestAnimationFrame(function () { flowSyncRaf = 0; try { flowSync(); } catch (e) { } });
    }
    var flowLastTop = 0;
    function flowScroll() {
      /* a tap can nudge the scroller by a pixel or two; that must not shut the menu the
         same tap just opened */
      var stage0 = flowBox();
      if (stage0) {
        if (CARD && Math.abs(stage0.scrollTop - flowLastTop) > 6) closeCard();
        flowLastTop = stage0.scrollTop;
      } else if (CARD) closeCard();
      flowSyncSoon();
    }
    /* in the vertical flow the page on screen is the block at the reading line, never a stale state value */
    function visiblePage() {
      try {
        var root = q('mvi');
        if (root && root.getAttribute('data-mode') === 'flow') {
          var flow = q('mvi-flow'), stage = flowBox();
          if (flow && stage) {
            var y = stage.scrollTop + Math.round(stage.clientHeight * 0.4), blk = flow.querySelectorAll('.mvi-blk'), best = null;
            for (var i = 0; i < blk.length; i++) { if (blk[i].offsetTop <= y) best = blk[i]; else break; }
            var bp = best ? parseInt(best.getAttribute('data-p'), 10) : 0;
            if (bp >= 1 && bp <= TOTAL) return bp;
          }
        }
      } catch (eV) { }
      return page();
    }
    function paintChromeOnly() {
      var p = visiblePage(), inf = pageFacts(p);
      /* every page change rewrites the frame's own header, not just the top bar */
      try { var rt0 = q('mvi'); frameText(p, rt0 ? (parseFloat(getComputedStyle(rt0).getPropertyValue('--ah-fw')) || 0) : 0); } catch (eF0) { }
      var su = q('mvi-sura'), sub = q('mvi-sub');
      if (su) su.textContent = surahName(inf.s);
      if (sub) sub.textContent = T('صفحة ' + ar(p) + ' · ' + juzName(inf.j), 'Page ' + p + ' · ' + juzName(inf.j));
      var seg = document.querySelectorAll('#mvi [data-mvi="seg"]');
      for (var i = 0; i < seg.length; i++) {
        var k = seg[i].getAttribute('data-seg'), sp = seg[i].querySelector('span');
        if (!sp) continue;
        if (k === 'surah') sp.textContent = surahName(inf.s);
        else if (k === 'page') sp.textContent = ar(p);
        else sp.textContent = ar(inf.j);
      }
      var pg = q('mvi-pg'); if (pg) pg.textContent = ar(p) + ' / ' + ar(TOTAL);
      paintMarks();
    }

    /* ---------------- bookmarks drawn on the plate ---------------- */
    /* المقاس الحقيقي للصفحة هو مقاس الملف اللي وصل، مش رقم مكتوب من زمان.
       اللوحات القديمة كانت 807×1205 واللي بنستخدمها 750×1195، والقاعدة الثابتة
       كانت بتخلي الصندوق أعرض من الصورة، فالصورة بتترسم جواه بشريط فراغ على الجنبين. */
    function natSize(p) {
      var a = q('mvi-img'), b = q('mvi-img2');
      if (a && +a.getAttribute('data-p') === p && a.naturalWidth) return { w: a.naturalWidth, h: a.naturalHeight };
      if (b && +b.getAttribute('data-p') === p && b.naturalWidth) return { w: b.naturalWidth, h: b.naturalHeight };
      return { w: 750, h: 1195 };
    }
    /* marks saved from the ayah sheet live in their own map: fold them in once so the plate
       draws the same ring for them */
    function adoptSheetMarks() {
      try {
        var mk = JSON.parse(localStorage.getItem('mihrabi.ayah.marks.v1') || '{}') || {};
        var bm = S.bookmarks || (S.bookmarks = []), added = 0;
        Object.keys(mk).forEach(function (k) {
          if (!mk[k]) return;
          var pr = k.split(':'), s0 = parseInt(pr[0], 10), a0 = parseInt(pr[1], 10);
          if (!s0 || !a0) return;
          if (!bm.some(function (b) { return b.s === s0 && b.a === a0; })) { bm.push({ s: s0, a: a0, at: Date.now() }); added++; }
        });
        if (added) { try { MIH.save(); } catch (e) { } }
      } catch (e) { }
    }
    function marksOn(p) {
      var bm = S.bookmarks || [], out = [];
      var rows = pageAyahs(p);
      rows.forEach(function (r) {
        if (r.x != null && bm.some(function (b) { return b.s === r.s && b.a === r.a; })) out.push(r);
      });
      return out;
    }
    function paintMarks() {
      var root = q('mvi'); if (!root) return;
      var v = st();
      if (v.mode === 'flow') {
        var stage = flowBox(), blk = root.querySelectorAll('.mvi-blk');
        var top = stage ? stage.getBoundingClientRect().top : 0, h = stage ? stage.clientHeight : 800;
        for (var i = 0; i < blk.length; i++) {
          var r = blk[i].getBoundingClientRect();
          if (r.bottom < top - 200 || r.top > top + h + 200) continue;
          var layer = blk[i].querySelector('.mvi-mk');
          if (layer) { var im = blk[i].querySelector('img'), p0 = +blk[i].getAttribute('data-p');
            if (positionMarkLayer(layer, im, p0, layer.parentElement, true, 'cover')) dots(layer, p0, im); }
        }
        try { flowNumberHits(); } catch (eNH) { }
        return;
      }
      var layer2 = q('mvi-mk'), stage2 = q('mvi-fit'), img = visiblePlate();
      scheduleNumberHits();
      if (!layer2 || !stage2 || !img) return;
      if (turning || !img.naturalWidth) { layer2.style.visibility = 'hidden'; return; }
      layer2.style.visibility = '';
      if (positionMarkLayer(layer2, img, page(), stage2, false)) dots(layer2, page(), img);
    }
    /* الآية المظللة: دوسة على أي حتة في السطر بتظلل الآية اللي تحته وتفضل، ودوسة
       على الورق الفاضي بتشيلها. رقم الآية مش بيلغيها: دوسة الرقم علامة مرجعية بس. */
    function setHl(p, s, a) {
      var v = st(), cur = v.hl;
      if (!p) { if (!cur) return; v.hl = null; save(); try { paintMarks(); } catch (e) { } return; }
      if (cur && +cur.p === +p && cur.s === s && cur.a === a) return;
      v.hl = { p: +p, s: s, a: a };
      save();
      try { paintMarks(); } catch (e2) { }
    }
    function visiblePlate() { var cell = q(curCell ? 'mvi-c1' : 'mvi-c0'); return cell && cell.querySelector('img'); }
    /* الصفحة المرسومة فعلاً: contain بيسيب فراغ على الجنب، cover بيقص الجنب ويملأ الإطار */
    function drawnRect(img, p, mode) {
      if (!img) return null;
      var r = img.getBoundingClientRect();
      if (!r.width || !r.height) return null;
      var n = natSize(p);
      if (!n || !n.w || !n.h) return r;
      var k = (mode === 'cover') ? Math.max(r.width / n.w, r.height / n.h) : Math.min(r.width / n.w, r.height / n.h);
      if (!k) return r;
      return { left: r.left + (r.width - n.w * k) / 2, top: r.top + (r.height - n.h * k) / 2, width: n.w * k, height: n.h * k };
    }
    function plateRect(img, p, contain) {
      if (!img) return null;
      var r = img.getBoundingClientRect();
      if (!r.width || !r.height) return null;
      if (!contain) return r;
      var n = natSize(p), ratio = Math.min(r.width / n.w, r.height / n.h);
      var w = n.w * ratio, h = n.h * ratio;
      return {left: r.left + (r.width - w) / 2, top: r.top + (r.height - h) / 2, width: w, height: h};
    }
    function positionMarkLayer(layer, img, p, parent, contain, fit) {
      var ir = plateRect(img, p, contain);
      if (!ir) return false;
      if (fit) { var rf = drawnRect(img, p, fit); if (rf) ir = rf; }
      /* in landscape the plate is drawn letterboxed inside its element: the element box is
         wider than the printed page, so a layer sized to the element put the ayah wash and the
         bookmark rings out in the empty sides. Measure the drawn page, not the element. */
      try {
        if (getComputedStyle(img).objectFit === 'contain') {
          var r0 = img.getBoundingClientRect(), n0 = natSize(p);
          var k = Math.min(r0.width / n0.w, r0.height / n0.h);
          if (k > 0) ir = { left: r0.left + (r0.width - n0.w * k) / 2, top: r0.top + (r0.height - n0.h * k) / 2, width: n0.w * k, height: n0.h * k };
        }
      } catch (e) { }
      /* and whatever else happens, nothing may be painted outside the page */
      layer.style.overflow = 'hidden';
      var sr = parent.getBoundingClientRect();
      var sx = parent.offsetWidth / sr.width || 1, sy = parent.offsetHeight / sr.height || 1;
      layer.style.left = ((ir.left - sr.left) * sx) + 'px'; layer.style.top = ((ir.top - sr.top) * sy) + 'px';
      layer.style.width = (ir.width * sx) + 'px'; layer.style.height = (ir.height * sy) + 'px';
      return true;
    }
    /* The printed number is a real element: a transparent button centred on the rosette,
       placed from the drawn page's own rectangle so no transformed parent can move it.
       It is on <body>, above the page, and it swallows the tap before the page sees it. */
    /* the text page is the page the reader is on, not a hash prefix: '#/mushaf-img'
       begins with '#/mushaf' and that test was closing the plate's number layer */
    function inTextPage() {
      try { return !!(window.MIH_TEXT_PAGE && document.body && document.body.classList.contains('txpage-on')); } catch (e) { return false; }
    }
    /* علامة المرجعية: ميدالية ذهبية فيها مصحف مفتوح (أصل شفاف في الأصول) */
    var BOOK_HTML = '';
    var NUMHIT = 34;   /* px of target on screen, about 56 natural px */
    function numberHits(p, img) {
      var host0 = document.getElementById('mvi-numlayer');
      /* في الصفحة النصية مفيش بليت مرسوم، فأرقام الآيات عناصر حقيقية جوّا #txpage
         وحلقة الحفظ بتترسم عليها من textpage.js — الطبقة دي بتتقفل هنا عشان ما ترسمش
         حلقة على إحداثيات بليت مش موجود */
      if (inTextPage()) {
        if (host0) { host0.innerHTML = ''; host0.__h = ''; }
        return;
      }
      var host = host0;
      if (!host) {
        host = document.createElement('div');
        host.id = 'mvi-numlayer';
        host.style.cssText = 'position:fixed;inset:0;z-index:25;pointer-events:none';
        document.body.appendChild(host);
      }
      if (!img || !img.naturalWidth) { host.innerHTML = ''; host.__h = ''; return; }
      watchPlate(img);
      var ir = img.getBoundingClientRect();
      if (!ir.width) { host.innerHTML = ''; host.__h = ''; return; }
      /* two coordinate spaces meet here: a measured rosette centre is in plate pixels
         (the page file's own 750x1195), while a fallback framed row is in the artwork's
         807x1205. Each row carries its space, and the divisor follows it. */
      var nPlate = { w: img.naturalWidth, h: img.naturalHeight }, nFramed = natSize(p);
      var z = 1; try { var de = document.documentElement; z = (de.getBoundingClientRect().width / de.offsetWidth) || 1; } catch (e) { }
      /* S is the module's saved state: never shadow it here (it hid every bookmark ring) */
      var rows = pageAyahs(p), html = '', SIZE = NUMHIT / z;
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i]; if (r.x == null) continue;
        var nn = (r.space === 'framed') ? nFramed : nPlate;
        var x = ir.left + (r.x / nn.w) * ir.width;
        var y = ir.top + (r.y / nn.h) * ir.height;
        /* keep the whole target on the screen AND inside the drawn page: a number at the very
           edge used to sit 6 px off the left edge, and a stale measure could put a whole row
           outside the image. Anything the clamp had to move is logged for the check. */
        var half = NUMHIT / 2;
        /* the target belongs to the drawn page: it is kept inside the plate's own rectangle
           (a number printed at the end of a line sits right against the margin), and only
           pulled in further when the plate itself is wider than the screen. */
        /* the target keeps its true place: a number printed at the paper's edge used to be
           pulled 3-4 px inwards and its ring clipped on the left. Only the screen is a bound
           now, so the ring may hang over the paper instead of sliding off the number. */
        var lx = 0, hx = window.innerWidth;
        var ly = 0, hy = window.innerHeight;
        if (hx >= lx) x = Math.max(lx, Math.min(x, hx)); else x = Math.max(half, Math.min(x, window.innerWidth - half));
        if (hy >= ly) y = Math.max(ly, Math.min(y, hy)); else y = Math.max(half, Math.min(y, window.innerHeight - half));
        var isMarked = (S.bookmarks || []).some(function (b) { return b.s === r.s && b.a === r.a; });
        /* no ring around the number: the rosette itself glows (see .mvi-numhit::after) */
        /* الميدالية بنفس قطر الروزيت المطبوعة (٣٤ بكسل على اللوحة) ومتمركزة على مركزها
           بالظبط — مش أوسع منه فما تغطيش كلمة جنبه، ومش متزحلقة عنه */
        var kPlate = Math.min(ir.width / nn.w, ir.height / nn.h) || (ir.width / nn.w) || 0;
        var bkPx = (41 * kPlate / z);
        /* مركز الروزيت المطبوع مش مركز النقطة المسجّلة: قياس دائرة الزخرفة على ٦٦ روزيت
           طلّع (+٤، −٣) بكسل لوحة وقطر ٣٦ — الميدالية بتتزحلق على المركز الحقيقي */
        var bkOx = (3.5 * kPlate / z), bkOy = (3.5 * kPlate / z);
        html += '<button type="button" class="mvi-numhit" data-marked="' + (isMarked ? 1 : 0) + '" data-ayah="' + r.s + ':' + r.a + '" aria-label="' +
          esc(T('رقم الآية ', 'Ayah number ') + ar(r.a)) + '" style="left:' + ((x - NUMHIT / 2) / z).toFixed(1) +
          'px;top:' + ((y - NUMHIT / 2) / z).toFixed(1) + 'px;width:' + SIZE.toFixed(1) + 'px;height:' + SIZE.toFixed(1) + 'px">' +
          '<b class="mvi-bk" aria-hidden="true" style="width:' + bkPx.toFixed(1) + 'px;height:' + bkPx.toFixed(1) + 'px;margin-left:' + bkOx.toFixed(1) + 'px;margin-top:' + bkOy.toFixed(1) + 'px"></b></button>';
      }
      if (host.__h !== html) { host.innerHTML = html; host.__h = html; }
    }
    /* الوضع الرأسي: كل بلوك ليه بلاطته، فأرقام الآيات بتترسم جوّه طبقة البلوك نفسها
       (نسبة من عرض/طول البلاطة) عشان الدوس على الرقم يحفظ علامة زي الوضع الأفقي */
    function flowNumberHits() {
      var flow = q('mvi-flow'); if (!flow) return;
      var blks = flow.querySelectorAll('.mvi-blk');
      for (var i = 0; i < blks.length; i++) {
        var blk = blks[i], mk = blk.querySelector('.mvi-mk'), img = blk.querySelector('img');
        if (!mk || !img) continue;
        var p = +blk.getAttribute('data-p');
        if (!p) continue;
        var wrap = mk.querySelector('.mvi-nhwrap');
        if (!wrap) {
          wrap = document.createElement('div'); wrap.className = 'mvi-nhwrap';
          wrap.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:3';
          mk.appendChild(wrap);
        }
        if (!img.naturalWidth) { if (wrap.__h) { wrap.innerHTML = ''; wrap.__h = ''; } continue; }
        var n = { w: img.naturalWidth, h: img.naturalHeight }, nF = natSize(p);
        var rows = pageAyahs(p), html = '';
        for (var j = 0; j < rows.length; j++) {
          var r = rows[j]; if (r.x == null) continue;
          var nn = (r.space === 'framed') ? nF : n;
          var lx = (r.x / nn.w * 100).toFixed(3), ly = (r.y / nn.h * 100).toFixed(3);
          var mk0 = (S.bookmarks || []).some(function (b) { return b.s === r.s && b.a === r.a; });
          var irb = img.getBoundingClientRect();
          var kb = (irb.width && irb.height) ? Math.max(irb.width / nn.w, irb.height / nn.h) : 0;
          var bkb = 41 * kb, bkox = 3.5 * kb, bkoy = 3.5 * kb;
          html += '<button type="button" class="mvi-numhit" data-marked="' + (mk0 ? 1 : 0) + '" data-ayah="' + r.s + ':' + r.a + '" aria-label="' +
            esc(T('رقم الآية ', 'Ayah number ') + ar(r.a)) + '" style="left:' + lx + '%;top:' + ly +
            '%;width:44px;height:44px;transform:translate(-50%,-50%);pointer-events:auto">' +
            '<b class="mvi-bk" aria-hidden="true" style="width:' + bkb.toFixed(1) + 'px;height:' + bkb.toFixed(1) + 'px;margin-left:' + bkox.toFixed(1) + 'px;margin-top:' + bkoy.toFixed(1) + 'px"></b></button>';
        }
        if (wrap.__h !== html) { wrap.innerHTML = html; wrap.__h = html; }
      }
    }
    MIH.mviNumberHits = numberHits;
    /* the plate can be re-measured by anything that paints after this point (a bookmark band,
       a re-render, the image arriving), so the numbers are placed on the next frame, after
       the page has settled, and again whenever the window or the image changes. */
    var nhRaf = 0;
    function scheduleNumberHits() {
      /* في الصفحة النصية مفيش بليت ومفيش أرقام على طبقة منفصلة، فمفيش داعي لأي frame */
      if (inTextPage()) return;
      if (nhRaf) return;
      nhRaf = requestAnimationFrame(function () {
        nhRaf = 0;
        try { numberHits(page(), visiblePlate()); } catch (e) { }
      });
    }
    MIH.mviScheduleNumberHits = scheduleNumberHits;
    /* anything that changes the plate's size (a toast, a band, the bars, a rotation) moves the
       numbers with it, so watch the image itself instead of guessing when it settled */
    var nhRO = null, nhImg = null;
    function watchPlate(img) {
      if (!window.ResizeObserver || nhImg === img) return;
      try {
        if (nhRO) nhRO.disconnect();
        nhRO = new ResizeObserver(function () { scheduleNumberHits(); });
        nhRO.observe(img);
        nhImg = img;
      } catch (e) { }
    }
    try {
      window.addEventListener('resize', scheduleNumberHits);
      window.addEventListener('orientationchange', scheduleNumberHits);
    } catch (e) { }
    function dots(layer, p, img) {
      /* the ayah whose menu is open keeps a soft highlight behind its words */
      var selBands = function (n) {
        /* Ahmed, 31 Dec: «شيل التظليل عادي» — the ayah that opens the menu is not washed.
           The menu alone says which ayah was tapped. */
        return '';
        var sel = MIH.mpSel;
        if (!sel) return '';
        var rows = pageAyahs(p), out = '';
        for (var i = 0; i < rows.length; i++) {
          var r = rows[i];
          if (r.s !== sel.s || r.a !== sel.a) continue;
          for (var k = 0; k < r.bands.length; k++) {
            var b = r.bands[k];
            /* the band is the line box; pull it in to the words so the wash does not
               run out over the frame. 2% of the plate's width on each side. */
            var pad = n.w * 0.02;
            var bx = b[0] + pad, bw = Math.max(1, b[2] - pad * 2);
            out += '<b class="mvi-sel-band" aria-hidden="true" style="left:' + (bx/n.w*100).toFixed(4) + '%;top:' + (b[1]/n.h*100).toFixed(4) + '%;width:' + (bw/n.w*100).toFixed(4) + '%;height:' + (b[3]/n.h*100).toFixed(4) + '%"></b>';
          }
        }
        return out;
      };
      /* the plate's own size wins: the manifest's sizes are not exact for every page */
      var list = marksOn(p), n = (img && img.naturalWidth) ? { w: img.naturalWidth, h: img.naturalHeight } : natSize(p);
      var html = '';
      list.forEach(function (r) {
        if (st().marks && r.bands.length) r.bands.forEach(function (b) {
          html += '<b class="mvi-bookmark-band" aria-hidden="true" style="left:' + (b[0]/n.w*100).toFixed(4) + '%;top:' + (b[1]/n.h*100).toFixed(4) + '%;width:' + (b[2]/n.w*100).toFixed(4) + '%;height:' + (b[3]/n.h*100).toFixed(4) + '%"></b>';
        });
        html += '<i class="mvi-bookmark-ring' + (st().marks ? ' colored' : '') + '" data-ayah="' + r.s + ':' + r.a + '" style="left:' + (r.x / n.w * 100).toFixed(2) + '%;top:' + (r.y / n.h * 100).toFixed(2) + '%"></i>';
      });
      /* الآية المظللة: إطار رفيع على كل سطر من سطورها، من غير أي تعبئة فوق الحروف */
      var hlv = st().hl;
      if (hlv && +hlv.p === p) {
        var hrows = pageAyahs(p);
        for (var hi = 0; hi < hrows.length; hi++) {
          var hr = hrows[hi];
          if (hr.s !== hlv.s || hr.a !== hlv.a) continue;
          for (var hk = 0; hk < hr.bands.length; hk++) {
            var hb = hr.bands[hk];
            html += '<b class="mvi-hl-band" aria-hidden="true" style="left:' + (hb[0]/n.w*100).toFixed(4) + '%;top:' + (hb[1]/n.h*100).toFixed(4) + '%;width:' + (hb[2]/n.w*100).toFixed(4) + '%;height:' + (hb[3]/n.h*100).toFixed(4) + '%"></b>';
          }
        }
      }
      html = selBands(n) + html;
      /* the printed number gets a real element of its own: 28x28 natural px of transparent
         target centred on the rosette, so a finger tap lands on the number and not on the
         words beside it. The number itself is painted on the page image, untouched. */
      if (layer.__h !== html) { layer.innerHTML = html; layer.__h = html; }
    }

    /* ---------------- which ayah did he touch ---------------- */
    /* the number in its rosette, or else the ayah whose words were touched */
    function resolveTap(p, ix, iy) {
      var hit = resolveRosette(p, ix, iy);
      if (hit) { hit.rosette = true; return hit; }
      /* the empty paper, the page border and the gaps between the lines are not targets:
         the ayah card only comes from a finger on the printed line itself */
      if (!onInk(p, ix, iy)) return null;
      var w = resolveAyah(p, ix, iy);
      if (w) w.rosette = false;
      return w;
    }
    function resolveAyah(p, ix, iy) {
      var rows = pageAyahs(p), best = null, bd = 1e9, word = null, bands = 0;
      for (var i=0;i<rows.length;i++) {
        var r = rows[i];
        if (r.x != null) {
          var dx=r.x-ix, dy=r.y-iy, d=dx*dx+dy*dy;
          if (d<bd) { best=r; bd=d; }
        }
        if (word) continue;
        for (var k=0;k<r.bands.length;k++) {
          var b=r.bands[k];
          if (b[2] < 10 || b[3] < 10) continue;
          bands++;
          /* the band is the ayah's own line box, so it still covers the gaps between words
             and the tail of a line that ends short. Inset it by a finger at both ends: a tap
             opens the card only when it lands on the words, never on the empty margin. */
          var padx = Math.min(16, b[2] * 0.08), pady = Math.min(11, b[3] * 0.22);
          if (ix >= b[0]+padx && ix < b[0]+b[2]-padx && iy >= b[1]+pady && iy < b[1]+b[3]-pady) { word=r; break; }
        }
      }
      /* the first ayah whose printed line the finger is on wins. The rows are stored in
         reading order and their line boxes overlap at the edges, so a later row must not
         overwrite an earlier hit: that is what made every tap on the page open the last
         ayah of the page. */
      if (word) return {r:word,near:false};
      /* a page with no line geometry has only the numbers to go by: keep the nearest one,
         but only inside a finger's width, so the page margin stays inert */
      if (!bands && best && bd <= Math.pow(natSize(p).w*.008,2)) return {r:best,near:true};
      return null;
    }
    function resolveRosette(p, ix, iy) {
      var rows=pageAyahs(p), hit=null, best=1;
      /* Use only the number's interior, never the ayah bands as input targets. */
      for (var i=0;i<rows.length;i++) {
        var r=rows[i]; if (r.x==null) continue;
        var dx=(r.x-ix)/18, dy=(r.y-iy)/22, d=dx*dx+dy*dy;
        if (d<best) { best=d; hit=r; }
      }
      return hit ? {r:hit,near:true} : null;
    }
    function hitTest(cx, cy) {
      /* الوضع الحقيقي من الـDOM: الحالة المحفوظة بتفضل مكتوب فيها page بعد الإيقاف */
      var v = st(), p = page(), rootM = q('mvi'), dmode = rootM && rootM.getAttribute('data-mode');
      if ((dmode || v.mode) === 'flow') {
        var stage = flowBox(), flow = q('mvi-flow'); if (!stage || !flow) return null;
        var blk = flow.querySelectorAll('.mvi-blk');
        for (var i = 0; i < blk.length; i++) {
          var r = blk[i].getBoundingClientRect();
          if (cy >= r.top && cy <= r.bottom) {
            var im = blk[i].querySelector('img'), pp = +blk[i].getAttribute('data-p'), nn = natSize(pp);
            var ir = drawnRect(im, pp, 'cover');
            if (!ir || cx < ir.left || cx > ir.left + ir.width || cy < ir.top || cy > ir.top + ir.height) return null;
            return wrap(pp, resolveTap(pp, (cx - ir.left) / ir.width * nn.w, (cy - ir.top) / ir.height * nn.h));
          }
        }
        return null;
      }
      var img = visiblePlate(); if (!img || turning) return null;
      var ir2 = img.getBoundingClientRect();
      if (cx < ir2.left || cx > ir2.right || cy < ir2.top || cy > ir2.bottom) return { outside: true };
      var n2 = natSize(p);
      /* the plate is drawn to COVER the stage, so part of it is cropped away on one axis.
         Map the finger through the drawn size and its offset, never through the box, or
         every tap lands a line or two off. */
      var sc = Math.max(ir2.width / n2.w, ir2.height / n2.h) || 1;
      var dw = n2.w * sc, dh = n2.h * sc;
      var ox = ir2.left + (ir2.width - dw) / 2, oy = ir2.top + (ir2.height - dh) / 2;
      return wrap(p, resolveTap(p, (cx - ox) / sc, (cy - oy) / sc));
    }
    function wrap(p, hit) { return hit ? { p: p, s: hit.r.s, a: hit.r.a, g: hit.r.g, near: hit.near, rosette: !!hit.rosette } : null; }

    /* The plate provides a verse-end marker, not word or line bounds. */
    var CARD = null;
    function trText(s, a, which) {
      var i = (MIH.surahStart ? MIH.surahStart(s) : 0) + a - 1;
      if (which === 'pickthall') { try { var row = MIH.ayahOf(s, a); return row ? (row[3] || '') : ''; } catch (e) { return ''; } }
      var arr = MIH.trArray ? MIH.trArray('yusufali') : null;
      return arr ? (arr[i] || '') : '';
    }
    function ensureTr(cb) {
      if (MIH.trArray && MIH.trArray('yusufali')) { cb(); return; }
      var f = MIH.trFile ? MIH.trFile('yusufali') : 'data/tr-yusufali.js';
      MIH.loadScript(f, function () { cb(); });
    }
    function ayahTextOf(s, a) { try { var r = MIH.ayahOf(s, a); return r ? r[0] : ''; } catch (e) { return ''; } }
    function isFav(s, a) { return (S.bookmarks || []).some(function (b) { return b.s === s && b.a === a; }); }
    function toggleFav(s, a) {
      var bm = S.bookmarks || (S.bookmarks = []), i = -1;
      for (var k = 0; k < bm.length; k++) if (bm[k].s === s && bm[k].a === a) { i = k; break; }
      if (i >= 0) { bm.splice(i, 1); toast(T('أُزيلت العلامة', 'Bookmark removed')); }
      else { bm.push({ s: s, a: a, at: Date.now() }); toast(T('أُضيفت إلى المفضلة', 'Added to favourites')); }
      /* the ayah sheet (improve27) keeps its own map in localStorage; keep both in step so a
         mark saved from either place is the same mark and draws the same ring */
      try {
        var mk = {};
        try { mk = JSON.parse(localStorage.getItem('mihrabi.ayah.marks.v1') || '{}') || {}; } catch (e0) { mk = {}; }
        if (i >= 0) delete mk[s + ':' + a]; else mk[s + ':' + a] = 1;
        localStorage.setItem('mihrabi.ayah.marks.v1', JSON.stringify(mk));
      } catch (e1) { }
      save(); paint(); if (CARD) paintMenu();
      try { setTimeout(scheduleNumberHits, 60); setTimeout(scheduleNumberHits, 420); } catch (e2) { }
    }
    function setLastRead(s, a) { S.lastRead = { s: s, a: a, at: Date.now() }; save(); toast(T('حُفظ موضع القراءة', 'Reading position saved')); paint(); }
    function shareAyah(s, a) {
      var txt = ''; try { var row = MIH.ayahOf(s, a); txt = row ? row[0] : ''; } catch (e) { }
      var tr = trText(s, a, st().tr);
      var body = txt + '\n' + (tr ? tr + '\n' : '') + '\uFD3E' + surahName(s) + ' \u00B7 ' + T('الآية ', 'Ayah ') + a + '\uFD3F';
      if (navigator.share) { navigator.share({ text: body }).catch(function () { }); return; }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(body).then(function () { toast(T('نُسخت الآية', 'Ayah copied')); }).catch(function () { toast(T('تعذّر النسخ', 'Could not copy')); });
      else toast(T('تعذّر النسخ', 'Could not copy'));
    }
    /* where the finger landed, so the ayah card can point back at it */
    var TAPX = null, TAPY = null;
    function tapAnchor() {
      var anc = document.getElementById('mvi-tap-anchor');
      if (!anc) {
        anc = document.createElement('div');
        anc.id = 'mvi-tap-anchor';
        anc.style.cssText = 'position:fixed;width:2px;height:2px;pointer-events:none;left:0;top:0';
        document.body.appendChild(anc);
      }
      anc.style.left = Math.round(TAPX || window.innerWidth / 2) + 'px';
      anc.style.top = Math.round(TAPY || window.innerHeight / 2) + 'px';
      return anc;
    }
    /* the ayah menu is the app's own card, the one the mushaf had before the paper pages:
       same rows, same order, same wording. Nothing new is designed here. */
    /* the app's tap handler (improve27) used to open its own big sheet; it now calls this */
    function openCard(s, a, p) {
      /* his call: the big navy sheet is gone. The ayah opens the reader's own small popup
         next to the line - listen, tafsir, word meanings, share, mark - one tap away. */
      if (CARD && CARD.s === s && CARD.a === a) { closeCard(); return; }
      CARD = { s: s, a: a, p: p || page() };
      paintMenu();
    }
    MIH.mviOpenCard = function (s, a, p) { openCard(s, a, p); };
    function clearSelection() { var ring = q('mvi-ayah-ring'); if (ring) ring.remove(); var bands=document.querySelectorAll('#mvi .mvi-ayah-band'); for(var i=0;i<bands.length;i++) bands[i].remove(); }
    function closeCard() {
      CARD = null;
      var menu = q('mvi-menu2'); if (menu) menu.remove();
      clearSelection();
    }
    function paintMenu() {
      if (!CARD) return;
      var root = q('mvi'); if (!root) return;
      var s = CARD.s, a = CARD.a, p0 = CARD.p, fav = isFav(s, a);
      var old = q('mvi-menu2'); if (old) old.remove();
      clearSelection();
      var flow = st().mode === 'flow', img = visiblePlate(), anchor = null;
      if (flow) {
        var blk = root.querySelector('.mvi-blk[data-p="' + p0 + '"]');
        img = blk && blk.querySelector('img');
      }
      var frame = flow ? drawnRect(img, p0, 'cover') : plateRect(img, p0, flow), origin = root.getBoundingClientRect();
      var scaleX = root.offsetWidth / origin.width || 1, scaleY = root.offsetHeight / origin.height || 1;
      var mark = pageAyahs(p0).filter(function (r) { return r.s === s && r.a === a; })[0];
      if (mark && mark.x != null && frame) {
        var n0 = natSize(p0);
        anchor = {x: frame.left + frame.width * mark.x / n0.w, y: frame.top + frame.height * mark.y / n0.h};
        if (mark.bands.length) {
          /* no wash, no band, no ring: the menu alone says which ayah was tapped
             (Ahmed, 31 Dec: «مفيش تظليل خالص») */
          var last=mark.bands[mark.bands.length-1];
          anchor={x:clamp(frame.left+frame.width*(last[0]+last[2]/2)/n0.w,origin.left+10,origin.right-10),y:clamp(frame.top+frame.height*(last[1]+last[3])/n0.h,origin.top+54,origin.bottom-10)};
        }
      }

      var menu = document.createElement('div');
      menu.id = 'mvi-menu2'; menu.className = 'mvi-menu2'; menu.__born = Date.now();
      menu.innerHTML =
        row('tafsir', 'i-book', T('التفسير', 'Tafsir'), '') +
        row('maani', 'i-book', T('المعاني', 'Word meanings'), '') +
        row('trans', 'i-globe', T('الترجمة', 'Translation'), '') +
        row('listen', 'i-play', T('الاستماع للآيات', 'Listen'), '') +
        row('fav', 'i-star', fav ? T('إزالة العلامة', 'Remove the mark') : T('علامة على الآية', 'Mark this ayah'), fav ? 'on' : '') +
        row('share', 'i-share', T('نشر', 'Share'), '');
      root.appendChild(menu);

      /* place it under the finger, inside the screen, above it when there is no room below */
      var ar0 = origin;
      var mr = menu.getBoundingClientRect();
      var ax = anchor ? anchor.x : ar0.left + ar0.width / 2;
      var ay = anchor ? anchor.y : ar0.top + ar0.height / 2;
      var left = Math.min(Math.max(8, ax - ar0.left - mr.width / 2), ar0.width - mr.width - 8);
      var below = ay - ar0.top + 10;
      var top = below;
      if (below + mr.height > ar0.height - 8) top = Math.max(8, (ay - ar0.top) - mr.height - 10);
      /* whatever the anchor maths says, the menu stays on the screen: a menu parked under
         the bottom edge is a menu the reader cannot use or close */
      if (!(top >= 8)) top = 8;
      var maxTop = Math.max(8, ar0.height - mr.height - 8);
      if (top > maxTop) top = maxTop;
      if (!(left >= 8)) left = 8;
      if (mr.width) { var maxLeft = Math.max(8, ar0.width - mr.width - 8); if (left > maxLeft) left = maxLeft; }
      menu.style.left = Math.round(left * scaleX) + 'px';
      menu.style.top = Math.round(top * scaleY) + 'px';
      /* first paint can measure before the rows have height; place it once more after layout */
      if (!mr.height && !paintMenu.retried) {
        paintMenu.retried = 1;
        setTimeout(function () { paintMenu.retried = 0; if (CARD) { try { paintMenu(); } catch (e) { } } }, 40);
      }
    }
    function row(k, icon, label, cls) {
      return '<button class="mvi-mrow' + (cls ? ' ' + cls : '') + '" data-mvi="m-' + k + '">' +
        '<svg class="mvi-mico" aria-hidden="true"><use href="#' + icon + '"/></svg><span>' + esc(label) + '</span></button>';
    }

    /* one small line-icon per drawer row, matching the reference capture */
    var RIC = {
      now: '<path d="M4 4.5h7a2 2 0 0 1 2 2V20a2 2 0 0 0-2-1.6H4z"/><path d="M20 4.5h-4a2 2 0 0 0-2 2V20a2 2 0 0 1 2-1.6h4z"/>',
      auto: '<circle cx="12" cy="12" r="8.2"/><path d="M12 8v7.5M8.6 12.2 12 15.6l3.4-3.4"/>',
      index: '<path d="M5 3.6h10.5L19 7.1V20a.9.9 0 0 1-.9.9H5a.9.9 0 0 1-.9-.9V4.5A.9.9 0 0 1 5 3.6z"/><path d="M8 9h7M8 12.4h7M8 15.8h4.5"/>',
      search: '<circle cx="11" cy="11" r="6.2"/><path d="M15.6 15.6 20.5 20.5"/>',
      hifz: '<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20.4 4.2v4.4h-4.4"/><path d="M12 8.2v4l3 1.8"/>',
      tafsir: '<path d="M4 5.2h5.4a2.6 2.6 0 0 1 2.6 2.6V19a2 2 0 0 0-2-1.6H4z"/><path d="M20 5.2h-5.4a2.6 2.6 0 0 0-2.6 2.6V19a2 2 0 0 1 2-1.6h6z"/>',
      maani: '<path d="M4 6.5h16M4 12h16M4 17.5h10"/>',
      audio: '<path d="M4.2 14.5v-2.3a7.8 7.8 0 0 1 15.6 0v2.3"/><path d="M4.2 14.2h2.4v5.2H5.4a1.2 1.2 0 0 1-1.2-1.2z"/><path d="M19.8 14.2h-2.4v5.2h1.2a1.2 1.2 0 0 0 1.2-1.2z"/>',
      trans: '<rect x="3.6" y="4.4" width="16.8" height="15.2" rx="2.2"/><path d="M7.4 9.6h5.2M10 8.2v1.4c0 2-1.2 3.6-2.8 4.4M8 12.4c.8 1.2 2 2 3.4 2.4"/><path d="M14.4 16.4l2.2-5 2.2 5M15.3 14.7h2.6"/>',
      night: '<path d="M20 14.4A8.2 8.2 0 0 1 9.6 4a8.4 8.4 0 1 0 10.4 10.4z"/>',
      tint: '<path d="M12 3.6a8.4 8.4 0 1 0 0 16.8c1.4 0 1.9-.9 1.9-1.8 0-1.6 1-2.2 2.2-2.2h1.5A2.8 2.8 0 0 0 20.4 13c0-5.2-3.8-9.4-8.4-9.4z"/><circle cx="8.6" cy="9.4" r="1"/><circle cx="12" cy="7.6" r="1"/><circle cx="7.6" cy="13.4" r="1"/>',
      marks: '<path d="M7 4.4h10v15.2l-5-3.4-5 3.4z"/>',
      markcolor: '<path d="M7 4.4h10v15.2l-5-3.4-5 3.4z"/><circle cx="12" cy="10" r="1.7"/>',
      dl: '<path d="M12 4v10.4M7.8 10.6 12 14.8l4.2-4.2"/><path d="M5 18.4h14"/>'
    };
    function dressRows(d) {
      try {
        d.querySelectorAll('[data-mvi^="d-"]').forEach(function (bt) {
          var k = bt.getAttribute('data-mvi').slice(2), g = RIC[k];
          if (g && !bt.querySelector('.mvi-ric')) bt.insertAdjacentHTML('afterbegin', '<em class="mvi-ric"><svg viewBox="0 0 24 24">' + g + '</svg></em>');
        });
        var hz = d.querySelector('[data-mvi="d-hifz"]');
        if (hz && !hz.querySelector('.mvi-new')) hz.insertAdjacentHTML('beforeend', '<span class="mvi-new">' + esc(T('جديد', 'New')) + '</span>');
      } catch (e) { }
    }
    /* ---------------- the drawer ---------------- */
    function dw() { var d = q('mvi-dw'); return d; }
    /* The panel stops above the bottom bar so the page can still be left while it is
       open, and one back gesture closes it instead of leaving the page. */
    function panelBounds(d) {
      var bar = q('mvi-nav'), root = q('mvi');
      if (!d || !root) return;
      /* start under the reader's top bar so its own controls stay reachable, and
         run to the bottom of the page area */
      var r = bar ? bar.getBoundingClientRect() : null;
      var top = r && r.height ? Math.round(r.bottom) : 0;
      d.style.top = top + 'px';
      d.style.bottom = '0';
    }
    function openDrawer() {
      try { if (MIH.onMviDrawer) MIH.onMviDrawer(true); } catch (e0) { }
      /* one panel at a time: the drawer closes any open sheet first */
      try { closeSheet2(); } catch (e) { }
      try { if (MIH.ayahClose) MIH.ayahClose(); } catch (e) { }
      var d = dw(), v = q('mvi-veil'); if (!d) return;
      var root = q('mvi');
      if (root && root.classList.contains('no-bars')) root.classList.remove('no-bars');
      d.hidden = false; d.classList.add('on'); if (v) v.hidden = false;
      panelBounds(d); d.scrollTop = 0;
      q('mvi').__dw = 1; drawDrawer();
      try { history.pushState({ mviDw: 1 }, ''); } catch (e) { }
    }
    function closeDrawer(fromBack) {
      try { if (MIH.onMviDrawer) MIH.onMviDrawer(false); } catch (e0) { }
      var d = dw(), v = q('mvi-veil'), was = q('mvi') && q('mvi').__dw;
      if (d) { d.hidden = true; d.classList.remove('on'); }
      if (v) v.hidden = true;
      if (q('mvi')) q('mvi').__dw = 0;
      if (was && !fromBack) { try { if (history.state && history.state.mviDw) history.back(); } catch (e) { } }
    }
    var MI = {
      book: 'M3 5h6a3 3 0 013 3v12a3 3 0 00-3-2H3zM21 5h-6a3 3 0 00-3 3v12a3 3 0 013-2h6z',
      auto: 'M12 4v14M6 12l6 6 6-6',
      index: 'M8 6h12M8 12h12M8 18h12M4 6h.1M4 12h.1M4 18h.1',
      search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l5 5',
      listen: 'M4 15v-3a8 8 0 0116 0v3M4 15h4v5H4zM16 15h4v5h-4z',
      hifz: 'M12 3l9 5-9 5-9-5zM6 11v5c3 3 9 3 12 0v-5',
      night: 'M20 14A8 8 0 1110 4a7 7 0 0010 10z',
      marks: 'M6 3h12v18l-6-4-6 4z',
      text: 'M4 6h16M4 12h16M4 18h10',
      home: 'M4 11l8-7 8 7v9a1 1 0 01-1 1h-5v-6h-4v6H5a1 1 0 01-1-1z',
      more: 'M12 6h.01M12 12h.01M12 18h.01'
    };
    function mIcon(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (MI[n] || MI.text) + '"/></svg>'; }
    function mRow(k, label, ic, val, extra) {
      return '<button class="mm-row" data-mvi="' + k + '"' + (extra || '') + '>' + mIcon(ic) +
        '<span>' + esc(label) + '</span><em>' + (val == null ? '\u2039' : esc(val)) + '</em></button>';
    }

    function mSwitch(id, label, on, disabled) {
      return '<button class="mm-sw' + (disabled ? ' off' : '') + '" data-mvi="' + id + '" aria-pressed="' + (on ? 'true' : 'false') + '"' +
        (disabled ? ' aria-disabled="true" data-soon="1"' : '') + '>' +
        '<span>' + esc(label) + '</span><i></i></button>';
    }
    function drawDrawer() {
      var d = dw(); if (!d) return;
      var v = st(), p = page(), inf = pageInfo(p);
      var autoOn = !!v.auto, reciter = recName();
      var trName = st().tr === 'pickthall' ? 'Pickthall' : 'Yusuf Ali';
      d.innerHTML =
        '<style>' +
        '.mm-h{display:flex;align-items:center;justify-content:space-between;margin:0 4px 12px}' +
        '.mm-h b{font-size:17px;color:#f4efe2}.mm-x{border:0;background:transparent;color:#e8d7a8;font-size:20px;cursor:pointer;padding:4px 8px}' +
        '.mm-hero{display:block;width:100%;text-align:right;padding:16px;border-radius:18px;border:1px solid #d9b45b66;background:linear-gradient(135deg,#1f5a4a,#163b52);color:#f4efe2;cursor:pointer;margin-bottom:12px}' +
        '.mm-hero small{display:block;font-size:12px;color:#e8d7a8}.mm-hero b{display:block;font-size:22px;margin:2px 0 4px}' +
        '.mm-bar{height:5px;background:#ffffff26;border-radius:9px;margin-top:12px;overflow:hidden}.mm-bar i{display:block;height:100%;background:#d9b45b;border-radius:9px}' +
        '.mm-q{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:0 0 6px}' +
        '.mm-q button{display:flex;flex-direction:column;align-items:center;gap:6px;padding:12px 2px;font-size:12.5px;border-radius:16px;border:1px solid #ffffff1a;background:#ffffff0d;color:#f4efe2;cursor:pointer}' +
        '.mm-q button[aria-pressed="true"]{border-color:#d9b45b;background:#d9b45b22}' +
        '.mm-dw h4{color:#d9b45b;font-size:13.5px;margin:18px 6px 8px;font-weight:700}' +
        '.mm-row{display:flex;align-items:center;gap:12px;width:100%;padding:13px 14px;margin-bottom:8px;text-align:right;border-radius:16px;border:1px solid #ffffff1a;background:#ffffff0d;color:#f4efe2;cursor:pointer;font:inherit}' +
        '.mm-row span{flex:1;font-size:15px}.mm-row em{font-style:normal;font-size:12.5px;color:#cdbf9d}' +
        '.mm-row:active,.mm-q button:active{transform:scale(.98)}' +
        '.mm-row svg,.mm-q svg{width:22px;height:22px;fill:none;stroke:#d9b45b;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:none}' +
        '.mm-more{margin-top:6px}.mm-more summary{color:#d9b45b;font-size:13.5px;margin:14px 6px 8px;cursor:pointer;list-style:none}' +
        '.mm-seg2{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 12px}' +
        '.mm-seg2 button{padding:11px 8px;border-radius:14px;border:1px solid #ffffff1a;background:#ffffff0d;color:#f4efe2;font:inherit;font-size:13.5px;cursor:pointer}' +
        '.mm-seg2 button[aria-pressed="true"]{background:#d9b45b;border-color:#d9b45b;color:#122234;font-weight:700}' +
        '.mm-sw{display:flex;align-items:center;gap:12px;width:100%;padding:13px 14px;margin-bottom:8px;text-align:right;border-radius:16px;border:1px solid #ffffff1a;background:#ffffff0d;color:#f4efe2;font:inherit;cursor:pointer}' +
        '.mm-sw span{flex:1;font-size:15px}' +
        '.mm-sw i{flex:none;width:42px;height:24px;border-radius:999px;background:#ffffff26;position:relative;transition:background .15s}' +
        '.mm-sw i::after{content:"";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#f4efe2;transition:transform .15s}' +
        '.mm-sw[aria-pressed="true"] i{background:#d9b45b}.mm-sw[aria-pressed="true"] i::after{transform:translateX(-18px)}' +
        '.mm-sw.off{opacity:.45}' +
        '.mm-zoom{display:grid;grid-template-columns:44px 1fr 44px auto;gap:8px;align-items:center;margin:0 0 12px}' +
        '.mm-zoom button{padding:10px 0;border-radius:14px;border:1px solid #ffffff1a;background:#ffffff0d;color:#f4efe2;font:inherit;font-size:17px;cursor:pointer}' +
        '.mm-zoom b{text-align:center;font-size:15px;color:#d9b45b;font-weight:700}' +
        '.mm-zoom .mm-zreset{font-size:12.5px;padding:10px 12px}' +
        '</style>' +
        '<div class="mm-h"><b>' + esc(T('قائمة المصحف', 'Mushaf menu')) + '</b>' +
        '<button class="mm-x" data-mvi="dwclose" aria-label="' + esc(T('إغلاق', 'Close')) + '">\u2715</button></div>' +
        '<button class="mm-hero" data-mvi="d-now"><small>' + esc(T('تابع القراءة', 'Continue reading')) + '</small>' +
        '<b>' + esc(T('سورة ', 'Surah ') + surahName(inf.s)) + '</b>' +
        '<small>' + esc(T('صفحة ', 'Page ') + ar(p) + T(' من ', ' of ') + ar(TOTAL)) + '</small>' +
        '<div class="mm-bar"><i style="width:' + (p / TOTAL * 100).toFixed(2) + '%"></i></div></button>' +
        '<div class="mm-seg2">' +
        '<button data-mvi="d-mode-seg" data-m="flow" aria-pressed="' + (v.mode === 'flow' ? 'true' : 'false') + '">' + esc(T('المصحف الرأسي', 'Vertical mushaf')) + '</button>' +
        '<button data-mvi="d-mode-seg" data-m="page" aria-pressed="' + (v.mode !== 'flow' ? 'true' : 'false') + '">' + esc(T('المصحف الأفقي', 'Horizontal mushaf')) + '</button>' +
        '</div>' +
        '<div class="mm-zoom">' +
        '<button data-mvi="z-out" aria-label="' + esc(T('تصغير', 'Zoom out')) + '">\u2212</button>' +
        '<b id="mvi-zoomv">' + Math.round((v.zoom || 1) * 100) + '%</b>' +
        '<button data-mvi="z-in" aria-label="' + esc(T('تكبير', 'Zoom in')) + '">+</button>' +
        '<button class="mm-zreset" data-mvi="z-reset">' + esc(T('إعادة', 'Reset')) + '</button>' +
        '</div>' +
        mRow('d-plate', T('المصحف', 'Mushaf'), 'book', T('صفحة ' + ar(p), 'Page ' + p)) +
        mRow('d-auto', T('التصفح التلقائي', 'Auto-browse'), 'auto', autoOn ? T('يعمل', 'On') : T('متوقف', 'Off')) +
        mRow('d-gopage', T('انتقل لصفحة', 'Go to page'), 'index', ar(p)) +
        mRow('d-ssearch', T('البحث جوّه السورة', 'Search in this surah'), 'search', surahName(pageInfo(p).s)) +
        mRow('d-sharepage', T('مشاركة الصفحة كصورة', 'Share the page as an image'), 'book') +
        mRow('d-pwird', T('ورد الصفحات', 'Daily pages'), 'book', (function () { try { var w0 = wirdState(); return w0.target ? ar(w0.pages.length) + ' / ' + ar(w0.target) : ar(w0.pages.length); } catch (e) { return ''; } })()) +
        mRow('d-istg', T('عدّاد الاستغفار', 'Istighfar counter'), 'marks', ar((function(){ try { return istgState().n; } catch(e){ return 0; } })())) +
        mRow('d-dim', T('سطوع الشاشة', 'Screen brightness'), 'text', Math.round((Number(v.dim) || 0) * 100) + '%') +
        mRow('d-landbig', T('نص أكبر في الافقي', 'Larger landscape text'), 'text',
          (v.landBig === 0 ? T('العرض الكامل', 'Full width') : T('أكبر ٤٠٪', '+40%'))) +
        mRow('d-autoturn', T('قلب الصفحة التلقائي', 'Auto page-turn'), 'auto',
          (v.autoTurn ? T('يعمل', 'On') : T('متوقف', 'Off')) + ' \u00b7 ' + ar(autoTurnSec()) + ' ' + T('ث', 's')) +
        mRow('d-index', T('الفهرس', 'Index'), 'index') +
        mRow('d-search', T('البحث', 'Search'), 'search') +
        '<h4>' + esc(T('التحفيظ', 'Memorisation')) + '</h4>' +
        mRow('d-hifz', T('سماع الصفحة آية آية', 'Listen page by page'), 'listen') +
        mRow('d-hifz2', T('الحفظ والتسميع', 'Memorise and recite'), 'hifz') +
        '<h4>' + esc(T('الخصائص', 'Features')) + '</h4>' +
        mRow('d-tafsir', T('التفسير', 'Tafsir'), 'book') +
        mRow('d-maani', T('المعاني', 'Word meanings'), 'text', T('غير متوفر', 'Not available')) +
        mRow('d-audio', T('الصوتيات', 'Audio'), 'listen', reciter) +
        mRow('d-trans', T('الترجمة', 'Translation'), 'text', trName) +
        mSwitch('d-night', T('الوضع الليلي', 'Night mode'), nightOn()) +
        '<h4>' + esc(T('المزيد', 'More')) + '</h4>' +
        mRow('d-marks', T('العلامات', 'Bookmarks'), 'marks') +
        mRow('d-tint', T('لون مصحفك', 'Page surround'), 'text', tintName(v.tint)) +
        mRow('d-markcolor', T('تلوين العلامات', 'Colour the bookmarks'), 'marks', v.marks ? T('مفعّل', 'On') : T('مغلق', 'Off')) +
        mRow('d-dl', T('تنزيل الصفحات', 'Download pages'), 'book', dlSummary()) +
        mRow('d-home', T('الرئيسية', 'Home'), 'home') +
        '</details>';
    }
    /* ---------------- الوضع النصي ----------------
       وضع تاني جنب الصفحات المطبوعة، والافتراضي يفضل الصفحة المطبوعة. النص نفسه من
       نص المصحف المحفوظ في التطبيق، والصفحة المطبوعة لا تتغير. */
    var TXSIZE = 28;
    function textAyat(p) {
      var rows = pageAyahs(p), seen = {}, out = [];
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i]; if (!r.s) continue;
        var k = r.s + ':' + r.a; if (seen[k]) continue; seen[k] = 1;
        var txt = ''; try { var row = MIH.ayahOf(r.s, r.a); txt = row ? row[0] : ''; } catch (e) { }
        if (txt) out.push({ s: r.s, a: r.a, text: txt });
      }
      return out;
    }
    function closeTextMode() { var t = q('mvi-tx'); if (t) t.remove(); }
    function openTextMode() {
      closeTextMode();
      var root = q('mvi'); if (!root) return;
      var p = page(), list = textAyat(p), night = nightOn();
      var wrap = document.createElement('div');
      wrap.id = 'mvi-tx';
      wrap.innerHTML =
        '<style>' +
        '#mvi-tx{position:fixed;inset:0;z-index:8;display:flex;flex-direction:column;background:#F7F1E4;color:#16222E}' +
        '#mvi-tx.night{background:#0E1B2A;color:#F4E9CC}' +
        '#mvi-tx .tx-top{display:flex;align-items:center;gap:10px;justify-content:space-between;padding:10px 12px;border-bottom:1px solid rgba(176,141,79,.35)}' +
        '#mvi-tx .tx-top b{font-size:14.5px}#mvi-tx .tx-top small{font-size:11.5px;opacity:.72}' +
        '#mvi-tx .tx-x{border:1px solid rgba(176,141,79,.55);background:transparent;color:inherit;border-radius:12px;padding:6px 12px;font:inherit;font-size:12.5px;cursor:pointer}' +
        '#mvi-tx .tx-body{flex:1;overflow-y:auto;overflow-x:hidden;touch-action:pan-y;padding:16px 18px 40px;box-sizing:border-box}' +
        '#mvi-tx .tx-txt{font-family:"MushafHafs","Uthmanic Hafs","Mihrabi Mushaf",serif;line-height:2.15;text-align:justify;text-align-last:center}' +
        '#mvi-tx .tx-sura{text-align:center;border:2px solid #B8933F;border-radius:12px;margin:10px 0 14px;padding:6px 10px;font-size:.8em;color:#8A6A24}' +
        '#mvi-tx.night .tx-sura{color:#D9B45B}' +
        '#mvi-tx .tx-num{color:#B8933F;font-size:.82em}' +
        '</style>' +
        '<div class="tx-top"><b>' + esc(T('الوضع النصي', 'Text mode')) + '</b>' +
        '<small>' + esc(T('صفحة ', 'Page ') + ar(p) + ' \u00b7 ' + T('الأصل هو الصفحة المطبوعة', 'the printed page is the default')) + '</small>' +
        '<button class="tx-x" type="button">' + esc(T('رجوع للصفحة', 'Back to the page')) + '</button></div>' +
        '<div class="tx-body"><div class="tx-txt"></div></div>';
      if (night) wrap.classList.add('night');
      root.appendChild(wrap);
      var body = wrap.querySelector('.tx-txt'), html = '';
      list.forEach(function (a) {
        if (a.a === 1) html += '<div class="tx-sura">' + esc(T('سورة ', 'Surah ') + surahName(a.s)) + '</div>';
        html += '<span data-aya="' + a.a + '">' + esc(a.text) + ' <span class="tx-num">\uFD3F' + ar(a.a) + '\uFD3E</span> </span>';
      });
      body.innerHTML = html || '<p>' + esc(T('لا يوجد نص لهذه الصفحة.', 'No text for this page.')) + '</p>';
      try { TXSIZE = Number(localStorage.getItem('mihrabi.tx.font')) || 28; } catch (e) { }
      body.style.fontSize = TXSIZE + 'px';
      wrap.querySelector('.tx-x').onclick = closeTextMode;
      var sc = wrap.querySelector('.tx-body'), startGap = 0, baseSize = TXSIZE, anchor = null, anchorTop = 0;
      var gapOf = function (t) { return Math.sqrt(Math.pow(t[0].clientX - t[1].clientX, 2) + Math.pow(t[0].clientY - t[1].clientY, 2)) || 1; };
      sc.addEventListener('touchstart', function (e) {
        if (e.touches.length !== 2) return;
        startGap = gapOf(e.touches); baseSize = TXSIZE;
        var x = (e.touches[0].clientX + e.touches[1].clientX) / 2, y = (e.touches[0].clientY + e.touches[1].clientY) / 2;
        var el = document.elementFromPoint(x, y);
        anchor = el && el.closest ? el.closest('[data-aya]') : null;
        anchorTop = anchor ? anchor.getBoundingClientRect().top : 0;
      }, { passive: true });
      sc.addEventListener('touchmove', function (e) {
        if (e.touches.length !== 2 || !startGap) return;
        if (e.cancelable) e.preventDefault();
        TXSIZE = Math.min(64, Math.max(20, Math.round(baseSize * gapOf(e.touches) / startGap)));
        body.style.fontSize = TXSIZE + 'px';
        if (anchor) sc.scrollTop += anchor.getBoundingClientRect().top - anchorTop;
      }, { passive: false });
      sc.addEventListener('touchend', function () { if (startGap) { startGap = 0; anchor = null; try { localStorage.setItem('mihrabi.tx.font', TXSIZE); } catch (e) { } } });
    }
    function nightOn() { return document.documentElement.getAttribute('data-theme') === 'dark'; }
    function tintName(t) { return { navy: T('كحلي', 'Navy'), white: T('أبيض', 'White'), grey: T('رمادي', 'Grey'), sand: T('بيج', 'Beige') }[t] || t; }
    function setNight(on) {
      S.theme = on ? 'dark' : 'light';
      try { if (MIH.applyChrome) MIH.applyChrome(); else document.documentElement.setAttribute('data-theme', on ? 'dark' : 'light'); } catch (e) { }
      save(); drawDrawer();
    }
    /* The plate is a printed image and is never recoloured; the colour he picks
       tints the surround and the chrome around it, and is kept in his settings. */
    var TINT_BG = { navy: '#0E1B2A', white: '#FFFFFF', grey: '#E9E9E6', sand: '#F3EAD8' };
    var TINT_CHROME = { navy: '#122234', white: '#F4F2EC', grey: '#DFDFDB', sand: '#EBDFC6' };
    var TINT_INK = { navy: '#F4E9CC', white: '#1B2430', grey: '#1F2A33', sand: '#3A2C18' };
    function applyTint(root, t) {
      if (!root) return;
      /* في وضع النص الورق كريم #FFFCF7 زي صورة أحمد، مش أبيض ومش لون التلوين */
      if (inTextPage()) {
        root.style.setProperty('background', '#FFFCF7', 'important');
        root.style.setProperty('--mv-ink', '#1A1A1A');
        return;
      }
      t = TINT_BG[t] ? t : 'navy';
      root.style.setProperty('background', TINT_BG[t], 'important');
      root.style.setProperty('--mv-ink', TINT_INK[t]);
      var parts = root.querySelectorAll('.mvi-top,.mvi-bars,.mvi-dw');
      /* the drawer now carries the owner's menu, which is white words on a navy surface:
         it keeps the navy chrome in every tint, or the menu disappears into the paper */
      for (var i = 0; i < parts.length; i++) {
        var el = parts[i];
        var navy = el.className && /(^|\s)mvi-dw(\s|$)/.test(el.className);
        el.style.setProperty('background', navy ? TINT_CHROME.navy : TINT_CHROME[t], 'important');
      }
    }
    function setTint(t) { st().tint = t; try { localStorage.setItem('mihrabi.mvi.tint', t); } catch (e) { } save(); paint(); }

    /* ---------------- sheets inside the reader ---------------- */
    function sheet2(title, html, cls) {
      /* one panel at a time: a sheet closes the drawer and the ayah sheet before it opens */
      /* the drawer closes on the next tick: closing it inside this click would let the
         same click fall through to the page and open the ayah sheet */
      setTimeout(function () { try { closeDrawer(1); } catch (e) { } }, 0);
      try { if (MIH.ayahClose) MIH.ayahClose(); } catch (e) { }
      var old = q('mvi-sheet'); if (old) old.remove();
      var w = document.createElement('div');
      w.id = 'mvi-sheet'; w.className = 'mvi-sheet' + (cls ? ' ' + cls : '');
      w.innerHTML = '<div class="mvi-sh"><b>' + esc(title) + '</b><button class="mvi-cx" data-mvi="shclose" aria-label="' + esc(T('إغلاق', 'Close')) + '">\u2715</button></div>' +
        '<div class="mvi-sb">' + html + '</div>';
      var root = q('mvi'); (root || document.body).appendChild(w);
      /* it opens now, not on a frame that may never come: a sheet left parked under the
         bottom edge is a panel the reader can neither use nor close */
      w.classList.add('on');
      w.style.transform = 'none';
      requestAnimationFrame(function () { w.classList.add('on'); w.style.transform = 'none'; });
      setTimeout(function () { if (w.isConnected) { w.classList.add('on'); w.style.transform = 'none'; } }, 380);
      return w;
    }
    function closeSheet2() { var s = q('mvi-sheet'); if (s) s.remove(); }
    /* الخروج من المصحف يقفل اللي مفتوح: التفسير والمعاني والكارت ما يفضلوش معلّقين فوق صفحة تانية */
    function closeMushafLayers() {
      try { closeSheet2(); } catch (e1) { }
      try { closeCard(); } catch (e2) { }
      try { closeDrawer(1); } catch (e3) { }
    }
    window.addEventListener('hashchange', function () {
      try { if (String(location.hash).indexOf('/mushaf-img') < 0) closeMushafLayers(); } catch (e) { }
    });
    MIH.mviClosePanels = function () { try { closeSheet2(); } catch (e) { } try { closeDrawer(1); } catch (e) { } };

    function sheetIndex() {
      var html = '<div class="mvi-list">';
      for (var s = 1; s <= 114; s++) {
        var p = firstPageOfSurah(s);
        html += '<button data-mvi="go" data-p="' + p + '"><span>' + esc(surahName(s)) + '</span><i>' + esc(T('صفحة ', 'p. ') + ar(p)) + '</i></button>';
      }
      sheet2(T('الفهرس', 'Index'), html + '</div>');
    }
    function sheetJuz() {
      var html = '<div class="mvi-list">';
      for (var j = 1; j <= 30; j++) {
        var p = 1;
        for (var q2 = 1; q2 <= TOTAL; q2++) { if (((MIH.juzOfPage ? MIH.juzOfPage(q2) : pageInfo(q2).j)) === j) { p = q2; break; } }
        html += '<button data-mvi="go" data-p="' + p + '"><span>' + esc(juzName(j)) + '</span><i>' + esc(T('صفحة ', 'p. ') + ar(p)) + '</i></button>';
      }
      sheet2(T('الأجزاء', 'Juz'), html + '</div>');
    }
    function sheetPage() {
      sheet2(T('اذهب إلى صفحة', 'Go to page'),
        '<div class="mvi-go"><input id="mvi-pin" type="number" min="1" max="604" inputmode="numeric" placeholder="1 - 604" value="' + page() + '">' +
        '<button data-mvi="goin">' + esc(T('انتقال', 'Go')) + '</button></div>' +
        '<div class="mvi-hint">' + esc(T('من ١ إلى ٦٠٤', 'From 1 to 604')) + '</div>');
    }
    function sheetMarks() {
      var bm = (S.bookmarks || []).slice().sort(function (x, y) { return (y.at || 0) - (x.at || 0); });
      if (!bm.length) { sheet2(T('العلامات المرجعية', 'Bookmarks'), '<div class="mvi-hint">' + esc(T('لا علامات بعد. المس آية على الصفحة ثم «أضف للمفضلة».', 'No bookmarks yet. Tap an ayah then Favourite.')) + '</div>'); return; }
      var html = '<div class="mvi-list">';
      bm.forEach(function (b) {
        var p = GEP[b.s + ':' + b.a] || (MIH.pageForAyah ? MIH.pageForAyah(b.s, b.a) : 1);
        html += '<button data-mvi="gobm" data-p="' + p + '" data-s="' + b.s + '" data-a="' + b.a + '"><span>' + esc(surahName(b.s)) + ' \u00B7 ' + esc(ar(b.a)) + '</span><i>' + esc(T('صفحة ', 'p. ') + ar(p)) + '</i></button>';
      });
      sheet2(T('العلامات المرجعية', 'Bookmarks'), html + '</div>');
    }
    function sheetTrans() {
      var cur = st().tr;
      sheet2(T('الترجمة', 'Translation'),
        '<div class="mvi-list">' +
        '<button data-mvi="trset" data-t="yusufali" class="' + (cur === 'yusufali' ? 'on' : '') + '"><span>عبد الله يوسف علي</span><i>Abdullah Yusuf Ali (d. 1953)</i></button>' +
        '<button data-mvi="trset" data-t="pickthall" class="' + (cur === 'pickthall' ? 'on' : '') + '"><span>محمد مارماديوك بكثال</span><i>Marmaduke Pickthall (d. 1936)</i></button>' +
        '</div><div class="mvi-hint">' + esc(T('الترجمتان ملك عام، ونُشرتا قبل انقضاء مدة الحماية.', 'Both translations are public domain.')) + '</div>');
    }
    /* ---------------- نزّل صوت السورة من جوّه المصحف ---------------- */
    /* The reader streams per-ayah audio; keeping a surah on the device uses the library's own
       per-surah source (the same one the reciters page downloads), never a new one. */
    function libReciterForAudio() {
      var cur = (S && S.ayahReciter) || 'ar.alafasy', list = MIH.ayahReciters || [], row = null;
      for (var i = 0; i < list.length; i++) if (list[i][0] === cur) { row = list[i]; break; }
      var lib = window.MIH_RECITERS || [];
      function key(x) {
        return String(x || '').toLowerCase().replace(/[`'\u2019\u02bc\u0640]/g, '').replace(/[^a-z\u0600-\u06FF]+/g, ' ').trim();
      }
      var want = row ? key(row[3]) : '';
      if (want) for (var j = 0; j < lib.length; j++) if (key(lib[j].en) === want) return lib[j];
      for (var k = 0; k < lib.length; k++) if (lib[k].id === 5) return lib[k];
      return null;
    }
    function sheetAudio() {
      var list = MIH.ayahReciters || [], cur = S.ayahReciter || 'ar.alafasy';
      var s = pageInfo(page()).s, rec = libReciterForAudio();
      var rid = rec ? rec.id : null;
      var onDev = !!(rid && MIH.dlHas && MIH.dlHas(rid, s));
      var recName = rec ? (rec.ar || rec.en || '') : '';
      var html = '<div class="mvi-list"><button data-mvi="dla" id="mvi-dla" class="' + (onDev ? 'on' : '') + '">' +
        '<span>' + esc(T('نزّل صوت السورة', 'Download this surah\u2019s audio')) + '</span>' +
        '<i id="mvi-dla-s">' + esc(onDev ? T('على جهازك', 'On your device') : surahName(s)) + '</i></button></div>' +
        '<div class="mvi-hint" id="mvi-dla-h">' + esc(T('سورة ', 'Surah ') + surahName(s) + T(' بصوت ', ' read by ') + recName +
          T(' — تتحفظ على جهازك وتشتغل بدون نت. نفس مصدر الصوت اللي في المكتبة، ومفيش حاجة بتخرج من المصحف.',
            ' — kept on your device and plays without internet. Same audio source as the library; you stay in the reader.')) + '</div>' +
        '<div class="mvi-list">';
      list.forEach(function (r) {
        html += '<button data-mvi="recset" data-r="' + esc(r[0]) + '" class="' + (r[0] === cur ? 'on' : '') + '"><span>' + esc(r[2]) + '</span><i>' + esc(r[3] || '') + '</i></button>';
      });
      var w = sheet2(T('الصوتيات', 'Audio'), html + '</div>');
      var btn = w.querySelector('#mvi-dla'), sub = w.querySelector('#mvi-dla-s');
      if (!btn) return;
      btn.addEventListener('click', function () {
        if (!rid || !MIH.dlSurah) { toast(T('القارئ ده مش في المكتبة', 'That reciter is not in the library')); return; }
        if (btn.dataset.busy === '1') return;
        if (MIH.dlHas(rid, s)) {
          MIH.dlDelete(rid, s).then(function () {
            btn.classList.remove('on'); if (sub) sub.textContent = surahName(s);
            toast(T('اتمسحت من جهازك', 'Removed from your device'));
          }).catch(function () { toast(T('معرفناش نمسحها', 'Could not remove it')); });
          return;
        }
        btn.dataset.busy = '1';
        if (sub) sub.textContent = T('بننزل', 'Downloading') + ' 0%';
        MIH.dlSurah(rid, s, function (pct) { if (sub) sub.textContent = T('بننزل', 'Downloading') + ' ' + ar(pct) + '%'; })
          .then(function () {
            btn.dataset.busy = '0'; btn.classList.add('on');
            if (sub) sub.textContent = T('على جهازك', 'On your device');
            toast(T('اتنزلت على جهازك — تشتغل بدون نت', 'Saved on your device - works without internet'));
          })
          .catch(function (e) {
            btn.dataset.busy = '0';
            var why = MIH.dlReason ? MIH.dlReason(e) : T('التنزيل ما كملش', 'The download did not finish');
            if (sub) sub.textContent = why;
          });
      });
    }
    function sheetTint() {
      var cur = st().tint, html = '<div class="mvi-tints">';
      [['navy', T('كحلي', 'Navy')], ['white', T('أبيض', 'White')], ['grey', T('رمادي', 'Grey')], ['sand', T('بيج', 'Beige')]].forEach(function (t) {
        html += '<button data-mvi="tintset" data-t="' + t[0] + '" class="' + (cur === t[0] ? 'on' : '') + '"><i class="sw-' + t[0] + '"></i><span>' + esc(t[1]) + '</span></button>';
      });
      sheet2(T('لون مصحفك', 'Page surround'), html + '</div><div class="mvi-hint">' +
        esc(T('هذا لون الخلفية حول الصفحة المطبوعة، والصفحة نفسها تبقى كما طُبعت.', 'This is the surround behind the printed page; the plate itself stays as printed.')) + '</div>');
    }
    function sheetHifz() {
      var inf = pageInfo(page()), rows = pageAyahs(page());
      var first = rows.length ? rows[0] : { s: inf.s, a: inf.a };
      sheet2(T('التحفيظ', 'Memorisation'),
        '<div class="mvi-list">' +
        '<button data-mvi="hifz-play" data-s="' + first.s + '" data-a="' + first.a + '"><span>' + esc(T('سماع الصفحة آية آية', 'Listen to this page')) + '</span><i>\u25B6</i></button>' +
        '</div><div class="mvi-hint">' +
        esc(T('يبدأ المشغل من أول آية في الصفحة. في المشغل تضبط التكرار (×٢، ×٣ … أو ∞) لتسمع الآية أكثر من مرة للحفظ.', 'The player starts at the first ayah of the page; set the repeat there to hear it more than once.')) + '</div>');
    }
    function sheetDl() {
      var d = dl(), inf = pageInfo(page()), p = page();
      var body = '<div class="mvi-list">' +
        '<button data-mvi="dl" data-w="page" data-n="' + p + '"><span>' + esc(T('هذه الصفحة', 'This page')) + '</span><i>' + esc(T('صفحة ', 'p. ') + ar(p)) + '</i></button>' +
        '<button data-mvi="dl" data-w="juz" data-n="' + inf.j + '"><span>' + esc(T('هذا الجزء', 'This juz')) + '</span><i>' + esc(juzName(inf.j)) + '</i></button>' +
        '<button data-mvi="dl" data-w="surah" data-n="' + inf.s + '"><span>' + esc(T('هذه السورة', 'This surah')) + '</span><i>' + esc(surahName(inf.s)) + '</i></button>' +
        '<button data-mvi="dl" data-w="all" data-n="0"><span>' + esc(T('المصحف كله', 'The whole mushaf')) + '</span><i>' + esc(T('٦٠٤ صفحة', '604 pages')) + '</i></button>' +
        '<button data-mvi="dlaudio" data-n="' + inf.s + '"><span>' + esc(T('نزّل صوت السورة', 'Download this surah audio')) + '</span><i>' + esc(surahName(inf.s)) + '</i></button>' +
        (d.state === 'running' ? '<button data-mvi="dlstop"><span>' + esc(T('إيقاف التنزيل', 'Stop')) + '</span><i>' + esc(ar(d.got) + ' / ' + ar(d.total)) + '</i></button>' : '') +
        '</div>' +
        '<div class="mvi-hint">' + esc(T('المحفوظ: ', 'Saved: ') + dlSummary() + '. ' +
          T('الصور تُخزن على جهازك، فتقرأ بدون إنترنت.', 'Pages are kept on your device and read without a connection.')) + '</div>';
      sheet2(T('تنزيل الصفحات', 'Download pages'), body);
    }
    /* البند الثامن: تنزيل صوت السورة من جوّه المصحف، بنفس مصدر المكتبة (مشاري العفاسي = ٥،
       وهو نفس قارئ التلاوة الافتراضي). الحالة بتظهر في نفس المكان: جارٍ / على جهازك / فشل. */
    function dlAudio(n) {
      var set = function (t) { var e = q('dl-a-state'); if (e) e.textContent = t; };
      sheet2(T('صوت السورة', 'Surah audio'),
        '<div class="mvi-list"><div id="dl-a-state" class="mvi-hint">' + esc(T('جارٍ بدء التنزيل…', 'Starting…')) + '</div></div>' +
        '<div class="mvi-hint">' + esc(T('المصدر: نفس مصدر المكتبة (مشاري راشد العفاسي)، والصوت يتخزن على جهازك ويشتغل بدون إنترنت.', 'Source: the library source (Mishari Rashid al-Afasy). The audio is kept on your device and plays offline.')) + '</div>');
      if (!MIH.dlSurah) { set(T('التنزيل مش متاح في النسخة دي.', 'Download is not available in this build.')); return; }
      set(T('جارٍ التنزيل…', 'Downloading…'));
      MIH.dlSurah(5, n, function (pct) { set(T('جارٍ التنزيل ', 'Downloading ') + ar(Math.round(pct || 0)) + '٪'); })
        .then(function () { set(T('على جهازك ✓ — تشتغل بدون إنترنت', 'On your device ✓ — plays offline')); })
        .catch(function (e) { set(T('فشل التنزيل: ', 'Download failed: ') + ((e && e.message) ? e.message : T('سبب غير معروف', 'unknown'))); });
    }
    function sheetAuto() {
      var v = st(), on = !!v.auto;
      sheet2(T('التصفح التلقائي', 'Auto-browse'),
        '<div class="mvi-list">' +
        '<button data-mvi="autotog"><span>' + esc(on ? T('إيقاف', 'Stop') : T('ابدأ', 'Start')) + '</span><i>' + (on ? '\u23F8' : '\u25B6') + '</i></button>' +
        '</div><div class="mvi-hint">' + esc(T('ينتقل بالصفحات وحدها في الوضع الرأسي. المس الشاشة لإيقافه.', 'Scrolls the vertical view on its own. Tap the screen to stop.')) + '</div>');
    }
    /* قلب الصفحة التلقائي: مفتاح ومدة، والاتنين بإيده ومحفوظين. */
    function sheetAutoTurn() {
      var on = !!st().autoTurn, sec = autoTurnSec();
      var html = '<div class="mvi-list">' +
        '<button data-mvi="attog"><span>' + esc(on ? T('إيقاف', 'Stop') : T('ابدأ', 'Start')) + '</span><i>' + (on ? '\u23F8' : '\u25B6') + '</i></button>' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:14px 0 10px">';
      for (var i = 0; i < AUTO_TURN_CHOICES.length; i++) {
        var c = AUTO_TURN_CHOICES[i], sel = c === sec;
        html += '<button data-mvi="atset" data-s="' + c + '" aria-pressed="' + (sel ? 'true' : 'false') + '" ' +
          'style="padding:11px 6px;border-radius:14px;border:1px solid ' + (sel ? '#d9b45b' : '#ffffff1a') + ';' +
          'background:' + (sel ? '#d9b45b' : '#ffffff0d') + ';color:' + (sel ? '#122234' : '#f4efe2') + ';' +
          'font:inherit;font-size:14px;font-weight:' + (sel ? '700' : '400') + ';cursor:pointer">' +
          esc(ar(c) + ' ' + T('ثانية', 'sec')) + '</button>';
      }
      html += '</div><div class="mvi-hint">' +
        esc(T('يقلب الصفحة وحده كل المدة اللي تختارها، ويفضل مضبوط زي ما سيبه لو خرجت ورجعت. أوقفه من هنا في أي وقت.',
          'Turns the page by itself at the interval you pick, and stays set the way you left it when you come back. Stop it here any time.')) + '</div>';
      sheet2(T('قلب الصفحة التلقائي', 'Auto page-turn'), html);
    }
    var TAFSIR, tafsirPending;
    function loadTafsir() {
      if (TAFSIR) return Promise.resolve(TAFSIR);
      if (!tafsirPending) tafsirPending = fetch('data/tafsir-muyassar-1.0.1.json', {cache:'no-cache'}).then(function (r) {
        if (!r.ok) throw new Error('Tafsir unavailable');
        return r.json();
      }).then(function (d) {
        if (!d || !d.meta || !d.ayahs || Object.keys(d.ayahs).length !== 6236) throw new Error('Tafsir incomplete');
        return (TAFSIR = d.ayahs);
      }).catch(function (e) { tafsirPending = null; throw e; });
      return tafsirPending;
    }
    function sheetTafsir(s, a) {
      if (!s || !a) { sheet2(T('التفسير', 'Tafsir'), '<p class="mvi-hint">' + esc(T('اضغط على آية لقراءة تفسيرها.', 'Tap an ayah to read its tafsir.')) + '</p>'); return; }
      var credit = "التفسير الميسر — مجمع الملك فهد لطباعة المصحف الشريف، عن موسوعة القرآن الكريم QuranEnc.com، الإصدار 1.0.1";
      var node = sheet2(T('التفسير', 'Tafsir') + ' · ' + surahName(s) + ' ' + ar(a),
        '<p id="mvi-tafsir-text" dir="rtl" style="white-space:pre-wrap;line-height:1.9" aria-live="polite">' + esc(T('جارٍ تحميل التفسير…', 'Loading tafsir…')) + '</p>' +
        '<p id="mvi-tafsir-credit" class="mvi-hint" lang="ar" dir="rtl" hidden>' + esc(credit) + '</p>');
      loadTafsir().then(function (d) {
        if (!node.isConnected) return;
        var text = d[s + ':' + a];
        if (typeof text !== 'string' || !text.length) throw new Error('Ayah not found');
        node.querySelector('#mvi-tafsir-text').textContent = text;
        node.querySelector('#mvi-tafsir-credit').hidden = false;
      }).catch(function () {
        if (!node.isConnected) return;
        node.querySelector('#mvi-tafsir-text').textContent = T('تعذّر تحميل التفسير. اتصل بالإنترنت ثم أعد المحاولة.', 'Tafsir did not load. Connect to the internet and try again.');
      });
    }
    /* ---- licensed word meanings (QuranEnc, al-Siraj 1.0.0) ---- */
    var MAANI = null, maaniLoading = null;
    var MAANI_CREDIT2 = T('المختصر في تفسير القرآن الكريم — مركز تفسير للدراسات القرآنية، عن موسوعة القرآن الكريم QuranEnc.com، الإصدار 1.0.0',
      'Al-Mukhtasar fi Tafsir al-Quran al-Karim - Tafsir Center for Quranic Studies, via QuranEnc.com, version 1.0.0');
    var MAANI_CREDIT = T('معاني الكلمات — من كتاب السراج في بيان غريب القرآن، عن موسوعة القرآن الكريم QuranEnc.com، الإصدار 1.0.0', 'Word meanings - from al-Siraj fi Bayan Gharib al-Quran, via QuranEnc.com, version 1.0.0');
    function loadMaani() {
      if (MAANI) return Promise.resolve(MAANI);
      if (maaniLoading) return maaniLoading;
      maaniLoading = Promise.all([
        fetch('data/word-meanings-v1.json').then(function (r) { return r.json(); }).catch(function () { return null; }),
        fetch('data/mokhtasar-v1.json').then(function (r) { return r.json(); }).catch(function () { return null; })
      ]).then(function (both) {
        var seraj = both[0], mokh = both[1];
        if (!seraj && !mokh) { maaniLoading = null; return null; }
        MAANI = { seraj: seraj && seraj.ayahs, mokh: mokh && mokh.ayat };
        return MAANI;
      }).catch(function () { maaniLoading = null; return null; });
      return maaniLoading;
    }
    function sheetMaani(s, a) {
      if (!s || !a) { sheetNa(T('المعاني', 'Word meanings')); return; }
      var w = sheet2(T('المعاني', 'Word meanings'), '<div class="mvi-hint">' + esc(T('جار التحميل…', 'Loading...')) + '</div>');
      loadMaani().then(function (j) {
        var box = w && w.querySelector ? w.querySelector('.mvi-sb') : null;
        if (!box) return;
        /* Both editions ship whole and untouched; which one is shown is decided here,
           at read time: the word-level source first, its own ayah meaning only when
           that source has no entry for this ayah. Nothing is merged or trimmed. */
        var wordNode = j && j.seraj ? j.seraj[s + ':' + a] : null;
        var words = wordNode ? (Array.isArray(wordNode) ? wordNode : (wordNode.w || null)) : null;
        var ayahText = j && j.mokh ? j.mokh[s + ':' + a] : null;
        var body;
        if (!j) body = '<div class="mvi-hint">' + esc(T('معاني الكلمات مش متاحة دلوقتي.', 'Word meanings are not available right now.')) + '</div>';
        else if (words && words.length) {
          body = '<h4 class="mvi-mnh">' + esc(T('معاني الكلمات', 'Word meanings')) + '</h4><div class="mvi-maani">' +
            words.map(function (e) { return '<div class="mvi-mn"><b>' + esc(e.q || '') + '</b><span>' + esc(e.m || '') + '</span></div>'; }).join('') + '</div>';
        } else if (ayahText) {
          body = '<h4 class="mvi-mnh">' + esc(T('معنى الآية', 'Meaning of the ayah')) + '</h4>' +
            '<div class="mvi-maani"><div class="mvi-mt">' + esc(ayahText) + '</div></div>';
        } else {
          body = '<div class="mvi-hint">' + esc(T('المصدر مفيش عنده ملاحظة للآية دي.', 'The source has no note for this ayah.')) + '</div>';
        }
        box.innerHTML = body + '<div class="mvi-hint mvi-maani-cr">' + esc(MAANI_CREDIT) + '<br>' + esc(MAANI_CREDIT2) + '</div>';
      });
    }

    function sheetNa(what) {
      sheet2(what, '<div class="mvi-hint">' +
        esc(T('لا يوجد نص مرخّص لهذا في التطبيق، فلا نكتبه من الذاكرة. حين يوجد مصدر مرخّص سيظهر هنا.',
          'The app has no licensed text for this, so none is written from memory. It will appear here when a licensed source exists.')) + '</div>');
    }

    /* ---------------- moving around ---------------- */
    function goPage(p, keepCard) {
      if (st().mode==='page') cancelPageTurn();
      setPage(p);
      if (!keepCard) closeCard();
      var v = st();
      if (v.mode === 'flow') {
        var stage = flowBox(), flow = q('mvi-flow');
        if (stage && flow) { var el = flow.querySelector('.mvi-blk[data-p="' + page() + '"]'); if (el) stage.scrollTop = el.offsetTop; }
      } else {
        var img = visiblePlate();
        if (img) { img.setAttribute('data-p', page()); fitImg(img,page()); putImg(img,page()); setTimeout(warmAround,0); }
      }
      paint();
    }
    function stepBy(k) {
      var p = page(), inf = pageInfo(p);
      if (k === 'surah') {
        var s = inf.s;
        if (p > firstPageOfSurah(s)) return goPage(firstPageOfSurah(s));
        return goPage(firstPageOfSurah(Math.max(1, s - 1)));
      }
      if (k === 'juz') {
        var j = inf.j, q2;
        var firstOfJ = function (jj) { for (q2 = 1; q2 <= TOTAL; q2++) if (((MIH.juzOfPage ? MIH.juzOfPage(q2) : pageInfo(q2).j)) === jj) return q2; return 1; };
        if (p > firstOfJ(j)) return goPage(firstOfJ(j));
        return goPage(firstOfJ(Math.max(1, j - 1)));
      }
      goPage(p - 1);
    }
    function firstAyahOfPage() {
      var rows = pageAyahs(page());
      if (rows.length) return rows[0];
      var inf = pageInfo(page());
      return { s: inf.s, a: inf.a };
    }
    function playPage() {
      var f = firstAyahOfPage();
      if (MIH.playAyah) MIH.playAyah(f.s, f.a);
    }
    function ayahStep(d) {
      var pl = MIH.ayahPlaying && MIH.ayahPlaying();
      if (!pl) { playPage(); return; }
      var a = pl.a + d, s = pl.s, total = 0;
      try { total = window.MIH_QURAN.s[s - 1][4]; } catch (e) { }
      if (a < 1) { s = Math.max(1, s - 1); a = 1; try { total = window.MIH_QURAN.s[s - 1][4]; a = total; } catch (e) { } }
      if (total && a > total) { if (s < 114) { s = s + 1; a = 1; } else { a = total; } }
      if (MIH.playAyah) MIH.playAyah(s, a);
    }
    function toggleBars() { var r = q('mvi'); if (r) r.classList.toggle('no-bars'); }
    /* ☰: ظاهر في الأول، وأول دوسة على الصفحة تخفيه، والدوسة اللي بعدها ترجّعه.
       مستمعين إضافيين بس — مفيش stopPropagation ولا preventDefault، فمسار الدوسة
       والتصفح التلقائي ما بيتلمسوش. ولو القائمة مفتوحة بيفضل زي ما هو. */
    (function () {
      var last = 0;
      function setAway(on) { var r = q('mvi'); if (r) r.classList[on ? 'add' : 'remove']('fab-away'); }
      function onTap(e) {
        var r = q('mvi');
        if (!r || r.getAttribute('data-mode') !== 'page') return;
        if (r.__dw) { setAway(false); return; }
        var t = e.target;
        if (t && t.closest && t.closest('#mvi-dw,.mvi-top,.mvi-bars,#mvi-menu2,#mvi-card,.mvi-auto2,#mvi-a2,.mvi-sheet,#mvi-veil,#mvi-fab,.ah-fr,#mvi-numlayer')) return;
        var now = Date.now(); if (now - last < 260) return; last = now;
        setAway(!r.classList.contains('fab-away'));
      }
      document.addEventListener('touchend', function (e) { if (e.changedTouches && e.changedTouches.length) onTap(e); }, true);
      document.addEventListener('click', function (e) { if (e.detail) onTap(e); }, true);
    })();

    /* ---------------- clicks ---------------- */
    function onClick(e) {
      var b = e.target.closest ? e.target.closest('[data-mvi]') : null;
      if (!b) return;
      var w = b.getAttribute('data-mvi');
      /* the tap that opens the ayah menu also produces a click on the row that appears under
         the finger; that click is not a choice the reader made */
      var mm0 = b.closest ? b.closest('#mvi-menu2') : null;
      if (mm0 && mm0.__born && Date.now() - mm0.__born < 420) return;
      var inf = pageInfo(page());
      switch (w) {
        case 'menu': openDrawer(); break;
        case 'dwclose': closeDrawer(); break;
        case 'veil': closeDrawer(); break;
        case 'prev': if (!turn(-1)) goPage(page() - 1); break;
        case 'next': if (!turn(1)) goPage(page() + 1); break;
        case 'bm': toggleFav(inf.s, inf.a); break;
        case 'seg':
          var k = b.getAttribute('data-seg');
          var all = document.querySelectorAll('#mvi [data-mvi="seg"]');
          for (var i = 0; i < all.length; i++) all[i].classList.toggle('on', all[i] === b);
          if (k === 'surah') sheetIndex(); else if (k === 'juz') sheetJuz(); else sheetPage();
          break;
        case 'stepb': case 'stepf':
          var on = document.querySelector('#mvi [data-mvi="seg"].on');
          var kk = on ? on.getAttribute('data-seg') : 'page';
          if (kk === 'page') goPage(page() + (w === 'stepf' ? 1 : -1));
          else stepBy(kk);
          break;
        case 'mode':
          st().mode = b.getAttribute('data-m') === 'flow' ? 'flow' : 'page';
          save(); closeCard(); setMode(); paint(); drawDrawer(); break;
        case 'reciter': sheetAudio(); break;
        case 'pset': sheetAudio(); break;
        case 'aplay':
          var pl = MIH.ayahPlaying && MIH.ayahPlaying();
          if (pl) { MIH.pauseAyah(); setTimeout(paint, 60); } else playPage();
          break;
        case 'aprev': ayahStep(-1); break;
        case 'anext': ayahStep(1); break;
        case 'd-now': closeDrawer(); goPage(page()); break;
        case 'd-hifz2': closeDrawer(); location.hash = '#/hifz'; break;
        case 'd-text':
          closeDrawer();
          /* الوضع النصي الحقيقي هو صفحة النص (#txpage). لو مفعّلة بنبدّل بينها وبين الصفحة المطبوعة */
          if (window.MIH_TEXT_PAGE && window.MIH_txRender) {
            var showingText = !document.body.classList.contains('tx-user-off');
            if (showingText) { document.body.classList.add('tx-user-off'); MIH.state.mvi.mode = 'page'; try { localStorage.setItem('mihrabi.view.mode', 'image'); } catch (eS1) { } }
            else { document.body.classList.remove('tx-user-off'); MIH.state.mvi.mode = 'text'; window.__txUserText = true; try { localStorage.setItem('mihrabi.view.mode', 'text'); } catch (eS2) { } }
            try { var tp = document.getElementById('txpage'); if (tp) { tp.style.display = showingText ? 'none' : 'flex'; tp.style.opacity = showingText ? '0' : '1'; } } catch (e0) { }
            try { window.MIH_txRender(); } catch (e1) { }
            /* بعد أي تبديل وضع نرجع لبداية الصفحة الحالية بدل ما الشاشة تهبط على فراغ */
            setTimeout(function () {
              /* نروح لموضع الصفحة الحالية نفسها، مش لأول الحاوية */
              var p0 = page();
              var cell = document.querySelector('#mvi [data-p="' + p0 + '"]') || q('mvi-c0') || q('mvi-c1');
              try { if (cell && cell.scrollIntoView) cell.scrollIntoView({ block: 'start' }); } catch (e4) { }
              try { var st = q('mvi-fit') || q('mvi-stage'); if (st && cell) { var cr = cell.getBoundingClientRect(), sr = st.getBoundingClientRect(); st.scrollTop += (cr.top - sr.top); } } catch (e5) { }
            }, 120);
            break;
          }
          openTextMode(); break;
        case 'd-home': closeDrawer(); location.hash = '#/home'; break;
        case 'z-in': zoomStep(1); break;
        case 'z-out': zoomStep(-1); break;
        case 'z-reset': zoomStep(0); break;
        case 'd-mode-seg':
          st().mode = b.getAttribute('data-m') === 'flow' ? 'flow' : 'page';
          save(); closeCard(); setMode(); paint(); drawDrawer(); break;
        case 'd-plate':
          st().mode = 'page'; save(); closeDrawer(); setMode(); paint(); break;
        case 'd-mode-flow':
          st().mode = st().mode === 'flow' ? 'page' : 'flow';
          save(); closeCard(); setMode(); paint(); drawDrawer(); break;
        case 'd-auto': closeDrawer(); if (st().autoRun) autoPause(); else autoSet(true); break;
        case 'd-gopage': sheetGoPage(); break;
        case 'd-ssearch': sheetSurahSearch(); break;
        case 'd-sharepage': closeDrawer(); setTimeout(function () { sharePageImage(); }, 120); break;
        case 'd-pwird': sheetWird(); break;
        case 'wset': st().pwird = st().pwird || {}; wirdState().target = +b.getAttribute('data-n') || 0; save(); sheetWird(); break;
        case 'd-istg': sheetIstighfar(); break;
        case 'd-dim': sheetDim(); break;
        case 'd-landbig': st().landBig = (st().landBig === 0 ? 1 : 0); save(); try { frameFit(); } catch (eLB) { } try { drawDrawer(); } catch (eLB2) { } break;
        case 'd-autoturn': sheetAutoTurn(); break;
        case 'attog': st().autoTurn = st().autoTurn ? 0 : 1; save(); autoTurnApply(); try { drawDrawer(); } catch (eATd) { } sheetAutoTurn(); break;
        case 'atset': st().autoTurnSec = +b.getAttribute('data-s') || AUTO_TURN_DEFAULT; save(); autoTurnApply(); sheetAutoTurn(); break;
        case 'aset': autoPause(); st().auto = 1; st().autoBar = 1; save(); autoUI(); setTimeout(autoUI,300); break;
        case 'atog': autoToggleRun(); break;
        case 'a2play': autoToggleRun(); break;
        case 'a2set': a2MiniToggle(); break;
        case 'a2stop': autoPause(); break;
        case 'lnext': turn(1); break;
        case 'lprev': turn(-1); break;
        case 'a-play': autoToggleRun(); break;
        case 'a-close': autoSet(false); break;
        case 'a-prev': autoAdvance(-1); break;
        case 'a-next': autoAdvance(1); break;
        case 'a-minus': autoMin(-1); break;
        case 'a-plus': autoMin(1); break;
        case 'd-index': sheetIndex(); break;
        case 'd-search':
          /* the drawer is a history entry of its own, and closing it with history.back() ran
             the router again on the old hash and undid the route the row had just set, so the
             row looked dead. Drop the drawer's entry without stepping back, then go. */
          closeDrawer(true);
          try { if (history.state && history.state.mviDw) history.replaceState(null, '', location.pathname + location.search); } catch (e) { }
          location.hash = '#/search';
          break;
        case 'd-hifz': sheetHifz(); break;
        case 'd-tafsir': sheetTafsir(); break;
        case 'd-maani': closeDrawer(); if (CARD) { var cD = CARD; sheetMaani(cD.s, cD.a); } else sheetMaani(); break;
        case 'd-audio': sheetAudio(); break;
        case 'd-trans': sheetTrans(); break;
        case 'd-night': setNight(!nightOn()); break;
        case 'd-tint': sheetTint(); break;
        case 'd-marks': sheetMarks(); break;
        case 'd-markcolor': st().marks = !st().marks; save(); paint(); drawDrawer(); break;
        case 'd-dl': sheetDl(); break;
        case 'shclose': closeSheet2(); break;
        case 'go': goPage(+b.getAttribute('data-p')); closeSheet2(); closeDrawer(); break;
        case 'gobm': goPage(+b.getAttribute('data-p')); closeSheet2(); closeDrawer(); openCard(+b.getAttribute('data-s'), +b.getAttribute('data-a')); break;
        case 'trset': st().tr = b.getAttribute('data-t'); save(); drawDrawer(); paintCard(); closeSheet2(); break;
        case 'recset': S.ayahReciter = b.getAttribute('data-r'); save(); paint(); drawDrawer(); closeSheet2(); break;
        case 'tintset': setTint(b.getAttribute('data-t')); closeSheet2(); break;
        case 'hifz-play': MIH.playAyah && MIH.playAyah(+b.getAttribute('data-s'), +b.getAttribute('data-a')); closeSheet2(); closeDrawer(); break;
        case 'dl': dlRun(b.getAttribute('data-w'), +b.getAttribute('data-n')); closeSheet2(); sheetDl(); break;
        case 'dlstop': dlStop(); closeSheet2(); sheetDl(); break;
        case 'dlaudio': dlAudio(+b.getAttribute('data-n')); break;
        case 'autotog': autoSet(!st().auto); closeSheet2(); break;
        case 'goin':
          var inp = q('mvi-pin'); var v2 = inp ? parseInt(inp.value, 10) : 0;
          if (v2 >= 1 && v2 <= TOTAL) { goPage(v2); closeSheet2(); }
          break;
        /* every row runs the sheet's own proven action: one implementation, no dead rows */
        case 'm-maani': if (CARD) { var cM = CARD; closeCard(); if (MIH.ayahAct) MIH.ayahAct('words', cM); else sheetMaani(cM.s, cM.a); } break;
        case 'm-tafsir': if (CARD) { var cT = CARD; if (MIH.ayahAct) { closeCard(); MIH.ayahAct('tafsir', cT); } else sheetTafsir(CARD.s, CARD.a); } break;
        case 'm-trans': if (CARD) { var c0 = CARD; ensureTr(function () { var tr = trText(c0.s, c0.a, st().tr); MIH.sheet(T('الترجمة', 'Translation'), '<div class="mvi-trq">' + esc(ayahTextOf(c0.s, c0.a)) + '</div><div class="mvi-tren" dir="ltr">' + esc(tr || T('لا توجد ترجمة محمّلة.', 'No translation loaded.')) + '</div><div class="mvi-hint">' + esc(T('الترجمة: عبد الله يوسف علي (ت ١٩٥٣) — ملك عام', 'Abdullah Yusuf Ali (d. 1953) - public domain')) + '</div>'); }); } break;
        case 'm-listen': if (CARD) { var c1 = CARD; closeCard(); if (MIH.ayahAct) MIH.ayahAct('audio', c1); else if (MIH.playAyah) MIH.playAyah(c1.s, c1.a); } break;
        case 'm-fav': if (CARD) { var c2 = CARD; closeCard(); if (MIH.ayahAct) MIH.ayahAct('mark', c2); else toggleFav(c2.s, c2.a); } break;
        case 'm-share': if (CARD) { var c3 = CARD; closeCard(); if (MIH.ayahAct) MIH.ayahAct('share', c3); else shareAyah(c3.s, c3.a); } break;
      }
    }

    /* ---------------- touch: swipe, pinch, tap ---------------- */
    function dist(t) { var dx = t[0].clientX - t[1].clientX, dy = t[0].clientY - t[1].clientY; return Math.sqrt(dx * dx + dy * dy) || 1; }
    function bindTouch(stage) {
      var x0 = null, y0 = null, moved = false, pinch = 0, axis = '', interruptedFlow = false, pinchMid = null, panLast = null;
      stage.addEventListener('touchstart', function (e) {
        if (e.target.closest && e.target.closest('.mvi-plate-fail')) { x0 = null; return; }
        if (e.touches.length === 2) { x0 = null; closeCard(); if (st().mode==='flow' && st().autoRun) autoPause(); pinch = dist(e.touches); pinchMid = { x: (e.touches[0].clientX + e.touches[1].clientX) / 2, y: (e.touches[0].clientY + e.touches[1].clientY) / 2 }; return; }
        interruptedFlow = st().mode==='flow' && (!!autoFlowFrame || !!st().autoRun);
        if (interruptedFlow) { flowHold = true; }   /* مش إيقاف: وقفة تحت الصباع وبس */
        var t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; moved = false; axis = '';
      }, { passive: true });
      stage.addEventListener('touchmove', function (e) {
        if (e.touches.length === 2 && pinch) {
          var d = dist(e.touches), r = d / pinch;
          var mx = (e.touches[0].clientX + e.touches[1].clientX) / 2, my = (e.touches[0].clientY + e.touches[1].clientY) / 2;
          if (Math.abs(r - 1) > 0.02) {
            if (e.cancelable) e.preventDefault();
            zoomTo((st().mode === 'page' ? (viewScale() || pageSize(stage,page(),0).min) : (st().zoom || 1)) * r, mx, my);
            pinch = d;
          } else if (pinchMid && viewScale() > (pageSize(stage,page(),0).min || 1) + 0.02) {
            /* two fingers also drag the enlarged page: transform only, no relayout */
            if (e.cancelable) e.preventDefault();
            panBy(mx - pinchMid.x, my - pinchMid.y);
          }
          pinchMid = { x: mx, y: my };
          return;
        }
        if (x0 != null && e.touches.length === 1) {
          var t2 = e.touches[0], dx = t2.clientX-x0, dy = t2.clientY-y0;
          /* صفحة أعرض من الشاشة (الأفقي الكبير): السحب بيمشي تحت الصباع مباشرة،
             أفقي ورأسي، وما بيلخبطش التقليب لأن التقليب بقى بالزرارين */
          try {
            var fPB = q('mvi-fit');
            if (fPB && st().mode === 'page' && fPB.scrollWidth > fPB.clientWidth + 2) {
              if (panLast == null) { panLast = { x: t2.clientX, y: t2.clientY }; }
              var pdx = t2.clientX - panLast.x, pdy = t2.clientY - panLast.y;
              panLast = { x: t2.clientX, y: t2.clientY };
              if (pdx) {
                /* في RTL القيمة بتبقى سالبة: الموجب بيترجع صفر، فالإشارة بتعتمد على الاتجاه */
                var rtlB = true;
                try { rtlB = getComputedStyle(fPB).direction === 'rtl'; } catch (eRD) { }
                fPB.scrollLeft = fPB.scrollLeft + (rtlB ? pdx : -pdx);
                if (e.cancelable) e.preventDefault();
              }
              if (pdy) { fPB.scrollTop = fPB.scrollTop - pdy; if (e.cancelable) e.preventDefault(); }
            } else panLast = null;
          } catch (ePB) { }
          if (!moved && Math.max(Math.abs(dx),Math.abs(dy)) > 9) {
            moved = true; axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; closeCard();
            if (st().mode==='page' && axis==='x') warmPlate(page() + (dx<0 ? 1 : -1));
            if (st().mode==='flow' && st().autoRun) { flowHold = true; gestureHeld = true; }
          }

        }
      }, { passive: false });
      stage.addEventListener('touchend', function (e) {
        /* رفع الصباع = التصفح يكمّل من المكان اللي سابه */
        if (flowHold && !e.touches.length) { flowHold = false; fLastY = null; setTimeout(function () { gestureHeld = false; }, 400); }
        try { var sbR = flowBox(); if (sbR && window.__MIH_AUTO) window.__MIH_AUTO.resumeTop = Math.round(sbR.scrollTop); } catch (eRH) { }
        /* a tap that landed on the printed number belongs to the number, not to the words
           under it: the element's own click handler bookmarks it */
        if (e.target && e.target.closest && e.target.closest('.mvi-numhit')) return;
        if (e.touches.length) return;
        panLast = null;
        if (pinch) { pinch = 0; pinchMid = null; x0 = null; save(); return; }
        if (x0 == null) return;
        var t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
        x0 = null;
        if (moved) {
          var canPanX = false;
          try { var fX = q('mvi-fit'); canPanX = !!(fX && fX.scrollWidth > fX.clientWidth + 2); } catch (ePX) { }
          if (st().mode === 'page' && axis === 'x' && Math.abs(dx) > 45 && !turning && !canPanX) {
            turn(dx * TURN_DIR > 0 ? 1 : -1);
          }
          return;
        }
        if (interruptedFlow) return;
        /* دوسة مزدوجة: تكبّر الصفحة، ودوسة مزدوجة تانية ترجّعها لحجمها.
           في الرأسي بتكبر مكان الدوسة، وفي الأفقي بترفع التكبير خطوة (١ ← ١٫٥). */
        var nowT = Date.now();
        if (nowT - (stage.__lastTap || 0) < 320) {
          stage.__lastTap = 0;
          clearTimeout(tapDeferT); tapDeferT = 0;
          try { dblZoomToggle(t.clientX, t.clientY); } catch (eDZ) { }
          return;
        }
        stage.__lastTap = nowT;
        /* only a run that is actually going takes the tap as a pause: checking the switch
           meant that once auto-browse had been used, no tap could open the ayah menu again */
        if (st().autoRun) { return; }
        /* the ☰ has to win even when the paper is painted over its box: a tap inside the
           menu button's own box opens the mushaf menu and is never read as an ayah tap */
        var mbs = document.querySelectorAll('#mvi [data-mvi="menu"]');
        for (var mi = 0; mi < mbs.length; mi++) {
          var mbr = mbs[mi].getBoundingClientRect();
          if (!mbr.width) continue;
          if (t.clientX >= mbr.left - 6 && t.clientX <= mbr.right + 6 && t.clientY >= mbr.top - 6 && t.clientY <= mbr.bottom + 6) {
            openDrawer(); return;
          }
        }
        /* the vertical reader reads its own taps (see the document handler): this stage
           handler used to run too and shut the menu the same tap had just opened */
        var rootNow = q('mvi');
        if (rootNow && rootNow.getAttribute('data-mode') === 'flow') return;
        /* دوسة على حرف الصفحة = تقليب: الشمال اللي بعده، واليمين اللي قبله */
        try {
          var frE = q('mvi-fit');
          if (frE && !turning) {
            var rrE = frE.getBoundingClientRect(), EDGE = Math.max(26, Math.min(48, rrE.width * 0.09));
            if (t.clientY >= rrE.top && t.clientY <= rrE.bottom) {
              /* الصفحة الجديدة بتدخل من الشمال، فحرف الشمال = اللي بعده */
              if (t.clientX <= rrE.left + EDGE) { turn(TURN_DIR > 0 ? 1 : -1); return; }
              if (t.clientX >= rrE.right - EDGE) { turn(TURN_DIR > 0 ? -1 : 1); return; }
            }
          }
        } catch (eED) { }
        var h = hitTest(t.clientX, t.clientY);
        if (h && h.outside) { closeCard(); return; }
        /* a tap that is on no ayah is a tap on the page, not on the menu: it puts the card
           away instead of leaving it over the page or opening it on empty paper */
        if (!h) {
          if (CARD) closeCard();
          if (MIH.mpSel && MIH.mpSheetClose) { try { MIH.mpSheetClose(); } catch (e) { } }
          /* a tap on the paper, away from the printed lines, shows or hides the one control
             the reader has: the menu button */
          var r0 = q('mvi'); if (r0) r0.classList.toggle('no-fab');
          setHl(null, 0, 0);
          return;
        }
        /* the number is a bookmark toggle and nothing else; the menu comes from the
           ayah's words. Two targets, one thumb: the number never opens the card. */
        if (h.rosette) {
          var hadMark = isFav(h.s, h.a);
          toggleFav(h.s, h.a);
          S.lastRead = { s: h.s, a: h.a, at: Date.now() };
          save();
          paintMarks();
          try { MIH.toast && MIH.toast(hadMark ? T('أُزيلت العلامة', 'Bookmark removed') : T('حُفظت الآية في العلامات', 'Ayah bookmarked')); } catch (e) { }
          return;
        }
        /* الإطار الذهبي بيقعد على الآية اللي تحت الصباع، والدوسة اللي بعدها بتنقله */
        setHl(h.p, h.s, h.a);
        /* a tap that stopped auto-scroll must not also open the ayah card */
        if (window.__mihAutoStoppedAt && Date.now() - window.__mihAutoStoppedAt < 600) { window.__mihAutoStoppedAt = 0; return; }
        /* منيو الآية بيتأخر لحظة: دوسة تانية ورا بعضها معناها تكبير، مش فتح المنيو */
        clearTimeout(tapDeferT);
        tapDeferT = setTimeout(function () {
          if (Date.now() - (window.__mihDblAt || 0) < 700) return;   /* دوسة مزدوجة = تكبير، مش منيو */
          TAPX = t.clientX; TAPY = t.clientY;
          openCard(h.s, h.a, h.p);
        }, 380);
      }, { passive: true });
      stage.addEventListener('touchcancel', function () { x0 = null; pinch = 0; save(); }, { passive: true });
    }

    /* ---------------- auto page turn ----------------
       minutes per juz / 20 pages is the pace; the turn itself is the same paper
       turn as a swipe, so nothing new can hitch. */
    var autoT = null;
    /* قلب الصفحة التلقائي: صفحة كل AUTO_TURN_SECONDS ثانية، ومقفول إلا لو st().autoTurn = 1.
       الرقم في مكان واحد فوق، وما فيش رقم تاني في المشروع. */
    var autoTurnT = null, autoTurnSig = '', autoTurnGen = 0;
    function autoTurnStop() { if (autoTurnT) { clearTimeout(autoTurnT); autoTurnT = null; } autoTurnSig = ''; }
    /* الرسم بينادي الدالة دي كل ما يعيد الرسم، فلو كل نداء يبدأ عداد جديد العداد عمره ما يوصل.
       بنسجل الإعداد اللي شغال، ومانعملش حاجة لو هو نفسه. */
    function autoTurnApply() {
      var on = !!st().autoTurn, sec = autoTurnSec();
      var sig = on ? 'on:' + sec : 'off';
      if (autoTurnT && sig === autoTurnSig) return;
      autoTurnStop();
      if (!on) return;
      autoTurnSig = sig;
      var gen = ++autoTurnGen;
      function arm() {
        autoTurnT = setTimeout(function () {
          if (gen !== autoTurnGen) return;
          autoTurnT = null;
          try {
            if (!q('mvi') || !st().autoTurn) { autoTurnStop(); return; }
            if (st().mode === 'page') autoAdvance(1);   /* العداد ده للصفحة، مش للسكرول */
          } catch (eAT) { }
          if (gen === autoTurnGen) arm();
        }, sec * 1000);
      }
      arm();
    }
    MIH.mviAutoTurn = function (on) { st().autoTurn = on ? 1 : 0; save(); autoTurnApply(); };
    function autoMinPer() { var m = st().autoMin; return (m >= 10 && m <= 60) ? m : 30; }
    function autoPerPage() { return Math.max(4, Math.round(autoMinPer() * 60 / 20)); }
    function autoUI() {
      var v = st(), run = !!v.autoRun;
      /* the app's bar reads _abOn: keep it a mirror of this engine, never a second one */
      try { MIH._abOn = !!v.autoRun; if (MIH.onMviAuto) MIH.onMviAuto(!!v.autoRun); } catch (e) { }
      /* nothing may sit over the page while it turns by itself */
      if (v.autoRun) { try { closeCard(); } catch (e2) { } }
      try { var bar = document.querySelector('#mvi .mvi-auto2'); if (bar) bar.classList.toggle('running', !!run); } catch (eB) { }
      try { var mv = q('mvi-a2minv'); if (mv) mv.textContent = ar(autoMinPer()); if (run) a2MiniToggle(false); } catch (eC) { }
      var pb = q('mvi-a2play'), sb = q('mvi-a2set');
      if (pb) {
        pb.textContent = run ? '\u23F8' : '\u25B6';
        if (run) pb.classList.add('on'); else pb.classList.remove('on');
        pb.setAttribute('aria-label', run ? T('إيقاف التصفح التلقائي', 'Stop auto-browse') : T('تشغيل التصفح التلقائي', 'Start auto-browse'));
      }
      if (sb) sb.setAttribute('aria-label', T('مدة قراءة الجزء: ' + ar(autoMinPer()) + ' دقيقة', 'Juz reading time: ' + autoMinPer() + ' min'));
    }
    /* the juz time sits next to the gear as a small stepper: the page never gets covered */
    function a2MiniToggle(force) {
      var m = q('mvi-a2mini'); if (!m) return;
      var show = (typeof force === 'boolean') ? force : !!m.hidden;
      m.hidden = !show;
      var v = q('mvi-a2minv'); if (v) v.textContent = ar(autoMinPer());
    }
    document.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('#mvi-a2mini button[data-a2step]') : null;
      if (!b) return;
      e.preventDefault(); e.stopPropagation();
      var v = st(), step = +b.getAttribute('data-a2step');
      v.autoMin = Math.min(60, Math.max(10, autoMinPer() + step)); save();
      var lab = q('mvi-a2minv'); if (lab) lab.textContent = ar(v.autoMin);
      autoUI();
      if (v.autoRun) autoArm();
    }, true);
    /* the juz duration: one sheet, 10..60 minutes, the choice is what the reader keeps */
    function autoSheet() {
      var old = q('mvi-a2sheet');
      if (old) { old.remove(); return; }
      var root = q('mvi'); if (!root) return;
      var d = document.createElement('div');
      d.id = 'mvi-a2sheet';
      var cur = autoMinPer();
      d.innerHTML = '<div class="a2s-h">' + esc(T('الجزء يتقرا في كام دقيقة؟', 'How long should a juz take?')) + '</div>' +
        '<div class="a2s-row"><button data-step="1" aria-label="' + esc(T('زيادة', 'More')) + '">+</button>' +
        '<b id="a2s-v">' + ar(cur) + ' ' + esc(T('دقيقة', 'min')) + '</b>' +
        '<button data-step="-1" aria-label="' + esc(T('أقل', 'Less')) + '">−</button></div>' +
        '<div class="a2s-f"><button data-done="1">' + esc(T('تم', 'Done')) + '</button></div>';
      d.addEventListener('click', function (e) {
        var b = e.target && e.target.closest ? e.target.closest('button') : null;
        if (!b) return;
        if (b.hasAttribute('data-done')) { autoUI(); d.remove(); return; }
        var step = +b.getAttribute('data-step');
        if (!step) return;
        var v = st();
        v.autoMin = Math.min(60, Math.max(10, (v.autoMin || 30) + step));
        save();
        var lab = q('a2s-v'); if (lab) lab.textContent = ar(v.autoMin) + ' ' + T('دقيقة', 'min');
        if (v.autoRun) autoArm();
        autoUI();
      });
      root.appendChild(d);
    }
    /* The schedule is a wall clock, not a chain of timers: a tick that the WebView
       throttles, skips or suspends cannot stretch or stop the interval, and coming
       back from the background turns once for the time that passed. */
    var autoNextAt = 0, autoTick = null;
    function autoStopTimer() {
      if (autoTick) { clearInterval(autoTick); autoTick = null; }
      if (autoT) { clearTimeout(autoT); autoT = null; }
    }
    function keepAwake(on) {
      try { if (window.MihrabiNative && typeof window.MihrabiNative.setKeepAwake === 'function') window.MihrabiNative.setKeepAwake(!!on); } catch (e) { }
    }
    function autoArm() {
      autoStopTimer();
      if (!st().auto || !st().autoRun) { autoProg(); return; }
      var delay = autoPerPage() * 1000;
      var dbg = window.__MIH_AUTO = window.__MIH_AUTO || { ticks: 0 };
      dbg.delay = delay; dbg.armedAt = Date.now(); dbg.ticks = dbg.ticks || 0;
      autoNextAt = Date.now() + delay;
      autoProg();
      autoTick = setInterval(autoCheck, 1000);
    }
    function autoCheck() {
      if (!st().auto || !st().autoRun || !q('mvi')) { autoStopTimer(); return; }
      var now = Date.now();
      var lb0 = q('mvi-albl'); if (lb0) lb0.textContent = autoLeftText();
      if (now < autoNextAt) return;
      if (page() >= TOTAL) { autoPause(); toast(T('وصلت آخر المصحف', 'End of the mushaf')); return; }
      /* one page per wake-up, then the next interval starts now: a long sleep in the
         background must not fire a burst of turns */
      autoNextAt = now + autoPerPage() * 1000;
      var dbg = window.__MIH_AUTO = window.__MIH_AUTO || { ticks: 0 };
      dbg.ticks++; dbg.at = now;
      autoAdvance(1);
      autoProg();
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) return;
      if (st().autoRun) { autoCheck(); autoProg(); }
    });
    /* a thin line under the plate that fills over the interval, so a running
       auto turn is visibly running instead of silently waiting */
    function autoProg() {
      var el = q('mvi-aprog'), i = el ? el.querySelector('i') : null;
      if (!el || !i) return;
      var v = st();
      /* بلا تصفح تلقائي الخط بيوضح موضع القراءة؛ ومع التصفح بيمشي بوقت الصفحة */
      if (!v.auto || !v.autoRun) { el.hidden = false; i.style.width = (page() / TOTAL * 100).toFixed(2) + '%'; return; }
      var img = q('mvi-img'), root = q('mvi');
      if (img && root && v.mode === 'page') {
        var r = img.getBoundingClientRect(), rr = root.getBoundingClientRect();
        el.style.left = Math.round(r.left - rr.left) + 'px';
        el.style.width = Math.round(r.width) + 'px';
        el.style.top = Math.round(r.bottom - rr.top - 3) + 'px';
        el.style.bottom = 'auto';
      } else { el.style.left = '0'; el.style.width = '100%'; el.style.top = ''; el.style.bottom = '0'; }
      el.hidden = false;
      i.style.transition = 'none'; i.style.width = '0%';
      void i.offsetWidth;
      i.style.transition = 'width ' + autoPerPage() + 's linear';
      i.style.width = '100%';
    }
    /* the vertical reader scrolls continuously: pixels per second come from the same
       juz reading time the page turner used, so the pace the reader chose still holds */
    var flowAutoRaf = null, flowRunOn = false;
    function stopFlowScroll() {
      flowRunOn = false;
      if (flowAutoRaf != null) { try { cancelAnimationFrame(flowAutoRaf); } catch (e) { } flowAutoRaf = null; }
    }
    var autoOn = 0;        /* حقيقة "التصفح شغال": متغير محلي، لأن كائن الحالة بيتبدّل بالحفظ ويبقى قديم */
    var lastTapAt = 0, tapDeferT = 0;     /* الدوسة الواحدة بتوصل من أكتر من مسار (touchend + click): تتحسب مرة */
    var flowKeepTop = 0;   /* المكان اللي وقف عنده القارئ، بيفضل صح حتى لو الفلو اتبنى تاني */
    var tapPaused = 0;     /* إيقاف بالدوس: الدوسة اللي بعدها تكمّل من نفس المكان */
    var tapPausedAt = 0;
    function holdFlowTop() {
      if (!(flowKeepTop > 0)) return;
      var put = function () { try { var sb = flowBox(); if (sb && Math.abs(sb.scrollTop - flowKeepTop) > 3) sb.scrollTop = flowKeepTop; } catch (e) { } };
      try { requestAnimationFrame(put); } catch (e1) { }
      [80, 200, 450, 900, 1500, 2400].forEach(function (d) { try { setTimeout(put, d); } catch (e) { } });
    }
    /* الوضع الحقيقي هو اللي على الشاشة، مش اللي في الحالة (الحالة بتتبدّل بالحفظ وتبقى قديمة) */
    function modeNow() { var r = q('mvi'); return r ? (r.getAttribute('data-mode') || 'page') : (st().mode || 'page'); }
    /* لما صباعه يلمس الصفحة والتصفح شغال: الحركة التلقائية بتتوقف مكانها، الصفحة بتمشي
       مع الصباع، وأول ما يرفع الصباع بيكمل من المكان اللي سابه — مش من مكانه القديم */
    var flowHold = false, gestureHeld = false;
    function startFlowScroll() {
      stopFlowScroll();
      var stage = flowBox();
      if (!stage) return;
      flowRunOn = true;
      if (flowKeepTop > 0) { try { stage.scrollTop = flowKeepTop; } catch (eSK) { } }
      var last = 0, pos = stage.scrollTop;
      function step(ts) {
        var rootEl = q('mvi');
        var flowOn = !!rootEl && rootEl.getAttribute('data-mode') === 'flow';
        if (!flowRunOn || !flowOn || !stage.isConnected) { flowAutoRaf = null; return; }
        if (!last) last = ts;
        var dt = Math.min(0.12, (ts - last) / 1000); last = ts;
        if (flowHold) {
          /* الصباع على الصفحة: العداد ما بيحركش حاجة، والسكرول بتاع الصباع هو اللي بيمشي */
          pos = stage.scrollTop;
          flowAutoRaf = requestAnimationFrame(step);
          return;
        }
        if (Math.abs(stage.scrollTop - pos) > 2) pos = stage.scrollTop;
        /* one page of scrolling is the distance between two page blocks, not the block's
           own box: that distance is what the reader sees move */
        var blk = stage.querySelector('.mvi-blk[data-p="' + page() + '"]');
        var nxt = stage.querySelector('.mvi-blk[data-p="' + (page() + 1) + '"]');
        var ph = (blk && nxt) ? (nxt.offsetTop - blk.offsetTop) : (blk ? blk.offsetHeight : 0);
        if (!(ph > 100)) ph = stage.clientHeight;
        /* the browser rounds a scroll offset to whole pixels, so the position is kept here
           and written as one running number instead of adding a fraction to scrollTop */
        if (Math.abs(stage.scrollTop - pos) > 2) pos = stage.scrollTop;
        pos += (ph / autoPerPage()) * dt;
        stage.scrollTop = pos;
        if (stage.scrollTop + stage.clientHeight >= stage.scrollHeight - 2) {
          flowAutoRaf = null; autoPause();
          try { toast(T('وصلت آخر المصحف', 'End of the mushaf')); } catch (eT2) { }
          return;
        }
        flowAutoRaf = requestAnimationFrame(step);
      }
      flowAutoRaf = requestAnimationFrame(step);
    }
    var autoFlowFrame = null;
    function stopFlowAuto() {
      if (autoFlowFrame==null) return;
      cancelAnimationFrame(autoFlowFrame); autoFlowFrame=null;
      if (st().mode==='flow' && q('mvi')) flowSync();
    }
    function advanceFlow(p) {
      ensureFlow(); stopFlowAuto();
      var stage=flowBox(), flow=q('mvi-flow');
      var target=flow && flow.querySelector('.mvi-blk[data-p="' + p + '"]');
      if (!stage || !target) return;
      var a=stage.scrollTop, b=Math.min(Math.max(0,target.offsetTop),stage.scrollHeight-stage.clientHeight);
      var start=null;
      function frame(now) {
        if (!stage.isConnected || st().mode!=='flow') { autoFlowFrame=null; return; }
        if (start===null) start=now;
        var t=Math.min(1,(now-start)/240), eased=1-Math.pow(1-t,3);
        stage.scrollTop=a+(b-a)*eased;
        if (t<1) autoFlowFrame=requestAnimationFrame(frame);
        else {
          autoFlowFrame=null; setPage(p); paintChromeOnly();
          if (window.__MIH_AUTO) window.__MIH_AUTO.page=page();
        }
      }
      autoFlowFrame=requestAnimationFrame(frame);
    }
    function autoAdvance(dir) {
      var d=dir>0 ? 1 : -1, p=page()+d;
      if (p<1 || p>TOTAL) return;
      if (st().mode==='page') turn(d); else advanceFlow(p);
    }
    /* five levels, the ones he asked for; the level is part of the reader state so it
       survives a reload, and changing it never restarts the auto-browse position */
    var ZOOM_STEPS = [0.85, 1, 1.15, 1.3, 1.5];
    function zoomStep(d) {
      var v = st(), cur = v.zoom || 1, i = 0, best = 0;
      for (i = 0; i < ZOOM_STEPS.length; i++) { if (Math.abs(ZOOM_STEPS[i] - cur) < Math.abs(ZOOM_STEPS[best] - cur)) best = i; }
      var j = d === 0 ? 1 : Math.max(0, Math.min(ZOOM_STEPS.length - 1, best + d));
      v.zoom = ZOOM_STEPS[j]; save();
      try { applyFlowZoom(); } catch (eZ) { }
      /* في الأفقي التكبير بيعيد حساب عرض الصفحة، فلازم إعادة رسم فورًا */
      try { if (v.mode === 'page') frameFit(); } catch (eZF) { }
      try { var lv = q('mvi-zoomv'); if (lv) lv.textContent = Math.round(v.zoom * 100) + '%'; } catch (eZ2) { }
      drawDrawer();
      return v.zoom;
    }
    MIH.mviZoomStep = zoomStep;
    function autoPause() {
      try { (window.__pauseStacks = window.__pauseStacks || []).push(String(new Error().stack || '').split('\n').slice(1,5).join(' | ')); } catch (ePS) { }
      autoOn = 0; try { q('mvi').setAttribute('data-auto', 'off'); } catch (eA0) { }
      var v = st();
      v.mode = modeNow();
      try { var sbP = flowBox(); if (sbP) flowKeepTop = sbP.scrollTop; } catch (eKP) { }
      v.autoRun = 0; autoStopTimer(); keepAwake(false); stopFlowAuto(); stopFlowScroll();
      /* الإيقاف مؤقت مش خروج: القارئ بيفضل في الرأسي على نفس المكان، والاستئناف بيكمّل منه */
      v.autoBack = 0;
      save(); autoUI(); autoProg();
      holdFlowTop();
    }
    function autoPlay() {
      autoOn = 1; try { q('mvi').setAttribute('data-auto', 'on'); } catch (eA1) { }
      var v = st(); v.auto = 1; v.autoRun = 1; v.autoBar = 0;
      var wasFlow = modeNow() === 'flow';
      /* التصفح التلقائي بيقلب على الوضع الرأسي ويكمّل سكرول من نفس المكان */
      if (!wasFlow) { v.autoBack = v.mode || 'page'; }
      v.mode = 'flow';
      save(); closeCard();
      try { if (MIH._abOn && MIH.abStop) MIH.abStop(); } catch (e) { }
      if (v.mode === 'flow' && !wasFlow) {
        try {
          setMode(); paint();
          ensureFlow();
          var p0 = page();
          if (!wasFlow) requestAnimationFrame(function () {
            try {
              var stage = flowBox(), fl = q('mvi-flow');
              var t = fl && fl.querySelector('.mvi-blk[data-p="' + p0 + '"]');
              if (stage && t) stage.scrollTop = Math.min(t.offsetTop, stage.scrollHeight - stage.clientHeight);
            } catch (e2) { }
          });
        } catch (e) { }
      }
      /* الاستئناف لازم يكمّل من نفس المكان: بنحفظ المكان قبل أي إعادة رسم وبنرجّعه بعده،
         والمحرك بياخد الرقم المرجّع كمرجع في أول فريم */
      var keepTop = flowKeepTop || 0;
      try { var sb0 = flowBox(); if (sb0 && !keepTop) keepTop = sb0.scrollTop; } catch (eKT) { }
      keepAwake(true); autoArm(); autoUI();
      try { if (q('mvi') && q('mvi').getAttribute('data-mode') === 'flow') startFlowScroll(); } catch (eFS) { }
      if (wasFlow && keepTop > 0) {
        var restore = function () {
          try {
            var sb = flowBox();
            /* بس لو إعادة الرسم رجّعته لأول الصفحة: مش بنخطف السكرول من إيد القارئ */
            if (sb && st().autoRun && sb.scrollTop < 4 && keepTop > 4) sb.scrollTop = keepTop;
          } catch (eRS) { }
        };
        try { requestAnimationFrame(restore); } catch (eR1) { }
        [120, 400, 900, 1600].forEach(function (d) { try { setTimeout(restore, d); } catch (e) { } });
      }
    }
    function autoToggleRun() { if (st().autoRun) autoPause(); else autoPlay(); }
    /* one engine for auto-browse in the printed reader: the rest of the app asks this one */
    MIH.mviAutoOn = function () { try { return !!st().autoRun; } catch (e) { return false; } };
    MIH.mviDrawerOpen = function () { openDrawer(); };
    /* مصدر واحد للصفحة الحالية: النص والكارت والصورة كلهم بيقروا من هنا */
    MIH.mviSetPage = function (p) { setPage(p); };
    MIH.__carto = function () { try { var L=GEO&&GEO[page()]; return { geo: GEO ? Object.keys(GEO).length : 0, page: page(), keys: L? Object.keys(L).slice(0,6): null, type: L? (Array.isArray(L)?'array':typeof L):'none', first: L&&L[0]? JSON.stringify(L[0]).slice(0,120):null, boxes: headerBoxes(page()) }; } catch (e) { return { err: String(e) }; } };
    /* نروح لصفحة معيّنة في عرض الصورة المطبوعة (بيستخدمه الرجوع من وضع النص) */
    MIH.mviGoPage = function (p) { try { goPage(p, true); } catch (e) { } };
    MIH.mviCurrentPage = function () { return page(); };
    MIH.mviAutoPlay = function () { autoPlay(); };
    MIH.mviAutoStop = function () { autoPause(); };
    /* وقفة تحت الصباع: الحركة تقف، والحالة تفضل شغالة، وبترجع تكمل لوحدها */
    MIH.mviAutoHold = function (on) { flowHold = !!on; if (on) gestureHeld = true; else setTimeout(function () { gestureHeld = false; }, 400); };
    MIH.mviAutoPause = function () { autoPause(); };
    MIH.mviAutoToggle = function () { autoToggleRun(); };
    function autoSet(on) {
      var v = st();
      v.auto = !!on;
      v.autoRun = on ? 1 : 0;
      keepAwake(!!on);
      autoStopTimer();
      stopFlowAuto();
      v.autoBar = on ? 1 : 0;
      if (!on && autoT) { clearTimeout(autoT); autoT = null; }
      save();
      if (on) { closeCard(); autoArm(); } else { closeCard(); }
      paint(); drawDrawer(); autoUI(); setTimeout(autoUI, 300);
    }
    /* a running page turn says out loud when the next page comes: the bar is the only
       thing he sees while the paper sits still, and a silent 90 s looks broken. */
    function autoLeftText() {
      var left = Math.max(0, Math.round((autoNextAt - Date.now()) / 1000));
      return T('التالية بعد ', 'Next in ') + ar(left) + ' ' + T('ث', 's');
    }
    function autoMin(d) {
      var v = st(); v.autoMin = Math.min(60, Math.max(10, autoMinPer() + d)); save();
      if (v.autoRun) autoArm();
      autoUI();
    }

    /* ---------------- mount ---------------- */
    var mounted = 0;
    function mount() {
      var root = q('mvi');
      if (!root) { mounted = 0; return; }
      if (root.__mvi) return;
      root.__mvi = 1; mounted = 1;
      cancelPageTurn(); curCell=0;
      buildStage();
      if (st().mode==='flow') ensureFlow();
      var stage = q('mvi-stage');
      root.addEventListener('click', onClick);
      /* The number's own handler. A tap does not always produce a click on this page (the
         mushaf swallows some gestures), so the pointer and touch endings are handled too,
         with one debounce so a tap never bookmarks twice. */
      function numHit(e) {
        /* بس على زر الرقم المطبوع؛ دوسة على صفحة مش بيفتح منيو */
        if (!(e.target && e.target.closest && e.target.closest('.mvi-numhit'))) return;
        /* الضغط المطوّل بيفتح المنيو، ما يعملش علامة كمان */
        if (lpFired) return;
        var h = e.target && e.target.closest ? e.target.closest('.mvi-numhit') : null;
        if (!h) return;
        /* أثناء التصفح التلقائي الرقم مش هدف، وكذلك الـclick اللي بييجي بعد دوسة الإيقاف */
        if (st().autoRun || (tapPausedAt && Date.now() - tapPausedAt < 500)) { if (e.cancelable) e.preventDefault(); e.stopPropagation(); return; }
        if (e.cancelable) e.preventDefault();
        e.stopPropagation();
        var now = Date.now();
        if (h.__last && now - h.__last < 600) return;
        h.__last = now;
        var p2 = (h.getAttribute('data-ayah') || '').split(':');
        var s2 = parseInt(p2[0], 10), a2 = parseInt(p2[1], 10);
        if (!s2 || !a2) return;
        /* toggleFav updates the saved list after the write, so the new state is read from
           the intent: the tap flips whatever the ayah was a moment ago */
        var wasMarked = false;
        try { wasMarked = (S.bookmarks || []).some(function (b) { return b.s === s2 && b.a === a2; }); } catch (eW) { }
        try { toggleFav(s2, a2); } catch (err) { }
        /* the saved state is shown on the number itself: a short gold pulse, then a quiet glow.
           No ring and no box are drawn around the printed rosette. */
        var nowMarked = !wasMarked;
        h.setAttribute('data-marked', nowMarked ? '1' : '0');
        /* a save repaints the number layer, so the tapped node is replaced before it can
           animate: the pulse runs on the live node for this ayah, one frame later */
        var pulseSaved = function () {
          var live = null;
          try {
            /* two layers can hold a target for the same ayah: the fixed page layer and the
               flow block. The pulse belongs on the one the reader is actually looking at. */
            var cands = document.querySelectorAll('.mvi-numhit[data-ayah="' + s2 + ':' + a2 + '"]');
            for (var ci = 0; ci < cands.length; ci++) {
              var cr = cands[ci].getBoundingClientRect();
              if (cr.width > 2 && cr.bottom > 0 && cr.top < window.innerHeight) { live = cands[ci]; break; }
            }
            if (!live && cands.length) live = cands[0];
          } catch (eQ) { }
          if (!live) return;
          live.setAttribute('data-marked', '1');
          var glow = live.querySelector('.mvi-glow');
          if (!glow) return;
          /* 420ms on transform + opacity only, easeOutQuint. Motion (vendored, vanilla) drives
             it when present, the Web Animations API otherwise; a reduced-motion user gets the
             quiet end state with no movement. */
          var reduce = false;
          try { reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (eR) { }
          var frames = [
            { opacity: 0, transform: 'scale(.55)' },
            { opacity: 1, transform: 'scale(1.4)' },
            { opacity: .55, transform: 'scale(1)' }
          ];
          var ease = 'cubic-bezier(.22,1,.36,1)';
          try { if (window.BezierEasing) ease = window.BezierEasing(.22, 1, .36, 1); } catch (eB) { }
          try {
            if (reduce) { glow.style.opacity = '.55'; glow.style.transform = 'scale(1)'; }
            else if (window.Motion && typeof window.Motion.animate === 'function') {
              window.Motion.animate(glow, { opacity: [0, 1, .55], transform: ['scale(.55)', 'scale(1.4)', 'scale(1)'] },
                { duration: 0.42, easing: ease });
            } else if (glow.animate) {
              glow.animate(frames, { duration: 420, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'none' });
            }
          } catch (eA) { }
        };
        try { requestAnimationFrame(function () { requestAnimationFrame(pulseSaved); }); } catch (eP) { setTimeout(pulseSaved, 40); }
      }
      /* the vertical reader is a different element from the page stage, so its taps are
         read here: a tap on the words opens the ayah menu, a tap on the number bookmarks,
         and nothing is highlighted */
      var fTx = null, fTy = null, fMoved = false;
      /* دوسة الصفحة في الرأسي كلها من هنا: أثناء التصفح = إيقاف مؤقت في نفس المكان،
         ووقفة بالدوس = أي دوسة تكمّل، ودوسة على آية = منيوها. مرحلة الالتقاط عشان
         مفيش هاندلر تاني يخطف الدوسة أو يرجّع الصفحة لأولها */
      var fcap = { x: 0, y: 0, moved: false, t: 0 };
      var lpT = 0, lpFired = 0;
      document.addEventListener('touchstart', function (e) {
        var r0 = q('mvi');
        if (!r0 || r0.getAttribute('data-mode') !== 'flow' || e.touches.length !== 1) { fcap.t = 0; return; }
        fcap = { x: e.touches[0].clientX, y: e.touches[0].clientY, moved: false, t: Date.now() };
        fLastY = null;
        /* الضغط المطوّل على آية (والقارئ واقف) بيفتح منيو الآية.
           الدوسة العادية بقت تعمل حاجة واحدة بس: إيقاف أو تكملة */
        clearTimeout(lpT); lpFired = 0;
        lpT = setTimeout(function () {
          if (!fcap.t || fcap.moved) return;
          if (autoOn || st().autoRun) return;
          /* الأول بيانات السطور للصفحة اللي تحت الإصبع، وبعدها أرقام السطر المطبوعة */
          var h0 = hitTest(fcap.x, fcap.y);
          if (h0 && !h0.outside && h0.s != null) {
            lpFired = 1; fcap.t = 0;
            TAPX = fcap.x; TAPY = fcap.y;
            openCard(h0.s, h0.a, h0.p);
            return;
          }
          var cands = document.querySelectorAll('#mvi-flow .mvi-numhit'), best = null, bestD = 1e9;
          for (var ci = 0; ci < cands.length; ci++) {
            var cr = cands[ci].getBoundingClientRect();
            if (!cr.width) continue;
            var dyc = Math.abs(fcap.y - (cr.top + cr.height / 2));
            if (dyc > 46) continue;
            var d2 = dyc + Math.abs(fcap.x - (cr.left + cr.width / 2)) * 0.12;
            if (d2 < bestD) { bestD = d2; best = cands[ci]; }
          }
          if (!best) return;
          var ay = (best.getAttribute('data-ayah') || '').split(':');
          if (!ay.length || !ay[0]) return;
          lpFired = 1; fcap.t = 0;
          TAPX = fcap.x; TAPY = fcap.y;
          openCard(parseInt(ay[0], 10), parseInt(ay[1], 10), page());
        }, 520);
      }, true);
      document.addEventListener('touchmove', function (e) {
        if (!fcap.t || !e.touches.length) return;
        var t = e.touches[0];
        if (Math.abs(t.clientX - fcap.x) > 10 || Math.abs(t.clientY - fcap.y) > 10) { fcap.moved = true; clearTimeout(lpT); }
      }, true);
      document.addEventListener('touchend', function (e) {
        if (!fcap.t) return;
        var started = fcap.t; fcap.t = 0;
        clearTimeout(lpT);
        if (lpFired) { lpFired = 0; return; }
        if (fcap.moved || Date.now() - started > 900) return;
        var r0 = q('mvi');
        if (!r0 || r0.getAttribute('data-mode') !== 'flow') return;
        if (e.target && e.target.closest && e.target.closest('#mvi-dw,.mvi-top,.mvi-bars,#mvi-menu2,#mvi-card,.mvi-auto2,#mvi-a2,.mvi-sheet,#mvi-veil,#mvi-fab')) return;
        if (!e.changedTouches.length) return;
        var t = e.changedTouches[0];
        var nowT = Date.now(); if (nowT - lastTapAt < 400) return; lastTapAt = nowT;
        var stop = function () { try { e.stopPropagation(); } catch (e0) { } try { e.preventDefault(); } catch (e1) { } };
        /* دوسة واحدة = فعل واحد. البطاقة المفتوحة بتتقفل والتصفح بيكمّل من نفس المكان،
           وده اللي أحمد طلبه في الفويس: إيقاف، وبعدها تكملة */
        if (CARD) { stop(); closeCard(); tapPaused = 0; tapPausedAt = Date.now(); autoPlay(); holdFlowTop(); return; }
        if ((autoOn || st().autoRun) && !gestureHeld) { stop(); autoPause(); tapPaused = 1; tapPausedAt = Date.now(); holdFlowTop(); return; }
        if (!tapPaused) return;
        stop();
        tapPaused = 0; tapPausedAt = Date.now();
        autoPlay(); holdFlowTop();
      }, true);
      document.addEventListener('touchstart', function (e) {
        var r0 = q('mvi');
        if (!r0 || r0.getAttribute('data-mode') !== 'flow' || e.touches.length !== 1) { fTx = null; return; }
        fTx = e.touches[0].clientX; fTy = e.touches[0].clientY; fMoved = false;
      }, true);
      var fLastY = null, fLastX = null;
      document.addEventListener('touchmove', function (e) {
        if (fTx == null || !e.touches.length) return;
        var t = e.touches[0];
        /* الأفقي الكبير: الصفحة أوسع من الشاشة، فالسحب الجانبي بيحرّكها تحت الصباع
           مباشرة — مفيش تقليب هنا، التقليب بالزرارين */
        try {
          var fP = q('mvi-fit');
          if (fP && fP.scrollWidth > fP.clientWidth + 2) {
            if (fLastX == null) fLastX = t.clientX;
            var dxP = t.clientX - fLastX;
            fLastX = t.clientX;
            if (dxP) { fP.scrollLeft = fP.scrollLeft - dxP; if (e.cancelable) e.preventDefault(); }
          } else fLastX = null;
        } catch (ePX2) { }
        /* الصفحة تمشي مع الصباع: أي حركة رأسية وهو حاطط صبعه بتتحول سكرول مباشر،
           والعداد موقوف — فاللي بيمشي هو الصباع بس */
        /* في المصحف الرأسي الصفحة بتمشي مع الصباع دايمًا — شغال التصفح التلقائي أو لأ —
           وبتمشي بالسكرول المتصل عبر حدود الصفحات، مفيش وقفة عند آخر صفحة */
        if (modeNow() === 'flow' || flowHold) {
          try {
            var fh = flowBox();
            if (fh) {
              if (fLastY == null) fLastY = t.clientY;
              var dyH = t.clientY - fLastY;
              fLastY = t.clientY;
              if (dyH) { fh.scrollTop = fh.scrollTop - dyH; if (e.cancelable) e.preventDefault(); }
            }
          } catch (eFH) { }
        }
        if (Math.abs(t.clientX - fTx) > 10 || Math.abs(t.clientY - fTy) > 10) {
          fMoved = true;
          /* سحب بإيده = وقفة تحت الصباع مش إيقاف: التصفح بيكمل أول ما يرفع */
          if (st().autoRun) { flowHold = true; gestureHeld = true; }
        }
      }, true);
      document.addEventListener('click', numHit, true);
      document.addEventListener('pointerup', numHit, true);
      document.addEventListener('touchend', numHit, true);
      document.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape' && e.key !== 'Esc') return;
        var r2 = q('mvi');
        if (!r2 || !r2.__dw) return;
        e.preventDefault();
        closeDrawer();
      }, true);
      /* a turn of the phone changes the drawn size of the page; the marks layer is measured
         from that size, so it is repainted now and again after the layout settles, or the wash
         and the bookmark rings stay where they were and land outside the page */
      if (!root.__mviRz) {
        root.__mviRz = 1;
        var relayout = function () { try { applyZoom(); paintMarks(); autoUI(); } catch (e) { } };
        window.addEventListener('resize', function () {
          relayout();
          clearTimeout(root.__mviRzT);
          root.__mviRzT = setTimeout(relayout, 260);
          root.__mviRzT2 = setTimeout(relayout, 700);
        });
        if (window.screen && screen.orientation && screen.orientation.addEventListener) {
          screen.orientation.addEventListener('change', function () { setTimeout(relayout, 120); setTimeout(relayout, 500); });
        }
      }
      if (stage) bindTouch(stage);
      paint();
      if (st().auto && st().autoRun) autoArm();
      adoptSheetMarks();
      loadAyat(function () { paintMarks(); });
      loadGeometry();
      loadLines();
      /* the mushaf screen is the page and the menu button: no top bar, no bottom bar */
      try { var r1 = q('mvi'); if (r1) r1.classList.add('no-chrome'); } catch (e) { }
    }
    window.addEventListener('popstate', function () {
      if (q('mvi') && q('mvi').__dw) closeDrawer(true);
    });
    document.addEventListener('keydown', function (e) {
      if (!q('mvi')) return;
      if (e.key === 'ArrowLeft') goPage(page() - TURN_DIR);
      else if (e.key === 'ArrowRight') goPage(page() + TURN_DIR);
    });
    setInterval(function () {
      var root=q('mvi');
      if (root) { if (!root.__mvi) mount(); } else if (mounted) { mounted = 0; if (autoT) { clearTimeout(autoT); autoT = null; } if (autoTick) { clearInterval(autoTick); autoTick = null; } }
    }, 350);
    MIH.mushafImgGo = function (p) { goPage(p); };
    /* the menu in app.js asks for a repaint when it opens and closes, so the highlight
       follows the selection without the reader knowing anything about the card */
    MIH.mviRepaint = function () { try { paintMarks(); } catch (e) { } };
    /* where an ayah's words actually sit on screen: the card is anchored to the ayah's
       last line, right-aligned to it, and never to the whole page box */
    MIH.ayahScreenBox = function (s, a, p) {
      try {
        p = p || page();
        var rows = pageAyahs(p), img = visiblePlate();
        if (!img) return null;
        var ir = img.getBoundingClientRect(), n = { w: img.naturalWidth || natSize(p).w, h: img.naturalHeight || natSize(p).h };
        var sc = Math.max(ir.width / n.w, ir.height / n.h) || 1;
        var ox = ir.left + (ir.width - n.w * sc) / 2, oy = ir.top + (ir.height - n.h * sc) / 2;
        var row = null;
        for (var i = 0; i < rows.length; i++) if (rows[i].s === s && rows[i].a === a) { row = rows[i]; break; }
        if (!row || !row.bands || !row.bands.length) {
          if (!row || row.x == null) return null;
          return { left: ox + row.x * sc, right: ox + row.x * sc, top: oy + row.y * sc, bottom: oy + row.y * sc, single: true };
        }
        var last = row.bands[0];
        for (var k = 1; k < row.bands.length; k++) if (row.bands[k][1] > last[1]) last = row.bands[k];
        return { left: ox + last[0] * sc, right: ox + (last[0] + last[2]) * sc,
                 top: oy + last[1] * sc, bottom: oy + (last[1] + last[3]) * sc };
      } catch (e) { return null; }
    };
    /* read-only diagnostics, same spirit as window.__MIH_DBG: nothing on screen */
    MIH.__mvi = {
      ay: function () { return GEO ? Object.keys(GEO).length : AY ? Object.keys(AY).length : 0; },
      geometry: function () { return !!GEO; },
      page: function () { return page(); },
      state: function () { return st(); },
      hit: function (x, y) { return hitTest(x, y); },
      card: function () { return CARD; },
      zoom: function (z, x, y) { zoomTo(z, x, y); return st().mode === 'page' ? viewScale() : st().zoom; }
    };
    try {
      if (location.hash.indexOf('#/mushaf-img') === 0 && MIH.render) setTimeout(function () { try { MIH.render(); } catch (e) { } }, 60);
    } catch (e0) { }
  }
  boot(0);
})();
