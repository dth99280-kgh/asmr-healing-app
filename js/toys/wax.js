/* wax.js — 왁뿌볼: 균열 전파 → 파열 → 자동 리셋 */

import {
  softShadow, rgba, clamp, rand, mix,
  createLayer, resizeLayer, ellipseGrad, grainTile, grainOver, ART, mulberry, withAlpha,
} from '../draw.js';
import { emit } from './act.js';

export const WAX_THEMES = [
  {
    id: 'grapefruit', name: '자몽 글리터', swatch: 'linear-gradient(150deg,#fff2ec,#ff9f8d)',
    shell: ['#ffdccf', '#ffb7a2', '#e88d76'], deep: '#cf7360',
    glitter: ['#fff8dd', '#ffd9a0', '#ffffff', '#ffe9c4'],
    core: ['#ffffff', '#ffd9c6', '#ff9d84'], spark: '#ffe6a8',
    fill: { id: 'cream', name: '자몽 크림', c1: '#fffdf6', c2: '#ffe9cf', c3: '#f8c9a4', speck: '#ffb98a' },
  },
  {
    id: 'aurora', name: '오로라', swatch: 'linear-gradient(150deg,#f4fffd,#8fded4)',
    shell: ['#e9fcf6', '#c3efe7', '#7fd0c6'], deep: '#4fb3ab',
    glitter: ['#ffffff', '#c9fff2', '#b9c8ff', '#e8fffb'],
    core: ['#ffffff', '#c8fff5', '#6fdccf'], spark: '#b9ffe9',
    fill: { id: 'greentea', name: '그린티 크림', c1: '#fbfff6', c2: '#e2f6cf', c3: '#b7e29a', speck: '#7fae62' },
  },
  {
    id: 'cherry', name: '체리 소다', swatch: 'linear-gradient(150deg,#fff3f8,#ff9fb9)',
    shell: ['#ffe9f1', '#ffc2d6', '#f27fa6'], deep: '#d95f8b',
    glitter: ['#ffffff', '#ffd9e6', '#ffe9b0', '#fff'],
    core: ['#fff9fc', '#ffc6da', '#ff7fa6'], spark: '#ffe0ec',
    fill: { id: 'jam', name: '체리 잼', c1: '#fff4f8', c2: '#ff9fbf', c3: '#d9305f', speck: '#8f1030' },
  },
  {
    id: 'starlight', name: '별빛', swatch: 'linear-gradient(150deg,#f6f2ff,#9d8bf0)',
    shell: ['#efe9ff', '#c9bcff', '#8e7cf0'], deep: '#6f5cd6',
    glitter: ['#fff5c2', '#ffffff', '#dcd4ff', '#ffe9a8'],
    core: ['#fffdf2', '#d8ccff', '#9d8cf5'], spark: '#fff0b8',
    fill: { id: 'cream', name: '바닐라 크림', c1: '#fffef8', c2: '#fff3dc', c3: '#f3dcc0', speck: '#d9b98f' },
  },
  /* v1.3.6 — 이름 붙은 디자인 */
  {
    id: 'greenapple', name: '청사과', swatch: 'linear-gradient(150deg,#f2ffe6,#88cc6a)',
    shell: ['#eefbe0', '#c9efb4', '#88cc6a'], deep: '#5aa544',
    glitter: ['#fffef0', '#d8f7c4', '#ffffff', '#f0ffdd'],
    core: ['#ffffff', '#d6f5c2', '#8ad46a'], spark: '#f2ffcc', gloss: 1.1,
    fill: { id: 'greentea', name: '청사과 그린티', c1: '#fbfff2', c2: '#e4f8c8', c3: '#b3df84', speck: '#79a94a' },
  },
  {
    id: 'rainbow', name: '레인보우', swatch: 'linear-gradient(120deg,#ffd6e6,#ffeaa8 35%,#cfe6ff 68%,#d6f7ea)',
    shell: ['#ffeaf3', '#e2ecff', '#bfe6dc'], deep: '#8bb6d6',
    glitter: ['#ffd9e6', '#fff2b8', '#cfe6ff', '#d6f7ea'],
    core: ['#fff6fb', '#ddf0ff', '#b7e8dc'], spark: '#ffe9a8', gloss: 1.3,
    fill: { id: 'jam', name: '무지개 잼', c1: '#fff8fd', c2: '#ffc9dd', c3: '#e07fb2', speck: '#9c3f73' },
  },
  {
    id: 'choco', name: '두쫀쿠 초코', swatch: 'linear-gradient(150deg,#f6e3d0,#a9784f)',
    shell: ['#f6e3d0', '#e2bd99', '#a9784f'], deep: '#7d5433',
    glitter: ['#fff4dd', '#f0d2a8', '#ffe9c4', '#ffffff'],
    core: ['#fff6e8', '#e8c9a6', '#a97a52'], spark: '#ffdca8', gloss: 0.85,
    fill: { id: 'cream', name: '초코 크림', c1: '#fff8ee', c2: '#e8c9a6', c3: '#a9784f', speck: '#6d4526' },
  },
];

const TAU = Math.PI * 2;

/* 준비 대기(v1.3.4) — 파열 0.58초 + 재조형 0.37초 ≈ 새 볼까지 0.95초
   (v1.3.3은 1.75 + 0.6 = 2.35초). 파편은 새 볼이 올라온 뒤에도 잠깐 남아 흩어진다. */
const SHATTER_T = 0.58;
const REFORM_T = 0.37;
const COAT_T = 0.34;          // v1.3.7 — 재조형 시 코팅이 가장자리부터 덮이는 시간
const SHARD_FADE_AT = 0.34;   // 파편이 흩날린 뒤 사라지기 시작하는 시점(초)

