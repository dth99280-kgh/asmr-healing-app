/* gears.js — v1.8.0 새 장난감 「톱니 스피너」
   톱니 기어 세 개가 맞물려 있다. 하나를 끌어 돌리면 나머지가 반대 방향으로 따라 돈다.
   이빨이 맞물릴 때마다 또각, 빠르면 드르르륵. 손을 떼면 관성으로 조금 더 돌아간다.
   · 색은 파스텔 라벤더·민트·피치 — 이빨마다 둥근 면취. */

import { clamp, softShadow, createLayer, resizeLayer, mulberry, roundRect } from '../draw.js';

const TAU = Math.PI * 2;

export class Gears {
  constructor({ audio = null, haptic = null, onAction = null, onHud = null, onDone = null } = {}) {
    this.type = 'gears';
    this.name = '톱니 스피너';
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
    this.turns = 0;
    this.spins = 0;
    this.grab = null;
    this.omegas = [0, 0, 0];
    this.lastTick = [0, 0, 0];
    this.lastSfx = -9;
    this.rndSeed = (Math.random() * 9999) | 0;
    this._layout();
    this.baseKey = '';
    this._paintScene();
    this._hud();
  }

  _layout() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20)) {
      this.gears = [];
      return;
    }
    const padTop = Math.max(44, h * 0.085);
    // 큰 기어 아래, 작은 두 기어가 위 좌우로 물린다 — 무대 안에 다 들어오는 배치
    const R1 = Math.min(w * 0.235, (h - padTop) * 0.20, 130);
    const R2 = R1 * 0.60;
    const cx = w * 0.5;
    const cy = padTop + (h - padTop) * 0.56;
    const dist = R1 + R2 - R1 * 0.085;
    const aL = Math.PI * 1.19;
    const aR = Math.PI * 1.81;
    this.gears = [
      { cx, cy, R: R1, teeth: 18, angle: 0.0, tint: 0, om: 0 },
      { cx: cx + Math.cos(aL) * dist, cy: cy + Math.sin(aL) * dist, R: R2, teeth: 12, angle: 0.12, tint: 1, om: 0 },
      { cx: cx + Math.cos(aR) * dist, cy: cy + Math.sin(aR) * dist, R: R2, teeth: 12, angle: -0.09, tint: 2, om: 0 },
    ];
    // 맞물린 상대 — 가운데를 축으로 좌우 두 기어가 물린다
    this.mesh = [[1, 2], [0], [0]];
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
        kind: 'gears', score: Math.floor(this.turns), unit: '바퀴', combo: 0, hearts: null,
        meta: `${Math.floor(this.turns)}바퀴 · 세 기어가 함께 돌아요`,
      });
    }
  }

  _paintScene() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20) || !this.gears || !this.gears.length) return;
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key === this.baseKey) return;
    this.baseKey = key;
    const g = resizeLayer(this.scene, w, h, this._dpr());
    const bg = g.createLinearGradient(0, 0, w * 0.45, h);
    bg.addColorStop(0, '#f2f6ff');
    bg.addColorStop(0.5, '#f7f0ff');
    bg.addColorStop(1, '#fdf4ee');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    const c = this.gears[0];
    const disc = g.createRadialGradient(c.cx, c.cy - c.R * 0.2, c.R * 0.2, c.cx, c.cy, c.R * 2.4);
    disc.addColorStop(0, 'rgba(255,255,255,.55)');
    disc.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = disc;
    g.beginPath();
    g.arc(c.cx, c.cy, c.R * 2.4, 0, TAU);
    g.fill();
    for (const gr of this.gears) softShadow(g, gr.cx, gr.cy + gr.R * 0.92, gr.R * 0.72, gr.R * 0.16, 0.16);
  }

  _gearAt(x, y) {
    if (!this.gears) return -1;
    for (let i = 0; i < this.gears.length; i++) {
      const g = this.gears[i];
      if (Math.hypot(x - g.cx, y - g.cy) <= g.R * 1.14) return i;
    }
    return -1;
  }

  pointerDown(id, x, y) {
    const i = this._gearAt(x, y);
    if (i < 0) return false;
    const g = this.gears[i];
    this.grab = { id, i, a: Math.atan2(y - g.cy, x - g.cx), t: this.t };
    this.active.set(id, { x, y });
    if (this.audio) this.audio.fidgetPress();
    if (this.haptic) this.haptic('press');
    return true;
  }

  pointerMove(id, x, y) {
    const gb = this.grab;
    if (!gb || gb.id !== id) return false;
    const g = this.gears[gb.i];
    const a = Math.atan2(y - g.cy, x - g.cx);
    let da = a - gb.a;
    while (da > Math.PI) da -= TAU;
    while (da < -Math.PI) da += TAU;
    const dt = Math.max(0.008, this.t - gb.t);
    this._turn(gb.i, da);
    this.omegas[gb.i] = this.omegas[gb.i] * 0.4 + clamp(da / dt, -22, 22) * 0.6;
    // 물린 기어의 각속도 — 반대 방향, 반지름 비율만큼
    for (let k = 0; k < this.gears.length; k++) {
      if (k === gb.i) continue;
      this.omegas[k] = -this.omegas[gb.i] * (g.R / this.gears[k].R) * 0.9;
    }
    gb.a = a;
    gb.t = this.t;
    if (Math.abs(da) > 0.004) {
      this._tick(da);
      if (this.haptic) this.haptic('gear');
      if (this.onAction) this.onAction('gear', { x, y, power: clamp(Math.abs(da) * 8, 0.2, 1) });
    }
    return true;
  }

  pointerUp(id) {
    const had = this.active.delete(id);
    if (this.grab && this.grab.id === id) {
      const w0 = Math.abs(this.omegas[this.grab.i]);
      if (w0 > 1.6) {
        this.spins += 1;
        if (this.audio) this.audio.fidgetSpin(clamp(w0 / 12, 0.4, 1.4));
        if (this.haptic) this.haptic('spin');
      }
      this.grab = null;
    }
    return had;
  }

  /** 기어 i 를 da 만큼 돌리고, 물린 기어를 반대 방향·반지름 비율로 함께 돌린다 */
  _turn(i, da) {
    const seen = new Set();
    const step = (k, d) => {
      if (!this.gears[k] || seen.has(k)) return;
      seen.add(k);
      const src = this.gears[k];
      src.angle += d;
      for (const j of this.mesh[k]) {
        if (seen.has(j)) continue;
        step(j, -d * (src.R / this.gears[j].R));
      }
    };
    step(i, da);
    this.turns += Math.abs(da) / TAU;
  }

  _tick(da) {
    const g = this.gears[this.grab ? this.grab.i : 0];
    if (!g) return;
    const step = Math.floor(Math.abs(g.angle) / (TAU / g.teeth));
    if (step === this.lastTick[this.grab ? this.grab.i : 0]) return;
    this.lastTick[this.grab ? this.grab.i : 0] = step;
    if (this.audio) this.audio.fidgetGear(clamp(Math.abs(da) * 14, 0.3, 1.2));
  }

  update(dt) {
    const d = Math.min(0.05, Math.max(0, dt));
    this.t += d;
    if (!this.grab) {
      let any = false;
      for (let i = 0; i < this.gears.length; i++) {
        const om = this.omegas[i];
        if (Math.abs(om) < 0.05) { this.omegas[i] = 0; continue; }
        any = true;
        const da = om * d;
        this.gears[i].angle += da;
        this.omegas[i] *= Math.exp(-0.85 * (0.6 + Math.abs(om) * 0.05) * d);
        this.turns += Math.abs(da) / TAU * 0.34;
        this._tickIdle(i, da, om);
      }
      if (any && this.audio && this.t - this.lastSfx > 1.1) {
        this.lastSfx = this.t;
        const mx = Math.max(...this.omegas.map(Math.abs));
        if (mx > 3) this.audio.fidgetSpin(clamp(mx / 14, 0.3, 1.2));
      }
      if (any) this._hud();
    }
  }

  _tickIdle(i, da, om) {
    const g = this.gears[i];
    const step = Math.floor(Math.abs(g.angle) / (TAU / g.teeth));
    if (step === this.lastTick[i]) return;
    this.lastTick[i] = step;
    if (this.audio && Math.abs(om) > 0.8) this.audio.fidgetGear(clamp(Math.abs(om) / 10, 0.2, 1));
  }

  draw(ctx) {
    const { w, h } = this;
    if (!(w > 4) || !(h > 4)) return;
    if (this.scene.canvas.width > 1) ctx.drawImage(this.scene.canvas, 0, 0, w, h);
    if (!this.gears) return;
    // 뒤 기어부터 그려 겹침이 자연스럽게
    const order = [1, 2, 0];
    for (const i of order) {
      const g = this.gears[i];
      if (g) this._drawGear(ctx, g, i === (this.grab ? this.grab.i : -1));
    }
    // 손끝 광
    if (this.grab) {
      const p = this.active.get(this.grab.id);
      const g = this.gears[this.grab.i];
      if (p && g) {
        const rg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, g.R * 0.5);
        rg.addColorStop(0, 'rgba(255,255,255,.45)');
        rg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(p.x, p.y, g.R * 0.5, 0, TAU);
        ctx.fill();
      }
    }
  }

  _drawGear(ctx, g, active) {
    const COL = [
      ['#efe4ff', '#c4aaf0', '#a888dd'],
      ['#dcf8ee', '#a2e3cb', '#7cc9ad'],
      ['#ffe9de', '#ffc3a4', '#f2a184'],
    ][g.tint];
    ctx.save();
    ctx.translate(g.cx, g.cy);
    ctx.rotate(g.angle);
    const R = g.R;
    const tw = TAU / g.teeth;
    const toothH = R * 0.185;
    // 이빨 — 둥근 사다리꼴을 기어 둘레에
    const body = ctx.createRadialGradient(-R * 0.2, -R * 0.24, R * 0.15, 0, 0, R * 1.06);
    body.addColorStop(0, COL[0]);
    body.addColorStop(0.62, COL[1]);
    body.addColorStop(1, COL[2]);
    ctx.fillStyle = body;
    ctx.strokeStyle = 'rgba(255,255,255,.8)';
    ctx.lineWidth = Math.max(1, R * 0.014);
    const rIn = R * 0.94;
    const rOut = R * 1.0 + toothH;
    const P = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
    ctx.beginPath();
    for (let i = 0; i < g.teeth; i++) {
      const a0 = i * tw - tw * 0.34;
      const a1 = i * tw - tw * 0.22;
      const a2 = i * tw + tw * 0.22;
      const a3 = i * tw + tw * 0.34;
      const p0 = P(a0, rIn), p1 = P(a1, rOut), p2 = P(a2, rOut), p3 = P(a3, rIn);
      const m1 = P((a0 + a1) / 2, (rIn + rOut) / 2);
      const m2 = P((a2 + a3) / 2, (rIn + rOut) / 2);
      if (i === 0) ctx.moveTo(p0[0], p0[1]);
      else ctx.lineTo(p0[0], p0[1]);
      ctx.quadraticCurveTo(m1[0], m1[1], p1[0], p1[1]);
      ctx.lineTo(p2[0], p2[1]);
      ctx.quadraticCurveTo(m2[0], m2[1], p3[0], p3[1]);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // 기어 몸통
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.945, 0, TAU);
    const b2 = ctx.createRadialGradient(-R * 0.2, -R * 0.24, R * 0.1, 0, 0, R);
    b2.addColorStop(0, '#ffffff');
    b2.addColorStop(0.55, COL[0]);
    b2.addColorStop(1, COL[1]);
    ctx.fillStyle = b2;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.85)';
    ctx.lineWidth = Math.max(1, R * 0.012);
    ctx.stroke();
    // 안쪽 홈 — 살대 세 개와 중심 구멍
    ctx.strokeStyle = 'rgba(255,255,255,.6)';
    ctx.lineWidth = Math.max(1.2, R * 0.05);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * TAU + 0.5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * R * 0.22, Math.sin(a) * R * 0.22);
      ctx.lineTo(Math.cos(a) * R * 0.78, Math.sin(a) * R * 0.78);
      ctx.stroke();
    }
    // 중심 축
    const hub = ctx.createRadialGradient(-R * 0.04, -R * 0.05, 1, 0, 0, R * 0.26);
    hub.addColorStop(0, '#ffffff');
    hub.addColorStop(0.7, COL[1]);
    hub.addColorStop(1, COL[2]);
    ctx.fillStyle = hub;
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.24, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.95)';
    ctx.lineWidth = Math.max(1, R * 0.016);
    ctx.stroke();
    ctx.fillStyle = 'rgba(120,96,150,.35)';
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.07, 0, TAU);
    ctx.fill();
    // 잡고 있는 기어 광
    if (active) {
      ctx.strokeStyle = 'rgba(255,255,255,.55)';
      ctx.lineWidth = Math.max(1, R * 0.03);
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.9, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }

  debug() {
    return {
      type: this.type, turns: Math.round(this.turns * 100) / 100, spins: this.spins,
      angles: this.gears ? this.gears.map((g) => Math.round(g.angle * 100) / 100) : [],
      omega: Math.round(Math.max(0, ...this.omegas.map(Math.abs)) * 100) / 100,
      grabbing: !!this.grab, active: this.active.size,
      canvas: [Math.round(this.w), Math.round(this.h)],
    };
  }
}
