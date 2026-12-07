// Offline cache for "Счета с QR-кодом". Bump VERSION after changing any file.
const VERSION = 'invoices-v10';
const LOCAL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './config.js'];
const LIBS = [
  'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js'
];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await c.addAll(LOCAL);
    await Promise.all(LIBS.map(async u => {
      try { const r = await fetch(u, { mode: 'cors' }); if (r.ok) await c.put(u, r); } catch (err) {}
    }));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (/supabase\.co$/.test(new URL(req.url).hostname)) return;
  e.respondWith((async () => {
    const c = await caches.open(VERSION);
    // App page and settings: network first (to get updates), cache when offline.
    const url = new URL(req.url);
    if (req.mode === 'navigate' || (url.origin === location.origin && url.pathname.endsWith('/config.js'))) {
      try { const r = await fetch(req); if (r.ok) c.put(req.mode === 'navigate' ? './index.html' : req, r.clone()); return r; }
      catch (err) { return (await c.match(req.mode === 'navigate' ? './index.html' : req, { ignoreSearch: true })) || (await c.match('./')); }
    }
    // Everything else: cache first, then network (and remember it).
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try { const r = await fetch(req); if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }
    catch (err) { return new Response('', { status: 504 }); }
  })());
});
