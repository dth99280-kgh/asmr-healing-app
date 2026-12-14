/* choco.js — v1.6.0 4단계 도파민존 ④ 초코 구슬 (구슬·초콜릿 퍼즐)
   쟁반 위 초콜릿 판(3×4) 위로 유리구슬 두 개를 손가락으로 끌어 튕긴다.
   - 빠르게 지나가면 초콜릿이 아그작 갈라지고, 두꺼운 초콜릿은 두 번 만에 파삭 깨진다.
   - 판을 다 깨면 "다 깼다!" → 잠시 뒤 새 판(빈 칸·두꺼운 칸이 매번 다르다)이 깔린다.
   - 가장 빨리 다 깬 시간이 최고 기록. 소리·진동·의성어는 앱(app.js)이 받아 처리한다. */

import { roundRect, clamp, softShadow, ART, rand } from '../draw.js';
import { drawStage } from '../stage.js';

const TAU = Math.PI * 2;
const COLS = 3;
const ROWS = 4;
const CELLS = COLS * ROWS;
const EMPTY_CELLS = 2;        // 한 판에 비어 있는 칸 (매번 다른 자리)
const THICK_COUNT = 4;        // 두 번 때려야 깨지는 두꺼운 초콜릿
const MARBLES = 2;            // 쟁반 위 구슬 수
const CRACK_SPEED = 130;      // 이 속도로 부딪히면 금이 간다 (px/s)
const BREAK_SPEED = 190;      // 이 속도로 부딪히면 깨진다 (px/s)
const NEW_TRAY_MS = 1500;     // 다 깬 뒤 새 판까지
const MAX_SPEED = 2400;
const FRICTION = 1.35;        // 초당 속도 감소 비율(지수) — 클수록 빨리 멈춘다
const WALL_BOUNCE = 0.62;

const MILK = ['#d8a179', '#b9794f'];
const DARK = ['#8b5a45', '#5f3a2c'];
const GLASS = [
  { tint: 'rgba(210,235,255,.95)', deep: 'rgba(150,190,235,.95)', rim: 'rgba(255,255,255,.95)' },
  { tint: 'rgba(255,232,236,.95)', deep: 'rgba(240,170,190,.95)', rim: 'rgba(255,255,255,.95)' },
];

export class ChocoPuzzle {
  constructor({ audio = null, haptic = null, onAction = null, onHud = null, onDone = null } = {}) {
    this.type = 'choco';
    this.name = '초코 구슬';
    this.audio = audio;
    this.haptic = haptic;
    this.onAction = onAction;
    this.onHud = onHud;
    this.onDone = onDone;
    this.w = 0;
    this.h = 0;
    this.hudPad = 50;          // 상단 HUD(점수) 아래에서 시작
    this.active = new Map();   // pid → marble index
    this.reset();
  }

  /* ── 한 판 준비 ─────────────────────────────────── */
  reset() {
    this.completed = 0;
    this.total = 0;            // 지금까지 깬 초콜릿 합계
    this.trayNo = 0;
    this.calls = { crack: 0, break: 0, bounce: 0, flick: 0, done: 0, newtray: 0 };
    this.crumbs = [];
    this.halves = [];
    this.sparks = [];
    this.active.clear();
    this.dragging = false;
    this._hudKey = '';
    this.newTray(true);
  }

