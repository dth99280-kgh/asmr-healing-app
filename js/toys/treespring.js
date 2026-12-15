/* treespring.js — v1.8.0 새 장난감 「트리 스파이럴」
   크리스마스 트리 모양 스프링(코일 링을 층층이 쌓은 것)을 누르면 링이 오그라들며 납작해지고,
   손을 떼면 통통 튀며 제자리로 돌아온다. 짤랑 — 장식이 흔들린다.
   · 누르는 동안은 눌린 채로 버티고, 떼는 순간 스프링이 두어 번 튄다.
   · 튈 때마다 별·방울이 반짝인다. */

import { clamp, rand, softShadow, createLayer, resizeLayer, mulberry, roundRect } from '../draw.js';

const TAU = Math.PI * 2;
const RINGS = 11;

export class TreeSpring {
  constructor({ audio = null, haptic = null, onAction = null, onHud = null, onDone = null } = {}) {
    this.type = 'treespring';
    this.name = '트리 스파이럴';
    this.audio = audio;
    this.haptic = haptic;
    this.onAction = onAction;
    this.onHud = onHud;
    this.onDone = onDone;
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
    this.s = 0;            // 눌림(0 = 서 있음, 1 = 완전히 눌림)
    this.v = 0;            // 눌림 속도
    this.sway = 0;
    this.swayV = 0;
    this.bounces = 0;
    this.holds = 0;
    this.pressed = false;
    this.sparks = [];
    this.wasDown = false;
    this.rndSeed = (Math.random() * 9999) | 0;
    this._layout();
    this.baseKey = '';
    this._paintScene();
    this._hud();
  }

