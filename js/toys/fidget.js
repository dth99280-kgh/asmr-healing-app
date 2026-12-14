/* fidget.js — v1.6.2 도파민존 ② 피젯보드 — 소도구 10종
   v1.5.0: 스위치(찰칵) · 팝 버튼(꾹/퐁) · 돌림쇠(틱틱) · 회전 휠(드르륵) · 지퍼(쓱쓱)
   v1.6.2: 팝튜브(뽁) · 스팽글(쓱) · 자석 볼(철컥) · 스프링(보잉) · 톱니 기어(드르륵)
   각 기구는 물리(스프링·톱니·관성·자기·끌기)와 소리·진동·의성어가 따로 논다. */

import { roundRect, rgba, shade, clamp, softShadow, ellipseGrad, ART } from '../draw.js';
import { drawStage } from '../stage.js';

const TAU = Math.PI * 2;
const NOTCHES = 12;

export const FIDGET_ITEMS = [
  { id: 'switch', name: '스위치', word: '찰칵', hint: '톡 눌러 켜고 꺼요' },
  { id: 'dome', name: '팝 버튼', word: '퐁', hint: '꾹 눌렀다 놓아요' },
  { id: 'poptube', name: '팝튜브', word: '뽁', hint: '늘렸다 놓아요' },
  { id: 'sequin', name: '스팽글', word: '쓱', hint: '쓱 훑어 뒤집어요' },
  { id: 'magnet', name: '자석 볼', word: '철컥', hint: '굴려서 붙여요' },
  { id: 'spring', name: '스프링', word: '보잉', hint: '당겼다 놓아요' },
  { id: 'gear', name: '톱니 기어', word: '드르륵', hint: '맞물린 기어를 돌려요' },
  { id: 'ratchet', name: '돌림쇠', word: '틱', hint: '톱니를 돌려 보세요' },
  { id: 'spinner', name: '회전 휠', word: '드르륵', hint: '튕겨서 돌려요' },
  { id: 'zipper', name: '지퍼', word: '쓱', hint: '좌우로 당겨요' },
];

const ITEM_OF = Object.fromEntries(FIDGET_ITEMS.map((it) => [it.id, it]));

/* 한 줄에 [id, 너비 비율] — 2열 5줄. 지퍼는 손잡이를 끌 여유를 조금 더 준다. */
const ROWS = [
  [['switch', 0.5], ['dome', 0.5]],
  [['poptube', 0.5], ['sequin', 0.5]],
  [['magnet', 0.5], ['spring', 0.5]],
  [['gear', 0.46], ['ratchet', 0.54]],
  [['spinner', 0.46], ['zipper', 0.54]],
];

