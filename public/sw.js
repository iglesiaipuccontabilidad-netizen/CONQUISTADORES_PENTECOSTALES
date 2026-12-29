// Muestra una página propia cuando no hay internet.
// No guarda datos de los jóvenes en el dispositivo.
const CACHE = 'conquistadores-v4';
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

// Notificaciones de cumpleaños y registros nuevos.
self.addEventListener('push', (event) => {
  const aviso = event.data ? event.data.json() : {};
  event.waitUntil(self.registration.showNotification(aviso.titulo || 'Conquistadores', {
    body: aviso.cuerpo || '',
    icon: '/icon-192.png',
    // Android pinta esta imagen de un solo color: es la silueta del escudo
    badge: '/badge.png',
    lang: 'es',
    // Un aviso nuevo del mismo tipo reemplaza al anterior, y vuelve a sonar
    tag: aviso.url || '/dashboard',
    renotify: true,
    data: { url: aviso.url || '/dashboard' },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  // Solo se abren páginas de la propia app
  let destino = new URL(event.notification.data?.url || '/dashboard', self.location.origin);
  if (destino.origin !== self.location.origin) destino = new URL('/dashboard', self.location.origin);
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (ventanas) => {
      const abierta = ventanas[0];
      if (!abierta) return self.clients.openWindow(destino.href);
      await abierta.focus();
      return abierta.navigate(destino.href);
    }),
  );
});
