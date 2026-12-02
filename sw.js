const C = 'mamecraft-shell-1';
const SHELL = ['index.html', 'css/mame.css', 'js/app.js', 'play.html', 'manifest.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin || u.pathname.endsWith('api.php')) return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});
