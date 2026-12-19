/* Offline cache for 小猫乐乐 V2 (Android & iOS PWA). Bump CACHE on releases. */
const CACHE = 'xiaomao-v10';
const FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png',
  './css/style.css',
  './js/data.js',
  './js/audio.js',
  './js/cat.js',
  './js/games.js',
  './js/app.js',
  './assets/cats/cat_orange.webp',
  './assets/cats/cat_grey.webp',
  './assets/cats/cat_cream.webp',
  './assets/cats/cat_calico.webp',
  './assets/cats/cat_tuxedo.webp'
];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(FILES.map(f =>
      fetch(f, { cache: 'no-cache' })
        .then(r => (r && r.ok ? c.put(f, r) : null))
        .catch(() => null)
    ));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const ks = await caches.keys();
    await Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  let u;
  try { u = new URL(r.url); } catch (err) { return; }
  if (u.origin !== location.origin) return;
  e.respondWith((async () => {
    const net = fetch(r, { cache: 'no-cache' }).then(res => {
      if (res && res.ok) {
        const cp = res.clone();
        caches.open(CACHE).then(c => c.put(r, cp)).catch(() => {});
      }
      return res;
    });
    const timeout = new Promise((_, no) => setTimeout(no, 3000));
    try {
      return await Promise.race([net, timeout]);
    } catch (err) {
      net.catch(() => {});
      const hit = (await caches.match(r, { ignoreSearch: true })) ||
                  (r.mode === 'navigate' ? await caches.match('./index.html') : null);
      return hit || Response.error();
    }
  })());
});
