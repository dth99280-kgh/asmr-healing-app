/* icecream.js — v1.5.0 3단계 도파민존 ③ 철판 아이스크림 긁기
   차가운 철판 위에 얇게 편 아이스크림(4층)을 손가락으로 밀어 말린 롤로 긁어 모은다.
   - 긁은 자리는 서리처럼 하얗게 마르고(건조 피드백), 지나간 길에 롤이 말려 쌓인다.
   - 다 긁으면 "다 긁었어요!" → 잠시 뒤 새 판이 얼어붙는다.
   - 소리: 사각사각(그레인 노이즈) · 롤이 놓이는 톡. */

import { roundRect, rgba, clamp, softShadow, ART, createLayer, resizeLayer } from '../draw.js';
import { drawStage } from '../stage.js';

const TAU = Math.PI * 2;
const GW = 44;               // 진행률 격자 (가로)
const GH = 26;               // 진행률 격자 (세로)
const SCRAPE_R = 22;         // 주걱 닿는 반지름(px)
const DONE_AT = 0.06;        // 남은 크림이 6% 이하이면 한 판 완료
const NEW_TRAY_MS = 1150;    // 완료 뒤 새 판까지

export const ICE_PALETTES = [
  { id: 'berry', name: '딸기·바닐라·포도·소다', colors: ['#ffc2d4', '#ffe8b8', '#dcc7f7', '#bfdcff'] },
  { id: 'mint', name: '민트·살구·라벤더·레몬', colors: ['#c8ecdc', '#ffd8bd', '#e2d4fb', '#fff0b8'] },
  { id: 'cocoa', name: '초코·바닐라·딸기·우유', colors: ['#e0c3ac', '#fff0d2', '#ffc7d6', '#f2ecff'] },
  { id: 'soda', name: '소다·복숭아·요거트·청포도', colors: ['#bfe6ff', '#ffcfb0', '#fdf3e6', '#d6f0bf'] },
];

export class IronPlateIceCream {
  constructor({ audio = null, haptic = null, onAction = null, onHud = null, onDone = null } = {}) {
    this.type = 'icecream';
    this.name = '철판 아이스크림';
    this.audio = audio;
    this.haptic = haptic;
    this.onAction = onAction;
    this.onHud = onHud;
    this.onDone = onDone;
    this.w = 0;
    this.h = 0;
    this.layer = createLayer();
    this.brush = null;
    this.hudPad = 50;          // 상단 HUD(점수) 아래에서 시작
    this._ang = 0;
    this.completed = 0;
    this.palette = 0;
    this.active = new Map();
    this.lastPt = null;
    this.reset();
  }

  reset() {
    this.active.clear();
    this.dragging = false;
    this.lastPt = null;
    this.remain = 1;
    this.rolls = [];
    this.rollCount = 0;
    this.trayRolls = 0;
    this.done = false;
    this.doneT = -1;
    this.strokePx = 0;
    this.calls = { scrape: 0, roll: 0, newtray: 0 };
    this.lastScrape = 0;
    this.lastWord = 0;
    this.dryness = 0;
    this.cells = new Float32Array(GW * GH).fill(1);
    this.newTray(true);
  }

