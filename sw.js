/* sw.js — 오프라인 앱 셸 캐싱 */

const VERSION = 'v1.1.0';
const CACHE = `monggeulkkuk-${VERSION}`;

const ASSETS = [
  './',
  './index.html',
  './css/style.css',
  './js/app.js',
  './js/store.js',
  './js/audio.js',
  './js/draw.js',
  './js/screens.js',
  './js/toys/index.js',
  './js/toys/squishy.js',
  './js/toys/wax.js',
  './js/toys/keycap.js',
  './js/toys/slime.js',
  './js/toys/popit.js',
  './js/toys/soap.js',
  './js/toys/bubble.js',
  './js/toys/sand.js',
  './js/toys/jelly.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(ASSETS.map(async (url) => {
      try { await cache.add(new Request(url, { cache: 'reload' })); } catch (e) { /* 개별 실패는 무시 */ }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 문서 이동: 네트워크 우선 → 오프라인이면 캐시된 셸
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (res && res.ok) {
          const cache = await caches.open(CACHE);
          cache.put('./index.html', res.clone());
        }
        return res;
      } catch (e) {
        return (await caches.match('./index.html')) || (await caches.match(req)) || Response.error();
      }
    })());
    return;
  }

  // 정적 자산: 캐시 우선 + 백그라운드 갱신
  event.respondWith((async () => {
    const hit = await caches.match(req);
    if (hit) {
      fetch(req).then((res) => {
        if (res && res.ok) caches.open(CACHE).then((c) => c.put(req, res)).catch(() => {});
      }).catch(() => {});
      return hit;
    }
    try {
      const res = await fetch(req);
      if (res && res.ok) {
        const cache = await caches.open(CACHE);
        cache.put(req, res.clone()).catch(() => {});
      }
      return res;
    } catch (e) {
      return new Response('', { status: 504, statusText: 'offline' });
    }
  })());
});
