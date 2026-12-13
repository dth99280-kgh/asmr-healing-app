/* soap.js — 비누 자르기: 칼날이 지나가며 얇은 조각이 밀려 나오고 부스러기가 쌓인다 */

import {
  roundRect, softShadow, rgba, shade, clamp, rand, patternField,
  createLayer, resizeLayer, grainTile, grainOver, ART,
} from '../draw.js';
import { emit } from './act.js';

export const SOAP_THEMES = [
  {
    id: 'milk', name: '우유 비누', swatch: 'linear-gradient(150deg,#ffffff,#f7efe4)',
    top1: '#ffffff', top2: '#fdf8f1', top3: '#f5ece0', wall: '#ece2d4', deep: '#cdbca6',
    curl: '#fffdf9', crumb: '#f4e9d9', ink: '#b3a08a', label: '#faf2e6',
  },
  {
    id: 'lavender', name: '라벤더 비누', swatch: 'linear-gradient(150deg,#faf7ff,#d5c8f5)',
    top1: '#fdfbff', top2: '#efe8fe', top3: '#ddd0f7', wall: '#cbbbf0', deep: '#a992d8',
    curl: '#fbf7ff', crumb: '#e2d8f8', label: '#efe6fd',
  },
  {
    id: 'mint', name: '민트 비누', swatch: 'linear-gradient(150deg,#f2fffb,#b4e8d6)',
    top1: '#fbfffd', top2: '#dcf7ec', top3: '#b9e7d6', wall: '#9bd3c0', deep: '#79b5a2',
    curl: '#f7fffc', crumb: '#cfeee1', label: '#e4f7ef',
  },
  {
    id: 'peach', name: '복숭아 비누', swatch: 'linear-gradient(150deg,#fff6f1,#ffcfb8)',
    top1: '#fffcf9', top2: '#ffe8db', top3: '#ffcdb6', wall: '#f0b199', deep: '#cf8f77',
    curl: '#fffaf6', crumb: '#ffe0cf', label: '#ffe9dd',
  },
  /* v1.3.6 — 이름 붙은 디자인 */
  {
    id: 'milkbar', name: '우유비누', swatch: 'linear-gradient(150deg,#ffffff,#f2e6d4)',
    top1: '#ffffff', top2: '#fdf6ec', top3: '#f2e6d4', wall: '#e6d8c2', deep: '#c6b294',
    curl: '#fffdf8', crumb: '#f2e8d8', ink: '#a8987f', label: '#f8efe0', gloss: 1.15,
  },
  {
    id: 'greentea', name: '녹차 비누', swatch: 'linear-gradient(150deg,#f8fffa,#b9dcc0)',
    top1: '#f9fffb', top2: '#dff2e2', top3: '#b9dcc0', wall: '#9cc9a6', deep: '#79a684',
    curl: '#f6fdf8', crumb: '#d4ecda', ink: '#7f9c86', label: '#e8f6ec', gloss: 1.05,
  },
  {
    id: 'goldmocha', name: '황금 모카', swatch: 'linear-gradient(150deg,#fffbf2,#ddbd90)',
    top1: '#fffcf5', top2: '#f4e2c4', top3: '#ddbd90', wall: '#cda97a', deep: '#a8845a',
    curl: '#fff9ef', crumb: '#ecd9bb', ink: '#94744c', label: '#f7ecd8', gloss: 0.95,
  },
  /* v1.5.0 2단계 — 비누 새 디자인 4종 (pat = 비누 표면 무늬) */
  {
    id: 'yuzu', name: '유자 비누', swatch: 'linear-gradient(150deg,#fffdf0,#f7d357)',
    top1: '#fffef6', top2: '#fff3bd', top3: '#f7d96e', wall: '#e6c34f', deep: '#c9962a',
    curl: '#fffdf2', crumb: '#ffefb0', ink: '#a8822a', label: '#fff8dc', gloss: 1.2,
    pat: 'flecks', patC: '#e0a93e', bg: 'yuzu',
  },
  {
    id: 'lemon', name: '레몬 비누', swatch: 'linear-gradient(150deg,#fffef0,#ffe98a)',
    top1: '#fffefa', top2: '#fff9cf', top3: '#ffe98a', wall: '#efd86a', deep: '#c9b23c',
    curl: '#fffdf6', crumb: '#fff3bd', ink: '#a39a3a', label: '#fffce0', gloss: 1.3,
    pat: 'dots', patC: '#ffffff', bg: 'sparkle',
  },
  {
    id: 'rose', name: '장미 비누', swatch: 'linear-gradient(150deg,#fff3f6,#f2a9bc)',
    top1: '#fffafb', top2: '#ffe4ea', top3: '#f2bccb', wall: '#e0a3b4', deep: '#b87a90',
    curl: '#fff8fa', crumb: '#ffd9e2', ink: '#a36076', label: '#ffeef2', gloss: 1.15,
    pat: 'hearts', patC: '#e88aa0', bg: 'berry',
  },
  {
    id: 'jasmine', name: '자스민 비누', swatch: 'linear-gradient(150deg,#fdfff9,#d7e8c9)',
    top1: '#ffffff', top2: '#f4fbea', top3: '#dceccb', wall: '#c9dcb8', deep: '#93a982',
    curl: '#fdfef8', crumb: '#e6f2d8', ink: '#7a8f6a', label: '#f4fae9', gloss: 1.1,
    pat: 'leaf', patC: '#a8c9a0', bg: 'sparkle',
  },
];

