const CACHE_VERSION = 'v1.2.1';
const CACHE_PREFIX = 'galiboo-cache-';
const CACHE_NAME = `${CACHE_PREFIX}${CACHE_VERSION}`;

const CORE_RELATIVE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
];

function resolveInScope(relativePath) {
  return new URL(relativePath, self.registration.scope).href;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => {
        const urls = CORE_RELATIVE_ASSETS.map(resolveInScope);
        return Promise.all(
          urls.map((url) =>
            cache.add(new Request(url, { cache: 'reload' })).catch(() => {
              // Tolerate dev-mode virtual routes while ensuring all static files cache cleanly
            })
          )
        );
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  // Navigation requests: bypass HTTP cache first so new deploys never load stale JS hashes
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(new Request(request, { cache: 'no-store' }))
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cachedExact = await caches.match(request);
          if (cachedExact) return cachedExact;
          const cachedIndex = await caches.match(resolveInScope('./index.html'));
          if (cachedIndex) return cachedIndex;
          return caches.match(resolveInScope('./'));
        })
    );
    return;
  }

  // Same-origin static assets (JS, CSS, SVG, PNG, webmanifest): cache-first with dynamic populate
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) {
        // Stale-while-revalidate quietly in background
        fetch(request)
          .then((fresh) => {
            if (fresh && fresh.ok && fresh.type === 'basic') {
              caches.open(CACHE_NAME).then((cache) => cache.put(request, fresh.clone()));
            }
          })
          .catch(() => {});
        return cached;
      }

      return fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => new Response('', { status: 504, statusText: 'Offline' }));
    })
  );
});