  _layout() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20)) {
      this.tree = { cx: 0, base: 0, top: 0, R: 1 };
      return;
    }
    const padTop = Math.max(44, h * 0.085);
    const R = Math.min(w * 0.36, (h - padTop) * 0.30, 200);
    const baseY = padTop + (h - padTop) * 0.80;
    const treeH = Math.min((h - padTop) * 0.62, R * 2.9);
    this.tree = { cx: w / 2, base: baseY, top: baseY - treeH, R, h: treeH };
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
    if (typeof this.onHud === 'function') {
      this.onHud({
        kind: 'treespring', score: this.bounces, unit: '번', combo: 0, hearts: null,
        meta: `${this.bounces}번 튀었어요 · 눌렀다 놓아 보세요`,
      });
    }
  }

  _paintScene() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20) || !this.tree) return;
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key === this.baseKey) return;
    this.baseKey = key;
    const g = resizeLayer(this.scene, w, h, this._dpr());
    const bg = g.createLinearGradient(0, 0, w * 0.45, h);
    bg.addColorStop(0, '#eef7f4');
    bg.addColorStop(0.5, '#f4f1ff');
    bg.addColorStop(1, '#fff2f4');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    // 눈처럼 옅은 반짝임
    const rnd = mulberry(this.rndSeed);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(255,255,255,${(0.25 + rnd() * 0.5).toFixed(2)})`;
      g.beginPath();
      g.arc(rnd() * w, rnd() * h, 0.8 + rnd() * 2.2, 0, TAU);
      g.fill();
    }
    const t = this.tree;
    // 트리 아래 부드러운 바닥
    const glow = g.createRadialGradient(t.cx, t.base + 6, 0, t.cx, t.base + 6, t.R * 2.0);
    glow.addColorStop(0, 'rgba(255,255,255,.65)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = glow;
    g.beginPath();
    g.ellipse(t.cx, t.base + 6, t.R * 2.0, t.R * 0.55, 0, 0, TAU);
    g.fill();
    softShadow(g, t.cx, t.base + 8, t.R * 1.02, t.R * 0.22, 0.20);
  }

  _hit(x, y) {
    const t = this.tree;
    if (!t) return false;
    const bottom = t.base + t.R * 0.1;
    const top = t.top - t.R * 0.25;
    if (y < top || y > bottom) return false;
    const k = clamp((bottom - y) / Math.max(1, bottom - top), 0, 1);
    const halfW = t.R * (0.12 + k * 0.92);
    return Math.abs(x - t.cx) <= halfW + t.R * 0.10;
  }

  pointerDown(id, x, y) {
    if (!this._hit(x, y)) return false;
    this.active.set(id, { x, y });
    this.pressed = true;
    this.holds += 1;
    // 누르면 아래로 눌린다
    this.v += 2.6;
    if (this.audio) this.audio.fidgetPress();
    if (this.haptic) this.haptic('press');
    if (this.onAction) this.onAction('press', { x, y, power: 0.8 });
    return true;
  }

  pointerMove(id, x, y) {
    const p = this.active.get(id);
    if (!p) return false;
    p.x = x; p.y = y;
    // 끌면 살짝 흔들린다
    this.swayV += (x - (this.tree ? this.tree.cx : x)) * 0.0006;
    return true;
  }

  pointerUp(id) {
    const had = this.active.delete(id);
    if (had) {
      this.pressed = false;
      this.wasDown = true;
      // 손을 떼면 스프링이 튄다
      this.v -= 5.2;
      this.bounces += 1;
      if (this.audio) {
        this.audio.fidgetBoing(0.9);
        const base = 3 + ((Math.random() * 2) | 0);
        this.audio.epopBeep(base + 3);
        setTimeout(() => this.audio && this.audio.epopBeep(base + 4), 90);
      }
      if (this.haptic) this.haptic('boing');
      if (this.spark(8, this.tree ? this.tree.cx : this.w / 2, this.tree ? this.tree.top : this.h * 0.3)) { /* noop */ }
      if (this.onAction) this.onAction('boing', { x: this.tree ? this.tree.cx : this.w / 2, y: this.tree ? this.tree.top : 0, power: 1 });
      this._hud();
    }
    return had;
  }

  spark(n, x, y) {
    for (let i = 0; i < n; i++) {
      if (this.sparks.length > 80) break;
      const a = rand(0, TAU);
      this.sparks.push({
        x: x + rand(-this.tree.R * 0.5, this.tree.R * 0.5), y: y + rand(0, this.tree.h * 0.5),
        vx: Math.cos(a) * rand(16, 70), vy: Math.sin(a) * rand(16, 70) - 30,
        r: rand(1.2, 3.0), life: 0, max: rand(0.5, 1.2),
        warm: Math.random() > 0.4,
      });
    }
    return true;
  }

  update(dt) {
    const d = Math.min(0.05, Math.max(0, dt));
    this.t += d;
    // 스프링 — 누르는 동안 목표 0.55, 떼면 0 으로 튕기며 오버슈트
    const target = this.pressed ? 0.55 : 0;
    const k = this.pressed ? 190 : 120;
    const c = this.pressed ? 26 : 9;
    this.v += (target - this.s) * k * d - this.v * c * d;
    const prev = this.s;
    this.s = clamp(this.s + this.v * d, -0.18, 0.80);
    if (this.s >= 0.30 && prev < 0.30 && !this.pressed) this.bounces += 0;
    if (!this.pressed) {
      // 바운스 감지 — 눌림이 줄었다 늘었다 하는 순간
      if (prev > 0.06 && this.s <= 0.06 && Math.abs(this.v) > 0.6) {
        if (this.audio) this.audio.fidgetBoing(clamp(Math.abs(this.v) / 6, 0.25, 0.8));
      }
    }
    // 좌우 흔들림
    this.swayV += -this.sway * 60 * d - this.swayV * 5.4 * d;
    this.sway = clamp(this.sway + this.swayV * d, -0.5, 0.5);
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const p = this.sparks[i];
      p.life += d;
      p.vy += 80 * d;
      p.x += p.vx * d;
      p.y += p.vy * d;
      if (p.life > p.max) this.sparks.splice(i, 1);
    }
    if (this.pressed) this._hudThrottled(d);
  }

  _hudThrottled() { /* 누르는 동안은 상태만 유지 */ }

  draw(ctx) {
    const { w, h } = this;
    if (!(w > 4) || !(h > 4)) return;
    if (this.scene.canvas.width > 1) ctx.drawImage(this.scene.canvas, 0, 0, w, h);
    const t = this.tree;
    if (!t || !(t.R > 4)) return;
    const squash = clamp(this.s, -0.18, 0.85);
    const scaleY = 1 - squash * 0.62;
    const spread = 1 + squash * 0.20;
    const cx = t.cx + this.sway * t.R * 0.16;
    const baseY = t.base;
    const treeH = t.h * scaleY;
    const topY = baseY - treeH;
    const R = t.R * spread;

    ctx.save();
    // 기둥 그림자 (바닥)
    softShadow(ctx, cx, baseY + 6, R * 0.95, R * 0.20, 0.16);

    // 코일 — 링을 떼어 놓지 않고 하나의 나선으로 이어 그린다 (스프링처럼 보이게)
    const turns = 7.2;
    const N = 280;
    const coilPt = (t) => {
      const a = t * TAU * turns + this.t * 0.25;
      const rr = R * (1 - t * 0.93) * 1.0;
      const yy = baseY - treeH * t - rr * 0.16 * Math.sin(a) * 0.5;
      return { x: cx + Math.cos(a) * rr, y: yy, z: Math.sin(a), t };
    };
    const pts = [];
    for (let i = 0; i <= N; i++) pts.push(coilPt(i / N));
    // 뒤쪽(반대편) 먼저 — 어두운 결
    const band = Math.max(4, R * 0.115);
    const strokeSegs = (filter, color, width) => {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      let pen = false;
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i], p1 = pts[i + 1];
        const on = filter(p0, p1);
        if (on) {
          if (!pen) { ctx.moveTo(p0.x, p0.y); pen = true; }
          ctx.lineTo(p1.x, p1.y);
        } else if (pen) { pen = false; }
      }
      ctx.stroke();
      ctx.restore();
    };
    strokeSegs((a, b) => (a.z + b.z) < 0.1, 'rgba(88,168,138,.95)', band);
    strokeSegs((a, b) => (a.z + b.z) < 0.1, 'rgba(255,255,255,.35)', band * 0.32);
    // 앞쪽 — 밝은 결
    strokeSegs((a, b) => (a.z + b.z) >= 0.1, 'rgba(150,224,198,.98)', band);
    strokeSegs((a, b) => (a.z + b.z) >= 0.1, 'rgba(255,255,255,.55)', band * 0.30);
    // 링 사이 그림자 — 겹친 코일의 아래 그늘
    ctx.save();
    ctx.globalAlpha = 0.18;
    strokeSegs((a, b) => (a.z + b.z) >= 0.1, 'rgba(86,150,126,1)', band * 0.32);
    ctx.restore();
    // 장식 방울 — 앞쪽 코일 위에
    for (let i = 0; i < 7; i++) {
      const t = 0.16 + i * 0.115;
      const p = coilPt(t);
      if (Math.sin(p.x * 0.1 + i) > 0.2 && p.z < 0) continue;
      const orb = Math.max(3.2, band * 0.42);
      const tint = i % 3 === 0 ? ['#fff6cf', '#ffd977', '#efb341'] : i % 3 === 1 ? ['#fff0f6', '#ffb3d0', '#ef89af'] : ['#f0f5ff', '#b9d3f5', '#8fb4e4'];
      const og = ctx.createRadialGradient(p.x - orb * 0.3, p.y - orb * 0.35, 1, p.x, p.y, orb);
      og.addColorStop(0, tint[0]);
      og.addColorStop(0.6, tint[1]);
      og.addColorStop(1, tint[2]);
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.arc(p.x, p.y, orb, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.9)';
      ctx.lineWidth = Math.max(0.8, orb * 0.2);
      ctx.stroke();
    }
    // 꼭대기 별
    const starY = topY - R * 0.10;
    const star = R * 0.24;
    ctx.save();
    ctx.translate(cx, starY);
    ctx.rotate(Math.sin(this.t * 1.6) * 0.10);
    const sg = ctx.createRadialGradient(-star * 0.2, -star * 0.2, 1, 0, 0, star);
    sg.addColorStop(0, '#fffdf0');
    sg.addColorStop(0.55, '#ffe8a3');
    sg.addColorStop(1, '#f4c85a');
    ctx.fillStyle = sg;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i / 10) * TAU;
      const r = i % 2 ? star * 0.44 : star;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.95)';
    ctx.lineWidth = Math.max(1, star * 0.10);
    ctx.stroke();
    ctx.restore();
    // 반짝이
    for (const p of this.sparks) {
      const k = p.life / p.max;
      const a = 0.9 * (1 - k);
      ctx.fillStyle = p.warm ? `rgba(255,232,164,${a.toFixed(2)})` : `rgba(255,255,255,${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (1 - k * 0.3), 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  debug() {
    return {
      type: this.type, s: Math.round(this.s * 1000) / 1000, v: Math.round(this.v * 100) / 100,
      bounces: this.bounces, holds: this.holds, pressed: this.pressed,
      sparks: this.sparks.length, active: this.active.size,
      tree: this.tree ? [Math.round(this.tree.R), Math.round(this.tree.h)] : null,
      canvas: [Math.round(this.w), Math.round(this.h)],
    };
  }
}
