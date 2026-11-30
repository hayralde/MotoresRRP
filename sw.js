// Consulta de Motores — funciona offline; online busca sempre a versão mais nova.
const CACHE = 'motores-rrp-v8';
const SHELL = ['./', 'index.html', 'vista.html', 'manifest.webmanifest', 'favicon.ico',
  'icons/app-192.png', 'icons/app-512.png', 'icons/app-apple-180.png', 'icons/app-fav-32.png',
  'vistas/folha-a.jpg', 'vistas/folha-b.jpg', 'vistas/folha-c.jpg', 'vistas/figura-8-4.jpg'];
const CACHEABLE_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(SHELL.map(u => cache.add(new Request(u, { cache: 'reload' })).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin && !CACHEABLE_HOSTS.includes(url.hostname)) return;
  const isPage = req.mode === 'navigate';
  // páginas são guardadas pelo nome do arquivo, sem a query (?f=a&tag=...)
  const file = url.pathname.split('/').pop();
  const pageKey = url.origin === self.location.origin && (isPage || file === 'index.html')
    ? (file && file.endsWith('.html') ? file : 'index.html') : null;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      // rede primeiro; nas páginas há limite de tempo para não travar com sinal fraco
      const net = fetch(req, isPage ? { cache: 'no-store' } : undefined);
      const res = await (isPage
        ? Promise.race([net, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 4000))])
        : net);
      if (res.ok || res.type === 'opaque') cache.put(pageKey || req, res.clone());
      return res;
    } catch (e) {
      const cached = pageKey ? await cache.match(pageKey) : await cache.match(req, { ignoreSearch: true });
      if (cached) return cached;
      throw e;
    }
  })());
});
