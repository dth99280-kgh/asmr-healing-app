/* waterkeys.js — v1.8.1 새 장난감 「물방울 키보드」
   반투명 얼음 같은 키를 누르면 키가 물빛으로 번지고, 그 위에서 물방울이 맺혀 톡 떨어진다.
   · 키마다 다른 음(펜타토닉 12음) — 떨어질 때 물소리.
   · 떨어진 자리마다 동그란 물결이 퍼지고, 아래 물웅덩이에 잔물결이 남는다.
   · 미끄러지면 옆 키로 옮겨 가며 연주하듯 이어진다. */

import { clamp, rand } from '../draw.js';
import { KeyBoard, keyBody, NOTES } from './keys.js';

const TAU = Math.PI * 2;
const NOTE_NAMES = ['도', '레', '미', '솔', '라', '높은 도', '높은 레', '높은 미', '높은 솔', '높은 라', '더 높은 도', '더 높은 레'];

export class WaterKeys extends KeyBoard {
  constructor(opts = {}) {
    super(opts);
    this.type = 'waterkeys';
    this.name = '물방울 키보드';
    this.cols = 4;
    this.rows = 3;
    this.bgTop = '#eef7ff';
    this.bgMid = '#f4fbff';
    this.bgBot = '#e7f4ff';
    this.reset();
  }

  _hudText() {
    const n = this.lastNote != null ? NOTE_NAMES[this.lastNote] : '도';
    return `${this.hits}번 눌렀어요 · 마지막 소리 ${n}`;
  }

  reset() {
    super.reset();
    this.lastNote = 0;
    this.drops = [];
    this.ripples = [];
    this.poolY = 0;
    this._pool();
  }

  /** 키판은 위쪽에 크게, 아래에는 얕은 물웅덩이 */
  _layout() {
    super._layout();
    const b = this.board;
    const g = this.grid;
    if (!b || !g) return;
    const gap = g.gap;
    const kh = Math.min((b.h * 0.70 - gap * (this.rows - 1)) / this.rows, g.kw * 1.86);
    const gridH = kh * this.rows + gap * (this.rows - 1);
    const top = b.y + Math.max(8, (b.h * 0.78 - gridH) * 0.34);
    for (const k of this.keys) {
      k.h = kh;
      k.y = top + k.r * (kh + gap);
    }
    g.y = top;
    g.h = gridH;
    g.kh = kh;
    this.poolY = Math.min(b.y + b.h - 60, top + gridH + Math.max(22, b.h * 0.045));
    this.poolH = Math.max(56, Math.min(96, b.y + b.h - this.poolY - 6));
  }

  _pool() { /* 물결은 그릴 때 계산한다 */ }

  resize(w, h) {
    super.resize(w, h);
  }

