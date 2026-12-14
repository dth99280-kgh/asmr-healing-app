/* asmr.js — v1.7.0 도파민존 ASMR 4종 (마이크 궁기 · 귀 청소 · 스킨케어 · 강아지 케어)
   바탕은 generated 원화(assets/art/dopa/*.webp) 한 장을 무대에 크게 얹고,
   손가락이 지나간 자리에만 연출(보풀·면봉·크림·하트)을 그린다.
   원화가 없으면 같은 팔레트의 절차 그래픽으로 대신한다 — 빈 화면은 나오지 않는다.
   터치 즉시: 자국 + 소리 + 진동 + 의성어. */

import { clamp, rand, rgba, softShadow, mulberry } from '../draw.js';
import { sprite } from './art.js';

const TAU = Math.PI * 2;

export const ASMR_KINDS = {
  mic: {
    name: '마이크 궁기', tag: '마이크 보풀을 손끝으로 긁어요',
    hint: '보풀 위를 문질러 보세요', word: '드르륵',
    bg: ['#ffeef4', '#ffdfe9', '#f4e7ff'], accent: '#ff9fbf',
  },
  ear: {
    name: '귀 청소', tag: '면봉으로 보들보들 닦아요',
    hint: '면봉을 끌어 귀를 닦아 보세요', word: '보들',
    bg: ['#fff0ee', '#ffe3e4', '#f7ecff'], accent: '#ff9db0',
  },
  skin: {
    name: '스킨케어', tag: '크림을 발라 문질러요',
    hint: '얼굴에 크림을 문질러 보세요', word: '주르륵',
    bg: ['#fff3ec', '#ffe6e0', '#f0f0ff'], accent: '#ffb08c',
  },
  dog: {
    name: '강아지 케어', tag: '복슬복슬 쓰다듬어요',
    hint: '강아지를 쓰다듬어 주세요', word: '복슬',
    bg: ['#fff8ec', '#ffeccd', '#eef4ff'], accent: '#ffc07a',
  },
};

export class AsmrToy {
  constructor({ kind = 'mic', audio = null, haptic = null, onAction = null, onHud = null } = {}) {
    this.type = kind;
    this.kind = kind;
    this.meta = ASMR_KINDS[kind] || ASMR_KINDS.mic;
    this.name = this.meta.name;
    this.audio = audio;
    this.haptic = haptic;
    this.onAction = onAction;
    this.onHud = onHud;
    this.w = 0;
    this.h = 0;
    this.active = new Map();
    this.reset();
  }

  reset() {
    this.active.clear();
    this.t = 0;
    this.count = 0;
    this.rounds = 0;
    this.progress = 0;
    this.wet = 0;
    this.happy = 0;
    this.lean = { x: 0, y: 0 };
    this.trail = [];
    this.parts = [];
    this.lastPt = null;
    this.lastSound = 0;
    this.doneFlash = 0;
    this.specks = [];
    this.blobs = [];
    this._seed();
    this._hud();
  }

  _hud() {
    if (typeof this.onHud === 'function') {
      this.onHud({ kind: 'asmr', score: this.count, unit: '번', meta: this.meta.hint, plain: true });
    }
  }

  _seed() {
    const { w, h } = this;
    const rnd = mulberry(this.kind === 'ear' ? 13 : this.kind === 'skin' ? 29 : this.kind === 'dog' ? 47 : 61);
    this.specks = [];
    this.blobs = [];
    if (!(w > 20)) return;
    if (this.kind === 'ear') {
      for (let i = 0; i < 10; i++) {
        const a = rnd() * TAU, rr = Math.pow(rnd(), 0.6);
        this.specks.push({
          x: w * 0.5 + Math.cos(a) * rr * w * 0.14,
          y: h * 0.5 + Math.sin(a) * rr * h * 0.10,
          r: Math.max(2.6, Math.min(w, h) * (0.010 + rnd() * 0.012)),
          gone: false, ph: rnd() * TAU,
        });
      }
    }
    if (this.kind === 'skin') {
      for (let i = 0; i < 9; i++) {
        const a = rnd() * TAU, rr = Math.pow(rnd(), 0.5);
        this.specks.push({
          x: w * 0.5 + Math.cos(a) * rr * w * 0.30,
          y: h * 0.52 + Math.sin(a) * rr * h * 0.22,
          r: Math.max(1.4, Math.min(w, h) * (0.004 + rnd() * 0.006)),
          gone: false, ph: rnd() * TAU,
        });
      }
    }
  }

