/* draw.js — 캔버스 2.5D 드로잉 공용 헬퍼 */

export function roundRect(ctx, x, y, w, h, r) {
  const ww = Math.max(0, Number(w) || 0);
  const hh = Math.max(0, Number(h) || 0);
  const r0 = Number.isFinite(r) ? r : 0;
  /* v1.4.0 — 아주 작은 캔버스에서 음수 반지름(InvalidStateError)이 나지 않게 */
  const rr = Math.max(0, Math.min(r0, ww / 2, hh / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + ww, y, x + ww, y + hh, rr);
  ctx.arcTo(x + ww, y + hh, x, y + hh, rr);
  ctx.arcTo(x, y + hh, x, y, rr);
  ctx.arcTo(x, y, x + ww, y, rr);
  ctx.closePath();
}

/** 닫힌 Catmull-Rom 스플라인을 베지어로 변환 */
export function closedSpline(ctx, pts, tension = 1) {
  const n = pts.length;
  if (n < 3) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i];
    const p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const t = tension / 6;
    ctx.bezierCurveTo(
      p1.x + (p2.x - p0.x) * t, p1.y + (p2.y - p0.y) * t,
      p2.x - (p3.x - p1.x) * t, p2.y - (p3.y - p1.y) * t,
      p2.x, p2.y,
    );
  }
  ctx.closePath();
}

