/* jellycut.js — v1.7.0 도파민존 「바다 젤리 썰기」
   파란 젤리 덩어리 위를 주걱으로 밀면 젤리가 말려 얇은 리본이 되고, 컵에 차곡차곡 쌓인다.
   · 젤리는 칼이 지나갈 때마다 흔들리고(눌림·복원), 자른 자리는 서리처럼 하얗게 보인다.
   · 다 썰면 "한 컵 완성" — 컵 개수를 센다. */

import { clamp, rand, rgba, softShadow, createLayer, resizeLayer, mulberry } from '../draw.js';

const TAU = Math.PI * 2;
const GW = 30;
const GH = 13;
const CUT_R = 0.95;        // 격자 셀 반지름 배수
const DONE_AT = 0.94;

const FISH_COLORS = ['#ffb08c', '#ff9fb8', '#ffd08a'];

export class JellyCut {
  constructor({ audio = null, haptic = null, onAction = null, onHud = null, onDone = null } = {}) {
    this.type = 'jellycut';
    this.name = '바다 젤리 썰기';
    this.audio = audio;
    this.haptic = haptic;
    this.onAction = onAction;
    this.onHud = onHud;
    this.onDone = onDone;
    this.w = 0;
    this.h = 0;
    this.scene = createLayer();
    this.jelly = createLayer();
    this.baseKey = '';
    this.active = new Map();
    this.reset();
  }

  reset() {
    this.active.clear();
    this.t = 0;
    this.cups = 0;
    this.pct = 0;
    this.ribbons = [];
    this.done = false;
    this.doneT = -1;
    this.wob = 0;
    this.wobDir = 0;
    this.drag = false;
    this.lastPt = null;
    this.cells = new Float32Array(GW * GH).fill(1);
    this.remain = 1;
    this.lastSound = 0;
    this.rndSeed = (Math.random() * 9999) | 0;
    this._layoutBlock();
    this._paintScene();
    this._paintJelly();
    this._hud();
  }

