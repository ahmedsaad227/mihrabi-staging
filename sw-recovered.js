/* MIHRABI service worker — offline app shell + prayer plan for background sync */
const CACHE = 'mihrabi-v239-b63aca0d3';
const PLAN = 'mihrabi-plan';
const SHELL = 'mihrabi-shell'; /* the page itself: kept across versions so an update never leaves a blank wait */
const ASSETS = [
  './app.js',
  './quran-v2/quran-v2.js', './quran-v2/quran-v2.css',
  './manifest.webmanifest',
  './icon-192.png', './icon-512.png', './maskable-512.png'
];

/* fonts and icons live in their own cache that survives updates, so a new version never makes them vanish */
const STATIC = 'mihrabi-static';
const STATIC_PRECACHE = ['./fonts/cairo-arabic-400.woff2', './fonts/cairo-arabic-600.woff2', './fonts/cairo-arabic-700.woff2', './fonts/cairo-latin-400.woff2', './fonts/cairo-latin-600.woff2', './fonts/cairo-latin-700.woff2', './fonts/reemkufi-600.woff2', './fonts/amiri-quran-full.woff2'];
const isStatic = u => u.origin === self.location.origin && (/\/fonts\/[^/]+\.woff2$/.test(u.pathname));
self.addEventListener('install', e => {
  e.waitUntil(caches.open(STATIC).then(c => Promise.all(STATIC_PRECACHE.map(a => c.match(a).then(h => h || c.add(a)).catch(() => {})))));
  /* install must stay tiny: the 7 MB page is cached by the fetch handler when it is first loaded, never downloaded a second time here */
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(ASSETS.filter(a => !/(^\.\/$|index\.html|app\.js)/.test(a)).map(a => c.add(new Request(a, { cache: 'reload' })).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  const scope = self.registration.scope;
  e.waitUntil(self.clients.claim().then(async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE && /^mihrabi-v[0-9]+-b[0-9a-f]+$/.test(k)).map(async k => {
      const c = await caches.open(k);
      const stale = (await c.keys()).filter(r => r.url.startsWith(scope));
      await Promise.all(stale.map(r => c.delete(r)));
    }));
  }));
});
const PAGES_CACHE = 'mihrabi-pages';
/* the bundled adhans and tilawa are separate files now (the page no longer carries 12 MB of them); they are fetched
   in the background once the app is open, then play offline */
