/* ============================================================================
   MIHRABI — Quran V2  (quran-v2/quran-v2.js)
   A self-contained mushaf reader. The old reader is not touched by this file.

   Layers, in order:
     1. data      — text, page breaks, juz breaks, ayah index
     2. settings  — mode, font size, juz minutes, end-of-juz, last position
     3. reader    — page mode (horizontal) and flow mode (vertical)
     4. auto      — the auto-scroll / auto-turn controller

   Sources, unchanged from the rest of the app:
     Text: Uthmani text, Tanzil (tanzil.net), CC BY 3.0 — bundled in app.js.
     Page breaks: Tanzil metadata via Mushaf-Learning/quran-text (MIT).
     Font: KFGQPC Uthmanic Hafs, local woff2, Amiri Quran as fallback.
   Nothing here fetches anything: the whole mushaf works offline.
   ========================================================================== */
(function () {
  'use strict';

  var MIH = window.MIH;
  if (!MIH || !MIH.views) return;

  var esc = MIH.esc || function (x) {
    return String(x == null ? '' : x).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  };
  var isAr = function () { return !MIH.isAr || MIH.isAr(); };
  var T = function (ar, en) { return isAr() ? ar : en; };
  /* small internal timings, used to keep the open path fast; invisible to the UI */
  var __t = [];
  function mk(n) { try { __t.push([n, Math.round(performance.now())]); window.__mv2t = __t; } catch (e) { } }
  var arNum = function (n) { return MIH.arNum ? MIH.arNum(n) : String(n); };
  var BASMALA = '\u0628\u0650\u0633\u0652\u0645\u0650 \u0671\u0644\u0644\u0651\u064e\u0647\u0650 \u0671\u0644\u0631\u0651\u064e\u062d\u0652\u0645\u064e\u0670\u0646\u0650 \u0671\u0644\u0631\u0651\u064e\u062d\u0650\u064a\u0645\u0650';

  /* ============================ 1. DATA LAYER ============================ */
  var D = null;

  function data() {
    if (D) return D;
    var Q = window.MIH_QURAN, P = window.MIH_PAGES, H = window.MIH_HIZB;
    if (!Q || !Q.a || !Q.s || !P || !P.p) return null;
    var text = {}, i, r, s;
    for (i = 0; i < Q.a.length; i++) {
      r = Q.a[i];
      s = r[1];
      if (!text[s]) text[s] = [];
      text[s][r[2]] = r[0];
    }
    var pageStart = [null], juzStart = [null];
    for (i = 0; i < P.p.length; i++) pageStart.push({ s: P.p[i][0], a: P.p[i][1], juz: P.p[i][2] || 0 });
    for (i = 0; i < P.j.length; i++) juzStart.push({ s: P.j[i][0], a: P.j[i][1] });
    /* the juz column in the page table is present for every page; fill any gap
       from the juz starts so a page always knows its juz */
    var j = 1;
    for (i = 1; i < pageStart.length; i++) {
      if (pageStart[i].juz) j = pageStart[i].juz;
      else pageStart[i].juz = j;
    }
    D = {
      text: text,
      surahs: Q.s,
      pageStart: pageStart,
      juzStart: juzStart,
      hizb: (H && H.q) || [],
      total: 604,
      juzCount: 30,
      count: function (sn) { return Q.s[sn - 1][4]; },
      name: function (sn) { return Q.s[sn - 1][0]; },
      latin: function (sn) { return Q.s[sn - 1][1]; }
    };
    return D;
  }

  function nextAyah(x) {
    var d = data();
    if (!x) return null;
    if (x.a < d.count(x.s)) return { s: x.s, a: x.a + 1 };
    return x.s < 114 ? { s: x.s + 1, a: 1 } : null;
  }
  function prevAyah(x) {
    var d = data();
    if (!x) return null;
    if (x.a > 1) return { s: x.s, a: x.a - 1 };
    return x.s > 1 ? { s: x.s - 1, a: d.count(x.s - 1) } : null;
  }
  function cmp(x, y) { return x.s === y.s ? x.a - y.a : x.s - y.s; }

  /* page of an ayah: the last page whose start is at or before the ayah */
  function pageOf(s, a) {
    var d = data(), lo = 1, hi = d.total, mid, best = 1;
    while (lo <= hi) {
      mid = (lo + hi) >> 1;
      if (cmp(d.pageStart[mid], { s: s, a: a }) <= 0) { best = mid; lo = mid + 1; }
      else hi = mid - 1;
    }
    return best;
  }
  function pageRange(p) {
    var d = data();
    var from = d.pageStart[Math.max(1, Math.min(d.total, p))];
    var to = p < d.total ? prevAyah(d.pageStart[p + 1]) : { s: 114, a: d.count(114) };
    return [from, to];
  }
  function juzRange(j) {
    var d = data();
    var from = d.juzStart[Math.max(1, Math.min(d.juzCount, j))];
    var to = j < d.juzCount ? prevAyah(d.juzStart[j + 1]) : { s: 114, a: d.count(114) };
    return [from, to];
  }
  function juzOfPage(p) { var d = data(); return d.pageStart[Math.max(1, Math.min(d.total, p))].juz; }
  function juzFirstPage(j) { var d = data(); var st = d.juzStart[j]; return pageOf(st.s, st.a); }
  function juzLastPage(j) { return j < 30 ? juzFirstPage(j + 1) - 1 : 604; }
  /* juz lengths are not equal: count the pages this juz really has, straight
     from the page map's own juz column, instead of assuming twenty */
  function pagesInJuz(j) {
    var d = data(), n = 0, i;
    for (i = 1; i <= d.total; i++) if (d.pageStart[i].juz === j) n++;
    if (!n) n = juzLastPage(j) - juzFirstPage(j) + 1;
    return n;
  }
  function ayahsInJuz(j) { var rg = juzRange(j); return ayahList(rg[0], rg[1]).length; }

  /* every ayah in [from, to], in order */
  function ayahList(from, to) {
    var d = data(), out = [], x = { s: from.s, a: from.a }, guard = 0;
    while (x && cmp(x, to) <= 0 && guard++ < 7000) {
      out.push({ s: x.s, a: x.a, t: (d.text[x.s] && d.text[x.s][x.a]) || '' });
      x = nextAyah(x);
    }
    return out;
  }

  /* ============================ 2. SETTINGS ============================== */
  var KEY = 'mihrabi.quranv2';
  var FS_PX = [0, 19, 22, 25, 28, 32];       /* 1..5, 3 is the medium default */
  var S = { mode: 'page', fs: 3, juzMin: 20, endOfJuz: 'stop', last: { page: 1, s: 1, a: 1 } };

  function loadS() {
    try {
      var o = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (o && typeof o === 'object') {
        if (o.mode === 'page' || o.mode === 'flow') S.mode = o.mode;
        if (o.fs >= 1 && o.fs <= 5) S.fs = o.fs;
        if (o.juzMin >= 10 && o.juzMin <= 40) S.juzMin = o.juzMin;
        if (o.endOfJuz === 'next' || o.endOfJuz === 'stop') S.endOfJuz = o.endOfJuz;
        if (o.last && o.last.page >= 1 && o.last.page <= 604) {
          S.last = { page: o.last.page, s: o.last.s || 1, a: o.last.a || 1 };
        }
      }
    } catch (e) { }
  }
  function saveS() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { }
  }

  /* ============================ 3. READER ================================ */
  var R = null;

  function newReader() {
    return {
      mode: S.mode, page: S.last.page || 1, juz: 1,
      fs: S.fs, cur: { s: S.last.s || 1, a: S.last.a || 1 },
      el: {}, bound: false, rememberT: 0, rendered: {},
      auto: { on: false, paused: false, raf: 0, last: 0, acc: 0, pxPerMs: 0, secPerPage: 0, pageAcc: 0, wake: null, resumeT: 0, down: null }
    };
  }

  /* U+06DE (۞ start of rub' al-hizb) is in the Tanzil text as a marker, and the
     bundled font has no glyph for it, so it lands as a small black circle between
     the words. It is removed from the DISPLAY only: the text and the data are not
     touched, and the ayah number is still shown by our own marker below. */
  function cleanText(t) {
    /* U+06DF (small high rounded zero) and U+06E0 (small high upright
       rectangular zero) are the silent-letter marks that land as little black
       circles between the words; they are combining marks, so removing them
       leaves no hole in the word. U+06DE is the rub' al-hizb circle. */
    return String(t).replace(/[\u06DE\u06DF\u06E0]/g, '').replace(/\s{2,}/g, ' ');
  }

  function ayahSpan(x) {
    return '<span class="mv2-ay" data-s="' + x.s + '" data-a="' + x.a + '">' + esc(cleanText(x.t)) +
      ' <span class="mv2-ayn">\uFD3F' + arNum(x.a) + '\uFD3E</span></span> ';
  }

  function surahHead(sn, withBasmala) {
    var d = data();
    return '<div class="mv2-surah">' + esc(d.name(sn)) +
      '<small>' + esc(T('سورة', 'Surah')) + ' <bdi>' + arNum(sn) + '</bdi> · <bdi>' + arNum(d.count(sn)) + ' ' +
        esc(T('آيات', 'ayahs')) + '</bdi></small></div>' +
      (withBasmala ? '<div class="mv2-basmala">' + BASMALA + '</div>' : '');
  }


  /* ---- drawn page v1 (DRAWN_PAGE_V1) ----
     The page is drawn, not photographed: a vector frame in the print's gold,
     a header band with the surah and juz cartouches, a side juz/hizb marker,
     a foot cartouche with the page number, and the page's text set in one
     fixed size for all 604 pages. Surah openings carry their own band and
     basmala. Nothing here changes the data, the bookmarks or the page model. */
  var DP = { fs: 20.5, lh: 1.35, side: 20, sideR: 28, top: 38, bot: 38, G: '#A9853F', G2: '#C6A860', CREAM: '#FBF6EC', INK: '#241E16' };

  function dpFrame(W, H, o) {
    o = o || {};
    var SL = window.MIH_DP_SLIM ? 1 : 0;
    var R1 = SL ? 3 : 4.5, R2 = SL ? 5 : 7.5, R3 = SL ? 9 : 21, R4 = SL ? 11 : 24;
    var VIN = SL ? 6.5 : 14, VSTART = SL ? 22 : 46, CORN = SL ? 26 : 38, MKR = SL ? 11 : 18;
    var G = DP.G, G2 = DP.G2, CREAM = DP.CREAM, s = '', i, x, y;
    s += '<svg class="dp-frame" xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H +
         '" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">';
    s += '<defs><linearGradient id="dpg" x1="0" y1="0" x2="1" y2="0">' +
         '<stop offset="0" stop-color="' + G2 + '"/><stop offset=".5" stop-color="' + G + '"/>' +
         '<stop offset="1" stop-color="' + G2 + '"/></linearGradient></defs>';
    s += '<g fill="none" stroke="url(#dpg)">' +
         '<rect x="' + R1 + '" y="' + R1 + '" width="' + (W - 2 * R1) + '" height="' + (H - 2 * R1) + '" stroke-width="1.4"/>' +
         '<rect x="' + R2 + '" y="' + R2 + '" width="' + (W - 2 * R2) + '" height="' + (H - 2 * R2) + '" stroke-width="0.6"/>' +
         '<rect x="' + R3 + '" y="' + R3 + '" width="' + (W - 2 * R3) + '" height="' + (H - 2 * R3) + '" stroke-width="0.9"/>' +
         '<rect x="' + R4 + '" y="' + R4 + '" width="' + (W - 2 * R4) + '" height="' + (H - 2 * R4) + '" stroke-width="0.5"/></g>';
    function vineH(x0, x1, yy, flip) {
      var u = 26, d = 'M ' + x0 + ' ' + yy;
      for (x = x0; x < x1; x += u) d += ' q ' + (u / 2) + ' ' + (flip ? -6 : 6) + ' ' + u + ' 0';
      return '<path d="' + d + '" fill="none" stroke="' + G2 + '" stroke-width="0.7"/>';
    }
    function vineV(y0, y1, xx, flip) {
      var u = 26, d = 'M ' + xx + ' ' + y0;
      for (y = y0; y < y1; y += u) d += ' q ' + (flip ? -6 : 6) + ' ' + (u / 2) + ' 0 ' + u;
      return '<path d="' + d + '" fill="none" stroke="' + G2 + '" stroke-width="0.7"/>';
    }
    function lens(cx, cy, r, rot) {
      return '<g transform="translate(' + cx + ',' + cy + ') rotate(' + rot + ')"><path d="M ' + (-r) + ' 0 q ' + r + ' ' + (-r * 0.72) + ' ' + (2 * r) + ' 0 q ' + (-r) + ' ' + (r * 0.72) + ' ' + (-2 * r) + ' 0 z" fill="none" stroke="' + G + '" stroke-width="0.55"/><circle r="0.8" fill="' + G + '"/></g>';
    }
    s += vineV(VSTART, H - VSTART, VIN, true) + vineV(VSTART, H - VSTART, W - VIN, false) + vineH(VSTART, W - VSTART, VIN, false) + vineH(VSTART, W - VSTART, H - VIN, true);
    for (y = VSTART + 12; y < H - VSTART - 12; y += 26) s += lens(VIN, y, SL ? 3.6 : 5, 90) + lens(W - VIN, y, SL ? 3.6 : 5, 90);
    for (x = VSTART + 12; x < W - VSTART - 12; x += 26) s += lens(x, VIN, SL ? 3.6 : 5, 0) + lens(x, H - VIN, SL ? 3.6 : 5, 0);
    [[0, 0], [W, 0], [0, H], [W, H]].forEach(function (c) {
      var cx = c[0], cy = c[1], sx = cx === 0 ? 1 : -1, sy = cy === 0 ? 1 : -1;
      var C = CORN, c1 = Math.round(C * 0.24), c2 = Math.round(C * 0.34), c3 = Math.round(C * 0.45), c4 = Math.round(C * 0.63), cr = (C / 38 * 2.1).toFixed(2);
      s += '<g transform="translate(' + cx + ',' + cy + ') scale(' + sx + ',' + sy + ')">' +
        '<path d="M ' + c1 + ' ' + C + ' L ' + c1 + ' ' + c1 + ' L ' + C + ' ' + c1 + '" fill="none" stroke="' + G + '" stroke-width="1.1"/>' +
        '<path d="M ' + c2 + ' ' + (C - 5) + ' L ' + c2 + ' ' + c2 + ' L ' + (C - 5) + ' ' + c2 + '" fill="none" stroke="' + G2 + '" stroke-width="0.6"/>' +
        '<path d="M ' + c3 + ' ' + c4 + ' q ' + (C * 0.18) + ' ' + (-C * 0.18) + ' ' + (C * 0.18) + ' ' + (-C * 0.18) + ' q 0 0 ' + (C * 0.18) + ' ' + (C * 0.18) + '" fill="none" stroke="' + G2 + '" stroke-width="0.55"/>' +
        '<circle cx="' + c4 + '" cy="' + c4 + '" r="' + cr + '" fill="none" stroke="' + G + '" stroke-width="0.7"/>' +
        '<circle cx="' + c4 + '" cy="' + c4 + '" r="0.7" fill="' + G + '"/></g>';
    });
    /* header band */
    s += '<path d="M 21 ' + (DP.top - 2) + ' H ' + (W - 21) + '" stroke="' + G + '" stroke-width="0.8" fill="none"/>';
    s += vineH(26, W - 26, DP.top - 12.5, false);
    function cart(cx, cy, w, h, pp) {
      var x0 = cx - w / 2, y0 = cy - h / 2;
      return '<path d="M ' + x0 + ' ' + (y0 + h / 2) + ' L ' + (x0 + pp) + ' ' + y0 + ' H ' + (x0 + w - pp) +
        ' L ' + (x0 + w) + ' ' + (y0 + h / 2) + ' L ' + (x0 + w - pp) + ' ' + (y0 + h) + ' H ' + (x0 + pp) +
        ' Z" fill="' + CREAM + '" stroke="' + G + '" stroke-width="0.9"/>';
    }
    var cxs = Math.round(W * 0.727), cxj = Math.round(W * 0.289);
    s += cart(cxs, DP.top - 10.5, 128, 18, 9) + cart(cxj, DP.top - 10.5, 102, 16, 8);
    s += '<text x="' + cxs + '" y="' + (DP.top - 5) + '" text-anchor="middle" font-family="Cairo,sans-serif" font-size="10.5" fill="#6B5326">' + esc(o.sura || '') + '</text>';
    s += '<text x="' + cxj + '" y="' + (DP.top - 5) + '" text-anchor="middle" font-family="Cairo,sans-serif" font-size="9.5" fill="#6B5326">' + esc(o.juz || '') + '</text>';
    s += '<g transform="translate(' + (W / 2) + ',' + (DP.top - 10.5) + ')"><circle r="4.4" fill="none" stroke="' + G + '" stroke-width="0.7"/><path d="M 0 -4.4 q 2.6 2.6 0 4.4 q -2.6 -1.8 0 -4.4" fill="' + G2 + '"/><circle r="0.9" fill="' + G + '"/></g>';
    /* side marker */
    var my = Math.round(H * 0.4725);
    s += '<rect x="' + (W - MKR) + '" y="' + (my - 42) + '" width="' + (MKR - 2) + '" height="84" fill="' + CREAM + '"/>';
    s += '<path d="M ' + (W - 10) + ' ' + (my - 42) + ' q 8 6 8 13 v 58 q 0 7 -8 13 q -8 -6 -8 -13 v -58 q 0 -7 8 -13 z" fill="' + CREAM + '" stroke="' + G + '" stroke-width="0.8"/>';
    s += '<text x="' + (W - 10) + '" y="' + (my - 15) + '" text-anchor="middle" font-family="Cairo,sans-serif" font-size="6" fill="#6B5326">' + esc(o.juzLbl || '') + '</text>';
    s += '<text x="' + (W - 10) + '" y="' + (my - 1) + '" text-anchor="middle" font-family="Cairo,sans-serif" font-size="8" fill="#6B5326">' + esc(o.juzNum || '') + '</text>';
    s += '<text x="' + (W - 10) + '" y="' + (my + 15) + '" text-anchor="middle" font-family="Cairo,sans-serif" font-size="6" fill="#6B5326">' + esc(o.hizbLbl || '') + '</text>';
    s += '<text x="' + (W - 10) + '" y="' + (my + 29) + '" text-anchor="middle" font-family="Cairo,sans-serif" font-size="8" fill="#6B5326">' + esc(o.hizb || '') + '</text>';
    /* foot band */
    s += '<path d="M 21 ' + (H - DP.bot) + ' H ' + (W - 21) + '" stroke="' + G + '" stroke-width="0.8" fill="none"/>';
    s += '<rect x="26" y="' + (H - DP.bot) + '" width="' + (W - 52) + '" height="24" fill="' + CREAM + '"/>';
    s += cart(W / 2, H - DP.bot + 12, 54, 17, 8);
    s += '<text x="' + (W / 2) + '" y="' + (H - DP.bot + 17.5) + '" text-anchor="middle" font-family="Cairo,sans-serif" font-size="10" fill="#6B5326">' + esc(o.page || '') + '</text>';
    s += '<path d="M 34 ' + (H - DP.bot + 12) + ' H ' + (W / 2 - 32) + '" stroke="' + G2 + '" stroke-width="0.5"/>';
    s += '<path d="M ' + (W / 2 + 32) + ' ' + (H - DP.bot + 12) + ' H ' + (W - 34) + '" stroke="' + G2 + '" stroke-width="0.5"/>';
    s += lens(W / 2 - 36, H - DP.bot + 12, 4.2, 0) + lens(W / 2 + 36, H - DP.bot + 12, 4.2, 0);
    s += '</svg>';
    return s;
  }

  function dpBand(sn) {
    var d = data();
    return '<div class="dp-band"><span class="dp-bn">' + esc(T('سورة', 'Surah')) + ' ' + esc(d.name(sn)) + '</span></div>';
  }

  /* the print carries an opening page with a large illuminated head: a pointed
     arch, vine, and the surah's name in a cartouche. Drawn in the page's gold,
     nothing else on the page changes. */
  function dpHead(name) {
    var G = DP.G, G2 = DP.G2, CREAM = DP.CREAM, W = 320, H = 116, s = '';
    s += '<svg class="dp-head-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid meet" aria-hidden="true">';
    /* the arch: a pointed ogee from the base to the apex */
    s += '<path d="M 6 ' + (H - 6) + ' V 42 Q 6 14 60 12 Q 118 10 160 2 Q 202 10 260 12 Q 314 14 314 42 V ' + (H - 6) + '" fill="none" stroke="' + G + '" stroke-width="1.6"/>';
    s += '<path d="M 12 ' + (H - 6) + ' V 44 Q 12 20 62 18 Q 120 16 160 9 Q 200 16 258 18 Q 308 20 308 44 V ' + (H - 6) + '" fill="none" stroke="' + G2 + '" stroke-width="0.7"/>';
    /* vine inside the arch shoulders */
    function curl(cx, cy, dir) {
      return '<g transform="translate(' + cx + ',' + cy + ') scale(' + dir + ',1)">' +
        '<path d="M 0 0 q 14 -10 26 -2 q 10 7 0 14 q -8 6 -14 0" fill="none" stroke="' + G2 + '" stroke-width="0.9"/>' +
        '<path d="M 26 -2 q 10 -6 18 -2" fill="none" stroke="' + G2 + '" stroke-width="0.7"/>' +
        '<circle cx="44" cy="-4" r="1.6" fill="' + G2 + '"/></g>';
    }
    s += curl(30, 66, 1) + curl(290, 66, -1);
    s += curl(30, 96, 1) + curl(290, 96, -1);
    /* the name in a cartouche under the apex */
    s += '<path d="M 74 44 L 84 34 H 236 L 246 44 L 236 54 H 84 Z" fill="' + CREAM + '" stroke="' + G + '" stroke-width="1"/>';
    s += '<text x="160" y="50" text-anchor="middle" font-family="Cairo,sans-serif" font-size="13" fill="#6B5326">' + esc(name) + '</text>';
    /* base rules */
    s += '<path d="M 24 ' + (H - 6) + ' H ' + (W - 24) + '" stroke="' + G + '" stroke-width="0.9"/>';
    s += '</svg>';
    return '<div class="dp-head">' + s + '</div>';
  }

  function dpTail() {
    var G = DP.G, G2 = DP.G2, W = 320, H = 54, s = '';
    s += '<svg class="dp-head-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid meet" aria-hidden="true">';
    s += '<path d="M 6 6 V 20 Q 6 40 60 42 Q 118 44 160 50 Q 202 44 260 42 Q 314 40 314 20 V 6" fill="none" stroke="' + G + '" stroke-width="1.4"/>';
    s += '<path d="M 12 6 V 20 Q 12 36 62 38 Q 120 40 160 46 Q 200 40 258 38 Q 308 36 308 20 V 6" fill="none" stroke="' + G2 + '" stroke-width="0.6"/>';
    s += '<g transform="translate(160,28)"><circle r="4" fill="none" stroke="' + G + '" stroke-width="0.7"/><path d="M 0 -4 q 2.4 2.4 0 4 q -2.4 -1.6 0 -4" fill="' + G2 + '"/></g>';
    s += '</svg>';
    return '<div class="dp-tail">' + s + '</div>';
  }

  function drawnInner(p) {
    var d = data(), rg = pageRange(p), list = ayahList(rg[0], rg[1]);
    if (!list || !list.length) return '';
    /* the page's text comes from the same ayah list the app already reads, so a
       surah opening is an exact boundary: band, basmala (not for 1 and 9), then
       the surah's own ayahs. The ayah number rides in the print's rosette. */
    var out = '', buf = '', curS = 0, i, x;
    function flush() {
      var t = buf.trim();
      if (t) out += '<div class="dp-p">' + esc(t) + '</div>';
      buf = '';
    }
    var opening = (list[0].a === 1), headHTML = '';
    for (i = 0; i < list.length; i++) {
      x = list[i];
      if (x.s !== curS) {
        flush();
        curS = x.s;
        if (x.a === 1) {
          /* a page that opens a surah is carried by its illuminated head; the
             head, the basmala and the lines stay one group, never spread apart */
          if (i === 0) headHTML = dpHead(d.name(x.s)); else out += dpBand(x.s);
          if (x.s !== 1 && x.s !== 9) out += '<div class="dp-basmala">' + BASMALA + '</div>';
        }
      }
      buf += (buf ? ' ' : '') + cleanText(x.t) + ' \u06DD' + arNum(x.a);
    }
    flush();
    if (!out) return '';
    if (opening) out = headHTML + '<div class="dp-group">' + out + '</div>' + dpTail();
    /* the header names every surah the page opens, as the print does */
    var names = [rg[0].s], seen = {};
    seen[rg[0].s] = 1;
    for (i = 0; i < list.length; i++) {
      if (list[i].a === 1 && !seen[list[i].s]) { seen[list[i].s] = 1; names.push(list[i].s); }
    }
    var suraTxt = '';
    for (i = 0; i < names.length; i++) suraTxt += (i ? ' \u0648' : '') + d.name(names[i]);
    var sura = suraTxt || '';
    var juzN = juzOfPage(p);
    var o = {
      sura: T('سورة', 'Surah') + ' ' + sura,
      juz: T('الجزء', 'Juz') + ' ' + arNum(juzN),
      juzLbl: T('الجزء', 'Juz'), juzNum: arNum(juzN),
      hizbLbl: T('الحزب', 'Hizb'), hizb: arNum(Math.ceil(p * 60 / 604)),
      page: arNum(p)
    };
    return '<div class="dp' + (opening ? ' dp-open' : '') + (window.MIH_DP_SLIM ? ' dp-slim' : '') + '" data-dp="' + p + '">' + dpFrame(360, 660, o) + '<div class="dp-body">' + out + '</div></div>';
  }

  /* ---- full-screen reading (DRAWN_PAGE_V1) ----
     The page owns the screen while he is on it: the app bar, the foot bar, the
     quick strip and the bottom tabs step out of the way, and one tap on the page
     brings them back. Nothing else about the view changes. */
  function dpImmersive(on) {
    try {
      var h = document.documentElement;
      /* the shell carries a zoom: a 100vh box is taller than the screen by that
         factor, so the page height is set in real CSS pixels instead */
      var z = 1;
      try { z = parseFloat(getComputedStyle(document.body).zoom) || 1; } catch (e1) { z = 1; }
      /* the page carries its own type size, so the shell's zoom is not needed
         while reading and would cost the page its height */
      if (window.MIH_DP_SLIM) { try { document.body.style.setProperty('zoom', '1', 'important'); } catch (e2) { } }
      h.style.setProperty('--dp-h', (Math.round(window.innerHeight / z * 100) / 100) + 'px');
      if (on) h.classList.add('dp-imm'); else h.classList.remove('dp-imm');
      var pb = R.el.pbox || [], i;
      for (i = 0; i < pb.length; i++) if (pb[i] && R.rendered && R.rendered[i + 1]) { drawnFit(pb[i]); fitPage(pb[i]); }
      setTimeout(function () {
        var pb2 = R.el.pbox || [];
        for (var j = 0; j < pb2.length; j++) if (pb2[j] && R.rendered && R.rendered[j + 1]) { drawnFit(pb2[j]); fitPage(pb2[j]); }
      }, 60);
    } catch (e) { }
  }

  (function dpInstall() {
    function interactive(el) {
      while (el && el !== document.body) {
        var t = (el.tagName || '').toLowerCase();
        if (t === 'button' || t === 'a' || t === 'input' || t === 'select' || t === 'textarea') return true;
        var c = (el.className && el.className.toString) ? el.className.toString() : '';
        if (/mv2-(menu|sheetmenu|bar|foot|quick|dur|qbtn|fbtn|fsbtn|pgdiv|track)/.test(c)) return true;
        el = el.parentElement;
      }
      return false;
    }
    document.addEventListener('click', function (e) {
      var stage = document.getElementById('mv2-stage');
      if (!stage || !stage.contains(e.target)) return;
      if (!stage.querySelector('.dp')) return;
      if (interactive(e.target)) return;
      dpImmersive(!document.documentElement.classList.contains('dp-imm'));
    }, true);
    function arm() {
      var st = document.getElementById('mv2-stage');
      if (!st) return false;
      if (!document.documentElement.classList.contains('dp-imm')) dpImmersive(true);
      return true;
    }
    var mo = new MutationObserver(function () { if (arm()) mo.disconnect(); });
    mo.observe(document.body, { childList: true, subtree: true });
    if (document.readyState !== 'loading') setTimeout(arm, 0);
  })();

  /* the sheet's real box decides the frame's coordinate space */
  function drawnFit(box) {
    try {
      var dp = box.querySelector('.dp');
      if (!dp) return;
      var sheet = box.closest ? box.closest('.mv2-sheet') : null;
      if (sheet) {
        sheet.classList.add('dp-on');
        /* the drawn page is already sized to the sheet: the app's page zoom would
           scale it past the screen, so it is neutralised for this page only */
        try { sheet.style.setProperty('transform', 'none', 'important'); } catch (e2) { }
      }
      var W = Math.round(box.clientWidth), H = Math.round(box.clientHeight);
      if (!W || !H) return;
      /* the frame is drawn in a fixed 360x660 design space and stretched to the
         sheet, so it can never be clipped by a sheet that is still settling;
         the text box is inset in the same proportion as the frame */
      var kx = W / 360, ky = H / 660;
      var body = dp.querySelector('.dp-body');
      if (body) {
        /* the insets live in CSS as percentages of the page, so they follow the
           sheet at every size instead of a measurement taken mid-layout */
        var fs = window.MIH_DP_FS || DP.fs, lh = window.MIH_DP_LH || DP.lh;
        body.style.setProperty('--dp-fs', fs + 'px');
        body.style.setProperty('--dp-lh', String(lh));
        /* a short page spreads its own lines over the text height the way the
           print does - the type size never changes, only the leading */
        try {
          var base = fs * lh;
          body.style.lineHeight = base + 'px';
          var avail = body.clientHeight, hh = body.scrollHeight;
          if (hh > 0 && hh < avail - 4 && !dp.classList.contains('dp-open')) {
            var lines = Math.max(1, Math.round(hh / base));
            var extra = (avail - hh) / lines;
            var newLH = Math.min(base + extra, fs * 1.9);
            body.style.lineHeight = newLH + 'px';
            /* spreading must never push a page past the paper */
            if (body.scrollHeight > avail) body.style.lineHeight = base + 'px';
          }
        } catch (e3) { }
      }
    } catch (e) { }
  }

  /* ---- 3a. page mode ---- */
  function pageInner(p) {
    if (window.MIH_DRAWN_ON !== false) { try { var dpv = drawnInner(p); if (dpv) return dpv; } catch (e) { } }
    /* the printed page: 604 Madinah pages, 15 fixed lines each, so the page is
       the page as printed and the fit only has to size 15 lines to the sheet */
    try {
      var L = window.MIH_LINES && window.MIH_LINES[p - 1];
      if (L && L.length === 15) {
        /* empty lines are the print's own breathing room (a short surah starts
           low on the page); they are dropped so the fit sizes the real lines */
        var lo = '', used = 0;
        for (var li = 0; li < 15; li++) {
          var tx = (L[li] || '').trim();
          if (!tx) continue;
          lo += '<div class="mv2-ln">' + esc(cleanText(tx)) + '</div>';
          used++;
        }
        if (used) return lo;
      }
    } catch (e) { }
    var d = data(), rg = pageRange(p), list = ayahList(rg[0], rg[1]);
    var out = '', lastS = 0;
    for (var i = 0; i < list.length; i++) {
      var x = list[i];
      if (x.s !== lastS) {
        if (x.a === 1) out += surahHead(x.s, x.s !== 1 && x.s !== 9);
        lastS = x.s;
      }
      out += ayahSpan(x);
    }
    return out;
  }

  var PCH = {}, FIT = {};
  function pageHTML(p) { if (!PCH[p]) PCH[p] = pageInner(p); return PCH[p]; }

  function buildPages() {
    mk('build-start');
    var d = data(), i, html = '';
    /* bare shells only: the paper, the text box and the page number are built
       when that page is first needed, so opening does not parse 604 pages */
    for (i = 1; i <= d.total; i++) html += '<div class="mv2-pg" data-p="' + i + '"></div>';
    R.el.stage.className = 'mv2-stage mv2-x';
    requestAnimationFrame(function () { syncPage(); });
    R.el.track.className = 'mv2-track';
    /* scroll mode pads the track down to clear the header; that padding must not
       survive the switch back, or the sheet sits 68px low and 68px short */
    R.el.track.style.paddingTop = '';
    R.el.track.innerHTML = html;
    R.el.pages = R.el.track.querySelectorAll('.mv2-pg');
    R.el.pbox = [];
    R.rendered = {};
    setPageWidth();
    mk('build-end');
  }

  function ensureShell(i) {
    var pg = R.el.pages && R.el.pages[i - 1];
    if (!pg) return null;
    if (!pg.firstChild) {
      pg.innerHTML = '<div class="mv2-sheet"><div class="mv2-ptext" data-p="' + i + '"></div>' +
        '<div class="mv2-pnum" dir="ltr"><span>' + arNum(i) + '</span><span class="mv2-psep">/</span><span>' + arNum(604) + '</span></div></div>';
    }
    return pg.querySelector('.mv2-ptext');
  }

  /* a printed line must stay on one rendered line: shrink the type until every
     one of the fifteen lines fits the sheet's width */
  function fitPrintedWidth(box) {
    if (box && box.querySelector && box.querySelector('.dp')) return;
    try {
      var lns = box.querySelectorAll('.mv2-ln');
      if (!lns.length) return;
      var fs = parseFloat(getComputedStyle(box).fontSize) || 16, guard = 0;
      while (guard++ < 60) {
        var over = false;
        for (var i = 0; i < lns.length; i++) {
          if (lns[i].scrollWidth > lns[i].clientWidth + 1) { over = true; break; }
        }
        if (!over) break;
        fs = fs - 0.5;
        if (fs < 9) break;
        box.style.fontSize = fs + 'px';
      }
    } catch (e) { }
  }

  function renderPageWindow(p, onlyP) {
    var lo = Math.max(1, p - 2), hi = Math.min(604, p + 2), i, box;
    var pb = R.el.pbox || [];
    for (var k in R.rendered) {
      var kk = +k;
      if (kk < lo || kk > hi) {
        var pgk = (R.el.pages || [])[kk - 1];
        if (pgk) pgk.innerHTML = '';       /* back to a bare shell, nothing kept in memory */
        pb[kk - 1] = null;
        delete R.rendered[kk];
      }
    }
    for (i = lo; i <= hi; i++) {
      if (R.rendered[i]) continue;
      box = ensureShell(i);
      if (!box) continue;
      pb[i - 1] = box;
      box.innerHTML = '<div class="mv2-pin">' + pageHTML(i) + '</div>';
      R.rendered[i] = 1;
      if (window.MIH_DRAWN_ON !== false) drawnFit(box);
      if (onlyP && i !== p) continue;   /* neighbours are fitted right after the first paint */
      fitPage(box);
      fitPrintedWidth(box);
      if (!window.__mv2fill) { window.__mv2fill = Math.round(performance.now()); mk('fill'); }
    }
  }

  /* text never gets cropped: shrink toward the floor first, then let that one
     page scroll inside itself rather than cut a line */
  /* the real height of the page's text: measured on its own wrapper, because
     scrollHeight is clamped to the box and a Range can be measured before the
     Quran font has loaded (that is what made the type tiny on a tall phone) */
  function contentH(box) {
    try {
      var pin = box.firstElementChild;
      if (pin && pin.className === 'mv2-pin') return pin.getBoundingClientRect().height || 0;
      var r = document.createRange();
      r.selectNodeContents(box);
      return r.getBoundingClientRect().height || 0;
    } catch (e) { return 0; }
  }

  /* fit both ways, per page, on the sheet's real height: the largest size at
     which the whole page still fits, then centre it. A page can never overflow
     the paper: if even the floor does not fit, the floor is used and the page
     scrolls inside itself rather than clip a line. */
  /* a phone changes the sheet size under us: the browser bar hides or shows,
     the app redraws its shell, the footer lands after the first paint. Every one
     of those moves the sheet, so the page on screen is measured again rather
     than keeping a fit that was computed for a different height. */
  function refitVisible() {
    if (!R || !R.el || !R.el.stage) return;
    if (R.mode !== 'page') return;
    setPageWidth();
    var pb = R.el.pbox || [];
    var lo = Math.max(1, R.page - 2), hi = Math.min(604, R.page + 2);
    for (var i = lo; i <= hi; i++) {
      var bx = pb[i - 1];
      if (bx && R.rendered[i]) { bx.style.paddingTop = '0px'; if (window.MIH_DRAWN_ON !== false) drawnFit(bx); fitPage(bx); }
    }
  }


  /* printed page, laid out by the container instead of by line-height: the type
     is chosen from the width only, and the vertical fill comes from distributing
     the lines in a column that is exactly the sheet's inner height. One pass. */
  function pageFillFlex(box) {
    if (R.mode !== 'page') return false;
    var lns = box.querySelectorAll('.mv2-ln');
    if (!lns.length) return false;
    var sheet = box.parentElement;
    var sr = sheet.getBoundingClientRect();
    var cs = getComputedStyle(sheet);
    /* the box already has the sheet's usable height; use exactly that, so the
       column cannot be taller than the paper */
    var innerH = Math.floor(box.clientHeight - 8) || Math.floor(sr.bottom - (parseFloat(cs.paddingBottom) || 0)
      - (sr.top + (parseFloat(cs.paddingTop) || 0)));
    if (innerH < 60) return false;
    var pin = lns[0].parentNode || box;
    pin.style.setProperty('display', 'flex', 'important');
    pin.style.setProperty('flex-direction', 'column', 'important');
    pin.style.setProperty('justify-content', 'space-between', 'important');
    pin.style.setProperty('height', innerH + 'px', 'important');
    box.style.setProperty('display', 'block', 'important');
    box.style.setProperty('height', innerH + 'px', 'important');
    box.style.setProperty('padding-top', '0px', 'important');
    box.style.setProperty('padding-bottom', '0px', 'important');
    box.style.setProperty('overflow-y', 'hidden', 'important');
    box.style.setProperty('overflow-x', 'hidden', 'important');
    box.style.setProperty('line-height', '1.45', 'important');
    var maxW = box.clientWidth - 1;
    /* the size is found by halving, not by stepping: a quarter-pixel walk over
       thirty sizes was the slow part of coming back from the vertical view */
    function ok(sz) {
      box.style.fontSize = sz + 'px';
      for (var i = 0; i < lns.length; i++) {
        if (lns[i].scrollWidth > maxW - 4) return false;
      }
      var total = 0;
      for (var j = 0; j < lns.length; j++) total += lns[j].getBoundingClientRect().height;
      return total <= innerH;
    }
    var lo = 8, hi = 34, best = 8;
    if (ok(hi)) { best = hi; }
    else {
      for (var it = 0; it < 7; it++) {
        var mid = (lo + hi) / 2;
        if (ok(mid)) { best = mid; lo = mid; } else { hi = mid; }
      }
      best = Math.floor(best * 4) / 4;
      box.style.fontSize = best + 'px';
      if (!ok(best)) { best = Math.floor((best - 0.25) * 4) / 4; box.style.fontSize = best + 'px'; }
    }
    var size = best, pad = 0;
    /* the frame margin is the real test: grow the type while every line still
       keeps at least 12px of clear ink on both sides of the sheet */
    try {
      var grown = 0;
      while (grown++ < 40) {
        var trial = size + 0.25;
        box.style.fontSize = trial + 'px';
        var pg = box.parentElement.getBoundingClientRect();
        var minL = 1e9, maxR = -1e9, tot = 0;
        for (var q1 = 0; q1 < lns.length; q1++) {
          var qr = lns[q1].getBoundingClientRect();
          if (!qr.width) continue;
          if (qr.left < minL) minL = qr.left;
          if (qr.right > maxR) maxR = qr.right;
          tot += qr.height;
        }
        var mL = minL - pg.left, mR = pg.right - maxR;
        if (Math.min(mL, mR) < 12 || tot > innerH) { box.style.fontSize = size + 'px'; break; }
        size = trial;
      }
    } catch (e) { box.style.fontSize = size + 'px'; }

    /* self-check: if the sheet narrowed after this pass (the app re-renders the
       view under us), the type chosen for the wider frame still overflows. Scale
       it to the width we actually have and repeat until the widest line fits. */
    try {
      for (var att = 0; att < 4; att++) {
        var widest = 0, mw2 = box.clientWidth - 5;
        for (var z0 = 0; z0 < lns.length; z0++) {
          var sw0 = lns[z0].scrollWidth;
          if (sw0 > widest) widest = sw0;
        }
        if (!widest || widest <= mw2 || mw2 < 40) break;
        var cur0 = parseFloat(box.style.fontSize) || size;
        var nxt = Math.floor((cur0 * mw2 / widest) * 4) / 4;
        if (nxt >= cur0) nxt = Math.floor((cur0 - 0.5) * 4) / 4;
        if (nxt < 8) nxt = 8;
        box.style.fontSize = nxt + 'px';
        size = nxt;
        if (nxt <= 8) break;
      }
    } catch (e2) { }
    box.__fw = box.clientWidth;
    FIT[box.__fkey || 'page'] = { fs: size, pad: pad, ov: 'hidden' };
    return true;
  }

  function fitPage(box) {
    if (box && box.querySelector && box.querySelector('.dp')) return;
    if (pageFillFlex(box)) return;
    var base = FS_PX[S.fs] || 25, i, mid, h, best;
    var floor = 9, cap = Math.round(base * 2.6);
    /* the same page at the same sheet height always fits the same way, so a
       re-render (the app redraws its shell) reuses the answer instead of
       measuring the page again; a resize changes the key and refits */
    var fkey = (box.getAttribute('data-p') || '0') + ':' + Math.round(box.clientWidth) + 'x' + Math.round(box.clientHeight) + ':' + base
      + ':p' + (R.mode === 'page' ? 1 : 0);
    var fc = FIT[fkey];
    if (fc) { box.style.fontSize = fc.fs + 'px'; box.style.paddingTop = fc.pad + 'px'; box.style.overflowY = fc.ov; return; }
    box.style.paddingTop = '0px';
    box.style.overflowY = 'hidden';
    /* in page mode the level multiplies the fitted page: level 1 is the fit, and
       each step up enlarges the type past the sheet so the page pans inside
       itself (the same effect as pinching). Scroll mode keeps the plain size. */

    var lvlF = R.mode === 'page' ? ([1, 1, 1.07, 1.15, 1.24][S.fs] || 1) : 1;
    /* clearance over the last pixel: the block ends 5% short of the sheet so the
       lines keep air between them instead of touching */
    var avail = Math.round((box.clientHeight - 4) * lvlF * 0.95);
    if (!avail || avail < 20) return;
    box.style.fontSize = base + 'px';
    var lo = floor, hi = cap;
    best = floor;
    for (i = 0; i < 7; i++) {
      mid = Math.round((lo + hi) / 2);
      box.style.fontSize = mid + 'px';
      h = contentH(box);
      if (h <= avail) { best = mid; lo = mid + 1; } else { hi = mid - 1; }
      if (lo > hi) break;
    }
    /* the search can stop a step or two short (line breaks move in jumps);
       grow while it still fits so the page really fills the sheet */
    var grew = 0;
    box.style.fontSize = best + 'px';
    while (best < cap && grew < 8) {
      box.style.fontSize = (best + 1) + 'px';
      if (contentH(box) <= avail) { best++; grew++; } else { box.style.fontSize = best + 'px'; break; }
    }
    /* line breaks move in whole steps, so a whole-pixel size can leave a gap;
       a quarter-pixel of growth at a time closes most of it */
    var frac = best;
    for (var q = 1; q <= 4; q++) {
      box.style.fontSize = (best + q * 0.25) + 'px';
      if (contentH(box) <= avail) frac = best + q * 0.25; else break;
    }
    box.style.fontSize = frac + 'px';
    h = contentH(box);
    /* a page that still does not fit at the floor scrolls inside itself: no
       line is ever cut at the paper's edge */
    if (h > avail + 1) {
      box.style.overflowY = 'auto'; box.style.paddingTop = '0px';
      FIT[fkey] = { fs: best, pad: 0, ov: 'auto' };
      return;
    }
    /* printed pages: a line that would wrap must not wrap, so the type comes
       down until all fifteen lines fit the width as well as the height */
    try {
      var lns = box.querySelectorAll('.mv2-ln');
      if (lns.length) {
        var guard = 0;
        while (guard++ < 90) {
          var over = false;
          for (var ii = 0; ii < lns.length; ii++) {
            if (lns[ii].scrollWidth > lns[ii].clientWidth + 1) { over = true; break; }
          }
          if (!over) break;
          frac = Math.max(9, frac - 0.5);
          box.style.fontSize = frac + 'px';
        }
        h = contentH(box);
      }
    } catch (e) { }
    /* a short printed page must still fill the sheet: grow the type up to 1.4x
       the fifteen-line size, then put the rest of the height into leading */
    try {
      var plns = box.querySelectorAll('.mv2-ln');
      if (R.mode === 'page' && plns.length && plns.length < 15) {
        var fsz = parseFloat(getComputedStyle(box).fontSize) || 16;
        var maxF = Math.min(fsz * 1.4, fsz * (15 / plns.length) * 0.95);
        var grow = 0;
        while (fsz < maxF - 0.1 && grow++ < 200) {
          var nf = Math.min(maxF, fsz + 0.25);
          box.style.fontSize = nf + 'px';
          var overW = false;
          for (var wi = 0; wi < plns.length; wi++) {
            if (plns[wi].scrollWidth > plns[wi].clientWidth + 1) { overW = true; break; }
          }
          if (overW) { box.style.fontSize = fsz + 'px'; break; }
          fsz = nf;
        }
        var want = Math.floor((box.clientHeight - 2) / plns.length);
        var cur = parseFloat(getComputedStyle(box).lineHeight) || 0;
        if (want > cur) {
          box.style.lineHeight = want + 'px';
          var g3 = 0;
          while (g3++ < 80 && contentH(box) > box.clientHeight - 1 && want > cur) {
            want -= 1;
            box.style.lineHeight = want + 'px';
          }
          if (contentH(box) > box.clientHeight - 1) box.style.lineHeight = cur + 'px';
        }
      }
    } catch (e) { }
    /* page mode must never scroll: if a sliver of overflow is left, the type
       comes down by a fraction until the last line sits inside the sheet */
    try {
      if (R.mode === 'page') {
        var g2 = 0;
        while (g2++ < 120 && contentH(box) > box.clientHeight - 1) {
          frac = Math.max(8, frac - 0.25);
          box.style.fontSize = frac + 'px';
          if (frac <= 8) break;
        }
        if (contentH(box) <= box.clientHeight - 1) box.style.overflowY = 'hidden';
        /* still over at the floor: bring the lines a little closer */
        if (contentH(box) > box.clientHeight - 1) {
          var lhNow = 1.85;
          while (lhNow > 1.35 && contentH(box) > box.clientHeight - 1) {
            lhNow = Math.round((lhNow - 0.03) * 100) / 100;
            box.style.lineHeight = lhNow;
          }
        }
      }
    } catch (e) { }
    /* a full fifteen-line page: whatever height is left after the type is set
       goes into the leading, so the sheet is filled instead of ending in a gap */
    try {
      if (R.mode === 'page') {
        var flns = box.querySelectorAll('.mv2-ln');
        if (flns.length) {
          var gap = Math.round(box.clientHeight - contentH(box));
          if (gap >= 4) {
            var lh0 = parseFloat(getComputedStyle(box).lineHeight) || 0;
            var add = Math.floor(gap / flns.length);
            var g4 = 0;
            while (add > 0 && g4++ < 60) {
              box.style.lineHeight = (lh0 + add) + 'px';
              if (contentH(box) <= box.clientHeight - 1) break;
              add -= 1;
            }
            if (contentH(box) > box.clientHeight - 1) box.style.lineHeight = lh0 + 'px';
          }
        }
      }
    } catch (e) { }
    /* no top padding: the text starts at the top of the sheet, and the fit has
       already grown the type to use the height, so nothing floats in the middle */
    var pad = 0;
    box.style.paddingTop = '0px';
    FIT[fkey] = { fs: frac, pad: pad, ov: 'hidden' };
  }

  /* page geometry: in an RTL scroller the start (page 1) is the right edge and
     scrollLeft runs 0 .. -(n-1)*width. Pages are exactly one stage wide, so the
     position of a page is arithmetic, not a measurement - no drift, no snapping
     to a neighbour. */
  function setPageWidth() {
    var st = R.el.stage;
    if (!st) return;
    var w = st.clientWidth;
    if (!w) return;
    if (R.pw === w && R.pwDone) return;
    R.pw = w; R.pwDone = true;
    R.el.root.style.setProperty('--mv2-pw', w + 'px');
    var list = st.querySelectorAll('.mv2-pg');
    for (var i = 0; i < list.length; i++) {
      list[i].style.width = w + 'px';
      list[i].style.flexBasis = w + 'px';
    }
  }

  function pageWidth() {
    if (!R || !R.el || !R.el.stage) return 0;
    var w = R.el.stage.clientWidth;
    if (w) return w;
    var pg = R.el.track.querySelector('.mv2-pg');
    return pg ? pg.getBoundingClientRect().width : 0;
  }

  function goToPage(p, instant) {
    p = Math.max(1, Math.min(604, p));
    R.page = p;
    renderPageWindow(p);
    setPageWidth();
    var st = R.el.stage, w = pageWidth();
    if (!w) return;
    var target = -((p - 1) * w);
    /* a programmatic move must not be read back as a user scroll: lock the
       scroll handler until the page has settled */
    R.lock = Date.now() + (instant || reduced() ? 160 : 700);
    if (instant || reduced()) st.scrollLeft = target;
    else st.scrollTo({ left: target, behavior: 'smooth' });
    /* the arithmetic target can land a page or more off when the sheets change
       width under us; align to the page's real box after the move settles, so the
       sheet on screen is always the page the header prints */
    var alignTo = function () {
      if (R.page !== p || !document.getElementById('mv2')) return;
      var pg = (R.el.pages || [])[p - 1];
      if (!pg || !pg.firstChild) return;
      var sr = st.getBoundingClientRect(), pr = pg.getBoundingClientRect();
      var d = pr.left - sr.left;
      if (Math.abs(d) > 3) st.scrollLeft = st.scrollLeft + d;
    };
    setTimeout(alignTo, instant || reduced() ? 0 : 520);
    setTimeout(alignTo, 950);
    paintChrome();
    scheduleRemember();
  }

  function currentPage() {
    var st = R.el.stage, w = pageWidth();
    if (!w) return R.page;
    var p = Math.round(-st.scrollLeft / w) + 1;
    p = Math.max(1, Math.min(604, p));
    /* arithmetic alone drifts: the sheets carry margins, so the page nearest the
       frame's edge is the truth. Check the neighbours of the estimate only. */
    var pgs = R.el.pages;
    if (!pgs || !pgs.length) return p;
    try {
      var sr = st.getBoundingClientRect(), best = p, bd = 1e9;
      for (var i = Math.max(1, p - 3); i <= Math.min(604, p + 3); i++) {
        var r = pgs[i - 1].getBoundingClientRect();
        var d = Math.abs(r.left - sr.left);
        if (d < bd) { bd = d; best = i; }
      }
      return best;
    } catch (e) { return p; }
  }

  /* ---- 3b. flow mode ---- */
  function buildFlow() {
    /* the juz follows the page he is on: a juz left over from an earlier open
       built a range that ran out early and left a screen of white after it */
    if (R.page) R.juz = Math.max(1, Math.min(30, juzOfPage(R.page)));
    var d = data(), rg = juzRange(R.juz), list = ayahList(rg[0], rg[1]);
    /* switching modes must feel instant, so the page he is on is built and put
       on screen first and the rest of the juz follows in the background */
    var cur = R.page || pageOf(rg[0].s, rg[0].a);
    var pages = {}, order = [];
    for (var k = 0; k < list.length; k++) {
      var pk = pageOf(list[k].s, list[k].a);
      if (!pages[pk]) { pages[pk] = []; order.push(pk); }
      pages[pk].push(list[k]);
    }
    function block(arr, prevPage) {
      var out = '', lastS = 0, open = false, lastP = prevPage || 0;
      for (var i2 = 0; i2 < arr.length; i2++) {
        var x = arr[i2];
        var xp = pageOf(x.s, x.a);
        if (lastP && xp !== lastP) {
          if (open) out += '</p>';
          out += '<div class="mv2-pgdiv" data-p="' + xp + '"><span>' + arNum(xp) + '</span></div>';
          if (open) out += '<p class="mv2-run">';
        }
        lastP = xp;
        if (x.s !== lastS) {
          if (open) out += '</p>';
          out += surahHead(x.s, x.a === 1 && x.s !== 1 && x.s !== 9);
          out += '<p class="mv2-run">';
          open = true;
          lastS = x.s;
        }
        out += ayahSpan(x);
      }
      if (open) out += '</p>';
      return out;
    }
    R.el.stage.className = 'mv2-stage mv2-y';
    R.el.track.className = 'mv2-track';
    var firstHtml = block(pages[cur] || list.slice(0, 40), 0);
    R.el.track.innerHTML = '<div class="mv2-juzmark">' + esc(T('الجزء', 'Juz')) + ' ' + arNum(R.juz) + '</div>' + firstHtml;
    R.flowJuz = R.juz;
    try {
      var barH = (document.querySelector('#mv2 .mv2-bar') || {}).offsetHeight || 0;
      R.el.track.style.paddingTop = (barH ? barH + 10 : 16) + 'px';
    } catch (e) { }
    /* restore where he was reading, before the rest of the juz arrives */
    try {
      if (R.flowScroll && Math.abs(R.flowScroll.page - cur) < 2) R.el.stage.scrollTop = R.flowScroll.top || 0;
      else R.el.stage.scrollTop = 0;
    } catch (e) { }
    paintChrome();
    /* the remaining pages of the juz, appended in idle time */
    var rest = order.filter(function (p) { return p !== cur; });
    rest.sort(function (a, b) { return Math.abs(a - cur) - Math.abs(b - cur); });
    var idx = 0, before = true;
    (function more() {
      if (idx >= rest.length) return;
      var pnum = rest[idx++];
      var html = block(pages[pnum], 0);
      try {
        if (pnum < cur) R.el.track.insertAdjacentHTML('afterbegin', html);
        else R.el.track.insertAdjacentHTML('beforeend', html);
      } catch (e) { }
      setTimeout(more, 0);
    })();
    /* remember where he is in the vertical view so a mode switch comes back to it */
    try {
      if (!R.flowScrollBound) {
        R.flowScrollBound = true;
        R.el.stage.addEventListener('scroll', function () {
          if (R.mode !== 'flow') return;
          R.flowScroll = { page: R.page || 1, top: R.el.stage.scrollTop };
        }, { passive: true });
      }
    } catch (e) { }
  }

  /* continuous reading: the next juz is appended when he nears the end, so the
     pages follow one another and the track never runs out mid-page */
  function appendNextJuz() {
    try {
      if (!R.el.track || !R.flowJuz || R.flowJuz >= 30 || R.flowBusy) return;
      R.flowBusy = true;
      var j = R.flowJuz + 1, rg = juzRange(j), list = ayahList(rg[0], rg[1]);
      var out = '', lastS = 0, open = false, lastP = 0;
      for (var i = 0; i < list.length; i++) {
        var x = list[i];
        var xp = pageOf(x.s, x.a);
        if (lastP && xp !== lastP) {
          if (open) { out += '</p>'; }
          out += '<div class="mv2-pgdiv" data-p="' + xp + '"><span>' + arNum(xp) + '</span></div>';
          if (open) { out += '<p class="mv2-run">'; }
        }
        lastP = xp;
        if (x.s !== lastS) {
          if (open) { out += '</p>'; open = false; }
          out += surahHead(x.s, x.a === 1 && x.s !== 1 && x.s !== 9);
          out += '<p class="mv2-run">';
          open = true;
          lastS = x.s;
        }
        out += ayahSpan(x);
      }
      if (open) out += '</p>';
      R.el.track.insertAdjacentHTML('beforeend',
        '<div class="mv2-pgdiv" data-juz="' + j + '"><span>' + esc(T('الجزء', 'Juz')) + ' ' + arNum(j) + '</span></div>' + out);
      R.flowJuz = j;
    } catch (e) { } finally { R.flowBusy = false; }
  }

  /* ---- 3c. chrome ---- */
  /* the page the reader is really showing wins over any stored number: the
     header, the surah name and the footer must never disagree */
  function syncPage() {
    try {
      if (R.mode !== 'page' || !R.el.stage) return;
      var st = R.el.stage, b = st.getBoundingClientRect(), mid = b.left + b.width / 2, best = null, bd = 1e9;
      var pgs = st.querySelectorAll('.mv2-pg');
      for (var i = 0; i < pgs.length; i++) {
        var r = pgs[i].getBoundingClientRect();
        if (!r.width) continue;
        var d = Math.abs((r.left + r.width / 2) - mid);
        if (d < bd) { bd = d; best = pgs[i]; }
      }
      if (!best) return;
      var p = parseInt(best.getAttribute('data-p'), 10);
      if (p && p >= 1 && p <= 604 && p !== R.page) {
        R.page = p; R.cur = pageRange(p)[0]; renderPageWindow(p); paintChrome(); scheduleRemember();
      }
    } catch (e) { }
  }

  function paintChrome() {
    if (!R.el.sura) return;
    var d = data();
    var p = R.mode === 'page' ? R.page : pageOf(R.cur.s, R.cur.a);
    /* the header follows the page on screen; R.cur can still hold the ayah the
       reader opened on while the deferred build moves the page under it */
    var hdrS = R.mode === 'page' ? pageRange(R.page)[0].s : (R.cur.s || 1);
    R.el.sura.textContent = T('سورة ', 'Surah ') + d.name(hdrS);
    /* one page number only, printed under the sheet; the header carries the juz */
    R.el.sub.textContent = T('الجزء ', 'Juz ') + arNum(R.mode === 'page' ? juzOfPage(p) : R.juz);
    R.el.pos.textContent = arNum(p) + ' / ' + arNum(d.total);
    try {
      var qfx = document.getElementById('mv2-qfs');
      if (qfx) qfx.textContent = R.mode === 'page' ? T('ملء الصفحة', 'Fill page') : arNum(S.fs);
    } catch (e) { }
    var mp = document.getElementById('mv2-mpage'), mf = document.getElementById('mv2-mflow');
    if (mp) mp.setAttribute('aria-pressed', R.mode === 'page' ? 'true' : 'false');
    if (mf) mf.setAttribute('aria-pressed', R.mode === 'flow' ? 'true' : 'false');
    paintAuto();
  }

  function reduced() {
    try { return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }

  function scheduleRemember() {
    clearTimeout(R.rememberT);
    R.rememberT = setTimeout(remember, 500);
  }
  function remember() {
    var p = R.mode === 'page' ? R.page : pageOf(R.cur.s, R.cur.a);
    S.last = { page: p, s: R.cur.s, a: R.cur.a };
    saveS();
    try {
      MIH.state.lastRead = { s: R.cur.s, a: R.cur.a, at: Date.now() };
      MIH.state.lastView = R.mode === 'page'
        ? { mode: 'page', page: p }
        : { mode: 'flow', s: R.cur.s, a: R.cur.a };
      if (MIH.save) MIH.save();
    } catch (e) { }
  }

  /* the ayah at the top of the reading area, and how far into the view it sits */
  /* the ayah under the eye: the first line in view, and on that line the ayah
     that starts it (rightmost, because the text runs right to left). Two ayahs
     often share a line, so the line decides, not the individual box. */
  function topAyah() {
    var st = R.el.stage, b = st.getBoundingClientRect();
    var nodes = st.querySelectorAll('.mv2-ay'), i, r, lineTop = null;
    for (i = 0; i < nodes.length; i++) {
      r = nodes[i].getBoundingClientRect();
      if (r.bottom > b.top + 1 && r.top >= b.top - 6) {
        if (lineTop === null || r.top < lineTop) lineTop = r.top;
      }
    }
    if (lineTop === null) return null;
    var best = null;
    for (i = 0; i < nodes.length; i++) {
      r = nodes[i].getBoundingClientRect();
      if (Math.abs(r.top - lineTop) > 6) continue;
      if (!best || r.right > best.right) best = { el: nodes[i], right: r.right, off: r.top - b.top };
    }
    if (!best) return null;
    return { s: parseInt(best.el.getAttribute('data-s'), 10), a: parseInt(best.el.getAttribute('data-a'), 10), off: best.off };
  }

  function anchorTo(s, a, off) {
    var st = R.el.stage;
    var el = st.querySelector('.mv2-ay[data-s="' + s + '"][data-a="' + a + '"]');
    if (!el) return;
    var b = st.getBoundingClientRect(), r = el.getBoundingClientRect();
    st.scrollTop += (r.top - b.top) - (off == null ? 6 : off);
  }

  /* ============================ 4. AUTO ================================== */
  function juzSecondsLeft() {
    if (R.mode === 'page') return Math.max(0, (juzLastPage(R.juz) - R.page + 1) * R.auto.secPerPage - R.auto.pageAcc);
    var st = R.el.stage, max = Math.max(1, st.scrollHeight - st.clientHeight);
    return Math.max(0, (max - st.scrollTop) / Math.max(0.000001, R.auto.pxPerMs) / 1000);
  }

  function deriveSpeed() {
    if (R.mode === 'flow') {
      var st = R.el.stage;
      var range = Math.max(1, st.scrollHeight - st.clientHeight);
      R.auto.pxPerMs = range / (S.juzMin * 60000);
    } else {
      /* the real page count of THIS juz, not an assumed twenty */
      R.auto.secPerPage = (S.juzMin * 60) / Math.max(1, pagesInJuz(R.juz));
    }
  }

  function fmt(sec) {
    sec = Math.max(0, Math.round(sec));
    var m = Math.floor(sec / 60), s = sec % 60;
    return arNum(m) + ':' + (s < 10 ? '0' : '') + arNum(s);
  }

  function paintAuto() {
    if (!R.el.abar) return;
    var on = R.auto.on;
    R.el.abar.hidden = !on;
    if (!on) { if (R.el.pause) R.el.pause.hidden = true; return; }
    if (R.el.apBtn) R.el.apBtn.textContent = R.auto.paused ? '\u25B6' : '\u23F8';
    if (R.el.rem) R.el.rem.textContent = fmt(juzSecondsLeft());
    if (R.el.dur && +R.el.dur.value !== S.juzMin) R.el.dur.value = String(S.juzMin);
    if (R.el.durLab) R.el.durLab.textContent = arNum(S.juzMin) + ' ' + T('د', 'min');
    if (R.el.pause) R.el.pause.hidden = !R.auto.paused;
  }

  function wakeLock(on) {
    try {
      if (on) {
        if (!('wakeLock' in navigator) || R.auto.wake) return;
        navigator.wakeLock.request('screen').then(function (s) {
          R.auto.wake = s;
          try { s.addEventListener('release', function () { R.auto.wake = null; }); } catch (e) { }
        }).catch(function () { });
      } else if (R.auto.wake) {
        var w = R.auto.wake; R.auto.wake = null;
        try { w.release(); } catch (e) { }
      }
    } catch (e) { }
  }

  function autoStart() {
    if (R.mode === 'page') return;
    if (!R.auto.on) {
      R.auto.on = true; R.auto.acc = 0; R.auto.pageAcc = 0;
      deriveSpeed();
    }
    R.auto.paused = false;
    R.auto.last = 0;
    if (R.auto.raf) cancelAnimationFrame(R.auto.raf);
    R.auto.raf = requestAnimationFrame(tick);
    wakeLock(true);
    paintAuto();
  }

  function autoPause() {
    R.auto.paused = true;
    if (R.auto.raf) { cancelAnimationFrame(R.auto.raf); R.auto.raf = 0; }
    wakeLock(false);
    paintAuto();
  }

  function autoStop() {
    R.auto.on = false; R.auto.paused = false;
    if (R.auto.raf) { cancelAnimationFrame(R.auto.raf); R.auto.raf = 0; }
    clearTimeout(R.auto.resumeT);
    wakeLock(false);
    paintAuto();
  }

  function tick(ts) {
    if (!R.auto.on || R.auto.paused) return;
    /* page mode never advances on its own: one page, one size, no timer */
    if (R.mode === 'page') { autoStop(); return; }
    if (!R.auto.last) R.auto.last = ts;
    var dt = Math.min(120, Math.max(0, ts - R.auto.last));
    R.auto.last = ts;
    if (R.mode === 'flow') {
      var st = R.el.stage, max = Math.max(0, st.scrollHeight - st.clientHeight);
      R.auto.acc += R.auto.pxPerMs * dt;
      var whole = Math.floor(R.auto.acc);
      if (whole > 0) {
        R.auto.acc -= whole;
        st.scrollTop = Math.min(max, st.scrollTop + whole);
      }
      /* the last step is fractional, so compare the distance left, not the
         rounded scroll position: within 2px of the end is the end */
      if (max - st.scrollTop < 2) { endOfScope(); return; }
    } else {
      R.auto.pageAcc += dt / 1000;
      if (R.auto.pageAcc >= R.auto.secPerPage) {
        R.auto.pageAcc = 0;
        var nx = R.page + 1;
        if (nx > 604 || nx > juzLastPage(R.juz)) { endOfScope(); return; }
        goToPage(nx);
      }
    }
    paintAuto();
    R.auto.raf = requestAnimationFrame(tick);
  }

  function endOfScope() {
    if (S.endOfJuz === 'next' && R.juz < 30) {
      var j = R.juz + 1;
      autoStop();
      if (R.mode === 'page') { R.juz = j; goToPage(juzFirstPage(j)); deriveSpeed(); }
      else { R.juz = j; buildFlow(); }
      paintChrome();
      autoStart();
    } else {
      autoPause();
      if (MIH.toast) MIH.toast(T('انتهى الجزء', 'Juz finished'));
    }
  }

  /* ============================ BOOT / BINDING ============================ */
  function html(param) {
    /* the app re-renders the view with the route it captured earlier, which can
       drag him back to the page he opened on; the address bar is the truth */
    try {
      var hp = routeParam(location.hash);
      if (hp && hp !== String(param || '')) param = hp;
    } catch (e) { }
    var parts = String(param || '').split('/');
    loadS();
    R = newReader();
    R.resume = true;
    if (parts[0] === 'page' && parseInt(parts[1], 10)) { R.mode = 'page'; R.page = parseInt(parts[1], 10); R.resume = false; }
    else if (parts[0] === 'flow' && parseInt(parts[1], 10)) {
      R.mode = 'flow';
      R.flowS = Math.max(1, Math.min(114, parseInt(parts[1], 10)));
      R.flowA = Math.max(1, parseInt(parts[2], 10) || 1);
      R.resume = false;
    }
    else { R.mode = S.mode; }
    R.page = Math.max(1, Math.min(604, R.page));
    if (R.mode === 'flow') {
      var seed = R.flowS ? { s: R.flowS, a: R.flowA } : { s: S.last.s || 1, a: S.last.a || 1 };
      R.juz = Math.max(1, Math.min(30, juzOfPage(pageOf(seed.s, seed.a))));
    } else {
      /* the page is the truth: opening at page 100 must put the reader in that
         page's juz, or the juz-end stop and the remaining time are wrong */
      R.juz = Math.max(1, Math.min(30, juzOfPage(R.page)));
    }
    return '' +
      '<div id="mv2" data-mode="' + R.mode + '" data-route="' + esc(param) + '" style="--mv2-fs:' + (FS_PX[S.fs] || 25) + 'px;--mv2-uscale:1">' +
        '<div class="mv2-bar">' +
          '<button class="mv2-ico" data-mv2="back" aria-label="' + esc(T('رجوع', 'Back')) + '">\u2039</button>' +
          '<div class="mv2-title"><span class="mv2-sura" id="mv2-sura"></span><span class="mv2-sub" id="mv2-sub"></span></div>' +
          '<button class="mv2-ico" data-mv2="menu" aria-label="' + esc(T('القائمة', 'Menu')) + '">\u22EE</button>' +
        '</div>' +
        '<div class="mv2-stage mv2-x" id="mv2-stage"><div class="mv2-track" id="mv2-track"></div>' +
          '<div class="mv2-auto" id="mv2-abar" hidden>' +
            '<button class="mv2-ab mv2-main" data-mv2="ap" id="mv2-ap">\u23F8</button>' +
            '<button class="mv2-ab" data-mv2="ac" aria-label="' + esc(T('إلغاء', 'Cancel')) + '">\u2715</button>' +
            '<span class="mv2-rem" id="mv2-rem">0:00</span>' +
            '<input class="mv2-dur" id="mv2-dur" type="range" min="10" max="40" step="1" value="' + S.juzMin + '">' +
            '<span class="mv2-rem" id="mv2-durlab" style="min-width:34px">' + arNum(S.juzMin) + ' ' + T('د', 'min') + '</span>' +
            '<button class="mv2-ab" data-mv2="ah" aria-label="' + esc(T('إخفاء', 'Hide')) + '">\u2304</button>' +
          '</div>' +
          '<div class="mv2-pause" id="mv2-pause" hidden><span>\u23F8</span></div>' +
        '</div>' +
        '<div class="mv2-foot">' +
          '<div class="mv2-modes" role="group" aria-label="' + esc(T('وضع القراءة', 'Reading mode')) + '">' +
            '<button class="mv2-fbtn mv2-mseg" data-mv2="mode-page" id="mv2-mpage" aria-pressed="false">' + esc(T('أفقي', 'Page')) + '</button>' +
            '<button class="mv2-fbtn mv2-mseg" data-mv2="mode-flow" id="mv2-mflow" aria-pressed="false">' + esc(T('عمودي', 'Scroll')) + '</button>' +
          '</div>' +
          '<span class="mv2-pos" id="mv2-pos"></span>' +
          '<button class="mv2-fbtn" data-mv2="auto" id="mv2-autoBtn" aria-pressed="false">' + esc(T('تلقائي', 'Auto')) + '</button>' +
        '</div>' +
        '<div class="mv2-quick">' +
          '<span class="mv2-qlab">' + esc(T('حجم الخط', 'Font')) + '</span>' +
          '<button class="mv2-qb" data-mv2="fs-down" aria-label="-">\u2212</button>' +
          '<span class="mv2-qv" id="mv2-qfs">' + (R.mode === 'page' ? esc(T('ملء الصفحة', 'Fill page')) : arNum(S.fs)) + '</span>' +
          '<button class="mv2-qb" data-mv2="fs-up" aria-label="+">+</button>' +
          '<span class="mv2-qsep"></span>' +
          '<span class="mv2-qlab">' + esc(T('المدة', 'Duration')) + '</span>' +
          '<button class="mv2-qb" data-mv2="dur-down" aria-label="-">\u2212</button>' +
          '<span class="mv2-qv" id="mv2-qdur">' + arNum(S.juzMin) + ' ' + esc(T('د', 'min')) + '</span>' +
          '<button class="mv2-qb" data-mv2="dur-up" aria-label="+">+</button>' +
        '</div>' +
        '<div class="mv2-veil" id="mv2-veil" data-mv2="veil" hidden></div>' +
        '<div class="mv2-sheetmenu" id="mv2-menu" hidden>' + menuHtml() + '</div>' +
      '</div>';
  }

  function menuHtml() {
    var d = data(), i, opts = '', sopts = '';
    for (i = 1; i <= 30; i++) opts += '<option value="' + i + '"' + (i === R.juz ? ' selected' : '') + '>' + esc(T('الجزء ', 'Juz ')) + arNum(i) + '</option>';
    for (i = 1; i <= 114; i++) sopts += '<option value="' + i + '"' + (i === (R.cur.s || 1) ? ' selected' : '') + '>' + arNum(i) + ' · ' + esc(d.name(i)) + '</option>';
    return '' +
      '<div class="mv2-mrow"><span class="mv2-mlab">' + esc(T('الوضع', 'Mode')) + '</span>' +
        '<span class="mv2-seg"><button data-mv2="m-page" aria-pressed="' + (R.mode === 'page') + '">' + esc(T('صفحات', 'Pages')) + '</button>' +
        '<button data-mv2="m-flow" aria-pressed="' + (R.mode === 'flow') + '">' + esc(T('تمرير', 'Scroll')) + '</button></span></div>' +
      '<div class="mv2-mrow"><span class="mv2-mlab">' + esc(T('حجم الخط', 'Font size')) + '</span>' +
        '<button class="mv2-fsbtn" data-mv2="fs-down">\u2212</button>' +
        '<span class="mv2-mval" id="mv2-fslab">' + arNum(S.fs) + ' / ' + arNum(5) + '</span>' +
        '<button class="mv2-fsbtn" data-mv2="fs-up">+</button></div>' +
      '<div class="mv2-mrow"><span class="mv2-mlab">' + esc(T('القفز إلى جزء', 'Jump to juz')) + '</span>' +
        '<select class="mv2-sel" id="mv2-juzsel">' + opts + '</select></div>' +
      '<div class="mv2-mrow"><span class="mv2-mlab">' + esc(T('القفز إلى سورة', 'Jump to surah')) + '</span>' +
        '<select class="mv2-sel" id="mv2-surasel">' + sopts + '</select></div>' +
      '<div class="mv2-mrow"><span class="mv2-mlab">' + esc(T('القفز إلى صفحة', 'Jump to page')) + '</span>' +
        '<input class="mv2-inp" id="mv2-pageinp" type="number" min="1" max="604" inputmode="numeric" placeholder="1-604">' +
        '<button class="mv2-fsbtn" data-mv2="page-go">\u21B5</button></div>' +
      '<div class="mv2-mrow"><span class="mv2-mlab">' + esc(T('مدة الجزء', 'Juz duration')) + '</span>' +
        '<input class="mv2-dur" id="mv2-dur2" type="range" min="10" max="40" step="1" value="' + S.juzMin + '">' +
        '<span class="mv2-mval" id="mv2-dur2lab">' + arNum(S.juzMin) + ' ' + T('د', 'min') + '</span></div>' +
      '<div class="mv2-mrow"><span class="mv2-mlab">' + esc(T('عند نهاية الجزء', 'At the end of a juz')) + '</span>' +
        '<span class="mv2-seg"><button data-mv2="e-stop" aria-pressed="' + (S.endOfJuz === 'stop') + '">' + esc(T('توقف', 'Stop')) + '</button>' +
        '<button data-mv2="e-next" aria-pressed="' + (S.endOfJuz === 'next') + '">' + esc(T('الجزء التالي', 'Next juz')) + '</button></span></div>' +
      '<div class="mv2-mrow"><span class="mv2-mlab">' + esc(T('موضعي', 'My position')) + '</span>' +
        '<button class="mv2-fsbtn" data-mv2="mark" style="width:auto;padding:0 12px">' + esc(T('احفظ', 'Save')) + '</button></div>' +
      '' +
      '<p class="mv2-note">' + esc(T('النص العثماني: مشروع تنزيل (CC BY 3.0) · فواصل الصفحات من بيانات تنزيل · الخط: KFGQPC Uthmanic Hafs.',
        'Uthmani text: Tanzil (CC BY 3.0) · page breaks from Tanzil metadata · font: KFGQPC Uthmanic Hafs.')) + '</p>';
  }

  function boot() {
    mk('boot');
    var root = document.getElementById('mv2');
    if (!root || !R) return;
    /* the router and the self-route can both mount us; never build the pages twice */
    try {
      if (R._bootAt && Date.now() - R._bootAt < 1500 && R.el.root === root) return;
      R._bootAt = Date.now();
    } catch (e) { }
    if (R.el.root && R.el.root !== root) R.bound = false;
    R.el.root = root;
    /* exactly one reader in the page: an earlier mount left behind by the app's
       own re-render is removed, or he sees the old page on top of the new one */
    try {
      var all = document.querySelectorAll('#mv2');
      for (var mi = 0; mi < all.length; mi++) {
        if (all[mi] !== root && all[mi].parentNode) all[mi].parentNode.removeChild(all[mi]);
      }
    } catch (e) { }
    R.el.stage = document.getElementById('mv2-stage');
    R.el.track = document.getElementById('mv2-track');
    R.el.sura = document.getElementById('mv2-sura');
    R.el.sub = document.getElementById('mv2-sub');
    R.el.pos = document.getElementById('mv2-pos');
    R.el.modeBtn = document.getElementById('mv2-mode');
    R.el.abar = document.getElementById('mv2-abar');
    /* the auto bar lives over the screen, not inside the scrolling track: inside
       it, page mode scrolls it away to page one and the controls vanish */
    try { if (R.el.abar && R.el.abar.parentNode !== R.el.root) R.el.root.appendChild(R.el.abar); } catch (e) { }
    R.el.apBtn = document.getElementById('mv2-ap');
    R.el.rem = document.getElementById('mv2-rem');
    R.el.dur = document.getElementById('mv2-dur');
    R.el.durLab = document.getElementById('mv2-durlab');
    R.el.pause = document.getElementById('mv2-pause');

    /* the app zooms its shell, so the overlay must not be sized in viewport
       pixels (that lands 4% too big and pushes the footer off the screen);
       inset:0 keeps it exactly the screen, and the root scroller is locked so
       no scrollbar gutter is reserved */
    try {
      R.el.root.style.width = '';
      R.el.root.style.height = '';
      lockDoc();
    } catch (e) { }

    /* the stage must not reserve a scrollbar: a page is exactly the screen wide */
    try {
      R.el.stage.style.scrollbarWidth = 'none';
      if (!document.getElementById('mv2-sb')) {
        var sb = document.createElement('style');
        sb.id = 'mv2-sb';
        sb.textContent = '#mv2 .mv2-stage{scrollbar-width:none!important}' +
          '#mv2 .mv2-stage::-webkit-scrollbar{display:none!important;width:0!important;height:0!important}';
        document.head.appendChild(sb);
      }
    } catch (e) { }

    if (R.mode === 'page') {
      /* paint the header, the paper and the controls first, then build the 604
         page shells and the text: the screen is never blank while it opens */
      mk('shell');
      var mine = R;
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          /* the app can call the view twice for one open; only the newest mount
             builds, or the pages and the fit are done twice for nothing */
          if (mine !== R) return;
          if (!document.getElementById('mv2')) return;
          buildPages();
          goToPage(R.page, true);
          R.cur = pageRange(R.page)[0];
          setPageWidth();
          renderPageWindow(R.page, true);
          goToPage(R.page, true);
          paintChrome();
          mk('filled');
          applyLevelZoom();
          /* the sheet can settle to its real width after the first fit (the app
             re-renders the view under us). Refit whenever that width changes, or
             the type stays sized for the wide frame and the page overflows. */
          try {
            if (window.ResizeObserver) {
              if (R._ro) { try { R._ro.disconnect(); } catch (e0) { } }
              R._ro = new ResizeObserver(function () {
                if (R !== mine || R.mode !== 'page' || !document.getElementById('mv2')) return;
                var pbx = (R.el.pbox || [])[R.page - 1];
                if (!pbx) return;
                var w = pbx.clientWidth;
                if (pbx.__fw === w) return;
                pbx.__fw = w; fitPage(pbx);
              });
              var pb1 = (R.el.pbox || [])[R.page - 1];
              if (pb1) R._ro.observe(pb1);
            }
          } catch (e1) { }
          setTimeout(refitVisible, 250);
          setTimeout(refitVisible, 800);
          /* the first measurement can run on the fallback font, which is wider;
             once the real face is in, every cached fit is stale */
          try {
            if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () {
              FIT = {}; setTimeout(refitVisible, 60); setTimeout(refitVisible, 400);
            });
          } catch (e) { }
          /* the track can still be laying out when the first scroll happens (the
             app re-renders the view under us), which leaves the reader showing
             page one while the header says the page he asked for; settle it */
          var settle = function () {
            if (mine !== R || !document.getElementById('mv2')) return;
            setPageWidth();
            goToPage(R.page, true);
          };
          requestAnimationFrame(settle);
          setTimeout(settle, 120);
          setTimeout(settle, 400);
          /* the pages either side get their type fitted after the current one is
             on screen, so the reader is readable in the first frame */
          requestAnimationFrame(function () {
            if (mine !== R || !document.getElementById('mv2')) return;
            var lo = Math.max(1, R.page - 2), hi = Math.min(604, R.page + 2), bx;
            for (var q = lo; q <= hi; q++) {
              if (q === R.page) continue;
              bx = (R.el.pbox || [])[q - 1];
              if (bx && R.rendered[q]) fitPage(bx);
            }
            mk('neighbours');
          });
        });
      });
    } else {
      buildFlow();
      var target = R.resume ? { s: S.last.s || 1, a: S.last.a || 1 } : { s: R.flowS, a: R.flowA };
      R.cur = target;
      if (target.s) setTimeout(function () { anchorTo(target.s, target.a); paintChrome(); }, 40);
    }
    paintChrome();
    bind();
    /* the stage's width can settle after the first layout (a scrollbar appearing
       or going away); watch it so a page is always exactly one screen wide */
    try {
      if (window.ResizeObserver && !R.ro) {
        R.ro = new ResizeObserver(function () {
          if (R.mode !== 'page' || !R.el.stage) return;
          if (!R || !R.el || !R.el.stage) return;
          var w = R.el.stage.clientWidth, h = R.el.stage.clientHeight;
          if (w === R.lastW && h === R.lastH) return;
          R.lastW = w; R.lastH = h;
          refitVisible();
        });
        R.ro.observe(R.el.stage);
        try {
          if (window.visualViewport && !R.vv) {
            R.vv = 1;
            window.visualViewport.addEventListener('resize', function () { setTimeout(refitVisible, 60); });
            window.addEventListener('orientationchange', function () { setTimeout(refitVisible, 200); });
          }
        } catch (e) { }
      }
    } catch (e) { }
  }

  function bind() {
    if (R.bound) return;
    R.bound = true;
    var root = R.el.root, st = R.el.stage;
    if (!root || !st) return;

    root.addEventListener('click', onClick);

    /* scroll: keep chrome + position honest */
    st.addEventListener('scroll', function () {
      /* the header must follow the page he is reading, so in continuous mode it
         updates even while a programmatic scroll is settling */
      if (R.mode !== 'page') {
        var t0 = topAyah();
        if (t0 && (t0.s !== R.cur.s || t0.a !== R.cur.a)) { R.cur = { s: t0.s, a: t0.a }; paintChrome(); scheduleRemember(); }
        if (st.scrollTop + st.clientHeight > st.scrollHeight - 1400) appendNextJuz();
        return;
      }
      if (R.lock && Date.now() < R.lock) return;
      if (R.mode === 'page') {
        var p = currentPage();
        if (p !== R.page) { R.page = p; R.juz = Math.max(1, Math.min(30, juzOfPage(p))); R.cur = pageRange(p)[0]; renderPageWindow(p); paintChrome(); scheduleRemember(); if (R.zReset) R.zReset(); }
      } else {
        var t = topAyah();
        if (t && (t.s !== R.cur.s || t.a !== R.cur.a)) { R.cur = { s: t.s, a: t.a }; paintChrome(); scheduleRemember(); }
      }
    }, { passive: true });

    /* touch / drag vs tap: a drag pauses and resumes 3s after the finger lifts,
       a tap pauses for good and the next tap resumes */
    /* a real swipe must always turn the page: if the native scroller did not
       move (short flick, snap-stop, an odd Android gesture) the page is turned
       here, and only when the scroll position did not already change */
    var sw = null;
    st.addEventListener('touchstart', function (e) {
      if (R.mode !== 'page' || !e.touches || e.touches.length !== 1) { sw = null; return; }
      sw = { x: e.touches[0].clientX, y: e.touches[0].clientY, p: currentPage(), t: Date.now() };
    }, { passive: true });
    st.addEventListener('touchend', function (e) {
      if (!sw || R.mode !== 'page') { sw = null; return; }
      var t = (e.changedTouches && e.changedTouches[0]) || null;
      var dx = t ? t.clientX - sw.x : 0, dy = t ? t.clientY - sw.y : 0;
      var p0 = sw.p, moved = currentPage();
      sw = null;
      if (R.zoomed) return;
      if (Math.abs(dx) < 28 || Math.abs(dx) < Math.abs(dy)) return;
      if (moved !== p0) return;                  /* the scroller did it already */
      goToPage(Math.max(1, Math.min(604, p0 + (dx > 0 ? 1 : -1))), false);
    }, { passive: true });

    /* two-finger pinch in both modes: scales the page (page mode) or the text
       (scroll mode) around the fingers, never by itself, and returns to fit when
       pinched back out. While zoomed, one finger pans and never turns a page. */
    var Z = { s: 1, x: 0, y: 0 }, zpg = null, pz = null;
    function zTarget() {
      if (R.mode === 'flow') return R.el.track;
      var pb = R.el.pbox || [], box = pb[R.page - 1];
      return box ? box.parentNode : null;
    }
    function zApply() {
      var t = zpg; if (!t) return;
      if (Z.s <= 1.01) { zReset(); return; }
      R.zoomed = true;
      st.style.touchAction = 'none';
      t.style.willChange = 'transform';
      t.style.transformOrigin = '0 0';
      t.style.transform = 'translate3d(' + Math.round(Z.x) + 'px,' + Math.round(Z.y) + 'px,0) scale(' + Z.s + ')';
    }
    function zReset() {
      var t = zpg; if (t) { t.style.transform = ''; t.style.willChange = ''; }
      Z = { s: 1, x: 0, y: 0 }; pz = null; R.zoomed = false;
      try { st.style.touchAction = ''; } catch (e) { }
      zpg = null;
    }
    R.zReset = zReset;
    /* the app keeps a document-level two-finger handler for the old image
       reader and it swallows the gesture before the stage sees it, so the pinch
       is taken at window capture, ahead of it, and stopped there */
    window.addEventListener('touchstart', function (e) {
      if (!document.getElementById('mv2') || !e.touches || e.touches.length !== 2) return;
      e.stopPropagation();
      zpg = zTarget(); if (!zpg) return;
      var a = e.touches[0], b2 = e.touches[1];
      var d = Math.hypot(a.clientX - b2.clientX, a.clientY - b2.clientY) || 1;
      var mx = (a.clientX + b2.clientX) / 2, my = (a.clientY + b2.clientY) / 2;
      var r = zpg.getBoundingClientRect();
      pz = { d0: d, s0: Z.s, px: (mx - r.left) / Z.s, py: (my - r.top) / Z.s };
    }, { capture: true, passive: true });
    window.addEventListener('touchmove', function (e) {
      if (!pz || !e.touches || e.touches.length !== 2) return;
      e.stopPropagation(); e.preventDefault();
      var a = e.touches[0], b2 = e.touches[1];
      var d = Math.hypot(a.clientX - b2.clientX, a.clientY - b2.clientY) || 1;
      var s2 = Math.max(1, Math.min(3.2, pz.s0 * d / pz.d0));
      var mx = (a.clientX + b2.clientX) / 2, my = (a.clientY + b2.clientY) / 2;
      var r = zpg.getBoundingClientRect();
      Z.s = s2;
      Z.x = (mx - r.left) - pz.px * s2;
      Z.y = (my - r.top) - pz.py * s2;
      zApply();
    }, { capture: true, passive: false });
    window.addEventListener('touchend', function (e) {
      if (!pz) return;
      if (e.touches && e.touches.length > 0) return;
      pz = null;
      if (Z.s <= 1.06) zReset(); else zApply();
    }, { capture: true, passive: true });
    st.addEventListener('touchstart', function (e) {
      if (e.touches.length === 2) {
        zpg = zTarget(); if (!zpg) return;
        var a = e.touches[0], b2 = e.touches[1];
        var d = Math.hypot(a.clientX - b2.clientX, a.clientY - b2.clientY) || 1;
        var mx = (a.clientX + b2.clientX) / 2, my = (a.clientY + b2.clientY) / 2;
        var r = zpg.getBoundingClientRect();
        pz = { d0: d, s0: Z.s, px: (mx - r.left) / Z.s, py: (my - r.top) / Z.s };
        e.preventDefault();
        return;
      }
      if (e.touches.length === 1 && Z.s > 1.01) {
        pz = { pan: 1, x0: Z.x, y0: Z.y, lx: e.touches[0].clientX, ly: e.touches[0].clientY };
      }
    }, { passive: false });
    st.addEventListener('touchmove', function (e) {
      if (!pz) return;
      if (pz.pan) {
        if (e.touches.length !== 1) return;
        Z.x = pz.x0 + (e.touches[0].clientX - pz.lx);
        Z.y = pz.y0 + (e.touches[0].clientY - pz.ly);
        zApply(); e.preventDefault(); return;
      }
      if (e.touches.length !== 2) return;
      var a = e.touches[0], b2 = e.touches[1];
      var d = Math.hypot(a.clientX - b2.clientX, a.clientY - b2.clientY) || 1;
      var s2 = Math.max(1, Math.min(3.2, pz.s0 * d / pz.d0));
      var mx = (a.clientX + b2.clientX) / 2, my = (a.clientY + b2.clientY) / 2;
      var r = zpg.getBoundingClientRect();
      Z.s = s2;
      Z.x = (mx - r.left) - pz.px * s2;
      Z.y = (my - r.top) - pz.py * s2;
      zApply(); e.preventDefault();
    }, { passive: false });
    st.addEventListener('touchend', function (e) {
      if (!pz) return;
      if (e.touches && e.touches.length > 0) return;
      pz = null;
      if (Z.s <= 1.06) zReset(); else zApply();
    }, { passive: true });

    st.addEventListener('pointerdown', function (e) {
      R.auto.down = { x: e.clientX, y: e.clientY, t: Date.now(), was: R.auto.on && !R.auto.paused };
      if (R.auto.down.was) autoPause();
      clearTimeout(R.auto.resumeT);
    }, { passive: true });
    st.addEventListener('pointerup', function (e) {
      var dn = R.auto.down;
      R.auto.down = null;
      if (!dn) return;
      var dist = Math.abs(e.clientX - dn.x) + Math.abs(e.clientY - dn.y);
      if (dist > 12) {
        if (dn.was) R.auto.resumeT = setTimeout(function () { if (R.auto.on && R.auto.paused) autoStart(); }, 3000);
      } else {
        if (dn.was) { /* tap while running: stay paused */ }
        else if (R.auto.on && R.auto.paused) autoStart();
      }
    }, { passive: true });

    /* a drag on the page also fires wheel on desktop */
    st.addEventListener('pointercancel', function () {
      var dn = R.auto.down; R.auto.down = null;
      if (dn && dn.was) R.auto.resumeT = setTimeout(function () { if (R.auto.on && R.auto.paused) autoStart(); }, 3000);
    }, { passive: true });

    st.addEventListener('wheel', function () {
      if (!R.auto.on || R.auto.paused) return;
      autoPause();
      clearTimeout(R.auto.resumeT);
      R.auto.resumeT = setTimeout(function () { if (R.auto.on && R.auto.paused) autoStart(); }, 3000);
    }, { passive: true });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden && R.auto.on && !R.auto.paused) autoPause();
    });

    /* rotation / resize: hold the same ayah, never jump */
    var rt = 0;
    var reflow = function () {
      clearTimeout(rt);
      rt = setTimeout(function () {
        if (!document.getElementById('mv2')) return;
        try { document.documentElement.style.overflow = 'hidden'; } catch (e) { }
        if (R.mode === 'page') {
          var p = R.page;
          setPageWidth();
          R.rendered = {};
          renderPageWindow(p);
          goToPage(p, true);
        } else {
          var t = topAyah();
          deriveSpeed();
          if (t) anchorTo(t.s, t.a, t.off);
        }
        paintChrome();
      }, 160);
    };
    window.addEventListener('resize', reflow);
    window.addEventListener('orientationchange', reflow);

    window.addEventListener('hashchange', function () {
      if (!document.getElementById('mv2')) { autoStop(); }
    });
  }

  function onClick(e) {
    var b = e.target.closest ? e.target.closest('[data-mv2]') : null;
    if (!b) return;
    var what = b.getAttribute('data-mv2');
    var root = R.el.root;

    if (what === 'back') { autoStop(); remember(); history.back(); return; }
    if (what === 'menu') { document.getElementById('mv2-veil').hidden = false; document.getElementById('mv2-menu').hidden = false; return; }
    if (what === 'veil') { closeMenu(); return; }
    if (what === 'mode') { setMode(R.mode === 'page' ? 'flow' : 'page'); return; }
    if (what === 'mode-page') { setMode('page'); return; }
    if (what === 'mode-flow') { setMode('flow'); return; }
    if (what === 'm-page') { setMode('page'); closeMenu(); return; }
    if (what === 'm-flow') { setMode('flow'); closeMenu(); return; }
    if (what === 'auto') { if (R.auto.on && !R.auto.paused) autoPause(); else autoStart(); b.setAttribute('aria-pressed', String(R.auto.on && !R.auto.paused)); return; }
    if (what === 'ap') { if (R.auto.paused) autoStart(); else autoPause(); return; }
    if (what === 'ac') { autoStop(); return; }
    if (what === 'ah') { R.el.abar.hidden = true; return; }
    if (what === 'dur-up' || what === 'dur-down') {
      var nm = Math.max(10, Math.min(40, S.juzMin + (what === 'dur-up' ? 1 : -1)));
      if (nm !== S.juzMin) {
        S.juzMin = nm; saveS(); deriveSpeed(); paintAuto();
        var qd = document.getElementById('mv2-qdur');
        if (qd) qd.textContent = arNum(S.juzMin) + ' ' + T('د', 'min');
        var d2 = document.getElementById('mv2-dur'); if (d2) d2.value = String(S.juzMin);
        var d3 = document.getElementById('mv2-dur2'); if (d3) d3.value = String(S.juzMin);
        var l2 = document.getElementById('mv2-dur2lab'); if (l2) l2.textContent = arNum(S.juzMin) + ' ' + T('د', 'min');
      }
      return;
    }
    if (what === 'fs-up' || what === 'fs-down') {
      if (R.mode === 'page') return;   /* page mode is the fitted page, one size */
      var nf = Math.max(1, Math.min(5, S.fs + (what === 'fs-up' ? 1 : -1)));
      if (nf !== S.fs) setFontSize(nf);
      var lab = document.getElementById('mv2-fslab');
      if (lab) lab.textContent = arNum(S.fs) + ' / ' + arNum(5);
      var qf = document.getElementById('mv2-qfs');
      if (qf) qf.textContent = R.mode === 'page' ? T('ملء الصفحة', 'Fill page') : arNum(S.fs);
      return;
    }
    if (what === 'page-go') {
      var inp = document.getElementById('mv2-pageinp');
      var p = parseInt(inp && inp.value, 10);
      if (p >= 1 && p <= 604) { closeMenu(); if (R.mode === 'page') goToPage(p, true); else { R.juz = juzOfPage(p); buildFlow(); anchorTo(pageRange(p)[0].s, pageRange(p)[0].a); } }
      return;
    }
    if (what === 'e-stop' || what === 'e-next') {
      S.endOfJuz = what === 'e-stop' ? 'stop' : 'next'; saveS();
      var seg = b.parentNode.querySelectorAll('button');
      for (var i = 0; i < seg.length; i++) seg[i].setAttribute('aria-pressed', String(seg[i] === b));
      return;
    }
    if (what === 'mark') { remember(); if (MIH.toast) MIH.toast(T('حُفظ موضعك', 'Position saved')); closeMenu(); return; }
    if (what === 'old') {
      autoStop();
      remember();
      try { MIH.quranV2Set ? MIH.quranV2Set(false) : (MIH.state.quranV2 = false, MIH.save && MIH.save()); } catch (x) { }
      closeMenu();
      unmount();                       /* the old reader must be visible at once */
      if (MIH.render) { try { MIH.render(); } catch (x) { } }
      var want = '#/mushaf/' + (R.mode === 'page' ? R.page : pageOf(R.cur.s, R.cur.a));
      if (location.hash !== want) location.hash = want;
      return;
    }
  }

  function closeMenu() {
    var v = document.getElementById('mv2-veil'), m = document.getElementById('mv2-menu');
    if (v) v.hidden = true;
    if (m) m.hidden = true;
  }

  function setMode(mode) {
    if (mode === R.mode) { closeMenu(); return; }
    /* the exact ayah under the eye travels with the switch, so coming back to
       the same mode lands on the same line, not on the top of the page */
    var keep;
    if (R.mode === 'page') {
      keep = (R.anchor && pageOf(R.anchor.s, R.anchor.a) === R.page) ? R.anchor : pageRange(R.page)[0];
    } else {
      var t = topAyah();
      keep = t ? { s: t.s, a: t.a } : { s: R.cur.s, a: R.cur.a };
      R.anchor = keep;
    }
    autoStop();
    R.mode = mode; S.mode = mode; saveS();
    R.el.root.setAttribute('data-mode', mode);
    if (mode === 'page') {
      R.page = pageOf(keep.s, keep.a);
      R.anchor = keep;
      buildPages();
      goToPage(R.page, true);
      R.cur = keep;
      /* the sheet is still laying out right after the switch; measure it again
         once it has settled, and again after the browser bar has had its say */
      setTimeout(refitVisible, 60);
      setTimeout(refitVisible, 400);
      setTimeout(refitVisible, 1200);
      requestAnimationFrame(function () { requestAnimationFrame(refitVisible); });
    } else {
      R.juz = juzOfPage(pageOf(keep.s, keep.a));
      buildFlow();
      R.cur = keep;
      /* the flow list is long; anchor once the layout has settled, then again
         a moment later in case the font metrics were still landing */
      setTimeout(function () { anchorTo(keep.s, keep.a); }, 40);
      setTimeout(function () { anchorTo(keep.s, keep.a); }, 320);
      /* the mushaf font can land after the first paint and move every line;
         anchor again once the faces are ready */
      try {
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { anchorTo(keep.s, keep.a); });
      } catch (e) { }
    }
    paintChrome();
    scheduleRemember();
  }

  /* the level is the page zoom in page mode: inline on the text block so nothing
     in the app's stylesheet can flatten it */
  function applyLevelZoom() {
    try {
      /* the fit is the 100% baseline; levels 4 and 5 scale the page itself */
      /* page mode is the fitted page, always: no font zoom here */
      var rt = document.getElementById('mv2');
      if (rt) rt.style.setProperty('--mv2-uscale', '1');
    } catch (e) { }
  }

  function setFontSize(fs) {
    S.fs = fs; saveS();
    R.el.root.style.setProperty('--mv2-fs', (FS_PX[fs] || 25) + 'px');
    /* page mode: the fit is the 100% baseline and the level scales the page, so
       the control always does something he can see; level 1 is the fit itself */
    try {
      var rt = document.getElementById('mv2') || R.el.root;
      rt.style.setProperty('--mv2-uscale', '1');
    } catch (e) { }
    if (R.mode === 'page') {
      var p = R.page;
      R.rendered = {};
      renderPageWindow(p);
      applyLevelZoom();
    } else {
      var t = topAyah();
      deriveSpeed();
      if (t) anchorTo(t.s, t.a, t.off);
    }
    paintChrome();
  }

  /* wire the menu's selects and sliders (they are not clicks) */
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (!t || !t.id || !document.getElementById('mv2')) return;
    if (t.id === 'mv2-juzsel') {
      var j = parseInt(t.value, 10);
      if (j >= 1 && j <= 30) {
        autoStop();
        if (R.mode === 'page') { R.juz = j; goToPage(juzFirstPage(j)); deriveSpeed(); }
        else { R.juz = j; buildFlow(); }
        R.cur = juzRange(j)[0];
        paintChrome(); closeMenu();
      }
    } else if (t.id === 'mv2-surasel') {
      var s = parseInt(t.value, 10);
      if (s >= 1 && s <= 114) {
        autoStop();
        var p2 = pageOf(s, 1);
        if (R.mode === 'page') goToPage(p2);
        else { R.juz = juzOfPage(p2); buildFlow(); anchorTo(s, 1); }
        R.cur = { s: s, a: 1 };
        paintChrome(); closeMenu();
      }
    } else if (t.id === 'mv2-dur' || t.id === 'mv2-dur2') {
      var v = Math.max(10, Math.min(40, parseInt(t.value, 10) || 20));
      S.juzMin = v; saveS();
      if (R.auto.on) deriveSpeed();
      var l1 = document.getElementById('mv2-durlab'), l2 = document.getElementById('mv2-dur2lab'), d1 = document.getElementById('mv2-dur'), d2 = document.getElementById('mv2-dur2');
      if (l1) l1.textContent = arNum(v) + ' ' + T('د', 'min');
      if (l2) l2.textContent = arNum(v) + ' ' + T('د', 'min');
      if (d1 && +d1.value !== v) d1.value = String(v);
      if (d2 && +d2.value !== v) d2.value = String(v);
      paintAuto();
    }
  }, true);

  /* ============================ VIEW ENTRY =============================== */
  var _mAt = 0;
  MIH.views.mushafV2 = function (param) {
    mk('entry');
    _mAt = Date.now();
    try {
      var d = data();
      if (!d) throw new Error('quran data missing');
      var out = html(param);
      setTimeout(boot, 0);
      return out;
    } catch (err) {
      /* never leave him without a mushaf: fall back to the old reader */
      try { MIH.quranV2Set && MIH.quranV2Set(false); } catch (x) { }
      try { console.warn('quran v2 fell back:', err && err.message); } catch (x) { }
      var p = parseInt(String(param || '').replace(/[^0-9]/g, ''), 10) || 1;
      return MIH.views.mushafPage ? MIH.views.mushafPage(p) : '';
    }
  };

  /* the Settings page is assembled by several functions in the app, so the flag
     row is placed in the rendered page instead of inside one of them */
  function ensureSettingsRow() {
    try {
      var view = document.querySelector('.view');
      if (!view) return;
      var h1 = view.querySelector('.h1') || view.querySelector('h1');
      if (!h1 || !/الإعدادات|Settings/.test(h1.textContent || '')) return;
      if (view.querySelector('[data-action="quranv2-toggle"]')) return;
      if (!MIH.quranV2Row) return;
      var wrap = document.createElement('div');
      wrap.innerHTML = MIH.quranV2Row();
      var node = wrap.firstChild;
      if (!node) return;
      var head = view.querySelector('.section-head');
      if (head && head.parentNode === view) view.insertBefore(node, head);
      else view.insertBefore(node, view.firstChild);
    } catch (e) { }
  }

  /* re-boot if the app re-renders the view under us (theme change, save, etc.)
     and keep the Settings flag row present on whichever page is showing */
  setInterval(function () {
    if (R && R.el.root) {
      var root = document.getElementById('mv2');
      if (root && root !== R.el.root) boot();
    if (!document.getElementById('mv2') && !routeParam(location.hash)) unlockDoc();
    }
    ensureSettingsRow();
  }, 600);

  /* the feature flag, one place for both the settings row and the reader */
  /* one reader now: the old mushaf is out of the app, so the flag is always on
     and no stored value can bring the old reader back */
  MIH.quranV2On = true;
  MIH.quranV2Set = function (on) {
    MIH.quranV2On = !!on;
    try { MIH.state.quranV2 = !!on; if (MIH.save) MIH.save(); } catch (e) { }
  };
  /* ---- self-route: never let a stale cached app.js send him to the old reader
     when the flag says the new one is in use. If the router did not mount us on
     a mushaf route, mount the component ourselves over the app. ---- */
  function routeParam(hash) {
    var h = String(hash || '').replace(/^#\//, '');
    var parts = h.split('/');
    if (parts[0] === 'mushaf') return 'page/' + (parts[1] || '');
    if (parts[0] === 'mushaf-flow') return 'flow/' + (parts[1] || '') + (parts[2] ? '/' + parts[2] : '');
    return null;
  }
  /* the reader locks the document scroll so no gutter appears; that lock must be
     handed back the moment he leaves, or every list in the app stops scrolling
     (that is exactly what "all lists are like adhkar" was) */
  var _prevOv = null;
  function lockDoc() {
    try {
      if (_prevOv === null) _prevOv = document.documentElement.style.overflow || '';
      document.documentElement.style.overflow = 'hidden';
    } catch (e) { }
  }
  function unlockDoc() {
    try { if (_prevOv !== null) { document.documentElement.style.overflow = _prevOv; _prevOv = null; } } catch (e) { }
  }

  function unmount() {
    /* more than one reader can be in the page if the app and the self-route both
       mounted; the top one is what he sees, so drop them all */
    var ns = document.querySelectorAll('#mv2');
    for (var i = 0; i < ns.length; i++) { if (ns[i].parentNode) ns[i].parentNode.removeChild(ns[i]); }
    unlockDoc();
  }
  function selfRoute() {
    try {
      if (MIH.quranV2On === false) { unmount(); return; }
      var param = routeParam(location.hash);
      if (!param) {
        /* the app's own route for the drawn page is #/mushaf-img, which routeParam does
           not know: the router mounts the reader itself, so leave it mounted instead of
           unmounting the page it has just built (that was the empty mushaf) */
        if (/^#\/?mushaf-img(\/|$)/.test(String(location.hash || ''))) return;
        unmount(); return;
      }
      if (Date.now() - _mAt < 1500) return;                    /* the router is mounting it right now */
      var ex = document.getElementById('mv2');
      if (ex) {
        /* a reader is already up: if it is showing another page, replace it so
           there is exactly one reader and it is the page in the address bar */
        if (ex.getAttribute('data-route') === param) return;
        unmount();
      }
      if (typeof MIH.views.mushafV2 !== 'function') return;
      var html = MIH.views.mushafV2(param);
      if (!html) return;
      var wrap = document.createElement('div');
      wrap.innerHTML = html;
      var node = wrap.firstChild;
      if (!node) return;
      document.body.appendChild(node);
      setTimeout(boot, 0);
    } catch (e) { }
  }
  window.addEventListener('hashchange', function () { setTimeout(selfRoute, 140); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(selfRoute, 900); });
  else setTimeout(selfRoute, 900);

  /* the real juz lengths, for verification and for the report */
  MIH.quranV2Facts = function () {
    var d = data();
    if (!d) return null;
    var out = { pages: {}, ayahs: {}, longest: null, shortest: null };
    for (var j = 1; j <= 30; j++) {
      out.pages[j] = pagesInJuz(j);
      out.ayahs[j] = ayahsInJuz(j);
      if (!out.longest || out.ayahs[j] > out.longest.ayahs) out.longest = { juz: j, ayahs: out.ayahs[j], pages: out.pages[j] };
      if (!out.shortest || out.ayahs[j] < out.shortest.ayahs) out.shortest = { juz: j, ayahs: out.ayahs[j], pages: out.pages[j] };
    }
    return out;
  };

  MIH.quranV2Debug = function () {
    if (!R) return null;
    var st = R.el.stage || {};
    return { mode: R.mode, juz: R.juz, page: R.page, on: R.auto.on, paused: R.auto.paused,
      top: Math.round(st.scrollTop || 0), max: Math.round((st.scrollHeight || 0) - (st.clientHeight || 0)),
      pxPerMs: R.auto.pxPerMs, secPerPage: R.auto.secPerPage, acc: R.auto.acc, pageAcc: R.auto.pageAcc,
      endOfJuz: S.endOfJuz, juzMin: S.juzMin };
  };

  MIH.quranV2Row = function () {
    return '';                                 /* no switch: nothing to show */
    var on = MIH.quranV2On !== false;
    return '<div class="card" style="margin-top:12px">' +
      '<div class="rowflex" style="justify-content:space-between;align-items:center;gap:10px">' +
        '<div><div class="h3">' + esc(T('المصحف الجديد', 'New mushaf')) + '</div>' +
        '<div class="sub">' + esc(on
          ? T('يعمل الآن — اضغط للرجوع إلى القديم', 'In use — tap to go back to the old reader')
          : T('القديم يعمل الآن — اضغط لاستخدام الجديد', 'Old reader in use — tap to use the new one')) + '</div></div>' +
        '<button class="btn btn-sm" data-action="quranv2-toggle">' + esc(on ? T('القديم', 'Old') : T('الجديد', 'New')) + '</button>' +
      '</div></div>';
  };
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-action="quranv2-toggle"]') : null;
    if (!b) return;
    var on = MIH.quranV2Toggle();
    if (MIH.toast) MIH.toast(on ? T('المصحف الجديد', 'New mushaf') : T('المصحف القديم', 'Old mushaf'));
  }, true);

  MIH.quranV2Toggle = function () {
    MIH.quranV2Set(!MIH.quranV2On);
    if (MIH.render) MIH.render();
    return MIH.quranV2On;
  };
})();