  _layoutBlock() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20)) {
      this.block = { x: 0, y: 0, w: 1, h: 1 };
      return;
    }
    const padTop = Math.max(48, h * 0.10);
    const pad = clamp(Math.min(w, h) * 0.05, 10, 22);
    const bw = w - pad * 2;
    const bh = Math.min(h * 0.40, bw * 0.78);
    this.block = { x: pad, y: padTop + (h * 0.52 - padTop - bh / 2), w: bw, h: bh };
    this.cup = { x: w * 0.5, y: h - Math.max(46, h * 0.10), w: Math.min(w * 0.40, 190), h: Math.max(56, h * 0.10) };
  }

  resize(w, h) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this._layoutBlock();
    this.baseKey = '';
    this._paintScene();
    this._paintJelly();
    this._hud();
  }

  _hud() {
    if (typeof this.onHud === 'function') {
      this.onHud({
        kind: 'jellycut', score: Math.round(this.pct * 100), unit: '%', combo: 0, hearts: null,
        meta: `${Math.round(this.pct * 100)}% 썰었어요 · 컵 ${this.cups}개`,
      });
    }
  }

  _paintScene() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20)) return;
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key === this.baseKey) return;
    this.baseKey = key;
    const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
    const g = resizeLayer(this.scene, w, h, dpr);
    const bg = g.createLinearGradient(0, 0, w * 0.4, h);
    bg.addColorStop(0, '#eff8ff');
    bg.addColorStop(0.5, '#e8f7fb');
    bg.addColorStop(1, '#fff3ea');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    // 차가운 대리석 카운터
    const top = h * 0.72;
    const counter = g.createLinearGradient(0, top, 0, h);
    counter.addColorStop(0, '#fdfbfe');
    counter.addColorStop(0.4, '#f3eefb');
    counter.addColorStop(1, '#e4dcef');
    g.fillStyle = counter;
    g.fillRect(0, top, w, h - top);
    g.strokeStyle = 'rgba(255,255,255,.95)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, top);
    g.lineTo(w, top);
    g.stroke();
    // 대리석 결
    const rnd = mulberry(11);
    g.strokeStyle = 'rgba(186,172,204,.28)';
    g.lineWidth = 1.2;
    for (let i = 0; i < 7; i++) {
      const y0 = top + (h - top) * (i / 7) + 6;
      g.beginPath();
      g.moveTo(rnd() * w * 0.3, y0);
      g.bezierCurveTo(w * 0.4, y0 - 10, w * 0.6, y0 + 12, w, y0 - 4);
      g.stroke();
    }
    // 도마 그림자
    const b = this.block;
    softShadow(g, b.x + b.w / 2, b.y + b.h + Math.max(6, h * 0.012), b.w * 0.5, b.h * 0.10, 0.24);
    // 도마
    const board = g.createLinearGradient(0, b.y + b.h * 0.6, 0, b.y + b.h + h * 0.05);
    board.addColorStop(0, '#f6e2cc');
    board.addColorStop(1, '#e6c8a8');
    g.fillStyle = board;
    g.beginPath();
    g.roundRect ? g.roundRect(b.x - w * 0.02, b.y + b.h * 0.90, b.w + w * 0.04, b.h * 0.34, Math.min(18, w * 0.05))
      : g.rect(b.x - w * 0.02, b.y + b.h * 0.90, b.w + w * 0.04, b.h * 0.34);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.55)';
    g.lineWidth = Math.max(1.5, w * 0.005);
    g.beginPath();
    g.roundRect ? g.roundRect(b.x - w * 0.02, b.y + b.h * 0.90, b.w + w * 0.04, b.h * 0.34, Math.min(18, w * 0.05))
      : g.rect(b.x - w * 0.02, b.y + b.h * 0.90, b.w + w * 0.04, b.h * 0.34);
    g.stroke();
  }

  _paintJelly() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20)) return;
    const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
    const g = resizeLayer(this.jelly, w, h, dpr);
    g.clearRect(0, 0, w, h);
    const b = this.block;
    const rnd = mulberry(this.rndSeed);
    // 젤리 몸통 — 아래로 갈수록 진한 바다색
    const body = g.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
    body.addColorStop(0, 'rgba(206,244,247,.94)');
    body.addColorStop(0.35, 'rgba(150,224,232,.92)');
    body.addColorStop(0.75, 'rgba(110,205,221,.94)');
    body.addColorStop(1, 'rgba(86,180,204,.96)');
    g.fillStyle = body;
    g.beginPath();
    g.roundRect ? g.roundRect(b.x, b.y, b.w, b.h, Math.min(20, b.w * 0.06)) : g.rect(b.x, b.y, b.w, b.h);
    g.fill();
    // 안에 든 작은 물고기·진주
    for (let i = 0; i < 9; i++) {
      const fx = b.x + b.w * (0.08 + rnd() * 0.84);
      const fy = b.y + b.h * (0.10 + rnd() * 0.80);
      const s = Math.min(b.w, b.h) * (0.035 + rnd() * 0.03);
      const col = FISH_COLORS[i % FISH_COLORS.length];
      g.save();
      g.translate(fx, fy);
      g.rotate(rnd() * TAU);
      g.globalAlpha = 0.9;
      g.fillStyle = col;
      g.beginPath();
      g.ellipse(0, 0, s, s * 0.52, 0, 0, TAU);
      g.fill();
      g.beginPath();
      g.moveTo(-s * 0.9, 0);
      g.lineTo(-s * 1.5, -s * 0.5);
      g.lineTo(-s * 1.5, s * 0.5);
      g.closePath();
      g.fill();
      g.fillStyle = '#5a4a5e';
      g.beginPath();
      g.arc(s * 0.5, -s * 0.1, s * 0.12, 0, TAU);
      g.fill();
      g.restore();
    }
    for (let i = 0; i < 26; i++) {
      g.fillStyle = `rgba(255,255,255,${(0.18 + rnd() * 0.3).toFixed(2)})`;
      g.beginPath();
      g.arc(b.x + b.w * rnd(), b.y + b.h * rnd(), 1 + rnd() * 2.4, 0, TAU);
      g.fill();
    }
    // 윗면 하이라이트
    const shine = g.createLinearGradient(b.x, b.y, b.x, b.y + b.h * 0.42);
    shine.addColorStop(0, 'rgba(255,255,255,.72)');
    shine.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = shine;
    g.beginPath();
    g.roundRect ? g.roundRect(b.x + b.w * 0.03, b.y + b.h * 0.03, b.w * 0.94, b.h * 0.34, Math.min(16, b.w * 0.05))
      : g.rect(b.x + b.w * 0.03, b.y + b.h * 0.03, b.w * 0.94, b.h * 0.34);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.85)';
    g.beginPath();
    g.ellipse(b.x + b.w * 0.22, b.y + b.h * 0.14, b.w * 0.13, b.h * 0.05, -0.35, 0, TAU);
    g.fill();
    // 테두리
    g.strokeStyle = 'rgba(255,255,255,.75)';
    g.lineWidth = Math.max(1.5, b.w * 0.008);
    g.beginPath();
    g.roundRect ? g.roundRect(b.x, b.y, b.w, b.h, Math.min(20, b.w * 0.06)) : g.rect(b.x, b.y, b.w, b.h);
    g.stroke();
  }

  /* ── 입력 ─────────────────────────────────────────── */
  pointerDown(id, x, y) {
    this.active.set(id, { x, y });
    this.drag = true;
    this.lastPt = { x, y };
    return true;
  }

  pointerMove(id, x, y) {
    const p = this.active.get(id);
    if (!p || this.done) return false;
    const px = p.x, py = p.y;
    p.x = x; p.y = y;
    const d = Math.hypot(x - px, y - py);
    if (d < 1.4) return false;
    const steps = Math.max(1, Math.min(10, Math.round(d / 7)));
    let cut = 0;
    for (let i = 1; i <= steps; i++) {
      const sx = px + ((x - px) * i) / steps;
      const sy = py + ((y - py) * i) / steps;
      cut += this._cut(sx, sy);
    }
    // 자국은 이동 한 번에 한 줄 (점마다 그리면 가장자리가 물결처럼 남는다)
    this._cutStroke(px, py, x, y);
    this.wob = Math.min(1, this.wob + d * 0.012);
    this.wobDir = x >= px ? 1 : -1;
    if (cut > 0) {
      if (this.audio && this.t - this.lastSound > 0.06) {
        this.lastSound = this.t;
        this.audio.jellySlice(clamp(d / 18, 0.4, 1.4));
      }
      if (this.haptic) this.haptic('slice');
      if (this.onAction) this.onAction('slice', { x, y, power: clamp(d / 18, 0.3, 1) });
    }
    return true;
  }

  pointerUp(id) {
    const had = this.active.delete(id);
    if (had) this.drag = false;
    return had;
  }

  /** 한 번의 이동을 '한 줄'로 자국 낸다 — 점마다 원을 찍으면 구슬 사슬처럼 보인다 */
  _cutStroke(px, py, x, y) {
    const b = this.block;
    if (!this.jelly || !(b.w > 4)) return;
    const g = this.jelly.ctx;
    const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
    const cw = b.w / GW;
    const ch = b.h / GH;
    const rad = Math.min(cw, ch) * CUT_R * 1.5;
    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    // 자른 자리는 얕게 파인 서리면 — 투명 구멍 대신 서리처럼 하얗게 깎인 면
    g.strokeStyle = 'rgba(226,250,252,.86)';
    g.lineWidth = rad * 1.9;
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(x, y);
    g.stroke();
    g.restore();
  }

  _cut(x, y) {
    const b = this.block;
    if (!this.cells) return 0;
    const cw = b.w / GW;
    const ch = b.h / GH;
    const cc = (x - b.x) / cw;
    const cr = (y - b.y) / ch;
    const rad = CUT_R * 1.35;
    let removedCells = 0;
    const r0 = Math.max(0, Math.floor(cr - rad));
    const r1 = Math.min(GH - 1, Math.ceil(cr + rad));
    const c0 = Math.max(0, Math.floor(cc - rad));
    const c1 = Math.min(GW - 1, Math.ceil(cc + rad));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const idx = r * GW + c;
        if (this.cells[idx] <= 0) continue;
        const dx = (c + 0.5 - cc) * cw;
        const dy = (r + 0.5 - cr) * ch;
        if (Math.hypot(dx, dy) > rad * Math.min(cw, ch)) continue;
        this.cells[idx] = 0;
        removedCells += 1;
      }
    }
    const total = GW * GH;
    const left = this.cells.reduce((a, v) => a + (v > 0 ? 1 : 0), 0);
    this.pct = 1 - left / total;
    if (removedCells > 0) {
      this.ribbonAcc = (this.ribbonAcc || 0) + 1;
      for (let i = 0; i < 1; i++) {
        if (this.ribbonAcc % 3 !== 0) break;
        if (this.ribbons.length > 16) break;
        this.ribbons.push({
          x, y, vx: rand(-30, 30), vy: rand(-60, -10), rot: rand(0, TAU), spin: rand(-5, 5),
          life: 0, max: rand(0.7, 1.2), r: Math.min(cw, ch) * (0.55 + Math.random() * 0.5),
        });
      }
      this._hud();
      if (this.pct >= DONE_AT && !this.done) this._finish();
    }
    return removedCells;
  }

  _finish() {
    this.done = true;
    this.doneT = 0;
    this.cups += 1;
    if (this.audio) this.audio.jellyCup();
    if (this.haptic) this.haptic('reward');
    if (typeof this.onDone === 'function') this.onDone({ cups: this.cups, pct: this.pct });
  }

  update(dt) {
    const d = Math.min(0.05, Math.max(0, dt));
    this.t += d;
    if (this.wob > 0) this.wob = Math.max(0, this.wob - d * 2.2);
    for (let i = this.ribbons.length - 1; i >= 0; i--) {
      const r = this.ribbons[i];
      r.life += d;
      r.vy += 640 * d;
      r.x += r.vx * d;
      r.y += r.vy * d;
      r.rot += r.spin * d;
      if (r.y > this.cup.y - this.cup.h * 0.2) {
        r.y = this.cup.y - this.cup.h * 0.2;
        r.vx *= 0.4;
        r.vy = 0;
      }
      if (r.life > r.max) this.ribbons.splice(i, 1);
    }
    if (this.done) {
      this.doneT += d;
      if (this.doneT > 1.15) this._newBlock();
    }
  }

  _newBlock() {
    this.cells.fill(1);
    this.pct = 0;
    this.done = false;
    this.doneT = -1;
    this.ribbons.length = 0;
    this.wob = 0;
    this.rndSeed = (Math.random() * 9999) | 0;
    this._paintJelly();
    if (this.audio) this.audio.iceNewTray();
    this._hud();
  }

  draw(ctx) {
    const { w, h } = this;
    if (!(w > 4) || !(h > 4)) return;
    if (this.scene && this.scene.canvas.width > 1) ctx.drawImage(this.scene.canvas, 0, 0, w, h);
    // 젤리 — 흔들림은 얇은 변형으로만 (픽셀 재계산 없음)
    const bob = Math.sin(this.t * 6) * this.wob * Math.min(w, h) * 0.006;
    const shear = this.wobDir * this.wob * 4;
    ctx.save();
    ctx.translate(shear, bob);
    if (this.jelly && this.jelly.canvas.width > 1) ctx.drawImage(this.jelly.canvas, 0, 0, w, h);
    ctx.restore();
    // 리본(말린 젤리)
    for (const r of this.ribbons) {
      const k = r.life / r.max;
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.rotate(r.rot);
      ctx.globalAlpha = 0.92 - k * 0.5;
      // 말려 올라간 젤리 띠 — 안쪽이 밝고 가장자리가 진한 곡선 조각
      const g = ctx.createLinearGradient(0, -r.r, 0, r.r);
      g.addColorStop(0, 'rgba(238,253,255,.95)');
      g.addColorStop(0.55, 'rgba(160,230,238,.95)');
      g.addColorStop(1, 'rgba(104,196,218,.9)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-r.r * 1.1, r.r * 0.55);
      ctx.quadraticCurveTo(0, -r.r * 0.85, r.r * 1.1, r.r * 0.55);
      ctx.quadraticCurveTo(0, r.r * 0.15, -r.r * 1.1, r.r * 0.55);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.7)';
      ctx.lineWidth = Math.max(1, r.r * 0.12);
      ctx.beginPath();
      ctx.moveTo(-r.r * 0.9, r.r * 0.42);
      ctx.quadraticCurveTo(0, -r.r * 0.62, r.r * 0.9, r.r * 0.42);
      ctx.stroke();
      ctx.restore();
    }
    this._drawCup(ctx);
    if (this.done) {
      const k = clamp(this.doneT / 1.15, 0, 1);
      ctx.save();
      ctx.globalAlpha = Math.min(1, (1 - k) * 2);
      ctx.fillStyle = 'rgba(86,64,96,.92)';
      ctx.font = `900 ${Math.round(Math.max(16, h * 0.028))}px -apple-system, "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('한 컵 완성!', w / 2, h * 0.26);
      ctx.restore();
    }
  }

  _drawCup(ctx) {
    const c = this.cup;
    const x = c.x - c.w / 2;
    const y = c.y - c.h / 2;
    const fill = clamp(this.pct, 0, 1);
    // 컵 몸통
    ctx.save();
    softShadow(ctx, c.x, y + c.h * 0.98, c.w * 0.44, c.h * 0.14, 0.2);
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, y, c.w, c.h, c.w * 0.14) : ctx.rect(x, y, c.w, c.h);
    ctx.fill();
    // 컵에 쌓인 젤리 리본
    const innerH = c.h * 0.82 * fill;
    if (innerH > 1) {
      const g = ctx.createLinearGradient(0, y + c.h - innerH, 0, y + c.h);
      g.addColorStop(0, 'rgba(206,246,250,.95)');
      g.addColorStop(1, 'rgba(124,206,224,.95)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(x + c.w * 0.08, y + c.h - innerH - c.h * 0.06, c.w * 0.84, innerH + c.h * 0.06, c.w * 0.10)
        : ctx.rect(x + c.w * 0.08, y + c.h - innerH - c.h * 0.06, c.w * 0.84, innerH + c.h * 0.06);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.65)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 5; i++) {
        const yy = y + c.h - (innerH * (i + 1)) / 5;
        if (yy < y) break;
        ctx.beginPath();
        ctx.moveTo(x + c.w * 0.12, yy);
        ctx.lineTo(x + c.w * 0.88, yy - c.h * 0.02);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = 'rgba(255,255,255,.95)';
    ctx.lineWidth = Math.max(1.5, c.w * 0.014);
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, y, c.w, c.h, c.w * 0.14) : ctx.rect(x, y, c.w, c.h);
    ctx.stroke();
    // 컵 입구
    ctx.fillStyle = 'rgba(255,255,255,.8)';
    ctx.beginPath();
    ctx.ellipse(c.x, y + c.h * 0.06, c.w * 0.5, c.h * 0.10, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  debug() {
    return {
      type: this.type, cups: this.cups, pct: Math.round(this.pct * 1000) / 1000,
      ribbons: this.ribbons.length, done: this.done, wob: Math.round(this.wob * 100) / 100,
      remain: this.cells ? this.cells.reduce((a, v) => a + (v > 0 ? 1 : 0), 0) : 0,
      active: this.active.size, canvas: [Math.round(this.w), Math.round(this.h)],
    };
  }
}