/* 시안별 유리 껍질 재료 파라미터 — 겉면 연출 강도만 바꾼다 */
const WAX_STYLE = {
  A: { topLight: 0.00, form: 0.55, glass: 0.35, band: false, env: 0.30, bounce: 0.55, gloss: 0.80, stripe: 0.00, grain: 0.000 },
  B: { topLight: 0.14, form: 1.00, glass: 1.00, band: true, env: 0.70, bounce: 0.85, gloss: 1.18, stripe: 1.00, grain: 0.045 },
  C: { topLight: 0.20, form: 1.05, glass: 1.15, band: true, env: 0.78, bounce: 0.95, gloss: 1.30, stripe: 1.15, grain: 0.035 },
};

export class Wax {
  constructor({ audio = null, haptic = null, onAction = null, theme = 0 } = {}) {
    this.type = 'wax';
    this.themes = WAX_THEMES;
    this.themePanelLabel = '왁스 색';
    this.audio = audio;
    this.haptic = haptic;
    this.onAction = onAction;
    this.theme = theme % WAX_THEMES.length;
    this.t = 0;
    this.R = 100;
    this.cx = 0;
    this.cy = 0;
    this.w = 0;
    this.h = 0;
    this.phase = 'shell';
    this.damage = 0;
    this.cracks = [];
    this.shards = [];
    this.parts = [];
    this.rings = [];
    this.taps = 0;
    this.appear = 1;
    this.reformT = 0;
    this.shatterT = 0;
    this.scrapeAcc = 0;
    this.lastScrape = 0;
    this.glitter = [];
    this.shake = 0;
    this.impacts = [];
    this.coreSeed = Math.random() * 10;

    /* v1.3.7 — 껍질 속 내용물 · 재조형 코팅 트랜지션 */
    this.coat = 1;            // 0(가장자리만) → 1(전부 덮임)
    this.coatActive = false;
    this.coatLayer = null;
    this.insideVisible = false;

    /* 유리 껍질 정적 레이어 캐시 */
    this._artKey = '';
    this.shellLayer = null;
    this.builds = 0;
    this.lastBuildMs = 0;
    this.drawMs = 0;
  }

  get themeInfo() { return WAX_THEMES[this.theme % WAX_THEMES.length]; }

  setTheme(i) {
    this.theme = ((i % WAX_THEMES.length) + WAX_THEMES.length) % WAX_THEMES.length;
    this._artKey = '';
    this.reset(true);
  }

  layout(w, h) {
    this.w = w; this.h = h;
    this.cx = w / 2;
    this.cy = h * 0.48;
    this.R = Math.min(w * 0.355, h * 0.278);
    this._seedGlitter();
    this._artKey = '';
  }
  resize(w, h) { this.layout(w, h); }

