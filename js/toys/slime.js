/* slime.js — 슬라임: 점성 유체 · 손끝을 따라 직접 늘어나는 몸통 · 표면장력 복원 */

import {
  closedSpline, softShadow, rgba, mix, clamp, rand, withAlpha, roundRect,
  createLayer, resizeLayer, ellipseGrad, grainTile, grainOver, ART,
} from '../draw.js';
import { emit } from './act.js';
import {
  spriteMode, sprite, spriteOK, drawSprite, SPRITE_IDS, slimeRim,
} from './art.js';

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
  /* v1.5.0 2단계 — 말랑꾹 최신 디자인 9종. deco = 몸통 안쪽에 실제로 그리는 표면 디테일,
     bg = 플레이 스테이지 배경 질감(js/backdrop.js) */
  {
    id: 'watermelon', name: '워터멜론 물', swatch: 'linear-gradient(150deg,#fff4f7,#ff9fb2 62%,#a9d98a)',
    c1: '#fffafb', c2: '#ffd7e0', c3: '#ff9aae', deep: '#d9617a', glow: '#fff0f4', gloss: 1.15,
    deco: 'seeds', bg: 'watermelon',
  },
  {
    id: 'cloud', name: '클라우드', swatch: 'linear-gradient(150deg,#ffffff,#dbe9fb)',
    c1: '#ffffff', c2: '#e8f3ff', c3: '#c9dff8', deep: '#9cb9dc', glow: '#f6fbff', gloss: 0.95,
    deco: 'clouds', bg: 'clouds',
  },
  {
    id: 'sorbet', name: '샤베트', swatch: 'linear-gradient(150deg,#fffaf3,#ffc9c2 60%,#bfe8dd)',
    c1: '#fffdf8', c2: '#ffe7de', c3: '#ffc0b8', deep: '#dc8b86', glow: '#fff8f2', gloss: 0.55,
    deco: 'crystals', bg: 'sparkle',
  },
  {
    id: 'butter', name: '버터', swatch: 'linear-gradient(150deg,#fffdf0,#ffdf94)',
    c1: '#fffef7', c2: '#fff3cf', c3: '#ffe19b', deep: '#d9ab52', glow: '#fffaea', gloss: 1.05,
    deco: 'butter', bg: 'butter',
  },
  {
    id: 'pearlcrunch', name: '진주 크런치', swatch: 'linear-gradient(150deg,#fffdfe,#e7d8ec 55%,#f7e7c8)',
    c1: '#fffdfe', c2: '#f6ecf8', c3: '#e2d2e8', deep: '#b297bf', glow: '#fdf7ff', gloss: 1.3,
    deco: 'pearls', bg: 'pearl',
  },
  {
    id: 'waxbbu', name: '왁뿌', swatch: 'linear-gradient(150deg,#f4fffb,#bfe8dc 55%,#f8d9e2)',
    c1: '#f9fffd', c2: '#dcf4ec', c3: '#b6e2d4', deep: '#7fbfae', glow: '#f2fffb', gloss: 1.2,
    deco: 'wax', bg: 'frost',
  },
  {
    id: 'rainbow', name: '무지개', swatch: 'linear-gradient(120deg,#ffd6e6,#ffeaa8 35%,#cfe6ff 68%,#d6f7ea)',
    c1: '#fff8fd', c2: '#ffd9e8', c3: '#d6c8f8', deep: '#a08fd6', glow: '#fff3fb', gloss: 1.25,
    deco: 'rainbow', bg: 'rainbow',
  },
  {
    id: 'ocean', name: '바다', swatch: 'linear-gradient(150deg,#eafcff,#7fd0e8 55%,#bfe8c9)',
    c1: '#f2feff', c2: '#c8f0f8', c3: '#7fd0e8', deep: '#3f9ab5', glow: '#eafcff', gloss: 1.15,
    deco: 'ocean', bg: 'water',
  },
  {
    id: 'kiwi', name: '키위', swatch: 'linear-gradient(150deg,#f7ffe9,#a9d963 60%,#7ab84a)',
    c1: '#fbfff2', c2: '#e0f6b8', c3: '#b5e07a', deep: '#6f9e3e', glow: '#f7ffea', gloss: 1.0,
    deco: 'kiwi', bg: 'kiwi',
  },
];

const N = 28;
const TAU = Math.PI * 2;

/* v1.7.2 — 원화(스프라이트)를 몸통 타원에 맞추는 비율.
   fit = 원화 한 변 대비 몸통 가로 지름 (2.12R 의 1.05배 여유),
   aspect = 몸통 세로/가로 (0.80R / 1.06R) */
const SPR = { fit: 2.46, aspect: 0.775 };

/* v1.6.2 — 색 섞기. 보조 색을 골라 반죽하면 마블링이 생기고, 주무를수록 두 색이 섞여 든다. */
const MIX_COLORS = [
  { id: 'rose', name: '분홍', c: '#ff8fb0' },
  { id: 'amber', name: '노랑', c: '#ffcf5c' },
  { id: 'sky', name: '하늘', c: '#87c1f2' },
  { id: 'lilac', name: '라일락', c: '#b49cef' },
  { id: 'cream', name: '크림', c: '#fff0d4' },
];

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

