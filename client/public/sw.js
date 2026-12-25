const CACHE = 'tourist-guide-v1';

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const html = await (await fetch('/', { cache: 'no-cache' })).text();
    const files = [...html.matchAll(/(?:src|href)="(\/[^"]+)"/g)].map((m) => m[1]);
    const styles = await Promise.all(files.filter((f) => f.endsWith('.css')).map(async (f) => (await fetch(f)).text()));
    const fonts = styles.flatMap((css) => [...css.matchAll(/url\(["']?(\/[^"')]+latin[^"')]+\.woff2)/g)].map((m) => m[1]));
    await cache.addAll(['/', ...new Set([...files, ...fonts])]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  const page = event.request.mode === 'navigate';
  const key = page ? '/' : event.request;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = await cache.match(key);
    if (saved && !page) return saved;
    try {
      const fresh = await fetch(event.request);
      if (fresh.ok) await cache.put(key, fresh.clone());
      return fresh;
    } catch (error) {
      if (saved) return saved;
      throw error;
    }
  })());
});
