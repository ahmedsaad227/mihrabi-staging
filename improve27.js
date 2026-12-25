/* MIHRABI improvements 25/12 — 1) «كمّل قراءة» in the stories library */
(function () {
  'use strict';
  var KEY = 'mihrabi.stories.v1';
  var LAST = KEY + '.lastopened';

  function read() {
    var s;
    try { s = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { s = {}; }
    s.rec = s.rec || []; s.pos = s.pos || {}; s.fav = s.fav || [];
    return s;
  }
  function write(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { } }

  function stories() {
    var d = window.MIH_STORIES || { stories: [] };
    return d.stories || [];
  }
  function byId(id) {
    var a = stories();
    for (var i = 0; i < a.length; i++) { if (a[i].id === id) return a[i]; }
    return null;
  }
  function title(s) {
    if (!s) return '';
    var t = s.title || {};
    return t.ar || t.en || s.id || '';
  }
  function catOf(s) {
    if (!s) return '';
    var d = window.MIH_STORIES || { categories: [] };
    var c = (d.categories || []).filter(function (x) { return x.id === s.cat; })[0];
    if (!c) return '';
    return (c.ar || c.en || '');
  }

  function route() { return (location.hash || '#/home'); }
  function isReader(h) { return /^#\/stories\/[^/]+$/.test(h || ''); }
  function storyId(h) { return decodeURIComponent((h || '').split('/')[2] || ''); }

  /* --- remember where he stopped inside a story --- */
  var saveTimer = null;
  function savePos() {
    var h = route();
    if (!isReader(h)) return;
    var id = storyId(h);
    var y = Math.round(window.pageYOffset || document.documentElement.scrollTop || 0);
    var s = read();
    if (s.pos[id] !== y) { s.pos[id] = y; s.last = id; write(s); }
  }
  window.addEventListener('scroll', function () {
    if (saveTimer) return;
    saveTimer = setTimeout(function () { saveTimer = null; savePos(); }, 300);
  }, { passive: true });

  /* --- the resume card at the top of the library --- */
  function removeCard() {
    var old = document.getElementById('st-resume');
    if (old && old.parentNode) old.parentNode.removeChild(old);
  }

  function buildCard(s) {
    var st = read();
    var id = st.last && byId(st.last) ? st.last : (st.rec || [])[0];
    var story = byId(id);
    if (!story) return null;
    var y = st.pos[id] || 0;
    var pct = '';
    if (y > 0) {
      var doc = document.documentElement;
      var total = Math.max(1, (doc.scrollHeight || 1) - window.innerHeight);
      var p = Math.min(99, Math.round((y / total) * 100));
      if (p > 2) pct = p + '%';
    }
    var wrap = document.createElement('div');
    wrap.id = 'st-resume';
    wrap.className = 'card st-resume';
    wrap.setAttribute('role', 'region');
    wrap.innerHTML =
      '<div class="st-resume-lab">كمّل قراءة</div>' +
      '<b class="st-resume-t">' + esc(title(story)) + '</b>' +
      '<div class="st-resume-sub">' + esc(catOf(story)) + (pct ? ' · وقفت عند ' + pct : '') + '</div>' +
      '<button class="btn btn-sm btn-primary st-resume-go" type="button">افتح من حيث وقفت</button>';
    wrap.querySelector('.st-resume-go').addEventListener('click', function () {
      var s2 = read();
      s2.last = id; write(s2);
      window.__stResumeTo = { id: id, y: (read().pos[id] || 0) };
      location.hash = '#/stories/' + id;
    });
    return wrap;
  }

  function inject() {
    if (route() !== '#/stories') { removeCard(); return; }
    var root = document.getElementById('sto-root');
    if (!root) return;
    removeCard();
    var st = read();
    var id = st.last || (st.rec || [])[0];
    if (!id || !byId(id)) return;
    var card = buildCard();
    if (!card) return;
    var head = root.querySelector('.section-head');
    if (head && head.nextSibling) root.insertBefore(card, head.nextSibling);
    else root.insertBefore(card, root.firstChild);
  }

  /* --- put him back where he stopped when he came from the resume card --- */
  function restore() {
    var go = window.__stResumeTo;
    if (!go || !isReader(route()) || storyId(route()) !== go.id) return;
    window.__stResumeTo = null;
    var tries = 0;
    (function tick() {
      tries++;
      if (tries > 20) return;
      if (window.pageYOffset < go.y - 40) { window.scrollTo(0, go.y); }
      else if (Math.abs(window.pageYOffset - go.y) > 40) { window.scrollTo(0, go.y); }
      setTimeout(tick, 120);
    })();
  }

  function tick() { inject(); restore(); }
  window.addEventListener('hashchange', function () { setTimeout(tick, 120); setTimeout(tick, 500); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(tick, 400); });
  else setTimeout(tick, 400);
  setTimeout(tick, 1500);

  /* small styles, kept in the app's own palette */
  var css = document.createElement('style');
  css.id = 'st-resume-css';
  css.textContent =
    '#st-resume{margin:10px 0 14px;padding:12px 14px;border:1px solid rgba(201,162,74,.55);border-radius:14px;background:rgba(201,162,74,.08)}' +
    '#st-resume .st-resume-lab{font-size:12px;letter-spacing:.02em;color:#c9a24a;margin-bottom:4px}' +
    '#st-resume .st-resume-t{display:block;font-size:17px;line-height:1.5}' +
    '#st-resume .st-resume-sub{font-size:13px;opacity:.75;margin:2px 0 10px}' +
    '#st-resume .st-resume-go{width:100%}';
  document.head.appendChild(css);

  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
})();

/* 2) hadith: a star on every hadith and a «المفضلة» filter, kept on the device */
(function () {
  'use strict';
  var KEY = 'mihrabi.hadith.fav.v1';
  function read() {
    try { var a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  function write(a) { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) { } }
  function here() { return (location.hash || '').indexOf('#/hadith') === 0; }
  function keyOf(box) {
    var host = box.closest('#hadith-nawawi') ? 'n' : 'q';
    var n = box.querySelector('.hadith-num .num');
    return host + ':' + (n ? n.textContent.trim() : '');
  }
  function paint() {
    var on = document.getElementById('hd-fav-only') && document.getElementById('hd-fav-only').getAttribute('data-on') === '1';
    var favs = read();
    var items = document.querySelectorAll('details.hadith-item');
    for (var i = 0; i < items.length; i++) {
      var b = items[i];
      var k = keyOf(b);
      var isFav = favs.indexOf(k) > -1;
      var st = b.querySelector('.hd-star');
      if (!st) {
        st = document.createElement('button');
        st.type = 'button';
        st.className = 'hd-star';
        st.setAttribute('aria-label', 'مفضلة');
        var sum = b.querySelector('summary');
        if (sum) sum.appendChild(st);
        (function (box, btn) {
          btn.addEventListener('click', function (e) {
            e.preventDefault(); e.stopPropagation();
            var kk = keyOf(box), arr = read(), j = arr.indexOf(kk);
            if (j > -1) arr.splice(j, 1); else arr.push(kk);
            write(arr); paint();
          });
        })(b, st);
      }
      st.textContent = isFav ? '★' : '☆';
      st.setAttribute('aria-pressed', isFav ? 'true' : 'false');
      b.style.display = (on && !isFav) ? 'none' : '';
    }
    var c = document.getElementById('hd-fav-count');
    if (c) c.textContent = favs.length;
  }
  function bar() {
    var v = document.querySelector('#hadith-view, .view');
    if (!v) return;
    var host = document.querySelector('h1.h1');
    if (!host) return;
    if (document.getElementById('hd-fav-bar')) return;
    var d = document.createElement('div');
    d.id = 'hd-fav-bar';
    d.className = 'hd-fav-bar';
    d.innerHTML = '<button type="button" class="chip on" data-f="0">الكل</button>' +
      '<button type="button" class="chip" data-f="1">★ المفضلة (<span id="hd-fav-count">0</span>)</button>';
    var head = host.closest('.section-head') || host.parentNode;
    if (head && head.parentNode) head.parentNode.insertBefore(d, head.nextSibling);
    d.addEventListener('click', function (e) {
      var b = e.target.closest('[data-f]'); if (!b) return;
      var on = b.getAttribute('data-f') === '1';
      var only = document.getElementById('hd-fav-only');
      if (!only) { only = document.createElement('span'); only.id = 'hd-fav-only'; only.style.display = 'none'; d.appendChild(only); }
      only.setAttribute('data-on', on ? '1' : '0');
      [].forEach.call(d.querySelectorAll('[data-f]'), function (x) { x.classList.toggle('on', x === b); });
      paint();
    });
    paint();
  }
  var css = document.createElement('style');
  css.textContent = '.hd-fav-bar{display:flex;gap:8px;margin:10px 0 4px;flex-wrap:wrap}' +
    '.hd-fav-bar .chip{border:1px solid rgba(201,162,74,.5);background:transparent;color:inherit;border-radius:99px;padding:6px 12px;font:inherit;font-size:14px}' +
    '.hd-fav-bar .chip.on{background:rgba(201,162,74,.18);border-color:#c9a24a}' +
    'details.hadith-item summary{display:flex;align-items:center;gap:8px}' +
    '.hd-star{margin-inline-start:auto;background:none;border:0;font-size:19px;line-height:1;color:#c9a24a;padding:2px 6px;cursor:pointer}';
  document.head.appendChild(css);
  function tick() { if (!here()) return; bar(); paint(); }
  window.addEventListener('hashchange', function () { setTimeout(tick, 150); setTimeout(tick, 600); });
  setTimeout(tick, 700); setTimeout(tick, 1600);
  setInterval(tick, 1200);
})();

/* 3) settings: the size of the reading text, three steps, remembered on the device */
(function () {
  'use strict';
  var KEY = 'mihrabi.readfs.v1';
  var STEPS = [{ k: 's', px: 17, t: 'صغير' }, { k: 'm', px: 20, t: 'متوسط' }, { k: 'l', px: 24, t: 'كبير' }];
  function read() { try { return localStorage.getItem(KEY) || 'm'; } catch (e) { return 'm'; } }
  function write(k) { try { localStorage.setItem(KEY, k); } catch (e) { } }
  function apply() {
    var k = read();
    var s = STEPS.filter(function (x) { return x.k === k; })[0] || STEPS[1];
    document.documentElement.style.setProperty('--reading-fs', s.px + 'px');
  }
  function css() {
    if (document.getElementById('rfs-css')) return;
    var st = document.createElement('style');
    st.id = 'rfs-css';
    st.textContent =
      '.hadith-ar,.hadith-en{font-size:var(--reading-fs,20px) !important;line-height:2 !important}' +
      '.sto-p{font-size:var(--reading-fs,20px) !important}' +
      '.az-text,.azkar-text,.dhikr-text{font-size:var(--reading-fs,20px) !important}' +
      '#rfs-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:6px 0 2px}' +
      '#rfs-row button{border:1px solid rgba(201,162,74,.5);background:transparent;color:inherit;border-radius:99px;padding:7px 14px;font:inherit;font-size:14px}' +
      '#rfs-row button.on{background:rgba(201,162,74,.18);border-color:#c9a24a}' +
      '#rfs-card{padding:14px 16px}' +
      '#rfs-card .rfs-lab{font-size:14px;opacity:.8;margin-bottom:8px}' +
      '#rfs-card .rfs-demo{margin-top:10px;font-size:var(--reading-fs,20px);line-height:2;opacity:.9}';
    document.head.appendChild(st);
  }
  function build() {
    if ((location.hash || '').indexOf('#/settings') !== 0) return;
    if (document.getElementById('rfs-card')) return;
    var h1 = document.querySelector('h1.h1');
    if (!h1) return;
    var host = h1.closest('.section-head') || h1.parentNode;
    var card = document.createElement('div');
    card.className = 'card';
    card.id = 'rfs-card';
    card.innerHTML = '<div class="rfs-lab">حجم خط القراءة — يطبّق على الحديث والأذكار والقصص</div>' +
      '<div id="rfs-row">' + STEPS.map(function (s) {
        return '<button type="button" data-rfs="' + s.k + '" class="' + (read() === s.k ? 'on' : '') + '">' + s.t + '</button>';
      }).join('') + '</div>' +
      '<div class="rfs-demo">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ — نموذج للنص بالحجم المختار.</div>';
    if (host && host.parentNode) host.parentNode.insertBefore(card, host.nextSibling);
    card.addEventListener('click', function (e) {
      var b = e.target.closest('[data-rfs]'); if (!b) return;
      write(b.getAttribute('data-rfs')); apply();
      [].forEach.call(card.querySelectorAll('[data-rfs]'), function (x) { x.classList.toggle('on', x === b); });
    });
  }
  function tick() { css(); apply(); build(); }
  window.addEventListener('hashchange', function () { setTimeout(tick, 200); setTimeout(tick, 700); });
  setTimeout(tick, 800); setTimeout(tick, 1700);
  setInterval(tick, 1500);
})();

/* 4) khatma: a finish-date forecast, from the reading rate the user picks */
(function () {
  'use strict';
  var KEY = 'mihrabi.khatma.rate.v1';
  var RATES = [{ k: '1', j: 1, t: 'جزء / يوم' }, { k: '0.5', j: 0.5, t: 'نصف جزء' }, { k: '0.25', j: 0.25, t: 'ربع جزء' }];
  function readRate() { try { return localStorage.getItem(KEY) || '1'; } catch (e) { return '1'; } }
  function writeRate(k) { try { localStorage.setItem(KEY, k); } catch (e) { } }
  function arDigits(s) { return String(s).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }); }
  function arNum(n) { return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }); }
  function css() {
    if (document.getElementById('khf-css')) return;
    var st = document.createElement('style'); st.id = 'khf-css';
    st.textContent =
      '#khf-card{padding:14px 16px;margin:10px 0}' +
      '#khf-card .khf-h{font-size:15px;font-weight:700;margin-bottom:4px}' +
      '#khf-card .khf-sub{font-size:13px;opacity:.75;margin-bottom:10px}' +
      '#khf-chips{display:flex;gap:8px;flex-wrap:wrap}' +
      '#khf-chips button{border:1px solid rgba(201,162,74,.5);background:transparent;color:inherit;border-radius:99px;padding:7px 13px;font:inherit;font-size:13px}' +
      '#khf-chips button.on{background:rgba(201,162,74,.18);border-color:#c9a24a}' +
      '#khf-out{margin-top:11px;font-size:14px;line-height:1.9}' +
      '#khf-out b{color:#e8c877}';
    document.head.appendChild(st);
  }
  function pct() {
    var e = document.getElementById('khatma-pct');
    if (!e) return null;
    var m = arDigits(e.textContent || '').match(/\d+(\.\d+)?/);
    if (!m) return null;
    var v = parseFloat(m[0]);
    if (v > 100) v = v / 100;
    return Math.max(0, Math.min(100, v));
  }
  function fmt(d) {
    var days = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    var mon = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    return days[d.getDay()] + ' ' + arNum(d.getDate()) + ' ' + mon[d.getMonth()];
  }
  function out() {
    var el = document.getElementById('khf-out'); if (!el) return;
    var p = pct(); if (p === null) { el.textContent = 'افتح الختمة الأولى عشان أحسب لك الباقي.'; return; }
    var left = 30 * (100 - p) / 100;
    var rk = readRate();
    var r = RATES.filter(function (x) { return x.k === rk; })[0] || RATES[0];
    if (left <= 0.02) { el.innerHTML = 'خلصت الختمة كلها — <b>تقبل الله</b>.'; return; }
    var days = Math.ceil(left / r.j);
    var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + days);
    el.innerHTML = 'باقي <b>' + arNum(left.toFixed(left < 1 ? 1 : 0)) + '</b> جزء من ٣٠ — بمعدل <b>' + r.t +
      '</b> تخلص في <b>' + fmt(d) + '</b> (' + arNum(days) + ' يوم).';
  }
  function build() {
    var grid = document.getElementById('khatma-grid');
    var bar = document.getElementById('khatma-bar');
    var anchor = grid || bar;
    if (!anchor || document.getElementById('khf-card')) return;
    var card = document.createElement('div');
    card.id = 'khf-card'; card.className = 'card';
    var h = document.createElement('div'); h.className = 'khf-h'; h.textContent = 'توقع الختمة';
    var sub = document.createElement('div'); sub.className = 'khf-sub'; sub.textContent = 'اختر معدلك اليومي وأنا أحسب يوم الختام.';
    var chips = document.createElement('div'); chips.id = 'khf-chips';
    RATES.forEach(function (r) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = r.t; b.setAttribute('data-khf', r.k);
      b.onclick = function () { writeRate(r.k); paint(); };
      chips.appendChild(b);
    });
    var o = document.createElement('div'); o.id = 'khf-out';
    card.appendChild(h); card.appendChild(sub); card.appendChild(chips); card.appendChild(o);
    if (grid) anchor.parentNode.insertBefore(card, grid);
    else anchor.parentNode.insertBefore(card, anchor.nextSibling);
  }
  function paint() {
    var rk = readRate();
    var bs = document.querySelectorAll('#khf-chips button');
    for (var i = 0; i < bs.length; i++) bs[i].classList.toggle('on', bs[i].getAttribute('data-khf') === rk);
    out();
  }
  function tick() {
    if (!/^#\/khatma/.test(location.hash || '')) return;
    css(); build(); paint();
  }
  window.addEventListener('hashchange', function () { setTimeout(tick, 200); setTimeout(tick, 700); });
  setTimeout(tick, 800); setTimeout(tick, 1700);
  setInterval(tick, 1500);
})();

