// Service worker del CRM (web app). Siempre va primero a la red: los datos del CRM nunca se guardan en caché.
// Solo guarda la pantalla del CRM para abrirla sin señal y mostrar el aviso de "sin conexión".
const C = 'polcura-crm-p1', BASE = ['/crm', '/landing/crm.css?v=p1', '/landing/crm.js?v=p1', '/img/app/icon-192.png?v=p1', '/img/general/logo-white.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(BASE)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('polcura-crm-') && k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  const nav = e.request.mode === 'navigate';
  if (!nav && !BASE.includes(u.pathname + u.search)) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const cp = r.clone(); caches.open(C).then(c => c.put(nav ? '/crm' : e.request, cp)); } return r; })
    .catch(() => caches.match(nav ? '/crm' : e.request).then(r => r || Response.error())));
});
