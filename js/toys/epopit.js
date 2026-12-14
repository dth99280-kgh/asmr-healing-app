/* epopit.js — v1.7.0 도파민존 「전자 팝잇」
   불 켜진 버블을 손끝으로 톡톡 눌러 색과 소리를 채운다. 다 채우면 판이 한 번 출렁이며
   새 판이 온다. 버튼(누름)마다 즉시 빛·소리·진동이 붙는 것이 이 놀이의 전부다. */

import { clamp, rand, rgba, softShadow, createLayer, resizeLayer, mulberry } from '../draw.js';

const TAU = Math.PI * 2;
const COLS = 6;
const ROWS = 6;

/* 버블 하나의 색 — 위에서 아래로 무지개 파스텔 */
const TINTS = [
  ['#ffd3e0', '#ff9fbb'], ['#ffe6c8', '#ffb484'], ['#fff6c2', '#ffe07a'],
  ['#d8f5da', '#9fdcae'], ['#d3ecff', '#94c9f2'], ['#e6dbff', '#b9a4ef'],
];

export class EPopit {
  constructor({ audio = null, haptic = null, onAction = null, onHud = null, onDone = null } = {}) {
    this.type = 'epopit';
    this.name = '전자 팝잇';
    this.audio = audio;
    this.haptic = haptic;
    this.onAction = onAction;
    this.onHud = onHud;
    this.onDone = onDone;
    this.w = 0;
    this.h = 0;
    this.layer = createLayer();
    this.baseKey = '';
    this.active = new Map();
    this.reset();
  }

