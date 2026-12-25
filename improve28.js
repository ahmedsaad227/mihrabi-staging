/* 1) the heavy data lives in its own files now, not inside app.js: the azkar, the hadith, the
   stories and the minhaj load when the screen that reads them opens, and a screen that needs
   them waits for them instead of drawing an empty page. Nothing about the screens changed. */
(function () {
  'use strict';
  var SETS = {
    '#/azkar': ['MIH_AZKAR', 'data/azkar.js'],
    '#/hadith': ['MIH_HADITH', 'data/hadith.js'],
    '#/fiqh': ['MIH_MINHAJ', 'data/minhaj.js'],
    '#/stories': ['MIH_STORIES', 'data/stories.js']
  };
  var loading = {};
  function load(glob, file) {
    if (window[glob]) return Promise.resolve(true);
    if (loading[glob]) return loading[glob];
    loading[glob] = new Promise(function (res) {
      var s = document.createElement('script');
      s.src = file; s.async = true;
      s.onload = function () { res(true); };
      s.onerror = function () { res(false); };
      document.head.appendChild(s);
    });
    return loading[glob];
  }
  /* the two live references app.js took when it booted: they have to point at the real data once it arrives */
  function rewire() {
    try {
      if (window.MIH) {
        if (window.MIH_AZKAR) MIH.azkar = window.MIH_AZKAR;
        if (window.MIH_AZKAR_SRC) MIH.azkarSrc = window.MIH_AZKAR_SRC;
      }
    } catch (e) { }
  }
  function routeOf(h) { var p = String(h || '').replace(/^#?\/?/, '').split('/').filter(Boolean); return '#/' + (p[0] || ''); }
  function needFor(h) { return SETS[routeOf(h)] || null; }
  function ensure(h, done) {
    var n = needFor(h);
    if (!n) { done(false); return; }
    load(n[0], n[1]).then(function (ok) { rewire(); done(ok); });
  }
  var patched = false;
  function patch() {
    if (patched || !window.MIH || typeof MIH.render !== 'function') return patched;
    patched = true;
    var orig = MIH.render;
    MIH.render = function () {
      var n = needFor(location.hash || '#/home');
      if (n && !window[n[0]]) {
        /* hold the screen he is on, bring the data, then draw the screen he asked for */
        ensure(location.hash, function (ok) { if (ok) { try { orig.apply(MIH, arguments); } catch (e) { } } });
        return;
      }
      return orig.apply(MIH, arguments);
    };
    return true;
  }
  var t = setInterval(function () { if (patch()) clearInterval(t); }, 40);
  setTimeout(function () { clearInterval(t); }, 10000);
  patch();
  window.addEventListener('hashchange', function () {
    var n = needFor(location.hash || '');
    if (n && !window[n[0]]) {
      ensure(location.hash, function (ok) { if (ok && window.MIH && MIH.render) { try { MIH.render(); } catch (e) { } } });
    }
  });

  /* the two small ones feed numbers on the home screen, so they come in quietly after the first paint;
     the two big ones (stories, minhaj) wait until their screen opens */
  function warm() {
    var warmers = [['MIH_AZKAR', 'data/azkar.js'], ['MIH_HADITH', 'data/hadith.js']];
    warmers.forEach(function (w) {
      load(w[0], w[1]).then(function (ok) {
        if (!ok) return;
        rewire();
        try { if (window.MIH && MIH.render && /^#?\/?(home)?$/.test(location.hash || '')) MIH.render(); } catch (e) { }
      });
    });
  }
  if (document.readyState === 'complete') setTimeout(warm, 1200);
  else window.addEventListener('load', function () { setTimeout(warm, 1200); });
})();
