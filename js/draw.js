/* draw.js — 캔버스 2.5D 드로잉 공용 헬퍼 */

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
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
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgba(hex, a) {
  const [r, g, b] = hexToRgb(hex);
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

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a, b) => a + Math.random() * (b - a);

/** 부드러운 그림자 타원 */
export function softShadow(ctx, x, y, rx, ry, alpha = 0.26) {
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, `rgba(112,86,128,${alpha})`);
  g.addColorStop(0.55, `rgba(112,86,128,${alpha * 0.55})`);
  g.addColorStop(1, 'rgba(112,86,128,0)');
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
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
