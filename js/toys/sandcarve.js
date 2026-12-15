/* sandcarve.js — v1.8.0 새 장난감 「키네틱 샌드 깎기」
   보랏빛 키네틱 샌드 블록을 칼로 위에서 아래로 드래그하면 얇은 면이 밀려 깎이고,
   깎인 자리에는 결이 살아 있는 밝은 모래면이 드러난다. 깎인 부스러기는 아래로 흩날린다.
   · 칼날이 지나간 자리만 깎인다 (칼끝 좌표 반경) — 손끝이 곧 칼이다.
   · 86% 이상 깎으면 "다 깎았다" — 잠시 뒤 새 블록이 온다. */

import { clamp, rand, rgba, softShadow, createLayer, resizeLayer, mulberry, roundRect } from '../draw.js';

const TAU = Math.PI * 2;
const GW = 26;
const GH = 20;
const DONE_AT = 0.86;

export class SandCarve {
  constructor({ audio = null, haptic = null, onAction = null, onHud = null, onDone = null } = {}) {
    this.type = 'sandcarve';
    this.name = '키네틱 샌드 깎기';
    this.audio = audio;
    this.haptic = haptic;
    this.onAction = onAction;
    this.onHud = onHud;
    this.onDone = onDone;
    this.w = 0;
    this.h = 0;
    this.scene = createLayer();
    this.shave = createLayer();     // 깎인 면이 쌓이는 레이어
    this.wet = createLayer();       // 지금 드래그 중인 칼자국 (한 줄로 매 프레임 다시 그린다)
    this.baseKey = '';
    this.active = new Map();
    this.reset();
  }

  reset() {
    this.active.clear();
    this.t = 0;
    this.pct = 0;
    this.cuts = 0;
    this.blocks = 0;
    this.done = false;
    this.doneT = -1;
    this.crumbs = [];
    this.knife = null;
    this.lastSound = -1;
    this.cells = new Uint8Array(GW * GH);
    this.left = GW * GH;
    this.stroke = null;
    this.rndSeed = (Math.random() * 9999) | 0;
    this._layout();
    this.baseKey = '';
    this._paintScene();
    this._paintShave();
    this._paintWet();
    this._hud();
  }