const TAU = Math.PI * 2;

/* v1.3.7 — 밀려 나오는 비누 조각 크기. v1.3.6은 b.h의 19~27%라 덩어리 대비 너무 컸다.
   이제 11.5~15%로 줄여 실제 비누를 밀었을 때처럼 얇게 감긴다. */
const SLICE_MIN_R = 0.115;
const SLICE_MAX_R = 0.150;
const SLICE_R = SLICE_MAX_R;      // 스프라이트 기준 반지름

/* 시안별 비누 재료 — 반투명 왁스 광 */
const SOAP_STYLE = {
  A: { gloss: 0.90, wax: 0.60, form: 0.70, grain: 0.055 },
  B: { gloss: 1.15, wax: 1.00, form: 1.00, grain: 0.040 },
  C: { gloss: 1.30, wax: 1.12, form: 1.05, grain: 0.032 },
};

/* 준비 대기(v1.3.4) — 다 닳은 뒤 새 비누까지 0.6초(v1.3.3은 1.5초) */
const GONE_WAIT = 0.6;

export class Soap {
  constructor({ audio = null, haptic = null, onAction = null, theme = 0, idle = false } = {}) {
    this.type = 'soap';
    this.themes = SOAP_THEMES;
    this.themePanelLabel = '비누 색';
    this.audio = audio;
    this.haptic = haptic;
    this.onAction = onAction;
    this.idle = idle;
    this.theme = ((theme % SOAP_THEMES.length) + SOAP_THEMES.length) % SOAP_THEMES.length;
    this.t = 0;
    this.w = 0;
    this.h = 0;
    this.bar = null;
    this.floorY = 0;
    this.slices = [];
    this.crumbs = [];
    this.bladeX = null;
    this.cutting = false;
    this.cutAcc = 0;
    this.shaves = 0;
    this.pressCount = 0;
    this.thickness = 1;
    this.phase = 'bar';
    this.goneT = 0;
    this.barId = 1;
    this.lastSliceSfx = 0;
    this.glow = 0;

    /* v1.3.7 — 정적 아트 레이어 캐시 · 조각 크기 기록 */
    this._artKey = '';
    this.barLayer = null;
    this.sliceSpr = null;
    this.sliceMaxR = 0;
    this.builds = 0;
    this.lastBuildMs = 0;
    this.drawMs = 0;
  }

  get themeInfo() { return SOAP_THEMES[this.theme]; }

  setTheme(i) {
    this.theme = ((i % SOAP_THEMES.length) + SOAP_THEMES.length) % SOAP_THEMES.length;
    this._artKey = '';
  }

  /* ── 배치 ───────────────────────────────────────── */
  layout(w, h) {
    this.w = w; this.h = h;
    const bw = Math.min(w * 0.72, h * 0.50);
    const bh = bw * 0.40;
    const wall = bh * 0.24;
    const cx = w / 2;
    const cy = h * 0.40;
    this.bar = {
      x: cx - bw / 2, y: cy - bh / 2, w: bw, h: bh, wall,
      cx, cy,
    };
    this.floorY = Math.min(h - 26, cy + bh * 0.62 + wall + h * 0.30);
    this._artKey = '';
  }
  resize(w, h) { this.layout(w, h); }

  _inBar(x, y) {
    const b = this.bar;
    if (!b) return false;
    return x > b.x - b.w * 0.12 && x < b.x + b.w * 1.12
      && y > b.y - b.h * 0.55 && y < b.y + b.h + b.wall + b.h * 0.4;
  }

