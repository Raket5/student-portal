// ===== Student Portal Service Worker =====
// Bump CACHE_VERSION whenever you change index.html, manifest.json or icons.
// This forces phones to drop the old cache and fetch the new files.
const CACHE_VERSION = 'v10';
const CACHE_NAME = 'student-portal-' + CACHE_VERSION;

// Files that make up the app shell (cached at install time)
const APP_SHELL = [
  './',
  './index.html',
  './register.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

// Install: pre-cache the app shell
self.addEventListener('install', (event) => {
  console.log('[SW] install, caching app shell:', CACHE_NAME);
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

// Activate: delete old caches from previous versions
self.addEventListener('activate', (event) => {
  console.log('[SW] activate');
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith('student-portal-') && key !== CACHE_NAME)
          .map((key) => {
            console.log('[SW] deleting old cache:', key);
            return caches.delete(key);
          })
      )
    ).then(() => self.clients.claim())
  );
});

// Fetch: decide how each request is handled
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // 1. Only handle GET requests
  if (request.method !== 'GET') return;

  // 2. NEVER cache Apps Script API calls.
  //    Data must always be fresh, and login responses must not be stored.
  //    Returning without calling respondWith lets the browser handle it normally.
  if (url.hostname.endsWith('script.google.com') || url.hostname.endsWith('googleusercontent.com')) {
    return;
  }

  // 3. Ignore cross-origin requests (other CDNs, fonts, etc.)
  if (url.origin !== self.location.origin) return;

  // 4. Page navigations: network first, fall back to cached index.html when offline
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          return response;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // 5. Static files (icons, manifest): cache first, then network
  event.respondWith(
    caches.match(request).then((cached) => {
      return cached || fetch(request).then((response) => {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        return response;
      });
    })
  );
});
