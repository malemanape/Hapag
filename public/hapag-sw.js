// Cache only public, static resources. Never cache API, login or recovery responses.
const CACHE = 'hapag-public-v2';
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.add('/offline.html')).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('hapag-public-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/') || request.headers.has('authorization')) return;
  if (request.mode === 'navigate') {
    // Protected pages always require online account verification. The fallback is
    // a separate public, read-only page with no account data or order actions.
    if (['/login', '/register', '/forgot-password', '/reset-password', '/confirm-email', '/check-email'].some(path => url.pathname.replace(/\/$/, '') === path)) return;
    event.respondWith(fetch(request).catch(() => caches.match('/offline.html')));
    return;
  }
  if (!/^\/(?:_astro|brand|photos)\//.test(url.pathname) && url.pathname !== '/offline.html') return;
  event.respondWith(caches.match(request).then(cached => cached || fetch(request).then(response => {
    if (response.ok && response.type === 'basic') { const copy = response.clone(); event.waitUntil(caches.open(CACHE).then(cache => cache.put(request, copy))); }
    return response;
  })));
});