  /* ── 입력 ───────────────────────────────────────── */
  pointerDown(id, x, y) {
    // 대기 중 탭 — 기다리지 않고 새 비누를 바로 준다
    if (this.phase === 'gone') { this._newBar(); return true; }
    if (this.phase !== 'bar') return false;
    if (!this._inBar(x, y)) return false;
    this.cutting = true;
    this.bladeX = clamp(x, this.bar.x + this.bar.w * 0.06, this.bar.x + this.bar.w * 0.94);
    this.cutAcc = 0;
    this.pressCount++;
    if (!this.idle) { this.audio?.soapSlice(); this.haptic?.('press'); }
    return true;
  }

  pointerMove(id, x, y) {
    if (!this.cutting) return false;
    const prevX = this.bladeX;
    this.bladeX = clamp(x, this.bar.x + this.bar.w * 0.04, this.bar.x + this.bar.w * 0.96);
    const dx = Math.abs(this.bladeX - prevX);
    this.cutAcc += dx;
    const step = Math.max(10, this.bar.w * 0.055);
    while (this.cutAcc >= step) {
      this.cutAcc -= step;
      this._shave(prevX < this.bladeX ? 1 : -1);
    }
    return true;
  }

  pointerUp(id) {
    if (!this.cutting) return false;
    this.cutting = false;
    this.bladeX = null;
    if (!this.idle) this.haptic?.('release');
    emit(this, 'sliceEnd', { x: this.bar ? this.bar.cx : this.w / 2, y: this.bar ? this.bar.y + this.bar.h * 0.4 : this.h / 2, power: 0.4 });
    return true;
  }

  cancelAll() { this.cutting = false; this.bladeX = null; this.cutAcc = 0; }

  /** 얇은 비누 조각 하나가 밀려 나온다 */
  _shave(dir = 1) {
    if (this.phase !== 'bar') return;
    const b = this.bar;
    const T = this.themeInfo;
    const r = b.h * (SLICE_MIN_R + Math.random() * (SLICE_MAX_R - SLICE_MIN_R));
    // 조각은 비누 가운데 쪽으로 밀려나 바닥에 쌓인다
    const toward = this.bladeX > b.cx ? -1 : 1;
    const x = clamp(this.bladeX + toward * r * 0.45, b.x + 6, b.x + b.w - 6);
    const y = b.y + b.h * (0.14 + Math.random() * 0.46);

    this.slices.push({
      x, y,
      vx: toward * rand(16, 46) + rand(-8, 8),
      vy: rand(-90, -20),
      rot: rand(-0.6, 0.6),
      vr: dir * rand(2.5, 7),
      r,
      rb: r * (0.52 + Math.random() * 0.22),
      th: r * (0.44 + Math.random() * 0.12),
      rest: false,
      born: this.t,
    });
    if (r > this.sliceMaxR) this.sliceMaxR = r;
    if (this.slices.length > 22) this.slices.shift();

    for (let i = 0; i < 3; i++) {
      this.crumbs.push({
        x: x + rand(-r * 0.5, r * 0.5),
        y: y + rand(-r * 0.4, r * 0.4),
        vx: dir * rand(10, 70) + rand(-25, 25),
        vy: rand(-80, -10),
        r: rand(1.1, 2.6),
        life: 1,
      });
    }

    this.thickness = Math.max(0, this.thickness - 0.031);
    this.shaves++;

    if (!this.idle) {
      const now = this.t;
      if (now - this.lastSliceSfx > 0.05) {
        this.lastSliceSfx = now;
        this.audio?.soapSlice();
        this.haptic?.('slice');
        emit(this, 'slice', { x: this.bladeX || b.cx, y: b.y + b.h * 0.4, power: 0.7 });
      }
    }

    if (this.thickness <= 0.04) {
      this.phase = 'gone';
      this.goneT = 0;
      this.cutting = false;
      this.bladeX = null;
      if (!this.idle) this.audio?.soapCrumble();
    }
  }

  reset() {
    this.cancelAll();
    this.slices = [];
    this.crumbs = [];
    this.shaves = 0;
    this.thickness = 1;
    this.phase = 'bar';
    this.goneT = 0;
    this.barId++;
    this.sliceMaxR = 0;
  }

