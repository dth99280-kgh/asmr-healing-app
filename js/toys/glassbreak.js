/* glassbreak.js — v1.8.0 새 장난감 「유리 깨기」
   파스텔 유리컵을 손끝으로 톡톡 두드리면 두드린 자리에서 금이 방사형으로 퍼진다.
   세 번째 두드림에 컵이 와르르 파열 — 조각이 흩날리며 반짝인다. 잠시 뒤 새 컵이 온다.
   · 두드릴수록 금이 늘고, 금 끝에서 미세한 유리 가루가 떨어진다. */

import { clamp, rand, rgba, softShadow, createLayer, resizeLayer, mulberry, roundRect } from '../draw.js';

const TAU = Math.PI * 2;
const HITS_TO_BREAK = 3;

export class GlassBreak {
  constructor({ audio = null, haptic = null, onAction = null, onHud = null, onDone = null } = {}) {
    this.type = 'glassbreak';
    this.name = '유리 깨기';
    this.audio = audio;
    this.haptic = haptic;
    this.onAction = onAction;
    this.onHud = onHud;
    this.onDone = onDone;
    this.w = 0;
    this.h = 0;
    this.scene = createLayer();
    this.cupLayer = createLayer();
    this.cracks = createLayer();
    this.baseKey = '';
    this.reset();
  }

  reset() {
    this.t = 0;
    this.hits = 0;
    this.broken = 0;
    this.crackSegs = [];
    this.shards = [];
    this.dust = [];
    this.bits = [];
    this.flash = 0;
    this.breakT = -1;
    this.done = false;
    this.rndSeed = (Math.random() * 9999) | 0;
    this._layout();
    this.baseKey = '';
    this._paintScene();
    this._paintCup();
    this._paintCracks();
    this._hud();
  }

