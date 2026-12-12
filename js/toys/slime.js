/* slime.js — 슬라임: 점성 유체 · 손끝을 따라 직접 늘어나는 몸통 · 표면장력 복원 */

import { closedSpline, softShadow, rgba, mix, clamp, rand } from '../draw.js';
import { emit } from './act.js';

export const SLIME_THEMES = [
  {
    id: 'mint', name: '민트 젤', swatch: 'linear-gradient(150deg,#eafff9,#7ed8c2)',
    c1: '#f4fffb', c2: '#bdf3e3', c3: '#66d3ba', deep: '#2f9a84', glow: '#eafff8',
  },
  {
    id: 'grape', name: '포도 젤', swatch: 'linear-gradient(150deg,#f8f3ff,#b79bf0)',
    c1: '#fbf8ff', c2: '#d8caff', c3: '#a184ea', deep: '#6f52b8', glow: '#f6efff',
  },
  {
    id: 'peach', name: '복숭아 젤', swatch: 'linear-gradient(150deg,#fff5ef,#ffb59b)',
    c1: '#fff8f4', c2: '#ffd6c6', c3: '#ffb094', deep: '#d9724f', glow: '#fff2ec',
  },
  {
    id: 'soda', name: '소다 젤', swatch: 'linear-gradient(150deg,#f0f8ff,#94c8f7)',
    c1: '#f8fcff', c2: '#cfe6ff', c3: '#8ec4f6', deep: '#4f88c9', glow: '#eff8ff',
  },
  /* v1.3.6 — 이름 붙은 디자인 */
  {
    id: 'pearl', name: '진주', swatch: 'linear-gradient(150deg,#fffdfe,#d8c7e0)',
    c1: '#fffdfe', c2: '#f1e9f5', c3: '#d8c7e0', deep: '#a78fb8', glow: '#fdf6ff', gloss: 1.25,
  },
  {
    id: 'grapejelly', name: '포도젤리', swatch: 'linear-gradient(150deg,#faf4ff,#a678e8)',
    c1: '#fbf6ff', c2: '#dcc0ff', c3: '#a678e8', deep: '#6f45b8', glow: '#f6ecff', gloss: 1.1,
  },
  {
    id: 'milktea', name: '밀크티', swatch: 'linear-gradient(150deg,#fff9f2,#c9a077)',
    c1: '#fffaf4', c2: '#ecd6bd', c3: '#c9a077', deep: '#96724c', glow: '#fff5e9', gloss: 0.9,
  },
];

const N = 28;
const TAU = Math.PI * 2;

/* 점성 계수 — 말랑이(v1.3.1)보다 부드럽지만 손끝에 바로 붙는 반응(v1.3.3).
   끌면 거의 즉시 따라오고, 손을 떼면 0.5초 안에 동그랗게 돌아온다.
   슬라임 개성(누름 해제가 말랑이보다 조금 느림 · 살짝 오버슈트)은 남긴다. */
const P = {
  kPress: 300, cPress: 30,          // 누르는 동안 — 파이는 속도
  kPressOut: 70, cPressOut: 20,     // 손 뗀 뒤 — 0.6~0.9초에 메워짐 (말랑이보다 느림)
  kPull: 420, cPull: 28,            // 당기는 동안 — 손에 붙어 있듯 바로 따라온다
  kPullOut: 360, cPullOut: 17,      // 놓으면 — 살짝 오버슈트 후 0.35~0.55초에 복원
  kBreakOut: 8.0, cBreakOut: 5.6,   // 끊어진 뒤 — 실오라기처럼 스르르 풀린다
  kp: 150, cp: 16,                  // 몸통 경계 스프링
  smooth: 0.05,
  gain: 0.90,                       // 손가락 이동 대비 경계가 늘어나는 비율
  pullMax: 3.0,                     // 손가락 당김 상한 (R)
  breakReach: 2.2,                  // 늘어난 끝이 이만큼(중심 기준 R배)이면 끊긴다
  pressDepth: 0.42,                 // 눌림 깊이 (R 대비)
  pressWidth: 0.68,                 // 눌림 각도 폭 (rad)
  neck: 0.20,                       // 목 조임 (R)
};

