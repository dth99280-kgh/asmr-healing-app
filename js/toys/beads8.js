/* beads8.js — v1.8.1 새 장난감 「8자 구슬길」
   8자 모양 홈 트랙 위로 구슬 다섯 알이 데굴데굴. 트랙(배경)을 밀어 기울이면 구슬이 그쪽으로
   굴러가고, 구슬을 직접 끌어 옮길 수도 있다. 한 바퀴 돌아 8자의 가운데 구멍으로 떨어지면
   「한 알 보냄」 — 다음 구슬이 이어서 굴러온다.
   · 굴러갈 때마다 트랙 눈금을 지나며 딸깍, 벽에 부딪히면 또각.
   · 기울기는 손을 떼면 스르르 제자리로 돌아온다(스프링). */

import { clamp, rand, createLayer, resizeLayer, softShadow, mulberry } from '../draw.js';

const TAU = Math.PI * 2;
const G = 900;            // px/s²
const FRICTION = 1.35;
const TICKS = 26;         // 트랙 눈금(딸깍) 수

export class BeadTrack {
  constructor({ audio = null, haptic = null, onAction = null, onHud = null, onDone = null } = {}) {
    this.type = 'beadtrack';
    this.name = '구슬길';
    this.audio = audio;
    this.haptic = haptic;
    this.onAction = onAction;
    this.onHud = onHud;
    this.onDone = onDone;
    this.w = 0;
    this.h = 0;
    this.scene = createLayer();
    this.baseKey = '';
    this.active = new Map();
    this.closed = true;
    this.beadCount = 5;
    this.colors = ['#ffc6dd', '#bfe9d8', '#ffe6a8', '#c3dcff', '#e2cdf7'];
    this.rndSeed = 1234;
    this.reset();
  }

  /* 하위 클래스가 채운다 — t(0~1) → {x, y} */
  pathPoint(t) {
    const b = this.board;
    return { x: b.x + b.w * (0.5 + 0.4 * Math.sin(t * TAU)), y: b.y + b.h * 0.5 };
  }

  reset() {
    this.active.clear();
    this.t = 0;
    this.sent = 0;
    this.laps = 0;
    this.holds = 0;
    this.tilt = { x: 0, y: 0 };
    this.tiltV = { x: 0, y: 0 };
    this.tilting = false;
    this.grab = null;
    this.drops = [];
    this.flash = 0;
    this.rndSeed = (Math.random() * 9999) | 0;
    this._layout();
    this._buildPath();
    this._seedBeads();
    this.baseKey = '';
    this._paintScene();
    this._hud();
  }

  _layout() {
    const { w, h } = this;
    const padTop = Math.max(42, h * 0.075);
    const pad = clamp(Math.min(w, h) * 0.06, 12, 30);
    this.board = { x: pad, y: padTop, w: Math.max(1, w - pad * 2), h: Math.max(1, h - padTop - pad * 1.4) };
  }

