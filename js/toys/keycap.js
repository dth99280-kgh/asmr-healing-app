/* keycap.js — 키캡: 2.5D 아티산 키캡 패드 + 스위치별 타건음 */

import {
  roundRect, softShadow, rgba, shade, clamp,
  createLayer, resizeLayer, ART,
} from '../draw.js';
import { emit } from './act.js';

const TAU = Math.PI * 2;

/* 플라스틱 키캡 재질 — 시안별 연출 강도 */
const KEY_STYLE = {
  A: { spec: 0.55, topRefl: 0.55, step: 0.55, side: 0.75, contact: 0.55, plate: 0.6, pressShade: 0.8 },
  B: { spec: 1.00, topRefl: 1.00, step: 1.00, side: 1.00, contact: 1.00, plate: 1.0, pressShade: 1.0 },
  C: { spec: 1.12, topRefl: 1.05, step: 1.05, side: 1.05, contact: 1.05, plate: 1.0, pressShade: 1.0 },
};

export const SWITCHES = [
  { id: 'blue', name: '청축', desc: '찰칵', color: '#8fc7ff' },
  { id: 'red', name: '적축', desc: '서걱', color: '#ff9f9f' },
  { id: 'brown', name: '갈축', desc: '도각', color: '#d8b184' },
  { id: 'topre', name: '무접점', desc: '보글', color: '#c4b3f5' },
];

/* 스위치 4종의 키감 프로파일 (v1.3.3)
   press 는 0(위)~travel(바닥)로 정규화된 눌림 깊이다. travel 이 곧 최대 눌림 깊이라
   네 스위치의 실제 트래블(travel × maxDepth px)이 서로 다르게 보인다.
   - blue  : 짧고 단단, 바닥에서 튕기는 반발(bottomRest 0.30)
   - red   : 길고 가볍, 낮은 감쇠로 스르륵
   - brown : 중간 트래블 + 0.35~0.5 구간의 걸림(bump: 구간 점성저항 + 넘어설 때 스냅)
   - topre : 가장 깊고 무르며, 복원이 느린 돔(minPress -0.14까지 눌렸다 돌아옴) */
export const SWITCH_PROFILES = {
  blue: {
    travel: 0.82,
    downStiff: 1500, downDamp: 28, kick: 6.6,
    upStiff: 1500, upDamp: 34, bottomRest: 0.30, minPress: -0.12,
  },
  red: {
    travel: 1.00,
    downStiff: 760, downDamp: 21, kick: 5.6,
    upStiff: 560, upDamp: 15, bottomRest: 0.06, minPress: -0.10,
  },
  brown: {
    travel: 0.92,
    downStiff: 1500, downDamp: 28, kick: 6.4,
    upStiff: 780, upDamp: 19, bottomRest: 0.16, minPress: -0.09,
    bump: { at: 0.43, width: 0.09, drag: 200, snap: 2.4 },
  },
  topre: {
    travel: 1.08,
    downStiff: 360, downDamp: 23, kick: 4.0,
    upStiff: 200, upDamp: 17, bottomRest: 0.02, minPress: -0.14,
  },
};

const DEFAULT_PROFILE = SWITCH_PROFILES.blue;

const KEY_COLORS = [
  { base: '#ffd3e0', light: '#fff0f6', dark: '#e6a2b9', ink: '#b3557a' },
  { base: '#d9d0ff', light: '#f5f1ff', dark: '#b3a3ea', ink: '#6a55a8' },
  { base: '#c9efe3', light: '#edfdf8', dark: '#96cdbc', ink: '#3e7a68' },
  { base: '#ffe7bd', light: '#fff9ec', dark: '#e8c98f', ink: '#9a7530' },
  { base: '#d1e8ff', light: '#f0f8ff', dark: '#a3c6ea', ink: '#41708f' },
  { base: '#ffd8cc', light: '#fff3ee', dark: '#eab3a3', ink: '#a9604a' },
];
const GLYPHS = ['♥', '★', '☾', '✿', '☁', '✦', '♪', '❀', '☘', '◆', '✧', '◍'];

/* v1.3.7 — 키 배열 3종. 60%는 5행×12열 = 60키 */
export const KEYCAP_LAYOUTS = [
  { id: '2x2', name: '2×2', cols: 2, rows: 2, hint: '큼직한 네 키' },
  { id: '2x3', name: '2×3', cols: 2, rows: 3, hint: '기본 여섯 키' },
  { id: '60', name: '60%', cols: 12, rows: 5, hint: '간이 60% · 60키' },
];
const LAYOUTS = Object.fromEntries(KEYCAP_LAYOUTS.map((l) => [l.id, l]));
export const DEFAULT_LAYOUT = '2x3';
const MIN_KEY = 22;          // 60%에서도 손가락이 닿는 최소 크기(px)