/* 스팽글 판 — 원 안에 격자로 박힌 스팽글 수 */
const SEQ_COLS = 8;
const SEQ_ROWS = 7;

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
    this.t = 0;
    this.cells = {};
    this.active = new Map();
    this.reset();
  }

  reset() {
    if (!Number.isFinite(this.t)) this.t = 0;
    this.touches = 0;
    this.active.clear();
    this.sw = { on: false, p: 0, v: 0, flash: 0 };
    this.dome = { down: false, d: 0, v: 0, flash: 0 };
    this.ratchet = { a: 0, v: 0, notch: 0, dragging: false, flash: 0, lastTick: 0 };
    this.spin = { a: 0, w: 0, flash: 0, passes: 0 };
    this.zip = { p: 0, dragging: false, start: 0, startP: 0, back: -1, lastZip: 0, flashBy: 0, track: this._track };
    /* v1.6.2 신규 5종 */
    this.tube = { s: 1, v: 0, dragging: false, flash: 0, lastPop: 0, pops: 0 };
    this.sequin = {
      cells: null, dragging: false, flipped: 0, lastBrush: 0, flash: 0,
      trail: [],
    };
    this.magnet = {
      x: 0, y: 0, vx: 0, vy: 0, r: 8, dragging: false, held: true,
      target: -1, flash: 0, clacks: 0, posts: [],
    };
    this.spring = { stretch: 0, v: 0, dragging: false, flash: 0, lastTick: 0 };
    this.gear = { a: 0, w: 0, dragging: false, flash: 0, tooth: 0, lastTick: 0 };
    this.calls = { switch: 0, tick: 0, zip: 0, press: 0, pop: 0, spin: 0, tube: 0, sequin: 0, magnet: 0, boing: 0, gear: 0 };
    this.lastWord = '';
    this.lastItem = '';
    this._seqKey = '';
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
    const pad = clamp(Math.min(w, h) * 0.032, 9, 18);
    const gap = clamp(Math.min(w, h) * 0.020, 5, 12);
    const top = pad + (this.hudPad || 0);
    const avail = Math.max(200, h - top - pad);
    const rows = ROWS.length;
    const ch = (avail - gap * (rows - 1)) / rows;
    this.pad = pad;
    this.gap = gap;
    this.rowH = ch;
    const cells = {};
    ROWS.forEach((row, ri) => {
      const y = top + ri * (ch + gap);
      const inner = w - pad * 2 - gap * (row.length - 1);
      let x = pad;
      for (const [id, wt] of row) {
        const cw = inner * wt;
        cells[id] = { x, y, w: cw, h: ch };
        x += cw + gap;
      }
    });
    this.cells = cells;
    const z = cells.zipper;
    if (z) {
      this._track = { x: z.x + 30, y: z.y + z.h * 0.62, w: z.w - 60 };
      this.zip.track = this._track;
    }
    this._placeMagnets();
    this._gKey = '';
  }

  /* ── 자석 볼 판 — 네 모서리에 자석 기둥, 공은 판 가운데서 시작 ── */
  _placeMagnets() {
    const c = this.cells.magnet;
    if (!c) return;
    const m = this.magnet;
    const inset = Math.min(c.w, c.h) * 0.20;
    const pr = Math.max(4, Math.min(c.w, c.h) * 0.075);
    m.r = Math.max(6, Math.min(c.w, c.h) * 0.115);
    m.posts = [
      { x: c.x + inset, y: c.y + c.h * 0.42, r: pr },
      { x: c.x + c.w - inset, y: c.y + c.h * 0.42, r: pr },
      { x: c.x + c.w * 0.5, y: c.y + c.h * 0.80, r: pr },
    ];
    if (!this._magPlaced) {
      m.x = c.x + c.w * 0.5;
      m.y = c.y + c.h * 0.56;
      m.held = false;
      m.target = -1;
      this._magPlaced = true;
    } else {
      m.x = clamp(m.x, c.x + m.r, c.x + c.w - m.r);
      m.y = clamp(m.y, c.y + m.r, c.y + c.h - m.r);
    }
  }

  /* ── 좌표 · 판정 ─────────────────────────────────── */
  centerOf(id) {
    const c = this.cells[id];
    if (!c) return { x: 0, y: 0, r: 0 };
    if (id === 'zipper') return { x: c.x + c.w / 2, y: c.y + c.h * 0.52, r: Math.min(c.w, c.h) * 0.3 };
    if (id === 'magnet') return { x: this.magnet.x, y: this.magnet.y, r: this.magnet.r * 2 };
    if (id === 'gear') return { x: c.x + c.w * 0.40, y: c.y + c.h * 0.56, r: Math.min(c.w, c.h) * 0.3 };
    if (id === 'poptube') return { x: c.x + c.w / 2, y: c.y + c.h * 0.52, r: Math.min(c.w, c.h) * 0.28 };
    if (id === 'sequin') return { x: c.x + c.w / 2, y: c.y + c.h * 0.56, r: Math.min(c.w, c.h) * 0.3 };
    if (id === 'spring') return { x: c.x + c.w / 2, y: c.y + c.h * 0.62, r: Math.min(c.w, c.h) * 0.3 };
    return { x: c.x + c.w / 2, y: c.y + c.h * 0.5, r: Math.min(c.w, c.h) * 0.34 };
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
    for (const it of FIDGET_ITEMS) {
      if (it.id === 'zipper') continue;
      const c = this.cells[it.id];
      if (!c) continue;
      if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) return it.id;
    }
    return null;
  }

  /* ── 스팽글 격자 ─────────────────────────────────── */
  _seqGrid() {
    const s = this.sequin;
    if (s.cells && this._seqKey === `${Math.round(this.w)}x${Math.round(this.h)}`) return s.cells;
    const arr = new Array(SEQ_COLS * SEQ_ROWS);
    for (let j = 0; j < SEQ_ROWS; j++) {
      for (let i = 0; i < SEQ_COLS; i++) {
        const nx = (i + 0.5) / SEQ_COLS * 2 - 1;
        const ny = (j + 0.5) / SEQ_ROWS * 2 - 1;
        arr[j * SEQ_COLS + i] = {
          nx, ny,
          inside: nx * nx + ny * ny <= 1.02,
          back: 0,          // 0 = 앞면(핑크), 1 = 뒷면(실버)
          t: 0,             // 0..1 뒤집힘 진행
        };
      }
    }
    // 가운데 하트 모양으로 한 번 뒤집어 둔다 (레퍼런스처럼 무늬가 보이게)
    for (const q of arr) {
      const hx = q.nx * 1.18, hy = q.ny * 1.18 + 0.12;
      const heart = (hx * hx + hy * hy - 0.24) ** 3 - hx * hx * hy * hy * 0.9 <= 0;
      if (q.inside && heart) { q.back = 1; q.t = 1; }
    }
    s.cells = arr;
    this._seqKey = `${Math.round(this.w)}x${Math.round(this.h)}`;
    return arr;
  }

  flipSequinAt(x, y) {
    const c = this.cells.sequin;
    if (!c) return 0;
    const arr = this._seqGrid();
    const cx = c.x + c.w / 2;
    const cy = c.y + c.h * 0.56;
    const R = Math.min(c.w, c.h) * 0.40;
    const br = R * 0.44;
    let n = 0;
    for (const q of arr) {
      if (!q.inside) continue;
      const qx = cx + q.nx * R;
      const qy = cy + q.ny * R;
      if ((qx - x) ** 2 + (qy - y) ** 2 <= br * br) {
        q.back = q.back ? 0 : 1;
        this.sequin.flipped += 1;
        n += 1;
      }
    }
    if (n) {
      this.sequin.flash = 1;
      this.sequin.trail.push({ x, y, born: this.t });
      if (this.sequin.trail.length > 6) this.sequin.trail.shift();
      const now = performance.now();
      if (now - this.sequin.lastBrush > 70) {
        this.sequin.lastBrush = now;
        this.bump('sequin');
        this.sound('sequin', 0.7 + Math.min(0.6, n * 0.06));
        this.emit('sequin', { x, y, power: 0.5 });
        this.haptic?.('sequin');
      }
    }
    return n;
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
    } else if (id === 'poptube') {
      const st = this.active.get(pid);
      this.tube.dragging = true;
      st.y0 = y;
      st.s0 = this.tube.s;
      this.tube.v = 0;
    } else if (id === 'sequin') {
      this.sequin.dragging = true;
      this.flipSequinAt(x, y);
    } else if (id === 'magnet') {
      const st = this.active.get(pid);
      this.magnet.dragging = true;
      this.magnet.held = false;
      this.magnet.target = -1;
      this.magnet.vx = 0;
      this.magnet.vy = 0;
      st.t0 = performance.now();
      st.x0 = this.magnet.x;
      st.y0 = this.magnet.y;
    } else if (id === 'spring') {
      const st = this.active.get(pid);
      this.spring.dragging = true;
      st.y0 = y;
      st.s0 = this.spring.stretch;
      this.spring.v = 0;
    } else if (id === 'gear') {
      this.gear.dragging = true;
      const st = this.active.get(pid);
      st.a0 = Math.atan2(y - c.y, x - c.x) - this.gear.a;
      this.gear.w = 0;
    }
    this.haptic?.({
      switch: 'flip', dome: 'press', ratchet: 'tick', spinner: 'spin', zipper: 'zip',
      poptube: 'tube', sequin: 'sequin', magnet: 'magnet', spring: 'boing', gear: 'gear',
    }[id] || 'tick');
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
    } else if (id === 'poptube') {
      const c = this.cells.poptube;
      const span = Math.max(40, c.h * 0.46);
      const next = clamp(st.s0 + (y - st.y0) / span, 1, 1.42);
      // 늘이는 동안에도 이빨이 톡톡 벌어지는 소리
      if (Math.abs(next - this.tube.s) > 0.055) {
        const now = performance.now();
        if (now - this.tube.lastPop > 90) {
          this.tube.lastPop = now;
          this.tube.pops += 1;
          this.sound('tube', clamp(0.5 + (next - 1) * 1.4, 0.4, 1.2), 1);
          this.haptic?.('tube');
          this.emit('tube', { x: c.x + c.w / 2, y: c.y + c.h * 0.3, power: 0.5 });
        }
      }
      this.tube.s = next;
    } else if (id === 'sequin') {
      this.flipSequinAt(x, y);
    } else if (id === 'magnet') {
      const now = performance.now();
      const dt = Math.max(0.008, (now - (st.t0 || now)) / 1000);
      this.magnet.vx = (x - this.magnet.x) / dt;
      this.magnet.vy = (y - this.magnet.y) / dt;
      this.magnet.x = x;
      this.magnet.y = y;
      st.t0 = now;
    } else if (id === 'spring') {
      const c = this.cells.spring;
      const span = Math.max(40, c.h * 0.40);
      const next = clamp(st.s0 + (y - st.y0) / span, 0, 0.85);
      if (next - this.spring.stretch > 0.03) {
        const now = performance.now();
        if (now - this.spring.lastTick > 110) {
          this.spring.lastTick = now;
          this.sound('tube', 0.45, 1);
          this.haptic?.('tube');
        }
      }
      this.spring.stretch = next;
    } else if (id === 'gear') {
      const c = this.centerOf(id);
      const a = Math.atan2(y - c.y, x - c.x);
      let target = a - st.a0;
      let d = target - this.gear.a;
      while (d > Math.PI) { target -= TAU; d = target - this.gear.a; }
      while (d < -Math.PI) { target += TAU; d = target - this.gear.a; }
      this.gear.a = target;
      this.gear.w = d;
      this.checkTooth();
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
    } else if (id === 'poptube') {
      this.tube.dragging = false;
      const s0 = this.tube.s;
      this.tube.v = 0;
      this.tube.flash = 1;
      this.bump('tube');
      // 놓으면 이빨이 우르르 접히며 뽁뽁 — 늘어난 만큼 더 많이 운다
      const n = clamp(Math.round(2 + (s0 - 1) * 8), 2, 6);
      for (let i = 0; i < n; i++) {
        setTimeout(() => {
          try {
            this.sound('tube', clamp(1.1 - i * 0.12, 0.4, 1.3), 1);
            this.emit('tube', { x: c.x, y: c.y - i * 4, power: 0.6 });
          } catch (e) { /* noop */ }
        }, i * 46);
      }
      this.haptic?.('tube');
    } else if (id === 'sequin') {
      this.sequin.dragging = false;
      if (this.sequin.flipped > 0) {
        this.bump('sequin');
        this.sound('sequin', 1);
        this.emit('sequin', { x: c.x, y: c.y, power: 0.8 });
      }
    } else if (id === 'magnet') {
      this.magnet.dragging = false;
      this.magnet.vx = clamp(this.magnet.vx * 0.06, -900, 900);
      this.magnet.vy = clamp(this.magnet.vy * 0.06, -900, 900);
      this.magnet.held = false;
      this.magnet.target = -1;
    } else if (id === 'spring') {
      this.spring.dragging = false;
      this.spring.v = 0;
      if (this.spring.stretch > 0.05) {
        this.bump('boing');
        this.sound('boing', clamp(0.6 + this.spring.stretch, 0.5, 1.3));
        this.emit('boing', { x: c.x, y: c.y, power: 0.9 });
        this.spring.flash = 1;
        this.haptic?.('boing');
      }
    } else if (id === 'gear') {
      this.gear.dragging = false;
      const w0 = this.gear.w;
      if (Math.abs(w0) < 0.04) this.gear.w = 0;
      else {
        this.bump('gear');
        this.sound('gear', clamp(Math.abs(w0) * 16, 0.4, 1.2));
        this.emit('gear', { x: c.x, y: c.y, power: 0.7 });
        this.haptic?.('gear');
      }
    }
    return true;
  }

  cancelAll() {
    this.active.clear();
    this.ratchet.dragging = false;
    this.zip.dragging = false;
    this.dome.down = false;
    this.tube.dragging = false;
    this.sequin.dragging = false;
    this.magnet.dragging = false;
    this.spring.dragging = false;
    this.gear.dragging = false;
  }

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

  /* 톱니 기어 — 이 하나 넘어갈 때마다 아주 짧은 틱 */
  checkTooth() {
    const tooth = Math.round(this.gear.a / (TAU / NOTCHES));
    if (tooth === this.gear.tooth) return false;
    const moved = Math.abs(tooth - this.gear.tooth);
    this.gear.tooth = tooth;
    this.gear.flash = 1;
    const now = performance.now();
    if (now - this.gear.lastTick > 26) {
      this.gear.lastTick = now;
      this.sound('gear', clamp(0.5 + Math.min(0.6, moved * 0.2), 0.4, 1.1));
      this.haptic?.('gear');
      const c = this.centerOf('gear');
      this.emit('gear', { x: c.x + c.r * 0.8, y: c.y - c.r * 0.5, power: 0.4 });
    }
    return true;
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

  sound(kind, power, n) {
    const a = this.audio;
    if (!a) return;
    try {
      if (kind === 'switch' && a.fidgetSwitch) { a.fidgetSwitch(power > 0.9); this.calls.switch += 1; }
      else if (kind === 'tick' && a.fidgetTick) { a.fidgetTick(power); this.calls.tick += 1; }
      else if (kind === 'zip' && a.fidgetZip) { a.fidgetZip(power); this.calls.zip += 1; }
      else if (kind === 'press' && a.fidgetPress) { a.fidgetPress(); this.calls.press += 1; }
      else if (kind === 'pop' && a.fidgetPop) { a.fidgetPop(); this.calls.pop += 1; }
      else if (kind === 'spin' && a.fidgetSpin) { a.fidgetSpin(power); this.calls.spin += 1; }
      else if (kind === 'tube' && a.fidgetTubePop) { a.fidgetTubePop(n || 1, power); this.calls.tube += 1; }
      else if (kind === 'sequin' && a.fidgetSequin) { a.fidgetSequin(power); this.calls.sequin += 1; }
      else if (kind === 'magnet' && a.fidgetMagnet) { a.fidgetMagnet(power); this.calls.magnet += 1; }
      else if (kind === 'boing' && a.fidgetBoing) { a.fidgetBoing(power); this.calls.boing += 1; }
      else if (kind === 'gear' && a.fidgetGear) { a.fidgetGear(power); this.calls.gear += 1; }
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
    this.t += d;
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

    // ── 팝튜브 — 놓으면 스프링처럼 원래 길이로 돌아온다
    if (!this.tube.dragging) {
      this.tube.v += (1 - this.tube.s) * 420 * d;
      this.tube.v *= Math.exp(-9 * d);
      this.tube.s = clamp(this.tube.s + this.tube.v * d, 0.99, 1.45);
      if (Math.abs(this.tube.s - 1) < 0.002 && Math.abs(this.tube.v) < 0.01) {
        this.tube.s = 1;
        this.tube.v = 0;
      }
    }
    this.tube.flash = Math.max(0, this.tube.flash - d * 2.6);

    // ── 스팽글 — 뒤집힘 애니메이션 + 흔적
    const seq = this.sequin;
    const cellsS = this._seqGrid();
    for (const q of cellsS) {
      const goal = q.back ? 1 : 0;
      if (q.t !== goal) {
        const step = d * 6.5;
        q.t = q.t < goal ? Math.min(goal, q.t + step) : Math.max(goal, q.t - step);
      }
    }
    seq.flash = Math.max(0, seq.flash - d * 2.4);
    for (let i = seq.trail.length - 1; i >= 0; i--) {
      if (this.t - seq.trail[i].born > 0.36) seq.trail.splice(i, 1);
    }

    // ── 자석 볼 — 관성 + 자석 끌림
    const m = this.magnet;
    const cM = this.cells.magnet;
    if (cM && !m.dragging) {
      if (m.held) {
        if (m.target >= 0 && m.posts[m.target]) {
          const p = m.posts[m.target];
          m.x += (p.x - m.x) * Math.min(1, d * 18);
          m.y += (p.y - m.y) * Math.min(1, d * 18);
        }
      } else {
        m.x += m.vx * d;
        m.y += m.vy * d;
        const damp = Math.exp(-3.4 * d);
        m.vx *= damp;
        m.vy *= damp;
        // 가장 가까운 기둥이 잡아당긴다
        let best = -1;
        let bestD = 1e9;
        for (let i = 0; i < m.posts.length; i++) {
          const p = m.posts[i];
          const dd = Math.hypot(p.x - m.x, p.y - m.y);
          if (dd < bestD) { bestD = dd; best = i; }
        }
        if (best >= 0) {
          const p = m.posts[best];
          const dx = p.x - m.x;
          const dy = p.y - m.y;
          const dist = Math.max(12, Math.hypot(dx, dy));
          const pull = 5200 / (dist * dist);
          m.vx += (dx / dist) * pull * d;
          m.vy += (dy / dist) * pull * d;
          if (dist < p.r + m.r * 0.85) {
            // 철컥 — 붙었다
            m.x = p.x;
            m.y = p.y;
            m.vx = 0;
            m.vy = 0;
            m.held = true;
            m.target = best;
            m.flash = 1;
            m.clacks += 1;
            this.bump('magnet');
            this.sound('magnet', 1);
            this.emit('magnet', { x: p.x, y: p.y, power: 1 });
            this.haptic?.('magnet');
          }
        }
        // 판 밖으로 나가지 않게
        if (m.x < cM.x + m.r) { m.x = cM.x + m.r; m.vx = Math.abs(m.vx) * 0.45; }
        if (m.x > cM.x + cM.w - m.r) { m.x = cM.x + cM.w - m.r; m.vx = -Math.abs(m.vx) * 0.45; }
        if (m.y < cM.y + m.r) { m.y = cM.y + m.r; m.vy = Math.abs(m.vy) * 0.45; }
        if (m.y > cM.y + cM.h - m.r) { m.y = cM.y + cM.h - m.r; m.vy = -Math.abs(m.vy) * 0.45; }
      }
    }
    m.flash = Math.max(0, m.flash - d * 2.2);

    // ── 스프링 — 놓으면 보잉 하고 감쇠 진동
    if (!this.spring.dragging) {
      this.spring.v += (0 - this.spring.stretch) * 230 * d;
      this.spring.v *= Math.exp(-2.6 * d);
      this.spring.stretch += this.spring.v * d;
      if (this.spring.stretch < -0.12) { this.spring.stretch = -0.12; this.spring.v = Math.abs(this.spring.v) * 0.4; }
      if (this.spring.stretch > 1) { this.spring.stretch = 1; this.spring.v = -Math.abs(this.spring.v) * 0.4; }
      if (Math.abs(this.spring.stretch) < 0.002 && Math.abs(this.spring.v) < 0.01) {
        this.spring.stretch = 0;
        this.spring.v = 0;
      }
    }
    this.spring.flash = Math.max(0, this.spring.flash - d * 1.8);

    // ── 톱니 기어 — 관성
    if (this.gear.w) {
      this.gear.a += this.gear.w;
      this.gear.w *= Math.exp(-3.2 * d);
      if (Math.abs(this.gear.w) < 0.004) this.gear.w = 0;
      else this.checkTooth();
    }
    this.gear.flash = Math.max(0, this.gear.flash - d * 2.6);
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

    for (const it of FIDGET_ITEMS) this._slot(ctx, it.id);
    this._drawSwitch(ctx);
    this._drawDome(ctx);
    this._drawPopTube(ctx);
    this._drawSequin(ctx);
    this._drawMagnet(ctx);
    this._drawSpring(ctx);
    this._drawGear(ctx);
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
    const r = Math.min(16, c.h * 0.2);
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
    const cy = c.y + c.h * 0.56;
    const bw = Math.min(c.w * 0.74, 190);
    const bh = Math.min(c.h * 0.36, 76);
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
    ctx.fillText(this.sw.on ? 'ON' : 'OFF', cx, cy + bh * 1.05);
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
    const cy = c.y + c.h * 0.56;
    const r = Math.min(c.w, c.h) * 0.30;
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

  /* v1.6.2 — 팝튜브: 주름관을 세로로 늘이면 이빨이 벌어지고, 놓으면 뽁뽁 접힌다 */
  _drawPopTube(ctx) {
    const c = this.cells.poptube;
    if (!c) return;
    const cx = c.x + c.w / 2;
    const s = this.tube.s;
    const base = Math.min(c.h * 0.66, c.w * 0.72);
    const H = base * s;
    const top = c.y + c.h * 0.62 - H / 2;
    const tw = Math.min(c.w * 0.20, 34);   // 홀쭉한 주름관
    // 접지 그림자
    softShadow(ctx, cx, top + H + 5, tw * 0.86, 6, 0.15);
    // 몸통 — 위아래가 둥근 막대
    const g = ctx.createLinearGradient(cx - tw / 2, 0, cx + tw / 2, 0);
    g.addColorStop(0, '#eb9db8');
    g.addColorStop(0.24, '#ffd9e5');
    g.addColorStop(0.5, '#fff5f9');
    g.addColorStop(0.76, '#ffc9da');
    g.addColorStop(1, '#e792ae');
    roundRect(ctx, cx - tw / 2, top, tw, H, tw * 0.45);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // 주름 — 늘어난 만큼 간격이 벌어진다. 마루(밝은 호)와 골(그늘 호)을 번갈아 그어 아코디언처럼
    const N = 8;
    const inset = tw * 0.30;
    const seg = (H - inset * 2) / N;
    for (let i = 0; i <= N; i++) {
      const y = top + inset + seg * i;
      const sag = Math.max(1.8, Math.min(tw * 0.20, seg * 0.22));
      // 골 — 아래로 볼록한 그늘
      ctx.strokeStyle = 'rgba(198,120,152,0.34)';
      ctx.lineWidth = Math.max(1.4, tw * 0.055);
      ctx.beginPath();
      ctx.ellipse(cx, y, tw * 0.49, sag, 0, 0, Math.PI);
      ctx.stroke();
      // 마루 — 바로 위의 밝은 호
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = Math.max(1, tw * 0.038);
      ctx.beginPath();
      ctx.ellipse(cx, y - sag * 0.62, tw * 0.42, sag * 0.72, 0, 0, Math.PI);
      ctx.stroke();
      // 양 옆이 살짝 오므라드는 결
      if (i < N) {
        ctx.strokeStyle = 'rgba(214,140,166,0.22)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(cx - tw * 0.47, y + sag * 0.4);
        ctx.lineTo(cx - tw * 0.44, y + seg * 0.72);
        ctx.moveTo(cx + tw * 0.47, y + sag * 0.4);
        ctx.lineTo(cx + tw * 0.44, y + seg * 0.72);
        ctx.stroke();
      }
    }
    // 양 끝 — 살짝 오므라든 마개
    for (const [y, k] of [[top + tw * 0.22, 1], [top + H - tw * 0.22, 1]]) {
      const cap = ctx.createRadialGradient(cx - tw * 0.16, y - tw * 0.14, tw * 0.04, cx, y, tw * 0.52);
      cap.addColorStop(0, '#fffafc');
      cap.addColorStop(1, '#eeb2c7');
      ctx.beginPath();
      ctx.ellipse(cx, y, tw * 0.40 * k, tw * 0.20, 0, 0, TAU);
      ctx.fillStyle = cap;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    if (this.tube.flash > 0) {
      ctx.beginPath();
      ctx.ellipse(cx, top + H + tw * 0.5, tw * (0.8 + (1 - this.tube.flash) * 0.6),
        tw * 0.20, 0, 0, TAU);
      ctx.strokeStyle = `rgba(240,160,192,${0.45 * this.tube.flash})`;
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }
  }

  /* v1.6.2 — 스팽글: 쓱 훑으면 하나씩 뒤집혀 색이 바뀐다 */
  _drawSequin(ctx) {
    const c = this.cells.sequin;
    if (!c) return;
    const cx = c.x + c.w / 2;
    const cy = c.y + c.h * 0.56;
    const R = Math.min(c.w, c.h) * 0.38;
    // 판
    const patch = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.1, cx, cy, R * 1.05);
    patch.addColorStop(0, '#fffafd');
    patch.addColorStop(0.7, '#f7edf6');
    patch.addColorStop(1, '#e6d9ef');
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TAU);
    ctx.fillStyle = patch;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.98, 0, TAU);
    ctx.clip();
    const arr = this._seqGrid();
    const stepX = (R * 2) / SEQ_COLS;
    const stepY = (R * 2) / SEQ_ROWS;
    const sq = Math.min(stepX, stepY) * 0.46;
    for (const q of arr) {
      if (!q.inside) continue;
      const x = cx + q.nx * R;
      const y = cy + q.ny * R;
      // t 0 → 앞면(핑크), 1 → 뒷면(실버 블루)
      const f = q.t;
      const flip = Math.cos(f * Math.PI);        // 1 → -1
      const ry = sq * Math.max(0.12, Math.abs(flip));
      const back = f > 0.5;
      const g2 = ctx.createLinearGradient(x - sq, y - sq, x + sq, y + sq);
      if (back) {
        g2.addColorStop(0, '#dce9ff');
        g2.addColorStop(0.5, '#f4f9ff');
        g2.addColorStop(1, '#b9cdf0');
      } else {
        g2.addColorStop(0, '#ffd7e6');
        g2.addColorStop(0.5, '#fff2f7');
        g2.addColorStop(1, '#f3aac6');
      }
      ctx.beginPath();
      ctx.ellipse(x, y, sq, ry, 0, 0, TAU);
      ctx.fillStyle = g2;
      ctx.fill();
      ctx.strokeStyle = back ? 'rgba(150,175,215,0.55)' : 'rgba(214,140,168,0.5)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      if (ry > sq * 0.5) {
        ctx.beginPath();
        ctx.ellipse(x - sq * 0.28, y - ry * 0.42, sq * 0.30, ry * 0.22, -0.5, 0, TAU);
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.fill();
      }
    }
    // 훑고 지나간 자리 — 잠깐 빛난다
    for (const tr of this.sequin.trail) {
      const a = clamp(1 - ((Number.isFinite(this.t) ? this.t : 0) - tr.born) / 0.36, 0, 1);
      if (!Number.isFinite(a)) continue;
      const g3 = ctx.createRadialGradient(tr.x, tr.y, 1, tr.x, tr.y, R * 0.34);
      g3.addColorStop(0, `rgba(255,255,255,${0.55 * a})`);
      g3.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g3;
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, R * 0.34, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    // 테두리 링
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TAU);
    ctx.strokeStyle = 'rgba(206,186,224,0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  /* v1.6.2 — 자석 볼: 굴러가다 가까운 기둥에 철컥 붙는다 */
  _drawMagnet(ctx) {
    const c = this.cells.magnet;
    if (!c) return;
    const m = this.magnet;
    // 기둥
    for (let i = 0; i < m.posts.length; i++) {
      const p = m.posts[i];
      softShadow(ctx, p.x, p.y + p.r * 0.9, p.r * 0.9, p.r * 0.35, 0.16);
      const g = ctx.createRadialGradient(p.x - p.r * 0.3, p.y - p.r * 0.35, p.r * 0.12, p.x, p.y, p.r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.55, '#e7e9f2');
      g.addColorStop(1, '#b9bfd2');
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, TAU);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      // 자석 극 색 — 붉은 점 / 푸른 점
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 0.38, 0, TAU);
      ctx.fillStyle = i % 2 ? '#8fc2ee' : '#f0a3ae';
      ctx.fill();
    }
    // 끌리는 결 — 공 가까운 기둥과 옅은 점선
    if (m.target >= 0 && m.posts[m.target]) {
      const p = m.posts[m.target];
      const a = clamp(0.35 + m.flash * 0.5, 0, 0.8);
      ctx.save();
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = `rgba(190,160,230,${a})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(m.x, m.y);
      ctx.stroke();
      ctx.restore();
    }
    // 공
    const r = m.r;
    softShadow(ctx, m.x, m.y + r * 0.95, r * 0.9, r * 0.35, 0.2);
    const bg = ctx.createRadialGradient(m.x - r * 0.34, m.y - r * 0.4, r * 0.1, m.x, m.y, r * 1.05);
    bg.addColorStop(0, '#ffffff');
    bg.addColorStop(0.42, '#dfe4f2');
    bg.addColorStop(0.78, '#a9b3cd');
    bg.addColorStop(1, '#7d89a8');
    ctx.beginPath();
    ctx.arc(m.x, m.y, r, 0, TAU);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // 금속 하이라이트
    ctx.beginPath();
    ctx.ellipse(m.x - r * 0.32, m.y - r * 0.38, r * 0.30, r * 0.17, -0.55, 0, TAU);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fill();
    if (m.flash > 0) {
      ctx.beginPath();
      ctx.arc(m.x, m.y, r * (1.5 + (1 - m.flash) * 0.7), 0, TAU);
      ctx.strokeStyle = `rgba(170,200,245,${0.55 * m.flash})`;
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }
  }

  /* v1.6.2 — 스프링: 당기면 늘어나고 놓으면 보잉 */
  _drawSpring(ctx) {
    const c = this.cells.spring;
    if (!c) return;
    const cx = c.x + c.w / 2;
    const barY = c.y + c.h * 0.26;
    const barW = Math.min(c.w * 0.50, 92);
    const L0 = Math.min(c.h * 0.40, 96);
    const L = Math.max(12, L0 * (1 + this.spring.stretch));
    const r = Math.min(c.w * 0.145, 22);
    // 위 고정대
    roundRect(ctx, cx - barW / 2, barY - 7, barW, 14, 7);
    const bg = ctx.createLinearGradient(0, barY - 7, 0, barY + 7);
    bg.addColorStop(0, '#f6f1ff');
    bg.addColorStop(1, '#c9b9e6');
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // 코일 — 원을 따라 도는 나선 (앞으로 도는 구간은 진하고 굵게, 뒤로 가는 구간은 옅게)
    const coils = 3.6;
    const steps = Math.round(coils * 16);
    ctx.save();
    ctx.lineCap = 'round';
    // 뒤쪽 반바퀴를 먼저 깔아 겹침 순서를 만든다
    for (const wantFront of [false, true]) {
      for (let i = 0; i < steps; i++) {
        const t0 = (i / steps) * TAU * coils;
        const t1 = ((i + 1) / steps) * TAU * coils;
        const x0 = cx + Math.sin(t0) * r;
        const x1 = cx + Math.sin(t1) * r;
        const front = Math.cos((t0 + t1) * 0.5) > 0;
        if (front !== wantFront) continue;
        const y0 = barY + 6 + (i / steps) * L;
        const y1 = barY + 6 + ((i + 1) / steps) * L;
        // 뒤쪽은 살짝 좁고 흐리게 — 원통에 감긴 느낌
        const k = front ? 1 : 0.82;
        ctx.strokeStyle = front ? 'rgba(146,128,188,0.95)' : 'rgba(180,166,214,0.42)';
        ctx.lineWidth = front ? Math.max(2.6, r * 0.18) : Math.max(1.4, r * 0.11);
        ctx.beginPath();
        ctx.moveTo(cx + (x0 - cx) * k, y0);
        ctx.quadraticCurveTo(cx + (x0 + x1 - 2 * cx) * 0.5 * k * 1.12, (y0 + y1) / 2,
          cx + (x1 - cx) * k, y1);
        ctx.stroke();
        if (front) {
          ctx.strokeStyle = 'rgba(255,255,255,0.6)';
          ctx.lineWidth = Math.max(0.9, r * 0.05);
          ctx.beginPath();
          ctx.moveTo(x0 - 1, y0 - r * 0.05);
          ctx.lineTo(x1 - 1, y1 - r * 0.05);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
    // 끝 손잡이
    const ky = barY + 6 + L + r * 0.5;
    softShadow(ctx, cx, ky + r * 0.5, r * 0.7, r * 0.25, 0.16);
    const kg = ctx.createRadialGradient(cx - r * 0.3, ky - r * 0.35, r * 0.1, cx, ky, r * 0.72);
    kg.addColorStop(0, '#fffdfb');
    kg.addColorStop(0.62, '#ffd9e4');
    kg.addColorStop(1, '#f19cb8');
    ctx.beginPath();
    ctx.arc(cx, ky, r * 0.70, 0, TAU);
    ctx.fillStyle = kg;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (this.spring.flash > 0) {
      ctx.beginPath();
      ctx.arc(cx, ky, r * (1.1 + (1 - this.spring.flash) * 0.6), 0, TAU);
      ctx.strokeStyle = `rgba(190,160,240,${0.5 * this.spring.flash})`;
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
  }

  /* v1.6.2 — 톱니 기어: 큰 기어를 돌리면 작은 기어가 반대로 맞물려 돈다 */
  _drawGear(ctx) {
    const c = this.cells.gear;
    if (!c) return;
    const cy = c.y + c.h * 0.58;
    const r1 = Math.min(c.w * 0.30, c.h * 0.34);
    const r2 = r1 * 0.58;
    const cx1 = c.x + c.w * 0.37;
    const cx2 = cx1 + r1 + r2 * 0.94;
    this.gear.r1 = r1;
    this.gear.cx = cx1;
    this.gear.cy = cy;
    const a1 = this.gear.a;
    const a2 = -this.gear.a * (r1 / r2) + 0.32;
    this._gear(ctx, cx1, cy, r1, 12, a1, ['#dff3ea', '#a8dcc6', '#6fbba0'], this.gear.flash);
    this._gear(ctx, cx2, cy, r2, 9, a2, ['#eae4ff', '#c2b3f0', '#9683d6'], this.gear.flash * 0.7);
  }

  _gear(ctx, cx, cy, r, teeth, a, cols, flash) {
    const tw = r * 0.30;
    const th = r * 0.20;
    ctx.save();
    ctx.translate(cx, cy);
    // 이빨
    for (let i = 0; i < teeth; i++) {
      ctx.save();
      ctx.rotate(a + (i / teeth) * TAU);
      roundRect(ctx, r * 0.86, -tw / 2, th, tw, tw * 0.28);
      ctx.fillStyle = i % 2 ? cols[1] : cols[0];
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }
    // 몸통
    const body = ctx.createRadialGradient(-r * 0.28, -r * 0.32, r * 0.06, 0, 0, r * 0.92);
    body.addColorStop(0, '#ffffff');
    body.addColorStop(0.42, cols[0]);
    body.addColorStop(0.82, cols[1]);
    body.addColorStop(1, cols[2]);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.92, 0, TAU);
    ctx.fillStyle = body;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // 축 구멍
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.34, 0, TAU);
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(140,120,170,0.35)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.16, 0, TAU);
    ctx.fillStyle = 'rgba(160,140,190,0.5)';
    ctx.fill();
    // 살 — 회전이 보이게
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.rotate(a + (i / 3) * TAU);
      roundRect(ctx, -r * 0.06, -r * 0.62, r * 0.12, r * 0.30, r * 0.05);
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    if (flash > 0.02) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * (1.10 + (1 - flash) * 0.14), 0, TAU);
      ctx.strokeStyle = `rgba(150,210,190,${0.45 * flash})`;
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
  }

  _drawRatchet(ctx) {
    const c = this.cells.ratchet;
    if (!c) return;
    const cx = c.x + c.w / 2;
    const cy = c.y + c.h * 0.56;
    const r = Math.min(c.w, c.h) * 0.32;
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
    const cy = c.y + c.h * 0.56;
    const r = Math.min(c.w, c.h) * 0.30;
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
    roundRect(ctx, c.x + 8, c.y + 8, c.w - 16, c.h - 16, 14);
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
    const small = (this.cells.radix || this.cells.switch || {}).w < 130;
    for (const it of FIDGET_ITEMS) {
      const c = this.cells[it.id];
      if (!c) continue;
      ctx.fillStyle = idColor(it.id);
      ctx.font = `800 ${small ? 9 : 10}px system-ui, -apple-system, "Noto Sans KR", sans-serif`;
      ctx.fillText(it.name, c.x + 9, c.y + 14);
      ctx.fillStyle = 'rgba(150,138,166,0.9)';
      ctx.font = `700 ${small ? 7.5 : 8}px system-ui, -apple-system, "Noto Sans KR", sans-serif`;
      ctx.fillText(it.hint, c.x + 9, c.y + 24);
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
      rows: ROWS.length,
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
      /* v1.6.2 신규 5종 */
      tubeS: Math.round(this.tube.s * 100) / 100,
      tubePops: this.tube.pops,
      sequinBack: (this._seqGrid() || []).filter((q) => q.inside && q.back).length,
      sequinFlipped: this.sequin.flipped,
      magnet: {
        x: Math.round(this.magnet.x), y: Math.round(this.magnet.y),
        held: this.magnet.held, target: this.magnet.target, clacks: this.magnet.clacks,
      },
      springStretch: Math.round(this.spring.stretch * 100) / 100,
      gearA: Math.round(this.gear.a * 100) / 100,
      gearW: Math.round(this.gear.w * 100) / 100,
      calls: { ...this.calls },
      lastItem: this.lastItem,
      lastWord: this.lastWord,
      active: this.active.size,
      cellsMin: items.reduce((m, i) => Math.min(m, i.w, i.h), 1e9),
    };
  }
}

const SLOT_TINT = {
  switch: 'rgba(186,236,214,0.55)',
  dome: 'rgba(255,206,220,0.52)',
  poptube: 'rgba(255,214,228,0.55)',
  sequin: 'rgba(240,214,246,0.52)',
  magnet: 'rgba(210,220,246,0.5)',
  spring: 'rgba(224,214,250,0.52)',
  gear: 'rgba(198,236,222,0.5)',
  ratchet: 'rgba(220,206,250,0.55)',
  spinner: 'rgba(196,222,250,0.52)',
  zipper: 'rgba(255,220,232,0.42)',
};

function idColor(id) {
  return {
    switch: 'rgba(96,140,120,0.9)',
    dome: 'rgba(160,96,120,0.9)',
    poptube: 'rgba(168,84,124,0.9)',
    sequin: 'rgba(136,96,150,0.9)',
    magnet: 'rgba(86,104,150,0.9)',
    spring: 'rgba(110,90,160,0.9)',
    gear: 'rgba(70,124,110,0.9)',
    ratchet: 'rgba(104,84,150,0.9)',
    spinner: 'rgba(70,110,150,0.9)',
    zipper: 'rgba(150,90,130,0.9)',
  }[id] || 'rgba(110,96,126,0.9)';
}