/* 5) tasbih: a bar for the round, and a haptic plus a clear note when the round closes */
(function () {
  'use strict';
  var armed = true, last = -1, target = 33;
  function css() {
    if (document.getElementById('tsg-css')) return;
    var st = document.createElement('style'); st.id = 'tsg-css';
    st.textContent =
      '#tsg-wrap{margin:8px auto 0;max-width:260px;text-align:center}' +
      '#tsg-bar{height:6px;border-radius:99px;background:rgba(255,255,255,.14);overflow:hidden}' +
      '#tsg-bar i{display:block;height:100%;width:0;background:#c9a24a;transition:width .2s}' +
      '#tsg-txt{font-size:12px;opacity:.75;margin-top:6px}' +
      '#tsg-toast{position:fixed;left:50%;bottom:96px;transform:translateX(-50%);background:#1d3a4d;color:#fff;border:1px solid #c9a24a;border-radius:14px;padding:11px 18px;font-size:14px;z-index:9999;box-shadow:0 8px 24px rgba(0,0,0,.4)}';
    document.head.appendChild(st);
  }
  function num() {
    var e = document.getElementById('tasbih-num'); if (!e) return null;
    var m = String(e.textContent || '').replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).match(/\d+/);
    return m ? parseInt(m[0], 10) : null;
  }
  function readTarget() {
    var els = document.querySelectorAll('.tasbih-label,#tasbih-label');
    for (var i = 0; i < els.length; i++) {
      var t = String(els[i].textContent || '').replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); });
      var m = t.match(/\d+\s*\/\s*(\d+)/);
      if (m && +m[1] > 1) return +m[1];
    }
    return 33;
  }
  function toast(t) {
    var old = document.getElementById('tsg-toast'); if (old) old.remove();
    var d = document.createElement('div'); d.id = 'tsg-toast'; d.textContent = t;
    document.body.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.remove(); }, 3400);
  }
  function buzz() { try { if (navigator.vibrate) navigator.vibrate([90, 60, 90]); } catch (e) { } }
  function paint(n) {
    var bar = document.querySelector('#tsg-bar i'); if (!bar) return;
    bar.style.width = Math.min(100, (n / target) * 100) + '%';
    var t = document.getElementById('tsg-txt');
    if (t) t.textContent = 'الجولة: ' + n + ' من ' + target + ' — هزّة لما تخلص';
  }
  function build() {
    if (document.getElementById('tsg-wrap')) return;
    var numEl = document.getElementById('tasbih-num'); if (!numEl) return;
    var w = document.createElement('div'); w.id = 'tsg-wrap';
    w.innerHTML = '<div id="tsg-bar"><i></i></div><div id="tsg-txt"></div>';
    numEl.parentNode.insertBefore(w, numEl.nextSibling);
    target = readTarget();
    paint(num() || 0);
  }
  function check() {
    if (!/^#\/tasbih/.test(location.hash || '')) return;
    css(); build();
    var n = num(); if (n === null) return;
    if (n === last) return;
    var prev = last; last = n;
    paint(n);
    if (prev >= target - 1 && n < prev && armed) {
      buzz(); toast('خلصت جولة ' + target + ' — تقبل الله');
      armed = false; setTimeout(function () { armed = true; }, 2500);
    }
    if (n === 0) armed = true;
  }
  window.addEventListener('hashchange', function () { setTimeout(check, 250); setTimeout(check, 800); });
  setTimeout(check, 900); setTimeout(check, 1800);
  setInterval(check, 600);
})();

