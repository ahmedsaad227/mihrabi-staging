/* MIHRABI staging - offline mushaf.
   The shell is stored under a cache named after the build, the 604 printed plates under a cache
   that is never versioned (a plate never changes). A new build installs, takes over at once and
   drops the previous shell, so the phone can never be pinned to an old copy; the plates survive
   the change, so he does not download them again. */
const BUILD = 'f3a91c99';
const SHELL = 'mih-shell-' + BUILD;
const PLATES = 'mih-plates-v1';
const PLATE_BASE = 'https://ahmedsaad227.github.io/mihrabi-mushaf-pages/p/';
const SHELL_FILES = [
  './',
  './index.html',
  './about.html',
  './app.js?v=' + BUILD,
  './auth-mod.js',
  './corrector.js',
  './data/framed-ayahs-p12.json',
  './data/framed-ayahs-v1.json',
  './data/mokhtasar-v1.json',
  './data/mushaf-lines-c0.js',
  './data/mushaf-lines-c1.js',
  './data/mushaf-lines-c10.js',
  './data/mushaf-lines-c11.js',
  './data/mushaf-lines-c12.js',
  './data/mushaf-lines-c13.js',
  './data/mushaf-lines-c14.js',
  './data/mushaf-lines-c15.js',
  './data/mushaf-lines-c2.js',
  './data/mushaf-lines-c3.js',
  './data/mushaf-lines-c4.js',
  './data/mushaf-lines-c5.js',
  './data/mushaf-lines-c6.js',
  './data/mushaf-lines-c7.js',
  './data/mushaf-lines-c8.js',
  './data/mushaf-lines-c9.js',
  './data/mushaf-lines.js',
  './data/rub.js',
  './data/stories.js',
  './data/tafsir-muyassar-1.0.1.json',
  './data/tafsir-muyassar.attribution.json',
  './data/tafsir-muyassar.js',
  './data/tajweed.js',
  './data/tjw.js',
  './data/tr-fr-montada.js',
  './data/tr-indonesian.js',
  './data/tr-yusufali.js',
  './data/word-meanings-v1.json',
  './data/word-meanings-v1.provenance.json',
  './download/worker.js',
  './fiqh/reader.html',
  './improve22.js?v=f3a91c99',
  './improve23.js?v=f3a91c99',
  './improve25.js?v=f3a91c99',
  './improve26.js?v=f3a91c99',
  './firebase-bundle.js',
  './fonts/amiri-quran-full.woff2',
  './fonts/amiri_quran-arabic-400.woff2',
  './fonts/amiri_quran-latin-400.woff2',
  './fonts/arefruqaa-arabic-700.woff2',
  './fonts/arefruqaa-latin-700.woff2',
  './fonts/cairo-arabic-400.woff2',
  './fonts/cairo-arabic-600.woff2',
  './fonts/cairo-arabic-700.woff2',
  './fonts/cairo-latin-400.woff2',
  './fonts/cairo-latin-600.woff2',
  './fonts/cairo-latin-700.woff2',
  './fonts/cairo-latin-ext-400.woff2',
  './fonts/cairo-latin-ext-600.woff2',
  './fonts/cairo-latin-ext-700.woff2',
  './fonts/cairo-v.woff2',
  './fonts/ibm_plex_sans_arabic-arabic-400.woff2',
  './fonts/ibm_plex_sans_arabic-arabic-600.woff2',
  './fonts/ibm_plex_sans_arabic-latin-400.woff2',
  './fonts/ibm_plex_sans_arabic-latin-600.woff2',
  './fonts/ibm_plex_sans_arabic-latin-ext-400.woff2',
  './fonts/ibm_plex_sans_arabic-latin-ext-600.woff2',
  './fonts/inter-latin-400.woff2',
  './fonts/inter-latin-500.woff2',
  './fonts/inter-latin-600.woff2',
  './fonts/inter-latin-ext-400.woff2',
  './fonts/inter-latin-ext-500.woff2',
  './fonts/inter-latin-ext-600.woff2',
  './fonts/reemkufi-600.woff2',
  './fonts/scheherazade-new.woff2',
  './fonts/uthmanic-hafs.woff2',
  './manifest.webmanifest',
  './privacy.html',
  './quran-img.js?v=8ce423b2',
  './quran-v2/quran-v2.css?v=8ce423b2',
  './quran-v2/quran-v2.js?v=8ce423b2',
  './sw-recovered.js',
  './sw.js',
  './tajweed-check.js?v=f3a91c99',
  './improve27.js?v=f3a91c99',
  './improve28.js?v=f3a91c99',
  './tajweed-engine.js',
  './terms.html',
  './version.json'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL);
    await Promise.all(SHELL_FILES.map(async url => {
      try { await cache.add(new Request(url, { cache: 'reload' })); } catch (e) { /* one miss must not stop the install */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    /* every delete below names a shell cache. The plates cache is never in these lists and is
       never capped: a plate never changes, so losing it would only mean downloading it again */
    await Promise.all(keys.filter(k => k !== PLATES && k.startsWith('mih-shell-') && k !== SHELL).map(k => caches.delete(k)));
    /* the old retirement worker's leftovers, if any */
    await Promise.all(keys.filter(k => k !== PLATES && (k === 'mihrabi-shell' || /^mihrabi-v\d+-b[0-9a-f]+$/.test(k))).map(k => caches.delete(k)));
    await self.clients.claim();
    /* the plates are what make the mushaf work with no network. They are stored here, after the
       app has had time to load and in small paced batches, so a first visit is not drowned by 604
       downloads at once; already-stored plates are skipped, so a new build never re-downloads them */
    await new Promise(r => setTimeout(r, 9000));
    const cache = await caches.open(PLATES);
    for (let n = 1; n <= 604; n += 8) {
      const batch = [];
      for (let k = n; k < n + 8 && k <= 604; k++) batch.push(k);
      await Promise.all(batch.map(async k => {
        const url = PLATE_BASE + String(k).padStart(3, '0') + '.jpg';
        try {
          if (await cache.match(url)) return;
          const res = await fetch(url, { mode: 'cors' });
          if (res && res.ok) await cache.put(url, res.clone());
        } catch (e) { /* offline: the next activation fills it */ }
      }));
      await new Promise(r => setTimeout(r, 180));
    }
  })());
});

