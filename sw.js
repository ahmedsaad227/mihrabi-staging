/* MIHRABI staging - offline mushaf.
   The shell is stored under a cache named after the build, the 604 printed plates under a cache
   that is never versioned (a plate never changes). A new build installs, takes over at once and
   drops the previous shell, so the phone can never be pinned to an old copy; the plates survive
   the change, so he does not download them again. */
const BUILD = '3b98610b';
const SHELL = 'mih-shell-' + BUILD;
const PLATES = 'mih-plates-v1';
const PLATE_BASE = 'https://ahmedsaad227.github.io/mihrabi-mushaf-pages/p/';
const SHELL_FILES = [
  './',
  './index.html',
  './about.html',
  './app.js?v=8ce423b2',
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
  './tajweed-check.js?v=8ce423b2',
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
    await Promise.all(keys.filter(k => k.startsWith('mih-shell-') && k !== SHELL).map(k => caches.delete(k)));
    /* the old retirement worker's leftovers, if any */
    await Promise.all(keys.filter(k => k === 'mihrabi-shell' || /^mihrabi-v\d+-b[0-9a-f]+$/.test(k)).map(k => caches.delete(k)));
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

async function shellFirst(request) {
  const cache = await caches.open(SHELL);
  try {
    const res = await fetch(request);
    if (res && res.ok && request.method === 'GET') cache.put(request, res.clone());
    return res;
  } catch (e) {
    const hit = await cache.match(request, { ignoreSearch: true });
    if (hit) return hit;
    throw e;
  }
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.url.startsWith(PLATE_BASE)) { event.respondWith(plateFromCache(req)); return; }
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
