/* squishy.js — 말랑이: 다중 스프링 소프트바디 + 쫀득 ASMR */

import { closedSpline, softShadow, rgba, clamp, mix } from '../draw.js';

export const SQUISHY_THEMES = [
  {
    id: 'peach', name: '복숭아 모찌', swatch: 'linear-gradient(150deg,#fff3ec,#ffc3b2)',
    c1: '#fffaf6', c2: '#ffdbce', c3: '#ffb6a2', deep: '#f2957f',
    cheek: '#ff8da4', eye: '#6a4640', deco: 'peach',
  },
  {
    id: 'mint', name: '민트 크림', swatch: 'linear-gradient(150deg,#f1fffb,#93dfc9)',
    c1: '#f9fffd', c2: '#d3f4e7', c3: '#a3e2cf', deep: '#7ac7b3',
    cheek: '#ffb0c3', eye: '#2f6a5d', deco: 'cream',
  },
  {
    id: 'bear', name: '라벤더 곰돌이', swatch: 'linear-gradient(150deg,#f8f3ff,#b6a1ee)',
    c1: '#fdfbff', c2: '#e6dcff', c3: '#c0ade8', deep: '#a08ad6',
    cheek: '#ffa6c1', eye: '#4a3a6b', deco: 'bear',
  },
  {
    id: 'straw', name: '딸기 우유', swatch: 'linear-gradient(150deg,#fff5fa,#ffa1be)',
    c1: '#fffbfd', c2: '#ffdbe8', c3: '#ffb4cb', deep: '#f094b2',
    cheek: '#ff7d9e', eye: '#7a3f56', deco: 'sprinkle',
  },
];

const N = 18;
const TAU = Math.PI * 2;

export class Squishy {
  constructor({ audio = null, haptic = null, theme = 0, idle = false } = {}) {
    this.type = 'squishy';
    this.themes = SQUISHY_THEMES;
    this.themePanelLabel = '재질 · 색상';
    this.audio = audio;
    this.haptic = haptic;
    this.idle = idle;
    this.theme = theme % SQUISHY_THEMES.length;
    this.pts = [];
    this.dents = new Map();
    this.t = 0;
    this.blink = 0;
    this.blinkTimer = 2 + Math.random() * 3;
    this.pressCount = 0;
    this.R = 100;
    this.cx = 0;
    this.cy = 0;
    this.w = 0;
    this.h = 0;
    this.dragAcc = 0;
    this.lastCreak = 0;
    this.sparkle = [];
    this.seed = Math.random() * 6.28;
  }

  setTheme(i) {
    this.theme = ((i % SQUISHY_THEMES.length) + SQUISHY_THEMES.length) % SQUISHY_THEMES.length;
  }
  get themeInfo() { return SQUISHY_THEMES[this.theme]; }

  layout(w, h) {
    const prevR = this.R || 1;
    this.w = w; this.h = h;
    this.cx = w / 2;
    this.cy = h * 0.47;
    this.R = Math.min(w * 0.345, h * 0.275);
    if (!this.pts.length) this._initPoints();
    else {
      const s = this.R / prevR;
      for (const p of this.pts) { p.x *= s; p.y *= s; p.vx = 0; p.vy = 0; }
    }
    this._seedSparkle();
  }

  _initPoints() {
    this.pts = [];
    for (let i = 0; i < N; i++) {
      const ang = (i / N) * TAU - Math.PI / 2;
      this.pts.push({
        ang, x: Math.cos(ang) * this.R, y: Math.sin(ang) * this.R, vx: 0, vy: 0,
      });
    }
  }

  _seedSparkle() {
    const rnd = mulberry(1337 + this.theme * 97);
    this.sparkle = [];
    const count = this.themeInfo.deco === 'sprinkle' ? 16 : 0;
    for (let i = 0; i < count; i++) {
      const a = rnd() * TAU;
      const r = Math.sqrt(rnd()) * 0.82 * this.R;
      this.sparkle.push({
        x: Math.cos(a) * r, y: Math.sin(a) * r,
        rot: rnd() * Math.PI, len: 3 + rnd() * 4,
        c: ['#fff', '#ffe9a8', '#ffc2d4', '#c9f3e6'][Math.floor(rnd() * 4)],
      });
    }
  }

