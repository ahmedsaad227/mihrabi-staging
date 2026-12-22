/* MIHRABI staging - offline mushaf.
   The shell is stored under a cache named after the build, the 604 printed plates under a cache
   that is never versioned (a plate never changes). A new build installs, takes over at once and
   drops the previous shell, so the phone can never be pinned to an old copy; the plates survive
   the change, so he does not download them again. */
const BUILD = '8ce423b2';
const SHELL = 'mih-shell-' + BUILD;
const PLATES = 'mih-plates-v1';
const PLATE_BASE = 'https://ahmedsaad227.github.io/mihrabi-mushaf-pages/p/';
const SHELL_FILES = [
  './', './index.html',
  './app.js?v=' + BUILD,
  './quran-img.js?v=' + BUILD,
  './quran-v2/quran-v2.css?v=' + BUILD,
  './quran-v2/quran-v2.js?v=' + BUILD,
  './tajweed-check.js?v=' + BUILD,
  './tajweed-engine.js', './corrector.js',
  './data/rub.js', './data/mushaf-lines.js',
  './manifest.webmanifest'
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
    /* the plates are what make the mushaf work with no network: store all 604 once, in order, and
       skip the ones already stored so a new build does not download them again */
    const cache = await caches.open(PLATES);
    const have = new Set((await cache.keys()).map(r => r.url));
    for (let n = 1; n <= 604; n++) {
      const url = PLATE_BASE + String(n).padStart(3, '0') + '.jpg';
      if (have.has(url)) continue;
      try {
        const res = await fetch(url, { mode: 'cors' });
        if (res && res.ok) await cache.put(url, res.clone());
      } catch (e) { /* offline: the next activation or the next read fills it */ }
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
    clients.forEach(c => c.postMessage({ type: 'plates-stored', pages: done }));
  })());
});
