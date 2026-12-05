// Guarda la app para abrirla rapido y sin internet (los precios se guardan aparte)
const CACHE = 'tikal-v8';
const ARCHIVOS = ['./', './index.html', './admin.html', './config.js', './css/estilos.css', './js/iconos.js', './js/datos.js', './js/pdf.js', './js/consulta.js', './js/admin.js', './vendor/supabase.js', './vendor/jspdf.umd.min.js', './manifest.webmanifest', './img/icono-192.png', './img/logo.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // Supabase y CDN van directo
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
});
