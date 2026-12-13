/* bubble.js — 뽁뽁이: 에어캡 시트 · 드래그로 연속 파열 · 쭈그러진 자국 */

import {
  roundRect, softShadow, rgba, clamp, patternField,
  createLayer, resizeLayer, grainTile, grainOver, ART,
} from '../draw.js';
import { emit } from './act.js';

export const BUBBLE_THEMES = [
  {
    id: 'clear', name: '투명', swatch: 'linear-gradient(150deg,#f7faff,#c6d6f5)',
    film1: '#ffffff', film2: '#eff4ff', film3: '#e2eafc', rim: '#a9bde4',
    bub1: '#ffffff', bub2: '#e6efff', bub3: '#b9cdf1', deep: '#7e95c4', ink: '#5c719c',
  },
  {
    id: 'mint', name: '민트', swatch: 'linear-gradient(150deg,#f2fffb,#bfe9dc)',
    film1: '#ffffff', film2: '#e8fbf4', film3: '#cdeee4', rim: '#a2d3c5',
    bub1: '#ffffff', bub2: '#e2faf1', bub3: '#b3e5d7', deep: '#79b8a8', ink: '#4f8b7c',
  },
  {
    id: 'pink', name: '핑크', swatch: 'linear-gradient(150deg,#fff6fa,#ffcfe0)',
    film1: '#ffffff', film2: '#ffeeF5', film3: '#ffd8e6', rim: '#eeb4c9',
    bub1: '#ffffff', bub2: '#fff0f6', bub3: '#ffc9dc', deep: '#cf90aa', ink: '#a96a84',
  },
  {
    id: 'lilac', name: '라일락', swatch: 'linear-gradient(150deg,#f8f5ff,#d3c6f7)',
    film1: '#ffffff', film2: '#f1ecff', film3: '#ddd2f8', rim: '#b9a8e4',
    bub1: '#ffffff', bub2: '#f0eaff', bub3: '#cebdf2', deep: '#9179c6', ink: '#6f5aa3',
  },
  /* v1.3.6 — 이름 붙은 디자인 */
  {
    id: 'mintsheet', name: '민트시트', swatch: 'linear-gradient(150deg,#fbfffd,#cdeee4)',
    film1: '#ffffff', film2: '#f0fdf9', film3: '#dcf5ee', rim: '#abdcca',
    bub1: '#ffffff', bub2: '#ecfcf7', bub3: '#c2eee1', deep: '#84c3b2', ink: '#568f81',
  },
  {
    id: 'melonsheet', name: '수박 시트', swatch: 'linear-gradient(150deg,#fffdfd,#f08fa0 60%,#c7eec3)',
    film1: '#ffffff', film2: '#effbea', film3: '#cdebc4', rim: '#a5d3a0',
    bub1: '#ffffff', bub2: '#ffe6ea', bub3: '#f08fa0', deep: '#cf6b7f', ink: '#a34a5e',
  },
  {
    id: 'starry', name: '별및 시트', swatch: 'linear-gradient(150deg,#ffffff,#c3c9f2)',
    film1: '#ffffff', film2: '#f1f3ff', film3: '#dde1f8', rim: '#b0b7e0',
    bub1: '#ffffff', bub2: '#eef1ff', bub3: '#c3c9f2', deep: '#8790c4', ink: '#626b9c',
  },
  /* v1.5.0 2단계 — 뽁뽁이 새 디자인 4종 (pat = 필름 표면 무늬) */
  {
    id: 'peach', name: '복숭아 시트', swatch: 'linear-gradient(150deg,#fff6f0,#ffc0a0)',
    film1: '#ffffff', film2: '#fff1e8', film3: '#ffdcc8', rim: '#f2b79c',
    bub1: '#ffffff', bub2: '#ffeade', bub3: '#ffc6a8', deep: '#d9916f', ink: '#a86a4a',
    pat: 'dots', patC: '#ffffff', bg: 'sparkle',
  },
  {
    id: 'lavender', name: '라벤더 시트', swatch: 'linear-gradient(150deg,#fbf8ff,#cbb8f0)',
    film1: '#ffffff', film2: '#f6f1ff', film3: '#e4dafb', rim: '#c0ade4',
    bub1: '#ffffff', bub2: '#f2ecff', bub3: '#cbb8f0', deep: '#9380bd', ink: '#6f5a9c',
    pat: 'stars', patC: '#ffffff', bg: 'pearl',
  },
  {
    id: 'ocean', name: '바다 시트', swatch: 'linear-gradient(150deg,#eefcff,#7fc9e8)',
    film1: '#ffffff', film2: '#ecfaff', film3: '#cdeefb', rim: '#9fd0e6',
    bub1: '#ffffff', bub2: '#e2f7ff', bub3: '#9fd7ee', deep: '#5f9dbd', ink: '#3f7a9c',
    pat: 'waves', patC: '#ffffff', bg: 'water',
  },
  {
    id: 'honey', name: '벌집 시트', swatch: 'linear-gradient(150deg,#fffcf2,#ffd66e)',
    film1: '#ffffff', film2: '#fff8e2', film3: '#ffeab8', rim: '#e6c780',
    bub1: '#ffffff', bub2: '#fff4d6', bub3: '#ffd66e', deep: '#c99a2e', ink: '#9a7522',
    pat: 'dots', patC: '#fff0c4', bg: 'honey',
  },
];

