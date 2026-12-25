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
  /* the Qur'an text is its own file now (moved verbatim out of app.js): the surah index is in
     app.js from the first frame, the ayah text arrives here, and every screen that reads it
     waits for it instead of drawing an empty page. */
  function textReady() { return !!(window.MIH_QURAN && window.MIH_QURAN.a && window.MIH_QURAN.a.length); }
  var tLoad = null;
  function loadText(cb) {
    if (textReady()) { cb(true); return; }
    if (!tLoad) tLoad = new Promise(function (res) {
      var s = document.createElement('script');
      s.src = 'data/quran-text.js'; s.async = true;
      s.onload = function () { res(textReady()); };
      s.onerror = function () { tLoad = null; res(false); };
      document.head.appendChild(s);
    });
    tLoad.then(cb);
  }
  /* screens that never read an ayah draw at once; everything else waits for the text */
  var NO_TEXT = { '#/home': 1, '#/prayer': 1, '#/qibla': 1, '#/azkar': 1, '#/hadith': 1, '#/fiqh': 1,
    '#/settings': 1, '#/more': 1, '#/tasbih': 1, '#/tasbih-focus': 1, '#/calendar': 1, '#/mosques': 1,
    '#/audio': 1, '#/mushaf': 1, '#/mushaf-img': 1, '#/mushaf-flow': 1, '#/credits': 1, '#/status': 1,
    '#/videos': 1, '#/sadaqah': 1, '#/wird': 1, '#/dua-journal': 1, '#/weekly': 1, '#/car': 1, '#/plan': 1 };
  function allowNoText() {
    var h = location.hash || '';
    if (!h || h === '#/' || h === '#' || h === '#/home') return true;   /* the app opens on home */
    return !!NO_TEXT[routeOf(h)];
  }

  var patched = false;
  function patch() {
    if (patched || !window.MIH || typeof MIH.render !== 'function') return patched;
    patched = true;
    var orig = MIH.render;
    MIH.render = function () {
      var args = arguments;
      var n = needFor(location.hash || '#/home');
      if (n && !window[n[0]]) {
        /* hold the screen he is on, bring the data, then draw the screen he asked for */
        ensure(location.hash, function (ok) { if (ok) { try { orig.apply(MIH, args); } catch (e) { } } });
        return;
      }
      if (!textReady() && !allowNoText()) {
        /* the ayah text is still coming: hold this screen, then draw it with the text in hand */
        loadText(function () { try { orig.apply(MIH, args); } catch (e) { } });
        return;
      }
      return orig.apply(MIH, args);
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
  /* bring the ayah text right after the first paint, so a text screen is ready before he asks */
  function warmText() {
    loadText(function (ok) {
      if (!ok) return;
      try {
        var h = routeOf(location.hash || '#/home');
        if (h === '#/home' && window.MIH && MIH.render) MIH.render();
      } catch (e) { }
    });
  }
  if (document.readyState === 'complete') { setTimeout(warm, 1200); setTimeout(warmText, 150); }
  else window.addEventListener('load', function () { setTimeout(warm, 1200); setTimeout(warmText, 150); });
})();
