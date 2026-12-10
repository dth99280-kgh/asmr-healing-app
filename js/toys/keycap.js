/* keycap.js — 키캡: 2.5D 아티산 키캡 패드 + 스위치별 타건음 */

import { roundRect, softShadow, rgba, shade, clamp } from '../draw.js';

export const SWITCHES = [
  { id: 'blue', name: '청축', desc: '찰칵', color: '#8fc7ff' },
  { id: 'red', name: '적축', desc: '서걱', color: '#ff9f9f' },
  { id: 'brown', name: '갈축', desc: '도각', color: '#d8b184' },
  { id: 'topre', name: '무접점', desc: '보글', color: '#c4b3f5' },
];

const KEY_COLORS = [
  { base: '#ffd3e0', light: '#fff0f6', dark: '#e6a2b9', ink: '#b3557a' },
  { base: '#d9d0ff', light: '#f5f1ff', dark: '#b3a3ea', ink: '#6a55a8' },
  { base: '#c9efe3', light: '#edfdf8', dark: '#96cdbc', ink: '#3e7a68' },
  { base: '#ffe7bd', light: '#fff9ec', dark: '#e8c98f', ink: '#9a7530' },
  { base: '#d1e8ff', light: '#f0f8ff', dark: '#a3c6ea', ink: '#41708f' },
  { base: '#ffd8cc', light: '#fff3ee', dark: '#eab3a3', ink: '#a9604a' },
];
const GLYPHS = ['♥', '★', '☾', '✿', '☁', '✦'];

export class Keycap {
  constructor({ audio = null, haptic = null, switchType = 'blue' } = {}) {
    this.type = 'keycap';
    this.audio = audio;
    this.haptic = haptic;
    this.switchType = SWITCHES.some((s) => s.id === switchType) ? switchType : 'blue';
    this.keys = [];
    this.pointers = new Map();
    this.t = 0;
    this.w = 0;
    this.h = 0;
    this.maxDepth = 16;
    this.rad = 12;
    this.pressCount = 0;
    this.wobble = 0;
  }

  setSwitch(id) {
    if (SWITCHES.some((s) => s.id === id)) this.switchType = id;
  }
  get switchInfo() { return SWITCHES.find((s) => s.id === this.switchType); }

