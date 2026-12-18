/* One-time retirement of the original MIHRABI staging service worker. */
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  const scope = self.registration.scope;
  if (new URL(scope).pathname !== '/mihrabi-staging/') return;
  try {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name === 'mihrabi-shell' || /^mihrabi-v\d+-b[0-9a-f]+$/.test(name)).map(async name => {
      const cache = await caches.open(name);
      const keys = await cache.keys();
      await Promise.all(keys.filter(key => key.url.startsWith(scope) && /\.(html|js|css)$/.test(new URL(key.url).pathname)).map(key => cache.delete(key)));
    }));
  } finally {
    await self.clients.claim();
    const windows = await self.clients.matchAll({type: 'window'});
    await self.registration.unregister();
    for (const tab of windows) {
      if (!tab.url.startsWith(scope)) continue;
      const target = new URL(tab.url);
      if (target.searchParams.has('mih-reset')) continue;
      target.searchParams.set('mih-reset', Date.now().toString(36));
      tab.navigate(target.href).catch(() => {});
    }
  }
})()));
