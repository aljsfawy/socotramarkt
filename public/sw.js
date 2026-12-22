// Socotra Market Lightweight PWA Service Worker (Network-First + Push Notifications)
const CACHE_NAME = 'socotra-market-shell-v4';
const SHELL_ASSETS = [
  '/',
  '/socotra-logo.jpg',
  '/app-icon-192.png',
  '/app-icon-512.png',
  '/manifest.webmanifest',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Never intercept Supabase API / Realtime / external satellite tiles
  if (url.origin !== self.location.origin) return;

  // Network-first for HTML navigations so users always get fresh app updates
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(() => caches.match('/'))
    );
    return;
  }

  // Cache-first only for static shell icons/manifest
  if (SHELL_ASSETS.includes(url.pathname)) {
    event.respondWith(
      caches.match(req).then((cached) => cached || fetch(req))
    );
  }
});

// Background Push Notification Handler (Web Push / FCM Ready)
self.addEventListener('push', (event) => {
  let payload = {
    title: 'سوق سقطرى – Socotra Market',
    body: 'لديك تحديث أو إشعار جديد في سوق سقطرى',
    url: '/',
  };
  try {
    if (event.data) {
      const parsed = event.data.json();
      payload = {
        title: parsed.title || payload.title,
        body: parsed.body || payload.body,
        url: parsed.url || parsed.link_url || '/',
      };
    }
  } catch {
    if (event.data) payload.body = event.data.text();
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/app-icon-192.png',
      badge: '/app-icon-192.png',
      dir: 'rtl',
      lang: 'ar',
      vibrate: [150, 80, 150],
      data: { url: payload.url },
    })
  );
});

// Open the exact link when user taps a phone/desktop notification
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
