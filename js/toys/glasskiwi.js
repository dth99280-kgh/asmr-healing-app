/* glasskiwi.js — v1.8.1 새 장난감 「유리 키위」
   투명 유리·레진 둥근 돔 속에 키위 한 조각. 만지면 유리가 딸깍 울리고, 손끝 아래로
   반짝임이 번지며 광택이 따라 움직인다. 꾹 누르면 유리가 살짝 오므라들었다 돌아온다.
   · 유리키위와 유리딸기는 같은 엔진(GlassFruit)을 쓴다 — 속 과일만 다르다. */

import { clamp, rand, createLayer, resizeLayer, mulberry, softShadow } from '../draw.js';

const TAU = Math.PI * 2;

export class GlassFruit {
  constructor({ audio = null, haptic = null, onAction = null, onHud = null, onDone = null } = {}) {
    this.type = 'glassfruit';
    this.name = '유리 과일';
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
    this.touches = 0;
    this.holds = 0;
    this.squeeze = 0;
    this.squeezeV = 0;
    this.glow = 0;
    this.spin = 0;
    this.hl = { x: 0.34, y: 0.28 };
    this.hlTarget = { x: 0.34, y: 0.28 };
    this.sparks = [];
    this.rings = [];
    this.pressed = false;
    this.rndSeed = (Math.random() * 9999) | 0;
    this._layout();
    this.baseKey = '';
    this._paintScene();
    this._hud();
  }

