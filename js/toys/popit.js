/* popit.js — 팝잇: 실리콘 버블 판 · 눌린 버블이 오목하게 남는다 */

import { roundRect, softShadow, rgba, shade, clamp } from '../draw.js';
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
];

const COLS = 5;
const ROWS = 5;
const TAU = Math.PI * 2;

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
  }

  get themeInfo() { return POPIT_THEMES[this.theme]; }

  setTheme(i) {
    this.theme = ((i % POPIT_THEMES.length) + POPIT_THEMES.length) % POPIT_THEMES.length;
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
  draw(ctx) {
    const { board } = this;
    if (!board || !this.bubbles.length) return;
    const T = this.themeInfo;

    // 판 그림자 · 실리콘 판
    softShadow(ctx, board.x + board.w / 2, board.y + board.h + 16, board.w * 0.46, 20, 0.16);

    const bg = ctx.createLinearGradient(board.x, board.y, board.x, board.y + board.h);
    bg.addColorStop(0, T.board1);
    bg.addColorStop(0.6, T.board2);
    bg.addColorStop(1, shade(T.board2, -0.06));
    ctx.fillStyle = bg;
    roundRect(ctx, board.x, board.y, board.w, board.h, board.r);
    ctx.fill();

    ctx.save();
    roundRect(ctx, board.x, board.y, board.w, board.h, board.r);
    ctx.clip();
    // 판 광택
    const sheen = ctx.createLinearGradient(board.x, board.y, board.x + board.w * 0.7, board.y + board.h);
    sheen.addColorStop(0, 'rgba(255,255,255,0.75)');
    sheen.addColorStop(0.42, 'rgba(255,255,255,0.06)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(board.x, board.y, board.w, board.h * 0.6);
    // 안쪽 테두리 음영
    ctx.strokeStyle = rgba(T.rim, 0.5);
    ctx.lineWidth = 2;
    roundRect(ctx, board.x + 5, board.y + 5, board.w - 10, board.h - 10, board.r - 3);
    ctx.stroke();
    ctx.restore();

    // 판 테두리 하이라이트
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.4;
    roundRect(ctx, board.x + 0.8, board.y + 0.8, board.w - 1.6, board.h - 1.6, board.r);
    ctx.stroke();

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
      ctx.globalAlpha = this.flash * 0.35;
      const fg = ctx.createRadialGradient(this.w / 2, this.oy + (this.cell * ROWS) / 2, 10, this.w / 2, this.oy + (this.cell * ROWS) / 2, board.w * 0.7);
      fg.addColorStop(0, '#ffffff');
      fg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = fg;
      ctx.fillRect(board.x - 20, board.y - 20, board.w + 40, board.h + 40);
      ctx.restore();
    }
  }

  _drawBubble(ctx, b, T) {
    const { x, y, rad } = b;
    const press = clamp(b.press, -0.1, 1.14);
    const depth = rad * 0.20 * press;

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
      // 솟아오른 돔
      const r = rad * (1 - press * 0.05);
      const g = ctx.createRadialGradient(x - r * 0.34, y - r * 0.40, r * 0.06, x, y, r * 1.05);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.36, T.bubble1);
      g.addColorStop(0.78, T.bubble2);
      g.addColorStop(1, T.bubble3);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();

      // 아래쪽 두께 그림자
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.clip();
      const sh = ctx.createLinearGradient(x, y + r * 0.1, x, y + r);
      sh.addColorStop(0, 'rgba(120,80,70,0)');
      sh.addColorStop(1, rgba(T.deep, 0.3));
      ctx.fillStyle = sh;
      ctx.fillRect(x - r, y, r * 2, r);
      ctx.restore();

      // 테두리와 하이라이트
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = Math.max(1, rad * 0.075);
      ctx.beginPath();
      ctx.arc(x, y, r - 0.6, 0, TAU);
      ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.ellipse(x - r * 0.33, y - r * 0.36, r * 0.26, r * 0.16, -0.55, 0, TAU);
      ctx.fill();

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
      const r = rad * (1 - press * 0.02);
      const g = ctx.createRadialGradient(x + r * 0.22, y + r * 0.26, r * 0.05, x, y, r * 1.02);
      g.addColorStop(0, shade(T.bubble3, -0.05));
      g.addColorStop(0.55, T.bubble3);
      g.addColorStop(1, shade(T.bubble2, -0.02));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();

      // 위쪽 그늘 — 들어간 느낌
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.clip();
      const sh = ctx.createLinearGradient(x, y - r, x, y + r * 0.4);
      sh.addColorStop(0, rgba(T.deep, 0.42));
      sh.addColorStop(1, 'rgba(120,80,70,0)');
      ctx.fillStyle = sh;
      ctx.fillRect(x - r, y - r, r * 2, r * 1.4);
      ctx.restore();

      // 테두리 · 바닥 하이라이트
      ctx.strokeStyle = rgba(T.rim, 0.75);
      ctx.lineWidth = Math.max(1, rad * 0.06);
      ctx.beginPath();
      ctx.arc(x, y, r - 0.5, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = Math.max(1, rad * 0.07);
      ctx.beginPath();
      ctx.arc(x, y, r * 0.7, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();

      // 눌린 흔적 점
      ctx.fillStyle = rgba(T.ink, 0.18);
      ctx.beginPath();
      ctx.arc(x, y + r * 0.06, r * 0.13, 0, TAU);
      ctx.fill();
    }

    // 깊이로 인한 미세한 아래 이동
    if (depth > 0.5) {
      ctx.save();
      ctx.globalAlpha = 0.1;
      ctx.fillStyle = T.deep;
      ctx.beginPath();
      ctx.arc(x + rad * 0.05, y + rad * 0.08, rad * 0.95, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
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
