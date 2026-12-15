/* glasswipe.js — v1.8.0 새 장난감 「유리 닦기」
   비 오는 창에 김이 서렸다. 천으로 문지르면 김이 걷히고 밖 풍경(비·불빛)이 드러난다.
   · 닦은 자리는 잠시 뒤 다시 뿌옇게 서린다 — 계속 닦고 싶어지는 장난감.
   · 물방울이 유리 위를 천천히 흘러내린다.
   · 닦은 면적이 90%를 넘으면 "밖이 보여요" — 조용한 성취 한 번. */

import { clamp, rand, rgba, softShadow, createLayer, resizeLayer, mulberry, roundRect } from '../draw.js';

const TAU = Math.PI * 2;
const CW = 18;             // 닦임 정도를 세는 격자
const CH = 26;
const REFOG = 0.030;       // 초당 다시 서리는 정도 (약 24초에 가득)

export class GlassWipe {
  constructor({ audio = null, haptic = null, onAction = null, onHud = null, onDone = null } = {}) {
    this.type = 'glasswipe';
    this.name = '유리 닦기';
    this.audio = audio;
    this.haptic = haptic;
    this.onAction = onAction;
    this.onHud = onHud;
    this.onDone = onDone;
    this.w = 0;
    this.h = 0;
    this.scene = createLayer();    // 창틀 + 바깥 풍경
    this.fog = createLayer();      // 김 — 닦으면 지워진다
    this.shine = createLayer();    // 닦은 자리의 물기 자국
    this.baseKey = '';
    this.active = new Map();
    this.reset();
  }

  reset() {
    this.active.clear();
    this.t = 0;
    this.wipes = 0;
    this.clears = 0;
    this.done = false;
    this.doneT = -1;
    this.drops = [];
    this.lastSound = -1;
    this.lastPt = null;
    this.fogCells = new Float32Array(CW * CH).fill(1);
    this.cleaned = 0;
    this.rndSeed = (Math.random() * 9999) | 0;
    this._layout();
    this.baseKey = '';
    this._paintScene();
    this._paintFog();
    this._paintShine();
    this._seedDrops();
    this._hud();
  }

