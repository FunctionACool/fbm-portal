// Service worker : reçoit les rappels (notifications push) et ouvre l'app au bon endroit.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Functional Body Method', {
    body: d.body || '',
    icon: 'icon-192.png',
    badge: 'img/badge.png',
    tag: d.tag || 'fbm',
    renotify: true,
    data: { url: d.url || './index.html' },
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || './index.html', self.registration.scope).href;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const app = wins.find((w) => w.url.startsWith(self.registration.scope));
    if (app) { await app.focus(); try { await app.navigate(url); } catch (_) {} return; }
    await self.clients.openWindow(url);
  })());
});