const TAU = Math.PI * 2;

/* 시안별 비닐 재료 — v1.3.7에서 6종에 같은 결을 입힌다 */
const BUBBLE_STYLE = {
  A: { gloss: 0.85, grain: 0.060, form: 0.70, spec: 0.80 },
  B: { gloss: 1.15, grain: 0.045, form: 1.00, spec: 1.00 },
  C: { gloss: 1.30, grain: 0.036, form: 1.05, spec: 1.08 },
};

/* 준비 대기(v1.3.4) — 전부 터뜨린 뒤 새 시트까지 0.8초(v1.3.3은 2.1초) */
const ALL_WAIT = 0.8;
const PREP_LABEL_AT = 0.35;

export class Bubblewrap {
  constructor({ audio = null, haptic = null, onAction = null, theme = 0, idle = false } = {}) {
    this.type = 'bubble';
    this.themes = BUBBLE_THEMES;
    this.themePanelLabel = '시트 색';
    this.audio = audio;
    this.haptic = haptic;
    this.onAction = onAction;
    this.idle = idle;
    this.theme = ((theme % BUBBLE_THEMES.length) + BUBBLE_THEMES.length) % BUBBLE_THEMES.length;
    this.t = 0;
    this.w = 0;
    this.h = 0;
    this.cols = 6;
    this.rows = 8;
    this.cell = 40;
    this.bubbles = [];
    this.sheet = null;
    this.pointers = new Set();
    this.pressCount = 0;
    this.sheets = 1;
    this.allT = -1;
    this.queue = [];
    this.lastSfx = 0;
    this.flash = 0;
    this.sprites = null;
    this.spriteR = 0;

    /* v1.3.7 — 정적 아트 레이어 캐시 */
    this._artKey = '';
    this.sheetLayer = null;
    this.builds = 0;
    this.lastBuildMs = 0;
    this.drawMs = 0;
  }

  get themeInfo() { return BUBBLE_THEMES[this.theme]; }

  setTheme(i) {
    this.theme = ((i % BUBBLE_THEMES.length) + BUBBLE_THEMES.length) % BUBBLE_THEMES.length;
    this._artKey = '';
    this._buildSprites(true);
  }