/* v1.3.6 — 키캡 디자인(색 조합) 7종. 기존 파스텔 6색을 그대로 1번으로 두고 이름 붙은 디자인을 더한다.
   각 디자인은 키캡에 번갈아 칠하는 두 가지 팔레트를 가진다. */
const PAL = (base, light, dark, ink) => ({ base, light, dark, ink });
const CREAM = PAL('#fff3e0', '#fffdf8', '#efdcc2', '#9d8258');
export const KEYCAP_THEMES = [
  {
    id: 'pastel', name: '파스텔 팝', swatch: 'linear-gradient(140deg,#ffd3e0,#d9d0ff 40%,#c9efe3 72%,#ffe7bd)',
    colors: KEY_COLORS,
  },
  {
    id: 'fishbread', name: '붕어빵', swatch: 'linear-gradient(150deg,#fff6e2,#dfb273)',
    colors: [PAL('#f7d9a4', '#fff6e2', '#dfb273', '#97703a'), PAL('#f0c887', '#fff2d8', '#d6a75f', '#8a6530')],
  },
  {
    id: 'paw', name: '고양이 발바닥', swatch: 'linear-gradient(150deg,#fff2f7,#eda3bd)',
    colors: [PAL('#ffcfe0', '#fff2f7', '#eda3bd', '#a85478'), CREAM],
  },
  {
    id: 'melon', name: '수박', swatch: 'linear-gradient(150deg,#eafbdd,#8ecb74 55%,#ffb3c2)',
    colors: [PAL('#a9d98a', '#effbe0', '#7db35e', '#4f7a39'), PAL('#ffb3c2', '#fff0f4', '#ea8a9e', '#a85268')],
  },
  {
    id: 'milk', name: '우유', swatch: 'linear-gradient(150deg,#ffffff,#f0e6d6)',
    colors: [CREAM, PAL('#ffffff', '#ffffff', '#efe6d8', '#a3937c')],
  },
  {
    id: 'ocean', name: '바다', swatch: 'linear-gradient(150deg,#eef9ff,#7fc3e8)',
    colors: [PAL('#bfe6fa', '#f2fbff', '#8fc7e6', '#4b7f9e'), PAL('#a8ead9', '#eefdf8', '#77cab6', '#3f7f6e')],
  },
  {
    id: 'night', name: '별밤', swatch: 'linear-gradient(150deg,#efeaff,#7f74c9)',
    colors: [PAL('#cfc6f5', '#f4f0ff', '#a99ce6', '#61538f'), PAL('#ffe9b8', '#fffaea', '#e6cd8a', '#8f7430')],
  },
];

export class Keycap {
  constructor({ audio = null, haptic = null, onAction = null, switchType = 'blue', theme = 0, layout = DEFAULT_LAYOUT } = {}) {
    this.type = 'keycap';
    this.audio = audio;
    this.haptic = haptic;
    this.onAction = onAction;
    this.themes = KEYCAP_THEMES;
    this.themePanelLabel = '키캡 디자인';
    this.theme = ((theme % KEYCAP_THEMES.length) + KEYCAP_THEMES.length) % KEYCAP_THEMES.length;
    this.switchType = SWITCHES.some((s) => s.id === switchType) ? switchType : 'blue';
    this.keyLayout = LAYOUTS[layout] ? layout : DEFAULT_LAYOUT;
    this.travel = this.profile.travel;
    this.keys = [];
    this.pointers = new Map();
    this.t = 0;
    this.w = 0;
    this.h = 0;
    this.maxDepth = 16;
    this.rad = 12;
    this.pressCount = 0;
    this.wobble = 0;
    this.previews = 0;
    this.previewType = '';
    this.lastHaptic = '';
    this.lastCycle = null;
    this._cyc = null;
    this._cycKey = null;

    /* 정적 아트 레이어 캐시 */
    this._artKey = '';
    this.capLayers = null;
    this.capIndex = null;
    this.plateLayer = null;
    this.builds = 0;
    this.lastBuildMs = 0;
    this.drawMs = 0;
  }

  setSwitch(id) {
    if (!SWITCHES.some((s) => s.id === id) || id === this.switchType) return;
    this.switchType = id;
    this.travel = this.profile.travel;
    // 판 액센트 색이 바뀌므로 정적 아트 레이어를 다시 만든다
    this._artKey = '';
    // 새 트래블보다 깊이 눌려 있던 키를 현재 범위 안으로 당긴다
    for (const k of this.keys) {
      if (k.press > this.travel) { k.press = this.travel; if (k.v > 0) k.v *= 0.3; }
      if (k.press < this.profile.minPress) k.press = this.profile.minPress;
    }
    this.lastCycle = null;
    this._cyc = null;
  }
  /* v1.3.7 — 키 배열 전환: 2×2 / 2×3 / 60% */
  setLayout(id) {
    if (!LAYOUTS[id] || id === this.keyLayout) return false;
    this.keyLayout = id;
    this.cancelAll();
    this._artKey = '';
    this.capLayers = null;      // 레이아웃별 아트 캐시 분리
    this.capIndex = null;
    this._layoutAt = (typeof performance !== 'undefined' ? performance.now() : 0);
    if (this.w && this.h) this.layout(this.w, this.h);
    return true;
  }

