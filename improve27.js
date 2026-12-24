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
