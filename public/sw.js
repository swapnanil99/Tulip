const cacheName = 'tulip-shell-v3';
const shell = ['/', '/index.html', '/manifest.webmanifest', '/favicon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(shell)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== cacheName).map((key) => caches.delete(key)))
        .then(() => self.clients.claim())
        .then(() => self.clients.matchAll().then((clients) => clients.forEach((client) => client.navigate(client.url))))),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const isNavigation = request.mode === 'navigate';
  const fromCache = () => caches.match(request, { cacheName }).then((hit) => hit || caches.match('/'));

  if (isNavigation) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const clone = response.clone();
          caches.open(cacheName).then((cache) => cache.put(request, clone)).catch(() => undefined);
          return response;
        })
        .catch(() => fromCache()),
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        const clone = response.clone();
        caches.open(cacheName).then((cache) => cache.put(request, clone)).catch(() => undefined);
        return response;
      })
      .catch(() => fromCache()),
  );
});