export class Slime {
  constructor({ audio = null, haptic = null, onAction = null, theme = 0, idle = false } = {}) {
    this.type = 'slime';
    this.themes = SLIME_THEMES;
    this.themePanelLabel = '슬라임 색';
    this.audio = audio;
    this.haptic = haptic;
    this.onAction = onAction;
    this.idle = idle;
    this.theme = ((theme % SLIME_THEMES.length) + SLIME_THEMES.length) % SLIME_THEMES.length;
    this.t = 0;
    this.seed = Math.random() * 6.28;
    this.R = 100;
    this.cx = 0;
    this.cy = 0;
    this.w = 0;
    this.h = 0;
    this.pts = [];
    this.pulls = new Map();
    this.drops = [];
    this.tails = [];
    this.bubbles = [];
    this.snaps = 0;
    this.snapFlash = 0;
    this.strandLen = 0;
    this.strandW = 0;
    this.pressDepth = 0;
    this.reach = 1;
    this.elong = 0;
    this.clipped = false;
    this.tip = null;
    this.neckDamp = 1;
    this.pullAcc = 0;
    this.lastPullSfx = 0;
    this.pressCount = 0;
    this.flow = 0;
  }

  get themeInfo() { return SLIME_THEMES[this.theme]; }

  setTheme(i) {
    this.theme = ((i % SLIME_THEMES.length) + SLIME_THEMES.length) % SLIME_THEMES.length;
    this._seedBubbles();
  }

  /* ── 배치 ───────────────────────────────────────── */
  layout(w, h) {
    const prevR = this.R || 1;
    this.w = w; this.h = h;
    this.cx = w / 2;
    this.cy = h * 0.53;
    this.R = Math.min(w * 0.285, h * 0.205);
    if (!this.pts.length) this._initPoints();
    else {
      const s = this.R / prevR;
      for (const p of this.pts) { p.x *= s; p.y *= s; p.vx = 0; p.vy = 0; }
      for (const id of [...this.pulls.keys()]) this.pulls.delete(id);
      this.drops = [];
      this.tails = [];
    }
    this._seedBubbles();
  }

  _initPoints() {
    this.pts = [];
    for (let i = 0; i < N; i++) {
      const ang = (i / N) * TAU - Math.PI / 2;
      const b = this._base(ang);
      this.pts.push({ ang, x: b.x, y: b.y, vx: 0, vy: 0, bl: Math.hypot(b.x, b.y) });
    }
  }

  /** 바닥에 퍼진 슬라임 — 가로로 넓고 아래로 처진 타원 */
  _base(ang) {
    const rx = this.R * 1.06;
    const ry = this.R * 0.80;
    const dip = Math.max(0, Math.sin(ang)) * this.R * 0.10; // 아래쪽이 살짝 퍼짐
    return { x: Math.cos(ang) * rx, y: Math.sin(ang) * ry + dip };
  }

  _seedBubbles() {
    const rnd = mulberry(4242 + this.theme * 131);
    this.bubbles = [];
    for (let i = 0; i < 7; i++) {
      const a = rnd() * TAU;
      const r = Math.sqrt(rnd()) * 0.62;
      this.bubbles.push({
        bx: Math.cos(a) * r, by: Math.sin(a) * r * 0.74,
        r: 0.035 + rnd() * 0.075, ph: rnd() * TAU, sp: 0.25 + rnd() * 0.5,
        px: null, py: null, sx: 1, sy: 1, ang: 0,
      });
    }
  }

  resize(w, h) { this.layout(w, h); }

  maxPull() {
    let m = 0;
    for (const p of this.pulls.values()) m = Math.max(m, Math.hypot(p.pullX, p.pullY));
    return m;
  }

  pressedAmount() {
    let m = 0;
    for (const p of this.pulls.values()) m = Math.max(m, p.depth);
    return clamp(m, 0, 1.2);
  }