  _layout() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20)) {
      this.pane = { x: 0, y: 0, w: 1, h: 1, r: 8 };
      this.frame = { x: 0, y: 0, w: 1, h: 1, r: 8 };
      return;
    }
    const padTop = Math.max(44, h * 0.085);
    const pad = clamp(Math.min(w, h) * 0.055, 11, 26);
    const fw = w - pad * 2;
    const fh = Math.min(h - padTop - pad * 2.2, fw * 1.32);
    this.frame = { x: pad, y: padTop + (h - padTop - pad * 2.2 - fh) / 2, w: fw, h: fh, r: Math.min(24, fw * 0.055) };
    const b = Math.max(7, fw * 0.032);   // 창틀 두께
    this.pane = { x: this.frame.x + b, y: this.frame.y + b, w: fw - b * 2, h: fh - b * 2, r: Math.max(6, this.frame.r * 0.6) };
  }

  resize(w, h) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this._layout();
    this.baseKey = '';
    this._paintScene();
    this._paintFog();
    this._paintShine();
    if (!this.drops || !this.drops.length) this._seedDrops();
    this._hud();
  }

  _dpr() { return Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2); }

  _hud() {
    if (typeof this.onHud === 'function') {
      this.onHud({
        kind: 'glasswipe', score: Math.round(this.cleaned * 100), unit: '%', combo: 0, hearts: null,
        meta: `유리 ${Math.round(this.cleaned * 100)}% 닦았어요 · ${this.wipes}번 문질렀어요`,
      });
    }
  }

  /* ── 창밖 풍경 (정적) ─────────────────────────────── */
  _paintScene() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20) || !this.frame) return;
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key === this.baseKey) return;
    this.baseKey = key;
    const g = resizeLayer(this.scene, w, h, this._dpr());
    const rnd = mulberry(this.rndSeed);
    const bg = g.createLinearGradient(0, 0, w * 0.4, h);
    bg.addColorStop(0, '#eef4ff');
    bg.addColorStop(0.5, '#f7eef8');
    bg.addColorStop(1, '#f2f6f8');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    const f = this.frame;
    const p = this.pane;
    // 창틀 그림자
    softShadow(g, f.x + f.w / 2, f.y + f.h * 0.99, f.w * 0.52, f.h * 0.05, 0.22);
    // 창틀 — 아이보리 나무
    const wood = g.createLinearGradient(f.x, f.y, f.x + f.w * 0.3, f.y + f.h);
    wood.addColorStop(0, '#fffaf4');
    wood.addColorStop(0.6, '#f6ece1');
    wood.addColorStop(1, '#e9dccd');
    g.fillStyle = wood;
    roundRect(g, f.x, f.y, f.w, f.h, f.r);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.95)';
    g.lineWidth = Math.max(1.6, f.w * 0.008);
    roundRect(g, f.x, f.y, f.w, f.h, f.r);
    g.stroke();

    // 유리 안쪽 풍경 — 흐린 저녁 하늘 + 도시 불빛 보케
    g.save();
    roundRect(g, p.x, p.y, p.w, p.h, p.r);
    g.clip();
    const sky = g.createLinearGradient(0, p.y, 0, p.y + p.h);
    sky.addColorStop(0, '#8fb6e8');
    sky.addColorStop(0.34, '#aac6ee');
    sky.addColorStop(0.62, '#e6bcd2');
    sky.addColorStop(1, '#f7c9d6');
    g.fillStyle = sky;
    g.fillRect(p.x, p.y, p.w, p.h);
    // 구름
    for (let i = 0; i < 7; i++) {
      const cx = p.x + rnd() * p.w;
      const cy = p.y + p.h * (0.06 + rnd() * 0.34);
      const r = p.w * (0.10 + rnd() * 0.16);
      g.fillStyle = `rgba(255,255,255,${(0.20 + rnd() * 0.25).toFixed(2)})`;
      g.beginPath();
      g.ellipse(cx, cy, r, r * 0.48, 0, 0, TAU);
      g.fill();
    }
    // 멀리 빌딩 실루엣 + 켜진 창
    let bx = p.x - 10;
    while (bx < p.x + p.w + 10) {
      const bw = p.w * (0.07 + rnd() * 0.09);
      const bh = p.h * (0.14 + rnd() * 0.24);
      const top = p.y + p.h * 0.70 - bh;
      g.fillStyle = `rgba(120,132,172,${(0.34 + rnd() * 0.16).toFixed(2)})`;
      g.fillRect(bx, top, bw, bh + p.h * 0.34);
      // 창문 불빛
      const cols = Math.max(1, Math.round(bw / (p.w * 0.026)));
      const rows = Math.max(2, Math.round(bh / (p.h * 0.05)));
      for (let cr = 0; cr < rows; cr++) {
        for (let cc = 0; cc < cols; cc++) {
          if (rnd() < 0.55) continue;
          g.fillStyle = rnd() > 0.3 ? `rgba(255,236,186,${(0.55 + rnd() * 0.4).toFixed(2)})` : 'rgba(198,226,255,.6)';
          g.fillRect(bx + bw * (0.16 + cc * 0.66 / cols), top + bh * (0.12 + cr * 0.74 / rows), Math.max(1.5, bw * 0.16), Math.max(1.5, bh * 0.10));
        }
      }
      bx += bw + p.w * 0.012;
    }
    // 비 — 유리에 맺힌 빗줄기
    for (let i = 0; i < 90; i++) {
      const x0 = p.x + rnd() * p.w;
      const y0 = p.y + rnd() * p.h;
      const len = (0.02 + rnd() * 0.06) * p.h;
      g.strokeStyle = `rgba(255,255,255,${(0.10 + rnd() * 0.22).toFixed(2)})`;
      g.lineWidth = 0.8 + rnd() * 1.2;
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x0 + 1.5, y0 + len);
      g.stroke();
    }
    // 유리 밖 불빛 보케
    for (let i = 0; i < 16; i++) {
      const cx = p.x + rnd() * p.w;
      const cy = p.y + p.h * (0.30 + rnd() * 0.52);
      const r = p.w * (0.018 + rnd() * 0.045);
      const warm = rnd() > 0.35;
      const col = warm ? '255,226,168' : '200,226,255';
      const rg = g.createRadialGradient(cx, cy, 0, cx, cy, r * 2.4);
      rg.addColorStop(0, `rgba(${col},.85)`);
      rg.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = rg;
      g.beginPath();
      g.arc(cx, cy, r * 2.4, 0, TAU);
      g.fill();
    }
    // 유리 자체의 옅은 반사
    const refl = g.createLinearGradient(p.x, p.y, p.x + p.w * 0.7, p.y + p.h);
    refl.addColorStop(0, 'rgba(255,255,255,.24)');
    refl.addColorStop(0.4, 'rgba(255,255,255,.04)');
    refl.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = refl;
    g.fillRect(p.x, p.y, p.w, p.h);
    g.restore();

    // 유리 테
    g.strokeStyle = 'rgba(255,255,255,.9)';
    g.lineWidth = Math.max(2, f.w * 0.010);
    roundRect(g, p.x, p.y, p.w, p.h, p.r);
    g.stroke();
    g.strokeStyle = 'rgba(176,168,196,.20)';
    g.lineWidth = 1;
    roundRect(g, p.x + 1, p.y + 1, p.w - 2, p.h - 2, p.r);
    g.stroke();
  }

  /* ── 김 — 하얀 안개 레이어 ─────────────────────────── */
  _paintFog() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20) || !this.pane) return;
    const g = resizeLayer(this.fog, w, h, this._dpr());
    const p = this.pane;
    const rnd = mulberry(this.rndSeed + 7);
    g.save();
    roundRect(g, p.x, p.y, p.w, p.h, p.r);
    g.clip();
    const fg = g.createLinearGradient(p.x, p.y, p.x + p.w * 0.6, p.y + p.h);
    fg.addColorStop(0, 'rgba(252,252,255,.80)');
    fg.addColorStop(0.55, 'rgba(244,246,253,.73)');
    fg.addColorStop(1, 'rgba(234,238,250,.80)');
    g.fillStyle = fg;
    g.fillRect(p.x, p.y, p.w, p.h);
    // 김 결 — 아주 옅은 물결
    for (let i = 0; i < 9; i++) {
      g.strokeStyle = `rgba(255,255,255,${(0.10 + rnd() * 0.12).toFixed(2)})`;
      g.lineWidth = 1 + rnd() * 3;
      const y0 = p.y + p.h * (i / 9) + rnd() * 8;
      g.beginPath();
      g.moveTo(p.x - 10, y0);
      g.bezierCurveTo(p.x + p.w * 0.35, y0 - 12, p.x + p.w * 0.65, y0 + 14, p.x + p.w + 10, y0 - 4);
      g.stroke();
    }
    g.restore();
  }

  _paintShine() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20)) return;
    const g = resizeLayer(this.shine, w, h, this._dpr());
    g.clearRect(0, 0, w, h);
  }

  _seedDrops() {
    const p = this.pane;
    this.drops = [];
    if (!p || !(p.w > 10)) return;
    for (let i = 0; i < 14; i++) {
      this.drops.push({
        x: p.x + Math.random() * p.w,
        y: p.y + Math.random() * p.h,
        r: rand(1.6, 4.2),
        vy: rand(4, 16),
        wob: rand(0, TAU),
        speed: rand(0.6, 1.8),
      });
    }
  }

  /* ── 입력 ────────────────────────────────────────── */
  pointerDown(id, x, y) {
    this.active.set(id, { x, y });
    this.strokePts = [{ x, y }];
    this.lastPt = { x, y };
    this._wipe(x, y, 0);
    return true;
  }

  pointerMove(id, x, y) {
    const p = this.active.get(id);
    if (!p) return false;
    const px = p.x, py = p.y;
    p.x = x; p.y = y;
    const d = Math.hypot(x - px, y - py);
    if (d < 1.2) return false;
    this.lastPt = { x, y };
    if (this.strokePts && this.strokePts.length < 1500) this.strokePts.push({ x, y });
    this._wipeStroke(px, py, x, y, d);
    this.wipes += 1;
    if (this.audio && this.t - this.lastSound > 0.09) {
      this.lastSound = this.t;
      this.audio.micScratch(clamp(d / 16, 0.35, 1));
    }
    if (this.haptic) this.haptic('rub');
    if (this.onAction) this.onAction('wipe', { x, y, power: clamp(d / 18, 0.3, 1) });
    return true;
  }

  pointerUp(id) {
    const had = this.active.delete(id);
    if (had) {
      this._paintShine();
      if (this.haptic) this.haptic('soft');
    }
    this.lastPt = null;
    return had;
  }

  /** 닦인 자리의 물기 — 한 줄의 옅은 광 (점마다 칠하면 알갱이처럼 보인다) */
  _paintShine() {
    const pts = this.strokePts;
    const p = this.pane;
    const g = this.shine && this.shine.ctx;
    if (!g || !p || !pts || pts.length < 2) return;
    g.save();
    roundRect(g, p.x, p.y, p.w, p.h, p.r);
    g.clip();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(255,255,255,.20)';
    g.lineWidth = Math.max(10, Math.min(p.w, p.h) * 0.075);
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
    g.stroke();
    g.strokeStyle = 'rgba(226,240,255,.14)';
    g.lineWidth = Math.max(4, Math.min(p.w, p.h) * 0.030);
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y + 2);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y + 2);
    g.stroke();
    g.restore();
  }

  /** 천이 지나간 자리의 김을 지운다 (destination-out) */
  _wipeStroke(px, py, x, y, d) {
    const p = this.pane;
    if (!p || !this.fog || !(p.w > 4)) return;
    const g = this.fog.ctx;
    if (!g) return;
    const R = Math.max(16, Math.min(p.w, p.h) * 0.105);
    g.save();
    roundRect(g, p.x, p.y, p.w, p.h, p.r);
    g.clip();
    g.globalCompositeOperation = 'destination-out';
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(0,0,0,.98)';
    g.lineWidth = R * 1.15;
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(x, y);
    g.stroke();
    // 닦인 가장자리를 부드럽게 (바깥 테 한 번 더 옅게)
    g.lineWidth = R * 0.6;
    g.strokeStyle = 'rgba(0,0,0,.55)';
    g.stroke();
    g.restore();

    this._clearCells(x, y, R);
    if (this.audio && d > 26 && Math.random() > 0.86) this.audio.pondPlop(0.35);
  }

  _wipe(x, y, d) {
    this._wipeStroke(x - 0.6, y - 0.6, x, y, d);
  }

  _clearCells(x, y, R) {
    const p = this.pane;
    if (!this.fogCells) return;
    const cw = p.w / CW;
    const ch = p.h / CH;
    const cc = (x - p.x) / cw;
    const cr = (y - p.y) / ch;
    const rc = Math.max(1, R / Math.min(cw, ch));
    for (let r = Math.max(0, Math.floor(cr - rc)); r <= Math.min(CH - 1, Math.ceil(cr + rc)); r++) {
      for (let c = Math.max(0, Math.floor(cc - rc)); c <= Math.min(CW - 1, Math.ceil(cc + rc)); c++) {
        if (Math.hypot(c + 0.5 - cc, r + 0.5 - cr) > rc) continue;
        this.fogCells[r * CW + c] = Math.max(0, this.fogCells[r * CW + c] - 0.28);
      }
    }
    if (this._tallyCells() && !this.done) this._finish();
  }

  _tallyCells() {
    let clear = 0;
    for (let i = 0; i < this.fogCells.length; i++) if (this.fogCells[i] < 0.35) clear += 1;
    this.cleaned = clear / this.fogCells.length;
    this._hud();
    return this.cleaned >= 0.90;
  }

  _finish() {
    this.done = true;
    this.doneT = 0;
    this.clears += 1;
    if (this.audio) this.audio.asmrDone();
    if (this.haptic) this.haptic('reward');
    if (typeof this.onDone === 'function') this.onDone({ clears: this.clears });
  }

  update(dt) {
    const d = Math.min(0.05, Math.max(0, dt));
    this.t += d;
    // 김은 천천히 다시 서린다
    let changed = false;
    for (let i = 0; i < this.fogCells.length; i++) {
      if (this.fogCells[i] < 1) {
        this.fogCells[i] = Math.min(1, this.fogCells[i] + REFOG * d);
        changed = true;
      }
    }
    if (changed) {
      // 눈에 보이는 김도 같은 비율로 — 아주 옅게 덧칠
      const g = this.fog.ctx;
      const p = this.pane;
      if (g && p && p.w > 10) {
        g.save();
        roundRect(g, p.x, p.y, p.w, p.h, p.r);
        g.clip();
        g.fillStyle = `rgba(248,249,255,${(REFOG * d * 0.30).toFixed(4)})`;
        g.fillRect(p.x, p.y, p.w, p.h);
        g.restore();
      }
      this._tallyCells();
    }
    // 물방울 — 유리 위를 흘러내린다
    const p = this.pane;
    for (const dr of this.drops) {
      dr.y += dr.vy * dr.speed * d;
      dr.wob += d * 2;
      dr.x += Math.sin(dr.wob) * 6 * d;
      if (dr.y > p.y + p.h + 4) {
        dr.y = p.y - 4;
        dr.x = p.x + Math.random() * p.w;
      }
    }
    if (this.done) {
      this.doneT += d;
      if (this.doneT > 1.6) this.done = false;
    }
  }

  draw(ctx) {
    const { w, h } = this;
    if (!(w > 4) || !(h > 4)) return;
    if (this.scene.canvas.width > 1) ctx.drawImage(this.scene.canvas, 0, 0, w, h);
    const p = this.pane;
    if (!p) return;
    // 유리에 맺힌 물방울
    ctx.save();
    roundRect(ctx, p.x, p.y, p.w, p.h, p.r);
    ctx.clip();
    for (const dr of this.drops) {
      const g = ctx.createRadialGradient(dr.x - dr.r * 0.3, dr.y - dr.r * 0.3, 0, dr.x, dr.y, dr.r * 1.5);
      g.addColorStop(0, 'rgba(255,255,255,.85)');
      g.addColorStop(0.6, 'rgba(226,240,255,.55)');
      g.addColorStop(1, 'rgba(198,220,244,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(dr.x, dr.y, dr.r, dr.r * 1.15, 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    // 김
    if (this.fog.canvas.width > 1) ctx.drawImage(this.fog.canvas, 0, 0, w, h);
    // 닦인 자리의 물기 광
    if (this.shine.canvas.width > 1) ctx.drawImage(this.shine.canvas, 0, 0, w, h);
    this._drawCloth(ctx);
    if (this.done) {
      const k = clamp(this.doneT / 1.4, 0, 1);
      ctx.save();
      ctx.globalAlpha = Math.min(1, (1 - k) * 3);
      ctx.fillStyle = 'rgba(86,80,104,.9)';
      ctx.font = `900 ${Math.round(Math.max(15, h * 0.026))}px -apple-system, "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('밖이 보여요', w / 2, h * 0.18);
      ctx.restore();
    }
  }

  _drawCloth(ctx) {
    const lp = this.lastPt;
    if (!lp || this.active.size === 0) return;
    const s = Math.max(26, Math.min(this.w, this.h) * 0.11);
    ctx.save();
    ctx.translate(lp.x + s * 0.24, lp.y + s * 0.24);
    ctx.rotate(-0.32);
    // 천 — 분홍 파스텔 네모, 접힌 결
    ctx.globalAlpha = 0.86;
    const g = ctx.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2);
    g.addColorStop(0, '#ffe6f0');
    g.addColorStop(0.55, '#ffd2e4');
    g.addColorStop(1, '#f7bfd4');
    ctx.fillStyle = g;
    roundRect(ctx, -s * 0.5, -s * 0.5, s, s, s * 0.22);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.85)';
    ctx.lineWidth = Math.max(1, s * 0.045);
    roundRect(ctx, -s * 0.5, -s * 0.5, s, s, s * 0.22);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.5)';
    ctx.lineWidth = Math.max(0.8, s * 0.03);
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(-s * 0.36, i * s * 0.2);
      ctx.lineTo(s * 0.36, i * s * 0.2 + s * 0.05);
      ctx.stroke();
    }
    ctx.restore();
  }

  debug() {
    return {
      type: this.type, cleaned: Math.round(this.cleaned * 1000) / 1000, wipes: this.wipes,
      clears: this.clears, drops: this.drops.length, active: this.active.size,
      pane: this.pane ? [Math.round(this.pane.w), Math.round(this.pane.h)] : null,
      canvas: [Math.round(this.w), Math.round(this.h)],
    };
  }
}
