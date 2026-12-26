/* مِحرابي ٢ — offline. The whole 604-page pack and every font are warmed into the cache
   in the background after the first visit, so there is no download step to take. */
var CACHE = 'mihrabi2-v2';
var WARM = 'warm-v2';
var SHELL = ['./', './index.html', './app.js', './version.json', './font-map.json',
             './linepos.json', './ayah-index.json', './frame.svg', './sources.json'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); })
    .then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE && k.indexOf('mihrabi2-') === 0; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('message', function (e) {
  if (e.data && e.data.type === 'warm') e.waitUntil(warm(e.source));
});

function post(client, data) {
  if (client && client.postMessage) client.postMessage(data);
}

function warm(client) {
  var base = self.registration.scope;
  return caches.open(CACHE).then(function (c) {
    return c.match(WARM).then(function (done) {
      if (done) { post(client, { type: 'warm', done: 1, total: 1 }); return; }
      return fetch('font-map.json').then(function (r) { return r.json(); }).then(function (fm) {
        var list = [], seen = {};
        for (var i = 1; i <= 604; i++) list.push('pages/' + ('000' + i).slice(-3) + '.json');
        Object.keys(fm).forEach(function (k) {
          var f = 'fonts/' + fm[k] + '_W.woff2';
          if (!seen[f]) { seen[f] = 1; list.push(f); }
        });
        list.push('fonts/QCF4_QBSML.woff2');
        var total = list.length, done = 0, queue = list.slice();
        function worker() {
          if (!queue.length) return Promise.resolve();
          var u = queue.shift();
          return c.match(new URL(u, base).href).then(function (hit) {
            if (hit) return;
            return fetch(new URL(u, base).href, { cache: 'reload' }).then(function (r) {
              if (r && r.ok) return c.put(new URL(u, base).href, r);
            });
          }).catch(function () { }).then(function () {
            done++;
            if (done % 40 === 0 || done === total) post(client, { type: 'warm', done: done, total: total });
            return worker();
          });
        }
        var ws = [];
        for (var w = 0; w < 2; w++) ws.push(worker());
        return Promise.all(ws).then(function () {
          return c.put(new URL(WARM, base).href, new Response('1'));
        }).then(function () { post(client, { type: 'warm', done: total, total: total, complete: true }); });
      });
    });
  });
}

self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (u.origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(function (hit) {
    if (hit) return hit;
    return fetch(e.request).then(function (r) {
      if (r && r.ok) {
        var cp = r.clone();
        caches.open(CACHE).then(function (c) { c.put(e.request, cp); });
      }
      return r;
    }).catch(function () { return hit; });
  }));
});
