const CACHE = /*__SW_CACHE__*/'breakwater-dev-v1'/*__SW_CACHE_END__*/;
const CORE = /*__SW_PRECACHE__*/[
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/surface.png',
  './assets/cloud.png',
  './assets/tradewind.png',
  './assets/capillary.png',
  './assets/earth.jpg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
]/*__SW_PRECACHE_END__*/;

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => Promise.allSettled(CORE.map(url => cache.add(url))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res && res.ok && res.type === 'basic') {
            const clone = res.clone();
            caches.open(CACHE).then(cache => cache.put('./index.html', clone)).catch(() => {});
          }
          return res;
        })
        .catch(() =>
          caches.match(req)
            .then(hit => hit || caches.match('./index.html'))
            .then(hit => hit || caches.match('./'))
            .then(hit => hit || Response.error()),
        ),
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(cached => {
      if (cached) return cached;
      return fetch(req)
        .then(res => {
          if (res && res.ok && res.type === 'basic') {
            const clone = res.clone();
            caches.open(CACHE).then(cache => cache.put(req, clone)).catch(() => {});
          }
          return res;
        })
        .catch(() => Response.error());
    }),
  );
});
