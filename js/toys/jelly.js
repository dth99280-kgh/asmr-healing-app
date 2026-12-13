/* jelly.js — 젤리: 슈퍼에그립 소프트바디 · 눌림/지글지글 흔들림/통통 튐 */

import {
  closedSpline, softShadow, rgba, mix, clamp, withAlpha, patternField,
  createLayer, resizeLayer, ellipseGrad, grainTile, grainOver, ART,
} from '../draw.js';
import { emit } from './act.js';

export const JELLY_THEMES = [
  {
    id: 'strawberry', name: '딸기', swatch: 'linear-gradient(150deg,#fff0f5,#ff8fae)',
    t1: '#ffe4ed', t2: '#ffabc2', t3: '#ff85a6', deep: '#d94f78', shine: '#fff4f8', sugar: '#fff',
  },
  {
    id: 'grape', name: '포도', swatch: 'linear-gradient(150deg,#f8f2ff,#a98cf0)',
    t1: '#f1e8ff', t2: '#c8aef8', t3: '#a385ef', deep: '#7350bd', shine: '#fbf6ff', sugar: '#fff',
  },
  {
    id: 'lemon', name: '레몬', swatch: 'linear-gradient(150deg,#fffbea,#ffd66e)',
    t1: '#fffbe4', t2: '#ffe39b', t3: '#ffcf5e', deep: '#cf9a26', shine: '#fffdf5', sugar: '#fff',
  },
  {
    id: 'soda', name: '소다', swatch: 'linear-gradient(150deg,#eefaff,#7fd3ee)',
    t1: '#eafbff', t2: '#b8e8f7', t3: '#74cbe9', deep: '#3c95b5', shine: '#f7feff', sugar: '#fff',
  },
  /* v1.3.6 — 이름 붙은 디자인 */
  {
    id: 'peach', name: '복숭아', swatch: 'linear-gradient(150deg,#fff3ec,#ffae90)',
    t1: '#fff3ec', t2: '#ffd3bd', t3: '#ffae90', deep: '#d97a58', shine: '#fff8f4', sugar: '#fff', gloss: 1.1,
  },
  {
    id: 'milkjelly', name: '우유 젤리', swatch: 'linear-gradient(150deg,#fffdf9,#e6d0b4)',
    t1: '#fffdf9', t2: '#f5e7d3', t3: '#e6d0b4', deep: '#b99a78', shine: '#fffdf8', sugar: '#fff', gloss: 0.95,
  },
  {
    id: 'muscat', name: '샤인머스캣', swatch: 'linear-gradient(150deg,#f6ffe9,#b2e070)',
    t1: '#f6ffe9', t2: '#d8f5ab', t3: '#b2e070', deep: '#82ad46', shine: '#fbfff2', sugar: '#fff', gloss: 1.2,
  },
  /* v1.5.0 2단계 — 젤리 새 디자인 4종 (pat = 젤리 속에 박힌 결) */
  {
    id: 'mint', name: '민트', swatch: 'linear-gradient(150deg,#eefbf5,#8fd9c0)',
    t1: '#eefbf5', t2: '#c6f2e3', t3: '#8fd9c0', deep: '#4f9f88', shine: '#f4fffa', sugar: '#fff', gloss: 1.2,
    pat: 'flecks', patC: '#4a2f22', bg: 'mint',
  },
  {
    id: 'cola', name: '콜라', swatch: 'linear-gradient(150deg,#f7ead9,#6b4326)',
    t1: '#f7ead9', t2: '#c9a077', t3: '#8a5a34', deep: '#4a2c16', shine: '#fff3e2', sugar: '#fff', gloss: 1.35,
    pat: 'bubbles', patC: '#ffffff', bg: 'choco',
  },
  {
    id: 'watermelon', name: '수박', swatch: 'linear-gradient(150deg,#ffeff2,#f2607e 62%,#8ecb74)',
    t1: '#fff0f3', t2: '#ffc4cf', t3: '#f2748f', deep: '#b8385a', shine: '#fff6f8', sugar: '#fff', gloss: 1.25,
    pat: 'seeds', patC: '#3f2a34', bg: 'watermelon',
  },
  {
    id: 'pineapple', name: '파인애플', swatch: 'linear-gradient(150deg,#fffce6,#f2c94c)',
    t1: '#fffce8', t2: '#ffefad', t3: '#f2c94c', deep: '#b8942a', shine: '#fffdf2', sugar: '#fff', gloss: 1.25,
    pat: 'dots', patC: '#ffffff', bg: 'yuzu',
  },
];

