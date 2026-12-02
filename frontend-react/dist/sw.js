// Service worker chỉ cache file tĩnh có hash (/assets/) và icon (/icons/).
// Không bao giờ cache /api, /config.js, index.html, điều hướng, sw.js, manifest.
const CACHE = 'rack-static-v2';
const STATIC_PATH = /\/(assets|icons)\//;

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.mode === 'navigate') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !STATIC_PATH.test(url.pathname)) return;
  event.respondWith(
    caches.open(CACHE).then((cache) =>
      cache.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res && res.ok) cache.put(req, res.clone());
            return res;
          })
      )
    )
  );
});