  _seedGlitter() {
    const n = 40;
    this.glitter = [];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const r = Math.sqrt(Math.random()) * 0.82;
      this.glitter.push({
        a, r,
        size: 1 + Math.random() * 2.8,
        c: this.themeInfo.glitter[Math.floor(Math.random() * this.themeInfo.glitter.length)],
        tw: Math.random() * TAU,
        sp: 0.06 + Math.random() * 0.16,
      });
    }
  }

  reset(instant = false) {
    this._resetSfx = false;
    this.prepMs = -1;
    this.phase = 'shell';
    this.damage = 0;
    this.cracks = [];
    this.shards = [];
    this.parts = [];
    this.rings = [];
    this.impacts = [];
    this.taps = 0;
    this.appear = instant ? 1 : 0;
    this.reformT = 0;
    this.shatterT = 0;
    this.shake = 0;
    this.coreSeed = Math.random() * 10;
    this.coat = 1;
    this.coatActive = false;
    this.insideVisible = false;
    this._seedGlitter();
  }

  /* ── 입력 ───────────────────────────────────────── */
  pointerDown(id, x, y) {
    // 대기 중 탭 — 기다리지 않고 새 볼을 바로 올린다(연출은 이어서 흩어진다)
    if (this.phase === 'shatter' || this.phase === 'reform') return this.skipWait();
    if (this.phase !== 'shell') return false;
    const lx = x - this.cx, ly = y - this.cy;
    const d = Math.hypot(lx, ly);
    if (d > this.R * 1.02) return false;

    this.taps++;
    this.addCrack(lx, ly);
    const power = 0.55 + this.damage * 0.7;
    this.audio?.waxCrack(power);
    this.haptic?.(this.damage > 0.6 ? 'crackHard' : 'crack');
    this.shake = Math.min(1, this.shake + 0.25);
    this._burst(lx, ly, 5 + Math.floor(this.damage * 8));
    emit(this, 'crack', { x, y, power: 0.5 + this.damage * 0.5 });

    if (this.damage >= 1) this.shatter();
    return true;
  }

  pointerMove(id, x, y) {
    if (this.phase !== 'shell') return false;
    const lx = x - this.cx, ly = y - this.cy;
    const d = Math.hypot(lx, ly);
    if (d > this.R * 1.02) return false;
    this.scrapeAcc += 1;
    if (this.scrapeAcc > 3 && this.t - this.lastScrape > 0.075) {
      this.scrapeAcc = 0;
      this.lastScrape = this.t;
      this.addCrack(lx, ly, 0.55);
      this.audio?.waxScrape();
      this.damage = Math.min(1, this.damage + 0.03);
      this._burst(lx, ly, 2);
      emit(this, 'rub', { x, y, power: 0.4 });
      if (this.damage >= 1) this.shatter();
    }
    return true;
  }

  pointerUp() { return true; }

  addCrack(x, y, scale = 1) {
    const R = this.R;
    const branches = Math.random() < 0.4 ? 3 : 2;
    for (let b = 0; b < branches; b++) {
      const pts = [{ x, y }];
      let ang = Math.atan2(y, x) + (Math.random() - 0.5) * 0.6 + (b - 1) * 0.42;
      let px = x, py = y;
      const steps = 4 + Math.floor(Math.random() * 4);
      for (let i = 0; i < steps; i++) {
        ang += (Math.random() - 0.5) * 0.6;
        const step = R * (0.07 + Math.random() * 0.075) * scale;
        const nx = px + Math.cos(ang) * step;
        const ny = py + Math.sin(ang) * step;
        if (Math.hypot(nx, ny) > R * 0.97) break;
        px = nx; py = ny;
        pts.push({ x: px, y: py });
        // 잔가지
        if (Math.random() < 0.4 && pts.length > 2) {
          const ba = ang + (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.6);
          const bl = R * (0.05 + Math.random() * 0.07);
          const bx = px + Math.cos(ba) * bl, by = py + Math.sin(ba) * bl;
          if (Math.hypot(bx, by) < R * 0.96) {
            this.cracks.push({ pts: [{ x: px, y: py }, { x: bx, y: by }], born: this.t, w: 1.0, fresh: 1 });
          }
        }
      }
      this.cracks.push({ pts, born: this.t, w: 1.5 + Math.random() * 0.9, fresh: 1 });
    }
    this.damage = Math.min(1, this.damage + 0.088 * scale * (1 + this.damage * 0.7));
    this.impacts.push({ x, y, r: 2 + Math.random() * 2.2, born: this.t });
    if (this.impacts.length > 14) this.impacts.shift();
    if (this.cracks.length > 120) this.cracks.splice(0, this.cracks.length - 120);
  }

  _burst(x, y, n) {
    const T = this.themeInfo;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const sp = rand(30, 160);
      this.parts.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
        r: rand(1, 2.6), life: 1, decay: rand(0.9, 2.1),
        c: T.glitter[Math.floor(Math.random() * T.glitter.length)],
      });
    }
  }

  shatter() {
    if (this.phase !== 'shell') return;
    this.phase = 'shatter';
    this.shatterT = SHATTER_T;
    this._resetSfx = false;
    this._shatterAt = this.t;
    const R = this.R;
    const T = this.themeInfo;
    const n = 20;
    const angles = [];
    for (let i = 0; i < n; i++) angles.push(Math.random() * TAU);
    angles.sort((a, b) => a - b);

    this.shards = angles.map((a, i) => {
      const a2 = i === n - 1 ? angles[0] + TAU : angles[i + 1];
      const inner = R * (0.12 + Math.random() * 0.3);
      const outer = R * (0.9 + Math.random() * 0.12);
      const mid = (a + a2) / 2;
      const poly = [
        { x: Math.cos(mid) * inner, y: Math.sin(mid) * inner },
        { x: Math.cos(a) * outer * 0.97, y: Math.sin(a) * outer * 0.97 },
        { x: Math.cos(mid + (a2 - a) * 0.12) * outer, y: Math.sin(mid + (a2 - a) * 0.12) * outer },
        { x: Math.cos(a2) * outer * 0.97, y: Math.sin(a2) * outer * 0.97 },
      ];
      const cx = poly.reduce((s, p) => s + p.x, 0) / poly.length;
      const cy = poly.reduce((s, p) => s + p.y, 0) / poly.length;
      const rel = poly.map((p) => ({ x: p.x - cx, y: p.y - cy }));
      const sp = rand(120, 340) * (R / 150);
      return {
        x: cx, y: cy,
        vx: Math.cos(mid) * sp + rand(-50, 50),
        vy: Math.sin(mid) * sp - rand(60, 210),
        rot: 0, vr: rand(-9, 9), age: 0,
        poly: rel, life: 1,
        seed: rand(0, TAU),
        plate: true,
        tint: mix(T.shell[1], T.shell[2], Math.random()),
        edge: T.shell[0],
      };
    });

    // 파편 + 반짝임 폭발
    for (let i = 0; i < 46; i++) {
      const a = Math.random() * TAU;
      const sp = rand(60, 420);
      this.parts.push({
        x: Math.cos(a) * R * 0.6, y: Math.sin(a) * R * 0.6,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80,
        r: rand(1.2, 3.4), life: 1, decay: rand(0.7, 1.6),
        c: T.glitter[Math.floor(Math.random() * T.glitter.length)],
      });
    }
    this.rings.push({ r: R * 0.4, life: 1, max: R * 2.1 });

    this.audio?.waxShatter();
    this.haptic?.('shatter');
    emit(this, 'burst', { x: this.cx, y: this.cy, power: 1 });
    this.shake = 1;
  }

  /* ── 업데이트 ───────────────────────────────────── */
  update(dt) {
    dt = Math.min(dt, 0.034);
    this.t += dt;
    this.shake = Math.max(0, this.shake - dt * 3.4);

    if (this.phase === 'shell') {
      this.appear = Math.min(1, this.appear + dt * 4.2);
      for (const c of this.cracks) if (c.fresh) c.fresh = Math.max(0, c.fresh - dt * 4);
    } else if (this.phase === 'shatter') {
      this.shatterT -= dt;
      this.coreGlow = clamp(1 - this.shatterT / SHATTER_T, 0, 1);
      this.insideVisible = true;
      if (this.shatterT <= 0) this._enterReform();
    } else if (this.phase === 'reform') {
      this.reformT -= dt;
      this.appear = Math.min(1, this.appear + dt * 4.6);
      // 코팅이 가장자리에서 중심으로 덮인다 (0.34초)
      this.coat = clamp(1 - Math.max(0, this.reformT) / REFORM_T, 0, 1);
      this.coatActive = this.coat < 0.999;
      if (this.reformT <= 0) {
        this.phase = 'shell';
        this.appear = 1;
        this.coat = 1;
        this.coatActive = false;
        this.insideVisible = false;
        this.taps = 0;
        this.prepMs = Math.round((this.t - this._shatterAt) * 1000);
      }
    }

    // 파편·반짝임은 새 볼이 올라온 뒤에도 조금 더 흩어진다
    this._updateDebris(dt);

    // 표면 글리터 트윙클
    for (const g of this.glitter) g.a += g.sp * dt * 0.06;
  }

  /* 파편 · 반짝임 · 충격 링 물리 (파열·재조형·건너뛰기 공통) */
  _updateDebris(dt) {
    const g = 980;
    for (const s of this.shards) {
      s.age = (s.age || 0) + dt;
      s.vy += g * dt;
      s.vx *= 1 - 0.9 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.rot += s.vr * dt;
      if (s.x > this.R * 2 || s.y > this.R * 2.4) s.vx *= 0.9;
      if (s.age > SHARD_FADE_AT) s.life = Math.max(0, s.life - dt * 1.5);
    }
    this.shards = this.shards.filter((s) => s.life > 0);

    for (const p of this.parts) {
      p.vy += 520 * dt;
      p.vx *= 1 - 1.4 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= p.decay * dt;
    }
    this.parts = this.parts.filter((p) => p.life > 0);

    for (const r of this.rings) {
      r.r += (r.max - r.r) * 6 * dt;
      r.life -= dt * 1.5;
    }
    this.rings = this.rings.filter((r) => r.life > 0);
  }

  /* 파열 → 재조형: 껍질·균열은 새로, 파편은 남겨 흩날리게 */
  _enterReform() {
    this.phase = 'reform';
    this.reformT = REFORM_T;
    this.appear = 0;
    this.coat = 0;
    this.coatActive = true;
    this.insideVisible = true;
    this.cracks = [];
    this.damage = 0;
    this.impacts = [];
    this.taps = 0;
    this.coreSeed = Math.random() * 10;
    this._seedGlitter();
    this.audio?.waxReset();
    this._resetSfx = true;
  }

  /* 대기 중 탭 — 새 볼을 즉시 올리고 파편은 남은 만큼만 흩어지게 */
  skipWait() {
    if (this.phase !== 'shatter' && this.phase !== 'reform') return false;
    const played = this._resetSfx;
    this.phase = 'shell';
    this.shatterT = 0;
    this.reformT = 0;
    this.coat = 1;
    this.coatActive = false;
    this.insideVisible = false;
    this.appear = Math.max(this.appear, 0.45);
    this.cracks = [];
    this.damage = 0;
    this.impacts = [];
    this.taps = 0;
    this.coreSeed = Math.random() * 10;
    this._seedGlitter();
    this.prepMs = Math.round((this.t - (this._shatterAt || this.t)) * 1000);
    if (!played) { this.audio?.waxReset(); this.haptic?.('soft'); }
    this._resetSfx = false;
    return true;
  }

  /* ── 렌더 ───────────────────────────────────────── */
  draw(ctx) {
    const { cx, cy, R } = this;
    const T = this.themeInfo;
    const t0 = (typeof performance !== 'undefined' ? performance.now() : 0);
    const sx = this.shake > 0 ? rand(-1, 1) * this.shake * 5 : 0;
    const sy = this.shake > 0 ? rand(-1, 1) * this.shake * 5 : 0;

    ctx.save();
    ctx.translate(cx + sx, cy + sy);

    const hasDebris = this.shards.length > 0 || this.parts.length > 0 || this.rings.length > 0;
    // 재조형 중에는 파편을 새 볼 뒤에 깔아, 새 볼이 파편 사이로 올라오게
    if (hasDebris && this.phase !== 'shatter') this._drawDebris(ctx, T, R);

    if (this.phase === 'shell' || this.phase === 'reform') {
      softShadow(ctx, 0, R * 0.98, R * 0.86, R * 0.24, 0.26);
      this._drawShell(ctx, T, R);
    }

    if (this.phase === 'shatter' || this.phase === 'reform' || (this.phase === 'shell' && this.damage > 0.75)) {
      this._drawInside(ctx, T, R);
    }

    if (hasDebris && this.phase === 'shatter') this._drawDebris(ctx, T, R);

    ctx.restore();

    const builtNow = !!this.justBuilt;   // 이 프레임에서 껍질 레이어를 새로 구웠다면 평균에서 뺀다
    this.justBuilt = false;
    if (t0 && !builtNow) {
      const dt = performance.now() - t0;
      this.drawMs = this.drawMs ? this.drawMs * 0.9 + dt * 0.1 : dt;
    }
  }

  _drawDebris(ctx, T, R) {
    for (const r of this.rings) {
      ctx.save();
      ctx.strokeStyle = `rgba(255,255,255,${0.55 * Math.max(0, r.life)})`;
      ctx.lineWidth = 2.5 * Math.max(0, r.life) + 0.5;
      ctx.beginPath();
      ctx.arc(0, 0, r.r, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    for (const s of this.shards) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.globalAlpha = Math.max(0, s.life);
      /* v1.3.7 — 얇은 유리판: 회전하며 앞뒤로 뒤집히고, 면이 비스듬해지면
         세로로 납작해져 판 두께가 보인다 */
      const face = Math.cos(s.rot);
      const flip = face >= 0 ? 1 : -1;
      ctx.rotate(s.rot * 0.55 + (s.seed || 0));
      ctx.scale(flip, 0.30 + 0.70 * Math.abs(face));

      const g = ctx.createLinearGradient(-R * 0.3, -R * 0.3, R * 0.3, R * 0.3);
      g.addColorStop(0, 'rgba(255,255,255,0.96)');
      g.addColorStop(0.42, s.tint);
      g.addColorStop(0.82, T.shell[1]);
      g.addColorStop(1, T.shell[2]);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(s.poly[0].x, s.poly[0].y);
      for (let i = 1; i < s.poly.length; i++) ctx.lineTo(s.poly[i].x, s.poly[i].y);
      ctx.closePath();
      ctx.fill();

      // 유리면을 가로지르는 반사 한 줄
      ctx.save();
      ctx.clip();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      const w2 = R * 0.05;
      ctx.beginPath();
      ctx.moveTo(-R * 0.34, R * 0.10);
      ctx.lineTo(-R * 0.02, -R * 0.30);
      ctx.lineTo(w2 - R * 0.02, -R * 0.30);
      ctx.lineTo(w2 - R * 0.34, R * 0.10);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 판 두께 — 아래 가장자리에 얇은 띠
      ctx.globalAlpha = Math.max(0, s.life) * 0.7;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(s.poly[0].x, s.poly[0].y);
      for (let i = 1; i < s.poly.length; i++) ctx.lineTo(s.poly[i].x, s.poly[i].y);
      ctx.closePath();
      ctx.stroke();
      ctx.globalAlpha = Math.max(0, s.life) * 0.28;
      ctx.strokeStyle = T.deep;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();
    }
    for (const p of this.parts) {
      ctx.globalAlpha = Math.max(0, p.life) * 0.95;
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * Math.max(0.2, p.life), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  _drawShell(ctx, T, R) {
    this._ensureArt();
    const sc = this.appear < 1 ? 0.55 + 0.45 * easeOutBack(this.appear) : 1;
    const scale = this.phase === 'reform' ? 0.55 + 0.45 * easeOutBack(this.appear) : sc;
    ctx.save();
    ctx.scale(scale, scale);

    /* 유리 껍질 — 정적 텍스처 1장 (두꺼운 테두리·굴절·환경 반사·스페큘러 스트라이프) */
    if (this.shellLayer) {
      const S = this.shellLayer.w;
      if (this.phase === 'reform' && this.coatActive && this.coat < 0.999) {
        /* v1.3.7 — 재조형 코팅: 가장자리 둘레부터 코팅이 입혀지고 가운데는 아직 속이 보인다 */
        this.coatLayer = this.coatLayer || createLayer();
        const cctx = resizeLayer(this.coatLayer, S, S, this.shellLayer.scale || 1);
        cctx.drawImage(this.shellLayer.canvas, 0, 0, S, S);
        const C = S / 2;
        const inner = C * clamp(1 - this.coat, 0, 1);
        cctx.globalCompositeOperation = 'destination-out';
        const hole = cctx.createRadialGradient(C, C, 0, C, C, Math.max(0.5, inner));
        hole.addColorStop(0, 'rgba(0,0,0,1)');
        hole.addColorStop(0.82, 'rgba(0,0,0,1)');
        hole.addColorStop(1, 'rgba(0,0,0,0)');
        cctx.fillStyle = hole;
        cctx.beginPath();
        cctx.arc(C, C, Math.max(0.5, inner), 0, TAU);
        cctx.fill();
        cctx.globalCompositeOperation = 'source-over';
        ctx.drawImage(this.coatLayer.canvas, -S / 2, -S / 2, S, S);
        // 덮여 오는 코팅의 앞선 — 가장자리에 밝은 테
        if (inner > 1 && inner < C * 0.98) {
          ctx.save();
          ctx.strokeStyle = 'rgba(255,255,255,0.55)';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(0, 0, inner, 0, TAU);
          ctx.stroke();
          ctx.restore();
        }
      } else {
        ctx.drawImage(this.shellLayer.canvas, -S / 2, -S / 2, S, S);
      }
    } else {
      ctx.fillStyle = T.shell[1];
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, TAU);
      ctx.fill();
    }

    // 안쪽 글리터 — 표면 아래에서 트윙클
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.94, 0, TAU);
    ctx.clip();
    for (const gl of this.glitter) {
      const x = Math.cos(gl.a) * gl.r * R;
      const y = Math.sin(gl.a) * gl.r * R;
      const tw = 0.55 + 0.45 * Math.sin(this.t * 2.2 + gl.tw);
      ctx.globalAlpha = 0.45 + tw * 0.5;
      ctx.fillStyle = gl.c;
      ctx.beginPath();
      ctx.arc(x, y, gl.size * (0.8 + tw * 0.45), 0, TAU);
      ctx.fill();
      if (gl.size > 2.6) {
        // 반짝이는 십자 플레어
        ctx.globalAlpha = 0.5 * tw;
        ctx.strokeStyle = gl.c;
        ctx.lineWidth = 0.9;
        const s2 = gl.size * 2.4;
        ctx.beginPath();
        ctx.moveTo(x - s2, y); ctx.lineTo(x + s2, y);
        ctx.moveTo(x, y - s2); ctx.lineTo(x, y + s2);
        ctx.stroke();
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;

    // 균열
    this._drawCracks(ctx, T, R);

    // 충돌 지점의 하얀 자국
    for (const im of this.impacts) {
      const a = clamp((this.t - im.born) / 0.18, 0, 1);
      ctx.globalAlpha = 0.7 * a;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(im.x, im.y, im.r * (0.6 + 0.4 * a), 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 0.32 * a;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(im.x, im.y, im.r * 2.8, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // 파열 직전 지글거림
    if (this.damage > 0.72) {
      const pulse = 0.5 + 0.5 * Math.sin(this.t * 16);
      ctx.strokeStyle = `rgba(255,255,255,${0.18 + pulse * 0.2})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.985, 0, TAU);
      ctx.stroke();
    }

    ctx.restore();
  }

  /* ── 유리 껍질 정적 레이어 ─────────────────────────── */
  _ensureArt() {
    const R = this.R;
    if (R < 4 || !this.w) return;
    const key = `${ART.variant}|${this.theme}|${Math.round(R)}`;
    if (key === this._artKey && this.shellLayer) return;
    this._artKey = key;
    const t0 = (typeof performance !== 'undefined' ? performance.now() : 0);
    const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
    const ss = clamp(dpr, 2, 3) * 1.15;
    const S = R * 2.12;
    this.shellLayer = this.shellLayer || createLayer();
    const sctx = resizeLayer(this.shellLayer, S, S, ss);
    this._paintShell(sctx, S, this.themeInfo, ART.variant, ss);
    if (t0) {
      this.lastBuildMs = performance.now() - t0;
      this.builds += 1;
    }
    this.justBuilt = true;   // 빌드가 든 프레임은 drawMs 평균에서 뺀다
  }

  _paintShell(ctx, S, T, V, ss) {
    const R = this.R;
    const c = S / 2;
    const P = WAX_STYLE[V] || WAX_STYLE.B;

    ctx.save();
    ctx.beginPath();
    ctx.arc(c, c, R * 1.02, 0, TAU);
    ctx.clip();

    /* ① 왁스 몸체 — 위에서 내려오는 빛 */
    const g = ctx.createLinearGradient(0, c - R, 0, c + R);
    g.addColorStop(0, mix(T.shell[0], '#ffffff', P.topLight));
    g.addColorStop(0.38, T.shell[1]);
    g.addColorStop(0.84, T.shell[2]);
    g.addColorStop(1, mix(T.shell[2], T.deep, 0.6));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(c, c, R, 0, TAU);
    ctx.fill();

    /* ② 구형 폼 — 오른쪽 아래가 가라앉아 공처럼 */
    ellipseGrad(ctx, c + R * 0.34, c + R * 0.40, R * 1.30, R * 1.24, [
      [0, rgba(T.deep, 0.22 * P.form)],
      [0.45, rgba(T.deep, 0.10 * P.form)],
      [1, rgba(T.deep, 0)],
    ]);

    /* ③ 좌상단 키 라이트 */
    ellipseGrad(ctx, c - R * 0.28, c - R * 0.38, R * 1.00, R * 0.94, [
      [0, 'rgba(255,255,255,0.26)'],
      [0.45, 'rgba(255,255,255,0.08)'],
      [1, 'rgba(255,255,255,0)'],
    ]);

    /* ④ 두꺼운 유리 테두리 — 안쪽에서 바깥으로 짙어지는 두께 + 안쪽 밝은 모서리 */
    if (P.glass > 0) {
      const rim = ctx.createRadialGradient(c, c, R * 0.78, c, c, R);
      rim.addColorStop(0, rgba(T.deep, 0));
      rim.addColorStop(0.52, rgba(T.deep, 0.05 * P.glass));
      rim.addColorStop(0.84, rgba(T.deep, 0.19 * P.glass));
      rim.addColorStop(1, rgba(T.deep, 0.46 * P.glass));
      ctx.fillStyle = rim;
      ctx.beginPath();
      ctx.arc(c, c, R, 0, TAU);
      ctx.fill();

      // 유리 벽 안쪽 모서리 — 위쪽만 밝고 아래로 갈수록 잦아드는 림라이트
      const innerRim = ctx.createLinearGradient(0, c - R, 0, c + R);
      innerRim.addColorStop(0, `rgba(255,255,255,${0.46 * P.glass})`);
      innerRim.addColorStop(0.45, `rgba(255,255,255,${0.18 * P.glass})`);
      innerRim.addColorStop(0.78, 'rgba(255,255,255,0)');
      innerRim.addColorStop(1, `rgba(255,255,255,${0.12 * P.glass})`);
      ctx.strokeStyle = innerRim;
      ctx.lineWidth = Math.max(0.8, R * 0.020);
      ctx.beginPath();
      ctx.arc(c, c, R * 0.918, 0, TAU);
      ctx.stroke();

      // 바닥 안쪽에 맺힌 굴절 하이라이트 (유리 두께를 통과한 빛)
      ellipseGrad(ctx, c - R * 0.02, c + R * 0.80, R * 0.74, R * 0.19, [
        [0, `rgba(255,255,255,${0.30 * P.glass})`],
        [0.55, `rgba(255,255,255,${0.11 * P.glass})`],
        [1, 'rgba(255,255,255,0)'],
      ]);
      // 상단 안쪽 반사 — 테두리 안쪽으로 돌아 들어오는 빛
      ellipseGrad(ctx, c - R * 0.10, c - R * 0.86, R * 0.62, R * 0.14, [
        [0, `rgba(255,255,255,${0.22 * P.glass})`],
        [1, 'rgba(255,255,255,0)'],
      ]);
    }

    /* ⑤ 환경 반사 띠 — 위는 차가운 흰빛, 아래는 따뜻한 살구빛 */
    if (P.band) {
      let band = ctx.createLinearGradient(0, c - R * 0.92, 0, c - R * 0.10);
      band.addColorStop(0, 'rgba(226,240,255,0)');
      band.addColorStop(0.30, `rgba(230,242,255,${0.34 * P.env})`);
      band.addColorStop(0.52, `rgba(255,255,255,${0.26 * P.env})`);
      band.addColorStop(0.82, 'rgba(255,255,255,0)');
      band.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = band;
      ctx.fillRect(0, c - R * 0.92, S, R * 0.84);

      band = ctx.createLinearGradient(0, c + R * 0.22, 0, c + R * 0.98);
      band.addColorStop(0, 'rgba(255,206,172,0)');
      band.addColorStop(0.40, `rgba(255,200,164,${0.30 * P.env})`);
      band.addColorStop(0.66, `rgba(255,232,208,${0.20 * P.env})`);
      band.addColorStop(1, 'rgba(255,206,172,0)');
      ctx.fillStyle = band;
      ctx.fillRect(0, c + R * 0.22, S, R * 0.78);
    }

    /* ⑥ 바닥 반사광 — 아래에서 올라오는 빛 */
    ellipseGrad(ctx, c, c + R * 1.02, R * 0.92, R * 0.34, [
      [0, `rgba(255,246,232,${0.34 * P.bounce})`],
      [0.40, `rgba(255,240,224,${0.20 * P.bounce})`],
      [0.75, `rgba(255,240,224,${0.06 * P.bounce})`],
      [1, 'rgba(255,240,224,0)'],
    ]);

    /* ⑦ 큰 부드러운 광택 */
    const gloss = ctx.createRadialGradient(c - R * 0.30, c - R * 0.34, R * 0.02, c - R * 0.28, c - R * 0.30, R * 0.62);
    gloss.addColorStop(0, `rgba(255,255,255,${0.20 * P.gloss})`);
    gloss.addColorStop(0.45, `rgba(255,255,255,${0.07 * P.gloss})`);
    gloss.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gloss;
    ctx.beginPath();
    ctx.arc(c, c, R, 0, TAU);
    ctx.fill();

    /* ⑧ 좁은 스페큘러 — 작고 선명한 반사점 */
    ctx.save();
    ctx.translate(c - R * 0.34, c - R * 0.40);
    ctx.rotate(-0.62);
    ellipseGrad(ctx, 0, 0, R * 0.17, R * 0.082, [
      [0, 'rgba(255,255,255,0.95)'],
      [0.62, 'rgba(255,255,255,0.62)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    ctx.restore();

    /* ⑨ 표면 스페큘러 스트라이프 — 유리면을 가로지르는 가늘고 긴 반사 */
    if (P.stripe > 0) {
      ctx.save();
      ctx.translate(c - R * 0.28, c - R * 0.34);
      ctx.rotate(-0.62);
      const long = (x, y, rx, ry, a) => ellipseGrad(ctx, x, y, rx, ry, [
        [0, 'rgba(255,255,255,0)'],
        [0.10, `rgba(255,255,255,${a * 0.42})`],
        [0.34, `rgba(255,255,255,${a})`],
        [0.70, `rgba(255,255,255,${a * 0.52})`],
        [0.90, `rgba(255,255,255,${a * 0.12})`],
        [1, 'rgba(255,255,255,0)'],
      ]);
      long(0, 0, R * 0.30 * P.stripe, R * 0.024 * P.stripe, 0.40);
      long(R * 0.06, R * 0.15, R * 0.20 * P.stripe, R * 0.014 * P.stripe, 0.24);
      // 오른쪽 아래 반사 (바닥에서 올라온 빛이 유리에 맺힌 것)
      long(R * 0.98, R * 0.98, R * 0.16 * P.stripe, R * 0.020 * P.stripe, 0.14);
      ctx.restore();
    }

    /* ⑩ 가장자리 접지 음영 */
    const edge = ctx.createLinearGradient(0, c + R * 0.55, 0, c + R);
    edge.addColorStop(0, rgba(T.deep, 0));
    edge.addColorStop(1, rgba(T.deep, 0.16));
    ctx.fillStyle = edge;
    ctx.fillRect(0, c + R * 0.55, S, R * 0.47);

    /* ⑪ 미세 파우더 그레인 */
    if (P.grain > 0) {
      const tile = grainTile({ size: 160, cell: clamp(Math.round(ss * 1.3), 2, 8), seed: 51 + this.theme * 5 });
      grainOver(ctx, tile, P.grain, 'overlay');
    }

    ctx.restore();

    /* ⑫ 테두리 마감선 · 상단 얇은 하이라이트 아크 */
    ctx.strokeStyle = rgba(T.deep, 0.20);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(c, c, R - 0.8, 0, TAU);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(c, c, R - 2.4, Math.PI * 1.08, Math.PI * 1.72);
    ctx.stroke();
  }

  _drawCracks(ctx, T, R) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // 그림자(홈)를 먼저 깔고
    for (const c of this.cracks) {
      const prog = clamp((this.t - c.born) / 0.26, 0, 1);
      if (prog <= 0) continue;
      ctx.strokeStyle = 'rgba(118,66,74,0.22)';
      ctx.lineWidth = c.w + 1.2;
      this._traceCrack(ctx, c.pts, prog, 1.1, 0);
    }
    // 그 위로 끝이 가늘어지는 빛나는 균열
    for (const c of this.cracks) {
      const prog = clamp((this.t - c.born) / 0.26, 0, 1);
      if (prog <= 0) continue;
      this._traceCrack(ctx, c.pts, prog, 0, c.w);
    }
    ctx.restore();
  }

  _traceCrack(ctx, pts, prog, dy, baseW) {
    const n = pts.length;
    const total = n - 1;
    const head = prog * total;
    if (total <= 0) return;

    if (baseW <= 0) {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y + dy);
      for (let i = 1; i <= total; i++) {
        if (i <= head) {
          ctx.lineTo(pts[i].x, pts[i].y + dy);
        } else {
          const t = head - (i - 1);
          if (t > 0) {
            ctx.lineTo(pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t,
              pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t + dy);
          }
          break;
        }
      }
      ctx.stroke();
      return;
    }

    for (let i = 1; i <= total; i++) {
      if (i - 1 >= head) break;
      const t = Math.min(1, head - (i - 1));
      const a = pts[i - 1], b = pts[i];
      const x2 = a.x + (b.x - a.x) * t;
      const y2 = a.y + (b.y - a.y) * t;
      const f = (i - 0.5) / total;
      ctx.strokeStyle = `rgba(255,255,255,${Math.max(0.45, 0.95 - 0.4 * f)})`;
      ctx.lineWidth = Math.max(0.35, baseW * (1 - 0.62 * f));
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + dy);
      ctx.lineTo(x2, y2 + dy);
      ctx.stroke();
    }
  }

  /* v1.3.7 — 껍질 속 내용물: 디자인별 크림·잼·그린티가 파열과 함께 드러난다 */
  _drawInside(ctx, T, R) {
    const F = T.fill || {
      id: 'cream', name: '크림', c1: '#fffdf6', c2: '#ffe9cf', c3: '#f8c9a4', speck: '#ffc08a',
    };
    const grow = this.phase === 'reform' ? clamp(0.55 + this.coat * 0.45, 0.55, 1) : 1;
    const glow = this.phase === 'shatter' ? clamp(this.coreGlow * 1.3, 0.2, 1) : (this.phase === 'reform' ? 0.55 : 0.30);
    const rr = R * 0.80 * grow;
    const pulse = 0.98 + 0.02 * Math.sin(this.t * 2.6 + this.coreSeed);

    ctx.save();
    // 내용물 뒤의 은은한 빛 — 껍질 틈으로 새어 나오는 빛
    ctx.shadowColor = rgba(T.spark, 0.85);
    ctx.shadowBlur = 32 * glow;

    // 내용물 덩어리 — 살짝 일그러진 둥근 크림·잼
    const path = () => {
      const n = 30;
      ctx.beginPath();
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * TAU;
        const wob = 1
          + Math.sin(a * 3 + this.coreSeed) * 0.022
          + Math.cos(a * 5 - this.coreSeed * 1.7) * 0.014;
        const x = Math.cos(a) * rr * wob * pulse;
        const y = Math.sin(a) * rr * wob * 0.96 * pulse;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
    };
    path();

    const g = ctx.createRadialGradient(-rr * 0.28, -rr * 0.34, rr * 0.04, 0, 0, rr * 1.14);
    if (F.id === 'jam') {
      g.addColorStop(0, '#fff7fb');
      g.addColorStop(0.16, F.c1);
      g.addColorStop(0.55, F.c2);
      g.addColorStop(0.9, F.c3);
      g.addColorStop(1, mix(F.c3, T.deep, 0.30));
    } else if (F.id === 'greentea') {
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.20, F.c1);
      g.addColorStop(0.60, F.c2);
      g.addColorStop(0.92, F.c3);
      g.addColorStop(1, mix(F.c3, T.deep, 0.24));
    } else {
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.24, F.c1);
      g.addColorStop(0.64, F.c2);
      g.addColorStop(0.94, F.c3);
      g.addColorStop(1, mix(F.c3, T.deep, 0.20));
    }
    ctx.fillStyle = g;
    ctx.fill();
    ctx.shadowBlur = 0;

    // 내용물 질감 — 잼 씨앗 · 그린티 잎 · 크림 알갱이
    ctx.save();
    path();
    ctx.clip();
    const rnd = mulberry(900 + this.theme * 31);
    const cnt = F.id === 'jam' ? 26 : F.id === 'greentea' ? 30 : 34;
    for (let i = 0; i < cnt; i++) {
      const a = rnd() * TAU;
      const d = Math.sqrt(rnd()) * 0.84 * rr;
      const x = Math.cos(a) * d;
      const y = Math.sin(a) * d * 0.94;
      const sz = rr * (0.016 + rnd() * 0.038);
      ctx.globalAlpha = 0.22 + rnd() * 0.42;
      ctx.fillStyle = F.speck;
      ctx.beginPath();
      if (F.id === 'greentea') {
        ctx.ellipse(x, y, sz * 1.9, sz * 0.85, rnd() * Math.PI, 0, TAU);
      } else if (F.id === 'jam') {
        ctx.ellipse(x, y, sz * 1.25, sz * 0.95, rnd() * Math.PI, 0, TAU);
      } else {
        ctx.arc(x, y, sz, 0, TAU);
      }
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 크림은 휘저은 소용돌이 두 줄
    if (F.id === 'cream') {
      ctx.strokeStyle = withAlpha('#ffffff', 0.34);
      ctx.lineWidth = Math.max(1.2, rr * 0.045);
      for (let k = 0; k < 2; k++) {
        ctx.beginPath();
        const a0 = this.coreSeed + k * 2.1;
        ctx.arc(0, 0, rr * (0.34 + k * 0.26), a0, a0 + 1.5);
        ctx.stroke();
      }
    }

    // 내용물 표면 윤기
    ellipseGrad(ctx, -rr * 0.30, -rr * 0.34, rr * 0.34, rr * 0.22, [
      [0, 'rgba(255,255,255,0.85)'],
      [0.5, 'rgba(255,255,255,0.24)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    // 껍질에 닿는 가장자리 그늘 — 내용물이 껍질 안쪽에 앉아 있다
    const rim = ctx.createRadialGradient(0, 0, rr * 0.66, 0, 0, rr * 1.02);
    rim.addColorStop(0, rgba(T.deep, 0));
    rim.addColorStop(0.7, rgba(T.deep, 0.05));
    rim.addColorStop(1, rgba(T.deep, 0.18));
    ctx.fillStyle = rim;
    path();
    ctx.fill();
    ctx.restore();

    // 떠다니는 작은 반짝이 — 잼·크림 속 기포
    ctx.shadowBlur = 0;
    for (let i = 0; i < 10; i++) {
      const a = this.coreSeed + i * 2.399 + this.t * 0.35;
      const rad = rr * (0.2 + ((i * 37) % 70) / 100);
      const x = Math.cos(a) * rad, y = Math.sin(a) * rad * 0.95;
      const s = (1 + ((i * 13) % 8) / 6) * (0.7 + 0.5 * Math.sin(this.t * 3 + i));
      ctx.fillStyle = i % 3 === 0 ? '#ffffff' : T.spark;
      ctx.globalAlpha = 0.55 * glow;
      ctx.beginPath();
      ctx.arc(x, y, s, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  /* 렌더 계측 (진단용) */
  artPerf() {
    return {
      variant: ART.get(),
      theme: this.themeInfo.id,
      canvas: [Math.round(this.w), Math.round(this.h)],
      R: Math.round(this.R),
      builds: this.builds,
      lastBuildMs: Math.round(this.lastBuildMs * 100) / 100,
      drawMs: Math.round(this.drawMs * 100) / 100,
      layerPx: this.shellLayer ? [this.shellLayer.canvas.width, this.shellLayer.canvas.height] : null,
    };
  }

  debug() {
    return {
      type: 'wax',
      phase: this.phase,
      damage: +this.damage.toFixed(3),
      cracks: this.cracks.length,
      shards: this.shards.length,
      debris: this.shards.length + this.parts.length,
      shatterT: +Math.max(0, this.shatterT).toFixed(2),
      reformT: +Math.max(0, this.reformT).toFixed(2),
      prepMs: this.prepMs == null ? -1 : this.prepMs,
      taps: this.taps,
      theme: this.themeInfo.id,
      inside: (this.themeInfo.fill || {}).id || null,
      insideName: (this.themeInfo.fill || {}).name || null,
      insideVisible: !!this.insideVisible,
      coat: +this.coat.toFixed(3),
      coatActive: !!this.coatActive,
      coatMs: Math.round(COAT_T * 1000),
      plates: this.shards.filter((s) => s.plate).length,
    };
  }
}

function easeOutBack(x) {
  const c1 = 1.70158, c3 = c1 + 1;
  const t = clamp(x, 0, 1);
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}