  _layout() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20)) {
      this.block = { x: 0, y: 0, w: 1, h: 1, top: 0 };
      this.face = { x: 0, y: 0, w: 1, h: 1 };
      return;
    }
    const padTop = Math.max(44, h * 0.085);
    const bw = Math.min(w * 0.56, (h - padTop - h * 0.10) * 0.52, 320);
    const bh = Math.min((h - padTop - h * 0.12) * 0.86, bw * 1.20);
    const cx = w * 0.5;
    const topH = bh * 0.16;
    const y = padTop + (h - padTop - bh - topH * 0.5 - h * 0.10) / 2;
    this.block = { x: cx - bw / 2, y, w: bw, h: bh, top: topH };
    /* 깎이는 면 — 블록 앞면(위쪽 타원 아래부터 바닥까지) */
    this.face = { x: cx - bw * 0.44, y: y + topH * 1.16, w: bw * 0.88, h: bh - topH * 1.16 };
    this.plate = { x: cx, y: y + topH * 0.5 + bh + Math.max(4, bh * 0.02), rx: bw * 0.62, ry: bh * 0.055 };
  }

  resize(w, h) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this._layout();
    this.baseKey = '';
    this.cells.fill(0);
    this.left = GW * GH;
    this.pct = 0;
    this.done = false;
    this.doneT = -1;
    this._paintScene();
    this._paintShave();
    this._paintWet();
    this._hud();
  }

  _hud() {
    if (typeof this.onHud === 'function') {
      this.onHud({
        kind: 'sandcarve', score: Math.round(this.pct * 100), unit: '%', combo: 0, hearts: null,
        meta: `${Math.round(this.pct * 100)}% 깎았어요 · ${this.blocks}번째 블록`,
      });
    }
  }

  _dpr() {
    return Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
  }

  /* ── 배경·블록 정적 레이어 ──────────────────────────── */
  _paintScene() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20) || !this.block) return;
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key === this.baseKey) return;
    this.baseKey = key;
    const g = resizeLayer(this.scene, w, h, this._dpr());
    const bg = g.createLinearGradient(0, 0, w * 0.45, h);
    bg.addColorStop(0, '#fbf1ff');
    bg.addColorStop(0.52, '#ffeef7');
    bg.addColorStop(1, '#eef7f4');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    const b = this.block;
    const rnd = mulberry(this.rndSeed);
    // 접시
    softShadow(g, this.plate.x, this.plate.y + this.plate.ry * 0.4, this.plate.rx * 1.05, this.plate.ry * 1.1, 0.20);
    g.fillStyle = 'rgba(255,255,255,.92)';
    g.beginPath();
    g.ellipse(this.plate.x, this.plate.y, this.plate.rx, this.plate.ry, 0, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.98)';
    g.lineWidth = Math.max(1.5, b.w * 0.012);
    g.beginPath();
    g.ellipse(this.plate.x, this.plate.y, this.plate.rx, this.plate.ry, 0, 0, TAU);
    g.stroke();

    // 블록 몸통 — 아래로 갈수록 진한 보라
    const body = g.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
    body.addColorStop(0, '#e3c8ff');
    body.addColorStop(0.45, '#cfa6f2');
    body.addColorStop(1, '#a87bd6');
    g.fillStyle = body;
    roundRect(g, b.x, b.y + b.top * 0.5, b.w, b.h, Math.min(26, b.w * 0.10));
    g.fill();
    // 모래 알갱이 점묘
    for (let i = 0; i < 260; i++) {
      const px = b.x + rnd() * b.w;
      const py = b.y + b.top * 0.5 + rnd() * b.h;
      const a = 0.05 + rnd() * 0.16;
      g.fillStyle = rnd() > 0.45 ? `rgba(255,255,255,${a.toFixed(2)})` : `rgba(120,74,160,${(a * 0.8).toFixed(2)})`;
      g.beginPath();
      g.arc(px, py, 0.7 + rnd() * 1.1, 0, TAU);
      g.fill();
    }
    // 키네틱 샌드 층 — 눌러 담은 결이 가로로 겹친다
    const layers = 6;
    for (let i = 0; i < layers; i++) {
      const ly = b.y + b.top * 0.6 + (b.h - b.top * 0.6) * (i / layers);
      const lh = (b.h - b.top * 0.6) / layers;
      g.fillStyle = i % 2
        ? `rgba(255,255,255,${(0.05 + rnd() * 0.04).toFixed(2)})`
        : `rgba(120,74,160,${(0.04 + rnd() * 0.04).toFixed(2)})`;
      g.fillRect(b.x + 1, ly, b.w - 2, lh);
      g.strokeStyle = `rgba(255,255,255,${(0.10 + rnd() * 0.10).toFixed(2)})`;
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(b.x + b.w * 0.02, ly + lh * 0.5);
      g.bezierCurveTo(b.x + b.w * 0.35, ly + lh * 0.5 - 2, b.x + b.w * 0.65, ly + lh * 0.5 + 3, b.x + b.w * 0.98, ly + lh * 0.5 - 1);
      g.stroke();
    }
    // 옆면 그늘(오른쪽) — 입체감
    const side = g.createLinearGradient(b.x + b.w * 0.55, 0, b.x + b.w, 0);
    side.addColorStop(0, 'rgba(122,74,160,0)');
    side.addColorStop(1, 'rgba(110,62,150,.26)');
    g.fillStyle = side;
    roundRect(g, b.x, b.y + b.top * 0.5, b.w, b.h, Math.min(26, b.w * 0.10));
    g.fill();
    // 윗면 — 밝은 모래 타원 + 테두리
    const topY = b.y + b.top * 0.5;
    const tg = g.createLinearGradient(0, topY - b.top * 0.5, 0, topY + b.top * 0.5);
    tg.addColorStop(0, '#f4e4ff');
    tg.addColorStop(1, '#dbbefa');
    g.fillStyle = tg;
    g.beginPath();
    g.ellipse(b.x + b.w / 2, topY, b.w / 2, b.top * 0.62, 0, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.85)';
    g.lineWidth = Math.max(1.2, b.w * 0.008);
    g.beginPath();
    g.ellipse(b.x + b.w / 2, topY, b.w / 2, b.top * 0.62, 0, 0, TAU);
    g.stroke();
    // 윗면 잔결
    for (let i = 0; i < 5; i++) {
      const rr = 0.22 + i * 0.14;
      g.strokeStyle = `rgba(255,255,255,${0.16 + i * 0.03})`;
      g.lineWidth = 1;
      g.beginPath();
      g.ellipse(b.x + b.w / 2 + (rnd() - 0.5) * b.w * 0.06, topY, b.w * 0.5 * rr, b.top * 0.62 * rr, 0, 0.15, Math.PI - 0.15);
      g.stroke();
    }
    // 앞면 광택
    const shine = g.createLinearGradient(b.x, this.face.y, b.x + b.w, this.face.y + this.face.h);
    shine.addColorStop(0, 'rgba(255,255,255,.20)');
    shine.addColorStop(0.42, 'rgba(255,255,255,0)');
    g.fillStyle = shine;
    roundRect(g, b.x, b.y + b.top * 0.5, b.w, b.h, Math.min(26, b.w * 0.10));
    g.fill();
  }

  _paintShave() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20)) return;
    const g = resizeLayer(this.shave, w, h, this._dpr());
    g.clearRect(0, 0, w, h);
  }

  /* ── 입력 ────────────────────────────────────────── */
  pointerDown(id, x, y) {
    this.active.set(id, { x, y });
    this.knife = { x, y, a: -0.6, on: true };
    this.stroke = [{ x, y }];
    this._carveAt(x, y, 0);
    return true;
  }

  pointerMove(id, x, y) {
    const p = this.active.get(id);
    if (!p) return false;
    const px = p.x, py = p.y;
    p.x = x; p.y = y;
    const d = Math.hypot(x - px, y - py);
    if (d < 1.1) return false;
    this.knife = { x, y, a: Math.atan2(y - py, x - px), on: true };
    const steps = Math.max(1, Math.min(10, Math.round(d / 4)));
    let shaved = 0;
    for (let i = 1; i <= steps; i++) {
      shaved += this._carveAt(px + ((x - px) * i) / steps, py + ((y - py) * i) / steps, d, false);
    }
    if (this.stroke) {
      if (this.stroke.length < 1200) this.stroke.push({ x, y });
      this._paintWet();
    }
    if (shaved > 0) {
      if (this.audio && this.t - this.lastSound > 0.055) {
        this.lastSound = this.t;
        this.audio.sandCarve();
      }
      if (this.haptic) this.haptic('carve');
      if (this.onAction) this.onAction('carve', { x, y, power: clamp(d / 20, 0.3, 1) });
    }
    return true;
  }

  pointerUp(id) {
    const had = this.active.delete(id);
    if (this.knife) this.knife.on = false;
    if (had && this.stroke) {
      this._strokeInto(this.shave.ctx, this.stroke);
      this.stroke = null;
      this._paintWet();
    }
    if (had && this.audio) this.audio.sandPour(0.45);
    if (had && this.haptic) this.haptic('release');
    return had;
  }

  /** 한 점을 깎는다 — 셀 격자로 %를 세고, 칼자국을 레이어에 남긴다 */
  _carveAt(x, y, speed, paint = true) {
    const f = this.face;
    if (!this.cells || !f || !(f.w > 4)) return 0;
    if (x < f.x - 6 || x > f.x + f.w + 6 || y < f.y - 6 || y > f.y + f.h + 6) return 0;
    const cw = f.w / GW;
    const ch = f.h / GH;
    const cc = (x - f.x) / cw;
    const cr = (y - f.y) / ch;
    const rad = 1.9;
    let hit = 0;
    for (let r = Math.max(0, Math.floor(cr - rad)); r <= Math.min(GH - 1, Math.ceil(cr + rad)); r++) {
      for (let c = Math.max(0, Math.floor(cc - rad)); c <= Math.min(GW - 1, Math.ceil(cc + rad)); c++) {
        const idx = r * GW + c;
        if (this.cells[idx]) continue;
        if (Math.hypot(c + 0.5 - cc, r + 0.5 - cr) > rad) continue;
        this.cells[idx] = 1;
        this.left -= 1;
        hit += 1;
      }
    }
    if (hit > 0) {
      if (paint) this._paintCut(x, y, Math.max(6, cw * 2.2), speed);
      this.cuts += 1;
      this.pct = 1 - this.left / (GW * GH);
      // 부스러기 — 깎인 면 아래로 떨어진다
      const n = Math.min(6, 1 + Math.round(hit / 3));
      for (let i = 0; i < n; i++) {
        if (this.crumbs.length > 90) break;
        this.crumbs.push({
          x: x + rand(-cw * 1.4, cw * 1.4), y: y + rand(ch * 0.2, ch * 1.8),
          vx: rand(-26, 26), vy: rand(4, 40),
          r: rand(1.1, 2.6) * (cw / 8), life: 0, max: rand(0.9, 1.7),
          spin: rand(-6, 6), rot: rand(0, TAU),
        });
      }
      this._hud();
      if (this.pct >= DONE_AT && !this.done) this._finish();
    }
    return hit;
  }

  /** 깎인 면 — 밝은 모래면 + 아래쪽 그림자 테로 '파인' 느낌 (한 점) */
  _paintCut(x, y, r) {
    this.dabs = (this.dabs || 0) + 1;
    const g = this.shave.ctx;
    if (!g) return;
    g.save();
    g.fillStyle = 'rgba(249,241,255,.94)';
    g.beginPath();
    g.arc(x, y, r * 0.5, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(140,96,180,.20)';
    g.beginPath();
    g.arc(x, y + r * 0.22, r * 0.44, 0.1, Math.PI - 0.1);
    g.fill();
    g.restore();
  }

  _paintWet() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20)) return;
    const g = resizeLayer(this.wet, w, h, this._dpr());
    g.clearRect(0, 0, w, h);
    if (this.stroke && this.stroke.length) this._strokeInto(g, this.stroke);
  }

  /** 칼자국 한 줄 — 점을 이어 곡선으로 그린다 (점마다 원을 찍으면 구슬처럼 보인다) */
  _strokeInto(g, pts) {
    const f = this.face;
    if (!g || !f || !(f.w > 4) || !pts || !pts.length) return;
    const w = (f.w / GW) * 3.2;
    // 깎인 면은 칼날이 지나간 결대로 아주 조금씩 흔들린다 (기계로 판 듯 매끈하지 않게)
    const jit = [];
    for (let i = 0; i < pts.length; i++) {
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[Math.min(pts.length - 1, i + 1)];
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const len = Math.hypot(dx, dy) || 1;
      const amp = (Math.sin(i * 2.3) + Math.sin(i * 0.7 + 1.1)) * 0.5;
      jit.push({ x: pts[i].x - (dy / len) * amp * w * 0.16, y: pts[i].y + (dx / len) * amp * w * 0.10 });
    }
    const path = () => {
      g.beginPath();
      if (pts.length < 3) {
        g.moveTo(jit[0].x, jit[0].y);
        g.lineTo(jit[jit.length - 1].x + 0.1, jit[jit.length - 1].y + 0.1);
        return;
      }
      g.moveTo(jit[0].x, jit[0].y);
      for (let i = 1; i < jit.length - 1; i++) {
        const mx = (jit[i].x + jit[i + 1].x) / 2;
        const my = (jit[i].y + jit[i + 1].y) / 2;
        g.quadraticCurveTo(jit[i].x, jit[i].y, mx, my);
      }
      const last = jit[jit.length - 1];
      g.lineTo(last.x, last.y);
    };
    g.save();
    roundRect(g, f.x - 2, f.y - 2, f.w + 4, f.h + 4, Math.min(10, f.w * 0.05));
    g.clip();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    // 깎여 나간 자리의 그늘 — 칼이 지나간 위쪽 테
    g.save();
    g.translate(0, -w * 0.30);
    g.strokeStyle = 'rgba(120,78,160,.22)';
    g.lineWidth = w * 0.62;
    path();
    g.stroke();
    g.restore();
    // 깎인 모래면 — 몸통보다 한 단 밝은 모래색
    g.strokeStyle = 'rgba(247,236,255,.97)';
    g.lineWidth = w;
    path();
    g.stroke();
    // 면의 결 — 깎인 모래 알갱이의 가로 줄 (면 안에서만 보이게 폭을 따라)
    for (let i = 0; i < 7; i++) {
      const off = (i / 6 - 0.5) * w * 0.86;
      g.save();
      g.translate(0, off);
      g.strokeStyle = i % 2 ? 'rgba(255,255,255,.32)' : 'rgba(172,132,212,.16)';
      g.lineWidth = Math.max(0.7, w * 0.06);
      path();
      g.stroke();
      g.restore();
    }
    g.save();
    g.translate(0, w * 0.32);
    g.strokeStyle = 'rgba(132,88,172,.20)';
    g.lineWidth = Math.max(1, w * 0.14);
    path();
    g.stroke();
    g.restore();
    g.restore();
  }

  _finish() {
    this.done = true;
    this.doneT = 0;
    this.blocks += 1;
    if (this.audio) this.audio.sandPour(1);
    if (this.haptic) this.haptic('reward');
    if (typeof this.onDone === 'function') this.onDone({ blocks: this.blocks, pct: this.pct });
  }

  _newBlock() {
    this.cells.fill(0);
    this.left = GW * GH;
    this.pct = 0;
    this.cuts = 0;
    this.done = false;
    this.doneT = -1;
    this.crumbs.length = 0;
    this.rndSeed = (Math.random() * 9999) | 0;
    this.stroke = null;
    this._paintScene();
    this._paintShave();
    this._paintWet();
    if (this.audio) this.audio.iceNewTray();
    this._hud();
  }

  update(dt) {
    const d = Math.min(0.05, Math.max(0, dt));
    this.t += d;
    for (let i = this.crumbs.length - 1; i >= 0; i--) {
      const c = this.crumbs[i];
      c.life += d;
      c.vy += 420 * d;
      c.x += c.vx * d;
      c.y += c.vy * d;
      c.rot += c.spin * d;
      const floor = this.plate ? this.plate.y + this.plate.ry * 0.5 : this.h;
      if (c.life > c.max || c.y > floor) this.crumbs.splice(i, 1);
    }
    if (this.done) {
      this.doneT += d;
      if (this.doneT > 1.25) this._newBlock();
    }
  }

  draw(ctx) {
    const { w, h } = this;
    if (!(w > 4) || !(h > 4)) return;
    if (this.scene.canvas.width > 1) ctx.drawImage(this.scene.canvas, 0, 0, w, h);
    if (this.shave.canvas.width > 1) ctx.drawImage(this.shave.canvas, 0, 0, w, h);
    if (this.wet.canvas.width > 1) ctx.drawImage(this.wet.canvas, 0, 0, w, h);
    // 부스러기
    for (const c of this.crumbs) {
      const k = c.life / c.max;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.globalAlpha = 0.92 * (1 - k * 0.7);
      ctx.fillStyle = '#d9b9f7';
      ctx.beginPath();
      ctx.ellipse(0, 0, c.r, c.r * 0.62, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    this._drawKnife(ctx);
    if (this.done) {
      const k = clamp(this.doneT / 1.25, 0, 1);
      ctx.save();
      ctx.globalAlpha = Math.min(1, (1 - k) * 2.4);
      ctx.fillStyle = 'rgba(94,66,116,.92)';
      ctx.font = `900 ${Math.round(Math.max(15, h * 0.028))}px -apple-system, "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('다 깎았다!', w / 2, h * 0.20);
      ctx.restore();
    }
  }

  _drawKnife(ctx) {
    const k = this.knife;
    if (!k || !k.on) return;
    const s = Math.max(28, Math.min(this.w, this.h) * 0.10);
    ctx.save();
    ctx.translate(k.x, k.y);
    ctx.rotate(k.a + Math.PI * 0.5);
    // 손잡이
    ctx.fillStyle = '#f6d9e6';
    roundRect(ctx, -s * 0.14, -s * 1.55, s * 0.28, s * 0.95, s * 0.12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.9)';
    ctx.lineWidth = Math.max(1, s * 0.05);
    roundRect(ctx, -s * 0.14, -s * 1.55, s * 0.28, s * 0.95, s * 0.12);
    ctx.stroke();
    // 날
    const blade = ctx.createLinearGradient(-s * 0.2, 0, s * 0.2, 0);
    blade.addColorStop(0, '#ffffff');
    blade.addColorStop(0.5, '#e8eef8');
    blade.addColorStop(1, '#c8d3e6');
    ctx.fillStyle = blade;
    ctx.beginPath();
    ctx.moveTo(-s * 0.12, -s * 0.60);
    ctx.lineTo(s * 0.12, -s * 0.60);
    ctx.lineTo(s * 0.05, s * 0.10);
    ctx.lineTo(-s * 0.05, s * 0.10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(180,192,214,.9)';
    ctx.lineWidth = Math.max(0.8, s * 0.035);
    ctx.stroke();
    ctx.restore();
  }

  debug() {
    return {
      type: this.type, pct: Math.round(this.pct * 1000) / 1000, cuts: this.cuts, blocks: this.blocks,
      left: this.left, crumbs: this.crumbs.length, done: this.done, dabs: this.dabs || 0,
      stroke: this.stroke ? this.stroke.length : 0,
      active: this.active.size, canvas: [Math.round(this.w), Math.round(this.h)],
    };
  }
}
