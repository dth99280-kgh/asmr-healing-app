/* fidget.js — v1.5.0 3단계 도파민존 ② 피젯보드
   한 화면에 소도구 5종: 스위치(찰칵) · 팝 버튼(꾹/퐁) · 돌림쇠(틱틱) · 회전 휠(드르륵) · 지퍼(쓱쓱).
   각 기구는 물리(스프링·톱니·관성·끌기)와 소리·진동·의성어가 따로 논다. */

import { roundRect, rgba, shade, clamp, softShadow, ellipseGrad, ART } from '../draw.js';
import { drawStage } from '../stage.js';

const TAU = Math.PI * 2;
const NOTCHES = 12;

export const FIDGET_ITEMS = [
  { id: 'switch', name: '스위치', word: '찰칵', hint: '톡 눌러 켜고 꺼요' },
  { id: 'dome', name: '팝 버튼', word: '퐁', hint: '꾹 눌렀다 놓아요' },
  { id: 'ratchet', name: '돌림쇠', word: '틱', hint: '톱니를 돌려 보세요' },
  { id: 'spinner', name: '회전 휠', word: '드르륵', hint: '튕겨서 돌려요' },
  { id: 'zipper', name: '지퍼', word: '쓱', hint: '좌우로 당겨요' },
];

const ITEM_OF = Object.fromEntries(FIDGET_ITEMS.map((it) => [it.id, it]));

export class FidgetBoard {
  constructor({ audio = null, haptic = null, onAction = null, onHud = null } = {}) {
    this.type = 'fidget';
    this.name = '피젯보드';
    this.hudPad = 54;          // 상단 HUD(점수) 아래에서 시작
    this.audio = audio;
    this.haptic = haptic;
    this.onAction = onAction;
    this.onHud = onHud;
    this.w = 0;
    this.h = 0;
    this.cells = {};
    this.active = new Map();
    this.reset();
  }

  reset() {
    this.touches = 0;
    this.active.clear();
    this.sw = { on: false, p: 0, v: 0, flash: 0 };
    this.dome = { down: false, d: 0, v: 0, flash: 0 };
    this.ratchet = { a: 0, v: 0, notch: 0, dragging: false, flash: 0, lastTick: 0 };
    this.spin = { a: 0, w: 0, flash: 0, passes: 0 };
    this.zip = { p: 0, dragging: false, start: 0, startP: 0, back: -1, lastZip: 0, flashBy: 0, track: this._track };
    this.calls = { switch: 0, tick: 0, zip: 0, press: 0, pop: 0, spin: 0 };
    this.lastWord = '';
    this.lastItem = '';
    this.emitHud(true);
  }

