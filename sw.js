// DuoSpark service worker: makes the site installable (PWA / Android app) and
// shows push notifications. It never caches API calls, Supabase or user data.
const SHELL = 'duospark-shell-v1';
const OFFLINE_URL = '/offline.html';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll([OFFLINE_URL, '/icons/icon-192.png'])));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== SHELL).map((k) => caches.delete(k)))));
  self.clients.claim();
});

// Only page navigations are handled: network first, offline page if there is no connection.
self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(() => caches.match(OFFLINE_URL)));
});

// Push notifications (sent later from the server with Web Push / Firebase).
self.addEventListener('push', (e) => {
  let data = {};
  try { data = e.data ? e.data.json() : {}; } catch { data = { body: e.data && e.data.text() }; }
  const title = data.title || 'DuoSpark';
  e.waitUntil(self.registration.showNotification(title, {
    body: data.body || 'You have something new on DuoSpark.',
    icon: '/icons/icon-192.png',
    badge: '/icons/maskable-192.png',
    silent: data.silent !== false, // Privacy Mode: silent by default
    data: { url: typeof data.url === 'string' && data.url.startsWith('/') ? data.url : '/' }
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) { if ('focus' in c) { c.navigate(url); return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});