  get layoutInfo() { return LAYOUTS[this.keyLayout] || LAYOUTS[DEFAULT_LAYOUT]; }

  get switchInfo() { return SWITCHES.find((s) => s.id === this.switchType); }
  get profile() { return SWITCH_PROFILES[this.switchType] || DEFAULT_PROFILE; }
  get themeInfo() { return KEYCAP_THEMES[this.theme]; }

  /** index 또는 테마 객체를 받아 키캡 색을 다시 칠한다 */
  setTheme(v) {
    const idx = typeof v === 'number'
      ? ((v % KEYCAP_THEMES.length) + KEYCAP_THEMES.length) % KEYCAP_THEMES.length
      : KEYCAP_THEMES.findIndex((t) => t.id === v);
    this.theme = idx < 0 ? 0 : idx;
    this._paintThemeColors();
    this.capLayers = null;    // 디자인마다 키캡 스프라이트를 새로 굽는다
    this.capIndex = null;
    this._artKey = '';   // 색이 바뀌면 정적 아트를 다시 굽는다
  }

  _palette(i) {
    const colors = (this.themeInfo && this.themeInfo.colors) || KEY_COLORS;
    return colors[i % colors.length];
  }

  _paintThemeColors() {
    for (const k of this.keys) k.color = this._palette(k.i);
  }

  /* 선택 즉시 미리 듣기 — 사운드가 꺼져 있으면 keyDown/keyUp 이 스스로 조용히 넘어간다 */
  preview() {
    this.previews += 1;
    this.previewType = this.switchType;
    const audible = !!(this.audio && this.audio.audible);
    this.audio?.keyDown(this.switchType);
    this.audio?.keyUp(this.switchType);
    return audible;
  }

