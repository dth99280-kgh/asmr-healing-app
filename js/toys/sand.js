/* sand.js — 모래 자르기: 키네틱 샌드 높이맵 · 파낸 골과 흘러내리는 입자 */

import { roundRect, softShadow, rgba, shade, clamp, rand, lerp } from '../draw.js';

export const SAND_THEMES = [
  {
    id: 'beige', name: '베이지 샌드', swatch: 'linear-gradient(150deg,#fff6e6,#f0c793)',
    s1: '#fdf0d6', s2: '#f7d9ab', s3: '#ebbf85', s4: '#d8a465', deep: '#a97844',
    tray1: '#fffaf0', tray2: '#f6e7cf', rim: '#e6cfae',
  },
  {
    id: 'rose', name: '로즈 샌드', swatch: 'linear-gradient(150deg,#fff2f2,#f0b6b0)',
    s1: '#fff2ee', s2: '#f8d9d1', s3: '#eebdb3', s4: '#d9a096', deep: '#a9746c',
    tray1: '#fff7f5', tray2: '#f8e4df', rim: '#e8c8c1',
  },
  {
    id: 'mint', name: '민트 샌드', swatch: 'linear-gradient(150deg,#f2fffa,#c6e6d8)',
    s1: '#f6fffa', s2: '#ddf3e8', s3: '#c1e2d2', s4: '#a2c9b6', deep: '#79a08e',
    tray1: '#f8fffc', tray2: '#e6f6ee', rim: '#cbe6d9',
  },
  {
    id: 'lilac', name: '라일락 샌드', swatch: 'linear-gradient(150deg,#faf6ff,#d5c7ee)',
    s1: '#fbf7ff', s2: '#e9def9', s3: '#d4c4ec', s4: '#b8a6d6', deep: '#8d7aae',
    tray1: '#fcf9ff', tray2: '#efe7fb', rim: '#dcd0f0',
  },
];

const COLS = 120;
const TAU = Math.PI * 2;

export class Sand {
  constructor({ audio = null, haptic = null, theme = 0, idle = false } = {}) {
    this.type = 'sand';
    this.themes = SAND_THEMES;
    this.themePanelLabel = '모래 색';
    this.audio = audio;
    this.haptic = haptic;
    this.idle = idle;
    this.theme = ((theme % SAND_THEMES.length) + SAND_THEMES.length) % SAND_THEMES.length;
    this.t = 0;
    this.seed = Math.random() * 6.28;
    this.w = 0;
    this.h = 0;
    this.pts = new Map();
    this.grains = [];
    this.moves = 0;
    this.grainsTotal = 0;
    this.digTotal = 0;
    this.lastCarveSfx = 0;
    this.pattern = null;
    this.cols = COLS;
    this.heights = [];
    this.baseH = 0;
    this.carve = 0;
    this.bed = null;
    this.colW = 6;
    this.maxH = 100;
  }

  get themeInfo() { return SAND_THEMES[this.theme]; }

  setTheme(i) {
    this.theme = ((i % SAND_THEMES.length) + SAND_THEMES.length) % SAND_THEMES.length;
    this.grainColor = shade(this.themeInfo.s4, -0.1);
    this.grainLight = shade(this.themeInfo.s1, 0.3);
  }

  /* ── 배치 ───────────────────────────────────────── */
  layout(w, h) {
    const prevBedH = this.bed ? this.bed.h : 0;
    this.w = w; this.h = h;
    const x0 = w * 0.052;
    const x1 = w * 0.948;
    const bedTop = h * 0.10;
    const floorY = h * 0.855;
    this.bed = { x0, x1, top: bedTop, floorY, w: x1 - x0, h: floorY - bedTop };
    this.colW = (x1 - x0) / COLS;
    this.maxH = this.bed.h * 0.95;

    if (!this.heights.length) this._initSand();
    else if (prevBedH) {
      const s = this.bed.h / prevBedH;
      for (let i = 0; i < COLS; i++) this.heights[i] *= s;
      this.baseH *= s;
    }
    this.grainColor = shade(this.themeInfo.s4, -0.1);
    this.grainLight = shade(this.themeInfo.s1, 0.3);
    this._grainPattern();
  }