export function hexToRgb(hex) {
  const s = String(hex).trim();
  if (s.startsWith('rgb')) {
    const n = s.match(/[\d.]+/g) || [0, 0, 0];
    return [Number(n[0]) || 0, Number(n[1]) || 0, Number(n[2]) || 0];
  }
  let h = s.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  if (!Number.isFinite(n)) return [0, 0, 0];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgba(hex, a) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

/** '#rgb' · '#rrggbb' · 'rgb(r,g,b)' 어느 쪽이든 알파를 붙인다 */
export function withAlpha(color, a) {
  const [r, g, b] = hexToRgb(color);
  return `rgba(${r},${g},${b},${a})`;
}

/** amt > 0 밝게, amt < 0 어둡게 (-1..1) */
export function shade(hex, amt) {
  const [r, g, b] = hexToRgb(hex);
  const f = (c) => {
    const v = amt >= 0 ? c + (255 - c) * amt : c * (1 + amt);
    return Math.max(0, Math.min(255, Math.round(v)));
  };
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}

export function mix(hexA, hexB, t) {
  const a = hexToRgb(hexA), b = hexToRgb(hexB);
  const c = (i) => Math.round(a[i] + (b[i] - a[i]) * t);
  return `rgb(${c(0)},${c(1)},${c(2)})`;
}

/** 채도를 올린다 (k: 0 유지 · 0.3 뚜렷 · 1 두 배) */
export function saturate(hex, k = 0.2) {
  const [r, g, b] = hexToRgb(hex);
  const l = (r + g + b) / 3;
  const f = (c) => Math.max(0, Math.min(255, Math.round(l + (c - l) * (1 + k))));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a, b) => a + Math.random() * (b - a);

/* 그림자 스프라이트 — 매 프레임 그라데이션을 만들지 않도록 한 번만 굽는다 */
let _shadowSprite = null;
function shadowSprite() {
  if (_shadowSprite) return _shadowSprite;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(112,86,128,1)');
  grd.addColorStop(0.55, 'rgba(112,86,128,0.55)');
  grd.addColorStop(1, 'rgba(112,86,128,0)');
  g.fillStyle = grd;
  g.beginPath();
  g.arc(64, 64, 64, 0, Math.PI * 2);
  g.fill();
  _shadowSprite = c;
  return c;
}

/** 부드러운 그림자 타원 — 캐시된 스프라이트를 늘려 그린다 */
export function softShadow(ctx, x, y, rx, ry, alpha = 0.26) {
  if (!(rx > 0) || !(ry > 0) || alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= Math.min(1, alpha);
  ctx.drawImage(shadowSprite(), x - rx, y - ry, rx * 2, ry * 2);
  ctx.restore();
}

/* ══════════════════════════════════════════════════════════
   아트 시안 런타임 스위치 — A: 소프트 글로시 · B: 쫀득 3D · C: 캔디/젤리
   window.__ASMR.artVariant('A'|'B'|'C') 또는 URL ?art=B 로 전환.
   ══════════════════════════════════════════════════════════ */
export const ART = {
  variants: ['A', 'B', 'C'],
  variant: 'B',
  get() { return this.variant; },
  set(v) {
    const next = String(v || '').trim().toUpperCase();
    if (!this.variants.includes(next)) return this.variant;
    this.variant = next;
    return this.variant;
  },
};

/* ── 오프스크린 레이어(정적 레이어 캐시) ───────────────── */

export function createLayer() {
  const canvas = document.createElement('canvas');
  return { canvas, ctx: canvas.getContext('2d'), w: 0, h: 0, scale: 0 };
}

/** 레이어 크기·배율을 맞추고(필요 시 재생성) CSS 픽셀 좌표계의 ctx를 돌려준다 */
export function resizeLayer(layer, w, h, scale = 1) {
  const W = Math.max(1, Math.round(w * scale));
  const H = Math.max(1, Math.round(h * scale));
  const canvas = layer.canvas;
  const resized = canvas.width !== W || canvas.height !== H || layer.scale !== scale;
  if (resized) {
    canvas.width = W;
    canvas.height = H;
  }
  const ctx = layer.ctx;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  layer.w = w;
  layer.h = h;
  layer.scale = scale;
  return ctx;
}

/** 프레임마다 ctx.drawImage 대신 쓰는 헬퍼 (CSS 픽셀 크기로 그린다) */
export function blit(ctx, layer, x, y, w = layer.w, h = layer.h) {
  if (!layer || !layer.canvas.width) return;
  ctx.drawImage(layer.canvas, x, y, w, h);
}

/* ── 절차적 텍스처 ─────────────────────────────────────── */

const _grainCache = new Map();

/** 회색 노이즈 타일 (overlay 합성용). cell = 노이즈 한 칸의 픽셀 크기 */
export function grainTile({ size = 160, cell = 3, seed = 7 } = {}) {
  const key = `${size}:${cell}:${seed}`;
  if (_grainCache.has(key)) return _grainCache.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const rnd = mulberry(seed);
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const g = 128 + (rnd() - 0.5) * 118;
      for (let dy = 0; dy < cell && y + dy < size; dy++) {
        for (let dx = 0; dx < cell && x + dx < size; dx++) {
          const i = ((y + dy) * size + (x + dx)) * 4;
          img.data[i] = img.data[i + 1] = img.data[i + 2] = g;
          img.data[i + 3] = 255;
        }
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  _grainCache.set(key, canvas);
  return canvas;
}

/** 현재 변환과 무관하게, 레이어 전체(또는 설정된 클립)에 그레인을 덮는다 */
export function grainOver(ctx, tile, alpha = 0.07, mode = 'overlay') {
  const { width, height } = ctx.canvas;
  const pattern = ctx.createPattern(tile, 'repeat');
  if (!pattern) return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = mode;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

/** 타원형 방사 그라데이션 채우기 */
export function ellipseGrad(ctx, x, y, rx, ry, stops) {
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  for (const [p, c] of stops) g.addColorStop(p, c);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(Math.max(0.0001, rx), Math.max(0.0001, ry));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** 배경 보케 — 흐릿한 빛망울 */
export function bokehField(ctx, w, h, { seed = 7, count = 6, tint = '255,252,250', aMax = 0.17 } = {}) {
  const rnd = mulberry(seed);
  const m = Math.min(w, h);
  for (let i = 0; i < count; i++) {
    const r = m * (0.045 + rnd() * 0.105);
    const x = -w * 0.08 + rnd() * w * 1.16;
    const y = h * (0.04 + rnd() * 0.92);
    const a = aMax * (0.45 + rnd() * 0.55);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${tint},${a * 0.85})`);
    g.addColorStop(0.5, `rgba(${tint},${a * 0.62})`);
    g.addColorStop(0.84, `rgba(${tint},${a * 0.30})`);
    g.addColorStop(1, `rgba(${tint},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (rnd() > 0.45) {
      ctx.strokeStyle = `rgba(${tint},${a * 0.42})`;
      ctx.lineWidth = Math.max(0.8, r * 0.035);
      ctx.beginPath();
      ctx.arc(x, y, r * 0.8, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

/** 아주 옅은 비네트 — 가장자리만 살짝 가라앉힌다 */
export function vignette(ctx, w, h, { a = 0.05, color = '118,94,118', inner = 0.52 } = {}) {
  const r = Math.hypot(w, h) * 0.5;
  const g = ctx.createRadialGradient(w * 0.5, h * 0.48, r * inner, w * 0.5, h * 0.48, r * 1.06);
  g.addColorStop(0, `rgba(${color},0)`);
  g.addColorStop(1, `rgba(${color},${a})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

export function mulberry(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* v1.5.0 2단계 — 디자인별 표면 무늬.
   토이 표면 레이어(정적 캐시) 안에서 한 번만 그린다. 클립은 호출하는 쪽이 건다. */
export function patternField(ctx, w, h, {
  kind = 'dots', color = '#ffffff', color2 = null, seed = 11,
  alpha = 0.22, density = 1, size = 1,
} = {}) {
  const m = Math.min(w, h) || 1;
  const rnd = mulberry(seed);
  const n = Math.max(4, Math.round(26 * density * (w * h) / (m * m)));
  ctx.save();
  ctx.globalAlpha = alpha;
  const c2 = color2 || color;

  if (kind === 'dots' || kind === 'flecks') {
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = i % 3 === 0 ? c2 : color;
      ctx.beginPath();
      ctx.arc(rnd() * w, rnd() * h, m * (0.004 + rnd() * 0.010) * size, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'seeds') {
    for (let i = 0; i < n; i++) {
      const x = rnd() * w, y = rnd() * h, a = rnd() * Math.PI * 2;
      ctx.fillStyle = i % 4 === 0 ? c2 : color;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(0, 0, m * 0.010 * size, m * 0.0055 * size, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (kind === 'stripes') {
    const step = m * 0.14 / size;
    ctx.strokeStyle = color;
    ctx.lineWidth = m * 0.035 * size;
    for (let x = -h; x < w + h; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + h * 0.45, h);
      ctx.stroke();
    }
  } else if (kind === 'waves') {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, m * 0.007 * size);
    const rows = Math.max(3, Math.round(h / (m * 0.12)));
    for (let r = 0; r < rows; r++) {
      const y = (r + 0.5) * (h / rows);
      ctx.beginPath();
      for (let x = 0; x <= w; x += w / 16) {
        const yy = y + Math.sin((x / w) * Math.PI * 2 + r) * m * 0.018;
        if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
  } else if (kind === 'stars') {
    for (let i = 0; i < n; i++) {
      const x = rnd() * w, y = rnd() * h, r = m * (0.008 + rnd() * 0.010) * size;
      ctx.fillStyle = i % 3 === 0 ? c2 : color;
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + (k / 10) * Math.PI * 2;
        const rr = k % 2 ? r * 0.44 : r;
        if (k === 0) ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
        else ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
    }
  } else if (kind === 'hearts') {
    for (let i = 0; i < n; i++) {
      const x = rnd() * w, y = rnd() * h, r = m * (0.010 + rnd() * 0.010) * size;
      ctx.fillStyle = i % 3 === 0 ? c2 : color;
      ctx.beginPath();
      ctx.moveTo(x, y + r * 0.85);
      ctx.bezierCurveTo(x - r * 1.5, y - r * 0.35, x - r * 0.45, y - r * 1.3, x, y - r * 0.35);
      ctx.bezierCurveTo(x + r * 0.45, y - r * 1.3, x + r * 1.5, y - r * 0.35, x, y + r * 0.85);
      ctx.fill();
    }
  } else if (kind === 'sprinkle') {
    ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const x = rnd() * w, y = rnd() * h, a = rnd() * Math.PI * 2;
      const len = m * (0.012 + rnd() * 0.014) * size;
      ctx.strokeStyle = i % 3 === 0 ? c2 : color;
      ctx.lineWidth = Math.max(1.2, m * 0.006 * size);
      ctx.beginPath();
      ctx.moveTo(x - Math.cos(a) * len / 2, y - Math.sin(a) * len / 2);
      ctx.lineTo(x + Math.cos(a) * len / 2, y + Math.sin(a) * len / 2);
      ctx.stroke();
    }
  } else if (kind === 'checker') {
    const s = m * 0.10 / size;
    for (let y = 0; y < h; y += s) {
      for (let x = 0; x < w; x += s) {
        if (((Math.round(x / s) + Math.round(y / s)) % 2) === 0) continue;
        ctx.fillStyle = color;
        ctx.fillRect(x, y, s, s);
      }
    }
  } else if (kind === 'bubbles') {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, m * 0.005 * size);
    for (let i = 0; i < n; i++) {
      ctx.beginPath();
      ctx.arc(rnd() * w, rnd() * h, m * (0.008 + rnd() * 0.022) * size, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (kind === 'leaf') {
    for (let i = 0; i < n; i++) {
      const x = rnd() * w, y = rnd() * h, a = rnd() * Math.PI * 2;
      const r = m * (0.012 + rnd() * 0.012) * size;
      ctx.fillStyle = i % 3 === 0 ? c2 : color;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.5, r * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

/** 프레임레이트 측정기 (진단용) */
export class FpsMeter {
  constructor(n = 90) { this.n = n; this.buf = []; }
  push(dt) {
    this.buf.push(dt);
    if (this.buf.length > this.n) this.buf.shift();
    return this.value;
  }
  get value() {
    if (!this.buf.length) return 0;
    const sum = this.buf.reduce((a, b) => a + b, 0);
    return this.buf.length / sum;
  }
}