  layout(w, h) {
    this.w = w; this.h = h;
    const L = this.layoutInfo;
    const cols = L.cols, rows = L.rows;
    let padX, padY, gap;
    if (this.keyLayout === '60') {
      /* 60% — 12열이 들어가야 하므로 여백·간격을 줄이고,
         키가 22px보다 작아지면 간격을 더 좁혀 터치 판정 크기를 지킨다 */
      padX = Math.max(10, w * 0.032);
      padY = Math.max(10, h * 0.030);
      gap = clamp(w * 0.0095, 2.0, 4.6);
      let kw = (w - padX * 2 - gap * (cols - 1)) / cols;
      if (kw < MIN_KEY) {
        gap = Math.max(1.2, (w - padX * 2 - MIN_KEY * cols) / (cols - 1));
        kw = (w - padX * 2 - gap * (cols - 1)) / cols;
      }
      this._kw = kw;
    } else {
      padX = Math.max(18, w * 0.07);
      padY = Math.max(14, h * 0.045);
      gap = Math.min(w * 0.042, 15);
      this._kw = (w - padX * 2 - gap * (cols - 1)) / cols;
    }
    const kw = this._kw;
    let kh = Math.min(kw * 0.94, (h - padY * 2 - gap * (rows - 1)) / rows);
    /* v1.4.0 — 짧은 화면에서만: 키 판 테두리(m)와 아래 그림자까지 화면 안에 들어오게 키 높이를 줄인다 */
    const m = this.keyLayout === '60' ? 14 : 18;
    if (h < 360) {
      const frameH = m + Math.max(9, kh * 0.165) * 0.9;
      const khLimit = (h - frameH * 2 - gap * (rows - 1)) / rows;
      if (khLimit > 12) kh = Math.min(kh, khLimit);
    }
    // 60%는 키가 작아도 22px 아래로 내려가지 않게 (아주 좁은 화면 보호)
    const kwFinal = Math.max(kw, this.keyLayout === '60' ? MIN_KEY : kw);
    const totalW = kwFinal * cols + gap * (cols - 1);
    const totalH = kh * rows + gap * (rows - 1);
    const ox = (w - totalW) / 2;
    const oy = (h - totalH) / 2 - (this.keyLayout === '60' ? h * 0.01 : 0);

    this.gap = gap;
    this.cols = cols;
    this.rows = rows;
    this.kw = kwFinal;
    this.kh = kh;
    this.maxDepth = this.keyLayout === '60'
      ? Math.max(7, kh * 0.16)
      : Math.max(9, kh * 0.165);
    this.rad = Math.min(kwFinal, kh) * (this.keyLayout === '60' ? 0.20 : 0.17);
    this.pad = 10;
    this.plate = { x: ox - m, y: oy - m, w: totalW + m * 2, h: totalH + m * 2 + this.maxDepth * 0.9 };

    const old = this.keys;
    this.keys = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        const prev = old[i];
        /* 60%는 행·열로 색과 레전드를 섞어 12가지 조합만 쓰게 한다 (스프라이트 12장) */
        const combo = (c + r * 5) % 12;
        this.keys.push({
          i,
          x: ox + c * (kwFinal + gap),
          y: oy + r * (kh + gap),
          w: kwFinal, h: kh,
          press: prev ? prev.press : 0,
          v: prev ? prev.v : 0,
          held: false,
          downPlayed: false,
          color: this._palette(this.keyLayout === '60' ? combo : i),
          glyph: this.keyLayout === '60' ? GLYPHS[combo] : GLYPHS[i % 6],
          glow: 0,
        });
      }
    }
    this._artKey = '';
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
    if (!this.pointers.has(id)) return false;
    const cur = this.pointers.get(id);
    const k = this._hit(x, y);
    if (k === cur) return true;
    // 손가락이 키에서 벗어나면 키를 놓는다 (키판 밖으로 나가도 눌린 채 남지 않게)
    if (cur) this._releaseKey(cur);
    if (k) this._pressKey(k, id);
    else this.pointers.set(id, null);
    return true;
  }

  pointerUp(id) {
    if (!this.pointers.has(id)) return false;
    const cur = this.pointers.get(id);
    if (cur) this._releaseKey(cur);
    this.pointers.delete(id);
    return true;
  }

  _pressKey(k, id) {
    k.held = true;
    k.downPlayed = false;
    k.crept = false;
    k.v += this.profile.kick;
    this.pointers.set(id, k);
    this.pressCount++;
    // 스위치별 진동 — app.js 의 VIB 에 keytap-blue/red/brown/topre 패턴이 있다
    this.lastHaptic = `keytap-${this.switchType}`;
    this.haptic?.(this.lastHaptic);
    this.onAction?.('keydown', {
      x: k.x + k.w / 2, y: k.y + k.h / 2,
      switch: this.switchType, power: 0.8,
    });
    this._cyc = {
      type: this.switchType, t0: this.t, releaseT: null,
      maxPress: 0, bottomMs: null, releaseMs: null, settleMs: null, rebound: 0,
    };
    this._cycKey = k;
  }

  _releaseKey(k) {
    if (!k.held) return;
    k.held = false;
    if (!k.downPlayed) {
      k.downPlayed = true;
      this.audio?.keyDown(this.switchType);
    }
    this.audio?.keyUp(this.switchType);
    this.onAction?.('keyup', { x: k.x + k.w / 2, y: k.y + k.h / 2, power: 0.4 });
    if (this._cyc && this._cycKey === k) {
      this._cyc.releaseT = this.t;
      this._cyc.releaseMs = (this.t - this._cyc.t0) * 1000;
    }
  }

  cancelAll() {
    for (const k of this.keys) { k.held = false; }
    this.pointers.clear();
  }

  reset() {
    this.cancelAll();
    for (const k of this.keys) { k.press = 0; k.v = 0; k.downPlayed = false; k.crept = false; }
    this.wobble = 0;
    this._cyc = null;
    this.lastCycle = null;
  }

  /* ── 물리 ───────────────────────────────────────── */
  update(dt) {
    dt = Math.min(dt, 0.034);
    this.t += dt;
    if (!this.keys.length) return;
    const steps = Math.max(1, Math.ceil(dt / 0.007));
    const h = dt / steps;
    const type = this.switchType;
    const prof = this.profile;
    this.travel = prof.travel;

    for (let s = 0; s < steps; s++) {
      for (const k of this.keys) {
        const target = k.held ? prof.travel : 0;
        const stiff = k.held ? prof.downStiff : prof.upStiff;
        const damp = k.held ? prof.downDamp : prof.upDamp;
        let f = -(k.press - target) * stiff - k.v * damp;

        // 갈축의 중간 걸림 — 범프 구간에서만 점성이 치솟아 잠깐 버티다,
        // 중심을 넘는 순간 스냅이 붙어 툭 넘어간다 (합성 힘이라 키가 멈춰 서지 않는다)
        const bump = prof.bump;
        if (bump && k.held) {
          const u = (k.press - bump.at) / bump.width;
          f -= k.v * bump.drag * Math.exp(-u * u);
          if (!k.crept && k.press > bump.at) { k.crept = true; k.v += bump.snap; }
        }

        k.v += f * h;
        k.press += k.v * h;
        if (k.press > prof.travel) {
          k.press = prof.travel;
          if (k.v > 0) k.v = -k.v * prof.bottomRest;
          if (k.held && this._cyc && this._cyc.bottomMs === null) {
            this._cyc.bottomMs = (this.t - this._cyc.t0) * 1000;
          }
        }
        if (k.press < prof.minPress) { k.press = prof.minPress; if (k.v < 0) k.v *= 0.2; }
        if (k.held && !k.downPlayed && k.press > prof.travel * 0.62) {
          k.downPlayed = true;
          this.audio?.keyDown(type);
        }
      }
    }

    for (const k of this.keys) {
      k.glow += ((k.press > prof.travel * 0.5 ? 1 : 0) - k.glow) * Math.min(1, dt * 12);
    }

    // 키감 계측 — 테스트와 보고에 쓰는 마지막 타건의 트래블·바닥 도달·정착 시간
    const cyc = this._cyc;
    if (cyc && this._cycKey) {
      const k = this._cycKey;
      cyc.maxPress = Math.max(cyc.maxPress, k.press);
      if (cyc.bottomMs !== null && k.held) {
        cyc.rebound = Math.max(cyc.rebound, prof.travel - k.press);
      }
      if (cyc.releaseT !== null && cyc.settleMs === null
        && Math.abs(k.press) < 0.02 && Math.abs(k.v) < 0.6) {
        cyc.settleMs = (this.t - cyc.releaseT) * 1000;
      }
      this.lastCycle = { ...cyc };
    }
  }

  /* ── 렌더 ───────────────────────────────────────── */
  draw(ctx) {
    const { plate } = this;
    if (!plate || !this.keys.length) return;
    const t0 = (typeof performance !== 'undefined' ? performance.now() : 0);
    this._ensureArt();
    const built = !!this.justBuilt;
    this.justBuilt = false;

    // 키보드 플레이트 (정적 텍스처)
    softShadow(ctx, plate.x + plate.w / 2, plate.y + plate.h + 14, plate.w * 0.46, 18, 0.13);
    if (this.plateLayer) {
      ctx.drawImage(this.plateLayer.canvas, plate.x, plate.y, plate.w, plate.h);
    }

    for (const k of this.keys) this._drawKey(ctx, k);

    if (t0 && !built) {
      const dt = performance.now() - t0;
      this.drawMs = this.drawMs ? this.drawMs * 0.9 + dt * 0.1 : dt;
    }
  }

  _drawKey(ctx, k) {
    const { x, y, w, h } = k;
    const press = clamp(k.press, this.profile.minPress, this.travel);
    const dz = this.maxDepth * press;
    const rad = this.rad;
    const c = k.color;
    const P = KEY_STYLE[ART.variant] || KEY_STYLE.B;
    const spr = this.capLayers && this.capLayers[k.slot != null ? k.slot : (k.i % KEY_COLORS.length)];
    if (!spr) return;

    // 바닥 접지 그림자 — 누르면 가까워지고 진해진다
    softShadow(ctx, x + w / 2, y + h + this.maxDepth * 0.95,
      w * (0.46 - press * 0.04), h * (0.17 - press * 0.02), 0.22 * (1 - press * 0.30));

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

    // 측면(벽체) — 정적 스프라이트를 눌린 만큼 위에서 잘라 그린다
    const wall = spr.wall;
    const ss = wall.scale || 1;
    const cw = wall.canvas.width, ch = wall.canvas.height;
    const sy = Math.min(ch, Math.max(0, dz * ss));
    if (ch - sy > 1) {
      ctx.drawImage(wall.canvas, 0, sy, cw, ch - sy, x, y + sy / ss, cw / ss, (ch - sy) / ss);
    }

    // 상판 — 정적 스프라이트(테두리·디시·광택·스페큘러·레전드 포함)
    const ty = y + dz;
    ctx.drawImage(spr.top.canvas, x, ty, w, h);

    // 눌림 음영 — 안쪽으로 들어간 느낌
    if (press > 0.04) {
      ctx.save();
      roundRect(ctx, x, ty, w, h, rad);
      ctx.fillStyle = `rgba(94,64,96,${0.13 * Math.min(1, press) * P.pressShade})`;
      ctx.fill();
      ctx.restore();
    }
  }

  /* ── 정적 아트 레이어 ─────────────────────────────── */
  _ensureArt() {
    const { plate } = this;
    if (!plate || !this.keys.length) return;
    const k0 = this.keys[0];
    // 스위치를 캐시 키에 포함 — 스위치를 바꾸면 판 액센트가 다시 그려진다
    /* 키 순서: 시안 | 스위치 | 배열 | 디자인 | 캔버스 | 키 크기 — 배열이 다르면 캐시를 따로 굽는다 */
    const key = `${ART.variant}|${this.switchType}|${this.keyLayout}|${this.themeInfo.id}|${Math.round(this.w)}x${Math.round(this.h)}|${Math.round(k0.w)}x${Math.round(k0.h)}`;
    if (key === this._artKey && this.capLayers) return;
    this._artKey = key;
    const accent = (this.switchInfo && this.switchInfo.color) || '#c4b3f5';

    const t0 = (typeof performance !== 'undefined' ? performance.now() : 0);
    const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
    const ss = clamp(dpr, 2, 2.5);
    const P = KEY_STYLE[ART.variant] || KEY_STYLE.B;

    // 플레이트
    this.plateLayer = this.plateLayer || createLayer();
    const pctx = resizeLayer(this.plateLayer, plate.w, plate.h, ss);
    this._paintPlate(pctx, plate.w, plate.h, P, accent);

    /* 키캡 스프라이트 — (색, 레전드) 조합마다 한 장씩.
       기존 2×3에서는 6색 × 6레전드가 맞아떨어져 6장, 60%에서는 12장. */
    if (!this.capLayers) this.capLayers = [];
    if (!this.capIndex) this.capIndex = new Map();
    const colors = (this.themeInfo && this.themeInfo.colors) || KEY_COLORS;
    for (const k of this.keys) {
      const ci = colors.indexOf(k.color) >= 0 ? colors.indexOf(k.color) : (k.i % colors.length);
      const gi = GLYPHS.indexOf(k.glyph);
      const ck = `${ci}:${gi}`;
      let idx = this.capIndex.get(ck);
      if (idx === undefined) {
        idx = this.capLayers.length;
        this.capIndex.set(ck, idx);
        this.capLayers.push({ wall: null, top: null, ck });
      }
      const slot = this.capLayers[idx];
      const c = k.color;
      slot.wall = slot.wall || createLayer();
      const wctx = resizeLayer(slot.wall, k.w, k.h + this.maxDepth + 2, ss);
      this._paintWall(wctx, k.w, k.h + this.maxDepth + 2, this.rad, c, P);

      slot.top = slot.top || createLayer();
      const tctx = resizeLayer(slot.top, k.w, k.h, ss);
      this._paintTop(tctx, k.w, k.h, this.rad, c, k.glyph, P);
      k.slot = idx;
    }

    if (t0) {
      this.lastBuildMs = performance.now() - t0;
      this.builds += 1;
    }
    this.justBuilt = true;   // 빌드가 든 프레임은 drawMs 평균에서 뺀다
  }

  _paintPlate(ctx, w, h, P, accent = '#c4b3f5') {
    const pg = ctx.createLinearGradient(0, 0, 0, h);
    pg.addColorStop(0, 'rgba(255,255,255,0.72)');
    pg.addColorStop(1, 'rgba(236,229,250,0.72)');
    ctx.fillStyle = pg;
    roundRect(ctx, 0, 0, w, h, 26);
    ctx.fill();

    // 상단 모서리 반사
    const top = ctx.createLinearGradient(0, 0, 0, h * 0.35);
    top.addColorStop(0, `rgba(255,255,255,${0.34 * P.plate})`);
    top.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = top;
    roundRect(ctx, 0, 0, w, h, 26);
    ctx.fill();

    // 스위치 액센트 언더글로우 — 판 아래에서 은은하게 올라오는 스위치 색
    const ug = ctx.createRadialGradient(w * 0.5, h * 1.04, w * 0.05, w * 0.5, h * 0.90, w * 0.62);
    ug.addColorStop(0, rgba(accent, 0.42));
    ug.addColorStop(0.55, rgba(accent, 0.15));
    ug.addColorStop(1, rgba(accent, 0));
    ctx.fillStyle = ug;
    roundRect(ctx, 0, 0, w, h, 26);
    ctx.fill();

    // 테두리 액센트 라이트 — 한눈에 스위치 색이 보이게
    ctx.save();
    ctx.shadowColor = rgba(accent, 0.9);
    ctx.shadowBlur = 9 * P.plate;
    ctx.strokeStyle = rgba(accent, 0.95);
    ctx.lineWidth = 2.4;
    roundRect(ctx, 1.7, 1.7, w - 3.4, h - 3.4, 24.6);
    ctx.stroke();
    ctx.restore();

    // 안쪽 흰 하이라이트 선 — 파스텔 톤 유지
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.2;
    roundRect(ctx, 4.0, 4.0, w - 8.0, h - 8.0, 23.0);
    ctx.stroke();
  }

  _paintWall(ctx, w, wallH, rad, c, P) {
    const insetW = w * 0.035;
    const wg = ctx.createLinearGradient(0, 0, 0, wallH);
    wg.addColorStop(0, shade(c.base, 0.06));
    wg.addColorStop(0.40, shade(c.base, -0.08));
    wg.addColorStop(0.86, shade(c.dark, -0.06));
    wg.addColorStop(1, shade(c.dark, -0.14));
    ctx.fillStyle = wg;
    roundRect(ctx, insetW, 0, w - insetW * 2, wallH, rad * 0.92);
    ctx.fill();

    ctx.save();
    roundRect(ctx, insetW, 0, w - insetW * 2, wallH, rad * 0.92);
    ctx.clip();

    // 측면 명암 단차 — 상판 바로 아래와 바닥 쪽을 확실히 나눈다
    const step = ctx.createLinearGradient(0, wallH * 0.34, 0, wallH * 0.78);
    step.addColorStop(0, 'rgba(80,50,80,0)');
    step.addColorStop(0.55, `rgba(80,50,80,${0.10 * P.step})`);
    step.addColorStop(1, `rgba(58,34,58,${0.18 * P.step})`);
    ctx.fillStyle = step;
    ctx.fillRect(0, 0, w, wallH);

    // 좌우 하이라이트 / 그늘
    const lg = ctx.createLinearGradient(0, 0, w, 0);
    lg.addColorStop(0, `rgba(255,255,255,${0.44 * P.side})`);
    lg.addColorStop(0.20, 'rgba(255,255,255,0)');
    lg.addColorStop(0.80, `rgba(120,80,110,${0.07 * P.side})`);
    lg.addColorStop(1, `rgba(120,80,110,${0.18 * P.side})`);
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, w, wallH);

    // 바닥에 닿는 얇은 어두운 띠 (접지)
    const foot = ctx.createLinearGradient(0, wallH - wallH * 0.10, 0, wallH);
    foot.addColorStop(0, 'rgba(60,34,60,0)');
    foot.addColorStop(1, `rgba(60,34,60,${0.16 * P.contact})`);
    ctx.fillStyle = foot;
    ctx.fillRect(0, wallH * 0.90, w, wallH * 0.10);
    ctx.restore();
  }

  _paintTop(ctx, w, h, rad, c, glyph, P) {
    // 상판 기본 그라데이션
    const tg = ctx.createLinearGradient(0, 0, w * 0.7, h);
    tg.addColorStop(0, c.light);
    tg.addColorStop(0.42, c.base);
    tg.addColorStop(1, shade(c.base, -0.12));
    ctx.fillStyle = tg;
    roundRect(ctx, 0, 0, w, h, rad);
    ctx.fill();

    ctx.save();
    roundRect(ctx, 0, 0, w, h, rad);
    ctx.clip();

    // 상면의 부드러운 반사 — 위에서 번지는 넓은 빛
    const refl = ctx.createLinearGradient(0, 0, w * 0.30, h * 0.95);
    refl.addColorStop(0, `rgba(255,255,255,${0.36 * P.topRefl})`);
    refl.addColorStop(0.42, `rgba(255,255,255,${0.12 * P.topRefl})`);
    refl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = refl;
    ctx.fillRect(0, 0, w, h);

    // 날카로운 스페큘러 엣지 — 위쪽 테두리 안쪽의 얇고 밝은 선
    const edge = ctx.createLinearGradient(0, 0, w * 0.92, 0);
    edge.addColorStop(0, `rgba(255,255,255,${0.95 * P.spec})`);
    edge.addColorStop(0.30, `rgba(255,255,255,${0.42 * P.spec})`);
    edge.addColorStop(0.68, 'rgba(255,255,255,0)');
    ctx.strokeStyle = edge;
    ctx.lineWidth = Math.max(1, h * 0.017);
    ctx.beginPath();
    ctx.moveTo(rad * 0.55, h * 0.045);
    ctx.lineTo(w - rad * 0.7, h * 0.045);
    ctx.stroke();

    // 좌측 세로 스페큘러 — 모서리를 따라 짧게
    const vert = ctx.createLinearGradient(0, h * 0.1, 0, h * 0.6);
    vert.addColorStop(0, `rgba(255,255,255,${0.55 * P.spec})`);
    vert.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = vert;
    ctx.lineWidth = Math.max(1, w * 0.012);
    ctx.beginPath();
    ctx.moveTo(w * 0.03, h * 0.16);
    ctx.lineTo(w * 0.03, h * 0.52);
    ctx.stroke();

    // 작고 단단한 광점 (플라스틱 특유의 또렷한 반사)
    const gx = w * 0.17, gy = h * 0.12;
    const glint = ctx.createRadialGradient(gx, gy, 0, gx, gy, Math.min(w, h) * 0.13);
    glint.addColorStop(0, `rgba(255,255,255,${0.88 * P.spec})`);
    glint.addColorStop(0.55, `rgba(255,255,255,${0.26 * P.spec})`);
    glint.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glint;
    ctx.beginPath();
    ctx.ellipse(gx, gy, Math.min(w, h) * 0.13, Math.min(w, h) * 0.075, -0.4, 0, TAU);
    ctx.fill();

    // 디시(오목) 테두리
    const inset = Math.min(w, h) * 0.13;
    ctx.strokeStyle = rgba(c.dark, 0.22);
    ctx.lineWidth = 1.2;
    roundRect(ctx, inset, inset * 0.85, w - inset * 2, h - inset * 1.6, rad * 0.7);
    ctx.stroke();
    // 디시 안쪽 아래 그늘 — 접시처럼 살짝 들어간 느낌
    const dish = ctx.createLinearGradient(0, h * 0.42, 0, h - inset * 0.7);
    dish.addColorStop(0, rgba(c.dark, 0));
    dish.addColorStop(1, rgba(c.dark, 0.10 * P.step));
    ctx.fillStyle = dish;
    roundRect(ctx, inset, inset * 0.85, w - inset * 2, h - inset * 1.6, rad * 0.7);
    ctx.fill();

    // 상판 아래로 드리우는 그림자 (상판과 벽체의 경계)
    const bottom = ctx.createLinearGradient(0, h - h * 0.10, 0, h);
    bottom.addColorStop(0, rgba(c.dark, 0));
    bottom.addColorStop(1, rgba(c.dark, 0.42));
    ctx.fillStyle = bottom;
    ctx.fillRect(0, h * 0.90, w, h * 0.10);
    ctx.restore();

    // 상판 테두리
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.6;
    roundRect(ctx, 0.8, 0.8, w - 1.6, h - 1.6, rad - 0.6);
    ctx.stroke();

    // 레전드
    const fs = Math.min(w, h) * 0.38;
    ctx.save();
    ctx.font = `800 ${fs}px -apple-system,"Apple SD Gothic Neo","Noto Sans KR",system-ui,sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = rgba(c.ink, 0.86);
    ctx.shadowColor = 'rgba(255,255,255,0.9)';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 1.2;
    ctx.fillText(glyph, w / 2, h / 2 + fs * 0.03);
    ctx.restore();
  }

  /* 렌더 계측 (진단용) */
  artPerf() {
    return {
      variant: ART.get(),
      artKey: this._artKey,
      accent: (this.switchInfo && this.switchInfo.color) || '#c4b3f5',
      canvas: [Math.round(this.w), Math.round(this.h)],
      builds: this.builds,
      lastBuildMs: Math.round(this.lastBuildMs * 100) / 100,
      drawMs: Math.round(this.drawMs * 100) / 100,
      layout: this.keyLayout,
      layers: this.capLayers ? this.capLayers.length : 0,
      layerPx: this.capLayers && this.capLayers[0] && this.capLayers[0].top
        ? [this.capLayers[0].top.canvas.width, this.capLayers[0].top.canvas.height] : null,
    };
  }

  debug() {
    const prof = this.profile;
    const pressed = this.keys.filter((k) => k.press > prof.travel * 0.45).length;
    const cyc = this.lastCycle;
    const sizes = this.keys.map((k) => Math.min(k.w, k.h));
    return {
      type: 'keycap',
      switch: this.switchType,
      layout: this.keyLayout,
      layoutName: this.layoutInfo.name,
      keys: this.keys.length,
      cols: this.cols,
      rows: this.rows,
      keyW: +(this.kw || 0).toFixed(1),
      keyH: +(this.kh || 0).toFixed(1),
      gap: +(this.gap || 0).toFixed(1),
      minKey: sizes.length ? +Math.min(...sizes).toFixed(1) : 0,
      pressed,
      pointers: this.pointers.size,
      maxPress: +Math.max(...this.keys.map((k) => k.press)).toFixed(3),
      presses: this.pressCount,
      travel: prof.travel,
      maxDz: +(this.maxDepth * prof.travel).toFixed(2),
      accent: (this.switchInfo && this.switchInfo.color) || '#c4b3f5',
      previews: this.previews,
      previewType: this.previewType,
      haptic: this.lastHaptic,
      plate: this.plate ? {
        x: +this.plate.x.toFixed(1), y: +this.plate.y.toFixed(1),
        w: +this.plate.w.toFixed(1), h: +this.plate.h.toFixed(1),
      } : null,
      canvas: [+this.w.toFixed(1), +this.h.toFixed(1)],
      last: cyc ? {
        type: cyc.type,
        maxPress: +cyc.maxPress.toFixed(3),
        bottomMs: cyc.bottomMs === null ? null : Math.round(cyc.bottomMs),
        releaseMs: cyc.releaseMs === null ? null : Math.round(cyc.releaseMs),
        settleMs: cyc.settleMs === null ? null : Math.round(cyc.settleMs),
        rebound: +cyc.rebound.toFixed(3),
      } : null,
    };
  }
}