  /* ── 입력 ───────────────────────────────────────── */
  /** 변형된 실루엣 안쪽(또는 살짝 바깥)을 잡을 수 있다 — 늘어난 끝도 잡힌다 */
  _hit(lx, ly) {
    const pts = this.pts;
    if (pts.length >= 3) {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const xi = pts[i].x, yi = pts[i].y, xj = pts[j].x, yj = pts[j].y;
        if ((yi > ly) !== (yj > ly) && lx < ((xj - xi) * (ly - yi)) / (yj - yi) + xi) inside = !inside;
      }
      if (inside) return true;
    }
    return Math.hypot(lx, ly * 1.12) <= this.R * 1.32;
  }

  pointerDown(id, x, y) {
    const lx = x - this.cx, ly = y - this.cy;
    if (!this._hit(lx, ly)) return false;
    // 누르는 방향 — 가장 가까운 몸통 점의 각도 (그쪽 살이 파인다)
    let angle = 0, bd = 9e9;
    for (const p of this.pts) {
      const d = Math.hypot(p.x - lx, p.y - ly);
      if (d < bd) { bd = d; angle = p.ang; }
    }
    this.pulls.set(id, {
      x: lx, y: ly, sx: lx, sy: ly, gx: lx, gy: ly,
      tx: 0, ty: 0, pullX: 0, pullY: 0, pvx: 0, pvy: 0,
      depth: 0, dv: 0, held: true, broken: false,
      angle, dmin: bd, dragLen: 0, t0: this.t,
      width: 0.80 + 0.30 * clamp(bd / (this.R * 0.90), 0, 1),
      capped: false, capT: 0, thin: 0,
    });
    this.pressCount++;
    if (!this.idle) { this.audio?.slimePull(); this.haptic?.('press'); }
    emit(this, 'press', { x, y, power: 0.7 });
    return true;
  }

  pointerMove(id, x, y) {
    const p = this.pulls.get(id);
    if (!p) return false;
    const lx = x - this.cx, ly = y - this.cy;
    p.gx = lx; p.gy = ly;
    // 끊어진 터치는 이 터치가 끝날 때까지 다시 붙지 않는다 (새로 터치하면 다시 잡힘)
    if (p.broken) return true;

    let dx = lx - p.x, dy = ly - p.y;
    const len = Math.hypot(dx, dy);
    p.capped = false;
    if (len > 0.6) {
      const ux = dx / len, uy = dy / len;
      // 늘어난 끝이 캔버스 밖으로 잘려 나가지 않도록 남은 여유까지만 당긴다
      const rx = ux >= 0 ? (this.w - 10 - this.cx) : (this.cx - 10);
      const ry = uy >= 0 ? (this.h - 10 - this.cy) : (this.cy - 10);
      const room = 1 / Math.hypot(ux / Math.max(36, rx), uy / Math.max(36, ry));
      const reach = Math.min(room, this.R * (P.breakReach + 0.04));
      const maxLen = clamp((reach - this._baseProj(ux, uy)) / P.gain, this.R * 0.25, this.R * P.pullMax);
      if (len > maxLen) { dx = ux * maxLen; dy = uy * maxLen; p.capped = true; }
    }
    p.tx = dx; p.ty = dy;

    this.pullAcc += Math.abs(len - p.dragLen);
    p.dragLen = len;
    if (this.pullAcc > this.R * 0.18 && this.t - this.lastPullSfx > 0.12) {
      this.pullAcc = 0;
      this.lastPullSfx = this.t;
      if (!this.idle) { this.audio?.slimePull(); this.haptic?.('drag'); }
      if (this.t - (this.lastPullWord || 0) > 0.16) {
        this.lastPullWord = this.t;
        emit(this, 'pull', { x, y, power: 0.8 });
      }
    }
    return true;
  }

  pointerUp(id) {
    const p = this.pulls.get(id);
    if (!p) return false;
    const len = Math.hypot(p.pullX, p.pullY);
    p.held = false;
    p.tx = 0; p.ty = 0;
    if (!this.idle) {
      if (len > this.R * 0.10) this.audio?.slimeRelease();
      this.haptic?.('release');
    }
    this._recoil(0.35);
    return true;   // 스프링이 가라앉으면 update에서 정리된다
  }

  cancelAll() {
    for (const p of this.pulls.values()) { p.held = false; p.tx = 0; p.ty = 0; }
    this.pulls.clear();
    this._recoil(0.6);
  }

  _recoil(amount = 1) {
    for (const p of this.pts) {
      p.vx += rand(-0.6, 0.6) * this.R * 0.02 * amount;
      p.vy += rand(-0.6, 0.6) * this.R * 0.02 * amount;
    }
  }

  /** 줄기가 끊어진다 — 끝이 가늘어지다 실제로 끊어지고 방울이 튄다 */
  _snap(id, p) {
    const pl = Math.hypot(p.pullX, p.pullY) || 1;
    const ux = p.pullX / pl, uy = p.pullY / pl;
    const tip = (this.tip && this.tip.id === id)
      ? this.tip
      : { x: p.x + p.pullX, y: p.y + p.pullY, ux, uy };
    const bx = this.cx + tip.x, by = this.cy + tip.y;
    const count = 5 + Math.floor(Math.random() * 4);
    for (let i = 0; i < count; i++) {
      this.drops.push({
        x: bx + rand(-1, 1) * this.R * 0.07,
        y: by + rand(-1, 1) * this.R * 0.07,
        vx: ux * rand(20, 95) + rand(-55, 55),
        vy: uy * rand(15, 55) + rand(-35, 75),
        r: this.R * (0.022 + Math.random() * 0.040),
        life: 1,
      });
    }
    this.tails.push({
      x: tip.x, y: tip.y, ux, uy, len: this.R * 0.55, life: 1,
    });
    if (this.tails.length > 3) this.tails.shift();
    this.snaps++;
    this.snapFlash = 1;
    // 이 터치는 끊어졌다 — 손을 떼기 전까지 몸통을 다시 끌지 않는다
    p.broken = true;
    p.tx = 0; p.ty = 0;
    // 몸통이 툭 튕겨 돌아가지 않게 아주 약한 반동만
    this._recoil(0.22);
    if (!this.idle) { this.audio?.slimeSnap(); this.haptic?.('snap'); }
    emit(this, 'snap', { x: this.cx + (p ? p.x : 0), y: this.cy + (p ? p.y : 0), power: 1 });
  }

  reset() {
    this.cancelAll();
    this.drops = [];
    this.tails = [];
    this.snapFlash = 0;
    this.strandLen = 0;
    this.strandW = 0;
    this.pressDepth = 0;
    this.tip = null;
    for (const p of this.pts) {
      const b = this._base(p.ang);
      p.x = b.x; p.y = b.y; p.vx = 0; p.vy = 0;
    }
  }

  /* ── 변형장 ─────────────────────────────────────────
     기준 위치(bx,by)가 눌림·늘어남으로 어디까지 움직이는지 계산한다.
     경계점과 내부 기포가 같은 장을 쓰므로 기포도 변형을 따라간다. */
  _warp(bx, by, R) {
    let tx = bx, ty = by;
    if (!this.pulls.size) return { x: tx, y: ty };
    const bl = Math.hypot(bx, by) || 1e-4;
    const nx = bx / bl, ny = by / bl;
    const ang = Math.atan2(by, bx);

    for (const d of this.pulls.values()) {
      const depth = clamp(d.depth, 0, 1.2);
      const pl = Math.hypot(d.pullX, d.pullY);
      const pulling = pl > R * 0.025;

      // 눌림 — 손가락 방향 부근이 부드럽게 파인다. 당기기 시작하면 눌림은 풀린다.
      const pressW = 1 - Math.min(1, pl / (R * 0.55)) * 0.92;
      if (depth > 0.004 && pressW > 0.05) {
        let da = ang - d.angle;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        // 손가락이 닿은 자리는 넓게 평평하게 눌리고, 가장자리에서 부드럽게 풀린다
        const g = clamp(1 - Math.pow(Math.abs(da) / (d.width || P.pressWidth), 3), 0, 1);
        if (g > 0.015) {
          const amt = R * P.pressDepth * g * depth * pressW;
          tx -= nx * amt;
          ty -= ny * amt;
        }
        // 파인 옆 살이 살짝 밀려나온다 — 손가락이 파고들어 살이 옆으로 밀린 모양
        const gb = Math.exp(-Math.pow((Math.abs(da) - 0.78) / 0.40, 2));
        if (gb > 0.02) {
          const bump = R * 0.12 * gb * depth * pressW;
          tx += nx * bump;
          ty += ny * bump;
        }
      }

      // 당김 — 손끝 쪽 몸통 경계 자체가 직접 따라 늘어난다 (말랑이 방식)
      if (pulling) {
        const ux = d.pullX / pl, uy = d.pullY / pl;
        const align = clamp((bx / bl) * ux + (by / bl) * uy, 0, 1);
        if (align > 0.015) {
          const grip = Math.min(1, 0.30 + depth);
          const w = Math.pow(align, 2.15) * grip;
          const proj0 = tx * ux + ty * uy;
          const thin = Math.max(d.thin || 0, clamp((proj0 / R - 1.42) / 0.58, 0, 1)); // 끊기기 직전 가늘어짐
          tx += ux * pl * P.gain * w;
          ty += uy * pl * P.gain * w;
          // 끝으로 갈수록 옆을 모아 뾰족한 목 — 넙적한 막대기가 되지 않게
          const along = tx * ux + ty * uy;
          const ox = tx - along * ux, oy = ty - along * uy;
          const sq = (0.50 + 0.30 * thin) * Math.pow(w, 1.9);
          tx -= ox * sq;
          ty -= oy * sq;
          // 몸통과 늘어난 끝 사이의 목만 좁게 조인다 (몸통은 동그랗게)
          const nw = Math.exp(-Math.pow((align - 0.66) / 0.17, 2));
          const pin = R * P.neck * nw * Math.min(1.3, pl / R) * grip * this.neckDamp;
          tx -= nx * pin;
          ty -= ny * pin;
        }
      }
    }
    return { x: tx, y: ty };
  }

  /** 그 방향으로 몸통 기준 경계가 뻗은 거리 (로컬 px) */
  _baseProj(ux, uy) {
    let m = 0;
    for (const p of this.pts) {
      const b = this._base(p.ang);
      const pr = b.x * ux + b.y * uy;
      if (pr > m) m = pr;
    }
    return m;
  }

  /* ── 물리 ───────────────────────────────────────── */
  update(dt) {
    dt = Math.min(dt, 0.034);
    this.t += dt;
    const R = this.R;
    const t = this.t;
    if (this.pts.length < 3 || R <= 1) return;

    // 눌림 깊이 · 당김 오프셋 스프링
    for (const [id, d] of this.pulls) {
      const on = d.held && !d.broken;
      const kd = on ? P.kPress : P.kPressOut;
      const cd = on ? P.cPress : P.cPressOut;
      d.dv += ((on ? 1 : 0) - d.depth) * kd * dt - d.dv * cd * dt;
      d.depth += d.dv * dt;
      if (d.depth > 1.2) { d.depth = 1.2; if (d.dv > 0) d.dv = 0; }
      if (d.depth < -0.25) { d.depth = -0.25; if (d.dv < 0) d.dv = 0; }

      const kp = on ? P.kPull : (d.broken ? P.kBreakOut : P.kPullOut);
      const cp = on ? P.cPull : (d.broken ? P.cBreakOut : P.cPullOut);
      const tx = on ? (d.tx || 0) : 0;
      const ty = on ? (d.ty || 0) : 0;
      d.pvx += ((tx - d.pullX) * kp - d.pvx * cp) * dt;
      d.pvy += ((ty - d.pullY) * kp - d.pvy * cp) * dt;
      d.pullX += d.pvx * dt;
      d.pullY += d.pvy * dt;

      if (!d.held && Math.abs(d.depth) < 0.02 && Math.abs(d.dv) < 0.12
        && Math.hypot(d.pullX, d.pullY) < 1.2 && Math.hypot(d.pvx, d.pvy) < 5) {
        this.pulls.delete(id);
      }
    }

    // 전체 당김 상태 — 많이 늘어날수록 몸통이 살짝 가늘어져 부피를 지킨다
    let plMax = 0, attached = 0;
    for (const d of this.pulls.values()) {
      if (d.broken) continue;
      const pl = Math.hypot(d.pullX, d.pullY);
      plMax = Math.max(plMax, pl);
      if (pl > R * 0.05) attached++;
    }
    this.elong = plMax / R;
    this.neckDamp = 1 / Math.sqrt(Math.max(1, attached));
    this.flow += (Math.min(1.6, this.elong) - this.flow) * Math.min(1, dt * 2.2);
    const shrink = 1 - 0.14 * Math.min(1.5, this.elong);
    const breath = 1 + Math.sin(t * 0.8 + this.seed) * 0.016;

    const left = -this.cx + 9, right = this.w - this.cx - 9;
    const top = -this.cy + 9, bottom = this.h - this.cy - 9;
    const capR = R * 2.95;
    this.clipped = false;

    for (const p of this.pts) {
      const b = this._base(p.ang);
      p.bl = Math.hypot(b.x, b.y) * shrink;
      const bx = b.x * breath * shrink;
      const by = b.y * breath * shrink + R * 0.04 * this.flow;  // 무게에 눌려 처짐
      const g = this._warp(bx, by, R);
      let tx = g.x, ty = g.y;

      const tl = Math.hypot(tx, ty);
      if (tl > capR) { tx = (tx / tl) * capR; ty = (ty / tl) * capR; }
      if (tx < left) { tx = left; this.clipped = true; }
      else if (tx > right) { tx = right; this.clipped = true; }
      if (ty < top) { ty = top; this.clipped = true; }
      else if (ty > bottom) { ty = bottom; this.clipped = true; }

      p.vx += ((tx - p.x) * P.kp - p.vx * P.cp) * dt;
      p.vy += ((ty - p.y) * P.kp - p.vy * P.cp) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    // 부피 보존 — 눌린 쪽 반대가 살짝 밀려나오고, 늘어난 만큼은 가늘어진다
    let area = 0, gx = 0, gy = 0;
    for (let i = 0; i < N; i++) {
      const a = this.pts[i], b = this.pts[(i + 1) % N];
      area += a.x * b.y - b.x * a.y;
      gx += a.x; gy += a.y;
    }
    area = Math.abs(area) / 2;
    gx /= N; gy /= N;
    const restArea = Math.PI * (R * 1.06) * (R * 0.84);
    if (area > 1) {
      const s = clamp(Math.sqrt(restArea / area), 0.88, 1.14);
      for (const p of this.pts) {
        p.x += (p.x - gx) * (s - 1) * 0.08;
        p.y += (p.y - gy) * (s - 1) * 0.08;
      }
    }

    // 이웃 스무딩 — 점성이 높아 뾰족한 각이 남지 않게
    for (let k = 0; k < N; k++) {
      const p = this.pts[k];
      const a = this.pts[(k - 1 + N) % N], b = this.pts[(k + 1) % N];
      p.x += ((a.x + b.x) / 2 - p.x) * P.smooth;
      p.y += ((a.y + b.y) / 2 - p.y) * P.smooth;
    }

    // 측정 — 늘어난 끝 · 눌림 깊이
    let reach = 0;
    for (const p of this.pts) reach = Math.max(reach, Math.hypot(p.x, p.y));
    this.reach = reach / R;
    this.strandLen = 0;
    this.strandW = 0;
    this.pressDepth = 0;
    this.tip = null;

    for (const [id, d] of this.pulls) {
      if (d.broken) continue;
      const pl = Math.hypot(d.pullX, d.pullY);
      if (pl > R * 0.08) {
        const ux = d.pullX / pl, uy = d.pullY / pl;
        let best = -1e9, bp = this.pts[0];
        for (const p of this.pts) {
          const pr = p.x * ux + p.y * uy;
          if (pr > best) { best = pr; bp = p; }
        }
        const len = Math.max(0, best - bp.bl);
        if (len > this.strandLen) {
          this.strandLen = len;
          this.tip = { id, x: bp.x, y: bp.y, ux, uy, dist: best, pl };
        }
        this.strandW = R * 0.20 * clamp(1 - pl / (R * P.breakReach), 0.12, 1);
      }
      if (d.depth > 0.02) {
        // 눌린 방향 부근 경계가 자기 반지름에서 얼마나 안으로 들어갔는지
        for (const p of this.pts) {
          let da = p.ang - d.angle;
          da = Math.atan2(Math.sin(da), Math.cos(da));
          if (Math.abs(da) > 0.95) continue;
          const dd = (p.bl - Math.hypot(p.x, p.y)) / R;
          if (dd > this.pressDepth) this.pressDepth = dd;
        }
      }
    }

    // 한계까지 늘어나면 끊어진다
    for (const [id, d] of this.pulls) {
      if (!d.held || d.broken) continue;
      const pl = Math.hypot(d.pullX, d.pullY);
      // 화면 끝까지 당겨 더 늘어날 자리가 없으면 — 끝이 가늘어진다
      if (d.capped && pl > R * 0.35) {
        d.capT += dt;
        d.thin = clamp(d.capT / 0.45, 0, 0.7);
      } else {
        d.capT = Math.max(0, d.capT - dt * 2.4);
        d.thin = clamp(d.capT / 0.45, 0, 0.7);
      }
      if (pl < R * 0.2) continue;
      const ux = d.pullX / pl, uy = d.pullY / pl;
      // 한계(2.2R)까지 늘어나면 끊어진다
      if (this._baseProj(ux, uy) + pl * P.gain > R * P.breakReach) this._snap(id, d);
    }

    // 내부 기포 — 늘어난 변형장을 부드럽게 따라간다
    const follow = 1 - Math.exp(-dt * 9);
    for (const b of this.bubbles) {
      const drift = Math.sin(t * b.sp + b.ph) * R * 0.02;
      const bx0 = b.bx * R + drift;
      const by0 = b.by * R + Math.cos(t * b.sp * 0.7 + b.ph) * R * 0.018;
      const w = this._warp(bx0, by0, R);
      if (b.px === null) { b.px = w.x; b.py = w.y; }
      b.px += (w.x - b.px) * follow;
      b.py += (w.y - b.py) * follow;
      // 국소 신축률 — 늘어난 방향으로 기포도 길게 늘어난다
      let sx = 1, sy = 1, ang = b.ang;
      if (this.tip) {
        const e = R * 0.10;
        const w2 = this._warp(bx0 + this.tip.ux * e, by0 + this.tip.uy * e, R);
        const dx = w2.x - w.x, dy = w2.y - w.y;
        const s = Math.hypot(dx, dy) / e;
        sx += (clamp(s, 0.55, 2.8) - 1) * follow;
        sy += (clamp(1 / Math.sqrt(Math.max(0.2, s)), 0.5, 1.5) - 1) * follow;
        ang = Math.atan2(this.tip.uy, this.tip.ux);
      } else {
        sx += (1 - sx) * follow;
        sy += (1 - sy) * follow;
      }
      b.sx = sx; b.sy = sy; b.ang = ang;
    }

    if (this.snapFlash > 0) this.snapFlash = Math.max(0, this.snapFlash - dt * 3.4);

    for (const p of this.drops) {
      p.vy += 620 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt * 0.72;
    }
    this.drops = this.drops.filter((p) => p.life > 0);

    for (const tl of this.tails) {
      tl.len *= Math.max(0, 1 - dt * 5.2);
      tl.life -= dt * 2.6;
    }
    this.tails = this.tails.filter((tl) => tl.life > 0);
  }

  maxDisp() {
    let m = 0;
    for (const p of this.pts) {
      const b = this._base(p.ang);
      m = Math.max(m, Math.hypot(p.x - b.x, p.y - b.y));
    }
    return m;
  }

  /* ── 렌더 ───────────────────────────────────────── */
  draw(ctx) {
    const { cx, cy, R } = this;
    const T = this.themeInfo;
    const pts = this.pts.map((p) => ({ x: cx + p.x, y: cy + p.y }));
    const wob = Math.sin(this.t * 0.9 + this.seed) * 0.008;

    softShadow(ctx, cx, cy + R * 0.86, R * (1.02 + this.flow * 0.05), R * 0.24, 0.22);

    // 몸통
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(wob);
    ctx.translate(-cx, -cy);

    closedSpline(ctx, pts);
    const g = ctx.createLinearGradient(0, cy - R * 0.92, 0, cy + R * 0.95);
    g.addColorStop(0, T.c1);
    g.addColorStop(0.15, T.c2);
    g.addColorStop(0.55, T.c3);
    g.addColorStop(1, mix(T.c3, T.deep, 0.9));
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = g;
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.save();
    closedSpline(ctx, pts);
    ctx.clip();

    // 위에서 비치는 코어 라이트
    const cg = ctx.createRadialGradient(cx - R * 0.22, cy - R * 0.34, R * 0.04, cx - R * 0.22, cy - R * 0.34, R * 1.05);
    cg.addColorStop(0, 'rgba(255,255,255,0.62)');
    cg.addColorStop(0.45, 'rgba(255,255,255,0.16)');
    cg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = cg;
    ctx.fillRect(cx - R * 1.8, cy - R * 1.8, R * 3.6, R * 3.6);

    // 내부 기포 — 반투명한 몸속에 떠 있는 공기 (변형을 따라 흐른다)
    for (const b of this.bubbles) {
      const bx = cx + b.px;
      const by = cy + b.py;
      const br = b.r * R;
      const rx = br * b.sx;
      const ry = br * b.sy;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(b.ang);
      const bg = ctx.createRadialGradient(-rx * 0.3, -ry * 0.35, Math.min(rx, ry) * 0.1, 0, 0, Math.max(rx, ry));
      bg.addColorStop(0, 'rgba(255,255,255,0.85)');
      bg.addColorStop(0.65, rgba(T.glow, 0.35));
      bg.addColorStop(1, rgba(T.deep, 0.10));
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.ellipse(-rx * 0.32, -ry * 0.34, Math.max(0.8, rx * 0.24), Math.max(0.8, ry * 0.24), 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // 눌린 자리 그늘 — 손가락이 파고든 곳이 살짝 가라앉아 보인다
    for (const d of this.pulls.values()) {
      const dep = clamp(d.depth, 0, 1) * (1 - Math.min(1, Math.hypot(d.pullX, d.pullY) / (R * 0.55)) * 0.9);
      if (dep < 0.04) continue;
      const px = cx + d.x, py = cy + d.y;
      const rr = R * 0.62;
      const dg = ctx.createRadialGradient(px, py, 0, px, py, rr);
      dg.addColorStop(0, rgba(T.deep, 0.36 * dep));
      dg.addColorStop(0.55, rgba(T.deep, 0.16 * dep));
      dg.addColorStop(1, rgba(T.deep, 0));
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.arc(px, py, rr, 0, TAU);
      ctx.fill();
    }

    // 하단 접지 그늘
    const gs = ctx.createLinearGradient(0, cy + R * 0.2, 0, cy + R * 1.02);
    gs.addColorStop(0, rgba(T.deep, 0));
    gs.addColorStop(1, rgba(T.deep, 0.3));
    ctx.fillStyle = gs;
    ctx.fillRect(cx - R * 1.9, cy + R * 0.2, R * 3.8, R * 0.85);

    // 사선 광택 — 젖은 표면
    ctx.save();
    ctx.globalAlpha = 0.42;
    const sg = ctx.createLinearGradient(cx - R, cy - R, cx + R * 0.4, cy + R * 0.6);
    sg.addColorStop(0, 'rgba(255,255,255,0)');
    sg.addColorStop(0.42, 'rgba(255,255,255,0.7)');
    sg.addColorStop(0.62, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(cx - R * 0.9, cy + R * 0.5);
    ctx.lineTo(cx - R * 0.1, cy - R * 0.9);
    ctx.lineTo(cx + R * 0.34, cy - R * 0.9);
    ctx.lineTo(cx - R * 0.46, cy + R * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();

    // 큰 하이라이트 두 개
    ctx.save();
    ctx.globalAlpha = 0.82;
    const hg = ctx.createRadialGradient(cx - R * 0.36, cy - R * 0.38, 0, cx - R * 0.36, cy - R * 0.38, R * 0.3);
    hg.addColorStop(0, 'rgba(255,255,255,0.92)');
    hg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.ellipse(cx - R * 0.36, cy - R * 0.38, R * 0.3, R * 0.19, -0.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.ellipse(cx - R * 0.46, cy - R * 0.5, R * 0.075, R * 0.045, -0.5, 0, TAU);
    ctx.fill();
    ctx.restore();

    // 림
    ctx.save();
    closedSpline(ctx, pts);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    ctx.restore();

    // 손끝에 맺힌 슬라임 방울 — 늘어난 끝이 둥글게 뭉친 모습
    if (this.tip && this.tip.dist > R * 1.12) {
      const tx = cx + this.tip.x, ty = cy + this.tip.y;
      let thin = clamp((this.tip.dist / R - 1.45) / 0.62, 0, 1);
      for (const d of this.pulls.values()) if (d.thin > thin) thin = d.thin;
      const r = Math.max(2.6, R * (0.115 - 0.075 * thin));
      ctx.save();
      const dg = ctx.createRadialGradient(tx - r * 0.32, ty - r * 0.36, r * 0.08, tx, ty, r);
      dg.addColorStop(0, 'rgba(255,255,255,0.96)');
      dg.addColorStop(0.55, T.c2);
      dg.addColorStop(1, T.c3);
      ctx.globalAlpha = 0.94;
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.arc(tx, ty, r, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 0.6;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    // 끊긴 자리 — 짧게 줄어드는 실오라기
    for (const tl of this.tails) {
      if (tl.life <= 0) continue;
      const ax = cx + tl.x, ay = cy + tl.y;
      const bx = ax - tl.ux * tl.len, by = ay - tl.uy * tl.len;
      const nx = -tl.uy, ny = tl.ux;
      const w = Math.max(1.2, R * 0.05 * tl.life);
      ctx.save();
      ctx.globalAlpha = clamp(tl.life, 0, 1) * 0.8;
      const tg = ctx.createLinearGradient(ax, ay, bx, by);
      tg.addColorStop(0, T.c2);
      tg.addColorStop(1, rgba(T.c1, 0.2));
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.moveTo(ax + nx * w, ay + ny * w);
      ctx.quadraticCurveTo((ax + bx) / 2 + nx * w * 0.5, (ay + by) / 2 + ny * w * 0.5, bx, by);
      ctx.quadraticCurveTo((ax + bx) / 2 - nx * w * 0.5, (ay + by) / 2 - ny * w * 0.5, ax - nx * w, ay - ny * w);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 끊어진 방울
    for (const p of this.drops) {
      ctx.save();
      ctx.globalAlpha = clamp(p.life, 0, 1) * 0.92;
      const dg = ctx.createRadialGradient(p.x - p.r * 0.3, p.y - p.r * 0.35, 0, p.x, p.y, p.r);
      dg.addColorStop(0, '#ffffff');
      dg.addColorStop(0.6, T.c2);
      dg.addColorStop(1, T.c3);
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    if (this.snapFlash > 0.01 && this.tip) {
      ctx.save();
      ctx.globalAlpha = this.snapFlash * 0.4;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx + this.tip.x, cy + this.tip.y, R * 0.14 * (1.5 - this.snapFlash), 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  }

  debug() {
    let broken = false;
    for (const d of this.pulls.values()) if (d.broken) broken = true;
    return {
      type: 'slime',
      theme: this.themeInfo.id,
      points: this.pts.length,
      dents: this.pulls.size,
      pull: +this.maxPull().toFixed(1),
      strand: this.strandLen > this.R * 0.2,
      strandLen: +this.strandLen.toFixed(1),
      strandW: +this.strandW.toFixed(1),
      pressDepth: +this.pressDepth.toFixed(3),
      reach: +this.reach.toFixed(2),
      elong: +this.elong.toFixed(2),
      broken,
      snaps: this.snaps,
      drops: this.drops.length,
      tails: this.tails.length,
      maxDisp: +this.maxDisp().toFixed(2),
      clipped: !!this.clipped,
      presses: this.pressCount,
      R: Math.round(this.R),
      list: [...this.pulls.values()].map((p) => ({
        held: p.held, broken: p.broken, depth: +p.depth.toFixed(3), dv: +p.dv.toFixed(2),
        pl: +Math.hypot(p.pullX, p.pullY).toFixed(2), pv: +Math.hypot(p.pvx, p.pvy).toFixed(2),
      })),
    };
  }
}

function mulberry(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
