/* sw.js — 오프라인 앱 셸 캐싱 */

const VERSION = 'v1.5.0';
const CACHE = `monggeulkkuk-${VERSION}`;

const ASSETS = [
  './',
  './index.html',
  './css/style.css',
  './js/app.js',
  './js/store.js',
  './js/audio.js',
  './js/draw.js',
  './js/stage.js',
  './js/backdrop.js',
  './js/screens.js',
  './js/showcase.js',
  './js/photo.js',
  './js/custom.js',
  './js/haptics.js',
  './js/game.js',
  './js/toys/index.js',
  './js/toys/act.js',
  './js/toys/squishy.js',
  './js/toys/wax.js',
  './js/toys/keycap.js',
  './js/toys/slime.js',
  './js/toys/popit.js',
  './js/toys/soap.js',
  './js/toys/bubble.js',
  './js/toys/sand.js',
  './js/toys/jelly.js',
  './js/toys/fidget.js',
  './js/toys/icecream.js',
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
        return (await caches.match('./index.html', { ignoreSearch: true }))
          || (await caches.match(req, { ignoreSearch: true })) || Response.error();
      }
    })());
    return;
  }

  // 정적 자산: 네트워크 우선 → 오프라인이면 캐시
  // v1.5.0 — index.html이 ?v=1.5.0 으로 요청해도 설치 때 받아둔 항목과 맞도록 ignoreSearch
  event.respondWith((async () => {
    try {
      const res = await fetch(req);
      if (res && res.ok) {
        const cache = await caches.open(CACHE);
        cache.put(req, res.clone()).catch(() => {});
      }
      return res;
    } catch (e) {
      const hit = await caches.match(req, { ignoreSearch: true });
      if (hit) return hit;
      return new Response('', { status: 504, statusText: 'offline' });
    }
  })());
});