  resize(w, h) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this._seed();
    this._hud();
  }

  /* 무대에 얹는 원화 상자 — 원화가 없으면 null */
  _artBox() {
    const { w, h } = this;
    const img = sprite('dopa', this.kind);
    if (!img) return null;
    const cover = this.kind === 'ear' || this.kind === 'skin' || this.kind === 'dog';
    if (cover) {
      // 얼굴·귀·강아지는 무대를 가득 채운다 (레퍼런스처럼 화면 전체가 클로즈업)
      const s = Math.max(w / img.width, h / img.height);
      return { img, x: (w - img.width * s) / 2, y: (h - img.height * s) / 2, w: img.width * s, h: img.height * s, cover: true };
    }
    const s = Math.min((w * 0.94) / img.width, (h * 0.80) / img.height);
    return { img, x: (w - img.width * s) / 2, y: (h - img.height * s) / 2 + h * 0.01, w: img.width * s, h: img.height * s, cover: false };
  }

  get box() { return this._artBox(); }

  /* ── 입력 ─────────────────────────────────────────── */
  pointerDown(id, x, y) {
    this.active.set(id, { x, y, px: x, py: y });
    this._touch(x, y, 1, true);
    return true;
  }

  pointerMove(id, x, y) {
    const p = this.active.get(id);
    if (!p) return false;
    const d = Math.hypot(x - p.px, y - p.py);
    p.px = x; p.py = y;
    if (d < 1.2) return false;
    this._touch(x, y, clamp(d / 22, 0.25, 1.5), false);
    return true;
  }

  pointerUp(id) {
    if (this.active.delete(id)) {
      if (this.haptic) this.haptic('soft');
      if (this.audio) {
        if (this.kind === 'mic') this.audio.micScratch(0.4);
        else if (this.kind === 'ear') this.audio.earRub(0.4);
        else if (this.kind === 'skin') this.audio.skinRub(0.4);
        else this.audio.dogPet(0.4);
      }
      return true;
    }
    return false;
  }

  _touch(x, y, power, first) {
    this.count += 1;
    const now = this.t;
    this.lastPt = { x, y };
    this.lean.x = clamp((x - this.w * 0.5) / (this.w * 0.5), -1, 1) * 4;
    this.lean.y = clamp((y - this.h * 0.5) / (this.h * 0.5), -1, 1) * 3;
    this.trail.push({ x, y, life: 0, max: this.kind === 'mic' ? 1.8 : this.kind === 'dog' ? 1.1 : 0.9, power });
    if (this.trail.length > 40) this.trail.shift();

    // 소리 — 빠른 문지름은 자주, 느린 문지름은 성기게
    const gap = 0.055 + (1 - Math.min(1, power)) * 0.13;
    if (now - this.lastSound > gap) {
      this.lastSound = now;
      if (this.audio) {
        if (this.kind === 'mic') this.audio.micScratch(power);
        else if (this.kind === 'ear') this.audio.earRub(power);
        else if (this.kind === 'skin') this.audio.skinRub(power);
        else this.audio.dogPet(power);
      }
      if (this.haptic) this.haptic(this.kind === 'dog' ? 'drag' : 'rub');
    }

    if (this.kind === 'ear') this._clean(x, y, power);
    else if (this.kind === 'skin') this._applyCream(x, y, power);
    else if (this.kind === 'dog') this._pet(x, y, power);
    else this._fluff(x, y, power);

    if (this.onAction) this.onAction(first ? 'press' : 'rub', { x, y, power });
    this._hud();
  }

  _fluff(x, y, power) {
    for (let i = 0; i < 2; i++) {
      if (this.parts.length > 70) break;
      this.parts.push({
        kind: 'fluff', x, y,
        vx: rand(-40, 40), vy: rand(-46, -6),
        r: rand(1.6, 4.2), life: 0, max: rand(0.5, 1.1),
      });
    }
  }

  _clean(x, y, power) {
    let hit = 0;
    for (const s of this.specks) {
      if (s.gone) continue;
      if (Math.hypot(s.x - x, s.y - y) < s.r + Math.min(this.w, this.h) * 0.05) {
        s.gone = true;
        hit += 1;
        for (let i = 0; i < 4; i++) {
          this.parts.push({ kind: 'dust', x: s.x, y: s.y, vx: rand(-30, 30), vy: rand(-34, -6), r: rand(1, 2.6), life: 0, max: rand(0.35, 0.7) });
        }
      }
    }
    const gone = this.specks.filter((s) => s.gone).length;
    this.progress = this.specks.length ? gone / this.specks.length : 0;
    if (hit && this.audio) this.audio.earPop(1);
    if (gone === this.specks.length && this.specks.length && !this.doneFlash) {
      this.doneFlash = 1.4;
      this.rounds += 1;
      if (this.audio) this.audio.asmrDone();
      if (this.haptic) this.haptic('reward');
      if (this.onAction) this.onAction('done', { x, y, power: 1 });
    }
  }

  _applyCream(x, y, power) {
    if (this.blobs.length < 90) {
      this.blobs.push({ x, y, r: rand(this.w * 0.05, this.w * 0.10), life: 0, max: 6, a: 0.5 });
    }
    this.wet = Math.min(1, this.wet + 0.018 * power);
    for (const s of this.specks) {
      if (s.gone) continue;
      if (Math.hypot(s.x - x, s.y - y) < Math.min(this.w, this.h) * 0.045) s.gone = true;
    }
    if (this.wet >= 1 && !this.doneFlash) {
      this.doneFlash = 1.6;
      this.rounds += 1;
      if (this.audio) this.audio.asmrDone();
      if (this.haptic) this.haptic('reward');
      if (this.onAction) this.onAction('done', { x, y, power: 1 });
    }
  }

  _pet(x, y, power) {
    this.happy = Math.min(1, this.happy + 0.02 * power);
    if (this.parts.length < 70) {
      this.parts.push({
        kind: 'heart', x: x + rand(-this.w * 0.05, this.w * 0.05), y: y + rand(-6, 6),
        vx: rand(-14, 14), vy: rand(-46, -24), r: rand(4, 8), life: 0, max: rand(0.9, 1.5),
      });
    }
    if (this.happy >= 1 && !this.doneFlash) {
      this.doneFlash = 1.6;
      this.rounds += 1;
      for (let i = 0; i < 14; i++) {
        this.parts.push({
          kind: 'heart', x: this.w * 0.5 + rand(-this.w * 0.18, this.w * 0.18), y: this.h * 0.45 + rand(-20, 20),
          vx: rand(-70, 70), vy: rand(-120, -50), r: rand(5, 10), life: 0, max: rand(1.1, 1.8),
        });
      }
      if (this.audio) this.audio.dogHappy();
      if (this.haptic) this.haptic('success');
      if (this.onAction) this.onAction('done', { x, y, power: 1 });
    }
  }

  update(dt) {
    const d = Math.min(0.05, Math.max(0, dt));
    this.t += d;
    if (this.doneFlash > 0) {
      this.doneFlash -= d;
      if (this.doneFlash <= 0) {
        this.doneFlash = 0;
        if (this.kind === 'ear' || this.kind === 'skin') {
          this.specks.forEach((s) => { s.gone = false; });
          this.blobs.length = 0;
          this.wet = 0;
          this.progress = 0;
        } else if (this.kind === 'dog') {
          this.happy = 0;
        }
      }
    }
    for (let i = this.trail.length - 1; i >= 0; i--) {
      const p = this.trail[i];
      p.life += d;
      if (p.life > p.max) this.trail.splice(i, 1);
    }
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life += d;
      p.vy += (p.kind === 'heart' ? -8 : 26) * d;
      p.x += p.vx * d;
      p.y += p.vy * d;
      if (p.life > p.max) this.parts.splice(i, 1);
    }
    for (let i = this.blobs.length - 1; i >= 0; i--) {
      const b = this.blobs[i];
      b.life += d;
      if (b.life > b.max) this.blobs.splice(i, 1);
    }
    if (this.kind === 'dog') this.happy = Math.max(0, this.happy - d * 0.02);
    if (this.kind === 'skin') this.wet = Math.max(0, this.wet - d * 0.012);
    if (this.kind === 'mic') this.progress = Math.min(1, (this.count % 40) / 40);
  }

  /* ── 그리기 ───────────────────────────────────────── */
  draw(ctx) {
    const { w, h } = this;
    if (!(w > 4) || !(h > 4)) return;
    this._bg(ctx, w, h);
    const box = this._artBox();
    if (box) this._drawArt(ctx, box);
    else this._drawFallback(ctx, w, h);
    if (this.kind === 'skin') this._drawCream(ctx);
    if (this.kind === 'ear') this._drawSpecks(ctx);
    if (this.kind === 'skin') this._drawFlakes(ctx);
    this._drawTrail(ctx);
    this._drawParts(ctx);
    if (this.kind === 'ear') this._drawSwab(ctx);
    this._drawMeters(ctx, w, h);
    if (this.doneFlash > 0 && this.kind !== 'dog') this._drawDone(ctx, w, h);
  }

  _bg(ctx, w, h) {
    const g = ctx.createLinearGradient(0, 0, w * 0.4, h);
    const c = this.meta.bg;
    g.addColorStop(0, c[0]);
    g.addColorStop(0.55, c[1]);
    g.addColorStop(1, c[2]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    const glow = ctx.createRadialGradient(w * 0.5, h * 0.38, 0, w * 0.5, h * 0.38, Math.max(w, h) * 0.6);
    glow.addColorStop(0, 'rgba(255,255,255,.55)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
  }

  _drawArt(ctx, box) {
    const lean = this.active.size ? this.lean : { x: 0, y: 0 };
    ctx.save();
    if (box.cover) {
      ctx.beginPath();
      ctx.rect(0, 0, this.w, this.h);
      ctx.clip();
      ctx.drawImage(box.img, box.x + lean.x, box.y + lean.y, box.w, box.h);
    } else {
      softShadow(ctx, box.x + box.w / 2, box.y + box.h * 0.94, box.w * 0.34, box.h * 0.05, 0.22);
      ctx.drawImage(box.img, box.x + lean.x, box.y + lean.y, box.w, box.h);
    }
    ctx.restore();
  }

  /* 원화를 못 받았을 때 — 같은 팔레트의 간단한 그림 */
  _drawFallback(ctx, w, h) {
    const cx = w * 0.5, cy = h * 0.5;
    const R = Math.min(w, h) * 0.30;
    softShadow(ctx, cx, cy + R * 0.9, R * 0.9, R * 0.18, 0.22);
    if (this.kind === 'mic') {
      ctx.fillStyle = '#c9b6d6';
      ctx.fillRect(cx - w * 0.012, cy, w * 0.024, h * 0.24);
      ctx.fillStyle = '#b7a3c9';
      ctx.beginPath();
      ctx.ellipse(cx, cy + h * 0.24, w * 0.13, h * 0.02, 0, 0, TAU);
      ctx.fill();
      const g = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.4, R * 0.1, cx, cy, R);
      g.addColorStop(0, '#fff4fa');
      g.addColorStop(0.6, '#ffc2d8');
      g.addColorStop(1, '#f593b8');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.7)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * TAU;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * R * 0.9, cy + Math.sin(a) * R * 0.9);
        ctx.lineTo(cx + Math.cos(a) * R * 1.06, cy + Math.sin(a) * R * 1.06);
        ctx.stroke();
      }
    } else if (this.kind === 'ear') {
      ctx.fillStyle = '#f7cdc9';
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.2, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#f0b6b8';
      ctx.beginPath();
      ctx.ellipse(cx, cy, R * 0.62, R * 0.86, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#e2a0a8';
      ctx.beginPath();
      ctx.ellipse(cx, cy + R * 0.1, R * 0.32, R * 0.5, 0, 0, TAU);
      ctx.fill();
    } else if (this.kind === 'skin') {
      ctx.fillStyle = '#ffe0d2';
      ctx.beginPath();
      ctx.ellipse(cx, cy, R * 0.95, R * 1.15, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,180,168,.75)';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(cx + s * R * 0.5, cy + R * 0.12, R * 0.20, R * 0.12, 0, 0, TAU);
        ctx.fill();
      }
      ctx.strokeStyle = '#b98d8d';
      ctx.lineWidth = Math.max(1.4, R * 0.05);
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(cx + s * R * 0.34, cy - R * 0.18, R * 0.14, 0.2, Math.PI - 0.2);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = '#ffd39a';
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, TAU);
      ctx.fill();
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(cx + s * R * 0.72, cy - R * 0.72, R * 0.34, R * 0.5, s * 0.5, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = '#4a3a3a';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(cx + s * R * 0.32, cy - R * 0.1, R * 0.10, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = '#6b4a4a';
      ctx.beginPath();
      ctx.ellipse(cx, cy + R * 0.26, R * 0.12, R * 0.09, 0, 0, TAU);
      ctx.fill();
    }
  }

  _drawSpecks(ctx) {
    for (const s of this.specks) {
      if (s.gone) continue;
      const a = 0.55 + 0.2 * Math.sin(this.t * 2 + s.ph);
      ctx.fillStyle = `rgba(214,168,110,${a.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,232,190,.55)';
      ctx.beginPath();
      ctx.arc(s.x - s.r * 0.3, s.y - s.r * 0.3, s.r * 0.4, 0, TAU);
      ctx.fill();
    }
  }

  _drawFlakes(ctx) {
    for (const s of this.specks) {
      if (s.gone) continue;
      ctx.fillStyle = 'rgba(255,255,255,.72)';
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, s.r * 1.6, s.r, s.ph, 0, TAU);
      ctx.fill();
    }
  }

  _drawCream(ctx) {
    ctx.save();
    for (const b of this.blobs) {
      const k = b.life / b.max;
      const a = (1 - k) * 0.5;
      const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
      g.addColorStop(0, `rgba(255,255,255,${(a * 1.1).toFixed(3)})`);
      g.addColorStop(0.6, `rgba(255,246,238,${(a * 0.7).toFixed(3)})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, TAU);
      ctx.fill();
      ctx.fillStyle = `rgba(255,255,255,${(a * 0.85).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(b.x - b.r * 0.25, b.y - b.r * 0.28, b.r * 0.28, b.r * 0.14, -0.5, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawTrail(ctx) {
    if (!this.trail.length) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 1; i < this.trail.length; i++) {
      const a = this.trail[i - 1], b = this.trail[i];
      const k = b.life / b.max;
      const alpha = (1 - k) * (this.kind === 'mic' ? 0.62 : 0.38) * Math.min(1, b.power);
      ctx.strokeStyle = this.kind === 'dog'
        ? `rgba(255,226,180,${alpha.toFixed(3)})`
        : this.kind === 'mic'
          ? `rgba(255,246,250,${alpha.toFixed(3)})`
          : `rgba(255,255,255,${alpha.toFixed(3)})`;
      ctx.lineWidth = Math.max(2, Math.min(this.w, this.h) * 0.035 * (1 - k * 0.5));
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  _heart(ctx, x, y, r, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#ff9dbb';
    ctx.beginPath();
    ctx.moveTo(0, r * 0.75);
    ctx.bezierCurveTo(-r * 1.1, r * 0.05, -r * 0.55, -r * 0.95, 0, -r * 0.34);
    ctx.bezierCurveTo(r * 0.55, -r * 0.95, r * 1.1, r * 0.05, 0, r * 0.75);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.6)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.32, -r * 0.32, r * 0.18, r * 0.12, -0.6, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  _drawParts(ctx) {
    for (const p of this.parts) {
      const k = p.life / p.max;
      if (p.kind === 'heart') this._heart(ctx, p.x, p.y, p.r, (1 - k) * 0.9);
      else if (p.kind === 'fluff') {
        ctx.fillStyle = `rgba(255,255,255,${((1 - k) * 0.85).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (1 - k * 0.5), 0, TAU);
        ctx.fill();
      } else {
        ctx.fillStyle = `rgba(222,196,160,${((1 - k) * 0.75).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (1 - k * 0.4), 0, TAU);
        ctx.fill();
      }
    }
  }

  _drawSwab(ctx) {
    const p = this.lastPt;
    if (!p) return;
    const s = Math.min(this.w, this.h);
    const ang = -0.55;
    const len = s * 0.42;
    const tipX = p.x, tipY = p.y;
    const bx = tipX + Math.cos(ang) * len;
    const by = tipY + Math.sin(ang) * len;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,.95)';
    ctx.lineWidth = Math.max(3, s * 0.016);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(214,196,226,.9)';
    ctx.lineWidth = Math.max(2, s * 0.010);
    ctx.beginPath();
    ctx.moveTo(tipX + (bx - tipX) * 0.25, tipY + (by - tipY) * 0.25);
    ctx.lineTo(bx, by);
    ctx.stroke();
    const rg = ctx.createRadialGradient(tipX - s * 0.006, tipY - s * 0.008, 0, tipX, tipY, s * 0.030);
    rg.addColorStop(0, '#ffffff');
    rg.addColorStop(0.7, '#fdf3ee');
    rg.addColorStop(1, '#e9d9e4');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.ellipse(tipX, tipY, s * 0.030, s * 0.024, ang, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  _drawMeters(ctx, w, h) {
    const pad = Math.min(w, h) * 0.055;
    const barW = w * 0.5, barH = Math.max(5, h * 0.010);
    const x = (w - barW) / 2;
    const y = h - pad - barH;
    let v = -1, label = '', color = this.meta.accent;
    if (this.kind === 'ear') { v = this.progress; label = this.progress >= 0.999 ? '다 닦았어요' : '닦은 만큼'; }
    else if (this.kind === 'skin') { v = this.wet; label = this.wet >= 0.999 ? '촉촉해요' : '촉촉함'; color = '#ff9f74'; }
    else if (this.kind === 'dog') { v = this.happy; label = this.happy >= 0.999 ? '좋아해요' : '기분'; color = '#f7a96b'; }
    else { v = (this.count % 40) / 40; label = `긁은 횟수 ${this.count}번`; }
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#4b4258';
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, y, barW, barH, barH / 2) : ctx.rect(x, y, barW, barH);
    ctx.fill();
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, y, Math.max(barH, barW * clamp(v, 0, 1)), barH, barH / 2) : ctx.rect(x, y, Math.max(barH, barW * clamp(v, 0, 1)), barH);
    ctx.fill();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = 'rgba(90,74,104,.92)';
    ctx.font = `700 ${Math.round(Math.max(9, h * 0.016))}px -apple-system, "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(label, w / 2, y - Math.max(3, h * 0.006));
    ctx.restore();
  }

  _drawDone(ctx, w, h) {
    const k = 1 - this.doneFlash / 1.6;
    const a = Math.min(1, this.doneFlash * 2);
    ctx.save();
    ctx.globalAlpha = a * 0.9;
    const g = ctx.createRadialGradient(w / 2, h * 0.44, 0, w / 2, h * 0.44, Math.max(w, h) * 0.45);
    g.addColorStop(0, 'rgba(255,246,214,.55)');
    g.addColorStop(1, 'rgba(255,246,214,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = a;
    ctx.fillStyle = '#7a5470';
    ctx.font = `900 ${Math.round(Math.max(16, h * 0.030))}px -apple-system, "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.kind === 'ear' ? '아주 깨끗해요!' : '촉촉해졌어요!', w / 2, h * 0.44);
    const n = 14;
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * TAU + k * 2;
      const rr = Math.max(w, h) * (0.12 + 0.28 * k);
      const px = w / 2 + Math.cos(ang) * rr;
      const py = h * 0.44 + Math.sin(ang) * rr * 0.7;
      ctx.globalAlpha = a * (1 - k) * 0.9;
      this._heart(ctx, px, py, Math.max(3, w * 0.022), a * (1 - k));
    }
    ctx.restore();
  }

  debug() {
    return {
      type: this.type, kind: this.kind, count: this.count, rounds: this.rounds,
      progress: Math.round(this.progress * 100) / 100, wet: Math.round(this.wet * 100) / 100,
      happy: Math.round(this.happy * 100) / 100, specksLeft: this.specks.filter((s) => !s.gone).length,
      parts: this.parts.length, trail: this.trail.length, active: this.active.size,
      art: !!(sprite('dopa', this.kind)), canvas: [Math.round(this.w), Math.round(this.h)],
    };
  }
}
