/* foil.js — v1.8.0 새 장난감 「호일 콕콕」
   은색 호일 판을 손끝으로 누르면 움푹 들어가고, 눌린 자리마다 주름이 살짝 접힌다.
   · 누른 곳: 가운데는 어둡게 꺼지고 테두리는 반짝 — 금속 눌림의 결.
   · 손가락으로 쓱 지나가며 여러 곳을 콕콕 찍을 수 있다. 자국은 그대로 남는다.
   · 리셋을 누르면 새 호일이 펴진다. */

import { clamp, rand, rgba, softShadow, createLayer, resizeLayer, mulberry, roundRect } from '../draw.js';

const TAU = Math.PI * 2;

export class Foil {
  constructor({ audio = null, haptic = null, onAction = null, onHud = null, onDone = null } = {}) {
    this.type = 'foil';
    this.name = '호일 콕콕';
    this.audio = audio;
    this.haptic = haptic;
    this.onAction = onAction;
    this.onHud = onHud;
    this.onDone = onDone;
    this.w = 0;
    this.h = 0;
    this.scene = createLayer();
    this.dents = createLayer();
    this.baseKey = '';
    this.active = new Map();
    this.reset();
  }

  reset() {
    this.active.clear();
    this.t = 0;
    this.count = 0;
    this.sheets = 0;
    this.sparks = [];
    this.lastSound = -1;
    this.lastPt = null;
    this.rndSeed = (Math.random() * 9999) | 0;
    this._layout();
    this.baseKey = '';
    this._paintScene();
    this._paintDents();
    this._hud();
  }