  newTray(first = false) {
    this.trayNo += 1;
    this.broken = 0;
    this.done = false;
    this.doneT = -1;
    this.timeSec = 0;
    this.trayBest = null;
    this.lastCrack = 0;
    this.lastFlick = 0;
    this.recentBreaks = [];

    // 빈 칸·두꺼운 칸을 매번 다르게 — 퍼즐이 매번 새롭다
    const idx = Array.from({ length: CELLS }, (_, i) => i);
    for (let i = idx.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    const empty = new Set(idx.slice(0, EMPTY_CELLS));
    const thick = new Set(idx.slice(EMPTY_CELLS, EMPTY_CELLS + THICK_COUNT));
    this.chocolates = [];
    for (let i = 0; i < CELLS; i++) {
      if (empty.has(i)) continue;
      this.chocolates.push({
        i, col: i % COLS, row: (i / COLS) | 0,
        thick: thick.has(i), state: 0,     // 0 온전 · 1 금 감 · 2 깨짐
        shake: 0, hits: 0,
      });
    }
    this.left = this.chocolates.length;
    this.crumbs.length = 0;
    this.halves.length = 0;
    this.sparks.length = 0;
    this.active.clear();
    this.dragging = false;
    this.makeMarbles();
    if (this.w > 20) this.layout();
    if (!first) {
      this.completed += 1;
      this.calls.newtray += 1;
      this.soundNew();
      const c = this.slabCenter();
      this.emit('newtray', { x: c.x, y: c.y, power: 0.7 });
    }
    this.emitHud(true);
  }

  makeMarbles() {
    this.marbles = [];
    for (let i = 0; i < MARBLES; i++) {
      this.marbles.push({
        x: 0, y: 0, vx: 0, vy: 0, r: 15, style: i % GLASS.length,
        held: null, lastT: 0, fx: 0, fy: 0, glow: 0,
      });
    }
    this._placed = false;
  }

  slabCenter() {
    const s = this.tray || { x: 0, y: 0, w: this.w, h: this.h };
    return { x: s.x + s.w / 2, y: s.y + s.h / 2 };
  }

  /* ── 배치 ───────────────────────────────────────── */
  resize(w, h) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this.layout();
  }

  layout() {
    const { w, h } = this;
    if (!(w > 30) || !(h > 30)) return;
    const old = this.tray || null;
    const pad = clamp(Math.min(w, h) * 0.045, 11, 26);
    const availH = h - pad * 2 - 10 - this.hudPad;
    const trayW = w - pad * 2;
    const trayH = Math.min(availH, trayW * 1.34);
    // 무대 위쪽에 두되, 남는 공간의 일부만 위로 띄워 너무 붙지 않게
    this.tray = {
      x: pad, y: pad + 4 + this.hudPad + Math.min(60, Math.max(0, (availH - trayH) * 0.3)),
      w: trayW, h: trayH,
    };
    const inset = clamp(Math.min(trayW, trayH) * 0.055, 8, 18);
    this.slab = {
      x: this.tray.x + inset, y: this.tray.y + inset,
      w: this.tray.w - inset * 2, h: this.tray.h - inset * 2,
    };
    const gap = clamp(Math.min(this.slab.w / COLS, this.slab.h / ROWS) * 0.10, 4, 11);
    const cw = (this.slab.w - gap * (COLS - 1)) / COLS;
    const ch = (this.slab.h - gap * (ROWS - 1)) / ROWS;
    this.cell = { w: cw, h: ch, gap };
    this.cellRects = [];
    for (let i = 0; i < CELLS; i++) {
      const c = i % COLS, r = (i / COLS) | 0;
      this.cellRects.push({
        x: this.slab.x + c * (cw + gap),
        y: this.slab.y + r * (ch + gap),
        w: cw, h: ch,
      });
    }
    const mr = clamp(Math.min(cw, ch) * 0.32, 11, 19);
    if (!this._placed) {
      this._placed = true;
      this.marbles.forEach((m, i) => {
        m.r = mr;
        m.x = this.tray.x + this.tray.w * (i === 0 ? 0.30 : 0.70);
        m.y = this.tray.y + this.tray.h * 0.88;
        m.vx = 0; m.vy = 0;
      });
    } else {
      // 화면 회전·크기 변경 — 쟁반 안 비율을 유지한다
      this.marbles.forEach((m) => {
        m.r = mr;
        const fx = old && old.w > 20 ? clamp((m.x - old.x) / old.w, 0, 1) : 0.5;
        const fy = old && old.h > 20 ? clamp((m.y - old.y) / old.h, 0, 1) : 0.88;
        m.x = clamp(this.tray.x + fx * this.tray.w, this.tray.x + mr, this.tray.x + this.tray.w - mr);
        m.y = clamp(this.tray.y + fy * this.tray.h, this.tray.y + mr, this.tray.y + this.tray.h - mr);
      });
    }
  }

