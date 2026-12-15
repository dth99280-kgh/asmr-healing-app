/* spinner.js — v1.8.0 새 장난감 「피젯 스피너」
   세 날개 스피너를 손끝으로 끌어 돌리면 관성으로 계속 돈다. 베어링이 지날 때마다 딸깍,
   빠르게 돌면 드르륵 — 손을 떼도 한참을 돌아가는 그 느낌.
   · 어디를 잡아도 중심을 축으로 각속도가 붙는다 (끌어서 던지듯).
   · 날개에는 진주 베어링 세 개 — 회전에 맞춰 반짝인다. */

import { clamp, rand, rgba, softShadow, createLayer, resizeLayer, mulberry, roundRect } from '../draw.js';

const TAU = Math.PI * 2;
const MAX_OMEGA = 26;         // rad/s
const FRICTION = 0.55;        // 초당 감쇠 계수 (관성)
const TICK_AT = 6;            // 60도마다 딸깍

const BLADE_COLORS = [
  ['#ffe1ec', '#ff9fbe'],
  ['#d9f7ea', '#8fdcc2'],
  ['#e6dcff', '#b4a0ef'],
];

export class Spinner {
  constructor({ audio = null, haptic = null, onAction = null, onHud = null, onDone = null } = {}) {
    this.type = 'spinner';
    this.name = '피젯 스피너';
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
    this.angle = -Math.PI * 0.5;
    this.omega = 0;
    this.turns = 0;
    this.spins = 0;
    this.lastTick = 0;
    this.lastSpinSfx = -9;
    this.grab = null;
    this.rndSeed = (Math.random() * 9999) | 0;
    this._layout();
    this.baseKey = '';
    this._paintScene();
    this._hud();
  }