const N = 34;
const TAU = Math.PI * 2;

/* 시안별 젤리 재료 — v1.3.7에서 6종에 같은 결을 입힌다 */
const JELLY_STYLE = {
  A: { gloss: 0.95, sss: 0.45, transmit: 0.70, form: 0.60, grain: 0.070, wet: 0.35 },
  B: { gloss: 1.30, sss: 0.85, transmit: 1.00, form: 0.95, grain: 0.050, wet: 0.72 },
  C: { gloss: 1.45, sss: 1.00, transmit: 1.10, form: 1.00, grain: 0.040, wet: 0.88 },
};

export class Jelly {
  constructor({ audio = null, haptic = null, onAction = null, theme = 0, idle = false } = {}) {
    this.type = 'jelly';
    this.themes = JELLY_THEMES;
    this.themePanelLabel = '젤리 맛';
    this.audio = audio;
    this.haptic = haptic;
    this.onAction = onAction;
    this.idle = idle;
    this.theme = ((theme % JELLY_THEMES.length) + JELLY_THEMES.length) % JELLY_THEMES.length;
    this.t = 0;
    this.seed = Math.random() * 6.28;
    this.w = 0;
    this.h = 0;
    this.RX = 100;
    this.RY = 94;
    this.pts = [];
    this.dents = new Map();
    this.pressCount = 0;
    this.jig = 0;
    this.jigV = 0;
    this.hopY = 0;
    this.hopV = 0;
    this.hops = 0;
    this.squash = 0;
    this.sparkle = [];

    /* v1.3.7 — 정적 아트 레이어 캐시 */
    this._artKey = '';
    this.body = null;
    this.shadow = null;
    this.spec = null;
    this.builds = 0;
    this.lastBuildMs = 0;
    this.drawMs = 0;
  }

  get themeInfo() { return JELLY_THEMES[this.theme]; }

  setTheme(i) {
    this.theme = ((i % JELLY_THEMES.length) + JELLY_THEMES.length) % JELLY_THEMES.length;
    this._seedSparkle();
    this._artKey = '';
  }

  /* ── 배치 ───────────────────────────────────────── */
  layout(w, h) {
    const prevR = this.RX || 1;
    this.w = w; this.h = h;
    this.cx = w / 2;
    this.cy = h * 0.52;
    this.RX = Math.min(w * 0.30, h * 0.215);
    this.RY = this.RX * 0.94;
    const s = this.RX / prevR;
    if (!this.pts.length) this._initPoints();
    else {
      for (const p of this.pts) { p.x *= s; p.y *= s; p.vx = 0; p.vy = 0; }
    }
    this._seedSparkle();
    this._artKey = '';
  }

  _initPoints() {
    this.pts = [];
    for (let i = 0; i < N; i++) {
      const ang = (i / N) * TAU - Math.PI / 2;
      const b = this._base(ang);
      this.pts.push({ ang, x: b.x, y: b.y, vx: 0, vy: 0 });
    }
  }

  /** 슈퍼에그립 — 모서리가 둥근 사각 젤리 실루엣 */
  _base(ang) {
    const c = Math.cos(ang), s = Math.sin(ang);
    const p = 0.62;
    return {
      x: Math.sign(c) * Math.pow(Math.abs(c), p) * this.RX,
      y: Math.sign(s) * Math.pow(Math.abs(s), p) * this.RY,
    };
  }

  _seedSparkle() {
    const rnd = mulberry(909 + this.theme * 53);
    this.sparkle = [];
    for (let i = 0; i < 9; i++) {
      const a = rnd() * TAU;
      const r = Math.sqrt(rnd()) * 0.56;
      this.sparkle.push({
        bx: Math.cos(a) * r, by: Math.sin(a) * r * 0.9,
        r: 1.2 + rnd() * 2.2, ph: rnd() * TAU, sp: 0.6 + rnd() * 1.2,
      });
    }
  }

  resize(w, h) { this.layout(w, h); }

  pressedAmount() {
    let m = 0;
    for (const d of this.dents.values()) m += clamp(d.depth, 0, 1.2);
    return clamp(m, 0, 1.5);
  }

