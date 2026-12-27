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
    /* every plate carries a different margin: these are each page's own text block, measured
       from the drawn page, so the fit can put line one under the header on every page */
    var INK = {}, INK_S = 0, INK_W = 0;
    (function () {
      try {
        var x = new XMLHttpRequest();
        x.open('GET', 'data/page-ink.json', true);
        x.onload = function () {
          try { INK = JSON.parse(x.responseText) || {}; } catch (e) { INK = {}; }
          try {
            var hs = [];
            Object.keys(INK).forEach(function (k) { var v = INK[k]; if (v && v[3] > v[1]) hs.push(v[3] - v[1]); });
            hs.sort(function (a, b) { return a - b; });
            INK_S = hs.length ? hs[Math.floor(hs.length / 2)] : 0;
            /* the widest text block in the book decides the scale, so no line is ever cut
               at the side on any page */
            var wmax = 0;
            Object.keys(INK).forEach(function (k) { var v = INK[k]; if (v && v[2] > v[0]) wmax = Math.max(wmax, v[2] - v[0]); });
            INK_W = wmax || 0.93;
          } catch (eM) { }
          try { if (typeof applyZoom === 'function') applyZoom(); } catch (e2) { }
          try { if (typeof fitImg === 'function') { fitImg(q('mvi-img'), page()); fitImg(q('mvi-img2'), page()); } } catch (e3) { }
        };
        x.send();
      } catch (e) { }
    })();

    /* the vector pages live in the plates mirror; the APK build substitutes this for the bundled copy */
    var BASE = 'https://ahmedsaad227.github.io/mihrabi-mushaf-pages/';
    var TOTAL = 604, IMG_CACHE = 'mihrabi-mushaf-img';
    /* the auto bar's own icons: a filled play triangle and two rounded pause bars read
       as play and pause at a glance, unlike the text glyphs they replace */
    var ICO = {
      play: '<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><path d="M8.4 5.6c0-.9 1-1.4 1.7-.9l8 5.5c.7.5.7 1.5 0 2l-8 5.5c-.7.5-1.7 0-1.7-.9z" fill="currentColor"/></svg>',
      pause: '<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><rect x="7.2" y="5.4" width="3.4" height="13.2" rx="1.5" fill="currentColor"/><rect x="13.4" y="5.4" width="3.4" height="13.2" rx="1.5" fill="currentColor"/></svg>',
      minus: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6.4 12h11.2" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
      plus: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 6.4v11.2M6.4 12h11.2" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
      close: '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M6.6 6.6l10.8 10.8M17.4 6.6 6.6 17.4" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/></svg>'
    };
    var MEM = {}, MEMQ = [];
    var AY = null, AYASK = false, G2S = null, SVGT = {};
    var S = MIH.state || (MIH.state = {});
    var esc = MIH.esc || function (x) { return String(x == null ? '' : x); };

    function pad(n) { return ('000' + n).slice(-3); }
    function src(n) { return BASE + 'p62b/' + pad(n) + '.svg'; }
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
    function setPage(p) {
      p = Math.max(1, Math.min(TOTAL, p));
      st().page = p; S.mushafImgPage = p;
      /* a new page opens fitted: the zoom level is kept, the position starts at its top */
      var v = st(); v.plateX = 0; v.plateY = -1;
      save();
    }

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
    var GEO = null, GEP = {}, GROWS = {}, geometryLoading = false;
    /* the shipped file keeps per-ayah boxes in the framed page space:
       pages[p] = {viewBox:[0,0,390,629.03], ayahs:[{s,a,bbox,bands,marker}]}. The reader works in rows. */
    function adaptFramed(j) {
      var out = {};
      Object.keys(j.pages).forEach(function (p) {
        var pg = j.pages[p]; if (!pg || !pg.ayahs) return;
        var vb = pg.viewBox || [0, 0, 390, 629.03];
        out[p] = {
          image: [vb[2], vb[3]],
          rows: pg.ayahs.map(function (a) {
            var m = a.marker || [a.bbox[0] + a.bbox[2] / 2, a.bbox[1] + a.bbox[3] / 2];
            return [a.s, a.a, m[0], m[1], a.bands || []];
          })
        };
      });
      return Object.keys(out).length === TOTAL ? out : null;
    }
    function loadGeometry() {
      if (GEO || geometryLoading) return;
      geometryLoading = true;
      fetch('data/mushaf-ayah-boxes.json').then(function (r) { if (!r.ok) throw new Error('Geometry unavailable'); return r.json(); }).then(function (j) {
        if (!j || !j.pages || Object.keys(j.pages).length !== TOTAL) return;
        GEO = adaptFramed(j);
        if (GEO) FRAMED_GEO = true;
        Object.keys(GEO).forEach(function (p) { GEO[p].rows.forEach(function (r) { GEP[r[0] + ':' + r[1]] = +p; }); });
        if (q('mvi')) paint();
        /* the two opening pages are so heavily ornamented that the base dataset could not
           register bands there. Their bands are registered separately and merged in. */
        /* tap geometry measured from the drawn page itself (md-aya-mark + md-word rects).
           It overrides the plate-derived boxes page by page, and pages it does not carry
           keep the plate geometry. */
        return fetch('data/drawn-ayahs.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (sup) {
          if (!sup || !sup.pages || !Object.keys(sup.pages).length) return fetch('data/framed-ayahs-p12.json').then(function (r2) { return r2.ok ? r2.json() : null; });
          return sup;
        }).then(function (sup) {
          if (!sup || !sup.pages) return;
          Object.keys(sup.pages).forEach(function (p) {
            var row = sup.pages[p];
            if (!GEO[p] || !row || !row.rows || !row.image) return;
            GEO[p] = row;
            delete GROWS[p];
          });
          if (q('mvi')) paint();
        }).catch(function () { });
      }).catch(function () { /* use the framed rosette index when offline before first download */ }).then(function () { geometryLoading = false; });
    }
    function pageAyahs(p) {
      if (GROWS[p]) return GROWS[p];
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
      if (src.p95_px != null || old.length) GROWS[p] = out;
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
    /* inline SVG pages: the markup itself is the page, so fetch text not a URL */
    function getSVGText(p) {
      if (SVGT[p]) return Promise.resolve(SVGT[p]);
      function take(u) {
        return fetch(u, { cache: 'force-cache' }).then(function (r) {
          if (!r.ok) throw new Error('page ' + p);
          return r.text();
        }).then(function (t) { if (!t || t.indexOf('<svg') < 0) throw new Error('page ' + p); SVGT[p] = t; return t; });
      }
      return caches.open(IMG_CACHE).then(function (c) { return c.match(src(p)); }).then(function (res) {
        if (!res) return take(src(p));
        return res.text().then(function (t) { if (t && t.indexOf('<svg') > -1) { SVGT[p] = t; return t; } return take(src(p)); });
      }).catch(function () { return take(src(p)); });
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
      /* an empty page, not the previous page's artwork behind the card: a stale plate under a
         "did not load" card would read as if the page he is on were a different page */
      try { el.innerHTML = ''; el.removeAttribute('data-drawn'); } catch (eClr) { }
    }
    function setPlate(el, p, url) {
      if (!el || el.getAttribute('data-p') !== String(p)) return;
      /* the text page: the mushaf drawn from the printed line table instead of a picture */
      try {
        if (window.MIH_TP && MIH_TP.on && MIH_TP.on()) {
          var night0 = (document.documentElement.getAttribute('data-theme') === 'dark');
          MIH_TP.render(el, p, night0
            ? { ink: '#F7F2E6', gold: '#C9A063', panel: '#1B3348' }
            : { ink: '#000000', gold: '#B88B48', panel: '#F6EEDC' });
          try { paintMarks(); } catch (eP) { }
          return;
        }
      } catch (eTP) { }
      var key = el.__plateKey = (el.__plateKey || 0) + 1, tries = 0;
      var note = el.parentElement && el.parentElement.querySelector('.mvi-plate-fail');
      if (note) note.remove();
      function valid() { return el.__plateKey === key && el.getAttribute('data-p') === String(p); }
      var timer, done = false;
      function failed() {
        clearTimeout(timer);
        if (!valid() || !el.isConnected || done) return;
        if (tries++ === 0) { delete SVGT[p]; put(el, p, src(p) + '?retry=' + Date.now()); }
        else showPlateFailure(el, p);
      }
      function put(node, pg, u) {
        clearTimeout(timer);
        timer = setTimeout(failed, 10000);
        getSVGText(pg).then(function (t) {
          if (!valid()) return;
          node.innerHTML = t;
          var sv = node.querySelector('svg');
          if (sv) {
            sv.style.width = '100%'; sv.style.height = '100%'; sv.style.display = 'block';
            /* the frame fills the box: any aspect mismatch crops a sliver of frame margin
               instead of leaving a white band. The text block sits inside the safe area. */
            sv.setAttribute('preserveAspectRatio', 'xMidYMid meet');
            /* the plate draws its page number a few units below its declared box: widen the box to the
               artwork's real ink so nothing on the page is ever clipped by the screen edge */
            try {
              var vb = sv.viewBox.baseVal, bb = sv.getBBox();
              var x0 = Math.min(vb.x, bb.x), y0 = Math.min(vb.y, bb.y);
              var x1 = Math.max(vb.x + vb.width, bb.x + bb.width), y1 = Math.max(vb.y + vb.height, bb.y + bb.height);
              if (x1 - x0 > vb.width + 0.5 || y1 - y0 > vb.height + 0.5) {
                sv.setAttribute('viewBox', [x0, y0, x1 - x0, y1 - y0].join(' '));
              }
            } catch (eBB) { }
            /* fit in the same task the markup lands in: no timer, so no flicker on a page turn */
            try { if (node.id === 'mvi-img') fitImg(node, pg); } catch (eF) { }
            /* and again once the browser has settled its chrome: the visible height can change
               between first paint and the moment the address bar hides */
            try {
              if (node.id === 'mvi-img') {
                if (window.requestAnimationFrame) requestAnimationFrame(function () { try { fitImg(node, pg); } catch (e2) { } });
                setTimeout(function () { try { fitImg(node, pg); } catch (e3) { } }, 350);
              }
            } catch (eD) { }
          }
          done = true; clearTimeout(timer);
          var n = node.parentElement && node.parentElement.querySelector('.mvi-plate-fail');
          if (n) n.remove();
          paintMarks();
        }, failed);
      }
      timer = setTimeout(failed, 10000);
      put(el, p, url);
    }
    function putImg(el, p) {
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
      return '<div id="mvi" class="mvi view" data-mode="' + esc(v.mode) + '" data-tint="' + esc(v.tint) + '">' +
        '<div class="mvi-top" style="position:relative">' +
        '<button class="mvi-ico" data-mvi="menu" aria-label="' + esc(T('قائمة المصحف', 'Mushaf menu')) + '">\u2630</button>' +
        '<div class="mvi-ttl"><b id="mvi-sura"></b><span id="mvi-sub"></span></div>' +
        '<button class="mvi-modechip" data-mvi="modesw" id="mvi-modechip" aria-haspopup="true" aria-expanded="false"><span id="mvi-modechip-t"></span> \u25BE</button>' +
        '<button class="mvi-ico" data-mvi="bm" id="mvi-bm" aria-label="' + esc(T('علامة على هذه الصفحة', 'Bookmark this page')) + '">\u2606</button>' +
        '<div class="mvi-modes" id="mvi-modes" hidden>' +
        '<button data-mvi="mode" data-m="page">' + esc(T('المصحف', 'Mushaf')) + '</button>' +
        '<button data-mvi="mode" data-m="read">' + esc(T('قراءة', 'Reading')) + '</button>' +
        '<button data-mvi="mode" data-m="flow">' + esc(T('رأسي', 'Vertical')) + '</button>' +
        '</div>' +
        '</div>' +
        '<div class="mvi-stage" id="mvi-stage"></div>' +
        '<div class="mvi-band mvi-band-t" id="mvi-band-t">' +
        '<button class="mvi-menu" data-mvi="menu" aria-label="' + esc(T('القائمة', 'Menu')) + '"><i>\u2630</i></button>' +
        '<div class="mvi-hrow">' +
        '<span class="mvi-hjuz" id="mvi-band-juz"></span>' +
        '<b class="mvi-hsura" id="mvi-band-sura"></b>' +
        '<span class="mvi-hrub" id="mvi-band-rub"></span>' +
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
        '<div class="mvi-auto" id="mvi-auto" hidden>' +
        '<button class="a-x" data-mvi="a-close" aria-label="' + esc(T('إغلاق', 'Close')) + '">' + ICO.close + '</button>' +
        '<button class="a-c" data-mvi="a-minus" aria-label="' + esc(T('أبطأ', 'Slower')) + '">' + ICO.minus + '</button>' +
        '<span class="a-lbl" id="mvi-albl"></span>' +
        '<button class="a-c" data-mvi="a-plus" aria-label="' + esc(T('أسرع', 'Faster')) + '">' + ICO.plus + '</button>' +
        '<button class="a-p" data-mvi="a-play" aria-label="' + esc(T('تشغيل', 'Play')) + '">' + ICO.play + '</button>' +
        '</div>' +
        '<div class="mvi-aprog" id="mvi-aprog" hidden><i></i></div>' +
        '<div class="mvi-af" id="mvi-af" hidden>' +
        '<button class="af-g" id="mvi-afg" data-mvi="aset" aria-label="' + esc(T('إعدادات التصفح التلقائي', 'Auto-browse settings')) + '">\u2699</button>' +
        '<button class="af-p" id="mvi-atog" data-mvi="atog" aria-label="' + esc(T('إيقاف مؤقت', 'Pause')) + '">\u23F8</button>' +
        '</div>' +
        '<div class="mvi-veil" id="mvi-veil" data-mvi="veil" hidden></div>' +
        '<aside class="mvi-dw" id="mvi-dw" hidden></aside>' +
        '<div class="mvi-card" id="mvi-card" hidden></div>' +
        '<div class="mvi-toast" id="mvi-toast" hidden></div>' +
        '</div>';
    };

    /* ---------------- chrome ---------------- */
    function q(id) { return document.getElementById(id); }
    (function zoomCss() {
      if (document.getElementById('mvi-zc-css')) return;
      var st0 = document.createElement('style'); st0.id = 'mvi-zc-css';
      st0.textContent = '#mvi[data-mode="page"] .mvi-top,#mvi[data-mode="page"] .mvi-bars{display:none!important}' +
        '.mvi-band{position:fixed;left:0;right:0;z-index:9003;display:flex;align-items:center;' +
        'background:#0d1d2d!important;color:#f3f0e6!important;font-family:inherit;border-color:rgba(212,180,117,.25)!important;border-style:solid}' +
        '#mvi .mvi-band-t{top:0!important;bottom:auto!important;height:52px;min-height:52px;border:0!important;background:transparent!important;box-shadow:none!important;' +
        'justify-content:space-between;align-items:baseline;padding:10px 10px 6px;color:#1d3a55!important;position:relative}' +
        '.mvi-band-b{bottom:0;height:50px;min-height:50px;border-width:1px 0 0 0;justify-content:space-between;padding:0 6px;gap:0}' +
        '.mvi-pill{display:flex;align-items:center;gap:6px;background:transparent!important;border:0;color:#f3f0e6!important;' +
        'font-family:inherit;font-size:13px;padding:4px 2px;white-space:nowrap}' +
        '.mvi-pill span{font-size:15px;color:#d4b475}' +
        '#mvi .mvi-menu{background:transparent!important;border:0;color:#1d3a55!important;font-size:17px;line-height:1;padding:4px 6px;display:flex;align-items:center}' +
        '#mvi .mvi-menu i{font-style:normal;color:#1d3a55!important}' +
        '.mvi-menu:active i{color:#b88b48}' +
        
        '#mvi .mvi-hrow{flex:1;display:grid;grid-template-columns:1fr auto 1fr;align-items:baseline;gap:8px;min-width:0}' +
        '#mvi .mvi-hsura{grid-column:2;font-family:var(--font-quran,\'Amiri Quran\',serif)!important;font-size:17px;font-weight:700;color:#1d3a55!important;line-height:1.5;white-space:nowrap;text-align:center;padding:0 2px}' +
        '#mvi .mvi-hjuz,#mvi .mvi-hrub{font-size:13px;color:#7a6a4f!important;white-space:nowrap;min-width:70px;line-height:1.25;direction:rtl}' +
        '#mvi .mvi-hjuz{grid-column:1;text-align:right}#mvi .mvi-hrub{grid-column:3;text-align:left}' +
        '.mvi-band-mid{display:none!important}' +
        '#mvi .mvi-cell .mvi-page{flex:0 0 auto!important;flex-shrink:0!important;flex-basis:auto!important;max-width:none!important}' +
        '#mvi-stage,#mvi-img{touch-action:none!important;-ms-touch-action:none!important;user-select:none!important;-webkit-user-select:none!important}' +
        '.mvi-star{font-style:normal;font-size:10px;color:#d4b475;line-height:1}' +
        '.mvi-badge{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;' +
        'border:1px solid rgba(212,180,117,.25);border-radius:12px;padding:4px 22px;background:rgba(212,180,117,.06)}' +
        '.mvi-badge b{font-size:15px;font-weight:700;color:#f3f0e6;line-height:1.15;white-space:nowrap}' +
        '.mvi-badge span{font-size:11px;color:#d4b475;line-height:1.1}' +
        '.mvi-cr,.mvi-arch{display:none}' +
        '.mvi-prog{position:absolute;right:0;bottom:0;height:2px;width:0;background:#d4b475;display:block}' +
        '.mvi-bb{flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;' +
        'background:transparent!important;border:0;color:#a6b2c0!important;font-family:inherit;padding:2px 0;white-space:nowrap}' +
        '.mvi-bb i{font-style:normal;font-size:16px;line-height:1;color:#a6b2c0}' +
        '.mvi-bb span{font-size:9.5px;line-height:1.05;color:#a6b2c0}' +
        '.mvi-bb:active,.mvi-bb:active i,.mvi-bb:active span{color:#e2c58a!important}' +
        '.mvi-slot{flex:1 1 0;min-width:0}' +
        '.mvi-bb-play{position:absolute;left:50%;margin-left:-21px;top:-17px;width:42px;height:42px;border-radius:50%;' +
        'background:linear-gradient(180deg,#e2c58a,#d4b475)!important;color:#0d1d2d!important;border:3px solid #0d1d2d;' +
        'display:grid;place-items:center;font-size:16px;box-shadow:0 3px 9px rgba(0,0,0,.38);z-index:2}' +
        'html[data-theme="dark"] .mvi-band{background:#0d1d2d!important}' +
        'html[data-theme="light"] .mvi-zc{background:rgba(255,255,255,.88);border-color:rgba(160,130,70,.55)}' +
        'html[data-theme="light"] .mvi-zc button{color:#22301F}';
      document.head.appendChild(st0);
      window.addEventListener('resize', function () { try { hugBands(); } catch (e) { } });
    })();
    function toast(msg) {
      var t = q('mvi-toast'); if (!t) return;
      t.textContent = msg; t.hidden = false; t.classList.add('on');
      clearTimeout(t.__t); t.__t = setTimeout(function () { t.classList.remove('on'); t.hidden = true; }, 1900);
    }
    function paint() {
      try { paintBands(); } catch (ePB) { }
      if (q('mvi')) {
        setTimeout(autoUI, 0); setTimeout(autoUI, 350);
        if (WANT.run) {
          setTimeout(function () {
            if (!q('mvi') || !WANT.run) return;
            if (st().mode !== 'flow') { st().mode = 'flow'; closeCard(); setMode(); }
            autoApply(); autoUI(); autoArm(); crawlStart();
          }, 400);
        }
      }
      var root = q('mvi'); if (!root) return;
      var p = page(), inf = pageFacts(p), v = st();
      root.setAttribute('data-mode', v.mode);
      root.setAttribute('data-tint', v.tint);
      applyTint(root, v.tint);
      var su = q('mvi-sura'), sub = q('mvi-sub');
      /* the app's own stylesheet repaints these boxes, so the band colours are set inline
         with priority: the reference is navy with gold rules and cream lettering */
      /* the header is plain text on the page's own paper, the footer is the only coloured
         band left, so only the footer gets the navy treatment here */
      (function () {
        var el = q('mvi-band-b');
        /* the footer is gone: keep going so the header styling below still runs */
        if (!el) el = { style: { setProperty: function () { } }, querySelector: function () { return null; }, querySelectorAll: function () { return []; } };
        el.style.setProperty('background','#0d1d2d','important');
        el.style.setProperty('color','#a6b2c0','important');
        el.style.setProperty('border-color','rgba(212,180,117,.25)','important');
        Array.prototype.forEach.call(el.querySelectorAll('button,span,b,i'),function(c){
          c.style.setProperty('background','transparent','important');
          c.style.setProperty('border-color','rgba(212,180,117,.25)','important');
        });
        var play = el.querySelector('.mvi-bb-play');
        if (play) {
          play.style.setProperty('background','linear-gradient(180deg,#e2c58a,#d4b475)','important');
          play.style.setProperty('color','#0d1d2d','important');
        }
        var t = q('mvi-band-t');
        if (t) {
          t.style.setProperty('position','fixed','important');
          t.style.setProperty('top','0','important');
          t.style.setProperty('left','0','important');
          t.style.setProperty('right','0','important');
          t.style.setProperty('bottom','auto','important');
          t.style.setProperty('z-index','2147482000','important');
          var sg0 = q('mvi-stage'); if (sg0) sg0.style.setProperty('z-index','1','important');
          t.style.setProperty('background','#FBF7EE','important');
          t.style.setProperty('border','0','important');
          t.style.setProperty('box-shadow','none','important');
        }
      })();
      if (su) su.textContent = surahName(inf.s);
      if (sub) sub.textContent = T('صفحة ' + ar(p) + ' · ' + juzName(inf.j), 'Page ' + p + ' · ' + juzName(inf.j));
      var bm = q('mvi-bm');
      if (bm) { var on = bookmarkedOnPage(p); bm.textContent = on ? '\u2605' : '\u2606'; bm.classList.toggle('on', on); }
      var mct = q('mvi-modechip-t');
      if (mct) mct.textContent = v.mode === 'read' ? T('قراءة', 'Reading') : (v.mode === 'flow' ? T('رأسي', 'Vertical') : T('المصحف', 'Mushaf'));
      var mbtns = root.querySelectorAll('#mvi-modes button');
      for (var mi = 0; mi < mbtns.length; mi++) mbtns[mi].classList.toggle('on', mbtns[mi].getAttribute('data-m') === v.mode);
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
      if (v.mode === 'flow') flowSync();
      paintMarks();
      if (root.__dw) drawDrawer();
    }
    function recName() {
      var id = (S && S.ayahReciter) || 'ar.alafasy', list = MIH.ayahReciters || [];
      for (var i = 0; i < list.length; i++) if (list[i][0] === id) return (MIH.isAr && !MIH.isAr()) ? (list[i][3] || list[i][2]) : list[i][2];
      return T('مشاري العفاسي', 'al-Afasy');
    }

    /* ---------------- the stage: page mode ---------------- */
    var curCell = 0, turning = false, pinchLast = null, pinchAnchor = null;
    function flowBox() { return q('mvi-flowwrap'); }
    function buildStage() {
      var stage = q('mvi-stage'); if (!stage || stage.__built) return;
      stage.__built = 1;
      var p = page();
      stage.innerHTML =
        '<div class="mvi-fit" id="mvi-fit">' +
        '<div class="mvi-cell on" id="mvi-c0"><div id="mvi-img" class="mvi-page" data-p="' + p + '" role="img"></div></div>' +
        '<div class="mvi-cell" id="mvi-c1"><div id="mvi-img2" class="mvi-page" role="img"></div></div>' +
        '<div class="mvi-mk" id="mvi-mk"></div>' +
        '</div>' +
        '<div class="mvi-flowwrap" id="mvi-flowwrap"></div>';
      putImg(q('mvi-img'), p);
      applyZoom();
      setTimeout(warmAround,0);
    }
    /* flow is built the first time he opens it, then kept: switching modes must not
       rebuild 604 blocks while he watches */
    function ensureFlow() {
      var w = flowBox(); if (!w || w.__built) return;
      w.__built = 1; w.innerHTML = flowHTML(); flowBind();
    }
    /* ---------------- reading mode: one continuous column of the app's own text ----------------
       Same text the rest of the app uses (window.MIH_QURAN, 6236 ayat, verified). No new source,
       no scraping. Large type, cream field, ayah numbers in medallions, surah headers. */
    var RD = {el: null, inner: null, flat: null, cur: 0, foot: null};
    /* the reading screen wears the same frame as the page: crown, rails, foot rule, medallion */
    var RFRAME = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 780" preserveAspectRatio="none"><path d="M 6.00,48.00 C 6.00,27.10 106.92,30.52 145.20,27.48 C 162.60,18.36 173.00,16.00 180.00,10.00 C 187.00,16.00 197.40,18.36 214.80,27.48 C 253.08,30.52 354.00,27.10 354.00,48.00" fill="none" stroke="#B88B48" stroke-width="0.9"/><path d="M 10.00,44.00 C 10.00,28.60 108.60,31.12 146.00,28.88 C 163.00,22.16 173.00,22.00 180.00,16.00 C 187.00,22.00 197.00,22.16 214.00,28.88 C 251.40,31.12 350.00,28.60 350.00,44.00" fill="none" stroke="#DCC49A" stroke-width="0.45" opacity="0.75"/><path d="M 6.00,48.00 V 740.00" stroke="#B88B48" stroke-width="0.9" fill="none"/><path d="M 354.00,48.00 V 740.00" stroke="#B88B48" stroke-width="0.9" fill="none"/><path d="M 10.00,44.00 V 740.00" stroke="#DCC49A" stroke-width="0.45" fill="none"/><path d="M 350.00,44.00 V 740.00" stroke="#DCC49A" stroke-width="0.45" fill="none"/><path d="M6.00,740.00 H 354.00" stroke="#B88B48" stroke-width="0.9" fill="none"/><path d="M10.00,736.00 H 350.00" stroke="#DCC49A" stroke-width="0.45" fill="none"/><circle cx="180.00" cy="754.00" r="9" fill="#FFFFFF" stroke="#B88B48" stroke-width="0.9"/><circle cx="180.00" cy="754.00" r="6.8" fill="none" stroke="#DCC49A" stroke-width="0.4"/></svg>';
    function readIndex() {
      var q2 = window.MIH_QURAN; if (!q2 || !q2.a) return null;
      if (RD.flat) return RD.flat;
      var flat = [], cur = 0;
      for (var i = 0; i < q2.a.length; i++) {
        var r = q2.a[i]; if (!r) continue;
        flat.push({ s: r[1], a: r[2], t: r[0] });
        cur++;
      }
      RD.flat = flat;
      return flat;
    }
    function readA2P() {
      if (RD.a2p) return RD.a2p;
      var m = {};
      try {
        if (GEO) Object.keys(GEO).forEach(function (p) {
          (GEO[p].rows || []).forEach(function (r) { m[r[0] + ':' + r[1]] = +p; });
        });
      } catch (e) { }
      RD.a2p = m; return m;
    }
    function readPageOf(s, a) { return readA2P()[s + ':' + a] || 0; }
    function readHizbOf(s, a) {
      var t = window.MIH_RUB || [], best = 0;
      for (var i = 0; i < t.length; i++) {
        var r = t[i];
        if (r[2] < s || (r[2] === s && r[3] <= a)) best = r[4]; else break;
      }
      return best || 1;
    }
    function readIndexOf(s, a) {
      var f = readIndex(); if (!f) return 0;
      for (var i = 0; i < f.length; i++) { if (f[i].s === s && f[i].a === a) return i; }
      return 0;
    }
    function readAyahHTML(r) {
      return '<span class="r-ay" data-s="' + r.s + '" data-a="' + r.a + '">' + esc(r.t) +
             '<i class="r-n" aria-label="' + esc(ar(r.a)) + '">' + esc(ar(r.a)) + '</i></span> ';
    }
    function readAppend(n) {
      var f = readIndex(); if (!f || !RD.inner) return;
      var out = '', end = Math.min(f.length, RD.cur + n), lastS = RD.cur > 0 ? f[RD.cur - 1].s : 0;
      for (var i = RD.cur; i < end; i++) {
        var r = f[i];
        if (r.s !== lastS) {
          out += '<div class="r-sura" data-s="' + r.s + '"><b>' + esc(surahName(r.s)) + '</b>' +
                 '<span>' + esc(T('الجزء ', 'Juz ') + ar(juzOf(r.s, r.a))) + '</span></div>';
          lastS = r.s;
        }
        out += readAyahHTML(r);
      }
      RD.cur = end;
      RD.inner.insertAdjacentHTML('beforeend', out);
    }
    function juzOf(s, a) {
      var t = window.MIH_RUB || [], best = 1;
      for (var i = 0; i < t.length; i++) { var r = t[i]; if (r[2] < s || (r[2] === s && r[3] <= a)) best = r[5]; else break; }
      return best;
    }
    function readFoot(s, a) {
      var p = readPageOf(s, a), h = readHizbOf(s, a);
      if (RD.page) RD.page.textContent = ar(p);
      if (RD.hizb) RD.hizb.textContent = T('الحزب ' + ar(h), 'Hizb ' + h);
      if (RD.sura) RD.sura.textContent = surahName(s);
      if (RD.juz) RD.juz.textContent = T('الجزء ' + ar(juzOf(s, a)), 'Juz ' + juzOf(s, a));
    }
    function readTop() {
      if (!RD.el) return null;
      var sc = RD.scroll || RD.el;
      var top = sc.getBoundingClientRect().top, best = null, bd = 1e9;
      var ay = RD.inner.querySelectorAll('.r-ay');
      for (var i = 0; i < ay.length; i++) {
        var r = ay[i].getBoundingClientRect();
        if (r.bottom < top + 4) continue;
        var d = Math.abs(r.top - top);
        if (d < bd) { bd = d; best = ay[i]; }
      }
      return best;
    }
    function readSync() {
      var el = readTop(); if (!el) return;
      var s = +el.getAttribute('data-s'), a = +el.getAttribute('data-a');
      var v = st(); v.readAt = [s, a];
      var t = q('mvi-sura'), sub = q('mvi-sub');
      if (t) t.textContent = surahName(s);
      if (sub) sub.textContent = T('الجزء ' + ar(juzOf(s, a)), 'Juz ' + juzOf(s, a));
      readFoot(s, a);
      var sc = RD.scroll || RD.el;
      if (sc.scrollTop + sc.clientHeight > sc.scrollHeight - sc.clientHeight * 2) readPack(4);
    }
    function ensureRead() {
      var stage = q('mvi-stage'); if (!stage) return;
      if (RD.el && RD.el.isConnected) return;
      RD.el = document.createElement('div');
      RD.el.id = 'mvi-read'; RD.el.className = 'mvi-read';
      RD.el.innerHTML = '<div class="mvi-rframe">' + RFRAME + '</div>' +
        '<div class="mvi-rhead"><span id="mvi-rjuz"></span><span id="mvi-rsura"></span></div>' +
        '<div class="mvi-read-in" id="mvi-read-in"></div>' +
        '<div class="mvi-rfoot"><span id="mvi-rhizb"></span><span id="mvi-rpage"></span></div>';
      RD.scroll = RD.el.querySelector('#mvi-read-in');
      stage.appendChild(RD.el);
      RD.inner = RD.el.querySelector('#mvi-read-in');
      RD.foot = RD.el.querySelector('.mvi-rfoot');
      RD.sura = RD.el.querySelector('#mvi-rsura');
      RD.juz = RD.el.querySelector('#mvi-rjuz');
      RD.page = RD.el.querySelector('#mvi-rpage');
      RD.hizb = RD.el.querySelector('#mvi-rhizb');
      var v = st(), at = v.readAt || null;
      if (!at) {
        /* start where the page he was reading starts */
        var rows = (GEO && GEO[page()] && GEO[page()].rows) || [];
        at = rows.length ? [rows[0][0], rows[0][1]] : [1, 1];
      }
      RD.cur = readIndexOf(at[0], at[1]);
      RD.inner.innerHTML = '';
      readPack(8);
      RD.scroll.addEventListener('scroll', function () { try { readSync(); } catch (e) { } }, { passive: true });
      RD.inner.addEventListener('click', function (e) {
        var el = e.target.closest && e.target.closest('.r-ay');
        if (!el) {
          /* an inline ayah's box has gaps between its lines: resolve the point to the
             character under the finger and walk back up to the ayah */
          try {
            var rng = document.caretRangeFromPoint ? document.caretRangeFromPoint(e.clientX, e.clientY)
                                                    : (document.caretPositionFromPoint ? document.caretPositionFromPoint(e.clientX, e.clientY) : null);
            var node = rng && (rng.startContainer || rng.offsetNode);
            var host = node && (node.nodeType === 1 ? node : node.parentElement);
            el = host && host.closest ? host.closest('.r-ay') : null;
          } catch (eC) { }
        }
        if (!el) return;
        openCard(+el.getAttribute('data-s'), +el.getAttribute('data-a'));
      });
      setTimeout(function () { try { readSync(); } catch (e) { } }, 30);
    }
    /* a reading page is a full screen: ayat are packed until the next one would not fit,
       then the leading of that screen is stretched so the block fills the height exactly.
       Nothing is cut, no line sits behind the footer, and a page never ends in blank paper. */
    function readPack(nScreens) {
      var f = readIndex(); if (!f || !RD.inner || !RD.scroll) return;
      var H = RD.scroll.clientHeight || 640;
      var avail = Math.max(200, H - 2);
      var base = 97;
      RD.inner.innerHTML = '';
      RD.screens = [];
      var i = RD.cur, made = 0, lastS = RD.cur > 0 ? f[RD.cur - 1].s : 0;
      while (i < f.length && made < (nScreens || 6)) {
        var scr = document.createElement('div');
        scr.className = 'r-screen';
        scr.style.height = avail + 'px';
        RD.inner.appendChild(scr);
        var guard = 0;
        while (i < f.length && guard++ < 40) {
          var r = f[i], html = '';
          if (r.s !== lastS) {
            html += '<div class="r-sura" data-s="' + r.s + '"><b>' + esc(surahName(r.s)) + '</b><span>' +
                    esc(T('الجزء ', 'Juz ') + ar(juzOf(r.s, r.a))) + '</span></div>';
          }
          html += readAyahHTML(r);
          scr.insertAdjacentHTML('beforeend', html);
          if (scr.scrollHeight > avail && scr.children.length > 1) {
            /* the ayah that overflowed moves to the next screen */
            var last = scr.lastElementChild;
            if (last && last.classList && last.classList.contains('r-sura')) { last.remove(); last = scr.lastElementChild; }
            if (last) last.remove();
            break;
          }
          lastS = r.s; i++;
        }
        var lines = Math.max(1, Math.round(scr.scrollHeight / base));
        scr.style.lineHeight = (avail / lines).toFixed(2) + 'px';
        scr.setAttribute('data-first', (scr.firstElementChild && scr.firstElementChild.getAttribute('data-s')) ? (scr.firstElementChild.getAttribute('data-s') + ':' + scr.firstElementChild.getAttribute('data-a')) : '');
        RD.screens.push(scr);
        made++;
        if (i >= f.length) break;
      }
      RD.cur = i;
      try { readSync(); } catch (e) { }
    }
    function readScrollTo(s, a) {
      var i = readIndexOf(s, a), f = readIndex(); if (!f) return;
      if (i >= RD.cur) { while (RD.cur <= i) readAppend(60); }
      var el = RD.inner.querySelector('.r-ay[data-s="' + s + '"][data-a="' + a + '"]');
      var sc = RD.scroll || RD.el;
      if (el && sc) sc.scrollTop = el.offsetTop - 8;
      readSync();
    }

    function setMode() {
      stopFlowAuto(); cancelPageTurn();
      var v = st(), root = q('mvi');
      if (root) root.setAttribute('data-mode', v.mode);
      if (v.mode === 'read') {
        ensureRead();
        if (RD.el) RD.el.hidden = false;
        var at = v.readAt; if (at) readScrollTo(at[0], at[1]);
      } else if (v.mode === 'flow') {
        ensureFlow();
        var f = flowBox();
        if (f) { var el = f.querySelector('.mvi-blk[data-p="' + page() + '"]'); if (el) f.scrollTop = el.offsetTop; }
      } else {
        /* come back to the page he was on, in the front layer, with the turn state reset */
        var cells = [q('mvi-c0'), q('mvi-c1')];
        curCell = 0; turning = false;
        if (cells[0] && cells[1]) {
          cells[1].classList.remove('on'); cells[1].style.transform = '';
          var i1 = cells[1].querySelector('[data-p]'); if (i1) { i1.innerHTML = ''; i1.removeAttribute('data-p'); }
          cells[0].classList.add('on'); cells[0].style.transform = '';
          var i0 = cells[0].querySelector('[data-p]');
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
      var img = document.createElement('div'), entry = {img:img,ready:false,ok:false};
      warm[p] = entry;
      img.className = 'mvi-page'; img.setAttribute('data-p',p); img.setAttribute('role','img');
      img.setAttribute('aria-label', T('صفحة ' + p, 'Page ' + p));
      fitImg(img,p);
      entry.promise = getSVGText(p).then(function (t) {
        img.innerHTML = t;
        var sv = img.querySelector('svg');
        if (sv) { sv.style.width = '100%'; sv.style.height = '100%'; sv.style.display = 'block'; }
        return true;
      }).catch(function () { return false; }).then(function (ok) { entry.ready=true; entry.ok=ok; return ok; });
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
      var former=cell.querySelector('[data-p]');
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
          setPage(p);
          /* the new page takes the pan reset with it: refit the plate that is now in front */
          try { fitImg(visiblePlate(), p); } catch (eRF) { }
          paintChromeOnly();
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
    /* the ☰ floats at the top of the page view: when the page would run under it (a browser with
       its own bar on screen), the page gives up just that strip, so the button never covers a letter
       and the page still fits whole. When the page already clears the button this is zero. */
    function topReserve(stage) {
      try {
        var t = document.querySelector('#mvi .mvi-top');
        if (!t || !stage) return 0;
        var tr = t.getBoundingClientRect(), sr = stage.getBoundingClientRect();
        if (!tr.height || !sr.height) return 0;
        /* the ☰ floats over the page in this view, so the page keeps the whole screen */
        return 0;
      } catch (e) { return 0; }
    }
    function pageSize(stage, p, z) {
      /* zoom 1 is the whole printed page: nothing cut at the sides, nothing under the ☰.
         Above that he can pinch in to read, and the plate pans while it is bigger than the screen. */
      var n = natSize(p), w = stage.clientWidth, h = stage.clientHeight - topReserve(stage);
      var fitWhole = Math.min(w / n.w, h / n.h);
      var scale = fitWhole * clamp(z, 1, 4);
      var iw = n.w * scale, ih = n.h * scale;
      return {w:iw,h:ih,x:Math.max(0,(iw-w)/2),y:Math.max(0,(ih-h)/2),min:1};
    }
    function viewScale() { return Number(st().plateZoom) || 1; } /* 1 = the complete framed page */
    function applyPalette() {
      var stage = q('mvi-stage'); if (!stage) return;
      var v = st();
      /* the palette follows the app's own theme, so light is light on the first paint */
      var night = (document.documentElement.getAttribute('data-theme') === 'dark');
      var set = night
        ? { paper:'#12263A', panel:'#16304A', ink:'#F7F2E6', navy:'#F7F2E6', gold:'#C9A063', 'gold-soft':'#8A6E42' }
        : { paper:'#FBF7EE', panel:'#F6EFE1', ink:'#1F2F40', navy:'#244B69', gold:'#B88B48', 'gold-soft':'#DCC49A' };
      Object.keys(set).forEach(function (k) { stage.style.setProperty('--mihrabi-' + k, set[k]); });
    }
    function fitImg(img, p) {
      try { applyPalette(); } catch (e) { }
      var stage = q('mvi-stage'), v = st();
      if (!stage || !img || v.mode !== 'page' || !p) return;
      /* one scale only: whatever was stored from the zoom era is dropped here */
      v.plateZoom = 1; v.zm = 1;
      /* a page change starts fitted at the top, whatever route brought us here: the zoom
         level is kept, the position does not carry over from the previous page */
      if (img.__fitPage !== p) { img.__fitPage = p; }
      if (v.plateY == null) v.plateY = -1;
      /* one owner for the page box: the stage is the screen, pageSize() turns the stage and the
         plate's own 390x844 into a scale, and zoom multiplies that scale. Size, margins and pan
         all come out of the same calculation, so the node, the ink and the hit map cannot drift. */
      var vw = Math.round((window.visualViewport && window.visualViewport.width) || window.innerWidth);
      var vh = Math.round((window.visualViewport && window.visualViewport.height) || window.innerHeight);
      try {
        /* the reader owns the screen whatever the app shell did before it: set the box inline, on the
           element itself, so a missing body class or a transformed ancestor cannot shrink it */
        var vv = window.visualViewport;
        var ox = Math.round(vv ? vv.offsetLeft : 0), oy = Math.round(vv ? vv.offsetTop : 0);
        document.body.classList.add('mp-on');
        var mviEl = q('mvi');
        if (mviEl) {
          var ms = mviEl.style;
          ms.setProperty('position', 'fixed', 'important');
          ms.setProperty('left', ox + 'px', 'important');
          ms.setProperty('top', oy + 'px', 'important');
          ms.setProperty('right', 'auto', 'important');
          ms.setProperty('bottom', 'auto', 'important');
          ms.setProperty('width', vw + 'px', 'important');
          ms.setProperty('height', vh + 'px', 'important');
          ms.setProperty('margin', '0', 'important');
          ms.setProperty('max-width', 'none', 'important');
          ms.setProperty('max-height', 'none', 'important');
          ms.setProperty('z-index', '9000', 'important');
        }
        stage.style.setProperty('width', vw + 'px', 'important');
        stage.style.setProperty('height', vh + 'px', 'important');
        /* the browser's own pinch must never fire here: the page zooms, not the app */
        try { stage.style.setProperty('touch-action', (v.mode === 'page' ? 'none' : 'pan-y'), 'important'); } catch (eTA) { }
      } catch (eV) { }
      var reserve = topReserve(stage);
      try {
        var bt = q('mvi-band-t');
        if (bt && bt.offsetHeight) reserve = bt.offsetHeight + 2;
      } catch (eBR) { }

      /* the plate's own ratio decides the height: the page fills the width at its true
         proportions and is never stretched to the screen, whatever the screen is */
      /* the page element is a div, so its own ratio cannot be read: take the plate's size
         from the per-page geometry, which carries the real plate dimensions and handles the
         two plate sets (843x1140 and 807x1205) page by page */
      var gi = (GEO && GEO[p] && GEO[p].image) || null;
      /* the page's own ratio comes from the artwork itself: the drawn page is an inline svg
         whose width/height attributes are the page's true proportions. Only if there is no
         svg do we fall back to the plate's pixel size. */
      var sv = img.querySelector ? img.querySelector('svg') : null;
      var nw = 0, nh = 0;
      if (sv) {
        nw = parseFloat(sv.getAttribute('width')) || 0;
        nh = parseFloat(sv.getAttribute('height')) || 0;
        if (!nw || !nh) {
          var vb = (sv.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
          if (vb.length === 4 && vb[2] > 0 && vb[3] > 0) { nw = vb[2]; nh = vb[3]; }
        }
      }
      if (!nw || !nh) { nw = (gi && gi[0]) || img.naturalWidth || 0; nh = (gi && gi[1]) || img.naturalHeight || 0; }
      var box;
      var bandB = 0;    /* no footer: the page may use the foot of the screen */
      if (nw && nh) {
        /* the page fills the height between the header text and the foot of the screen,
           keeping its own ratio; it is therefore wider than the screen and pans sideways */
        var availH0 = vh - reserve - bandB;
        var ink = INK && INK[String(p)];
        var bh = availH0, bw = bh * nw / nh;
        if (ink && ink[3] > ink[1] && INK_S) {
          /* one scale for the whole book, taken from the median text block, so the page he
             lands on is exactly the size of the page he left; only a page whose text would
             not fit at that scale gets its own */
          var sMed = availH0 / (INK_S * nh);
          /* the page also has to fit the screen across: a page wider than the phone cut the
             first and last word of every line, which is what he photographed on page 83 */
          var sWid = (vw - 4) / (INK_W * nw);
          if (sWid > 0 && sWid < sMed) sMed = sWid;
          var sUse = sMed;
          var sCap = (1.9 * vw) / nw;
          if (sUse > sCap) sUse = sCap;
          bw = nw * sUse; bh = nh * sUse;
        }
        /* never taller than the space between the header and the foot of the screen */
        box = { w: bw, h: bh, x: Math.max(0, (bw - vw) / 2), y: Math.max(0, (bh - availH0) / 2), min: 1 };
      } else {
        box = pageSize(stage, p, viewScale());
      }
      img.style.setProperty('width', Math.round(box.w) + 'px', 'important');
      img.style.setProperty('height', Math.round(box.h) + 'px', 'important');
      img.style.setProperty('max-width', 'none', 'important');
      img.style.setProperty('max-height', 'none', 'important');
      var freeW = vw - box.w, freeH = (vh - reserve - bandB) - box.h;
      /* the page is a centred flex item, so a margin counts twice: half of it lands on each
         side. The pan is written as the margin that produces the wanted left edge. */
      var ink2 = INK && INK[String(p)];
      var inkCx = ink2 ? (ink2[0] + ink2[2]) / 2 : 0.5;
      var baseLeft = ink2 ? (vw / 2 - inkCx * box.w) : ((vw - box.w) / 2);
      var staticLeft = (vw - box.w) / 2;
      img.style.marginLeft = Math.round(2 * (baseLeft - staticLeft) + (vw - box.w) * clamp(v.plateX || 0, -1, 1)) + 'px';
      /* the vertical position is written as `top` on the relatively positioned page: a
         margin here was being absorbed differently from the horizontal one, which left the
         zoomed page 245px higher than its own margin said */
      img.style.marginTop = '0px';
      var availH = vh - reserve - bandB;
      var cellH = (img.parentElement && img.parentElement.clientHeight) || vh;
      var py = clamp(v.plateY || 0, -1, 1);
      var wantTop = ink2 ? (reserve - ink2[1] * box.h) : (reserve + Math.max(0, (availH - box.h)) / 2 * (1 + py));
      /* the text block sits directly under the header; the page's own frame margin above the
         text is cropped, capped at 12% of the page so an ornamental plate (page 1) keeps its top */
      if (ink2) {
        var capUp = 0.12 * box.h;
        if (wantTop < reserve - capUp) wantTop = reserve - capUp;
      }
      if (wantTop > reserve) wantTop = reserve;
      /* "at the top" means the page's own top edge sits just under the header band, never
         behind it: the band is 56px tall and the page must not start underneath */
      if (!ink2 && py < -0.5) {
        var tb = q('mvi-band-t'), tbh = (tb && tb.offsetHeight) || 0;
        if (tbh && wantTop < tbh + 2) wantTop = tbh + 2;
      }
      var staticTop = (cellH - box.h) / 2;
      img.style.top = Math.round(wantTop - staticTop) + 'px';
      /* the bar follows the page as soon as the page has its final place */
      try { if (node_is_main(img)) hugBands(); } catch (eHB) { }
      img.style.transform = 'none';
      /* the page and the screen can differ by a few pixels in aspect: the band that leaves is
         painted the page's own paper, never white */
      try {
        /* he asked for the mushaf page on a white field with black text: the route is white
           whatever the app's theme is, and no night treatment is drawn behind the plate. */
        var paper = '#FFFFFF';
        stage.style.setProperty('background', paper, 'important');
        img.style.setProperty('background', paper, 'important');
      } catch (eP) { }
    }
    /* the visible height changes when a browser's bar comes or goes: fit the page again */
    try {
      var refit = function () { try { fitImg(q('mvi-img'), page()); fitImg(q('mvi-img2'), page()); } catch (e) { } };
      window.addEventListener('resize', refit);
      window.addEventListener('orientationchange', refit);
      if (window.visualViewport) { window.visualViewport.addEventListener('resize', refit); }
      /* the app's own theme control flips data-theme: the plate has to follow it in the same beat */
      try {
        new MutationObserver(function () { try { applyPalette(); refit(); } catch (eM) { } })
          .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
      } catch (eObs) { }
    } catch (e0) { }
    /* the browser's page zoom and ctrl-wheel zoom are killed on the mushaf route only */
    try {
      if (!window.__mviNoPageZoom) {
        window.__mviNoPageZoom = 1;
        ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (n) {
          document.addEventListener(n, function (e) { try { if (st().mode === 'page') e.preventDefault(); } catch (x) { } }, { passive: false });
        });
        document.addEventListener('wheel', function (e) { try { if (e.ctrlKey && st().mode === 'page') e.preventDefault(); } catch (x) { } }, { passive: false });
      }
    } catch (eG) { }
    /* drag the enlarged plate with two fingers: only plateX/plateY change */
    function panBy(dx, dy) {
      var stage = q('mvi-stage'), v = st();
      if (!stage || v.mode !== 'page') return;
      /* the pan range is the real overshoot of the drawn page, not a fitted box */
      var img0 = visiblePlate();
      var box = {
        x: img0 ? Math.max(0, (img0.offsetWidth - stage.clientWidth) / 2) : 0,
        y: img0 ? Math.max(0, (img0.offsetHeight - stage.clientHeight) / 2) : 0
      };
      if (!box.x && !box.y) return;
      if (box.x) v.plateX = clamp((v.plateX || 0) - dx / box.x, -1, 1);
      if (box.y) v.plateY = clamp((v.plateY || 0) - dy / box.y, -1, 1);
      fitImg(q('mvi-img'), page());
      fitImg(q('mvi-img2'), page());
    }
    function applyZoom() {
      setTimeout(function () { try { hugBands(); } catch (e) { } }, 0);
      var a = q('mvi-img'), b = q('mvi-img2');
      if (a) fitImg(a,+a.getAttribute('data-p'));
      if (b) fitImg(b,+b.getAttribute('data-p'));
      Object.keys(warm).forEach(function (p) { var im=warm[p].img; if (!im.isConnected) fitImg(im,+p); });
      paintZoom(); paintBands();
    }
    /* the page-size control: 100% is the complete framed page, every step grows the plate in
       place and it can always be dragged back, so no letter is ever out of reach */
    /* 100% is the complete framed page whatever the page's own minimum scale is, so a tap
       always changes something and the percentage never lies about the size on screen */
    function zoomMin() {
      var s0 = q('mvi-stage');
      return s0 ? (pageSize(s0, page(), 1).min || 1) : 1;
    }
    function zoomFactor() {
      /* zoom removed at the owner's request: the page is always drawn at its own size */
      return 1;
      var f = Number(st().zm);
      if (!(f > 0)) f = (viewScale() || zoomMin()) / zoomMin();
      return clamp(f, 1, 3);
    }
    /* the bands hug the page: the header sits directly on top of it and the bar directly
       under it, so the strip above and below is used instead of floating at the screen edges */
    function node_is_main(img) { return img && img.id === 'mvi-img'; }
    function hugBands() {
      try {
        var t = q('mvi-band-t'), b = q('mvi-band-b'), mvi = q('mvi');
        if (!t) return;
        t.style.top = '0px'; t.style.bottom = 'auto';
        if (!b) return;   /* no footer any more */
        var img = (mvi && mvi.getAttribute('data-mode') === 'page') ? (q('mvi-img') || null) : null;
        var stage = q('mvi-stage');
        if (!img || !img.offsetHeight) {
          t.style.top = '0px'; b.style.top = 'auto'; b.style.bottom = '0px';
          if (stage && stage.__dy) { stage.__dy = 0; stage.style.transform = ''; }
          return;
        }
        var tH = t.offsetHeight, bH = b.offsetHeight;
        t.style.top = '0px';
        b.style.top = 'auto'; b.style.bottom = '0px';
        if (stage && stage.__dy) { stage.__dy = 0; stage.style.transform = ''; }
        /* the reading progress line under the header */
        try {
          var pr = q('mvi-prog');
          if (pr) pr.style.width = Math.max(0, Math.min(100, (page() / 604) * 100)) + '%';
        } catch (ePR) { }
      } catch (e) { }
    }
    function paintBands() {
      var p = parseInt(st().page, 10) || page(), inf = pageInfo(p);
      var su = q('mvi-band-sura'), jz = q('mvi-band-juz');
      var P = window.MIH_PAGES, r = P && P.p && P.p[p - 1];
      var sn = (r && r[0]) || inf.s;
      if (!sn) sn = inf.s;
      if (su) su.textContent = T('سورة ', 'Surah ') + (surahName(sn) || '');
      if (jz) jz.textContent = T('الجزء ', 'Juz ') + ar(inf.j);
      var rb = q('mvi-band-rub');
      if (rb) {
        var hz = 0;
        try { hz = readHizbOf(inf.s, inf.a); } catch (eHz) { }
        rb.textContent = hz ? T('الحزب ', 'Hizb ') + ar(hz) : '';
      }
      hugBands();
    }
    window.__zv = function () { var v = st(); return JSON.stringify({ zm: v.zm, pz: v.plateZoom, px: v.plateX, py: v.plateY }); };
    function paintZoom() {
      var e = q('mvi-zv');
      if (!e) return;
      e.textContent = ar(Math.round(zoomFactor() * 100)) + '٪';
    }
    function zoomStep(f) {
      var v = st(), m = zoomMin();
      v.zm = clamp(zoomFactor() * f, 1, 3);
      zoomTo(clamp(m * v.zm, m, 3));
      v.zm = zoomFactor(); save(); paintZoom();
    }
    function zoomFitPage() {
      var v = st(), m = zoomMin();
      v.zm = 1; v.plateZoom = m; v.plateX = 0; v.plateY = 0; save(); applyZoom(); paintZoom();
    }
    function zoomTo(z, cx, cy, afx, afy) {
      /* zoom removed: pinch and the size buttons do nothing */
      return;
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
      var fx = (afx != null) ? afx : clamp((cx-ir.left)/ir.width,0,1);
      var fy = (afy != null) ? afy : clamp((cy-ir.top)/ir.height,0,1);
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
        /* the plate is inlined as SVG, so the cell must be a container, not an <img> */
        out += '<div class="mvi-blk" data-p="' + p + '"><div class="mvi-pl"><div class="mvi-pg" data-p="' + p + '" role="img" aria-label="' + esc(T('صفحة ' + p, 'Page ' + p)) + '"></div><div class="mvi-mk"></div></div>' +
          '<div class="mvi-med"><span>' + ar(p) + '</span></div></div>';
      }
      return '<div class="mvi-flow" id="mvi-flow">' + out + '</div>';
    }
    var FIO = null;
    function flowBind() {
      var stage = flowBox(), flow = q('mvi-flow');
      if (!stage || !flow) return;
      stage.classList.add('is-flow');
      if (FIO) { try { FIO.disconnect(); } catch (e) { } }
      if (window.IntersectionObserver) {
        FIO = new IntersectionObserver(function (es) {
          es.forEach(function (e) { if (e.isIntersecting) { var p = +e.target.getAttribute('data-p'); if (!e.target.__got) { e.target.__got = 1; var im = e.target.querySelector('[data-p]'); if (im) putImg(im, p); } } });
        }, { root: stage, rootMargin: '900px 0px' });
        var b = flow.querySelectorAll('.mvi-blk'); for (var i = 0; i < b.length; i++) FIO.observe(b[i]);
      } else {
        var b2 = flow.querySelectorAll('.mvi-blk'); for (var j = 0; j < b2.length; j++) { var im2 = b2[j].querySelector('[data-p]'); if (im2) putImg(im2, +b2[j].getAttribute('data-p')); }
      }
      stage.onscroll = flowScroll;
      stage.addEventListener('wheel',function () { if (st().autoRun) autoPause(); },{passive:true});
      applyFlowZoom();
      var start = flow.querySelector('.mvi-blk[data-p="' + page() + '"]');
      if (start) stage.scrollTop = start.offsetTop;
      /* the observer cannot fire for blocks that were built while the column was hidden,
         so the page being read and its neighbours are filled here directly */
      primeFlow(page());
    }
    function primeFlow(p0) {
      var flow = q('mvi-flow'); if (!flow) return;
      for (var d = -1; d <= 3; d++) {
        var bp = p0 + d; if (bp < 1 || bp > TOTAL) continue;
        var bel = flow.querySelector('.mvi-blk[data-p="' + bp + '"]'); if (!bel) continue;
        var bim = bel.querySelector('[data-p]'); if (!bim) continue;
        if (bim.getAttribute('src')) continue;
        bel.__got = 1; putImg(bim, bp);
      }
    }
    function applyFlowZoom() {
      var flow = q('mvi-flow'), stage = flowBox(), v = st();
      if (!flow || !stage) return;
      /* no zoom of any kind: the vertical view is always the width of the screen,
         a leftover zoom factor from an older build must not widen it */
      if (v.zoom && v.zoom !== 1) { v.zoom = 1; save(); }
      flow.style.width = Math.round(stage.clientWidth - 8) + 'px';
    }
    function flowSync() {
      var flow = q('mvi-flow'), stage = flowBox();
      if (!flow || !stage) return;
      var y = stage.scrollTop + Math.round(stage.clientHeight * 0.4), blk = flow.querySelectorAll('.mvi-blk');
      var best = null;
      for (var i = 0; i < blk.length; i++) { if (blk[i].offsetTop <= y) best = blk[i]; else break; }
      if (best) { var p = +best.getAttribute('data-p'); if (p !== page()) { st().page = p; S.mushafImgPage = p; save(); paintChromeOnly(); } }
      /* load a couple of pages either side of the visible one */
      for (var k = -1; k <= 1; k++) { var el = flow.querySelector('.mvi-blk[data-p="' + (page() + k) + '"]'); if (el && !el.__got) { el.__got = 1; var im = el.querySelector('[data-p]'); if (im) putImg(im, page() + k); } }
    }
    function flowScroll() {
      if (CARD) closeCard();
      if (!autoFlowFrame) flowSync();
    }
    function paintChromeOnly() {
      var p = page(), inf = pageFacts(p);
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
    /* the plate is 390x629.03 in its own space (the printed 0.62 page), whatever the older JPEG rasters were */
    var FRAMED_GEO = false;
    function natSize(p) { return FRAMED_GEO ? { w: 360, h: 780 } : (p <= 2 ? { w: 843, h: 1140 } : { w: 807, h: 1205 }); }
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
          if (layer) { var im = blk[i].querySelector('[data-p]'), p0 = +blk[i].getAttribute('data-p');
            if (positionMarkLayer(layer, im, p0, layer.parentElement, true)) dots(layer, p0, im); }
        }
        return;
      }
      /* the overlay lives INSIDE the page node, so it is scaled and panned by the same box as the
         plate itself: there is no independent position that can drift when the page zooms */
      var img = visiblePlate(), stray = q('mvi-mk');
      if (stray && (!img || stray.parentElement !== img)) stray.style.visibility = 'hidden';
      if (!img) return;
      if (turning || !img.innerHTML) { var l0 = img.querySelector('.mvi-mk'); if (l0) l0.style.visibility = 'hidden'; return; }
      var layer2 = img.querySelector('.mvi-mk');
      if (!layer2) {
        layer2 = document.createElement('div');
        layer2.className = 'mvi-mk'; layer2.id = 'mvi-mk'; layer2.setAttribute('aria-hidden', 'true');
        img.appendChild(layer2);
      }
      layer2.style.visibility = '';
      layer2.style.left = '0'; layer2.style.top = '0'; layer2.style.width = '100%'; layer2.style.height = '100%';
      dots(layer2, page(), img);
    }
    function visiblePlate() { var cell = q(curCell ? 'mvi-c1' : 'mvi-c0'); return cell && cell.querySelector('[data-p]'); }
    function plateRect(img, p, contain) {
      if (!img) return null;
      var r = img.getBoundingClientRect();
      if (!r.width || !r.height) return null;
      if (!contain) return r;
      var n = natSize(p), ratio = Math.min(r.width / n.w, r.height / n.h);
      var w = n.w * ratio, h = n.h * ratio;
      return {left: r.left + (r.width - w) / 2, top: r.top + (r.height - h) / 2, width: w, height: h};
    }
    function positionMarkLayer(layer, img, p, parent, contain) {
      var ir = plateRect(img, p, contain);
      if (!ir) return false;
      var sr = parent.getBoundingClientRect();
      var sx = parent.offsetWidth / sr.width || 1, sy = parent.offsetHeight / sr.height || 1;
      layer.style.left = ((ir.left - sr.left) * sx) + 'px'; layer.style.top = ((ir.top - sr.top) * sy) + 'px';
      layer.style.width = (ir.width * sx) + 'px'; layer.style.height = (ir.height * sy) + 'px';
      return true;
    }
    function dots(layer, p, img) {
      /* the ayah whose menu is open keeps a soft highlight behind its words */
      var selBands = function (n) {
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
      html = selBands(n) + html;
      if (layer.__h !== html) { layer.innerHTML = html; layer.__h = html; }
    }

    /* ---------------- which ayah did he touch ---------------- */
    /* the number in its rosette, or else the ayah whose words were touched */
    function resolveTap(p, ix, iy) {
      var hit = resolveRosette(p, ix, iy);
      if (hit) { hit.rosette = true; return hit; }
      var w = resolveAyah(p, ix, iy);
      if (w) w.rosette = false;
      return w;
    }
    function resolveAyah(p, ix, iy) {
      var rows = pageAyahs(p), best = null, bd = 1e9, word = null;
      for (var i=0;i<rows.length;i++) {
        var r = rows[i];
        if (r.x != null) {
          var dx=r.x-ix, dy=r.y-iy, d=dx*dx+dy*dy;
          if (d<bd) { best=r; bd=d; }
        }
        for (var k=0;k<r.bands.length;k++) {
          var b=r.bands[k];
          if (ix>=b[0] && ix<b[0]+b[2] && iy>=b[1] && iy<b[1]+b[3]) { word=r; break; }
        }
      }
      if (best && bd<=Math.pow(natSize(p).w*.019,2)) return {r:best,near:true};
      return word ? {r:word,near:false} : null;
    }
    function resolveRosette(p, ix, iy) {
      var rows=pageAyahs(p), hit=null, best=1;
      /* Use only the number's interior, never the ayah bands as input targets. */
      for (var i=0;i<rows.length;i++) {
        var r=rows[i]; if (r.x==null) continue;
        var dx=(r.x-ix)/14, dy=(r.y-iy)/17, d=dx*dx+dy*dy;
        if (d<best) { best=d; hit=r; }
      }
      return hit ? {r:hit,near:true} : null;
    }
    function hitTest(cx, cy) {
      var v = st(), p = page();
      if (v.mode === 'flow') {
        var stage = flowBox(), flow = q('mvi-flow'); if (!stage || !flow) return null;
        var blk = flow.querySelectorAll('.mvi-blk');
        for (var i = 0; i < blk.length; i++) {
          var r = blk[i].getBoundingClientRect();
          if (cy >= r.top && cy <= r.bottom) {
            var im = blk[i].querySelector('[data-p]'), pp = +blk[i].getAttribute('data-p'), nn = natSize(pp);
            var ir = plateRect(im, pp, true);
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
      /* the page is drawn whole, at its own ratio, inside this rectangle: map the finger
         across the box on each axis separately. A single scale (the old cover fit) assumed
         the page was cropped, which is why taps landed a line off once the page stopped
         being stretched to the screen. */
      var nx = (cx - ir2.left) / (ir2.width || 1) * n2.w;
      var ny = (cy - ir2.top) / (ir2.height || 1) * n2.h;
      return wrap(p, resolveTap(p, nx, ny));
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
      save(); paint(); if (CARD) paintMenu();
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
    function openCard(s, a, p) {
      if (MIH.mpSheetOpen && MIH.mpSheet) {
        var wrap = document.getElementById('mp-ayah-sheet');
        if (!wrap) {
          var d = document.createElement('div');
          d.innerHTML = MIH.mpSheet();
          wrap = d.firstElementChild;
          if (wrap) document.body.appendChild(wrap);
        }
        if (wrap) {
          var anc = tapAnchor();
          try { MIH.mpSheetOpen(s, a, anc, { x: TAPX, y: TAPY }); } catch (e) { }
          /* the tap that opened it also produces a click, and that click lands on the
             card's backdrop: swallow it or the card opens and shuts in the same gesture */
          var openedAt = Date.now();
          var guard = function (ev) {
            if (Date.now() - openedAt < 450) { ev.stopPropagation(); ev.preventDefault(); }
            else document.removeEventListener('click', guard, true);
          };
          document.addEventListener('click', guard, true);
          return;
        }
      }
      if (CARD && CARD.s === s && CARD.a === a) { closeCard(); return; }
      CARD = { s: s, a: a, p: p || page() };
      paintMenu();
    }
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
        img = blk && blk.querySelector('[data-p]');
      }
      var frame = plateRect(img, p0, flow), origin = root.getBoundingClientRect();
      var scaleX = root.offsetWidth / origin.width || 1, scaleY = root.offsetHeight / origin.height || 1;
      var mark = pageAyahs(p0).filter(function (r) { return r.s === s && r.a === a; })[0];
      if (mark && mark.x != null && frame) {
        var n0 = natSize(p0);
        anchor = {x: frame.left + frame.width * mark.x / n0.w, y: frame.top + frame.height * mark.y / n0.h};
        if (mark.bands.length) {
          mark.bands.forEach(function (b) {
            var el=document.createElement('i'); el.className='mvi-ayah-band'; el.setAttribute('aria-hidden','true');
            el.style.left=((frame.left-origin.left+frame.width*b[0]/n0.w)*scaleX)+'px';
            el.style.top=((frame.top-origin.top+frame.height*b[1]/n0.h)*scaleY)+'px';
            el.style.width=(frame.width*b[2]/n0.w*scaleX)+'px'; el.style.height=(frame.height*b[3]/n0.h*scaleY)+'px';
            root.appendChild(el);
          });
          var last=mark.bands[mark.bands.length-1];
          anchor={x:clamp(frame.left+frame.width*(last[0]+last[2]/2)/n0.w,origin.left+10,origin.right-10),y:clamp(frame.top+frame.height*(last[1]+last[3])/n0.h,origin.top+54,origin.bottom-10)};
        } else {
        var ring = document.createElement('i');
        ring.id = 'mvi-ayah-ring'; ring.setAttribute('aria-hidden', 'true');
        ring.style.left = ((anchor.x - origin.left) * scaleX) + 'px'; ring.style.top = ((anchor.y - origin.top) * scaleY) + 'px';
        root.appendChild(ring);
        }
      }

      var menu = document.createElement('div');
      menu.id = 'mvi-menu2'; menu.className = 'mvi-menu2';
      menu.innerHTML =
        row('tafsir', 'i-book', T('التفسير', 'Tafsir'), '') +
        row('maani', 'i-book', T('المعاني', 'Word meanings'), '') +
        row('trans', 'i-globe', T('الترجمة', 'Translation'), '') +
        row('listen', 'i-play', T('الاستماع للآيات', 'Listen'), '') +
        row('fav', 'i-star', fav ? T('إزالة من المفضلة', 'Remove from favourites') : T('أضف للمفضلة', 'Add to favourites'), fav ? 'on' : '') +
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
      menu.style.left = Math.round(left * scaleX) + 'px';
      menu.style.top = Math.round(top * scaleY) + 'px';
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
      var d = dw(), v = q('mvi-veil'); if (!d) return;
      var root = q('mvi');
      if (root && root.classList.contains('no-bars')) root.classList.remove('no-bars');
      d.hidden = false; d.classList.add('on');
      d.style.setProperty('display','block','important');
      d.style.setProperty('transform','none','important');
      /* the drawer sits above the header text, or the ✕ hides behind it */
      d.style.setProperty('z-index','2147482600','important');
      if (v) { v.hidden = false; v.style.setProperty('display','block','important'); v.style.setProperty('z-index','2147482500','important'); }
      panelBounds(d); d.scrollTop = 0;
      q('mvi').__dw = 1; drawDrawer();
      if (!d.__swipeBound) {
        d.__swipeBound = 1;
        var sx = null;
        d.addEventListener('touchstart', function (e) { sx = e.touches[0] ? e.touches[0].clientX : null; }, { passive: true });
        d.addEventListener('touchend', function (e) {
          if (sx == null) return;
          var t = e.changedTouches[0]; if (!t) return;
          if (t.clientX - sx > 60) closeDrawer();
          sx = null;
        }, { passive: true });
      }
      try { history.pushState({ mviDw: 1 }, ''); } catch (e) { }
    }
    function closeDrawer(fromBack) {
      var d = dw(), v = q('mvi-veil'), was = q('mvi') && q('mvi').__dw;
      if (d) {
        d.hidden = true; d.classList.remove('on');
        d.style.setProperty('display','none','important');
        d.style.setProperty('transform','translateX(100%)','important');
      }
      if (v) { v.hidden = true; v.style.setProperty('display','none','important'); }
      if (q('mvi')) q('mvi').__dw = 0;
      if (was && !fromBack) { try { if (history.state && history.state.mviDw) history.back(); } catch (e) { } }
    }
    /* the app's own brand artwork, taken from the header so the logo is never redrawn */
    function logoHTML() {
      var i = document.querySelector('img.brand-mark') || document.querySelector('.brand-mark');
      var src = i ? (i.getAttribute('src') || i.src || '') : '';
      if (src) return '<img class="mvi-lm" src="' + src + '" alt="">';
      if (document.getElementById('i-logo')) return '<svg class="mvi-lm" viewBox="0 0 48 48" aria-hidden="true"><use href="#i-logo"/></svg>';
      return '';
    }
    function drawDrawer() {
      var d = dw(); if (!d) return;
      var v = st(), p = page(), inf = pageInfo(p);
      var bmN = (S.bookmarks || []).length;
      var autoOn = !!v.auto;
      d.innerHTML =
        '<div class="mvi-dh">' +
        '<button class="mvi-dhome" data-mvi="d-home" aria-label="' + esc(T('محرابي - الرئيسية', 'MIHRABI - Home')) + '">' +
        logoHTML() + '<span class="mvi-ln">' + esc(T('محرابي', 'MIHRABI')) + '</span></button>' +
        '<button class="mvi-cx" data-mvi="dwclose" aria-label="' + esc(T('إغلاق', 'Close')) + '">\u2715</button></div>' +
        '<div class="mvi-dsec"><h4>' + esc(T('الصفحة', 'This page')) + '</h4>' +
        '<button data-mvi="aplay"><span>' + esc(T('تشغيل الصوت', 'Play audio')) + '</span><i>\u25B6</i></button>' +
        '<button data-mvi="bm"><span>' + esc(T('إشارة مرجعية', 'Bookmark')) + '</span><i>\u2691</i></button>' +
        '<button data-mvi="reciter"><span>' + esc(T('القارئ', 'Reciter')) + '</span><i>' + esc(recName()) + '</i></button>' +
        '</div>' +
        '<div class="mvi-mode">' +
        '<button data-mvi="mode" data-m="flow" class="' + (v.mode === 'flow' ? 'on' : '') + '">' + esc(T('رأسي', 'Vertical')) + '</button>' +
        '<button data-mvi="mode" data-m="page" class="' + (v.mode === 'page' ? 'on' : '') + '">' + esc(T('أفقي', 'Page')) + '</button>' +
        '<button data-mvi="mode" data-m="read" class="' + (v.mode === 'read' ? 'on' : '') + '">' + esc(T('قراءة', 'Reading')) + '</button>' +
        '</div>' +
        '<div class="mvi-dsec">' +
        '<button data-mvi="d-now"><span>' + esc(T('المصحف', 'Mushaf')) + '</span><i>' + esc(T('صفحة ', 'Page ') + ar(p)) + '</i></button>' +
        '<button data-mvi="d-auto" style="display:flex!important"><span>' + esc(T('التصفح التلقائي', 'Auto-browse')) + '</span><i>' + esc(autoOn ? T('يعمل', 'On') : T('متوقف', 'Off')) + '</i></button>' +
        '<button data-mvi="d-index"><span>' + esc(T('الفهرس', 'Index')) + '</span><i>' + esc(surahName(inf.s)) + '</i></button>' +
        '<button data-mvi="d-search"><span>' + esc(T('البحث', 'Search')) + '</span><i>\u2039</i></button>' +
        '</div>' +
        '<div class="mvi-dsec"><h4>' + esc(T('التحفيظ', 'Memorisation')) + '</h4>' +
        '<button data-mvi="d-hifz"><span>' + esc(T('سماع الصفحة آية آية', 'Listen page by page')) + '</span><i>\u2039</i></button>' +
        '</div>' +
        '<div class="mvi-dsec"><h4>' + esc(T('الخصائص', 'Features')) + '</h4>' +
        '<button data-mvi="d-tafsir"><span>' + esc(T('التفسير', 'Tafsir')) + '</span><i>‹</i></button>' +
        '<button data-mvi="d-maani"><span>' + esc(T('المعاني', 'Word meanings')) + '</span><i class="mvi-na">' + esc(T('غير متوفر', 'Not available')) + '</i></button>' +
        '<button data-mvi="d-audio"><span>' + esc(T('الصوتيات', 'Audio')) + '</span><i>' + esc(recName()) + '</i></button>' +
        '<button data-mvi="d-trans"><span>' + esc(T('الترجمة', 'Translation')) + '</span><i>' + esc(st().tr === 'pickthall' ? 'Pickthall' : 'Yusuf Ali') + '</i></button>' +
        '<button data-mvi="d-night"><span>' + esc(T('الوضع الليلي', 'Night mode')) + '</span><i>' + esc(nightOn() ? T('مفعّل', 'On') : T('مغلق', 'Off')) + '</i></button>' +
        '<button data-mvi="d-tint"><span>' + esc(T('لون مصحفك', 'Page surround')) + '</span><i>' + esc(tintName(v.tint)) + '</i></button>' +
        '</div>' +
        '<div class="mvi-dsec"><h4>' + esc(T('المفضلة', 'Favourites')) + '</h4>' +
        '<button data-mvi="d-marks"><span>' + esc(T('العلامات المرجعية', 'Bookmarks')) + '</span><i>' + esc(ar(bmN)) + '</i></button>' +
        '<button data-mvi="d-markcolor"><span>' + esc(T('تلوين العلامات المرجعية', 'Colour the bookmarks')) + '</span><i>' + esc(v.marks ? T('مفعّل', 'On') : T('مغلق', 'Off')) + '</i></button>' +
        '</div>' +
        '';
      dressRows(d);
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
      t = TINT_BG[t] ? t : 'navy';
      root.style.setProperty('background', TINT_BG[t], 'important');
      root.style.setProperty('--mv-ink', TINT_INK[t]);
      var parts = root.querySelectorAll('.mvi-top,.mvi-bars,.mvi-dw');
      for (var i = 0; i < parts.length; i++) parts[i].style.setProperty('background', TINT_CHROME[t], 'important');
    }
    function setTint(t) { st().tint = t; try { localStorage.setItem('mihrabi.mvi.tint', t); } catch (e) { } save(); paint(); }

    /* ---------------- sheets inside the reader ---------------- */
    function sheet2(title, html, cls) {
      var old = q('mvi-sheet'); if (old) old.remove();
      var w = document.createElement('div');
      w.id = 'mvi-sheet'; w.className = 'mvi-sheet' + (cls ? ' ' + cls : '');
      w.innerHTML = '<div class="mvi-sh"><b>' + esc(title) + '</b><button class="mvi-cx" data-mvi="shclose" aria-label="' + esc(T('إغلاق', 'Close')) + '">\u2715</button></div>' +
        '<div class="mvi-sb">' + html + '</div>';
      var root = q('mvi'); (root || document.body).appendChild(w);
      requestAnimationFrame(function () { w.classList.add('on'); });
      return w;
    }
    function closeSheet2() { var s = q('mvi-sheet'); if (s) s.remove(); }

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
    function sheetAudio() {
      var list = MIH.ayahReciters || [], cur = S.ayahReciter || 'ar.alafasy', html = '<div class="mvi-list">';
      list.forEach(function (r) {
        html += '<button data-mvi="recset" data-r="' + esc(r[0]) + '" class="' + (r[0] === cur ? 'on' : '') + '"><span>' + esc(r[2]) + '</span><i>' + esc(r[3] || '') + '</i></button>';
      });
      sheet2(T('الصوتيات', 'Audio'), html + '</div>');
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
        (d.state === 'running' ? '<button data-mvi="dlstop"><span>' + esc(T('إيقاف التنزيل', 'Stop')) + '</span><i>' + esc(ar(d.got) + ' / ' + ar(d.total)) + '</i></button>' : '') +
        '</div>' +
        '<div class="mvi-hint">' + esc(T('المحفوظ: ', 'Saved: ') + dlSummary() + '. ' +
          T('الصور تُخزن على جهازك، فتقرأ بدون إنترنت.', 'Pages are kept on your device and read without a connection.')) + '</div>';
      sheet2(T('تنزيل الصفحات', 'Download pages'), body);
    }
    function sheetAuto() {
      var v = st(), on = !!v.auto;
      sheet2(T('التصفح التلقائي', 'Auto-browse'),
        '<div class="mvi-list">' +
        '<button data-mvi="autotog"><span>' + esc(on ? T('إيقاف', 'Stop') : T('ابدأ', 'Start')) + '</span><i>' + (on ? '\u23F8' : '\u25B6') + '</i></button>' +
        '</div><div class="mvi-hint">' + esc(T('ينتقل بالصفحات وحدها في الوضع الرأسي. المس الشاشة لإيقافه.', 'Scrolls the vertical view on its own. Tap the screen to stop.')) + '</div>');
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

    /* ---------------- clicks ---------------- */
    function onClick(e) {
      var b = e.target.closest ? e.target.closest('[data-mvi]') : null;
      if (!b) return;
      var w = b.getAttribute('data-mvi');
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
          var mm = b.getAttribute('data-m');
          if (st().mode === 'read') { try { var tp0 = readTop(); if (tp0) st().readAt = [+tp0.getAttribute('data-s'), +tp0.getAttribute('data-a')]; } catch (e0) { } }
          st().mode = mm === 'flow' ? 'flow' : (mm === 'read' ? 'read' : 'page');
          var md = q('mvi-modes'); if (md) md.hidden = true;
          var mc = q('mvi-modechip'); if (mc) mc.setAttribute('aria-expanded', 'false');
          save(); closeCard(); setMode(); paint(); drawDrawer(); break;
        case 'modesw':
          var md2 = q('mvi-modes'); if (!md2) break;
          md2.hidden = !md2.hidden;
          if (b.setAttribute) b.setAttribute('aria-expanded', md2.hidden ? 'false' : 'true');
          break;
        case 'reciter': sheetAudio(); break;
        case 'pset': sheetAudio(); break;
        case 'aplay':
          try { if (q('mvi') && q('mvi').__dw) closeDrawer(); } catch (eDWC) { }
          var pl = MIH.ayahPlaying && MIH.ayahPlaying();
          if (pl) { MIH.pauseAyah(); setTimeout(paint, 60); } else playPage();
          break;
        case 'aprev': ayahStep(-1); break;
        case 'anext': ayahStep(1); break;
        case 'zin': zoomStep(1.15); break;
        case 'zout': zoomStep(1 / 1.15); break;
        case 'zfit': zoomFitPage(); break;
        case 'd-now': closeDrawer(); goPage(page()); break;
        case 'd-auto':
          /* the app already owns a continuous auto-browse (speed, pause, its own bar);
             the plate reader hands the request over instead of keeping a second one */
          closeDrawer(true);
          try {
            /* the app's auto-browse scrolls the flow column itself, so the reader
               must be in the vertical view for it to move */
            if (st().mode !== 'flow') { st().mode = 'flow'; closeCard(); setMode(); save(); }
            try { primeFlow(page()); } catch (ePr) { }
            if (window.MIH && MIH.abStart) {
              if (MIH.abRunning && MIH.abRunning()) MIH.abStop(); else MIH.abStart();
            }
          } catch (eA) { }
          ABOPEN = 1;
          setTimeout(abBarSync, 250); setTimeout(abBarSync, 900);
          break;
        case 'a-minus': if (window.MIH && MIH.abSetSpeed) { MIH.abSetSpeed(-5); abBarSync(); } else autoMin(-1); break;
        case 'a-plus': if (window.MIH && MIH.abSetSpeed) { MIH.abSetSpeed(5); abBarSync(); } else autoMin(1); break;
        case 'a-play':
          if (window.MIH && MIH.abToggle) { MIH.abToggle(); abBarSync(); break; }
          if (st().autoRun) { WANT.run = 0; autoToggleRun(); } else { WANT.on = 1; WANT.run = 1; autoToggleRun(); }
          WANT.bar = 1; st().autoBar = 1; wantSave(); save(); autoUI();
          if (WANT.run) autoArm();
          break;
        case 'a-close':
          WANT.on = 0; WANT.run = 0; WANT.bar = 0; wantSave();
          try { if (window.MIH && MIH.abStop) MIH.abStop(); } catch (eC) { }
          autoSet(false); autoUI();
          var bx0 = q('mvi-auto'); if (bx0) bx0.hidden = true;
          break;
        case 'a-prev': autoAdvance(-1); break;
        case 'a-next': autoAdvance(1); break;
        case 'd-index': sheetIndex(); break;
        case 'd-search': closeDrawer(); location.hash = '#/search'; break;
        case 'd-home': closeDrawer(true); location.hash = '#/home'; break;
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
        case 'autotog': autoSet(!st().auto); closeSheet2(); break;
        case 'goin':
          var inp = q('mvi-pin'); var v2 = inp ? parseInt(inp.value, 10) : 0;
          if (v2 >= 1 && v2 <= TOTAL) { goPage(v2); closeSheet2(); }
          break;
        case 'm-maani': if (CARD) { var cM = CARD; closeCard(); sheetMaani(cM.s, cM.a); } break;
        case 'm-tafsir': if (CARD) sheetTafsir(CARD.s, CARD.a); break;
        case 'm-trans': if (CARD) { var c0 = CARD; ensureTr(function () { var tr = trText(c0.s, c0.a, st().tr); MIH.sheet(T('الترجمة', 'Translation'), '<div class="mvi-trq">' + esc(ayahTextOf(c0.s, c0.a)) + '</div><div class="mvi-tren" dir="ltr">' + esc(tr || T('لا توجد ترجمة محمّلة.', 'No translation loaded.')) + '</div><div class="mvi-hint">' + esc(T('الترجمة: عبد الله يوسف علي (ت ١٩٥٣) — ملك عام', 'Abdullah Yusuf Ali (d. 1953) - public domain')) + '</div>'); }); } break;
        case 'm-listen': if (CARD) { var c1 = CARD; closeCard(); MIH.playAyah && MIH.playAyah(c1.s, c1.a); } break;
        case 'm-fav': if (CARD) toggleFav(CARD.s, CARD.a); break;
        case 'm-share': if (CARD) shareAyah(CARD.s, CARD.a); break;
      }
    }

    /* ---------------- touch: swipe, pinch, tap ---------------- */
    function dist(t) { var dx = t[0].clientX - t[1].clientX, dy = t[0].clientY - t[1].clientY; return Math.sqrt(dx * dx + dy * dy) || 1; }
    function bindTouch(stage) {
      var x0 = null, y0 = null, moved = false, pinch = 0, axis = '', interruptedFlow = false, pinchMid = null;
      stage.addEventListener('touchstart', function (e) {
        if (e.target.closest && e.target.closest('.mvi-plate-fail')) { x0 = null; return; }
        /* a tap inside the auto bar belongs to the bar, even though the column paints over it */
        var barEl = q('mvi-auto');
        if (barEl && !barEl.hidden) {
          var br0 = barEl.getBoundingClientRect(), tp0 = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]);
          if (tp0 && tp0.clientX >= br0.left && tp0.clientX <= br0.right && tp0.clientY >= br0.top && tp0.clientY <= br0.bottom) { x0 = null; return; }
        }

        if (e.target.closest && e.target.closest('#mvi-dw,#mvi-auto,#mvi-af,#mvi-sheet,#mvi-card,#mvi-veil,#mvi-toast,.mvi-dw,.mvi-auto,.mvi-af,.mvi-sheet,.mvi-card,.mvi-veil')) { x0 = null; return; }
        if (e.touches.length === 2) {
          /* zoom removed: two fingers are ignored, and the browser's own page zoom is blocked */
          x0 = null; pinchAnchor = null; pinch = 0; pinchMid = null;
          if (e.cancelable) e.preventDefault();
          return;
        }
        interruptedFlow = st().mode==='flow' && !!autoFlowFrame;
        if (interruptedFlow) autoPause();
        var t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; moved = false; axis = '';
      }, { passive: true });
      stage.addEventListener('touchmove', function (e) {
        if (e.touches.length === 2) { if (e.cancelable) e.preventDefault(); return; }
        if (e.touches.length === 2 && pinch) {
          var d = dist(e.touches), r = d / pinch;
          var mx = (e.touches[0].clientX + e.touches[1].clientX) / 2, my = (e.touches[0].clientY + e.touches[1].clientY) / 2;
          if (Math.abs(r - 1) > 0.02) {
            if (e.cancelable) e.preventDefault();
            if (!pinchAnchor) {
              var pi = visiblePlate();
              if (pi) {
                var pr0 = pi.getBoundingClientRect();
                if (pr0.width && pr0.height) {
                  pinchAnchor = { fx: clamp((mx - pr0.left) / pr0.width, 0, 1), fy: clamp((my - pr0.top) / pr0.height, 0, 1) };
                }
              }
            }
            zoomTo((st().mode === 'page' ? (viewScale() || pageSize(stage,page(),0).min) : (st().zoom || 1)) * r, mx, my,
                   pinchAnchor && pinchAnchor.fx, pinchAnchor && pinchAnchor.fy);
            pinch = d;
          } else if (pinchMid && viewScale() > (pageSize(stage,page(),0).min || 1) + 0.02) {
            /* two fingers also drag the enlarged page: transform only, no relayout */
            if (e.cancelable) e.preventDefault();
            panBy(mx - pinchMid.x, my - pinchMid.y);
          }
          pinchMid = { x: mx, y: my };
          pinchLast = { x: mx, y: my };
          return;
        }
        if (x0 != null && e.touches.length === 1) {
          var t2 = e.touches[0], dx = t2.clientX-x0, dy = t2.clientY-y0;
          /* the page is wider than the screen: a sideways drag pans it, and only an
             up-or-down drag is left for turning the page */
          var wide0 = visiblePlate() && visiblePlate().offsetWidth > stage.clientWidth + 1;
          if (st().mode === 'page' && wide0) {
            if (!axis && Math.max(Math.abs(dx), Math.abs(dy)) > 14) {
              moved = true; axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
              if (axis === 'x') closeCard();
            }
            if (axis === 'x') {
              if (e.cancelable) e.preventDefault();
              panBy(dx, dy);
              x0 = t2.clientX; y0 = t2.clientY; return;
            }
            if (e.cancelable) e.preventDefault();
            return;
          }
          if (!moved && Math.max(Math.abs(dx),Math.abs(dy)) > 9) {
            moved = true; axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; closeCard();
            if (st().mode==='page' && axis==='x') warmPlate(page() + (dx<0 ? 1 : -1));
            if (st().mode==='flow' && st().autoRun) autoPause();
          }

        }
      }, { passive: false });
      stage.addEventListener('touchend', function (e) {
        if (e.target && e.target.closest && e.target.closest('#mvi-dw,#mvi-auto,#mvi-af,#mvi-sheet,#mvi-card,#mvi-veil,#mvi-toast,.mvi-dw,.mvi-auto,.mvi-af,.mvi-sheet,.mvi-card,.mvi-veil')) { x0 = null; return; }
        /* a tap inside the auto bar belongs to the bar, even though the column paints over it */
        var barEl = q('mvi-auto');
        if (barEl && !barEl.hidden) {
          var br0 = barEl.getBoundingClientRect(), tp0 = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]);
          if (tp0 && tp0.clientX >= br0.left && tp0.clientX <= br0.right && tp0.clientY >= br0.top && tp0.clientY <= br0.bottom) { x0 = null; return; }
        }

        if (e.touches.length) return;
        if (pinch) {
          pinch = 0; pinchMid = null; x0 = null;
          try {
            if (pinchLast) zoomTo(viewScale(), pinchLast.x, pinchLast.y, pinchAnchor && pinchAnchor.fx, pinchAnchor && pinchAnchor.fy);
          } catch (ePZ) { }
          pinchLast = null; pinchAnchor = null; save(); return;
        }
        if (x0 == null) return;
        var t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
        x0 = null;
        if (moved) {
          var wide1 = visiblePlate() && visiblePlate().offsetWidth > stage.clientWidth + 1;
          if (st().mode === 'page' && wide1 && axis === 'y' && Math.abs(dy) > 45 && !turning) {
            turn(dy > 0 ? -1 : 1);
          } else if (st().mode === 'page' && !wide1 && axis === 'x' && Math.abs(dx) > 45 && !turning) {
            turn(dx * TURN_DIR > 0 ? 1 : -1);
          }
          return;
        }
        if (interruptedFlow) return;
        /* double tap does nothing: the page is a fixed size, no zoom anywhere */
        if (st().auto) { autoToggleRun(); return; }
        var h = null;
        try {
          var imgEl = q('mvi-img');
          if (window.MIH_TP && MIH_TP.on && MIH_TP.on() && imgEl && imgEl.getAttribute('data-tp') === '1') {
            h = MIH_TP.hit(imgEl, t.clientX, t.clientY);
            if (h) { h.p = page(); }
          }
        } catch (eTH) { }
        if (!h) h = hitTest(t.clientX, t.clientY);
        if (h && h.outside) { closeCard(); return; }
        if (!h) return;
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
        /* a tap that stopped auto-scroll must not also open the ayah card */
        if (window.__mihAutoStoppedAt && Date.now() - window.__mihAutoStoppedAt < 600) { window.__mihAutoStoppedAt = 0; return; }
        TAPX = t.clientX; TAPY = t.clientY;
        /* the ayah menu waits a moment: if the second tap of a double tap is coming, the
           zoom wins and the menu never flashes open */
        clearTimeout(stage.__tapOpen);
        stage.__tapOpen = setTimeout(function () { try { openCard(h.s, h.a, h.p); } catch (e0) { } }, 260);
      }, { passive: true });
      stage.addEventListener('touchcancel', function () { x0 = null; pinch = 0; save(); }, { passive: true });
    }

    /* ---------------- auto page turn ----------------
       minutes per juz / 20 pages is the pace; the turn itself is the same paper
       turn as a swipe, so nothing new can hitch. */
    var autoT = null;
    /* the plate keeps its own intent here: a re-render or a reload of the saved
       state must not silently drop a running auto-browse */
    /* one live instance only: a re-mount leaves the old instance's timers running,
       and two instances writing the same state made the bar flicker and stop */
    var MYTOKEN = {};
    try { window.__MVI_TOKEN = MYTOKEN; } catch (e) { }
    function isCurrent() { try { return window.__MVI_TOKEN === MYTOKEN; } catch (e) { return true; } }
    var WANT = (function () {
      try { var j = JSON.parse(localStorage.getItem('mihrabi.mvi.auto') || '{}');
        return { on: +j.on || 0, run: +j.run || 0, bar: +j.bar || 0, min: +j.min || 0 }; } catch (e) { }
      return { on: 0, run: 0, bar: 0, min: 0 };
    })();
    function wantSave() { try { localStorage.setItem('mihrabi.mvi.auto', JSON.stringify(WANT)); } catch (e) { } }
    function autoApply() {
      if (!isCurrent()) return;
      var v = st();
      v.auto = WANT.on ? 1 : 0; v.autoRun = WANT.run ? 1 : 0; v.autoBar = WANT.bar ? 1 : 0;
      if (WANT.min) v.autoMin = WANT.min;
    }
    function autoMinPer() { var m = st().autoMin; return (m >= 10 && m <= 50) ? m : 30; }
    function autoPerPage() { return Math.max(4, Math.round(autoMinPer() * 60 / 20)); }
    function autoUI() {
      if (WANT.on || WANT.run || WANT.bar) autoApply();
      var v = st(), on = !!v.auto, run = !!v.autoRun, barOn = !!v.autoBar;
      var bar = q('mvi-auto'), af = q('mvi-af'), tg = q('mvi-atog'), lb = q('mvi-albl');
      if (bar) bar.hidden = !barOn;
      var pb = bar && bar.querySelector('[data-mvi="a-play"]');
      if (pb) pb.textContent = run ? '\u23F8' : '\u25B6';
      if (af) af.hidden = !(on && !barOn);
      if (tg) tg.hidden = !run;
      if (lb) lb.textContent = ar(autoMinPer()) + ' ' + T('دقيقة للجزء', 'min / juz');
      /* page mode: the bar lives inside the plate's lower edge, just above the
         page medallion, so it never sits in the empty strip below the paper */
      autoPlace();
      if ((bar && !bar.hidden) || (af && !af.hidden)) autoGeoLoop();
    }
    /* the plate's own rect decides where the bar sits: flush under the paper so
       the page number and the ayat stay clear, inside the plate only when there
       is no room below. Re-measured while visible, because a plate that is still
       loading changes the box under it. */
    var autoGeo = null;
    function autoGeoLoop() {
      if (autoGeo) return;
      autoGeo = setInterval(function () {
        var bar = q('mvi-auto'), af = q('mvi-af');
        if (!isCurrent() || !q('mvi') || (!bar || bar.hidden) && (!af || af.hidden)) { clearInterval(autoGeo); autoGeo = null; return; }
        if (WANT.on || WANT.run || WANT.bar) autoApply();
        if (WANT.run && !crawlFrame) crawlStart();
        autoPlace();
      }, 400);
    }
    function autoPlace() {
      var v = st(), bar = q('mvi-auto'), af = q('mvi-af'), img = q('mvi-img');
      if (!bar || !img) return;
      if (v.mode !== 'page') {
        bar.style.top = ''; bar.style.bottom = '';
        if (af) { af.style.top = ''; af.style.bottom = ''; }
        return;
      }
      var r = img.getBoundingClientRect();
      if (!r.height) return;
      var h = bar.offsetHeight || 44;
      var bars = q('mvi-bars'), root0 = q('mvi');
      var bt = (bars && bars.offsetHeight) ? bars.getBoundingClientRect().top : (root0 ? root0.getBoundingClientRect().bottom - 8 : 1e9);
      var top = (bt - r.bottom >= h + 6) ? r.bottom + 2 : r.bottom - h - 4;
      bar.style.bottom = 'auto';
      bar.style.top = Math.round(top) + 'px';
      /* measure what actually landed and take out any residual offset once */
      var root = q('mvi'), got = bar.getBoundingClientRect().top - (root ? root.getBoundingClientRect().top : 0);
      if (Math.abs(got - top) > 1) bar.style.top = Math.round(top - (got - top)) + 'px';
      if (af) { af.style.bottom = 'auto'; af.style.top = Math.round(r.bottom - 24 - 46) + 'px'; }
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
      if (!st().auto || !st().autoRun) { autoProg(); crawlStop(); return; }
      var delay = autoPerPage() * 1000;
      var dbg = window.__MIH_AUTO = window.__MIH_AUTO || { ticks: 0 };
      dbg.delay = delay; dbg.armedAt = Date.now(); dbg.ticks = dbg.ticks || 0;
      autoNextAt = Date.now() + delay;
      autoProg();
      autoTick = setInterval(autoCheck, 1000);
      if (st().mode === 'flow') crawlStart(); else crawlStop();
    }
    function autoCheck() {
      if (!isCurrent() || !st().auto || !st().autoRun || !q('mvi')) { autoStopTimer(); return; }
      var now = Date.now();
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
      if (!v.auto || !v.autoRun) { el.hidden = true; i.style.width = '0%'; return; }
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
    /* continuous vertical crawl: the flow view moves at a steady pace, and the
       bar's - / + changes the pace while it runs */
    var crawlFrame = null, crawlLast = 0, crawlPx = 0;
    function crawlStop() { if (crawlFrame) { cancelAnimationFrame(crawlFrame); crawlFrame = null; } crawlLast = 0; }
    function crawlSpeed() {
      var stage = flowBox(); if (!stage) return 0;
      return (stage.clientHeight * 0.92) / autoPerPage();
    }
    function crawlStart() {
      crawlStop();
      var stage = flowBox(); if (!stage) return;
      /* start from the page being read, never from wherever the column was left */
      var flow = q('mvi-flow'), blk = flow && flow.querySelector('.mvi-blk[data-p="' + page() + '"]');
      if (blk) {
        var want = Math.min(blk.offsetTop, Math.max(0, stage.scrollHeight - stage.clientHeight));
        if (stage.scrollTop > want + 4) stage.scrollTop = want;
      }
      crawlPx = crawlSpeed();
      function step(ts) {
        if (!isCurrent() || !WANT.on || !WANT.run || !stage.isConnected) { crawlFrame = null; return; }
        if (!crawlLast) crawlLast = ts;
        var dt = Math.min(0.25, (ts - crawlLast) / 1000); crawlLast = ts;
        var max = stage.scrollHeight - stage.clientHeight;
        if (stage.scrollTop >= max - 0.5) { crawlFrame = null; autoPause(); toast(T('وصلت آخر المصحف', 'End of the mushaf')); return; }
        stage.scrollTop = Math.min(max, stage.scrollTop + crawlPx * dt);
        crawlFrame = requestAnimationFrame(step);
      }
      crawlFrame = requestAnimationFrame(step);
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
    function autoPause() { WANT.run = 0; st().autoRun=0; autoStopTimer(); crawlStop(); keepAwake(false); stopFlowAuto(); save(); autoUI(); autoProg(); }
    function autoPlay() { WANT.on = 1; WANT.run = 1; var v = st(); v.auto = 1; v.autoRun = 1; v.autoBar = 0; save(); closeCard(); keepAwake(true); autoArm(); autoUI(); }
    function autoToggleRun() { if (st().autoRun) autoPause(); else autoPlay(); }
    /* the plate's small bar is the app auto-browse's control surface: speed, pause, stop */
    var ABT = null, ABOPEN = 0;
    function abRun() { try { return !!(window.MIH && MIH.abRunning && MIH.abRunning()); } catch (e) { return false; } }
    /* the bar lives inside the page, not the drawer, so its taps are taken at the
       document in the capture phase: the reader's own page handlers never see them */
    try {
      if (!window.__MVI_BAR_BOUND) {
        window.__MVI_BAR_BOUND = 1;
        document.addEventListener('click', function (e) {
          var b = e.target && e.target.closest ? e.target.closest('#mvi-auto [data-mvi]') : null;
          if (!b) return;
          var k = b.getAttribute('data-mvi');
          try {
            if (k === 'a-plus' && window.MIH && MIH.abSetSpeed) MIH.abSetSpeed(5);
            else if (k === 'a-minus' && window.MIH && MIH.abSetSpeed) MIH.abSetSpeed(-5);
            else if (k === 'a-play' && window.MIH && MIH.abToggle) MIH.abToggle();
            else if (k === 'a-close') { ABOPEN = 0; if (window.MIH && MIH.abStop) MIH.abStop(); }
          } catch (x) { }
          try { abBarSync(); } catch (x2) { }
          e.stopPropagation(); e.preventDefault();
        }, true);
      }
    } catch (eB) { }
    function abBarSync() {
      var bar = q('mvi-auto'); if (!bar) return;
      var run = abRun();
      if (run && st().mode !== 'flow') {
        st().mode = 'flow';
        var rt = q('mvi'); if (rt) rt.setAttribute('data-mode', 'flow');
        try { ensureFlow(); } catch (e0) { }
      }
      bar.hidden = !(run || ABOPEN);
      /* the flow column is painted later in the DOM, so the bar must be lifted above it
         or the page swallows its taps */
      try {
        /* it lives outside #mvi, so it carries its own look */
        ['display:flex', 'gap:6px', 'align-items:center', 'justify-content:center',
         'padding:6px 10px', 'border-radius:999px', 'background:#122234', 'color:#F3E4C6',
         'box-shadow:0 6px 18px rgba(0,0,0,.28)', 'left:9px', 'right:9px', 'width:auto',
         'min-height:42px', 'box-sizing:border-box'].forEach(function (d) {
          var i = d.indexOf(':');
          bar.style.setProperty(d.slice(0, i), d.slice(i + 1), 'important');
        });
        bar.style.setProperty('z-index', '2147482400', 'important');
        bar.style.setProperty('position', 'fixed', 'important');
        /* outside the reader entirely: the page column paints over anything inside it,
           and the app's own page-tap handler would otherwise pause the run */
        if (bar.parentElement !== document.body) document.body.appendChild(bar);
      } catch (eZ) { }
      var lb = q('mvi-albl');
      if (lb && window.MIH && MIH.abMinutes) lb.textContent = ar(MIH.abMinutes()) + ' ' + T('دقيقة للجزء', 'min / juz');
      var pb = bar.querySelector('[data-mvi="a-play"]');
      if (pb) {
        pb.innerHTML = run ? ICO.pause : ICO.play;
        pb.classList.toggle('is-on', run);
        pb.setAttribute('data-state', run ? 'playing' : 'paused');
        pb.setAttribute('aria-label', run ? T('إيقاف مؤقت', 'Pause') : T('تشغيل', 'Play'));
      }
      bar.setAttribute('data-state', run ? 'playing' : 'paused');
      if (run) { try { autoPlace(); } catch (e1) { } if (!ABT) ABT = setInterval(abBarSync, 500); }
      else if (ABT) { clearInterval(ABT); ABT = null; }
    }
    function autoSet(on) {
      var v = st();
      if (on) { WANT.on = 1; WANT.run = 1; } else { WANT.on = 0; WANT.run = 0; WANT.bar = 0; }
      v.auto = !!on;
      v.autoRun = on ? 1 : 0;
      keepAwake(!!on);
      autoStopTimer();
      stopFlowAuto();
      v.autoBar = on ? 1 : 0;
      if (!on) crawlStop();
      wantSave();
      if (!on && autoT) { clearTimeout(autoT); autoT = null; }
      save();
      if (on) { closeCard(); autoArm(); } else { closeCard(); }
      paint(); drawDrawer(); autoUI(); setTimeout(autoUI, 300);
    }
    function autoMin(d) {
      var v = st(); v.autoMin = Math.min(50, Math.max(10, autoMinPer() + d)); WANT.min = v.autoMin; wantSave(); save();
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
      if (!root.__mviRz) { root.__mviRz = 1; window.addEventListener('resize', function () { try { applyZoom(); paintMarks(); autoUI(); } catch (e) { } }); }
      if (stage) bindTouch(stage);
      paint();
      if (st().auto && st().autoRun) autoArm();
      loadAyat(function () { paintMarks(); });
      loadGeometry();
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
      if (root) { if (!root.__mvi) mount(); } else if (mounted) { mounted = 0; if (autoT) { clearTimeout(autoT); autoT = null; } if (autoGeo) { clearInterval(autoGeo); autoGeo = null; } }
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
      dbg: function (x, y) { var im = visiblePlate(); var p = page(); var rows = pageAyahs(p);
        var r = im ? im.getBoundingClientRect() : null; var n = natSize(p);
        var sc = r ? Math.max(r.width / n.w, r.height / n.h) : 1;
        var dw = n.w * sc, dh = n.h * sc;
        var ox = r ? r.left + (r.width - dw) / 2 : 0, oy = r ? r.top + (r.height - dh) / 2 : 0;
        return { turning: !!turning, vis: im ? im.getAttribute('data-p') : null, z: viewScale(), framed: FRAMED_GEO,
          nat: [n.w, n.h], rows: rows.length, geoImg: GEO && GEO[p] ? GEO[p].image : null,
          sc: Math.round(sc * 1000) / 1000, ox: Math.round(ox), oy: Math.round(oy),
          ix: x != null ? Math.round((x - ox) / sc) : null, iy: y != null ? Math.round((y - oy) / sc) : null }; },
      zoom: function (z, x, y) { zoomTo(z, x, y); return st().mode === 'page' ? viewScale() : st().zoom; }
    };
    try {
      if (location.hash.indexOf('#/mushaf-img') === 0 && MIH.render) setTimeout(function () { try { MIH.render(); } catch (e) { } }, 60);
    } catch (e0) { }
  }
  boot(0);
})();
