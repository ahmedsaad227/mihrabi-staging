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
    /* the installed app carries all 604 plates inside itself. There the page is served from
       /bundled/assets/www/, so the plates sit right next to it and nothing is fetched. */
    var BUNDLED = /\/bundled\/assets\/www\//.test(location.pathname);
    var BASE = BUNDLED ? 'mushaf-plates/' : 'https://ahmedsaad227.github.io/mihrabi-mushaf-pages/';
    try { window.MIH_PAGE_BASE = BASE; window.MIH_PAGES_BUNDLED = BUNDLED; } catch (eB) { }
    var TOTAL = 604, IMG_CACHE = 'mihrabi-mushaf-img';
    var MEM = {}, MEMQ = [];
    var AY = null, AYASK = false, G2S = null;
    var S = MIH.state || (MIH.state = {});
    var esc = MIH.esc || function (x) { return String(x == null ? '' : x); };

    function pad(n) { return ('000' + n).slice(-3); }
    /* the bundled set can be the same plates as WebP: the packer says which one it put in */
    var EXT = (window.MIH_PLATE_EXT || 'jpg');
    function src(n) { return BASE + 'p/' + pad(n) + '.' + EXT; }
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
      if (tintSaved) v.tint = tintSaved; else if (!v.tint) v.tint = 'none';
      if (typeof v.marks !== 'boolean') v.marks = true;
      if (!v.tr) v.tr = 'yusufali';
      return v;
    }
    function page() { var p = parseInt(st().page, 10) || 1; return p >= 1 && p <= TOTAL ? p : 1; }
    function setPage(p) { p = Math.max(1, Math.min(TOTAL, p)); st().page = p; S.mushafImgPage = p; save(); }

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
      /* inside the app the page is served from the package (file://), where fetch() of a local
         file is refused; the packaged build carries the same map as a script instead. */
      var _p = (window.MIH_AYAT_JSON && window.MIH_AYAT_JSON.pages)
        ? Promise.resolve(window.MIH_AYAT_JSON)
        : fetch(BASE + 'ayat.json').then(function (r) { return r.json(); });
      _p.then(function (j) {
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
    function loadGeometry(attempt) {
      if (GEO || geometryLoading) return;
      geometryLoading = true;
      var n = attempt || 0;
      /* the map of where the ayahs sit is carried inside the app, so it is read from the app's
         own copy first; the web build retries with a cache-busting query instead of trusting
         one fetch. A plate with no ayah map under it is not a state to mount silently. */
      var url = 'data/framed-ayahs-v1.json' + (n ? '?r=' + Date.now() : '');
      var _g = (window.MIH_GEO_A1 && window.MIH_GEO_A1.pages)
        ? Promise.resolve(window.MIH_GEO_A1)
        : fetch(url, n ? { cache: 'reload' } : undefined).then(function (r) { if (!r.ok) throw new Error('Geometry unavailable'); return r.json(); });
      _g.then(function (j) {
        if (!j || !j.pages || Object.keys(j.pages).length !== TOTAL) throw new Error('Geometry incomplete');
        GEO = j.pages;
        Object.keys(GEO).forEach(function (p) { GEO[p].rows.forEach(function (r) { GEP[r[0] + ':' + r[1]] = +p; }); });
        if (q('mvi')) paint();
        /* the two opening pages are so heavily ornamented that the base dataset could not
           register bands there. Their bands are registered separately and merged in. */
        return ((window.MIH_GEO_P12 && window.MIH_GEO_P12.pages)
          ? Promise.resolve(window.MIH_GEO_P12)
          : fetch('data/framed-ayahs-p12.json').then(function (r) { return r.ok ? r.json() : null; })).then(function (sup) {
          if (!sup || !sup.pages) return;
          Object.keys(sup.pages).forEach(function (p) {
            var row = sup.pages[p];
            if (!GEO[p] || !row || !row.rows || !row.image) return;
            GEO[p] = row;
            delete GROWS[p];
          });
          if (q('mvi')) paint();
        }).catch(function () { });
      }).catch(function () {
        if (n < 2) { geometryLoading = false; setTimeout(function () { loadGeometry(n + 1); }, 700 * (n + 1)); return; }
        /* loud in staging: he must not be handed a plate that cannot resolve a tap */
        try { MIH.errorNote && MIH.errorNote('ayah map missing: data/framed-ayahs-v1.json could not be read', 'loadGeometry'); } catch (eN) { }
        try { console.error('[mih] ayah geometry missing after 3 tries'); } catch (eC) { }
      }).then(function () { geometryLoading = false; });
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
      MEM[p] = u;
      /* his rule: the plate in front and the one either side, never the 604. Anything else
         is released here rather than left decoded in the tab. */
      var cur = page();
      Object.keys(MEM).forEach(function (k) {
        var kp = +k;
        if (kp === p) return;
        if (Math.abs(kp - cur) <= 1 || Math.abs(kp - p) <= 1) return;
        var u2 = MEM[k];
        if (u2 && u2.indexOf('blob:') === 0) { try { URL.revokeObjectURL(u2); } catch (e) { } }
        delete MEM[k];
      });
      MEMQ = Object.keys(MEM).map(Number);
      if (window.__MIH_MEMLOG) { try { window.__MIH_MEMLOG.push({ page: p, held: Object.keys(MEM).length }); } catch (e) { } }
    }
    /* a reading of what the tab actually holds, so the preload claim can be measured */
    MIH.plateMemory = function () {
      var m = (window.performance && performance.memory) ? performance.memory : null;
      var wm = (typeof warm === 'object' && warm) ? Object.keys(warm).map(Number).sort(function (a, b) { return a - b; }) : [];
      return { held: Object.keys(MEM).length, pages: Object.keys(MEM).map(Number).sort(function (a, b) { return a - b; }),
               warm: wm.length, warmPages: wm,
               heapMB: m ? Math.round(m.usedJSHeapSize / 1048576) : null };
    };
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
      var key = el.__plateKey = (el.__plateKey || 0) + 1, tries = 0;
      var note = el.parentElement && el.parentElement.querySelector('.mvi-plate-fail');
      if (note) note.remove();
      function valid() { return el.__plateKey === key && el.getAttribute('data-p') === String(p); }
      var timer;
      function failed() {
        clearTimeout(timer);
        if (!valid() || !el.isConnected || el.naturalWidth) return;
        if (tries++ === 0) { el.src = src(p) + '?retry=' + Date.now(); timer = setTimeout(failed, 10000); }
        else showPlateFailure(el, p);
      }
      el.onerror = failed;
      el.onload = function () {
        clearTimeout(timer); if (!valid()) return;
        var n = el.parentElement.querySelector('.mvi-plate-fail'); if (n) n.remove();
        /* the plate is only now paintable: until this fires the block shows the page placeholder,
           never a blank white sheet */
        try { var pl = el.closest && el.closest('.mvi-pl'); if (pl) pl.removeAttribute('data-loading'); } catch (eL) { }
        paintMarks();
      };
      timer = setTimeout(failed, 10000);
      try { var pl0 = el.closest && el.closest('.mvi-pl'); if (pl0 && !el.complete) pl0.setAttribute('data-loading', '1'); } catch (eL0) { }
      el.src = url;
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
        '<div class="mvi-top">' +
        '<button class="mvi-ico" data-mvi="menu" aria-label="' + esc(T('قائمة المصحف', 'Mushaf menu')) + '">\u2630</button>' +
        '<div class="mvi-ttl"><b id="mvi-sura"></b><span id="mvi-sub"></span></div>' +
        '<button class="mvi-ico" data-mvi="bm" id="mvi-bm" aria-label="' + esc(T('علامة على هذه الصفحة', 'Bookmark this page')) + '">\u2606</button>' +
        '</div>' +
        '<div class="mvi-stage" id="mvi-stage"></div>' +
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
        '<button class="a-b" data-mvi="a-prev" aria-label="' + esc(T('الصفحة السابقة', 'Previous page')) + '">\u23EE</button>' +
        '<button class="a-c" data-mvi="a-minus" aria-label="' + esc(T('أقل', 'Fewer')) + '">\u2212</button>' +
        '<span class="a-lbl" id="mvi-albl"></span>' +
        '<button class="a-c" data-mvi="a-plus" aria-label="' + esc(T('أكثر', 'More')) + '">+</button>' +
        '<button class="a-b" data-mvi="a-next" aria-label="' + esc(T('الصفحة التالية', 'Next page')) + '">\u23ED</button>' +
        '<button class="a-p" data-mvi="a-play" aria-label="' + esc(T('تشغيل', 'Play')) + '">\u25B6</button>' +
        '<button class="a-x" data-mvi="a-close" aria-label="' + esc(T('إغلاق', 'Close')) + '">\u2715</button>' +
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
    function toast(msg) {
      var t = q('mvi-toast'); if (!t) return;
      t.textContent = msg; t.hidden = false; t.classList.add('on');
      clearTimeout(t.__t); t.__t = setTimeout(function () { t.classList.remove('on'); t.hidden = true; }, 1900);
    }
    function paint() {
      if (q('mvi')) setTimeout(autoUI, 0);
      var root = q('mvi'); if (!root) return;
      var p = page(), inf = pageFacts(p), v = st();
      root.setAttribute('data-mode', v.mode);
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
      if (v.mode === 'flow') flowSync();
      paintMarks();
      if (root.__dw) drawDrawer();
      gotoLastAyah();
    }
    /* «كمل قراءة» carries a page and the ayah he stopped at. The page opens as always;
       the ayah is marked on it, and in the vertical view its line is brought into sight
       instead of the top of the page. One shot: the request is cleared as it is served. */
    function gotoLastAyah() {
      var g = S.mvi && S.mvi.ayah;
      if (!g || !MIH.pageForAyah) return;
      if (page() !== (MIH.pageForAyah(g.s, g.a) || 0)) return;
      var root = q('mvi'); if (!root) return;
      var flow = st().mode === 'flow';
      var blk = flow ? root.querySelector('.mvi-blk[data-p="' + page() + '"]') : null;
      var img = flow ? (blk && blk.querySelector('img')) : visiblePlate();
      var frame = plateRect(img, page(), flow);
      var mark = pageAyahs(page()).filter(function (r) { return r.s === g.s && r.a === g.a; })[0];
      if (!frame || !mark || !mark.bands || !mark.bands.length) return;   /* plate not drawn yet: keep the request for the next paint */
      S.mvi.ayah = null; save();
      var n0 = natSize(page());
      if (flow) {
        var stage = flowBox(), band = mark.bands[0];
        if (!stage || !blk) return;
        var yInImg = frame.top + frame.height * (band[1] + band[3] / 2) / n0.h;
        stage.scrollTop = Math.max(0, stage.scrollTop + (yInImg - blk.getBoundingClientRect().top) - Math.round(stage.clientHeight * 0.22));
        flowSync();
        return;
      }
      /* page view: the whole page is on screen, so the page itself is the answer.
         nothing is drawn over the printed page. */
    }
    function recName() {
      var id = (S && S.ayahReciter) || 'ar.alafasy', list = MIH.ayahReciters || [];
      for (var i = 0; i < list.length; i++) if (list[i][0] === id) return (MIH.isAr && !MIH.isAr()) ? (list[i][3] || list[i][2]) : list[i][2];
      return T('مشاري العفاسي', 'al-Afasy');
    }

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
    function setMode() {
      /* the two auto modes never run together: leaving the view ends the timed turn */
      if (st().autoRun) autoPause();
      stopFlowAuto(); cancelPageTurn();
      var v = st(), root = q('mvi');
      if (root) root.setAttribute('data-mode', v.mode);
      if (v.mode === 'flow') {
        ensureFlow();
        var f = flowBox();
        if (f) { var el = f.querySelector('.mvi-blk[data-p="' + page() + '"]'); if (el) f.scrollTop = el.offsetTop; }
      } else {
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
      applyFlowZoom();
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
          img.onerror = function () { leave(false); };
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
      var fitHeight = h / n.h;
      /* his words (21 Dec 07:25): أفقي looks exactly like رأسي — the page fills to its text
         column, the ornamental sides are out and a thin line closes each edge. Same fraction
         as the vertical fill, so the two views sit at the same width. */
      var fitWhole = Math.min(w / (n.w * 0.815), fitHeight);
      var scale = clamp(z, fitHeight ? fitWhole / fitHeight : 1, 3) * fitHeight;
      var iw = n.w * scale, ih = n.h * scale;
      return {w:iw,h:ih,x:Math.max(0,(iw-w)/2),y:Math.max(0,(ih-h)/2),min:fitHeight ? fitWhole / fitHeight : 1};
    }
    function viewScale() { return Number(st().plateZoom) || 0; } /* default to the complete framed page */
    function fitImg(img, p) {
      var stage = q('mvi-stage'), v = st();
      if (!stage || !img || v.mode !== 'page' || !p) return;
      var box = pageSize(stage,p,viewScale());
      img.style.width = box.w + 'px'; img.style.height = box.h + 'px';
      img.style.transform = 'translate3d(' + (-box.x * clamp(v.plateX || 0,-1,1)) + 'px,' + (-box.y * clamp(v.plateY || 0,-1,1)) + 'px,0)';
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
      if (v.mode === 'flow') { zoomFlowTo(z, cx, cy); return; }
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
        out += '<div class="mvi-blk" data-p="' + p + '"><div class="mvi-pl" data-n="' + ar(p) + '" data-loading="1"><img data-p="' + p + '" alt="' + esc(T('صفحة ' + p, 'Page ' + p)) + '"><div class="mvi-mk"></div></div>' +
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
          es.forEach(function (e) { if (e.isIntersecting) { var p = +e.target.getAttribute('data-p'); if (!e.target.__got) { e.target.__got = 1; var im = e.target.querySelector('img'); if (im) putImg(im, p); } } });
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
    /* ---------------- zoom on the printed plate ----------------
       His rule (20 Dec): the page itself never changes - same type, same line breaks, same
       frame, same page number. Two fingers scale the plate as an image, one finger moves
       inside it, double tap puts it back to the whole page. Only the plate scales; the
       header, the footer and the page column stay where they are.
       at fit: one block per screen, the whole page inside it (unchanged since 0.163)
       zoomed: every block is exactly the scaled plate, the column is as wide as the plate,
               and both axes scroll, so no part of the page is out of reach */
    var ZMAX = 2.5, PLATE_W = 807, PLATE_H = 1205, PLATE_GAP = 10;
    function flowZoomNow() { return clamp(Number(st().zoom) || 1, 1, ZMAX); }
    /* his rule (21 Dec 07:01): a zoom set on one page is never applied to a page he did not
       set it on. The page that owns the zoom is recorded when he zooms; any other page is fitted. */
    function zoomForPage() {
      var v = st();
      if (v.zoom > 1.001 && Number(v.zoomPage || 0) !== page()) { v.zoom = 1; save(); }
    }
    /* the app is drawn inside a scaled root, so a finger's visual pixel is not a CSS pixel:
       a scroll value must be divided by this before it is written */
    function visScale(el) {
      if (!el) return 1;
      var r = el.getBoundingClientRect();
      return (el.clientWidth && r.width) ? (r.width / el.clientWidth) || 1 : 1;
    }
    function flowPlateImg() {
      var flow = q('mvi-flow'); if (!flow) return null;
      var blk = flow.querySelector('.mvi-blk[data-p="' + page() + '"]');
      return blk ? blk.querySelector('img') : null;
    }
    /* the box the picture is actually painted in, not the element: at fit the element is
       taller than the plate, so the letterbox must not be counted as page */
    function paintRect(img) {
      var r = img.getBoundingClientRect();
      var nw = img.naturalWidth || PLATE_W, nh = img.naturalHeight || PLATE_H;
      var s = Math.min(r.width / nw, r.height / nh);
      if (!s || !isFinite(s)) return { left: r.left, top: r.top, width: r.width, height: r.height };
      var w = nw * s, h = nh * s;
      return { left: r.left + (r.width - w) / 2, top: r.top + (r.height - h) / 2, width: w, height: h };
    }
    function applyFlowZoom() {
      var flow = q('mvi-flow'), stage = flowBox(), v = st();
      if (!flow || !stage) return;
      /* the fit must measure the box that actually scrolls. stage is the flow element, whose
         width this function sets itself: measuring it fed its own last value back in and left
         the plate wider than the screen (the frame cut on both sides, his 07:01 report). */
      var box = (stage.closest && stage.closest('.mvi-flowwrap')) || stage;
      zoomForPage();
      var sw = Math.round(box.clientWidth), sh = Math.round(box.clientHeight);
      if (!sw || !sh) return;
      var z = flowZoomNow();
      /* his words (21 Dec 07:09): in the vertical view the text column fills the width and the
         ornamental border is trimmed at the two outer edges, with nothing cut vertically. The
         frame's inner rule sits 7.1% in from each edge of the plate (measured on the plates:
         x 60 and 752 of 807), so filling to those rules eats the border and the blank margin
         outside it and leaves every glyph about 24 plate px inside the screen edge. The height
         cap keeps the page whole: if filling the width would run past the screen, the page fits
         by height instead. */
      var INNER = 0.815;
      var fit = Math.min(sw / (PLATE_W * INNER), sh / PLATE_H);
      if (z <= 1.001) {
        /* his rule (20 Dec, 22:17): in the vertical view the pages sit close together - the block
           is exactly the height the plate draws at, plus one small white gap so two pages can be
           told apart. The whole page stays visible; nothing is cropped. */
        stage.classList.remove('is-z');
        flow.style.width = sw + 'px';
        var pwFit = Math.round(PLATE_W * fit), phFit = Math.round(PLATE_H * fit);
        try {
          flow.style.setProperty('--mvi-blk-h', (phFit + PLATE_GAP) + 'px');
          flow.style.setProperty('--mvi-pl-h', phFit + 'px');
          flow.style.setProperty('--mvi-pl-w', pwFit + 'px');
        } catch (eH) { }
        return;
      }
      var pw = Math.round(PLATE_W * fit * z), ph = Math.round(PLATE_H * fit * z);
      flow.style.width = pw + 'px';
      try { flow.style.setProperty('--mvi-blk-h', ph + 'px'); flow.style.setProperty('--mvi-pl-w', pw + 'px'); } catch (eZ) { }
      stage.classList.add('is-z');
    }
    /* change the zoom and keep the point under the fingers where it is */
    function zoomFlowTo(z, cx, cy) {
      var stage = flowBox(), v = st();
      if (!stage) return;
      var sr = stage.getBoundingClientRect();
      if (cx == null) cx = sr.left + sr.width / 2;
      if (cy == null) cy = sr.top + sr.height / 2;
      var img = flowPlateImg(), fx = 0.5, fy = 0.5;
      if (img) {
        var r = paintRect(img);
        if (r.width) fx = clamp((cx - r.left) / r.width, 0, 1);
        if (r.height) fy = clamp((cy - r.top) / r.height, 0, 1);
      }
      var z2 = clamp(z, 1, ZMAX);
      if (Math.abs(z2 - flowZoomNow()) < 0.001) return;
      v.zoom = z2;
      v.zoomPage = page();
      if (z2 > 1.001) v.zoomLast = z2;
      save(); applyFlowZoom();
      var img2 = flowPlateImg();
      if (img2) {
        var r2 = paintRect(img2), k = visScale(stage);
        stage.scrollTop += ((r2.top + fy * r2.height) - cy) / k;
        stage.scrollLeft += ((r2.left + fx * r2.width) - cx) / k;
      }
      paintMarks();
    }
    /* double tap: back to the whole page, on the page he was reading */
    function flowFit() {
      var stage = flowBox(), flow = q('mvi-flow'), v = st();
      if (!stage || !flow) return;
      var blk = flow.querySelector('.mvi-blk[data-p="' + page() + '"]');
      v.zoom = 1; save(); applyFlowZoom();
      if (blk) stage.scrollTop = blk.offsetTop;
      stage.scrollLeft = 0;
      paintMarks();
    }
    function flowSync() {
      var flow = q('mvi-flow'), stage = flowBox();
      if (!flow || !stage) return;
      var y = stage.scrollTop + Math.round(stage.clientHeight * 0.4), blk = flow.querySelectorAll('.mvi-blk');
      var best = null;
      for (var i = 0; i < blk.length; i++) { if (blk[i].offsetTop <= y) best = blk[i]; else break; }
      if (best) { var p = +best.getAttribute('data-p'); if (p !== page()) { st().page = p; S.mushafImgPage = p; save(); paintChromeOnly();
        /* he scrolled off the page he had zoomed: that page comes fitted, not cropped */
        if (st().zoom > 1.001) { st().zoom = 1; save(); applyFlowZoom(); }
      } }
      /* load a couple of pages either side of the visible one */
      for (var k = -1; k <= 1; k++) { var el = flow.querySelector('.mvi-blk[data-p="' + (page() + k) + '"]'); if (el && !el.__got) { el.__got = 1; var im = el.querySelector('img'); if (im) putImg(im, page() + k); } }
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
    function natSize(p) { return p <= 2 ? { w: 843, h: 1140 } : { w: 807, h: 1205 }; }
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
            if (positionMarkLayer(layer, im, p0, layer.parentElement, true)) dots(layer, p0, im); }
        }
        return;
      }
      var layer2 = q('mvi-mk'), stage2 = q('mvi-fit'), img = visiblePlate();
      if (!layer2 || !stage2 || !img) return;
      if (turning || !img.naturalWidth) { layer2.style.visibility = 'hidden'; return; }
      layer2.style.visibility = '';
      if (positionMarkLayer(layer2, img, page(), stage2, false)) dots(layer2, page(), img);
    }
    function visiblePlate() { var cell = q(curCell ? 'mvi-c1' : 'mvi-c0'); return cell && cell.querySelector('img'); }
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
            var im = blk[i].querySelector('img'), pp = +blk[i].getAttribute('data-p'), nn = natSize(pp);
            var ir = plateRect(im, pp, false);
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
      else { bm.push({ s: s, a: a, at: Date.now() }); toast(T('تم حفظ الآية', 'Ayah saved')); }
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
        img = blk && blk.querySelector('img');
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
      d.hidden = false; d.classList.add('on'); if (v) v.hidden = false;
      panelBounds(d); d.scrollTop = 0;
      q('mvi').__dw = 1; drawDrawer();
      try { history.pushState({ mviDw: 1 }, ''); } catch (e) { }
    }
    function closeDrawer(fromBack) {
      var d = dw(), v = q('mvi-veil'), was = q('mvi') && q('mvi').__dw;
      if (d) { d.hidden = true; d.classList.remove('on'); }
      if (v) v.hidden = true;
      if (q('mvi')) q('mvi').__dw = 0;
      if (was && !fromBack) { try { if (history.state && history.state.mviDw) history.back(); } catch (e) { } }
    }
    function drawDrawer() {
      var d = dw(); if (!d) return;
      var v = st(), p = page(), inf = pageInfo(p);
      var sub = d.__auto ? 'auto' : 'main';
      function ic(pth) {
        return '<svg class="dw2-ic" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" ' +
          'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + pth + '</svg>';
      }
      var I = {
        book: '<path d="M4 5a2 2 0 0 1 2-2h5v18H6a2 2 0 0 1-2-2z"/><path d="M20 5a2 2 0 0 0-2-2h-5v18h5a2 2 0 0 0 2-2z"/>',
        clock: '<circle cx="12" cy="12" r="9"/><path d="M9 10l3 3 3-3"/>',
        list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="5" cy="6" r="1"/><circle cx="5" cy="12" r="1"/><circle cx="5" cy="18" r="1"/>',
        search: '<circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/>',
        refresh: '<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4.5V9h-4.5"/>',
        open: '<path d="M12 6c-2-1.6-4-2-7-2v13c3 0 5 .4 7 2 2-1.6 4-2 7-2V4c-3 0-5 .4-7 2z"/><path d="M12 6v13"/>',
        rows: '<rect x="4" y="5" width="16" height="4" rx="1"/><rect x="4" y="11" width="16" height="4" rx="1"/><rect x="4" y="17" width="10" height="3" rx="1"/>',
        phones: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="2.5" y="13" width="4.5" height="7" rx="2"/><rect x="17" y="13" width="4.5" height="7" rx="2"/>',
        trans: '<path d="M4 6h9M8 4v2c0 4-2 6-5 7"/><path d="M6 12c2 2 4 3 6 3"/><path d="M14 20l4-10 4 10"/><path d="M15.5 17h5"/>',
        moon: '<path d="M20 14a8 8 0 1 1-9-11 6.5 6.5 0 0 0 9 11z"/>',
        pal: '<path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.4-2.2-.7-1.4.2-2.8 1.8-2.8H18a3 3 0 0 0 3-3A9 9 0 0 0 12 3z"/><circle cx="8" cy="9" r="1"/><circle cx="12" cy="7" r="1"/><circle cx="16" cy="9" r="1"/>',
        mark: '<path d="M7 4h10v17l-5-4-5 4z"/>',
        brush: '<path d="M4 20c2 0 3-1 3-3s-1-3-3-3"/><path d="M14 4l6 6-8 8H6v-6z"/>'
      };
      function row(act, label, icon, extra) {
        return '<button class="dw2-row" data-mvi="' + act + '"><i class="dw2-ico">' + ic(icon) + '</i>' +
          '<span>' + esc(label) + '</span>' + (extra || '') + '</button>';
      }
      function sw(act, label, on, icon) {
        return '<button class="dw2-row dw2-sw" data-mvi="' + act + '"><i class="dw2-ico">' + ic(icon) + '</i>' +
          '<span>' + esc(label) + '</span><b class="dw2-tg' + (on ? ' on' : '') + '" aria-hidden="true"></b></button>';
      }
      var head = '<div class="dw2-top"><button class="dw2-logo" data-mvi="d-home" aria-label="' + esc(T('الرئيسية', 'Home')) + '">' +
        '<img src="icon-512.png" alt="" width="512" height="512" decoding="async"></button>' +
        '<button class="dw2-x" data-mvi="dwclose" aria-label="' + esc(T('إغلاق', 'Close')) + '">\u2715</button></div>';
      var title = '<div class="dw2-title">' + esc(T('طريقة عرض المصحف', 'How the mushaf shows')) + '</div>';
      var modeSw = '<div class="dw2-switch">' +
        '<button data-mvi="mode" data-m="flow" class="' + (v.mode === 'flow' ? 'on' : '') + '">' + esc(T('رأسي', 'Vertical')) + '</button>' +
        '<button data-mvi="mode" data-m="page" class="' + (v.mode === 'page' ? 'on' : '') + '">' + esc(T('أفقي', 'Page')) + '</button>' +
        '</div>';

      if (sub === 'auto') {
        var curSec = (v.flipSec == null) ? 45 : v.flipSec;
        d.innerHTML = head +
          '<button class="dw2-back" data-mvi="d-auto-back"><span>\u2039</span>' + esc(T('التصفح التلقائي', 'Auto-scroll')) + '</button>' +
          '<div class="dw2-sec">' + esc(T('كل كم ثانية يقلب الصفحة', 'Turn a page every')) + '</div>' +
          '<div class="dw2-chips">' + [0, 15, 30, 45, 60].map(function (sc) {
            var on = sc ? curSec === sc : !curSec;
            return '<button data-mvi="d-flip" data-s="' + sc + '" class="' + (on ? 'on' : '') + '">' +
              (sc ? ar(sc) + ' ' + T('ث', 's') : T('تمرير', 'Scroll')) + '</button>';
          }).join('') + '</div>' +
          '<div class="dw2-custom"><input type="number" min="5" max="600" step="1" inputmode="numeric" data-mvi="d-flip-custom" placeholder="' +
          esc(T('ثانية مخصصة', 'Custom seconds')) + '" value="' + ((curSec && [15, 30, 45, 60].indexOf(curSec) < 0) ? curSec : '') + '"></div>' +
          '<div class="dw2-list">' +
          '<button class="dw2-row" data-mvi="d-auto-play"><span>' + esc((window.MIH && MIH.autoIsOn && MIH.autoIsOn()) ? T('إيقاف التصفح', 'Stop') : T('ابدأ التصفح', 'Start')) + '</span><i class="dw2-ico">' + ic('<path d="M8 5l11 7-11 7z"/>') + '</i></button>' +
          '<button class="dw2-row" data-mvi="d-auto-pace"><span>' + esc(T('سرعة التصفح', 'Pace')) + '</span><i class="dw2-ico">' + ic(I.clock) + '</i></button>' +
          '</div>';
        return;
      }

      d.innerHTML = head + title + modeSw +
        '<div class="dw2-list">' +
        row('d-now', T('المصحف', 'Mushaf'), I.book) +
        row('d-auto-open', T('التصفح التلقائي', 'Auto-scroll'), I.clock) +
        row('d-index', T('الفهرس', 'Index'), I.list) +
        row('d-search', T('البحث', 'Search'), I.search) +
        '</div>' +
        '<div class="dw2-sec">' + esc(T('التحفيظ', 'Memorisation')) + '</div>' +
        '<div class="dw2-list">' + row('d-hifz', T('التحفيظ', 'Memorise'), I.refresh) + '</div>' +
        '<div class="dw2-sec">' + esc(T('الخصائص', 'Features')) + '</div>' +
        '<div class="dw2-list">' +
        row('d-tafsir', T('التفسير', 'Tafsir'), I.open) +
        row('d-maani', T('المعاني', 'Meanings'), I.rows) +
        row('d-audio', T('الصوتيات', 'Audio'), I.phones) +
        row('d-trans', T('الترجمة', 'Translation'), I.trans) +
        sw('d-night', T('الوضع الليلي', 'Night mode'), nightOn(), I.moon) +
        '<div class="dw2-tint"><button class="dw2-row" data-mvi="d-tint"><span>' + esc(T('لَوّن مصحفك', 'Colour your mushaf')) + '</span><i class="dw2-ico">' + ic(I.pal) + '</i></button>' +
        '<div class="dw2-swatches">' + ['none', 'navy', 'white', 'grey', 'sand'].map(function (t) {
          return '<button data-mvi="tintset" data-t="' + t + '" class="dw2-sw-dot' + ((v.tint || 'none') === t ? ' on' : '') +
            '" style="background:' + (PAPER[t] || '#F7F2E4') + '" aria-label="' + esc(tintName(t)) + '"></button>';
        }).join('') + '</div></div>' +
        '</div>' +
        '<div class="dw2-sec">' + esc(T('المفضلة', 'Favourites')) + '</div>' +
        '<div class="dw2-list">' +
        row('d-marks', T('العلامات المرجعية', 'Bookmarks'), I.mark) +
        sw('d-markcolor', T('تلوين العلامات المرجعية', 'Colour the bookmarks'), !!v.marks, I.brush) +
        '</div>';
    }
    function nightOn() { return document.documentElement.getAttribute('data-theme') === 'dark'; }
    function tintName(t) { return { none: T('كما هو', 'As printed'), navy: T('كحلي', 'Navy'), white: T('أبيض', 'White'), grey: T('رمادي', 'Grey'), sand: T('بيج', 'Beige') }[t] || t; }
    function setNight(on) {
      S.theme = on ? 'dark' : 'light';
      try { if (MIH.applyChrome) MIH.applyChrome(); else document.documentElement.setAttribute('data-theme', on ? 'dark' : 'light'); } catch (e) { }
      save(); drawDrawer();
    }
    /* The plate is a printed image and is never recoloured; the colour he picks
       tints the surround and the chrome around it, and is kept in his settings. */
    /* his words (21 Dec 07:23): the colour must change the page itself and stay chosen.
       The plate is a printed image, so the paper is painted under it and the ink laid over
       it with multiply: the paper takes the colour, every letter stays as printed. Navy as a
       paper was too dark to carry black text, so its paper version is a light blue-grey; the
       dark navy stays the chrome colour around the page. */
    var PAPER = { none: '#F7F2E4', navy: '#D9E4EF', white: '#FFFFFF', grey: '#E9E9E6', sand: '#F3EAD8' };
    var TINT_BG = { none: '#F7F2E4', navy: '#0E1B2A', white: '#FFFFFF', grey: '#E9E9E6', sand: '#F3EAD8' };
    var TINT_CHROME = { navy: '#122234', white: '#F4F2EC', grey: '#DFDFDB', sand: '#EBDFC6' };
    var TINT_INK = { navy: '#F4E9CC', white: '#1B2430', grey: '#1F2A33', sand: '#3A2C18' };
    function applyTint(root, t) {
      if (!root) return;
      t = TINT_BG[t] ? t : 'none';
      root.style.setProperty('background', TINT_BG[t], 'important');
      root.style.setProperty('--mv-ink', TINT_INK[t]);
      var parts = root.querySelectorAll('.mvi-top,.mvi-bars,.mvi-dw');
      for (var i = 0; i < parts.length; i++) parts[i].style.setProperty('background', TINT_CHROME[t], 'important');
    }
    function setTint(t) { st().tint = t; try { localStorage.setItem('mihrabi.mvi.tint', t); } catch (e) { } save(); paint(); }

    /* ---------------- sheets inside the reader ---------------- */
    function sheetDiag() {
      var build = '?';
      try { var m = document.querySelector('meta[name="mih-build"]'); build = m ? m.getAttribute('content') : '?'; } catch (eB) { }
      var logs = (MIH.__tapLog || []).slice(-6).reverse().map(function (r) {
        return (r.mode + ' p' + r.page + ' @' + r.x + ',' + r.y + ' inPlate=' + r.inPlate + ' hit=' + r.hit + ' map=' + r.geo);
      });
      var geo = GEO ? Object.keys(GEO).length : 0;
      var ay = AY ? Object.keys(AY).length : 0;
      var html = '<div class="mvi-hint" style="line-height:2;text-align:right">' +
        'build: ' + esc(build) + '<br>' +
        'map: ' + geo + ' pages · ayah text: ' + ay + ' pages<br>' +
        'plates: ' + (window.MIH_PAGES_BUNDLED ? 'bundled' : 'remote') + ' · ext ' + (window.MIH_PLATE_EXT || 'jpg') + '<br>' +
        'base: ' + esc((window.MIH_PAGE_BASE || '').slice(0, 46)) + '<br>' +
        'mode: ' + esc(st().mode) + ' · page ' + ar(page()) + ' · zoom ' + (st().zoom || 1) + '<br>' +
        'bookmarks: ' + ((S.bookmarks || []).length) + '<br><br>' +
        '<b>' + esc(T('آخر اللمسات', 'Last taps')) + '</b><br>' +
        (logs.length ? logs.map(function (l) { return esc(l); }).join('<br>') : esc(T('لا لمسات بعد', 'No taps yet'))) +
        '</div>';
      sheet2(T('تشخيص', 'Diagnostic'), html);
    }

    function sheet2(title, html, cls) {
      var old = q('mvi-sheet'); if (old) old.remove();
      var w = document.createElement('div');
      w.id = 'mvi-sheet'; w.className = 'mvi-sheet' + (cls ? ' ' + cls : '');
      w.innerHTML = '<div class="mvi-sh"><b>' + esc(title) + '</b><button class="mvi-cx" data-mvi="shclose" aria-label="' + esc(T('إغلاق', 'Close')) + '">\u2715</button></div>' +
        '<div class="mvi-sb">' + html + '</div>';
      var root = q('mvi'); (root || document.body).appendChild(w);
      requestAnimationFrame(function () { w.classList.add('on'); });
      /* the index reads white on navy whatever the theme or a cached stylesheet says */
      try {
        var tt = w.querySelectorAll('.mvi-sh b, .mvi-cx'); for (var ti = 0; ti < tt.length; ti++) { tt[ti].style.setProperty('color', '#FFFFFF', 'important'); tt[ti].style.setProperty('-webkit-text-fill-color', '#FFFFFF', 'important'); }
        var rows = w.querySelectorAll('.mvi-list button');
        for (var ri = 0; ri < rows.length; ri++) {
          var rb = rows[ri];
          rb.style.setProperty('background', 'rgba(255,255,255,.06)', 'important');
          rb.style.setProperty('border-color', 'rgba(255,255,255,.12)', 'important');
          var rs = rb.querySelector('span'); if (rs) { rs.style.setProperty('color', '#FFFFFF', 'important'); rs.style.setProperty('-webkit-text-fill-color', '#FFFFFF', 'important'); rs.style.setProperty('font-size', '15px', 'important');
            /* the index names carry U+06E1; the system stack drew tofu for it, so the index
               takes the font the Quran tab renders those names in. No other sheet changes. */
            var fam = (cls && String(cls).indexOf('mvi-idx') >= 0)
              ? "'Cairo','IBM Plex Sans Arabic','Noto Naskh Arabic',system-ui,-apple-system,'Segoe UI',Tahoma,sans-serif"
              : 'system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif';
            rs.style.setProperty('font-family', fam, 'important'); }
          var rv = rb.querySelector('i'); if (rv) { rv.style.setProperty('color', 'rgba(255,255,255,.72)', 'important'); rv.style.setProperty('-webkit-text-fill-color', 'rgba(255,255,255,.72)', 'important'); rv.style.setProperty('font-size', '12.5px', 'important'); }
        }
      } catch (eSh) { }
      return w;
    }
    function closeSheet2() { var s = q('mvi-sheet'); if (s) s.remove(); }

    function sheetIndex() {
      var html = '<div class="mvi-list">';
      for (var s = 1; s <= 114; s++) {
        var p = firstPageOfSurah(s);
        html += '<button data-mvi="go" data-p="' + p + '"><span>' + esc(surahName(s)) + '</span><i>' + esc(T('صفحة ', 'p. ') + ar(p)) + '</i></button>';
      }
      sheet2(T('الفهرس', 'Index'), html + '</div>', 'mvi-idx');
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
          st().mode = b.getAttribute('data-m') === 'flow' ? 'flow' : 'page';
          save(); closeCard(); setMode(); paint(); drawDrawer();
          /* the auto-browse controls belong to the vertical view, so they come and go with it */
          try { if (window.MIH && MIH.plateUiRefresh) MIH.plateUiRefresh(); } catch (eUi) { }
          break;
        case 'reciter': sheetAudio(); break;
        case 'pset': sheetAudio(); break;
        case 'aplay':
          var pl = MIH.ayahPlaying && MIH.ayahPlaying();
          if (pl) { MIH.pauseAyah(); setTimeout(paint, 60); } else playPage();
          break;
        case 'aprev': ayahStep(-1); break;
        case 'anext': ayahStep(1); break;
        case 'd-now': closeDrawer(); goPage(page()); break;
        case 'd-auto': closeDrawer(); autoSet(true); break;
        case 'aset': autoPause(); st().auto = 1; st().autoBar = 1; save(); autoUI(); setTimeout(autoUI,300); break;
        case 'atog': autoToggleRun(); break;
        case 'a-play': autoPlay(); break;
        case 'a-close': autoSet(false); break;
        case 'a-prev': autoAdvance(-1); break;
        case 'a-next': autoAdvance(1); break;
        case 'a-minus': autoMin(-1); break;
        case 'a-plus': autoMin(1); break;
        case 'd-index':
          /* his words (21 Dec 07:02): the drawer's index is the app's own index view, and a
             surah chosen there comes back to this page, in this view. */
          MIH._mviIdx = { mode: st().mode, page: page() };
          /* closeDrawer(false) would history.back() over the navigation we are about to make */
          closeDrawer(true);
          if (window.MIH && MIH.go) MIH.go('#/quran/index'); else location.hash = '#/quran/index';
          break;
        case 'd-auto-open': var _dwA = dw(); if (_dwA) _dwA.__auto = 1; drawDrawer(); break;
        case 'd-auto-back': var _dwB = dw(); if (_dwB) _dwB.__auto = 0; drawDrawer(); break;
        case 'd-home':
          closeDrawer(true);
          if (window.MIH && MIH.go) MIH.go('#/home'); else location.hash = '#/home';
          break;
        case 'd-search':
          /* closeDrawer(false) would history.back() over the route we are about to set */
          closeDrawer(true);
          if (window.MIH && MIH.go) MIH.go('#/search'); else location.hash = '#/search';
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
        case 'd-diag': sheetDiag(); break;
        case 'd-auto-play':
          closeDrawer();
          /* page view: the timed turn; vertical view: the continuous scroll */
          if (st().mode === 'flow') { if (window.MIH && MIH.autoPlayToggle) MIH.autoPlayToggle(); }
          else if (st().autoRun) autoPause(); else autoPlay();
          break;
        case 'd-auto-pace': closeDrawer(); if (window.MIH && MIH.autoPaceOpen) MIH.autoPaceOpen(); break;
        case 'd-flip-custom': break;
        case 'd-flip': {
          var _sc = parseInt(b.getAttribute('data-s'), 10) || 0;
          st().flipSec = _sc ? _sc : 0;
          save();
          /* a flip interval is the page view's turn: choosing one brings that view forward */
          if (st().mode !== 'page') { st().mode = 'page'; save(); closeCard(); setMode(); paint(); }
          if (st().autoRun) { autoStopTimer(); autoArm(); } else { autoPlay(); }
          drawDrawer();
          break;
        }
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
      var x0 = null, y0 = null, moved = false, pinch = 0, axis = '', interruptedFlow = false, pinchMid = null, pan = null;
      stage.addEventListener('touchstart', function (e) {
        if (e.target.closest && e.target.closest('.mvi-plate-fail')) { x0 = null; return; }
        if (e.touches.length === 2) { x0 = null; pan = null; closeCard(); if (st().mode==='flow' && st().autoRun) autoPause(); pinch = dist(e.touches); pinchMid = { x: (e.touches[0].clientX + e.touches[1].clientX) / 2, y: (e.touches[0].clientY + e.touches[1].clientY) / 2 }; return; }
        if (st().autoRun) autoPause();          /* his rule: the turn stops the instant he touches the page */
        interruptedFlow = st().mode==='flow' && !!autoFlowFrame;
        if (interruptedFlow) autoPause();
        var t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; moved = false; axis = '';
        /* a zoomed page is moved by the finger itself: the scroller is not asked to pan */
        pan = null;
        if (st().mode === 'flow' && flowZoomNow() > 1.001) {
          var fw0 = flowBox();
          if (fw0) pan = { x: t.clientX, y: t.clientY, top: fw0.scrollTop, left: fw0.scrollLeft, k: visScale(fw0) };
        }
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
          if (!moved && Math.max(Math.abs(dx),Math.abs(dy)) > 9) {
            moved = true; axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; closeCard();
            if (st().mode==='page' && axis==='x') warmPlate(page() + (dx<0 ? 1 : -1));
            if (st().mode==='flow' && st().autoRun) autoPause();
          }
          if (pan) {
            var fwp = flowBox();
            if (fwp) {
              if (e.cancelable) e.preventDefault();
              fwp.scrollTop = pan.top - dy / (pan.k || 1);
              fwp.scrollLeft = pan.left - dx / (pan.k || 1);
            }
          }
        }
      }, { passive: false });
      stage.addEventListener('touchend', function (e) {
        if (e.touches.length) return;
        if (pinch) { pinch = 0; pinchMid = null; x0 = null; pan = null; save(); return; }
        if (x0 == null) return;
        var t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
        x0 = null; pan = null;
        if (moved) {
          if (st().mode === 'page' && axis === 'x' && Math.abs(dx) > 45 && !turning) {
            turn(dx * TURN_DIR > 0 ? 1 : -1);
          }
          return;
        }
        if (interruptedFlow) return;
        /* double tap anywhere on the page: back to the whole framed page from any zoom */
        var nowT = Date.now();
        if (viewScale() > (pageSize(stage, page(), 0).min || 1) + 0.02) {
          if (nowT - (stage.__lastTap || 0) < 320) {
            stage.__lastTap = 0;
            var vv = st(); vv.plateZoom = 0; vv.plateX = 0; vv.plateY = 0; save();
            applyZoom(); paintMarks();
            return;
          }
          stage.__lastTap = nowT;
        }
        /* zoomed vertical page: two taps inside 320 ms put the whole page back; one tap
           still opens the ayah it landed on, so a zoomed page never reads as dead */
        if (st().mode === 'flow' && flowZoomNow() > 1.001) {
          var nowF = Date.now();
          if (nowF - (stage.__lastTapF || 0) < 320) {
            stage.__lastTapF = 0;
            stage.__tapTok = (stage.__tapTok || 0) + 1;
            flowFit();
            return;
          }
          stage.__lastTapF = nowF;
          var tok = (stage.__tapTok = (stage.__tapTok || 0) + 1);
          setTimeout(function () { if (stage.__tapTok !== tok || !stage.isConnected) return; tapAt(t); }, 230);
          return;
        }
        /* at the whole page: a tap on the words acts at once, and a tap on bare paper followed
           by a second one goes back to the level he last chose */
        if (st().mode === 'flow' && flowZoomNow() <= 1.001) {
          var memZ = Number(st().zoomLast) || 1;
          var acted = tapAt(t);
          if (!acted && memZ > 1.001) {
            var nowM = Date.now();
            if (nowM - (stage.__lastTapM || 0) < 340) { stage.__lastTapM = 0; zoomFlowTo(memZ, t.clientX, t.clientY); }
            else stage.__lastTapM = nowM;
          }
          return;
        }
        tapAt(t);
      }, { passive: true });
      /* one tap on the plate: resolve the ayah under the finger.
         returns true when it opened or toggled something, false on bare paper */
      function tapAt(t) {
          if (st().auto) { autoToggleRun(); return true; }
          /* without the ayah geometry a tap cannot resolve to an ayah: say it and retry, never
             leave a dead tap that reads as the menu being gone */
          if (!GEO) {
            try { geometryLoading = false; loadGeometry(); } catch (eG) { }
            try { MIH.toast && MIH.toast(T('جارٍ تحميل مواضع الآيات — اضغط مرة أخرى بعد لحظة', 'Loading ayah positions - tap again in a moment')); } catch (eT) { }
            return false;
          }
          var h = hitTest(t.clientX, t.clientY);
          /* staging diagnostic: what the finger landed on, kept for the تشخيص card */
          try {
            var fwD = flowBox(), inPlate = null;
            if (st().mode === 'flow' && fwD) {
              var blkD = [...fwD.querySelectorAll('.mvi-blk')].find(function (b) { var r = b.getBoundingClientRect(), f = fwD.getBoundingClientRect(); return t.clientY >= r.top && t.clientY <= r.bottom && t.clientX >= f.left && t.clientX <= f.right; });
              if (blkD) { var imD = blkD.querySelector('img'), irD = imD ? imD.getBoundingClientRect() : null; inPlate = irD ? (t.clientX >= irD.left && t.clientX <= irD.right && t.clientY >= irD.top && t.clientY <= irD.bottom) : false; }
            } else { var imP = visiblePlate(), irP = imP ? imP.getBoundingClientRect() : null; inPlate = irP ? (t.clientX >= irP.left && t.clientX <= irP.right && t.clientY >= irP.top && t.clientY <= irP.bottom) : false; }
            MIH.__tapLog = MIH.__tapLog || [];
            MIH.__tapLog.push({ at: Date.now(), mode: st().mode, page: page(), x: Math.round(t.clientX), y: Math.round(t.clientY), inPlate: inPlate, hit: h ? (h.rosette ? 'number ' + h.s + ':' + h.a : 'words ' + h.s + ':' + h.a) : 'none', geo: GEO ? Object.keys(GEO).length : 0 });
            if (MIH.__tapLog.length > 12) MIH.__tapLog.shift();
          } catch (eTapLog) { }
          if (h && h.outside) { closeCard(); return false; }
          if (!h) return false;
          /* the number is a bookmark toggle and nothing else; the menu comes from the
             ayah's words. Two targets, one thumb: the number never opens the card. */
          if (h.rosette) {
            var hadMark = isFav(h.s, h.a);
            toggleFav(h.s, h.a);
            S.lastRead = { s: h.s, a: h.a, at: Date.now() };
            save();
            paintMarks();
            try { MIH.toast && MIH.toast(hadMark ? T('أُزيلت العلامة', 'Bookmark removed') : T('تم حفظ الآية', 'Ayah saved')); } catch (e) { }
            return true;
          }
          /* a tap that stopped auto-scroll must not also open the ayah card */
          if (window.__mihAutoStoppedAt && Date.now() - window.__mihAutoStoppedAt < 600) { window.__mihAutoStoppedAt = 0; return true; }
          TAPX = t.clientX; TAPY = t.clientY;
          openCard(h.s, h.a, h.p);
          return true;
      }
      stage.addEventListener('touchcancel', function () { x0 = null; pinch = 0; save(); }, { passive: true });
    }

    /* ---------------- auto page turn ----------------
       minutes per juz / 20 pages is the pace; the turn itself is the same paper
       turn as a swipe, so nothing new can hitch. */
    var autoT = null;
    function autoMinPer() { var m = st().autoMin; return (m >= 10 && m <= 50) ? m : 30; }
    function autoPerPage() {
      /* his timed flip: a fixed number of seconds a page, chosen from 15/30/45/60 or typed in */
      var f = (st().flipSec == null) ? 45 : parseInt(st().flipSec, 10);
      if (f >= 5 && f <= 600) return f;
      return Math.max(4, Math.round(autoMinPer() * 60 / 20));
    }
    function autoUI() {
      var v = st(), on = !!v.auto, run = !!v.autoRun, barOn = !!v.autoBar;
      var bar = q('mvi-auto'), af = q('mvi-af'), tg = q('mvi-atog'), lb = q('mvi-albl');
      if (bar) bar.hidden = !(on && barOn);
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
        if (!q('mvi') || (!bar || bar.hidden) && (!af || af.hidden)) { clearInterval(autoGeo); autoGeo = null; return; }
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
    /* a typed interval: committed on change, so a half-typed number never re-arms the timer */
    document.addEventListener('change', function (e) {
      var el = e.target;
      if (!el || el.getAttribute('data-mvi') !== 'd-flip-custom') return;
      var v2 = parseInt(el.value, 10);
      if (!(v2 >= 5 && v2 <= 600)) return;
      st().flipSec = v2; save();
      if (st().autoRun) { autoStopTimer(); autoArm(); } else { autoPlay(); }
      drawDrawer();
    });
    function autoPause() { st().autoRun=0; autoStopTimer(); keepAwake(false); stopFlowAuto(); save(); autoUI(); autoProg(); }
    /* the reader can be left by the menu, the back button or a link: the turn must not outlive it */
    window.addEventListener('hashchange', function () {
      if (location.hash.indexOf('mushaf') < 0 && st().autoRun) autoPause();
    });
    function autoPlay() {
      var v = st();
      /* exclusive: the timed turn stops the continuous scroll before it arms */
      try { if (window.MIH && MIH._abOn && MIH.abStop) MIH.abStop(); } catch (eEx) { }
      v.auto = 1; v.autoRun = 1; v.autoBar = 0; save(); closeCard(); keepAwake(true); autoArm(); autoUI();
    }
    function autoToggleRun() { if (st().autoRun) autoPause(); else autoPlay(); }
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
    function autoMin(d) {
      var v = st(); v.autoMin = Math.min(50, Math.max(10, autoMinPer() + d)); save();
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
      /* his rule (20 Dec, via main): a fresh open starts at the whole page, even if he left the
         app zoomed - opening onto a cropped page reads as a broken page. The level he chose is
         kept in zoomLast, and a double tap on the paper goes straight back to it. */
      var vOpen = st();
      if (Number(vOpen.zoom) > 1.001) { vOpen.zoomLast = Number(vOpen.zoom); vOpen.zoom = 1; save(); }
      cancelPageTurn(); curCell=0;
      buildStage();
      if (st().mode==='flow') ensureFlow();
      var stage = q('mvi-stage');
      root.addEventListener('click', onClick);
      if (!root.__mviRz) { root.__mviRz = 1; window.addEventListener('resize', function () { try { applyZoom(); applyFlowZoom(); paintMarks(); autoUI(); } catch (e) { } }); }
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
    /* the auto-scroll run needs to change view by itself: page -> continuous and back */
    MIH.mushafImgMode = function (m) {
      try {
        var v = st();
        v.mode = (m === 'flow') ? 'flow' : 'page';
        save(); closeCard(); setMode(); paint(); drawDrawer();
      } catch (e) { }
    };
    MIH.mushafAutoStop = function () { try { autoPause(); } catch (eSt) { } };
    /* coming back from the app's own index: the surah he picked opens on the plate, in the
       view he was reading in, not on the home screen */
    document.addEventListener('click', function (e) {
      var ret = MIH._mviIdx; if (!ret) return;
      var t = e.target && e.target.closest ? e.target.closest('[data-to]') : null; if (!t) return;
      var to = t.getAttribute('data-to') || '', pg = 0;
      var m = to.match(/^#\/quran\/(\d+)(?:\/(\d+))?$/);
      if (m) {
        var sq = parseInt(m[1], 10) || 1;
        pg = m[2] ? pageForAyah(sq, parseInt(m[2], 10) || 1) : firstPageOfSurah(sq);
      } else {
        var mf = to.match(/^#\/mushaf\/(\d+)$/); if (mf) pg = parseInt(mf[1], 10) || 0;
      }
      if (!pg) return;
      e.preventDefault(); e.stopPropagation();
      MIH._mviIdx = null;
      var v = st(); v.mode = ret.mode === 'flow' ? 'flow' : 'page'; v.page = pg; S.mushafImgPage = pg; save();
      if (window.MIH && MIH.go) MIH.go('#/mushaf-img'); else location.hash = '#/mushaf-img';
    }, true);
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
      zoom: function (z, x, y) { zoomTo(z, x, y); return st().mode === 'page' ? viewScale() : st().zoom; }
    };
    try {
      if (location.hash.indexOf('#/mushaf-img') === 0 && MIH.render) setTimeout(function () { try { MIH.render(); } catch (e) { } }, 60);
    } catch (e0) { }
  }
  boot(0);
})();