  resize(w, h) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this.layout();
    this.paintTray();
  }

  layout() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20)) return;
    const pad = clamp(Math.min(w, h) * 0.045, 12, 30);
    const availH = h - pad * 2 - 12 - this.hudPad;
    const plateW = w - pad * 2;
    // 철판은 가로로 넓은 트레이 모양 — 화면이 세로로 길어도 늘리지 않는다
    const plateH = Math.min(availH, plateW * 1.45);
    this.plate = { x: pad, y: pad + 6 + this.hudPad + Math.max(0, (availH - plateH) / 2), w: plateW, h: plateH };
    const inset = clamp(Math.min(w, h) * 0.04, 8, 20);
    this.cream = {
      x: this.plate.x + inset, y: this.plate.y + inset,
      w: this.plate.w - inset * 2, h: this.plate.h - inset * 2,
    };
    this._gKey = '';
  }

  newTray(first = false) {
    this.palette = (this.palette + (first ? 0 : 1)) % ICE_PALETTES.length;
    this.cells.fill(1);
    this.remain = 1;
    this.done = false;
    this.doneT = -1;
    this.rolls = [];
    this.trayRolls = 0;
    this.dryness = 0;
    this.lastPt = null;
    this.active.clear();
    if (!first) {
      this.completed += 1;
      this.sound('newtray', 1);
      this.haptic?.('newtray');
      const c = this._center();
      this.emit('newtray', { x: c.x, y: c.y, power: 0.7 });
    }
    this.paintTray();
    this.emitHud(true);
  }

  _center() {
    const c = this.cream || { x: 0, y: 0, w: this.w, h: this.h };
    return { x: c.x + c.w / 2, y: c.y + c.h / 2 };
  }

  /* ── 크림 판 그리기 (정적 레이어) ─────────────────── */
  paintTray() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20) || !this.cream) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const ctx = resizeLayer(this.layer, w, h, dpr);
    const c = this.cream;
    const pal = ICE_PALETTES[this.palette].colors;
    ctx.save();
    roundRect(ctx, c.x, c.y, c.w, c.h, Math.min(26, c.h * 0.08));
    ctx.clip();
    // 4층 블록 — 경계는 물결
    const bands = 4;
    const bh = c.h / bands;
    for (let i = 0; i < bands; i++) {
      const y0 = c.y + i * bh;
      const g = ctx.createLinearGradient(c.x, y0, c.x + c.w, y0 + bh);
      g.addColorStop(0, pal[i]);
      g.addColorStop(0.5, shadeHex(pal[i], 0.06));
      g.addColorStop(1, shadeHex(pal[i], -0.03));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(c.x, y0 - (i ? bh * 0.16 : 0));
      const waves = 5;
      for (let k = 0; k <= waves; k++) {
        const x = c.x + (c.w * k) / waves;
        const yy = y0 + Math.sin(k * 1.9 + i * 2.1) * bh * 0.11;
        ctx.lineTo(x, yy);
      }
      ctx.lineTo(c.x + c.w, y0 + bh + bh * 0.2);
      ctx.lineTo(c.x, y0 + bh + bh * 0.2);
      ctx.closePath();
      ctx.fill();
    }
    // 표면 결 — 얇게 편 자국
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.3;
    for (let i = 0; i < 5; i++) {
      const y = c.y + c.h * (0.12 + i * 0.19);
      ctx.beginPath();
      ctx.moveTo(c.x + c.w * 0.04, y);
      ctx.bezierCurveTo(c.x + c.w * 0.35, y - 5, c.x + c.w * 0.62, y + 6, c.x + c.w * 0.96, y - 2);
      ctx.stroke();
    }
    // 반짝이는 서리 알갱이
    for (let i = 0; i < 70; i++) {
      const x = c.x + Math.random() * c.w;
      const y = c.y + Math.random() * c.h;
      ctx.beginPath();
      ctx.arc(x, y, Math.random() * 1.5 + 0.4, 0, TAU);
      ctx.fillStyle = `rgba(255,255,255,${0.25 + Math.random() * 0.35})`;
      ctx.fill();
    }
    // 테두리 — 살짝 마른 가장자리
    roundRect(ctx, c.x + 1.5, c.y + 1.5, c.w - 3, c.h - 3, Math.min(24, c.h * 0.07));
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  /* ── 입력 ───────────────────────────────────────── */
  pointerDown(pid, x, y) {
    const c = this.cream;
    if (!c) return false;
    if (x < c.x - 10 || x > c.x + c.w + 10 || y < c.y - 10 || y > c.y + c.h + 10) return false;
    this.active.set(pid, { x, y });
    this.dragging = true;
    this._ang = 0;
    this.lastPt = { x, y };
    this.haptic?.('scrape');
    this.scrapeAt(x, y, 0.6);
    return true;
  }

  pointerMove(pid, x, y) {
    if (!this.active.has(pid)) return false;
    const st = this.active.get(pid);
    const dist = Math.hypot(x - st.x, y - st.y);
    if (dist < 0.5) return true;
    this._ang = Math.atan2(y - st.y, x - st.x);
    const steps = Math.max(1, Math.ceil(dist / 5));
    for (let i = 1; i <= steps; i++) {
      const px = st.x + ((x - st.x) * i) / steps;
      const py = st.y + ((y - st.y) * i) / steps;
      this.scrapeAt(px, py, clamp(dist / (steps * 7), 0.35, 1.5));
      this.strokePx += dist / steps;
      if (this.strokePx > 54) {
        this.strokePx = 0;
        this.addRoll(px, py, Math.atan2(y - st.y, x - st.x));
      }
    }
    st.x = x; st.y = y;
    this.lastPt = { x, y };
    return true;
  }

  pointerUp(pid) {
    if (!this.active.has(pid)) return false;
    this.active.delete(pid);
    if (!this.active.size) this.dragging = false;
    return true;
  }

  cancelAll() { this.active.clear(); this.dragging = false; }

  /* ── 긁기 ───────────────────────────────────────── */
  scrapeAt(x, y, power = 1) {
    if (this.done) return;
    const c = this.cream;
    const pal = ICE_PALETTES[this.palette].colors;
    // 격자 진행률
    let touched = 0;
    const gx0 = Math.max(0, Math.floor(((x - SCRAPE_R) - c.x) / c.w * GW));
    const gx1 = Math.min(GW - 1, Math.ceil(((x + SCRAPE_R) - c.x) / c.w * GW));
    const gy0 = Math.max(0, Math.floor(((y - SCRAPE_R) - c.y) / c.h * GH));
    const gy1 = Math.min(GH - 1, Math.ceil(((y + SCRAPE_R) - c.y) / c.h * GH));
    for (let gy = gy0; gy <= gy1; gy++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        const px = c.x + (gx + 0.5) / GW * c.w;
        const py = c.y + (gy + 0.5) / GH * c.h;
        const d = Math.hypot(px - x, py - y);
        if (d > SCRAPE_R) continue;
        const i = gy * GW + gx;
        if (this.cells[i] <= 0) continue;
        const cut = clamp((1 - d / SCRAPE_R) * 0.85 * power, 0.05, 1);
        this.cells[i] = Math.max(0, this.cells[i] - cut);
        touched += cut;
      }
    }
    if (touched > 0) {
      let sum = 0;
      for (let i = 0; i < this.cells.length; i++) sum += this.cells[i];
      this.remain = sum / this.cells.length;
      this.dryness = clamp(1 - this.remain, 0, 1);
    }
    // 레이어에서 크림을 밀어내고, 마른 자리를 서리로 남긴다
    const ctx = this.layer.ctx;
    const dpr = this.layer.scale || 1;
    const r = SCRAPE_R * (0.78 + power * 0.12);
    if (!this.brush) this.brush = makeBrush(64);
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.drawImage(this.brush, x - r, y - r * 0.72, r * 2, r * 1.44);
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 3; i++) {
      const a = Math.random() * TAU;
      const rr = Math.random() * r * 0.85;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.7, Math.random() * 1.4 + 0.5, 0, TAU);
      ctx.fillStyle = `rgba(255,255,255,${0.16 + Math.random() * 0.22})`;
      ctx.fill();
    }
    ctx.restore();
    // 소리 · 의성어 · 진동 (너무 자주 울리지 않게 간격)
    const now = performance.now();
    if (now - this.lastScrape > 68) {
      this.lastScrape = now;
      this.calls.scrape += 1;
      if (this.audio && this.audio.iceScrape) this.audio.iceScrape(power);
      this.haptic?.('scrape');
    }
    if (now - this.lastWord > 150) {
      this.lastWord = now;
      this.emit('scrape', { x, y, power: clamp(power, 0.4, 1) });
    }
    if (!this.done && this.remain <= DONE_AT) this.finishTray();
    this.emitHud();
    if (this.audio && this.audio.iceScrape) { /* 카운터는 위에서 */ }
    this._lastX = x; this._lastY = y;
  }

  _strokeAngle() {
    return this._ang || 0;
  }

  addRoll(x, y, ang) {
    const side = Math.random() < 0.5 ? 1 : -1;
    const lat = (9 + Math.random() * 15) * side;
    if (this.rolls.length > 64) this.rolls.shift();
    this.rolls.push({
      x: x + Math.cos(ang + Math.PI / 2) * lat + (Math.random() - 0.5) * 10,
      y: y + Math.sin(ang + Math.PI / 2) * lat * 0.6 + (Math.random() - 0.5) * 8,
      a: ang + (Math.random() - 0.5) * 1.4,
      r: 2.6 + Math.random() * 1.7,
      len: 8 + Math.random() * 5,
      t: 0,
    });
    this.rollCount += 1;
    this.trayRolls += 1;
    this.calls.roll += 1;
    if (this.audio && this.audio.iceRoll) this.audio.iceRoll();
    this.emit('roll', { x, y, power: 0.5 });
    this.emitHud();
    return true;
  }

  finishTray() {
    if (this.done) return;
    this.done = true;
    this.doneT = 0;
    this.haptic?.('iceDone');
    const c = this._center();
    this.emit('done', { x: c.x, y: c.y, power: 1 });
    this.emitHud(true);
    if (typeof this.onDone === 'function') {
      try { this.onDone({ rolls: this.trayRolls, total: this.rollCount, completed: this.completed + 1 }); } catch (e) { /* noop */ }
    }
  }

  sound(kind, power) {
    if (!this.audio) return;
    try {
      if (kind === 'newtray' && this.audio.iceNewTray) { this.audio.iceNewTray(); this.calls.newtray += 1; }
    } catch (e) { /* noop */ }
  }

  emit(kind, info = {}) {
    if (typeof this.onAction === 'function') {
      try { this.onAction(kind, info); } catch (e) { /* noop */ }
    }
  }

  emitHud(force = false) {
    if (typeof this.onHud !== 'function') return;
    const pct = Math.round((1 - this.remain) * 100);
    const key = `${pct}|${this.rollCount}|${this.completed}|${this.done}`;
    if (!force && key === this._hudKey) return;
    this._hudKey = key;
    try {
      this.onHud({
        score: this.rollCount, unit: '롤', combo: 0, hearts: null, over: false,
        kind: 'icecream', pct, remain: this.remain, done: this.done, completed: this.completed,
      });
    } catch (e) { /* noop */ }
  }

  /* ── 프레임 ──────────────────────────────────────── */
  update(dt) {
    const d = Math.min(dt, 0.05);
    for (const r of this.rolls) r.t += d;
    if (this.done && this.doneT >= 0) {
      this.doneT += d;
      if (this.doneT * 1000 >= NEW_TRAY_MS) {
        this.doneT = -1;
        this.newTray(false);
      }
    }
  }

  draw(ctx) {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20) || !this.plate) return;
    drawStage(ctx, w, h, { variant: ART.variant });
    const G = this._grads(ctx);
    const p = this.plate;
    // 철판
    ctx.save();
    softShadow(ctx, p.x + p.w / 2, p.y + p.h + 6, p.w * 0.44, 16, 0.16);
    roundRect(ctx, p.x, p.y, p.w, p.h, Math.min(30, p.h * 0.06));
    ctx.fillStyle = G.plate;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    // 서리 낀 테두리
    ctx.save();
    roundRect(ctx, p.x + 4, p.y + 4, p.w - 8, p.h - 8, Math.min(26, p.h * 0.05));
    ctx.clip();
    ctx.strokeStyle = 'rgba(214,234,246,0.6)';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.restore();
    ctx.restore();

    // 크림 (정적 레이어)
    if (this.layer && this.layer.canvas.width) ctx.drawImage(this.layer.canvas, 0, 0, w, h);

    // 말린 롤
    this._drawRolls(ctx);

    // 완료 문구
    if (this.done) {
      const c = this._center();
      const a = clamp(this.doneT < 0 ? 1 : this.doneT * 3, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 20px system-ui, -apple-system, "Noto Sans KR", sans-serif';
      const text = '다 긁었어요!';
      const tw = ctx.measureText(text).width;
      roundRect(ctx, c.x - tw / 2 - 18, c.y - 26, tw + 36, 52, 26);
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.stroke();
      ctx.fillStyle = '#6a5a7e';
      ctx.fillText(text, c.x, c.y + 1);
      ctx.restore();
    }
  }

  _drawRolls(ctx) {
    for (const r of this.rolls) {
      const a = Math.min(1, r.t * 6);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(r.x, r.y);
      ctx.rotate(r.a);
      // 롤 몸통
      const g = ctx.createLinearGradient(0, -r.r, 0, r.r);
      g.addColorStop(0, '#fffdfd');
      g.addColorStop(0.45, '#ffe6ee');
      g.addColorStop(1, '#e9bfd0');
      roundRect(ctx, -r.len / 2, -r.r, r.len, r.r * 2, r.r);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // 말린 단면 (나선)
      ctx.beginPath();
      ctx.arc(-r.len / 2 + r.r * 0.4, 0, r.r * 0.62, 0, TAU);
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-r.len / 2 + r.r * 0.4, 0, r.r * 0.34, 0.4, 4.6);
      ctx.strokeStyle = 'rgba(214,170,190,0.8)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
  }

  _grads(ctx) {
    const key = `${Math.round(this.w)}x${Math.round(this.h)}`;
    if (this._gKey === key && this._g) return this._g;
    const p = this.plate;
    const plate = ctx.createLinearGradient(p.x, p.y, p.x + p.w * 0.4, p.y + p.h);
    plate.addColorStop(0, '#f7fbfe');
    plate.addColorStop(0.35, '#e4eef6');
    plate.addColorStop(0.62, '#d6e4ef');
    plate.addColorStop(1, '#eef6fb');
    this._g = { plate };
    this._gKey = key;
    return this._g;
  }

  debug() {
    const c = this.cream || { x: 0, y: 0, w: 0, h: 0 };
    return {
      type: 'icecream',
      canvas: [Math.round(this.w), Math.round(this.h)],
      plate: this.plate ? {
        x: Math.round(this.plate.x), y: Math.round(this.plate.y),
        w: Math.round(this.plate.w), h: Math.round(this.plate.h),
      } : null,
      cream: { x: Math.round(c.x), y: Math.round(c.y), w: Math.round(c.w), h: Math.round(c.h) },
      palette: ICE_PALETTES[this.palette].id,
      remain: Math.round(this.remain * 1000) / 1000,
      dryness: Math.round(this.dryness * 1000) / 1000,
      rolls: this.rollCount,
      trayRolls: this.trayRolls,
      liveRolls: this.rolls.length,
      completed: this.completed,
      done: this.done,
      doneT: this.doneT < 0 ? -1 : Math.round(this.doneT * 1000),
      dragging: this.dragging,
      calls: { ...this.calls },
      layer: this.layer ? [this.layer.canvas.width, this.layer.canvas.height] : null,
    };
  }
}

function shadeHex(hex, amt) {
  const h = String(hex).replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  const r = clamp(Math.round(((n >> 16) & 255) * (1 + amt)), 0, 255);
  const g = clamp(Math.round(((n >> 8) & 255) * (1 + amt)), 0, 255);
  const b = clamp(Math.round((n & 255) * (1 + amt)), 0, 255);
  return `rgb(${r},${g},${b})`;
}

/* 주걱이 닿는 둥근 브러시 — 매번 그라데이션을 만들지 않고 한 장을 찍어 지운다 */
function makeBrush(size = 64) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const half = size / 2;
  const grd = g.createRadialGradient(half, half, size * 0.06, half, half, half);
  grd.addColorStop(0, 'rgba(0,0,0,1)');
  grd.addColorStop(0.58, 'rgba(0,0,0,0.94)');
  grd.addColorStop(0.86, 'rgba(0,0,0,0.45)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.beginPath();
  g.arc(half, half, half, 0, TAU);
  g.fill();
  return c;
}