  resize(w, h) { this.layout(w, h); }

  pressedAmount() {
    let max = 0;
    for (const d of this.dents.values()) max = Math.max(max, d.depth);
    return clamp(max, 0, 1.2);
  }

  /* ── 입력 ───────────────────────────────────────── */
  pointerDown(id, x, y) {
    const lx = x - this.cx, ly = y - this.cy;
    const dist = Math.hypot(lx, ly);
    if (dist > this.R * 1.18) return false;
    this.dents.set(id, {
      x: lx, y: ly, sx: lx, sy: ly, depth: 0, v: 0, held: true,
      stretch: false, dx: 0, dy: 0, t0: this.t,
    });
    this.pressCount++;
    this.blink = 1;
    if (!this.idle) { this.audio?.squishPress(); this.haptic?.('press'); }
    return true;
  }

  pointerMove(id, x, y) {
    const d = this.dents.get(id);
    if (!d) return false;
    let lx = x - this.cx, ly = y - this.cy;
    const dl = Math.hypot(lx, ly);
    const maxR = this.R * 0.92;
    if (dl > maxR) { lx = (lx / dl) * maxR; ly = (ly / dl) * maxR; }
    d.x = lx; d.y = ly;
    const ddx = x - this.cx - d.sx, ddy = y - this.cy - d.sy;
    const len = Math.hypot(ddx, ddy);
    if (len > this.R * 0.09) d.stretch = true;
    d.dx = clamp(ddx / this.R, -0.62, 0.62);
    d.dy = clamp(ddy / this.R, -0.62, 0.62);

    this.dragAcc += len;
    const now = this.t;
    if (this.dragAcc > this.R * 0.16 && now - this.lastCreak > 0.10) {
      this.dragAcc = 0;
      this.lastCreak = now;
      if (!this.idle) { this.audio?.squishDrag(); this.haptic?.('drag'); }
    }
    return true;
  }

  pointerUp(id) {
    const d = this.dents.get(id);
    if (!d) return false;
    d.held = false;
    d.stretch = false;
    if (!this.idle) { this.audio?.squishRelease(); this.haptic?.('release'); }
    return true;
  }

  cancelAll() {
    for (const d of this.dents.values()) { d.held = false; d.stretch = false; }
  }

  poke(x, y) { this.pointerDown('poke', x, y); }

  reset() {
    this.cancelAll();
    this.dents.clear();
    for (const p of this.pts) {
      p.x = Math.cos(p.ang) * this.R;
      p.y = Math.sin(p.ang) * this.R;
      p.vx = 0; p.vy = 0;
    }
  }

  /* ── 물리 ───────────────────────────────────────── */
  update(dt) {
    dt = Math.min(dt, 0.034);
    this.t += dt;
    const R = this.R;
    const t = this.t;
    if (this.pts.length < 3 || R <= 1) return;

    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0 && this.blink <= 0) {
      this.blink = 1;
      this.blinkTimer = 2.2 + Math.random() * 3.4;
    }
    if (this.blink > 0) this.blink = Math.max(0, this.blink - dt * 4.4);

    // 눌림 깊이 스프링 (손을 떼면 살짝 튀어나오는 오버슈트)
    for (const [id, d] of this.dents) {
      d.depth += d.v * dt;
      const target = d.held ? 1 : 0;
      const k = d.held ? 620 : 250;
      const c = d.held ? 36 : 7.2;
      d.v += (-(d.depth - target) * k - d.v * c) * dt;
      if (d.depth < -0.42) { d.depth = -0.42; if (d.v < 0) d.v *= -0.3; }
      if (d.depth > 1.25) { d.depth = 1.25; if (d.v > 0) d.v *= 0.2; }
      if (!d.held && Math.abs(d.depth) < 0.003 && Math.abs(d.v) < 0.03) this.dents.delete(id);
    }

    const breath = 1 + Math.sin(t * 1.35 + this.seed) * 0.013;
    const kp = 330, cp = 11;

