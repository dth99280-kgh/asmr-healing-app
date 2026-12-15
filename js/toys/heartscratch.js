/* heartscratch.js — v1.8.1 새 장난감 「핑크하트 스크래치」
   분홍 코팅 카드를 손톱으로 긁으면 코팅이 벗겨지며 아래 하트 무늬가 드러난다.
   · 긁힌 자리에서 분홍 부스러기가 톡톡 떨어진다. 사각사각 소리.
   · 다 긁으면 잠깐 반짝하고 새 카드가 덮인다(다시 긁고 싶어지는 장난감). */

import { clamp, rand, createLayer, resizeLayer, mulberry, roundRect, softShadow } from '../draw.js';

const TAU = Math.PI * 2;
const CW = 20;
const CH = 26;

export class HeartScratch {
  constructor({ audio = null, haptic = null, onAction = null, onHud = null, onDone = null } = {}) {
    this.type = 'heartscratch';
    this.name = '핑크하트 스크래치';
    this.audio = audio;
    this.haptic = haptic;
    this.onAction = onAction;
    this.onHud = onHud;
    this.onDone = onDone;
    this.w = 0;
    this.h = 0;
    this.scene = createLayer();     // 카드 아래 — 하트 무늬
    this.coat = createLayer();      // 분홍 코팅 — 긁으면 지워진다
    this.baseKey = '';
    this.active = new Map();
    this.reset();
  }

  reset() {
    this.active.clear();
    this.t = 0;
    this.scratches = 0;
    this.cleared = 0;
    this.done = false;
    this.doneT = 0;
    this.crumbs = [];
    this.sparks = [];
    this.lastPt = null;
    this.lastSound = -1;
    this.cells = new Float32Array(CW * CH).fill(1);
    this.rndSeed = (Math.random() * 9999) | 0;
    this._layout();
    this.baseKey = '';
    this._paintScene();
    this._paintCoat();
    this._hud();
  }

  _layout() {
    const { w, h } = this;
    const padTop = Math.max(44, h * 0.085);
    const pad = clamp(Math.min(w, h) * 0.05, 10, 24);
    const cw = w - pad * 2;
    const ch = Math.min(h - padTop - pad * 1.1, cw * 1.56);
    this.card = { x: pad, y: padTop + (h - padTop - pad * 1.2 - ch) * 0.30, w: cw, h: ch, r: Math.min(26, cw * 0.07) };
  }