  layout(w, h) {
    this.w = w; this.h = h;
    const padX = Math.max(18, w * 0.07);
    const padY = Math.max(14, h * 0.045);
    const gap = Math.min(w * 0.042, 15);
    const cols = 2, rows = 3;
    const kw = (w - padX * 2 - gap * (cols - 1)) / cols;
    const kh = Math.min(kw * 0.94, (h - padY * 2 - gap * (rows - 1)) / rows);
    const totalW = kw * cols + gap * (cols - 1);
    const totalH = kh * rows + gap * (rows - 1);
    const ox = (w - totalW) / 2;
    const oy = (h - totalH) / 2;

    this.maxDepth = Math.max(9, kh * 0.165);
    this.rad = Math.min(kw, kh) * 0.17;
    this.pad = 10;
    this.plate = { x: ox - 18, y: oy - 18, w: totalW + 36, h: totalH + 36 + this.maxDepth * 0.9 };

    const old = this.keys;
    this.keys = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        const prev = old[i];
        this.keys.push({
          i,
          x: ox + c * (kw + gap),
          y: oy + r * (kh + gap),
          w: kw, h: kh,
          press: prev ? prev.press : 0,
          v: prev ? prev.v : 0,
          held: false,
          downPlayed: false,
          color: KEY_COLORS[i % KEY_COLORS.length],
          glyph: GLYPHS[i % GLYPHS.length],
          glow: 0,
        });
      }
    }
  }
  resize(w, h) { this.layout(w, h); }

  _hit(x, y) {
    for (const k of this.keys) {
      if (x >= k.x - 5 && x <= k.x + k.w + 5 && y >= k.y - 5 && y <= k.y + k.h + this.maxDepth + 6) return k;
    }
    return null;
  }

  /* ── 입력 ───────────────────────────────────────── */
  pointerDown(id, x, y) {
    const k = this._hit(x, y);
    if (!k) return false;
    this._pressKey(k, id);
    return true;
  }

  pointerMove(id, x, y) {
    const cur = this.pointers.get(id);
    if (!cur) return false;
    const k = this._hit(x, y);
    if (k && k !== cur) {
      this._releaseKey(cur);
      this._pressKey(k, id);
    }
    return true;
  }

  pointerUp(id) {
    const cur = this.pointers.get(id);
    if (!cur) return false;
    this._releaseKey(cur);
    this.pointers.delete(id);
    return true;
  }

  _pressKey(k, id) {
    k.held = true;
    k.downPlayed = false;
    k.v += 7.5;
    this.pointers.set(id, k);
    this.pressCount++;
    this.haptic?.('keytap');
  }

  _releaseKey(k) {
    if (!k.held) return;
    k.held = false;
    if (!k.downPlayed) {
      k.downPlayed = true;
      this.audio?.keyDown(this.switchType);
    }
    this.audio?.keyUp(this.switchType);
  }

  cancelAll() {
    for (const k of this.keys) { k.held = false; }
    this.pointers.clear();
  }

  reset() {
    this.cancelAll();
    for (const k of this.keys) { k.press = 0; k.v = 0; k.downPlayed = false; }
    this.wobble = 0;
  }

  /* ── 물리 ───────────────────────────────────────── */
  update(dt) {
    dt = Math.min(dt, 0.034);
    this.t += dt;
    if (!this.keys.length) return;
    const steps = Math.max(1, Math.ceil(dt / 0.007));
    const h = dt / steps;
    const type = this.switchType;

    for (let s = 0; s < steps; s++) {
      for (const k of this.keys) {
        const target = k.held ? 1 : 0;
        const stiff = k.held ? 1500 : 940;
        const damp = k.held ? 33 : 16.5;
        k.v += (-(k.press - target) * stiff - k.v * damp) * h;
        k.press += k.v * h;
        if (k.press > 1.12) { k.press = 1.12; if (k.v > 0) k.v *= 0.25; }
        if (k.press < -0.07) { k.press = -0.07; if (k.v < 0) k.v *= 0.2; }
        if (k.held && !k.downPlayed && k.press > 0.52) {
          k.downPlayed = true;
          this.audio?.keyDown(type);
        }
      }
    }

    for (const k of this.keys) {
      k.glow += ((k.press > 0.4 ? 1 : 0) - k.glow) * Math.min(1, dt * 12);
    }
  }

  /* ── 렌더 ───────────────────────────────────────── */
  draw(ctx) {
    const { plate } = this;
    if (!plate || !this.keys.length) return;

    // 키보드 플레이트
    ctx.save();
    softShadow(ctx, plate.x + plate.w / 2, plate.y + plate.h + 14, plate.w * 0.46, 18, 0.13);
    const pg = ctx.createLinearGradient(plate.x, plate.y, plate.x, plate.y + plate.h);
    pg.addColorStop(0, 'rgba(255,255,255,0.72)');
    pg.addColorStop(1, 'rgba(236,229,250,0.72)');
    ctx.fillStyle = pg;
    roundRect(ctx, plate.x, plate.y, plate.w, plate.h, 26);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();

    for (const k of this.keys) this._drawKey(ctx, k);
  }

  _drawKey(ctx, k) {
    const { x, y, w, h } = k;
    const press = clamp(k.press, -0.07, 1.12);
    const dz = this.maxDepth * press;
    const rad = this.rad;
    const c = k.color;

    // 접지 그림자
    softShadow(ctx, x + w / 2, y + h + this.maxDepth * 0.95, w * 0.46, h * 0.17, 0.22 * (1 - press * 0.45));

    // 눌림 글로우
    if (k.glow > 0.02) {
      ctx.save();
      ctx.globalAlpha = k.glow * 0.45;
      ctx.shadowColor = c.base;
      ctx.shadowBlur = 26 * k.glow;
      ctx.fillStyle = c.base;
      roundRect(ctx, x, y + dz, w, h, rad);
      ctx.fill();
      ctx.restore();
    }

    // 측면(벽체) — 아래로 갈수록 살짝 좁아지는 키캡 실루엣
    const wallTop = y + dz;
    const wallH = h + (this.maxDepth - dz);
    const insetW = w * 0.035;
    const wg = ctx.createLinearGradient(x, wallTop, x, wallTop + wallH);
    wg.addColorStop(0, shade(c.base, 0.05));
    wg.addColorStop(0.5, shade(c.base, -0.07));
    wg.addColorStop(1, shade(c.dark, -0.12));
    ctx.fillStyle = wg;
    roundRect(ctx, x + insetW, wallTop + 1, w - insetW * 2, wallH, rad * 0.92);
    ctx.fill();

    // 측면 하이라이트 (좌우)
    ctx.save();
    roundRect(ctx, x, wallTop, w, wallH, rad);
    ctx.clip();
    const lg = ctx.createLinearGradient(x, 0, x + w, 0);
    lg.addColorStop(0, 'rgba(255,255,255,0.42)');
    lg.addColorStop(0.18, 'rgba(255,255,255,0)');
    lg.addColorStop(0.82, 'rgba(120,80,110,0.06)');
    lg.addColorStop(1, 'rgba(120,80,110,0.16)');
    ctx.fillStyle = lg;
    ctx.fillRect(x, wallTop, w, wallH);
    ctx.restore();

    // 상판
    const ty = y + dz;
    const tg = ctx.createLinearGradient(x, ty, x + w * 0.7, ty + h);
    tg.addColorStop(0, c.light);
    tg.addColorStop(0.42, c.base);
    tg.addColorStop(1, shade(c.base, -0.12));
    ctx.fillStyle = tg;
    roundRect(ctx, x, ty, w, h, rad);
    ctx.fill();

    // 상판 테두리 / 디시
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.6;
    roundRect(ctx, x + 0.8, ty + 0.8, w - 1.6, h - 1.6, rad - 0.6);
    ctx.stroke();

    const inset = Math.min(w, h) * 0.13;
    ctx.strokeStyle = rgba(c.dark, 0.24);
    ctx.lineWidth = 1.2;
    roundRect(ctx, x + inset, ty + inset * 0.85, w - inset * 2, h - inset * 1.6, rad * 0.7);
    ctx.stroke();

    // 상판 아래로 드리우는 그림자 (벽체와의 경계)
    ctx.save();
    ctx.strokeStyle = rgba(c.dark, 0.4);
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(x + rad * 0.7, ty + h - 0.6);
    ctx.lineTo(x + w - rad * 0.7, ty + h - 0.6);
    ctx.stroke();
    ctx.restore();

    // 광택 스트릭
    ctx.save();
    roundRect(ctx, x, ty, w, h, rad);
    ctx.clip();
    const gl = ctx.createLinearGradient(x, ty, x + w * 0.6, ty + h);
    gl.addColorStop(0, 'rgba(255,255,255,0.55)');
    gl.addColorStop(0.35, 'rgba(255,255,255,0.06)');
    gl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gl;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.1, ty + h * 0.75);
    ctx.lineTo(x + w * 0.55, ty - h * 0.1);
    ctx.lineTo(x + w * 0.95, ty - h * 0.1);
    ctx.lineTo(x + w * 0.3, ty + h * 1.05);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 눌림 음영 — 안쪽으로 들어간 느낌
    if (press > 0.04) {
      ctx.save();
      roundRect(ctx, x, ty, w, h, rad);
      ctx.fillStyle = `rgba(94,64,96,${0.11 * Math.min(1, press)})`;
      ctx.fill();
      ctx.restore();
    }

    // 레전드
    const fs = Math.min(w, h) * 0.38;
    ctx.save();
    ctx.font = `800 ${fs}px -apple-system,"Apple SD Gothic Neo","Noto Sans KR",system-ui,sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = rgba(c.ink, 0.82 + k.glow * 0.15);
    ctx.shadowColor = 'rgba(255,255,255,0.9)';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 1.2;
    ctx.fillText(k.glyph, x + w / 2, ty + h / 2 + fs * 0.03);
    ctx.restore();
  }

  debug() {
    const pressed = this.keys.filter((k) => k.press > 0.45).length;
    return {
      type: 'keycap',
      switch: this.switchType,
      keys: this.keys.length,
      pressed,
      pointers: this.pointers.size,
      maxPress: +Math.max(...this.keys.map((k) => k.press)).toFixed(3),
      presses: this.pressCount,
    };
  }
}
