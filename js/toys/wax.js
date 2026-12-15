/* wax.js — 왁뿌볼: 균열 전파 → 파열 → 자동 리셋 */

import {
  softShadow, rgba, clamp, rand, mix,
  createLayer, resizeLayer, ellipseGrad, grainTile, grainOver, ART, mulberry, withAlpha,
} from '../draw.js';
import { emit } from './act.js';
import { WAX_SHAPES } from './waxShapes.js';
import {
  spriteMode, sprite, spriteOK, drawSprite, spriteBounds, SPRITE_IDS, WAX_FILE, waxCenterFix,
} from './art.js';

export const WAX_THEMES = [
  {
    id: 'grapefruit', name: '자몽 글리터', swatch: 'linear-gradient(150deg,#fff2ec,#ff9f8d)',
    shell: ['#ffdccf', '#ffb7a2', '#e88d76'], deep: '#cf7360',
    glitter: ['#fff8dd', '#ffd9a0', '#ffffff', '#ffe9c4'],
    core: ['#ffffff', '#ffd9c6', '#ff9d84'], spark: '#ffe6a8',
    fill: { id: 'cream', name: '자몽 크림', c1: '#fffdf6', c2: '#ffe9cf', c3: '#f8c9a4', speck: '#ffb98a' },
  },
  {
    id: 'aurora', name: '오로라', swatch: 'linear-gradient(150deg,#f4fffd,#8fded4)',
    shell: ['#e9fcf6', '#c3efe7', '#7fd0c6'], deep: '#4fb3ab',
    glitter: ['#ffffff', '#c9fff2', '#b9c8ff', '#e8fffb'],
    core: ['#ffffff', '#c8fff5', '#6fdccf'], spark: '#b9ffe9',
    fill: { id: 'greentea', name: '그린티 크림', c1: '#fbfff6', c2: '#e2f6cf', c3: '#b7e29a', speck: '#7fae62' },
  },
  {
    id: 'cherry', name: '체리 소다', swatch: 'linear-gradient(150deg,#fff3f8,#ff9fb9)',
    shell: ['#ffe9f1', '#ffc2d6', '#f27fa6'], deep: '#d95f8b',
    glitter: ['#ffffff', '#ffd9e6', '#ffe9b0', '#fff'],
    core: ['#fff9fc', '#ffc6da', '#ff7fa6'], spark: '#ffe0ec',
    fill: { id: 'jam', name: '체리 잼', c1: '#fff4f8', c2: '#ff9fbf', c3: '#d9305f', speck: '#8f1030' },
  },
  {
    id: 'starlight', name: '별빛', swatch: 'linear-gradient(150deg,#f6f2ff,#9d8bf0)',
    shell: ['#efe9ff', '#c9bcff', '#8e7cf0'], deep: '#6f5cd6',
    glitter: ['#fff5c2', '#ffffff', '#dcd4ff', '#ffe9a8'],
    core: ['#fffdf2', '#d8ccff', '#9d8cf5'], spark: '#fff0b8',
    fill: { id: 'cream', name: '바닐라 크림', c1: '#fffef8', c2: '#fff3dc', c3: '#f3dcc0', speck: '#d9b98f' },
  },
  /* v1.3.6 — 이름 붙은 디자인 */
  {
    id: 'greenapple', name: '청사과', swatch: 'linear-gradient(150deg,#f2ffe6,#88cc6a)',
    shell: ['#eefbe0', '#c9efb4', '#88cc6a'], deep: '#5aa544',
    glitter: ['#fffef0', '#d8f7c4', '#ffffff', '#f0ffdd'],
    core: ['#ffffff', '#d6f5c2', '#8ad46a'], spark: '#f2ffcc', gloss: 1.1,
    fill: { id: 'greentea', name: '청사과 그린티', c1: '#fbfff2', c2: '#e4f8c8', c3: '#b3df84', speck: '#79a94a' },
    deco: 'apple', bg: 'pastel',
  },
  {
    id: 'rainbow', name: '레인보우', swatch: 'linear-gradient(120deg,#ffd6e6,#ffeaa8 35%,#cfe6ff 68%,#d6f7ea)',
    shell: ['#ffeaf3', '#e2ecff', '#bfe6dc'], deep: '#8bb6d6',
    glitter: ['#ffd9e6', '#fff2b8', '#cfe6ff', '#d6f7ea'],
    core: ['#fff6fb', '#ddf0ff', '#b7e8dc'], spark: '#ffe9a8', gloss: 1.3,
    fill: { id: 'jam', name: '무지개 잼', c1: '#fff8fd', c2: '#ffc9dd', c3: '#e07fb2', speck: '#9c3f73' },
  },
  {
    id: 'choco', name: '두쫀쿠 초코', swatch: 'linear-gradient(150deg,#f6e3d0,#a9784f)',
    shell: ['#f6e3d0', '#e2bd99', '#a9784f'], deep: '#7d5433',
    glitter: ['#fff4dd', '#f0d2a8', '#ffe9c4', '#ffffff'],
    core: ['#fff6e8', '#e8c9a6', '#a97a52'], spark: '#ffdca8', gloss: 0.85,
    fill: { id: 'cream', name: '초코 크림', c1: '#fff8ee', c2: '#e8c9a6', c3: '#a9784f', speck: '#6d4526' },
  },
  /* v1.5.0 2단계 — 말랑꾹 최신 디자인 14종 (겹치는 청사과·레인보우·두쫀쿠는 기존 유지).
     deco = 껍질 위에 그리는 외형 디테일, fill.deco = 터졌을 때 보이는 단면 디테일,
     bg = 플레이 스테이지 배경 질감(js/backdrop.js) */
  {
    id: 'butter', name: '버터', swatch: 'linear-gradient(150deg,#fffdf0,#ffdf94)',
    shell: ['#fffdf2', '#fff1c8', '#ffd98a'], deep: '#d9a94f',
    glitter: ['#fffef5', '#fff3c4', '#ffffff', '#ffe9a8'],
    core: ['#fffef8', '#fff6d8', '#ffdd96'], spark: '#ffe9b0', gloss: 1.05,
    fill: { id: 'cream', name: '버터 크림', c1: '#fffdf4', c2: '#fff0c8', c3: '#ffd98a', speck: '#e8b558' },
    deco: 'butter', bg: 'butter',
  },
  {
    id: 'mango', name: '망고', swatch: 'linear-gradient(150deg,#fffbe6,#ffb347)',
    shell: ['#fff7d8', '#ffdf9a', '#ffb347'], deep: '#d98724',
    glitter: ['#fffbe6', '#ffd98e', '#ffffff', '#ffe7b0'],
    core: ['#fffdf2', '#ffe2a8', '#ffb85a'], spark: '#ffe2a0', gloss: 1.1,
    fill: { id: 'jam', name: '망고 잼', c1: '#fff9e8', c2: '#ffd483', c3: '#f79a2e', speck: '#c96a12', deco: 'chunk' },
    deco: 'mango', bg: 'yuzu',
  },
  {
    id: 'chocopie', name: '초코파이', swatch: 'linear-gradient(150deg,#f7e9dc,#7b4a33)',
    shell: ['#f3ddc8', '#c09068', '#7b4a33'], deep: '#54301f',
    glitter: ['#ffe9c9', '#f5cfa4', '#ffffff', '#e8b98a'],
    core: ['#ffffff', '#ffeef0', '#ffd7de'], spark: '#ffe0e6', gloss: 0.95,
    fill: { id: 'cream', name: '마시멜로 크림', c1: '#ffffff', c2: '#fff4f6', c3: '#ffdfe6', speck: '#f2c3cd', deco: 'mallow' },
    deco: 'chocopie', bg: 'choco',
  },
  {
    id: 'donut', name: '도넛', swatch: 'linear-gradient(150deg,#ffe9f1,#f2b6c8 55%,#e2b073)',
    shell: ['#ffeede', '#f6cfae', '#e2b073'], deep: '#b98548',
    glitter: ['#ffffff', '#ffd9e6', '#ffe9b0', '#fff4c9'],
    core: ['#fffdfb', '#ffd6e3', '#ff9fbd'], spark: '#ffe1ea', gloss: 1.2,
    fill: { id: 'jam', name: '딸기 잼', c1: '#fff4f8', c2: '#ff9fbe', c3: '#e2426f', speck: '#96153c', deco: 'chunk' },
    deco: 'donut', bg: 'sprinkle',
  },
  {
    id: 'watermelon', name: '수박', swatch: 'linear-gradient(150deg,#eafbdd,#8ecb74 55%,#ffb3c2)',
    shell: ['#f0fce4', '#b9e08f', '#78b45c'], deep: '#4d7f3a',
    glitter: ['#ffffff', '#ffe6ec', '#d9f7bd', '#ffd2dc'],
    core: ['#fff7f9', '#ffc9d6', '#ff8fa6'], spark: '#ffe2e9', gloss: 1.1,
    fill: { id: 'jam', name: '수박 잼', c1: '#fff6f8', c2: '#ffb6c6', c3: '#f2748f', speck: '#8f2440', deco: 'seed' },
    deco: 'watermelon', bg: 'watermelon',
  },
  {
    id: 'strawberrycake', name: '딸기 케이크', swatch: 'linear-gradient(150deg,#fffdf8,#ffd3de 55%,#ff9db6)',
    shell: ['#fffdf9', '#fff0ec', '#ffd9d2'], deep: '#d99a92',
    glitter: ['#ffffff', '#ffe1e9', '#fff4c9', '#ffd0dc'],
    core: ['#ffffff', '#fff2f5', '#ffd9e2'], spark: '#ffe6ee', gloss: 1.0,
    fill: { id: 'cream', name: '생크림', c1: '#ffffff', c2: '#fff6f7', c3: '#ffe3ea', speck: '#f7c9d5', deco: 'chunk' },
    deco: 'cake', bg: 'berry',
  },
  {
    id: 'catpaw', name: '고양이 발바닥', swatch: 'linear-gradient(150deg,#fff7f4,#f6c7c9)',
    shell: ['#fffaf6', '#ffe4df', '#f6c7c9'], deep: '#d19a9e',
    glitter: ['#ffffff', '#ffe8ee', '#fff2dc', '#ffe0ea'],
    core: ['#fffdf9', '#fff0ef', '#ffd6d9'], spark: '#ffe8e6', gloss: 1.15,
    fill: { id: 'cream', name: '딸기 크림', c1: '#fffdfb', c2: '#fff0f2', c3: '#ffd9e2', speck: '#f2bccb' },
    deco: 'paw', bg: 'paw',
  },
  {
    id: 'dubai', name: '두바이 초콜릿', swatch: 'linear-gradient(150deg,#e9dccb,#5f412c 60%,#c8e08a)',
    shell: ['#e6d5c0', '#8d6544', '#5f412c'], deep: '#3f2a1c',
    glitter: ['#ffe9bf', '#d8eaa8', '#ffffff', '#f2d7a8'],
    core: ['#f7ffe8', '#dcefa8', '#b3d06a'], spark: '#e6f7a8', gloss: 0.9,
    fill: { id: 'greentea', name: '피스타치오 크림', c1: '#fbffef', c2: '#e2f3b8', c3: '#b8d47c', speck: '#7d9a44', deco: 'strand' },
    deco: 'dubai', bg: 'choco',
  },
  {
    id: 'egg', name: '계란', swatch: 'linear-gradient(150deg,#fffdf8,#ffe6b0)',
    shell: ['#fffdfa', '#fff4e2', '#f9e6c8'], deep: '#d8bf98',
    glitter: ['#ffffff', '#fff2d8', '#ffe9b8', '#fdf6e8'],
    core: ['#fffdf2', '#ffe9a8', '#ffc94f'], spark: '#ffe9a8', gloss: 1.1,
    fill: { id: 'yolk', name: '노른자', c1: '#fff6cf', c2: '#ffd457', c3: '#f2a92e', speck: '#d9861a' },
    deco: 'egg', bg: 'butter',
  },
  {
    id: 'tanghulu', name: '탕후루', swatch: 'linear-gradient(150deg,#ffe3e6,#e8384f 60%,#ffb3a8)',
    shell: ['#ffecef', '#ff9fa9', '#e8384f'], deep: '#a81b30',
    glitter: ['#ffffff', '#ffd6dc', '#fff0c9', '#ffe2e6'],
    core: ['#fff5f7', '#ffc6d1', '#ff819d'], spark: '#ffe0e6', gloss: 1.45,
    fill: { id: 'jam', name: '딸기 사탕', c1: '#fff6f8', c2: '#ffbcc9', c3: '#f2607e', speck: '#a3203e', deco: 'chunk' },
    deco: 'tanghulu', bg: 'candy',
  },
  {
    id: 'mintchoco', name: '민트초코', swatch: 'linear-gradient(150deg,#e6fbf2,#8fd9c0 62%,#5a3a2c)',
    shell: ['#f2fdf8', '#cdeee1', '#8fd9c0'], deep: '#5aa892',
    glitter: ['#ffffff', '#d8f7ea', '#5a3a2c', '#eafcf4'],
    core: ['#fbfffd', '#d9f4e9', '#a6e0cd'], spark: '#d9f7ea', gloss: 1.15,
    fill: { id: 'greentea', name: '민트 크림', c1: '#fbfffd', c2: '#ddf6ec', c3: '#a9e3d0', speck: '#5a3a2c', deco: 'chip' },
    deco: 'mint', bg: 'mint',
  },
  {
    id: 'blueberry', name: '블루베리', swatch: 'linear-gradient(150deg,#f1eefc,#8f87d6 60%,#5a4f9e)',
    shell: ['#f4f2fd', '#cdc7f0', '#8f87d6'], deep: '#5a4f9e',
    glitter: ['#ffffff', '#ded9ff', '#c9dcff', '#efeaff'],
    core: ['#f7f4ff', '#c9bff5', '#7f6fd0'], spark: '#ded6ff', gloss: 1.1,
    fill: { id: 'jam', name: '블루베리 잼', c1: '#f6f3ff', c2: '#a99ee8', c3: '#5f4fb0', speck: '#2f2266', deco: 'berry' },
    deco: 'berry', bg: 'berry',
  },
  {
    id: 'yuzu', name: '유자', swatch: 'linear-gradient(150deg,#fffdf0,#f7d357 60%,#d9a53c)',
    shell: ['#fffdf4', '#ffefad', '#f7d357'], deep: '#c9962a',
    glitter: ['#fffef5', '#fff3bf', '#ffffff', '#ffeaa0'],
    core: ['#fffdf2', '#ffeba8', '#f7c94a'], spark: '#ffeaa8', gloss: 1.2,
    fill: { id: 'cream', name: '유자 청', c1: '#fffdf0', c2: '#ffecae', c3: '#f2c74e', speck: '#c99a26', deco: 'peel' },
    deco: 'yuzu', bg: 'yuzu',
  },
  {
    id: 'milktea', name: '밀크티', swatch: 'linear-gradient(150deg,#fff9f0,#d8b48c 62%,#5a3a2c)',
    shell: ['#fffaf3', '#f0dcc2', '#d8b48c'], deep: '#a37f57',
    glitter: ['#fffdf8', '#f7e6d0', '#ffffff', '#efe0c9'],
    core: ['#fffdf8', '#f2e0c9', '#d9b68d'], spark: '#fff0dc', gloss: 1.0,
    fill: { id: 'cream', name: '밀크티 크림', c1: '#fffaf2', c2: '#eed8bb', c3: '#c9a077', speck: '#4a2f20', deco: 'pearl' },
    deco: 'milktea', bg: 'pearl',
  },
];

