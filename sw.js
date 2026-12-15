/* sw.js — 오프라인 앱 셸 캐싱 */

const VERSION = 'v1.8.4';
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
  './js/toys/squishySurface.js',
  './js/toys/squishySurface2.js',
  './js/toys/shot.js',
  './js/toys/wax.js',
  './js/toys/waxShapes.js',
  './js/toys/keycap.js',
  './js/toys/keycapSpecials.js',
  './js/toys/slime.js',
  './js/toys/popit.js',
  './js/toys/soap.js',
  './js/toys/bubble.js',
  './js/toys/sand.js',
  './js/toys/jelly.js',
  './js/toys/fidget.js',
  './js/toys/icecream.js',
  './js/toys/thumbs.js',
  './js/toys/choco.js',
  './js/dopa.js',
  './js/extra.js',
  './js/toys/sandcarve.js',
  './js/toys/foil.js',
  './js/toys/glasswipe.js',
  './js/toys/glassbreak.js',
  './js/toys/spinner.js',
  './js/toys/gears.js',
  './js/toys/treespring.js',
  './js/toys/piping.js',
  './js/toys/beads8.js',
  './js/toys/beadszig.js',
  './js/toys/keys.js',
  './js/toys/waterkeys.js',
  './js/toys/catkeys.js',
  './js/toys/glasskiwi.js',
  './js/toys/glassberry.js',
  './js/toys/heartscratch.js',
  './js/toys/shadow.js',
  './js/toys/loop.js',
  './js/toys/asmr.js',
  './js/toys/up.js',
  './js/toys/epopit.js',
  './js/toys/jellycut.js',
  './js/toys/art.js',
  './js/toys/shape3d.js',
  './assets/art/dopa/jump.webp',
  './assets/art/dopa/up.webp',
  './assets/art/dopa/fly.webp',
  './assets/art/dopa/shooting.webp',
  './assets/art/dopa/icecream.webp',
  './assets/art/dopa/mic.webp',
  './assets/art/dopa/ear.webp',
  './assets/art/dopa/skin.webp',
  './assets/art/dopa/dog.webp',
  './assets/art/dopa/sea.webp',
  './assets/art/dopa/pond.webp',
  './assets/art/dopa/fire.webp',
  './assets/art/dopa/fidget.webp',
  './assets/art/dopa/jellycut.webp',
  './assets/art/dopa/popit.webp',
  './assets/art/dopa/epopit.webp',
  './assets/art/extra/sandcarve.webp',
  './assets/art/extra/foil.webp',
  './assets/art/extra/glasswipe.webp',
  './assets/art/extra/glassbreak.webp',
  './assets/art/extra/spinner.webp',
  './assets/art/extra/gears.webp',
  './assets/art/extra/treespring.webp',
  './assets/art/extra/piping.webp',
  './assets/art/extra/beads8.webp',
  './assets/art/extra/beadszig.webp',
  './assets/art/extra/waterkeys.webp',
  './assets/art/extra/catkeys.webp',
  './assets/art/extra/glasskiwi.webp',
  './assets/art/extra/glassberry.webp',
  './assets/art/extra/heartscratch.webp',
  './assets/art/extra/shadow.webp',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png',
];

/* v1.6.2 — 디자인별 원화 46장(키캡 9 · 왁뿌볼 21 · 슬라임 16). 앱 설치는 이 목록을 기다리지 않고, 설치 직후 뒤에서 받아 둔다. */
const ART = [
  './assets/art/keycap/piano.webp',
  './assets/art/keycap/mandu.webp',
  './assets/art/keycap/clover.webp',
  './assets/art/keycap/eggfry.webp',
  './assets/art/keycap/paw.webp',
  './assets/art/keycap/ice.webp',
  './assets/art/keycap/melon.webp',
  './assets/art/keycap/tomato.webp',
  './assets/art/keycap/kingcap.webp',
  /* v1.8.4 — 키캡 새 원화 10장 */
  './assets/art/keycap/pudding.webp',
  './assets/art/keycap/bread.webp',
  './assets/art/keycap/fishbread.webp',
  './assets/art/keycap/tteokku.webp',
  './assets/art/keycap/milk.webp',
  './assets/art/keycap/ocean.webp',
  './assets/art/keycap/night.webp',
  './assets/art/keycap/squirrel.webp',
  './assets/art/keycap/halfmoon.webp',
  './assets/art/keycap/strawberry.webp',
  './assets/art/wax/donut.webp',
  './assets/art/wax/tanghulu.webp',
  './assets/art/wax/butter.webp',
  './assets/art/wax/dubai.webp',
  './assets/art/wax/chocopie.webp',
  './assets/art/wax/egg.webp',
  './assets/art/wax/mango.webp',
  './assets/art/wax/greenapple.webp',
  './assets/art/wax/catpaw.webp',
  './assets/art/wax/strawberrycake.webp',
  './assets/art/wax/rainbow.webp',
  './assets/art/wax/watermelon.webp',
  './assets/art/wax/choco.webp',
  './assets/art/wax/grapefruit.webp',
  './assets/art/wax/aurora.webp',
  './assets/art/wax/cherry.webp',
  './assets/art/wax/starlight.webp',
  './assets/art/wax/mintchoco.webp',
  './assets/art/wax/blueberry.webp',
  './assets/art/wax/yuzu.webp',
  './assets/art/wax/milktea.webp',
  './assets/art/slime/watermelon.webp',
  './assets/art/slime/cloud.webp',
  './assets/art/slime/sorbet.webp',
  './assets/art/slime/butter.webp',
  './assets/art/slime/pearlcrunch.webp',
  './assets/art/slime/waxbbu.webp',
  './assets/art/slime/ocean.webp',
  './assets/art/slime/kiwi.webp',
  './assets/art/slime/rainbow.webp',
  './assets/art/slime/mint.webp',
  './assets/art/slime/grape.webp',
  './assets/art/slime/peach.webp',
  './assets/art/slime/soda.webp',
  './assets/art/slime/pearl.webp',
  './assets/art/slime/grapejelly.webp',
  './assets/art/slime/milktea.webp',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(ASSETS.map(async (url) => {
      try { await cache.add(new Request(url, { cache: 'reload' })); } catch (e) { /* 개별 실패는 무시 */ }
    }));
    await self.skipWaiting();
    // 원화는 설치를 붙잡지 않고 뒤에서 받아 둔다 (첫 화면이 빨리 뜨게)
    Promise.all(ART.map(async (url) => {
      try { await cache.add(new Request(url, { cache: 'reload' })); } catch (e) { /* 개별 실패는 무시 */ }
    }));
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
