const CACHE_NAME = 'sanguo-td-v3.6.0';
const CORE_URLS = [
  './manifest.json',
  './icons/icon-192.png',
  './assets/terrain/mountain_range.jpg',
  './assets/terrain/ravine_forest.jpg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_URLS)).catch(() => undefined)
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  let reqUrl;
  try {
    reqUrl = new URL(event.request.url);
    if (reqUrl.pathname.endsWith('/config.json') || reqUrl.origin !== self.location.origin) {
      return;
    }
  } catch {
    return;
  }

  const pathname = reqUrl.pathname;
  const isHtmlNav =
    event.request.mode === 'navigate' ||
    pathname.endsWith('/') ||
    pathname.endsWith('.html') ||
    event.request.destination === 'document';

  // STRICT NETWORK-FIRST for HTML navigations & root/document requests (eliminates stale-cache traps)
  if (isHtmlNav) {
    event.respondWith(
      fetch(event.request, { cache: 'no-store' })
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => undefined);
          }
          return res;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // Cache-First ONLY for immutable Vite-hashed /assets/* bundles & static icons
  const isStaticAsset = pathname.includes('/assets/') || pathname.includes('/icons/');
  if (isStaticAsset) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request)
          .then((res) => {
            if (res && res.status === 200 && res.type === 'basic') {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => undefined);
            }
            return res;
          })
          .catch(() => cached);
      })
    );
    return;
  }

  // Network-First fallback for other same-origin files (e.g. manifest.json)
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => undefined);
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