const TAU = Math.PI * 2;

/* 준비 대기(v1.3.4) — 파열 0.58초 + 재조형 0.37초 ≈ 새 볼까지 0.95초
   (v1.3.3은 1.75 + 0.6 = 2.35초). 파편은 새 볼이 올라온 뒤에도 잠깐 남아 흩어진다. */
const SHATTER_T = 0.58;
const REFORM_T = 0.37;
const COAT_T = 0.34;          // v1.3.7 — 재조형 시 코팅이 가장자리부터 덮이는 시간
const SHARD_FADE_AT = 0.34;   // 파편이 흩날린 뒤 사라지기 시작하는 시점(초)

/* 시안별 유리 껍질 재료 파라미터 — 겉면 연출 강도만 바꾼다 */
const WAX_STYLE = {
  A: { topLight: 0.00, form: 0.55, glass: 0.35, band: false, env: 0.30, bounce: 0.55, gloss: 0.80, stripe: 0.00, grain: 0.000 },
  B: { topLight: 0.14, form: 1.00, glass: 1.00, band: true, env: 0.70, bounce: 0.85, gloss: 1.18, stripe: 1.00, grain: 0.045 },
  C: { topLight: 0.20, form: 1.05, glass: 1.15, band: true, env: 0.78, bounce: 0.95, gloss: 1.30, stripe: 1.15, grain: 0.035 },
};

export class Wax {
  constructor({ audio = null, haptic = null, onAction = null, theme = 0 } = {}) {
    this.type = 'wax';
    this.themes = WAX_THEMES;
    this.themePanelLabel = '왁스 색';
    this.audio = audio;
    this.haptic = haptic;
    this.onAction = onAction;
    this.theme = theme % WAX_THEMES.length;
    this.t = 0;
    this.R = 100;
    this.cx = 0;
    this.cy = 0;
    this.w = 0;
    this.h = 0;
    this.phase = 'shell';
    this.damage = 0;
    this.cracks = [];
    this._crackEpoch = 0;      // v1.8.3 — 균열 레이어 캐시 무효화 표식
    this._crackLayer = null;
    this._crackLayerKey = null;
    this._crackDone = [];
    this._crackGrow = [];
    this.shards = [];
    this.parts = [];
    this._partPool = [];       // v1.8.3 — 파편 풀(연타 때 매번 새 객체를 만들지 않는다)
    this._partMax = 80;        // v1.8.3 — 동시에 살아 있는 파편 상한
    this._partPeak = 0;        // v1.8.3 — 검증용: 실제로 찍힌 최대 파편 수
    this.rings = [];
    this.taps = 0;
    this.appear = 1;
    this.reformT = 0;
    this.shatterT = 0;
    this.scrapeAcc = 0;
    this.lastScrape = 0;
    this.glitter = [];
    this.shake = 0;
    this.impacts = [];
    /* v1.6.2 — 원화 껍질의 눌림 탄성 (톡 누르면 5% 스쿼시 후 튕겨 돌아온다) */
    this.pressSquash = 0;
    this.sqV = 0;
    this.tapRings = [];
    this.coreSeed = Math.random() * 10;

    /* v1.3.7 — 껍질 속 내용물 · 재조형 코팅 트랜지션 */
    this.coat = 1;            // 0(가장자리만) → 1(전부 덮임)
    this.coatActive = false;
    this.coatLayer = null;
    this.insideVisible = false;

    /* 유리 껍질 정적 레이어 캐시 */
    this._artKey = '';
    this.shellLayer = null;
    this.builds = 0;
    this.lastBuildMs = 0;
    this.drawMs = 0;

    /* v1.5.0 — 커스텀 사진 무늬 */
    this.texture = null;
    this.textureVersion = 0;
    this.textureName = '';
  }

  get themeInfo() { return WAX_THEMES[this.theme % WAX_THEMES.length]; }

  setTheme(i) {
    this.theme = ((i % WAX_THEMES.length) + WAX_THEMES.length) % WAX_THEMES.length;
    this._artKey = '';
    this.reset(true);
  }