  _layout() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20)) {
      this.sheet = { x: 0, y: 0, w: 1, h: 1, r: 8 };
      return;
    }
    const padTop = Math.max(44, h * 0.085);
    const pad = clamp(Math.min(w, h) * 0.06, 12, 30);
    const sw = w - pad * 2;
    const sh = Math.min(h - padTop - pad * 2.4, sw * 1.18);
    this.sheet = { x: pad, y: padTop + (h - padTop - pad * 2.4 - sh) / 2, w: sw, h: sh, r: Math.min(22, sw * 0.06) };
  }

  resize(w, h) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this._layout();
    this.baseKey = '';
    this._paintScene();
    this._paintDents();
    this._hud();
  }

  _hud() {
    if (typeof this.onHud === 'function') {
      this.onHud({
        kind: 'foil', score: this.count, unit: '곳', combo: 0, hearts: null,
        meta: `${this.count}곳 눌렀어요 · 새 호일 ${this.sheets}장`,
      });
    }
  }

  _dpr() {
    return Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
  }

  _paintScene() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20) || !this.sheet) return;
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key === this.baseKey) return;
    this.baseKey = key;
    const g = resizeLayer(this.scene, w, h, this._dpr());
    const bg = g.createLinearGradient(0, 0, w * 0.4, h);
    bg.addColorStop(0, '#f4f6fd');
    bg.addColorStop(0.5, '#fdeef6');
    bg.addColorStop(1, '#eef7f8');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    const s = this.sheet;
    const rnd = mulberry(this.rndSeed);
    // 판 그림자
    softShadow(g, s.x + s.w / 2, s.y + s.h * 0.99, s.w * 0.52, s.h * 0.06, 0.22);
    // 호일 바탕 — 은빛 그라데이션
    const metal = g.createLinearGradient(s.x, s.y, s.x + s.w, s.y + s.h);
    metal.addColorStop(0, '#ffffff');
    metal.addColorStop(0.14, '#c6d1e0');
    metal.addColorStop(0.30, '#fbfdff');
    metal.addColorStop(0.46, '#aeb9cd');
    metal.addColorStop(0.60, '#f2f7fc');
    metal.addColorStop(0.76, '#b9c4d6');
    metal.addColorStop(0.90, '#eaf0f8');
    metal.addColorStop(1, '#fdfeff');
    g.fillStyle = metal;
    roundRect(g, s.x, s.y, s.w, s.h, s.r);
    g.fill();

    g.save();
    roundRect(g, s.x, s.y, s.w, s.h, s.r);
    g.clip();
    // 큰 접힘 면 — 은박 특유의 각진 하이라이트
    for (let i = 0; i < 9; i++) {
      const cx = s.x + rnd() * s.w;
      const cy = s.y + rnd() * s.h;
      const r = (0.06 + rnd() * 0.15) * s.w;
      const a0 = rnd() * TAU;
      const light = rnd() > 0.42;
      g.fillStyle = light ? 'rgba(255,255,255,.34)' : 'rgba(126,140,166,.22)';
      g.beginPath();
      g.moveTo(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r);
      g.lineTo(cx + Math.cos(a0 + 1.5) * r * 1.2, cy + Math.sin(a0 + 1.5) * r * 1.2);
      g.lineTo(cx + Math.cos(a0 + 2.4) * r * 0.8, cy + Math.sin(a0 + 2.4) * r * 0.8);
      g.closePath();
      g.fill();
    }
    // 잔주름 — 짧고 촘촘한 접힌 선
    for (let i = 0; i < 210; i++) {
      const x0 = s.x + rnd() * s.w;
      const y0 = s.y + rnd() * s.h;
      const len = (0.015 + rnd() * 0.075) * s.w;
      const ang = rand(-1.6, 1.6);
      const x1 = x0 + Math.cos(ang) * len;
      const y1 = y0 + Math.sin(ang) * len;
      const light = rnd() > 0.48;
      g.strokeStyle = light
        ? `rgba(255,255,255,${(0.30 + rnd() * 0.55).toFixed(2)})`
        : `rgba(132,148,172,${(0.10 + rnd() * 0.22).toFixed(2)})`;
      g.lineWidth = 0.7 + rnd() * 1.5;
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo((x0 + x1) / 2 + rand(-2, 2), (y0 + y1) / 2 + rand(-2, 2));
      g.lineTo(x1, y1);
      g.stroke();
    }
    // 큰 접힘의 날카로운 결 — 은박의 각
    for (let i = 0; i < 12; i++) {
      const x0 = s.x + rnd() * s.w;
      const y0 = s.y + rnd() * s.h;
      const len = (0.10 + rnd() * 0.22) * s.w;
      const ang = rand(-1.1, 1.1) + (i % 2 ? 0.5 : -0.5);
      g.strokeStyle = i % 2 ? 'rgba(255,255,255,.75)' : 'rgba(112,126,152,.30)';
      g.lineWidth = 1.4 + rnd() * 1.4;
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x0 + Math.cos(ang) * len * 0.5 + rand(-3, 3), y0 + Math.sin(ang) * len * 0.5 + rand(-3, 3));
      g.lineTo(x0 + Math.cos(ang) * len, y0 + Math.sin(ang) * len);
      g.stroke();
    }
    // 은은한 광택 띠
    const gloss = g.createLinearGradient(s.x, s.y, s.x + s.w * 0.6, s.y + s.h);
    gloss.addColorStop(0, 'rgba(255,255,255,.18)');
    gloss.addColorStop(0.34, 'rgba(255,255,255,0)');
    gloss.addColorStop(1, 'rgba(255,255,255,.10)');
    g.fillStyle = gloss;
    g.fillRect(s.x, s.y, s.w, s.h);
    g.restore();

    // 테두리
    g.strokeStyle = 'rgba(255,255,255,.95)';
    g.lineWidth = Math.max(1.6, s.w * 0.007);
    roundRect(g, s.x, s.y, s.w, s.h, s.r);
    g.stroke();
  }

  _paintDents() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20)) return;
    const g = resizeLayer(this.dents, w, h, this._dpr());
    g.clearRect(0, 0, w, h);
  }

  /* ── 입력 ────────────────────────────────────────── */
  pointerDown(id, x, y) {
    this.active.set(id, { x, y, moved: false });
    this.lastPt = { x, y };
    this._dent(x, y, 1);
    return true;
  }

  pointerMove(id, x, y) {
    const p = this.active.get(id);
    if (!p) return false;
    const px = p.x, py = p.y;
    const d = Math.hypot(x - px, y - py);
    if (d < 12) { p.x = x; p.y = y; return false; }
    p.moved = true;
    p.x = x; p.y = y;
    // 손가락이 지나간 자리를 일정 간격으로 찍는다
    const steps = Math.max(1, Math.min(8, Math.round(d / 20)));
    for (let i = 1; i <= steps; i++) {
      this._dent(px + ((x - px) * i) / steps, py + ((y - py) * i) / steps, 0.82);
    }
    this.lastPt = { x, y };
    return true;
  }

  pointerUp(id) {
    const had = this.active.delete(id);
    this.lastPt = null;
    return had;
  }

  _dent(x, y, power) {
    const s = this.sheet;
    if (!s || x < s.x || x > s.x + s.w || y < s.y || y > s.y + s.h) return false;
    const R = Math.max(9, Math.min(s.w, s.h) * (0.042 + Math.random() * 0.012));
    const g = this.dents.ctx;
    if (!g) return false;
    const cx = x + rand(-2, 2);
    const cy = y + rand(-2, 2);
    g.save();
    // 꺼진 자리 — 가운데 어둡고 아래쪽 그늘
    const hole = g.createRadialGradient(cx - R * 0.2, cy - R * 0.25, R * 0.1, cx, cy, R * 1.05);
    hole.addColorStop(0, 'rgba(108,122,150,.72)');
    hole.addColorStop(0.45, 'rgba(146,160,184,.55)');
    hole.addColorStop(1, 'rgba(200,212,228,0)');
    g.fillStyle = hole;
    g.beginPath();
    g.ellipse(cx, cy, R * (0.9 + Math.random() * 0.2), R * (0.84 + Math.random() * 0.2), rand(0, TAU), 0, TAU);
    g.fill();
    // 오목한 자리 — 위쪽 안쪽 벽은 그늘, 아래쪽 벽은 빛을 받아 밝다
    g.strokeStyle = 'rgba(112,126,154,.50)';
    g.lineWidth = Math.max(1.2, R * 0.18);
    g.beginPath();
    g.arc(cx, cy + R * 0.08, R * 0.84, Math.PI * 1.04, Math.PI * 1.96);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,1)';
    g.lineWidth = Math.max(1.4, R * 0.20);
    g.beginPath();
    g.arc(cx, cy - R * 0.06, R * 0.86, Math.PI * 0.08, Math.PI * 0.92);
    g.stroke();
    // 주름 — 눌린 자리에서 뻗는 접힌 선
    const lines = 3 + ((Math.random() * 3) | 0);
    for (let i = 0; i < lines; i++) {
      const a = (i / lines) * TAU + rand(-0.3, 0.3);
      const l0 = R * 0.7, l1 = R * (1.25 + Math.random() * 0.9);
      g.strokeStyle = i % 2 ? 'rgba(255,255,255,.6)' : 'rgba(140,154,178,.26)';
      g.lineWidth = 0.8 + Math.random() * 1.1;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * l0, cy + Math.sin(a) * l0);
      g.lineTo(cx + Math.cos(a + rand(-0.18, 0.18)) * l1, cy + Math.sin(a + rand(-0.18, 0.18)) * l1);
      g.stroke();
    }
    g.restore();

    this.count += 1;
    for (let i = 0; i < 4; i++) {
      if (this.sparks.length > 40) break;
      const a = rand(0, TAU);
      this.sparks.push({
        x: cx + Math.cos(a) * R * 0.6, y: cy + Math.sin(a) * R * 0.6,
        vx: Math.cos(a) * rand(14, 44), vy: Math.sin(a) * rand(14, 44) - 12,
        r: rand(0.9, 2.1), life: 0, max: rand(0.35, 0.7),
      });
    }
    if (this.audio && this.t - this.lastSound > 0.07) {
      this.lastSound = this.t;
      this.audio.waxCrack(power);
    }
    if (this.haptic) this.haptic('crack');
    if (this.onAction) this.onAction('press', { x, y, power });
    this._hud();
    return true;
  }

  update(dt) {
    const d = Math.min(0.05, Math.max(0, dt));
    this.t += d;
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const p = this.sparks[i];
      p.life += d;
      p.vy += 90 * d;
      p.x += p.vx * d;
      p.y += p.vy * d;
      if (p.life > p.max) this.sparks.splice(i, 1);
    }
  }

  draw(ctx) {
    const { w, h } = this;
    if (!(w > 4) || !(h > 4)) return;
    if (this.scene.canvas.width > 1) ctx.drawImage(this.scene.canvas, 0, 0, w, h);
    if (this.dents.canvas.width > 1) ctx.drawImage(this.dents.canvas, 0, 0, w, h);
    for (const p of this.sparks) {
      const k = p.life / p.max;
      ctx.fillStyle = `rgba(255,255,255,${(0.9 * (1 - k)).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (1 - k * 0.4), 0, TAU);
      ctx.fill();
    }
  }

  debug() {
    return {
      type: this.type, count: this.count, sheets: this.sheets, sparks: this.sparks.length,
      active: this.active.size, canvas: [Math.round(this.w), Math.round(this.h)],
      sheet: this.sheet ? [Math.round(this.sheet.w), Math.round(this.sheet.h)] : null,
    };
  }
}
