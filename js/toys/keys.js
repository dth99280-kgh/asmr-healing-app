/* keys.js — v1.8.1 「물방울 키보드」·「고양이 키보드」가 함께 쓰는 키판 엔진
   · 4열 × 3줄 둥근 키. 누르면 키가 꺼지고(눌림), 옆 키로 미끄러지면 그 키로 옮겨 간다.
   · 키마다 다른 음(펜타토닉)을 배정해 소리와 그림이 함께 반응한다.
   · 놓으면 키가 스프링처럼 돌아온다. */

import { clamp, rand, createLayer, resizeLayer, mulberry, roundRect } from '../draw.js';

const TAU = Math.PI * 2;
export const NOTES = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26];   // 펜타토닉(도레미솔라)

export class KeyBoard {
  constructor({ audio = null, haptic = null, onAction = null, onHud = null, onDone = null } = {}) {
    this.type = 'keys';
    this.name = '키보드';
    this.audio = audio;
    this.haptic = haptic;
    this.onAction = onAction;
    this.onHud = onHud;
    this.onDone = onDone;
    this.cols = 4;
    this.rows = 3;
    this.w = 0;
    this.h = 0;
    this.scene = createLayer();
    this.baseKey = '';
    this.active = new Map();
    this.reset();
  }

  reset() {
    this.active.clear();
    this.t = 0;
    this.hits = 0;
    this.holds = 0;
    this.pressed = -1;
    this.fx = [];
    this.keys = [];
    this.rndSeed = (Math.random() * 9999) | 0;
    this._layout();
    this.baseKey = '';
    this._paintScene();
    this._hud();
  }