async function plateFromCache(request) {
  const cache = await caches.open(PLATES);
  const hit = await cache.match(request, { ignoreSearch: true });
  if (hit) return hit;
  try {
    const res = await fetch(request);
    if (res && res.ok) await cache.put(request, res.clone());
    return res;
  } catch (e) {
    return new Response('', { status: 504, statusText: 'offline' });
  }
}

/* one slice of a stored file, for the byte ranges Safari and the audio element ask for.
   bytes=N-M, bytes=N- and bytes=-N (the last N bytes) are all answered; an impossible range
   gets 416 with the real length, never a broken 206 */
function sliceOf(buffer, range, type) {
  const total = buffer.byteLength;
  const m = /bytes=(\d*)-(\d*)/.exec(range || '');
  if (!m || (!m[1] && !m[2])) {
    return new Response(buffer, { status: 200, headers: { 'Content-Type': type, 'Content-Length': String(total), 'Accept-Ranges': 'bytes' } });
  }
  let start, end;
  if (!m[1] && m[2]) {
    const suffix = Math.min(parseInt(m[2], 10) || 0, total);
    start = total - suffix; end = total - 1;
  } else {
    start = m[1] ? parseInt(m[1], 10) : 0;
    end = m[2] ? Math.min(parseInt(m[2], 10), total - 1) : total - 1;
  }
  if (!(start >= 0) || start > end || start >= total) {
    return new Response('', { status: 416, headers: { 'Content-Range': 'bytes */' + total, 'Accept-Ranges': 'bytes' } });
  }
  return new Response(buffer.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': type,
      'Content-Range': 'bytes ' + start + '-' + end + '/' + total,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes'
    }
  });
}

async function rangeFromCache(request) {
  const range = request.headers.get('range');
  let hit = await (await caches.open(SHELL)).match(request, { ignoreSearch: true });
  if (!hit) hit = await (await caches.open(PLATES)).match(request, { ignoreSearch: true });
  if (!hit) {
    try { return await fetch(request); } catch (e) { return new Response('', { status: 504, statusText: 'offline' }); }
  }
  const buf = await hit.clone().arrayBuffer();
  return sliceOf(buf, range, hit.headers.get('Content-Type') || 'application/octet-stream');
}

async function shellFirst(request) {
  const cache = await caches.open(SHELL);
  const isPage = request.mode === 'navigate';
  try {
    /* a phone with no signal does not fail at once: the request hangs until the socket gives up,
       and a cold start would sit on a blank page. The page itself therefore falls back to the
       stored copy after three seconds; every other file keeps waiting for the network */
    const res = isPage
      ? await Promise.race([fetch(request), new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), 3000))])
      : await fetch(request);
    /* only a whole file is worth storing: a 206 slice would poison the cache for every later read */
    if (res && res.status === 200 && request.method === 'GET') cache.put(request, res.clone());
    return res;
  } catch (e) {
    let hit = await cache.match(request, { ignoreSearch: true });
    if (!hit && isPage) hit = await cache.match('./index.html', { ignoreSearch: true });
    if (hit) return hit;
    throw e;
  }
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.url.startsWith(PLATE_BASE)) { event.respondWith(plateFromCache(req)); return; }
  if (url.origin === location.origin && req.headers.get('range')) { event.respondWith(rangeFromCache(req)); return; }
  if (url.origin === location.origin) { event.respondWith(shellFirst(req)); return; }
});

/* the page asks for the plates it wants stored, in batches, so the work happens while he is in the
   app and the page that is in front of him is stored first */
self.addEventListener('message', event => {
  const d = event.data || {};
  if (d.type !== 'store-plates' || !Array.isArray(d.pages)) return;
  const done = [];
  event.waitUntil((async () => {
    const cache = await caches.open(PLATES);
    for (const n of d.pages) {
      const url = PLATE_BASE + String(n).padStart(3, '0') + '.jpg';
      try {
        const hit = await cache.match(url);
        if (hit) { done.push(n); continue; }
        const res = await fetch(url, { mode: 'cors' });
        if (res && res.ok) { await cache.put(url, res.clone()); done.push(n); }
      } catch (e) { /* offline or a miss: the next pass tries again */ }
    }
    const clients = await self.clients.matchAll({ type: 'window' });
    clients.forEach(c => c.postMessage({ type: 'plates-stored', pages: done, last: d.last || 0 }));
  })());
});

/* his 23/12: the prayer notification's Stop button. Tapping it closes the notification and tells
   every open copy of the app to stop the adhan where it is playing. */
self.addEventListener('notificationclick', function (e) {
  var action = e.action || '';
  try { e.notification.close(); } catch (x) { }
  if (action === 'stop-adhan') {
    e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
      for (var i = 0; i < cs.length; i++) { try { cs[i].postMessage({ mih: 'adhan-stop' }); } catch (x) { } }
    }));
    return;
  }
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (cs) {
    for (var i = 0; i < cs.length; i++) { if ('focus' in cs[i]) { try { return cs[i].focus(); } catch (x) { } } }
    if (self.clients.openWindow) return self.clients.openWindow('./');
  }));
});
