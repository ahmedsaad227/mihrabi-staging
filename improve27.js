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
      '.az-text,.azkar-text,.dhikr-text,.zikr-text,.zikr-show-text{font-size:var(--reading-fs,20px) !important}' +
      /* the same control now reaches every screen that is mostly text: the Quran text view,
         duas, fiqh, and the home cards that carry a passage */
      '.ayah-text,.ar-text,.mp-ar,.mp-tafsir-text,.mp-tr-text{font-size:var(--reading-fs,20px) !important;line-height:2.1 !important}' +
      '.dua-text,.fq-text,.zs-text{font-size:var(--reading-fs,20px) !important;line-height:2 !important}' +
      '.home-ayah,.home-ayah-ar,.daily-ayah-text{font-size:var(--reading-fs,20px) !important}' +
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
    card.innerHTML = '<div class="rfs-lab">حجم الخط — يطبّق على نص القرآن والأدعية والفقه والحديث والأذكار والقصص</div>' +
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

/* 7) the printed page: the paper keeps its own white around it, and a reciter chip on a tap */
(function () {
  'use strict';
  var PV = ((location.search.match(/mihpv=([ABC])/) || [])[1]) || '';
  function css() {
    if (document.getElementById('mih-page-css')) return;
    var st = document.createElement('style'); st.id = 'mih-page-css';
    st.textContent =
      'body.mih-paper,body.mih-paper #mvi,body.mih-paper #mvi .mvi-stage,body.mih-paper #mvi .mvi-cell{background:#FFFFFF!important}' +
      '#mih-recchip{position:fixed;left:8px;top:9px;z-index:9000;border:1px solid rgba(201,162,74,.55);background:rgba(18,34,52,.80);color:#fff;border-radius:99px;padding:4px 10px;font:inherit;font-size:11.5px;max-width:62vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:0;pointer-events:none;transition:opacity .18s}' +
      '#mih-recchip.on{opacity:1;pointer-events:auto}' +
      '#mih-recchip b{color:#e8c877;font-weight:700}';
    document.head.appendChild(st);
  }
  function chip() {
    /* no reciter name on the page at all: the reader picks his reciter from the ☰ menu */
    var gone = document.getElementById('mih-recchip'); if (gone) gone.remove();
    return;
    var name = document.getElementById('mvi-recname');
    var btn = document.querySelector('.mvi-rec');
    var txt = name ? (name.textContent || '').trim() : '';
    var el = document.getElementById('mih-recchip');
    if (!txt || !btn) { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement('button'); el.id = 'mih-recchip'; el.type = 'button';
      el.onclick = function () { var b = document.querySelector('.mvi-rec'); if (b) b.click(); };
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
  function tick() {
    css();
    var onPage = /^#\/mushaf/.test(location.hash || '');
    document.body.classList.toggle('mih-paper', onPage);
    if (onPage) chip();
    else { var c = document.getElementById('mih-recchip'); if (c) c.remove(); }
  }
  window.addEventListener('hashchange', function () { setTimeout(tick, 300); setTimeout(tick, 900); });
  setTimeout(tick, 900); setTimeout(tick, 1800);
  setInterval(tick, 1200);
})();

/* 8) the printed page: tap an ayah for its menu, tap its number for a mark.
   Line layout comes from the quran.com word-by-word line data, matched page by page
   against the lines detected in our own plate images; a page whose counts disagree gets no touch. */
(function () {
  'use strict';
  var ON = !/mihayah=0/.test(location.search); /* on by default; ?mihayah=0 turns it off */
  var DBG = /mihboxes=1/.test(location.search);
  var DATA = null, LOADING = false;
  function css() {
    if (document.getElementById('mih-ayah-css')) return;
    var st = document.createElement('style'); st.id = 'mih-ayah-css';
    st.textContent =
      '#mih-dbg{position:absolute;inset:0;z-index:6;pointer-events:none}' +
      '#mih-dbg b{position:absolute;display:block;background:rgba(200,60,60,.10);outline:1px solid rgba(200,60,60,.35)}' +
      '#mih-dbg i{position:absolute;display:block;background:rgba(40,120,200,.35)}' +
      '#mih-ayahsheet{position:fixed;left:0;right:0;bottom:0;z-index:9500;background:#122234;color:#fff;border-top:1px solid #C9A24A;border-radius:16px 16px 0 0;padding:10px 12px calc(14px + env(safe-area-inset-bottom,0px));transform:translateY(100%);transition:transform .18s}' +
      '#mih-ayahsheet.on{transform:none}' +
      '#mih-ayahsheet .ah{display:flex;align-items:center;justify-content:space-between;padding:2px 4px 10px;border-bottom:1px solid rgba(215,180,122,.2);margin-bottom:8px}' +
      '#mih-ayahsheet .ah b{font-size:14.5px}' +
      '#mih-ayahsheet .ah button{background:transparent;border:1px solid rgba(255,255,255,.2);color:#fff;border-radius:10px;padding:4px 10px;font:inherit;font-size:13px}' +
      '#mih-ayahsheet .ab{display:grid;grid-template-columns:1fr 1fr;gap:8px}' +
      '#mih-ayahsheet .ab button{min-height:46px;border-radius:12px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.06);color:#fff;font:inherit;font-size:14px;font-weight:600}' +
      '#mih-toast{position:fixed;left:50%;bottom:100px;transform:translateX(-50%);background:#1d3a4d;color:#fff;border:1px solid #c9a24a;border-radius:14px;padding:10px 16px;font-size:13.5px;z-index:9999}';
    document.head.appendChild(st);
  }
  function load(cb) {
    if (DATA) return cb();
    if (LOADING) return setTimeout(function () { load(cb); }, 250);
    LOADING = true;
    fetch('data/mushaf-lines.json').then(function (r) { return r.json(); }).then(function (j) {
      DATA = j || {}; LOADING = false; cb();
    }).catch(function () { LOADING = false; });
  }
  function curPage() {
    var m = (location.hash || '').match(/#\/mushaf\/(\d+)/);
    if (m) return parseInt(m[1], 10);
    try { if (window.MIH && MIH.__mvi && MIH.__mvi.page) return MIH.__mvi.page() | 0; } catch (e) { }
    var im = document.querySelector('img[src*="mushaf-pages"],img[src*="mushaf-plates"]');
    if (im) { var mm = (im.src || '').match(/p\/(\d+)\./); if (mm) return parseInt(mm[1], 10); }
    return 0;
  }
  function plate() {
    /* the page he is looking at is the one in the live cell; during a run a second copy rides
       inside the moving window, and that copy is not the page his finger is on */
    var live = document.querySelector('#mvi .mvi-cell.on img');
    if (live && live.naturalWidth > 200 && live.getBoundingClientRect().width > 40) return live;
    var best = null;
    document.querySelectorAll('#mvi img, img').forEach(function (i) {
      if ((i.src || '').indexOf('mushaf-p') >= 0 && i.naturalWidth > 200) {
        if (!best || i.getBoundingClientRect().width > best.getBoundingClientRect().width) best = i;
      }
    });
    return best;
  }
  function toast(t) {
    var o = document.getElementById('mih-toast'); if (o) o.remove();
    var d = document.createElement('div'); d.id = 'mih-toast'; d.textContent = t; document.body.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.remove(); }, 2400);
  }
  function marks() { try { return JSON.parse(localStorage.getItem('mihrabi.ayah.marks.v1') || '{}'); } catch (e) { return {}; } }
  function saveMarks(m) { try { localStorage.setItem('mihrabi.ayah.marks.v1', JSON.stringify(m)); } catch (e) { } }
  function closeSheet() { var s = document.getElementById('mih-ayahsheet'); if (s) s.classList.remove('on'); }
  try { MIH.ayahClose = closeSheet; } catch (e) { }
  try { MIH.ayahAct = act; } catch (e) { }
  try { MIH.ayahSheetOpen = function (s, a) { sheet({ s: s, a: a }); }; } catch (e) { }
  function sheet(ay) {
    var s = document.getElementById('mih-ayahsheet');
    if (!s) {
      s = document.createElement('div'); s.id = 'mih-ayahsheet';
      s.innerHTML = '<div class="ah"><b></b><button type="button" data-x="1">إغلاق</button></div><div class="ab"></div>';
      s.querySelector('[data-x]').onclick = closeSheet;
      document.body.appendChild(s);
    }
    var nm = String((window.MIH && MIH.surahName) ? MIH.surahName(ay.s) : ay.s).replace(/[\u0610-\u061A\u064B-\u0652\u0670\u06D6-\u06ED]/g, '');
    s.querySelector('.ah b').textContent = nm + ' · الآية ' + ay.a;
    var box = s.querySelector('.ab'); box.innerHTML = '';
    var mk0 = marks(), isMk = !!mk0[ay.s + ':' + ay.a];
    [['التفسير', 'tafsir'], ['الاستماع للآية', 'audio'], ['معنى الكلمات', 'words'], ['مشاركة', 'share'], ['نسخ الآية', 'copy'], [isMk ? 'إزالة العلامة' : 'حفظ العلامة', 'mark']].forEach(function (b) {
      var btn = document.createElement('button'); btn.type = 'button'; btn.textContent = b[0];
      btn.onclick = function () { act(b[1], ay); };
      box.appendChild(btn);
    });
    try { if (MIH.mviClosePanels) MIH.mviClosePanels(); } catch (e) { }
    s.classList.add('on');
  }
  /* معاني الكلمات: the two licensed files ship inside the app (data/), so this reads them
     locally with no network. السراج gives word-level rows where it has them; المختصر gives
     the ayah-level meaning where it does not, so no ayah comes up empty. */
  var _wm = null, _wmP = null;
  function loadWords(cb) {
    if (_wm) return cb(_wm);
    if (_wmP) { _wmP.then(function () { cb(_wm); }); return; }
    _wmP = Promise.all([
      fetch('data/word-meanings-v1.json').then(function (r) { return r.json(); }).catch(function () { return null; }),
      fetch('data/mokhtasar-v1.json').then(function (r) { return r.json(); }).catch(function () { return null; })
    ]).then(function (b) {
      _wm = { seraj: (b[0] && b[0].ayahs) || {}, mokh: (b[1] && b[1].ayat) || {} };
      cb(_wm);
    }).catch(function () { _wmP = null; cb(null); });
  }
  function esc2(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function openWords(s0, a0) {
    var key = s0 + ':' + a0, title = 'معاني الكلمات · ' + nm0(s0) + ' ' + ar0(a0);
    if (window.MIH && MIH.sheet) MIH.sheet(title, '<p class="sub">جار التحميل…</p>');
    loadWords(function (W) {
      var html = '';
      var node = W && W.seraj && W.seraj[key];
      var list = node ? (Array.isArray(node) ? node : (node.w || null)) : null;
      if (list && list.length) {
        html = '<div class="mp-words"><div class="mp-words-h">معاني الكلمات</div>' +
          list.map(function (e) {
            return '<div class="mp-word"><b dir="rtl" lang="ar">' + esc2(e.q) + '</b><span dir="rtl" lang="ar">' + esc2(e.m) + '</span></div>';
          }).join('') +
          '<p class="sub mp-words-src">المصدر: السراج في بيان غريب القرآن، عبر QuranEnc</p></div>';
      } else {
        var t = W && W.mokh && W.mokh[key];
        if (t) html = '<div class="mp-words"><div class="mp-words-h">معاني الكلمات</div>' +
          '<p class="mp-words-t" dir="rtl" lang="ar">' + esc2(t) + '</p>' +
          '<p class="sub mp-words-src">المصدر: المختصر في تفسير القرآن الكريم، عبر QuranEnc</p></div>';
      }
      if (!html) { toast('معنى الكلمات مش متوفر على الآية دي'); return; }
      if (window.MIH && MIH.sheet) MIH.sheet(title, html);
    });
  }
  function nm0(s) { return String((window.MIH && MIH.surahName) ? MIH.surahName(s) : s).replace(/[\u0610-\u061A\u064B-\u0652\u0670\u06D6-\u06ED]/g, ''); }
  function ar0(n) { try { return (window.MIH && MIH.arNum) ? MIH.arNum(n) : String(n); } catch (e) { return String(n); } }
  function appMark(ay, on) {
    /* the same mark has to land in the app's own bookmarks, the list the marks panel reads */
    try {
      if (!window.MIH || !MIH.state) return;
      var b = MIH.state.bookmarks || (MIH.state.bookmarks = []);
      var i = -1;
      for (var k = 0; k < b.length; k++) { if (b[k] && b[k].s === ay.s && b[k].a === ay.a) { i = k; break; } }
      if (on && i < 0) b.push({ s: ay.s, a: ay.a });
      if (!on && i >= 0) b.splice(i, 1);
      if (MIH.save) MIH.save();
    } catch (e) { }
  }
  /* the small ayah popup in the reader calls these: the sheet's own buttons are the
     proven ones, so the popup reuses them instead of growing a second set */
  function act(kind, ay) {
    if (kind === 'mark') {
      var m = marks(), id = ay.s + ':' + ay.a;
      if (m[id]) delete m[id]; else m[id] = 1;
      saveMarks(m); appMark(ay, !!m[id]);
      /* the ring lives in the number layer: re-place it so the mark shows at once,
         the same way a number tap does */
      try {
        if (window.MIH && MIH.mviScheduleNumberHits) {
          MIH.mviScheduleNumberHits();
          setTimeout(function () { try { MIH.mviScheduleNumberHits(); } catch (e) { } }, 420);
        }
      } catch (e) { }
      toast(m[id] ? ('حفظت علامة على ' + ay.s + ':' + ay.a) : ('أزيلت العلامة من ' + ay.s + ':' + ay.a));
      closeSheet(); return;
    }
    if (kind === 'copy') {
      var tx = ''; try { var rr = MIH.ayahOf(ay.s, ay.a); tx = rr ? rr[0] : ''; } catch (e) { }
      if (!tx) { toast('مش لاقي نص الآية'); return; }
      var snm = ''; try { snm = MIH.surahName ? MIH.surahName(ay.s) : ''; } catch (e) { }
      var body2 = tx + '\n' + '\uFD3E' + String(snm || '').replace(/[\u0610-\u061A\u064B-\u0652\u0670\u06D6-\u06ED]/g, '') + ' ' + (MIH.arNum ? MIH.arNum(ay.a) : ay.a) + '\uFD3F';
      try { navigator.clipboard.writeText(body2).then(function () { toast('اتنسخت الآية'); }).catch(function () { toast('مقدرتش أنسخ'); }); } catch (e) { toast('مقدرتش أنسخ'); }
      closeSheet(); return;
    }
    if (kind === 'audio') {
      closeSheet();
      var b = document.querySelector('.mvi-pb,.mvi-aplay,.a-p');
      if (b) { b.click(); toast('بيشغل الصوت'); } else toast('مفيش زرار تشغيل على الصفحة');
      return;
    }
    if (kind === 'share') {
      closeSheet();
      var u = location.origin + location.pathname + '#/mushaf/' + curPage();
      try {
        /* the share text names the surah the way a reader says it: «البقرة ٩٥», never «سورة 2 آية 95».
           The name comes from the app's own index (MIH.surahName); if it is not loaded yet the
           number is still readable, so the text never ends up empty. */
        var shNm = '';
        try {
          var sn = (window.MIH && MIH.surahName) ? MIH.surahName(ay.s) : '';
          /* the alef wasla becomes a plain alef and the Quranic marks come off, so the name reads
             «الفاتحة ٥» rather than «ٱلفاتحة ٥» - deleting the wasla would eat the alef itself */
          sn = String(sn || '').replace(/\u0671/g, '\u0627').replace(/[\u0610-\u061A\u064B-\u0652\u0670\u06D6-\u06ED]/g, '').trim();
          var an = (window.MIH && MIH.arNum) ? MIH.arNum(ay.a) : String(ay.a);
          shNm = sn ? (sn + ' ' + an) : ('الآية ' + an);
        } catch (eN) { shNm = 'الآية ' + ay.a; }
        if (navigator.share) navigator.share({ title: 'محرابي', text: shNm, url: u });
        else { navigator.clipboard.writeText(u); toast('اتنسخ رابط الصفحة'); }
      } catch (e) { toast('مقدرتش أشارك'); }
      return;
    }
    closeSheet();
    /* the tafsir and the word meanings ship inside the app (data/), so both open with no network:
       the tafsir through the app's own licensed sheet, the meanings from the same two files */
    if (kind === 'tafsir') {
      if (window.MIH && MIH.openTafsir) { try { MIH.openTafsir(ay.s, ay.a); return; } catch (e) { } }
      toast('التفسير مش متوفر على الجهاز'); return;
    }
    if (kind === 'words') { openWords(ay.s, ay.a); return; }
    toast('معنى الكلمات مش متوفر على الجهاز');
  }
  function hit(im, cx, cy) {
    var r = im.getBoundingClientRect();
    if (!r.width) return null;
    var pg = curPage(); var page = DATA[String(pg)];
    if (!page) return null;
    var px = (cx - r.left) / r.width * page.W;
    var py = (cy - r.top) / r.height * page.H;
    var line = null;
    for (var i = 0; i < page.lines.length; i++) {
      var L = page.lines[i];
      if (py >= L[0] - 4 && py <= L[1] + 4) { line = L; break; }
    }
    /* a tap that is not on a printed line is a tap on paper, ornament or frame: it does nothing */
    if (!line) return null;
    var words = line[4];
    if (!words || !words.length) return null;
    var x0 = line[2], x1 = line[3], w = x1 - x0;
    if (px < x0 || px > x1) return null;
    var total = 0; words.forEach(function (x) { total += x[2]; });
    var frac = (x1 - px) / w;            /* right to left */
    if (frac < 0) frac = 0; if (frac > 1) frac = 1;
    var acc = 0, idx = words.length - 1;
    for (var k = 0; k < words.length; k++) {
      acc += words[k][2] / total;
      if (frac <= acc) { idx = k; break; }
    }
    var wd = words[idx];
    /* the number of the ayah is printed at the end of its text: a tap on the last tenth of the run,
       or on the line that closes the ayah, is a tap on the number and it marks the ayah */
    var nearEnd = (px <= x0 + w * 0.12);
    return { s: wd[0], a: wd[1], lastLine: page.lines.indexOf(line) === page.lines.length - 1, atEnd: nearEnd };
  }
  window.__mihDbg = function (x, y) {
    var im = plate(); if (!im) return 'noim';
    var r = im.getBoundingClientRect();
    var h = null; try { h = DATA ? hit(im, x, y) : 'nodata'; } catch (e) { h = 'ERR' + e; }
    return { rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], h: h, data: !!DATA, on: !!(window.MIH && MIH._abOn), src: (im.src || '').slice(-24), vis: getComputedStyle(im).visibility };
  };
  function drawDbg(im) {
    var pg = curPage(); var page = DATA && DATA[String(pg)];
    var host = im.parentNode; if (!host) return;
    var old = document.getElementById('mih-dbg'); if (old) old.remove();
    if (!DBG || !page) return;
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    var hr = host.getBoundingClientRect(), r = im.getBoundingClientRect();
    var box = document.createElement('div'); box.id = 'mih-dbg';
    page.lines.forEach(function (L) {
      var b = document.createElement('b');
      b.style.cssText = 'left:' + (r.left - hr.left + L[2] / page.W * r.width).toFixed(1) + 'px;top:' + (r.top - hr.top + L[0] / page.H * r.height).toFixed(1) + 'px;width:' + ((L[3] - L[2]) / page.W * r.width).toFixed(1) + 'px;height:' + ((L[1] - L[0]) / page.H * r.height).toFixed(1) + 'px';
      box.appendChild(b);
    });
    host.appendChild(box);
  }
  function tick() {
    css();
    if (!ON || !/^#\/mushaf/.test(location.hash || '')) { var d = document.getElementById('mih-dbg'); if (d) d.remove(); closeSheet(); return; }
    var im = plate(); if (!im) return;
    load(function () { drawDbg(im); });
  }
  window.addEventListener('click', function (e) {
    if (!ON) return;
    var mvi = document.getElementById('mvi');
    if (!mvi || !mvi.contains(e.target)) return;
    /* a tap on the reader's own chrome (drawer, sheet, top bar, this sheet) is not a tap on the page:
       without this every click over the page area opened the ayah sheet on top of the open panel */
    /* every panel that has its own buttons has to be out of the page's own tap handling,
       or the capture listener swallows the click and the button looks dead. #mvi-menu2 (the
       ayah popup) was missing from this list: its rows only worked when clicked from script. */
    if (e.target.closest && e.target.closest('#mvi-dw,#mvi-veil,#mvi-sheet,.mvi-top,.mvi-bars,#mih-ayahsheet,#mvi-menu2,#mvi-card,.mvi-menu2')) return;
    var im = plate(); if (!im) return;
    var r = im.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
    /* decide before anything else sees the tap: on an ayah it is the ayah's tap, not the page's */
    if (!DATA) { load(function () { }); return; }
    var h = hit(im, e.clientX, e.clientY);
    if (!h) return;
    e.preventDefault(); e.stopPropagation();
    if (window.MIH && MIH._abOn) { try { MIH.abStop(true); } catch (eR) { } }
    (function () {
      if (h.atEnd) {
        var m = marks(), id = h.s + ':' + h.a;
        if (m[id]) delete m[id]; else m[id] = 1;
        saveMarks(m); appMark(h, !!m[id]);
        try { if (m[id] && window.MIH && MIH.state) { MIH.state.lastRead = { s: h.s, a: h.a }; MIH.save && MIH.save(); } } catch (eLR) { }
        toast(m[id] ? ('حفظت علامة على ' + h.s + ':' + h.a) : ('أزيلت العلامة من ' + h.s + ':' + h.a));
        return;
      }
      /* his call: no big navy sheet. The reader's small popup next to the line. */
      if (window.MIH && MIH.mviOpenCard) MIH.mviOpenCard(h.s, h.a, h.p);
      else sheet(h);
    })();
  }, true);
  window.addEventListener('hashchange', function () { setTimeout(tick, 400); setTimeout(tick, 1100); });
  setTimeout(tick, 1000); setTimeout(tick, 2000);
  setInterval(tick, 1500);
})();

/* 9) auto-browse: a stop leaves the page exactly where it was, and the parked window is released on the next touch */
(function () {
  'use strict';
  function parked() { return document.getElementById('mih-ab-scroll'); }
  function offsetOf(el) {
    var t = (el && el.style.transform) || '';
    var m = t.match(/translateY?\(([-\d.]+)px\)/);
    if (m) return Math.abs(parseFloat(m[1]));
    var m2 = t.match(/matrix\([^)]*,\s*([-\d.]+)\)/);
    return m2 ? Math.abs(parseFloat(m2[1])) : 0;
  }
  function release() {
    var clip = parked(); if (!clip) return;
    var stack = clip.firstChild;
    var y = stack ? offsetOf(stack) : 0;
    var h = clip.getBoundingClientRect().height || 1;
    var first = clip.querySelector('img');
    var n = 0;
    if (first) { var m = (first.src || '').match(/p\/(\d+)\./); if (m) n = parseInt(m[1], 10); }
    var cell = document.querySelector('#mvi .mvi-cell');
    if (cell) cell.style.visibility = '';
    clip.parentNode.removeChild(clip);
    window.__mihParked = false;
    if (n && y >= h * 0.5) location.hash = '#/mushaf/' + (n + 1);
  }
  document.addEventListener('click', function (e) {
    if (!parked()) return;
    var mvi = document.getElementById('mvi');
    if (mvi && mvi.contains(e.target)) release();
  }, true);
  window.addEventListener('hashchange', function () { if (parked()) release(); });
})();

/* 10) auto-browse leaves the page and moves into the ☰ menu, beside the mushaf row:
   one block holds the pace and start/stop. The page keeps no control of its own. */
(function () {
  'use strict';
  function mins() { try { return MIH.abMinutes(); } catch (e) { return 10; } }
  function arn(n) { try { return MIH.arNum(n); } catch (e) { return String(n); } }
  function running() { try { return !!MIH.abRunning(); } catch (e) { return false; } }
  var last = null;
  function render() {
    var host = document.getElementById('mih-ab-drawer'); if (!host) return;
    var on = running(), sig = on + ':' + mins();
    if (sig === last) return;
    last = sig;
    host.innerHTML = '<div class="dr-ab">' +
      '<div class="dr-ab-h">التصفح التلقائي</div>' +
      '<div class="dr-ab-step"><button type="button" data-mab="dec" aria-label="أقل">−</button>' +
      '<span>الجزء في ' + arn(mins()) + ' دقيقة</span>' +
      '<button type="button" data-mab="inc" aria-label="أكثر">+</button></div>' +
      '<button type="button" class="dr-ab-go' + (on ? ' on' : '') + '" data-mab="go">' +
      (on ? '❚❚ إيقاف التصفح' : '▶ ابدأ التصفح') + '</button></div>';
  }
  function inject() {
    var dr = document.getElementById('dr'); if (!dr) return;
    if (!document.getElementById('mih-ab-drawer')) {
      var card = document.createElement('div');
      card.className = 'dr-card'; card.id = 'mih-ab-drawer';
      var row = null;
      Array.prototype.forEach.call(dr.querySelectorAll('.dr-row'), function (b) {
        if (!row && (b.textContent || '').indexOf('المصحف بالصفحات') >= 0) row = b;
      });
      if (row && row.parentNode) row.parentNode.insertBefore(card, row.nextSibling);
      else dr.appendChild(card);
      last = null;
    }
    render();
  }
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-action="drawer-open"]') : null;
    if (!b) return;
    setTimeout(inject, 50); setTimeout(inject, 300);
  }, true);
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-mab]') : null;
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    var a = b.getAttribute('data-mab');
    try {
      if (a === 'go') { if (running()) MIH.abStop(); else { MIH.abStart(); try { MIH._abPaused = false; } catch (eP) { } } }
      else if (a === 'inc') MIH.abSetSpeed(1);
      else if (a === 'dec') MIH.abSetSpeed(-1);
    } catch (e0) { }
    last = null; render();
  }, true);
  /* الـbar بيتحدّث بس وهو ظاهر: الكتابة على عناصر مخفية كانت بتصحّي MutationObserver كل ٠.٩ ثانية */
  setInterval(function () { var d = document.getElementById('dr'); if (d && (d.offsetParent || d.getClientRects().length)) render(); }, 900);
  /* the page carries no control of its own, whatever else tries to bring one back */
  function noPageButtons() {
    ['mih-ab-toggle', 'mih-ab-cfg', 'mih-ab-fab', 'mih-ab-mini'].forEach(function (id) {
      var e = document.getElementById(id);
      if (e && e.style.display !== 'none') { try { e.style.setProperty('display', 'none', 'important'); } catch (x) { } }
    });
  }
  noPageButtons(); setInterval(noPageButtons, 700);
})();