  _paintBoard(g) {
    const b = this.board;
    // 키판 받침 — 옅은 물빛 유리
    g.save();
    g.fillStyle = 'rgba(255,255,255,.55)';
    g.beginPath();
    const r = Math.min(26, b.w * 0.06);
    g.moveTo(b.x + r, b.y);
    g.arcTo(b.x + b.w, b.y, b.x + b.w, b.y + b.h, r);
    g.arcTo(b.x + b.w, b.y + b.h, b.x, b.y + b.h, r);
    g.arcTo(b.x, b.y + b.h, b.x, b.y, r);
    g.arcTo(b.x, b.y, b.x + b.w, b.y, r);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.9)';
    g.lineWidth = 1.5;
    g.stroke();
    g.restore();
  }

  _onPress(k) {
    this.lastNote = k.i % NOTES.length;
    const note = k.note;
    const idx = k.i % NOTES.length;
    if (this.audio) this.audio.waterDrop(1 + idx * 0.09);
    if (this.haptic) this.haptic('tap');
    // 물방울 — 키 위에서 맺혀 아래로
    const cx = k.x + k.w / 2;
    const cy = k.y + k.h * 0.42;
    this.drops.push({
      x: cx, y: cy, r: Math.min(6.5, k.w * 0.13), vy: 0, g: 2100,
      life: 0, max: 2.2, started: false, delay: 0.06, note: note,
      tx: cx + rand(-3, 3), ty: this.poolY,
    });
    // 키에서 반짝 — 물빛 알갱이
    for (let i = 0; i < 6; i++) {
      const a = rand(-Math.PI, 0);
      this.fx.push({
        x: cx, y: k.y + k.h * 0.3, vx: Math.cos(a) * rand(20, 70), vy: Math.sin(a) * rand(30, 90),
        g: 520, life: 0, max: rand(0.35, 0.8), r: rand(1.2, 2.6), c: '#bfe6ff',
      });
    }
    this._hits(0.7);
  }

  _updateExtra(d) {
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const p = this.drops[i];
      p.life += d;
      if (p.life < p.delay) continue;
      p.started = true;
      p.vy += p.g * d;
      p.y += p.vy * d;
      // 떨어질수록 살짝 늘어난다
      if (p.y >= this.poolY) {
        this._splash(p);
        this.drops.splice(i, 1);
      } else if (p.life > p.max) {
        this.drops.splice(i, 1);
      }
    }
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.life += d;
      r.r += r.grow * d;
      if (r.life > r.max) this.ripples.splice(i, 1);
    }
  }

  _splash(p) {
    this.ripples.push({ x: p.tx, y: this.poolY, r: 2, grow: rand(48, 78), life: 0, max: rand(0.7, 1.2) });
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + rand(-0.9, 0.9);
      this.fx.push({
        x: p.tx, y: this.poolY, vx: Math.cos(a) * rand(20, 60), vy: Math.sin(a) * rand(50, 120),
        g: 900, life: 0, max: rand(0.3, 0.6), r: rand(1, 2.4), c: '#d6efff',
      });
    }
    if (this.audio) this.audio.pondPlop(0.30);
  }

  _drawKey(ctx, k) {
    const press = k.press;
    const glow = k.glow;
    const top = keyBody(ctx, k, press, {
      side: 'rgba(128,186,230,.95)',
      top: '#f7fdff', mid: '#d9f1ff', bottom: '#a9d9fb',
      edge: 'rgba(255,255,255,.98)', sheen: 'rgba(255,255,255,.5)',
    });
    const r = Math.min(k.w, k.h) * 0.22;
    ctx.save();
    // 물이 고인 키 — 아래쪽에 옅은 물빛
    ctx.beginPath();
    const rr = r;
    ctx.moveTo(k.x + rr, top);
    ctx.arcTo(k.x + k.w, top, k.x + k.w, top + k.h, rr);
    ctx.arcTo(k.x + k.w, top + k.h, k.x, top + k.h, rr);
    ctx.arcTo(k.x, top + k.h, k.x, top, rr);
    ctx.arcTo(k.x, top, k.x + k.w, top, rr);
    ctx.closePath();
    ctx.clip();
    const fill = ctx.createLinearGradient(0, top + k.h * 0.42, 0, top + k.h);
    fill.addColorStop(0, 'rgba(176,222,255,0)');
    fill.addColorStop(1, 'rgba(126,196,252,.72)');
    ctx.fillStyle = fill;
    ctx.fillRect(k.x, top + k.h * 0.4, k.w, k.h * 0.6);
    // 물결 한 줄
    ctx.strokeStyle = 'rgba(255,255,255,.7)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i <= 14; i++) {
      const x = k.x + (k.w * i) / 14;
      const y = top + k.h * 0.60 + Math.sin(i * 0.9 + this.t * 2.1 + k.i) * 1.9;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    if (glow > 0) {
      ctx.fillStyle = `rgba(126,200,255,${(glow * 0.35).toFixed(2)})`;
      ctx.fillRect(k.x, top, k.w, k.h);
    }
    ctx.restore();
    // 누르면 퍼지는 물결 링
    if (press > 0.02) {
      ctx.save();
      ctx.strokeStyle = `rgba(140,206,255,${(press * 0.75).toFixed(2)})`;
      ctx.lineWidth = Math.max(1.4, k.w * 0.026);
      ctx.beginPath();
      ctx.ellipse(k.x + k.w / 2, top + k.h * 0.55, k.w * (0.20 + (1 - press) * 0.34),
        k.h * (0.13 + (1 - press) * 0.22), 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    // 음 이름 — 아주 작은 점으로 자리만 표시
    ctx.save();
    ctx.fillStyle = 'rgba(96,146,188,.42)';
    for (let i = 0; i <= (k.i % 5); i++) {
      ctx.beginPath();
      ctx.arc(k.x + k.w / 2 - ((k.i % 5) * 3) + i * 6, top + k.h * 0.86, 1.5, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawFront(ctx) {
    const b = this.board;
    // 물웅덩이
    ctx.save();
    const py = this.poolY;
    const ph = this.poolH || 70;
    const grad = ctx.createLinearGradient(0, py - 8, 0, py + ph);
    grad.addColorStop(0, 'rgba(214,240,255,.78)');
    grad.addColorStop(1, 'rgba(160,210,248,.9)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(b.x + 6, py);
    for (let i = 0; i <= 24; i++) {
      const x = b.x + 6 + ((b.w - 12) * i) / 24;
      const y = py + Math.sin(i * 0.62 + this.t * 1.7) * 1.8;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(b.x + b.w - 6, py + ph - 10);
    ctx.quadraticCurveTo(b.x + b.w - 6, py + ph, b.x + b.w - 16, py + ph);
    ctx.lineTo(b.x + 16, py + ph);
    ctx.quadraticCurveTo(b.x + 6, py + ph, b.x + 6, py + ph - 10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.85)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const x = b.x + 6 + ((b.w - 12) * i) / 24;
      const y = py + Math.sin(i * 0.62 + this.t * 1.7) * 1.8;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // 잔물결
    for (const r of this.ripples) {
      const k = r.life / r.max;
      ctx.strokeStyle = `rgba(255,255,255,${(0.85 * (1 - k)).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, r.r, r.r * 0.28, 0, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = `rgba(150,206,246,${(0.5 * (1 - k)).toFixed(2)})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, r.r * 1.5, r.r * 0.42, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
    // 떨어지는 물방울
    for (const p of this.drops) {
      if (p.life < p.delay) {
        // 맺히는 중 — 작은 방울이 커진다
        const k = clamp(p.life / p.delay, 0, 1);
        ctx.save();
        ctx.fillStyle = `rgba(206,238,255,${(0.55 + k * 0.4).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (0.5 + k * 0.5), 0, TAU);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.9)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
        continue;
      }
      const stretch = clamp(p.vy / 1600, 0, 0.9);
      ctx.save();
      const g = ctx.createRadialGradient(p.x - p.r * 0.3, p.y - p.r * 0.4, 0, p.x, p.y, p.r * (1 + stretch));
      g.addColorStop(0, 'rgba(255,255,255,.98)');
      g.addColorStop(0.55, 'rgba(206,238,255,.9)');
      g.addColorStop(1, 'rgba(150,206,246,.55)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.r * (0.85 - stretch * 0.15), p.r * (1 + stretch * 1.1), 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    // 반짝 알갱이
    for (const p of this.fx) {
      const k = p.life / p.max;
      ctx.globalAlpha = Math.max(0, 1 - k);
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (1 - k * 0.4), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  debug() {
    return {
      ...super.debug(), drops: this.drops.length, ripples: this.ripples.length,
      lastNote: this.lastNote, noteName: NOTE_NAMES[this.lastNote || 0],
    };
  }
}
