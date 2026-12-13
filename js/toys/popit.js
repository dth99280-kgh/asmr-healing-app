/* popit.js — 팝잇: 실리콘 버블 판 · 눌린 버블이 오목하게 남는다 */

import {
  roundRect, softShadow, rgba, shade, clamp, patternField,
  createLayer, resizeLayer, grainTile, grainOver, ART,
} from '../draw.js';
import { emit } from './act.js';

export const POPIT_THEMES = [
  {
    id: 'peach', name: '복숭아', swatch: 'linear-gradient(150deg,#fff4ea,#ffbf95)',
    board1: '#fff6ee', board2: '#ffd9bf', rim: '#f2b48d',
    bubble1: '#fffdfb', bubble2: '#ffe0c9', bubble3: '#ffbe97', deep: '#e08a5f', ink: '#b06a44',
  },
  {
    id: 'mint', name: '민트', swatch: 'linear-gradient(150deg,#eefffa,#8fe0c9)',
    board1: '#f2fffb', board2: '#c6f2e6', rim: '#93d3c1',
    bubble1: '#ffffff', bubble2: '#d9f8ee', bubble3: '#9de5cf', deep: '#5cb9a0', ink: '#3f8a77',
  },
  {
    id: 'lilac', name: '라일락', swatch: 'linear-gradient(150deg,#f8f4ff,#c3b0f2)',
    board1: '#fbf8ff', board2: '#e2d7fb', rim: '#bda9ea',
    bubble1: '#ffffff', bubble2: '#e8ddff', bubble3: '#c0aaf0', deep: '#8b6ecb', ink: '#6a51a8',
  },
  {
    id: 'butter', name: '버터', swatch: 'linear-gradient(150deg,#fffbea,#ffd98a)',
    board1: '#fffdf2', board2: '#ffecbf', rim: '#e8cd8c',
    bubble1: '#ffffff', bubble2: '#fff3d2', bubble3: '#ffd98e', deep: '#d0a04d', ink: '#9c7430',
  },
  /* v1.3.6 — 이름 붙은 디자인 */
  {
    id: 'bobatea', name: '버블티', swatch: 'linear-gradient(150deg,#fdf6ee,#e8cfb0 55%,#a97c4f)',
    board1: '#fdf6ee', board2: '#e8cfb0', rim: '#cba87f',
    bubble1: '#fffbf4', bubble2: '#e8d3b6', bubble3: '#a97c4f', deep: '#7d5732', ink: '#5c3f24',
  },
  {
    id: 'strawmilk', name: '딸기 우유', swatch: 'linear-gradient(150deg,#fff7fa,#ffaac1)',
    board1: '#fff8fb', board2: '#ffd3e0', rim: '#f0a9bf',
    bubble1: '#ffffff', bubble2: '#ffe1ea', bubble3: '#ffaac1', deep: '#e07d9b', ink: '#b25a77',
  },
  {
    id: 'sodapop', name: '소다 팝', swatch: 'linear-gradient(150deg,#f4fbff,#9fd2f7)',
    board1: '#f6fcff', board2: '#cfe9ff', rim: '#9dc9ef',
    bubble1: '#ffffff', bubble2: '#e2f3ff', bubble3: '#9fd2f7', deep: '#5f9fc9', ink: '#3f759b',
  },
  /* v1.5.0 2단계 — 팝잇 새 디자인 4종 (pat = 판 표면 무늬) */
  {
    id: 'rainbow', name: '무지개', swatch: 'linear-gradient(120deg,#ffd6e6,#ffeaa8 35%,#cfe6ff 68%,#d6f7ea)',
    board1: '#fff8fc', board2: '#ffe6f2', rim: '#f2b8d8',
    bubble1: '#ffffff', bubble2: '#ffe6f2', bubble3: '#f2a9cf', deep: '#c98ab8', ink: '#8f5f86',
    pat: 'stripes', patC: '#ffd6e6', bg: 'rainbow',
  },
  {
    id: 'cherry', name: '체리', swatch: 'linear-gradient(150deg,#fff5f7,#f2607e)',
    board1: '#fff6f8', board2: '#ffd6de', rim: '#f2a9b8',
    bubble1: '#fffdfe', bubble2: '#ffdde4', bubble3: '#ff8fa6', deep: '#c95a72', ink: '#8f3a52',
    pat: 'dots', patC: '#ffffff', bg: 'candy',
  },
  {
    id: 'mintchoco', name: '민트초코', swatch: 'linear-gradient(150deg,#eefbf5,#8fd9c0 62%,#5a3a2c)',
    board1: '#f8fffb', board2: '#d7f2e6', rim: '#a8d9c8',
    bubble1: '#ffffff', bubble2: '#e2faf1', bubble3: '#9de5cf', deep: '#4f9f88', ink: '#3a7a67',
    pat: 'flecks', patC: '#5a3a2c', bg: 'mint',
  },
  {
    id: 'cloud', name: '구름', swatch: 'linear-gradient(150deg,#ffffff,#dbe9fb)',
    board1: '#fffdfe', board2: '#e8eefb', rim: '#c2cfe8',
    bubble1: '#ffffff', bubble2: '#f0f5ff', bubble3: '#cfdcf5', deep: '#8fa2c8', ink: '#5f7196',
    pat: 'dots', patC: '#ffffff', bg: 'clouds',
  },
];