  /** 사진 텍스처 (null이면 기본 유리 껍질). 버전이 바뀌면 껍질을 다시 굽는다 */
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
      built: !!this.shellLayer,
      key: this._artKey,
    };
  }

  layout(w, h) {
    this.w = w; this.h = h;
    this.cx = w / 2;
    this.cy = h * 0.48;
    this.R = Math.min(w * 0.355, h * 0.278);
    this._seedGlitter();
    this._artKey = '';
  }
  resize(w, h) { this.layout(w, h); }

  _seedGlitter() {
    const n = 40;
    this.glitter = [];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const r = Math.sqrt(Math.random()) * 0.82;
      this.glitter.push({
        a, r,
        size: 1 + Math.random() * 2.8,
        c: this.themeInfo.glitter[Math.floor(Math.random() * this.themeInfo.glitter.length)],
        tw: Math.random() * TAU,
        sp: 0.06 + Math.random() * 0.16,
      });
    }
  }

  reset(instant = false) {
    this._resetSfx = false;
    this.prepMs = -1;
    this.phase = 'shell';
    this.damage = 0;
    this.cracks = [];
    this._crackEpoch = (this._crackEpoch || 0) + 1;
    this.shards = [];
    this.parts = [];
    this.rings = [];
    this.impacts = [];
    this.pressSquash = 0;
    this.sqV = 0;
    this.tapRings = [];
    this.taps = 0;
    this.appear = instant ? 1 : 0;
    this.reformT = 0;
    this.shatterT = 0;
    this.shake = 0;
    this.coreSeed = Math.random() * 10;
    this.coat = 1;
    this.coatActive = false;
    this.insideVisible = false;
    this._seedGlitter();
  }

  /* ── 입력 ───────────────────────────────────────── */
  pointerDown(id, x, y) {
    // 대기 중 탭 — 기다리지 않고 새 볼을 바로 올린다(연출은 이어서 흩어진다)
    if (this.phase === 'shatter' || this.phase === 'reform') return this.skipWait();
    if (this.phase !== 'shell') return false;
    const lx = x - this.cx, ly = y - this.cy;
    const d = Math.hypot(lx, ly);
    const shp = WAX_SHAPES[this.themeInfo && this.themeInfo.deco];
    if (shp ? !shp.hit(lx, ly, this.R) : d > this.R * 1.02) return false;

    this.taps++;
    this.addCrack(lx, ly);
    const power = 0.55 + this.damage * 0.7;
    this.audio?.waxCrack(power);
    this.haptic?.(this.damage > 0.6 ? 'crackHard' : 'crack');
    this.shake = Math.min(1, this.shake + 0.25);
    /* v1.6.2 — 껍질이 손끝 아래로 눌렸다가 튕겨 돌아온다 */
    this.pressSquash = Math.min(1.05, this.pressSquash + 0.85);
    this.sqV = Math.min(this.sqV, -0.6);
    this.tapRings.push({ x: lx, y: ly, born: this.t });
    if (this.tapRings.length > 6) this.tapRings.shift();
    this._burst(lx, ly, 5 + Math.floor(this.damage * 8));
    emit(this, 'crack', { x, y, power: 0.5 + this.damage * 0.5 });

    if (this.damage >= 1) this.shatter();
    return true;
  }

  pointerMove(id, x, y) {
    if (this.phase !== 'shell') return false;
    const lx = x - this.cx, ly = y - this.cy;
    const d = Math.hypot(lx, ly);
    if (d > this.R * 1.02) return false;
    this.scrapeAcc += 1;
    if (this.scrapeAcc > 3 && this.t - this.lastScrape > 0.075) {
      this.scrapeAcc = 0;
      this.lastScrape = this.t;
      this.addCrack(lx, ly, 0.55);
      this.audio?.waxScrape();
      this.damage = Math.min(1, this.damage + 0.03);
      this._burst(lx, ly, 2);
      this.pressSquash = Math.min(0.85, this.pressSquash + 0.26);
      emit(this, 'rub', { x, y, power: 0.4 });
      if (this.damage >= 1) this.shatter();
    }
    return true;
  }

  pointerUp() { return true; }

  addCrack(x, y, scale = 1) {
    const R = this.R;
    const branches = Math.random() < 0.4 ? 3 : 2;
    for (let b = 0; b < branches; b++) {
      const pts = [{ x, y }];
      let ang = Math.atan2(y, x) + (Math.random() - 0.5) * 0.6 + (b - 1) * 0.42;
      let px = x, py = y;
      const steps = 4 + Math.floor(Math.random() * 4);
      for (let i = 0; i < steps; i++) {
        ang += (Math.random() - 0.5) * 0.6;
        const step = R * (0.07 + Math.random() * 0.075) * scale;
        const nx = px + Math.cos(ang) * step;
        const ny = py + Math.sin(ang) * step;
        if (Math.hypot(nx, ny) > R * 0.97) break;
        px = nx; py = ny;
        pts.push({ x: px, y: py });
        // 잔가지
        if (Math.random() < 0.4 && pts.length > 2) {
          const ba = ang + (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.6);
          const bl = R * (0.05 + Math.random() * 0.07);
          const bx = px + Math.cos(ba) * bl, by = py + Math.sin(ba) * bl;
          if (Math.hypot(bx, by) < R * 0.96) {
            this.cracks.push({ pts: [{ x: px, y: py }, { x: bx, y: by }], born: this.t, w: 1.0, fresh: 1 });
          }
        }
      }
      this.cracks.push({ pts, born: this.t, w: 1.5 + Math.random() * 0.9, fresh: 1 });
    }
    this.damage = Math.min(1, this.damage + 0.088 * scale * (1 + this.damage * 0.7));
    this.impacts.push({ x, y, r: 2 + Math.random() * 2.2, born: this.t });
    if (this.impacts.length > 14) this.impacts.shift();
    if (this.cracks.length > 120) {
      this.cracks.splice(0, this.cracks.length - 120);
      this._crackEpoch += 1;          // v1.8.3 — 오래된 균열이 빠지면 캐시를 다시 굽는다
    }
  }

  /* v1.8.3 — 파편을 풀에서 꺼내 쓴다. 상한(_partMax)을 넘기면 새로 만들지 않는다. */
  _particle(x, y, vx, vy, r, decay, c, life = 1) {
    if (this.parts.length >= this._partMax) return null;
    const p = this._partPool.pop() || {};
    p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.r = r; p.life = life; p.decay = decay; p.c = c;
    this.parts.push(p);
    if (this.parts.length > this._partPeak) this._partPeak = this.parts.length;
    return p;
  }

  _burst(x, y, n) {
    const T = this.themeInfo;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const sp = rand(30, 160);
      this._particle(
        x, y, Math.cos(a) * sp, Math.sin(a) * sp - 30,
        rand(1, 2.6), rand(0.9, 2.1),
        T.glitter[Math.floor(Math.random() * T.glitter.length)],
      );
    }
  }

  /** v1.6.1 검증용 — 즉시 파열 (자동 검사에서 파편·재조형 경로를 본다) */
  shatterNow() {
    this.damage = Math.max(this.damage, 0.999);
    this.shatter();
    return this.phase;
  }

  /* v1.6.4 — 원화 알맹이를 무대 정중앙에 놓기 위한 이동량(무대 픽셀).
     원화 안 흰 접시가 디자인마다 치우쳐 있어, 색 있는 코어의 무게중심을 0.5로 되돌린다. */
  _spriteOffset() {
    if (!this._spriteShell || !this._spriteId) return { x: 0, y: 0 };
    return this._spriteOffsetFor(this._spriteId, this.R * 2.12);   // _ensureArt 셸 크기와 같은 비율
  }

  /* 원화 id·레이어 크기로 바로 계산하는 이동량 (paint 단계에서 this._spriteShell 이 아직 없을 때) */
  _spriteOffsetFor(sid, S) {
    const [dx, dy] = waxCenterFix(sid);
    return { x: dx * S, y: dy * S };
  }

  shatter() {
    if (this.phase !== 'shell') return;
    this.phase = 'shatter';
    this.shatterT = SHATTER_T;
    this._resetSfx = false;
    this._shatterAt = this.t;
    const R = this.R;
    const T = this.themeInfo;
    const off = this._spriteOffset();   // v1.6.4 — 균열·파편도 알맹이 중심을 따른다
    const n = 20;
    const angles = [];
    for (let i = 0; i < n; i++) angles.push(Math.random() * TAU);
    angles.sort((a, b) => a - b);

    this.shards = angles.map((a, i) => {
      const a2 = i === n - 1 ? angles[0] + TAU : angles[i + 1];
      const inner = R * (0.12 + Math.random() * 0.3);
      const outer = R * (0.9 + Math.random() * 0.12);
      const mid = (a + a2) / 2;
      const poly = [
        { x: Math.cos(mid) * inner, y: Math.sin(mid) * inner },
        { x: Math.cos(a) * outer * 0.97, y: Math.sin(a) * outer * 0.97 },
        { x: Math.cos(mid + (a2 - a) * 0.12) * outer, y: Math.sin(mid + (a2 - a) * 0.12) * outer },
        { x: Math.cos(a2) * outer * 0.97, y: Math.sin(a2) * outer * 0.97 },
      ];
      const cx = poly.reduce((s, p) => s + p.x, 0) / poly.length;
      const cy = poly.reduce((s, p) => s + p.y, 0) / poly.length;
      const rel = poly.map((p) => ({ x: p.x - cx, y: p.y - cy }));
      const sp = rand(120, 340) * (R / 150);
      return {
        x: cx + off.x, y: cy + off.y,
        ox: cx + off.x, oy: cy + off.y,   // v1.6.2 — 원화 조각을 잘라 오기 위한 원위치
        vx: Math.cos(mid) * sp + rand(-50, 50),
        vy: Math.sin(mid) * sp - rand(60, 210),
        rot: 0, vr: rand(-9, 9), age: 0,
        poly: rel, life: 1,
        seed: rand(0, TAU),
        plate: true,
        tint: mix(T.shell[1], T.shell[2], Math.random()),
        edge: T.shell[0],
      };
    });

    // 파편 + 반짝임 폭발
    for (let i = 0; i < 46; i++) {
      const a = Math.random() * TAU;
      const sp = rand(60, 420);
      this._particle(
        Math.cos(a) * R * 0.6, Math.sin(a) * R * 0.6,
        Math.cos(a) * sp, Math.sin(a) * sp - 80,
        rand(1.2, 3.4), rand(0.7, 1.6),
        T.glitter[Math.floor(Math.random() * T.glitter.length)],
      );
    }
    this.rings.push({ r: R * 0.4, life: 1, max: R * 2.1 });
    this.rings.push({ r: R * 0.72, life: 0.8, max: R * 2.6 });

    this.audio?.waxShatter();
    this.haptic?.('shatter');
    emit(this, 'burst', { x: this.cx, y: this.cy, power: 1 });
    this.shake = 1;
  }

  /* ── 업데이트 ───────────────────────────────────── */
  update(dt) {
    dt = Math.min(dt, 0.034);
    this.t += dt;
    this.shake = Math.max(0, this.shake - dt * 3.4);
    // 눌림 탄성 — 눌린 만큼 되돌아오며 한 번 살짝 튕긴다
    this.sqV += -this.pressSquash * 210 * dt;
    this.sqV *= Math.exp(-9 * dt);
    this.pressSquash = Math.max(-0.20, this.pressSquash + this.sqV * dt);
    if (this.tapRings.length) {
      this.tapRings = this.tapRings.filter((r) => this.t - r.born <= 0.45);
    }

    if (this.phase === 'shell') {
      this.appear = Math.min(1, this.appear + dt * 4.2);
      for (const c of this.cracks) if (c.fresh) c.fresh = Math.max(0, c.fresh - dt * 4);
    } else if (this.phase === 'shatter') {
      this.shatterT -= dt;
      this.coreGlow = clamp(1 - this.shatterT / SHATTER_T, 0, 1);
      this.insideVisible = true;
      if (this.shatterT <= 0) this._enterReform();
    } else if (this.phase === 'reform') {
      this.reformT -= dt;
      this.appear = Math.min(1, this.appear + dt * 4.6);
      // 코팅이 가장자리에서 중심으로 덮인다 (0.34초)
      this.coat = clamp(1 - Math.max(0, this.reformT) / REFORM_T, 0, 1);
      this.coatActive = this.coat < 0.999;
      if (this.reformT <= 0) {
        this.phase = 'shell';
        this.appear = 1;
        this.coat = 1;
        this.coatActive = false;
        this.insideVisible = false;
        this.taps = 0;
        this.prepMs = Math.round((this.t - this._shatterAt) * 1000);
      }
    }

    // 파편·반짝임은 새 볼이 올라온 뒤에도 조금 더 흩어진다
    this._updateDebris(dt);

    // 표면 글리터 트윙클
    for (const g of this.glitter) g.a += g.sp * dt * 0.06;
  }

  /* 파편 · 반짝임 · 충격 링 물리 (파열·재조형·건너뛰기 공통) */
  _updateDebris(dt) {
    const g = 980;
    for (const s of this.shards) {
      s.age = (s.age || 0) + dt;
      s.vy += g * dt;
      s.vx *= 1 - 0.9 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.rot += s.vr * dt;
      if (s.x > this.R * 2 || s.y > this.R * 2.4) s.vx *= 0.9;
      if (s.age > SHARD_FADE_AT) s.life = Math.max(0, s.life - dt * 1.5);
    }
    this.shards = this.shards.filter((s) => s.life > 0);

    /* v1.8.3 — 죽은 파편은 풀로 돌려 재사용(제자리 압축, 매 프레임 새 배열을 만들지 않는다) */
    let alive = 0;
    for (let i = 0; i < this.parts.length; i++) {
      const p = this.parts[i];
      p.vy += 520 * dt;
      p.vx *= 1 - 1.4 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= p.decay * dt;
      if (p.life > 0) this.parts[alive++] = p;
      else if (this._partPool.length < 160) this._partPool.push(p);
    }
    this.parts.length = alive;

    for (const r of this.rings) {
      r.r += (r.max - r.r) * 6 * dt;
      r.life -= dt * 1.5;
    }
    this.rings = this.rings.filter((r) => r.life > 0);
  }

  /* 파열 → 재조형: 껍질·균열은 새로, 파편은 남겨 흩날리게 */
  _enterReform() {
    this.phase = 'reform';
    this.reformT = REFORM_T;
    this.appear = 0;
    this.coat = 0;
    this.coatActive = true;
    this.insideVisible = true;
    this.cracks = [];
    this._crackEpoch = (this._crackEpoch || 0) + 1;
    this.damage = 0;
    this.impacts = [];
    this.pressSquash = 0;
    this.sqV = 0;
    this.tapRings = [];
    this.taps = 0;
    this.coreSeed = Math.random() * 10;
    this._seedGlitter();
    this.audio?.waxReset();
    this._resetSfx = true;
  }

  /* 대기 중 탭 — 새 볼을 즉시 올리고 파편은 남은 만큼만 흩어지게 */
  skipWait() {
    if (this.phase !== 'shatter' && this.phase !== 'reform') return false;
    const played = this._resetSfx;
    this.phase = 'shell';
    this.shatterT = 0;
    this.reformT = 0;
    this.coat = 1;
    this.coatActive = false;
    this.insideVisible = false;
    this.appear = Math.max(this.appear, 0.45);
    this.cracks = [];
    this._crackEpoch = (this._crackEpoch || 0) + 1;
    this.damage = 0;
    this.impacts = [];
    this.pressSquash = 0;
    this.sqV = 0;
    this.tapRings = [];
    this.taps = 0;
    this.coreSeed = Math.random() * 10;
    this._seedGlitter();
    this.prepMs = Math.round((this.t - (this._shatterAt || this.t)) * 1000);
    if (!played) { this.audio?.waxReset(); this.haptic?.('soft'); }
    this._resetSfx = false;
    return true;
  }

  /* ── 렌더 ───────────────────────────────────────── */
  draw(ctx) {
    const { cx, cy, R } = this;
    const T = this.themeInfo;
    const t0 = (typeof performance !== 'undefined' ? performance.now() : 0);
    const sx = this.shake > 0 ? rand(-1, 1) * this.shake * 5 : 0;
    const sy = this.shake > 0 ? rand(-1, 1) * this.shake * 5 : 0;

    ctx.save();
    ctx.translate(cx + sx, cy + sy);
    /* v1.6.2 — 원화 껍질 눌림: 톡 누르면 가로로 살짝 퍼지고 세로로 5% 눌린다 */
    const sq = clamp(this.pressSquash, -0.20, 1.05);
    if (Math.abs(sq) > 0.004) {
      ctx.translate(0, sq * R * 0.045);
      ctx.scale(1 + sq * 0.050, 1 - sq * 0.055);
    }

    const hasDebris = this.shards.length > 0 || this.parts.length > 0 || this.rings.length > 0;
    // 재조형 중에는 파편을 새 볼 뒤에 깔아, 새 볼이 파편 사이로 올라오게
    if (hasDebris && this.phase !== 'shatter') this._drawDebris(ctx, T, R);

    /* v1.6.3 — 내용물(둥근 크림)을 껍질 위에 덮지 않는다.
       · shell  : 내용물을 아예 그리지 않는다. 균열 틈으로 비치는 크림(_drawCracks)만 남는다.
                  (예전엔 damage>0.75에서 네모난 버터·도넛 위에 큰 둥근 크림 원이 올라탔다)
       · reform : 내용물을 껍질 '뒤'에 깔고, 껍질 실루엣 안쪽으로만 클립한다.
                  코팅이 가장자리부터 덮으므로 가운데 남은 구멍으로만 크림이 보인다.
       · shatter: 껍질이 이미 날아가 내용물만 남는 단계 — 실루엣 안쪽으로만 클립해
                  버터·도넛 같은 비원형 원화에서도 속이 그 모양대로 드러난다. */
    const shellUp = this.phase === 'shell' || this.phase === 'reform';
    if (this.phase === 'reform' || this.phase === 'shatter') {
      this._drawInside(ctx, T, R, { clipToShell: true });
    }

    if (shellUp) {
      softShadow(ctx, 0, R * 0.98, R * 0.86, R * 0.24, 0.26);
      this._drawShell(ctx, T, R);
    }

    if (hasDebris && this.phase === 'shatter') this._drawDebris(ctx, T, R);

    /* v1.6.2 — 손끝 충격 링: 톡 친 자리에서 옅은 물결이 퍼진다 */
    for (const r of this.tapRings) {
      const k = clamp((this.t - r.born) / 0.45, 0, 1);
      if (k >= 1) continue;
      ctx.save();
      ctx.beginPath();
      ctx.arc(r.x, r.y, R * (0.10 + 0.62 * k), 0, TAU);
      ctx.strokeStyle = `rgba(255,255,255,${0.62 * (1 - k)})`;
      ctx.lineWidth = 3.2 * (1 - k) + 0.6;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(r.x, r.y, R * (0.04 + 0.34 * k), 0, TAU);
      ctx.strokeStyle = `rgba(255,255,255,${0.34 * (1 - k)})`;
      ctx.lineWidth = 1.6 * (1 - k) + 0.4;
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();

    const builtNow = !!this.justBuilt;   // 이 프레임에서 껍질 레이어를 새로 구웠다면 평균에서 뺀다
    this.justBuilt = false;
    if (t0 && !builtNow) {
      const dt = performance.now() - t0;
      this.drawMs = this.drawMs ? this.drawMs * 0.9 + dt * 0.1 : dt;
    }
  }

  _drawDebris(ctx, T, R) {
    for (const r of this.rings) {
      ctx.save();
      ctx.strokeStyle = `rgba(255,255,255,${0.55 * Math.max(0, r.life)})`;
      ctx.lineWidth = 2.5 * Math.max(0, r.life) + 0.5;
      ctx.beginPath();
      ctx.arc(0, 0, r.r, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    for (const s of this.shards) {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.globalAlpha = Math.max(0, s.life);
      /* v1.3.7 — 얇은 유리판: 회전하며 앞뒤로 뒤집히고, 면이 비스듬해지면
         세로로 납작해져 판 두께가 보인다 */
      const face = Math.cos(s.rot);
      const flip = face >= 0 ? 1 : -1;
      ctx.rotate(s.rot * 0.55 + (s.seed || 0));
      ctx.scale(flip, 0.30 + 0.70 * Math.abs(face));

      const polyPath = () => {
        ctx.beginPath();
        ctx.moveTo(s.poly[0].x, s.poly[0].y);
        for (let i = 1; i < s.poly.length; i++) ctx.lineTo(s.poly[i].x, s.poly[i].y);
        ctx.closePath();
      };
      /* v1.6.2 — 원화 껍질이면 그 그림을 실제로 잘라 낸 조각을 그린다.
         (예전엔 원화가 사라지고 단색 유리 세모만 날아가 '뿅' 사라지는 느낌이었다) */
      const useSprite = this._spriteShell && this.shellLayer && this.shellLayer.canvas;
      // 유리 바탕 — 원화 조각이 비어 있는 자리(도넛 구멍·바깥)도 유리 파편처럼 보이게
      const g0 = ctx.createLinearGradient(-R * 0.3, -R * 0.3, R * 0.3, R * 0.3);
      g0.addColorStop(0, 'rgba(255,255,255,0.92)');
      g0.addColorStop(0.42, s.tint);
      g0.addColorStop(0.82, T.shell[1]);
      g0.addColorStop(1, T.shell[2]);
      ctx.fillStyle = g0;
      polyPath();
      ctx.fill();
      if (useSprite) {
        const S = this.shellLayer.w;
        polyPath();
        ctx.save();
        ctx.clip();
        // 원위치(ox,oy) 기준으로 원화를 그려, 조각 자리에 원래 그림이 오게 한다
        ctx.drawImage(this.shellLayer.canvas, -s.ox - S / 2, -s.oy - S / 2, S, S);
        // 조각 표면의 밝은 결
        ctx.globalAlpha = 0.18;
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.beginPath();
        ctx.moveTo(-R * 0.34, R * 0.10);
        ctx.lineTo(-R * 0.02, -R * 0.30);
        ctx.lineTo(R * 0.06 - R * 0.02, -R * 0.30);
        ctx.lineTo(R * 0.06 - R * 0.34, R * 0.10);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // 유리면을 가로지르는 반사 한 줄
      ctx.save();
      ctx.clip();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      const w2 = R * 0.05;
      ctx.beginPath();
      ctx.moveTo(-R * 0.34, R * 0.10);
      ctx.lineTo(-R * 0.02, -R * 0.30);
      ctx.lineTo(w2 - R * 0.02, -R * 0.30);
      ctx.lineTo(w2 - R * 0.34, R * 0.10);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 판 두께 — 아래 가장자리에 얇은 띠
      // 단면 하이라이트 — 잘린 유리 두께
      ctx.globalAlpha = Math.max(0, s.life) * (useSprite ? 0.85 : 0.7);
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = useSprite ? 1.6 : 1.1;
      polyPath();
      ctx.stroke();
      ctx.globalAlpha = Math.max(0, s.life) * 0.32;
      ctx.strokeStyle = T.deep;
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.restore();
    }
    for (const p of this.parts) {
      ctx.globalAlpha = Math.max(0, p.life) * 0.95;
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * Math.max(0.2, p.life), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  _drawShell(ctx, T, R) {
    this._ensureArt();
    const sc = this.appear < 1 ? 0.55 + 0.45 * easeOutBack(this.appear) : 1;
    const scale = this.phase === 'reform' ? 0.55 + 0.45 * easeOutBack(this.appear) : sc;
    ctx.save();
    ctx.scale(scale, scale);

    /* 유리 껍질 — 정적 텍스처 1장 (두꺼운 테두리·굴절·환경 반사·스페큘러 스트라이프) */
    if (this.shellLayer) {
      const S = this.shellLayer.w;
      if (this.phase === 'reform' && this.coatActive && this.coat < 0.999) {
        /* v1.3.7 — 재조형 코팅: 가장자리 둘레부터 코팅이 입혀지고 가운데는 아직 속이 보인다 */
        this.coatLayer = this.coatLayer || createLayer();
        const cctx = resizeLayer(this.coatLayer, S, S, this.shellLayer.scale || 1);
        cctx.drawImage(this.shellLayer.canvas, 0, 0, S, S);
        const C = S / 2;
        const inner = C * clamp(1 - this.coat, 0, 1);
        const hx = C + this._spriteOffset().x, hy = C + this._spriteOffset().y;
        cctx.globalCompositeOperation = 'destination-out';
        const hole = cctx.createRadialGradient(hx, hy, 0, hx, hy, Math.max(0.5, inner));
        hole.addColorStop(0, 'rgba(0,0,0,1)');
        hole.addColorStop(0.82, 'rgba(0,0,0,1)');
        hole.addColorStop(1, 'rgba(0,0,0,0)');
        cctx.fillStyle = hole;
        cctx.beginPath();
        cctx.arc(hx, hy, Math.max(0.5, inner), 0, TAU);
        cctx.fill();
        cctx.globalCompositeOperation = 'source-over';
        ctx.drawImage(this.coatLayer.canvas, -S / 2, -S / 2, S, S);
        // 덮여 오는 코팅의 앞선 — 가장자리에 밝은 테
        if (inner > 1 && inner < C * 0.98) {
          ctx.save();
          /* v1.6.3 — 코팅 앞선이 껍질 밖(배경)에 둥근 흰 원으로 떠 보이지 않게 실루엣 안으로 가린다 */
          this._shellSilhouette(ctx, T, R);
          ctx.strokeStyle = 'rgba(255,255,255,0.55)';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(this._spriteOffset().x, this._spriteOffset().y, inner, 0, TAU);
          ctx.stroke();
          ctx.restore();
        }
      } else {
        ctx.drawImage(this.shellLayer.canvas, -S / 2, -S / 2, S, S);
      }
    } else {
      ctx.fillStyle = T.shell[1];
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, TAU);
      ctx.fill();
    }

    // v1.6.0 — 실루엣 디자인은 글리터·균열·자국도 그 안쪽에만
    // v1.6.1 — 원화 껍질은 실루엣 경로가 없을 수 있어 원형으로 대신 클립한다
    const sf = WAX_SHAPES[T.deco];
    const er = this._spriteEdge || 0;
    const clipFn = sf
      ? (cc) => sf.path(cc, 0, 0, this._spriteShell && er ? Math.min(R * 0.98, er) : R * 0.98)
      : (this._spriteShell
        ? (cc) => { const m = this._spriteMid || { x: 0, y: 0 }; cc.beginPath(); cc.arc(m.x, m.y, er || R * 0.90, 0, TAU); }
        : null);
    if (clipFn) { ctx.save(); clipFn(ctx); ctx.clip(); }

    // 안쪽 글리터 — 표면 아래에서 트윙클 (원화 껍질은 이미 질감이 있어 생략)
    if (!this._spriteShell) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.94, 0, TAU);
    ctx.clip();
    for (const gl of this.glitter) {
      const x = Math.cos(gl.a) * gl.r * R;
      const y = Math.sin(gl.a) * gl.r * R;
      const tw = 0.55 + 0.45 * Math.sin(this.t * 2.2 + gl.tw);
      ctx.globalAlpha = 0.45 + tw * 0.5;
      ctx.fillStyle = gl.c;
      ctx.beginPath();
      ctx.arc(x, y, gl.size * (0.8 + tw * 0.45), 0, TAU);
      ctx.fill();
      if (gl.size > 2.6) {
        // 반짝이는 십자 플레어
        ctx.globalAlpha = 0.5 * tw;
        ctx.strokeStyle = gl.c;
        ctx.lineWidth = 0.9;
        const s2 = gl.size * 2.4;
        ctx.beginPath();
        ctx.moveTo(x - s2, y); ctx.lineTo(x + s2, y);
        ctx.moveTo(x, y - s2); ctx.lineTo(x, y + s2);
        ctx.stroke();
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    }

    // 균열
    this._drawCracks(ctx, T, R);

    // 충돌 지점의 하얀 자국
    for (const im of this.impacts) {
      const a = clamp((this.t - im.born) / 0.18, 0, 1);
      ctx.globalAlpha = 0.85 * a;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(im.x, im.y, im.r * (0.7 + 0.5 * a), 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 0.55 * a;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(im.x, im.y, im.r * 3.0, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 0.28 * a;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(im.x, im.y, im.r * 4.6, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // 파열 직전 지글거림
    if (this.damage > 0.72) {
      const pulse = 0.5 + 0.5 * Math.sin(this.t * 16);
      ctx.strokeStyle = `rgba(255,255,255,${0.18 + pulse * 0.2})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.985, 0, TAU);
      ctx.stroke();
    }

    if (clipFn) ctx.restore();
    ctx.restore();
  }

  /* ── 유리 껍질 정적 레이어 ─────────────────────────── */
  _ensureArt() {
    const R = this.R;
    if (R < 4 || !this.w) return;
    const sid = WAX_FILE[this.themeInfo.deco] || this.themeInfo.deco || this.themeInfo.id;
    const sprTag = (spriteMode() && SPRITE_IDS.wax.includes(sid) && spriteOK('wax', sid)) ? `spr:${sid}` : 'proc';
    const key = `${ART.variant}|${this.theme}|${Math.round(R)}|tex:${this.texture ? this.textureVersion : 'none'}|${sprTag}`;
    if (key === this._artKey && this.shellLayer) return;
    this._artKey = key;
    const t0 = (typeof performance !== 'undefined' ? performance.now() : 0);
    const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
    const ss = clamp(dpr, 2, 3) * 1.15;
    const S = R * 2.12;
    this.shellLayer = this.shellLayer || createLayer();
    const sctx = resizeLayer(this.shellLayer, S, S, ss);
    this._paintShell(sctx, S, this.themeInfo, ART.variant, ss);
    if (t0) {
      this.lastBuildMs = performance.now() - t0;
      this.builds += 1;
    }
    this.justBuilt = true;   // 빌드가 든 프레임은 drawMs 평균에서 뺀다
  }

  _paintShell(ctx, S, T, V, ss) {
    const R = this.R;
    const c = S / 2;
    const P = WAX_STYLE[V] || WAX_STYLE.B;

    /* v1.6.1 — 원화 경로: 디자인별 3D 원화를 껍질 대신 그대로 얹는다.
       누름·균열·파편은 호출부가 이 위에 동적으로 얹는다. */
    const sid = WAX_FILE[T.deco] || T.deco || T.id;
    const spr = (spriteMode() && SPRITE_IDS.wax.includes(sid) && spriteOK('wax', sid))
      ? sprite('wax', sid) : null;
    this._spriteShell = !!spr;
    this._spriteId = spr ? sid : null;
    if (spr) {
      const off = this._spriteOffsetFor(sid, S);
      drawSprite(ctx, spr, c - S * 0.5 + off.x, c - S * 0.5 + off.y, S, S);
      // 그림의 실제 영역 — 균열·파편이 그림 밖으로 나가지 않게 하는 반지름
      const bb = spriteBounds('wax', sid);
      if (bb) {
        const x0 = (bb.x - 0.5) * S + off.x, x1 = (bb.x + bb.w - 0.5) * S + off.x;
        const y0 = (bb.y - 0.5) * S + off.y, y1 = (bb.y + bb.h - 0.5) * S + off.y;
        this._spriteMid = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
        this._spriteEdge = Math.max(R * 0.62,
          Math.min(this._spriteMid.x - x0, x1 - this._spriteMid.x,
            this._spriteMid.y - y0, y1 - this._spriteMid.y) * 0.96);
      } else {
        this._spriteMid = { x: off.x, y: off.y };
        this._spriteEdge = R * 0.88;
      }
      return;
    }

    /* v1.6.0 — 디자인별 실제 실루엣 (도넛·탕후루·버터·초코바·발바닥 등) */
    const shape = WAX_SHAPES[T.deco];
    if (shape) {
      ctx.save();
      shape.path(ctx, c, c, R);
      ctx.clip();
      shape.draw(ctx, c, c, R, T, V);
      ellipseGrad(ctx, c - R * 0.26, c - R * 0.36, R * 0.92, R * 0.82, [
        [0, 'rgba(255,255,255,0.18)'],
        [0.5, 'rgba(255,255,255,0.05)'],
        [1, 'rgba(255,255,255,0)'],
      ]);
      ctx.restore();
      if (!shape.noOutline) {
        shape.path(ctx, c, c, R);
        ctx.strokeStyle = 'rgba(255,255,255,0.80)';
        ctx.lineWidth = Math.max(1.1, R * 0.02);
        ctx.stroke();
      }
      const inner = ctx.createLinearGradient(0, c - R, 0, c + R);
      inner.addColorStop(0, rgba(T.shell[0], 0.10));
      inner.addColorStop(1, rgba(T.deep, 0.14));
      shape.path(ctx, c, c, R);
      ctx.fillStyle = inner;
      ctx.fill();
      return;
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(c, c, R * 1.02, 0, TAU);
    ctx.clip();

    /* ① 왁스 몸체 — 위에서 내려오는 빛 */
    const g = ctx.createLinearGradient(0, c - R, 0, c + R);
    g.addColorStop(0, mix(T.shell[0], '#ffffff', P.topLight));
    g.addColorStop(0.38, T.shell[1]);
    g.addColorStop(0.84, T.shell[2]);
    g.addColorStop(1, mix(T.shell[2], T.deep, 0.6));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(c, c, R, 0, TAU);
    ctx.fill();

    /* ①-b v1.5.0 커스텀 사진 무늬 — 껍질 안쪽에 색으로 물든 사진을 얹는다 */
    if (this.texture) {
      ctx.save();
      ctx.globalAlpha = 0.62;
      ctx.beginPath();
      ctx.arc(c, c, R, 0, TAU);
      ctx.clip();
      ctx.drawImage(this.texture, c - R, c - R, R * 2, R * 2);
      ctx.restore();
    }

    /* ①-c v1.5.0 2단계 — 디자인별 껍질 디테일 (도넛 글레이즈·탕후루 사탕광·발바닥·계란 무늬 등) */
    if (T.deco) this._paintShellDeco(ctx, c, R, T);

    /* ② 구형 폼 — 오른쪽 아래가 가라앉아 공처럼 */
    ellipseGrad(ctx, c + R * 0.34, c + R * 0.40, R * 1.30, R * 1.24, [
      [0, rgba(T.deep, 0.22 * P.form)],
      [0.45, rgba(T.deep, 0.10 * P.form)],
      [1, rgba(T.deep, 0)],
    ]);

    /* ③ 좌상단 키 라이트 */
    ellipseGrad(ctx, c - R * 0.28, c - R * 0.38, R * 1.00, R * 0.94, [
      [0, 'rgba(255,255,255,0.26)'],
      [0.45, 'rgba(255,255,255,0.08)'],
      [1, 'rgba(255,255,255,0)'],
    ]);

    /* ④ 두꺼운 유리 테두리 — 안쪽에서 바깥으로 짙어지는 두께 + 안쪽 밝은 모서리 */
    if (P.glass > 0) {
      const rim = ctx.createRadialGradient(c, c, R * 0.78, c, c, R);
      rim.addColorStop(0, rgba(T.deep, 0));
      rim.addColorStop(0.52, rgba(T.deep, 0.05 * P.glass));
      rim.addColorStop(0.84, rgba(T.deep, 0.19 * P.glass));
      rim.addColorStop(1, rgba(T.deep, 0.46 * P.glass));
      ctx.fillStyle = rim;
      ctx.beginPath();
      ctx.arc(c, c, R, 0, TAU);
      ctx.fill();

      // 유리 벽 안쪽 모서리 — 위쪽만 밝고 아래로 갈수록 잦아드는 림라이트
      const innerRim = ctx.createLinearGradient(0, c - R, 0, c + R);
      innerRim.addColorStop(0, `rgba(255,255,255,${0.46 * P.glass})`);
      innerRim.addColorStop(0.45, `rgba(255,255,255,${0.18 * P.glass})`);
      innerRim.addColorStop(0.78, 'rgba(255,255,255,0)');
      innerRim.addColorStop(1, `rgba(255,255,255,${0.12 * P.glass})`);
      ctx.strokeStyle = innerRim;
      ctx.lineWidth = Math.max(0.8, R * 0.020);
      ctx.beginPath();
      ctx.arc(c, c, R * 0.918, 0, TAU);
      ctx.stroke();

      // 바닥 안쪽에 맺힌 굴절 하이라이트 (유리 두께를 통과한 빛)
      ellipseGrad(ctx, c - R * 0.02, c + R * 0.80, R * 0.74, R * 0.19, [
        [0, `rgba(255,255,255,${0.30 * P.glass})`],
        [0.55, `rgba(255,255,255,${0.11 * P.glass})`],
        [1, 'rgba(255,255,255,0)'],
      ]);
      // 상단 안쪽 반사 — 테두리 안쪽으로 돌아 들어오는 빛
      ellipseGrad(ctx, c - R * 0.10, c - R * 0.86, R * 0.62, R * 0.14, [
        [0, `rgba(255,255,255,${0.22 * P.glass})`],
        [1, 'rgba(255,255,255,0)'],
      ]);
    }

    /* ⑤ 환경 반사 띠 — 위는 차가운 흰빛, 아래는 따뜻한 살구빛 */
    if (P.band) {
      let band = ctx.createLinearGradient(0, c - R * 0.92, 0, c - R * 0.10);
      band.addColorStop(0, 'rgba(226,240,255,0)');
      band.addColorStop(0.30, `rgba(230,242,255,${0.34 * P.env})`);
      band.addColorStop(0.52, `rgba(255,255,255,${0.26 * P.env})`);
      band.addColorStop(0.82, 'rgba(255,255,255,0)');
      band.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = band;
      ctx.fillRect(0, c - R * 0.92, S, R * 0.84);

      band = ctx.createLinearGradient(0, c + R * 0.22, 0, c + R * 0.98);
      band.addColorStop(0, 'rgba(255,206,172,0)');
      band.addColorStop(0.40, `rgba(255,200,164,${0.30 * P.env})`);
      band.addColorStop(0.66, `rgba(255,232,208,${0.20 * P.env})`);
      band.addColorStop(1, 'rgba(255,206,172,0)');
      ctx.fillStyle = band;
      ctx.fillRect(0, c + R * 0.22, S, R * 0.78);
    }

    /* ⑥ 바닥 반사광 — 아래에서 올라오는 빛 */
    ellipseGrad(ctx, c, c + R * 1.02, R * 0.92, R * 0.34, [
      [0, `rgba(255,246,232,${0.34 * P.bounce})`],
      [0.40, `rgba(255,240,224,${0.20 * P.bounce})`],
      [0.75, `rgba(255,240,224,${0.06 * P.bounce})`],
      [1, 'rgba(255,240,224,0)'],
    ]);

    /* ⑦ 큰 부드러운 광택 */
    const gloss = ctx.createRadialGradient(c - R * 0.30, c - R * 0.34, R * 0.02, c - R * 0.28, c - R * 0.30, R * 0.62);
    gloss.addColorStop(0, `rgba(255,255,255,${0.20 * P.gloss})`);
    gloss.addColorStop(0.45, `rgba(255,255,255,${0.07 * P.gloss})`);
    gloss.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gloss;
    ctx.beginPath();
    ctx.arc(c, c, R, 0, TAU);
    ctx.fill();

    /* ⑧ 좁은 스페큘러 — 작고 선명한 반사점 */
    ctx.save();
    ctx.translate(c - R * 0.34, c - R * 0.40);
    ctx.rotate(-0.62);
    ellipseGrad(ctx, 0, 0, R * 0.17, R * 0.082, [
      [0, 'rgba(255,255,255,0.95)'],
      [0.62, 'rgba(255,255,255,0.62)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    ctx.restore();

    /* ⑨ 표면 스페큘러 스트라이프 — 유리면을 가로지르는 가늘고 긴 반사 */
    if (P.stripe > 0) {
      ctx.save();
      ctx.translate(c - R * 0.28, c - R * 0.34);
      ctx.rotate(-0.62);
      const long = (x, y, rx, ry, a) => ellipseGrad(ctx, x, y, rx, ry, [
        [0, 'rgba(255,255,255,0)'],
        [0.10, `rgba(255,255,255,${a * 0.42})`],
        [0.34, `rgba(255,255,255,${a})`],
        [0.70, `rgba(255,255,255,${a * 0.52})`],
        [0.90, `rgba(255,255,255,${a * 0.12})`],
        [1, 'rgba(255,255,255,0)'],
      ]);
      long(0, 0, R * 0.30 * P.stripe, R * 0.024 * P.stripe, 0.40);
      long(R * 0.06, R * 0.15, R * 0.20 * P.stripe, R * 0.014 * P.stripe, 0.24);
      // 오른쪽 아래 반사 (바닥에서 올라온 빛이 유리에 맺힌 것)
      long(R * 0.98, R * 0.98, R * 0.16 * P.stripe, R * 0.020 * P.stripe, 0.14);
      ctx.restore();
    }

    /* ⑩ 가장자리 접지 음영 */
    const edge = ctx.createLinearGradient(0, c + R * 0.55, 0, c + R);
    edge.addColorStop(0, rgba(T.deep, 0));
    edge.addColorStop(1, rgba(T.deep, 0.16));
    ctx.fillStyle = edge;
    ctx.fillRect(0, c + R * 0.55, S, R * 0.47);

    /* ⑪ 미세 파우더 그레인 */
    if (P.grain > 0) {
      const tile = grainTile({ size: 160, cell: clamp(Math.round(ss * 1.3), 2, 8), seed: 51 + this.theme * 5 });
      grainOver(ctx, tile, P.grain, 'overlay');
    }

    ctx.restore();

    /* ⑫ 테두리 마감선 · 상단 얇은 하이라이트 아크 */
    ctx.strokeStyle = rgba(T.deep, 0.20);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(c, c, R - 0.8, 0, TAU);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(c, c, R - 2.4, Math.PI * 1.08, Math.PI * 1.72);
    ctx.stroke();
  }

  /* v1.8.3 — 다 자란 균열은 오프스크린 레이어에 한 번만 그리고, 매 프레임은 blit만 한다.
     전에는 균열 하나마다 선분을 여러 번 stroke해서, 연타로 균열이 50개쯤 쌓이면
     프레임마다 수백 번의 stroke가 레스터화 비용으로 쌓여 프레임이 떨어졌다.
     자라나는 중(0.26초)인 균열만 그 프레임에 직접 그린다. 모양은 그대로다. */
  _drawCracks(ctx, T, R) {
    const deep = clamp((this.damage - 0.45) / 0.55, 0, 1);
    const done = this._crackDone || (this._crackDone = []);
    done.length = 0;
    const growing = this._crackGrow || (this._crackGrow = []);
    growing.length = 0;
    for (const c of this.cracks) {
      const prog = clamp((this.t - c.born) / 0.26, 0, 1);
      if (prog <= 0) continue;
      if (prog >= 1) done.push(c); else growing.push(c);
    }

    const S = Math.ceil(R * 2.4);
    const bucket = Math.round(deep * 10);
    /* 레이어는 지금 그리는 캔버스와 1:1 해상도로 굽는다(줄어들며 흐려지지 않게) */
    let eff = 1;
    if (ctx.getTransform) {
      const m = ctx.getTransform();
      eff = Math.max(1, Math.hypot(m.a, m.b));
    }
    const ss = Math.max(1, Math.round(eff * 2) / 2);
    const key = `${done.length}|${bucket}|${Math.round(R)}|${ss}|${this._crackEpoch}`;
    if (!this._crackLayer) this._crackLayer = createLayer();
    if (key !== this._crackLayerKey) {
      this._crackLayerKey = key;
      this.crackLayerBuilds = (this.crackLayerBuilds || 0) + 1;
      const lctx = resizeLayer(this._crackLayer, S, S, ss);
      lctx.save();
      lctx.translate(S / 2, S / 2);
      this._paintCrackSet(lctx, done, T, deep, 1);
      lctx.restore();
    }
    if (done.length) {
      ctx.drawImage(this._crackLayer.canvas, -S / 2, -S / 2, S, S);
    }
    if (growing.length) this._paintCrackSet(ctx, growing, T, deep, null);
  }

  /* 균열 한 무리를 세 패스(속 살 → 그림자 흠 → 빛나는 선)로 긋는다. prog=1이면 다 자란 균열 */
  _paintCrackSet(ctx, list, T, deep, fixedProg) {
    if (!list.length) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    /* v1.6.2 — damage 가 깊어지면 틈이 벌어지고 속 크림 색이 비친다 */
    if (deep > 0.01) {
      const cream = (T.fill && (T.fill.c2 || T.fill.c1)) || '#fff1dc';
      for (const c of list) {
        const prog = fixedProg === null ? clamp((this.t - c.born) / 0.26, 0, 1) : fixedProg;
        ctx.strokeStyle = withAlpha(cream, 0.55 * deep);
        ctx.lineWidth = c.w + 1.6 + 2.6 * deep;
        this._traceLine(ctx, c.pts, prog, 0, ctx.lineWidth);
      }
    }
    // 그림자(홈)를 먼저 깔고
    for (const c of list) {
      const prog = fixedProg === null ? clamp((this.t - c.born) / 0.26, 0, 1) : fixedProg;
      ctx.strokeStyle = `rgba(96,52,60,${0.22 + 0.22 * deep})`;
      ctx.lineWidth = (c.w + 1.2) * (1 + 0.55 * deep);
      this._traceCrack(ctx, c.pts, prog, 1.1 + deep * 1.4, 0);
    }
    // 그 위로 끝이 가늘어지는 빛나는 균열
    for (const c of list) {
      const prog = fixedProg === null ? clamp((this.t - c.born) / 0.26, 0, 1) : fixedProg;
      this._traceCrack(ctx, c.pts, prog, 0, c.w);
    }
    ctx.restore();
  }

  /* v1.6.2 — 진행률에 맞춰 균열 경로를 한 색·굵기로 긋는다 (틈 속 크림 표현용) */
  _traceLine(ctx, pts, prog, dy, width) {
    const total = pts.length - 1;
    if (total <= 0) return;
    const head = prog * total;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y + dy);
    for (let i = 1; i <= total; i++) {
      if (i <= head) ctx.lineTo(pts[i].x, pts[i].y + dy);
      else {
        const t = head - (i - 1);
        if (t > 0) {
          ctx.lineTo(pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t,
            pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t + dy);
        }
        break;
      }
    }
    ctx.stroke();
  }

  _traceCrack(ctx, pts, prog, dy, baseW) {
    const n = pts.length;
    const total = n - 1;
    const head = prog * total;
    if (total <= 0) return;

    if (baseW <= 0) {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y + dy);
      for (let i = 1; i <= total; i++) {
        if (i <= head) {
          ctx.lineTo(pts[i].x, pts[i].y + dy);
        } else {
          const t = head - (i - 1);
          if (t > 0) {
            ctx.lineTo(pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t,
              pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t + dy);
          }
          break;
        }
      }
      ctx.stroke();
      return;
    }

    for (let i = 1; i <= total; i++) {
      if (i - 1 >= head) break;
      const t = Math.min(1, head - (i - 1));
      const a = pts[i - 1], b = pts[i];
      const x2 = a.x + (b.x - a.x) * t;
      const y2 = a.y + (b.y - a.y) * t;
      const f = (i - 0.5) / total;
      ctx.strokeStyle = `rgba(255,255,255,${Math.max(0.45, 0.95 - 0.4 * f)})`;
      ctx.lineWidth = Math.max(0.35, baseW * (1 - 0.62 * f));
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + dy);
      ctx.lineTo(x2, y2 + dy);
      ctx.stroke();
    }
  }

  /* v1.3.7 — 껍질 속 내용물: 디자인별 크림·잼·그린티가 파열과 함께 드러난다 */
  /* ── 디자인별 껍질 디테일 (v1.5.0 2단계) ─────────────────
     껍질 정적 레이어 안에 한 번만 그린다. 좌표는 구 중심(c,c)·반지름 R. */
  _paintShellDeco(ctx, c, R, T) {
    const rnd = mulberry(5100 + this.theme * 37);
    const kind = T.deco;

    if (kind === 'butter') {
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const y = c - R * 0.34 + i * R * 0.34;
        ctx.globalAlpha = 0.36;
        ctx.strokeStyle = '#fffdf3';
        ctx.lineWidth = R * (0.10 + i * 0.012);
        ctx.beginPath();
        ctx.moveTo(c - R * 0.82, y + R * 0.10);
        ctx.bezierCurveTo(c - R * 0.24, y - R * 0.14, c + R * 0.24, y + R * 0.16, c + R * 0.82, y - R * 0.06);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.30;
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 14; i++) {
        const a = rnd() * TAU, d = Math.sqrt(rnd()) * R * 0.86;
        ctx.beginPath();
        ctx.arc(c + Math.cos(a) * d, c + Math.sin(a) * d, R * (0.008 + rnd() * 0.010), 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    if (kind === 'mango') {
      ctx.save();
      // 익은 망고 살의 결 — 부채꼴 조각
      ctx.globalAlpha = 0.26;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.4, R * 0.02);
      for (let i = 0; i < 7; i++) {
        const a = -1.9 + i * 0.42;
        ctx.beginPath();
        ctx.moveTo(c + Math.cos(a) * R * 0.20, c + Math.sin(a) * R * 0.20);
        ctx.lineTo(c + Math.cos(a) * R * 0.86, c + Math.sin(a) * R * 0.86);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = '#ffb44a';
      for (let i = 0; i < 10; i++) {
        const a = rnd() * TAU, d = Math.sqrt(rnd()) * R * 0.7;
        ctx.beginPath();
        ctx.ellipse(c + Math.cos(a) * d, c + Math.sin(a) * d, R * 0.018, R * 0.010, a, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    if (kind === 'chocopie') {
      ctx.save();
      // 위쪽 절반을 덮은 초콜릿 코팅 — 아래로 물결지는 경계
      ctx.beginPath();
      ctx.moveTo(c - R * 1.02, c - R * 0.10);
      ctx.lineTo(c - R * 1.02, c - R * 1.02);
      ctx.lineTo(c + R * 1.02, c - R * 1.02);
      ctx.lineTo(c + R * 1.02, c - R * 0.10);
      for (let i = 6; i >= 0; i--) {
        const x = c - R * 1.02 + (i / 6) * R * 2.04;
        ctx.quadraticCurveTo(x + R * 0.17, c + R * 0.04 + Math.sin(i * 1.7) * R * 0.06,
          x, c - R * 0.06 + Math.sin(i * 1.1) * R * 0.05);
      }
      ctx.closePath();
      const g = ctx.createLinearGradient(0, c - R, 0, c + R * 0.1);
      g.addColorStop(0, '#8a5a3c');
      g.addColorStop(1, '#5c3623');
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = g;
      ctx.fill();
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(c - R * 0.30, c - R * 0.52, R * 0.30, R * 0.12, -0.4, 0, TAU);
      ctx.fill();
      // 마시멜로가 한 줄 보이는 이음매
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#fff6f2';
      ctx.beginPath();
      ctx.ellipse(c, c - R * 0.02, R * 0.42, R * 0.055, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (kind === 'donut') {
      ctx.save();
      // 분홍 글레이즈가 위에서 덮이고 아래로 톡톡 떨어짐
      ctx.beginPath();
      ctx.moveTo(c - R * 1.02, c - R * 0.18);
      ctx.lineTo(c - R * 1.02, c - R * 1.02);
      ctx.lineTo(c + R * 1.02, c - R * 1.02);
      ctx.lineTo(c + R * 1.02, c - R * 0.18);
      for (let i = 8; i >= 0; i--) {
        const x = c - R * 1.02 + (i / 8) * R * 2.04;
        const drip = R * 0.10 * (0.4 + 0.6 * Math.abs(Math.sin(i * 2.1)));
        ctx.quadraticCurveTo(x + R * 0.12, c - R * 0.10 + drip, x, c - R * 0.22 + drip * 0.4);
      }
      ctx.closePath();
      const g = ctx.createLinearGradient(0, c - R, 0, c + R * 0.2);
      g.addColorStop(0, '#ffd7e6');
      g.addColorStop(1, '#f49bb8');
      ctx.globalAlpha = 0.80;
      ctx.fillStyle = g;
      ctx.fill();
      // 글레이즈 위 스프링클
      const cols = ['#ffffff', '#ffd979', '#a8e0a0', '#a9cdf7', '#cbb0f2'];
      ctx.globalAlpha = 0.85;
      ctx.lineCap = 'round';
      for (let i = 0; i < 18; i++) {
        const x = c + (rnd() - 0.5) * R * 1.5;
        const y = c - R * 0.72 + rnd() * R * 0.55;
        if (Math.hypot(x - c, y - c) > R * 0.94) continue;
        const a = rnd() * TAU;
        ctx.strokeStyle = cols[i % cols.length];
        ctx.lineWidth = Math.max(1.4, R * 0.022);
        ctx.beginPath();
        ctx.moveTo(x - Math.cos(a) * R * 0.032, y - Math.sin(a) * R * 0.032);
        ctx.lineTo(x + Math.cos(a) * R * 0.032, y + Math.sin(a) * R * 0.032);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    if (kind === 'watermelon') {
      ctx.save();
      // 아래쪽 초록 껍질 띠 + 진한 줄무늬
      ctx.beginPath();
      ctx.arc(c, c, R, Math.PI * 0.16, Math.PI * 0.84);
      ctx.closePath();
      ctx.globalAlpha = 0.55;
      const g = ctx.createLinearGradient(0, c + R * 0.2, 0, c + R);
      g.addColorStop(0, 'rgba(170,222,138,0)');
      g.addColorStop(1, 'rgba(96,164,76,0.85)');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.globalAlpha = 0.32;
      ctx.strokeStyle = '#3f702c';
      ctx.lineWidth = Math.max(2, R * 0.035);
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.arc(c, c, R * (0.97 - Math.abs(i) * 0.02), Math.PI * (0.5 + i * 0.10), Math.PI * (0.5 + i * 0.10) + 0.16);
        ctx.stroke();
      }
      // 씨앗
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = '#442c34';
      for (let i = 0; i < 6; i++) {
        const a = Math.PI * (0.28 + rnd() * 0.44);
        const d = R * (0.30 + rnd() * 0.34);
        ctx.save();
        ctx.translate(c + Math.cos(a) * d, c + Math.sin(a) * d);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.ellipse(0, 0, R * 0.045, R * 0.026, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    if (kind === 'cake') {
      ctx.save();
      // 생크림이 위에서 흘러내린 자국 + 딸기 슬라이스
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(c, c - R * 0.60, R * 0.62, R * 0.26, 0, 0, TAU);
      ctx.fill();
      for (let i = 0; i < 5; i++) {
        const x = c + (i - 2) * R * 0.30;
        const len = R * (0.20 + 0.14 * Math.abs(Math.sin(i * 1.9)));
        ctx.beginPath();
        ctx.ellipse(x, c - R * 0.46 + len * 0.5, R * 0.085, len * 0.5, 0, 0, TAU);
        ctx.fill();
      }
      for (let i = 0; i < 3; i++) {
        const a = rnd() * TAU;
        const x = c + Math.cos(a) * R * 0.42;
        const y = c + Math.sin(a) * R * 0.30 + R * 0.16;
        ctx.globalAlpha = 0.75;
        ctx.fillStyle = '#f2557a';
        ctx.beginPath();
        ctx.arc(x, y, R * 0.11, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = '#ffe9c9';
        for (let k = 0; k < 4; k++) {
          const aa = k * 1.6 + i;
          ctx.beginPath();
          ctx.ellipse(x + Math.cos(aa) * R * 0.05, y + Math.sin(aa) * R * 0.05, R * 0.010, R * 0.006, aa, 0, TAU);
          ctx.fill();
        }
      }
      ctx.restore();
      return;
    }

    if (kind === 'paw') {
      ctx.save();
      const px = c, py = c + R * 0.08;
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#f0a5ac';
      ctx.beginPath();
      ctx.ellipse(px, py + R * 0.20, R * 0.26, R * 0.21, 0, 0, TAU);
      ctx.fill();
      const toes = [[-0.40, -0.06, 0.105], [-0.14, -0.24, 0.100], [0.14, -0.24, 0.100], [0.40, -0.06, 0.105]];
      for (const [ox, oy, k] of toes) {
        ctx.beginPath();
        ctx.ellipse(px + ox * R, py + oy * R, R * k, R * k * 0.92, 0, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 0.30;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(px - R * 0.06, py + R * 0.14, R * 0.10, R * 0.05, -0.3, 0, TAU);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (kind === 'dubai') {
      ctx.save();
      // 피스타치오 크림 줄무늬
      ctx.globalAlpha = 0.55;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#c9e08a';
      for (let i = 0; i < 3; i++) {
        ctx.lineWidth = R * (0.06 + i * 0.02);
        ctx.beginPath();
        ctx.moveTo(c - R * 0.9, c - R * 0.30 + i * R * 0.34);
        ctx.bezierCurveTo(c - R * 0.3, c - R * 0.46 + i * R * 0.34, c + R * 0.3, c - R * 0.16 + i * R * 0.34, c + R * 0.9, c - R * 0.30 + i * R * 0.34);
        ctx.stroke();
      }
      // 카다이프 실 — 가는 금빛 실
      ctx.globalAlpha = 0.34;
      ctx.strokeStyle = '#e8c27a';
      ctx.lineWidth = Math.max(0.9, R * 0.012);
      for (let i = 0; i < 22; i++) {
        const x = c + (rnd() - 0.5) * R * 1.5;
        const y = c + (rnd() - 0.5) * R * 1.3;
        if (Math.hypot(x - c, y - c) > R * 0.9) continue;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + R * 0.06, y - R * 0.05, x + R * 0.13, y + R * 0.02);
        ctx.stroke();
      }
      // 코코아 가루
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = '#4a2f1e';
      for (let i = 0; i < 26; i++) {
        const a = rnd() * TAU, d = Math.sqrt(rnd()) * R * 0.9;
        ctx.beginPath();
        ctx.arc(c + Math.cos(a) * d, c + Math.sin(a) * d, R * (0.006 + rnd() * 0.010), 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    if (kind === 'egg') {
      ctx.save();
      // 달걀 껍질 — 고운 반점(진한 편)과 은은한 노른자빛 그늘
      ctx.fillStyle = '#b98a4a';
      for (let i = 0; i < 46; i++) {
        const a = rnd() * TAU, d = Math.sqrt(rnd()) * R * 0.94;
        ctx.globalAlpha = 0.28 + rnd() * 0.26;
        ctx.beginPath();
        ctx.ellipse(c + Math.cos(a) * d, c + Math.sin(a) * d, R * (0.008 + rnd() * 0.013),
          R * (0.006 + rnd() * 0.010), a, 0, TAU);
        ctx.fill();
      }
      const yg = ctx.createRadialGradient(c + R * 0.02, c - R * 0.02, R * 0.05, c + R * 0.10, c + R * 0.12, R * 0.46);
      yg.addColorStop(0, 'rgba(255,230,150,0.92)');
      yg.addColorStop(0.62, 'rgba(255,201,74,0.72)');
      yg.addColorStop(0.88, 'rgba(242,169,46,0.34)');
      yg.addColorStop(1, 'rgba(242,169,46,0)');
      ctx.globalAlpha = 1;
      ctx.fillStyle = yg;
      ctx.beginPath();
      ctx.arc(c + R * 0.10, c + R * 0.12, R * 0.52, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = '#fff6d2';
      ctx.beginPath();
      ctx.arc(c + R * 0.10, c + R * 0.12, R * 0.34, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 0.24;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1, R * 0.014);
      ctx.beginPath();
      ctx.moveTo(c - R * 0.52, c - R * 0.30);
      ctx.quadraticCurveTo(c - R * 0.18, c - R * 0.44, c - R * 0.02, c - R * 0.20);
      ctx.quadraticCurveTo(c + R * 0.12, c - R * 0.02, c + R * 0.34, c - R * 0.22);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (kind === 'tanghulu') {
      ctx.save();
      // 꼬치에 꿴 딸기 세 알 — 사탕 코팅 너머로 비치는 속
      for (const ox of [-0.52, 0.02, 0.54]) {
        const x = c + ox * R;
        const y = c + R * (0.06 + Math.abs(ox) * 0.10);
        const r = R * 0.27;
        const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.32, r * 0.08, x, y, r);
        g.addColorStop(0, 'rgba(255,150,160,0.62)');
        g.addColorStop(0.6, 'rgba(232,56,79,0.56)');
        g.addColorStop(1, 'rgba(168,27,48,0.50)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x, y + r * 0.95);
        ctx.quadraticCurveTo(x - r * 1.05, y + r * 0.10, x - r * 0.62, y - r * 0.62);
        ctx.quadraticCurveTo(x, y - r * 0.92, x + r * 0.62, y - r * 0.62);
        ctx.quadraticCurveTo(x + r * 1.05, y + r * 0.10, x, y + r * 0.95);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,238,190,0.75)';
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * TAU + ox;
          ctx.beginPath();
          ctx.ellipse(x + Math.cos(a) * r * 0.46, y + Math.sin(a) * r * 0.44 + r * 0.10,
            r * 0.045, r * 0.028, a, 0, TAU);
          ctx.fill();
        }
        ctx.fillStyle = 'rgba(109,180,81,0.55)';
        for (let k = 0; k < 3; k++) {
          const a = -Math.PI / 2 + (k - 1) * 0.62;
          ctx.beginPath();
          ctx.ellipse(x + Math.cos(a) * r * 0.26, y - r * 0.72 + Math.sin(a) * r * 0.10,
            r * 0.20, r * 0.085, a, 0, TAU);
          ctx.fill();
        }
      }
      // 사탕 코팅의 두꺼운 광택 + 설탕 결정 균열
      ctx.globalAlpha = 0.44;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = R * 0.075;
      ctx.beginPath();
      ctx.arc(c, c, R * 0.66, Math.PI * 1.10, Math.PI * 1.42);
      ctx.stroke();
      ctx.lineWidth = R * 0.030;
      ctx.beginPath();
      ctx.arc(c, c, R * 0.78, Math.PI * 1.44, Math.PI * 1.58);
      ctx.stroke();
      ctx.globalAlpha = 0.20;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      for (let i = 0; i < 6; i++) {
        const a = rnd() * TAU;
        const x = c + Math.cos(a) * R * 0.4;
        const y = c + Math.sin(a) * R * 0.4;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + R * (0.10 + rnd() * 0.12), y + R * (rnd() - 0.5) * 0.12);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    if (kind === 'mint') {
      ctx.save();
      ctx.fillStyle = '#4a2f22';
      ctx.globalAlpha = 0.75;
      for (let i = 0; i < 16; i++) {
        const a = rnd() * TAU, d = Math.sqrt(rnd()) * R * 0.86;
        const x = c + Math.cos(a) * d;
        const y = c + Math.sin(a) * d;
        const s = R * (0.018 + rnd() * 0.022);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rnd() * TAU);
        ctx.beginPath();
        ctx.moveTo(-s, -s * 0.7);
        ctx.lineTo(s * 0.9, -s * 0.9);
        ctx.lineTo(s, s * 0.7);
        ctx.lineTo(-s * 0.8, s * 0.9);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    if (kind === 'berry') {
      ctx.save();
      for (let i = 0; i < 9; i++) {
        const a = rnd() * TAU, d = Math.sqrt(rnd()) * R * 0.76;
        const x = c + Math.cos(a) * d;
        const y = c + Math.sin(a) * d;
        const r = R * (0.045 + rnd() * 0.045);
        ctx.globalAlpha = 0.68;
        const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
        g.addColorStop(0, '#9d8fe0');
        g.addColorStop(0.6, '#6f5fbd');
        g.addColorStop(1, '#4a3a8f');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
        // 블루베리의 꼭지 별
        ctx.globalAlpha = 0.6;
        ctx.strokeStyle = '#3a2f66';
        ctx.lineWidth = 1;
        for (let k = 0; k < 5; k++) {
          const aa = (k / 5) * TAU;
          ctx.beginPath();
          ctx.moveTo(x, y - r * 0.55);
          ctx.lineTo(x + Math.cos(aa) * r * 0.35, y - r * 0.55 + Math.sin(aa) * r * 0.22);
          ctx.stroke();
        }
      }
      ctx.restore();
      return;
    }

    if (kind === 'yuzu') {
      ctx.save();
      // 껍질 홈
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = '#e0a93e';
      for (let i = 0; i < 40; i++) {
        const a = rnd() * TAU, d = Math.sqrt(rnd()) * R * 0.92;
        ctx.beginPath();
        ctx.arc(c + Math.cos(a) * d, c + Math.sin(a) * d, R * (0.008 + rnd() * 0.012), 0, TAU);
        ctx.fill();
      }
      // 유자 껍질을 벗긴 흰 속
      ctx.globalAlpha = 0.30;
      ctx.strokeStyle = '#fffdf4';
      ctx.lineWidth = R * 0.06;
      ctx.beginPath();
      ctx.arc(c, c, R * 0.62, Math.PI * 1.12, Math.PI * 1.60);
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (kind === 'milktea') {
      ctx.save();
      // 밀크티가 한 번 휘돌아간 결
      ctx.globalAlpha = 0.30;
      ctx.strokeStyle = '#fffaf2';
      ctx.lineCap = 'round';
      ctx.lineWidth = R * 0.055;
      ctx.beginPath();
      ctx.arc(c, c, R * 0.52, 0.4, Math.PI * 1.5);
      ctx.stroke();
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#4a2f20';
      for (let i = 0; i < 8; i++) {
        const a = Math.PI * (0.15 + rnd() * 0.7);
        const d = R * (0.62 + rnd() * 0.22);
        ctx.beginPath();
        ctx.arc(c + Math.cos(a) * d, c + Math.sin(a) * d, R * (0.030 + rnd() * 0.016), 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      return;
    }
  }

  /* v1.6.3 — 껍질 실루엣 경로 (내용물 클립용). _drawShell 의 clipFn 과 같은 규칙을 쓰되,
     실루엣이 있으면 실루엣을, 원화만 있으면 원화 영역을 쓴다. */
  _shellSilhouette(ctx, T, R) {
    const sf = WAX_SHAPES[T.deco];
    const er = this._spriteEdge || 0;
    if (sf) {
      sf.path(ctx, 0, 0, R * 0.98);
      ctx.clip();
    } else if (this._spriteShell) {
      const m = this._spriteMid || { x: 0, y: 0 };
      ctx.beginPath();
      ctx.arc(m.x, m.y, er || R * 0.90, 0, TAU);
      ctx.clip();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.98, 0, TAU);
      ctx.clip();
    }
    /* v1.6.3 — 원화는 그림마다 투명 여백이 달라, 실루엣만으로는 크림이 그림 밖으로 조금 나온다.
       그림의 실제 영역(알파 bbox)과 한번 더 교집합한다. */
    if (this._spriteShell && this.shellLayer && this.shellLayer.w) {
      const bb = spriteBounds('wax', this._spriteId);
      if (bb) {
        const S = this.shellLayer.w;
        const off = this._spriteOffsetFor(this._spriteId, S);
        ctx.beginPath();
        ctx.rect((bb.x - 0.5) * S + off.x, (bb.y - 0.5) * S + off.y, bb.w * S, bb.h * S);
        ctx.clip();
      }
    }
  }

  _drawInside(ctx, T, R, opts = {}) {
    const clipShell = !!opts.clipToShell;
    const F = T.fill || {
      id: 'cream', name: '크림', c1: '#fffdf6', c2: '#ffe9cf', c3: '#f8c9a4', speck: '#ffc08a',
    };
    /* v1.6.3 — 껍질 실루엣 안으로 클립하는 경우에는 껍질과 같은 배율로 커지므로
       반지름을 따로 줄이지 않는다(이중 축소 방지). */
    const grow = (this.phase === 'reform' && !clipShell) ? clamp(0.55 + this.coat * 0.45, 0.55, 1) : 1;
    const glow = this.phase === 'shatter' ? clamp(this.coreGlow * 1.3, 0.2, 1) : (this.phase === 'reform' ? 0.55 : 0.30);
    const rr = R * 0.80 * grow;
    const pulse = 0.98 + 0.02 * Math.sin(this.t * 2.6 + this.coreSeed);

    ctx.save();
    if (clipShell) {
      /* v1.6.3 — 네모난 버터·도넛 같은 비원형 원화 위에 둥근 크림이 삐져나오지 않게,
         내용물을 껍질 실루엣 안쪽으로만 그린다. 재조형 중에는 껍질과 같은 배율로 커진다. */
      const sc = this.phase === 'reform' ? 0.55 + 0.45 * easeOutBack(this.appear) : 1;
      if (Math.abs(sc - 1) > 0.001) ctx.scale(sc, sc);
      this._ensureArt();
      this._shellSilhouette(ctx, T, R);
    }
    // 내용물 뒤의 은은한 빛 — 껍질 틈으로 새어 나오는 빛
    ctx.shadowColor = rgba(T.spark, 0.85);
    ctx.shadowBlur = 32 * glow;

    // 내용물 덩어리 — 살짝 일그러진 둥근 크림·잼
    const path = () => {
      const n = 30;
      ctx.beginPath();
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * TAU;
        const wob = 1
          + Math.sin(a * 3 + this.coreSeed) * 0.022
          + Math.cos(a * 5 - this.coreSeed * 1.7) * 0.014;
        const x = Math.cos(a) * rr * wob * pulse;
        const y = Math.sin(a) * rr * wob * 0.96 * pulse;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
    };
    path();

    const g = ctx.createRadialGradient(-rr * 0.28, -rr * 0.34, rr * 0.04, 0, 0, rr * 1.14);
    if (F.id === 'jam') {
      g.addColorStop(0, '#fff7fb');
      g.addColorStop(0.16, F.c1);
      g.addColorStop(0.55, F.c2);
      g.addColorStop(0.9, F.c3);
      g.addColorStop(1, mix(F.c3, T.deep, 0.30));
    } else if (F.id === 'greentea') {
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.20, F.c1);
      g.addColorStop(0.60, F.c2);
      g.addColorStop(0.92, F.c3);
      g.addColorStop(1, mix(F.c3, T.deep, 0.24));
    } else if (F.id === 'yolk') {
      g.addColorStop(0, '#fffdf2');
      g.addColorStop(0.30, F.c1);
      g.addColorStop(0.66, F.c2);
      g.addColorStop(0.93, F.c3);
      g.addColorStop(1, mix(F.c3, T.deep, 0.30));
    } else {
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.24, F.c1);
      g.addColorStop(0.64, F.c2);
      g.addColorStop(0.94, F.c3);
      g.addColorStop(1, mix(F.c3, T.deep, 0.20));
    }
    ctx.fillStyle = g;
    ctx.fill();
    ctx.shadowBlur = 0;

    // 내용물 질감 — 잼 씨앗 · 그린티 잎 · 크림 알갱이
    ctx.save();
    path();
    ctx.clip();
    const rnd = mulberry(900 + this.theme * 31);
    const cnt = F.id === 'jam' ? 26 : F.id === 'greentea' ? 30 : 34;
    for (let i = 0; i < cnt; i++) {
      const a = rnd() * TAU;
      const d = Math.sqrt(rnd()) * 0.84 * rr;
      const x = Math.cos(a) * d;
      const y = Math.sin(a) * d * 0.94;
      const sz = rr * (0.016 + rnd() * 0.038);
      ctx.globalAlpha = 0.22 + rnd() * 0.42;
      ctx.fillStyle = F.speck;
      ctx.beginPath();
      if (F.id === 'greentea') {
        ctx.ellipse(x, y, sz * 1.9, sz * 0.85, rnd() * Math.PI, 0, TAU);
      } else if (F.id === 'jam') {
        ctx.ellipse(x, y, sz * 1.25, sz * 0.95, rnd() * Math.PI, 0, TAU);
      } else {
        ctx.arc(x, y, sz, 0, TAU);
      }
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 크림은 휘저은 소용돌이 두 줄
    if (F.id === 'cream') {
      ctx.strokeStyle = withAlpha('#ffffff', 0.34);
      ctx.lineWidth = Math.max(1.2, rr * 0.045);
      for (let k = 0; k < 2; k++) {
        ctx.beginPath();
        const a0 = this.coreSeed + k * 2.1;
        ctx.arc(0, 0, rr * (0.34 + k * 0.26), a0, a0 + 1.5);
        ctx.stroke();
      }
    }

    // 단면 디테일 — 마시멜로·과일 조각·씨앗·카다이프 실·초코칩·타피오카 (v1.5.0 2단계)
    if (F.deco) this._paintInsideDeco(ctx, rr, F, T);

    // 내용물 표면 윤기
    ellipseGrad(ctx, -rr * 0.30, -rr * 0.34, rr * 0.34, rr * 0.22, [
      [0, 'rgba(255,255,255,0.85)'],
      [0.5, 'rgba(255,255,255,0.24)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    // 껍질에 닿는 가장자리 그늘 — 내용물이 껍질 안쪽에 앉아 있다
    const rim = ctx.createRadialGradient(0, 0, rr * 0.66, 0, 0, rr * 1.02);
    rim.addColorStop(0, rgba(T.deep, 0));
    rim.addColorStop(0.7, rgba(T.deep, 0.05));
    rim.addColorStop(1, rgba(T.deep, 0.18));
    ctx.fillStyle = rim;
    path();
    ctx.fill();
    ctx.restore();

    // 떠다니는 작은 반짝이 — 잼·크림 속 기포
    ctx.shadowBlur = 0;
    for (let i = 0; i < 10; i++) {
      const a = this.coreSeed + i * 2.399 + this.t * 0.35;
      const rad = rr * (0.2 + ((i * 37) % 70) / 100);
      const x = Math.cos(a) * rad, y = Math.sin(a) * rad * 0.95;
      const s = (1 + ((i * 13) % 8) / 6) * (0.7 + 0.5 * Math.sin(this.t * 3 + i));
      ctx.fillStyle = i % 3 === 0 ? '#ffffff' : T.spark;
      ctx.globalAlpha = 0.55 * glow;
      ctx.beginPath();
      ctx.arc(x, y, s, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  /* 단면(터진 속) 디테일 — 내용물 클립 안에서 그린다. 반지름 rr 기준. */
  _paintInsideDeco(ctx, rr, F, T) {
    const rnd = mulberry(7700 + this.theme * 61);
    const kind = F.deco;

    if (kind === 'mallow') {
      // 마시멜로 — 하얀 덩어리가 한 번 접힌 자국과 기공
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.6, rr * 0.07);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-rr * 0.55, rr * 0.16);
      ctx.bezierCurveTo(-rr * 0.2, -rr * 0.22, rr * 0.2, rr * 0.30, rr * 0.58, -rr * 0.10);
      ctx.stroke();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = T.deep;
      for (let i = 0; i < 10; i++) {
        const a = rnd() * TAU, d = Math.sqrt(rnd()) * rr * 0.72;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * d, Math.sin(a) * d * 0.9, rr * (0.014 + rnd() * 0.020), 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    if (kind === 'chunk') {
      // 과일 조각 — 붉은 덩어리와 잔 씨
      for (let i = 0; i < 7; i++) {
        const a = rnd() * TAU, d = Math.sqrt(rnd()) * rr * 0.66;
        const x = Math.cos(a) * d, y = Math.sin(a) * d * 0.9;
        const r = rr * (0.06 + rnd() * 0.07);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rnd() * TAU);
        const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
        g.addColorStop(0, '#ffd9e1');
        g.addColorStop(0.55, '#f8778f');
        g.addColorStop(1, '#c93a58');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.25, r * 0.9, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,246,220,0.75)';
        for (let k = 0; k < 3; k++) {
          ctx.beginPath();
          ctx.ellipse((rnd() - 0.5) * r, (rnd() - 0.5) * r * 0.7, r * 0.10, r * 0.06, rnd() * TAU, 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }
      return;
    }

    if (kind === 'seed') {
      ctx.save();
      ctx.fillStyle = '#3f2a34';
      ctx.globalAlpha = 0.72;
      for (let i = 0; i < 9; i++) {
        const a = rnd() * TAU, d = Math.sqrt(rnd()) * rr * 0.74;
        const x = Math.cos(a) * d, y = Math.sin(a) * d * 0.9;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.ellipse(0, 0, rr * 0.055, rr * 0.032, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    if (kind === 'strand') {
      // 카다이프 — 가는 실이 엉킨 결
      ctx.save();
      ctx.globalAlpha = 0.42;
      ctx.strokeStyle = '#f2d59a';
      ctx.lineWidth = Math.max(0.9, rr * 0.014);
      for (let i = 0; i < 26; i++) {
        const x0 = (rnd() - 0.5) * rr * 1.5;
        const y0 = (rnd() - 0.5) * rr * 1.4;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(x0 + rr * 0.12, y0 - rr * 0.10, x0 + rr * 0.24, y0 + rr * 0.03);
        ctx.stroke();
      }
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#7d9a44';
      for (let i = 0; i < 5; i++) {
        const a = rnd() * TAU, d = Math.sqrt(rnd()) * rr * 0.6;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * d, Math.sin(a) * d * 0.9, rr * 0.035, rr * 0.022, a, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    if (kind === 'chip') {
      ctx.save();
      ctx.fillStyle = '#4a2f22';
      ctx.globalAlpha = 0.8;
      for (let i = 0; i < 12; i++) {
        const a = rnd() * TAU, d = Math.sqrt(rnd()) * rr * 0.78;
        const s = rr * (0.022 + rnd() * 0.028);
        ctx.save();
        ctx.translate(Math.cos(a) * d, Math.sin(a) * d * 0.9);
        ctx.rotate(rnd() * TAU);
        ctx.beginPath();
        ctx.moveTo(-s, -s * 0.7);
        ctx.lineTo(s * 0.9, -s * 0.9);
        ctx.lineTo(s, s * 0.7);
        ctx.lineTo(-s * 0.8, s * 0.9);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    if (kind === 'berry') {
      for (let i = 0; i < 8; i++) {
        const a = rnd() * TAU, d = Math.sqrt(rnd()) * rr * 0.7;
        const x = Math.cos(a) * d, y = Math.sin(a) * d * 0.9;
        const r = rr * (0.055 + rnd() * 0.04);
        ctx.save();
        const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
        g.addColorStop(0, '#9b8ce0');
        g.addColorStop(0.6, '#5f4fb0');
        g.addColorStop(1, '#33245f');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath();
        ctx.arc(x - r * 0.32, y - r * 0.34, r * 0.20, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      return;
    }

    if (kind === 'peel') {
      ctx.save();
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = '#f2c74e';
      for (let i = 0; i < 10; i++) {
        const a = rnd() * TAU, d = Math.sqrt(rnd()) * rr * 0.7;
        ctx.save();
        ctx.translate(Math.cos(a) * d, Math.sin(a) * d * 0.9);
        ctx.rotate(rnd() * TAU);
        ctx.beginPath();
        ctx.ellipse(0, 0, rr * 0.055, rr * 0.018, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    if (kind === 'pearl') {
      // 타피오카 펄 — 단면 아래쪽에 깔린 동그란 알
      for (let i = 0; i < 8; i++) {
        const a = rnd() * TAU, d = Math.sqrt(rnd()) * rr * 0.62;
        const x = Math.cos(a) * d, y = Math.sin(a) * d * 0.9 + rr * 0.34;
        const r = rr * (0.055 + rnd() * 0.035);
        ctx.save();
        const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
        g.addColorStop(0, '#6d4630');
        g.addColorStop(0.6, '#40281c');
        g.addColorStop(1, '#22140e');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,240,220,0.45)';
        ctx.beginPath();
        ctx.arc(x - r * 0.30, y - r * 0.32, r * 0.24, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      return;
    }
  }

  /* 렌더 계측 (진단용) */
  artPerf() {
    return {
      variant: ART.get(),
      theme: this.themeInfo.id,
      deco: this.themeInfo.deco || null,
      shape: !!(WAX_SHAPES[this.themeInfo.deco]),
      artPath: this._spriteShell ? 'sprite' : 'proc',
      spriteId: this._spriteId || null,
      shapeKeys: Object.keys(WAX_SHAPES),
      canvas: [Math.round(this.w), Math.round(this.h)],
      R: Math.round(this.R),
      builds: this.builds,
      lastBuildMs: Math.round(this.lastBuildMs * 100) / 100,
      drawMs: Math.round(this.drawMs * 100) / 100,
      layerPx: this.shellLayer ? [this.shellLayer.canvas.width, this.shellLayer.canvas.height] : null,
    };
  }

  debug() {
    return {
      type: 'wax',
      phase: this.phase,
      damage: +this.damage.toFixed(3),
      cracks: this.cracks.length,
      shards: this.shards.length,
      debris: this.shards.length + this.parts.length,
      parts: this.parts.length,
      partMax: this._partMax,
      partPeak: this._partPeak,
      partPool: this._partPool.length,
      crackLayerBuilds: this.crackLayerBuilds || 0,
      shatterT: +Math.max(0, this.shatterT).toFixed(2),
      reformT: +Math.max(0, this.reformT).toFixed(2),
      prepMs: this.prepMs == null ? -1 : this.prepMs,
      taps: this.taps,
      theme: this.themeInfo.id,
      deco: this.themeInfo.deco || null,
      shape: !!(WAX_SHAPES[this.themeInfo.deco]),
      artPath: this._spriteShell ? 'sprite' : 'proc',
      spriteId: this._spriteId || null,
      shapeKeys: Object.keys(WAX_SHAPES),
      inside: (this.themeInfo.fill || {}).id || null,
      insideName: (this.themeInfo.fill || {}).name || null,
      insideVisible: !!this.insideVisible,
      coat: +this.coat.toFixed(3),
      coatActive: !!this.coatActive,
      coatMs: Math.round(COAT_T * 1000),
      plates: this.shards.filter((s) => s.plate).length,
      /* v1.6.2 — 눌림 탄성·원화 조각 */
      pressSquash: +this.pressSquash.toFixed(3),
      tapRings: this.tapRings.length,
      spriteShards: !!(this.shards.length && this._spriteShell && this.shellLayer),
      crackDepth: +(clamp((this.damage - 0.45) / 0.55, 0, 1)).toFixed(2),
      /* v1.6.3 — 내용물(크림) 레이어: shell 단계에서는 아예 그리지 않는다 */
      insideLayer: this.phase === 'shell' ? 'hidden' : (this.phase === 'reform' ? 'behind-shell' : 'revealed'),
      insideClip: this.phase === 'shatter' || this.phase === 'reform',
      /* v1.6.3 — 픽셀 검증용 무대 좌표 */
      cx: Math.round(this.cx), cy: Math.round(this.cy), R: Math.round(this.R),
    };
  }
}

function easeOutBack(x) {
  const c1 = 1.70158, c3 = c1 + 1;
  const t = clamp(x, 0, 1);
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}