  /* ── 입력 ───────────────────────────────────────── */
  pointerDown(pid, x, y) {
    if (!this.tray) return false;
    if (this.done && this.doneT > 0.45) { this.newTray(false); return true; }
    // 손가락 아래(또는 아주 가까운) 구슬을 집는다. 구슬이 없으면 '빈 배경' — 몰입 모드가 받는다.
    let best = -1;
    let bd = 1e9;
    this.marbles.forEach((m, i) => {
      const d = Math.hypot(x - m.x, y - m.y);
      if (d < bd) { bd = d; best = i; }
    });
    if (best < 0 || bd > Math.max(30, this.marbles[best].r * 2.1)) return false;
    const m = this.marbles[best];
    this.active.set(pid, best);
    m.held = pid;
    m.vx = 0; m.vy = 0;
    m.lastT = performance.now();
    m.fx = x; m.fy = y;
    this.dragging = true;
    this.haptic?.('chocoHit');
    this.soundFlick(0.55);
    this.emit('pick', { x, y, power: 0.4 });
    return true;
  }

  pointerMove(pid, x, y) {
    if (!this.active.has(pid)) return false;
    const m = this.marbles[this.active.get(pid)];
    const now = performance.now();
    const dt = Math.max(8, now - m.lastT) / 1000;
    m.lastT = now;
    const dx = x - m.x;
    const dy = y - m.y;
    const dist = Math.hypot(dx, dy);
    m.vx = clamp(dx / dt, -MAX_SPEED, MAX_SPEED);
    m.vy = clamp(dy / dt, -MAX_SPEED, MAX_SPEED);
    const speed = Math.hypot(m.vx, m.vy);
    // 쟁반 안으로만 — 빠른 끌기는 초콜릿을 지나며 깬다
    const tx = clamp(x, this.tray.x + m.r, this.tray.x + this.tray.w - m.r);
    const ty = clamp(y, this.tray.y + m.r, this.tray.y + this.tray.h - m.r);
    this.sweep(m, m.x, m.y, tx, ty, speed, now);
    m.x = tx; m.y = ty;
    m.fx = tx; m.fy = ty;
    if (speed > 420 && now - this.lastFlick > 190) {
      this.lastFlick = now;
      this.soundFlick(clamp(speed / 1800, 0.25, 1));
      this.emit('flick', { x: tx, y: ty, power: clamp(speed / 1600, 0.2, 1) });
    }
    this.emitHud();
    return true;
  }

  pointerUp(pid) {
    if (!this.active.has(pid)) return false;
    const m = this.marbles[this.active.get(pid)];
    this.active.delete(pid);
    if (m) {
      m.held = null;
      const sp = Math.hypot(m.vx, m.vy);
      if (sp > MAX_SPEED) { m.vx *= MAX_SPEED / sp; m.vy *= MAX_SPEED / sp; }
      if (sp < 40) { m.vx = 0; m.vy = 0; }
    }
    if (!this.active.size) this.dragging = false;
    return true;
  }

  cancelAll() {
    for (const [, i] of this.active) { const m = this.marbles[i]; if (m) m.held = null; }
    this.active.clear();
    this.dragging = false;
  }

  /* ── 충돌·파괴 ──────────────────────────────────── */
  /** (x0,y0)→(x1,y1) 이동을 잘게 나눠 지나간 자리의 초콜릿을 친다 (빠른 끌기에도 빠짐없이) */
  sweep(m, x0, y0, x1, y1, speed, now) {
    const d = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(1, Math.ceil(d / 7));
    for (let s = 1; s <= steps; s++) {
      const x = x0 + ((x1 - x0) * s) / steps;
      const y = y0 + ((y1 - y0) * s) / steps;
      this.impact(m, x, y, speed, now);
    }
  }

  impact(m, x, y, speed, now) {
    if (speed < CRACK_SPEED) return;
    const rr = m.r * 0.82;
    for (const ch of this.chocolates) {
      if (ch.state >= 2) continue;
      const c = this.cellRects[ch.i];
      if (!c) continue;
      const cx = clamp(x, c.x, c.x + c.w);
      const cy = clamp(y, c.y, c.y + c.h);
      if (Math.hypot(x - cx, y - cy) > rr) continue;
      const hard = ch.thick && ch.state === 0;
      if (hard || speed < BREAK_SPEED) {
        if (hard) { this.crack(ch, cx, cy, speed); }
        continue;   // 두꺼운 초콜릿은 첫 타격에 금만 간다
      }
      this.smash(ch, cx, cy, speed, now);
    }
  }

  crack(ch, x, y, speed) {
    ch.state = 1;
    ch.shake = 1;
    ch.hits += 1;
    this.calls.crack += 1;
    this.soundCrack(speed);
    this.haptic?.('chocoCrack');
    this.emit('crack', { x, y, power: clamp(speed / 900, 0.4, 1) });
    this.crumbsFor(x, y, 5, false);
  }

