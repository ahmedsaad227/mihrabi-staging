/* مِحرابي ٢ — offline. The shell is refreshed on every build, the fonts are kept across
   builds (they never change), and the 604-page pack warms itself in the background so
   there is no download step to take. A new build takes over at once: skipWaiting on
   install, claim on activate, and the page reloads itself once when that happens. */
var BUILD = 'q2-0016';                       /* stamped from version.json at build time */
var CACHE = 'mihrabi2-' + BUILD;             /* shell + pages, one cache per build */
var FONTC = 'mihrabi2-fonts';                /* fonts, kept across builds */
var WARM = 'warm-flag';
var SHELL = ['./', './index.html', './app.js', './version.json', './font-map.json',
             './linepos.json', './ayah-index.json', './frame.svg', './sources.json'];

/* The shell is fetched past the browser's own HTTP cache. Without cache:'reload' the
   install can store the previous build's index.html (GitHub Pages serves HTML with
   max-age=600) and the visitor keeps the old code even though the worker is new. */
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(SHELL.map(function (u) {
      return fetch(new Request(u, { cache: 'reload' })).then(function (r) {
        if (!r || !r.ok) throw new Error('shell ' + u);
        return c.put(u, r);
      });
    }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    var old = ks.filter(function (k) {
      return k.indexOf('mihrabi2-') === 0 && k !== CACHE && k !== FONTC;
    });
    /* an older build was cached: this visitor is on old code. Take the page over and
       reload it once, so the new build shows on this very load, not the next one. */
    var wasOld = old.length > 0;
    return Promise.all(old.map(function (k) { return caches.delete(k); }))
      .then(function () { return self.clients.claim(); })
      .then(function () {
        if (!wasOld) return;
        return self.clients.matchAll({ type: 'window' }).then(function (cs) {
          return Promise.all(cs.map(function (c) { return c.navigate(c.url).catch(function () { }); }));
        });
      });
  }));
});

self.addEventListener('message', function (e) {
  if (e.data && e.data.type === 'warm') e.waitUntil(warm(e.source));
});

function post(client, data) {
  if (client && client.postMessage) client.postMessage(data);
}

function putIn(cacheName, url, r) {
  if (!r || !r.ok || r.type === 'opaque') return Promise.resolve();
  return caches.open(cacheName).then(function (c) { return c.put(url, r); }).catch(function () { });
}

function warm(client) {
  var base = self.registration.scope;
  return caches.open(CACHE).then(function (c) {
    return c.match(WARM).then(function (done) {
      if (done) { post(client, { type: 'warm', done: 1, total: 1 }); return; }
      return fetch('font-map.json').then(function (r) { return r.json(); }).then(function (fm) {
        var pages = [], fonts = [], seen = {};
        for (var i = 1; i <= 604; i++) pages.push('pages/' + ('000' + i).slice(-3) + '.json');
        Object.keys(fm).forEach(function (k) {
          var f = 'fonts/' + fm[k] + '_W.woff2';
          if (!seen[f]) { seen[f] = 1; fonts.push(f); }
        });
        fonts.push('fonts/QCF4_QBSML.woff2');
        var total = pages.length + fonts.length, done = 0;
        function worker(queue, cacheName) {
          if (!queue.length) return Promise.resolve();
          var u = new URL(queue.shift(), base).href;
          return caches.match(u).then(function (hit) {
            if (hit) return;
            return fetch(u, { cache: 'reload' }).then(function (r) { return putIn(cacheName, u, r); });
          }).catch(function () { }).then(function () {
            done++;
            if (done % 40 === 0 || done === total) post(client, { type: 'warm', done: done, total: total });
            return worker(queue, cacheName);
          });
        }
        var jobs = [];
        for (var w = 0; w < 2; w++) jobs.push(worker(fonts.slice(), FONTC));
        for (var p = 0; p < 2; p++) jobs.push(worker(pages.slice(), CACHE));
        return Promise.all(jobs).then(function () {
          return c.put(new URL(WARM, base).href, new Response(BUILD));
        }).then(function () { post(client, { type: 'warm', done: total, total: total, complete: true }); });
      });
    });
  });
}

self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (u.origin !== location.origin) return;
  var isFont = /\/fonts\//.test(u.pathname);
  /* a page load is always answered with this build's own shell */
  if (e.request.mode === 'navigate') {
    e.respondWith(caches.open(CACHE).then(function (c) {
      return c.match('./index.html').then(function (h) { return h || c.match('./'); });
    }).then(function (hit) { return hit || fetch(e.request); }));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(function (hit) {
    if (hit) return hit;
    return fetch(e.request).then(function (r) {
      if (r && r.ok) {
        var cp = r.clone();
        putIn(isFont ? FONTC : CACHE, e.request, cp);
      }
      return r;
    }).catch(function () { return hit; });
  }));
});
