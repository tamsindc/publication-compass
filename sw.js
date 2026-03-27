// Publication Compass — Service Worker
// Caches the app shell for offline use and enables PWA install prompt

const CACHE = 'pubcompass-v1';

// Files to cache on install (the app shell)
const SHELL = [
  '/publication-compass.html',
  '/manifest.json',
  '/icon.svg'
];

// Install: cache the app shell
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(SHELL))
  );
  self.skipWaiting();
});

// Activate: clean up old caches
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Fetch: serve from cache, fall back to network
self.addEventListener('fetch', e => {
  // Only handle GET requests for same-origin or cached resources
  if (e.request.method !== 'GET') return;

  // Let API calls to Anthropic go straight to network — never cache them
  if (e.request.url.includes('api.anthropic.com')) return;

  // For CDN resources (PDF.js, Mammoth) — network first, cache as fallback
  if (e.request.url.includes('cdnjs.cloudflare.com')) {
    e.respondWith(
      fetch(e.request)
        .then(res => {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy));
          return res;
        })
        .catch(() => caches.match(e.request))
    );
    return;
  }

  // For app shell — cache first, network as fallback
  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(res => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy));
        }
        return res;
      });
    })
  );
});