    for (const p of this.pts) {
      let tx = Math.cos(p.ang) * R * breath;
      let ty = Math.sin(p.ang) * R * 0.945 * breath;
      const baseLen = Math.hypot(tx, ty) || 1;
      const nx = tx / baseLen, ny = ty / baseLen;

      for (const d of this.dents.values()) {
        const dx = tx - d.x, dy = ty - d.y;
        const dist = Math.hypot(dx, dy) || 1e-4;
        const infl = R * 1.22;
        if (dist >= infl) continue;
        const f = Math.pow(1 - dist / infl, 1.75);
        const amt = R * 0.54 * f * d.depth;
        tx -= nx * amt;
        ty -= ny * amt;
        if (d.stretch) {
          const sm = Math.min(1, Math.max(0, d.depth));
          tx += d.dx * R * 0.55 * f * sm;
          ty += d.dy * R * 0.55 * f * sm;
        }
      }

      // 과도한 변형 방지
      const tl = Math.hypot(tx, ty);
      const cap = R * 1.75;
      if (tl > cap) { tx = (tx / tl) * cap; ty = (ty / tl) * cap; }

      p.vx += ((tx - p.x) * kp - p.vx * cp) * dt;
      p.vy += ((ty - p.y) * kp - p.vy * cp) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    // 부피 보존 — 눌린 쪽 반대가 볼록해진다
    let area = 0, gx = 0, gy = 0;
    for (let i = 0; i < N; i++) {
      const a = this.pts[i], b = this.pts[(i + 1) % N];
      area += a.x * b.y - b.x * a.y;
      gx += a.x; gy += a.y;
    }
    area = Math.abs(area) / 2;
    gx /= N; gy /= N;
    const target = Math.PI * R * R;
    if (area > 1) {
      const s = clamp(Math.sqrt(target / area), 0.86, 1.14);
      const blend = 0.11;
      for (const p of this.pts) {
        p.x += (p.x - gx) * (s - 1) * blend;
        p.y += (p.y - gy) * (s - 1) * blend;
      }
    }

    // 이웃 스무딩 — 뾰족한 꼭짓점 없이 매끈한 젤리 곡선
    for (let k = 0; k < N; k++) {
      const p = this.pts[k];
      const a = this.pts[(k - 1 + N) % N], b = this.pts[(k + 1) % N];
      p.x += ((a.x + b.x) / 2 - p.x) * 0.055;
      p.y += ((a.y + b.y) / 2 - p.y) * 0.055;
    }
  }

  maxDisp() {
    let m = 0;
    for (const p of this.pts) {
      const rx = Math.cos(p.ang) * this.R;
      const ry = Math.sin(p.ang) * this.R * 0.945;
      m = Math.max(m, Math.hypot(p.x - rx, p.y - ry));
    }
    return m;
  }

  /* ── 렌더 ───────────────────────────────────────── */
  draw(ctx) {
    const { cx, cy, R } = this;
    const T = this.themeInfo;
    const pressed = this.pressedAmount();
    const pts = this.pts.map((p) => ({ x: cx + p.x, y: cy + p.y }));
    const tilt = Math.sin(this.t * 0.9 + this.seed) * 0.012;

    // 바닥 그림자
    softShadow(ctx, cx, cy + R * 0.96, R * (0.93 - pressed * 0.05), R * 0.22, 0.24);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);
    ctx.translate(-cx, -cy);

    // 곰돌이 귀 (몸통 뒤)
    if (T.deco === 'bear') this._drawEars(ctx, pts, T);
    // 복숭아 잎 (몸통 뒤에서 쑥)
    if (T.deco === 'peach') this._drawLeaf(ctx, cx, cy, R);

    // 몸통 — 위에서 내려오는 부드러운 빛
    closedSpline(ctx, pts);
    const g = ctx.createLinearGradient(0, cy - R * 1.02, 0, cy + R * 1.02);
    g.addColorStop(0, T.c1);
    g.addColorStop(0.30, T.c2);
    g.addColorStop(0.80, T.c3);
    g.addColorStop(1, mix(T.c3, T.deep, 0.65));
    ctx.fillStyle = g;
    ctx.fill();

    // 몸통 클리핑 안쪽 음영/장식
    ctx.save();
    closedSpline(ctx, pts);
    ctx.clip();