  resize(w, h) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this.layout();
  }

  layout() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20)) return;
    const pad = clamp(Math.min(w, h) * 0.035, 10, 20);
    const gap = clamp(Math.min(w, h) * 0.026, 6, 14);
    const top = pad + (this.hudPad || 0);
    const avail = Math.max(120, h - top - pad);
    const cw = (w - pad * 2 - gap) / 2;
    const zH = clamp(avail * 0.25, 64, 170);
    const ch = (avail - zH - gap * 2) / 2;
    this.pad = pad;
    this.gap = gap;
    this.cells = {
      switch: { x: pad, y: top, w: cw, h: ch },
      dome: { x: pad + cw + gap, y: top, w: cw, h: ch },
      ratchet: { x: pad, y: top + ch + gap, w: cw, h: ch },
      spinner: { x: pad + cw + gap, y: top + ch + gap, w: cw, h: ch },
      zipper: { x: pad, y: top + (ch + gap) * 2, w: cw * 2 + gap, h: zH },
    };
    const z = this.cells.zipper;
    this._track = { x: z.x + 42, y: z.y + z.h * 0.58, w: z.w - 84 };
    this.zip.track = this._track;
    this._gKey = '';
  }

  /* ── 좌표 · 판정 ─────────────────────────────────── */
  centerOf(id) {
    const c = this.cells[id];
    if (!c) return { x: 0, y: 0, r: 0 };
    if (id === 'zipper') return { x: c.x + c.w / 2, y: c.y + c.h * 0.52, r: Math.min(c.w, c.h) * 0.3 };
    return { x: c.x + c.w / 2, y: c.y + c.h * 0.46, r: Math.min(c.w, c.h) * 0.36 };
  }

  hit(x, y) {
    // 지퍼는 손잡이(탭) 근처를 잡아야 끌린다 — 판 전체가 아니라 손잡이 44px
    const z = this.cells.zipper;
    if (z) {
      const t = this.zip.track || this._track;
      if (!t) return null;
      const tx = t.x + t.w * this.zip.p;
      if (Math.abs(y - t.y) < Math.max(26, z.h * 0.34) && Math.abs(x - tx) < Math.max(26, z.h * 0.34)) {
        return 'zipper';
      }
    }
    for (const id of ['switch', 'dome', 'ratchet', 'spinner']) {
      const c = this.cells[id];
      if (!c) continue;
      if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) return id;
    }
    return null;
  }

  /* ── 입력 ───────────────────────────────────────── */
  pointerDown(pid, x, y) {
    const id = this.hit(x, y);
    if (!id) return false;
    this.active.set(pid, { id, x, y, moved: 0 });
    const c = this.centerOf(id);
    this.lastItem = id;
    if (id === 'switch') {
      this.toggleSwitch();
    } else if (id === 'dome') {
      this.dome.down = true;
      this.dome.v = Math.min(this.dome.v, -0.6);
      this.bump('press');
      this.sound('press', 0.9);
      this.emit('press', { x: c.x, y: c.y, power: 0.9 });
    } else if (id === 'ratchet') {
      this.ratchet.dragging = true;
      this.active.get(pid).a0 = Math.atan2(y - c.y, x - c.x) - this.ratchet.a;
    } else if (id === 'spinner') {
      const st = this.active.get(pid);
      st.a0 = Math.atan2(y - c.y, x - c.x);
      st.t0 = performance.now();
      this.spin.w = 0;
    } else if (id === 'zipper') {
      this.zip.dragging = true;
      const st = this.active.get(pid);
      st.x0 = x;
      st.p0 = this.zip.p;
      this.zip.back = -1;
    }
    this.haptic?.({ switch: 'flip', dome: 'press', ratchet: 'tick', spinner: 'spin', zipper: 'zip' }[id] || 'tick');
    return true;
  }

  pointerMove(pid, x, y) {
    const st = this.active.get(pid);
    if (!st) return false;
    st.moved += Math.abs(x - st.x) + Math.abs(y - st.y);
    st.x = x; st.y = y;
    const id = st.id;
    if (id === 'ratchet') {
      const c = this.centerOf(id);
      const a = Math.atan2(y - c.y, x - c.x);
      let target = a - st.a0;
      // 각도 차이를 -π..π로 접어 여러 바퀴도 자연스럽게
      let d = target - this.ratchet.a;
      while (d > Math.PI) { target -= TAU; d = target - this.ratchet.a; }
      while (d < -Math.PI) { target += TAU; d = target - this.ratchet.a; }
      this.ratchet.a = target;
      this.ratchet.v = d;
      this.checkNotch();
    } else if (id === 'spinner') {
      const c = this.centerOf(id);
      const a = Math.atan2(y - c.y, x - c.x);
      const now = performance.now();
      const dt = Math.max(0.008, (now - (st.t0 || now)) / 1000);
      let d = a - (st.a0 == null ? a : st.a0);
      while (d > Math.PI) d -= TAU;
      while (d < -Math.PI) d += TAU;
      this.spin.a += d;
      this.spin.w = clamp(0.6 * this.spin.w + 0.4 * (d / dt), -16, 16);
      st.a0 = a;
      st.t0 = now;
      this.spinTick();
    } else if (id === 'zipper') {
      const t = this.zip.track || this._track;
      if (!t) return false;
      const next = clamp(st.p0 + (x - st.x0) / Math.max(40, t.w), 0, 1);
      const moved = Math.abs(next - this.zip.p);
      this.zip.p = next;
      if (moved > 0.004) {
        const now = performance.now();
        if (now - this.zip.lastZip > 85) {
          this.zip.lastZip = now;
          this.zip.flashBy = 1;
          this.bump('zip');
          this.sound('zip', clamp(0.5 + moved * 9, 0.5, 1.4));
          const c = this.centerOf('zipper');
          this.emit('zip', { x: t.x + t.w * this.zip.p, y: c.y, power: 0.6 });
        }
      }
    }
    return true;
  }

  pointerUp(pid) {
    const st = this.active.get(pid);
    if (!st) return false;
    this.active.delete(pid);
    const id = st.id;
    const c = this.centerOf(id);
    if (id === 'dome' && this.dome.down) {
      this.dome.down = false;
      this.dome.v = 1.6;
      this.dome.flash = 1;
      this.bump('popbtn');
      this.sound('pop', 1);
      this.emit('popbtn', { x: c.x, y: c.y, power: 1 });
    } else if (id === 'ratchet') {
      this.ratchet.dragging = false;
      if (st.moved < 6) this.stepNotch(1);        // 그냥 톡 누르면 한 칸
      else this.snapNotch();
    } else if (id === 'spinner') {
      const w0 = this.spin.w;
      if (Math.abs(w0) < 1.2) this.spin.w = 0;
      else {
        this.bump('spin');
        this.sound('spin', clamp(Math.abs(w0) / 8, 0.3, 1.5));
        this.emit('spin', { x: c.x + c.r * 0.5, y: c.y - c.r * 0.5, power: clamp(Math.abs(w0) / 10, 0.4, 1) });
      }
    } else if (id === 'zipper') {
      this.zip.dragging = false;
      if (this.zip.p > 0.9) this.zip.back = 0;   // 끝까지 닫으면 스스로 풀린다
    }
    return true;
  }

  cancelAll() { this.active.clear(); this.ratchet.dragging = false; this.zip.dragging = false; this.dome.down = false; }

  /* ── 기구 동작 ───────────────────────────────────── */
  toggleSwitch() {
    this.sw.on = !this.sw.on;
    this.sw.v += this.sw.on ? 5 : -5;
    this.sw.flash = 1;
    this.bump('flip');
    this.sound('switch', this.sw.on ? 1 : 0.8);
    const c = this.centerOf('switch');
    this.emit('flip', { x: c.x, y: c.y, power: 0.8 });
  }

  checkNotch() {
    const notch = Math.round(this.ratchet.a / (TAU / NOTCHES));
    if (notch === this.ratchet.notch) return false;
    const moved = Math.abs(notch - this.ratchet.notch);
    this.ratchet.notch = notch;
    this.ratchet.flash = 1;
    this.bump('tick');
    const now = performance.now();
    if (now - this.ratchet.lastTick > 22) {
      this.ratchet.lastTick = now;
      this.sound('tick', clamp(0.5 + (moved > 2 ? 0.5 : moved * 0.25), 0.4, 1.2));
      const c = this.centerOf('ratchet');
      this.emit('tick', { x: c.x + c.r * 0.7, y: c.y - c.r * 0.4, power: 0.5 });
    }
    return true;
  }

  stepNotch(dir) {
    this.ratchet.a += dir * (TAU / NOTCHES);
    this.checkNotch();
  }

  snapNotch() {
    const step = TAU / NOTCHES;
    this.ratchet.a = Math.round(this.ratchet.a / step) * step;
    this.ratchet.notch = Math.round(this.ratchet.a / step);
  }

  spinTick() {
    const passes = Math.floor(Math.abs(this.spin.a) / (TAU / 3));
    if (passes === this.spin.passes) return;
    this.spin.passes = passes;
    this.ratchet.lastTick = this.ratchet.lastTick | 0;
    this.bump('tick', false);
  }

  bump(kind, count = true) {
    if (count) this.touches += 1;
    this.lastWord = (ITEM_OF[this.lastItem || ''] || {}).word || this.lastWord;
    this.emitHud();
  }

  sound(kind, power) {
    const a = this.audio;
    if (!a) return;
    try {
      if (kind === 'switch' && a.fidgetSwitch) { a.fidgetSwitch(power > 0.9); this.calls.switch += 1; }
      else if (kind === 'tick' && a.fidgetTick) { a.fidgetTick(power); this.calls.tick += 1; }
      else if (kind === 'zip' && a.fidgetZip) { a.fidgetZip(power); this.calls.zip += 1; }
      else if (kind === 'press' && a.fidgetPress) { a.fidgetPress(); this.calls.press += 1; }
      else if (kind === 'pop' && a.fidgetPop) { a.fidgetPop(); this.calls.pop += 1; }
      else if (kind === 'spin' && a.fidgetSpin) { a.fidgetSpin(power); this.calls.spin += 1; }
    } catch (e) { /* 소리 실패는 조작을 막지 않는다 */ }
  }

  emit(kind, info = {}) {
    if (typeof this.onAction === 'function') {
      try { this.onAction(kind, info); } catch (e) { /* noop */ }
    }
  }

  emitHud(force = false) {
    if (typeof this.onHud !== 'function') return;
    const key = `${this.touches}|${this.sw.on}`;
    if (!force && key === this._hudKey) return;
    this._hudKey = key;
    try { this.onHud({ score: this.touches, unit: '번', combo: 0, hearts: null, over: false, kind: 'fidget' }); } catch (e) { /* noop */ }
  }

  /* ── 프레임 ──────────────────────────────────────── */
  update(dt) {
    const d = Math.min(dt, 0.05);
    // 스위치 스프링
    const target = this.sw.on ? 1 : 0;
    this.sw.v += (target - this.sw.p) * 260 * d;
    this.sw.v *= Math.exp(-14 * d);
    this.sw.p = clamp(this.sw.p + this.sw.v * d, -0.06, 1.06);
    this.sw.flash = Math.max(0, this.sw.flash - d * 3.2);

    // 팝 돔
    const dt2 = this.dome.down ? 1 : 0;
    this.dome.v += (dt2 - this.dome.d) * (this.dome.down ? 420 : 300) * d;
    this.dome.v *= Math.exp(-(this.dome.down ? 16 : 10) * d);
    this.dome.d = clamp(this.dome.d + this.dome.v * d, -0.12, 1.14);
    this.dome.flash = Math.max(0, this.dome.flash - d * 2.6);

    // 돌림쇠 — 손을 떼면 가까운 톱니로 붙는다
    if (!this.ratchet.dragging) {
      const step = TAU / NOTCHES;
      const snap = Math.round(this.ratchet.a / step) * step;
      this.ratchet.a += (snap - this.ratchet.a) * Math.min(1, d * 16);
    }
    this.ratchet.flash = Math.max(0, this.ratchet.flash - d * 3);

    // 회전 휠 — 관성
    if (this.spin.w) {
      this.spin.a += this.spin.w * d;
      this.spin.w *= Math.exp(-1.05 * d);
      if (Math.abs(this.spin.w) < 0.05) this.spin.w = 0;
      const passes = Math.floor(Math.abs(this.spin.a) / (TAU / 3));
      if (passes !== this.spin.passes) {
        this.spin.passes = passes;
        if (Math.abs(this.spin.w) > 1.1 && this.ratchet.lastTick < performance.now() - 90) {
          this.ratchet.lastTick = performance.now();
          this.bump('tick', false);
          this.sound('tick', clamp(Math.abs(this.spin.w) / 9, 0.25, 0.8));
        }
      }
    }
    this.spin.flash = Math.max(0, this.spin.flash - d * 2.4);

    // 지퍼 — 끝까지 닫으면 스스로 풀린다
    if (this.zip.back >= 0) {
      this.zip.back += d;
      const k = Math.min(1, this.zip.back / 0.62);
      this.zip.p = 1 - k;
      const now = performance.now();
      if (now - this.zip.lastZip > 110) {
        this.zip.lastZip = now;
        this.sound('zip', 0.8);
      }
      if (k >= 1) { this.zip.back = -1; this.zip.p = 0; }
    }
    this.zip.flashBy = Math.max(0, this.zip.flashBy - d * 3);
  }

  /* ── 그리기 ──────────────────────────────────────── */
  draw(ctx) {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20)) return;
    drawStage(ctx, w, h, { variant: ART.variant });
    const G = this._grads(ctx);
    // 보드 판
    ctx.save();
    softShadow(ctx, w / 2, h - this.pad * 0.4, w * 0.42, 14, 0.12);
    roundRect(ctx, this.pad * 0.4, this.pad * 0.4, w - this.pad * 0.8, h - this.pad * 0.8, Math.min(30, w * 0.05));
    ctx.fillStyle = G.board;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    for (const id of ['switch', 'dome', 'ratchet', 'spinner', 'zipper']) this._slot(ctx, id);
    this._drawSwitch(ctx);
    this._drawDome(ctx);
    this._drawRatchet(ctx);
    this._drawSpinner(ctx);
    this._drawZipper(ctx);
    this._labels(ctx);
  }

  _grads(ctx) {
    const key = `${Math.round(this.w)}x${Math.round(this.h)}`;
    if (this._gKey === key && this._g) return this._g;
    const w = this.w, h = this.h;
    const board = ctx.createLinearGradient(0, 0, w, h);
    board.addColorStop(0, 'rgba(255,251,248,0.94)');
    board.addColorStop(0.55, 'rgba(248,244,255,0.92)');
    board.addColorStop(1, 'rgba(238,248,246,0.94)');
    const slot = ctx.createLinearGradient(0, 0, 0, h);
    slot.addColorStop(0, 'rgba(255,255,255,0.88)');
    slot.addColorStop(1, 'rgba(246,238,250,0.72)');
    this._g = { board, slot };
    this._gKey = key;
    return this._g;
  }

  _slot(ctx, id) {
    const c = this.cells[id];
    if (!c) return;
    const r = Math.min(20, c.h * 0.2);
    roundRect(ctx, c.x, c.y, c.w, c.h, r);
    ctx.fillStyle = this._grads(ctx).slot;
    ctx.fill();
    // 가운데 은은한 조명 — 빈 공간이 '무대'처럼 보이게
    ctx.save();
    roundRect(ctx, c.x, c.y, c.w, c.h, r);
    ctx.clip();
    const g = ctx.createRadialGradient(
      c.x + c.w / 2, c.y + c.h * 0.52, 4, c.x + c.w / 2, c.y + c.h * 0.52, Math.max(c.w, c.h) * 0.7);
    g.addColorStop(0, SLOT_TINT[id] || 'rgba(255,255,255,0.5)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(c.x, c.y, c.w, c.h);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // 안쪽 오목한 그림자
    ctx.save();
    ctx.globalAlpha = 0.5;
    roundRect(ctx, c.x + 1.5, c.y + 1.5, c.w - 3, c.h - 3, r - 1);
    ctx.strokeStyle = 'rgba(186,170,200,0.22)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  _drawSwitch(ctx) {
    const c = this.cells.switch;
    if (!c) return;
    const cx = c.x + c.w / 2;
    const cy = c.y + c.h * 0.46;
    const bw = Math.min(c.w * 0.82, 190);
    const bh = Math.min(c.h * 0.34, 76);
    const p = clamp(this.sw.p, 0, 1);
    // 홈
    roundRect(ctx, cx - bw / 2, cy - bh / 2, bw, bh, bh / 2);
    ctx.fillStyle = this.sw.on ? 'rgba(159,214,190,0.36)' : 'rgba(214,204,228,0.34)';
    ctx.fill();
    // 노브
    const knobR = bh * 0.42;
    const kx = cx - bw / 2 + knobR + (bw - knobR * 2) * p;
    ctx.save();
    softShadow(ctx, kx, cy + knobR * 0.72, knobR * 0.92, knobR * 0.34, 0.2);
    ctx.beginPath();
    ctx.arc(kx, cy, knobR, 0, TAU);
    ctx.fillStyle = this.sw.on ? '#a9e3c8' : '#efe7f7';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    // 켜짐 표시
    ctx.textAlign = 'center';
    ctx.font = '800 9px system-ui, -apple-system, "Noto Sans KR", sans-serif';
    ctx.fillStyle = this.sw.on ? 'rgba(70,160,124,0.95)' : 'rgba(150,138,168,0.8)';
    ctx.fillText(this.sw.on ? 'ON' : 'OFF', cx, cy + bh * 0.95);
    ctx.beginPath();
    ctx.arc(cx, cy, knobR * 0.5, 0, TAU);
    ctx.fillStyle = this.sw.on ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.7)';
    ctx.fill();
    if (this.sw.flash > 0) {
      ctx.beginPath();
      ctx.arc(kx, cy, knobR * (1.2 + (1 - this.sw.flash) * 0.5), 0, TAU);
      ctx.strokeStyle = `rgba(140,220,190,${0.5 * this.sw.flash})`;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }

  _drawDome(ctx) {
    const c = this.cells.dome;
    if (!c) return;
    const cx = c.x + c.w / 2;
    const cy = c.y + c.h * 0.46;
    const r = Math.min(c.w, c.h) * 0.335;
    const d = clamp(this.dome.d, 0, 1);
    // 받침 링
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.28, 0, TAU);
    ctx.fillStyle = 'rgba(214,204,232,0.34)';
    ctx.fill();
    // 돔
    const gr = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.45, r * 0.1, cx, cy, r * 1.1);
    gr.addColorStop(0, d > 0.3 ? '#e9dcf6' : '#fffdfb');
    gr.addColorStop(0.55, d > 0.3 ? '#c9b6e6' : '#ffd9e2');
    gr.addColorStop(1, d > 0.3 ? '#a48cc9' : '#f2a9bb');
    ctx.beginPath();
    ctx.arc(cx, cy, r * (1 - d * 0.14), 0, TAU);
    ctx.fillStyle = gr;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // 눌림 표시 — 안쪽으로 꺼진 그늘
    if (d > 0.05) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, d);
      ctx.beginPath();
      ctx.arc(cx + r * 0.12, cy + r * 0.18, r * 0.62, 0, TAU);
      ctx.fillStyle = 'rgba(120,96,150,0.28)';
      ctx.fill();
      ctx.restore();
    }
    // 광택
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.32, cy - r * 0.42, r * 0.28, r * 0.16, -0.5, 0, TAU);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fill();
    if (this.dome.flash > 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * (1.3 + (1 - this.dome.flash) * 0.6), 0, TAU);
      ctx.strokeStyle = `rgba(240,150,180,${0.55 * this.dome.flash})`;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }

  _drawRatchet(ctx) {
    const c = this.cells.ratchet;
    if (!c) return;
    const cx = c.x + c.w / 2;
    const cy = c.y + c.h * 0.46;
    const r = Math.min(c.w, c.h) * 0.36;
    const a = this.ratchet.a;
    // 받침
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.16, 0, TAU);
    ctx.fillStyle = 'rgba(206,196,226,0.28)';
    ctx.fill();
    // 톱니 12개
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < NOTCHES; i++) {
      const t = a + (i / NOTCHES) * TAU;
      ctx.save();
      ctx.rotate(t);
      roundRect(ctx, r * 0.72, -r * 0.075, r * 0.3, r * 0.15, r * 0.05);
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.9)' : 'rgba(196,182,220,0.55)';
      ctx.fill();
      ctx.restore();
    }
    // 손잡이 원판
    const body = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.08, 0, 0, r * 0.82);
    body.addColorStop(0, '#fffdfd');
    body.addColorStop(0.6, '#eadcf7');
    body.addColorStop(1, '#c6aee4');
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.8, 0, TAU);
    ctx.fillStyle = body;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // 홈 손잡이 3개
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.rotate(a * 1.0 + (i / 3) * TAU);
      roundRect(ctx, -r * 0.1, -r * 0.5, r * 0.2, r * 0.28, r * 0.09);
      ctx.fillStyle = 'rgba(150,120,190,0.35)';
      ctx.fill();
      ctx.restore();
    }
    // 지금 노치 표시 (위쪽 고정 바늘)
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.06);
    ctx.lineTo(-r * 0.09, -r * 0.9);
    ctx.lineTo(r * 0.09, -r * 0.9);
    ctx.closePath();
    ctx.fillStyle = '#c4577c';
    ctx.fill();
    ctx.restore();
    if (this.ratchet.flash > 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * (1.2 + (1 - this.ratchet.flash) * 0.25), 0, TAU);
      ctx.strokeStyle = `rgba(190,150,240,${0.5 * this.ratchet.flash})`;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }

  _drawSpinner(ctx) {
    const c = this.cells.spinner;
    if (!c) return;
    const cx = c.x + c.w / 2;
    const cy = c.y + c.h * 0.46;
    const r = Math.min(c.w, c.h) * 0.345;
    const w = this.spin.w;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.spin.a);
    // 날개 3개
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.rotate((i / 3) * TAU);
      const g = ctx.createRadialGradient(0, -r * 0.62, r * 0.1, 0, -r * 0.62, r * 0.62);
      g.addColorStop(0, ['#ffd7e4', '#d9ecff', '#d9f2e6'][i]);
      g.addColorStop(1, ['#f0a4bd', '#a9c9ee', '#9fd9c2'][i]);
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.66, r * 0.42, r * 0.5, 0, 0, TAU);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 2;
      ctx.stroke();
      // 가운데 구멍
      ctx.beginPath();
      ctx.arc(0, -r * 0.66, r * 0.17, 0, TAU);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.fill();
      ctx.restore();
    }
    // 중심 캡
    const cap = ctx.createRadialGradient(-r * 0.12, -r * 0.16, r * 0.05, 0, 0, r * 0.3);
    cap.addColorStop(0, '#fffdfd');
    cap.addColorStop(1, '#cbb8e6');
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.3, 0, TAU);
    ctx.fillStyle = cap;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    // 빠르게 돌 때의 잔상 호
    if (Math.abs(w) > 1.5) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.02, 0, TAU);
      ctx.strokeStyle = `rgba(200,180,240,${Math.min(0.5, Math.abs(w) * 0.04)})`;
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
  }

  _drawZipper(ctx) {
    const c = this.cells.zipper;
    if (!c) return;
    const t = this.zip.track || this._track;
    if (!t) return;
    const p = clamp(this.zip.p, 0, 1);
    const teeth = 13;
    const ty = t.y;
    // 지퍼 천 — 위아래 두 장이 이빨에서 만난다
    ctx.save();
    roundRect(ctx, c.x + 8, c.y + 8, c.w - 16, c.h - 16, 16);
    ctx.clip();
    const fab = ctx.createLinearGradient(0, c.y, 0, c.y + c.h);
    fab.addColorStop(0, 'rgba(255,225,235,0.85)');
    fab.addColorStop(0.46, 'rgba(248,206,222,0.9)');
    fab.addColorStop(0.54, 'rgba(214,190,236,0.9)');
    fab.addColorStop(1, 'rgba(198,174,226,0.8)');
    ctx.fillStyle = fab;
    ctx.fillRect(c.x, c.y, c.w, c.h);
    // 천의 결
    ctx.strokeStyle = 'rgba(255,255,255,0.32)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 5; i++) {
      const yy = c.y + c.h * (0.12 + i * 0.18);
      ctx.beginPath();
      ctx.moveTo(c.x + 10, yy);
      ctx.lineTo(c.x + c.w - 10, yy + (i % 2 ? 3 : -2));
      ctx.stroke();
    }
    ctx.restore();
    const step = t.w / teeth;
    for (let i = 0; i < teeth; i++) {
      const x = t.x + step * (i + 0.5);
      const closed = (i + 0.5) / teeth <= p;
      const off = closed ? 0 : 6.5;
      // 위 이빨
      roundRect(ctx, x - step * 0.34, ty - 11 + off, step * 0.68, 6, 3);
      ctx.fillStyle = closed ? 'rgba(126,104,158,0.9)' : 'rgba(255,252,255,0.95)';
      ctx.fill();
      // 아래 이빨
      roundRect(ctx, x - step * 0.34, ty + 5 - off, step * 0.68, 6, 3);
      ctx.fillStyle = closed ? 'rgba(126,104,158,0.9)' : 'rgba(255,252,255,0.95)';
      ctx.fill();
    }
    // 손잡이
    const hx = t.x + t.w * p;
    const hh = Math.min(46, c.h * 0.5);
    ctx.save();
    softShadow(ctx, hx, ty + hh * 0.42, hh * 0.4, 8, 0.22);
    roundRect(ctx, hx - hh * 0.26, ty - hh * 0.5, hh * 0.52, hh, hh * 0.26);
    ctx.fillStyle = this.zip.dragging ? '#e8b8cf' : '#f6d6e3';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // 손잡이 구멍
    roundRect(ctx, hx - hh * 0.09, ty - hh * 0.14, hh * 0.18, hh * 0.38, hh * 0.09);
    ctx.fillStyle = 'rgba(196,120,150,0.35)';
    ctx.fill();
    ctx.restore();
    if (this.zip.flashBy > 0) {
      ctx.beginPath();
      ctx.arc(hx, ty, hh * (0.8 + (1 - this.zip.flashBy) * 0.5), 0, TAU);
      ctx.strokeStyle = `rgba(240,170,200,${0.45 * this.zip.flashBy})`;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }

  _labels(ctx) {
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    for (const it of FIDGET_ITEMS) {
      const c = this.cells[it.id];
      if (!c) continue;
      ctx.fillStyle = idColor(it.id);
      ctx.font = '800 10px system-ui, -apple-system, "Noto Sans KR", sans-serif';
      ctx.fillText(it.name, c.x + 12, c.y + 17);
      ctx.fillStyle = 'rgba(150,138,166,0.9)';
      ctx.font = '700 8px system-ui, -apple-system, "Noto Sans KR", sans-serif';
      ctx.fillText(it.hint, c.x + 12, c.y + 29);
    }
    ctx.restore();
  }

  debug() {
    const items = FIDGET_ITEMS.map((it) => {
      const c = this.cells[it.id];
      return {
        id: it.id, name: it.name, word: it.word, hint: it.hint,
        x: c ? Math.round(c.x) : 0, y: c ? Math.round(c.y) : 0,
        w: c ? Math.round(c.w) : 0, h: c ? Math.round(c.h) : 0,
      };
    });
    return {
      type: 'fidget',
      canvas: [Math.round(this.w), Math.round(this.h)],
      items,
      count: items.length,
      touches: this.touches,
      switchOn: this.sw.on,
      switchP: Math.round(this.sw.p * 100) / 100,
      dome: Math.round(this.dome.d * 100) / 100,
      domeDown: this.dome.down,
      ratchetAngle: Math.round(this.ratchet.a * 1000) / 1000,
      ratchetNotch: this.ratchet.notch,
      ratchetDragging: this.ratchet.dragging,
      zip: Math.round(this.zip.p * 100) / 100,
      zipDragging: this.zip.dragging,
      spinnerW: Math.round(this.spin.w * 100) / 100,
      spinnerA: Math.round(this.spin.a * 100) / 100,
      calls: { ...this.calls },
      lastItem: this.lastItem,
      active: this.active.size,
      cellsMin: items.reduce((m, i) => Math.min(m, i.w, i.h), 1e9),
    };
  }
}

const SLOT_TINT = {
  switch: 'rgba(186,236,214,0.55)',
  dome: 'rgba(255,206,220,0.52)',
  ratchet: 'rgba(220,206,250,0.55)',
  spinner: 'rgba(196,222,250,0.52)',
  zipper: 'rgba(255,220,232,0.42)',
};

function idColor(id) {
  return {
    switch: 'rgba(96,140,120,0.9)',
    dome: 'rgba(160,96,120,0.9)',
    ratchet: 'rgba(104,84,150,0.9)',
    spinner: 'rgba(70,110,150,0.9)',
    zipper: 'rgba(150,90,130,0.9)',
  }[id] || 'rgba(110,96,126,0.9)';
}