  /* ── 배치 ───────────────────────────────────────── */
  layout(w, h) {
    this.w = w; this.h = h;
    const padX = Math.max(14, w * 0.055);
    const padY = Math.max(14, h * 0.05);
    const cell = Math.max(20, Math.min(
      (w - padX * 2) / this.cols,
      (h * 0.78 - padY * 2) / this.rows,
    ));
    const gw = cell * this.cols;
    const gh = cell * this.rows;
    const ox = (w - gw) / 2;
    const oy = (h - gh) / 2 - h * 0.015;
    this.cell = cell;
    this.ox = ox;
    this.oy = oy;
    const m = Math.max(10, cell * 0.30);
    this.sheet = { x: ox - m, y: oy - m, w: gw + m * 2, h: gh + m * 2, r: Math.min(gw, gh) * 0.06 };

    const old = this.bubbles;
    this.bubbles = [];
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const i = r * this.cols + c;
        const prev = old[i];
        this.bubbles.push({
          i, r, c,
          x: ox + c * cell + cell / 2,
          y: oy + r * cell + cell / 2,
          rad: cell * 0.415,
          popped: prev ? prev.popped : false,
          popT: prev && prev.popped ? 1 : 0,
          seed: (i * 37) % 100 / 100,
        });
      }
    }
    this._buildSprites();
    this._artKey = '';
  }
  resize(w, h) { this.layout(w, h); }

  /* ── 스프라이트 (매 프레임 그라데이션 대신 캐시) ───── */
  _buildSprites(force = false) {
    if (!this.w) return;
    const r = Math.max(6, this.cell * 0.415);
    if (!force && this.sprites && Math.abs(r - this.spriteR) < 0.5) return;
    this.spriteR = r;
    this.sprites = this._renderSprites(r);
  }

  _renderSprites(r) {
    const T = this.themeInfo;
    const P = this._style();
    const gloss = clamp((T.gloss ?? 1) * P.gloss, 0.6, 1.5);
    const pad = r * 0.9;
    const size = (r + pad) * 2;
    const dpr = typeof window !== 'undefined'
      ? clamp((window.devicePixelRatio || 1), 2, 3) * 1.1
      : 2.5;
    const mk = () => {
      const c = document.createElement('canvas');
      c.width = Math.ceil(size * dpr);
      c.height = Math.ceil(size * dpr);
      const x = c.getContext('2d');
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.translate(size / 2, size / 2);
      return { c, x };
    };

    // 솟은 버블
    const up = mk();
    {
      const { x } = up;
      const g = x.createRadialGradient(-r * 0.34, -r * 0.42, r * 0.05, 0, 0, r * 1.08);
      g.addColorStop(0, 'rgba(255,255,255,0.98)');
      g.addColorStop(0.34, rgba(T.bub1, 0.9));
      g.addColorStop(0.74, rgba(T.bub2, 0.78));
      g.addColorStop(1, rgba(T.bub3, 0.86));
      x.fillStyle = g;
      x.beginPath();
      x.arc(0, 0, r, 0, TAU);
      x.fill();

      x.save();
      x.beginPath();
      x.arc(0, 0, r, 0, TAU);
      x.clip();
      const sh = x.createLinearGradient(0, r * 0.1, 0, r);
      sh.addColorStop(0, 'rgba(120,140,180,0)');
      sh.addColorStop(1, rgba(T.deep, 0.30));
      x.fillStyle = sh;
      x.fillRect(-r, 0, r * 2, r);
      x.restore();

      x.strokeStyle = 'rgba(255,255,255,0.9)';
      x.lineWidth = Math.max(0.9, r * 0.075);
      x.beginPath();
      x.arc(0, 0, r - 0.5, 0, TAU);
      x.stroke();

      x.fillStyle = 'rgba(255,255,255,0.95)';
      x.beginPath();
      x.ellipse(-r * 0.32, -r * 0.36, r * 0.26, r * 0.16, -0.55, 0, TAU);
      x.fill();
      x.fillStyle = `rgba(255,255,255,${0.7 * gloss})`;
      x.beginPath();
      x.ellipse(-r * 0.44, -r * 0.50, r * 0.10, r * 0.06, -0.55, 0, TAU);
      x.fill();
    }

    // 쭈그러진 자리
    const down = mk();
    {
      const { x } = down;
      const pts = [];
      const n = 9;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        const rr = r * (0.62 + 0.14 * Math.sin(i * 2.3 + 1.1));
        pts.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr * 0.92 });
      }
      x.fillStyle = rgba(T.film3, 0.95);
      x.beginPath();
      const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
      const m0 = mid(pts[n - 1], pts[0]);
      x.moveTo(m0.x, m0.y);
      for (let i = 0; i < n; i++) {
        const p = pts[i];
        const m = mid(p, pts[(i + 1) % n]);
        x.quadraticCurveTo(p.x, p.y, m.x, m.y);
      }
      x.closePath();
      x.fill();

      const g = x.createRadialGradient(-r * 0.2, -r * 0.24, 1, 0, 0, r * 0.8);
      g.addColorStop(0, 'rgba(255,255,255,0.8)');
      g.addColorStop(0.5, rgba(T.bub3, 0.55));
      g.addColorStop(1, rgba(T.deep, 0.42));
      x.fillStyle = g;
      x.beginPath();
      x.arc(0, 0, r * 0.5, 0, TAU);
      x.fill();

      x.strokeStyle = rgba(T.deep, 0.45);
      x.lineWidth = Math.max(0.8, r * 0.055);
      x.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + 0.5;
        x.beginPath();
        x.moveTo(Math.cos(a) * r * 0.18, Math.sin(a) * r * 0.16);
        x.quadraticCurveTo(
          Math.cos(a + 0.3) * r * 0.42, Math.sin(a + 0.3) * r * 0.38,
          Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.5,
        );
        x.stroke();
      }
      x.strokeStyle = 'rgba(255,255,255,0.8)';
      x.lineWidth = Math.max(0.8, r * 0.07);
      x.beginPath();
      x.arc(0, 0, r * 0.62, Math.PI * 1.05, Math.PI * 1.6);
      x.stroke();
    }

    return { up: up.c, down: down.c, size, r };
  }

  _hit(x, y, rad) {
    const out = [];
    for (const b of this.bubbles) {
      if (b.popped) continue;
      if (Math.hypot(x - b.x, y - b.y) <= (rad || b.rad * 0.95)) out.push(b);
    }
    return out;
  }

  /* ── 입력 ───────────────────────────────────────── */
  pointerDown(id, x, y) {
    if (!this.sheet) return false;
    // 대기 중 탭 — 기다리지 않고 새 시트를 바로 준다
    if (this.allT >= 0 && this.poppedCount() === this.bubbles.length) {
      this.newSheet();
      return true;
    }
    const s = this.sheet;
    if (x < s.x - 10 || x > s.x + s.w + 10 || y < s.y - 10 || y > s.y + s.h + 10) return false;
    this.pointers.add(id);
    const hits = this._hit(x, y, this.cell * 0.52);
    if (!hits.length) return true;
    this.pressCount++;
    hits.forEach((b, i) => this._pop(b, i === 0));
    return true;
  }

  pointerMove(id, x, y) {
    if (!this.pointers.has(id)) return false;
    const hits = this._hit(x, y, this.cell * 0.52);
    if (hits.length) hits.forEach((b, i) => this._pop(b, i === 0));
    return true;
  }

  pointerUp(id) {
    if (!this.pointers.has(id)) return false;
    this.pointers.delete(id);
    return true;
  }

  cancelAll() { this.pointers.clear(); }

  _pop(b, immediate = false) {
    if (b.popped) return;
    b.popped = true;
    b.popT = 0;
    // 3개 이상 연속으로 터뜨리면 '톡톡'
    if (this.t - (this.lastPopT || -9) < 0.45) this.popStreak = (this.popStreak || 0) + 1;
    else this.popStreak = 1;
    this.lastPopT = this.t;
    emit(this, this.popStreak >= 3 ? 'pop3' : 'pop', {
      x: b.x, y: b.y, power: immediate ? 0.9 : 0.6,
    });
    if (immediate && !this.idle) {
      this.audio?.bubblePop();
      this.haptic?.('pop');
    } else {
      this.queue.push(1);
      if (this.queue.length > 8) this.queue.shift();
    }
    if (this.poppedCount() === this.bubbles.length) {
      this.allT = 0;
      this.flash = 1;
      if (!this.idle) {
        this.audio?.uiPop?.();
        this.haptic?.('soft');
      }
    }
  }

  poppedCount() {
    let n = 0;
    for (const b of this.bubbles) if (b.popped) n++;
    return n;
  }

  reset() {
    this.pointers.clear();
    this.queue = [];
    this.allT = -1;
    this.flash = 0;
    for (const b of this.bubbles) { b.popped = false; b.popT = 0; }
  }

  newSheet() {
    this.reset();
    for (const b of this.bubbles) b.seed = Math.random();
    this.sheets++;
    if (!this.idle) { this.audio?.uiPop?.(); this.haptic?.('soft'); }
  }

  /* ── 물리 ───────────────────────────────────────── */
  update(dt) {
    dt = Math.min(dt, 0.034);
    this.t += dt;

    for (const b of this.bubbles) {
      if (b.popped && b.popT < 1) b.popT = Math.min(1, b.popT + dt * 8.5);
    }

    // 연속으로 터질 때 소리를 조금씩 늦춰 '뽁뽁뽁'으로
    if (this.queue.length && this.t - this.lastSfx > 0.026) {
      this.lastSfx = this.t;
      this.queue.shift();
      if (!this.idle) { this.audio?.bubblePop(); this.haptic?.('pop'); }
    }

    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 2.2);
    if (this.allT >= 0) {
      this.allT += dt;
      if (this.allT > ALL_WAIT && this.poppedCount() === this.bubbles.length) this.newSheet();
    }
  }

  /* ── 렌더 ───────────────────────────────────────── */
  /* ══════════════════════════════════════════════════
     렌더 — 비닐 시트와 버블 스프라이트는 한 번만 굽고 매 프레임 drawImage.
     ══════════════════════════════════════════════════ */
  draw(ctx) {
    const s = this.sheet;
    if (!s || !this.sprites) return;
    const T = this.themeInfo;
    const t0 = (typeof performance !== 'undefined' ? performance.now() : 0);
    this._ensureArt();
    const built = !!this.justBuilt;
    this.justBuilt = false;

    // 시트 그림자 — 비닐이 바닥에 놓인 접지
    softShadow(ctx, s.x + s.w / 2, s.y + s.h + 12, s.w * 0.47, 16, 0.13);
    softShadow(ctx, s.x + s.w / 2, s.y + s.h + 5, s.w * 0.42, 8, 0.09);

    if (this.sheetLayer) ctx.drawImage(this.sheetLayer.canvas, s.x, s.y, s.w, s.h);

    // 버블
    const sp = this.sprites;
    for (const b of this.bubbles) {
      if (!b.popped) {
        const sz = sp.size;
        ctx.drawImage(sp.up, b.x - sz / 2, b.y - sz / 2, sz, sz);
      } else {
        const sz = sp.size;
        if (b.popT < 0.35) {
          // 터지는 순간 — 남은 돔이 줄어들며 사라진다
          const k = 1 - b.popT / 0.35;
          const d = sz * (0.75 + k * 0.25);
          ctx.save();
          ctx.globalAlpha = k;
          ctx.drawImage(sp.up, b.x - d / 2, b.y - d / 2, d, d);
          ctx.restore();
        }
        const k = clamp(b.popT * 1.6, 0, 1);
        const d = sz * (0.86 + (1 - k) * 0.2);
        ctx.save();
        ctx.globalAlpha = k;
        ctx.drawImage(sp.down, b.x - d / 2, b.y - d / 2, d, d);
        ctx.restore();
        // 터질 때 작은 링
        if (b.popT < 0.5) {
          ctx.save();
          ctx.globalAlpha = (1 - b.popT / 0.5) * 0.55;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(b.x, b.y, sp.r * (0.8 + b.popT * 0.9), 0, TAU);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // 완료 안내
    if (this.allT >= 0 && this.poppedCount() === this.bubbles.length) {
      const a = clamp(this.allT * 2.2, 0, 1);
      const fs = Math.max(11, Math.min(15, this.w * 0.036));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `800 ${fs}px -apple-system,"Apple SD Gothic Neo","Noto Sans KR",system-ui,sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const label = this.allT > PREP_LABEL_AT ? '새 시트 준비!' : '전부 터뜨렸어요!';
      const tw = ctx.measureText(label).width + 30;
      const ly = s.y + s.h + fs + 12;
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      roundRect(ctx, this.w / 2 - tw / 2, ly - fs, tw, fs * 2, fs);
      ctx.fill();
      ctx.fillStyle = T.ink;
      ctx.fillText(label, this.w / 2, ly + 0.5);
      ctx.restore();
    }

    if (this.flash > 0.01) {
      ctx.save();
      ctx.globalAlpha = this.flash * 0.3;
      const g = ctx.createRadialGradient(s.x + s.w / 2, s.y + s.h / 2, 8, s.x + s.w / 2, s.y + s.h / 2, s.w * 0.75);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(s.x - 30, s.y - 30, s.w + 60, s.h + 60);
      ctx.restore();
    }

    if (t0 && !built) {
      const dt = performance.now() - t0;
      this.drawMs = this.drawMs ? this.drawMs * 0.9 + dt * 0.1 : dt;
    }
  }

  /* ── 정적 아트 레이어 ─────────────────────────────── */
  _ensureArt() {
    const s = this.sheet;
    if (!s || !this.w || !this.sprites) return;
    const key = `${ART.variant}|${this.theme}|${Math.round(s.w)}x${Math.round(s.h)}|${Math.round(this.cell)}`;
    if (key === this._artKey && this.sheetLayer) return;
    this._artKey = key;
    const t0 = (typeof performance !== 'undefined' ? performance.now() : 0);
    const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
    const ss = clamp(dpr, 2, 3) * 1.1;

    this.sheetLayer = this.sheetLayer || createLayer();
    this._paintSheet(resizeLayer(this.sheetLayer, s.w, s.h, ss), s.w, s.h, ss);

    if (t0) {
      this.lastBuildMs = performance.now() - t0;
      this.builds += 1;
    }
    this.justBuilt = true;
  }

  _style() {
    return BUBBLE_STYLE[ART.variant] || BUBBLE_STYLE.B;
  }

  _paintSheet(ctx, w, h, ss) {
    const T = this.themeInfo;
    const P = this._style();
    const gloss = clamp((T.gloss ?? 1) * P.gloss, 0.6, 1.5);
    const r = this.sheet.r;

    // 필름 바탕
    const fg = ctx.createLinearGradient(0, 0, w * 0.6, h);
    fg.addColorStop(0, T.film1);
    fg.addColorStop(0.45, T.film2);
    fg.addColorStop(1, T.film3);
    ctx.fillStyle = fg;
    roundRect(ctx, 0, 0, w, h, r);
    ctx.fill();

    ctx.save();
    roundRect(ctx, 0, 0, w, h, r);
    ctx.clip();

    // 비닐 광택 — 시트를 가로지르는 넓은 반사
    const sh = ctx.createLinearGradient(0, 0, w, h * 0.7);
    sh.addColorStop(0, `rgba(255,255,255,${0.80 * gloss})`);
    sh.addColorStop(0.32, 'rgba(255,255,255,0.12)');
    sh.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sh;
    ctx.fillRect(0, 0, w, h);

    // 얇은 비닐 하이라이트 줄 — 필름이 접히며 반사되는 선
    ctx.save();
    ctx.globalAlpha = clamp(0.34 * gloss, 0, 1);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(w * 0.02, h * 0.16);
    ctx.bezierCurveTo(w * 0.36, h * 0.11, w * 0.68, h * 0.20, w * 0.98, h * 0.13);
    ctx.stroke();
    ctx.globalAlpha = clamp(0.20 * gloss, 0, 1);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(w * 0.02, h * 0.30);
    ctx.bezierCurveTo(w * 0.34, h * 0.26, w * 0.70, h * 0.33, w * 0.98, h * 0.27);
    ctx.stroke();
    ctx.restore();

    // 가장자리 그늘
    if (T.pat) {
      patternField(ctx, w, h, {
        kind: T.pat, color: T.patC || '#ffffff', seed: 1700 + this.theme * 9,
        alpha: 0.22, density: 0.85,
      });
    }
    const eg = ctx.createLinearGradient(0, h * 0.7, 0, h);
    eg.addColorStop(0, 'rgba(255,255,255,0)');
    eg.addColorStop(1, rgba(T.deep, 0.12));
    ctx.fillStyle = eg;
    ctx.fillRect(0, h * 0.7, w, h * 0.3);

    // 필름 주름
    ctx.strokeStyle = 'rgba(255,255,255,0.32)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const yy = (h / 4) * i;
      ctx.beginPath();
      ctx.moveTo(6, yy);
      ctx.bezierCurveTo(w * 0.33, yy - 7, w * 0.66, yy + 7, w - 6, yy - 2);
      ctx.stroke();
    }

    // 비닐 그레인 — 아주 미세한 결
    const tile = grainTile({ size: 160, cell: clamp(Math.round(ss * 1.5), 2, 8), seed: 401 + this.theme * 7 });
    grainOver(ctx, tile, P.grain, 'overlay');

    // 안쪽 접지 그늘 — 시트가 바닥에 눌린 느낌
    const foot = ctx.createLinearGradient(0, h * 0.88, 0, h);
    foot.addColorStop(0, rgba(T.deep, 0));
    foot.addColorStop(1, rgba(T.deep, 0.10 * P.form));
    ctx.fillStyle = foot;
    ctx.fillRect(0, h * 0.88, w, h * 0.12);
    ctx.restore();

    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.4;
    roundRect(ctx, 0.7, 0.7, w - 1.4, h - 1.4, r);
    ctx.stroke();
  }

  /* 렌더 계측 (진단용) */
  artPerf() {
    return {
      variant: ART.get(),
      theme: this.themeInfo.id,
      canvas: [Math.round(this.w), Math.round(this.h)],
      cell: +this.cell.toFixed(1),
      builds: this.builds,
      lastBuildMs: Math.round(this.lastBuildMs * 100) / 100,
      drawMs: Math.round(this.drawMs * 100) / 100,
      layerPx: this.sheetLayer ? [this.sheetLayer.canvas.width, this.sheetLayer.canvas.height] : null,
      spritePx: this.sprites ? [this.sprites.up.width, this.sprites.up.height] : null,
      gloss: +(((this.themeInfo.gloss ?? 1) * this._style().gloss)).toFixed(2),
    };
  }

  debug() {
    const popped = this.poppedCount();
    return {
      type: 'bubble',
      theme: this.themeInfo.id,
      cols: this.cols,
      rows: this.rows,
      cell: +this.cell.toFixed(1),
      ox: +this.ox.toFixed(1),
      oy: +this.oy.toFixed(1),
      total: this.bubbles.length,
      popped,
      remaining: this.bubbles.length - popped,
      allPopped: popped === this.bubbles.length,
      sheets: this.sheets,
      pointers: this.pointers.size,
      presses: this.pressCount,
      queue: this.queue.length,
    };
  }
}
