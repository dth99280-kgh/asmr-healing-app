/* loop.js — v1.7.0 도파민존 힐링 루프 3종 (바다 물멍 · 연못 물멍 · 마시멜로 불멍)
   손대지 않아도 스스로 움직이고, 누르면 그 자리에 물결·불티가 생긴다.
   배경은 화면 크기가 바뀔 때 한 번만 오프스크린에 그리고(고정 요소), 매 프레임은
   움직이는 것(파도·물결·불꽃·연기·물고기)만 그린다 — 60fps 유지. */

import { clamp, rand, rgba, shade, mulberry, softShadow, createLayer, resizeLayer } from '../draw.js';

const TAU = Math.PI * 2;

function wash(ctx, w, h, stops) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  for (const [p, c] of stops) g.addColorStop(p, c);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function glow(ctx, x, y, r, color, a0 = 0.5, a1 = 0) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(1, r));
  g.addColorStop(0, rgba(color, a0));
  g.addColorStop(0.45, rgba(color, a0 * 0.42));
  g.addColorStop(1, rgba(color, a1));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(1, r), 0, TAU);
  ctx.fill();
}

/* 부드러운 구름 한 덩이 — 겹친 원 + 살짝 흐린 가장자리 */
function cloud(ctx, x, y, s, alpha = 0.7) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#fffaf8';
  const puffs = [[-1.0, 0.10, 0.62], [-0.35, -0.16, 0.86], [0.42, -0.05, 0.72], [1.0, 0.12, 0.5], [0.0, 0.22, 0.8]];
  for (const [dx, dy, r] of puffs) {
    ctx.beginPath();
    ctx.arc(x + dx * s, y + dy * s, r * s, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function star4(ctx, x, y, r, color, alpha, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.18, -r * 0.18, r, 0);
  ctx.quadraticCurveTo(r * 0.18, r * 0.18, 0, r);
  ctx.quadraticCurveTo(-r * 0.18, r * 0.18, -r, 0);
  ctx.quadraticCurveTo(-r * 0.18, -r * 0.18, 0, -r);
  ctx.fill();
  ctx.restore();
}

export const LOOP_KINDS = {
  sea: {
    name: '바다 물멍', tag: '파도를 바라보며 쉬어요',
    hint: '화면을 눌러 물결을 만들어 보세요', meta: '파도 소리 · 손대지 않아도 흘러가요',
    sky: [[0, '#efe6ff'], [0.34, '#ffe1ee'], [0.62, '#ffe8d4'], [1, '#fff3e6']],
  },
  pond: {
    name: '연못 물멍', tag: '연못 물결을 바라보며',
    hint: '연못을 눌러 보세요 · 물고기가 놀라요', meta: '물방울 소리 · 잉어 두 마리가 헤엄쳐요',
    sky: [[0, '#e9e2ff'], [0.4, '#ffdfe8'], [0.7, '#e8f2ea'], [1, '#dff0f4']],
  },
  fire: {
    name: '마시멜로 불멍', tag: '장작불에 마시멜로를 구워요',
    hint: '불을 눌러 불티를 튀겨 보세요', meta: '타닥타닥 · 마시멜로가 서서히 노릇노릇',
    sky: [[0, '#241f3a'], [0.42, '#3b2b4e'], [0.78, '#5c3a52'], [1, '#7b4a52']],
  },
};

export class HealingLoop {
  constructor({ kind = 'sea', audio = null, haptic = null, onAction = null, onHud = null } = {}) {
    this.type = kind;
    this.kind = kind;
    this.meta = LOOP_KINDS[kind] || LOOP_KINDS.sea;
    this.name = this.meta.name;
    this.audio = audio;
    this.haptic = haptic;
    this.onAction = onAction;
    this.onHud = onHud;
    this.w = 0;
    this.h = 0;
    this.layer = createLayer();
    this.baseKey = '';
    this.active = new Map();
    this.rings = [];
    this.sparks = [];
    this.t = 0;
    this.taps = 0;
    this.lastTrail = null;
    this.fish = [];
    this.stars = [];
    this.pads = [];
    this.embers = [];
    this.smoke = [];
    this.roast = 0;
    this.surf = 0;
    this.flare = 0;
    this.autoT = 2.2;
    this.reset();
  }

  reset() {
    this.active.clear();
    this.rings.length = 0;
    this.sparks.length = 0;
    this.t = 0;
    this.taps = 0;
    this.roast = 0;
    this.flare = 0;
    this.surf = 0;
    this.autoT = 1.8;
    this.lastTrail = null;
    this._seed();
    this._hud();
  }

  /* 화면 크기와 무관한 고정 배치 — 리사이즈 때 다시 만든다 */
  _seed() {
    const { w, h } = this;
    const rnd = mulberry(this.kind === 'fire' ? 91 : this.kind === 'pond' ? 57 : 23);
    this.fish = [];
    this.stars = [];
    this.pads = [];
    this.embers = [];
    this.smoke = [];
    if (!(w > 20)) return;
    if (this.kind === 'pond') {
      for (let i = 0; i < 2; i++) {
        this.fish.push({
          x: w * (0.3 + i * 0.32), y: h * 0.72 + i * h * 0.06,
          a: rnd() * TAU, sp: 26 + rnd() * 14, phase: rnd() * TAU,
          size: Math.min(w, h) * (0.10 + rnd() * 0.03),
          hue: i ? '#ff9f74' : '#ffd0a8',
        });
      }
      for (let i = 0; i < 5; i++) {
        this.pads.push({
          x: w * (0.12 + rnd() * 0.78), y: h * (0.52 + rnd() * 0.42),
          r: Math.min(w, h) * (0.06 + rnd() * 0.035), rot: rnd() * TAU, lotus: rnd() > 0.45,
        });
      }
    }
    if (this.kind === 'fire') {
      for (let i = 0; i < 46; i++) {
        this.stars.push({ x: rnd() * w, y: rnd() * h * 0.62, r: 0.7 + rnd() * 1.5, ph: rnd() * TAU });
      }
      for (let i = 0; i < 26; i++) {
        this.embers.push({ x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, r: 1 });
      }
    }
  }

  resize(w, h) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this._seed();
    this._paintBase();
    this._hud();
  }

  _hud() {
    if (typeof this.onHud === 'function') {
      this.onHud({ kind: 'loop', meta: this.meta.meta, plain: true, unit: '' });
    }
  }

  /* ── 고정 배경 (한 번만 그림) ─────────────────────── */
  _paintBase() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20)) return;
    const key = `${Math.round(w)}x${Math.round(h)}|${this.kind}`;
    if (key === this.baseKey) return;
    this.baseKey = key;
    const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
    const g = resizeLayer(this.layer, w, h, dpr);
    if (this.kind === 'sea') this._paintSeaBase(g, w, h);
    else if (this.kind === 'pond') this._paintPondBase(g, w, h);
    else this._paintFireBase(g, w, h);
  }

  _paintSeaBase(g, w, h) {
    const horizon = h * 0.44;
    wash(g, w, horizon + 2, this.meta.sky);
    // 해 — 지평선 바로 위
    glow(g, w * 0.74, horizon - h * 0.10, Math.max(w, h) * 0.30, '#ffd9a8', 0.55);
    g.fillStyle = 'rgba(255,246,226,.92)';
    g.beginPath();
    g.arc(w * 0.74, horizon - h * 0.10, Math.min(w, h) * 0.062, 0, TAU);
    g.fill();
    // 구름
    cloud(g, w * 0.20, horizon - h * 0.27, Math.min(w, h) * 0.075, 0.75);
    cloud(g, w * 0.62, horizon - h * 0.34, Math.min(w, h) * 0.055, 0.6);
    cloud(g, w * 0.90, horizon - h * 0.20, Math.min(w, h) * 0.045, 0.5);
    // 바다 — 수평선부터 모래까지
    const sea = g.createLinearGradient(0, horizon, 0, h * 0.86);
    sea.addColorStop(0, '#8ecdda');
    sea.addColorStop(0.35, '#9adcd8');
    sea.addColorStop(0.72, '#bdece4');
    sea.addColorStop(1, '#dff7ef');
    g.fillStyle = sea;
    g.fillRect(0, horizon, w, h * 0.86 - horizon);
    // 지평선 빛 번짐
    g.fillStyle = 'rgba(255,248,232,.55)';
    g.fillRect(0, horizon, w, Math.max(1, h * 0.006));
    // 수평선 반짝임
    const rnd = mulberry(31);
    for (let i = 0; i < 26; i++) {
      const x = rnd() * w;
      const y = horizon + rnd() * h * 0.16;
      g.globalAlpha = 0.18 + rnd() * 0.35;
      g.fillStyle = '#ffffff';
      g.fillRect(x, y, 1 + rnd() * 4, 1);
    }
    g.globalAlpha = 1;
    // 젖은 모래 — 물가
    const sand = g.createLinearGradient(0, h * 0.82, 0, h);
    sand.addColorStop(0, '#ffe6c8');
    sand.addColorStop(0.35, '#ffdcc0');
    sand.addColorStop(1, '#f7caa8');
    g.fillStyle = sand;
    g.beginPath();
    g.moveTo(0, h * 0.845);
    g.bezierCurveTo(w * 0.3, h * 0.815, w * 0.62, h * 0.875, w, h * 0.835);
    g.lineTo(w, h);
    g.lineTo(0, h);
    g.closePath();
    g.fill();
    // 모래 알갱이
    for (let i = 0; i < 60; i++) {
      g.globalAlpha = 0.10 + rnd() * 0.16;
      g.fillStyle = rnd() > 0.5 ? '#ffffff' : '#e6ac84';
      g.beginPath();
      g.arc(rnd() * w, h * 0.855 + rnd() * h * 0.14, 0.6 + rnd() * 1.5, 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
    // 불가사리 · 조개
    const sx = w * 0.17, sy = h * 0.915, sr = Math.min(w, h) * 0.055;
    softShadow(g, sx, sy + sr * 0.55, sr * 0.9, sr * 0.34, 0.24);
    g.save();
    g.translate(sx, sy);
    g.rotate(-0.35);
    g.fillStyle = '#ffb48c';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU - Math.PI / 2;
      const a2 = a + TAU / 10;
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(Math.cos(a - 0.28) * sr * 0.85, Math.sin(a - 0.28) * sr * 0.85, Math.cos(a) * sr, Math.sin(a) * sr);
      g.quadraticCurveTo(Math.cos(a + 0.28) * sr * 0.85, Math.sin(a + 0.28) * sr * 0.85, Math.cos(a2) * sr * 0.30, Math.sin(a2) * sr * 0.30);
      g.closePath();
      g.fill();
    }
    g.fillStyle = 'rgba(255,255,255,.55)';
    g.beginPath();
    g.arc(0, 0, sr * 0.24, 0, TAU);
    g.fill();
    g.restore();
    // 조개
    const cx = w * 0.80, cy = h * 0.945, cr = Math.min(w, h) * 0.045;
    g.save();
    g.translate(cx, cy);
    g.fillStyle = '#ffe0e8';
    g.beginPath();
    g.arc(0, 0, cr, Math.PI, TAU);
    g.fill();
    g.strokeStyle = 'rgba(216,150,170,.5)';
    g.lineWidth = Math.max(1, cr * 0.06);
    for (let i = -2; i <= 2; i++) {
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(i * cr * 0.42, -cr * 0.86);
      g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,.8)';
    g.beginPath();
    g.ellipse(-cr * 0.3, -cr * 0.55, cr * 0.22, cr * 0.1, -0.5, 0, TAU);
    g.fill();
    g.restore();
  }

  _paintPondBase(g, w, h) {
    const bank = h * 0.40;
    wash(g, w, bank + 2, this.meta.sky);
    glow(g, w * 0.28, bank - h * 0.12, Math.max(w, h) * 0.34, '#ffd9ea', 0.5);
    g.fillStyle = 'rgba(255,250,242,.9)';
    g.beginPath();
    g.arc(w * 0.28, bank - h * 0.12, Math.min(w, h) * 0.045, 0, TAU);
    g.fill();
    cloud(g, w * 0.70, bank - h * 0.22, Math.min(w, h) * 0.06, 0.55);
    // 먼 언덕
    g.fillStyle = '#a9c6b6';
    g.beginPath();
    g.moveTo(0, bank);
    g.quadraticCurveTo(w * 0.18, bank - h * 0.13, w * 0.42, bank - h * 0.02);
    g.quadraticCurveTo(w * 0.66, bank - h * 0.17, w, bank + h * 0.01);
    g.lineTo(w, bank + h * 0.06);
    g.lineTo(0, bank + h * 0.06);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(140,178,160,.85)';
    g.beginPath();
    g.moveTo(0, bank + h * 0.01);
    g.quadraticCurveTo(w * 0.30, bank - h * 0.05, w * 0.62, bank + h * 0.02);
    g.quadraticCurveTo(w * 0.82, bank - h * 0.04, w, bank + h * 0.02);
    g.lineTo(w, bank + h * 0.09);
    g.lineTo(0, bank + h * 0.09);
    g.closePath();
    g.fill();
    // 연못 물
    const water = g.createLinearGradient(0, bank + h * 0.05, 0, h);
    water.addColorStop(0, '#bfe0ea');
    water.addColorStop(0.4, '#a8d2de');
    water.addColorStop(0.8, '#8fbfcf');
    water.addColorStop(1, '#7fb2c4');
    g.fillStyle = water;
    g.fillRect(0, bank + h * 0.05, w, h);
    // 물 위 반사 줄
    const rnd = mulberry(77);
    for (let i = 0; i < 22; i++) {
      g.globalAlpha = 0.10 + rnd() * 0.16;
      g.fillStyle = '#ecfaff';
      const y = bank + h * 0.09 + rnd() * h * 0.86;
      const lw = w * (0.06 + rnd() * 0.20);
      g.beginPath();
      g.ellipse(rnd() * w, y, lw, 1.1 + rnd() * 1.6, 0, 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
    // 물가 돌
    for (const [fx, fy, s] of [[0.06, 0.46, 0.05], [0.15, 0.435, 0.032], [0.92, 0.47, 0.055], [0.85, 0.44, 0.03]]) {
      g.fillStyle = '#cfc6d6';
      g.beginPath();
      g.ellipse(w * fx, h * fy, Math.min(w, h) * s, Math.min(w, h) * s * 0.62, 0, 0, TAU);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,.5)';
      g.beginPath();
      g.ellipse(w * fx - Math.min(w, h) * s * 0.22, h * fy - Math.min(w, h) * s * 0.18,
        Math.min(w, h) * s * 0.5, Math.min(w, h) * s * 0.26, -0.4, 0, TAU);
      g.fill();
    }
    // 갈대
    g.strokeStyle = 'rgba(120,150,130,.75)';
    g.lineWidth = Math.max(1.2, w * 0.004);
    for (const [fx, dir, hh] of [[0.030, 1, 0.10], [0.070, -1, 0.14], [0.945, -1, 0.12]]) {
      const bx = w * fx, by = bank + h * 0.02;
      g.beginPath();
      g.moveTo(bx, by);
      g.quadraticCurveTo(bx + dir * w * 0.02, by - h * hh * 0.55, bx + dir * w * 0.035, by - h * hh);
      g.stroke();
      g.fillStyle = '#d4c2d8';
      g.beginPath();
      g.ellipse(bx + dir * w * 0.035, by - h * hh, w * 0.006, w * 0.016, dir * 0.25, 0, TAU);
      g.fill();
    }
  }

  _paintFireBase(g, w, h) {
    wash(g, w, h, this.meta.sky);
    const gy = h * 0.80;
    // 밤하늘 → 땅
    const ground = g.createLinearGradient(0, gy - h * 0.10, 0, h);
    ground.addColorStop(0, 'rgba(58,40,54,0)');
    ground.addColorStop(0.4, 'rgba(52,36,48,.85)');
    ground.addColorStop(1, '#33233a');
    g.fillStyle = ground;
    g.fillRect(0, gy - h * 0.10, w, h - gy + h * 0.10);
    // 부드러운 달빛
    glow(g, w * 0.18, h * 0.14, Math.max(w, h) * 0.24, '#cfc4ff', 0.22);
    // 돌 테두리
    const rnd = mulberry(41);
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.12 + (i / 6) * 0.76);
      const rx = w * 0.5 + Math.cos(a) * w * 0.30;
      const ry = gy + h * 0.035 + Math.sin(a) * h * 0.028;
      const s = Math.min(w, h) * (0.030 + rnd() * 0.018);
      g.fillStyle = '#5a4a58';
      g.beginPath();
      g.ellipse(rx, ry, s, s * 0.72, 0, 0, TAU);
      g.fill();
      g.fillStyle = 'rgba(255,214,180,.16)';
      g.beginPath();
      g.ellipse(rx, ry - s * 0.24, s * 0.78, s * 0.34, 0, 0, TAU);
      g.fill();
    }
    // 장작 — 가운데 불이 앉을 자리
    const log = (x, y, len, ang, col) => {
      g.save();
      g.translate(x, y);
      g.rotate(ang);
      g.fillStyle = col;
      g.beginPath();
      g.roundRect ? g.roundRect(-len / 2, -h * 0.012, len, h * 0.024, h * 0.012) : g.rect(-len / 2, -h * 0.012, len, h * 0.024);
      g.fill();
      g.strokeStyle = 'rgba(255,220,190,.16)';
      g.lineWidth = Math.max(1, w * 0.003);
      for (let i = 1; i < 4; i++) {
        g.beginPath();
        g.moveTo(-len / 2 + (len * i) / 4, -h * 0.008);
        g.lineTo(-len / 2 + (len * i) / 4, h * 0.008);
        g.stroke();
      }
      g.restore();
    };
    log(w * 0.5, gy + h * 0.030, w * 0.50, -0.10, '#6b4636');
    log(w * 0.5, gy + h * 0.012, w * 0.44, 0.13, '#7a5138');
    log(w * 0.5, gy - h * 0.008, w * 0.30, -0.02, '#8a5c3e');
  }

  /* ── 입력 ─────────────────────────────────────────── */
  _ring(x, y, power = 1, quiet = false) {
    this.rings.push({ x, y, r: 2, life: 0, max: 1.5, power: clamp(power, 0.25, 1.6) });
    while (this.rings.length > 12) this.rings.shift();
    if (!quiet) {
      this.flare = Math.min(1, this.flare + 0.32);
      if (this.kind === 'fire') this._burst(x, y, 12);
    }
  }

  pointerDown(id, x, y) {
    this.active.set(id, { x, y });
    this.taps += 1;
    this._ring(x, y, 1.2);
    this.lastTrail = { x, y };
    if (this.audio) {
      if (this.kind === 'sea') this.audio.seaSplash(1);
      else if (this.kind === 'pond') this.audio.pondPlop(1);
      else this.audio.fireCrackle(1);
    }
    if (this.haptic) this.haptic(this.kind === 'fire' ? 'pop' : 'tap');
    if (this.onAction) this.onAction(this.kind === 'fire' ? 'spark' : 'ripple', { x, y, power: 1 });
    return true;
  }

  pointerMove(id, x, y) {
    const p = this.active.get(id);
    if (!p) return false;
    const d = Math.hypot(x - p.x, y - p.y);
    p.x = x;
    p.y = y;
    if (d < 2) return false;
    const last = this.lastTrail;
    if (!last || Math.hypot(x - last.x, y - last.y) > Math.max(28, this.w * 0.10)) {
      this.lastTrail = { x, y };
      this._ring(x, y, 0.55, true);
      if (this.audio) {
        if (this.kind === 'sea') this.audio.seaSplash(0.45);
        else if (this.kind === 'pond') this.audio.pondBubble(0.5);
        else this.audio.fireSpark(0.6);
      }
      if (this.kind === 'fire') this._burst(x, y, 5);
    }
    return true;
  }

  pointerUp(id) {
    if (this.active.delete(id)) {
      if (this.haptic) this.haptic('soft');
      return true;
    }
    return false;
  }

  _burst(x, y, n = 10) {
    for (let i = 0; i < n; i++) {
      if (this.sparks.length > 90) break;
      const px = x + rand(-this.w * 0.03, this.w * 0.03);
      const py = y + rand(-this.h * 0.01, this.h * 0.01);
      this.sparks.push({ x: px, y: py, vx: rand(-30, 30), vy: rand(-90, -30), life: 0, max: rand(0.5, 1.1), r: rand(0.8, 2.1) });
    }
  }

  /* ── 진행 ─────────────────────────────────────────── */
  update(dt) {
    const d = Math.min(0.05, Math.max(0, dt));
    this.t += d;
    if (this.flare > 0) this.flare = Math.max(0, this.flare - d * 1.6);

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life += d;
      r.r += d * 34 * (0.5 + r.power);
      if (r.life > r.max) this.rings.splice(i, 1);
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life += d;
      s.vy += 34 * d;
      s.x += (s.vx + Math.sin(this.t * 7 + s.life * 9) * 12) * d;
      s.y += s.vy * d;
      if (s.life > s.max) this.sparks.splice(i, 1);
    }

    // 물결이 밀려왔다 빠지는 호흡
    this.surf = Math.sin(this.t * 0.9) * 0.5 + Math.sin(this.t * 0.37 + 1.2) * 0.5;

    if (this.kind === 'pond') {
      for (const f of this.fish) {
        f.a += Math.sin(this.t * 0.9 + f.phase) * d * 1.1;
        f.x += Math.cos(f.a) * f.sp * d;
        f.y += Math.sin(f.a) * f.sp * d * 0.62;
        const m = f.size * 0.6;
        if (f.x < m) { f.x = m; f.a = Math.PI - f.a; }
        if (f.x > this.w - m) { f.x = this.w - m; f.a = Math.PI - f.a; }
        if (f.y < this.h * 0.50) { f.y = this.h * 0.50; f.a = -f.a; }
        if (f.y > this.h - m) { f.y = this.h - m; f.a = -f.a; }
      }
    }

    if (this.kind === 'fire') {
      this.roast = Math.min(1, this.roast + d * 0.012);
      for (const e of this.embers) {
        if (e.life <= 0) {
          if (Math.random() < d * 22 && this.embers.filter((x) => x.life > 0).length < 18) {
            e.life = 0.001;
            e.max = rand(1.2, 2.6);
            e.x = this.w * 0.5 + rand(-this.w * 0.08, this.w * 0.08);
            e.y = this.h * 0.80 - rand(0, this.h * 0.06);
            e.vx = rand(-16, 16);
            e.vy = rand(-70, -34);
            e.r = rand(0.8, 2.0);
          }
        } else {
          e.life += d;
          e.x += (e.vx + Math.sin(this.t * 3 + e.y * 0.02) * 20) * d;
          e.y += e.vy * d;
          if (e.life > e.max) e.life = 0;
        }
      }
    }

    // 스스로 일어나는 일 — 손대지 않아도 살아 있게
    this.autoT -= d;
    if (this.autoT <= 0) {
      this.autoT = rand(2.4, 4.6);
      if (this.kind === 'sea') {
        this._ring(rand(this.w * 0.1, this.w * 0.9), rand(this.h * 0.55, this.h * 0.82), 0.7, true);
        if (this.audio) this.audio.seaSplash(0.3);
      } else if (this.kind === 'pond') {
        const p = this.pads[(Math.random() * this.pads.length) | 0];
        if (p) {
          this._ring(p.x, p.y, 0.8, true);
          if (this.audio) this.audio.pondPlop(0.35);
        }
      } else if (this.audio) {
        this.audio.fireCrackle(0.35);
      }
    }
  }

  /* ── 그리기 ───────────────────────────────────────── */
  draw(ctx) {
    const { w, h } = this;
    if (!(w > 4) || !(h > 4)) return;
    if (this.layer && this.layer.canvas.width > 1) ctx.drawImage(this.layer.canvas, 0, 0, w, h);
    if (this.kind === 'sea') this._drawSea(ctx, w, h);
    else if (this.kind === 'pond') this._drawPond(ctx, w, h);
    else this._drawFire(ctx, w, h);
    this._drawRings(ctx);
    this._drawSparks(ctx);
  }

  _drawSeaLive(ctx, w, h) {
    const horizon = h * 0.44;
    const shore = h * 0.845;
    const bands = 7;
    const lineAt = (k, x) => {
      const y = horizon + (shore - horizon) * Math.pow(k, 0.86);
      const amp = 1.4 + k * 8;
      const phase = this.t * (0.55 + k * 0.8) + k * 2.1;
      return y + Math.sin((x / (w * (0.30 - k * 0.14))) * TAU + phase) * amp;
    };
    const cols = ['rgba(214,246,242,.55)', 'rgba(180,232,226,.5)', 'rgba(158,220,216,.5)',
      'rgba(136,208,206,.45)', 'rgba(118,196,198,.42)', 'rgba(104,186,190,.40)', 'rgba(240,255,250,.14)'];
    for (let i = 0; i < bands; i++) {
      const k0 = i / bands;
      const k1 = (i + 1) / bands;
      ctx.fillStyle = cols[i];
      ctx.beginPath();
      const step = Math.max(6, w / 34);
      ctx.moveTo(-2, lineAt(k0, -2));
      for (let x = -2; x <= w + step; x += step) ctx.lineTo(x, lineAt(k0, x));
      for (let x = w + step; x >= -step; x -= step) ctx.lineTo(x, lineAt(k1, x));
      ctx.closePath();
      ctx.fill();
      // 마루의 거품 — 물결마다 가는 흰 선
      if (i < bands - 2) {
        ctx.strokeStyle = `rgba(255,255,255,${(0.30 - i * 0.03).toFixed(2)})`;
        ctx.lineWidth = Math.max(1, h * 0.0022);
        ctx.beginPath();
        for (let x = -2; x <= w + step; x += step) {
          const yy = lineAt(k0, x);
          if (x === -2) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
        }
        ctx.stroke();
      }
    }
  }

  _drawSea(ctx, w, h) {
    this._drawSeaLive(ctx, w, h);
    const horizon = h * 0.44;
    // 물가의 거품 — 밀려왔다 빠진다
    const edge = h * 0.845 + this.surf * h * 0.012;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,.85)';
    ctx.lineWidth = Math.max(1.6, h * 0.006);
    ctx.beginPath();
    ctx.moveTo(0, edge);
    ctx.bezierCurveTo(w * 0.3, edge - h * 0.022, w * 0.62, edge + h * 0.018, w, edge - h * 0.008);
    ctx.stroke();
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = Math.max(1, h * 0.003);
    ctx.beginPath();
    ctx.moveTo(0, edge + h * 0.016);
    ctx.bezierCurveTo(w * 0.34, edge - h * 0.004, w * 0.7, edge + h * 0.03, w, edge + h * 0.012);
    ctx.stroke();
    ctx.restore();
    // 지평선 반짝임 — 시간에 따라 흔들린다
    for (let i = 0; i < 10; i++) {
      const x = ((i * 0.103 + this.t * 0.012) % 1) * w;
      const y = horizon + h * (0.012 + (i % 4) * 0.028);
      const a = 0.18 + 0.22 * (0.5 + 0.5 * Math.sin(this.t * 2 + i));
      ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
      ctx.fillRect(x, y, Math.max(3, w * 0.02), 1.4);
    }
    // 햇빛 길
    ctx.save();
    ctx.globalAlpha = 0.22 + 0.06 * Math.sin(this.t * 0.8);
    const glint = ctx.createLinearGradient(0, horizon, 0, h * 0.8);
    glint.addColorStop(0, 'rgba(255,232,190,.85)');
    glint.addColorStop(1, 'rgba(255,232,190,0)');
    ctx.fillStyle = glint;
    ctx.beginPath();
    ctx.moveTo(w * 0.66, horizon);
    ctx.lineTo(w * 0.82, horizon);
    ctx.lineTo(w * 0.95, h * 0.80);
    ctx.lineTo(w * 0.54, h * 0.80);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _drawPond(ctx, w, h) {
    const bank = h * 0.40;
    // 수면의 잔물결 줄
    for (let i = 0; i < 7; i++) {
      const y = bank + h * 0.10 + (h * 0.86 * i) / 7;
      const amp = 1.4 + i * 0.9;
      const phase = this.t * (0.5 + i * 0.22) + i;
      ctx.strokeStyle = `rgba(240,253,255,${(0.14 + i * 0.03).toFixed(2)})`;
      ctx.lineWidth = Math.max(1, h * 0.0028);
      ctx.beginPath();
      for (let x = 0; x <= w; x += Math.max(8, w / 30)) {
        const yy = y + Math.sin((x / (w * 0.3)) * TAU + phase) * amp;
        if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
    // 수련 잎 — 살짝 떠다니며 흔들린다
    for (const p of this.pads) {
      const bob = Math.sin(this.t * 0.9 + p.x * 0.01) * Math.min(w, h) * 0.004;
      ctx.save();
      ctx.translate(p.x, p.y + bob);
      ctx.rotate(p.rot + Math.sin(this.t * 0.4 + p.y) * 0.05);
      // 물에 비친 그림자
      ctx.fillStyle = 'rgba(96,160,140,.22)';
      ctx.beginPath();
      ctx.ellipse(0, p.r * 0.30, p.r * 1.02, p.r * 0.52, 0, 0, TAU);
      ctx.fill();
      // 납작한 잎 — 위에서 살짝 비스듬히 본 타원
      const leaf = ctx.createLinearGradient(0, -p.r * 0.62, 0, p.r * 0.62);
      leaf.addColorStop(0, '#b6e6bb');
      leaf.addColorStop(0.45, '#93d19f');
      leaf.addColorStop(1, '#6fb384');
      ctx.fillStyle = leaf;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.r, p.r * 0.62, 0, 0.34, TAU - 0.02);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.fill();
      // 잎맥 · 테두리
      ctx.strokeStyle = 'rgba(255,255,255,.35)';
      ctx.lineWidth = Math.max(0.8, p.r * 0.035);
      ctx.beginPath();
      ctx.ellipse(0, 0, p.r * 0.97, p.r * 0.60, 0, 0.42, TAU - 0.10);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(86,146,110,.30)';
      ctx.lineWidth = Math.max(0.7, p.r * 0.04);
      for (let i = 0; i < 5; i++) {
        const a = 0.7 + i * 0.55;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * p.r * 0.12, Math.sin(a) * p.r * 0.08);
        ctx.lineTo(Math.cos(a) * p.r * 0.82, Math.sin(a) * p.r * 0.52);
        ctx.stroke();
      }
      if (p.lotus) {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU;
          ctx.save();
          ctx.rotate(a);
          const pg = ctx.createLinearGradient(0, -p.r * 0.12, 0, -p.r * 0.5);
          pg.addColorStop(0, '#ffd7e4');
          pg.addColorStop(1, '#ffa8c6');
          ctx.fillStyle = pg;
          ctx.beginPath();
          ctx.ellipse(0, -p.r * 0.26, p.r * 0.13, p.r * 0.26, 0, 0, TAU);
          ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = '#fff3c2';
        ctx.beginPath();
        ctx.arc(0, 0, p.r * 0.11, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
    // 잉어 — 꼬리를 흔들며 헤엄
    for (const f of this.fish) {
      const s = f.size;
      const wag = Math.sin(this.t * 7 + f.phase) * 0.35;
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.a);
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = '#2f5560';
      ctx.beginPath();
      ctx.ellipse(0, s * 0.5, s * 0.55, s * 0.2, 0, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
      // 꼬리
      ctx.fillStyle = f.hue;
      ctx.beginPath();
      ctx.moveTo(-s * 0.55, 0);
      ctx.quadraticCurveTo(-s * 1.05, -s * 0.30 + wag * s * 0.5, -s * 1.18, wag * s * 0.7);
      ctx.quadraticCurveTo(-s * 1.02, s * 0.30 + wag * s * 0.5, -s * 0.55, s * 0.06);
      ctx.closePath();
      ctx.fill();
      // 몸통
      const body = ctx.createLinearGradient(0, -s * 0.4, 0, s * 0.4);
      body.addColorStop(0, '#fff3e8');
      body.addColorStop(0.5, f.hue);
      body.addColorStop(1, '#ff8f66');
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.72, s * 0.40, 0, 0, TAU);
      ctx.fill();
      // 지느러미
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.beginPath();
      ctx.ellipse(s * 0.1, -s * 0.34, s * 0.26, s * 0.14, -0.3, 0, TAU);
      ctx.fill();
      // 눈
      ctx.fillStyle = '#3a2f3e';
      ctx.beginPath();
      ctx.arc(s * 0.48, -s * 0.08, s * 0.07, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(s * 0.50, -s * 0.11, s * 0.028, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  _flame(ctx, x, base, w, hgt, hue, alpha) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const cy = base - hgt * 0.38;
    const g = ctx.createRadialGradient(x, cy, 0, x, cy, Math.max(w, hgt) * 0.78);
    g.addColorStop(0, hue[1]);
    g.addColorStop(0.42, hue[0]);
    g.addColorStop(1, hue[2]);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, base - hgt);
    ctx.bezierCurveTo(x + w * 0.62, base - hgt * 0.62, x + w * 0.52, base - hgt * 0.02, x, base + hgt * 0.02);
    ctx.bezierCurveTo(x - w * 0.52, base - hgt * 0.02, x - w * 0.62, base - hgt * 0.62, x, base - hgt);
    ctx.fill();
    ctx.restore();
  }

  _drawFire(ctx, w, h) {
    const gy = h * 0.80;
    // 별
    for (const s of this.stars) {
      const a = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(this.t * 1.6 + s.ph));
      ctx.fillStyle = `rgba(255,244,226,${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, TAU);
      ctx.fill();
    }
    const fx = w * 0.5;
    const flare = 1 + this.flare * 0.10;
    const pulse = 1 + Math.sin(this.t * 3.1) * 0.05 + Math.sin(this.t * 7.7) * 0.03;
    // 불빛 — 화면 전체에 따뜻한 기운
    glow(ctx, fx, gy - h * 0.13, Math.min(w, h) * 0.78 * flare, '#ff9a54', (0.20 + this.flare * 0.04) * pulse, 0);
    // 불꽃 세 겹 — 뒤(주황) → 앞(노랑). 'lighter' 로 겹치되 alpha 를 낮게 유지한다
    const tiers = [
      { n: 5, hh: 0.34, ww: 0.26, c: ['rgba(255,132,66,.55)', 'rgba(255,108,48,.40)', 'rgba(255,90,40,0)'], a: 0.55 },
      { n: 4, hh: 0.25, ww: 0.19, c: ['rgba(255,176,88,.55)', 'rgba(255,150,64,.42)', 'rgba(255,140,60,0)'], a: 0.5 },
      { n: 2, hh: 0.16, ww: 0.10, c: ['rgba(255,228,158,.52)', 'rgba(255,210,132,.40)', 'rgba(255,196,110,0)'], a: 0.45 },
    ];
    for (const L of tiers) {
      for (let i = 0; i < L.n; i++) {
        const ph = i * 2.1 + L.n;
        const sway = Math.sin(this.t * (2.4 + i * 0.3) + ph) * w * 0.020;
        const hh = h * L.hh * (0.78 + 0.22 * Math.sin(this.t * (4 + i * 0.6) + ph)) * flare;
        const ww = w * L.ww * (0.78 + 0.4 * ((i % 3) / 2));
        const bx = fx + (i - (L.n - 1) / 2) * w * 0.045 + sway;
        this._flame(ctx, bx, gy + h * 0.006, ww, hh, L.c, L.a);
      }
    }
    // 장작 위 잔불
    ctx.save();
    ctx.globalAlpha = 0.85;
    const ember = ctx.createRadialGradient(fx, gy + h * 0.012, 0, fx, gy + h * 0.012, w * 0.18);
    ember.addColorStop(0, 'rgba(255,214,140,.95)');
    ember.addColorStop(0.4, 'rgba(255,132,58,.55)');
    ember.addColorStop(1, 'rgba(255,90,40,0)');
    ctx.fillStyle = ember;
    ctx.beginPath();
    ctx.ellipse(fx, gy + h * 0.012, w * 0.18, h * 0.03, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    // 마시멜로 꼬치 두 개 — 시간이 지나면 노릇노릇
    const roast = this.roast;
    const mcol = ['#fffdf8', '#ffeccb', '#f2c887', '#d99f56'][Math.min(3, Math.floor(roast * 4))];
    for (const [sx, ang, tilt] of [[0.19, -0.62, -0.22], [0.81, 0.62, 0.22]]) {
      const bx = w * sx, by = gy + h * 0.085;
      const tipX = bx + Math.sin(ang) * w * 0.055;
      const tipY = by - h * 0.075;
      ctx.save();
      ctx.strokeStyle = '#c9a179';
      ctx.lineWidth = Math.max(1.8, w * 0.006);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bx, by + h * 0.115);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,236,214,.45)';
      ctx.lineWidth = Math.max(0.8, w * 0.002);
      ctx.beginPath();
      ctx.moveTo(bx, by + h * 0.115);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
      // 마시멜로 — 꼬치 끝에 꽂혀 살짝 기울어 있다
      ctx.translate(tipX, tipY - h * 0.018);
      ctx.rotate(tilt);
      const mw = w * 0.072, mh = h * 0.048;
      softShadow(ctx, 0, mh * 0.55, mw * 0.62, mh * 0.30, 0.16);
      const mg = ctx.createLinearGradient(0, -mh * 0.8, 0, mh * 0.7);
      mg.addColorStop(0, '#ffffff');
      mg.addColorStop(0.35, mcol);
      mg.addColorStop(0.85, shade(mcol, -0.10));
      mg.addColorStop(1, '#e3c3c8');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(-mw / 2, -mh * 0.78, mw, mh * 1.55, mw * 0.34)
        : ctx.rect(-mw / 2, -mh * 0.78, mw, mh * 1.55);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.75)';
      ctx.beginPath();
      ctx.ellipse(-mw * 0.16, -mh * 0.34, mw * 0.20, mh * 0.26, -0.4, 0, TAU);
      ctx.fill();
      if (roast > 0.2) {
        ctx.globalAlpha = Math.min(0.55, roast * 0.8);
        ctx.fillStyle = '#b2763a';
        ctx.beginPath();
        ctx.ellipse(0, mh * 0.18, mw * 0.30, mh * 0.34, 0, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }
    // 불티
    for (const e of this.embers) {
      if (e.life <= 0) continue;
      const k = e.life / e.max;
      const a = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85;
      ctx.fillStyle = `rgba(255,${Math.round(190 - 60 * k)},${Math.round(120 - 90 * k)},${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r * (1 - k * 0.35), 0, TAU);
      ctx.fill();
    }
  }

  tryDrawSmoke() { /* 연기는 불꽃 위 옅은 기운으로 대신한다 */ }

  _drawRings(ctx) {
    if (this.kind === 'fire') return;   // 불에는 물결 대신 불티만 튄다
    const maxR = Math.min(this.w, this.h) * 0.13;
    for (const r of this.rings) {
      const k = r.life / r.max;
      const a = Math.pow(1 - k, 1.6) * 0.34 * Math.min(1, r.power);
      if (a < 0.01) continue;
      const rr = Math.min(maxR, r.r);
      ctx.strokeStyle = `rgba(255,255,255,${a.toFixed(3)})`;
      ctx.lineWidth = Math.max(1, this.h * 0.0022 * (1 - k * 0.4));
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, rr, rr * 0.42, 0, 0, TAU);
      ctx.stroke();
    }
  }

  _drawSparks(ctx) {
    for (const s of this.sparks) {
      const k = s.life / s.max;
      const a = (1 - k) * 0.9;
      ctx.fillStyle = `rgba(255,${Math.round(226 - 70 * k)},${Math.round(150 - 110 * k)},${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * (1 - k * 0.4), 0, TAU);
      ctx.fill();
    }
  }

  debug() {
    return {
      type: this.type, kind: this.kind, taps: this.taps,
      rings: this.rings.length, sparks: this.sparks.length,
      fish: this.fish.length, pads: this.pads.length,
      roast: Math.round(this.roast * 100) / 100, t: Math.round(this.t * 10) / 10,
      active: this.active.size, canvas: [Math.round(this.w), Math.round(this.h)],
    };
  }
}
