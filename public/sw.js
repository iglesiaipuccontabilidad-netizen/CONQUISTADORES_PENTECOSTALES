// Muestra una página propia cuando no hay internet.
// No guarda datos de los jóvenes en el dispositivo.
const CACHE = 'conquistadores-v1';
const SIN_CONEXION = '/sin-conexion.html';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll([SIN_CONEXION, '/icon-192.png']))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((c) => c !== CACHE).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).catch(() => caches.match(SIN_CONEXION)));
  } else if (new URL(event.request.url).pathname === '/icon-192.png') {
    event.respondWith(fetch(event.request).catch(() => caches.match('/icon-192.png')));
  }
});