/* 6) azkar: a progress bar for the section and a next button that stays in reach */
(function () {
  'use strict';
  function css() {
    if (document.getElementById('azp-css')) return;
    var st = document.createElement('style'); st.id = 'azp-css';
    st.textContent =
      '#azp-bar{position:sticky;top:0;z-index:60;height:5px;background:rgba(255,255,255,.12)}' +
      '#azp-bar i{display:block;height:100%;width:0;background:#c9a24a;transition:width .2s}' +
      '#azp-next{position:fixed;left:12px;top:94px;z-index:9000;border:1px solid #c9a24a;background:#1d3a4d;color:#fff;border-radius:99px;padding:7px 14px;font:inherit;font-size:13px;box-shadow:0 6px 18px rgba(0,0,0,.35)}' +
      '#azp-next:disabled{opacity:.4}';
    document.head.appendChild(st);
  }
  function reader() { return document.getElementById('az-reader') || document.querySelector('.az-reader'); }
  function nextBtn() {
    return document.querySelector('.az-nav-b[data-az="next"]');
  }
  function clear() {
    var b = document.getElementById('azp-next'); if (b) b.remove();
    var bar = document.getElementById('azp-bar'); if (bar) bar.remove();
  }
  function counter() {
    var ar = function (t) { return String(t).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }); };
    var els = document.querySelectorAll('span,div,b,strong');
    for (var i = 0; i < els.length; i++) {
      if (els[i].children.length) continue;
      var t = ar(els[i].textContent || '').trim();
      var m = t.match(/^(\d{1,3})\s*\/\s*(\d{1,3})$/);
      if (m && +m[2] > 1) return { done: +m[1], total: +m[2] };
    }
    return null;
  }
  function paint() {
    var r = reader(); if (!r) return;
    var bar = document.querySelector('#azp-bar i');
    var c = counter();
    var p;
    if (c) p = Math.min(100, (c.done / c.total) * 100);
    else {
      var h = r.scrollHeight - r.clientHeight;
      p = h > 8 ? Math.min(100, Math.max(0, (r.scrollTop / h) * 100)) : 100;
    }
    if (bar) bar.style.width = p + '%';
    var nb = document.getElementById('azp-next');
    var src = nextBtn();
    if (nb && src) nb.disabled = !!src.disabled;
  }
  function build() {
    var r = reader(); if (!r || document.getElementById('azp-bar')) return;
    css();
    var bar = document.createElement('div'); bar.id = 'azp-bar'; bar.innerHTML = '<i></i>';
    r.parentNode.insertBefore(bar, r);
    var nb = document.createElement('button'); nb.id = 'azp-next'; nb.type = 'button'; nb.textContent = 'التالي ←';
    nb.onclick = function () { var b = nextBtn(); if (b && !b.disabled) b.click(); };
    document.body.appendChild(nb);
    r.addEventListener('scroll', paint);
    paint();
  }
  function tick() {
    if (!/^#\/(azkar|adhkar)/.test(location.hash || '')) { clear(); return; }
    if (!nextBtn()) { clear(); return; }
    build(); paint();
  }
  window.addEventListener('hashchange', function () { setTimeout(tick, 200); setTimeout(tick, 700); });
  setTimeout(tick, 800); setTimeout(tick, 1600);
  setInterval(tick, 1200);
})();

