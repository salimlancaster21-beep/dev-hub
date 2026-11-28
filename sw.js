const CACHE = 'devhub-v5';
const ASSETS = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
  ).then(() => self.clients.claim()));
});

// Network first so a new upload shows up right away; cache is the offline fallback.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then(res => {
      if (res && res.ok && new URL(e.request.url).origin === location.origin) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
      }
      return res;
    }).catch(() => caches.match(e.request).then(r => r || caches.match('./index.html')))
  );
});

let scheduledTimer = null;
function scheduleNext(title, body, delayMs) {
  if (scheduledTimer) clearTimeout(scheduledTimer);
  scheduledTimer = setTimeout(async () => {
    await self.registration.showNotification(title, {
      body, icon: './icon-192.png', badge: './icon-192.png', tag: 'daily-lesson', renotify: true, data: { url: './' }
    });
    scheduleNext(title, body, 24 * 60 * 60 * 1000);
  }, delayMs);
}

self.addEventListener('push', e => {
  const data = e.data ? e.data.json() : {};
  e.waitUntil(self.registration.showNotification(data.title || "Time for today's lesson",
    { body: data.body || 'Your development session is ready.', icon: './icon-192.png', badge: './icon-192.png', tag: 'daily-lesson', renotify: true, data: { url: './' } }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) { if (c.url.includes(self.registration.scope) && 'focus' in c) return c.focus(); }
    return clients.openWindow('./');
  }));
});

self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SCHEDULE_NOTIFICATION') scheduleNext(e.data.title, e.data.body, e.data.delay);
});