  resize(w, h) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this._layout();
    this._buildPath();
    this._seedBeads();
    this.baseKey = '';
    this._paintScene();
    this._hud();
  }

  _dpr() { return Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2); }

  _hud() {
    if (typeof this.onHud === 'function') {
      this.onHud({
        kind: this.type, score: this.sent, unit: '알', combo: 0, hearts: null,
        meta: `${this.sent}알 보냈어요 · 트랙을 밀어 기울이거나 구슬을 끌어 보세요`,
      });
    }
  }

  /* ── 트랙 ─────────────────────────────────────────── */
  _buildPath() {
    const b = this.board;
    const N = 260;
    const pts = [];
    if (!(b.w > 20) || !(b.h > 20)) {
      this.pts = [{ x: 0, y: 0 }];
      this.cum = [0];
      this.total = 1;
      this.segLen = 1;
      this.beadR = 8;
      return;
    }
    for (let i = 0; i < N; i++) {
      const p = this.pathPoint(i / N);
      pts.push({ x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 });
    }
    // 닫힌 트랙만 마지막 점에서 첫 점으로 잇는다 (열린 트랙은 그대로 끝)
    const cum = [0];
    let total = 0;
    const last = this.closed ? pts.length : pts.length - 1;
    for (let i = 0; i < last; i++) {
      const a = pts[i];
      const c = this.closed ? pts[(i + 1) % pts.length] : pts[i + 1];
      total += Math.hypot(c.x - a.x, c.y - a.y);
      cum.push(total);
    }
    this.pts = pts;
    this.cum = cum;
    this.total = Math.max(1, total);
    this.segLen = this.total / TICKS;
    this.beadR = clamp(Math.min(this.total / (this.beadCount * 5.6), b.w * 0.055), 8, 17);
  }

  /** 호 길이 비율 s(0~1) → 좌표·접선 */
  _at(s) {
    const pts = this.pts;
    if (!pts || pts.length < 2) return { x: 0, y: 0, tx: 1, ty: 0 };
    const total = this.total;
    const d = ((s % 1) + 1) % 1 * total;
    const cum = this.cum;
    let lo = 0;
    let hi = pts.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] <= d) lo = mid; else hi = mid;
    }
    const a = pts[lo];
    const b = this.closed ? pts[(lo + 1) % pts.length] : pts[Math.min(lo + 1, pts.length - 1)];
    const seg = Math.max(0.0001, (cum[lo + 1] == null ? cum[lo] : cum[lo + 1]) - cum[lo]);
    const k = clamp((d - cum[lo]) / seg, 0, 1);
    const x = a.x + (b.x - a.x) * k;
    const y = a.y + (b.y - a.y) * k;
    const tl = Math.max(0.0001, Math.hypot(b.x - a.x, b.y - a.y));
    return { x, y, tx: (b.x - a.x) / tl, ty: (b.y - a.y) / tl };
  }

  /** 화면 좌표 → 트랙 위 가장 가까운 위치 (s) */
  _project(x, y, near = null) {
    const pts = this.pts;
    let best = -1;
    let bd = Infinity;
    const span = near == null ? 1 : 0.16;
    const from = near == null ? 0 : Math.max(0, near - span / 2);
    const to = near == null ? 1 : Math.min(1, near + span / 2);
    const i0 = Math.floor(from * pts.length);
    const i1 = Math.ceil(to * pts.length);
    for (let i = i0; i <= i1; i++) {
      const p = pts[((i % pts.length) + pts.length) % pts.length];
      const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
      if (d < bd) { bd = d; best = i; }
    }
    if (best < 0) return near == null ? 0 : near;
    let out = (((best % pts.length) + pts.length) % pts.length) / pts.length;
    if (near != null) {
      if (out - near > 0.5) out -= 1;
      else if (near - out > 0.5) out += 1;
    }
    return out;
  }

  /** 구슬에서 가장 먼 판 위의 점 — 기울이기 제스처를 시작할 자리(진단용) */
  _freeSpot() {
    const b = this.board;
    if (!b || !this.beads) return null;
    let best = null;
    let bd = -1;
    for (let i = 1; i <= 8; i++) {
      for (let j = 1; j <= 10; j++) {
        const x = b.x + (b.w * i) / 9;
        const y = b.y + (b.h * j) / 11;
        let m = 1e9;
        for (const bd2 of this.beads) {
          const p = this._at(bd2.s);
          m = Math.min(m, Math.hypot(p.x - x, p.y - y));
        }
        if (m > bd) { bd = m; best = [Math.round(x), Math.round(y)]; }
      }
    }
    return best;
  }

  /** 끌 때 쓰는 투영 — 앞으로는 넉넉히(0.12), 뒤로는 조금만(-0.06) 보고,
     8자 교차점에서 두 갈래가 겹칠 때는 되돌아가는 쪽에 벌점을 준다. */
  _projectToward(x, y, near) {
    const pts = this.pts;
    const n = pts.length;
    const fromS = near - 0.06;
    const toS = near + 0.12;
    const from = Math.floor(fromS * n);
    const to = Math.ceil(toS * n);
    let best = near;
    let bestScore = Infinity;
    for (let k = from; k <= to; k++) {
      const i = ((k % n) + n) % n;
      const p = pts[i];
      let ds = i / n - near;
      if (ds > 0.5) ds -= 1;
      if (ds < -0.5) ds += 1;
      if (ds < -0.06 || ds > 0.12) continue;
      const dist = Math.hypot(p.x - x, p.y - y);
      const back = ds < 0 ? -ds * this.total * 0.8 : 0;
      const score = dist + back;
      if (score < bestScore) { bestScore = score; best = near + ds; }
    }
    return best;
  }

  _seedBeads() {
    const list = [];
    for (let i = 0; i < this.beadCount; i++) {
      list.push({
        s: (i / this.beadCount) * 0.94,
        u: 0,
        r: this.beadR,
        c: this.colors[i % this.colors.length],
        tick: -1,
        spin: rand(0, TAU),
      });
    }
    this.beads = list;
  }

  /* ── 입력 ─────────────────────────────────────────── */
  pointerDown(id, x, y) {
    const hit = this._beadAt(x, y);
    if (hit) {
      this.grab = { id, bead: hit, last: performance.now(), s: hit.s };
      this.active.set(id, { x, y });
      this.holds += 1;
      if (this.audio) this.audio.fidgetPress();
      if (this.haptic) this.haptic('press');
      if (this.onAction) this.onAction('press', { x, y, power: 0.6 });
      return true;
    }
    if (!this.board || x < this.board.x - 22 || x > this.board.x + this.board.w + 22
      || y < this.board.y - 22 || y > this.board.y + this.board.h + 22) return false;
    // 트랙 바깥을 밀면 판이 기운다
    this.tilting = { id, x0: x, y0: y };
    this.active.set(id, { x, y });
    if (this.haptic) this.haptic('soft');
    if (this.onAction) this.onAction('tilt', { x, y, power: 0.4 });
    return true;
  }

  pointerMove(id, x, y) {
    const p = this.active.get(id);
    if (!p) return false;
    p.x = x; p.y = y;
    if (this.tilting && this.tilting.id === id) {
      const b = this.board;
      this.tilt.x = clamp((x - this.tilting.x0) / Math.max(40, b.w * 0.42), -1, 1);
      this.tilt.y = clamp((y - this.tilting.y0) / Math.max(40, b.h * 0.42), -1, 1);
      this.tiltV.x = 0; this.tiltV.y = 0;
      return true;
    }
    const g = this.grab;
    if (g && g.id === id) {
      const now = performance.now();
      const dt = Math.max(0.008, (now - g.last) / 1000);
      g.last = now;
      const s = this._projectToward(x, y, g.bead.s);
      // 트랙을 벗어난 손가락은 조금만 따라간다
      const at = this._at(g.bead.s);
      const off = Math.hypot(at.x - x, at.y - y);
      const step = Math.min(0.05, off / Math.max(1, this.total) * 2.4 + 0.010);
      let ds = s - g.bead.s;
      if (ds > 0.5) ds -= 1;
      if (ds < -0.5) ds += 1;
      ds = clamp(ds, -step, step);
      const prev = g.bead.s;
      g.bead.s = g.bead.s + ds;
      const moved = (g.bead.s - prev) * this.total;
      g.bead.u = clamp(moved / dt, -2600, 2600);
      this._passTicks(g.bead, prev, g.bead.s);
      if (g.bead.s >= 1) { g.bead.s -= 1; this._send(g.bead); }
      else if (g.bead.s < 0) g.bead.s += 1;
      return true;
    }
    return true;
  }

  pointerUp(id) {
    const had = this.active.delete(id);
    if (this.tilting && this.tilting.id === id) {
      this.tilting = false;
      if (this.audio) this.audio.fidgetTick(0.4);
    }
    const g = this.grab;
    if (g && g.id === id) this.grab = null;
    if (had && this.haptic) this.haptic('soft');
    return had;
  }

  _beadAt(x, y) {
    for (const b of this.beads) {
      const p = this._at(b.s);
      if (Math.hypot(p.x - x, p.y - y) < b.r * 2.4 + 10) return b;
    }
    return null;
  }

  _passTicks(bead, from, to) {
    const seg = this.segLen;
    const a = Math.floor((from * this.total) / seg);
    const b = Math.floor((to * this.total) / seg);
    if (a === b) return;
    bead.tick = b;
    this._click(Math.min(1, Math.abs(bead.u) / 900 + 0.25), this._at(to));
  }

  _click(power, at) {
    if (this.audio) this.audio.fidgetTick(clamp(power, 0.3, 1));
    if (this.haptic) this.haptic('tick');
    if (this.onAction) this.onAction('tick', { x: at.x, y: at.y, power });
  }

  /* ── 흐름 ─────────────────────────────────────────── */
  update(dt) {
    const d = Math.min(0.05, Math.max(0, dt));
    this.t += d;
    // 기울기 — 손을 떼면 스프링처럼 돌아온다
    if (!this.tilting) {
      this.tiltV.x += -this.tilt.x * 46 * d - this.tiltV.x * 7 * d;
      this.tiltV.y += -this.tilt.y * 46 * d - this.tiltV.y * 7 * d;
      this.tilt.x = clamp(this.tilt.x + this.tiltV.x * d, -1, 1);
      this.tilt.y = clamp(this.tilt.y + this.tiltV.y * d, -1, 1);
    }
    const bias = this.closed ? 0.14 : 0.42;   // 트랙이 아주 살짝 기울어 있어 굴러간다
    for (const b of this.beads) {
      if (this.grab && this.grab.bead === b) { b.spin += b.u * d * 0.02; continue; }
      const at = this._at(b.s);
      const along = bias + this.tilt.x * at.tx + this.tilt.y * at.ty;
      b.u += along * G * d;
      b.u *= Math.exp(-FRICTION * d);
      if (Math.abs(b.u) < 1.2) b.u = 0;
      const prev = b.s;
      b.s += (b.u / this.total) * d;
      b.spin += (b.u / Math.max(4, b.r)) * d * 0.35;
      this._passTicks(b, prev, b.s);
      if (b.s >= 1) this._crossed(b);
      else if (b.s < 0) {
        if (this.closed) b.s += 1;
        else { b.s = 0; b.u = Math.abs(b.u) * 0.3; }
      }
    }
    // 서로 밀어내기 — 트랙 위 순서대로 겹치지 않게
    this._separate();
    for (const b of this.beads) if (b.s >= 1) this._crossed(b);
    // 떨어진 구슬 조각
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const p = this.drops[i];
      p.life += d;
      p.vy += 900 * d;
      p.x += p.vx * d;
      p.y += p.vy * d;
      p.r *= 0.995;
      if (p.life > 1.1) this.drops.splice(i, 1);
    }
    if (this.flash > 0) this.flash = Math.max(0, this.flash - d * 2.2);
  }

  _separate() {
    const list = this.beads.slice().sort((a, b) => a.s - b.s);
    const gap = (i, j) => (i.r + j.r + 2) / this.total;
    for (let k = 0; k < list.length; k++) {
      const a = list[k];
      const b = list[(k + 1) % list.length];
      if (a === b) continue;
      let ds = b.s - a.s;
      if (k === list.length - 1) ds += 1;
      const need = gap(a, b);
      if (ds < need) {
        const push = (need - ds) / 2;
        if (!(this.grab && this.grab.bead === a)) a.s -= push;
        if (!(this.grab && this.grab.bead === b)) b.s += push;
        const rel = Math.abs(a.u - b.u);
        if (rel > 220 && this.audio) this.audio.fidgetGear(clamp(rel / 900, 0.3, 0.9));
      }
    }
  }

  /** 트랙 끝을 넘은 구슬 처리 — 닫힌 트랙은 한 바퀴 = 한 알, 열린 트랙은 낙하 후 새 구슬 */
  _crossed(b) {
    if (b.s < 1) return;
    b.s -= 1;
    this._send(b);
    if (!this.closed) {
      b.s = -0.02 - Math.random() * 0.08;
      b.u = 0;
    }
  }

  _send(b) {
    this.sent += 1;
    if (this.closed) this.laps += 1;
    this.flash = 1;
    const at = this._at(this.closed ? 0.002 : 0.998);
    for (let i = 0; i < 10; i++) {
      this.drops.push({
        x: at.x + rand(-8, 8), y: at.y + rand(-4, 4),
        vx: rand(-70, 70), vy: rand(-180, -40), r: rand(1.4, 3.4),
        c: b ? b.c : '#ffc6dd', life: 0,
      });
    }
    if (this.audio) { this.audio.epopBeep(3 + (this.sent % 4)); this.audio.pondPlop(0.45); }
    if (this.haptic) this.haptic('reward');
    if (this.onAction) this.onAction('send', { x: at.x, y: at.y, power: 1 });
    if (this.onDone) this.onDone({ sent: this.sent });
    this._hud();
  }

  /* ── 그림 ─────────────────────────────────────────── */
  _paintScene() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20) || !this.board) return;
    const key = `${Math.round(w)}x${Math.round(h)}x${this.type}`;
    if (key === this.baseKey) return;
    this.baseKey = key;
    const g = resizeLayer(this.scene, w, h, this._dpr());
    const rnd = mulberry(this.rndSeed);
    const bg = g.createLinearGradient(0, 0, w * 0.4, h);
    bg.addColorStop(0, this.bgTop || '#f3efff');
    bg.addColorStop(0.55, this.bgMid || '#fdf2f8');
    bg.addColorStop(1, this.bgBot || '#eef7f6');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 34; i++) {
      g.fillStyle = `rgba(255,255,255,${(0.18 + rnd() * 0.45).toFixed(2)})`;
      g.beginPath();
      g.arc(rnd() * w, rnd() * h, 0.8 + rnd() * 2.6, 0, TAU);
      g.fill();
    }
    // 판 — 둥근 사각 파스텔 보드
    const b = this.board;
    softShadow(g, b.x + b.w / 2, b.y + b.h * 0.99, b.w * 0.5, b.h * 0.05, 0.18);
    const bgd = g.createLinearGradient(b.x, b.y, b.x + b.w * 0.3, b.y + b.h);
    bgd.addColorStop(0, this.boardTop || '#ffffff');
    bgd.addColorStop(0.6, this.boardMid || '#f7f2ff');
    bgd.addColorStop(1, this.boardBot || '#ece4fb');
    g.fillStyle = bgd;
    g.beginPath();
    const rr = Math.min(28, b.w * 0.07);
    g.moveTo(b.x + rr, b.y);
    g.arcTo(b.x + b.w, b.y, b.x + b.w, b.y + b.h, rr);
    g.arcTo(b.x + b.w, b.y + b.h, b.x, b.y + b.h, rr);
    g.arcTo(b.x, b.y + b.h, b.x, b.y, rr);
    g.arcTo(b.x, b.y, b.x + b.w, b.y, rr);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.95)';
    g.lineWidth = 2;
    g.stroke();
    this._paintTrack(g);
  }

  /** 홈·눈금은 장면 레이어에 한 번만 — 프레임마다 스트로크하지 않는다 */
  _paintTrack(g) {
    if (!this.pts || this.pts.length < 3) return;
    g.save();
    g.translate(0, 2.5);
    this._strokePath(g, this.beadR * 2.5, 'rgba(120,104,160,.16)');
    g.restore();
    this._strokePath(g, this.beadR * 2.35, this.trackOuter || 'rgba(186,170,224,.85)');
    this._strokePath(g, this.beadR * 1.95, this.trackInner || 'rgba(228,218,250,.98)');
    this._strokePath(g, this.beadR * 0.75, this.trackLine || 'rgba(176,158,220,.34)');
    g.save();
    g.translate(0, -this.beadR * 0.42);
    this._strokePath(g, this.beadR * 0.5, 'rgba(255,255,255,.55)');
    g.restore();
    for (let i = 0; i < TICKS; i++) {
      const at = this._at(i / TICKS);
      g.save();
      g.translate(at.x, at.y);
      g.rotate(Math.atan2(at.ty, at.tx));
      g.fillStyle = 'rgba(150,130,200,.30)';
      g.fillRect(-0.8, -this.beadR * 0.62, 1.6, this.beadR * 1.24);
      g.restore();
    }
  }

  _strokePath(ctx, width, color, dy = 0) {
    ctx.beginPath();
    const pts = this.pts;
    ctx.moveTo(pts[0].x, pts[0].y + dy);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y + dy);
    if (this.closed) ctx.closePath();
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  draw(ctx) {
    const { w, h } = this;
    if (!(w > 4) || !(h > 4)) return;
    if (this.scene.canvas.width > 1) ctx.drawImage(this.scene.canvas, 0, 0, w, h);
    const pts = this.pts;
    if (!pts || pts.length < 3) return;
    ctx.save();
    // 출구 — 8자 가운데 구멍 (열린 트랙은 각자 구멍을 그린다)
    const gate = this.closed ? this._at(0.002) : null;
    if (gate) {
    const pulse = 1 + Math.sin(this.t * 2.4) * 0.06 + this.flash * 0.25;
    ctx.save();
    const gr = ctx.createRadialGradient(gate.x, gate.y, 0, gate.x, gate.y, this.beadR * 2.2 * pulse);
    gr.addColorStop(0, 'rgba(96,80,140,.55)');
    gr.addColorStop(0.62, 'rgba(120,102,166,.22)');
    gr.addColorStop(1, 'rgba(150,130,200,0)');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(gate.x, gate.y, this.beadR * 2.2 * pulse, 0, TAU);
    ctx.fill();
    if (this.flash > 0) {
      ctx.strokeStyle = `rgba(255,255,255,${(this.flash * 0.85).toFixed(2)})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(gate.x, gate.y, this.beadR * (2.2 + (1 - this.flash) * 3), 0, TAU);
      ctx.stroke();
    }
    }
    ctx.restore();

    // 구슬 — 뒤쪽(위)부터
    const order = this.beads.slice().sort((a, b) => this._at(a.s).y - this._at(b.s).y);
    for (const b of order) this._drawBead(ctx, b);
    // 떨어진 구슬 조각
    for (const p of this.drops) {
      ctx.globalAlpha = Math.max(0, 1 - p.life / 1.1);
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    this._drawTilt(ctx);
    ctx.restore();
  }

  _drawBead(ctx, b) {
    const at = this._at(b.s);
    const r = b.r;
    ctx.save();
    // 그림자
    ctx.fillStyle = 'rgba(96,80,132,.18)';
    ctx.beginPath();
    ctx.ellipse(at.x + 1.5, at.y + r * 0.62, r * 0.92, r * 0.34, 0, 0, TAU);
    ctx.fill();
    // 몸통
    const g = ctx.createRadialGradient(at.x - r * 0.34, at.y - r * 0.40, r * 0.12, at.x, at.y, r * 1.06);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.28, b.c);
    g.addColorStop(1, shadeOf(b.c));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(at.x, at.y, r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.85)';
    ctx.lineWidth = Math.max(1, r * 0.12);
    ctx.stroke();
    // 반사 점
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    ctx.beginPath();
    ctx.ellipse(at.x - r * 0.30, at.y - r * 0.36, r * 0.26, r * 0.18, -0.7, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  _drawTilt(ctx) {
    const b = this.board;
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    const mag = Math.min(1, Math.hypot(this.tilt.x, this.tilt.y));
    if (mag < 0.03) {
      ctx.save();
      ctx.strokeStyle = 'rgba(168,148,206,.20)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 5]);
      ctx.beginPath();
      ctx.arc(cx, cy, this.beadR * 3.4, 0, TAU);
      ctx.stroke();
      ctx.restore();
      return;
    }
    const len = this.beadR * 3.2 * mag;
    const a = Math.atan2(this.tilt.y, this.tilt.x);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.strokeStyle = `rgba(150,120,200,${(0.30 + mag * 0.35).toFixed(2)})`;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-len * 0.5, 0);
    ctx.lineTo(len * 0.5, 0);
    ctx.stroke();
    ctx.fillStyle = `rgba(150,120,200,${(0.35 + mag * 0.4).toFixed(2)})`;
    ctx.beginPath();
    ctx.moveTo(len * 0.5 + 7, 0);
    ctx.lineTo(len * 0.5 - 2, -4.5);
    ctx.lineTo(len * 0.5 - 2, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  debug() {
    const lead = this.beads && this.beads.length ? this.beads[0] : null;
    const leadAt = lead ? this._at(lead.s) : null;
    const aheadAt = lead ? this._at(lead.s + 0.03) : null;
    const gate = this.closed ? this._at(0.002) : (this.cup || this._at(0.998));
    return {
      type: this.type, sent: this.sent, laps: this.laps, beads: this.beads ? this.beads.length : 0,
      bead0: leadAt ? [Math.round(leadAt.x), Math.round(leadAt.y)] : null,
      ahead: aheadAt ? [Math.round(aheadAt.x), Math.round(aheadAt.y)] : null,
      freeSpot: this._freeSpot(),
      gate: [Math.round(gate.x), Math.round(gate.y)],
      holds: this.holds, s: lead ? Math.round(lead.s * 1000) / 1000 : 0,
      u: lead ? Math.round(lead.u) : 0,
      tilt: [Math.round(this.tilt.x * 100) / 100, Math.round(this.tilt.y * 100) / 100],
      len: Math.round(this.total), drops: this.drops.length,
      canvas: [Math.round(this.w), Math.round(this.h)],
    };
  }
}

/* 구슬 색의 그늘 — hex 를 살짝 어둡게 */
function shadeOf(hex) {
  const s = String(hex || '#ffc6dd').replace('#', '');
  const n = parseInt(s.length === 3 ? s.split('').map((c) => c + c).join('') : s, 16);
  const r = Math.max(0, ((n >> 16) & 255) - 46);
  const g = Math.max(0, ((n >> 8) & 255) - 46);
  const b = Math.max(0, (n & 255) - 38);
  return `rgb(${r},${g},${b})`;
}

/* ── 8자 트랙 ──────────────────────────────────────── */
export class Beads8 extends BeadTrack {
  constructor(opts = {}) {
    super(opts);
    this.type = 'beads8';
    this.name = '8자 구슬길';
    this.closed = true;
    this.beadCount = 5;
    this.colors = ['#ffc6dd', '#bfe9d8', '#ffe6a8', '#c3dcff', '#e2cdf7'];
    this.bgTop = '#f4efff';
    this.bgMid = '#fdf1f9';
    this.bgBot = '#eef6ff';
    this.boardTop = '#ffffff';
    this.boardMid = '#f8f2ff';
    this.boardBot = '#eae0fa';
    this.trackOuter = 'rgba(184,164,226,.9)';
    this.trackInner = 'rgba(230,221,252,.98)';
    this.trackLine = 'rgba(170,148,218,.32)';
    this.reset();
  }

  /** 위아래 두 고리가 가운데에서 만나는 8자 — 교차점에서 시작해 두 고리를 차례로 돈다 */
  pathPoint(t) {
    const b = this.board;
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    const rx = Math.max(30, Math.min(b.w * 0.42, 152));
    const ry = Math.max(30, Math.min(b.h * 0.325, rx * 1.14));
    if (t < 0.5) {
      const k = t * 2;
      const ang = Math.PI / 2 - k * TAU;          // 아래 → 오른쪽 → 위 → 왼쪽 → 아래
      return { x: cx + Math.cos(ang) * rx, y: cy - ry + Math.sin(ang) * ry };
    }
    const k = (t - 0.5) * 2;
    const ang = -Math.PI / 2 - k * TAU;           // 위 → 오른쪽 → 아래 → 왼쪽 → 위
    return { x: cx + Math.cos(ang) * rx, y: cy + ry + Math.sin(ang) * ry };
  }
}