/* ── التصفح التلقائي متشال من الواجهة (أحمد، 30 ديسمبر 14:43: «شيله خالص») ──
   الكود كله لسه موجود في quran-img.js و app.js؛ رجّع الفلاج ده true يرجع زي ما كان. */
window.MIH_AUTO_BROWSE = true; /* رجّعه أحمد 30 Dec 18:48 — الكود ظاهر تاني */
(function () {
  'use strict';
  if (window.MIH_AUTO_BROWSE) return;
  var pending = false;
  function kill() {
    pending = false;
    try { if (window.MIH && MIH.abRunning && MIH.abRunning() && MIH.abStop) MIH.abStop(); } catch (e) { }
    try { if (window.MIH && MIH.mviAutoOn && MIH.mviAutoOn() && MIH.mviAutoPause) MIH.mviAutoPause(); } catch (e2) { }
    ['mih-ab-fab', 'mih-ab-mini', 'mih-ab-panel', 'mih-ab-drawer', 'mih-ab-cfg', 'mih-ab-scroll', 'mih-ab-toggle', 'mvi-auto'].forEach(function (id) {
      var el = document.getElementById(id); if (el) el.remove();
    });
    var q = '[data-ab-plate],[data-ab-act],[data-mvi="d-auto"],[data-mab],[data-ab-fail],[data-ab-panel]';
    var n = document.querySelectorAll(q);
    for (var i = 0; i < n.length; i++) n[i].remove();
    /* أي صف/زر ظاهر بيقول «التصفح التلقائي» */
    var all = document.querySelectorAll('button,a,li,[role="button"]');
    for (var j = 0; j < all.length; j++) {
      var t = all[j].textContent || '';
      if (t.length < 60 && /التصفح التلقائي|Auto-browse|ابدأ التصفح|Start auto-browse/.test(t)) all[j].remove();
    }
  }
  function soon() { if (pending) return; pending = true; setTimeout(kill, 60); }
  [200, 800, 2000, 4000].forEach(function (ms) { setTimeout(kill, ms); });
  document.addEventListener('DOMContentLoaded', soon);
  window.addEventListener('hashchange', soon);
  try { new MutationObserver(soon).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) { }
  window.MIH_killAuto = kill;
})();