async function audioResponse(req) {
  const hit = (await caches.open('mihrabi-audio').then(c => c.match(req, { ignoreSearch: true }))) || (await caches.open('mihrabi-audio-core').then(c => c.match(req, { ignoreSearch: true })));
  if (!hit) return fetch(req);
  const range = req.headers.get('range');
  if (!range) return hit;
  /* Safari asks for byte ranges: answer them from the cached file */
  const buf = await hit.clone().arrayBuffer();
  const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
  const start = m[1] ? parseInt(m[1], 10) : 0;
  const end = m[2] ? Math.min(parseInt(m[2], 10), buf.byteLength - 1) : buf.byteLength - 1;
  return new Response(buf.slice(start, end + 1), { status: 206, headers: { 'Content-Type': 'audio/mpeg', 'Content-Range': 'bytes ' + start + '-' + end + '/' + buf.byteLength, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' } });
}
/* the page asks for one adhan to be kept offline when the reader chooses it; nothing is downloaded in the background otherwise */
self.addEventListener('message', e => {
  const d = e.data;
  if (!d || d.type !== 'cache-audio' || !/^audio\/[a-z0-9-]+\.mp3$/.test(d.file || '')) return;
  e.waitUntil(caches.open('mihrabi-audio-core').then(async c => {
    const u = './' + d.file;
    try { if (!(await c.match(u))) await c.add(u); } catch (x) { }
  }));
});
const PAGES_MAX = 150;

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.href.startsWith(self.registration.scope) && u.pathname.endsWith('/index.html') && u.searchParams.has('hb')) {
    e.respondWith(fetch(e.request, { cache: 'no-store' }));
    return;
  }
  if (/\.apk$/i.test(u.pathname)) return; /* let the browser download the app file, never answer it with the page */
  if (/\/pages\/\d{3}\.webp$/.test(u.pathname)) {
    e.respondWith(caches.open(PAGES_CACHE).then(c => c.match(e.request).then(hit => {
      if (hit) return hit;
      return fetch(e.request).then(res => {
        if (res && res.ok) {
          c.put(e.request, res.clone()).then(() => c.keys()).then(keys => {
            if (keys.length > PAGES_MAX) {
              return Promise.all(keys.slice(0, keys.length - PAGES_MAX).map(k => c.delete(k)));
            }
          }).catch(() => {});
        }
        return res;
      }).catch(() => new Response('', { status: 504, statusText: 'offline' }));
    })));
    return;
  }
  /* the page itself is network-first: a new deploy must be picked up on the next open,
     even for someone who has the app installed. Offline still falls back to the cache. */
  const isPage = e.request.mode === 'navigate' || /\/(index\.html)?$/.test(u.pathname);
  /* a surah the reader downloaded lives in the audio cache: play it from there first */
  const isAudio = /\.mp3($|\?)/.test(u.pathname);
  if (isAudio) { e.respondWith(audioResponse(e.request)); return; }
  if (isPage) {
    /* open at once from the kept copy; look for a new deploy with a conditional request (a 304 costs no download), at most every 10 minutes */
    e.respondWith(caches.open(SHELL).then(async c => {
      const hit = await c.match('./index.html');
      /* ask the server every time (a 304 costs no download) but never wait more than 2.5 s: a new deploy shows on the FIRST open
         when the network answers, and a slow network still opens the kept copy at once */
      /* GitHub Pages serves the page with a ten minute cache, so a plain revalidation can
         hand back the previous deploy: ask a URL the CDN has never seen, then keep the answer */
      const check = () => fetch(new Request('./index.html?sw=' + Date.now(), { cache: 'no-store' })).then(async res => {
        if (!res || !res.ok) return null;
        const old = hit && hit.headers.get('etag'), cur = res.headers.get('etag');
        if (hit && old && cur && old === cur) return null;
        await c.put('./index.html', res.clone());
        return res;
      }).catch(() => null);
      if (hit) {
        const pending = check();
        const first = await Promise.race([pending, new Promise(r => setTimeout(() => r('late'), 2500))]);
        if (first && first !== 'late') return first;
        if (first === 'late') e.waitUntil(pending);
        return hit;
      }
      return fetch(e.request).then(res => { if (res && res.ok) c.put('./index.html', res.clone()); return res; })
        .catch(() => caches.match('./index.html').then(r => r || new Response('offline', { status: 503 })));
    }));
    return;
  }
  if (isStatic(u)) {
    e.respondWith(caches.open(STATIC).then(async c => {
      const hit = await c.match(e.request, { ignoreSearch: true });
      if (hit) return hit;
      try { const res = await fetch(e.request); if (res && res.ok) c.put(e.request, res.clone()); return res; }
      catch (x) { return new Response('', { status: 504, statusText: 'offline' }); }
    }));
    return;
  }
  /* code and data: ask the network first and keep the answer. A cached copy is only
     used when there is no network, so a deploy (or a bad cached response) can never
     leave a phone running an old or broken script. */
  if (u.href.startsWith(self.registration.scope) && /\.(js|css|json|webmanifest)$/.test(u.pathname)) {
    e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(res => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => { }); }
      if (!res.ok) return caches.open(CACHE).then(c => c.match(e.request)).then(hit => hit || res);
      return res;
    }).catch(() => caches.open(CACHE).then(c => c.match(e.request)).then(hit => hit || new Response('', { status: 504, statusText: 'offline' }))));
    return;
  }
  e.respondWith(
    caches.match(e.request).then(hit => hit || fetch(e.request, { cache: 'no-cache' }).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
      return res;
    }).catch(() => (e.request.mode === 'navigate' ? caches.match('./index.html') : new Response('', { status: 504, statusText: 'offline' }))))
  );
});

/* ---- prayer alerts from Periodic Background Sync (Android Chrome, installed) ---- */
self.addEventListener('periodicsync', e => {
  if (e.tag === 'mihrabi-prayer') e.waitUntil(checkPrayers());
});

async function checkPrayers() {
  const cache = await caches.open(PLAN);
  const res = await cache.match('/plan.json');
  if (!res) return;
  const plan = await res.json();
  const now = Date.now();
  const metaRes = await cache.match('/meta.json');
  const meta = metaRes ? await metaRes.json() : { fired: [] };
  const fired = new Set(meta.fired || []);
  let changed = false;
  for (const p of plan.times || []) {
    if (p.at > now || now - p.at > 3 * 3600 * 1000) continue;
    const key = p.date + ':' + p.key;
    if (fired.has(key)) continue;
    fired.add(key);
    changed = true;
    await self.registration.showNotification('مِحرابي — ' + p.label, {
      body: p.timeLabel + (plan.city ? ' · ' + plan.city : ''),
      icon: './icon-192.png',
      badge: './icon-192.png',
      tag: key,
      data: { url: './#/prayer' }
    });
  }
  if (changed) {
    await cache.put('/meta.json', new Response(JSON.stringify({ fired: [...fired].slice(-60) })));
  }
}

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window' }).then(list => {
    for (const c of list) if ('focus' in c) return c.focus();
    return clients.openWindow('./#/prayer');
  }));
});
