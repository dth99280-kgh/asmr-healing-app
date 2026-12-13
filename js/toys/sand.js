/* sand.js — 모래 자르기: 키네틱 샌드 높이맵 · 파낸 골과 흘러내리는 입자 */

import {
  roundRect, softShadow, rgba, shade, clamp, rand, lerp, patternField,
  createLayer, resizeLayer, grainTile, grainOver, ART,
} from '../draw.js';
import { emit } from './act.js';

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
  /* v1.3.6 — 이름 붙은 디자인 */
  {
    id: 'seolhwa', name: '설화', swatch: 'linear-gradient(150deg,#fffdf8,#e6ddcd)',
    s1: '#fffdf8', s2: '#f6f1e6', s3: '#e6ddcd', s4: '#cfc3ad', deep: '#a89a82',
    tray1: '#fffdfa', tray2: '#f5efe4', rim: '#e4d9c8', gloss: 1.1,
  },
  {
    id: 'blackhoney', name: '흑당', swatch: 'linear-gradient(150deg,#f2e9e0,#8f6b4f)',
    s1: '#f2e9e0', s2: '#d8c4b2', s3: '#b89478', s4: '#8f6b4f', deep: '#68482f',
    tray1: '#fdf7f0', tray2: '#f0e3d6', rim: '#dfcdbc', gloss: 0.9,
  },
  {
    id: 'goldsand', name: '금및 사구', swatch: 'linear-gradient(150deg,#fff8e6,#d9a95c)',
    s1: '#fff8e6', s2: '#f8e3b4', s3: '#eec985', s4: '#d9a95c', deep: '#a97f39',
    tray1: '#fffdf4', tray2: '#f9eed6', rim: '#ecd9b4', gloss: 1.2,
  },
  /* v1.5.0 2단계 — 모래 새 디자인 4종 (pat = 모래 입자 사이의 결) */
  {
    id: 'night', name: '별밤 모래', swatch: 'linear-gradient(150deg,#eeebff,#8f87c4)',
    s1: '#f2efff', s2: '#ddd8f5', s3: '#c9c2e8', s4: '#a99fd6', deep: '#6f679c',
    tray1: '#f8f6ff', tray2: '#ece8fb', rim: '#d9d2f0', gloss: 1.3,
    pat: 'stars', patC: '#ffffff', bg: 'night',
  },
  {
    id: 'wave', name: '물결 모래', swatch: 'linear-gradient(150deg,#f2fcff,#8fd0e8)',
    s1: '#f4fdff', s2: '#d8f2fb', s3: '#bfe6f2', s4: '#9fd2e0', deep: '#6f9dae',
    tray1: '#f8feff', tray2: '#e8f8fc', rim: '#cfe8f0', gloss: 1.25,
    pat: 'waves', patC: '#ffffff', bg: 'water',
  },
  {
    id: 'apricot', name: '살구 모래', swatch: 'linear-gradient(150deg,#fff8f0,#f7bf93)',
    s1: '#fffaf2', s2: '#ffe9d2', s3: '#f7cfae', s4: '#e8b088', deep: '#b8835e',
    tray1: '#fffdf8', tray2: '#fff0e2', rim: '#efd8c4', gloss: 1.1,
    pat: 'dots', patC: '#ffffff', bg: 'butter',
  },
  {
    id: 'choco', name: '초코 모래', swatch: 'linear-gradient(150deg,#f6e8da,#8a5a3c)',
    s1: '#f8ece0', s2: '#e6cdb6', s3: '#c9a281', s4: '#a87b56', deep: '#6b452b',
    tray1: '#fdf8f2', tray2: '#f2e6da', rim: '#e0cbb8', gloss: 0.95,
    pat: 'flecks', patC: '#6b4526', bg: 'choco',
  },
];

const COLS = 120;
const TAU = Math.PI * 2;

/* v1.4.1 — 다 긁은 뒤 새 모래까지 기다리는 시간 (팝잇·뽁뽁이와 같은 결) */
const SAND_WAIT = 0.9;
const DONE_LABEL_AT = 0.3;
const DONE_RATIO = 0.09;   // 남은 모래가 처음의 9% 이하 + 손가락을 뗐을 때 완료