/* 시안별 젤 재료 파라미터 — v1.3.7에서 6종에 같은 결(오프스크린 캐시·스페큘러·접지 그림자)을 입힌다 */
const SLIME_STYLE = {
  A: { gloss: 0.95, sss: 0.40, caustic: 0.50, form: 0.55, grain: 0.075, wet: 0.35 },
  B: { gloss: 1.28, sss: 0.80, caustic: 0.95, form: 0.95, grain: 0.055, wet: 0.70 },
  C: { gloss: 1.42, sss: 0.95, caustic: 1.10, form: 1.00, grain: 0.045, wet: 0.86 },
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

    /* v1.3.7 — 정적 아트 레이어 캐시 */
    this._artKey = '';
    this.body = null;
    this.shadow = null;
    this.spec = null;
    this.builds = 0;
    this.lastBuildMs = 0;
    this.drawMs = 0;

    /* v1.5.0 — 커스텀 사진 무늬 */
    this.texture = null;
    this.textureVersion = 0;
    this.textureName = '';

    /* v1.6.2 — 색 섞기 */
    this.mixSel = -1;          // 고른 보조 색 인덱스 (-1 = 없음)
    this.mixColor = null;      // 보조 색 hex
    this.mixAmt = 0;           // 0(그대로) → 1(다 섞임)
    this.marbles = [];         // 마블링 얼룩
    this.mixWipes = 0;         // 주무른 횟수
    this._mixKey = '';
    this._pal = [];
    this._palKey = '';

    /* v1.8.5 — 전체 화면 슬라임 무대 */
    this.full = false;          // true면 캔버스 전체가 슬라임 표면
    this.insetTop = 0;          // 위에 떠 있는 바(헤더·캐러셀)가 가리는 높이
    this.insetBottom = 0;       // 아래 하단 패널이 가리는 높이
    this.surf = null;           // 화면 전체 표면 레이어(한 번만 굽는다)
    this._surfKey = '';
    this.surfBuilds = 0;
    this.surfBuildMs = 0;
    this.marks = [];            // 손이 남긴 자국(오목한 자리·긁힌 결)
  }

  get themeInfo() { return SLIME_THEMES[this.theme]; }

  /* v1.8.5 — 화면 전체를 슬라임으로 채우는 모드 (플레이 화면에서만 켠다) */
  get fullStage() { return this.full; }

  setFull(on) {
    const v = !!on;
    if (v === this.full) return this.full;
    this.full = v;
    this._surfKey = '';
    this.marks = [];
    if (this.w > 0) this.layout(this.w, this.h);
    return this.full;
  }

  /** 위·아래에 떠 있는 UI가 가리는 높이 — 무대 중심과 손 닿는 자리를 그 안으로 옮긴다 */
  setInsets(top = 0, bottom = 0) {
    const t = Math.max(0, Math.round(top));
    const b = Math.max(0, Math.round(bottom));
    if (t === this.insetTop && b === this.insetBottom) return false;
    this.insetTop = t;
    this.insetBottom = b;
    this._palKey = '';
    if (this.w > 0) this.layout(this.w, this.h);
    return true;
  }

  setTheme(i) {
    this.theme = ((i % SLIME_THEMES.length) + SLIME_THEMES.length) % SLIME_THEMES.length;
    this._artKey = '';
    this.clearMix();
    this._seedBubbles();
  }

  /** 사진 텍스처 (null이면 기본 젤). 버전이 바뀌면 몸통을 다시 굽는다 */
  setPhotoTexture(canvas, version = 0, name = '') {
    const changed = this.texture !== (canvas || null) || this.textureVersion !== version;
    this.texture = canvas || null;
    this.textureVersion = version;
    this.textureName = name || '';
    if (changed) this._artKey = '';
    return !!this.texture;
  }

  textureInfo() {
    return {
      active: !!this.texture,
      version: this.textureVersion,
      name: this.textureName,
      built: !!this.body,
      key: this._artKey,
    };
  }

  /* ── 배치 ───────────────────────────────────────── */
  layout(w, h) {
    const prevR = this.R || 1;
    this.w = w; this.h = h;
    this.cx = w / 2;
    if (this.full) {
      /* 화면 전체가 젤 — 위·아래 UI 사이의 보이는 자리 가운데에 손 닿는 덩어리를 둔다 */
      const avail = Math.max(140, h - this.insetTop - this.insetBottom);
      this.cy = this.insetTop + avail * 0.52;
      this.R = Math.min(w * 0.40, avail * 0.32);
    } else {
      this.cy = h * 0.53;
      this.R = Math.min(w * 0.285, h * 0.205);
    }
    if (!this.pts.length) this._initPoints();
    else {
      const s = this.R / prevR;
      for (const p of this.pts) { p.x *= s; p.y *= s; p.vx = 0; p.vy = 0; }
      for (const id of [...this.pulls.keys()]) this.pulls.delete(id);
      this.drops = [];
      this.tails = [];
    }
    this._seedBubbles();
    this._artKey = '';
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
    /* v1.8.5 전체 화면 — 화면 어디를 눌러도 젤 표면이 반응한다 */
    if (this.full) return true;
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
    // v1.6.2 — 아래 팔레트를 먼저 본다 (몸통보다 넓은 손가락 자리)
    const pal = this._placePalette();
    for (const d of pal) {
      if (Math.hypot(x - d.x, y - d.y) <= Math.max(22, d.r + 10)) {
        this.pickMix(d.i);
        return true;
      }
    }
    const lx = x - this.cx, ly = y - this.cy;
    if (!this._hit(lx, ly)) return false;
    // 보조 색을 골랐으면 누르는 순간부터 반죽이 시작된다
    if (this.mixColor) this.knead(x, y, 0.9);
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
      markX: lx, markY: ly,   // v1.8.5 — 표면에 남기는 자국 시작점
    });
    this.pressCount++;
    if (!this.idle) { this.audio?.slimePull(); this.haptic?.('press'); }
    emit(this, 'press', { x, y, power: 0.7 });
    return true;
  }

  pointerMove(id, x, y) {
    const p = this.pulls.get(id);
    if (!p) return false;
    if (this.mixColor) this.knead(x, y, 0.75);
    const lx = x - this.cx, ly = y - this.cy;
    p.gx = lx; p.gy = ly;
    /* v1.8.5 — 끌린 자리에 젖은 결이 남는다 */
    if (this.full && !p.broken) {
      const seg = Math.hypot(lx - p.markX, ly - p.markY);
      if (seg > this.R * 0.30) {
        this._addMark({
          kind: 'streak',
          x0: this.cx + p.markX, y0: this.cy + p.markY, x1: x, y1: y,
          w: this.R * (0.10 + Math.random() * 0.06),
          bend: (Math.random() - 0.5) * this.R * 0.20,
          a: 0.62, life: 1, decay: 0.30 + Math.random() * 0.12,
        });
        p.markX = lx; p.markY = ly;
      }
    }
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
    /* v1.8.5 — 손을 떼도 눌린 자리가 한동안 남는다 (젤에 난 손자국) */
    if (this.full && p.depth > 0.04) {
      this._addMark({
        kind: 'dent',
        x: this.cx + p.x, y: this.cy + p.y,
        r: this.R * (0.42 + 0.18 * clamp(p.depth, 0, 1)),
        a: clamp(0.28 + p.depth * 0.55, 0, 0.92), life: 1, decay: 0.20,
      });
    }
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

  /* v1.8.5 — 전체 화면 표면에 남는 자국 (오목한 자리 · 끌린 결) */
  _addMark(mk) {
    if (!this.full || !mk) return null;
    this.marks.push(mk);
    while (this.marks.length > 36) this.marks.shift();
    return mk;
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
    this.clearMix();
    this.drops = [];
    this.tails = [];
    this.marks = [];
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

  /* ── v1.6.2 색 섞기 ───────────────────────────────── */
  clearMix() {
    this.mixSel = -1;
    this.mixColor = null;
    this.mixAmt = 0;
    this.marbles = [];
    this.mixWipes = 0;
    this._mixKey = '';
    this._artKey = '';
  }

  /** 보조 색을 고른다 (같은 색을 다시 누르면 해제) */
  pickMix(i) {
    if (i < 0 || i >= MIX_COLORS.length) return false;
    if (this.mixSel === i) { this.mixSel = -1; this.mixColor = null; this._artKey = ''; return true; }
    this.mixSel = i;
    this.mixColor = MIX_COLORS[i].c;
    if (this.mixAmt === 0) this.marbles = [];
    this._artKey = '';
    if (!this.idle) {
      this.audio?.slimePull?.();
      this.haptic?.('press');
    }
    return true;
  }

  /** 몸통 색 — 섞인 만큼 보조 색으로 옮겨 간다 */
  mixVisual() {
    const T = this.themeInfo;
    const k = clamp(this.mixAmt, 0, 1);
    if (!this.mixColor || k <= 0.001) return { c1: T.c1, c2: T.c2, c3: T.c3, deep: T.deep, glow: T.glow };
    return {
      c1: mix(T.c1, this.mixColor, k * 0.35),
      c2: mix(T.c2, this.mixColor, k * 0.85),
      c3: mix(T.c3, this.mixColor, k * 0.9),
      deep: mix(T.deep, this.mixColor, k * 0.62),
      glow: mix(T.glow, this.mixColor, k * 0.5),
    };
  }

  /** 반죽한 자리 — 마블링 얼룩이 생기고 섞임이 조금 진행된다 */
  knead(x, y, power = 1) {
    if (!this.mixColor) return false;
    const lx = x - this.cx;
    const ly = y - this.cy;
    const now = (this.t || 0);
    const last = this.marbles[this.marbles.length - 1];
    // 너무 촘촘히 쌓지 않는다 (가까운 얼룩은 그 자리만 키운다)
    if (last && Math.hypot(last.x - lx, last.y - ly) < this.R * 0.18) {
      last.r = Math.min(this.R * 0.55, last.r * 1.04);
      return false;
    }
    if (this.marbles.length >= 18) this.marbles.shift();
    this.marbles.push({
      x: lx, y: ly,
      r: this.R * (0.22 + Math.random() * 0.12),
      ang: Math.random() * TAU,
      spin: (Math.random() - 0.5) * 0.6,
      born: now,
    });
    this.mixAmt = clamp(this.mixAmt + 0.055 * power, 0, 1);
    this.mixWipes += 1;
    this._artKey = '';
    if (!this.idle && now - (this._lastMixSfx || -9) > 0.22) {
      this._lastMixSfx = now;
      this.audio?.slimePull?.();
      this.haptic?.('drag');
      emit(this, 'mix', { x, y, power: 0.6 });
    }
    return true;
  }

  /** 팔레트 자리 — 화면 아래 가운데 한 줄 */
  _placePalette() {
    const key = `${Math.round(this.w)}x${Math.round(this.h)}|${this.full ? this.insetBottom : 0}`;
    if (this._palKey === key && this._pal.length) return this._pal;
    const n = MIX_COLORS.length;
    const gap = 44;
    const r = 12;
    const labelW = 40;
    const totalW = labelW + gap * n;
    const x0 = clamp((this.w - totalW) / 2, 8, this.w);
    /* 전체 화면: 하단 패널 위 · 몰입 모드에서는 '복귀' 버튼 위 */
    const pad = this.full ? this.insetBottom + (this.insetBottom < 40 ? 62 : 4) : 0;
    const y = this.h - 26 - pad;
    const out = [];
    for (let i = 0; i < n; i++) {
      out.push({ i, x: x0 + labelW + gap * i + gap / 2 - 4, y, r });
    }
    this._palKey = key;
    this._pal = out;
    this.palBox = { x: x0 - 6, y: y - 20, w: Math.min(totalW + 12, this.w - 16), h: 40, labelX: x0 + 2 };
    return out;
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

    /* v1.8.5 — 표면 자국은 천천히 사라진다 */
    if (this.marks.length) {
      for (const mk of this.marks) mk.life -= dt * (mk.decay || 0.3);
      this.marks = this.marks.filter((mk) => mk.life > 0);
    }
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
  /* ══════════════════════════════════════════════════
     렌더 — 정적 젤 텍스처(몸통·스페큘러·접지 그림자)는 한 번만 굽고
     매 프레임 drawImage. 기포·눌림·늘어남만 매 프레임 그린다.
     ══════════════════════════════════════════════════ */
  draw(ctx) {
    /* v1.8.5 — 전체 화면 모드: 화면 전체가 젤 표면 */
    if (this.full) { this._drawFullStage(ctx); return; }
    const { cx, cy, R } = this;
    if (R < 4 || !this.pts.length) return;
    const T = this.themeInfo;
    const t0 = (typeof performance !== 'undefined' ? performance.now() : 0);
    this._ensureArt();
    const built = !!this.justBuilt;
    this.justBuilt = false;

    const pts = this.pts.map((p) => ({ x: cx + p.x, y: cy + p.y }));
    const wob = Math.sin(this.t * 0.9 + this.seed) * 0.008;
    const pressed = this.pressedAmount();

    /* 1) 접지 그림자 — 눌리면 조금 넓어지고 옅어진다 */
    if (this.shadow) {
      const bbS = this._bbox(pts);
      const wide = clamp(bbS.w / (2 * R), 1, 1.9);
      const sw = this.shadow.w * wide;
      const sh = this.shadow.h * (1 + pressed * 0.04);
      ctx.save();
      ctx.globalAlpha = 1 - pressed * 0.12;
      ctx.drawImage(this.shadow.canvas, cx - sw / 2, cy + R * 0.86 - sh / 2 + pressed * R * 0.02, sw, sh);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(wob);
    ctx.translate(-cx, -cy);

    /* 2) 몸통 젤 텍스처 — 변형된 실루엣으로 클립하고 균일 확대해 그린다 */
    const bb = this._bbox(pts);
    const sq = clamp((bb.rad / R) * 1.06, 0.94, 2.4);
    const S = this.body ? this.body.w : R * 2.7;
    ctx.save();
    closedSpline(ctx, pts);
    ctx.clip();
    if (this.body) {
      ctx.translate(bb.cx, bb.cy);
      ctx.scale(sq, sq);
      ctx.translate(-cx, -cy);
      ctx.drawImage(this.body.canvas, cx - S / 2, cy - S / 2, S, S);
      /* v1.5.0 커스텀 사진 무늬 — 젤 몸통 안쪽에 색으로 물든 사진 */
      if (this.texture) {
        ctx.save();
        ctx.globalAlpha = 0.72;
        ctx.drawImage(this.texture, cx - S / 2, cy - S / 2, S, S);
        ctx.restore();
      }
    }
    ctx.restore();

    /* 3) 젖은 스페큘러 — 당긴 방향으로 살짝 흔들린다 */
    if (this.spec) {
      const P = SLIME_STYLE[ART.variant] || SLIME_STYLE.B;
      let ox = 0, oy = 0, n = 0;
      for (const d of this.pulls.values()) { ox += d.pullX; oy += d.pullY; n++; }
      if (n) { ox /= n; oy /= n; }
      const k = clamp(this.elong, 0, 1.2);
      const dx = (ox / R) * R * 0.06 * k + Math.sin(this.t * 1.1 + this.seed) * R * 0.004;
      const dy = (oy / R) * R * 0.05 * k;
      const pw = this.spec.w, ph = this.spec.h;
      ctx.save();
      closedSpline(ctx, pts);
      ctx.clip();
      ctx.globalAlpha = clamp(0.86 + P.gloss * 0.12, 0, 1);
      ctx.drawImage(this.spec.canvas, cx - R * 0.34 - pw / 2 + dx, cy - R * 0.40 - ph / 2 + dy, pw, ph);
      ctx.restore();
    }

    ctx.save();
    closedSpline(ctx, pts);
    ctx.clip();

    this._drawBubbles(ctx, T);
    this._drawMarbles(ctx, T);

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

    this._drawDebris(ctx, T);

    /* v1.6.2 — 색 섞기 팔레트 (스테이지 아래 한 줄) */
    this._drawPalette(ctx);

    /* 계측 — 빌드가 든 프레임은 drawMs 평균에서 뺀다 */
    if (t0 && !built) {
      const dt = performance.now() - t0;
      this.drawMs = this.drawMs ? this.drawMs * 0.9 + dt * 0.1 : dt;
    }
  }

  /* ══════════════════════════════════════════════════
     v1.8.5 — 전체 화면 슬라임 무대
     화면 가장자리까지 같은 재료(젤)로 채우는 표면 레이어를 한 번만 굽고,
     매 프레임은 drawImage 1회 + 손가락 자리의 국소 변형만 그린다.
     ══════════════════════════════════════════════════ */
  _drawFullStage(ctx) {
    const { R, w, h } = this;
    if (R < 4 || !this.pts.length) return;
    const T = this.mixVisual();
    const t0 = (typeof performance !== 'undefined' ? performance.now() : 0);
    this._ensureSurface();
    if (this.surf) ctx.drawImage(this.surf.canvas, 0, 0, w, h);

    /* 섞은 색 — 표면 전체가 보조 색으로 물든다 */
    if (this.mixColor && this.mixAmt > 0.01) {
      const k = clamp(this.mixAmt, 0, 1);
      ctx.save();
      ctx.globalAlpha = k * 0.40;
      ctx.fillStyle = this.mixColor;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    this._drawBubbles(ctx, T);
    this._drawMarbles(ctx, T);
    this._drawMarks(ctx, T);
    this._drawLivePull(ctx, T);
    this._drawDebris(ctx, T);

    /* 끊어진 자리의 번짐 — 전체 화면에서는 손끝 자리에 띄운다 */
    if (this.snapFlash > 0.01) {
      for (const d of this.pulls.values()) {
        const fx = this.cx + d.x + d.pullX, fy = this.cy + d.y + d.pullY;
        ctx.save();
        ctx.globalAlpha = this.snapFlash * 0.34;
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(fx, fy, R * 0.22 * (1.5 - this.snapFlash), 0, TAU);
        ctx.stroke();
        ctx.restore();
        break;
      }
    }

    this._drawPalette(ctx);

    if (t0) {
      const dt = performance.now() - t0;
      this.drawMs = this.drawMs ? this.drawMs * 0.9 + dt * 0.1 : dt;
    }
  }

  /** 화면 표면 레이어 — 테마·크기당 1회만 굽는다 */
  _ensureSurface() {
    const w = Math.round(this.w), h = Math.round(this.h);
    if (!(w > 4) || !(h > 4)) return;
    const key = `${ART.variant}|${this.theme}|${w}x${h}`;
    if (key === this._surfKey && this.surf) return;
    this._surfKey = key;
    const t0 = (typeof performance !== 'undefined' ? performance.now() : 0);
    const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
    const ss = clamp(dpr, 2, 2.6);
    this.surf = this.surf || createLayer();
    const g = resizeLayer(this.surf, w, h, ss);
    this._paintSurface(g, w, h, ss);
    if (t0) {
      this.surfBuildMs = performance.now() - t0;
      this.surfBuilds += 1;
    }
  }

  _paintSurface(ctx, w, h, ss) {
    const T = this.themeInfo;
    const P = SLIME_STYLE[ART.variant] || SLIME_STYLE.B;
    const m = Math.min(w, h);
    const rnd = mulberry(9081 + this.theme * 71);
    const deepShade = mix(T.deep, '#6d5378', 0.30);

    /* ① 젤 바탕 — 위는 맑고 아래로 갈수록 진하다 */
    const g = ctx.createLinearGradient(w * 0.18, 0, w * 0.62, h);
    g.addColorStop(0, mix(T.c2, T.c1, 0.30));
    g.addColorStop(0.22, T.c2);
    g.addColorStop(0.52, T.c3);
    g.addColorStop(0.78, mix(T.c3, T.deep, 0.42));
    g.addColorStop(1, mix(T.c3, T.deep, 0.66));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    /* ② 재료가 고르지 않게 — 큰 색 얼룩 */
    for (let i = 0; i < 7; i++) {
      const x = w * (0.06 + rnd() * 0.88);
      const y = h * (0.04 + rnd() * 0.94);
      const rx = m * (0.24 + rnd() * 0.34);
      const tint = i % 2 ? T.c2 : T.glow;
      const a0 = 0.12 + rnd() * 0.10;
      ellipseGrad(ctx, x, y, rx, rx * (0.70 + rnd() * 0.50), [
        [0, withAlpha(tint, a0)],
        [0.6, withAlpha(tint, a0 * 0.36)],
        [1, withAlpha(tint, 0)],
      ]);
    }
    // 바닥으로 가라앉은 젤의 무게
    ellipseGrad(ctx, w * 0.5, h * 1.02, w * 0.74, h * 0.30, [
      [0, withAlpha(deepShade, 0.20 * P.form)],
      [0.55, withAlpha(deepShade, 0.10 * P.form)],
      [1, withAlpha(deepShade, 0)],
    ]);

    /* ③ 키 라이트 — 왼쪽 위에서 스며드는 빛 */
    ellipseGrad(ctx, w * 0.26, h * 0.10, Math.max(w, h) * 0.55, Math.max(w, h) * 0.42, [
      [0, 'rgba(255,255,255,0.28)'],
      [0.45, 'rgba(255,255,255,0.10)'],
      [1, 'rgba(255,255,255,0)'],
    ]);

    /* ③-b 젖은 광택 띠 — 젤을 가로지르는 큰 반사 */
    for (let i = 0; i < 4; i++) {
      const x = w * (0.10 + rnd() * 0.86);
      const y = h * (0.06 + rnd() * 0.86);
      const rx = m * (0.22 + rnd() * 0.26);
      const ry = rx * (0.16 + rnd() * 0.18);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.9 + rnd() * 1.2);
      ellipseGrad(ctx, 0, 0, rx, ry, [
        [0, `rgba(255,255,255,${0.16 + rnd() * 0.10})`],
        [0.55, 'rgba(255,255,255,0.07)'],
        [1, 'rgba(255,255,255,0)'],
      ]);
      ctx.restore();
    }

    /* ④ 재료 파츠 — 수박씨·큐브·진주·키위씨 … 를 화면 배율로 */
    this._paintParts(ctx, w, h, T, rnd, m);

    /* ⑤ 젤 속에 갇힌 기포 — 윗변에 반사가 맺히는 둥근 공기방울 */
    for (let i = 0; i < 14; i++) {
      const x = w * (0.03 + rnd() * 0.94);
      const y = h * (0.03 + rnd() * 0.94);
      const r = m * (0.008 + rnd() * 0.026);
      const bg = ctx.createRadialGradient(x - r * 0.30, y - r * 0.35, r * 0.06, x, y, r);
      bg.addColorStop(0, 'rgba(255,255,255,0.62)');
      bg.addColorStop(0.58, withAlpha(T.glow, 0.20));
      bg.addColorStop(1, withAlpha(T.deep, 0.06));
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
      // 위쪽만 남는 반사 호 — 종이 테두리처럼 보이지 않게
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.34)';
      ctx.lineWidth = Math.max(0.9, r * 0.10);
      ctx.beginPath();
      ctx.arc(x, y, r * 0.94, Math.PI * 1.05, Math.PI * 1.85);
      ctx.stroke();
      ctx.strokeStyle = withAlpha(T.deep, 0.10);
      ctx.lineWidth = Math.max(0.9, r * 0.10);
      ctx.beginPath();
      ctx.arc(x, y, r * 0.94, Math.PI * 0.12, Math.PI * 0.82);
      ctx.stroke();
      ctx.restore();
    }
    // 잔 기포 — 작고 촘촘하게 박힌 알갱이
    for (let i = 0; i < 30; i++) {
      const x = w * (0.02 + rnd() * 0.96);
      const y = h * (0.02 + rnd() * 0.96);
      const r = m * (0.0025 + rnd() * 0.0055);
      ctx.save();
      ctx.globalAlpha = 0.30 + rnd() * 0.34;
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    /* ⑥ 긁힌·늘어난 결 — 젖은 표면을 가로지르는 흰 실 */
    this._paintStreaks(ctx, w, h, m, rnd, P);

    /* ⑦ 미세 그레인 */
    const tile = grainTile({ size: 160, cell: clamp(Math.round(ss * 1.4), 2, 8), seed: 141 + this.theme * 7 });
    grainOver(ctx, tile, clamp(P.grain * 0.8, 0.03, 0.09), 'overlay');

    /* ⑧ 가장자리 비네트 — 아주 옅게 (모서리도 재료색을 유지한다) */
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.46, Math.min(w, h) * 0.46,
      w * 0.5, h * 0.46, Math.hypot(w, h) * 0.62);
    vig.addColorStop(0, withAlpha(deepShade, 0));
    vig.addColorStop(1, withAlpha(deepShade, 0.10));
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  /** 디자인별 재료 파츠를 화면 좌표에 뿌린다 */
  _paintParts(ctx, w, h, T, rnd, m) {
    const kind = T.deco || '';
    const spot = () => ({
      x: -w * 0.04 + rnd() * (w * 1.08),
      y: -h * 0.03 + rnd() * (h * 1.06),
    });

    const seed = (x, y, s) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rnd() * TAU);
      ctx.fillStyle = 'rgba(56,38,46,0.66)';
      ctx.beginPath();
      ctx.ellipse(0, 0, s, s * 0.55, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.42)';
      ctx.beginPath();
      ctx.ellipse(-s * 0.22, -s * 0.18, s * 0.30, s * 0.16, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    };

    const cube = (x, y, sz) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rnd() * 1.2 - 0.6);
      const cg = ctx.createLinearGradient(-sz, -sz, sz, sz);
      cg.addColorStop(0, 'rgba(255,220,228,0.95)');
      cg.addColorStop(0.42, 'rgba(255,124,150,0.92)');
      cg.addColorStop(1, 'rgba(202,44,80,0.94)');
      // 젤리 큐브 아래로 번지는 그늘
      const sh = ctx.createRadialGradient(0, sz * 0.55, sz * 0.1, 0, sz * 0.55, sz * 1.35);
      sh.addColorStop(0, 'rgba(176,44,74,0.26)');
      sh.addColorStop(1, 'rgba(176,44,74,0)');
      ctx.fillStyle = sh;
      ctx.beginPath();
      ctx.ellipse(0, sz * 0.52, sz * 1.25, sz * 0.7, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = cg;
      const rr = sz * 0.30;
      roundRect(ctx, -sz, -sz, sz * 2, sz * 2, rr);
      ctx.fill();
      // 윗면 — 빛을 받아 밝은 젤리 면
      ctx.fillStyle = 'rgba(255,236,240,0.34)';
      roundRect(ctx, -sz * 0.86, -sz * 0.88, sz * 1.72, sz * 0.72, rr * 0.8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.42)';
      ctx.lineWidth = Math.max(0.8, sz * 0.07);
      roundRect(ctx, -sz, -sz, sz * 2, sz * 2, rr);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.62)';
      ctx.beginPath();
      ctx.ellipse(-sz * 0.36, -sz * 0.46, sz * 0.34, sz * 0.14, -0.5, 0, TAU);
      ctx.fill();
      ctx.restore();
    };

    const pearl = (x, y, r, tint) => {
      const pg = ctx.createRadialGradient(x - r * 0.34, y - r * 0.38, r * 0.06, x, y, r * 1.05);
      pg.addColorStop(0, '#ffffff');
      pg.addColorStop(0.45, tint);
      pg.addColorStop(0.82, '#e9ddf0');
      pg.addColorStop(1, 'rgba(198,178,214,0.88)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = Math.max(0.8, r * 0.16);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.arc(x - r * 0.30, y - r * 0.34, r * 0.22, 0, TAU);
      ctx.fill();
    };

    const sparkle = (x, y, s) => {
      ctx.save();
      ctx.globalAlpha = 0.30 + rnd() * 0.34;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1, s * 0.22);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - s, y); ctx.lineTo(x + s, y);
      ctx.moveTo(x, y - s); ctx.lineTo(x, y + s);
      ctx.stroke();
      ctx.restore();
    };

    if (kind === 'seeds') {
      /* 수박 — 검은 씨앗과 빨간 젤리 큐브가 표면에 박혀 있다 */
      for (let i = 0; i < 26; i++) {
        const p = spot();
        seed(p.x, p.y, m * (0.020 + rnd() * 0.012));
      }
      for (let i = 0; i < 11; i++) {
        const p = spot();
        cube(p.x, p.y, m * (0.036 + rnd() * 0.024));
      }
      for (let i = 0; i < 18; i++) {
        const p = spot();
        sparkle(p.x, p.y, m * (0.006 + rnd() * 0.008));
      }
      return;
    }

    if (kind === 'kiwi') {
      /* 키위 — 단면 슬라이스 두세 장 + 씨앗 + 방사 결 */
      const slice = (sx, sy, sr) => {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(rnd() * TAU);
        const sg = ctx.createRadialGradient(0, 0, sr * 0.1, 0, 0, sr);
        sg.addColorStop(0, 'rgba(255,255,255,0.92)');
        sg.addColorStop(0.32, 'rgba(214,244,140,0.94)');
        sg.addColorStop(0.74, 'rgba(140,203,74,0.94)');
        sg.addColorStop(1, 'rgba(98,162,46,0.94)');
        ctx.beginPath();
        ctx.arc(0, 0, sr, 0, TAU);
        ctx.fillStyle = sg;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = Math.max(1.2, sr * 0.05);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.30)';
        ctx.lineWidth = Math.max(1, sr * 0.018);
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * TAU;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * sr * 0.26, Math.sin(a) * sr * 0.26);
          ctx.lineTo(Math.cos(a) * sr * 0.94, Math.sin(a) * sr * 0.94);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(52,48,26,0.85)';
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * TAU;
          ctx.beginPath();
          ctx.ellipse(Math.cos(a) * sr * 0.54, Math.sin(a) * sr * 0.54,
            sr * 0.045, sr * 0.075, a, 0, TAU);
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(0, 0, sr * 0.22, 0, TAU);
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.fill();
        ctx.restore();
      };
      for (let i = 0; i < 3; i++) {
        const p = spot();
        slice(p.x, p.y, m * (0.075 + rnd() * 0.045));
      }
      for (let i = 0; i < 22; i++) {
        const p = spot();
        seed(p.x, p.y, m * (0.010 + rnd() * 0.008));
      }
      return;
    }

    if (kind === 'rainbow') {
      /* 무지개 — 화면을 대각으로 가로지르는 파스텔 띠 */
      const cols = ['#ffc2d8', '#ffdcc4', '#ffeeb0', '#cdf0c6', '#bfe2ff', '#d9ccfb'];
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.translate(w / 2, h / 2);
      ctx.rotate(-0.72);
      const span = Math.hypot(w, h);
      const bw = span * 0.20;
      for (let i = 0; i < cols.length; i++) {
        ctx.globalAlpha = 0.34;
        ctx.fillStyle = cols[i];
        const y = -span * 0.75 + i * bw;
        ctx.fillRect(-span, y, span * 2, bw * 1.02);
      }
      ctx.restore();
      for (let i = 0; i < 8; i++) {
        const p = spot();
        sparkle(p.x, p.y, m * (0.008 + rnd() * 0.010));
      }
      return;
    }

    if (kind === 'ocean') {
      /* 바다 — 잔 물결과 기포 고리 */
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const y = h * (0.08 + i * 0.16);
        ctx.globalAlpha = 0.20 + (i % 2) * 0.08;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1.4, m * 0.008);
        ctx.beginPath();
        ctx.moveTo(-w * 0.05, y);
        for (let x = -w * 0.05; x <= w * 1.05; x += w / 20) {
          ctx.lineTo(x, y + Math.sin((x / (w * 0.26)) * TAU + i * 0.9) * m * 0.012);
        }
        ctx.stroke();
      }
      for (let i = 0; i < 16; i++) {
        const p = spot();
        const r = m * (0.010 + rnd() * 0.020);
        ctx.globalAlpha = 0.30;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    if (kind === 'butter') {
      /* 버터 — 크림 소용돌이 */
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const p = spot();
        const r = m * (0.10 + rnd() * 0.14);
        ctx.globalAlpha = 0.24;
        ctx.strokeStyle = '#fffdf2';
        ctx.lineWidth = Math.max(2, m * 0.016);
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0.3 + i, Math.PI * 1.4 + i);
        ctx.stroke();
        ctx.globalAlpha = 0.10;
        ctx.strokeStyle = '#e2b978';
        ctx.lineWidth = Math.max(1.2, m * 0.008);
        ctx.beginPath();
        ctx.arc(p.x + r * 0.18, p.y + r * 0.14, r * 0.72, 0.5, Math.PI * 1.7);
        ctx.stroke();
      }
      ctx.restore();
      for (let i = 0; i < 24; i++) {
        const p = spot();
        ctx.save();
        ctx.globalAlpha = 0.16;
        ctx.fillStyle = '#fffdf6';
        ctx.beginPath();
        ctx.arc(p.x, p.y, m * (0.003 + rnd() * 0.005), 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      return;
    }

    if (kind === 'clouds') {
      const puff = (x, y, r, a) => {
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = '#ffffff';
        for (const [ox, oy, k] of [[-0.55, 0.10, 0.55], [-0.10, -0.18, 0.72], [0.34, 0.02, 0.60], [0.66, 0.18, 0.42]]) {
          ctx.beginPath();
          ctx.ellipse(x + ox * r, y + oy * r, r * k, r * k * 0.76, 0, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      };
      for (let i = 0; i < 7; i++) {
        const p = spot();
        puff(p.x, p.y, m * (0.16 + rnd() * 0.16), 0.34 + rnd() * 0.22);
      }
      return;
    }

    if (kind === 'crystals') {
      /* 샤베트 — 고운 설탕 결정 */
      for (let i = 0; i < 150; i++) {
        const p = spot();
        ctx.save();
        ctx.globalAlpha = 0.18 + rnd() * 0.34;
        ctx.fillStyle = rnd() > 0.72 ? '#ffe3d4' : '#ffffff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, m * (0.002 + rnd() * 0.005), 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      for (let i = 0; i < 14; i++) {
        const p = spot();
        sparkle(p.x, p.y, m * (0.006 + rnd() * 0.010));
      }
      return;
    }

    if (kind === 'pearls') {
      /* 진주 크런치 — 무지갯빛 구슬이 표면에 박혀 있다 */
      const tints = ['#ffd9ea', '#e2d6ff', '#f7c8dd', '#d8ccff', '#ffe6f2', '#ffffff'];
      for (let i = 0; i < 54; i++) {
        const p = spot();
        pearl(p.x, p.y, m * (0.010 + rnd() * 0.014), tints[i % tints.length]);
      }
      return;
    }

    if (kind === 'wax') {
      /* 왁뿌 — 반투명 납결과 잔 균열, 파스텔 구슬 */
      ctx.save();
      ctx.globalAlpha = 0.26;
      ctx.strokeStyle = '#ffffff';
      ctx.lineCap = 'round';
      for (let i = 0; i < 8; i++) {
        const y0 = -h * 0.05 + rnd() * h * 1.1;
        ctx.lineWidth = m * (0.014 + rnd() * 0.020);
        ctx.beginPath();
        ctx.moveTo(-w * 0.1, y0);
        ctx.bezierCurveTo(w * 0.3, y0 - m * 0.09, w * 0.6, y0 + m * 0.08, w * 1.1, y0 - m * 0.03);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.22;
      ctx.strokeStyle = 'rgba(126,196,178,0.9)';
      ctx.lineWidth = Math.max(1, m * 0.004);
      for (let i = 0; i < 14; i++) {
        const p = spot();
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + m * (0.04 + rnd() * 0.06), p.y + (rnd() - 0.5) * m * 0.05);
        ctx.lineTo(p.x + m * (0.09 + rnd() * 0.07), p.y + (rnd() - 0.5) * m * 0.09);
        ctx.stroke();
      }
      ctx.restore();
      const beads = ['#cfe6ff', '#fff0c4', '#ffd9e6', '#d9f0e2'];
      for (let i = 0; i < 5; i++) {
        const p = spot();
        pearl(p.x, p.y, m * (0.020 + rnd() * 0.014), beads[i % beads.length]);
      }
      return;
    }

    /* 이름 없는 색 슬라임 — 고운 알갱이와 작은 광택 */
    for (let i = 0; i < 26; i++) {
      const p = spot();
      ctx.save();
      ctx.globalAlpha = 0.14 + rnd() * 0.20;
      ctx.fillStyle = rnd() > 0.6 ? withAlpha(T.glow, 0.9) : 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, m * (0.003 + rnd() * 0.008), 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  /** 젖은 표면을 가로지르는 흰 결 — 레퍼런스의 긁힘·늘어난 자국 */
  _paintStreaks(ctx, w, h, m, rnd, P) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const x0 = -w * 0.12 + rnd() * w * 1.2;
      const y0 = -h * 0.10 + rnd() * h * 1.2;
      const len = m * (0.10 + rnd() * 0.28);
      const ang = -0.9 + rnd() * 1.8;
      const bend = (rnd() - 0.5) * len * 0.9;
      const ux = Math.cos(ang), uy = Math.sin(ang);
      const nx = -uy, ny = ux;
      ctx.globalAlpha = clamp((0.07 + rnd() * 0.15) * (0.55 + P.wet * 0.7), 0, 0.36);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.4, m * (0.004 + rnd() * 0.012));
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(x0 + ux * len * 0.5 + nx * bend, y0 + uy * len * 0.5 + ny * bend,
        x0 + ux * len, y0 + uy * len);
      ctx.stroke();
    }
    for (let i = 0; i < 7; i++) {
      const x0 = rnd() * w;
      const y0 = rnd() * h;
      const len = m * (0.05 + rnd() * 0.14);
      const ang = -1.2 + rnd() * 2.4;
      const ux = Math.cos(ang), uy = Math.sin(ang);
      ctx.globalAlpha = 0.28 + rnd() * 0.22;
      ctx.lineWidth = Math.max(1, m * 0.0032);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(x0 + ux * len * 0.6 - uy * len * 0.18, y0 + uy * len * 0.6 + ux * len * 0.18,
        x0 + ux * len, y0 + uy * len);
      ctx.stroke();
    }
    ctx.restore();
    for (let i = 0; i < 5; i++) {
      const x = w * rnd(), y = h * rnd(), r = m * (0.05 + rnd() * 0.09);
      ellipseGrad(ctx, x, y, r, r * 0.7, [
        [0, 'rgba(255,255,255,0.16)'],
        [1, 'rgba(255,255,255,0)'],
      ]);
    }
  }

  /** 손이 남긴 자국 — 오목한 자리와 끌린 결 */
  _drawMarks(ctx, T) {
    const deep = mix(T.deep, '#5d4a68', 0.35);
    for (const mk of this.marks) {
      const a = clamp(mk.life, 0, 1) * (mk.a || 0.5);
      if (a <= 0.01) continue;
      if (mk.kind === 'dent') {
        const r = mk.r * (1 + (1 - mk.life) * 0.22);
        const g = ctx.createRadialGradient(mk.x - r * 0.22, mk.y - r * 0.28, r * 0.05, mk.x, mk.y, r);
        g.addColorStop(0, withAlpha(deep, 0.26 * a));
        g.addColorStop(0.50, withAlpha(deep, 0.15 * a));
        g.addColorStop(1, withAlpha(deep, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(mk.x, mk.y, r, 0, TAU);
        ctx.fill();
        ellipseGrad(ctx, mk.x, mk.y + r * 0.42, r * 0.72, r * 0.20, [
          [0, withAlpha(T.glow, 0.28 * a)],
          [0.55, withAlpha(T.glow, 0.10 * a)],
          [1, withAlpha(T.glow, 0)],
        ]);
        continue;
      }
      /* streak — 끌린 자리의 젖은 결: 파인 홈 + 밝은 실 */
      const dx = mk.x1 - mk.x0, dy = mk.y1 - mk.y0;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      const mxp = (mk.x0 + mk.x1) / 2 + nx * mk.bend;
      const myp = (mk.y0 + mk.y1) / 2 + ny * mk.bend;
      ctx.save();
      ctx.lineCap = 'round';
      // 파인 홈
      ctx.strokeStyle = withAlpha(deep, 0.20 * a);
      ctx.lineWidth = Math.max(2.2, mk.w * 1.05);
      ctx.beginPath();
      ctx.moveTo(mk.x0, mk.y0);
      ctx.quadraticCurveTo(mxp, myp, mk.x1, mk.y1);
      ctx.stroke();
      // 홈 안의 젖은 반사
      ctx.strokeStyle = `rgba(255,255,255,${clamp(0.52 * a, 0, 1)})`;
      ctx.lineWidth = Math.max(1.2, mk.w * (0.34 + 0.30 * mk.life));
      ctx.beginPath();
      ctx.moveTo(mk.x0 - nx * mk.w * 0.14, mk.y0 - ny * mk.w * 0.14);
      ctx.quadraticCurveTo(mxp - nx * mk.w * 0.14, myp - ny * mk.w * 0.14,
        mk.x1 - nx * mk.w * 0.14, mk.y1 - ny * mk.w * 0.14);
      ctx.stroke();
      // 홈 아래 살이 밀려 올라온 밝은 턱
      ctx.strokeStyle = withAlpha(T.glow, 0.30 * a);
      ctx.lineWidth = Math.max(1.4, mk.w * 0.42);
      ctx.beginPath();
      ctx.moveTo(mk.x0 + nx * mk.w * 0.55, mk.y0 + ny * mk.w * 0.55);
      ctx.quadraticCurveTo(mxp + nx * mk.w * 0.55, myp + ny * mk.w * 0.55,
        mk.x1 + nx * mk.w * 0.55, mk.y1 + ny * mk.w * 0.55);
      ctx.stroke();
      ctx.restore();
    }
  }

  /** 지금 손가락 아래의 변형 — 눌린 오목한 자리와 손끝을 따라 늘어난 젤 */
  _drawLivePull(ctx, T) {
    const { cx, cy, R } = this;
    const deep = mix(T.deep, '#5d4a68', 0.35);
    for (const d of this.pulls.values()) {
      if (d.broken) continue;
      const dep = clamp(d.depth, 0, 1.2);
      /* 화면 전체에서는 손끝 자체가 당김의 끝이다 — 물리(경계)와 별개로 손끝까지 그린다 */
      let vx = (d.gx != null ? d.gx : d.x) - d.x;
      let vy = (d.gy != null ? d.gy : d.y) - d.y;
      const vl = Math.hypot(vx, vy);
      const cap = R * 2.2;
      if (vl > cap) { vx = (vx / vl) * cap; vy = (vy / vl) * cap; }
      const pl = Math.hypot(vx, vy);
      const k = clamp(pl / (R * 1.15), 0, 1);
      const ax = cx + d.x, ay = cy + d.y;
      const fx = ax + vx, fy = ay + vy;

      /* 눌림 — 손가락이 파고든 오목한 자리 */
      if (dep > 0.06) {
        const press = dep * (1 - k * 0.65);
        const r0 = R * 0.46;
        const g = ctx.createRadialGradient(ax - r0 * 0.24, ay - r0 * 0.30, r0 * 0.04, ax, ay, r0);
        g.addColorStop(0, withAlpha(deep, 0.46 * press));
        g.addColorStop(0.36, withAlpha(deep, 0.30 * press));
        g.addColorStop(0.68, withAlpha(deep, 0.11 * press));
        g.addColorStop(1, withAlpha(deep, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(ax, ay, r0, 0, TAU);
        ctx.fill();
        // 오목한 자리 안쪽의 진한 바닥
        ellipseGrad(ctx, ax + r0 * 0.04, ay + r0 * 0.10, r0 * 0.48, r0 * 0.36, [
          [0, withAlpha(deep, 0.34 * press)],
          [0.7, withAlpha(deep, 0.10 * press)],
          [1, withAlpha(deep, 0)],
        ]);
        // 빛을 받는 반대쪽 벽 — 오목한 자리 위쪽의 밝은 호
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.24 * press).toFixed(3) + ')';
        ctx.lineWidth = Math.max(1.4, r0 * 0.07);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(ax, ay, r0 * 0.78, Math.PI * 1.16, Math.PI * 1.82);
        ctx.stroke();
        ctx.restore();
        // 살이 밀려나온 턱 — 오목한 자리 아래의 밝은 테
        ellipseGrad(ctx, ax + r0 * 0.06, ay + r0 * 0.52, r0 * 0.80, r0 * 0.26, [
          [0, withAlpha(T.glow, 0.50 * press)],
          [0.6, withAlpha(T.glow, 0.18 * press)],
          [1, withAlpha(T.glow, 0)],
        ]);
        // 손끝 반사
        ctx.save();
        ctx.globalAlpha = 0.40 * press;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(ax - r0 * 0.18, ay - r0 * 0.24, r0 * 0.16, r0 * 0.10, -0.6, 0, TAU);
        ctx.fill();
        ctx.restore();
      }

      /* 당김 — 표면이 손끝을 따라 늘어난다 */
      if (pl > R * 0.08) {
        const ux = vx / pl, uy = vy / pl;
        const nx = -uy, ny = ux;
        const wide = R * (0.34 - 0.14 * Math.min(1, pl / (R * 1.6)));
        const thin = clamp((pl / R - 1.5) / 0.7, 0, 1);
        const mx = (ax + fx) / 2, my = (ay + fy) / 2;
        ctx.save();
        ctx.lineCap = 'round';
        // ① 바깥 그늘 — 늘어난 젤의 테두리
        ctx.strokeStyle = withAlpha(deep, 0.16 + 0.20 * k);
        ctx.lineWidth = wide * 1.18;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.quadraticCurveTo(mx + nx * wide * 0.22, my + ny * wide * 0.22, fx, fy);
        ctx.stroke();
        // ② 늘어난 젤 몸통 — 손끝으로 갈수록 맑게
        const gg = ctx.createLinearGradient(ax, ay, fx, fy);
        gg.addColorStop(0, withAlpha(T.c2, 0.46 + 0.24 * k));
        gg.addColorStop(0.42, withAlpha(T.glow, 0.50 + 0.26 * k));
        gg.addColorStop(1, withAlpha(T.c1, 0.34 + 0.30 * k));
        ctx.strokeStyle = gg;
        ctx.lineWidth = wide;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.quadraticCurveTo(mx + nx * wide * 0.22, my + ny * wide * 0.22, fx, fy);
        ctx.stroke();
        // ③ 젖은 심 — 가운데를 흐르는 밝은 반사
        ctx.strokeStyle = `rgba(255,255,255,${clamp(0.42 + 0.34 * k, 0, 0.92)})`;
        ctx.lineWidth = wide * (0.30 - 0.12 * thin);
        ctx.beginPath();
        ctx.moveTo(ax - nx * wide * 0.10, ay - ny * wide * 0.10);
        ctx.quadraticCurveTo(mx - nx * wide * 0.16, my - ny * wide * 0.16,
          fx - nx * wide * 0.04, fy - ny * wide * 0.04);
        ctx.stroke();
        // ④ 가는 실 두 가닥 — 늘어난 결
        ctx.strokeStyle = `rgba(255,255,255,${clamp(0.20 + 0.42 * k, 0, 0.78)})`;
        ctx.lineWidth = Math.max(1, R * 0.014 * (1 - thin * 0.45));
        for (const sgn of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(ax + nx * wide * 0.22 * sgn, ay + ny * wide * 0.22 * sgn);
          ctx.quadraticCurveTo(mx + nx * wide * 0.26 * sgn, my + ny * wide * 0.26 * sgn,
            fx + nx * wide * 0.08 * sgn, fy + ny * wide * 0.08 * sgn);
          ctx.stroke();
        }
        ctx.restore();

        // 목이 조여드는 주름
        const base = Math.atan2(uy, ux);
        ctx.save();
        for (let i = -1; i <= 1; i++) {
          const rr = R * (0.46 + i * 0.10);
          ctx.strokeStyle = i === 0 ? `rgba(255,255,255,${0.20 * k})` : withAlpha(deep, 0.14 * k);
          ctx.lineWidth = Math.max(1, R * 0.016);
          ctx.beginPath();
          ctx.arc(ax, ay, rr, base - 0.75 - i * 0.08, base + 0.75 - i * 0.08);
          ctx.stroke();
        }
        ctx.restore();

        // 손끝에 맺힌 방울
        if (pl > R * 0.35) {
          const r = Math.max(2.4, R * (0.17 - 0.11 * thin));
          const dg = ctx.createRadialGradient(fx - r * 0.32, fy - r * 0.36, r * 0.08, fx, fy, r);
          dg.addColorStop(0, 'rgba(255,255,255,0.96)');
          dg.addColorStop(0.55, T.c2);
          dg.addColorStop(1, T.c3);
          ctx.save();
          ctx.globalAlpha = clamp(0.40 + k * 0.56, 0, 0.96);
          ctx.fillStyle = dg;
          ctx.beginPath();
          ctx.arc(fx, fy, r, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.8)';
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.restore();
        }
      }
    }
  }

  /* ── v1.8.5 공용 그리기 조각 (일반 무대·전체 화면 공용) ────────── */
  _drawBubbles(ctx, T) {
    const { cx, cy, R } = this;
    if (!this.bubbles.length) return;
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
}

  _drawMarbles(ctx, T) {
    const { cx, cy } = this;
    if (!this.mixColor || !this.marbles.length) return;
      /* v1.6.2 — 마블링: 반죽한 자리에 보조 색이 소용돌이로 섞여 든다.
         주무를수록(mixAmt↑) 얼룩의 진하기가 옅어지고 몸통 전체 색이 섞인 색으로 간다. */
      if (this.mixColor && this.marbles.length) {
        const fade = 1 - clamp(this.mixAmt, 0, 1) * 0.82;
        for (const mb of this.marbles) {
          const mx = cx + mb.x;
          const my = cy + mb.y;
          const rr = mb.r * (1 + Math.sin(this.t * 1.6 + mb.born) * 0.03);
          ctx.save();
          ctx.translate(mx, my);
          ctx.rotate(mb.ang + this.t * mb.spin * 0.35);
          // 소용돌이 — 두 갈래 나선
          for (let k = 0; k < 2; k++) {
            ctx.beginPath();
            ctx.globalAlpha = (0.5 * fade) / (k + 1);
            ctx.strokeStyle = this.mixColor;
            ctx.lineWidth = Math.max(2, rr * 0.42);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(0, 0, rr * (0.30 + 0.38 * k), k ? 0.4 : 2.2, k ? 4.0 : 5.6);
            ctx.stroke();
          }
          // 얼룩 중심
          const g2 = ctx.createRadialGradient(0, 0, rr * 0.05, 0, 0, rr);
          g2.addColorStop(0, withAlpha(this.mixColor, 0.55 * fade));
          g2.addColorStop(0.62, withAlpha(this.mixColor, 0.24 * fade));
          g2.addColorStop(1, withAlpha(this.mixColor, 0));
          ctx.globalAlpha = 1;
          ctx.fillStyle = g2;
          ctx.beginPath();
          ctx.arc(0, 0, rr, 0, TAU);
          ctx.fill();
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      }
}

  _drawDebris(ctx, T) {
    const { cx, cy, R } = this;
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

  /* ── v1.6.2 색 섞기 팔레트 ───────────────────────── */
  _drawPalette(ctx) {
    const pal = this._placePalette();
    const box = this.palBox;
    if (!box || !pal.length || this.h < 260) return;
    ctx.save();
    roundRect(ctx, box.x, box.y, box.w, box.h, box.h / 2);
    ctx.fillStyle = 'rgba(255,255,255,0.74)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.98)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // 라벨
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(140,124,158,0.95)';
    ctx.font = '800 9.5px system-ui, -apple-system, "Noto Sans KR", sans-serif';
    ctx.fillText('섞을 색', box.labelX, box.y + box.h / 2 - 1);
    // 색 동그라미
    for (const d of pal) {
      const sel = this.mixSel === d.i;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r + 3.5, 0, TAU);
      ctx.fillStyle = sel ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.6)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, TAU);
      ctx.fillStyle = MIX_COLORS[d.i].c;
      ctx.fill();
      ctx.strokeStyle = sel ? 'rgba(150,120,180,0.95)' : 'rgba(190,176,208,0.7)';
      ctx.lineWidth = sel ? 2.2 : 1.2;
      ctx.stroke();
      // 광택
      ctx.beginPath();
      ctx.arc(d.x - d.r * 0.3, d.y - d.r * 0.34, d.r * 0.30, 0, TAU);
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fill();
      // 섞인 정도 — 고른 색 둘레에 호
      if (sel && this.mixAmt > 0.01) {
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r + 5.5, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(this.mixAmt, 0, 1));
        ctx.strokeStyle = rgba(this.mixColor || '#d8b4f8', 0.9);
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _bbox(pts) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    let rad = 1;
    for (const p of pts) rad = Math.max(rad, Math.hypot(p.x - cx, p.y - cy));
    return { w: maxX - minX, h: maxY - minY, minX, maxX, minY, maxY, cx, cy, rad };
  }

  /* ── 정적 아트 레이어 생성 (테마·크기당 1회) ───────────── */
  _ensureArt() {
    const R = this.R;
    if (R < 4 || !this.w) return;
    const sid = SPRITE_IDS.slime.includes(this.themeInfo.id) ? this.themeInfo.id : null;
    const sprTag = (spriteMode() && sid && spriteOK('slime', sid)) ? `spr:${sid}` : 'proc';
    const mixTag = this.mixColor ? `${this.mixColor}:${(Math.round(this.mixAmt * 12) / 12).toFixed(2)}` : 'mix0';
    const key = `${ART.variant}|${this.theme}|${Math.round(R)}|tex:${this.texture ? this.textureVersion : 'none'}|${sprTag}|${mixTag}`;
    if (key === this._artKey && this.body) return;
    this._artKey = key;
    const t0 = (typeof performance !== 'undefined' ? performance.now() : 0);
    const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
    const ss = clamp(dpr, 2, 3) * 1.15;

    // 접지 그림자
    const sw = R * 4.0, sh = R * 1.9;
    this.shadow = this.shadow || createLayer();
    this._paintShadow(resizeLayer(this.shadow, sw, sh, ss), sw, sh);

    // 몸통 젤 텍스처
    const S = R * 2.7;
    this.body = this.body || createLayer();
    this._paintBody(resizeLayer(this.body, S, S, ss), S, ss);

    // 젖은 스페큘러
    const pS = R * 1.25;
    this.spec = this.spec || createLayer();
    this._paintSpec(resizeLayer(this.spec, pS, pS, ss), pS);

    if (t0) {
      this.lastBuildMs = performance.now() - t0;
      this.builds += 1;
    }
    this.justBuilt = true;
  }

  _paintShadow(ctx, w, h) {
    const R = this.R;
    const T = this.themeInfo;
    const cx = w / 2, cy = h / 2;
    const dark = mix(T.deep, '#7d5a86', 0.42);
    // 넓게 퍼지는 그림자
    ellipseGrad(ctx, cx, cy, R * 1.55, R * 0.40, [
      [0, withAlpha(dark, 0.17)],
      [0.44, withAlpha(dark, 0.11)],
      [0.76, withAlpha(dark, 0.035)],
      [1, withAlpha(dark, 0)],
    ]);
    // 몸통 바로 아래 진한 접지
    ellipseGrad(ctx, cx, cy + R * 0.02, R * 1.02, R * 0.21, [
      [0, withAlpha(dark, 0.26)],
      [0.55, withAlpha(dark, 0.14)],
      [1, withAlpha(dark, 0)],
    ]);
    // 젖은 바닥에 비친 따뜻한 빛
    ellipseGrad(ctx, cx, cy + R * 0.22, R * 1.30, R * 0.24, [
      [0, 'rgba(255,224,204,0.20)'],
      [0.6, 'rgba(255,224,204,0.07)'],
      [1, 'rgba(255,224,204,0)'],
    ]);
  }

  _paintBody(ctx, S, ss) {
    const R = this.R;
    const c = S / 2;
    const T0 = this.themeInfo;
    /* v1.6.2 — 섞인 만큼 몸통 색이 보조 색 쪽으로 간다 */
    const MV = this.mixVisual();
    const T = { ...T0, c1: MV.c1, c2: MV.c2, c3: MV.c3, deep: MV.deep, glow: MV.glow };
    const V = ART.variant;
    const P = SLIME_STYLE[V] || SLIME_STYLE.B;
    const gloss = (T.gloss ?? 1) * P.gloss;
    const deepShade = mix(T.deep, '#6d5378', 0.24);
    /* v1.7.2 — 원화가 있는 디자인은 원화 자체의 테두리 색을 젤과 잇는다 */
    const hasSpr = spriteMode() && SPRITE_IDS.slime.includes(T.id) && spriteOK('slime', T.id);
    const rimC = hasSpr ? (slimeRim(T.id) || T.c3) : T.c1;

    ctx.save();
    ctx.beginPath();
    ctx.arc(c, c, R * 1.08, 0, TAU);
    ctx.clip();

    /* ① 젤 몸통 — 위는 맑고 아래로 갈수록 진해진다 */
    const g = ctx.createLinearGradient(0, c - R * 1.02, 0, c + R * 1.02);
    g.addColorStop(0, T.c1);
    g.addColorStop(0.15, T.c2);
    g.addColorStop(0.56, T.c3);
    g.addColorStop(0.88, mix(T.c3, T.deep, 0.55));
    g.addColorStop(1, mix(T.c3, T.deep, 0.94));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);

    /* ② 좌상단 키 라이트 — 투명 젤을 통과한 빛 */
    ellipseGrad(ctx, c - R * 0.26, c - R * 0.34, R * 1.08, R * 1.00, [
      [0, 'rgba(255,255,255,0.56)'],
      [0.42, 'rgba(255,255,255,0.15)'],
      [0.78, 'rgba(255,255,255,0.03)'],
      [1, 'rgba(255,255,255,0)'],
    ]);

    /* ③ 우하단 폼 셰이도우 — 둥근 젤 덩어리 */
    ellipseGrad(ctx, c + R * 0.36, c + R * 0.42, R * 1.40, R * 1.28, [
      [0, withAlpha(deepShade, 0.17 * P.form)],
      [0.36, withAlpha(deepShade, 0.12 * P.form)],
      [0.64, withAlpha(deepShade, 0.05 * P.form)],
      [1, withAlpha(deepShade, 0)],
    ]);

    /* ④ 하단 접지 그늘 — 바닥에 퍼진 젤 */
    ellipseGrad(ctx, c, c + R * 1.0, R * 1.15, R * 0.54, [
      [0, withAlpha(deepShade, 0.30 * P.form)],
      [0.5, withAlpha(deepShade, 0.14 * P.form)],
      [0.8, withAlpha(deepShade, 0.04 * P.form)],
      [1, withAlpha(deepShade, 0)],
    ]);

    /* ⑤ 내부 굴절 — 바닥을 통과한 빛이 젤 안에서 모이는 밝은 띠 */
    const caus = ctx.createRadialGradient(c + R * 0.04, c + R * 0.58, R * 0.02, c + R * 0.04, c + R * 0.58, R * 0.52);
    caus.addColorStop(0, withAlpha(T.glow, 0.5 * P.caustic));
    caus.addColorStop(0.5, withAlpha(T.glow, 0.16 * P.caustic));
    caus.addColorStop(1, withAlpha(T.glow, 0));
    ctx.fillStyle = caus;
    ctx.fillRect(0, 0, S, S);
    // 젤 속에 맺힌 굴절 초승달
    ctx.save();
    ctx.strokeStyle = withAlpha(T.c1, 0.42 * P.caustic);
    ctx.lineWidth = Math.max(1.2, R * 0.035);
    ctx.beginPath();
    ctx.arc(c, c + R * 0.10, R * 0.62, 0.22 * Math.PI, 0.78 * Math.PI);
    ctx.stroke();
    ctx.restore();

    /* ⑥ 표면 아래 산란 — 가장자리로 갈수록 젤이 빛을 머금는다 */
    const sssCol = mix(T.c2, '#ffffff', 0.42);
    const sss = ctx.createRadialGradient(c, c, R * 0.52, c, c, R * 1.06);
    sss.addColorStop(0, withAlpha(sssCol, 0));
    sss.addColorStop(0.62, withAlpha(sssCol, 0.07 * P.sss));
    sss.addColorStop(0.9, withAlpha(sssCol, 0.20 * P.sss));
    sss.addColorStop(1, withAlpha(sssCol, 0.30 * P.sss));
    ctx.fillStyle = sss;
    ctx.fillRect(0, 0, S, S);

    /* ⑦ 가장자리 투과 — 젤 테두리가 밝게 비치는 이중 윤곽.
       v1.7.2 원화 경로에서는 흰 테가 도드라지므로 원화 테두리 색을 옅게 쓴다 */
    const rimK = hasSpr ? 0.34 : 1;
    ctx.save();
    ctx.strokeStyle = withAlpha(T.deep, 0.10 * rimK);
    ctx.lineWidth = Math.max(3, R * 0.10);
    ctx.beginPath();
    ctx.arc(c, c, R * 0.90, 0, TAU);
    ctx.stroke();
    ctx.restore();
    const jg = ctx.createRadialGradient(c, c, R * 0.72, c, c, R * 1.04);
    jg.addColorStop(0, 'rgba(255,255,255,0)');
    jg.addColorStop(0.70, withAlpha(rimC, 0.10 * P.sss * rimK));
    jg.addColorStop(0.92, withAlpha(rimC, 0.26 * P.sss * rimK));
    jg.addColorStop(1, withAlpha(rimC, 0.06 * P.sss * rimK));
    ctx.fillStyle = jg;
    ctx.fillRect(0, 0, S, S);

    /* ⑦-b v1.7.2 — 원화 질감 (수박씨·진주·키위씨 같은 실제 재질).
       v1.6.4의 흰 접시·잘린 테를 없애려고 원화 자체를 다시 구웠다(tools/clean_slime.py):
       바닥의 흰 접시를 오브젝트 색으로 메우고, 가장자리 알파를 타원 페더로 깎았다.
       여기서는 몸통 타원 비율(1.06 : 0.80 → 세로 0.775)에 맞춰 그리고,
       원화가 옅어지는 바깥 띠 아래를 '원화 테두리 색'으로 깔아 경계선이 보이지 않게 한다. */
    const sidT = SPRITE_IDS.slime.includes(T.id) ? T.id : null;
    if (hasSpr) {
      const rc = rimC;   // 테두리 띠 색 — 원화에서 잰 값
      const img = sprite('slime', sidT);
      if (img && spriteOK('slime', sidT)) {
        /* 원화 바깥 띠 아래깔기 — 원화가 페더로 옅어져 젤이 비치는 자리를
           재료색으로 먼저 침해, 흰 젤 테가 휘둘리지 않게 한다 */
        const ug = ctx.createRadialGradient(c, c, R * 0.40, c, c, R * 1.08);
        ug.addColorStop(0, withAlpha(rc, 0));
        ug.addColorStop(0.46, withAlpha(rc, 0.22));
        ug.addColorStop(0.68, withAlpha(mix(rc, T.c2, 0.25), 0.72));
        ug.addColorStop(0.86, withAlpha(mix(rc, T.deep, 0.18), 0.95));
        ug.addColorStop(0.97, withAlpha(mix(rc, T.deep, 0.42), 0.88));
        ug.addColorStop(1, withAlpha(mix(rc, T.deep, 0.55), 0.55));
        ctx.fillStyle = ug;
        ctx.fillRect(0, 0, S, S);

        const SPX = R * SPR.fit;
        const SPY = SPX * SPR.aspect;
        ctx.save();
        ctx.globalAlpha = 0.97;
        // 세로로 살짝 눌러 몸통 타원에 맞춘다 (drawSprite는 비율을 지켜서 여기선 직접 drawImage)
        ctx.drawImage(img, c - SPX / 2, c - SPY / 2, SPX, SPY);
        ctx.restore();
      }
    }

    /* ⑧ 사선 젖은 광택 — 끈적한 표면을 가로지르는 빛 */
    ctx.save();
    ctx.globalAlpha = clamp(0.30 * gloss * P.wet, 0, 1);
    const sg = ctx.createLinearGradient(c - R, c - R, c + R * 0.4, c + R * 0.6);
    sg.addColorStop(0, 'rgba(255,255,255,0)');
    sg.addColorStop(0.42, 'rgba(255,255,255,0.62)');
    sg.addColorStop(0.62, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(c - R * 0.92, c + R * 0.52);
    ctx.lineTo(c - R * 0.10, c - R * 0.92);
    ctx.lineTo(c + R * 0.30, c - R * 0.92);
    ctx.lineTo(c - R * 0.48, c + R * 0.52);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    /* ⑧-b 디자인별 표면 디테일 — 수박씨·진주·키위씨·무지개 띠·물결 등 (v1.5.0 2단계).
       v1.6.1 — 원화 질감을 쓰는 디자인은 원화가 이미 그 디테일을 갖고 있어 겹치지 않게 생략 */
    if (T.deco && !hasSpr) this._paintDeco(ctx, c, R, T);

    /* ⑨ 미세 그레인 */
    const tile = grainTile({ size: 160, cell: clamp(Math.round(ss * 1.3), 2, 8), seed: 77 + this.theme * 9 });
    grainOver(ctx, tile, P.grain, 'overlay');

    ctx.restore();
  }

  /* 디자인별 표면·내부 디테일 — 젤 몸통 텍스처 안에 한 번만 그린다(정적 캐시) */
  _paintDeco(ctx, c, R, T) {
    const rnd = mulberry(3300 + this.theme * 53);
    const kind = T.deco;

    if (kind === 'seeds') {
      /* 수박씨 — 살짝 물든 검은 씨앗 + 물방울 반짝임 */
      for (let i = 0; i < 9; i++) {
        const a = rnd() * TAU;
        const d = Math.sqrt(rnd()) * R * 0.74;
        const x = c + Math.cos(a) * d;
        const y = c + Math.sin(a) * d * 0.82;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a + 0.6);
        ctx.fillStyle = 'rgba(58,40,48,0.62)';
        ctx.beginPath();
        ctx.ellipse(0, 0, R * 0.055, R * 0.032, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.ellipse(-R * 0.012, -R * 0.010, R * 0.014, R * 0.008, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      for (let i = 0; i < 12; i++) {
        const a = rnd() * TAU, d = Math.sqrt(rnd()) * R * 0.86;
        ctx.save();
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(c + Math.cos(a) * d, c + Math.sin(a) * d * 0.84, R * (0.008 + rnd() * 0.012), 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      /* 빨간 젤리 큐브 — 수박 물의 알갱이 */
      const cubes = [[-0.42, 0.18], [-0.10, -0.34], [0.26, 0.30], [0.48, -0.10], [0.02, 0.52]];
      for (let i = 0; i < cubes.length; i++) {
        const x = c + cubes[i][0] * R;
        const y = c + cubes[i][1] * R;
        const sz = R * (0.10 + (i % 3) * 0.018);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(-0.3 + i * 0.35);
        const g = ctx.createLinearGradient(-sz, -sz, sz, sz);
        g.addColorStop(0, 'rgba(255,214,224,0.95)');
        g.addColorStop(0.45, 'rgba(255,120,146,0.92)');
        g.addColorStop(1, 'rgba(206,48,82,0.92)');
        ctx.fillStyle = g;
        const rr = sz * 0.28;
        ctx.beginPath();
        ctx.moveTo(-sz + rr, -sz);
        ctx.arcTo(sz, -sz, sz, sz, rr);
        ctx.arcTo(sz, sz, -sz, sz, rr);
        ctx.arcTo(-sz, sz, -sz, -sz, rr);
        ctx.arcTo(-sz, -sz, sz, -sz, rr);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.lineWidth = Math.max(0.8, R * 0.008);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.beginPath();
        ctx.ellipse(-sz * 0.3, -sz * 0.35, sz * 0.32, sz * 0.16, -0.5, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      return;
    }

    if (kind === 'clouds') {
      const puff = (x, y, r, a) => {
        ctx.save();
        ctx.globalAlpha = a;
        ctx.fillStyle = '#ffffff';
        for (const [ox, oy, k] of [[-0.55, 0.10, 0.55], [-0.10, -0.18, 0.72], [0.34, 0.02, 0.60], [0.66, 0.18, 0.42]]) {
          ctx.beginPath();
          ctx.ellipse(x + ox * r, y + oy * r, r * k, r * k * 0.76, 0, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      };
      for (let i = 0; i < 4; i++) {
        const a = rnd() * TAU, d = Math.sqrt(rnd()) * R * 0.52;
        puff(c + Math.cos(a) * d, c + Math.sin(a) * d * 0.8, R * (0.20 + rnd() * 0.16), 0.42 + rnd() * 0.18);
      }
      return;
    }

    if (kind === 'crystals') {
      /* 샤베트의 설탕 결정 — 고운 입자와 작은 십자 반짝임 */
      for (let i = 0; i < 60; i++) {
        const a = rnd() * TAU, d = Math.sqrt(rnd()) * R * 0.88;
        const x = c + Math.cos(a) * d, y = c + Math.sin(a) * d * 0.84;
        ctx.save();
        ctx.globalAlpha = 0.20 + rnd() * 0.35;
        ctx.fillStyle = rnd() > 0.7 ? '#ffe3d4' : '#ffffff';
        ctx.beginPath();
        ctx.arc(x, y, R * (0.004 + rnd() * 0.010), 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      for (let i = 0; i < 6; i++) {
        const a = rnd() * TAU, d = Math.sqrt(rnd()) * R * 0.7;
        const x = c + Math.cos(a) * d, y = c + Math.sin(a) * d * 0.82;
        const s = R * 0.03;
        ctx.save();
        ctx.globalAlpha = 0.4;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1, R * 0.008);
        ctx.beginPath();
        ctx.moveTo(x - s, y); ctx.lineTo(x + s, y);
        ctx.moveTo(x, y - s); ctx.lineTo(x, y + s);
        ctx.stroke();
        ctx.restore();
      }
      return;
    }

    if (kind === 'butter') {
      /* 버터 크림이 한 번 휘저어진 결 */
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const x = c + (rnd() - 0.5) * R * 0.9;
        const y = c + (rnd() - 0.5) * R * 0.7;
        const r = R * (0.14 + rnd() * 0.16);
        ctx.globalAlpha = 0.32;
        ctx.strokeStyle = '#fffdf2';
        ctx.lineWidth = Math.max(2, R * 0.045);
        ctx.beginPath();
        ctx.arc(x, y, r, 0.4 + i, Math.PI * 1.35 + i);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    if (kind === 'pearls') {
      /* 진주 크런치 — 무지갯빛 구슬이 몸속에 박혀 있다 */
      const tints = ['#ffffff', '#ffd9ea', '#e2d6ff', '#f7c8dd', '#d8ccff', '#ffe6f2'];
      for (let i = 0; i < 26; i++) {
        const a = rnd() * TAU, d = Math.sqrt(rnd()) * R * 0.80;
        const x = c + Math.cos(a) * d, y = c + Math.sin(a) * d * 0.84;
        const r = R * (0.030 + rnd() * 0.045);
        const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.38, r * 0.06, x, y, r * 1.05);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.45, tints[i % tints.length]);
        g.addColorStop(0.82, '#e8dcef');
        g.addColorStop(1, 'rgba(200,180,215,0.85)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = Math.max(0.8, R * 0.008);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.beginPath();
        ctx.arc(x - r * 0.30, y - r * 0.34, r * 0.22, 0, TAU);
        ctx.fill();
      }
      return;
    }

    if (kind === 'wax') {
      /* 왁뿌 — 반투명 납 덩어리의 흰 결 + 잔 균열 + 파스텔 구슬 3알 */
      ctx.save();
      ctx.globalAlpha = 0.30;
      ctx.strokeStyle = '#ffffff';
      ctx.lineCap = 'round';
      for (let i = 0; i < 5; i++) {
        const y0 = c + (rnd() - 0.5) * R * 0.9;
        ctx.lineWidth = R * (0.03 + rnd() * 0.03);
        ctx.beginPath();
        ctx.moveTo(c - R * 0.7, y0);
        ctx.bezierCurveTo(c - R * 0.2, y0 - R * 0.16, c + R * 0.2, y0 + R * 0.14, c + R * 0.72, y0 - R * 0.05);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.24;
      ctx.strokeStyle = 'rgba(126,196,178,0.9)';
      ctx.lineWidth = Math.max(1, R * 0.010);
      for (let i = 0; i < 6; i++) {
        const x = c + (rnd() - 0.5) * R * 1.1;
        const y = c + (rnd() - 0.6) * R * 0.9;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + R * (0.08 + rnd() * 0.10), y + R * (rnd() - 0.5) * 0.10);
        ctx.lineTo(x + R * (0.16 + rnd() * 0.10), y + R * (rnd() - 0.5) * 0.16);
        ctx.stroke();
      }
      ctx.restore();
      /* 파스텔 구슬 3알 — 왁뿌 슬라임 속 알갱이 */
      const beads = [
        { x: -0.34, y: -0.16, c1: '#ffffff', c2: '#cfe6ff', c3: '#9cc2ee' },
        { x: 0.16, y: 0.24, c1: '#ffffff', c2: '#fff0c4', c3: '#ffd98a' },
        { x: 0.34, y: -0.24, c1: '#ffffff', c2: '#ffd9e6', c3: '#f2a5c0' },
      ];
      for (const b of beads) {
        const x = c + b.x * R, y = c + b.y * R, r = R * 0.15;
        const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.08, x, y, r);
        g.addColorStop(0, b.c1);
        g.addColorStop(0.55, b.c2);
        g.addColorStop(1, b.c3);
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = Math.max(1, R * 0.010);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.beginPath();
        ctx.ellipse(x - r * 0.32, y - r * 0.38, r * 0.28, r * 0.18, -0.5, 0, TAU);
        ctx.fill();
      }
      return;
    }

    if (kind === 'rainbow') {
      /* 무지개 — 몸통을 가로지르는 파스텔 색 띠 */
      /* v1.8.2 — 레퍼런스처럼 45° 대각선 파스텔 띠(분홍·살구·레몬·민트·하늘·라벤더)를
         접시 전체에 고르게. 띠 사이는 살짝 겹쳐 크림색 경계가 생긴다. */
      const cols = ['#ffc2d8', '#ffdcc4', '#ffeeb0', '#cdf0c6', '#bfe2ff', '#d9ccfb'];
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.translate(c, c);
      ctx.rotate(-0.72);
      const bw = R * 0.36;
      for (let i = 0; i < cols.length; i++) {
        ctx.globalAlpha = 0.42;
        ctx.fillStyle = cols[i];
        const y = -R * 1.55 + i * bw;
        ctx.beginPath();
        ctx.moveTo(-R * 1.6, y);
        ctx.quadraticCurveTo(0, y + R * 0.06, R * 1.6, y);
        ctx.lineTo(R * 1.6, y + bw * 1.02);
        ctx.quadraticCurveTo(0, y + bw * 1.08, -R * 1.6, y + bw * 1.02);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    if (kind === 'ocean') {
      /* 바다 — 물결 두 줄, 기포, 작은 조개 */
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const y = c + R * (-0.24 + i * 0.26);
        ctx.globalAlpha = 0.34;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1.4, R * 0.026);
        ctx.beginPath();
        ctx.moveTo(c - R * 0.86, y);
        for (let x = -0.86; x <= 0.86; x += 0.12) {
          ctx.lineTo(c + x * R, y + Math.sin(x * 9 + i) * R * 0.028);
        }
        ctx.stroke();
      }
      for (let i = 0; i < 9; i++) {
        const a = rnd() * TAU, d = Math.sqrt(rnd()) * R * 0.72;
        ctx.globalAlpha = 0.32;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(c + Math.cos(a) * d, c + Math.sin(a) * d * 0.8, R * (0.012 + rnd() * 0.020), 0, TAU);
        ctx.stroke();
      }
      // 조개 두 개
      for (let i = 0; i < 2; i++) {
        const x = c + (i ? R * 0.34 : -R * 0.38);
        const y = c + R * (i ? 0.30 : -0.02);
        ctx.globalAlpha = 0.42;
        ctx.fillStyle = '#fff3ea';
        ctx.beginPath();
        ctx.arc(x, y, R * 0.075, Math.PI, TAU);
        ctx.fill();
        ctx.globalAlpha = 0.4;
        ctx.strokeStyle = '#e8b6a2';
        ctx.lineWidth = 1;
        for (let k = 1; k <= 3; k++) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + Math.cos(Math.PI + (k / 4) * Math.PI) * R * 0.07,
            y + Math.sin(Math.PI + (k / 4) * Math.PI) * R * 0.07);
          ctx.stroke();
        }
      }
      ctx.restore();
      return;
    }

    if (kind === 'kiwi') {
      /* 키위 — 중심에서 뻗는 옅은 햇살 결 + 씨앗 고리 */
      ctx.save();
      ctx.translate(c, c);
      ctx.globalAlpha = 0.24;
      ctx.strokeStyle = '#f0ffd0';
      ctx.lineWidth = Math.max(1.4, R * 0.028);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * R * 0.16, Math.sin(a) * R * 0.16 * 0.86);
        ctx.lineTo(Math.cos(a) * R * 0.92, Math.sin(a) * R * 0.92 * 0.86);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#3f3a24';
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * TAU + 0.2;
        const d = R * (0.36 + (i % 3) * 0.12);
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * d, Math.sin(a) * d * 0.86, R * 0.018, R * 0.030, a, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      /* 키위 단면 슬라이스 2장 — 초록 과육 + 흰 심 + 씨 고리 */
      const slice = (sx, sy, sr, rot) => {
        ctx.save();
        ctx.translate(c + sx * R, c + sy * R);
        ctx.rotate(rot);
        const g = ctx.createRadialGradient(0, 0, sr * 0.1, 0, 0, sr);
        g.addColorStop(0, 'rgba(255,255,255,0.92)');
        g.addColorStop(0.35, 'rgba(214,242,140,0.95)');
        g.addColorStop(0.75, 'rgba(140,203,74,0.95)');
        g.addColorStop(1, 'rgba(96,160,44,0.95)');
        ctx.beginPath();
        ctx.arc(0, 0, sr, 0, TAU);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = Math.max(1.2, sr * 0.08);
        ctx.stroke();
        // 씨 고리
        ctx.fillStyle = 'rgba(52,48,26,0.85)';
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * TAU;
          ctx.beginPath();
          ctx.ellipse(Math.cos(a) * sr * 0.52, Math.sin(a) * sr * 0.52, sr * 0.045, sr * 0.075, a, 0, TAU);
          ctx.fill();
        }
        // 흰 심
        ctx.beginPath();
        ctx.arc(0, 0, sr * 0.24, 0, TAU);
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.fill();
        ctx.restore();
      };
      slice(-0.34, -0.22, R * 0.28, -0.3);
      slice(0.30, 0.26, R * 0.24, 0.6);
      return;
    }
  }

  _paintSpec(ctx, s) {
    const R = this.R;
    const c = s / 2;
    const T = this.themeInfo;
    const V = ART.variant;
    const P = SLIME_STYLE[V] || SLIME_STYLE.B;
    const gloss = clamp((T.gloss ?? 1) * P.gloss, 0.6, 1.9);

    ctx.save();
    ctx.translate(c, c);
    ctx.rotate(-0.5);

    // 창문형 스페큘러 — 좁고 또렷한 반사
    ellipseGrad(ctx, 0, 0, R * 0.16, R * 0.075, [
      [0, `rgba(255,255,255,${clamp(0.98 * gloss, 0, 1)})`],
      [0.42, `rgba(255,255,255,${clamp(0.90 * gloss, 0, 1)})`],
      [0.68, `rgba(255,255,255,${clamp(0.52 * gloss, 0, 1)})`],
      [0.86, 'rgba(255,255,255,0.12)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    // 옆의 작은 점광
    ellipseGrad(ctx, R * 0.20, R * 0.012, R * 0.042 * gloss, R * 0.034 * gloss, [
      [0, 'rgba(255,255,255,0.70)'],
      [0.55, 'rgba(255,255,255,0.22)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    // 주변 광휘
    ellipseGrad(ctx, 0, 0, R * 0.34, R * 0.20, [
      [0, `rgba(255,255,255,${clamp(0.16 * gloss, 0, 1)})`],
      [0.55, 'rgba(255,255,255,0.04)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    ctx.restore();
  }

  /** 표면 레이어 가장자리 픽셀 — 전체 화면 채움 검증용 (모서리4 + 변4) */
  _surfaceCorners() {
    if (!this.surf || !this.surf.canvas.width) return null;
    const c = this.surf.canvas;
    const g = this.surf.ctx;
    const W = c.width, H = c.height;
    const pts = [[7, 7], [W - 8, 7], [7, H - 8], [W - 8, H - 8],
      [W >> 1, 7], [W >> 1, H - 8], [7, H >> 1], [W - 8, H >> 1]];
    const out = [];
    for (const [x, y] of pts) {
      const d = g.getImageData(x, y, 1, 1).data;
      out.push([d[0], d[1], d[2], d[3]]);
    }
    return out;
  }

  /** 표면 한가운데 픽셀 — 가장자리와 같은 재료인지 견줄 때 쓴다 */
  _surfaceCenter() {
    if (!this.surf || !this.surf.canvas.width) return null;
    const c = this.surf.canvas;
    const d = this.surf.ctx.getImageData(c.width >> 1, c.height >> 1, 1, 1).data;
    return [d[0], d[1], d[2], d[3]];
  }

  /* 렌더 계측 (진단용) */
  artPerf() {
    if (this.full) {
      return {
        variant: ART.get(), theme: this.themeInfo.id, full: true,
        canvas: [Math.round(this.w), Math.round(this.h)],
        R: Math.round(this.R),
        surface: this.surf ? [Math.round(this.surf.w), Math.round(this.surf.h)] : null,
        surfaceBuilds: this.surfBuilds,
        surfaceBuildMs: Math.round(this.surfBuildMs * 100) / 100,
        drawMs: Math.round(this.drawMs * 100) / 100,
      };
    }
    return {
      variant: ART.get(),
      theme: this.themeInfo.id,
      canvas: [Math.round(this.w), Math.round(this.h)],
      R: Math.round(this.R),
      builds: this.builds,
      lastBuildMs: Math.round(this.lastBuildMs * 100) / 100,
      drawMs: Math.round(this.drawMs * 100) / 100,
      layerPx: this.body ? [this.body.canvas.width, this.body.canvas.height] : null,
      gloss: +(((this.themeInfo.gloss ?? 1) * (SLIME_STYLE[ART.variant] || SLIME_STYLE.B).gloss)).toFixed(2),
    };
  }

  debug() {
    let broken = false;
    for (const d of this.pulls.values()) if (d.broken) broken = true;
    return {
      type: 'slime',
      theme: this.themeInfo.id,
      artPath: (spriteMode() && SPRITE_IDS.slime.includes(this.themeInfo.id)
        && spriteOK('slime', this.themeInfo.id)) ? 'sprite' : 'proc',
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
      /* v1.8.5 — 전체 화면 슬라임 무대 */
      full: this.full,
      insets: [this.insetTop, this.insetBottom],
      marks: this.marks.length,
      marksKind: this.marks.reduce((o, mk) => { o[mk.kind] = (o[mk.kind] || 0) + 1; return o; }, {}),
      surface: this.surf ? {
        w: Math.round(this.surf.w), h: Math.round(this.surf.h),
        px: [this.surf.canvas.width, this.surf.canvas.height],
        builds: this.surfBuilds, buildMs: Math.round(this.surfBuildMs * 100) / 100,
      } : null,
      corners: this._surfaceCorners(),
      center: this._surfaceCenter(),
      /* v1.6.2 — 색 섞기 */
      mix: {
        sel: this.mixSel, color: this.mixColor,
        amt: +this.mixAmt.toFixed(2), wipes: this.mixWipes, marbles: this.marbles.length,
        palette: this._pal.map((p) => ({ i: p.i, x: Math.round(p.x), y: Math.round(p.y), r: p.r })),
        visual: this.mixVisual(),
      },
      list: [...this.pulls.values()].map((p) => ({
        held: p.held, broken: p.broken, depth: +p.depth.toFixed(3), dv: +p.dv.toFixed(2),
        pl: +Math.hypot(p.pullX, p.pullY).toFixed(2), pv: +Math.hypot(p.pvx, p.pvy).toFixed(2),
        at: [Math.round(p.x), Math.round(p.y)], finger: [Math.round(p.gx), Math.round(p.gy)],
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
