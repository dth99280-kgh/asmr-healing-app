/* slime.js — 슬라임: 점성 유체 · 끈적하게 늘어나는 줄기 · 표면장력 복원 */

import { closedSpline, softShadow, rgba, mix, clamp, rand } from '../draw.js';

export const SLIME_THEMES = [
  {
    id: 'mint', name: '민트 젤', swatch: 'linear-gradient(150deg,#eafff9,#7ed8c2)',
    c1: '#f4fffb', c2: '#bdf3e3', c3: '#66d3ba', deep: '#2f9a84', glow: '#eafff8',
  },
  {
    id: 'grape', name: '포도 젤', swatch: 'linear-gradient(150deg,#f8f3ff,#b79bf0)',
    c1: '#fbf8ff', c2: '#d8caff', c3: '#a184ea', deep: '#6f52b8', glow: '#f6efff',
  },
  {
    id: 'peach', name: '복숭아 젤', swatch: 'linear-gradient(150deg,#fff5ef,#ffb59b)',
    c1: '#fff8f4', c2: '#ffd6c6', c3: '#ffb094', deep: '#d9724f', glow: '#fff2ec',
  },
  {
    id: 'soda', name: '소다 젤', swatch: 'linear-gradient(150deg,#f0f8ff,#94c8f7)',
    c1: '#f8fcff', c2: '#cfe6ff', c3: '#8ec4f6', deep: '#4f88c9', glow: '#eff8ff',
  },
];

const N = 26;
const TAU = Math.PI * 2;

export class Slime {
  constructor({ audio = null, haptic = null, theme = 0, idle = false } = {}) {
    this.type = 'slime';
    this.themes = SLIME_THEMES;
    this.themePanelLabel = '슬라임 색';
    this.audio = audio;
    this.haptic = haptic;
    this.idle = idle;
    this.theme = ((theme % SLIME_THEMES.length) + SLIME_THEMES.length) % SLIME_THEMES.length;
    this.t = 0;
    this.seed = Math.random() * 6.28;
    this.R = 100;
    this.cx = 0;
    this.cy = 0;
    this.w = 0;
    this.h = 0;
    this.pts = [];
    this.pulls = new Map();
    this.drops = [];
    this.bubbles = [];
    this.snaps = 0;
    this.snapFlash = 0;
    this.strandLen = 0;
    this.strandW = 0;
    this.pullAcc = 0;
    this.lastPullSfx = 0;
    this.pressCount = 0;
    this.flow = 0;
  }

  get themeInfo() { return SLIME_THEMES[this.theme]; }

  setTheme(i) {
    this.theme = ((i % SLIME_THEMES.length) + SLIME_THEMES.length) % SLIME_THEMES.length;
    this._seedBubbles();
  }

  /* ── 배치 ───────────────────────────────────────── */
  layout(w, h) {
    const prevR = this.R || 1;
    this.w = w; this.h = h;
    this.cx = w / 2;
    this.cy = h * 0.55;
    this.R = Math.min(w * 0.285, h * 0.205);
    if (!this.pts.length) this._initPoints();
    else {
      const s = this.R / prevR;
      for (const p of this.pts) { p.x *= s; p.y *= s; p.vx = 0; p.vy = 0; }
    }
    this._seedBubbles();
  }

  _initPoints() {
    this.pts = [];
    for (let i = 0; i < N; i++) {
      const ang = (i / N) * TAU - Math.PI / 2;
      const b = this._base(ang);
      this.pts.push({ ang, x: b.x, y: b.y, vx: 0, vy: 0 });
    }
  }

  /** 바닥에 퍼진 슬라임 — 가로로 넓고 아래로 처진 타원 */
  _base(ang) {
    const rx = this.R * 1.06;
    const ry = this.R * 0.80;
    const dip = Math.max(0, Math.sin(ang)) * this.R * 0.10; // 아래쪽이 살짝 퍼짐
    return { x: Math.cos(ang) * rx, y: Math.sin(ang) * ry + dip };
  }

