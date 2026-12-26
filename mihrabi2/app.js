/* مِحرابي ٢ — QCF4 text mushaf.
   One font per page, words carry their own glyph codes, so the printed line break,
   the justification and the ayah medallions all come from the data + the font. */
(function () {
  'use strict';
  var TOTAL = 604;
  var FONT_OF = null;          // page -> font name
  var LINEPOS = null;          // printed line boxes, measured from the printed plate SVG
  var FRAME = null;
  var BUILD = 'q2-0017';   /* stamped from version.json at build time */
  var SRC = null;            // licensed content sources, with their credit and version
  var TP_PLACED = null;
  var cachePages = {}, loadedFonts = {}, CUR = null, AYAH_IDX = null, player = null;
  var cur = 1, sheetVk = null;

  var $ = function (id) { return document.getElementById(id); };

  /* ---------- type size, pinch zoom, night mode ---------- */
  var LS = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  };
  var ZMIN = 0.85, ZMAX = 2.6;
  var zoom = Math.min(ZMAX, Math.max(ZMIN, +LS.get('mih2.zoom', 1) || 1));
  var night = !!LS.get('mih2.night', false);
  function arPct(z) { return arNum(Math.round(z * 100)) + '٪'; }
  function applyTheme() {
    document.documentElement.classList.toggle('night', night);
    var b = $('nightbtn');
    if (b) b.textContent = night ? 'تشغيل' : 'إيقاف';
    var m = document.querySelector('meta[name=theme-color]');
    if (m) m.setAttribute('content', night ? '#0A141F' : '#122234');
  }
  function setZoom(z, keepScroll) {
    z = Math.min(ZMAX, Math.max(ZMIN, z));
    if (Math.abs(z - zoom) < 0.005) return;
    var st = $('stage');
    var fx = keepScroll ? (st.scrollLeft + st.clientWidth / 2) / Math.max(1, st.scrollWidth) : 0.5;
    var fy = keepScroll ? (st.scrollTop + st.clientHeight / 2) / Math.max(1, st.scrollHeight) : 0.5;
    zoom = z;
    LS.set('mih2.zoom', zoom);
    var v = $('fsv'); if (v) v.textContent = arPct(zoom);
    fit();
    if (keepScroll) {
      st.scrollLeft = fx * st.scrollWidth - st.clientWidth / 2;
      st.scrollTop = fy * st.scrollHeight - st.clientHeight / 2;
    }
  }
  function pad(n) { return ('000' + n).slice(-3); }
  function arNum(n) { return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }); }

  /* ---------- fonts ---------- */
  /* A page font is fetched until it really loads. The words are never painted before it
     arrives: a box on screen is worse than a wait, so a failed font shows a retry instead. */
  function ensureFont(name, force) {
    if (loadedFonts[name] && !force) return loadedFonts[name];
    var ttf = !!window.MIH2_TTF;
    var file = name === 'QCF4_QBSML' ? (ttf ? 'QCF4_QBSML.ttf' : 'QCF4_QBSML.woff2') : (name + '_W.' + (ttf ? 'ttf' : 'woff2'));
    var p = new Promise(function (res, rej) {
      var attempt = 0;
      (function tryLoad() {
        var url = 'fonts/' + file + (attempt ? '?r=' + attempt + '-' + Date.now() : '');
        var f = new FontFace(name, 'url(' + url + ')', { display: 'block' });
        f.load().then(function (lf) { document.fonts.add(lf); fontOK[name] = 1; res(name); }, function (e) {
          attempt++;
          if (attempt <= 2) setTimeout(tryLoad, 500 * attempt); else rej(e);
        });
      })();
    });
    loadedFonts[name] = p;
    p.catch(function () { if (loadedFonts[name] === p) delete loadedFonts[name]; });
    return p;
  }
  var fontOK = {};          // fonts that really loaded; a page never paints without its own
  var preloaded = {};
  function preloadFont(name) {
    if (!name || preloaded[name] || window.MIH2_TTF) return;
    preloaded[name] = 1;
    var l = document.createElement('link');
    l.rel = 'preload'; l.as = 'font'; l.type = 'font/woff2';
    l.crossOrigin = 'anonymous'; l.href = 'fonts/' + name + '_W.woff2';
    document.head.appendChild(l);
  }
  function fontReady(name) {
    return !!fontOK[name];
  }
  function fontMap() {
    if (FONT_OF) return Promise.resolve(FONT_OF);
    return fetch('font-map.json').then(function (r) { return r.json(); }).then(function (m) { FONT_OF = m; return m; });
  }

  /* ---------- data ---------- */
  function linePos() {
    if (LINEPOS) return Promise.resolve(LINEPOS);
    return fetch('linepos.json').then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (m) { LINEPOS = m; return m; }).catch(function () { LINEPOS = {}; return {}; });
  }

  /* the printed page frame: arch, corner headers and the number disc, taken from the plates */
  function chrome() {
    if (FRAME !== null) return Promise.resolve();
    return fetch('frame.svg').then(function (r) { return r.text(); }).catch(function () { return ''; })
      .then(function (t) {
        FRAME = t ? t.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>[\s\S]*$/, '') : '';
      });
  }

  function sources() {
    if (SRC) return Promise.resolve(SRC);
    return fetch('sources.json').then(function (r) { return r.json(); })
      .then(function (m) { SRC = m; return m; }).catch(function () { SRC = null; return null; });
  }

  function ayahIndex() {
    if (AYAH_IDX) return Promise.resolve(AYAH_IDX);
    return fetch('ayah-index.json').then(function (r) { return r.json(); })
      .then(function (m) { AYAH_IDX = m; return m; }).catch(function () { AYAH_IDX = { offsets: [] }; return AYAH_IDX; });
  }

  function pageData(p) {
    if (cachePages[p]) return Promise.resolve(cachePages[p]);
    return fetch('pages/' + pad(p) + '.json').then(function (r) { return r.json(); }).then(function (d) { cachePages[p] = d; return d; });
  }

  /* ---------- render ---------- */
  function render(d) {
    CUR = d;
    var pg = $('pg');
    var font = d.font || 'QCF4_Hafs_01';
    if (!fontReady(font)) { waitFont(font, d); return; }
    var html = '';
    d.lines.forEach(function (ln) {
      html += '<div class="ln" data-line="' + ln.line + '">';
      ln.words.forEach(function (w, wi) {
        var cls = 'w' + (w.type && w.type !== 'word' ? ' hdr' : '');
        var attrs = ' data-t="' + (w.type || 'word') + '"';
        if (w.font) attrs += ' style="font-family:\'' + w.font + '\'"';
        if (w.verse_key) attrs += ' data-vk="' + w.verse_key + '"';
        if (w.position != null) attrs += ' data-pos="' + w.position + '"';
        html += '<span class="' + cls + '"' + attrs + '>' + w.char + '</span>';
      });
      html += '</div>';
    });
    pg.style.setProperty('--pgfont', '"' + font + '"');
    pg.innerHTML = html;
    if (FRAME) {
      pg.insertAdjacentHTML('afterbegin', '<div class="pgf" aria-hidden="true">' +
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 629.03" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none">' +
        FRAME + (d.extras || '') + '</svg></div>');
      var f = $('foot'); if (f) f.style.visibility = 'hidden';   /* the plate's disc already carries the number */
    }
    var lp = LINEPOS && LINEPOS[String(d.page)];
    TP_PLACED = (lp && lp.lines && lp.lines.length === d.lines.length) ? lp : null;
    pg.classList.toggle('placed', !!TP_PLACED);
    pg.hidden = false;
    $('boot') && $('boot').remove();
    fit();
    paintHead(d);
  }

  /* the page's own font is not here yet: hold the words back and offer a retry.
     The wait is a clean overlay on the page's own paper, never fallback glyphs. */
  function waitFont(font, d) {
    var old = document.getElementById('fontwait');
    if (old) old.remove();
    var bg = '';
    try { bg = getComputedStyle(document.body).backgroundColor; } catch (e) { }
    var o = document.createElement('div');
    o.id = 'fontwait';
    o.setAttribute('dir', 'rtl');
    o.style.cssText = 'position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;' +
      'align-items:center;justify-content:center;gap:16px;background:' + (bg || '#f6f1e4') + ';' +
      'font-family:system-ui,-apple-system,"Segoe UI",sans-serif;font-size:16px;color:inherit;text-align:center;padding:24px';
    o.innerHTML = '<div style="opacity:.75">جارٍ تحميل خط الصفحة…</div>' +
      '<button id="fretry" style="display:none;font:inherit;padding:10px 20px;border-radius:12px;' +
      'border:1px solid currentColor;background:transparent;color:inherit">إعادة المحاولة</button>';
    document.body.appendChild(o);
    var btn = document.getElementById('fretry');
    var t = setTimeout(function () { if (btn) btn.style.display = 'inline-block'; }, 7000);
    function done() { clearTimeout(t); var el = document.getElementById('fontwait'); if (el) el.remove(); }
    if (btn) btn.onclick = function () {
      btn.style.display = 'none';
      ensureFont(font, true).then(function () { done(); go(d.page); })
        .catch(function () { btn.style.display = 'inline-block'; });
    };
    ensureFont(font).then(function () { done(); go(d.page); })
      .catch(function () { clearTimeout(t); if (btn) btn.style.display = 'inline-block'; });
  }

  /* the page keeps the printed proportion: size the type from the widest line, then
     scale the whole page into the stage without cropping or distortion */
  function fit() {
    var pg = $('pg'), stage = $('stage');
    var W = stage.clientWidth, H = stage.clientHeight;
    if (!W || !H) return;
    if (TP_PLACED) return fitPlaced(pg, W, H);
    var targetW = W * 0.92;
    var pageH = targetW * (844 / 390);
    pg.style.transform = 'none';
    pg.style.width = 'auto';
    pg.style.fontSize = '40px';
    var lns = pg.querySelectorAll('.ln');
    /* natural width of every line at a reference size */
    var nat = [], maxNat = 0;
    for (var i = 0; i < lns.length; i++) {
      lns[i].classList.remove('just'); lns[i].classList.add('cent');
      var w = lns[i].scrollWidth;
      nat.push(w);
      if (w > maxNat) maxNat = w;
    }
    if (!maxNat) return;
    /* the type size that makes the widest line fill the page width */
    var inner = targetW - 34;                       // page padding + frame
    /* the glyph advances carry the letters, not the word gaps: leave room for the printed gaps */
    var fs = 40 * (inner * 0.87 / maxNat);
    pg.style.fontSize = fs.toFixed(2) + 'px';
    pg.style.width = targetW.toFixed(0) + 'px';
    /* the printed page justifies its full lines and centres the short ones */
    for (var j = 0; j < lns.length; j++) {
      var onlyHdr = lns[j].querySelector('.w[data-t="word"]') ? false : true;
      var full = !onlyHdr && nat[j] >= maxNat * 0.88;
      lns[j].classList.toggle('just', full);
      lns[j].classList.toggle('cent', !full);
    }
    pg.style.minHeight = pageH.toFixed(0) + 'px';
    var r = pg.getBoundingClientRect();
    var s = Math.min((H * 0.98) / Math.max(1, r.height), (W * 0.98) / Math.max(1, r.width));
    if (s < 1) pg.style.transform = 'scale(' + s.toFixed(4) + ')';
  }

  /* One scale for the whole page, taken from the printed boxes themselves: for each line the
     printed ink width divided by the width the font gives it at a reference size is the same
     number, so the page uses the median of those ratios. Lines are placed on their own boxes
     and never stretched. */
  /* Placement from the printed page. The plates carry the printed line boxes traced from the
     mushaf, measured here in the page's own 390x844 units with the quran layer transform applied.
     One font size for every page and every line: the printed mushaf sets one size, and the ink
     height of the plates' full lines puts it at 18.4 page units. Lines sit on their own box,
     centred in it, and are never stretched. */
  var PAGE_FS = 20.9;
  function fitPlaced(pg, W, H) {
    var lp = TP_PLACED, lns = pg.querySelectorAll('.ln');
    /* the printed page fills the screen width edge to edge; one scale for both axes */
    var S = (W * zoom) / lp.w;
    pg.style.transform = 'none';
    pg.style.width = (W * zoom).toFixed(1) + 'px';
    pg.style.height = (lp.h * S).toFixed(1) + 'px';
    pg.style.fontSize = (PAGE_FS * S).toFixed(2) + 'px';
    for (var j = 0; j < lns.length; j++) {
      var b = lp.lines[j];
      lns[j].style.position = 'absolute';
      lns[j].style.left = (b.x0 * S).toFixed(1) + 'px';
      lns[j].style.width = ((b.x1 - b.x0) * S).toFixed(1) + 'px';
      lns[j].style.top = (b.y0 * S).toFixed(1) + 'px';
      lns[j].style.height = ((b.y1 - b.y0) * S).toFixed(1) + 'px';
      lns[j].style.lineHeight = ((b.y1 - b.y0) * S).toFixed(1) + 'px';
      lns[j].classList.remove('just');
      lns[j].classList.add('cent');
    }
  }

  function paintHead(d) {
    var su = (d.surahs && d.surahs[0]) || null;
    var names = (d.surahs || []).map(function (s) { return 'سورة ' + (s.name_arabic || s.name); }).join(' · ');
    $('h1').textContent = names || 'مصحف';
    $('h2').textContent = 'صفحة ' + arNum(d.page) + ' من ' + arNum(TOTAL);
    $('num').textContent = arNum(d.page);
    document.title = 'مِحرابي ٢ — صفحة ' + d.page;
  }

  /* ---------- navigation ---------- */
  function go(p) {
    p = Math.max(1, Math.min(TOTAL, p | 0));
    cur = p;
    try { history.replaceState(null, '', '#' + p); } catch (e) { }
    $('prev').disabled = p <= 1; $('next').disabled = p >= TOTAL;
    return fontMap().then(function (m) {
      var f = m[String(p)] || 'QCF4_Hafs_01';
      preloadFont(f);
      return ensureFont(f).catch(function () { });
    }).then(function () { return chrome(); }).then(function () { return sources(); }).then(function () { return ayahIndex(); }).then(function () { return linePos(); }).then(function () { return pageData(p); }).then(function (d) {
      var extra = {};
      (d.lines || []).forEach(function (ln) { (ln.words || []).forEach(function (w) { if (w.font && w.font !== d.font) extra[w.font] = 1; }); });
      return Promise.all(Object.keys(extra).map(function (f) { preloadFont(f); return ensureFont(f).catch(function () { }); })).then(function () { return d; });
    }).then(render).catch(function (e) {
      $('h1').textContent = 'تعذّر تحميل الصفحة';
      console.error(e);
    });
  }

  /* ---------- tap a word -> the ayah ---------- */
  function onTap(e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var w = t.closest('.w');
    if (!w || !w.getAttribute('data-vk')) return;
    openSheet(w.getAttribute('data-vk'), w.getAttribute('data-pos'));
  }
  function ayahText(vk) {
    if (!CUR || !vk) return '';
    var out = [];
    (CUR.lines || []).forEach(function (ln) {
      (ln.words || []).forEach(function (w) {
        if (w.verse_key === vk && w.type === 'word' && w.text) out.push(w.text);
      });
    });
    return out.join(' ');
  }
  function marks() { return LS.get('mih2.marks', []) || []; }
  function notes() { return LS.get('mih2.notes', {}) || {}; }
  function msg(t) { var m = $('msg'); if (m) m.textContent = t || ''; }
  function paintSheet() {
    var marked = marks().indexOf(sheetVk) >= 0;
    var b = document.querySelector('#sheet button[data-a="book"]');
    if (b) b.textContent = marked ? 'إزالة من المفضلة' : 'أضف للمفضلة';
    var n = notes()[sheetVk];
    var box = $('noteBox');
    if (box) box.value = n || '';
  }
  function openSheet(vk, pos) {
    sheetVk = vk;
    $('ref').textContent = 'الآية ' + vk + (pos ? ' — الكلمة ' + pos : '');
    msg(''); $('notewrap').classList.remove('on'); hideContent();
    paintSheet();
    $('sheet').classList.add('on');
  }
  function closeSheet() {
    if (player) { player.pause(); player = null; }
    $('sheet').classList.remove('on'); sheetVk = null;
  }
  function globalAyah(vk) {
    var p = String(vk).split(':'), s = +p[0], a = +p[1];
    var off = (AYAH_IDX && AYAH_IDX.offsets) || [];
    if (!off[s - 1]) return null;
    return off[s - 1] + a - 1;
  }
  function showContent(html, dir) {
    var box = $('content');
    box.innerHTML = html;
    box.setAttribute('dir', dir || 'rtl');
    box.classList.add('on');
    box.scrollTop = 0;
  }
  function hideContent() { var b = $('content'); b.classList.remove('on'); b.innerHTML = ''; }
  function licensed(kind) {
    if (!SRC || !SRC[kind]) { msg('المصدر غير متاح.'); return; }
    var s = SRC[kind], vk = String(sheetVk).split(':'), su = vk[0], ay = vk[1];
    var cacheKey = 'mih2.src.' + kind + '.' + sheetVk;
    var cached = LS.get(cacheKey, null);
    var pub = (s.publisher && s.title.indexOf(s.publisher) < 0) ? ' — ' + s.publisher : '';
    var credit = '<span class="src">' + s.title + pub +
      (s.version ? ' — إصدار ' + s.version : '') + '<br>' + (SRC.credit || '') + '</span>';
    function paint(txt) { showContent('<div>' + txt + '</div>' + credit, s.dir || 'rtl'); }
    if (cached) { paint(cached); return; }
    msg(kind === 'tafsir' ? 'جارٍ تحميل التفسير…' : 'جارٍ تحميل الترجمة…');
    fetch('https://quranenc.com/api/v1/translation/aya/' + s.key + '/' + su + '/' + ay + '?without_footnotes_symbols=1')
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (j) {
        var t = (j && j.result && j.result.translation) || '';
        if (!t) throw new Error('empty');
        LS.set(cacheKey, t);
        msg(''); paint(t);
      })
      .catch(function () { msg('تعذّر تحميل المحتوى — تحقّق من الاتصال.'); });
  }
  function act(a) {
    if (a === 'tafsir') { licensed('tafsir'); return; }
    if (a === 'trans') { licensed('translation'); return; }
    if (a === 'copy') {
      var t = ayahText(sheetVk);
      if (!t) { msg('تعذّر نسخ الآية.'); return; }
      function fallback() {
        var ta = document.createElement('textarea');
        ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:-1000px';
        document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, t.length);
        var ok = false;
        try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
        document.body.removeChild(ta);
        msg(ok ? 'نُسخت الآية.' : 'تعذّر النسخ على هذا المتصفح.');
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(t).then(function () { msg('نُسخت الآية.'); })
          .catch(fallback);
      } else { fallback(); }
      return;
    }
    if (a === 'book') {
      var m = marks(), i = m.indexOf(sheetVk);
      if (i >= 0) { m.splice(i, 1); msg('أُزيلت من المفضلة.'); } else { m.push(sheetVk); msg('أُضيفت إلى المفضلة.'); }
      LS.set('mih2.marks', m);
      paintSheet();
      return;
    }
    if (a === 'note') { $('notewrap').classList.toggle('on'); paintSheet(); return; }
    if (a === 'listen') {
      if (player) { player.pause(); player = null; msg(''); return; }
      var n = globalAyah(sheetVk);
      if (!n) { msg('تعذّر تشغيل الصوت.'); return; }
      player = new Audio('https://cdn.islamic.network/quran/audio/128/ar.alafasy/' + n + '.mp3');
      msg('جارٍ التشغيل — مشاري العفاسي…');
      player.onended = function () { player = null; msg(''); };
      player.onerror = function () { player = null; msg('تعذّر تشغيل الصوت — تحقّق من الاتصال.'); };
      player.play().catch(function () { player = null; msg('تعذّر تشغيل الصوت — تحقّق من الاتصال.'); });
      return;
    }
  }

  /* ---------- gestures: pinch to size, drag to pan when larger than the screen ---------- */
  function gestures() {
    var stage = $('stage'), pts = {}, d0 = 0, z0 = 1, px = 0, py = 0, moved = 0, lastTap = 0;
    function dist(t) {
      var a = t[0], b = t[1];
      return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    }
    stage.addEventListener('touchstart', function (e) {
      if (e.touches.length === 2) { d0 = dist(e.touches); z0 = zoom; }
      else if (e.touches.length === 1) { px = e.touches[0].clientX; py = e.touches[0].clientY; moved = 0; }
    }, { passive: true });
    stage.addEventListener('touchmove', function (e) {
      if (e.touches.length === 2) {
        e.preventDefault();
        if (d0 > 0) setZoom(z0 * dist(e.touches) / d0, true);
        return;
      }
      if (e.touches.length === 1) {
        var x = e.touches[0].clientX, y = e.touches[0].clientY;
        var dx = px - x, dy = py - y;
        moved += Math.abs(dx) + Math.abs(dy);
        if (moved > 6 && (stage.scrollWidth > stage.clientWidth || stage.scrollHeight > stage.clientHeight)) {
          e.preventDefault();
          stage.scrollLeft += dx; stage.scrollTop += dy;
          px = x; py = y;
        }
      }
    }, { passive: false });
    stage.addEventListener('touchend', function (e) {
      if (e.touches.length === 0 && moved < 8) {
        var t = Date.now();
        if (t - lastTap < 320) { setZoom(zoom > 1.05 ? 1 : 1.7, true); lastTap = 0; }
        else lastTap = t;
      }
      if (e.touches.length < 2) d0 = 0;
    }, { passive: true });
  }

  /* ---------- settings panel ---------- */
  function settings() {
    var cfg = $('cfg');
    function paint() {
      var v = $('fsv'); if (v) v.textContent = arPct(zoom);
      $('fsm').disabled = zoom <= ZMIN + 0.001;
      $('fsp').disabled = zoom >= ZMAX - 0.001;
      applyTheme();
    }
    var ve = $('ver'); if (ve) ve.textContent = BUILD;
    $('cfgbtn').onclick = function () { paint(); cfg.classList.add('on'); };
    cfg.addEventListener('click', function (e) {
      if (e.target === cfg) cfg.classList.remove('on');
      var id = e.target.id;
      if (id === 'fsm') setZoom(zoom / 1.12, true);
      else if (id === 'fsp') setZoom(zoom * 1.12, true);
      else if (id === 'nightbtn') { night = !night; LS.set('mih2.night', night); applyTheme(); }
      else if (id === 'resetbtn') setZoom(1, false);
      paint();
    });
    paint();
  }

  /* ---------- boot ---------- */
  function boot() {
    var p = parseInt((location.hash || '').replace('#', ''), 10) || 1;
    $('prev').onclick = function () { go(cur - 1); };
    $('next').onclick = function () { go(cur + 1); };
    $('pg').addEventListener('click', onTap);
    $('noteSave').onclick = function () {
      var n = notes(), v = ($('noteBox').value || '').trim();
      if (v) { n[sheetVk] = v; msg('حُفظت الملاحظة.'); } else { delete n[sheetVk]; msg('حُذفت الملاحظة.'); }
      LS.set('mih2.notes', n);
    };
    $('noteDel').onclick = function () {
      var n = notes(); delete n[sheetVk]; LS.set('mih2.notes', n);
      $('noteBox').value = ''; msg('حُذفت الملاحظة.');
    };
    gestures();
    settings();
    $('sheet').addEventListener('click', function (e) {
      if (e.target.id === 'sheet') return closeSheet();
      var b = e.target.closest && e.target.closest('button[data-a]');
      if (b) { act(b.getAttribute('data-a')); }
    });
    window.addEventListener('resize', function () { clearTimeout(boot._t); boot._t = setTimeout(fit, 120); });
    window.addEventListener('hashchange', function () {
      var q = parseInt((location.hash || '').replace('#', ''), 10) || 1;
      if (q !== cur) go(q);
    });
    go(p);
  }
  /* the offline pack warms itself in the background; there is nothing to tap */
  function warmOffline() {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.ready.then(function (r) {
      if (r.active) r.active.postMessage({ type: 'warm' });
    }).catch(function () { });
    navigator.serviceWorker.addEventListener('message', function (e) {
      var d = e.data || {};
      if (d.type !== 'warm') return;
      var el = $('warmline');
      if (!el) return;
      if (d.complete || d.total <= 1) { el.textContent = 'جاهز للقراءة دون اتصال'; setTimeout(function () { el.remove(); }, 2600); }
      else if (d.total) el.textContent = 'تنزيل المصحف للقراءة دون اتصال — ' + arNum(Math.round(d.done / d.total * 100)) + '٪';
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  setTimeout(warmOffline, 7000);
  window.MIH2 = { go: go, fit: fit, page: function () { return cur; },
    zoom: function (z) { setZoom(z === undefined ? zoom : z, true); return zoom; },
    night: function (v) { if (v !== undefined) { night = !!v; LS.set('mih2.night', night); applyTheme(); } return night; } };
})();