  /* ── 입력 ───────────────────────────────────────── */
  _hit(x, y) {
    const nx = (x - this.cx) / this.RX;
    const ny = (y - (this.cy - this.hopY)) / this.RY;
    return Math.abs(nx) < 1.18 && Math.abs(ny) < 1.18;
  }

  pointerDown(id, x, y) {
    if (!this._hit(x, y)) return false;
    this.dents.set(id, {
      x: x - this.cx, y: y - this.cy, depth: 0, v: 0, held: true,
    });
    this.pressCount++;
    if (!this.idle) { this.audio?.jellySquish(); this.haptic?.('jelly'); }
    emit(this, 'press', { x, y, power: 0.7 });
    return true;
  }

  pointerMove(id, x, y) {
    const d = this.dents.get(id);
    if (!d) return false;
    let lx = x - this.cx, ly = y - this.cy;
    const dl = Math.hypot(lx / this.RX, ly / this.RY);
    if (dl > 1.1) { lx = (lx / dl) * 1.1; ly = (ly / dl) * 1.1; }
    d.x = lx; d.y = ly;
    return true;
  }

  pointerUp(id) {
    const d = this.dents.get(id);
    if (!d) return false;
    d.held = false;
    d.kick = 1;
    this.jigV += 2.4;
    if (d.depth > 0.35) {
      this.hopV = Math.max(this.hopV, this.RX * 2.6);
      this.hops++;
    }
    if (!this.idle) { this.audio?.jellyWobble(); this.haptic?.('release'); }
    emit(this, 'wobble', { x: this.cx + d.x, y: this.cy + d.y, power: Math.min(1, Math.abs(this.jigV) * 0.3 + 0.4) });
    return true;
  }

  cancelAll() {
    for (const d of this.dents.values()) d.held = false;
    this.dents.clear();
  }

  reset() {
    this.cancelAll();
    this.jig = 0; this.jigV = 0;
    this.hopY = 0; this.hopV = 0;
    this.squash = 0;
    for (const p of this.pts) {
      const b = this._base(p.ang);
      p.x = b.x; p.y = b.y; p.vx = 0; p.vy = 0;
    }
  }