  _seedBubbles() {
    const rnd = mulberry(4242 + this.theme * 131);
    this.bubbles = [];
    for (let i = 0; i < 7; i++) {
      const a = rnd() * TAU;
      const r = Math.sqrt(rnd()) * 0.62;
      this.bubbles.push({
        bx: Math.cos(a) * r, by: Math.sin(a) * r * 0.74,
        r: 0.035 + rnd() * 0.075, ph: rnd() * TAU, sp: 0.25 + rnd() * 0.5,
      });
    }
  }

  resize(w, h) { this.layout(w, h); }

  maxPull() {
    let m = 0;
    for (const p of this.pulls.values()) m = Math.max(m, Math.hypot(p.x - p.sx, p.y - p.sy));
    return m;
  }

  pressedAmount() {
    let m = 0;
    for (const p of this.pulls.values()) m += clamp(Math.hypot(p.x - p.sx, p.y - p.sy) / (this.R * 1.5), 0, 1.2);
    return clamp(m, 0, 1.4);
  }

  /* ── 입력 ───────────────────────────────────────── */
  pointerDown(id, x, y) {
    const lx = x - this.cx, ly = y - this.cy;
    if (Math.hypot(lx, ly * 1.15) > this.R * 1.32) return false;
    this.pulls.set(id, { x: lx, y: ly, sx: lx, sy: ly, held: true, oy: ly, t0: this.t });
    this.pressCount++;
    if (!this.idle) { this.audio?.slimePull(); this.haptic?.('press'); }
    return true;
  }

  pointerMove(id, x, y) {
    const p = this.pulls.get(id);
    if (!p) return false;
    let lx = x - this.cx, ly = y - this.cy;
    const maxR = this.R * 2.4;
    const dl = Math.hypot(lx, ly);
    if (dl > maxR) { lx = (lx / dl) * maxR; ly = (ly / dl) * maxR; }
    p.x = lx; p.y = ly;

    const len = Math.hypot(p.x - p.sx, p.y - p.sy);
    this.pullAcc += Math.hypot(lx - (p.lx ?? lx), ly - (p.ly ?? ly));
    p.lx = lx; p.ly = ly;

    if (this.pullAcc > this.R * 0.20 && this.t - this.lastPullSfx > 0.13) {
      this.pullAcc = 0;
      this.lastPullSfx = this.t;
      if (!this.idle) { this.audio?.slimePull(); this.haptic?.('drag'); }
    }

    if (len > this.R * 1.45) this._snap(p);
    return true;
  }

  pointerUp(id) {
    const p = this.pulls.get(id);
    if (!p) return false;
    p.held = false;
    if (!this.idle) {
      const len = Math.hypot(p.x - p.sx, p.y - p.sy);
      if ((p.x - p.sx) ** 2 + (p.y - p.sy) ** 2 > 4) this.audio?.slimeRelease();
      if (len > this.R * 0.9) this.audio?.slimeSnap();
      this.haptic?.('release');
    }
    this.pulls.delete(id);
    this._recoil();
    return true;
  }

  cancelAll() {
    for (const p of this.pulls.values()) p.held = false;
    this.pulls.clear();
    this._recoil();
  }

  _recoil() {
    for (const p of this.pts) {
      p.vx += rand(-0.6, 0.6) * this.R * 0.02;
      p.vy += rand(-0.6, 0.6) * this.R * 0.02;
    }
  }

  /** 줄기가 끊어진다 — 방울이 튀고 손가락 위치에서 다시 잡힌다 */
  _snap(p) {
    const ax = this.cx + p.x, ay = this.cy + p.y;
    const dx = p.x - p.sx, dy = p.y - p.sy;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const count = 4 + Math.floor(Math.random() * 3);
    for (let i = 0; i < count; i++) {
      const t = 0.25 + Math.random() * 0.75;
      this.drops.push({
        x: this.cx + p.sx + dx * t,
        y: this.cy + p.sy + dy * t,
        vx: ux * rand(10, 70) + rand(-40, 40),
        vy: uy * rand(10, 60) + rand(-70, 10),
        r: this.R * (0.025 + Math.random() * 0.045),
        life: 1,
      });
    }
    this.snaps++;
    this.snapFlash = 1;
    p.sx = p.x; p.sy = p.y; p.lx = p.x; p.ly = p.y;
    this.pullAcc = 0;
    if (!this.idle) { this.audio?.slimeSnap(); this.haptic?.('snap'); }
  }

