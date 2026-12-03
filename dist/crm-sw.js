// Service worker del CRM (web app). Siempre va primero a la red: los datos del CRM nunca se guardan en caché.
// Solo guarda la pantalla del CRM para abrirla sin señal y mostrar el aviso de "sin conexión".
// También recibe los avisos push de clientes nuevos (api/_push.js) y al tocarlos abre la ficha del cliente.
const C = 'polcura-crm-p5', BASE = ['/crm', '/landing/crm.css?v=p4', '/landing/crm.js?v=p5', '/img/app/icon-192.png?v=p1', '/img/general/logo-white.png'];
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

// ---------- avisos push ----------
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data && e.data.text() }; }
  const title = d.title || 'Nuevo cliente para Miradores de Polcura';
  e.waitUntil(Promise.all([
    self.registration.showNotification(title, {
      body: d.body || 'Atender', tag: d.tag || 'lead', renotify: true, requireInteraction: true,
      icon: '/img/app/icon-192.png?v=p1', badge: '/img/app/icon-192.png?v=p1', data: { url: d.url || '/crm#/inicio' },
    }),
    self.navigator && self.navigator.setAppBadge ? self.navigator.setAppBadge().catch(() => {}) : null,
  ]));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/crm', location.origin).href;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    if (self.navigator && self.navigator.clearAppBadge) self.navigator.clearAppBadge().catch(() => {});
    const w = ws.find(x => new URL(x.url).pathname.startsWith('/crm'));
    if (w) { w.postMessage({ ir: new URL(url).hash }); return w.focus(); }
    return clients.openWindow(url);
  }));
});
