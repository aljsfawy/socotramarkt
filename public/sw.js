// Socotra Market High-Speed PWA Service Worker v5
// Optimized for slow / fluctuating mobile networks (2G/3G/4G) + Push Notifications
const CACHE_NAME = 'socotra-market-shell-v5';
const ASSETS_CACHE = 'socotra-market-assets-v5';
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
  const allowed = new Set([CACHE_NAME, ASSETS_CACHE]);
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => !allowed.has(k)).map((k) => caches.delete(k)))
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

  // 1. Network-first for HTML navigations so users always get fresh updates
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(() => caches.match('/'))
    );
    return;
  }

  // 2. Cache-First for content-hashed immutable Vite JS/CSS bundles (/assets/*)
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.open(ASSETS_CACHE).then((cache) =>
        cache.match(req).then((cached) => {
          if (cached) return cached;
          return fetch(req).then((res) => {
            if (res && res.ok) cache.put(req, res.clone());
            return res;
          });
        })
      )
    );
    return;
  }

  // 3. Stale-While-Revalidate for local section thumbnails & static shell icons
  if (
    url.pathname.startsWith('/sections/') ||
    SHELL_ASSETS.includes(url.pathname)
  ) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(req).then((cached) => {
          const networkFetch = fetch(req)
            .then((res) => {
              if (res && res.ok) cache.put(req, res.clone());
              return res;
            })
            .catch(() => cached);
          return cached || networkFetch;
        })
      )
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