  reset() {
    this.cancelAll();
    this.drops = [];
    this.snapFlash = 0;
    this.strandLen = 0;
    this.strandW = 0;
    for (const p of this.pts) {
      const b = this._base(p.ang);
      p.x = b.x; p.y = b.y; p.vx = 0; p.vy = 0;
    }
  }

  /* ── 물리 ───────────────────────────────────────── */
  update(dt) {
    dt = Math.min(dt, 0.034);
    this.t += dt;
    const R = this.R;
    const t = this.t;
    if (this.pts.length < 3 || R <= 1) return;

    // 점성 — 낮은 강성 · 높은 감쇠로 천천히 흐른다
    const kp = 150;
    const cp = 12.5;
    const breath = 1 + Math.sin(t * 0.8 + this.seed) * 0.018;

    let pullSum = 0;
    for (const p of this.pulls.values()) pullSum += clamp(Math.hypot(p.x - p.sx, p.y - p.sy) / R, 0, 2.2);
    this.flow += (Math.min(1.6, pullSum) - this.flow) * Math.min(1, dt * 2.4);

    for (const p of this.pts) {
      const b = this._base(p.ang);
      let tx = b.x * breath;
      let ty = b.y * breath + R * 0.045 * this.flow; // 무게에 눌려 처짐

      for (const d of this.pulls.values()) {
        const dx = tx - d.x, dy = ty - d.y;
        const dist = Math.hypot(dx, dy) || 1e-4;
        const infl = R * 1.9;
        if (dist >= infl) continue;
        const f = Math.pow(1 - dist / infl, 2.1);
        // 손가락 쪽 표면이 끌려 올라간다
        const len = Math.hypot(d.x - d.sx, d.y - d.sy);
        const pull = Math.min(0.55, len / (R * 1.6));
        tx += (d.x - tx) * f * pull * 1.1;
        ty += (d.y - ty) * f * pull * 1.1;
        // 눌림 — 손가락 바로 아래는 살짝 들어간다
        const press = Math.max(0, 1 - len / (R * 0.5));
        ty += R * 0.05 * f * press;
      }

      const tl = Math.hypot(tx, ty);
      const cap = R * 1.9;
      if (tl > cap) { tx = (tx / tl) * cap; ty = (ty / tl) * cap; }

      p.vx += ((tx - p.x) * kp - p.vx * cp) * dt;
      p.vy += ((ty - p.y) * kp - p.vy * cp) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    // 이웃 스무딩 — 점성이 높아 뾰족한 각이 남지 않게
    for (let k = 0; k < N; k++) {
      const p = this.pts[k];
      const a = this.pts[(k - 1 + N) % N], b = this.pts[(k + 1) % N];
      p.x += ((a.x + b.x) / 2 - p.x) * 0.075;
      p.y += ((a.y + b.y) / 2 - p.y) * 0.075;
    }

    // 줄기 길이/굵기 — 손가락까지 늘어난 살
    this.strandLen = 0;
    this.strandW = 0;
    for (const d of this.pulls.values()) {
      const att = this._attach(d);
      const len = Math.hypot(d.x - att.x, d.y - att.y);
      if (len > this.strandLen) this.strandLen = len;
      this.strandW = R * 0.22 * clamp(1 - len / (R * 2.2), 0.14, 1);
    }

    if (this.snapFlash > 0) this.snapFlash = Math.max(0, this.snapFlash - dt * 3.4);

    for (const p of this.drops) {
      p.vy += 620 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt * 0.85;
    }
    this.drops = this.drops.filter((p) => p.life > 0);
  }

  /** 손가락 방향에서 가장 가까운 몸통 표면 점 (로컬 좌표) */
  _attach(d) {
    const ang = Math.atan2(d.y, d.x);
    let best = this.pts[0], bd = 9;
    for (const p of this.pts) {
      let da = Math.abs(((p.ang - ang + Math.PI) % TAU + TAU) % TAU - Math.PI);
      if (da < bd) { bd = da; best = p; }
    }
    return { x: best.x, y: best.y };
  }

  maxDisp() {
    let m = 0;
    for (const p of this.pts) {
      const b = this._base(p.ang);
      m = Math.max(m, Math.hypot(p.x - b.x, p.y - b.y));
    }
    return m;
  }

  /* ── 렌더 ───────────────────────────────────────── */
  draw(ctx) {
    const { cx, cy, R } = this;
    const T = this.themeInfo;
    const pts = this.pts.map((p) => ({ x: cx + p.x, y: cy + p.y }));
    const wob = Math.sin(this.t * 0.9 + this.seed) * 0.01;

    softShadow(ctx, cx, cy + R * 0.86, R * (1.02 + this.flow * 0.05), R * 0.24, 0.22);

    // 줄기 (몸통 뒤)
    for (const d of this.pulls.values()) {
      const att = this._attach(d);
      this._drawStrand(ctx, cx + att.x, cy + att.y, cx + d.x, cy + d.y, T, d);
    }

    // 몸통
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(wob);
    ctx.translate(-cx, -cy);

    closedSpline(ctx, pts);
    const g = ctx.createLinearGradient(0, cy - R * 0.92, 0, cy + R * 0.95);
    g.addColorStop(0, T.c1);
    g.addColorStop(0.15, T.c2);
    g.addColorStop(0.55, T.c3);
    g.addColorStop(1, mix(T.c3, T.deep, 0.9));
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = g;
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.save();
    closedSpline(ctx, pts);
    ctx.clip();

    // 위에서 비치는 코어 라이트
    const cg = ctx.createRadialGradient(cx - R * 0.22, cy - R * 0.34, R * 0.04, cx - R * 0.22, cy - R * 0.34, R * 1.05);
    cg.addColorStop(0, 'rgba(255,255,255,0.62)');
    cg.addColorStop(0.45, 'rgba(255,255,255,0.16)');
    cg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = cg;
    ctx.fillRect(cx - R * 1.8, cy - R * 1.8, R * 3.6, R * 3.6);

    // 내부 기포 — 반투명한 몸속에 떠 있는 공기
    for (const b of this.bubbles) {
      const drift = Math.sin(this.t * b.sp + b.ph) * R * 0.02;
      const bx = cx + b.bx * R + drift;
      const by = cy + b.by * R + Math.cos(this.t * b.sp * 0.7 + b.ph) * R * 0.018;
      const br = b.r * R;
      const bg = ctx.createRadialGradient(bx - br * 0.3, by - br * 0.35, br * 0.1, bx, by, br);
      bg.addColorStop(0, 'rgba(255,255,255,0.85)');
      bg.addColorStop(0.65, rgba(T.glow, 0.35));
      bg.addColorStop(1, rgba(T.deep, 0.10));
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.arc(bx - br * 0.32, by - br * 0.34, br * 0.24, 0, TAU);
      ctx.fill();
    }

    // 하단 접지 그늘
    const gs = ctx.createLinearGradient(0, cy + R * 0.2, 0, cy + R * 1.02);
    gs.addColorStop(0, rgba(T.deep, 0));
    gs.addColorStop(1, rgba(T.deep, 0.3));
    ctx.fillStyle = gs;
    ctx.fillRect(cx - R * 1.9, cy + R * 0.2, R * 3.8, R * 0.85);

    // 사선 광택 — 젖은 표면
    ctx.save();
    ctx.globalAlpha = 0.42;
    const sg = ctx.createLinearGradient(cx - R, cy - R, cx + R * 0.4, cy + R * 0.6);
    sg.addColorStop(0, 'rgba(255,255,255,0)');
    sg.addColorStop(0.42, 'rgba(255,255,255,0.7)');
    sg.addColorStop(0.62, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(cx - R * 0.9, cy + R * 0.5);
    ctx.lineTo(cx - R * 0.1, cy - R * 0.9);
    ctx.lineTo(cx + R * 0.34, cy - R * 0.9);
    ctx.lineTo(cx - R * 0.46, cy + R * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();

    // 큰 하이라이트 두 개
    ctx.save();
    ctx.globalAlpha = 0.82;
    const hg = ctx.createRadialGradient(cx - R * 0.36, cy - R * 0.38, 0, cx - R * 0.36, cy - R * 0.38, R * 0.3);
    hg.addColorStop(0, 'rgba(255,255,255,0.92)');
    hg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.ellipse(cx - R * 0.36, cy - R * 0.38, R * 0.3, R * 0.19, -0.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.ellipse(cx - R * 0.46, cy - R * 0.5, R * 0.075, R * 0.045, -0.5, 0, TAU);
    ctx.fill();
    ctx.restore();

    // 림
    ctx.save();
    closedSpline(ctx, pts);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    ctx.restore();

    // 끊어진 방울
    for (const p of this.drops) {
      ctx.save();
      ctx.globalAlpha = clamp(p.life, 0, 1) * 0.92;
      const dg = ctx.createRadialGradient(p.x - p.r * 0.3, p.y - p.r * 0.35, 0, p.x, p.y, p.r);
      dg.addColorStop(0, '#ffffff');
      dg.addColorStop(0.6, T.c2);
      dg.addColorStop(1, T.c3);
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawStrand(ctx, ax, ay, px, py, T, d) {
    const dx = px - ax, dy = py - ay;
    const len = Math.hypot(dx, dy);
    if (len < this.R * 0.16) return;
    const ux = dx / len, uy = dy / len;
    const nx = -uy, ny = ux;
    const w0 = this.strandW || this.R * 0.16;
    const w1 = w0 * 0.62;
    const wm = w0 * 0.7;
    const sag = len * 0.16;
    const mx = ax + dx * 0.5, my = ay + dy * 0.5 + sag;

    // 끊어지기 직전에는 가늘게 조여든다
    const tight = clamp(len / (this.R * 1.45), 0, 1);
    const wTip = w1 * (1 - tight * 0.55);

    ctx.save();
    const g = ctx.createLinearGradient(ax, ay, px, py);
    g.addColorStop(0, mix(T.c3, T.c2, 0.35));
    g.addColorStop(0.55, T.c2);
    g.addColorStop(1, T.c1);
    ctx.fillStyle = g;
    ctx.globalAlpha = 0.96;
    ctx.beginPath();
    ctx.moveTo(ax + nx * w0, ay + ny * w0);
    ctx.quadraticCurveTo(mx + nx * wm, my + ny * wm, px + nx * wTip, py + ny * wTip);
    ctx.quadraticCurveTo(px, py, px - nx * wTip, py - ny * wTip);
    ctx.quadraticCurveTo(mx - nx * wm, my - ny * wm, ax - nx * w0, ay - ny * w0);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    // 젖은 하이라이트 라인
    ctx.strokeStyle = 'rgba(255,255,255,0.62)';
    ctx.lineWidth = Math.max(1, w0 * 0.22);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ax + nx * w0 * 0.45, ay + ny * w0 * 0.45);
    ctx.quadraticCurveTo(mx + nx * wm * 0.4, my + ny * wm * 0.4, px + nx * wTip * 0.3, py + ny * wTip * 0.3);
    ctx.stroke();
    ctx.restore();

    // 손가락 끝에 매달린 방울
    ctx.save();
    const r = Math.max(2.4, wTip * 1.35);
    const dg = ctx.createRadialGradient(px - r * 0.3, py - r * 0.35, 0, px, py, r);
    dg.addColorStop(0, '#ffffff');
    dg.addColorStop(0.55, T.c2);
    dg.addColorStop(1, T.c3);
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    if (this.snapFlash > 0.01) {
      ctx.save();
      ctx.globalAlpha = this.snapFlash * 0.5;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(px, py, this.R * 0.12 * (1.4 - this.snapFlash), 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  }

  debug() {
    return {
      type: 'slime',
      theme: this.themeInfo.id,
      points: this.pts.length,
      dents: this.pulls.size,
      pull: +this.maxPull().toFixed(1),
      strand: this.strandLen > this.R * 0.2,
      strandLen: +this.strandLen.toFixed(1),
      strandW: +this.strandW.toFixed(1),
      snaps: this.snaps,
      drops: this.drops.length,
      maxDisp: +this.maxDisp().toFixed(2),
      presses: this.pressCount,
      R: Math.round(this.R),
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