  reset() {
    this.active.clear();
    this.t = 0;
    this.boards = 0;
    this.popped = 0;
    this.cells = [];
    this.sparks = [];
    this.flash = 0;
    this.clearT = -1;
    this.lastIdx = -1;
    this.rndSeed = (Math.random() * 9999) | 0;
    const rnd = mulberry(this.rndSeed);
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        this.cells.push({ r, c, on: 0, pop: 0, ph: rnd() * TAU, tint: (r + c) % TINTS.length });
      }
    }
    this._layout();
    this._hud();
  }

  layout() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20)) return;
    const padTop = Math.max(46, h * 0.075);
    const pad = clamp(Math.min(w, h) * 0.055, 12, 26);
    const boardW = Math.min(w - pad * 2, (h - padTop - pad * 1.6) * 0.92);
    const boardH = Math.min(h - padTop - pad * 1.6, boardW * 1.36);
    this.board = { x: (w - boardW) / 2, y: padTop + (h - padTop - pad * 1.6 - boardH) / 2, w: boardW, h: boardH };
    const cellW = boardW * 0.86 / COLS;
    const cellH = boardH * 0.86 / ROWS;
    this.cellR = Math.min(cellW, cellH) * 0.44;
    this.grid = { x: this.board.x + boardW * 0.07, y: this.board.y + boardH * 0.07, cw: cellW, ch: cellH };
  }

  _layout() { this.layout(); }

  resize(w, h) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this.layout();
    this._paintBase();
    this._hud();
  }

  _hud() {
    if (typeof this.onHud === 'function') {
      this.onHud({
        kind: 'epopit', score: this.popped, unit: '개', combo: 0, hearts: null,
        meta: `한 판 ${this.popped}/${this.cells.length}개 · 판 ${this.boards}회 완료`,
      });
    }
  }

  _paintBase() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20) || !this.board) return;
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key === this.baseKey) return;
    this.baseKey = key;
    const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
    const g = resizeLayer(this.layer, w, h, dpr);
    const bg = g.createLinearGradient(0, 0, w * 0.4, h);
    bg.addColorStop(0, '#f4edff');
    bg.addColorStop(0.5, '#ffeaf4');
    bg.addColorStop(1, '#eef5ff');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    const b = this.board;
    // 기판 그림자
    softShadow(g, b.x + b.w / 2, b.y + b.h * 0.96, b.w * 0.52, b.h * 0.06, 0.26);
    // 기판 — 둥근 판 + 테두리
    const plate = g.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
    plate.addColorStop(0, '#ffffff');
    plate.addColorStop(0.55, '#f7f2ff');
    plate.addColorStop(1, '#e9e1f8');
    g.fillStyle = plate;
    g.beginPath();
    g.roundRect ? g.roundRect(b.x, b.y, b.w, b.h, Math.min(26, b.w * 0.09)) : g.rect(b.x, b.y, b.w, b.h);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.98)';
    g.lineWidth = Math.max(2, b.w * 0.014);
    g.beginPath();
    g.roundRect ? g.roundRect(b.x, b.y, b.w, b.h, Math.min(26, b.w * 0.09)) : g.rect(b.x, b.y, b.w, b.h);
    g.stroke();
    // 안쪽 오목한 홈
    const grid = this.grid;
    const innerW = grid.cw * COLS, innerH = grid.ch * ROWS;
    g.fillStyle = 'rgba(180,164,206,.16)';
    g.beginPath();
    g.roundRect ? g.roundRect(grid.x - 6, grid.y - 6, innerW + 12, innerH + 12, Math.min(20, b.w * 0.05))
      : g.rect(grid.x - 6, grid.y - 6, innerW + 12, innerH + 12);
    g.fill();
    // 위쪽 광택
    g.fillStyle = 'rgba(255,255,255,.55)';
    g.beginPath();
    g.roundRect ? g.roundRect(b.x + b.w * 0.06, b.y + b.h * 0.03, b.w * 0.88, b.h * 0.06, b.h * 0.03)
      : g.rect(b.x + b.w * 0.06, b.y + b.h * 0.03, b.w * 0.88, b.h * 0.06);
    g.fill();
  }

  cellAt(x, y) {
    if (!this.grid) return null;
    const g = this.grid;
    const c = Math.floor((x - g.x) / g.cw);
    const r = Math.floor((y - g.y) / g.ch);
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return null;
    return this.cells[r * COLS + c] || null;
  }

  _hit(x, y, first) {
    const cell = this.cellAt(x, y);
    if (!cell) return false;
    if (cell.on) {
      // 꺼진 버블을 다시 누르면 살짝 흔들림 (오작동 아님을 알린다)
      cell.pop = 0.5;
      if (this.audio) this.audio.epopTick(0.4);
      return false;
    }
    cell.on = 1;
    cell.pop = 1;
    this.popped += 1;
    const idx = this.cells.indexOf(cell);
    this.lastIdx = idx;
    const pitch = ((cell.r + cell.c) % 7) + 1;
    if (this.audio) this.audio.epopBeep(pitch);
    if (this.haptic) this.haptic('pop');
    for (let i = 0; i < 6; i++) {
      if (this.sparks.length > 60) break;
      const a = rand(0, TAU);
      this.sparks.push({
        x: x + Math.cos(a) * this.cellR * 0.5, y: y + Math.sin(a) * this.cellR * 0.5,
        vx: Math.cos(a) * rand(30, 90), vy: Math.sin(a) * rand(30, 90) - 20,
        r: rand(1.2, 3), life: 0, max: rand(0.3, 0.65), tint: cell.tint,
      });
    }
    if (this.onAction) this.onAction(first ? 'pop' : 'pop', { x, y, power: 1 });
    this._hud();
    if (this.popped === this.cells.length) {
      this.flash = 1.2;
      this.clearT = 0;
      this.boards += 1;
      if (this.audio) this.audio.epopClear();
      if (this.haptic) this.haptic('reward');
      if (typeof this.onDone === 'function') this.onDone({ boards: this.boards });
    }
    return true;
  }

  pointerDown(id, x, y) {
    this.active.set(id, { x, y });
    this._hit(x, y, true);
    return true;
  }

  pointerMove(id, x, y) {
    const p = this.active.get(id);
    if (!p) return false;
    p.x = x; p.y = y;
    this._hit(x, y, false);
    return true;
  }

  pointerUp(id) { return this.active.delete(id); }

  update(dt) {
    const d = Math.min(0.05, Math.max(0, dt));
    this.t += d;
    for (const c of this.cells) if (c.pop > 0) c.pop = Math.max(0, c.pop - d * 4);
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life += d;
      s.vy += 150 * d;
      s.x += s.vx * d;
      s.y += s.vy * d;
      if (s.life > s.max) this.sparks.splice(i, 1);
    }
    if (this.flash > 0) this.flash = Math.max(0, this.flash - d * 1.1);
    if (this.clearT >= 0) {
      this.clearT += d;
      if (this.clearT > 0.85) {
        this.clearT = -1;
        this.cells.forEach((c) => { c.on = 0; c.pop = 0; });
        this.popped = 0;
        this._hud();
      }
    }
  }

  draw(ctx) {
    const { w, h } = this;
    if (!(w > 4) || !(h > 4)) return;
    if (this.layer && this.layer.canvas.width > 1) ctx.drawImage(this.layer.canvas, 0, 0, w, h);
    if (!this.grid) return;
    const g = this.grid;
    const R = this.cellR;
    const done = this.clearT >= 0;
    for (const cell of this.cells) {
      const cx = g.x + (cell.c + 0.5) * g.cw;
      const cy = g.y + (cell.r + 0.5) * g.ch;
      const tint = TINTS[cell.tint];
      const pulse = 0.5 + 0.5 * Math.sin(this.t * 2.2 + cell.ph);
      // 홈
      ctx.fillStyle = 'rgba(168,150,196,.20)';
      ctx.beginPath();
      ctx.arc(cx, cy + R * 0.10, R * 1.06, 0, TAU);
      ctx.fill();
      if (cell.on) {
        const glow = done ? 0.6 + 0.4 * Math.sin(this.t * 12 + cell.ph) : 0.5 + 0.3 * pulse;
        const rg = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R * 1.9);
        rg.addColorStop(0, rgba(tint[1], 0.55 * glow));
        rg.addColorStop(1, rgba(tint[1], 0));
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(cx, cy, R * 1.9, 0, TAU);
        ctx.fill();
      }
      // 버블 몸통
      const press = cell.pop * R * 0.10;
      const bg = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.34, R * 0.1, cx, cy, R);
      if (cell.on) {
        bg.addColorStop(0, '#ffffff');
        bg.addColorStop(0.4, tint[0]);
        bg.addColorStop(1, tint[1]);
      } else {
        bg.addColorStop(0, '#ffffff');
        bg.addColorStop(0.55, '#f3eefb');
        bg.addColorStop(1, '#d9cfe9');
      }
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.ellipse(cx, cy + press, R * (1 - cell.pop * 0.05), R * (1 - cell.pop * 0.08), 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = cell.on ? 'rgba(255,255,255,.92)' : 'rgba(255,255,255,.7)';
      ctx.lineWidth = Math.max(1, R * 0.10);
      ctx.beginPath();
      ctx.ellipse(cx, cy + press, R * (1 - cell.pop * 0.05), R * (1 - cell.pop * 0.08), 0, 0, TAU);
      ctx.stroke();
      // 하이라이트
      ctx.fillStyle = cell.on ? 'rgba(255,255,255,.85)' : 'rgba(255,255,255,.75)';
      ctx.beginPath();
      ctx.ellipse(cx - R * 0.28, cy - R * 0.34 + press, R * 0.24, R * 0.16, -0.6, 0, TAU);
      ctx.fill();
      // 전구 점
      if (cell.on) {
        ctx.fillStyle = 'rgba(255,255,255,.95)';
        ctx.beginPath();
        ctx.arc(cx + R * 0.30, cy + R * 0.28 + press, R * 0.12, 0, TAU);
        ctx.fill();
      }
    }
    for (const s of this.sparks) {
      const k = s.life / s.max;
      ctx.fillStyle = rgba(TINTS[s.tint][1], (1 - k) * 0.9);
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * (1 - k * 0.5), 0, TAU);
      ctx.fill();
    }
    if (this.flash > 0) {
      const k = 1 - this.flash / 1.2;
      ctx.save();
      ctx.globalAlpha = (1 - k) * 0.5;
      const fg = ctx.createRadialGradient(w / 2, h * 0.45, 0, w / 2, h * 0.45, Math.max(w, h) * 0.7);
      fg.addColorStop(0, 'rgba(255,248,208,.95)');
      fg.addColorStop(1, 'rgba(255,248,208,0)');
      ctx.fillStyle = fg;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = (1 - k);
      ctx.fillStyle = '#7a5470';
      ctx.font = `900 ${Math.round(Math.max(15, h * 0.028))}px -apple-system, "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('한 판 완성!', w / 2, h * 0.24);
      ctx.restore();
    }
  }

  debug() {
    return {
      type: this.type, boards: this.boards, popped: this.popped, total: this.cells.length,
      on: this.cells.filter((c) => c.on).length, sparks: this.sparks.length,
      cellR: Math.round(this.cellR || 0), active: this.active.size,
      canvas: [Math.round(this.w), Math.round(this.h)],
    };
  }
}