const COLS = 5;
const ROWS = 5;
const TAU = Math.PI * 2;

/* 시안별 실리콘 재료 — v1.3.7에서 6종에 같은 결(캐시·스페큘러·접지 그림자)을 입힌다 */
const POPIT_STYLE = {
  A: { matte: 0.75, form: 0.70, dish: 0.80, grain: 0.055, gloss: 0.90 },
  B: { matte: 1.00, form: 1.00, dish: 1.00, grain: 0.040, gloss: 1.10 },
  C: { matte: 1.05, form: 1.05, dish: 1.05, grain: 0.035, gloss: 1.20 },
};

/* 준비 대기(v1.3.4) — 다 누른 뒤 새 판까지 0.8초(v1.3.3은 2.3초) */
const ALL_WAIT = 0.8;
const PREP_LABEL_AT = 0.35;

export class Popit {
  constructor({ audio = null, haptic = null, onAction = null, theme = 0, idle = false } = {}) {
    this.type = 'popit';
    this.themes = POPIT_THEMES;
    this.themePanelLabel = '실리콘 색';
    this.audio = audio;
    this.haptic = haptic;
    this.onAction = onAction;
    this.idle = idle;
    this.theme = ((theme % POPIT_THEMES.length) + POPIT_THEMES.length) % POPIT_THEMES.length;
    this.cols = COLS;
    this.rows = ROWS;
    this.bubbles = [];
    this.pointers = new Map();
    this.t = 0;
    this.seed = Math.random() * 6.28;
    this.w = 0;
    this.h = 0;
    this.cell = 40;
    this.gap = 8;
    this.ox = 0;
    this.oy = 0;
    this.board = null;
    this.pressCount = 0;
    this.boards = 1;
    this.allT = -1;
    this.flash = 0;

    /* v1.3.7 — 정적 아트 레이어 캐시 */
    this._artKey = '';
    this.boardLayer = null;
    this.sprites = null;
    this.builds = 0;
    this.lastBuildMs = 0;
    this.drawMs = 0;
  }

  get themeInfo() { return POPIT_THEMES[this.theme]; }

  setTheme(i) {
    this.theme = ((i % POPIT_THEMES.length) + POPIT_THEMES.length) % POPIT_THEMES.length;
    this._artKey = '';
  }