  resize(w, h) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this._layout();
    this.baseKey = '';
    this._paintScene();
    this._paintCoat();
    this._hud();
  }

  _dpr() { return Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2); }

  _hud() {
    if (typeof this.onHud !== 'function') return;
    this.onHud({
      kind: this.type, score: Math.round(this.cleared * 100), unit: '%', combo: 0, hearts: null,
      meta: `${Math.round(this.cleared * 100)}% 긁었어요 · 코팅 아래 하트를 드러내 보세요`,
    });
  }

  /* ── 아래 카드 — 하트 무늬 ───────────────────────── */
  _paintScene() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20) || !this.card) return;
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key === this.baseKey) return;
    this.baseKey = key;
    const g = resizeLayer(this.scene, w, h, this._dpr());
    const rnd = mulberry(this.rndSeed);
    const bg = g.createLinearGradient(0, 0, w * 0.45, h);
    bg.addColorStop(0, '#fff4f8');
    bg.addColorStop(0.55, '#fdf0ff');
    bg.addColorStop(1, '#f4f2ff');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 36; i++) {
      g.fillStyle = `rgba(255,255,255,${(0.2 + rnd() * 0.4).toFixed(2)})`;
      g.beginPath();
      g.arc(rnd() * w, rnd() * h, 0.8 + rnd() * 2.4, 0, TAU);
      g.fill();
    }
    const c = this.card;
    softShadow(g, c.x + c.w / 2, c.y + c.h * 0.995, c.w * 0.5, c.h * 0.04, 0.18);
    // 카드 바탕 — 아이보리
    const cg = g.createLinearGradient(c.x, c.y, c.x + c.w * 0.4, c.y + c.h);
    cg.addColorStop(0, '#fffdfd');
    cg.addColorStop(1, '#fdf2f7');
    g.fillStyle = cg;
    roundRect(g, c.x, c.y, c.w, c.h, c.r);
    g.fill();
    g.save();
    roundRect(g, c.x, c.y, c.w, c.h, c.r);
    g.clip();
    // 하트 무늬 — 크고 작은 하트가 비스듬히
    const step = c.w / 4.4;
    let row = 0;
    for (let y = c.y + step * 0.5; y < c.y + c.h + step; y += step * 0.86) {
      for (let x = c.x + ((row % 2) ? step * 0.5 : 0) + step * 0.3; x < c.x + c.w + step; x += step) {
        const s = step * (0.20 + rnd() * 0.10);
        heart(g, x, y + Math.sin(x * 0.05) * 2, s,
          rnd() > 0.5 ? 'rgba(255,150,186,.95)' : 'rgba(255,186,208,.95)',
          'rgba(255,255,255,.75)');
      }
      row += 1;
    }
    // 반짝 별 몇 개
    for (let i = 0; i < 10; i++) {
      star(g, c.x + rnd() * c.w, c.y + rnd() * c.h, 3 + rnd() * 6, 'rgba(255,214,120,.9)');
    }
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,.95)';
    g.lineWidth = 2;
    roundRect(g, c.x, c.y, c.w, c.h, c.r);
    g.stroke();
  }

  /* ── 분홍 코팅 ───────────────────────────────────── */
  _paintCoat() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20) || !this.card) return;
    const c = this.card;
    const g = resizeLayer(this.coat, w, h, this._dpr());
    g.clearRect(0, 0, w, h);
    const rnd = mulberry(this.rndSeed + 77);
    g.save();
    roundRect(g, c.x, c.y, c.w, c.h, c.r);
    g.clip();
    const cg = g.createLinearGradient(c.x, c.y, c.x + c.w * 0.5, c.y + c.h);
    cg.addColorStop(0, '#ffd0e2');
    cg.addColorStop(0.45, '#ffb6d2');
    cg.addColorStop(1, '#f79ec4');
    g.fillStyle = cg;
    g.fillRect(c.x, c.y, c.w, c.h);
    // 코팅 무늬 — 옅은 물결 줄
    for (let i = 0; i < 8; i++) {
      g.strokeStyle = `rgba(255,255,255,${(0.12 + rnd() * 0.16).toFixed(2)})`;
      g.lineWidth = 6 + rnd() * 12;
      g.beginPath();
      const y0 = c.y + c.h * rnd();
      g.moveTo(c.x - 10, y0);
      g.bezierCurveTo(c.x + c.w * 0.3, y0 - 24, c.x + c.w * 0.7, y0 + 26, c.x + c.w + 10, y0 - 6);
      g.stroke();
    }
    // 반짝 알갱이
    for (let i = 0; i < 60; i++) {
      g.fillStyle = `rgba(255,255,255,${(0.25 + rnd() * 0.5).toFixed(2)})`;
      g.beginPath();
      g.arc(c.x + rnd() * c.w, c.y + rnd() * c.h, 0.7 + rnd() * 1.8, 0, TAU);
      g.fill();
    }
    g.restore();
    // 코팅 가장자리 — 살짝 두꺼운 테
    g.strokeStyle = 'rgba(255,255,255,.55)';
    g.lineWidth = 2;
    roundRect(g, c.x + 1, c.y + 1, c.w - 2, c.h - 2, c.r);
    g.stroke();
  }

  _hit(x, y) {
    const c = this.card;
    if (!c) return false;
    return x >= c.x - 8 && x <= c.x + c.w + 8 && y >= c.y - 8 && y <= c.y + c.h + 8;
  }

  pointerDown(id, x, y) {
    if (!this._hit(x, y)) return false;
    this.active.set(id, { x, y });
    this.lastPt = { x, y };
    this._scratch(x, y, x, y);
    if (this.haptic) this.haptic('press');
    if (this.audio) this.audio.waxCrack(0.5);
    if (this.onAction) this.onAction('press', { x, y, power: 0.7 });
    return true;
  }

  pointerMove(id, x, y) {
    const p = this.active.get(id);
    if (!p) return false;
    const d = Math.hypot(x - p.x, y - p.y);
    p.x = x; p.y = y;
    if (d > 2) this._scratch(this.lastPt ? this.lastPt.x : x, this.lastPt ? this.lastPt.y : y, x, y);
    this.lastPt = { x, y };
    return true;
  }

  pointerUp(id) {
    const had = this.active.delete(id);
    if (had) {
      this.lastPt = null;
      if (this.haptic) this.haptic('soft');
    }
    return had;
  }

  _scratch(px, py, x, y) {
    const c = this.card;
    const g = this.coat.ctx;
    if (!g || !c || !(c.w > 4)) return;
    const R = Math.max(14, Math.min(c.w, c.h) * 0.075);
    g.save();
    roundRect(g, c.x, c.y, c.w, c.h, c.r);
    g.clip();
    g.globalCompositeOperation = 'destination-out';
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(0,0,0,.98)';
    g.lineWidth = R * 1.05;
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(x, y);
    g.stroke();
    g.lineWidth = R * 0.55;
    g.strokeStyle = 'rgba(0,0,0,.6)';
    g.stroke();
    g.restore();
    this.scratches += 1;
    this._clearCells(x, y, R);
    // 부스러기 — 긁힌 자리에서 분홍 조각이 톡톡
    for (let i = 0; i < 3; i++) {
      this.crumbs.push({
        x: x + rand(-R * 0.4, R * 0.4), y: y + rand(-2, 4),
        vx: rand(-40, 40), vy: rand(-90, -20), r: rand(1.2, 3.0),
        rot: rand(0, TAU), vr: rand(-6, 6), life: 0, max: rand(0.5, 1.0),
        c: Math.random() > 0.5 ? '#ffb6d2' : '#ff9ec6',
      });
    }
    if (this.audio && this.scratches % 3 === 0) this.audio.waxScrape();
    if (this.haptic && this.scratches % 6 === 0) this.haptic('rub');
    if (this.onAction && this.scratches % 4 === 0) this.onAction('scratch', { x, y, power: 0.5 });
  }

  _clearCells(x, y, R) {
    const c = this.card;
    if (!this.cells) return;
    const cw = c.w / CW;
    const ch = c.h / CH;
    const cc = (x - c.x) / cw;
    const cr = (y - c.y) / ch;
    const rc = Math.max(1, R / Math.min(cw, ch));
    for (let r = Math.max(0, Math.floor(cr - rc)); r <= Math.min(CH - 1, Math.ceil(cr + rc)); r++) {
      for (let col = Math.max(0, Math.floor(cc - rc)); col <= Math.min(CW - 1, Math.ceil(cc + rc)); col++) {
        if (Math.hypot(col + 0.5 - cc, r + 0.5 - cr) > rc) continue;
        this.cells[r * CW + col] = Math.max(0, this.cells[r * CW + col] - 0.30);
      }
    }
    let clear = 0;
    for (let i = 0; i < this.cells.length; i++) if (this.cells[i] < 0.35) clear += 1;
    this.cleared = clear / this.cells.length;
    this._hud();
    if (this.cleared >= 0.94 && !this.done) this._finish();
  }

  _finish() {
    this.done = true;
    this.doneT = 0;
    if (this.audio) { this.audio.asmrDone(); this.audio.epopBeep(6); }
    if (this.haptic) this.haptic('reward');
    if (this.onAction) this.onAction('done', { x: this.card.x + this.card.w / 2, y: this.card.y + this.card.h / 2, power: 1 });
    if (this.onDone) this.onDone({ cleared: 1 });
    for (let i = 0; i < 20; i++) {
      const a = rand(0, TAU);
      this.sparks.push({
        x: this.card.x + rand(0, this.card.w), y: this.card.y + rand(0, this.card.h),
        vx: Math.cos(a) * rand(20, 90), vy: Math.sin(a) * rand(20, 90) - 30,
        r: rand(2, 5), life: 0, max: rand(0.8, 1.6), star: true,
      });
    }
  }

  update(dt) {
    const d = Math.min(0.05, Math.max(0, dt));
    this.t += d;
    for (let i = this.crumbs.length - 1; i >= 0; i--) {
      const p = this.crumbs[i];
      p.life += d;
      p.vy += 900 * d;
      p.x += p.vx * d;
      p.y += p.vy * d;
      p.rot += p.vr * d;
      if (p.life > p.max) this.crumbs.splice(i, 1);
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const p = this.sparks[i];
      p.life += d;
      p.vy += 90 * d;
      p.x += p.vx * d;
      p.y += p.vy * d;
      if (p.life > p.max) this.sparks.splice(i, 1);
    }
    if (this.done) {
      this.doneT += d;
      // 다 긁으면 새 카드가 스르르 덮인다
      if (this.doneT > 1.5) {
        this.done = false;
        this.cells.fill(1);
        this.cleared = 0;
        this.scratches = 0;
        this.crumbs = [];
        this._paintCoat();
        this._hud();
        if (this.audio) this.audio.uiPop();
      }
    }
  }

  draw(ctx) {
    const { w, h } = this;
    if (!(w > 4) || !(h > 4)) return;
    if (this.scene.canvas.width > 1) ctx.drawImage(this.scene.canvas, 0, 0, w, h);
    if (this.coat.canvas.width > 1) ctx.drawImage(this.coat.canvas, 0, 0, w, h);
    const c = this.card;
    if (!c) return;
    ctx.save();
    // 코팅 위 광 — 아주 옅게 흐르는 하이라이트
    ctx.save();
    roundRect(ctx, c.x, c.y, c.w, c.h, c.r);
    ctx.clip();
    const shine = ctx.createLinearGradient(c.x, c.y, c.x + c.w * 0.6, c.y + c.h);
    shine.addColorStop(0, 'rgba(255,255,255,.10)');
    shine.addColorStop(0.35, 'rgba(255,255,255,0)');
    shine.addColorStop(0.62, 'rgba(255,255,255,.16)');
    shine.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = shine;
    ctx.fillRect(c.x, c.y, c.w, c.h);
    // 부스러기
    for (const p of this.crumbs) {
      const k = p.life / p.max;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - k);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.r * 1.4, p.r * 0.7, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    for (const p of this.sparks) {
      const k = p.life / p.max;
      star(ctx, p.x, p.y, p.r * (1 - k * 0.3), Math.max(0, 1 - k));
    }
    ctx.restore();
    // 완료 반짝 — 카드 둘레 링
    if (this.done) {
      const k = clamp(this.doneT / 1.2, 0, 1);
      ctx.save();
      ctx.strokeStyle = `rgba(255,255,255,${(0.9 * (1 - k)).toFixed(2)})`;
      ctx.lineWidth = 3;
      roundRect(ctx, c.x - k * 10, c.y - k * 10, c.w + k * 20, c.h + k * 20, c.r + k * 8);
      ctx.stroke();
      ctx.restore();
    }
  }

  debug() {
    return {
      type: this.type, pct: Math.round(this.cleared * 100), cleared: Math.round(this.cleared * 1000) / 1000,
      scratches: this.scratches, crumbs: this.crumbs.length, sparks: this.sparks.length,
      done: this.done, canvas: [Math.round(this.w), Math.round(this.h)],
      card: this.card ? [Math.round(this.card.x), Math.round(this.card.y), Math.round(this.card.w), Math.round(this.card.h)] : null,
    };
  }
}

function heart(ctx, x, y, s, fill, edge) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.85);
  ctx.bezierCurveTo(x - s * 1.5, y - s * 0.25, x - s * 0.55, y - s * 1.15, x, y - s * 0.42);
  ctx.bezierCurveTo(x + s * 0.55, y - s * 1.15, x + s * 1.5, y - s * 0.25, x, y + s * 0.85);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = Math.max(1, s * 0.12);
    ctx.stroke();
  }
  ctx.restore();
}

function star(ctx, x, y, r, a) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, a));
  ctx.fillStyle = 'rgba(255,247,208,.95)';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * TAU - Math.PI / 2;
    const rr = i % 2 ? r * 0.34 : r;
    ctx[i === 0 ? 'moveTo' : 'lineTo'](x + Math.cos(ang) * rr, y + Math.sin(ang) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