/* 시안별 모래 재료 — v1.3.7에서 6종에 같은 결(캐시·스페큘러·접지 그림자)을 입힌다 */
const SAND_STYLE = {
  A: { gloss: 0.90, ridge: 0.80, form: 0.70, grain: 0.060, tray: 0.80, spec: 0.80 },
  B: { gloss: 1.10, ridge: 1.00, form: 1.00, grain: 0.045, tray: 1.00, spec: 1.00 },
  C: { gloss: 1.25, ridge: 1.06, form: 1.05, grain: 0.036, tray: 1.05, spec: 1.10 },
};

export class Sand {
  constructor({ audio = null, haptic = null, onAction = null, theme = 0, idle = false } = {}) {
    this.type = 'sand';
    this.themes = SAND_THEMES;
    this.themePanelLabel = '모래 색';
    this.audio = audio;
    this.haptic = haptic;
    this.onAction = onAction;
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
    /* v1.3.6 — 바닥까지 관통하는 모래 자르기 */
    this.cutThrough = 0;      // 이번 세션 최대 관통 비율 (0~1)
    this.splitCount = 1;      // 바닥까지 닿은 골로 나뉜 조각 수
    this.strokeCols = new Set();
    this.strokeMask = new Float32Array(COLS);
    this.strokeDist = 0;
    this.strokeT0 = 0;
    this.slumpT = 0;          // 관통 직후 벽이 사르르 무너지는 시간
    this.pourT = 0;           // 쏟아지는 모래 연출 시간
    this.cutCols = 0;         // 바닥까지 닿은 열 수
    this.cutEver = false;
    this.cutSoundAt = 0;

    /* v1.4.1 — 다 긁으면 다른 장난감처럼 알아서 새 모래 */
    this.doneT = -1;          // -1 = 진행 중, 0부터 완료 뒤 대기 시간
    this.initSum = 0;         // 처음 모래 총량 (remainRatio의 분모)
    this.sandRounds = 1;      // 새 모래가 몇 번째인지

    /* v1.3.7 — 정적 아트 레이어 캐시 */
    this._artKey = '';
    this.trayLayer = null;
    this.sandLayer = null;
    this.builds = 0;
    this.lastBuildMs = 0;
    this.drawMs = 0;
  }

  get themeInfo() { return SAND_THEMES[this.theme]; }

  setTheme(i) {
    this.theme = ((i % SAND_THEMES.length) + SAND_THEMES.length) % SAND_THEMES.length;
    this.grainColor = shade(this.themeInfo.s4, -0.1);
    this.grainLight = shade(this.themeInfo.s1, 0.3);
    this._artKey = '';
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
      this.initSum *= s;   // 완료 대기 중 리사이즈돼도 remainRatio가 흔들리지 않게
    }
    this.grainColor = shade(this.themeInfo.s4, -0.1);
    this.grainLight = shade(this.themeInfo.s1, 0.3);
    this._grainPattern();
    this._artKey = '';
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
    this.initSum = this.heights.reduce((a, v) => a + v, 0);
    this.doneT = -1;
    this.carve = 0;
    this.grains = [];
    this.moves = 0;
    this.grainsTotal = 0;
    this.digTotal = 0;
    this.cutThrough = 0;
    this.splitCount = 1;
    this.cutCols = 0;
    this.cutEver = false;
    this.slumpT = 0;
    this.pourT = 0;
    this.strokeCols.clear();
    this.strokeMask.fill(0);
    this.strokeDist = 0;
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
    // 완료 뒤 대기 중 탭 — 기다리지 않고 새 모래를 바로 준다 (어떤 좌표든)
    if (this.doneT >= 0) {
      this._newSand();
      return true;
    }
    const b = this.bed;
    if (!b) return false;
    if (x < b.x0 - 10 || x > b.x1 + 10 || y < b.top - 10 || y > b.floorY + 10) return false;
    this.pts.set(id, { x: clamp(x, b.x0, b.x1), y: clamp(y, b.top, b.floorY - 4) });
    this.strokeCols.clear();
    this.strokeMask.fill(0);
    this.strokeDist = 0;
    this.strokeT0 = this.t;
    this.strokeH0 = Float32Array.from(this.heights);
    this._carve(x, y, 0.5);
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
    this.strokeDist += dist;
    // v1.3.6 — 손가락이 빠르게 지나가도 칼자국이 끊기지 않도록 4px 단위로 나눠 긋는다
    const steps = Math.min(96, Math.max(1, Math.ceil(dist / 4)));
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