  _newBar() {
    this.slices = [];
    this.crumbs = [];
    this.shaves = 0;
    this.thickness = 1;
    this.phase = 'bar';
    this.goneT = 0;
    this.barId++;
    if (!this.idle) this.audio?.uiPop?.();
  }

  /* ── 물리 ───────────────────────────────────────── */
  update(dt) {
    dt = Math.min(dt, 0.034);
    this.t += dt;
    this.glow += ((this.cutting ? 1 : 0) - this.glow) * Math.min(1, dt * 9);

    for (const s of this.slices) {
      if (s.rest) continue;
      s.vy += 780 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.rot += s.vr * dt;
      if (s.x < 10) { s.x = 10; s.vx = Math.abs(s.vx) * 0.4; }
      if (s.x > this.w - 10) { s.x = this.w - 10; s.vx = -Math.abs(s.vx) * 0.4; }

      const floor = this.floorY - (s.r * 0.55);
      if (s.y >= floor) {
        s.y = floor;
        if (Math.abs(s.vy) > 90) {
          s.vy *= -0.28;
          s.vx *= 0.5;
          s.vr *= 0.5;
        } else {
          s.vy = 0;
          s.vx *= 0.72;
          s.vr *= 0.72;
          if (Math.abs(s.vx) < 6) {
            s.rest = true;
            s.vx = 0;
            s.vr = 0;
            s.rot = rand(-0.35, 0.35) + (Math.random() < 0.5 ? 0 : Math.PI);
            s.rx = this.bar.cx + rand(-this.bar.w * 0.42, this.bar.w * 0.42);
            s.ry = floor + rand(-2, 2);
            s.x = s.rx;
            s.y = s.ry;
          }
        }
      }
    }

    for (const c of this.crumbs) {
      c.vy += 900 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.life -= dt * 0.7;
      if (c.y > this.floorY + 4) { c.y = this.floorY + 4; c.vy = 0; c.vx *= 0.6; }
    }
    this.crumbs = this.crumbs.filter((c) => c.life > 0);

    if (this.phase === 'gone') {
      this.goneT += dt;
      if (this.goneT > GONE_WAIT) this._newBar();
    }
  }

