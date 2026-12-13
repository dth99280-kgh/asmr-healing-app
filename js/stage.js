/* stage.js — 9종 공용 스테이지 배경 (v1.5.0 2단계: 디자인별 배경 질감)
   고른 디자인에 맞는 배경(물결·서리·별밤·초코…)을 크기×배경별로 한 번만 그려
   오프스크린 캔버스에 캐시하고, 매 프레임은 drawImage 1회.
   기본 디자인은 v1.3.6까지의 파스텔 무대 그대로라 9종이 같은 무대를 쓴다. */

import { createLayer, resizeLayer, clamp } from './draw.js';
import { paintBackdrop } from './backdrop.js';

const MAX_LAYERS = 8;
const cache = new Map();          // key → { layer, key, used }
const stats = { builds: 0, blits: 0, lastBuildMs: 0, backdrops: {} };
let lastLayer = null;

function makeKey(w, h, variant, backdrop) {
  return `${Math.round(w)}x${Math.round(h)}|${variant}|${backdrop}`;
}

/* 배경 장면 위에 얹는 공통 마무리 — 바닥의 따뜻한 기운 · 비네트 · 가장자리 페더 */
function finish(ctx, w, h, variant, backdrop) {
  if (backdrop === 'pastel') {
    // 파스텔 무대는 기존 연출을 그대로 유지한다 (장면 함수가 이미 깔았다)
    finishFeather(ctx, w, h);
    return;
  }

  // 바닥 쪽으로 아주 옅게 따뜻해지는 기운
  const floor = ctx.createLinearGradient(0, h * 0.55, 0, h);
  floor.addColorStop(0, 'rgba(255,250,244,0)');
  floor.addColorStop(1, 'rgba(255,235,220,0.10)');
  ctx.fillStyle = floor;
  ctx.fillRect(0, h * 0.55, w, h * 0.45);

  // 왼쪽 위 광원
  const key = ctx.createRadialGradient(w * 0.24, h * 0.12, 0, w * 0.24, h * 0.12, Math.max(w, h) * 0.72);
  key.addColorStop(0, 'rgba(255,255,255,0.16)');
  key.addColorStop(0.45, 'rgba(255,251,248,0.05)');
  key.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = key;
  ctx.fillRect(0, 0, w, h);

  // 가장자리로 갈수록 아주 살짝 가라앉는 비네트
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.46, Math.min(w, h) * 0.42, w * 0.5, h * 0.46, Math.hypot(w, h) * 0.52);
  vig.addColorStop(0, 'rgba(120,96,120,0)');
  vig.addColorStop(1, `rgba(120,96,120,${variant === 'C' ? 0.08 : 0.06})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  finishFeather(ctx, w, h);
}

/* 네 변을 부드럽게 지워 CSS 배경과 이어 붙인다 (이음매 제거) */
function finishFeather(ctx, w, h) {
  const m = Math.min(w, h) * 0.16;
  ctx.globalCompositeOperation = 'destination-out';
  const edges = [
    [0, 0, w, m, 0, 0, 0, m],
    [0, h - m, w, m, 0, h, 0, h - m],
    [0, 0, m, h, 0, 0, m, 0],
    [w - m, 0, m, h, w, 0, w - m, 0],
  ];
  for (const [x, y, ew, eh, x0, y0, x1, y1] of edges) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, ew, eh);
  }
  ctx.globalCompositeOperation = 'source-over';
}

/** 공용 무대를 캔버스에 깐다. 같은 크기·배경이면 캐시된 레이어를 블릿만 한다. */
export function drawStage(ctx, w, h, { variant = 'B', backdrop = 'pastel' } = {}) {
  if (!(w > 4) || !(h > 4)) return;
  const key = makeKey(w, h, variant, backdrop);
  let item = cache.get(key);
  if (!item) {
    const t0 = (typeof performance !== 'undefined' ? performance.now() : 0);
    const dpr = typeof window !== 'undefined' ? clamp(window.devicePixelRatio || 1, 1, 2) : 1;
    const layer = createLayer();
    const gctx = resizeLayer(layer, w, h, dpr);
    paintBackdrop(gctx, w, h, { id: backdrop, variant });
    finish(gctx, w, h, variant, backdrop);
    item = { layer, key, used: 0 };
    cache.set(key, item);
    stats.builds += 1;
    stats.backdrops[backdrop] = (stats.backdrops[backdrop] || 0) + 1;
    if (t0) stats.lastBuildMs = performance.now() - t0;
    // 오래된 레이어 정리 (크기·배경별 캐시 상한)
    if (cache.size > MAX_LAYERS) {
      let oldest = null;
      for (const [, v] of cache) if (!oldest || v.used < oldest.used) oldest = v;
      if (oldest && oldest !== item) { cache.delete(oldest.key); oldest.layer.canvas.width = 1; }
    }
  }
  item.used += 1;
  lastLayer = item.layer;
  ctx.drawImage(item.layer.canvas, 0, 0, w, h);
  stats.blits += 1;
}

/** 테스트·진단용 — 마지막으로 깐 배경 레이어의 픽셀 (fx, fy는 0~1 비율) */
export function sampleStage(fx = 0.5, fy = 0.3) {
  if (!lastLayer || !lastLayer.canvas.width) return null;
  const c = lastLayer.canvas;
  const g = lastLayer.ctx;
  const x = clamp(Math.round(c.width * fx), 0, c.width - 1);
  const y = clamp(Math.round(c.height * fy), 0, c.height - 1);
  const d = g.getImageData(x, y, 1, 1).data;
  return [d[0], d[1], d[2], d[3]];
}

export function stageInfo() {
  return {
    builds: stats.builds,
    blits: stats.blits,
    lastBuildMs: Math.round(stats.lastBuildMs * 100) / 100,
    layers: [...cache.keys()],
    backdrops: { ...stats.backdrops },
  };
}

/** 테스트·검증용 초기화 (캐시는 크기별 1회 생성이므로 평소엔 호출하지 않는다) */
export function resetStage() {
  for (const [, v] of cache) v.layer.canvas.width = 1;
  cache.clear();
  stats.builds = 0;
  stats.blits = 0;
  stats.lastBuildMs = 0;
  stats.backdrops = {};
  lastLayer = null;
}