  /* ── 물리 ───────────────────────────────────────── */
  update(dt) {
    dt = Math.min(dt, 0.034);
    this.t += dt;
    if (this.pts.length < 3 || this.RX <= 1) return;

    // 눌림 스프링
    for (const [id, d] of this.dents) {
      const target = d.held ? 1 : 0;
      const k = d.held ? 700 : 190;
      const c = d.held ? 34 : 6.2;
      d.v += (-(d.depth - target) * k - d.v * c) * dt;
      d.depth += d.v * dt;
      if (d.depth > 1.25) { d.depth = 1.25; if (d.v > 0) d.v *= 0.2; }
      if (d.depth < -0.45) { d.depth = -0.45; if (d.v < 0) d.v *= -0.3; }
      if (!d.held && Math.abs(d.depth) < 0.004 && Math.abs(d.v) < 0.04) this.dents.delete(id);
    }

    const pressed = this.pressedAmount();
    this.squash += (pressed - this.squash) * Math.min(1, dt * 16);

    // 지글지글 — 감쇠 진동
    this.jigV += (-this.jig * 210 - this.jigV * 7.5) * dt;
    this.jig += this.jigV * dt;
    this.jig = clamp(this.jig, -1.4, 1.4);

    // 통통 — 중력
    if (this.hopY > 0 || this.hopV > 0) {
      this.hopV -= 1500 * dt;
      this.hopY += this.hopV * dt;
      if (this.hopY <= 0) {
        this.hopY = 0;
        if (this.hopV < -60) {
          // 착지 반동
          this.hopV = -this.hopV * 0.42;
          this.jigV += 3.2;
          this.squash = Math.min(1.3, this.squash + 0.35);
          if (!this.idle) this.audio?.jellySquish();
        } else {
          this.hopV = 0;
        }
      }
    }

    const kp = 300, cp = 9.5;
    const breath = 1 + Math.sin(this.t * 1.15 + this.seed) * 0.012;
    const sq = Math.min(1.1, this.squash);

    for (const p of this.pts) {
      const b = this._base(p.ang);
      // 눌리면 납작해지고 옆으로 퍼진다
      let tx = b.x * breath * (1 + sq * 0.10);
      let ty = b.y * breath * (1 - sq * 0.17);

      // 지글지글 파동
      if (Math.abs(this.jig) > 0.002) {
        const wave = Math.sin(this.t * 17 - p.ang * 3.1) * this.jig * this.RX * 0.035;
        const nx = tx / (Math.hypot(tx, ty) || 1);
        const ny = ty / (Math.hypot(tx, ty) || 1);
        tx += nx * wave;
        ty += ny * wave * 0.8;
        tx += Math.sin(this.t * 21) * this.jig * this.RX * 0.012;
      }

      for (const d of this.dents.values()) {
        const dx = tx - d.x, dy = ty - d.y;
        const dist = Math.hypot(dx, dy) || 1e-4;
        const infl = this.RX * 1.15;
        if (dist >= infl) continue;
        const f = Math.pow(1 - dist / infl, 1.7);
        const amt = this.RX * 0.42 * f * d.depth;
        const nl = Math.hypot(tx, ty) || 1;
        const inx = tx / nl, iny = ty / nl;
        tx -= inx * amt;
        ty -= iny * amt;
        // 손가락 위치 쪽으로 살짝 끌림
        tx += (d.x - tx) * f * 0.10 * Math.min(1, d.depth);
        ty += (d.y - ty) * f * 0.10 * Math.min(1, d.depth);
      }

      const tl = Math.hypot(tx, ty);
      const cap = this.RX * 1.7;
      if (tl > cap) { tx = (tx / tl) * cap; ty = (ty / tl) * cap; }

      p.vx += ((tx - p.x) * kp - p.vx * cp) * dt;
      p.vy += ((ty - p.y) * kp - p.vy * cp) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    // 이웃 스무딩
    for (let k = 0; k < N; k++) {
      const p = this.pts[k];
      const a = this.pts[(k - 1 + N) % N], b2 = this.pts[(k + 1) % N];
      p.x += ((a.x + b2.x) / 2 - p.x) * 0.06;
      p.y += ((a.y + b2.y) / 2 - p.y) * 0.06;
    }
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
  /* ══════════════════════════════════════════════════
     렌더 — 젤리 몸통 텍스처·스페큘러·접지 그림자는 한 번만 굽고
     매 프레임 drawImage. 눌림·지글지글·설탕 알갱이만 매 프레임.
     ══════════════════════════════════════════════════ */
  draw(ctx) {
    const { cx, RY } = this;
    if (this.RX < 4 || !this.pts.length) return;
    const T = this.themeInfo;
    const t0 = (typeof performance !== 'undefined' ? performance.now() : 0);
    this._ensureArt();
    const built = !!this.justBuilt;
    this.justBuilt = false;

    const pressed = clamp(this.squash, 0, 1.3);
    const lift = this.hopY;
    const cy = this.cy - lift;
    const R = this.RX;
    const pts = this.pts.map((p) => ({ x: cx + p.x, y: cy + p.y }));

    /* 1) 접지 그림자 — 떠오른 만큼 작고 옅게, 눌린 만큼 몸통 가까이 */
    if (this.shadow) {
      const shScale = clamp(1 - lift / (RY * 1.6), 0.55, 1);
      const bodyBottom = cy + RY * (1 - Math.min(1.1, pressed) * 0.17);
      const sw = this.shadow.w * (0.95 + pressed * 0.06) * shScale;
      const sh = this.shadow.h * shScale;
      ctx.save();
      ctx.globalAlpha = clamp(0.35 + 0.65 * shScale, 0, 1);
      ctx.drawImage(this.shadow.canvas, cx - sw / 2, bodyBottom - sh * 0.52, sw, sh);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.sin(this.t * 0.7 + this.seed) * 0.015);
    ctx.translate(-cx, -cy);

    /* 2) 몸통 — 변형된 실루엣으로 클립하고 텍스처를 균일 확대 */
    const bb = this._bbox(pts);
    const sq = clamp((bb.rad / R) * 1.05, 0.94, 1.9);
    const S = this.body ? this.body.w : R * 2.4;
    ctx.save();
    closedSpline(ctx, pts);
    ctx.clip();
    if (this.body) {
      ctx.translate(bb.cx, bb.cy);
      ctx.scale(sq, sq);
      ctx.translate(-cx, -cy);
      ctx.drawImage(this.body.canvas, cx - S / 2, cy - S / 2, S, S);
    }
    // 설탕 알갱이 — 표면 위에서 반짝인다
    for (const sp of this.sparkle) {
      const tw = 0.5 + 0.5 * Math.sin(this.t * sp.sp + sp.ph);
      ctx.save();
      ctx.globalAlpha = 0.35 + tw * 0.5;
      ctx.fillStyle = T.sugar;
      ctx.beginPath();
      ctx.arc(cx + sp.bx * R, cy + sp.by * RY, sp.r, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    /* 3) 스페큘러 — 누르면 조금 흔들린다 */
    if (this.spec) {
      const P = JELLY_STYLE[ART.variant] || JELLY_STYLE.B;
      const k = clamp(this.squash, 0, 1.2);
      const dx = Math.sin(this.t * 0.9 + this.seed) * R * 0.006 - k * R * 0.01;
      const dy = k * R * 0.012;
      const pw = this.spec.w, ph = this.spec.h;
      ctx.save();
      closedSpline(ctx, pts);
      ctx.clip();
      ctx.globalAlpha = clamp(0.88 + P.gloss * 0.1, 0, 1);
      ctx.drawImage(this.spec.canvas, cx - R * 0.34 - pw / 2 + dx, cy - RY * 0.42 - ph / 2 + dy, pw, ph);
      ctx.restore();
    }

    ctx.restore();

    // 윤곽 하이라이트
    ctx.save();
    closedSpline(ctx, pts);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    // 지글지글할 때 톡톡 튀는 반짝임
    if (Math.abs(this.jig) > 0.28) {
      const a = clamp((Math.abs(this.jig) - 0.28) * 2.2, 0, 0.85);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      const sx = cx + R * 0.66, sy = cy - RY * 0.7;
      ctx.beginPath();
      ctx.moveTo(sx - 6, sy); ctx.lineTo(sx + 6, sy);
      ctx.moveTo(sx, sy - 6); ctx.lineTo(sx, sy + 6);
      ctx.stroke();
      ctx.restore();
    }

    if (t0 && !built) {
      const dt = performance.now() - t0;
      this.drawMs = this.drawMs ? this.drawMs * 0.9 + dt * 0.1 : dt;
    }
  }

  _bbox(pts) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    let rad = 1;
    for (const p of pts) rad = Math.max(rad, Math.hypot(p.x - cx, p.y - cy));
    return { w: maxX - minX, h: maxY - minY, minX, maxX, minY, maxY, cx, cy, rad };
  }

  /* ── 정적 아트 레이어 ─────────────────────────────── */
  _ensureArt() {
    const R = this.RX;
    if (R < 4 || !this.w) return;
    const key = `${ART.variant}|${this.theme}|${Math.round(R)}|${Math.round(this.RY)}`;
    if (key === this._artKey && this.body) return;
    this._artKey = key;
    const t0 = (typeof performance !== 'undefined' ? performance.now() : 0);
    const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
    const ss = clamp(dpr, 2, 3) * 1.15;

    const sw = R * 3.6, sh = R * 1.7;
    this.shadow = this.shadow || createLayer();
    this._paintShadow(resizeLayer(this.shadow, sw, sh, ss), sw, sh);

    const S = R * 2.4;
    this.body = this.body || createLayer();
    this._paintBody(resizeLayer(this.body, S, S, ss), S, ss);

    const pS = R * 1.2;
    this.spec = this.spec || createLayer();
    this._paintSpec(resizeLayer(this.spec, pS, pS, ss), pS);

    if (t0) {
      this.lastBuildMs = performance.now() - t0;
      this.builds += 1;
    }
    this.justBuilt = true;
  }

  _paintShadow(ctx, w, h) {
    const R = this.RX;
    const T = this.themeInfo;
    const cx = w / 2, cy = h / 2;
    const dark = mix(T.deep, '#7d5a86', 0.40);
    ellipseGrad(ctx, cx, cy, R * 1.28, R * 0.34, [
      [0, withAlpha(dark, 0.16)],
      [0.44, withAlpha(dark, 0.10)],
      [0.78, withAlpha(dark, 0.03)],
      [1, withAlpha(dark, 0)],
    ]);
    ellipseGrad(ctx, cx, cy + R * 0.02, R * 0.92, R * 0.20, [
      [0, withAlpha(dark, 0.24)],
      [0.55, withAlpha(dark, 0.13)],
      [1, withAlpha(dark, 0)],
    ]);
    ellipseGrad(ctx, cx, cy + R * 0.18, R * 1.10, R * 0.22, [
      [0, 'rgba(255,226,208,0.18)'],
      [0.6, 'rgba(255,226,208,0.06)'],
      [1, 'rgba(255,226,208,0)'],
    ]);
  }

  _paintBody(ctx, S, ss) {
    const R = this.RX;
    const RY = this.RY;
    const c = S / 2;
    const T = this.themeInfo;
    const V = ART.variant;
    const P = JELLY_STYLE[V] || JELLY_STYLE.B;
    const gloss = (T.gloss ?? 1) * P.gloss;
    const deepShade = mix(T.deep, '#6d4a72', 0.22);

    ctx.save();
    ctx.beginPath();
    ctx.arc(c, c, R * 1.16, 0, TAU);
    ctx.clip();

    /* ① 젤리 몸통 — 위는 맑고 아래는 진하게 */
    const g = ctx.createLinearGradient(0, c - RY * 1.02, 0, c + RY * 1.02);
    g.addColorStop(0, T.t1);
    g.addColorStop(0.18, T.t2);
    g.addColorStop(0.58, T.t3);
    g.addColorStop(0.9, mix(T.t3, T.deep, 0.62));
    g.addColorStop(1, mix(T.t3, T.deep, 0.92));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);

    /* ② 위쪽 코어 라이트 */
    const cg = ctx.createRadialGradient(c - R * 0.24, c - RY * 0.34, RY * 0.04, c - R * 0.24, c - RY * 0.34, RY * 1.1);
    cg.addColorStop(0, 'rgba(255,255,255,0.58)');
    cg.addColorStop(0.45, 'rgba(255,255,255,0.15)');
    cg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = cg;
    ctx.fillRect(0, 0, S, S);

    /* ③ 아래로 통과한 빛 — 반투명 젤리의 밝은 바닥 */
    if (T.pat) {
      patternField(ctx, S, S, {
        kind: T.pat, color: T.patC || '#ffffff', seed: 2100 + this.theme * 5,
        alpha: 0.28, density: 0.85,
      });
    }
    const bg = ctx.createRadialGradient(c + R * 0.06, c + RY * 0.52, RY * 0.02, c + R * 0.06, c + RY * 0.52, RY * 0.62);
    bg.addColorStop(0, withAlpha(T.shine, 0.55 * P.transmit));
    bg.addColorStop(0.6, withAlpha(T.shine, 0.16 * P.transmit));
    bg.addColorStop(1, withAlpha(T.shine, 0));
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, S, S);

    /* ④ 표면 산란 — 탱글한 가장자리가 빛을 머금는다 */
    const sssCol = mix(T.t1, '#ffffff', 0.45);
    const sss = ctx.createRadialGradient(c, c, R * 0.58, c, c, R * 1.12);
    sss.addColorStop(0, withAlpha(sssCol, 0));
    sss.addColorStop(0.68, withAlpha(sssCol, 0.08 * P.sss));
    sss.addColorStop(0.92, withAlpha(sssCol, 0.22 * P.sss));
    sss.addColorStop(1, withAlpha(sssCol, 0.30 * P.sss));
    ctx.fillStyle = sss;
    ctx.fillRect(0, 0, S, S);

    /* ⑤ 안쪽 테두리(두께감) — 젤리 특유의 이중 윤곽 */
    ctx.save();
    ctx.strokeStyle = withAlpha(T.deep, 0.10);
    ctx.lineWidth = Math.max(5, R * 0.12);
    ctx.beginPath();
    ctx.ellipse(c, c, R * 0.90, RY * 0.90, 0, 0, TAU);
    ctx.stroke();
    ctx.restore();
    const rim = ctx.createLinearGradient(0, c - RY, 0, c + RY);
    rim.addColorStop(0, 'rgba(255,255,255,0.42)');
    rim.addColorStop(0.5, 'rgba(255,255,255,0.06)');
    rim.addColorStop(0.86, 'rgba(255,255,255,0)');
    rim.addColorStop(1, 'rgba(255,242,226,0.22)');
    ctx.strokeStyle = rim;
    ctx.lineWidth = Math.max(1.4, R * 0.035);
    ctx.beginPath();
    ctx.ellipse(c, c, R * 0.93, RY * 0.93, 0, 0, TAU);
    ctx.stroke();

    /* ⑥ 하단 접지 그늘 */
    const gs = ctx.createLinearGradient(0, c + RY * 0.3, 0, c + RY * 1.02);
    gs.addColorStop(0, withAlpha(deepShade, 0));
    gs.addColorStop(1, withAlpha(deepShade, 0.26 * P.form));
    ctx.fillStyle = gs;
    ctx.fillRect(0, c + RY * 0.3, S, RY * 0.75);

    /* ⑦ 젖은 사선 광택 */
    ctx.save();
    ctx.globalAlpha = clamp(0.26 * gloss * P.wet, 0, 1);
    const sg = ctx.createLinearGradient(c - R, c - RY, c + R * 0.5, c + RY * 0.8);
    sg.addColorStop(0, 'rgba(255,255,255,0)');
    sg.addColorStop(0.44, 'rgba(255,255,255,0.70)');
    sg.addColorStop(0.64, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(c - R * 0.86, c + RY * 0.56);
    ctx.lineTo(c - R * 0.12, c - RY * 0.92);
    ctx.lineTo(c + R * 0.26, c - RY * 0.92);
    ctx.lineTo(c - R * 0.44, c + RY * 0.56);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    /* ⑧ 미세 그레인 */
    const tile = grainTile({ size: 160, cell: clamp(Math.round(ss * 1.3), 2, 8), seed: 131 + this.theme * 11 });
    grainOver(ctx, tile, P.grain, 'overlay');

    ctx.restore();
  }

  _paintSpec(ctx, s) {
    const R = this.RX;
    const c = s / 2;
    const T = this.themeInfo;
    const V = ART.variant;
    const P = JELLY_STYLE[V] || JELLY_STYLE.B;
    const gloss = clamp((T.gloss ?? 1) * P.gloss, 0.6, 1.9);

    ctx.save();
    ctx.translate(c, c);
    ctx.rotate(-0.5);
    // 큰 광택
    ellipseGrad(ctx, 0, 0, R * 0.32, R * 0.20, [
      [0, `rgba(255,255,255,${clamp(0.92 * gloss, 0, 1)})`],
      [0.56, `rgba(255,255,255,${clamp(0.30 * gloss, 0, 1)})`],
      [1, 'rgba(255,255,255,0)'],
    ]);
    // 작고 단단한 광점
    ellipseGrad(ctx, -R * 0.12, -R * 0.10, R * 0.075, R * 0.05, [
      [0, 'rgba(255,255,255,0.95)'],
      [0.6, 'rgba(255,255,255,0.3)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    // 좁은 창 반사
    ellipseGrad(ctx, R * 0.10, R * 0.09, R * 0.10, R * 0.032, [
      [0, `rgba(255,255,255,${clamp(0.55 * gloss, 0, 1)})`],
      [1, 'rgba(255,255,255,0)'],
    ]);
    ctx.restore();
  }

  /* 렌더 계측 (진단용) */
  artPerf() {
    return {
      variant: ART.get(),
      theme: this.themeInfo.id,
      canvas: [Math.round(this.w), Math.round(this.h)],
      R: Math.round(this.RX),
      builds: this.builds,
      lastBuildMs: Math.round(this.lastBuildMs * 100) / 100,
      drawMs: Math.round(this.drawMs * 100) / 100,
      layerPx: this.body ? [this.body.canvas.width, this.body.canvas.height] : null,
      gloss: +(((this.themeInfo.gloss ?? 1) * (JELLY_STYLE[ART.variant] || JELLY_STYLE.B).gloss)).toFixed(2),
    };
  }

  debug() {
    return {
      type: 'jelly',
      theme: this.themeInfo.id,
      points: this.pts.length,
      dents: this.dents.size,
      pressed: +this.pressedAmount().toFixed(3),
      squash: +this.squash.toFixed(3),
      jiggle: +Math.abs(this.jig).toFixed(3),
      maxDisp: +this.maxDisp().toFixed(2),
      hopY: +this.hopY.toFixed(1),
      hops: this.hops,
      presses: this.pressCount,
      RX: Math.round(this.RX),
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
