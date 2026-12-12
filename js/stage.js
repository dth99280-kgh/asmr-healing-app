/* stage.js — 9종 공용 스테이지 배경 (보케 · 비네트 · 바닥 빛)
   크기별로 한 번만 그려 오프스크린 캔버스에 캐시하고, 매 프레임은 drawImage 1회.
   모든 토이가 같은 무대 위에 놓이도록 배경 연출을 이 파일 하나로 모은다. */

import { bokehField, createLayer, resizeLayer, clamp } from './draw.js';

const MAX_LAYERS = 4;
const cache = new Map();          // key → { layer, key, used }
const stats = { builds: 0, blits: 0, lastBuildMs: 0 };

function makeKey(w, h, variant) {
  return `${Math.round(w)}x${Math.round(h)}|${variant}`;
}

function paint(ctx, w, h, variant) {
  // 바닥 쪽으로 아주 옅게 따뜻해지는 기운 (가장자리에서 사라지게)
  const floor = ctx.createLinearGradient(0, h * 0.35, 0, h);
  floor.addColorStop(0, 'rgba(255,250,244,0)');
  floor.addColorStop(0.55, 'rgba(255,244,234,0.10)');
  floor.addColorStop(1, 'rgba(255,231,214,0.16)');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 0, w, h);

  // 왼쪽 위 광원
  const key = ctx.createRadialGradient(w * 0.24, h * 0.12, 0, w * 0.24, h * 0.12, Math.max(w, h) * 0.72);
  key.addColorStop(0, 'rgba(255,255,255,0.24)');
  key.addColorStop(0.45, 'rgba(255,251,248,0.08)');
  key.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = key;
  ctx.fillRect(0, 0, w, h);

  // 보케 5~8개 — 시안별 밀도만 다르다
  const count = variant === 'A' ? 6 : variant === 'B' ? 7 : 8;
  bokehField(ctx, w, h, {
    seed: 91,
    count,
    tint: variant === 'C' ? '255,246,251' : '255,252,250',
    aMax: variant === 'A' ? 0.15 : 0.18,
  });

  // 가장자리로 갈수록 아주 살짝 가라앉는 비네트
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.46, Math.min(w, h) * 0.42, w * 0.5, h * 0.46, Math.hypot(w, h) * 0.52);
  vig.addColorStop(0, 'rgba(120,96,120,0)');
  vig.addColorStop(1, `rgba(120,96,120,${variant === 'C' ? 0.07 : 0.05})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  // 네 변을 부드럽게 지워 CSS 배경과 이어 붙인다 (이음매 제거)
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

/** 공용 무대를 캔버스에 깐다. 같은 크기면 캐시된 레이어를 블릿만 한다. */
export function drawStage(ctx, w, h, { variant = 'B' } = {}) {
  if (!(w > 4) || !(h > 4)) return;
  const key = makeKey(w, h, variant);
  let item = cache.get(key);
  if (!item) {
    const t0 = (typeof performance !== 'undefined' ? performance.now() : 0);
    const dpr = typeof window !== 'undefined' ? clamp(window.devicePixelRatio || 1, 1, 2) : 1;
    const layer = createLayer();
    const gctx = resizeLayer(layer, w, h, dpr);
    paint(gctx, w, h, variant);
    item = { layer, key, used: 0 };
    cache.set(key, item);
    stats.builds += 1;
    if (t0) stats.lastBuildMs = performance.now() - t0;
    // 오래된 레이어 정리 (크기별 캐시 상한)
    if (cache.size > MAX_LAYERS) {
      let oldest = null;
      for (const [, v] of cache) if (!oldest || v.used < oldest.used) oldest = v;
      if (oldest && oldest !== item) { cache.delete(oldest.key); oldest.layer.canvas.width = 1; }
    }
  }
  item.used += 1;
  ctx.drawImage(item.layer.canvas, 0, 0, w, h);
  stats.blits += 1;
}

export function stageInfo() {
  return {
    builds: stats.builds,
    blits: stats.blits,
    lastBuildMs: Math.round(stats.lastBuildMs * 100) / 100,
    layers: [...cache.keys()],
  };
}

/** 테스트·검증용 초기화 (캐시는 크기별 1회 생성이므로 평소엔 호출하지 않는다) */
export function resetStage() {
  for (const [, v] of cache) v.layer.canvas.width = 1;
  cache.clear();
  stats.builds = 0;
  stats.blits = 0;
  stats.lastBuildMs = 0;
}