  /** v1.3.6 — 손가락 아래에 좁은 V 단면의 골을 바닥까지 판다.
      이번 stroke가 지나간 열의 단면(mask)을 기억하고, 힘이 실릴수록 그 단면 전체를
      같은 깊이로 내린다. 그래서 가로로 그어도 세로로 그어도 폭이 일정한 칼자국이 난다. */
  _carve(x, y, strength = 1) {
    const b = this.bed;
    if (!b) return;
    const ci = clamp(Math.round(((x - b.x0) / b.w) * (COLS - 1)), 0, COLS - 1);
    // 공중 가드 기준은 '이번 stroke가 시작될 때의 표면'이다.
    // 골이 깊어져 표면이 내려가도 손가락이 계속 자를 수 있어야 관통한다.
    const s0 = this.strokeH0 || this.heights;
    const surf = b.floorY - s0[ci];
    if (y < surf - 30) return;

    // 단면 폭은 예전 reach(COLS*0.045)의 40~60% — 좁은 V
    const W = Math.max(2, Math.round(COLS * 0.026));
    for (let k = -W; k <= W; k++) {
      const i = ci + k;
      if (i < 0 || i >= COLS) continue;
      const f = 1 - Math.abs(k) / (W + 0.5);   // 가운데 1 → 벽 0, 날카로운 V
      if (f > this.strokeMask[i]) this.strokeMask[i] = f;
    }

    // 힘 — 손가락이 더 들어가거나 더 멀리 그을수록 세진다
    const pen = clamp((y - surf) / (b.h * 0.5), 0, 1);
    const reach = Math.min(1, this.strokeDist / 90);
    const power = clamp((0.30 + 0.70 * reach + 0.45 * pen) * strength, 0, 1);

    let moved = 0;
    let bottomed = 0;
    for (let i = 0; i < COLS; i++) {
      const m = this.strokeMask[i];
      if (m <= 0) continue;
      let target = Math.max(0, s0[i] * (1 - power * m));
      // 칼이 충분히 지나간 중심선은 바닥까지 — 밑면이 들쭉날쭉하지 않게
      if (power > 0.75 && m >= 0.55) target = 0;
      else if (target < b.h * 0.04) target = 0;
      if (target < this.heights[i]) {
        moved += this.heights[i] - target;
        this.heights[i] = target;
        this.strokeCols.add(i);
        if (target <= b.h * 0.01) bottomed++;
      }
    }

    this.digTotal += moved;

    // 골이 바닥까지 닿았을 때의 연출 — 모래 쏟아짐 + 낮은 사르르 소리
    if (bottomed > 0) {
      if (!this.cutEver) { this.cutEver = true; }
      this.slumpT = Math.max(this.slumpT, 1.6);
      this.pourT = Math.max(this.pourT, 0.9);
      for (let k = 0; k < 5; k++) {
        this.grains.push({
          x: x + rand(-6, 6),
          y: this.surfaceY(ci) + rand(-2, 4),
          vx: rand(-18, 18),
          vy: rand(-20, 40),
          r: rand(0.8, 1.7),
          life: 1,
          fall: 1,
        });
        this.grainsTotal++;
      }
      if (this.t - this.cutSoundAt > 0.35) {
        this.cutSoundAt = this.t;
        if (!this.idle) {
          if (this.audio?.sandPour) this.audio.sandPour(1);
          else this.audio?.sandCarve();
          this.haptic?.('cut');
        }
        emit(this, 'cut', { x, y, power: clamp(0.5 + pen * 0.5, 0, 1) });
      }
    } else if (moved > 0) {
      if (this.t - (this.lastDigWord || 0) > 0.13) {
        this.lastDigWord = this.t;
        emit(this, 'dig', { x, y, power: clamp(0.45 + pen * 0.5, 0, 1) });
      }
      const n = 2 + Math.floor(Math.random() * 2);
      for (let k = 0; k < n; k++) {
        this.grains.push({
          x: x + rand(-10, 10),
          y: this.surfaceY(ci) + rand(-2, 5),
          vx: rand(-40, 40),
          vy: rand(-66, 5),
          r: rand(0.9, 2.0),
          life: 1,
        });
        this.grainsTotal++;
      }
    }
    if (this.grains.length > 110) this.grains.splice(0, this.grains.length - 110);

    // 이번 세션 최대 관통 비율 — 그은 열 중 가장 깊이 내려간 비율
    let minH = Infinity;
    for (const c of this.strokeCols) minH = Math.min(minH, this.heights[c]);
    if (Number.isFinite(minH) && this.baseH > 0) {
      const ratio = clamp((this.baseH - minH) / this.baseH, 0, 1);
      if (ratio > this.cutThrough) this.cutThrough = ratio;
    }
  }