  _layout() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20)) {
      this.spin = { cx: 0, cy: 0, R: 1 };
      return;
    }
    const padTop = Math.max(44, h * 0.085);
    const R = Math.min(w * 0.36, (h - padTop) * 0.34, 210);
    this.spin = { cx: w / 2, cy: padTop + (h - padTop) * 0.50, R };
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
        kind: 'spinner', score: Math.floor(this.turns), unit: '바퀴', combo: 0, hearts: null,
        meta: `${this.turns.toFixed(1)}바퀴 돌았어요 · 지금 ${Math.abs(this.omega) < 0.4 ? '멈춤' : '도는 중'}`,
      });
    }
  }

  _paintScene() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20) || !this.spin) return;
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key === this.baseKey) return;
    this.baseKey = key;
    const g = resizeLayer(this.scene, w, h, this._dpr());
    const bg = g.createLinearGradient(0, 0, w * 0.45, h);
    bg.addColorStop(0, '#f7f0ff');
    bg.addColorStop(0.5, '#ffeef6');
    bg.addColorStop(1, '#eef8fb');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    // 무대 — 은은한 원
    const s = this.spin;
    const disc = g.createRadialGradient(s.cx, s.cy - s.R * 0.3, s.R * 0.1, s.cx, s.cy, s.R * 1.5);
    disc.addColorStop(0, 'rgba(255,255,255,.55)');
    disc.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = disc;
    g.beginPath();
    g.arc(s.cx, s.cy, s.R * 1.5, 0, TAU);
    g.fill();
    softShadow(g, s.cx, s.cy + s.R * 0.86, s.R * 0.62, s.R * 0.14, 0.22);
  }

  /* ── 입력 ────────────────────────────────────────── */
  pointerDown(id, x, y) {
    const s = this.spin;
    const dx = x - s.cx;
    const dy = y - s.cy;
    if (Math.hypot(dx, dy) > s.R * 1.16) return false;
    this.grab = { id, a: Math.atan2(dy, dx), t: this.t, omega: this.omega };
    this.active.set(id, { x, y });
    if (this.audio) this.audio.fidgetPress();
    if (this.haptic) this.haptic('press');
    return true;
  }

  pointerMove(id, x, y) {
    const g0 = this.grab;
    if (!g0 || g0.id !== id) return false;
    const s = this.spin;
    const a = Math.atan2(y - s.cy, x - s.cx);
    let da = a - g0.a;
    while (da > Math.PI) da -= TAU;
    while (da < -Math.PI) da += TAU;
    const dt = Math.max(0.008, this.t - g0.t);
    this.angle += da;
    this.turns += Math.abs(da) / TAU;
    // 손이 움직인 만큼 각속도 — 던지면 그 속도가 남는다
    const inst = clamp(da / dt, -MAX_OMEGA, MAX_OMEGA);
    this.omega = this.omega * 0.45 + inst * 0.55;
    g0.a = a;
    g0.t = this.t;
    this._tickSound();
    if (this.haptic && Math.abs(this.omega) > 3) this.haptic('tick');
    if (this.onAction) this.onAction('spin', { x, y, power: clamp(Math.abs(this.omega) / MAX_OMEGA, 0.2, 1) });
    return true;
  }

  pointerUp(id) {
    const had = this.active.delete(id);
    if (this.grab && this.grab.id === id) {
      this.grab = null;
      if (Math.abs(this.omega) > 2.2) {
        this.spins += 1;
        if (this.audio) this.audio.fidgetSpin(clamp(Math.abs(this.omega) / 12, 0.4, 1.5));
        if (this.haptic) this.haptic('spin');
      }
    }
    return had;
  }

  /** 베어링이 60도 지날 때마다 딸깍 */
  _tickSound() {
    const step = Math.floor(Math.abs(this.angle) / (TAU / 6));
    if (step === this.lastTick) return;
    this.lastTick = step;
    if (this.audio && Math.abs(this.omega) > 1.2) this.audio.fidgetTick(clamp(Math.abs(this.omega) / 14, 0.25, 1));
  }

  update(dt) {
    const d = Math.min(0.05, Math.max(0, dt));
    this.t += d;
    if (!this.grab && Math.abs(this.omega) > 0.02) {
      this.angle += this.omega * d;
      // 관성 감쇠 — 빠를 때는 천천히, 느릴 때는 빨리 멈춘다
      const decay = Math.exp(-FRICTION * (0.55 + Math.abs(this.omega) * 0.06) * d);
      this.omega *= decay;
      if (Math.abs(this.omega) < 0.05) this.omega = 0;
      this._tickSound();
      if (this.audio && Math.abs(this.omega) > 9 && this.t - this.lastSpinSfx > 0.9) {
        this.lastSpinSfx = this.t;
        this.audio.fidgetSpin(clamp(Math.abs(this.omega) / 16, 0.35, 1.2));
      }
    }
    const before = this.turns;
    this.turns += Math.abs(this.omega) * d / TAU;
    if (Math.floor(this.turns) !== Math.floor(before)) this._hud();
  }

  draw(ctx) {
    const { w, h } = this;
    if (!(w > 4) || !(h > 4)) return;
    if (this.scene.canvas.width > 1) ctx.drawImage(this.scene.canvas, 0, 0, w, h);
    const s = this.spin;
    if (!s || !(s.R > 6)) return;
    const speed = Math.abs(this.omega);
    // 빠를 때는 잔상 두 겹 — 회전감이 살아난다
    const trails = speed > 6 ? 2 : 0;
    for (let t = trails; t >= 0; t--) {
      const off = t === 0 ? 0 : -Math.sign(this.omega) * (t * 0.16);
      const alpha = t === 0 ? 1 : 0.16;
      this._drawSpinner(ctx, this.angle + off, alpha, speed);
    }
    // 중심 캡
    ctx.save();
    ctx.globalAlpha = 0.98;
    const cap = ctx.createRadialGradient(s.cx - s.R * 0.08, s.cy - s.R * 0.10, 1, s.cx, s.cy, s.R * 0.22);
    cap.addColorStop(0, '#ffffff');
    cap.addColorStop(0.65, '#f2e9ff');
    cap.addColorStop(1, '#cbb8ec');
    ctx.fillStyle = cap;
    ctx.beginPath();
    ctx.arc(s.cx, s.cy, s.R * 0.20, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.95)';
    ctx.lineWidth = Math.max(1.4, s.R * 0.018);
    ctx.beginPath();
    ctx.arc(s.cx, s.cy, s.R * 0.20, 0, TAU);
    ctx.stroke();
    // 손끝 접촉 광
    if (this.grab) {
      const p = this.active.get(this.grab.id);
      if (p) {
        const rg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, s.R * 0.3);
        rg.addColorStop(0, 'rgba(255,255,255,.55)');
        rg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(p.x, p.y, s.R * 0.3, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  _drawSpinner(ctx, angle, alpha, speed) {
    const s = this.spin;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(s.cx, s.cy);
    ctx.rotate(angle);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU;
      const col = BLADE_COLORS[i % 3];
      ctx.save();
      ctx.rotate(a);
      // 날개 — 중심에서 뻗는 둥근 막대
      const bw = s.R * 0.40;
      const bl = s.R * 0.80;
      const g = ctx.createLinearGradient(0, 0, bl, 0);
      g.addColorStop(0, col[0]);
      g.addColorStop(0.55, col[0]);
      g.addColorStop(1, col[1]);
      ctx.fillStyle = g;
      roundRect(ctx, s.R * 0.02, -bw / 2, bl, bw, bw * 0.46);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.85)';
      ctx.lineWidth = Math.max(1, s.R * 0.012);
      roundRect(ctx, s.R * 0.02, -bw / 2, bl, bw, bw * 0.46);
      ctx.stroke();
      // 날개 위 하이라이트
      ctx.fillStyle = 'rgba(255,255,255,.45)';
      roundRect(ctx, s.R * 0.16, -bw * 0.32, bl - s.R * 0.28, bw * 0.20, bw * 0.12);
      ctx.fill();
      // 진주 베어링
      const bx = bl - bw * 0.18;
      const by = 0;
      const br = bw * 0.32;
      const pearl = ctx.createRadialGradient(bx - br * 0.35, by - br * 0.38, br * 0.1, bx, by, br);
      pearl.addColorStop(0, '#ffffff');
      pearl.addColorStop(0.55, '#fff2f8');
      pearl.addColorStop(1, '#e6c8dc');
      ctx.fillStyle = pearl;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.95)';
      ctx.lineWidth = Math.max(1, br * 0.16);
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, TAU);
      ctx.stroke();
      // 회전 잔상 무늬 — 빠를 때만
      if (speed > 8) {
        ctx.strokeStyle = `rgba(255,255,255,${clamp((speed - 8) / 18, 0, 0.5).toFixed(2)})`;
        ctx.lineWidth = Math.max(1, br * 0.14);
        ctx.beginPath();
        ctx.arc(bx, by, br * 0.6, 0.4, 2.4);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  debug() {
    return {
      type: this.type, angle: Math.round(this.angle * 100) / 100, omega: Math.round(this.omega * 100) / 100,
      turns: Math.round(this.turns * 100) / 100, spins: this.spins, grabbing: !!this.grab,
      R: Math.round(this.spin ? this.spin.R : 0), active: this.active.size,
      canvas: [Math.round(this.w), Math.round(this.h)],
    };
  }
}