  _initSand() {
    this.heights = [];
    const base = this.bed.h * 0.68;
    this.baseH = base;
    for (let i = 0; i < COLS; i++) {
      // 결이 살아 있는 고른 모래 바닥
      const ripple = Math.sin((i / COLS) * TAU * 3.6 + this.seed * 0.2) * this.bed.h * 0.010
        + Math.sin((i / COLS) * TAU * 8.4 + 1.3) * this.bed.h * 0.004;
      this.heights.push(base + ripple);
    }
    this.carve = 0;
    this.grains = [];
    this.moves = 0;
    this.grainsTotal = 0;
    this.digTotal = 0;
  }

  _grainPattern() {
    if (this.pattern) return;
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const x = c.getContext('2d');
    for (let i = 0; i < 210; i++) {
      const px = Math.random() * 64, py = Math.random() * 64;
      const r = 0.4 + Math.random() * 0.85;
      x.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.6)' : 'rgba(142,100,60,0.32)';
      x.beginPath();
      x.arc(px, py, r, 0, TAU);
      x.fill();
    }
    this.pattern = c;
  }

  resize(w, h) { this.layout(w, h); }

  surfaceY(i) {
    return this.bed.floorY - this.heights[i];
  }

  /* ── 입력 ───────────────────────────────────────── */
  pointerDown(id, x, y) {
    const b = this.bed;
    if (!b) return false;
    if (x < b.x0 - 10 || x > b.x1 + 10 || y < b.top - 10 || y > b.floorY + 10) return false;
    this.pts.set(id, { x: clamp(x, b.x0, b.x1), y: clamp(y, b.top, b.floorY - 4) });
    this._carve(x, y, 1.5);
    this.moves++;
    if (!this.idle) { this.audio?.sandCarve(); this.haptic?.('carve'); }
    return true;
  }

  pointerMove(id, x, y) {
    const p = this.pts.get(id);
    if (!p) return false;
    const b = this.bed;
    const nx = clamp(x, b.x0, b.x1);
    const ny = clamp(y, b.top, b.floorY - 4);
    const dist = Math.hypot(nx - p.x, ny - p.y);
    if (dist < 1.5) return true;
    const steps = Math.max(1, Math.ceil(dist / 4));
    for (let s = 1; s <= steps; s++) {
      this._carve(lerp(p.x, nx, s / steps), lerp(p.y, ny, s / steps), 1);
    }
    p.x = nx; p.y = ny;
    this.moves++;
    if (this.t - this.lastCarveSfx > 0.08) {
      this.lastCarveSfx = this.t;
      if (!this.idle) { this.audio?.sandCarve(); this.haptic?.('drag'); }
    }
    return true;
  }

  pointerUp(id) {
    if (!this.pts.has(id)) return false;
    this.pts.delete(id);
    if (!this.idle) this.haptic?.('release');
    return true;
  }

  cancelAll() { this.pts.clear(); }

  /** 손가락 아래의 모래를 파낸다 — 파낸 모래의 일부가 양옆에 부드럽게 쌓인다 */
  _carve(x, y, strength = 1) {
    const b = this.bed;
    if (!b) return;
    const ci = clamp(Math.round(((x - b.x0) / b.w) * (COLS - 1)), 0, COLS - 1);
    const surf = this.surfaceY(ci);
    // 모래 표면 위 공중에서 끌면 파지 않는다
    if (y < surf - 30) return;
    // 표면보다 아래를 누르면 조금 더 깊게
    const deep = clamp(1 + Math.max(0, y - surf) * 0.03, 0.9, 2.8);
    const depth = b.h * 0.012 * strength * deep;
    const reach = Math.max(4, Math.round(COLS * 0.045));
    const sigma = reach * 0.52;

    let moved = 0;
    for (let k = -reach * 2; k <= reach * 2; k++) {
      const i = ci + k;
      if (i < 0 || i >= COLS) continue;
      const f = Math.exp(-(k * k) / (2 * sigma * sigma));
      if (f < 0.02) continue;
      const before = this.heights[i];
      this.heights[i] = Math.max(b.h * 0.03, before - depth * f);
      moved += before - this.heights[i];
    }

    // 파낸 모래의 절반은 골 옆으로 밀려 쌓인다 (넓게 퍼지도록)
    const pile = moved * 0.55;
    const wide = reach * 2.4;
    const wSigma = reach * 1.25;
    let wsum = 0;
    for (let k = -Math.ceil(wide); k <= Math.ceil(wide); k++) {
      const d = Math.abs(k);
      if (d < reach * 1.1) continue;
      wsum += Math.exp(-((d - reach * 1.1) ** 2) / (2 * wSigma * wSigma));
    }
    if (wsum > 0) {
      for (let k = -Math.ceil(wide); k <= Math.ceil(wide); k++) {
        const i = ci + k;
        if (i < 0 || i >= COLS) continue;
        const d = Math.abs(k);
        if (d < reach * 1.1) continue;
        const w = Math.exp(-((d - reach * 1.1) ** 2) / (2 * wSigma * wSigma)) / wsum;
        this.heights[i] = Math.min(this.maxH, this.heights[i] + pile * w);
      }
    }

    this.digTotal += moved;

    const n = 2 + Math.floor(Math.random() * 2);
    for (let k = 0; k < n; k++) {
      this.grains.push({
        x: x + rand(-12, 12),
        y: this.surfaceY(ci) + rand(-2, 5),
        vx: rand(-42, 42),
        vy: rand(-70, 5),
        r: rand(0.9, 2.0),
        life: 1,
      });
      this.grainsTotal++;
    }
    if (this.grains.length > 80) this.grains.splice(0, this.grains.length - 80);
  }

  reset() {
    this.pts.clear();
    this.grains = [];
    this._initSand();
  }

  /* ── 물리 ───────────────────────────────────────── */
  update(dt) {
    dt = Math.min(dt, 0.034);
    this.t += dt;
    if (!this.heights.length) return;
    const b = this.bed;

    // 안식각 — 경사가 급한 곳의 모래가 이웃으로 흘러내린다
    const slope = b.h * 0.0065;
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < COLS - 1; i++) {
        const d = this.heights[i] - this.heights[i + 1];
        if (Math.abs(d) > slope) {
          const tr = (Math.abs(d) - slope) * 0.24;
          if (d > 0) { this.heights[i] -= tr; this.heights[i + 1] += tr; }
          else { this.heights[i] += tr; this.heights[i + 1] -= tr; }
        }
      }
    }

    // 아주 약한 확산 — 뾰족한 자국이 남지 않도록
    const keep = [];
    for (let i = 0; i < COLS; i++) keep.push(this.heights[i]);
    for (let i = 1; i < COLS - 1; i++) {
      this.heights[i] = keep[i] * 0.988 + (keep[i - 1] + keep[i + 1]) * 0.006;
    }

    for (const g of this.grains) {
      g.vy += 760 * dt;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.vx *= 0.985;
      if (g.x < b.x0 || g.x > b.x1) { g.life -= dt * 3; continue; }
      const i = clamp(Math.round(((g.x - b.x0) / b.w) * (COLS - 1)), 0, COLS - 1);
      const sy = this.surfaceY(i);
      if (g.y >= sy && g.vy > 0) {
        this.heights[i] = Math.min(this.maxH, this.heights[i] + 0.03);
        g.life = 0;
      }
      g.life -= dt * 0.12;
    }
    this.grains = this.grains.filter((g) => g.life > 0);

    let maxDip = 0;
    for (let i = 0; i < COLS; i++) maxDip = Math.max(maxDip, this.baseH - this.heights[i]);
    this.carve = Math.max(0, maxDip);
  }

  /* ── 렌더 ───────────────────────────────────────── */
  draw(ctx) {
    const b = this.bed;
    if (!b || !this.heights.length) return;
    const T = this.themeInfo;

    // 트레이
    ctx.save();
    softShadow(ctx, (b.x0 + b.x1) / 2, b.floorY + 18, b.w * 0.5, 16, 0.14);
    const tg = ctx.createLinearGradient(0, b.top - 16, 0, b.floorY + 18);
    tg.addColorStop(0, T.tray1);
    tg.addColorStop(1, T.tray2);
    ctx.fillStyle = tg;
    roundRect(ctx, b.x0 - 13, b.top - 16, b.w + 26, b.h + 34, 28);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    // 모래가 고인 영역
    ctx.save();
    roundRect(ctx, b.x0, b.top, b.w, b.h, 20);
    ctx.clip();

    // 트레이 안쪽 벽 (모래 위 빈 공간)
    const wall = ctx.createLinearGradient(0, b.top, 0, b.floorY);
    wall.addColorStop(0, shade(T.tray2, -0.04));
    wall.addColorStop(0.6, T.tray2);
    wall.addColorStop(1, shade(T.tray2, -0.10));
    ctx.fillStyle = wall;
    ctx.fillRect(b.x0, b.top, b.w, b.h);

    // 안쪽 벽의 결
    ctx.strokeStyle = rgba(T.rim, 0.22);
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const yy = b.top + (b.h / 4) * i * 0.55;
      ctx.beginPath();
      ctx.moveTo(b.x0, yy);
      ctx.lineTo(b.x1, yy + 1.5);
      ctx.stroke();
    }

    // 모래 표면
    ctx.beginPath();
    ctx.moveTo(b.x0, b.floorY + 2);
    for (let i = 0; i < COLS; i++) {
      const x = b.x0 + (i / (COLS - 1)) * b.w;
      ctx.lineTo(x, this.surfaceY(i));
    }
    ctx.lineTo(b.x1, b.floorY + 2);
    ctx.closePath();

    let topY = b.floorY;
    for (let i = 0; i < COLS; i++) topY = Math.min(topY, this.surfaceY(i));
    const sg = ctx.createLinearGradient(0, topY, 0, b.floorY);
    sg.addColorStop(0, T.s2);
    sg.addColorStop(0.22, T.s2);
    sg.addColorStop(0.62, T.s3);
    sg.addColorStop(1, T.s4);
    ctx.fillStyle = sg;
    ctx.fill();

    // 표면 바로 아래 깊이감
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < COLS; i++) {
      const x = b.x0 + (i / (COLS - 1)) * b.w;
      const y = this.surfaceY(i);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.lineTo(b.x1, topY + b.h * 0.16);
    ctx.lineTo(b.x0, topY + b.h * 0.16);
    ctx.closePath();
    const dg = ctx.createLinearGradient(0, topY, 0, topY + b.h * 0.16);
    dg.addColorStop(0, rgba(T.deep, 0.16));
    dg.addColorStop(1, rgba(T.deep, 0));
    ctx.fillStyle = dg;
    ctx.fill();
    ctx.restore();

    // 입자 텍스처
    if (this.pattern) {
      const pat = ctx.createPattern(this.pattern, 'repeat');
      if (pat) {
        ctx.save();
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = pat;
        ctx.fill();
        ctx.restore();
      }
    }

    // 아래로 이어지는 결 — 표면을 따라 흐르는 층
    for (let k = 1; k <= 3; k++) {
      const off = b.h * 0.09 * k;
      ctx.beginPath();
      for (let i = 0; i < COLS; i++) {
        const x = b.x0 + (i / (COLS - 1)) * b.w;
        const y = this.surfaceY(i) + off;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = k % 2 ? rgba(T.deep, 0.055) : 'rgba(255,255,255,0.13)';
      ctx.lineWidth = k === 1 ? 1.6 : 1.2;
      ctx.stroke();
    }

    // 골의 그늘 — 표면 아래로 부드럽게 깔리는 명암 (줄무늬 없이)
    const strokes = [
      { off: 1, w: 15, a: 0.10 },
      { off: 6, w: 30, a: 0.05 },
      { off: 16, w: 46, a: 0.025 },
    ];
    for (const st of strokes) {
      ctx.beginPath();
      for (let i = 0; i < COLS; i++) {
        const x = b.x0 + (i / (COLS - 1)) * b.w;
        const y = this.surfaceY(i) + st.off;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = rgba(T.deep, st.a);
      ctx.lineWidth = st.w;
      ctx.stroke();
    }

    // 능선에 돌는 빛
    ctx.beginPath();
    for (let i = 0; i < COLS; i++) {
      const x = b.x0 + (i / (COLS - 1)) * b.w;
      const y = this.surfaceY(i) - 1.5;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.34)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // 표면 라인
    ctx.beginPath();
    for (let i = 0; i < COLS; i++) {
      const x = b.x0 + (i / (COLS - 1)) * b.w;
      const y = this.surfaceY(i);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    const lineG = ctx.createLinearGradient(b.x0, 0, b.x1, 0);
    lineG.addColorStop(0, 'rgba(255,255,255,0.42)');
    lineG.addColorStop(0.5, 'rgba(255,255,255,0.95)');
    lineG.addColorStop(1, 'rgba(255,255,255,0.42)');
    ctx.strokeStyle = lineG;
    ctx.lineWidth = 1.7;
    ctx.stroke();

    // 입자
    for (const g of this.grains) {
      ctx.save();
      ctx.globalAlpha = clamp(g.life, 0, 1) * 0.9;
      ctx.fillStyle = this.grainColor;
      ctx.beginPath();
      ctx.arc(g.x, g.y, g.r, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // 위쪽 벽 그늘
    const edge = ctx.createLinearGradient(0, b.top, 0, b.top + b.h * 0.10);
    edge.addColorStop(0, rgba(T.deep, 0.16));
    edge.addColorStop(1, rgba(T.deep, 0));
    ctx.fillStyle = edge;
    ctx.fillRect(b.x0, b.top, b.w, b.h * 0.10);

    // 좌우 벽 그늘
    const lw = ctx.createLinearGradient(b.x0, 0, b.x0 + 14, 0);
    lw.addColorStop(0, rgba(T.deep, 0.10));
    lw.addColorStop(1, rgba(T.deep, 0));
    ctx.fillStyle = lw;
    ctx.fillRect(b.x0, b.top, 14, b.h);
    const rw = ctx.createLinearGradient(b.x1 - 14, 0, b.x1, 0);
    rw.addColorStop(0, rgba(T.deep, 0));
    rw.addColorStop(1, rgba(T.deep, 0.10));
    ctx.fillStyle = rw;
    ctx.fillRect(b.x1 - 14, b.top, 14, b.h);

    ctx.restore();

    // 트레이 테두리
    ctx.save();
    roundRect(ctx, b.x0, b.top, b.w, b.h, 20);
    ctx.strokeStyle = rgba(T.deep, 0.18);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  debug() {
    let max = 0, minH = 1e9, tsum = 0;
    for (let i = 0; i < COLS; i++) {
      max = Math.max(max, this.heights[i]);
      minH = Math.min(minH, this.heights[i]);
      tsum += this.heights[i];
    }
    return {
      type: 'sand',
      theme: this.themeInfo.id,
      cols: COLS,
      maxDepth: +this.carve.toFixed(2),
      maxHeight: +max.toFixed(1),
      minHeight: +minH.toFixed(1),
      surfaceTop: +(this.bed ? this.bed.floorY - max : 0).toFixed(1),
      avgHeight: +(tsum / COLS).toFixed(1),
      grains: this.grains.length,
      grainsTotal: this.grainsTotal,
      moves: this.moves,
      digTotal: +this.digTotal.toFixed(1),
      pointers: this.pts.size,
      bed: this.bed ? {
        x0: +this.bed.x0.toFixed(1), x1: +this.bed.x1.toFixed(1),
        top: +this.bed.top.toFixed(1), floorY: +this.bed.floorY.toFixed(1),
      } : null,
    };
  }
}