/* ---- pinch by pointer events ----
   Nothing is drawn on screen. The counters and the scale live on window.__MIH_DBG
   so they can be read from the page when a device needs diagnosing. */
(function () {
  var ptr = 0, tch = 0, two = 0, sc = 1, pts = {}, d0 = 0, s0 = 1;
  window.__MIH_DBG = { ptr: 0, touch: 0, two: 0, sc: 1 };
  function sync() { window.__MIH_DBG.ptr = ptr; window.__MIH_DBG.touch = tch; window.__MIH_DBG.two = two; window.__MIH_DBG.sc = Math.round(sc * 100) / 100; }
  function apply(v) {
    /* page mode has one size: the fitted printed page. No zoom there. */
    try { if (document.getElementById('mv2') && document.getElementById('mv2').getAttribute('data-mode') === 'page') return; } catch (e) { }
    sc = Math.max(1, Math.min(2.4, v));
    try { document.documentElement.style.setProperty('--mv2-pz', String(sc)); } catch (e) { }
    sync();
  }
  window.addEventListener('pointerdown', function (e) {
    if (e.pointerType !== 'touch') return;
    ptr++;
    pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    var ids = Object.keys(pts);
    if (ids.length === 2) {
      d0 = Math.hypot(pts[ids[0]].x - pts[ids[1]].x, pts[ids[0]].y - pts[ids[1]].y) || 1;
      s0 = sc;
    }
    sync();
  }, true);
  window.addEventListener('pointermove', function (e) {
    if (!pts[e.pointerId]) return;
    pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    var ids = Object.keys(pts);
    if (ids.length !== 2 || !d0) return;
    var d = Math.hypot(pts[ids[0]].x - pts[ids[1]].x, pts[ids[0]].y - pts[ids[1]].y) || 1;
    apply(s0 * d / d0);
    try { e.preventDefault(); } catch (x) { }
  }, { capture: true, passive: false });
  function end(e) { delete pts[e.pointerId]; if (Object.keys(pts).length < 2) d0 = 0; }
  window.addEventListener('pointerup', end, true);
  window.addEventListener('pointercancel', end, true);

  var t0d = 0, t0s = 1;
  function setTA(v) {
    try {
      var els = [document.getElementById('mv2-stage')].concat([].slice.call(document.querySelectorAll('#mv2 .mv2-sheet')));
      for (var i = 0; i < els.length; i++) if (els[i]) els[i].style.touchAction = v;
    } catch (x) { }
  }
  window.addEventListener('touchstart', function (e) {
    tch++;
    if (e.touches && e.touches.length === 2) {
      two++;
      var a = e.touches[0], b2 = e.touches[1];
      t0d = Math.hypot(a.clientX - b2.clientX, a.clientY - b2.clientY) || 1;
      t0s = sc;
      setTA('none');
    }
    sync();
  }, { capture: true, passive: true });
  window.addEventListener('touchmove', function (e) {
    if (!e.touches || e.touches.length !== 2 || !t0d) return;
    var a = e.touches[0], b2 = e.touches[1];
    var d = Math.hypot(a.clientX - b2.clientX, a.clientY - b2.clientY) || 1;
    apply(t0s * d / t0d);
    try { e.preventDefault(); } catch (x) { }
  }, { capture: true, passive: false });
  window.addEventListener('touchend', function (e) {
    if (e.touches && e.touches.length < 2) { t0d = 0; setTA(''); }
  }, { capture: true, passive: true });
  window.addEventListener('touchcancel', function () { t0d = 0; setTA(''); }, { capture: true, passive: true });
})();