  _layout() {
    const { w, h } = this;
    const padTop = Math.max(42, h * 0.075);
    const pad = clamp(Math.min(w, h) * 0.055, 10, 26);
    const gap = clamp(Math.min(w, h) * 0.022, 6, 12);
    const boardW = Math.max(20, w - pad * 2);
    const boardH = Math.max(20, h - padTop - pad * 1.6);
    const kw = (boardW - gap * (this.cols - 1)) / this.cols;
    const kh = Math.min(kw * 1.18, (boardH * 0.72 - gap * (this.rows - 1)) / this.rows);
    const gridH = kh * this.rows + gap * (this.rows - 1);
    const top = padTop + (boardH - gridH) * 0.52;
    this.board = { x: pad, y: padTop, w: boardW, h: boardH };
    this.grid = { x: pad, y: top, w: boardW, h: gridH, kw, kh, gap };
    this.keys = [];
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        this.keys.push({
          i: r * this.cols + c, r, c,
          x: pad + c * (kw + gap),
          y: top + r * (kh + gap),
          w: kw,
          h: kh,
          press: 0,
          glow: 0,
          note: NOTES[(r * this.cols + c) % NOTES.length],
        });
      }
    }
  }

  resize(w, h) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this._layout();
    this.baseKey = '';
    this._paintScene();
    this._hud();
  }

  _dpr() { return Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2); }

  _hud() {
    if (typeof this.onHud !== 'function') return;
    this.onHud({
      kind: this.type, score: this.hits, unit: '번', combo: 0, hearts: null,
      meta: this._hudText(),
    });
  }

  _hudText() { return `${this.hits}번 눌렀어요`; }

  _keyAt(x, y) {
    for (const k of this.keys) {
      if (x >= k.x - 2 && x <= k.x + k.w + 2 && y >= k.y - 2 && y <= k.y + k.h + 2) return k;
    }
    return null;
  }

  pointerDown(id, x, y) {
    const k = this._keyAt(x, y);
    if (!k) return false;
    this.active.set(id, k.i);
    this.pressed = k.i;
    this.holds += 1;
    this._press(k, x, y);
    return true;
  }

  pointerMove(id, x, y) {
    const cur = this.active.get(id);
    if (cur == null) return false;
    const k = this._keyAt(x, y);
    if (!k) return true;                    // 키판 사이 — 누름만 유지
    if (k.i === cur) return true;
    // 옆 키로 미끄러지면 그 키를 누른다
    this.active.set(id, k.i);
    this.pressed = k.i;
    this._press(k, x, y);
    return true;
  }

  pointerUp(id) {
    const cur = this.active.get(id);
    const had = this.active.delete(id);
    if (had && this.pressed === cur) this.pressed = -1;
    if (had) this._release(cur);
    return had;
  }

  _press(k, x, y) {
    k.press = 1;
    k.glow = 1;
    this.hits += 1;
    if (this.haptic) this.haptic('press');
    if (this.onAction) this.onAction('press', { x: x || k.x + k.w / 2, y: y || k.y + k.h / 2, power: 0.8 });
    this._onPress(k);
    this._hud();
  }

  _release() { /* 하위 클래스 */ }

  _onPress(k) { /* 하위 클래스 */ }

  _hits(power = 0.6) {
    if (this.onAction) this.onAction('hit', { power });
  }

  update(dt) {
    const d = Math.min(0.05, Math.max(0, dt));
    this.t += d;
    for (const k of this.keys) {
      if (k.press > 0 && k.i !== this.pressed) k.press = Math.max(0, k.press - d * 4.2);
      if (k.glow > 0) k.glow = Math.max(0, k.glow - d * 1.6);
    }
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const p = this.fx[i];
      p.life += d;
      if (p.vy != null) p.vy += (p.g || 1500) * d;
      p.x += (p.vx || 0) * d;
      p.y += (p.vy || 0) * d;
      if (p.life > p.max) this.fx.splice(i, 1);
    }
    this._updateExtra(d);
  }

  _updateExtra() { /* 하위 클래스 */ }

  _paintScene() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20) || !this.board) return;
    const key = `${Math.round(w)}x${Math.round(h)}x${this.type}`;
    if (key === this.baseKey) return;
    this.baseKey = key;
    const g = resizeLayer(this.scene, w, h, this._dpr());
    const rnd = mulberry(this.rndSeed);
    const bg = g.createLinearGradient(0, 0, w * 0.45, h);
    bg.addColorStop(0, this.bgTop);
    bg.addColorStop(0.55, this.bgMid);
    bg.addColorStop(1, this.bgBot);
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 36; i++) {
      g.fillStyle = `rgba(255,255,255,${(0.16 + rnd() * 0.4).toFixed(2)})`;
      g.beginPath();
      g.arc(rnd() * w, rnd() * h, 0.8 + rnd() * 2.4, 0, TAU);
      g.fill();
    }
    this._paintBoard(g, rnd);
  }

  _paintBoard() { /* 하위 클래스 */ }

  draw(ctx) {
    const { w, h } = this;
    if (!(w > 4) || !(h > 4)) return;
    if (this.scene.canvas.width > 1) ctx.drawImage(this.scene.canvas, 0, 0, w, h);
    for (const k of this.keys) this._drawKey(ctx, k);
    this._drawFront(ctx);
  }

  _drawKey() { /* 하위 클래스 */ }
  _drawFront() { /* 하위 클래스 */ }

  debug() {
    return {
      type: this.type, keys: this.keys.length, hits: this.hits, holds: this.holds,
      centers: this.keys.map((k) => [Math.round(k.x + k.w / 2), Math.round(k.y + k.h / 2)]),
      pressed: this.pressed, fx: this.fx.length,
      canvas: [Math.round(this.w), Math.round(this.h)],
    };
  }
}

/* 둥근 키 몸통 — 눌림(press)에 따라 조금 내려앉는다 */
export function keyBody(ctx, k, press, colors) {
  const drop = press * Math.min(7, k.h * 0.16);
  const r = Math.min(k.w, k.h) * 0.22;
  ctx.save();
  // 키 그림자 · 옆면
  ctx.fillStyle = colors.side;
  roundRect(ctx, k.x, k.y + 2.5, k.w, k.h, r);
  ctx.fill();
  // 윗면
  const top = k.y + drop;
  const g = ctx.createLinearGradient(k.x, top, k.x + k.w * 0.4, top + k.h);
  g.addColorStop(0, colors.top);
  g.addColorStop(0.62, colors.mid);
  g.addColorStop(1, colors.bottom);
  ctx.fillStyle = g;
  roundRect(ctx, k.x, top, k.w, k.h, r);
  ctx.fill();
  ctx.strokeStyle = colors.edge;
  ctx.lineWidth = Math.max(1, k.w * 0.018);
  roundRect(ctx, k.x, top, k.w, k.h, r);
  ctx.stroke();
  // 윗면 광
  ctx.save();
  roundRect(ctx, k.x, top, k.w, k.h, r);
  ctx.clip();
  ctx.fillStyle = colors.sheen;
  ctx.beginPath();
  ctx.ellipse(k.x + k.w * 0.26, top + k.h * 0.20, k.w * 0.26, k.h * 0.10, -0.5, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.restore();
  return top;
}

export { rand, TAU };
