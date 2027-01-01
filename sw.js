// Service worker: guarda la app en el celular para que abra aunque no haya señal.
const VERSION = 'tareo-v3.0';
const ARCHIVOS = ['./', './index.html', './config.js', './manifest.json', './icon-192.png', './icon-512.png']
  .map(a => new URL(a, self.registration.scope).href);

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => Promise.all(ARCHIVOS.map(a =>
    fetch(a, { cache: 'no-store' }).then(r => { if (r.ok) return c.put(a, r); }).catch(() => {})))));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  url.search = '';
  const clave = ARCHIVOS.includes(url.href) ? url.href : null;
  if (!clave) return; // el puente de Google siempre va directo a internet
  // Primero la red (para recibir actualizaciones); si no hay señal, la copia guardada.
  e.respondWith(caches.open(VERSION).then(async c => {
    try {
      // Si la señal es mala, no esperar más de 4 s: se abre la copia guardada.
      const r = await Promise.race([
        fetch(clave, { cache: 'no-store' }),
        new Promise((_, no) => setTimeout(() => no(new Error('lento')), 4000)),
      ]);
      if (r.ok) { c.put(clave, r.clone()); return r; }
      throw new Error('http');
    } catch {
      return (await c.match(clave)) || (await c.match(ARCHIVOS[0])) || new Response('Sin conexión', { status: 503 });
    }
  }));
});