  reset() {
    this.pts.clear();
    this.grains = [];
    this._initSand();   // doneT도 함께 -1로 돌아간다
  }

  /* v1.4.1 — 새 모래 (테마·아트 캐시는 그대로) */
  _newSand() {
    this._initSand();
    this.sandRounds++;
  }

  /** 남은 모래 비율 (처음 총량 대비) */
  remainRatio() {
    if (!this.initSum) return 1;
    let s = 0;
    for (let i = 0; i < COLS; i++) s += this.heights[i] || 0;
    return s / this.initSum;
  }

  /* ── 물리 ───────────────────────────────────────── */
  update(dt) {
    dt = Math.min(dt, 0.034);
    this.t += dt;
    if (!this.heights.length) return;
    const b = this.bed;

    // 완료 — 다 긁었고 손가락이 하나도 닿아 있지 않을 때. 0.9초 뒤 새 모래.
    if (this.doneT >= 0) {
      this.doneT += dt;
      if (this.doneT >= SAND_WAIT) this._newSand();
    } else if (this.pts.size === 0 && this.remainRatio() <= DONE_RATIO) {
      this.doneT = 0;
      if (!this.idle) { this.audio?.uiPop?.(); this.haptic?.('soft'); }
    }

    // 골(바닥까지 판 자리) 옆인지 — 이웃 열이 바닥에 닿았는지로 본다
    const floorEps = b.h * 0.02;
    const voidCol = this._voidCol || (this._voidCol = new Uint8Array(COLS));
    for (let i = 0; i < COLS; i++) voidCol[i] = this.heights[i] <= floorEps ? 1 : 0;
    const nearVoid = (i) => voidCol[i] || (i > 0 && voidCol[i - 1]) || (i < COLS - 1 && voidCol[i + 1]);

    // 안식각 — 경사가 급한 곳의 모래가 이웃으로 흘러내린다.
    // 골 옆 벽은 젖은 모래처럼 응집력으로 버티고, 아주 조금씩만 무너진다.
    const slope = b.h * 0.0065;
    const hold = b.h * 0.075;
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < COLS - 1; i++) {
        const d = this.heights[i] - this.heights[i + 1];
        const wall = nearVoid(i) || nearVoid(i + 1);
        const allow = wall ? hold : slope;
        if (!wall && Math.abs(d) > allow) {
          // 골 옆 벽은 안식각으로 흘리지 않는다 — 틈이 메워지면 두 조각이 다시 붙는다.
          // 벽의 사르르 무너짐은 아래 _slump 가 윗부분만 조금씩 깎아 만든다.
          const tr = (Math.abs(d) - allow) * 0.24;
          if (d > 0) { this.heights[i] -= tr; this.heights[i + 1] += tr; }
          else { this.heights[i] += tr; this.heights[i + 1] -= tr; }
        }
      }
    }

    // 아주 약한 확산 — 골 옆은 건드리지 않는다(관통한 틈이 메워지지 않게)
    const keep = this._keep || (this._keep = new Float32Array(COLS));
    for (let i = 0; i < COLS; i++) keep[i] = this.heights[i];
    for (let i = 1; i < COLS - 1; i++) {
      if (nearVoid(i)) { this.heights[i] = keep[i]; continue; }
      this.heights[i] = keep[i] * 0.988 + (keep[i - 1] + keep[i + 1]) * 0.006;
    }

    // 관통 직후 — 벽 위쪽이 사르르 무너져 내리며 입자가 떨어진다
    if (this.slumpT > 0) {
      this.slumpT = Math.max(0, this.slumpT - dt);
      const bite = b.h * 0.055 * dt;
      for (let i = 0; i < COLS; i++) {
        if (this.heights[i] <= floorEps * 2) continue;
        const leftVoid = i > 0 && voidCol[i - 1];
        const rightVoid = i < COLS - 1 && voidCol[i + 1];
        if (!leftVoid && !rightVoid) continue;
        const take = Math.min(bite, this.heights[i] - floorEps * 2);
        this.heights[i] -= take;
        if (Math.random() < 0.08) {
          this.grains.push({
            x: b.x0 + (i / (COLS - 1)) * b.w + rand(-2, 2),
            y: this.surfaceY(i) + rand(-1, 2),
            vx: rand(-14, 14), vy: rand(-6, 20),
            r: rand(0.7, 1.5), life: 1, fall: 1,
          });
          this.grainsTotal++;
        }
      }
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
        // 바닥까지 파인 골로 떨어진 모래는 틈을 메우지 않고 아래로 흘러 사라진다
        if (this.heights[i] > floorEps) this.heights[i] = Math.min(this.maxH, this.heights[i] + 0.03);
        g.life = 0;
      }
      g.life -= dt * 0.12;
    }
    this.grains = this.grains.filter((g) => g.life > 0);

    let maxDip = 0;
    let cutCols = 0;
    let pieces = 0;
    let inPiece = false;
    for (let i = 0; i < COLS; i++) {
      maxDip = Math.max(maxDip, this.baseH - this.heights[i]);
      const solid = this.heights[i] > floorEps;
      if (!solid) cutCols++;
      if (solid && !inPiece) { pieces++; inPiece = true; }
      else if (!solid) inPiece = false;
    }
    this.carve = Math.max(0, maxDip);
    this.cutCols = cutCols;
    this.splitCount = pieces;
  }

  /* ── 렌더 ───────────────────────────────────────── */
  /* ══════════════════════════════════════════════════
     렌더 — 트레이·안쪽 벽·모래 바탕 텍스처는 한 번만 굽고
     매 프레임 drawImage. 표면선·골 그늘·입자만 매 프레임.
     ══════════════════════════════════════════════════ */
  draw(ctx) {
    const b = this.bed;
    if (!b || !this.heights.length) return;
    const T = this.themeInfo;
    const t0 = (typeof performance !== 'undefined' ? performance.now() : 0);
    this._ensureArt();
    const built = !!this.justBuilt;
    this.justBuilt = false;
    const P = SAND_STYLE[ART.variant] || SAND_STYLE.B;
    const gloss = clamp((T.gloss ?? 1) * P.gloss, 0.6, 1.6);

    // 트레이 그림자
    softShadow(ctx, (b.x0 + b.x1) / 2, b.floorY + 18, b.w * 0.5, 16, 0.14);
    softShadow(ctx, (b.x0 + b.x1) / 2, b.floorY + 6, b.w * 0.46, 9, 0.12);

    // 트레이 + 안쪽 벽 (정적)
    if (this.trayLayer) {
      ctx.drawImage(this.trayLayer.canvas, b.x0 - 13, b.top - 16, b.w + 26, b.h + 34);
    }

    // 모래가 고인 영역
    ctx.save();
    roundRect(ctx, b.x0, b.top, b.w, b.h, 20);
    ctx.clip();

    // 모래 표면
    ctx.beginPath();
    ctx.moveTo(b.x0, b.floorY + 2);
    for (let i = 0; i < COLS; i++) {
      const x = b.x0 + (i / (COLS - 1)) * b.w;
      ctx.lineTo(x, this.surfaceY(i));
    }
    ctx.lineTo(b.x1, b.floorY + 2);
    ctx.closePath();

    // 모래 바탕 텍스처 (그라데이션 + 입자 + 층)
    if (this.sandLayer) {
      ctx.save();
      ctx.clip();
      ctx.drawImage(this.sandLayer.canvas, b.x0, b.top, b.w, b.h);
      ctx.restore();
    } else {
      const sg = ctx.createLinearGradient(0, b.top + b.h * 0.25, 0, b.floorY);
      sg.addColorStop(0, T.s2);
      sg.addColorStop(0.6, T.s3);
      sg.addColorStop(1, T.s4);
      ctx.fillStyle = sg;
      ctx.fill();
    }

    // 표면 바로 아래 깊이감
    let topY = b.floorY;
    for (let i = 0; i < COLS; i++) topY = Math.min(topY, this.surfaceY(i));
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

    // 표면의 젖은 광 — 디자인 gloss만큼 밝아진다 (넓고 부드럽게)
    if (gloss > 0.7) {
      ctx.beginPath();
      for (let i = 0; i < COLS; i++) {
        const x = b.x0 + (i / (COLS - 1)) * b.w;
        const y = this.surfaceY(i) + 2.4;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = `rgba(255,255,255,${0.10 * gloss * P.spec})`;
      ctx.lineWidth = Math.max(3, b.h * 0.022);
      ctx.stroke();
    }

    // 능선에 돌는 빛 — 눈(雪)처럼 보이지 않도록 순백 대신 따뜻한 모래빛
    ctx.beginPath();
    for (let i = 0; i < COLS; i++) {
      const x = b.x0 + (i / (COLS - 1)) * b.w;
      const y = this.surfaceY(i) - 1.5;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = rgba(T.s1, 0.34 * P.ridge);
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
    lineG.addColorStop(0, rgba(T.s1, 0.55));
    lineG.addColorStop(0.5, rgba(shade(T.s1, 0.25), 0.92));
    lineG.addColorStop(1, rgba(T.s1, 0.55));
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

    ctx.restore();

    // 다 긁었을 때의 안내 — 흰 알약 + 테마 잉크 (빈 트레이 바닥 위에 놓는다)
    if (this.doneT >= 0) {
      const a = clamp(this.doneT * 2.2, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      const label = this.doneT > DONE_LABEL_AT ? '새 모래 준비!' : '다 긁었어요!';
      const fs = Math.max(11, Math.min(15, this.w * 0.036));
      ctx.font = `800 ${fs}px -apple-system,"Apple SD Gothic Neo","Noto Sans KR",system-ui,sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const tw = ctx.measureText(label).width + 30;
      // 트레이 안 바닥 위 — 아래로 매달리지 않아 320·가로에서도 트레이 밖으로 넘치지 않는다
      const ly = b.floorY - fs - 8;
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      roundRect(ctx, this.w / 2 - tw / 2, ly - fs, tw, fs * 2, fs);
      ctx.fill();
      ctx.fillStyle = shade(T.deep, -0.25);
      ctx.fillText(label, this.w / 2, ly + 0.5);
      ctx.restore();
    }

    if (t0 && !built) {
      const dt = performance.now() - t0;
      this.drawMs = this.drawMs ? this.drawMs * 0.9 + dt * 0.1 : dt;
    }
  }

  /* ── 정적 아트 레이어 ─────────────────────────────── */
  _ensureArt() {
    const b = this.bed;
    if (!b || !this.w) return;
    const key = `${ART.variant}|${this.theme}|${Math.round(b.w)}x${Math.round(b.h)}`;
    if (key === this._artKey && this.trayLayer && this.sandLayer) return;
    this._artKey = key;
    const t0 = (typeof performance !== 'undefined' ? performance.now() : 0);
    const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
    const ss = clamp(dpr, 2, 3) * 1.1;

    const TW = b.w + 26, TH = b.h + 34;
    this.trayLayer = this.trayLayer || createLayer();
    this._paintTray(resizeLayer(this.trayLayer, TW, TH, ss), TW, TH, ss);

    this.sandLayer = this.sandLayer || createLayer();
    this._paintSand(resizeLayer(this.sandLayer, b.w, b.h, ss), b.w, b.h, ss);

    if (t0) {
      this.lastBuildMs = performance.now() - t0;
      this.builds += 1;
    }
    this.justBuilt = true;
  }

  _paintTray(ctx, w, h, ss) {
    const b = this.bed;
    const T = this.themeInfo;
    const P = SAND_STYLE[ART.variant] || SAND_STYLE.B;
    const ox = 13, oy = 16;   // 트레이 원점 (베드 기준 오프셋)
    const rad = 28;

    // 트레이
    const tg = ctx.createLinearGradient(0, 0, 0, h);
    tg.addColorStop(0, T.tray1);
    tg.addColorStop(1, T.tray2);
    ctx.fillStyle = tg;
    roundRect(ctx, 0, 0, w, h, rad);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // 트레이 상단 하이라이트 · 하단 접지 그늘
    ctx.save();
    roundRect(ctx, 0, 0, w, h, rad);
    ctx.clip();
    const tl = ctx.createLinearGradient(0, 0, 0, h * 0.18);
    tl.addColorStop(0, `rgba(255,255,255,${0.5 * P.tray})`);
    tl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = tl;
    ctx.fillRect(0, 0, w, h * 0.18);
    const tb = ctx.createLinearGradient(0, h * 0.86, 0, h);
    tb.addColorStop(0, rgba(T.rim, 0));
    tb.addColorStop(1, rgba(T.rim, 0.30 * P.form));
    ctx.fillStyle = tb;
    ctx.fillRect(0, h * 0.86, w, h * 0.14);
    ctx.restore();

    // 안쪽 벽 (모래 위 빈 공간)
    ctx.save();
    roundRect(ctx, ox, oy, b.w, b.h, 20);
    ctx.clip();
    const wall = ctx.createLinearGradient(0, oy, 0, oy + b.h);
    wall.addColorStop(0, shade(T.tray2, -0.04));
    wall.addColorStop(0.6, T.tray2);
    wall.addColorStop(1, shade(T.tray2, -0.10));
    ctx.fillStyle = wall;
    ctx.fillRect(ox, oy, b.w, b.h);

    // 안쪽 벽의 결
    ctx.strokeStyle = rgba(T.rim, 0.22);
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const yy = oy + (b.h / 4) * i * 0.55;
      ctx.beginPath();
      ctx.moveTo(ox, yy);
      ctx.lineTo(ox + b.w, yy + 1.5);
      ctx.stroke();
    }

    // 위쪽 벽 그늘
    const edge = ctx.createLinearGradient(0, oy, 0, oy + b.h * 0.10);
    edge.addColorStop(0, rgba(T.deep, 0.16));
    edge.addColorStop(1, rgba(T.deep, 0));
    ctx.fillStyle = edge;
    ctx.fillRect(ox, oy, b.w, b.h * 0.10);

    // 좌우 벽 그늘
    const lw = ctx.createLinearGradient(ox, 0, ox + 14, 0);
    lw.addColorStop(0, rgba(T.deep, 0.10));
    lw.addColorStop(1, rgba(T.deep, 0));
    ctx.fillStyle = lw;
    ctx.fillRect(ox, oy, 14, b.h);
    const rw = ctx.createLinearGradient(ox + b.w - 14, 0, ox + b.w, 0);
    rw.addColorStop(0, rgba(T.deep, 0));
    rw.addColorStop(1, rgba(T.deep, 0.10));
    ctx.fillStyle = rw;
    ctx.fillRect(ox + b.w - 14, oy, 14, b.h);

    // 트레이 테두리
    roundRect(ctx, ox, oy, b.w, b.h, 20);
    ctx.strokeStyle = rgba(T.deep, 0.18);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  _paintSand(ctx, w, h, ss) {
    const b = this.bed;
    const T = this.themeInfo;
    const P = SAND_STYLE[ART.variant] || SAND_STYLE.B;

    // 모래 바탕 — 위는 밝고 아래로 갈수록 깊은 모래빛
    const sg = ctx.createLinearGradient(0, h * 0.22, 0, h);
    sg.addColorStop(0, T.s2);
    sg.addColorStop(0.24, T.s2);
    sg.addColorStop(0.62, T.s3);
    sg.addColorStop(1, T.s4);
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, w, h);

    // 입자 텍스처
    const pat = ctx.createPattern(this.pattern, 'repeat');
    if (pat) {
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // 아래로 이어지는 결 — 모래 층
    for (let k = 1; k <= 3; k++) {
      const off = h * 0.34 + h * 0.09 * k;
      ctx.beginPath();
      ctx.moveTo(0, off);
      ctx.bezierCurveTo(w * 0.3, off - 3, w * 0.66, off + 3, w, off - 1);
      ctx.strokeStyle = k % 2 ? rgba(T.deep, 0.055) : 'rgba(255,255,255,0.13)';
      ctx.lineWidth = k === 1 ? 1.6 : 1.2;
      ctx.stroke();
    }

    // 깊은 곳의 음영 — 아래로 갈수록 살짝 가라앉는다
    if (T.pat) {
      patternField(ctx, w, h, {
        kind: T.pat, color: T.patC || '#ffffff', seed: 1900 + this.theme * 7,
        alpha: 0.20, density: 0.9, size: 1.3,
      });
    }
    const deep = ctx.createLinearGradient(0, h * 0.55, 0, h);
    deep.addColorStop(0, rgba(T.deep, 0));
    deep.addColorStop(1, rgba(T.deep, 0.12 * P.form));
    ctx.fillStyle = deep;
    ctx.fillRect(0, h * 0.55, w, h * 0.45);

    // 미세 그레인
    const tile = grainTile({ size: 160, cell: clamp(Math.round(ss * 1.4), 2, 8), seed: 521 + this.theme * 7 });
    grainOver(ctx, tile, P.grain, 'overlay');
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
      layerPx: this.trayLayer ? [this.trayLayer.canvas.width, this.trayLayer.canvas.height] : null,
      sandPx: this.sandLayer ? [this.sandLayer.canvas.width, this.sandLayer.canvas.height] : null,
      gloss: +(((this.themeInfo.gloss ?? 1) * (SAND_STYLE[ART.variant] || SAND_STYLE.B).gloss)).toFixed(2),
    };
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
      heights: this.heights.map((v) => +(v / (this.bed ? this.bed.h : 1)).toFixed(3)),
      cutThrough: +this.cutThrough.toFixed(2),
      splitCount: this.splitCount,
      cutCols: this.cutCols,
      maxHeight: +max.toFixed(1),
      minHeight: +minH.toFixed(1),
      surfaceTop: +(this.bed ? this.bed.floorY - max : 0).toFixed(1),
      avgHeight: +(tsum / COLS).toFixed(1),
      grains: this.grains.length,
      grainsTotal: this.grainsTotal,
      moves: this.moves,
      digTotal: +this.digTotal.toFixed(1),
      pointers: this.pts.size,
      remainRatio: +this.remainRatio().toFixed(3),
      doneT: +(this.doneT < 0 ? -1 : this.doneT).toFixed(3),
      done: this.doneT >= 0,
      label: this.doneT >= 0 ? (this.doneT > DONE_LABEL_AT ? '새 모래 준비!' : '다 긁었어요!') : '',
      sandRounds: this.sandRounds,
      bed: this.bed ? {
        x0: +this.bed.x0.toFixed(1), x1: +this.bed.x1.toFixed(1),
        top: +this.bed.top.toFixed(1), floorY: +this.bed.floorY.toFixed(1),
      } : null,
    };
  }
}