/* 7) the printed page: a thin rule at each edge of the text block, and a reciter chip that opens the audio list */
(function () {
  'use strict';
  var PV = ((location.search.match(/mihpv=([ABC])/) || [])[1]) || '';
  var INSET = 0.0055;   /* measured from his reference picture: the rule sits 4px in on a 713px page */   /* share of the plate width kept clear inside the frame */
  var TOP = 0.004, BOT = 0.004;
  function css() {
    if (document.getElementById('mih-rules-css')) return;
    var st = document.createElement('style'); st.id = 'mih-rules-css';
    st.textContent =
      '#mih-rules{position:absolute;inset:0;pointer-events:none;z-index:5}' +
      '#mih-rules i{position:absolute;width:1.6px;background:rgba(40,34,28,.62)}' +
      (PV === 'C' ? '#mvi img[src*="mushaf-pages"]{height:100vh!important;width:auto!important;max-width:none!important;max-height:none!important;object-fit:contain!important;display:block;margin:0 auto}' : '') +
      (PV ? 'html body{background:#FFFFFF!important}#mvi,#mvi .mvi-stage,#mvi .mvi-cell{background:#FFFFFF!important}#mvi .mvi-stage{height:100vh!important}#mvi .mvi-cell{height:100%!important;display:flex;align-items:center;justify-content:center}' : '') +
      '#mih-recchip{position:fixed;left:8px;top:9px;z-index:9000;border:1px solid rgba(201,162,74,.55);background:rgba(18,34,52,.80);color:#fff;border-radius:99px;padding:4px 10px;font:inherit;font-size:11.5px;max-width:62vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '#mih-recchip{opacity:0;pointer-events:none;transition:opacity .18s}' +
      '#mih-recchip.on{opacity:1;pointer-events:auto}' +
      '#mih-recchip b{color:#e8c877;font-weight:700}';
    document.head.appendChild(st);
  }
  function plate() {
    var im = document.getElementById('mvi-img');
    if (im && im.tagName === 'IMG') return im;
    var best = null;
    document.querySelectorAll('#mvi img, img').forEach(function (i) {
      if ((i.src || '').indexOf('mushaf-pages') >= 0 && i.naturalWidth > 200) {
        if (!best || i.getBoundingClientRect().width > best.getBoundingClientRect().width) best = i;
      }
    });
    return best;
  }
  function draw() {
    if (!/^#\/mushaf/.test(location.hash || '')) { clear(); return; }
    css();
    var im = plate(); if (!im) { clear(); return; }
    var host = im.parentNode;
    if (!host) return;
    var hr = host.getBoundingClientRect(), r = im.getBoundingClientRect();
    if (!r.width) return;
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    var box = document.getElementById('mih-rules');
    if (!box || box.parentNode !== host) {
      if (box && box.parentNode) box.parentNode.removeChild(box);
      box = document.createElement('div'); box.id = 'mih-rules';
      box.innerHTML = '<i></i><i></i>';
      host.appendChild(box);
    }
    /* the plate is wider than the screen, so the rules sit at the visible edges of the text block */
    var cw = document.documentElement.clientWidth || window.innerWidth;
    var vl = Math.max(r.left, 0), vr = Math.min(r.right, cw - 16);
    var vt = Math.max(r.top, 0), vb = Math.min(r.bottom, document.documentElement.clientHeight || window.innerHeight);
    var vw = vr - vl, vh = vb - vt;
    var x1 = vl - hr.left + vw * INSET;
    var x2 = vr - hr.left - vw * INSET;
    var y1 = vt - hr.top + vh * TOP;
    var y2 = vb - hr.top - vh * BOT;
    if (PV === 'A') { y1 = vt - hr.top + vh * 0.075; y2 = vb - hr.top - vh * 0.085; }
    var ls = box.querySelectorAll('i');
    ls[0].style.cssText = 'left:' + x1.toFixed(1) + 'px;top:' + y1.toFixed(1) + 'px;height:' + (y2 - y1).toFixed(1) + 'px';
    ls[1].style.cssText = 'left:' + x2.toFixed(1) + 'px;top:' + y1.toFixed(1) + 'px;height:' + (y2 - y1).toFixed(1) + 'px';
    chip();
  }
  function chip() {
    var name = document.getElementById('mvi-recname');
    var btn = document.querySelector('.mvi-rec');
    var txt = name ? (name.textContent || '').trim() : '';
    var el = document.getElementById('mih-recchip');
    if (!txt || !btn) { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement('button'); el.id = 'mih-recchip'; el.type = 'button';
      el.onclick = function () {
        var b = document.querySelector('.mvi-rec');
        if (b) b.click();
      };
      document.body.appendChild(el);
    }
    if (el.getAttribute('data-n') !== txt) { el.setAttribute('data-n', txt); el.innerHTML = '<b>' + txt + '</b> ▾'; }
    if (!window.__mihChipTap) {
      window.__mihChipTap = 1;
      document.addEventListener('click', function (ev) {
        var mvi = document.getElementById('mvi');
        if (!mvi || !mvi.contains(ev.target)) return;
        var c2 = document.getElementById('mih-recchip');
        if (!c2 || c2 === ev.target || c2.contains(ev.target)) return;
        c2.classList.add('on');
        clearTimeout(window.__mihChipT);
        window.__mihChipT = setTimeout(function () { c2.classList.remove('on'); }, 2000);
      }, true);
    }
  }
  function clear() {
    var b = document.getElementById('mih-rules'); if (b) b.remove();
    var c = document.getElementById('mih-recchip'); if (c) c.remove();
  }
  window.addEventListener('hashchange', function () { setTimeout(draw, 300); setTimeout(draw, 900); });
  window.addEventListener('resize', function () { setTimeout(draw, 200); });
  setTimeout(draw, 900); setTimeout(draw, 1800);
  setInterval(draw, 1200);
})();