  /* ── 배치 ───────────────────────────────────────── */
  layout(w, h) {
    this.w = w; this.h = h;
    const padX = Math.max(16, w * 0.07);
    const padY = Math.max(16, h * 0.06);
    const gap = Math.min(w * 0.021, 11);
    const cell = Math.max(22, Math.min(
      (w - padX * 2 - gap * (COLS - 1)) / COLS,
      (h * 0.72 - padY * 2 - gap * (ROWS - 1)) / ROWS,
    ));
    const totalW = cell * COLS + gap * (COLS - 1);
    const totalH = cell * ROWS + gap * (ROWS - 1);
    const ox = (w - totalW) / 2;
    const oy = (h - totalH) / 2 - h * 0.01;

    this.cell = cell;
    this.gap = gap;
    this.ox = ox;
    this.oy = oy;
    const m = Math.max(12, cell * 0.34);
    this.board = { x: ox - m, y: oy - m, w: totalW + m * 2, h: totalH + m * 2, r: Math.min(totalW, totalH) * 0.17 };
    this._artKey = '';

    const old = this.bubbles;
    this.bubbles = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const i = r * COLS + c;
        const prev = old[i];
        this.bubbles.push({
          i, r, c,
          x: ox + c * (cell + gap) + cell / 2,
          y: oy + r * (cell + gap) + cell / 2,
          rad: cell * 0.455,
          press: prev ? prev.press : 0,
          v: prev ? prev.v : 0,
          popped: prev ? prev.popped : false,
          popT: prev && prev.popped ? 1 : 0,
          popV: 0,
          wob: Math.random() * TAU,
        });
      }
    }
  }
  resize(w, h) { this.layout(w, h); }

  _hit(x, y) {
    for (const b of this.bubbles) {
      if (Math.hypot(x - b.x, y - b.y) <= b.rad * 1.06) return b;
    }
    return null;
  }

  /* ── 입력 ───────────────────────────────────────── */
  pointerDown(id, x, y) {
    // 대기 중 탭 — 기다리지 않고 새 판을 바로 준다
    if (this.allT >= 0 && this.poppedCount() === this.bubbles.length) {
      this.newBoard();
      return true;
    }
    const b = this._hit(x, y);
    if (!b) return false;
    this.pointers.set(id, b);
    this._pop(b, 0.8);
    return true;
  }

  pointerMove(id, x, y) {
    if (!this.pointers.has(id)) return false;
    const b = this._hit(x, y);
    if (b) {
      this.pointers.set(id, b);
      if (!b.popped) this._pop(b, 0.65);
    }
    return true;
  }

  pointerUp(id) {
    if (!this.pointers.has(id)) return false;
    this.pointers.delete(id);
    return true;
  }

  cancelAll() { this.pointers.clear(); }

  _pop(b, power = 1) {
    if (b.popped) return;
    b.popped = true;
    b.popT = 0;
    b.popV = 1.6;
    b.v = 0;
    this.pressCount++;
    if (!this.idle) {
      this.audio?.popitPop(clamp(power + Math.random() * 0.35, 0, 1.4));
      this.haptic?.('pop');
      emit(this, 'pop', { x: b.x, y: b.y, power });
    }
    if (this.poppedCount() === this.bubbles.length) {
      this.allT = 0;
      this.flash = 1;
    }
  }

  poppedCount() {
    let n = 0;
    for (const b of this.bubbles) if (b.popped) n++;
    return n;
  }

  reset() {
    this.pointers.clear();
    this.allT = -1;
    this.flash = 0;
    for (const b of this.bubbles) {
      b.press = 0; b.v = 0; b.popped = false; b.popT = 0; b.popV = 0;
    }
  }

  newBoard() {
    this.reset();
    for (const b of this.bubbles) b.wob = Math.random() * TAU;
    this.boards++;
    if (!this.idle) { this.audio?.uiPop?.(); this.haptic?.('soft'); }
    if (this.boards > 1) emit(this, 'newboard', { x: this.w / 2, y: this.h / 2, power: 0.5 });
  }

  /* ── 물리 ───────────────────────────────────────── */
  update(dt) {
    dt = Math.min(dt, 0.034);
    this.t += dt;
    if (!this.bubbles.length) return;
    const steps = Math.max(1, Math.ceil(dt / 0.007));
    const h = dt / steps;

    for (let s = 0; s < steps; s++) {
      for (const b of this.bubbles) {
        const target = b.popped ? 1 : 0;
        const k = b.popped ? 1150 : 620;
        const c = b.popped ? 30 : 15;
        b.v += (-(b.press - target) * k - b.v * c) * h;
        b.press += b.v * h;
        if (b.press > 1.14) { b.press = 1.14; if (b.v > 0) b.v *= 0.22; }
        if (b.press < -0.1) { b.press = -0.1; if (b.v < 0) b.v *= 0.3; }
      }
    }
    for (const b of this.bubbles) {
      b.popT += b.popV * dt;
      b.popV -= b.popT * 46 * dt + b.popV * 5.5 * dt;
      if (b.popT > 1) { b.popT = 1; if (b.popV > 0) b.popV *= -0.25; }
      if (b.popT < 0) { b.popT = 0; b.popV = 0; }
    }

    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 2.2);
    if (this.allT >= 0 && this.poppedCount() === this.bubbles.length) {
      this.allT += dt;
      if (this.allT > ALL_WAIT) this.newBoard();
    } else {
      this.allT = -1;
    }
  }

  /* ── 렌더 ───────────────────────────────────────── */
  /* ══════════════════════════════════════════════════
     렌더 — 실리콘 판과 버블 25개를 스프라이트로 미리 굽고
     매 프레임 drawImage. 누름 애니메이션만 매 프레임.
     ══════════════════════════════════════════════════ */
  draw(ctx) {
    const { board } = this;
    if (!board || !this.bubbles.length) return;
    const t0 = (typeof performance !== 'undefined' ? performance.now() : 0);
    this._ensureArt();
    const built = !!this.justBuilt;
    this.justBuilt = false;
    const T = this.themeInfo;

    // 판 그림자 — 판이 바닥에 놓인 느낌으로 두 겹
    softShadow(ctx, board.x + board.w / 2, board.y + board.h + 16, board.w * 0.46, 20, 0.15);
    softShadow(ctx, board.x + board.w / 2, board.y + board.h + 8, board.w * 0.40, 11, 0.10);

    if (this.boardLayer) ctx.drawImage(this.boardLayer.canvas, board.x, board.y, board.w, board.h);

    for (const b of this.bubbles) this._drawBubble(ctx, b, T);

    // 다 눌렀을 때 안내
    if (this.allT >= 0 && this.bubbles.every((b) => b.popped)) {
      const a = clamp(this.allT * 2.2, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      const label = this.allT > PREP_LABEL_AT ? '새 판 준비!' : '다 눌렀어요!';
      const fs = Math.max(11, Math.min(15, this.w * 0.036));
      ctx.font = `800 ${fs}px -apple-system,"Apple SD Gothic Neo","Noto Sans KR",system-ui,sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const tw = ctx.measureText(label).width + 30;
      const ly = board.y + board.h + fs + 12;
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      roundRect(ctx, this.w / 2 - tw / 2, ly - fs, tw, fs * 2, fs);
      ctx.fill();
      ctx.fillStyle = T.ink;
      ctx.fillText(label, this.w / 2, ly + 0.5);
      ctx.restore();
    }

    if (this.flash > 0.01) {
      ctx.save();
      ctx.globalAlpha = this.flash * 0.32;
      const fg = ctx.createRadialGradient(this.w / 2, this.oy + (this.cell * ROWS) / 2, 10, this.w / 2, this.oy + (this.cell * ROWS) / 2, board.w * 0.7);
      fg.addColorStop(0, '#ffffff');
      fg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = fg;
      ctx.fillRect(board.x - 20, board.y - 20, board.w + 40, board.h + 40);
      ctx.restore();
    }

    if (t0 && !built) {
      const dt = performance.now() - t0;
      this.drawMs = this.drawMs ? this.drawMs * 0.9 + dt * 0.1 : dt;
    }
  }

  _drawBubble(ctx, b, T) {
    const { x, y, rad } = b;
    const press = clamp(b.press, -0.1, 1.14);
    const spr = this.sprites;
    if (!spr) return;

    // 버블이 앉은 자리 그림자
    ctx.save();
    const sg = ctx.createRadialGradient(x, y + rad * 0.55, rad * 0.3, x, y + rad * 0.55, rad * 1.05);
    sg.addColorStop(0, rgba(T.rim, 0.24 * (1 - press * 0.4)));
    sg.addColorStop(1, rgba(T.rim, 0));
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(x, y + rad * 0.62, rad * 1.0, rad * 0.42, 0, 0, TAU);
    ctx.fill();
    ctx.restore();

    if (!b.popped || press < 0.16) {
      // 솟아오른 무광 돔 — 누를수록 조금 납작해진다
      const s = 1 - press * 0.06;
      const d = spr.size * s;
      ctx.drawImage(spr.up, x - d / 2, y - d / 2 + rad * press * 0.03, d, d);
      if (b.popT > 0 && b.popT < 1) {
        ctx.save();
        ctx.globalAlpha = (1 - b.popT) * 0.8;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, rad * (1 + b.popT * 0.45), 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
    } else {
      // 오목하게 뒤집힌 자리
      const s = 1 - press * 0.02;
      const d = spr.size * s;
      ctx.drawImage(spr.down, x - d / 2, y - d / 2, d, d);
    }
  }

  /* ── 정적 아트 레이어 ─────────────────────────────── */
  _ensureArt() {
    const { board } = this;
    if (!board || !this.bubbles.length || !this.cell) return;
    const key = `${ART.variant}|${this.theme}|${Math.round(this.cell)}|${Math.round(board.w)}x${Math.round(board.h)}|${this.rows}x${this.cols}`;
    if (key === this._artKey && this.boardLayer && this.sprites) return;
    this._artKey = key;
    const t0 = (typeof performance !== 'undefined' ? performance.now() : 0);
    const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
    const ss = clamp(dpr, 2, 3) * 1.1;

    this.boardLayer = this.boardLayer || createLayer();
    this._paintBoard(resizeLayer(this.boardLayer, board.w, board.h, ss), board.w, board.h, ss);

    const r = Math.max(5, this.cell * 0.455);
    this.sprites = this._renderSprites(r, ss);

    if (t0) {
      this.lastBuildMs = performance.now() - t0;
      this.builds += 1;
    }
    this.justBuilt = true;
  }

  _style() {
    return POPIT_STYLE[ART.variant] || POPIT_STYLE.B;
  }

  _paintBoard(ctx, w, h, ss) {
    const T = this.themeInfo;
    const P = this._style();
    const gloss = clamp((T.gloss ?? 1) * P.gloss, 0.6, 1.5);
    const r = this.board.r;

    // 실리콘 판 바탕
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, T.board1);
    bg.addColorStop(0.6, T.board2);
    bg.addColorStop(1, shade(T.board2, -0.06));
    ctx.fillStyle = bg;
    roundRect(ctx, 0, 0, w, h, r);
    ctx.fill();

    ctx.save();
    roundRect(ctx, 0, 0, w, h, r);
    ctx.clip();

    // 무광 실리콘 — 넓고 부드러운 빛, 좁은 반사는 없다
    const sheen = ctx.createLinearGradient(0, 0, w * 0.7, h);
    sheen.addColorStop(0, `rgba(255,255,255,${0.42 * P.matte})`);
    sheen.addColorStop(0.34, 'rgba(255,255,255,0.06)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, w, h * 0.75);

    // 위쪽 가장자리 두께 — 판이 살짝 들어올려진 느낌
    const top = ctx.createLinearGradient(0, 0, 0, h * 0.10);
    top.addColorStop(0, 'rgba(255,255,255,0.55)');
    top.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = top;
    ctx.fillRect(0, 0, w, h * 0.10);

    // 안쪽 테두리 음영
    ctx.strokeStyle = rgba(T.rim, 0.5);
    ctx.lineWidth = 2;
    roundRect(ctx, 5, 5, w - 10, h - 10, r - 3);
    ctx.stroke();

    // 아래쪽 접지 그늘 — 판이 바닥에 닿는 부분
    const foot = ctx.createLinearGradient(0, h * 0.82, 0, h);
    foot.addColorStop(0, rgba(T.deep, 0));
    foot.addColorStop(1, rgba(T.deep, 0.16 * P.form));
    ctx.fillStyle = foot;
    ctx.fillRect(0, h * 0.82, w, h * 0.18);

    // 실리콘 그레인
    if (T.pat) {
      patternField(ctx, w, h, {
        kind: T.pat, color: T.patC || '#ffffff', seed: 1200 + this.theme * 13,
        alpha: T.pat === 'stripes' ? 0.18 : 0.24, density: 0.9,
      });
    }
    const tile = grainTile({ size: 160, cell: clamp(Math.round(ss * 1.4), 2, 8), seed: 211 + this.theme * 7 });
    grainOver(ctx, tile, P.grain, 'overlay');

    // 은은한 넓은 광택 — 디자인별 gloss
    const gl = ctx.createRadialGradient(w * 0.30, h * 0.16, 2, w * 0.30, h * 0.16, w * 0.55);
    gl.addColorStop(0, `rgba(255,255,255,${0.16 * gloss})`);
    gl.addColorStop(0.5, `rgba(255,255,255,${0.05 * gloss})`);
    gl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gl;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();

    // 판 테두리 하이라이트
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.4;
    roundRect(ctx, 0.8, 0.8, w - 1.6, h - 1.6, r);
    ctx.stroke();
  }

  _renderSprites(r, ss) {
    const T = this.themeInfo;
    const P = this._style();
    const gloss = clamp((T.gloss ?? 1) * P.gloss, 0.6, 1.5);
    const size = r * 2.4;
    const mk = () => {
      const c = document.createElement('canvas');
      c.width = Math.ceil(size * ss);
      c.height = Math.ceil(size * ss);
      const x = c.getContext('2d');
      x.setTransform(ss, 0, 0, ss, 0, 0);
      x.translate(size / 2, size / 2);
      return { c, x };
    };

    /* 솟은 돔 — 무광 실리콘 */
    const up = mk();
    {
      const { x } = up;
      const g = x.createRadialGradient(-r * 0.32, -r * 0.38, r * 0.05, 0, 0, r * 1.06);
      g.addColorStop(0, 'rgba(255,255,255,0.92)');
      g.addColorStop(0.32, T.bubble1);
      g.addColorStop(0.74, T.bubble2);
      g.addColorStop(1, T.bubble3);
      x.fillStyle = g;
      x.beginPath();
      x.arc(0, 0, r, 0, TAU);
      x.fill();

      // 아래쪽 두께 그늘 — 돔이 판에 박혀 있는 느낌
      x.save();
      x.beginPath();
      x.arc(0, 0, r, 0, TAU);
      x.clip();
      const sh = x.createLinearGradient(0, r * 0.05, 0, r);
      sh.addColorStop(0, 'rgba(120,80,70,0)');
      sh.addColorStop(1, rgba(T.deep, 0.34 * P.form));
      x.fillStyle = sh;
      x.fillRect(-r, 0, r * 2, r);
      // 위쪽 부드러운 하이라이트
      const hl = x.createRadialGradient(-r * 0.30, -r * 0.42, r * 0.04, -r * 0.30, -r * 0.42, r * 0.78);
      hl.addColorStop(0, `rgba(255,255,255,${0.55 * gloss})`);
      hl.addColorStop(0.5, 'rgba(255,255,255,0.10)');
      hl.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = hl;
      x.fillRect(-r, -r, r * 2, r * 2);
      x.restore();

      // 테두리 — 무광이라 아주 얇고 부드럽게
      x.strokeStyle = `rgba(255,255,255,${0.62 * P.matte})`;
      x.lineWidth = Math.max(1, r * 0.065);
      x.beginPath();
      x.arc(0, 0, r - 0.6, 0, TAU);
      x.stroke();

      // 넓고 흐린 반사 (젖은 하이라이트 아님)
      x.fillStyle = `rgba(255,255,255,${0.30 * gloss})`;
      x.beginPath();
      x.ellipse(-r * 0.30, -r * 0.36, r * 0.26, r * 0.15, -0.55, 0, TAU);
      x.fill();
    }

    /* 오목하게 뒤집힌 자리 — 안쪽 그늘 + 바닥 반사 */
    const down = mk();
    {
      const { x } = down;
      const g = x.createRadialGradient(r * 0.22, r * 0.26, r * 0.05, 0, 0, r * 1.02);
      g.addColorStop(0, shade(T.bubble3, -0.06));
      g.addColorStop(0.55, T.bubble3);
      g.addColorStop(1, shade(T.bubble2, -0.02));
      x.fillStyle = g;
      x.beginPath();
      x.arc(0, 0, r, 0, TAU);
      x.fill();

      x.save();
      x.beginPath();
      x.arc(0, 0, r, 0, TAU);
      x.clip();
      // 위쪽 그늘 — 손가락이 밀고 들어간 오목
      const sh = x.createLinearGradient(0, -r, 0, r * 0.35);
      sh.addColorStop(0, rgba(T.deep, 0.48 * P.dish));
      sh.addColorStop(0.55, rgba(T.deep, 0.16 * P.dish));
      sh.addColorStop(1, 'rgba(120,80,70,0)');
      x.fillStyle = sh;
      x.fillRect(-r, -r, r * 2, r * 1.35);
      // 오목 바닥에 맺힌 빛
      const bl = x.createRadialGradient(0, r * 0.16, r * 0.02, 0, r * 0.16, r * 0.72);
      bl.addColorStop(0, `rgba(255,255,255,${0.34 * gloss})`);
      bl.addColorStop(0.6, 'rgba(255,255,255,0.06)');
      bl.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = bl;
      x.fillRect(-r, -r, r * 2, r * 2);
      x.restore();

      // 테두리 · 아래쪽 밝은 선
      x.strokeStyle = rgba(T.rim, 0.75);
      x.lineWidth = Math.max(1, r * 0.06);
      x.beginPath();
      x.arc(0, 0, r - 0.5, 0, TAU);
      x.stroke();
      x.strokeStyle = 'rgba(255,255,255,0.6)';
      x.lineWidth = Math.max(1, r * 0.07);
      x.beginPath();
      x.arc(0, 0, r * 0.70, Math.PI * 0.15, Math.PI * 0.85);
      x.stroke();

      // 눌린 흔적 점
      x.fillStyle = rgba(T.ink, 0.16);
      x.beginPath();
      x.arc(0, r * 0.06, r * 0.13, 0, TAU);
      x.fill();
    }

    return { up: up.c, down: down.c, size, r };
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
      layerPx: this.boardLayer ? [this.boardLayer.canvas.width, this.boardLayer.canvas.height] : null,
      bubblePx: this.sprites ? [this.sprites.up.width, this.sprites.up.height] : null,
      gloss: +(((this.themeInfo.gloss ?? 1) * this._style().gloss)).toFixed(2),
    };
  }

  debug() {
    const popped = this.poppedCount();
    return {
      type: 'popit',
      theme: this.themeInfo.id,
      cols: this.cols,
      rows: this.rows,
      cell: +this.cell.toFixed(1),
      gap: +this.gap.toFixed(1),
      ox: +this.ox.toFixed(1),
      oy: +this.oy.toFixed(1),
      total: this.bubbles.length,
      popped,
      remaining: this.bubbles.length - popped,
      allPopped: popped === this.bubbles.length,
      boards: this.boards,
      presses: this.pressCount,
      pointers: this.pointers.size,
      maxPress: +Math.max(...this.bubbles.map((b) => b.press)).toFixed(3),
    };
  }
}