  smash(ch, x, y, speed, now) {
    ch.state = 2;
    ch.shake = 1;
    this.left -= 1;
    this.broken += 1;
    this.total += 1;
    this.calls.break += 1;
    this.soundBreak(speed);
    this.haptic?.('chocoBreak');
    this.emit('break', { x, y, power: clamp(speed / 900, 0.55, 1) });
    // 반토막 두 조각 + 부스러기
    const c = this.cellRects[ch.i];
    if (c) {
      const vx = clamp((x - c.x - c.w / 2) * 1.6, -220, 220);
      const vy = clamp((y - c.y - c.h / 2) * 1.6, -220, 220);
      // 반짝 깨져 흔들리는 작은 초콜릿 조각 4개
      for (let k = 0; k < 4; k++) {
        const big = k === 0;
        const w = c.w * (big ? 0.40 : 0.26 + Math.random() * 0.06);
        const h = c.h * (big ? 0.34 : 0.22 + Math.random() * 0.06);
        const a = (k / 4) * TAU + Math.random() * 0.7;
        this.halves.push({
          x: clamp(x + Math.cos(a) * c.w * 0.16, c.x + w, c.x + c.w - w),
          y: clamp(y + Math.sin(a) * c.h * 0.16, c.y + h, c.y + c.h - h),
          w, h,
          vx: vx + Math.cos(a) * (90 + Math.random() * 120),
          vy: vy + Math.sin(a) * (80 + Math.random() * 110) - 90,
          rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 12,
          t: 0, life: 0.62 + Math.random() * 0.22,
          dark: ch.thick, seed: Math.random(),
        });
      }
    }
    this.crumbsFor(x, y, 12, true);
    this.sparks.push({ x, y, t: 0, r: Math.max(c ? c.w : 30, 26) * 0.9 });
    this.emitHud();
    if (this.left <= 0) this.finishTray();
  }