    // 상단 은은한 코어 라이트
    const cg = ctx.createRadialGradient(cx - R * 0.26, cy - R * 0.3, R * 0.05, cx - R * 0.26, cy - R * 0.3, R * 1.12);
    cg.addColorStop(0, 'rgba(255,255,255,0.5)');
    cg.addColorStop(0.5, 'rgba(255,255,255,0.14)');
    cg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = cg;
    ctx.fillRect(cx - R * 1.6, cy - R * 1.6, R * 3.2, R * 3.2);

    // 하단 접지 그늘
    const gs = ctx.createLinearGradient(0, cy + R * 0.3, 0, cy + R * 1.04);
    gs.addColorStop(0, rgba(T.deep, 0));
    gs.addColorStop(1, rgba(T.deep, 0.26));
    ctx.fillStyle = gs;
    ctx.fillRect(cx - R * 1.6, cy + R * 0.3, R * 3.2, R * 0.8);

    if (T.deco === 'sprinkle') this._drawSprinkles(ctx, cx, cy, R);

    ctx.restore();

    // 민트 크림 토핑
    if (T.deco === 'cream') this._drawCream(ctx, cx, cy, R, pts);

    // 부드러운 하이라이트 (말랑한 표면)
    ctx.save();
    ctx.translate(cx - R * 0.32, cy - R * 0.36);
    ctx.rotate(-0.5);
    const hg = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.4);
    hg.addColorStop(0, 'rgba(255,255,255,0.62)');
    hg.addColorStop(0.5, 'rgba(255,255,255,0.24)');
    hg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.ellipse(0, 0, R * 0.36, R * 0.22, 0, 0, TAU);
    ctx.fill();

    ctx.translate(-R * 0.03, -R * 0.07);
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.beginPath();
    ctx.ellipse(0, 0, R * 0.07, R * 0.045, 0, 0, TAU);
    ctx.fill();
    ctx.restore();

    // 가는 림
    ctx.save();
    closedSpline(ctx, pts);
    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    // 얼굴
    this._drawFace(ctx, cx, cy, R, T, pressed);

    // 손 떼며 톡 튀는 반짝임
    if (this.dents.size === 0 && this.blink <= 0 && Math.sin(this.t * 0.7 + this.seed) > 0.985) {
      this._drawSparkle(ctx, cx, cy, R);
    }

    ctx.restore();
  }

  _drawEars(ctx, pts, T) {
    const idx = [Math.round(N * 0.14), Math.round(N * 0.86)];
    for (const i of idx) {
      const p = pts[i % N];
      const ang = Math.atan2(p.y - this.cy, p.x - this.cx);
      const ex = p.x - Math.cos(ang) * this.R * 0.06;
      const ey = p.y - Math.sin(ang) * this.R * 0.06;
      const er = this.R * 0.29;
      const g = ctx.createRadialGradient(ex - er * 0.3, ey - er * 0.35, er * 0.1, ex, ey, er * 1.1);
      g.addColorStop(0, T.c2);
      g.addColorStop(0.7, T.c3);
      g.addColorStop(1, T.deep);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(ex, ey, er, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = rgba(T.cheek, 0.45);
      ctx.beginPath();
      ctx.arc(ex - Math.cos(ang) * er * 0.15, ey - Math.sin(ang) * er * 0.15, er * 0.5, 0, TAU);
      ctx.fill();
    }
  }

  _drawCream(ctx, cx, cy, R, pts) {
    const top = pts.reduce((a, b) => (b.y < a.y ? b : a), pts[0]);
    const bx = (top.x + cx) / 2, by = top.y + R * 0.06;
    ctx.save();
    const g = ctx.createLinearGradient(bx, by - R * 0.5, bx, by + R * 0.3);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, '#f2fffa');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(bx, by, R * 0.52, R * 0.26, 0, 0, TAU);
    ctx.fill();
    // 크림 봉우리
    for (let i = 0; i < 3; i++) {
      const ox = bx + (i - 1) * R * 0.26;
      const oy = by - R * 0.12 - (i === 1 ? R * 0.1 : 0);
      ctx.beginPath();
      ctx.ellipse(ox, oy, R * 0.2, R * 0.2, 0, 0, TAU);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(bx - R * 0.1, by - R * 0.34);
    ctx.quadraticCurveTo(bx, by - R * 0.62, bx + R * 0.1, by - R * 0.34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.ellipse(bx - R * 0.18, by - R * 0.28, R * 0.12, R * 0.07, -0.4, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  _drawLeaf(ctx, cx, cy, R) {
    ctx.save();
    ctx.translate(cx + R * 0.04, cy - R * 0.93);
    ctx.rotate(-0.25);
    const g = ctx.createLinearGradient(0, -R * 0.2, 0, R * 0.1);
    g.addColorStop(0, '#c4ebc0');
    g.addColorStop(1, '#8fcf9e');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(-R * 0.085, -R * 0.02, R * 0.135, R * 0.062, 0.42, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#a9dcae';
    ctx.beginPath();
    ctx.ellipse(R * 0.075, -R * 0.035, R * 0.115, R * 0.055, -0.5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  _drawSprinkles(ctx, cx, cy, R) {
    ctx.save();
    for (const s of this.sparkle) {
      ctx.save();
      ctx.translate(cx + s.x, cy + s.y);
      ctx.rotate(s.rot);
      ctx.fillStyle = s.c;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(-s.len / 2, -1.2, s.len, 2.4, 1.2) : ctx.rect(-s.len / 2, -1.2, s.len, 2.4);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  _drawFace(ctx, cx, cy, R, T, pressed) {
    const ey = cy + R * 0.02;
    const ex = R * 0.29;
    const squint = pressed > 0.18;
    const blink = this.blink > 0.55;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = T.eye;
    ctx.fillStyle = T.eye;

    for (const s of [-1, 1]) {
      const x = cx + s * ex;
      if (squint) {
        ctx.lineWidth = R * 0.045;
        ctx.beginPath();
        ctx.arc(x, ey + R * 0.035, R * 0.075, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      } else if (blink) {
        ctx.lineWidth = R * 0.04;
        ctx.beginPath();
        ctx.moveTo(x - R * 0.06, ey);
        ctx.quadraticCurveTo(x, ey + R * 0.028, x + R * 0.06, ey);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.ellipse(x, ey, R * 0.057, R * 0.068, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.beginPath();
        ctx.ellipse(x - R * 0.017, ey - R * 0.024, R * 0.02, R * 0.02, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = T.eye;
      }
    }

    // 볼
    for (const s of [-1, 1]) {
      const g = ctx.createRadialGradient(cx + s * R * 0.42, ey + R * 0.13, 0, cx + s * R * 0.42, ey + R * 0.13, R * 0.14);
      g.addColorStop(0, rgba(T.cheek, 0.75));
      g.addColorStop(1, rgba(T.cheek, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx + s * R * 0.42, ey + R * 0.13, R * 0.14, R * 0.09, 0, 0, TAU);
      ctx.fill();
    }

    // 입
    ctx.strokeStyle = T.eye;
    ctx.lineWidth = R * 0.032;
    if (squint) {
      ctx.fillStyle = rgba(T.eye, 0.85);
      ctx.beginPath();
      ctx.ellipse(cx, ey + R * 0.19, R * 0.055, R * 0.045, 0, 0, TAU);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(cx - R * 0.05, ey + R * 0.155);
      ctx.quadraticCurveTo(cx, ey + R * 0.21, cx + R * 0.05, ey + R * 0.155);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawSparkle(ctx, cx, cy, R) {
    const p = (Math.sin(this.t * 0.7 + this.seed) - 0.985) / 0.015;
    const a = Math.min(1, Math.max(0, p));
    const x = cx + R * 0.72, y = cy - R * 0.68;
    ctx.save();
    ctx.globalAlpha = a * 0.9;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 7, y); ctx.lineTo(x + 7, y);
    ctx.moveTo(x, y - 7); ctx.lineTo(x, y + 7);
    ctx.stroke();
    ctx.restore();
  }

  debug() {
    return {
      type: 'squishy',
      theme: this.themeInfo.id,
      pressed: +this.pressedAmount().toFixed(3),
      dents: this.dents.size,
      maxDisp: +this.maxDisp().toFixed(2),
      points: this.pts.length,
      R: Math.round(this.R),
      presses: this.pressCount,
    };
  }
}

function mulberry(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