  _layout() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20)) {
      this.cup = { x: 0, y: 0, w: 1, h: 1 };
      return;
    }
    const padTop = Math.max(44, h * 0.085);
    const cw = Math.min(w * 0.46, (h - padTop) * 0.52, 300);
    const ch = cw * 1.44;
    const cx = w * 0.5;
    const cy = padTop + (h - padTop - ch) * 0.46;
    this.cup = { x: cx - cw / 2, y: cy, w: cw, h: ch, cx, cy: cy + ch * 0.52 };
  }

  resize(w, h) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this._layout();
    this.baseKey = '';
    this._paintScene();
    this._paintCup();
    this._paintCracks();
    this._hud();
  }

  _dpr() { return Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2); }

  _hud() {
    if (typeof this.onHud === 'function') {
      this.onHud({
        kind: 'glassbreak', score: this.hits, unit: '번', combo: 0, hearts: null,
        meta: this.done ? `유리 파열 ${this.broken}번` : `${this.hits}번 두드렸어요 · ${HITS_TO_BREAK - this.hits}번 더!`,
      });
    }
  }

  _cupPath(g, inset = 0) {
    const c = this.cup;
    const x = c.x + inset;
    const y = c.y + inset;
    const w = c.w - inset * 2;
    const h = c.h - inset * 2;
    // 위가 넓고 아래가 좁은 컵 실루엣
    g.beginPath();
    g.moveTo(x + w * 0.06, y + h * 0.04);
    g.quadraticCurveTo(x + w * 0.5, y + h * 0.0, x + w * 0.94, y + h * 0.04);
    g.lineTo(x + w * 0.82, y + h * 0.94);
    g.quadraticCurveTo(x + w * 0.5, y + h * 0.99, x + w * 0.18, y + h * 0.94);
    g.closePath();
  }

  _paintScene() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20) || !this.cup) return;
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key === this.baseKey) return;
    this.baseKey = key;
    const g = resizeLayer(this.scene, w, h, this._dpr());
    const bg = g.createLinearGradient(0, 0, w * 0.45, h);
    bg.addColorStop(0, '#eef6ff');
    bg.addColorStop(0.5, '#f6f0ff');
    bg.addColorStop(1, '#fff3f6');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    this._paintCup();
  }

  /** 컵 몸통 — 파열하면 이 레이어를 통째로 감춘다 (조각만 남는다) */
  _paintCup() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20) || !this.cup) return;
    const g = resizeLayer(this.cupLayer, w, h, this._dpr());
    g.clearRect(0, 0, w, h);

    const c = this.cup;
    // 받침 그림자
    softShadow(g, c.cx, c.y + c.h * 0.97, c.w * 0.56, c.h * 0.05, 0.24);
    // 컵 뒤쪽 테두리
    const rim = g.createLinearGradient(0, c.y, 0, c.y + c.h);
    rim.addColorStop(0, 'rgba(212,236,255,.55)');
    rim.addColorStop(0.5, 'rgba(196,226,250,.35)');
    rim.addColorStop(1, 'rgba(176,210,240,.45)');
    g.fillStyle = rim;
    this._cupPath(g);
    g.fill();
    // 물 — 아래쪽 2/3
    g.save();
    this._cupPath(g, 1);
    g.clip();
    const water = g.createLinearGradient(0, c.y + c.h * 0.26, 0, c.y + c.h);
    water.addColorStop(0, 'rgba(196,232,255,.55)');
    water.addColorStop(0.5, 'rgba(160,212,246,.62)');
    water.addColorStop(1, 'rgba(128,190,236,.72)');
    g.fillStyle = water;
    g.fillRect(c.x, c.y + c.h * 0.26, c.w, c.h);
    // 수면
    g.fillStyle = 'rgba(232,248,255,.9)';
    g.beginPath();
    g.ellipse(c.cx, c.y + c.h * 0.28, c.w * 0.42, c.h * 0.035, 0, 0, TAU);
    g.fill();
    // 물속 기포
    const rnd = mulberry(this.rndSeed);
    for (let i = 0; i < 14; i++) {
      g.fillStyle = `rgba(255,255,255,${(0.25 + rnd() * 0.4).toFixed(2)})`;
      g.beginPath();
      g.arc(c.x + c.w * (0.2 + rnd() * 0.6), c.y + c.h * (0.4 + rnd() * 0.5), (0.8 + rnd() * 2.4) * (c.w / 180), 0, TAU);
      g.fill();
    }
    // 유리 광 — 세로 하이라이트
    g.fillStyle = 'rgba(255,255,255,.55)';
    g.beginPath();
    g.ellipse(c.x + c.w * 0.28, c.y + c.h * 0.42, c.w * 0.045, c.h * 0.24, 0.04, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.32)';
    g.beginPath();
    g.ellipse(c.x + c.w * 0.72, c.y + c.h * 0.5, c.w * 0.028, c.h * 0.18, -0.03, 0, TAU);
    g.fill();
    g.restore();
    // 컵 테두리 (앞)
    g.strokeStyle = 'rgba(255,255,255,.95)';
    g.lineWidth = Math.max(2, c.w * 0.016);
    this._cupPath(g);
    g.stroke();
    // 입구 테 — 타원
    g.strokeStyle = 'rgba(226,244,255,.95)';
    g.lineWidth = Math.max(2, c.w * 0.020);
    g.beginPath();
    g.ellipse(c.cx, c.y + c.h * 0.045, c.w * 0.45, c.h * 0.045, 0, 0, TAU);
    g.stroke();
    g.fillStyle = 'rgba(246,252,255,.55)';
    g.beginPath();
    g.ellipse(c.cx, c.y + c.h * 0.045, c.w * 0.43, c.h * 0.036, 0, 0, TAU);
    g.fill();
  }

  _paintCracks() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20)) return;
    const g = resizeLayer(this.cracks, w, h, this._dpr());
    g.clearRect(0, 0, w, h);
  }

  _inside(x, y) {
    const c = this.cup;
    if (!c) return false;
    return x > c.x - 6 && x < c.x + c.w + 6 && y > c.y - 6 && y < c.y + c.h + 6;
  }

  pointerDown(id, x, y) {
    if (!this._inside(x, y) || this.breakT >= 0) return false;
    this._hit(x, y);
    return true;
  }

  pointerMove(id, x, y) { return false; }

  pointerUp(id) { return false; }

  _hit(x, y) {
    const c = this.cup;
    const px = clamp(x, c.x + c.w * 0.16, c.x + c.w * 0.84);
    const py = clamp(y, c.y + c.h * 0.10, c.y + c.h * 0.88);
    this.hits += 1;
    // 금 — 두드린 자리에서 방사형으로 뻗는 지그재그
    const branches = 4 + ((Math.random() * 3) | 0);
    const base = rand(0, TAU);
    const g = this.cracks.ctx;
    for (let b = 0; b < branches; b++) {
      const a0 = base + (b / branches) * TAU + rand(-0.24, 0.24);
      let ax = px;
      let ay = py;
      let a = a0;
      const segs = 4 + ((Math.random() * 4) | 0);
      for (let s = 0; s < segs; s++) {
        const len = c.w * (0.045 + Math.random() * 0.085);
        a += rand(-0.34, 0.34);
        const bx = ax + Math.cos(a) * len;
        const by = ay + Math.sin(a) * len * 0.85;
        this.crackSegs.push({ x0: ax, y0: ay, x1: bx, y1: by, w: 0.6 + Math.random() * 0.9 });
        ax = bx; ay = by;
        if (ax < c.x + c.w * 0.05 || ax > c.x + c.w * 0.95) break;
        if (ay < c.y || ay > c.y + c.h) break;
      }
    }
    if (g) {
      g.save();
      g.lineCap = 'round';
      // 금은 유리 안에서만 — 컵 실루엣에 자른다
      this._cupPath(g, 1);
      g.clip();
      // 두드린 자리 — 작은 충격점
      g.fillStyle = 'rgba(255,255,255,.95)';
      g.beginPath();
      g.arc(px, py, Math.max(2, c.w * 0.016), 0, TAU);
      g.fill();
      g.strokeStyle = 'rgba(150,190,230,.55)';
      g.lineWidth = Math.max(0.8, c.w * 0.006);
      g.beginPath();
      g.arc(px, py, Math.max(3.5, c.w * 0.026), 0, TAU);
      g.stroke();
      for (const s of this.crackSegs) {
        // 유리 금 — 밝은 흰 선 + 옅은 그림자 선
        g.strokeStyle = 'rgba(255,255,255,.92)';
        g.lineWidth = s.w * 1.9;
        g.beginPath();
        g.moveTo(s.x0, s.y0);
        g.lineTo(s.x1, s.y1);
        g.stroke();
        g.strokeStyle = 'rgba(150,196,236,.55)';
        g.lineWidth = s.w * 0.8;
        g.beginPath();
        g.moveTo(s.x0 + 0.6, s.y0 + 0.6);
        g.lineTo(s.x1 + 0.6, s.y1 + 0.6);
        g.stroke();
      }
      g.restore();
    }
    // 유리 가루
    for (let i = 0; i < 9; i++) {
      if (this.dust.length > 70) break;
      const a = rand(0, TAU);
      this.dust.push({
        x: px, y: py, vx: Math.cos(a) * rand(20, 100), vy: Math.sin(a) * rand(20, 100) - 20,
        r: rand(0.8, 2.2), life: 0, max: rand(0.5, 1.1),
      });
    }
    this.flash = 1;
    if (this.audio) this.audio.waxCrack(clamp(0.6 + this.hits * 0.15, 0.6, 1.3));
    if (this.haptic) this.haptic('crack');
    if (this.onAction) this.onAction('crack', { x, y, power: 0.9 });
    this._hud();
    if (this.hits >= HITS_TO_BREAK) this._shatter(px, py);
  }

  _shatter(px, py) {
    const c = this.cup;
    this.breakT = 0;
    this.done = true;
    this.broken += 1;
    const rnd = mulberry((Math.random() * 9999) | 0);
    // 부채꼴 삼각 조각으로 몸통을 나눈다
    const n = 26;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * TAU + rnd() * 0.1;
      const verts = [];
      const rot = rnd() * TAU;
      const size = c.w * (0.05 + rnd() * 0.10);
      for (let k = 0; k < 3; k++) {
        const a = rot + (k / 3) * TAU + rnd() * 0.3;
        const r = size * (0.6 + rnd() * 0.7);
        verts.push([Math.cos(a) * r, Math.sin(a) * r * 0.9]);
      }
      const ox = c.x + c.w * (0.12 + rnd() * 0.76);
      const oy = c.y + c.h * (0.10 + rnd() * 0.80);
      const dir = Math.atan2(oy - py, ox - px);
      const sp = rand(70, 230);
      this.shards.push({
        verts, x: ox, y: oy, vx: Math.cos(dir) * sp + rand(-30, 30), vy: Math.sin(dir) * sp - rand(40, 150),
        rot: rnd() * TAU, spin: rand(-11, 11), life: 0, max: rand(0.9, 1.7),
        tint: rnd() > 0.5 ? 0 : 1,
      });
    }
    this.flash = 2;
    if (this.audio) this.audio.waxShatter();
    if (this.haptic) this.haptic('burst');
    if (this.onAction) this.onAction('burst', { x: c.cx, y: c.cy, power: 1 });
    this._hud();
    if (typeof this.onDone === 'function') this.onDone({ broken: this.broken });
  }

  _newCup() {
    this.hits = 0;
    this.crackSegs.length = 0;
    this.shards.length = 0;
    this.dust.length = 0;
    this.bits.length = 0;
    this.breakT = -1;
    this.done = false;
    this.flash = 0;
    this.rndSeed = (Math.random() * 9999) | 0;
    this._paintScene();
    this._paintCup();
    this._paintCracks();
    if (this.audio) this.audio.iceNewTray();
    this._hud();
  }

  update(dt) {
    const d = Math.min(0.05, Math.max(0, dt));
    this.t += d;
    if (this.flash > 0) this.flash = Math.max(0, this.flash - d * 3.4);
    for (let i = this.dust.length - 1; i >= 0; i--) {
      const p = this.dust[i];
      p.life += d;
      p.vy += 360 * d;
      p.x += p.vx * d;
      p.y += p.vy * d;
      if (p.life > p.max) this.dust.splice(i, 1);
    }
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i];
      s.life += d;
      s.vy += 780 * d;
      s.x += s.vx * d;
      s.y += s.vy * d;
      s.rot += s.spin * d;
      s.vx *= 0.995;
      if (s.life > s.max || s.y > this.h + 40) this.shards.splice(i, 1);
    }
    if (this.breakT >= 0) {
      this.breakT += d;
      if (this.breakT > 1.5) this._newCup();
    }
  }

  draw(ctx) {
    const { w, h } = this;
    if (!(w > 4) || !(h > 4)) return;
    if (this.scene.canvas.width > 1) ctx.drawImage(this.scene.canvas, 0, 0, w, h);
    // 파열 뒤에는 컵을 지운다 (금 간 컵 → 조각만 남는다)
    if (this.breakT < 0) {
      if (this.cupLayer.canvas.width > 1) ctx.drawImage(this.cupLayer.canvas, 0, 0, w, h);
      if (this.cracks.canvas.width > 1) ctx.drawImage(this.cracks.canvas, 0, 0, w, h);
    }
    // 유리 조각
    for (const s of this.shards) {
      const k = s.life / s.max;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.globalAlpha = Math.max(0, 1 - k * k);
      const g = ctx.createLinearGradient(-10, -10, 10, 10);
      if (s.tint === 0) {
        g.addColorStop(0, 'rgba(255,255,255,.95)');
        g.addColorStop(0.5, 'rgba(206,236,255,.9)');
        g.addColorStop(1, 'rgba(158,206,244,.85)');
      } else {
        g.addColorStop(0, 'rgba(255,255,255,.92)');
        g.addColorStop(0.6, 'rgba(226,248,255,.9)');
        g.addColorStop(1, 'rgba(186,226,246,.8)');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(s.verts[0][0], s.verts[0][1]);
      ctx.lineTo(s.verts[1][0], s.verts[1][1]);
      ctx.lineTo(s.verts[2][0], s.verts[2][1]);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.8)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.restore();
    }
    // 가루
    for (const p of this.dust) {
      const k = p.life / p.max;
      ctx.fillStyle = `rgba(255,255,255,${(0.9 * (1 - k)).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (1 - k * 0.3), 0, TAU);
      ctx.fill();
    }
    // 두드린 순간의 번쩍임
    if (this.flash > 0 && this.breakT < 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.55, this.flash * 0.30);
      ctx.fillStyle = 'rgba(255,255,255,1)';
      ctx.beginPath();
      ctx.ellipse(this.cup.cx, this.cup.cy, this.cup.w * 0.5, this.cup.h * 0.5, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    if (this.breakT >= 0) {
      const k = clamp(this.breakT / 1.5, 0, 1);
      ctx.save();
      ctx.globalAlpha = Math.min(1, (1 - k) * 3);
      ctx.fillStyle = 'rgba(90,78,110,.92)';
      ctx.font = `900 ${Math.round(Math.max(16, h * 0.028))}px -apple-system, "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('와르르!', w / 2, h * 0.16);
      ctx.restore();
    }
  }

  debug() {
    return {
      type: this.type, hits: this.hits, broken: this.broken, segs: this.crackSegs.length,
      shards: this.shards.length, dust: this.dust.length, done: this.done,
      cup: this.cup ? [Math.round(this.cup.w), Math.round(this.cup.h)] : null,
      canvas: [Math.round(this.w), Math.round(this.h)],
    };
  }
}