  /* ── 렌더 ───────────────────────────────────────── */
  /* ══════════════════════════════════════════════════
     렌더 — 비누 덩어리와 밀려 나온 조각은 오프스크린에 한 번 굽고
     매 프레임 drawImage. 칼날·부스러기만 매 프레임.
     ══════════════════════════════════════════════════ */
  draw(ctx) {
    const b = this.bar;
    if (!b) return;
    const T = this.themeInfo;
    const t0 = (typeof performance !== 'undefined' ? performance.now() : 0);
    this._ensureArt();
    const built = !!this.justBuilt;
    this.justBuilt = false;

    if (this.phase !== 'bar') {
      // 비누가 다 닳았을 때 — 부스러기 자리만 남는다
      softShadow(ctx, b.cx, b.y + b.h + b.wall + 8, b.w * 0.4, 14, 0.10);
    } else {
      const shrink = 1 - (1 - this.thickness) * 0.30;
      const bw = b.w * (0.72 + shrink * 0.28);
      const bh = b.h * (0.55 + shrink * 0.45);
      const x = b.cx - bw / 2;
      const y = b.y + (b.h - bh) * 0.5;
      const wall = b.wall * (0.4 + shrink * 0.6);

      // 바닥 그림자 — 넓게 퍼지는 접지 + 덩어리 바로 아래
      softShadow(ctx, b.cx, y + bh + wall + 16, bw * 0.46, 19, 0.19);
      softShadow(ctx, b.cx, y + bh + wall + 5, bw * 0.38, 10, 0.16);

      // 덩어리 (정적 텍스처를 남은 크기로 늘려 그린다)
      if (this.barLayer) {
        ctx.drawImage(this.barLayer.canvas, x, y, bw, bh + wall);
      } else {
        ctx.fillStyle = T.top2;
        roundRect(ctx, x, y, bw, bh + wall, bh * 0.30);
        ctx.fill();
      }

      // 자른 자리(오른쪽)의 단면 — 닳을수록 두꺼워진다
      if (this.thickness < 0.98) {
        ctx.save();
        roundRect(ctx, x, y, bw, bh, bh * 0.34);
        ctx.clip();
        const cutW = (1 - this.thickness) * bw * 0.3;
        const cg = ctx.createLinearGradient(x + bw - cutW, y, x + bw, y);
        cg.addColorStop(0, rgba(T.deep, 0));
        cg.addColorStop(1, rgba(T.deep, 0.30));
        ctx.fillStyle = cg;
        ctx.fillRect(x + bw - cutW, y, cutW, bh);
        ctx.restore();
      }

      // 젖은 비누 광 — 디자인 gloss만큼 밝아진다
      const P = SOAP_STYLE[ART.variant] || SOAP_STYLE.B;
      const gloss = clamp((T.gloss ?? 1) * P.gloss, 0.6, 1.6);
      ctx.save();
      roundRect(ctx, x, y, bw, bh, bh * 0.34);
      ctx.clip();
      const sh = ctx.createLinearGradient(x + bw * 0.05, y, x + bw * 0.55, y + bh);
      sh.addColorStop(0, `rgba(255,255,255,${0.55 * gloss})`);
      sh.addColorStop(0.40, 'rgba(255,255,255,0.08)');
      sh.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sh;
      ctx.fillRect(x, y, bw, bh);
      // 반투명 왁스 광 — 안쪽에서 번지는 밝음
      const wax = ctx.createRadialGradient(x + bw * 0.34, y + bh * 0.30, 2, x + bw * 0.34, y + bh * 0.30, bw * 0.46);
      wax.addColorStop(0, `rgba(255,255,255,${0.30 * gloss * P.wax})`);
      wax.addColorStop(0.55, `rgba(255,255,255,${0.08 * gloss})`);
      wax.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = wax;
      ctx.fillRect(x, y, bw, bh);
      // 테두리
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1.5;
      roundRect(ctx, x + 0.8, y + 0.8, bw - 1.6, bh - 1.6, bh * 0.34);
      ctx.stroke();
      ctx.restore();

      // 칼날
      if (this.cutting && this.bladeX != null) {
        this._drawBlade(ctx, this.bladeX, y, bh, wall, T);
      }
    }

    // 쌓인 조각
    for (const s of this.slices) this._drawSlice(ctx, s, T);

    // 부스러기
    for (const c of this.crumbs) {
      ctx.save();
      ctx.globalAlpha = clamp(c.life, 0, 1) * 0.85;
      ctx.fillStyle = T.crumb;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // 다 닳았을 때 안내
    if (this.phase === 'gone') {
      const a = clamp(this.goneT * 4, 0, 1);
      const fs = Math.max(11, Math.min(15, this.w * 0.036));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `800 ${fs}px -apple-system,"Apple SD Gothic Neo","Noto Sans KR",system-ui,sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const label = '새 비누 준비!';
      const tw = ctx.measureText(label).width + 28;
      const ly = this.bar.cy + 8;
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      roundRect(ctx, this.w / 2 - tw / 2, ly - fs, tw, fs * 2, fs);
      ctx.fill();
      ctx.fillStyle = this.themeInfo.deep;
      ctx.fillText(label, this.w / 2, ly + 1);
      ctx.restore();
    }

    if (t0 && !built) {
      const dt = performance.now() - t0;
      this.drawMs = this.drawMs ? this.drawMs * 0.9 + dt * 0.1 : dt;
    }
  }

  /* ── 정적 아트 레이어 ─────────────────────────────── */
  _ensureArt() {
    const b = this.bar;
    if (!b || !this.w) return;
    const key = `${ART.variant}|${this.theme}|${Math.round(b.w)}x${Math.round(b.h + b.wall)}`;
    if (key === this._artKey && this.barLayer) return;
    this._artKey = key;
    const t0 = (typeof performance !== 'undefined' ? performance.now() : 0);
    const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
    const ss = clamp(dpr, 2, 3) * 1.15;

    const W = b.w, H = b.h + b.wall;
    this.barLayer = this.barLayer || createLayer();
    this._paintBar(resizeLayer(this.barLayer, W, H, ss), W, H, b.h, b.wall, ss);

    this._buildSliceSprite();
    if (t0) {
      this.lastBuildMs = performance.now() - t0;
      this.builds += 1;
    }
    this.justBuilt = true;
  }

  _paintBar(ctx, W, H, bh, wall, ss) {
    const T = this.themeInfo;
    const P = SOAP_STYLE[ART.variant] || SOAP_STYLE.B;
    const gloss = clamp((T.gloss ?? 1) * P.gloss, 0.6, 1.6);
    const rad = bh * 0.34;

    // 앞면(두께)
    const wg = ctx.createLinearGradient(0, bh * 0.55, 0, H);
    wg.addColorStop(0, shade(T.wall, 0.06));
    wg.addColorStop(0.45, T.wall);
    wg.addColorStop(1, shade(T.wall, -0.16));
    ctx.fillStyle = wg;
    roundRect(ctx, 0, bh * 0.55, W, bh * 0.45 + wall, bh * 0.30);
    ctx.fill();
    // 두께 앞면의 좌우 명암 · 접지 그늘 (둥근 모서리 안쪽으로만)
    ctx.save();
    roundRect(ctx, 0, bh * 0.55, W, bh * 0.45 + wall, bh * 0.30);
    ctx.clip();
    const side = ctx.createLinearGradient(0, 0, W, 0);
    side.addColorStop(0, 'rgba(255,255,255,0.22)');
    side.addColorStop(0.18, 'rgba(255,255,255,0)');
    side.addColorStop(0.82, rgba(T.deep, 0.05));
    side.addColorStop(1, rgba(T.deep, 0.16));
    ctx.fillStyle = side;
    ctx.fillRect(0, bh * 0.55, W, bh * 0.45 + wall);
    const foot = ctx.createLinearGradient(0, H - wall * 0.55, 0, H);
    foot.addColorStop(0, rgba(T.deep, 0));
    foot.addColorStop(1, rgba(T.deep, 0.20));
    ctx.fillStyle = foot;
    ctx.fillRect(0, H - wall * 0.55, W, wall * 0.55);
    ctx.restore();

    // 윗면
    const tg = ctx.createLinearGradient(0, 0, W * 0.35, bh);
    tg.addColorStop(0, T.top1);
    tg.addColorStop(0.45, T.top2);
    tg.addColorStop(1, T.top3);
    ctx.fillStyle = tg;
    roundRect(ctx, 0, 0, W, bh, rad);
    ctx.fill();

    ctx.save();
    roundRect(ctx, 0, 0, W, bh, rad);
    ctx.clip();

    // 비눗기 — 위에서 번지는 넓은 빛
    const sheen = ctx.createLinearGradient(0, 0, W * 0.55, bh);
    sheen.addColorStop(0, `rgba(255,255,255,${0.80 * gloss})`);
    sheen.addColorStop(0.42, 'rgba(255,255,255,0.10)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, W, bh);

    // 반투명 왁스 광 — 밀랍을 통과한 빛
    const wax = ctx.createRadialGradient(W * 0.32, bh * 0.32, 2, W * 0.32, bh * 0.32, W * 0.44);
    wax.addColorStop(0, `rgba(255,255,255,${0.34 * gloss * P.wax})`);
    wax.addColorStop(0.5, 'rgba(255,255,255,0.06)');
    wax.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = wax;
    ctx.fillRect(0, 0, W, bh);

    // 좌상단 키 라이트 — 덩어리의 둥근 윗면
    if (T.pat) {
      patternField(ctx, W, bh, {
        kind: T.pat, color: T.patC || '#ffffff', seed: 1500 + this.theme * 11,
        alpha: 0.20, density: 0.75,
      });
    }
    const kl = ctx.createRadialGradient(W * 0.26, bh * 0.18, 2, W * 0.26, bh * 0.18, W * 0.55);
    kl.addColorStop(0, 'rgba(255,255,255,0.42)');
    kl.addColorStop(0.45, 'rgba(255,255,255,0.12)');
    kl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = kl;
    ctx.fillRect(0, 0, W, bh);

    // 오른쪽 아래 그늘 — 덩어리의 둥근 면
    const gs = ctx.createLinearGradient(0, bh * 0.32, 0, bh);
    gs.addColorStop(0, rgba(T.deep, 0));
    gs.addColorStop(1, rgba(T.deep, 0.27 * P.form));
    ctx.fillStyle = gs;
    ctx.fillRect(0, bh * 0.35, W, bh * 0.65);

    // 윗면과 앞면이 만나는 모서리 — 밝은 띠 하나로 두께를 만든다
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(bh * 0.16, bh - 1.2);
    ctx.lineTo(W - bh * 0.16, bh - 1.2);
    ctx.stroke();
    ctx.strokeStyle = rgba(T.deep, 0.10);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(bh * 0.16, bh + 1.4);
    ctx.lineTo(W - bh * 0.16, bh + 1.4);
    ctx.stroke();
    ctx.restore();

    // 파우더 그레인 — 비누의 살짝 거친 결
    const tile = grainTile({ size: 160, cell: clamp(Math.round(ss * 1.3), 2, 8), seed: 311 + this.theme * 9 });
    grainOver(ctx, tile, P.grain, 'overlay');

    // 가운데 각인
    const lw = W * 0.34, lh = bh * 0.30;
    ctx.fillStyle = rgba(T.deep, 0.10);
    ctx.beginPath();
    ctx.ellipse(W / 2, bh * 0.60, lw, lh, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba(T.deep, 0.22);
    ctx.lineWidth = 1.2;
    ctx.stroke();
    const fs = Math.max(8, bh * 0.20);
    ctx.font = `800 ${fs}px -apple-system,"Apple SD Gothic Neo","Noto Sans KR",system-ui,sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = rgba(T.deep, 0.42);
    ctx.fillText('몽글꾹', W / 2, bh * 0.60 + fs * 0.04);
    ctx.restore();

    // 테두리 — 흰 비누에서도 윤곽이 보이게 바깥은 살짝 가라앉은 선, 안쪽은 밝은 선
    ctx.strokeStyle = rgba(T.deep, 0.16);
    ctx.lineWidth = 1.6;
    roundRect(ctx, 0.8, 0.8, W - 1.6, bh - 1.6, rad);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 1.0;
    roundRect(ctx, 2.4, 2.4, W - 4.8, bh - 4.8, Math.max(2, rad - 1.4));
    ctx.stroke();
  }

  _buildSliceSprite() {
    const b = this.bar;
    if (!b) return;
    const T = this.themeInfo;
    const P = SOAP_STYLE[ART.variant] || SOAP_STYLE.B;
    const gloss = clamp((T.gloss ?? 1) * P.gloss, 0.6, 1.6);
    const r0 = b.h * SLICE_R;
    const th0 = r0 * 0.48;
    const pad = r0 * 0.5;
    const size = (r0 + pad) * 2;
    const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
    const ss = clamp(dpr, 2, 3) * 1.1;
    const c = document.createElement('canvas');
    c.width = Math.ceil(size * ss);
    c.height = Math.ceil(size * ss);
    const x = c.getContext('2d');
    x.setTransform(ss, 0, 0, ss, 0, 0);
    x.translate(size / 2, size / 2);
    x.scale(1, 0.82);

    const g = x.createLinearGradient(-r0, -r0, r0, r0);
    g.addColorStop(0, '#fffefb');
    g.addColorStop(0.45, T.top2);
    g.addColorStop(1, shade(T.top3, -0.10));
    x.fillStyle = g;

    // 말린 비누 리본 — 바깥 호와 안쪽 호를 잇는 초승달
    const ribbon = () => {
      x.beginPath();
      x.arc(0, 0, r0, Math.PI * 0.92, Math.PI * 2.12, false);
      x.arc(0, 0, r0 - th0, Math.PI * 2.12, Math.PI * 0.92, true);
      x.closePath();
    };
    ribbon();
    x.fill();
    x.strokeStyle = rgba(T.deep, 0.22);
    x.lineWidth = 0.9;
    x.stroke();

    // 리본 하이라이트
    x.strokeStyle = `rgba(255,255,255,${clamp(0.9 * gloss, 0, 1)})`;
    x.lineWidth = Math.max(0.7, th0 * 0.3);
    x.beginPath();
    x.arc(0, 0, r0 - th0 * 0.42, Math.PI * 1.0, Math.PI * 2.05);
    x.stroke();

    // 말린 끝 — 리본이 감긴 부분
    const ea = Math.PI * 0.92;
    const ex = Math.cos(ea) * (r0 - th0 * 0.5);
    const ey = Math.sin(ea) * (r0 - th0 * 0.5);
    x.fillStyle = shade(T.top3, 0.02);
    x.beginPath();
    x.arc(ex, ey, th0 * 0.52, 0, TAU);
    x.fill();
    x.strokeStyle = rgba(T.deep, 0.18);
    x.lineWidth = 0.8;
    x.stroke();
    x.strokeStyle = 'rgba(255,255,255,0.85)';
    x.lineWidth = Math.max(0.7, th0 * 0.2);
    x.beginPath();
    x.arc(ex - th0 * 0.14, ey - th0 * 0.14, th0 * 0.26, Math.PI * 0.8, Math.PI * 1.9);
    x.stroke();

    // 두께 그림자 (아래쪽)
    x.save();
    ribbon();
    x.clip();
    const dsg = x.createLinearGradient(0, -r0, 0, r0);
    dsg.addColorStop(0, 'rgba(255,255,255,0)');
    dsg.addColorStop(1, rgba(T.deep, 0.18));
    x.fillStyle = dsg;
    x.fillRect(-r0, -r0, r0 * 2, r0 * 2);
    x.restore();

    this.sliceSpr = { canvas: c, r0, size };
  }

  _drawSlice(ctx, s, T) {
    const spr = this.sliceSpr;
    if (!spr) return;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.rot);
    ctx.scale(1, 0.82);

    // 바닥에 깔린 조각의 그림자
    if (s.rest) {
      const sg = ctx.createRadialGradient(0, s.r * 0.55, 1, 0, s.r * 0.55, s.r * 0.9);
      sg.addColorStop(0, rgba(T.deep, 0.14));
      sg.addColorStop(1, rgba(T.deep, 0));
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.ellipse(0, s.r * 0.6, s.r * 0.85, s.r * 0.3, 0, 0, TAU);
      ctx.fill();
    }

    const k = s.r / spr.r0;
    const d = spr.size * k;
    ctx.drawImage(spr.canvas, -d / 2, -d / 2, d, d);
    ctx.restore();
  }

  /* 렌더 계측 (진단용) */
  artPerf() {
    return {
      variant: ART.get(),
      theme: this.themeInfo.id,
      canvas: [Math.round(this.w), Math.round(this.h)],
      builds: this.builds,
      lastBuildMs: Math.round(this.lastBuildMs * 100) / 100,
      drawMs: Math.round(this.drawMs * 100) / 100,
      layerPx: this.barLayer ? [this.barLayer.canvas.width, this.barLayer.canvas.height] : null,
      slicePx: this.sliceSpr ? [this.sliceSpr.canvas.width, this.sliceSpr.canvas.height] : null,
      gloss: +(((this.themeInfo.gloss ?? 1) * (SOAP_STYLE[ART.variant] || SOAP_STYLE.B).gloss)).toFixed(2),
    };
  }
  _drawBlade(ctx, x, y, bh, wall, T) {
    ctx.save();
    ctx.globalAlpha = 0.92;
    // 칼날 그림자
    ctx.fillStyle = rgba(T.deep, 0.14);
    ctx.fillRect(x + 2.4, y - 4, 3.4, bh + wall + 8);
    // 칼날 몸체
    const g = ctx.createLinearGradient(x - 2, 0, x + 2, 0);
    g.addColorStop(0, 'rgba(255,255,255,0.98)');
    g.addColorStop(0.45, 'rgba(226,235,245,0.98)');
    g.addColorStop(1, 'rgba(168,186,205,0.95)');
    ctx.fillStyle = g;
    roundRect(ctx, x - 1.8, y - 14, 3.6, bh + wall + 24, 1.8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 0.9;
    ctx.stroke();
    // 칼끝
    ctx.fillStyle = 'rgba(196,210,226,0.95)';
    ctx.beginPath();
    ctx.moveTo(x - 1.8, y + bh + wall + 8);
    ctx.lineTo(x + 1.8, y + bh + wall + 8);
    ctx.lineTo(x, y + bh + wall + 15);
    ctx.closePath();
    ctx.fill();
    // 손잡이 쪽 반짝임
    const a = 0.35 + this.glow * 0.45;
    ctx.globalAlpha = a;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y - 8, 2.4 + this.glow * 1.6, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  debug() {
    let resting = 0;
    for (const s of this.slices) if (s.rest) resting++;
    return {
      type: 'soap',
      theme: this.themeInfo.id,
      shaves: this.shaves,
      slices: this.slices.length,
      resting,
      crumbs: this.crumbs.length,
      thickness: +this.thickness.toFixed(3),
      phase: this.phase,
      cut: this.cutting,
      bladeX: this.bladeX == null ? null : +this.bladeX.toFixed(1),
      presses: this.pressCount,
      barId: this.barId,
      sliceMaxR: this.bar ? +(this.sliceMaxR / this.bar.h).toFixed(3) : 0,
      sliceMaxPx: +this.sliceMaxR.toFixed(1),
      sliceR: this.slices.length ? +(Math.max(...this.slices.map((s) => s.r)) / this.bar.h).toFixed(3) : 0,
      bar: this.bar ? { x: +this.bar.x.toFixed(1), y: +this.bar.y.toFixed(1), w: +this.bar.w.toFixed(1), h: +this.bar.h.toFixed(1) } : null,
      floorY: +this.floorY.toFixed(1),
    };
  }
}