  crumbsFor(x, y, n, big) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const sp = 40 + Math.random() * (big ? 240 : 130);
      this.crumbs.push({
        x, y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (big ? 60 : 20),
        r: (big ? 1.6 : 1.2) + Math.random() * (big ? 2.6 : 1.7),
        rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 8,
        t: 0, life: 0.55 + Math.random() * 0.5,
        color: Math.random() < 0.5 ? '#8a573d' : '#c08a62',
      });
    }
  }

  finishTray() {
    if (this.done) return;
    this.done = true;
    this.doneT = 0;
    this.trayBest = Math.round(this.timeSec * 10) / 10;
    this.calls.done += 1;
    this.soundDone();
    this.haptic?.('chocoDone');
    const c = this.slabCenter();
    this.emit('done', { x: c.x, y: c.y, power: 1 });
    for (let i = 0; i < 3; i++) this.sparks.push({ x: c.x + rand(-60, 60), y: c.y + rand(-40, 40), t: 0, r: 34 + i * 16 });
    this.emitHud(true);
    if (typeof this.onDone === 'function') {
      try {
        this.onDone({ seconds: this.trayBest, total: this.total, completed: this.completed + 1 });
      } catch (e) { /* noop */ }
    }
  }

  /* ── 소리 ───────────────────────────────────────── */
  soundCrack(speed) {
    try { this.audio?.chocoCrack?.(clamp(speed / 900, 0.4, 1)); } catch (e) { /* noop */ }
  }
  soundBreak(speed) {
    try { this.audio?.chocoBreak?.(clamp(speed / 900, 0.5, 1)); } catch (e) { /* noop */ }
  }
  soundFlick(power) {
    try { this.audio?.chocoFlick?.(power); } catch (e) { /* noop */ }
  }
  soundDone() {
    try { this.audio?.chocoDone?.(); } catch (e) { /* noop */ }
  }
  soundNew() {
    try { this.audio?.chocoNew?.(); } catch (e) { /* noop */ }
  }

  emit(kind, info = {}) {
    if (typeof this.onAction === 'function') {
      try { this.onAction(kind, info); } catch (e) { /* noop */ }
    }
  }

  emitHud(force = false) {
    if (typeof this.onHud !== 'function') return;
    const key = `${this.broken}|${this.completed}|${this.done}|${Math.floor(this.timeSec)}`;
    if (!force && key === this._hudKey) return;
    this._hudKey = key;
    try {
      this.onHud({
        score: this.total, unit: '개', combo: 0, hearts: null, over: false,
        kind: 'choco', seconds: Math.round(this.timeSec * 10) / 10,
        completed: this.completed, left: this.left, done: this.done,
      });
    } catch (e) { /* noop */ }
  }

  /* ── 프레임 ──────────────────────────────────────── */
  update(dt) {
    const d = Math.min(dt, 0.05);
    if (!this.done) this.timeSec += d;
    else if (this.doneT >= 0) {
      this.doneT += d;
      if (this.doneT * 1000 >= NEW_TRAY_MS) { this.doneT = -1; this.newTray(false); }
    }

    // 구슬 — 손을 뗀 뒤에는 관성으로 굴러가고 벽에 부딪혀 튕긴다
    if (this.tray) {
      const t = this.tray;
      for (const m of this.marbles) {
        if (m.held !== null && m.held !== undefined) continue;
        const sp = Math.hypot(m.vx, m.vy);
        if (sp > 1) {
          const decay = Math.exp(-FRICTION * d);
          m.vx *= decay; m.vy *= decay;
          const nx = m.x + m.vx * d;
          const ny = m.y + m.vy * d;
          const now = performance.now();
          this.sweep(m, m.x, m.y, nx, ny, sp, now);
          m.x = nx; m.y = ny;
          let hit = false;
          if (m.x < t.x + m.r) { m.x = t.x + m.r; m.vx = Math.abs(m.vx) * WALL_BOUNCE; hit = true; }
          if (m.x > t.x + t.w - m.r) { m.x = t.x + t.w - m.r; m.vx = -Math.abs(m.vx) * WALL_BOUNCE; hit = true; }
          if (m.y < t.y + m.r) { m.y = t.y + m.r; m.vy = Math.abs(m.vy) * WALL_BOUNCE; hit = true; }
          if (m.y > t.y + t.h - m.r) { m.y = t.y + t.h - m.r; m.vy = -Math.abs(m.vy) * WALL_BOUNCE; hit = true; }
          if (hit && sp > 170 && now - (m.lastBounce || 0) > 120) {
            m.lastBounce = now;
            this.calls.bounce += 1;
            this.haptic?.('chocoBounce');
            try { this.audio?.chocoBounce?.(clamp(sp / 1200, 0.3, 1)); } catch (e) { /* noop */ }
            this.emit('bounce', { x: m.x, y: m.y, power: clamp(sp / 1200, 0.2, 0.8) });
          }
        } else { m.vx = 0; m.vy = 0; }
        m.glow = clamp(m.glow * 0.94 + Math.hypot(m.vx, m.vy) / 2600, 0, 1);
      }
      // 구슬끼리 부딪히면 서로 밀어낸다
      const [a, b] = this.marbles;
      if (a && b) {
        const dx = b.x - a.x, dy = b.y - a.y;
        const dd = Math.hypot(dx, dy) || 1;
        const min = a.r + b.r;
        if (dd < min) {
          const ux = dx / dd, uy = dy / dd;
          const push = (min - dd) / 2;
          a.x -= ux * push; a.y -= uy * push;
          b.x += ux * push; b.y += uy * push;
          const av = a.vx * ux + a.vy * uy;
          const bv = b.vx * ux + b.vy * uy;
          if (av - bv > 60) {
            a.vx += (bv - av) * ux * 0.9; a.vy += (bv - av) * uy * 0.9;
            b.vx += (av - bv) * ux * 0.9; b.vy += (av - bv) * uy * 0.9;
          }
        }
      }
    }

    for (const ch of this.chocolates) if (ch.shake > 0) ch.shake = Math.max(0, ch.shake - d * 3.4);
    for (let i = this.crumbs.length - 1; i >= 0; i--) {
      const p = this.crumbs[i];
      p.t += d;
      p.vy += 620 * d;
      p.x += p.vx * d; p.y += p.vy * d;
      p.rot += p.vr * d;
      if (this.tray && p.y > this.tray.y + this.tray.h - 2) { p.y = this.tray.y + this.tray.h - 2; p.vy *= -0.32; p.vx *= 0.6; }
      if (p.t > p.life) this.crumbs.splice(i, 1);
    }
    for (let i = this.halves.length - 1; i >= 0; i--) {
      const h = this.halves[i];
      h.t += d;
      h.vy += 720 * d;
      h.x += h.vx * d; h.y += h.vy * d;
      h.rot += h.vr * d;
      if (this.tray) {
        const t = this.tray;
        if (h.y > t.y + t.h - h.h * 0.4) { h.y = t.y + t.h - h.h * 0.4; h.vy *= -0.3; h.vx *= 0.6; h.vr *= 0.65; }
        if (h.x < t.x + h.w * 0.4) { h.x = t.x + h.w * 0.4; h.vx = Math.abs(h.vx) * 0.5; }
        if (h.x > t.x + t.w - h.w * 0.4) { h.x = t.x + t.w - h.w * 0.4; h.vx = -Math.abs(h.vx) * 0.5; }
      }
      if (h.t > h.life) this.halves.splice(i, 1);
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      this.sparks[i].t += d;
      if (this.sparks[i].t > 0.5) this.sparks.splice(i, 1);
    }
    this.emitHud();
  }

  /* ── 그리기 ─────────────────────────────────────── */
  draw(ctx) {
    const { w, h } = this;
    if (!(w > 30) || !(h > 30) || !this.tray) return;
    drawStage(ctx, w, h, { variant: ART.variant });
    const t = this.tray;
    const s = this.slab;

    // 쟁반
    ctx.save();
    softShadow(ctx, t.x + t.w / 2, t.y + t.h + 8, t.w * 0.42, 16, 0.16);
    roundRect(ctx, t.x, t.y, t.w, t.h, Math.min(30, t.h * 0.07));
    const g = ctx.createLinearGradient(t.x, t.y, t.x + t.w * 0.35, t.y + t.h);
    g.addColorStop(0, '#fff9f4');
    g.addColorStop(0.5, '#fdeee6');
    g.addColorStop(1, '#f6e2dc');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();

    // 초콜릿 판 바닥 (깨진 자리가 보이는 홈)
    ctx.save();
    roundRect(ctx, s.x - 3, s.y - 3, s.w + 6, s.h + 6, Math.min(22, s.h * 0.06));
    ctx.fillStyle = '#f6e7dc';
    ctx.fill();
    ctx.strokeStyle = 'rgba(196,154,132,.55)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    // 초콜릿 조각들
    for (const ch of this.chocolates) {
      const c = this.cellRects[ch.i];
      if (!c) continue;
      const shake = ch.shake > 0 ? Math.sin(ch.shake * 34) * ch.shake * 2.4 : 0;
      this.drawCell(ctx, c, ch, shake);
    }

    // 부스러기 · 반토막 · 반짝임은 쟁반 안에서만 보인다
    ctx.save();
    roundRect(ctx, t.x + 2, t.y + 2, t.w - 4, t.h - 4, Math.min(28, t.h * 0.06));
    ctx.clip();

    // 부스러기
    for (const p of this.crumbs) {
      const a = clamp(1 - p.t / p.life, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      roundRect(ctx, -p.r, -p.r * 0.8, p.r * 2, p.r * 1.6, p.r * 0.5);
      ctx.fill();
      ctx.restore();
    }

    // 깨져 날아가는 조각들
    for (const hf of this.halves) {
      const k = hf.t / hf.life;
      const a = k < 0.55 ? 1 : clamp((1 - k) / 0.45, 0, 1);
      const pal = hf.dark ? DARK : MILK;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(hf.x, hf.y);
      ctx.rotate(hf.rot);
      const gg = ctx.createLinearGradient(-hf.w / 2, -hf.h / 2, hf.w / 2, hf.h / 2);
      gg.addColorStop(0, pal[0]);
      gg.addColorStop(1, pal[1]);
      roundRect(ctx, -hf.w / 2, -hf.h / 2, hf.w, hf.h, Math.min(6, hf.w * 0.3));
      ctx.fillStyle = gg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,244,236,.5)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.restore();
    }

    // 반짝임
    for (const sp of this.sparks) {
      const k = sp.t / 0.5;
      ctx.save();
      ctx.globalAlpha = (1 - k) * 0.5;
      ctx.strokeStyle = 'rgba(255,255,255,.95)';
      ctx.lineWidth = 2.4 * (1 - k) + 0.6;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r * (0.5 + k), 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();   // 쟁반 클립 끝

    // 구슬
    for (const m of this.marbles) this.drawMarble(ctx, m);

    // 다 깼을 때
    if (this.done) {
      const k = clamp(this.doneT / 0.32, 0, 1);
      ctx.save();
      ctx.globalAlpha = 0.9 * (1 - clamp((this.doneT * 1000 - NEW_TRAY_MS * 0.7) / 400, 0, 1));
      ctx.translate(t.x + t.w / 2, t.y + t.h * 0.46);
      ctx.scale(0.9 + k * 0.1, 0.9 + k * 0.1);
      ctx.fillStyle = 'rgba(255,255,255,.92)';
      const bw = Math.min(t.w * 0.78, 240);
      roundRect(ctx, -bw / 2, -26, bw, 52, 26);
      ctx.fill();
      ctx.fillStyle = '#8a4a34';
      ctx.font = '900 16px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`다 깼다! ${this.trayBest.toFixed(1)}초`, 0, 0);
      ctx.restore();
    }
  }

  drawCell(ctx, c, ch, shake) {
    const pal = ch.thick ? DARK : MILK;
    ctx.save();
    ctx.translate(c.x + c.w / 2 + shake, c.y + c.h / 2);
    const rr = Math.min(10, c.w * 0.18);
    if (ch.state === 2) {
      // 깨진 자리 — 판이 드러난 홈 (초콜릿보다 확실히 어둡게)
      roundRect(ctx, -c.w / 2, -c.h / 2, c.w, c.h, rr);
      ctx.fillStyle = 'rgba(96,62,48,.90)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(64,38,28,.55)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // 위쪽 그늘 + 아래쪽 밝은 턱 — 들어간 홈처럼
      ctx.save();
      roundRect(ctx, -c.w / 2, -c.h / 2, c.w, c.h, rr);
      ctx.clip();
      const ig = ctx.createLinearGradient(0, -c.h / 2, 0, -c.h / 2 + c.h * 0.34);
      ig.addColorStop(0, 'rgba(46,26,18,.55)');
      ig.addColorStop(1, 'rgba(66,40,30,0)');
      ctx.fillStyle = ig;
      ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h * 0.4);
      const lg = ctx.createLinearGradient(0, c.h / 2 - c.h * 0.2, 0, c.h / 2);
      lg.addColorStop(0, 'rgba(255,240,228,0)');
      lg.addColorStop(1, 'rgba(255,240,228,.22)');
      ctx.fillStyle = lg;
      ctx.fillRect(-c.w / 2, c.h / 2 - c.h * 0.22, c.w, c.h * 0.24);
      ctx.restore();
      // 남은 부스러기 알갱이
      ctx.fillStyle = 'rgba(196,160,138,.55)';
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU + ch.i * 1.7;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * c.w * 0.18, Math.sin(a) * c.h * 0.2, Math.min(c.w, c.h) * 0.045, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      return;
    }
    // 초콜릿 몸통
    const g = ctx.createLinearGradient(0, -c.h / 2, 0, c.h / 2);
    g.addColorStop(0, pal[0]);
    g.addColorStop(1, pal[1]);
    roundRect(ctx, -c.w / 2, -c.h / 2, c.w, c.h, rr);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,244,236,.55)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // 윗면 광택
    ctx.save();
    roundRect(ctx, -c.w / 2, -c.h / 2, c.w, c.h, rr);
    ctx.clip();
    const sh = ctx.createLinearGradient(0, -c.h / 2, 0, -c.h * 0.05);
    sh.addColorStop(0, 'rgba(255,255,255,.42)');
    sh.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sh;
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h * 0.5);
    ctx.restore();
    // 견과 콕콕 (두꺼운 초콜릿은 두 알)
    ctx.fillStyle = ch.thick ? 'rgba(255,236,214,.75)' : 'rgba(255,245,232,.55)';
    const dots = ch.thick ? 2 : 3;
    for (let i = 0; i < dots; i++) {
      const a = (i / dots) * TAU + ch.i;
      const dx = Math.cos(a) * c.w * 0.2;
      const dy = Math.sin(a) * c.h * 0.24;
      ctx.beginPath();
      ctx.arc(dx, dy, Math.min(c.w, c.h) * 0.055, 0, TAU);
      ctx.fill();
    }
    // 금 간 자리
    if (ch.state === 1) {
      ctx.strokeStyle = 'rgba(58,32,24,.55)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-c.w * 0.34, -c.h * 0.18);
      ctx.lineTo(-c.w * 0.10, c.h * 0.06);
      ctx.lineTo(c.w * 0.12, -c.h * 0.12);
      ctx.lineTo(c.w * 0.34, c.h * 0.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-c.w * 0.06, -c.h * 0.4);
      ctx.lineTo(c.w * 0.02, -c.h * 0.1);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawMarble(ctx, m) {
    const sp = Math.hypot(m.vx, m.vy);
    const lift = clamp(sp / 1200, 0, 1);
    const st = GLASS[m.style % GLASS.length];
    ctx.save();
    softShadow(ctx, m.x + 1.5, m.y + m.r * 0.62 + lift * 3, m.r * 1.02, m.r * 0.58, 0.22 + lift * 0.08);
    ctx.translate(m.x, m.y - lift * 2.4);
    const g = ctx.createRadialGradient(-m.r * 0.32, -m.r * 0.38, m.r * 0.12, 0, 0, m.r);
    g.addColorStop(0, 'rgba(255,255,255,.98)');
    g.addColorStop(0.5, st.tint);
    g.addColorStop(0.86, st.deep);
    g.addColorStop(1, st.rim);
    ctx.beginPath();
    ctx.arc(0, 0, m.r, 0, TAU);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.9)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // 반사광
    ctx.beginPath();
    ctx.ellipse(-m.r * 0.34, -m.r * 0.42, m.r * 0.3, m.r * 0.2, -0.6, 0, TAU);
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    ctx.fill();
    // 바닥 반사
    ctx.beginPath();
    ctx.ellipse(m.r * 0.2, m.r * 0.42, m.r * 0.34, m.r * 0.14, 0.2, 0, TAU);
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    ctx.fill();
    // 잡고 있을 때 링
    if (m.held !== null && m.held !== undefined) {
      ctx.beginPath();
      ctx.arc(0, 0, m.r + 4.5, 0, TAU);
      ctx.strokeStyle = 'rgba(255,160,190,.85)';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ── 검증용 ─────────────────────────────────────── */
  debug() {
    const t = this.tray || { x: 0, y: 0, w: 0, h: 0 };
    return {
      type: 'choco',
      canvas: [Math.round(this.w), Math.round(this.h)],
      tray: { x: Math.round(t.x), y: Math.round(t.y), w: Math.round(t.w), h: Math.round(t.h) },
      cell: this.cell ? { w: Math.round(this.cell.w), h: Math.round(this.cell.h) } : null,
      cells: this.chocolates.map((c) => {
        const r = this.cellRects ? this.cellRects[c.i] : null;
        return {
          i: c.i, col: c.col, row: c.row, thick: c.thick, state: c.state,
          x: r ? Math.round(r.x) : 0, y: r ? Math.round(r.y) : 0,
          w: r ? Math.round(r.w) : 0, h: r ? Math.round(r.h) : 0,
        };
      }),
      left: this.left,
      broken: this.broken,
      total: this.total,
      thick: this.chocolates.filter((c) => c.thick).length,
      empty: CELLS - this.chocolates.length,
      time: Math.round(this.timeSec * 10) / 10,
      trayBest: this.trayBest,
      done: this.done,
      doneT: this.doneT < 0 ? -1 : Math.round(this.doneT * 1000),
      completed: this.completed,
      trayNo: this.trayNo,
      dragging: this.dragging,
      marbles: this.marbles.map((m) => ({
        x: Math.round(m.x), y: Math.round(m.y), r: Math.round(m.r),
        vx: Math.round(m.vx), vy: Math.round(m.vy), held: m.held === null || m.held === undefined ? null : String(m.held),
      })),
      crumbs: this.crumbs.length,
      halves: this.halves.length,
      calls: { ...this.calls },
    };
  }

  /* 테스트 전용 — 남은 초콜릿을 한 번에 깨서 완료까지 확인한다 */
  forceBreakAll() {
    for (const ch of this.chocolates) {
      if (ch.state >= 2) continue;
      const c = this.cellRects[ch.i];
      this.smash(ch, c.x + c.w / 2, c.y + c.h / 2, 900, performance.now());
    }
    return this.debug();
  }
}

