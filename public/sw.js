// App shell only. API responses are never cached, so progress is never stale
// and no student data is left in the cache of a shared phone.
const CACHE = 'christa-shell-v2';
// The first visit loads its files before this worker is in charge, so install
// reads the page and saves the script and styles it names.
const install = async () => {
  const c = await caches.open(CACHE);
  const page = await fetch('/', { cache: 'reload' });
  const files = [...(await page.clone().text()).matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);
  await c.put('/', page);
  await c.addAll(['/manifest.webmanifest', '/art/miso.webp', '/art/hero.webp', ...files]);
};
self.addEventListener('install', (e) => { e.waitUntil(install()); self.skipWaiting(); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api')) return;
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then((r) => {
      if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put('/', copy))); }
      return r;
    }).catch(() => caches.match('/')));
  } else if (/^\/(assets|art|icons)\//.test(url.pathname)) {
    e.respondWith(caches.match(e.request, { ignoreVary: true }).then((hit) => hit || fetch(e.request).then((r) => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return r;
    })));
  }
});
