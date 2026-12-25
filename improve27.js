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
