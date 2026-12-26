/* ============================================================================
   MIHRABI — the mushaf page drawn as text, not as a picture.
   Technique taken from the reference app's approach (a text view over a
   page-to-ayah table), no code or asset of theirs is used.

   Data, unchanged:
     window.MIH_QURAN.a   the Tanzil Uthmani text, 6236 ayat
     data/mushaf-lines.json   the printed Madinah line breaks, per page
     window.MIH_RUB       juz / hizb starts

   Rules for every page (settled 26 Dec):
     - the largest script the frame's inner area allows;
     - each line at its printed place, natural word spacing, never justified;
     - line pitch = the printed pitch, or the ink's own need where that is larger;
     - the block centred, and never one word crossing a rail.
   ========================================================================== */
(function () {
  'use strict';
  var TP = window.MIH_TP = window.MIH_TP || {};
  var AR = '\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669';
  function ar(n) { return String(n).split('').map(function (c) { return AR[+c]; }).join(''); }
  function on() { try { return /(^|[?&])text=1/.test(location.search) || localStorage.getItem('mih_tp') === '1'; } catch (e) { return false; } }
  TP.on = on;

  var ML = null, MLp = null, B = null, T = null;
  function data() {
    if (B) return true;
    if (!window.MIH_QURAN || !window.MIH_QURAN.a) return false;
    if (!ML) return false;
    T = {};
    window.MIH_QURAN.a.forEach(function (r) { T[r[1] + ':' + r[2]] = r[0]; });
    B = window.buildPages(T, ML);
    return true;
  }
  TP.load = function () {
    if (ML) return Promise.resolve(true);
    if (MLp) return MLp;
    MLp = fetch('data/mushaf-lines.json').then(function (r) { return r.json(); }).then(function (j) {
      ML = j; return data();
    }).catch(function () { MLp = null; return false; });
    return MLp;
  };

  /* the printed line breaks, rebuilt word by word from the ayah text */
  window.buildPages = window.buildPages || function (T2, ML2) {
    var out = {};
    Object.keys(ML2).forEach(function (p) {
      var cur = {};
      out[p] = ML2[p].lines.map(function (ln) {
        var words = ln[4], parts = [], marks = [], i = 0;
        while (i < words.length) {
          var s = words[i][0], a = words[i][1], n = 0;
          while (i < words.length && words[i][0] === s && words[i][1] === a) { n++; i++; }
          var key = s + ':' + a, w = (T2[key] || '').split(/\s+/), k = cur[key] || 0;
          for (var j = 0; j < n; j++) if (w[k + j] != null) parts.push({ w: w[k + j], s: s, a: a });
          cur[key] = k + n;
          if (cur[key] >= w.length) marks.push({ at: parts.length - 1, a: a, s: s });
        }
        return { words: parts, t: parts.map(function (x) { return x.w; }).join(' '), marks: marks, y0: ln[0], y1: ln[1], x0: ln[2], x1: ln[3] };
      }).filter(function (l) { return l.t && l.t.trim(); });
    });
    return { pages: out };
  };

  function juzOf(s, a) {
    var r = window.MIH_RUB || [], j = 1;
    for (var k = 0; k < r.length; k++) { if (!r[k] || r[k].length < 6) continue; if (r[k][2] < s || (r[k][2] === s && r[k][3] <= a)) j = r[k][5]; else break; }
    return j;
  }
  TP.juzOf = juzOf;

  var cv = null;
  function ctx() { if (!cv) cv = document.createElement('canvas'); return cv.getContext('2d'); }
  var PW = 750, PADX = 18, PADT = 66, PADB = 64, GAPK = 0.38;

  /* one page laid out for a given box; returns the pieces so both the painter and the
     hit test work from the same numbers */
  TP.layout = function (p, W, H) {
    if (!data()) return null;
    var lines = (B.pages[p] || []).slice();
    if (!lines.length) return null;
    var innerW = W - 2 * PADX, innerH = H - PADT - PADB;
    var minX0 = Infinity, maxX1 = -Infinity, maxPrinted = 0;
    lines.forEach(function (l) {
      minX0 = Math.min(minX0, l.x0); maxX1 = Math.max(maxX1, l.x1);
      maxPrinted = Math.max(maxPrinted, l.x1 - l.x0);
    });
    var spanW = maxX1 - minX0;
    var S0 = innerW / PW, c = ctx();
    c.font = '100px \'Mihrabi Quran\'';
    var nat = lines.map(function (l) { return c.measureText(l.t).width; });
    var F0 = 100 * ((maxPrinted * S0) / Math.max.apply(null, nat));
    /* C: the largest script the frame's inner area allows - width fit first, then the
       shrink loop below takes it down to the printed pitch's height fit. No extra cap. */
    var F = F0 * (innerW / spanW) / S0;
    var S = S0 * (F / F0), ink, pos, tot = 0;
    for (var pass = 0; pass < 4; pass++) {
      S = S0 * (F / F0);
      c.font = F + 'px \'Mihrabi Quran\'';
      ink = lines.map(function (l) {
        var m = c.measureText(l.t);
        return { a: (m.actualBoundingBoxAscent || F * 0.8), d: (m.actualBoundingBoxDescent || F * 0.3) };
      });
      pos = [0]; tot = 0;
      for (var q = 1; q < lines.length; q++) {
        var pc = ((lines[q].y0 + lines[q].y1) - (lines[q - 1].y0 + lines[q - 1].y1)) / 2;
        tot += Math.max(pc * S, ink[q - 1].d + ink[q].a + GAPK * F);
        pos.push(tot);
      }
      var blockH = tot + ink[ink.length - 1].d + ink[0].a;
      /* no line may cross the rail: the rendered width is what counts, medallions included */
      var wid = 0;
      lines.forEach(function (l) { var w2 = c.measureText(l.t).width; if (w2 > wid) wid = w2; });
      var overW = wid > innerW * 0.995;
      if (blockH <= innerH && !overW) break;
      F *= Math.max(0.6, Math.min(blockH <= innerH ? 1 : (innerH / blockH) * 0.998,
                                     overW ? (innerW / wid) * 0.995 : 1));
    }
    var sh = TP._shrink || 1;
    if (sh !== 1) { F *= sh; S = S0 * (F / F0); }
    var blockH2 = tot + ink[ink.length - 1].d + ink[0].a;
    var top = PADT + Math.max(0, (innerH - blockH2) / 2) + ink[0].a;
    return { lines: lines, F: F, S: S, pos: pos, ink: ink, top: top, W: W, H: H, innerW: innerW, innerH: innerH };
  };

  /* the frame and the running heads come from the approved plate SVG itself: the same file the
     app draws as a raster, minus its <g id="quran"> (the printed text we now set in live text).
     Nothing is redrawn by hand. */
  TP.paintFrame = function (el, p) {
    var host = el.querySelector('.tp-frame');
    if (!host) return;
    var key = 'p' + p;
    var cache = TP._fc || (TP._fc = {});
    if (cache[key]) { host.innerHTML = cache[key]; return; }
    /* the approved page SVGs live in the plates mirror, the same files the app rasterises */
    var PB = window.MIH_PLATE_BASE || 'https://ahmedsaad227.github.io/mihrabi-mushaf-pages/';
    var url = PB + 'p62b/' + ('00' + p).slice(-3) + '.svg';
    fetch(url).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
      if (!t) return;
      var doc = new DOMParser().parseFromString(t, 'image/svg+xml');
      var svg = doc.querySelector('svg');
      if (!svg) return;
      var q = svg.querySelector('#quran');
      if (q && q.parentNode) q.parentNode.removeChild(q);
      svg.setAttribute('width', '100%'); svg.setAttribute('height', '100%');
      svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      svg.style.display = 'block';
      cache[key] = new XMLSerializer().serializeToString(svg);
      var h2 = el.querySelector('.tp-frame');
      if (h2) h2.innerHTML = cache[key];
    }).catch(function () { });
  };
  TP.render = function (el, p, palette) {
    if (!el || !TP.layout) return false;
    if (!data()) { TP.load().then(function (ok) { if (ok) TP.render(el, p, palette); }); return false; }
    /* the page fills the reading stage, the same area the plate image fills in page mode:
       the C proofs were measured against a full-viewport page, so laying the text out inside
       the smaller plate cell shrank the script to 53% of the approved width. */
    var stage = (el.closest && el.closest('.mvi-stage')) || el.parentNode || el;
    var host = stage.querySelector ? stage.querySelector('.tp-host') : null;
    if (!host) {
      host = document.createElement('div');
      host.className = 'tp-host';
      host.style.cssText = 'position:absolute;inset:0;z-index:2;overflow:hidden;pointer-events:none';
      stage.appendChild(host);
    }
    TP.host = host;
    var W = stage.clientWidth || 360, H = stage.clientHeight || 780;
    var L = TP.layout(p, W, H);
    if (!L) return false;
    // the page is paper: the printed page's ink is black and its medallions are gold, whatever
    // the app's night palette says. Night mode is a separate job (step 4), not the ink colour.
    var ink = '#141414';
    var gold = '#B88B48';
    var cream = '#F6EEDC';
    var paper = '#FBF7EC';
    el.setAttribute('data-tp', '1');
    el.setAttribute('data-tp-p', p);
    var html = '<div class="tp-frame" style="position:absolute;inset:0;pointer-events:none;background:' + paper + '"></div>' +
               '<div class="tp-page" style="position:absolute;inset:0;background:transparent;font-family:\'Mihrabi Quran\',serif;color:' + ink + ' !important;opacity:1 !important;filter:none !important">';
    L.lines.forEach(function (l, i) {
      var lh = 1.30 * L.F, cy = L.top + L.pos[i];
      html += '<div class="tp-ln" style="position:absolute;top:' + (cy - lh / 2).toFixed(2) + 'px;left:0;right:0;' +
              'width:' + L.innerW + 'px;margin:0 ' + PADX + 'px;text-align:center;line-height:' + lh.toFixed(2) + 'px;' +
              'font-size:' + L.F.toFixed(2) + 'px;white-space:nowrap;direction:rtl">';
      var ws = l.words || [], mk = {};
      l.marks.forEach(function (m) { mk[m.at] = (mk[m.at] || []).concat([m]); });
      ws.forEach(function (o, j) {
        if (j) html += ' ';
        html += '<span class="tp-w" data-s="' + o.s + '" data-a="' + o.a + '">' + esc(o.w) + '</span>';
        if (mk[j]) mk[j].forEach(function (m) {
          var a = m.a;
          html += '<span class="tp-mk" data-s="' + m.s + '" data-a="' + a + '" data-ros="1" style="display:inline-flex;align-items:center;justify-content:center;' +
                  'width:1.5em;height:1.5em;border:1.1px solid ' + gold + ';border-radius:50%;background:' + cream + ';' +
                  'color:#7A5A22;font-family:var(--font-ui,sans-serif);font-size:.42em;line-height:1;vertical-align:middle;margin:0 .12em">' + ar(a) + '</span>';
        });
      });
      html += '</div>';
    });
    html += '</div>';
    host.innerHTML = html;
    try { el.innerHTML = ''; } catch (eI) { }
    /* the medallions are inline boxes the canvas cannot see, so the rendered lines get the last word */
    try {
      var over = 0, lns = host.querySelectorAll('.tp-ln');
      for (var i2 = 0; i2 < lns.length; i2++) { var w3 = lns[i2].scrollWidth; if (w3 > over) over = w3; }
      if (over > L.innerW + 0.5 && (TP._shrink || 1) > 0.6) {
        TP._shrink = (TP._shrink || 1) * Math.max(0.6, (L.innerW / over) * 0.995);
        var sh2 = TP._shrink;
        TP.render(el, p, palette);
        TP._shrink = 1;
        return true;
      }
      TP._shrink = 1;
    } catch (eV) { }
    try { TP.paintFrame(host, p); } catch (eF) { }
    /* one clickable span per ayah, so a tap resolves to the ayah under the finger */
    return true;
  };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  TP.hit = function (el, x, y) {
    if (!el || el.getAttribute('data-tp') !== '1') return null;
    var node = null;
    try {
      var rng = document.caretRangeFromPoint ? document.caretRangeFromPoint(x, y) : null;
      node = rng && (rng.startContainer || null);
      if (node && node.nodeType !== 1) node = node.parentElement;
    } catch (e) { }
    if (!node) return null;
    var w = node.closest && node.closest('[data-s]');
    if (!w) return null;
    return { s: +w.getAttribute('data-s'), a: +w.getAttribute('data-a'), rosette: w.getAttribute('data-ros') === '1', p: +el.getAttribute('data-tp-p') };
  };
})();