  _layout() {
    const { w, h } = this;
    const padTop = Math.max(44, h * 0.085);
    const R = Math.max(12, Math.min(w * 0.455, h * 0.31, 200));
    const ry = R * 0.94;
    const cy = padTop + Math.max(R * 1.12, (h - padTop) * 0.50);
    this.dome = { cx: w / 2, cy, R, ry };
    this.plate = { cx: w / 2, cy: cy + ry * 1.04, rx: R * 1.22, ry: R * 0.26 };
    this.floorY = cy + ry * 1.02;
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
      kind: this.type, score: this.touches, unit: '번', combo: 0, hearts: null,
      meta: `${this.touches}번 만졌어요 · 유리를 톡 누르거나 문질러 보세요`,
    });
  }

  _hit(x, y) {
    const d = this.dome;
    if (!d) return false;
    return Math.hypot((x - d.cx) / 1.02, (y - d.cy) / d.ry) <= d.R * 1.06;
  }

  pointerDown(id, x, y) {
    if (!this._hit(x, y)) return false;
    this.active.set(id, { x, y });
    this.pressed = true;
    this.holds += 1;
    this.touches += 1;
    this.squeezeV += 2.2;
    this.glow = 1;
    this._spark(x, y, 8);
    this.rings.push({ x, y, r: this.dome.R * 0.10, life: 0, max: 0.6 });
    if (this.audio) { this.audio.fidgetTick(0.8); this.audio.epopBeep(4 + (this.touches % 3)); }
    if (this.haptic) this.haptic('press');
    if (this.onAction) this.onAction('press', { x, y, power: 0.85 });
    this._hud();
    return true;
  }

  pointerMove(id, x, y) {
    const p = this.active.get(id);
    if (!p) return false;
    p.x = x; p.y = y;
    const d = this.dome;
    this.hlTarget.x = clamp((x - d.cx) / (d.R * 1.25), -0.9, 0.9);
    this.hlTarget.y = clamp((y - d.cy) / (d.ry * 1.25), -0.9, 0.9);
    if (Math.random() > 0.72) this._spark(x, y, 1);
    if (this.audio && Math.random() > 0.90) this.audio.fidgetTick(0.35);
    if (this.onAction) this.onAction('rub', { x, y, power: 0.4 });
    return true;
  }

  pointerUp(id) {
    const had = this.active.delete(id);
    if (had) {
      this.pressed = false;
      this.squeezeV -= 1.4;
      if (this.audio) this.audio.fidgetBoing(0.5);
      if (this.haptic) this.haptic('soft');
    }
    return had;
  }

  _spark(x, y, n) {
    for (let i = 0; i < n; i++) {
      if (this.sparks.length > 90) break;
      const a = rand(0, TAU);
      const sp = rand(20, 95);
      this.sparks.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20,
        r: rand(1.2, 3.4), life: 0, max: rand(0.45, 1.05), star: Math.random() > 0.55,
      });
    }
  }

  update(dt) {
    const d = Math.min(0.05, Math.max(0, dt));
    this.t += d;
    const k = this.pressed ? 220 : 130;
    const c = this.pressed ? 28 : 10;
    const target = this.pressed ? 0.10 : 0;
    this.squeezeV += (target - this.squeeze) * k * d - this.squeezeV * c * d;
    this.squeeze = clamp(this.squeeze + this.squeezeV * d, -0.03, 0.16);
    this.hl.x += (this.hlTarget.x - this.hl.x) * Math.min(1, d * 8);
    this.hl.y += (this.hlTarget.y - this.hl.y) * Math.min(1, d * 8);
    if (!this.pressed) {
      this.hlTarget.x += (0.34 - this.hlTarget.x) * Math.min(1, d * 0.8);
      this.hlTarget.y += (0.28 - this.hlTarget.y) * Math.min(1, d * 0.8);
      this.glow = Math.max(0, this.glow - d * 0.7);
    }
    this.spin += d * 0.12 * (1 + this.glow);
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const p = this.sparks[i];
      p.life += d;
      p.vy += 120 * d;
      p.x += p.vx * d;
      p.y += p.vy * d;
      if (p.life > p.max) this.sparks.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life += d;
      r.r += this.dome.R * 1.5 * d;
      if (r.life > r.max) this.rings.splice(i, 1);
    }
  }

  _paintScene() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20) || !this.dome) return;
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
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(255,255,255,${(0.14 + rnd() * 0.4).toFixed(2)})`;
      g.beginPath();
      g.arc(rnd() * w, rnd() * h, 0.8 + rnd() * 2.6, 0, TAU);
      g.fill();
    }
    const p = this.plate;
    // 바닥 — 유리가 놓인 자리의 옅은 그늘
    const fl = g.createLinearGradient(0, this.floorY - this.dome.R * 0.2, 0, h);
    fl.addColorStop(0, 'rgba(255,255,255,0)');
    fl.addColorStop(1, this.floorTint || 'rgba(206,224,214,.35)');
    g.fillStyle = fl;
    g.fillRect(0, this.floorY - this.dome.R * 0.2, w, h - this.floorY + this.dome.R * 0.2);
    // 접시 그림자 — 접시 자체는 유리 앞에 그린다(draw)
    softShadow(g, p.cx, p.cy + p.ry * 0.55, p.rx * 1.04, p.ry * 0.9, 0.18);
  }

  /** 접시 — 유리 앞쪽에 얹어 돔이 접시에 담긴 것처럼 */
  _drawPlate(ctx) {
    const p = this.plate;
    if (!p) return;
    const pg = ctx.createLinearGradient(0, p.cy - p.ry, 0, p.cy + p.ry);
    pg.addColorStop(0, '#ffffff');
    pg.addColorStop(1, this.plateColor || '#e9e2f6');
    // 접시 앞면 — 두 겹(테 + 안쪽 면)으로 두께를 준다
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.ellipse(p.cx, p.cy, p.rx, p.ry, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.95)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(p.cx, p.cy, p.rx, p.ry, 0, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(178,164,206,.35)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(p.cx, p.cy, p.rx * 0.74, p.ry * 0.60, 0, 0, TAU);
    ctx.stroke();
    // 접시 그림자 — 바닥에 닿는 자리
    ctx.fillStyle = 'rgba(150,140,178,.14)';
    ctx.beginPath();
    ctx.ellipse(p.cx, p.cy + p.ry * 0.55, p.rx * 0.92, p.ry * 0.42, 0, 0, TAU);
    ctx.fill();
  }

  draw(ctx) {
    const { w, h } = this;
    if (!(w > 4) || !(h > 4)) return;
    if (this.scene.canvas.width > 1) ctx.drawImage(this.scene.canvas, 0, 0, w, h);
    const d = this.dome;
    if (!d || d.R < 6) return;
    const sq = this.squeeze;
    const R = d.R;
    const cy = d.cy + sq * R * 0.28;
    const ry = d.ry * (1 - sq * 0.30);
    ctx.save();
    // 돔 아래 그림자 — 유리가 접시에 닿는 자리
    softShadow(ctx, d.cx, d.cy + d.ry * 0.92, R * 0.72, R * 0.10, 0.20);
    // 유리 몸통
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(d.cx, cy, R, ry, 0, 0, TAU);
    ctx.clip();
    // 유리 뒷면 — 아주 옅은 물빛
    const back = ctx.createLinearGradient(0, cy - ry, 0, cy + ry);
    back.addColorStop(0, 'rgba(232,247,252,.55)');
    back.addColorStop(0.55, 'rgba(206,235,246,.34)');
    back.addColorStop(1, 'rgba(178,218,236,.52)');
    ctx.fillStyle = back;
    ctx.fillRect(d.cx - R, cy - ry, R * 2, ry * 2);
    // 속 과일
    this._drawFruit(ctx, d.cx, cy + ry * 0.10, R * 0.56);
    // 유리 앞면 — 광택
    const gl = ctx.createRadialGradient(
      d.cx - R * 0.42 + this.hl.x * R * 0.5, cy - ry * 0.50 + this.hl.y * ry * 0.5, R * 0.05,
      d.cx - R * 0.30, cy - ry * 0.34, R * 1.10);
    gl.addColorStop(0, `rgba(255,255,255,${(0.72).toFixed(2)})`);
    gl.addColorStop(0.22, 'rgba(255,255,255,.30)');
    gl.addColorStop(0.52, 'rgba(255,255,255,.05)');
    gl.addColorStop(1, 'rgba(255,255,255,.20)');
    ctx.fillStyle = gl;
    ctx.fillRect(d.cx - R, cy - ry, R * 2, ry * 2);
    // 아래쪽 유리 두께
    const thick = ctx.createLinearGradient(0, cy + ry * 0.45, 0, cy + ry);
    thick.addColorStop(0, 'rgba(255,255,255,0)');
    thick.addColorStop(1, 'rgba(255,255,255,.55)');
    ctx.fillStyle = thick;
    ctx.fillRect(d.cx - R, cy + ry * 0.45, R * 2, ry * 0.6);
    // 터치 반짝 — 손끝 자리
    if (this.glow > 0.02) {
      const rr = ctx.createRadialGradient(
        d.cx + this.hl.x * R * 0.9, cy + this.hl.y * ry * 0.9, 0,
        d.cx + this.hl.x * R * 0.9, cy + this.hl.y * ry * 0.9, R * 0.85);
      rr.addColorStop(0, `rgba(255,255,255,${(this.glow * 0.55).toFixed(2)})`);
      rr.addColorStop(0.5, `rgba(255,246,210,${(this.glow * 0.20).toFixed(2)})`);
      rr.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = rr;
      ctx.fillRect(d.cx - R, cy - ry, R * 2, ry * 2);
    }
    ctx.restore();
    // 유리 반사 — 접시 아래로 옅게 비친 모습
    ctx.save();
    ctx.globalAlpha = 0.14;
    ctx.translate(0, (this.plate.cy + this.plate.ry * 0.6) * 2);
    ctx.scale(1, -0.42);
    const rg = ctx.createLinearGradient(0, cy - ry, 0, cy + ry);
    rg.addColorStop(0, 'rgba(255,255,255,0)');
    rg.addColorStop(0.5, 'rgba(220,238,246,.9)');
    rg.addColorStop(1, 'rgba(180,214,232,.5)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.ellipse(d.cx, cy, R * 0.98, ry * 0.98, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    // 접시 (유리 앞)
    this._drawPlate(ctx);
    // 유리 테두리
    ctx.strokeStyle = 'rgba(255,255,255,.92)';
    ctx.lineWidth = Math.max(1.6, R * 0.030);
    ctx.beginPath();
    ctx.ellipse(d.cx, cy, R, ry, 0, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(178,216,232,.55)';
    ctx.lineWidth = Math.max(1, R * 0.012);
    ctx.beginPath();
    ctx.ellipse(d.cx, cy, R * 0.985, ry * 0.985, 0, 0, TAU);
    ctx.stroke();
    // 하이라이트 — 초승달 두 줄
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,.85)';
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(2.4, R * 0.075);
    ctx.beginPath();
    ctx.ellipse(d.cx, cy, R * 0.80, ry * 0.80, 0, Math.PI * 1.08, Math.PI * 1.42);
    ctx.stroke();
    ctx.lineWidth = Math.max(1.6, R * 0.035);
    ctx.strokeStyle = 'rgba(255,255,255,.55)';
    ctx.beginPath();
    ctx.ellipse(d.cx, cy, R * 0.88, ry * 0.88, 0, Math.PI * 0.52, Math.PI * 0.72);
    ctx.stroke();
    ctx.restore();
    // 퍼지는 링
    for (const r of this.rings) {
      const k = r.life / r.max;
      ctx.strokeStyle = `rgba(255,255,255,${(0.7 * (1 - k)).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, r.r, r.r * 0.92, 0, 0, TAU);
      ctx.stroke();
    }
    // 반짝이
    for (const p of this.sparks) {
      const k = p.life / p.max;
      const a = Math.max(0, 1 - k);
      ctx.fillStyle = `rgba(255,251,232,${a.toFixed(2)})`;
      if (p.star) {
        star(ctx, p.x, p.y, p.r * (1.2 + k * 0.6), a);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (1 - k * 0.4), 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  _drawFruit() { /* 하위 클래스 */ }

  debug() {
    return {
      type: this.type, touches: this.touches, holds: this.holds,
      squeeze: Math.round(this.squeeze * 1000) / 1000, glow: Math.round(this.glow * 100) / 100,
      sparks: this.sparks.length, rings: this.rings.length,
      hl: [Math.round(this.hl.x * 100) / 100, Math.round(this.hl.y * 100) / 100],
      dome: this.dome ? Math.round(this.dome.R) : 0,
      center: this.dome ? [Math.round(this.dome.cx), Math.round(this.dome.cy)] : null,
      canvas: [Math.round(this.w), Math.round(this.h)],
    };
  }
}

function star(ctx, x, y, r, a) {
  ctx.save();
  ctx.globalAlpha = a;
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

/* ── 유리 키위 ─────────────────────────────────────── */
export class GlassKiwi extends GlassFruit {
  constructor(opts = {}) {
    super(opts);
    this.type = 'glasskiwi';
    this.name = '유리 키위';
    this.bgTop = '#eefaf1';
    this.bgMid = '#f6fbf2';
    this.bgBot = '#eef7ff';
    this.plateColor = '#e8e3f4';
    this.floorTint = 'rgba(206,230,214,.32)';
    this.reset();
  }

  _hud() {
    if (typeof this.onHud !== 'function') return;
    this.onHud({
      kind: this.type, score: this.touches, unit: '번', combo: 0, hearts: null,
      meta: `${this.touches}번 만졌어요 · 유리 키위를 톡 눌러 보세요`,
    });
  }

  _drawFruit(ctx, cx, cy, R) {
    ctx.save();
    // 키위 단면 — 초록 과육
    const g = ctx.createRadialGradient(cx - R * 0.2, cy - R * 0.25, R * 0.08, cx, cy, R * 1.02);
    g.addColorStop(0, '#f4ffe6');
    g.addColorStop(0.30, '#d6f08a');
    g.addColorStop(0.66, '#9fd05e');
    g.addColorStop(1, '#7bb545');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TAU);
    ctx.fill();
    // 하얀 심
    ctx.fillStyle = '#fbfff2';
    ctx.beginPath();
    ctx.ellipse(cx, cy, R * 0.30, R * 0.28, -0.2, 0, TAU);
    ctx.fill();
    // 방사형 결 — 과육 결
    ctx.strokeStyle = 'rgba(255,255,255,.36)';
    ctx.lineWidth = Math.max(0.8, R * 0.018);
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * TAU + 0.1;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * R * 0.34, cy + Math.sin(a) * R * 0.30);
      ctx.lineTo(cx + Math.cos(a) * R * 0.92, cy + Math.sin(a) * R * 0.92);
      ctx.stroke();
    }
    // 씨 — 심 둘레에 여러 겹으로 박힌 검은 알갱이
    for (let ring = 0; ring < 3; ring++) {
      const n = 12 + ring * 4;
      const rr = R * (0.40 + ring * 0.13);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + ring * 0.22 + 0.05;
        ctx.fillStyle = (i + ring) % 6 === 0 ? 'rgba(96,74,52,.82)' : 'rgba(48,36,28,.94)';
        ctx.beginPath();
        ctx.ellipse(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr,
          Math.max(0.9, R * 0.026), Math.max(1.2, R * 0.038), a, 0, TAU);
        ctx.fill();
      }
    }
    // 껍질 테 — 갈색 털
    ctx.strokeStyle = 'rgba(150,118,78,.85)';
    ctx.lineWidth = Math.max(1.6, R * 0.05);
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.985, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.32)';
    ctx.lineWidth = Math.max(0.8, R * 0.014);
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.93, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
}
