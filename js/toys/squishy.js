/* squishy.js — 말랑이: 다중 스프링 소프트바디 + 쫀득 ASMR
   아트 시안 A(소프트 글로시) / B(쫀득 3D) / C(캔디·젤리) 런타임 전환.
   물리·입력·사운드는 그대로, 그리기만 교체. */

import {
  closedSpline, roundRect, rgba, clamp, mix, withAlpha, saturate,
  grainTile, grainOver, createLayer, resizeLayer, ellipseGrad,
  ART, mulberry,
} from '../draw.js';
import { emit } from './act.js';
import { paintSurface } from './squishySurface.js';
import { paintSurface2 } from './squishySurface2.js';

export const SQUISHY_THEMES = [
  {
    id: 'peach', name: '복숭아 모찌', swatch: 'linear-gradient(150deg,#fff3ec,#ffc3b2)',
    c1: '#fffaf6', c2: '#ffdbce', c3: '#ffb6a2', deep: '#f2957f', shadow: '#dd8574',
    cheek: '#ff8da4', eye: '#6a4640', deco: 'peach',
  },
  {
    id: 'mint', name: '민트 크림', swatch: 'linear-gradient(150deg,#f1fffb,#93dfc9)',
    c1: '#f9fffd', c2: '#d3f4e7', c3: '#a3e2cf', deep: '#7ac7b3', shadow: '#66b7a7',
    cheek: '#ffb0c3', eye: '#2f6a5d', deco: 'cream',
  },
  {
    id: 'bear', name: '라벤더 곰돌이', swatch: 'linear-gradient(150deg,#f8f3ff,#b6a1ee)',
    c1: '#fdfbff', c2: '#e6dcff', c3: '#c0ade8', deep: '#a08ad6', shadow: '#8b72c9',
    cheek: '#ffa6c1', eye: '#4a3a6b', deco: 'bear',
  },
  {
    id: 'straw', name: '딸기 우유', swatch: 'linear-gradient(150deg,#fff5fa,#ffa1be)',
    c1: '#fffbfd', c2: '#ffdbe8', c3: '#ffb4cb', deep: '#f094b2', shadow: '#dd7d9a',
    cheek: '#ff7d9e', eye: '#7a3f56', deco: 'sprinkle',
  },
  /* v1.3.6 — 이름 붙은 디자인.
     v1.7.2 — 네 종을 레퍼런스 형태로 보정: 감자빵=노란 감자, 수박 샤베트=진한 빨강 수박 공,
     비누 크런치=흰 비누 타원 바, 버터=버터 스틱(포장지 띠 + BUTTER 라벨).
     id·이름·순서는 그대로 — 사용자의 수집·커스텀 설정을 보존한다. */
  {
    id: 'gamja', name: '감자빵', swatch: 'linear-gradient(150deg,#fffbdc,#e8cf72)',
    c1: '#fffef0', c2: '#fbf0b4', c3: '#f0dc85', deep: '#d9bf5e', shadow: '#bfa348',
    cheek: '#ffae83', eye: '#6b4a34', surface: 'gamjabang', shape: 'gamja',
    /* v1.8.2 — 감자 실루엣이 스무딩에 묻히지 않게 (기본 0.055의 40%) */
    shapeSmooth: 0.022,
    gloss: 0.78, spec: 0.82, grainMul: 1.05, sssMul: 0.85, bg: 'autumn',
    stops: [[0, '#fff6cf'], [0.20, '#fbeeb0'], [0.52, '#f4e08a'], [0.80, '#e8cf72'], [1, '#d4b95c']],
  },
  {
    id: 'melon', name: '수박 샤베트', swatch: 'linear-gradient(150deg,#ff8f9f,#b3203c)',
    c1: '#ff98a6', c2: '#f26279', c3: '#e0455f', deep: '#bc2c46', shadow: '#9c2038',
    cheek: '#ff9fb0', eye: '#4d222c', surface: 'melon',
    gloss: 1.32, spec: 1.14, grainMul: 0.55, sssMul: 0.75, rimMul: 0.75, bg: 'watermelon',
    stops: [[0, '#ff9aa8'], [0.18, '#f97189'], [0.48, '#ea4f6b'], [0.78, '#d33754'], [1, '#b22641']],
  },
  {
    id: 'soapcrunch', name: '비누 크런치', swatch: 'linear-gradient(150deg,#ffffff,#ded9ee)',
    c1: '#ffffff', c2: '#fbfaff', c3: '#efedf7', deep: '#cfc9e2', shadow: '#b3adc9',
    cheek: '#ffc0d0', eye: '#4a4258', surface: 'soap', shape: 'soap',
    gloss: 0.95, spec: 0.72, grainMul: 0.45, sssMul: 1.05, bg: 'pastel',
    stops: [[0, '#ffffff'], [0.22, '#fdfcff'], [0.55, '#f6f4fc'], [0.82, '#eae7f5'], [1, '#ddd8ed']],
  },
  /* v1.5.0 2단계 — 말랑이 새 디자인 4종 (deco = 몸통 위에 실제로 그리는 표면 디테일) */
  {
    id: 'steambun', name: '찐빵', swatch: 'linear-gradient(150deg,#fffdf8,#efdfc6)',
    c1: '#fffefa', c2: '#fdf3e4', c3: '#efdfc6', deep: '#d3bd9c', shadow: '#c2a986',
    cheek: '#ffb3a0', eye: '#6b5340', deco: 'steam', gloss: 1.0, bg: 'steam',
  },
  {
    id: 'butter', name: '버터', swatch: 'linear-gradient(150deg,#fffdf0,#ffdf94)',
    c1: '#fffef6', c2: '#fff0c0', c3: '#ffdb85', deep: '#ddab48', shadow: '#c39638',
    cheek: '#ffab8a', eye: '#7d5a2a', surface: 'butterstick', shape: 'butterstick',
    gloss: 1.18, spec: 1.05, grainMul: 0.8, sssMul: 0.95, bg: 'butter',
    stops: [[0, '#fffdf0'], [0.22, '#fff4c6'], [0.55, '#ffe49a'], [0.82, '#f8d57d'], [1, '#e9c063']],
  },
  {
    id: 'catpaw', name: '고양이 발바닥', swatch: 'linear-gradient(150deg,#fff8f5,#f6c9cc)',
    c1: '#fffcf9', c2: '#ffeae6', c3: '#f6c9cc', deep: '#d9a2a8', shadow: '#c78c94',
    cheek: '#ff9db0', eye: '#5f4548', deco: 'paw', gloss: 1.15, bg: 'paw',
  },
  {
    id: 'chocobread', name: '초코 크림빵', swatch: 'linear-gradient(150deg,#f7e6d4,#8a5a3c)',
    c1: '#f9ecdc', c2: '#e2bfa0', c3: '#b07d58', deep: '#7d5134', shadow: '#6a432a',
    cheek: '#ff9f8a', eye: '#3f2a1c', deco: 'choco', gloss: 1.05, bg: 'choco',
  },

  /* ══ v1.7.1 — 말랑꾹 말랑이 11종 ══════════════════════════
     stops   : 몸통 세로 그라데이션을 직접 지정 (없으면 c1~deep 자동)
     surface : 몸통 텍스처에 구워 넣는 표면 무늬 (squishySurface.js)
     deco    : 매 프레임 실루엣을 따라 그리는 장식
     shape   : 실루엣 프로필 (SHAPES) — 없으면 둥근 공
     gloss/spec/grain/sss/rim : 셰이딩 배율 */
  {
    id: 'mango', name: '망고 크런치', swatch: 'linear-gradient(150deg,#e9f4a4,#f0d24e 55%,#e0b23a)',
    c1: '#eef7a6', c2: '#c9dd5c', c3: '#eee05a', deep: '#e0b83c', shadow: '#c49a2a',
    cheek: '#ff9c62', eye: '#4d3f16', deco: 'mango', surface: 'mango', shape: 'mango',
    gloss: 1.30, spec: 1.10, grainMul: 0.35, sssMul: 0.55, bg: 'yuzu',
    stops: [[0, '#b8d148'], [0.14, '#a9c73c'], [0.34, '#c8da50'], [0.58, '#e6df5c'], [0.82, '#f2d84e'], [1, '#e2bb3a']],
  },
  {
    id: 'mandu', name: '만두 슬라임', swatch: 'linear-gradient(150deg,#fff2f6,#f7a8bb)',
    c1: '#fff7f9', c2: '#ffd6e0', c3: '#f7a8bb', deep: '#e58ba2', shadow: '#cf738d',
    cheek: '#ff6f92', eye: '#6a3547', deco: 'dumpling', surface: 'dumpling',
    gloss: 1.42, spec: 1.12, grainMul: 0.45, sssMul: 1.10, bg: 'steam',
    stops: [[0, '#fff8fa'], [0.20, '#ffe2e9'], [0.52, '#fbb3c4'], [0.80, '#f191a8'], [1, '#e5798f']],
  },
  {
    id: 'cheese', name: '치즈 크런치', swatch: 'linear-gradient(150deg,#fffbe4,#f2dd8e)',
    c1: '#fffce8', c2: '#f9eec0', c3: '#f2dd8e', deep: '#e3c76b', shadow: '#c9a94e',
    cheek: '#ffc08a', eye: '#7a5a16', deco: 'cheese', surface: 'cheese', shape: 'cube',
    gloss: 0.52, spec: 0.62, grainMul: 1.25, sssMul: 0.70, rimMul: 0.85, bg: 'pastel',
    stops: [[0, '#fffdf0'], [0.22, '#fdf3c8'], [0.56, '#f6e49c'], [0.84, '#edd477'], [1, '#e0c25c']],
  },
  {
    id: 'kiwi', name: '키위 샤베트', swatch: 'linear-gradient(150deg,#f2ffd9,#a9d45c 60%,#7fb23c)',
    c1: '#f6ffdd', c2: '#cfe98a', c3: '#a9d45c', deep: '#8ab944', shadow: '#6f9c34',
    cheek: '#ffd6b0', eye: '#37501c', deco: 'kiwi', surface: 'kiwi',
    gloss: 1.15, spec: 1.02, grainMul: 0.55, sssMul: 0.95, bg: 'pastel',
    stops: [[0, '#f4ffd4'], [0.20, '#dcef92'], [0.50, '#b6dc63'], [0.80, '#96c448'], [1, '#7dab38']],
  },
  {
    id: 'pudding', name: '푸딩 크런치', swatch: 'linear-gradient(150deg,#8a4218 12%,#ffce8a 30%,#f5a93f)',
    c1: '#fff4dc', c2: '#ffd79a', c3: '#f6ac42', deep: '#e08c26', shadow: '#bd6f18',
    cheek: '#ff9f7a', eye: '#5a3a12', deco: 'pudding', surface: 'pudding', shape: 'pudding',
    gloss: 1.48, spec: 1.20, grainMul: 0.55, sssMul: 1.15, bg: 'candy',
    stops: [[0, '#ffeccc'], [0.18, '#ffddad'], [0.46, '#fbc06a'], [0.76, '#f2a53a'], [1, '#dd8b24']],
  },
  {
    id: 'morningbread', name: '모닝빵', swatch: 'linear-gradient(150deg,#f9927c 8%,#ffc48e 45%,#f7dc98)',
    c1: '#fff8ee', c2: '#ffdcb4', c3: '#ffbf92', deep: '#f2a072', shadow: '#d9855c',
    cheek: '#ff8f7c', eye: '#6b4630', deco: 'morning', surface: 'morning',
    gloss: 0.88, spec: 0.86, grainMul: 1.10, sssMul: 0.85, bg: 'steam',
    stops: [[0, '#fa9a82'], [0.14, '#ffb08e'], [0.34, '#ffc99c'], [0.62, '#fdd79e'], [1, '#f6dc9a']],
  },
  {
    id: 'aurora', name: '오로라', swatch: 'linear-gradient(120deg,#ffb6e2,#c3a6ff 38%,#9ec4ff 66%,#9ef0d4)',
    c1: '#ffe4f6', c2: '#d9c4ff', c3: '#b9c8ff', deep: '#9b8fe0', shadow: '#8478cc',
    cheek: '#ff9ed2', eye: '#4b3f7a', deco: 'aurora', surface: 'aurora',
    gloss: 1.55, spec: 1.25, grainMul: 0.30, sssMul: 1.20, bg: 'sparkle',
    stops: [[0, '#ffd9f2'], [0.26, '#d9b8ff'], [0.54, '#b0b8ff'], [0.80, '#a8ecdc'], [1, '#bfe4ff']],
  },
  {
    id: 'poop', name: '똥', swatch: 'linear-gradient(150deg,#c99a72,#8a5634 60%,#6d3f22)',
    c1: '#cf9f77', c2: '#b8815a', c3: '#a06a45', deep: '#875331', shadow: '#6b3d20',
    cheek: '#ff9d84', eye: '#37210f', deco: 'poop', surface: 'poop', shape: 'poop',
    gloss: 1.40, spec: 1.10, grainMul: 0.60, sssMul: 0.55, bg: 'choco',
    stops: [[0, '#cfa079'], [0.22, '#c08a61'], [0.52, '#ad7550'], [0.80, '#98603e'], [1, '#7d4a2c']],
  },
  {
    id: 'milkbread', name: '우유빵', swatch: 'linear-gradient(150deg,#ffffff,#f7efe6)',
    c1: '#ffffff', c2: '#fffdfa', c3: '#fdf7f1', deep: '#f2e8de', shadow: '#e2d5c9',
    cheek: '#ffd3cb', eye: '#7d6f66', deco: 'milkbread', surface: 'milkbread',
    gloss: 0.62, spec: 0.70, grainMul: 1.05, sssMul: 0.60, rimMul: 1.10, bg: 'clouds',
    stops: [[0, '#ffffff'], [0.24, '#fffdfb'], [0.58, '#fdf8f3'], [0.84, '#f8f1ea'], [1, '#f1e7dd']],
  },
  {
    id: 'rock', name: '돌 크런치', swatch: 'linear-gradient(150deg,#8a8a94,#585862 58%,#3b3b46)',
    c1: '#8a8a94', c2: '#75757f', c3: '#61616b', deep: '#4e4e58', shadow: '#3a3a44',
    cheek: '#ff9ab4', eye: '#231d2b', deco: 'rock', surface: 'rock', shape: 'rock',
    gloss: 0.30, spec: 0.34, grainMul: 1.65, sssMul: 0.40, rimMul: 0.18, bg: 'night',
    stops: [[0, '#8f8f9a'], [0.22, '#7b7b86'], [0.55, '#66666f'], [0.82, '#55555e'], [1, '#464650']],
  },
  {
    id: 'potato', name: '물감자', swatch: 'linear-gradient(150deg,#fffdee,#eede9a 60%,#d8c274)',
    c1: '#fffdef', c2: '#f8f0c4', c3: '#eede9a', deep: '#ddc87c', shadow: '#c3ab5e',
    cheek: '#ffc9a0', eye: '#6b5a2e', deco: 'potato', surface: 'potato', shape: 'potato',
    gloss: 0.95, spec: 0.92, grainMul: 1.15, sssMul: 0.80, bg: 'autumn',
    stops: [[0, '#fffef2'], [0.24, '#fbf4cf'], [0.56, '#f3e6aa'], [0.82, '#e9d994'], [1, '#dcc87e']],
  },
];

/* ── v1.7.1 실루엣 프로필 — 반지름 배율(각도) ─────────────────
   각도 a: x = cos(a), y = sin(a) (y는 아래로). 1이면 둥근 공.
   물리(스프링·당김)는 그대로 두고 쉬는 모양만 바꾼다. */
const SQ = (v) => v * v;
/* v1.7.2 — 둥근 사각 '바(bar)' 프로필. ax/ay = 가로·세로 반지름 배율, n = 모서리 각짐 */
const barProfile = (a, n, ax, ay) => {
  const c = Math.abs(Math.cos(a)) / ax;
  const s = Math.abs(Math.sin(a)) / ay;
  const k = Math.pow(Math.pow(c, n) + Math.pow(s, n), 1 / n) || 1;
  return 0.985 / k;
};
const SHAPES = {
  mango: (a) => 1 + 0.070 * Math.sin(a) + 0.028 * Math.cos(2 * a),
  cube: (a) => {
    const c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
    const k = Math.pow(Math.pow(c, 3.4) + Math.pow(s, 3.4), 1 / 3.4) || 1;
    return 0.985 / k;
  },
  pudding: (a) => 1 + 0.135 * Math.sin(a),
  poop: (a) => {
    // 아래로 갈수록 넓어지는 3단 — 단 경계에서 살짝 계단
    const y = Math.sin(a);
    const sig = (v, c, w) => 1 / (1 + Math.exp(-(v - c) / w));
    return 0.80 + 0.12 * sig(y, -0.12, 0.045) + 0.14 * sig(y, 0.32, 0.045);
  },
  rock: (a) => 1 + 0.030 * Math.sin(3 * a + 1.1) + 0.026 * Math.sin(5 * a + 2.3) + 0.016 * Math.sin(7 * a + 0.6),
  potato: (a) => 1 + 0.105 * Math.cos(2 * a) + 0.030 * Math.cos(a) - 0.02 * Math.sin(a),
  /* v1.8.2 — 감자빵: 레퍼런스처럼 아래·왼쪽이 두툼하고 위·오른쪽으로 살짝 가늘어지는
     불규칙한 덩이. 둥근 공이 아니라 기울어진 달걀형 + 껍질 울퉁불퉁 + 한 자국.
     (이 실루엣은 이웃 스무딩을 약하게 두어야 유지된다 — 테마의 shapeSmooth 0.022) */
  gamja: (a) => {
    const th = 2.30, A = 1.07, B = 0.85, n = 2.5;
    const ca = Math.cos(a - th), sa = Math.sin(a - th);
    let r = 1 / Math.pow(Math.pow(Math.abs(ca / A), n) + Math.pow(Math.abs(sa / B), n), 1 / n);
    r += 0.030 * Math.cos(2 * a + 1.1) + 0.025 * Math.cos(3 * a - 0.4) + 0.018 * Math.cos(5 * a + 1.7);
    r *= 1 - 0.050 * Math.abs(Math.sin(a));                    // 위아래 살짝 눌린 감자
    r *= 1 - 0.035 * Math.exp(-Math.pow((a - 0.5) / 0.45, 2));  // 오른쪽 한 자국
    return r;
  },
  soap: (a) => barProfile(a, 3.0, 1.34, 0.64),
  butterstick: (a) => barProfile(a, 4.4, 1.30, 0.80),
};

/** 프로필의 최대·최소 배율과 면적 배율(원 대비)을 한 번만 계산 */
function shapeMetrics(fn) {
  if (!fn) return { max: 1, min: 1, area: 1 };
  let max = 0, min = 9, area = 0;
  const n = 180;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = fn(a);
    max = Math.max(max, r);
    min = Math.min(min, r);
    area += 0.5 * SQ(r) * ((Math.PI * 2) / n);
  }
  return { max, min, area: area / Math.PI };
}

const N = 18;
const TAU = Math.PI * 2;
/* 당김 배율 — 손가락 이동 1px당 늘어남. 크게 하면 화면 끝까지 뻗는다 */
const PULL_GAIN = 1.52;

/* 시안별 재료 파라미터 — 렌더 강도만 바꾼다 */
const ART_STYLE = {
  A: {
    gloss: 1.00, spec: 1.00, sss: 0.42, env: 0.22, grain: 0.085, bounce: 0.26,
    ao: 0.14, form: 0.22, jelly: 0.00, band: false, bubbles: 0, wetGloss: false,
    cheek: 0.74, rim: 0.55, tiltSpec: 0.030, sat: 0.00,
  },
  B: {
    gloss: 1.35, spec: 1.06, sss: 0.72, env: 0.66, grain: 0.070, bounce: 0.32,
    ao: 0.18, form: 0.27, jelly: 0.75, band: true, bubbles: 0, wetGloss: false,
    cheek: 0.90, rim: 0.66, tiltSpec: 0.080, sat: 0.10, cream: 0.94,
  },
  C: {
    gloss: 1.45, spec: 1.22, sss: 0.88, env: 0.70, grain: 0.055, bounce: 0.36,
    ao: 0.18, form: 0.30, jelly: 1.00, band: true, bubbles: 3, wetGloss: true,
    cheek: 1.05, rim: 0.78, tiltSpec: 0.060, sat: 0.40,
  },
};

/* ── v1.7.1 — 디자인 시트 썸네일: 무대와 같은 그림을 작게 구워 돌려준다 ── */
export function squishyThumb(themeIndex, size = 76) {
  if (typeof document === 'undefined') return '';
  const px = Math.max(48, Math.round(size * 1.5));
  const c = document.createElement('canvas');
  c.width = px; c.height = px;
  const ctx = c.getContext('2d');
  const toy = new Squishy({ theme: themeIndex, idle: true });
  toy.noShadow = true;
  toy.w = px; toy.h = px;
  toy.cx = px / 2;
  toy.cy = px * 0.465;
  toy.R = px * 0.395;
  toy._initPoints();
  toy._seedSparkle();
  toy._toyKey = '';
  toy.update(0.016);
  toy.draw(ctx);
  return c.toDataURL('image/png');
}

export class Squishy {
  constructor({ audio = null, haptic = null, onAction = null, theme = 0, idle = false } = {}) {
    this.type = 'squishy';
    this.themes = SQUISHY_THEMES;
    this.themePanelLabel = '재질 · 색상';
    this.audio = audio;
    this.haptic = haptic;
    this.onAction = onAction;
    this.idle = idle;
    this.theme = theme % SQUISHY_THEMES.length;
    this._shapeSmooth = 0.055;   // v1.8.2 — 실루엣 없는 테마의 이웃 스무딩(기본값)
    this._syncShape();
    this.pts = [];
    this.dents = new Map();
    this.t = 0;
    this.blink = 0;
    this.blinkTimer = 2 + Math.random() * 3;
    this.pressCount = 0;
    this.R = 100;
    this.cx = 0;
    this.cy = 0;
    this.w = 0;
    this.h = 0;
    this.dragAcc = 0;
    this.lastCreak = 0;
    this.sparkle = [];
    this.seed = Math.random() * 6.28;
    this.wobble = Array.from({ length: N }, (_, i) => 1 + Math.sin(i * 2.37 + 1.1) * 0.005);

    /* v1.3.8 — 사진으로 내 말랑이: 표면 텍스처(앱이 넘겨준다) */
    this.texture = null;
    this.textureVersion = 0;
    this.textureName = '';

    /* 아트 레이어 캐시 (배경은 공용 스테이지가 담당) */
    this._toyKey = '';
    this.body = null;
    this.shadow = null;
    this.spec = null;
    this.builds = 0;
    this.lastBuildMs = 0;
    this.drawMs = 0;
    this.firstDrawMs = null;
    this._layoutAt = 0;
  }

  setTheme(i) {
    this.theme = ((i % SQUISHY_THEMES.length) + SQUISHY_THEMES.length) % SQUISHY_THEMES.length;
    this._syncShape();
    this._toyKey = ''; // 다음 프레임에 재질 텍스처 재생성
  }
  get themeInfo() { return SQUISHY_THEMES[this.theme]; }

  /* v1.7.1 — 테마의 실루엣 프로필을 갈아 끼운다 */
  _syncShape() {
    const key = this.themeInfo.shape || '';
    if (key === (this._shapeKey || '')) return;
    this._shapeKey = key;
    this._shapeFn = SHAPES[key] || null;
    /* v1.8.2 — 실루엣이 있는 디자인은 이웃 스무딩을 약하게 (테마가 정한 값, 없으면 예전 값) */
    this._shapeSmooth = this._shapeFn ? (this.themeInfo.shapeSmooth || 0.055) : 0.055;
    const m = shapeMetrics(this._shapeFn);
    this._shapeMax = m.max;
    this._shapeArea = m.area;
    this._toyKey = '';
  }

  /** 각도별 실루엣 배율 */
  _sh(ang) {
    return this._shapeFn ? this._shapeFn(ang) : 1;
  }

  /** 테마별 셰이딩 배율을 입힌 스타일 (테마·시안별로 한 번만 만든다) */
  _style() {
    const V = ART.variant;
    const key = `${V}|${this.theme}`;
    if (this._styleKey === key) return this._styleCache;
    const base = ART_STYLE[V] || ART_STYLE.A;
    const T = this.themeInfo;
    this._styleCache = {
      ...base,
      gloss: base.gloss * (T.gloss ?? 1),
      spec: base.spec * (T.spec ?? 1),
      sss: base.sss * (T.sssMul ?? 1),
      grain: base.grain * (T.grainMul ?? 1),
      rim: base.rim * (T.rimMul ?? 1),
    };
    this._styleKey = key;
    return this._styleCache;
  }

  /** 사진 텍스처 (null이면 기본 질감). 버전이 바뀌면 몸통 레이어를 다시 굽는다 */
  setPhotoTexture(canvas, version = 0, name = '') {
    const changed = this.texture !== (canvas || null) || this.textureVersion !== version;
    this.texture = canvas || null;
    this.textureVersion = version;
    this.textureName = name || '';
    if (changed) this._toyKey = '';
    return !!this.texture;
  }

  layout(w, h) {
    const prevR = this.R || 1;
    this.w = w; this.h = h;
    this.cx = w / 2;
    this.cy = h * 0.47;
    /* v1.3.7 — 기본 반지름 비율을 낮춰 가로로 더 멀리 늘어날 자리를 만든다.
       가로 reach 1.8~2.0R (v1.3.6은 1.37R), 세로는 2.4R 이상 그대로. */
    this.R = Math.min(w * 0.232, h * 0.205);
    if (!this.pts.length) this._initPoints();
    else {
      const s = this.R / prevR;
      for (const p of this.pts) { p.x *= s; p.y *= s; p.vx = 0; p.vy = 0; }
    }
    this._seedSparkle();
    this._toyKey = '';
    this._layoutAt = (typeof performance !== 'undefined' ? performance.now() : 0);
    this.firstDrawMs = null;
  }

  _initPoints() {
    this.pts = [];
    for (let i = 0; i < N; i++) {
      const ang = (i / N) * TAU - Math.PI / 2;
      const k = this._sh(ang);
      this.pts.push({
        ang, x: Math.cos(ang) * this.R * k, y: Math.sin(ang) * this.R * 0.945 * k, vx: 0, vy: 0,
      });
    }
  }

  _seedSparkle() {
    const rnd = mulberry(1337 + this.theme * 97);
    this.sparkle = [];
    const count = this.themeInfo.deco === 'sprinkle' ? 16 : 0;
    for (let i = 0; i < count; i++) {
      const a = rnd() * TAU;
      const r = Math.sqrt(rnd()) * 0.82 * this.R;
      this.sparkle.push({
        x: Math.cos(a) * r, y: Math.sin(a) * r,
        rot: rnd() * Math.PI, len: 3 + rnd() * 4,
        c: ['#fff', '#ffe9a8', '#ffc2d4', '#c9f3e6'][Math.floor(rnd() * 4)],
      });
    }
  }

  resize(w, h) { this.layout(w, h); }

  pressedAmount() {
    let max = 0;
    for (const d of this.dents.values()) max = Math.max(max, d.depth);
    return clamp(max, 0, 1.2);
  }

  /* ── 입력 ───────────────────────────────────────── */
  /* 변형된 실루엣 안쪽(또는 살짝 바깥)을 잡을 수 있다 — 늘어난 끝도 잡힌다 */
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
    return Math.hypot(lx, ly) <= this.R * 1.22;
  }

  pointerDown(id, x, y) {
    const lx = x - this.cx, ly = y - this.cy;
    if (!this._hit(lx, ly)) return false;
    this.dents.set(id, {
      x: lx, y: ly, sx: lx, sy: ly, depth: 0, v: 0, held: true,
      stretch: false, pullX: 0, pullY: 0, pvx: 0, pvy: 0, tx: 0, ty: 0,
      dragLen: 0, t0: this.t, holdWord: false,
    });
    this.pressCount++;
    this.blink = 1;
    if (!this.idle) { this.audio?.squishPress(); this.haptic?.('press'); }
    emit(this, 'press', { x, y, power: 0.7 });
    return true;
  }

  pointerMove(id, x, y) {
    const d = this.dents.get(id);
    if (!d) return false;
    const R = this.R;
    const lx = x - this.cx, ly = y - this.cy;
    // 손가락이 공 밖으로 멀리 나가도 '누르는 중심'은 표면에 붙여 둔다
    const dl = Math.hypot(lx, ly) || 1e-4;
    const holdR = R * 1.04;
    d.x = dl > holdR ? (lx / dl) * holdR : lx;
    d.y = dl > holdR ? (ly / dl) * holdR : ly;

    // 잡은 점에서 손가락까지 — 이 길이만큼 쭉 늘어난다
    let px = lx - d.sx, py = ly - d.sy;
    const pl = Math.hypot(px, py);
    const maxPull = R * 2.10;
    if (pl > maxPull) { px = (px / pl) * maxPull; py = (py / pl) * maxPull; }
    d.tx = px; d.ty = py;
    if (pl > R * 0.06) d.stretch = true;

    this.dragAcc += Math.abs(pl - d.dragLen);
    d.dragLen = pl;
    const now = this.t;
    if (this.dragAcc > this.R * 0.16 && now - this.lastCreak > 0.10) {
      this.dragAcc = 0;
      this.lastCreak = now;
      if (!this.idle) { this.audio?.squishDrag(); this.haptic?.('drag'); }
    }
    // 12px 이상 끌면 '쭈욱'
    if (pl > 12 && now - (this.lastPullWord || 0) > 0.16) {
      this.lastPullWord = now;
      emit(this, 'pull', { x, y, power: clamp(pl / maxPull, 0, 1), dist: pl });
    }
    return true;
  }

  pointerUp(id) {
    const d = this.dents.get(id);
    if (!d) return false;
    d.held = false;
    d.stretch = false;
    d.tx = 0; d.ty = 0;
    if (!this.idle) { this.audio?.squishRelease(); this.haptic?.('release'); }
    emit(this, 'release', { x: this.cx + d.sx, y: this.cy + d.sy, power: 0.6 });
    return true;
  }

  cancelAll() {
    for (const d of this.dents.values()) {
      d.held = false; d.stretch = false; d.tx = 0; d.ty = 0;
    }
  }

  poke(x, y) { this.pointerDown('poke', x, y); }

  reset() {
    this.cancelAll();
    this.dents.clear();
    for (const p of this.pts) {
      const k = this._sh(p.ang);
      p.x = Math.cos(p.ang) * this.R * k;
      p.y = Math.sin(p.ang) * this.R * 0.945 * k;
      p.vx = 0; p.vy = 0;
    }
  }

  /* ── 물리 ───────────────────────────────────────── */
  update(dt) {
    dt = Math.min(dt, 0.034);
    this.t += dt;
    const R = this.R;
    const t = this.t;
    if (this.pts.length < 3 || R <= 1) return;

    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0 && this.blink <= 0) {
      this.blink = 1;
      this.blinkTimer = 2.2 + Math.random() * 3.4;
    }
    if (this.blink > 0) this.blink = Math.max(0, this.blink - dt * 4.4);

    // 눌림 깊이 스프링 (손을 떼면 살짝 튀어나오는 오버슈트)
    // + 당김 스프링 (손을 떼면 출렁이며 원래대로)
    for (const [id, d] of this.dents) {
      d.depth += d.v * dt;
      const target = d.held ? 1 : 0;
      // 1초 이상 꾹 누르고 있으면 '꾹' (한 번만)
      if (d.held && !d.holdWord && t - d.t0 >= 1) {
        d.holdWord = true;
        emit(this, 'hold', { x: this.cx + d.sx, y: this.cy + d.sy, power: clamp(d.depth, 0, 1) });
      }
      const k = d.held ? 620 : 250;
      const c = d.held ? 36 : 7.2;
      d.v += (-(d.depth - target) * k - d.v * c) * dt;
      if (d.depth < -0.42) { d.depth = -0.42; if (d.v < 0) d.v *= -0.3; }
      if (d.depth > 1.25) { d.depth = 1.25; if (d.v > 0) d.v *= 0.2; }

      const kp = d.held ? 520 : 190;
      const cp = d.held ? 34 : 6.8;
      d.pvx += ((d.held ? d.tx : 0) - d.pullX) * kp * dt - d.pvx * cp * dt;
      d.pvy += ((d.held ? d.ty : 0) - d.pullY) * kp * dt - d.pvy * cp * dt;
      d.pullX += d.pvx * dt;
      d.pullY += d.pvy * dt;

      if (!d.held && Math.abs(d.depth) < 0.003 && Math.abs(d.v) < 0.03
        && Math.hypot(d.pullX, d.pullY) < 0.5 && Math.hypot(d.pvx, d.pvy) < 4) {
        this.dents.delete(id);
      }
    }

    const breath = 1 + Math.sin(t * 1.35 + this.seed) * 0.013;
    const kp = 330, cp = 11;

    // 전체 당김 — 많이 늘어날수록 몸통이 살짝 가늘어져 부피를 지킨다
    let pullMax = 0;
    let pullN = 0;
    for (const d of this.dents.values()) {
      // 화면 밖으로 잘려 나가지 않도록 당김 길이를 방향별로 제한
      const pl = Math.hypot(d.tx, d.ty);
      if (pl > 0.001) {
        const ux = d.tx / pl, uy = d.ty / pl;
        const rx = ux >= 0 ? (this.w - this.cx - 14) : (this.cx - 14);
        const ry = uy >= 0 ? (this.h - this.cy - 14) : (this.cy - 14);
        const room = 1 / Math.hypot(ux / Math.max(24, rx), uy / Math.max(24, ry));
        // 화면 끝까지 남은 여유를 1.7배 늘어남으로 환산 — 끝이 테두리에 닿지 않게
        const maxLen = Math.max(0, (room - R * 0.92) / PULL_GAIN);
        if (pl > maxLen) {
          d.tx = ux * maxLen;
          d.ty = uy * maxLen;
        }
      }
      pullMax = Math.max(pullMax, Math.hypot(d.pullX, d.pullY));
      if (Math.hypot(d.pullX, d.pullY) > R * 0.05) pullN++;
    }
    this.elong = pullMax / R;
    // v1.3.7 — 부피 보존으로 몸통이 가늘어지는 폭을 줄여, 늘어난 끝이 더 멀리 뻗게
    const shrink = 1 - 0.10 * Math.min(1.4, this.elong);
    const neckDamp = 1 / Math.sqrt(Math.max(1, pullN));

    const cap = R * 2.6;
    const bx = this.cx - 10, by = this.cy - 10;         // 왼쪽/위 여유
    const ox = this.w - this.cx - 10, oy = this.h - this.cy - 10;   // 오른쪽/아래 여유
    this.clipped = false;

    for (const p of this.pts) {
      const shp = this._sh(p.ang);

      let tx = Math.cos(p.ang) * R * breath * shrink * shp;
      let ty = Math.sin(p.ang) * R * 0.945 * breath * shrink * shp;
      const baseLen = Math.hypot(tx, ty) || 1;
      const nx = tx / baseLen, ny = ty / baseLen;

      for (const d of this.dents.values()) {
        const pullLen = Math.hypot(d.pullX, d.pullY);
        const pulling = pullLen > R * 0.03;
        // 당기고 있으면 눌림은 풀린다 — 안쪽으로 당기는 힘이 늘어남을 상쇄하지 않게
        const pressW = 1 - Math.min(1, pullLen / (R * 0.62)) * 0.95;

        if (d.depth > 0.001 && pressW > 0.03) {
          const dx = tx - d.x, dy = ty - d.y;
          const dist = Math.hypot(dx, dy) || 1e-4;
          const infl = R * 1.55;
          if (dist < infl) {
            const f = Math.pow(1 - dist / infl, 1.6);
            const amt = R * 0.60 * f * d.depth * pressW;
            tx -= nx * amt;
            ty -= ny * amt;
          }
        }

        if (pulling) {
          // 손가락 방향 쪽 점일수록 더 멀리 끌려간다 — 끝이 뾰족해지는 테이퍼
          const ux = d.pullX / pullLen, uy = d.pullY / pullLen;
          const bl = Math.hypot(tx, ty) || 1e-4;
          const align = clamp((tx / bl) * ux + (ty / bl) * uy, 0, 1);
          const w = Math.pow(align, 2.6);
          const grip = Math.min(1, Math.max(0, d.depth));
          const amt = pullLen * PULL_GAIN * w * grip;
          tx += ux * amt;
          ty += uy * amt;
          // 끝으로 갈수록 옆을 모아 뾰족한 손가락 모양으로 — 늘어난 끝이 넙적하지 않게
          const along = tx * ux + ty * uy;
          const sx2 = tx - along * ux, sy2 = ty - along * uy;
          const squeeze = 0.55 * Math.pow(w, 2.2) * grip;
          tx -= sx2 * squeeze;
          ty -= sy2 * squeeze;
          // 몸통과 늘어난 끝 사이의 목만 좁게 조인다 (몸통은 동그랗게)
          const nw = Math.exp(-Math.pow((align - 0.72) / 0.17, 2));
          const pin = R * 0.22 * nw * Math.min(1.2, pullLen / R) * grip * neckDamp;
          tx -= nx * pin;
          ty -= ny * pin;
        }
      }

      // 과도한 변형 방지
      const tl = Math.hypot(tx, ty);
      if (tl > cap) { tx = (tx / tl) * cap; ty = (ty / tl) * cap; }
      // 캔버스 밖으로 잘려 나가지 않게 (스플라인 여유 2px)
      if (tx < -bx) { tx = -bx; this.clipped = true; }
      else if (tx > ox) { tx = ox; this.clipped = true; }
      if (ty < -by) { ty = -by; this.clipped = true; }
      else if (ty > oy) { ty = oy; this.clipped = true; }

      p.vx += ((tx - p.x) * kp - p.vx * cp) * dt;
      p.vy += ((ty - p.y) * kp - p.vy * cp) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    // 부피 보존 — 눌린 쪽 반대가 볼록해진다
    let area = 0, gx = 0, gy = 0;
    for (let i = 0; i < N; i++) {
      const a = this.pts[i], b = this.pts[(i + 1) % N];
      area += a.x * b.y - b.x * a.y;
      gx += a.x; gy += a.y;
    }
    area = Math.abs(area) / 2;
    gx /= N; gy /= N;
    const target = Math.PI * R * R * (this._shapeArea || 1);
    if (area > 1) {
      const s = clamp(Math.sqrt(target / area), 0.86, 1.14);
      const blend = 0.11;
      for (const p of this.pts) {
        p.x += (p.x - gx) * (s - 1) * blend;
        p.y += (p.y - gy) * (s - 1) * blend;
      }
    }

    // 이웃 스무딩 — 뾰족한 꼭짓점 없이 매끈한 젤리 곡선
    for (let k = 0; k < N; k++) {
      const p = this.pts[k];
      const a = this.pts[(k - 1 + N) % N], b = this.pts[(k + 1) % N];
      p.x += ((a.x + b.x) / 2 - p.x) * this._shapeSmooth;
      p.y += ((a.y + b.y) / 2 - p.y) * this._shapeSmooth;
    }
  }

  maxDisp() {
    let m = 0;
    for (const p of this.pts) {
      const k = this._sh(p.ang);
      const rx = Math.cos(p.ang) * this.R * k;
      const ry = Math.sin(p.ang) * this.R * 0.945 * k;
      m = Math.max(m, Math.hypot(p.x - rx, p.y - ry));
    }
    return m;
  }

  /* ══════════════════════════════════════════════════
     렌더 — 정적 레이어(배경·그림자·몸통 텍스처·스페큘러)는
     오프스크린 캔버스에 캐시하고 매 프레임 drawImage.
     ══════════════════════════════════════════════════ */
  draw(ctx) {
    const { cx, cy, R } = this;
    if (R < 4 || !this.pts.length) return;
    const t0 = (typeof performance !== 'undefined' ? performance.now() : 0);
    this._ensureArt();
    const built = !!this.justBuilt;
    this.justBuilt = false;

    const T = this.themeInfo;
    const V = ART.variant;
    const P = this._style();
    const pressed = this.pressedAmount();
    const pts = this.pts.map((p, i) => ({ x: cx + p.x * this.wobble[i], y: cy + p.y * this.wobble[i] }));
    const tilt = Math.sin(this.t * 0.9 + this.seed) * 0.012;

    /* 2) 접지 그림자 — 눌리면 조금 넓어지고 옅어진다 */
    if (this.shadow && !this.noShadow) {
      const bb0 = this._bbox(pts);
      const wide = clamp(bb0.w / (2 * R), 1, 1.9);
      const sw = this.shadow.w * (1 + pressed * 0.05) * wide;
      const sh = this.shadow.h * (1 + pressed * 0.04);
      ctx.save();
      ctx.globalAlpha = 1 - pressed * 0.14;
      ctx.drawImage(
        this.shadow.canvas,
        cx - sw / 2,
        cy + R * 0.93 - sh / 2 + pressed * R * 0.02,
        sw, sh,
      );
      ctx.restore();
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);
    ctx.translate(-cx, -cy);

    // 곰돌이 귀 (몸통 뒤) — 사진 질감일 때는 사진을 가리지 않게 생략
    if (T.deco === 'bear' && !this.texture) this._drawEars(ctx, pts, T);
    // 복숭아 잎 (몸통 뒤에서 쑥) — 늘어나도 실제 몸통 꼭대기를 따라간다
    if (T.deco === 'peach' && !this.texture) this._drawLeaf(ctx, pts);

    /* 3) 몸통 — 실루엣으로 클립한 뒤 고해상도 텍스처를 변형 폭에 맞춰 늘려 그린다;
       크게 늘어난 끝까지 텍스처가 따라가 잘리거나 비지 않는다 */
    const bb = this._bbox(pts);
    const bcx = bb.cx, bcy = bb.cy;
    /* 텍스처는 변형된 실루엣 전체를 덮도록 균일하게 키운다 (방향별로 늘리면
       대각선으로 당길 때 텍스처 타원 밖이 비어 잘린 것처럼 보인다) */
    const sq = clamp((bb.rad / R) * 1.08, 0.92, 3.4);
    const S = this.body ? this.body.w : R * 2.6;

    ctx.save();
    closedSpline(ctx, pts);
    ctx.clip();
    ctx.translate(bcx, bcy);
    ctx.scale(sq, sq);
    ctx.translate(-cx, -cy);
    if (this.body) ctx.drawImage(this.body.canvas, cx - S / 2, cy - S / 2, S, S);
    ctx.restore();

    /* 4) 좁은 스페큘러 — 눌린 방향으로 살짝 흔들린다 (스프링 값 재사용) */
    if (this.spec) {
      let ox = 0, oy = 0, n = 0;
      for (const d of this.dents.values()) { ox += d.x; oy += d.y; n++; }
      if (n) { ox /= n; oy /= n; }
      const wob = clamp(this.maxDisp() / R, 0, 0.5);
      const drift = Math.sin(this.t * 1.1 + this.seed) * 0.004 * R;
      const dx = (ox / R) * R * P.tiltSpec * (0.5 + wob) + drift;
      const dy = (oy / R) * R * P.tiltSpec * (0.4 + wob);
      const pw = this.spec.w, ph = this.spec.h;
      ctx.save();
      closedSpline(ctx, pts);
      ctx.clip();
      ctx.drawImage(this.spec.canvas, cx - R * 0.30 - pw / 2 + dx, cy - R * 0.40 - ph / 2 + dy, pw, ph);
      ctx.restore();
    }

    /* 5) 가장자리 림 — 몸통 안쪽으로만, 위는 서늘한 흰빛·아래는 따뜻한 반사 */
    ctx.save();
    closedSpline(ctx, pts);
    ctx.clip();
    closedSpline(ctx, pts);
    const rim = ctx.createLinearGradient(0, cy - R * 1.06, 0, cy + R * 1.06);
    rim.addColorStop(0, `rgba(255,255,255,${0.50 * P.rim})`);
    rim.addColorStop(0.24, `rgba(255,255,255,${0.18 * P.rim})`);
    rim.addColorStop(0.52, 'rgba(255,255,255,0)');
    rim.addColorStop(0.80, `rgba(255,238,214,${0.24 * P.rim})`);
    rim.addColorStop(0.95, `rgba(255,244,226,${0.42 * P.rim})`);
    rim.addColorStop(1, `rgba(255,246,230,${0.28 * P.rim})`);
    ctx.strokeStyle = rim;
    ctx.lineWidth = P.rim * 3.4;
    ctx.stroke();
    ctx.restore();

    // 딸기 스프링클 (몸통 위, 클립 안)
    if (T.deco === 'sprinkle' && !this.texture) {
      ctx.save();
      closedSpline(ctx, pts);
      ctx.clip();
      this._drawSprinkles(ctx, cx, cy, R);
      ctx.restore();
    }

    // 민트 크림 토핑 — 사진 위에는 얹지 않는다
    if (T.deco === 'cream' && !this.texture) this._drawCream(ctx, cx, cy, R, pts);

    // v1.5.0 2단계 — 찐빵 주름 · 버터 소용돌이 · 발바닥 · 코코아 가루
    if (T.deco === 'steam' && !this.texture) this._drawPleats(ctx, cx, cy, R, pts, T);
    if (T.deco === 'swirl' && !this.texture) this._drawButterSwirl(ctx, cx, cy, R, pts, T);
    if (T.deco === 'paw' && !this.texture) this._drawPawPrint(ctx, cx, cy, R);
    if (T.deco === 'choco' && !this.texture) this._drawChocoDust(ctx, cx, cy, R);

    /* v1.7.1 — 새 디자인 11종의 실루엣 장식 (표면 무늬는 몸통 텍스처에 이미 구워짐) */
    if (T.deco === 'dumpling' && !this.texture) this._drawDumplingPleats(ctx, cx, cy, R, pts, T);
    if (T.deco === 'poop' && !this.texture) this._drawSoftServeTip(ctx, cx, cy, R, pts, T);
    if (T.deco === 'aurora') this._drawAuroraTwinkle(ctx, cx, cy, R, V, pts);

    // 얼굴
    this._drawFace(ctx, cx, cy, R, T, pressed, P);

    // 손 떼며 톡 튀는 반짝임
    if (this.dents.size === 0 && this.blink <= 0 && Math.sin(this.t * 0.7 + this.seed) > 0.985) {
      this._drawSparkle(ctx, cx, cy, R);
    }

    ctx.restore();

    /* 계측 */
    if (t0 && !built) {
      const dt = performance.now() - t0;
      this.drawMs = this.drawMs ? this.drawMs * 0.9 + dt * 0.1 : dt;
      if (this.firstDrawMs === null && this._layoutAt) this.firstDrawMs = performance.now() - this._layoutAt;
    }
  }

  _bbox(pts) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    return { w: maxX - minX, h: maxY - minY, minX, maxX, minY, maxY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, rad: Math.max(...pts.map((p) => Math.hypot(p.x - (minX + maxX) / 2, p.y - (minY + maxY) / 2))) };
  }

  /* ── 아트 레이어 생성 ─────────────────────────────── */
  _ensureArt() {
    const R = this.R;
    if (R < 4 || !this.w) return;
    const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
    const ss = clamp(dpr, 2, 3) * 1.15;   // 텍스처는 화면보다 1.15배 더 촘촘하게

    // 몸통 텍스처는 반지름이 1px 이상 변할 때만 재생성 (리사이즈 중 재생성 폭주 방지)
    const toyKey = `${ART.variant}|${this.theme}|${Math.round(R)}|tex:${this.texture ? this.textureVersion : 'none'}`;
    if (toyKey === this._toyKey) return;

    const t0 = (typeof performance !== 'undefined' ? performance.now() : 0);
    this._toyKey = toyKey;

    {
      const T = this.themeInfo;
      const V = ART.variant;
      /* 접지 그림자 스프라이트 */
      const sw = R * 3.2, sh = R * 1.5;
      this.shadow = this.shadow || createLayer();
      const sctx = resizeLayer(this.shadow, sw, sh, ss);
      this._paintShadow(sctx, sw, sh, T, V);

      /* 몸통 텍스처 — 넓은 바(비누·버터 스틱)는 캔버스를 조금 키워 잘림을 막는다 */
      const S = R * 2.6 * Math.max(1, (this._shapeMax || 1) * 1.06);
      this.body = this.body || createLayer();
      const bctx = resizeLayer(this.body, S, S, ss);
      this._paintBody(bctx, S, T, V, ss);

      /* 스페큘러 스프라이트 */
      const pS = R * 1.05;
      this.spec = this.spec || createLayer();
      const pctx = resizeLayer(this.spec, pS, pS, ss);
      this._paintSpec(pctx, pS, T, V);
    }

    if (t0) {
      this.lastBuildMs = performance.now() - t0;
      this.builds += 1;
    }
    this.justBuilt = true;   // 빌드가 든 프레임은 drawMs 평균에서 뺀다
  }

  _paintShadow(ctx, w, h, T, V) {
    const R = this.R;
    const cx = w / 2, cy = h / 2;
    const P = this._style();
    const dark = mix(T.deep, '#7d5a86', 0.45);

    // 넓게 퍼지는 부드러운 그림자
    ellipseGrad(ctx, cx, cy, R * 1.55, R * 0.36, [
      [0, withAlpha(dark, 0.20)],
      [0.42, withAlpha(dark, 0.13)],
      [0.75, withAlpha(dark, 0.04)],
      [1, withAlpha(dark, 0)],
    ]);
    // 몸통 바로 아래 진한 그림자
    ellipseGrad(ctx, cx, cy + R * 0.02, R * 1.00, R * 0.20, [
      [0, withAlpha(dark, 0.30)],
      [0.55, withAlpha(dark, 0.16)],
      [1, withAlpha(dark, 0)],
    ]);
    // 접지선 — 바닥에 닿는 아주 얇은 어두운 띠
    ellipseGrad(ctx, cx, cy + R * 0.04, R * 0.66, R * 0.075, [
      [0, withAlpha(dark, 0.46)],
      [0.5, withAlpha(dark, 0.20)],
      [1, withAlpha(dark, 0)],
    ]);
    // 바닥에 반사된 따뜻한 빛
    ellipseGrad(ctx, cx, cy + R * 0.20, R * 1.35, R * 0.26, [
      [0, 'rgba(255,222,200,0.22)'],
      [0.6, 'rgba(255,222,200,0.08)'],
      [1, 'rgba(255,222,200,0)'],
    ]);
  }

  _paintBody(ctx, S, T, V, ss) {
    const R = this.R;
    const c = S / 2;
    const P = this._style();
    const deepShade = T.shadow || mix(T.deep, '#c07a88', 0.18);

    ctx.save();
    // 실루엣 클립보다 살짝 크게 칠해 가장자리를 또렷하게 남긴다
    // v1.7.1 — 각진·울뚝한 실루엣(큐브·돌)은 모서리까지 텍스처가 덮어야 한다
    ctx.beginPath();
    ctx.arc(c, c, Math.min(S / 2, R * 1.06 * (this._shapeMax || 1)), 0, TAU);
    ctx.clip();

    /* ① 몸통 기본 그라데이션 */
    let stops;
    if (T.stops) {
      stops = T.stops;                       // v1.7.1 — 테마가 직접 정한 세로 그라데이션
    } else if (V === 'C') {
      stops = [
        [0, saturate(mix(T.c1, T.c2, 0.45), 0.30)],
        [0.16, saturate(T.c2, 0.55)],
        [0.48, saturate(mix(T.c3, T.c2, 0.25), 0.60)],
        [0.80, saturate(mix(T.c3, T.deep, 0.45), 0.55)],
        [1, saturate(mix(T.deep, T.c3, 0.25), 0.45)],
      ];
    } else if (V === 'B') {
      // 상단 크림 비중을 3~4% 줄여 테마 색(복숭아 등)이 더 살게
      const cream = P.cream ?? 1;
      stops = [
        [0, mix(T.c1, '#fffdf6', 0.62 * cream)],
        [0.22, mix(T.c2, '#fff2e0', 0.40 * cream)],
        [0.56, T.c3],
        [0.82, saturate(mix(T.c3, T.deep, 0.42), 0.14)],
        [1, saturate(mix(T.c3, T.deep, 0.66), 0.10)],
      ];
    } else {
      stops = [
        [0, T.c1],
        [0.20, T.c2],
        [0.52, T.c3],
        [0.80, mix(T.c3, T.deep, 0.40)],
        [1, mix(T.c3, T.deep, 0.80)],
      ];
    }
    const g = ctx.createLinearGradient(0, c - R * 1.06, 0, c + R * 1.06);
    for (const [p, col] of stops) g.addColorStop(p, col);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);

    /* ①-c v1.7.1 — 테마 표면 무늬 (구멍·씨·캐러멜·소용돌이·자갈 …)를 몸통에 굽는다 */
    if (T.surface && !this.texture) {
      /* v1.7.2 — 비누·수박·버터 스틱·감자빵 표면은 squishySurface2.js 가 맡는다 */
      if (!paintSurface2(ctx, c, R, T)) paintSurface(ctx, c, R, T);
    }

    /* ①-b 사진 질감 (v1.3.8) — 원형·페더 마스크된 사진을 구 전체에 부드럽게 얹는다.
       아래 ②~⑪ 입체 광과 그늘은 사진 위에 그대로 쌓여 쫀득한 공 모양을 유지한다. */
    if (this.texture) {
      ctx.save();
      ctx.globalAlpha = 0.94;
      ctx.drawImage(this.texture, c - R, c - R, R * 2, R * 2);
      ctx.restore();
      // 사진 가장자리를 테마 색과 잇는 부드러운 블렌드
      const edge = ctx.createRadialGradient(c, c, R * 0.60, c, c, R * 1.03);
      edge.addColorStop(0, withAlpha(T.c2, 0));
      edge.addColorStop(0.66, withAlpha(T.c2, 0.12));
      edge.addColorStop(0.88, withAlpha(T.c3, 0.30));
      edge.addColorStop(1, withAlpha(T.c3, 0.46));
      ctx.fillStyle = edge;
      ctx.fillRect(c - R * 1.1, c - R * 1.1, R * 2.2, R * 2.2);
      // 사진 위 아주 얕은 접지 그늘 — 바닥에 앉은 느낌
      ellipseGrad(ctx, c, c + R * 1.02, R * 1.0, R * 0.46, [
        [0, withAlpha(deepShade, 0.16)],
        [0.6, withAlpha(deepShade, 0.07)],
        [1, withAlpha(deepShade, 0)],
      ]);
    }

    /* ② 좌상단 키 라이트 — 구의 밝은 면 */
    ellipseGrad(ctx, c - R * 0.30, c - R * 0.42, R * 1.08, R * 1.00, [
      [0, 'rgba(255,255,255,0.20)'],
      [0.40, 'rgba(255,255,255,0.08)'],
      [0.76, 'rgba(255,255,255,0.02)'],
      [1, 'rgba(255,255,255,0)'],
    ]);

    /* ③ 우하단 폼 셰이도우 — 둥근 입체 */
    ellipseGrad(ctx, c + R * 0.38, c + R * 0.42, R * 1.42, R * 1.32, [
      [0, withAlpha(deepShade, P.form)],
      [0.34, withAlpha(deepShade, P.form * 0.72)],
      [0.60, withAlpha(deepShade, P.form * 0.34)],
      [0.82, withAlpha(deepShade, P.form * 0.10)],
      [1, withAlpha(deepShade, 0)],
    ]);

    /* ④ 바닥 쪽 부드러운 그늘 — 몸이 바닥에 앉는 느낌 */
    ellipseGrad(ctx, c, c + R * 1.06, R * 1.10, R * 0.52, [
      [0, withAlpha(deepShade, P.form * 0.55)],
      [0.45, withAlpha(deepShade, P.form * 0.26)],
      [0.78, withAlpha(deepShade, P.form * 0.06)],
      [1, withAlpha(deepShade, 0)],
    ]);

    /* ⑤ 환경 반사 띠 (B·C): 위는 차가운 흰빛, 아래는 따뜻한 살구빛 */
    if (P.band) {
      let band = ctx.createLinearGradient(0, c - R * 0.86, 0, c - R * 0.18);
      band.addColorStop(0, 'rgba(226,240,255,0)');
      band.addColorStop(0.30, `rgba(230,242,255,${0.40 * P.env})`);
      band.addColorStop(0.52, `rgba(255,255,255,${0.30 * P.env})`);
      band.addColorStop(0.80, 'rgba(255,255,255,0)');
      band.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = band;
      ctx.fillRect(0, c - R * 0.86, S, R * 0.68);

      band = ctx.createLinearGradient(0, c + R * 0.30, 0, c + R * 0.92);
      band.addColorStop(0, 'rgba(255,206,172,0)');
      band.addColorStop(0.42, `rgba(255,198,160,${0.34 * P.env})`);
      band.addColorStop(0.66, `rgba(255,232,208,${0.24 * P.env})`);
      band.addColorStop(1, 'rgba(255,206,172,0)');
      ctx.fillStyle = band;
      ctx.fillRect(0, c + R * 0.30, S, R * 0.62);
    }

    /* ⑥ 표면 아래 산란(SSS) — 가장자리가 따뜻하게 비친다 */
    const sssCol = mix(T.c2, '#ffe6d6', 0.55);
    const sss = ctx.createRadialGradient(c, c + R * 0.10, R * 0.54, c, c + R * 0.10, R * 1.09);
    sss.addColorStop(0, withAlpha(sssCol, 0));
    sss.addColorStop(0.60, withAlpha(sssCol, 0.07 * P.sss));
    sss.addColorStop(0.88, withAlpha(sssCol, 0.20 * P.sss));
    sss.addColorStop(1, withAlpha(sssCol, 0.34 * P.sss));
    ctx.fillStyle = sss;
    ctx.fillRect(0, 0, S, S);

    /* ⑦ 바닥 반사광 (bounce light) — 아래에서 올라오는 따뜻한 빛 */
    ellipseGrad(ctx, c, c + R * 1.30, R * 1.00, R * 0.52, [
      [0, `rgba(255,248,236,${P.bounce * 0.55})`],
      [0.34, `rgba(255,240,224,${P.bounce * 0.34})`],
      [0.66, `rgba(255,240,224,${P.bounce * 0.10})`],
      [1, 'rgba(255,240,224,0)'],
    ]);

    /* ⑧ 젤리 가장자리 투과 (B·C) — 부드러운 안쪽 광 */
    if (P.jelly > 0) {
      const jg = ctx.createRadialGradient(c, c + R * 0.06, R * 0.70, c, c + R * 0.06, R * 1.04);
      jg.addColorStop(0, 'rgba(255,255,255,0)');
      jg.addColorStop(0.72, `rgba(255,255,255,${0.10 * P.jelly})`);
      jg.addColorStop(0.92, withAlpha(mix(T.c1, '#ffffff', 0.6), 0.30 * P.jelly));
      jg.addColorStop(1, withAlpha(mix(T.c1, '#fff4e8', 0.5), 0.05 * P.jelly));
      ctx.fillStyle = jg;
      ctx.fillRect(0, 0, S, S);
    }

    /* ⑨ 접지 앰비언트 오클루전 — 바닥에 닿는 아주 얇은 어두운 띠 */
    const ao = ctx.createLinearGradient(0, c + R * 0.93, 0, c + R * 1.03);
    ao.addColorStop(0, withAlpha(deepShade, 0));
    ao.addColorStop(0.7, withAlpha(deepShade, P.ao * 0.45));
    ao.addColorStop(1, withAlpha(deepShade, P.ao));
    ctx.fillStyle = ao;
    ctx.fillRect(0, c + R * 0.93, S, R * 0.17);

    /* ⑩ 가장자리 안쪽 오클루전 — 아래 테두리 바로 안쪽이 살짝 가라앉는다 */
    const edgeShade = ctx.createLinearGradient(0, c + R * 0.30, 0, c + R * 1.0);
    edgeShade.addColorStop(0, withAlpha(deepShade, 0));
    edgeShade.addColorStop(0.6, withAlpha(deepShade, 0.05));
    edgeShade.addColorStop(1, withAlpha(deepShade, 0.12));
    ctx.strokeStyle = edgeShade;
    ctx.lineWidth = R * 0.075;
    ctx.beginPath();
    ctx.arc(c, c, R * 0.965, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.stroke();

    /* ⑩ 바닥에서 반사된 두 번째 하이라이트 (오른쪽 아래) */    ctx.save();
    ctx.translate(c + R * 0.34, c + R * 0.72);
    ctx.rotate(0.55);
    ellipseGrad(ctx, 0, 0, R * 0.30, R * 0.10, [
      [0, `rgba(255,250,240,${0.30 * P.bounce})`],
      [0.5, `rgba(255,244,230,${0.14 * P.bounce})`],
      [1, 'rgba(255,244,230,0)'],
    ]);
    ctx.restore();

    /* ⑪ 큰 부드러운 하이라이트 — 말랑한 표면의 넓은 광택 */
    ctx.save();
    ctx.translate(c - R * 0.30, c - R * 0.40);
    ctx.rotate(-0.52);
    const hg = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.34);
    hg.addColorStop(0, `rgba(255,255,255,${0.34 * P.gloss})`);
    hg.addColorStop(0.44, `rgba(255,255,255,${0.18 * P.gloss})`);
    hg.addColorStop(0.76, 'rgba(255,255,255,0.04)');
    hg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.ellipse(0, 0, R * 0.29, R * 0.18, 0, 0, TAU);
    ctx.fill();
    ctx.restore();

    /* ⑭ 내부 기포 (C) — 표면 아래에 잠긴 작은 공기방울 */
    if (P.bubbles) {
      const rnd = mulberry(4242 + this.theme * 13);
      for (let i = 0; i < P.bubbles; i++) {
        const a = Math.PI * (0.18 + rnd() * 0.64);
        const d = (0.50 + rnd() * 0.20) * R;
        const bx = c + Math.cos(a) * d;
        const by = c + Math.sin(a) * d + R * 0.06;
        const br = R * (0.040 + rnd() * 0.030);
        ctx.save();
        ctx.translate(bx, by);
        // 몸체 — 아주 옅은 흰
        ellipseGrad(ctx, 0, 0, br, br, [
          [0, 'rgba(255,255,255,0.03)'],
          [0.70, 'rgba(255,255,255,0.07)'],
          [0.94, 'rgba(255,255,255,0.16)'],
          [1, 'rgba(255,255,255,0)'],
        ]);
        // 테두리
        ctx.strokeStyle = 'rgba(255,255,255,0.32)';
        ctx.lineWidth = Math.max(0.6, br * 0.13);
        ctx.beginPath();
        ctx.arc(0, 0, br * 0.90, 0, TAU);
        ctx.stroke();
        // 안쪽 반사 — 위쪽 왼편 초승달
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = Math.max(0.6, br * 0.16);
        ctx.beginPath();
        ctx.arc(0, 0, br * 0.90, Math.PI * 1.05, Math.PI * 1.45);
        ctx.stroke();
        ctx.restore();
      }
    }

    /* ⑭ 미세 파우더 그레인 */
    const tile = grainTile({
      size: 160,
      cell: clamp(Math.round(ss * 1.35), 2, 8),
      seed: 21 + this.theme * 7,
    });
    grainOver(ctx, tile, P.grain, 'overlay');

    ctx.restore();
  }

  /** 검증용 — 텍스처가 실제로 몸통 레이어에 구워졌는지 */
  textureInfo() {
    return {
      active: !!this.texture,
      version: this.textureVersion,
      name: this.textureName,
      built: (this._toyKey || '').includes('tex:'),
      key: this._toyKey,
    };
  }

  _paintSpec(ctx, s, T, V) {
    const R = this.R;
    const c = s / 2;
    const P = this._style();

    ctx.save();
    ctx.translate(c, c);
    ctx.rotate(-0.52);

    // 창문형 스페큘러 — 좁고 또렷한 반사
    ellipseGrad(ctx, 0, 0, R * 0.145 * P.spec, R * 0.072 * P.spec, [
      [0, 'rgba(255,255,255,0.98)'],
      [0.42, 'rgba(255,255,255,0.94)'],
      [0.66, 'rgba(255,255,255,0.62)'],
      [0.85, 'rgba(255,255,255,0.16)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    // 옆의 작은 점광
    ellipseGrad(ctx, R * 0.185, R * 0.010, R * 0.038 * P.spec, R * 0.032 * P.spec, [
      [0, 'rgba(255,255,255,0.66)'],
      [0.55, 'rgba(255,255,255,0.24)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    // 아주 옅은 주변 광휘
    ellipseGrad(ctx, 0, 0, R * 0.30, R * 0.18, [
      [0, `rgba(255,255,255,${0.14 * P.gloss})`],
      [0.55, 'rgba(255,255,255,0.04)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    // C: 캔디처럼 넓고 밝은 젖은 광택
    if (P.wetGloss) {
      ellipseGrad(ctx, -R * 0.02, -R * 0.02, R * 0.40, R * 0.22, [
        [0, 'rgba(255,255,255,0.34)'],
        [0.42, 'rgba(255,255,255,0.18)'],
        [0.72, 'rgba(255,255,255,0.05)'],
        [1, 'rgba(255,255,255,0)'],
      ]);
    }

    ctx.restore();
  }

  /* ── v1.5.0 2단계 표면 디테일 ──────────────────────── */

  /* 찐빵 — 꼭대기에서 방사하는 주름과 고운 밀가루 가루 */
  _drawPleats(ctx, cx, cy, R, pts, T) {
    const top = pts.reduce((a, b) => (b.y < a.y ? b : a), pts[0]);
    const bx = (top.x + cx) / 2;
    const by = top.y + R * 0.05;
    ctx.save();
    ctx.strokeStyle = rgba(mix(T.deep, '#ffffff', 0.25), 0.55);
    ctx.lineWidth = Math.max(1.4, R * 0.028);
    ctx.lineCap = 'round';
    for (let i = -4; i <= 4; i++) {
      const a = -Math.PI / 2 + i * 0.20;
      ctx.beginPath();
      ctx.moveTo(bx + Math.cos(a) * R * 0.30, by + Math.sin(a) * R * 0.26);
      ctx.quadraticCurveTo(bx + Math.cos(a) * R * 0.52, by + Math.sin(a) * R * 0.12, bx + Math.cos(a) * R * 0.40, by - R * 0.02);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.ellipse(bx, by - R * 0.04, R * 0.10, R * 0.07, 0, 0, TAU);
    ctx.fill();
    // 밀가루 가루
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    const rnd = mulberry(4411 + this.theme * 17);
    for (let i = 0; i < 26; i++) {
      const a = rnd() * TAU, d = Math.sqrt(rnd()) * R * 0.82;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.88, R * (0.006 + rnd() * 0.012), 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  /* 버터 — 위쪽에 한 번 휘돌아 올라간 크림 리본 */
  _drawButterSwirl(ctx, cx, cy, R, pts, T) {
    const top = pts.reduce((a, b) => (b.y < a.y ? b : a), pts[0]);
    const bx = (top.x + cx) / 2;
    const by = top.y + R * 0.10;
    ctx.save();
    // 리본 그림자
    ellipseGrad(ctx, bx + R * 0.03, by + R * 0.10, R * 0.34, R * 0.12, [
      [0, 'rgba(150,110,50,0.18)'], [1, 'rgba(150,110,50,0)'],
    ]);
    ctx.beginPath();
    ctx.moveTo(bx - R * 0.30, by + R * 0.06);
    ctx.bezierCurveTo(bx - R * 0.34, by - R * 0.18, bx + R * 0.10, by - R * 0.22, bx + R * 0.06, by - R * 0.02);
    ctx.bezierCurveTo(bx + R * 0.02, by + R * 0.10, bx - R * 0.14, by + R * 0.10, bx - R * 0.16, by + R * 0.02);
    const g = ctx.createLinearGradient(bx, by - R * 0.2, bx, by + R * 0.1);
    g.addColorStop(0, '#fffef6');
    g.addColorStop(1, '#ffe6a8');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = Math.max(1, R * 0.014);
    ctx.stroke();
    ctx.restore();
  }

  /* 고양이 발바닥 — 몸통 아래쪽에 도장처럼 찍힌 자국 */
  _drawPawPrint(ctx, cx, cy, R) {
    ctx.save();
    const px = cx, py = cy + R * 0.66;
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#f28fa6';
    ctx.beginPath();
    ctx.ellipse(px, py + R * 0.10, R * 0.16, R * 0.12, 0, 0, TAU);
    ctx.fill();
    for (const [ox, k] of [[-0.24, 0.06], [-0.08, 0.062], [0.08, 0.062], [0.24, 0.06]]) {
      ctx.beginPath();
      ctx.ellipse(px + ox * R, py - R * 0.08, R * k, R * k * 0.9, 0, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(px - R * 0.04, py + R * 0.06, R * 0.06, R * 0.03, -0.3, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /* 초코 크림빵 — 코코아 가루와 초코칩 */
  _drawChocoDust(ctx, cx, cy, R) {
    ctx.save();
    const rnd = mulberry(5522 + this.theme * 23);
    ctx.fillStyle = 'rgba(255,250,240,0.45)';
    for (let i = 0; i < 26; i++) {
      const a = rnd() * TAU, d = Math.sqrt(rnd()) * R * 0.86;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.88, R * (0.008 + rnd() * 0.014), 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(58,38,24,0.72)';
    for (let i = 0; i < 9; i++) {
      const a = rnd() * TAU, d = Math.sqrt(rnd()) * R * 0.78;
      const s = R * (0.022 + rnd() * 0.020);
      ctx.save();
      ctx.translate(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.86);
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
  }

  /* ── v1.7.1 추가 디자인 장식 ──────────────────────── */

  /* 만두 슬라임 — 꼭대기를 여민 자리(앞쪽 이음선)와 매듭, 그 아래로 늘어진 살 */
  _drawDumplingPleats(ctx, cx, cy, R, pts, T) {
    const top = pts.reduce((a, b) => (b.y < a.y ? b : a), pts[0]);
    const ax = (top.x + cx) / 2;
    const ay = top.y + R * 0.075;
    const deep = T.deep;
    const rgy = ay + R * 0.34;
    const rx = R * 0.56;
    const ry = R * 0.20;
    const ringAt = (th, k = 1) => {
      const wob = 1 + 0.030 * Math.sin(th * 6 + 0.4);
      return [ax + Math.cos(th) * rx * wob * k, rgy + Math.sin(th) * ry * wob * k];
    };
    ctx.save();
    closedSpline(ctx, pts);
    ctx.clip();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 앞쪽 이음선 — 반원 호로만 그어 '판'이 아니라 '여민 자국'으로 보이게
    const A0 = 0.10 * Math.PI;
    const A1 = 0.90 * Math.PI;
    for (const [k, col, wd, dy] of [
      [1.00, rgba(mix(deep, '#8f4258', 0.25), 0.30), 0.028, 0],
      [0.96, 'rgba(255,255,255,0.40)', 0.020, -R * 0.012],
    ]) {
      ctx.beginPath();
      const [sx, sy] = ringAt(A0, k);
      ctx.moveTo(sx, sy + dy);
      for (let i = 1; i <= 30; i++) {
        const [x, y] = ringAt(A0 + ((A1 - A0) * i) / 30, k);
        ctx.lineTo(x, y + dy);
      }
      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(1.2, R * wd);
      ctx.stroke();
    }

    // 이음선에서 위(매듭)로 모인 주름 — 부드러운 골
    for (let i = 0; i < 7; i++) {
      const th = A0 + 0.06 + (i / 6) * (A1 - A0 - 0.12);
      const [x0, y0] = ringAt(th, 1.0);
      const x1 = ax + Math.cos(th) * rx * 0.34;
      const y1 = ay + R * 0.10;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo((x0 + x1) / 2 + (x1 - x0) * 0.05, (y0 + y1) / 2, x1, y1);
      ctx.strokeStyle = rgba(deep, 0.15);
      ctx.lineWidth = Math.max(1.4, R * 0.040);
      ctx.stroke();
    }

    // 이음선 아래로 늘어진 살 — 짧은 골
    for (let i = 0; i < 6; i++) {
      const th = A0 + 0.12 + (i / 5) * (A1 - A0 - 0.24);
      const [x0, y0] = ringAt(th, 1.02);
      const x1 = ax + Math.cos(th) * rx * 1.30;
      const y1 = rgy + Math.sin(th) * ry * 2.35;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + R * 0.03, x1, y1);
      ctx.strokeStyle = rgba(deep, 0.11);
      ctx.lineWidth = Math.max(1.4, R * 0.040);
      ctx.stroke();
    }

    // 매듭 아래 그림자
    ellipseGrad(ctx, ax, ay + R * 0.05, R * 0.24, R * 0.10, [
      [0, rgba(deep, 0.22)],
      [0.6, rgba(deep, 0.08)],
      [1, rgba(deep, 0)],
    ]);
    // 꼭대기 매듭
    const kg = ctx.createRadialGradient(ax - R * 0.035, ay - R * 0.045, R * 0.01, ax, ay, R * 0.14);
    kg.addColorStop(0, '#fffdfd');
    kg.addColorStop(0.6, '#ffe7ed');
    kg.addColorStop(1, mix(T.c3, '#ffffff', 0.40));
    ctx.fillStyle = kg;
    ctx.beginPath();
    ctx.ellipse(ax, ay, R * 0.125, R * 0.092, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba(deep, 0.16);
    ctx.lineWidth = Math.max(1, R * 0.010);
    ctx.stroke();
    ellipseGrad(ctx, ax - R * 0.038, ay - R * 0.036, R * 0.060, R * 0.035, [
      [0, 'rgba(255,255,255,0.95)'],
      [0.6, 'rgba(255,255,255,0.32)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    ctx.restore();
  }

  /* 똥 — 꼭대기의 소프트아이스크림 꼬리 */
  _drawSoftServeTip(ctx, cx, cy, R, pts, T) {
    const top = pts.reduce((a, b) => (b.y < a.y ? b : a), pts[0]);
    const tx = (top.x + cx) / 2;
    const ty = top.y;
    ctx.save();
    // 꼬리 몸통 — 밑은 넓고 끝은 뾰족하게 말린다
    ctx.beginPath();
    ctx.moveTo(tx - R * 0.24, ty + R * 0.10);
    ctx.bezierCurveTo(tx - R * 0.22, ty - R * 0.12, tx - R * 0.04, ty - R * 0.29, tx + R * 0.12, ty - R * 0.26);
    ctx.bezierCurveTo(tx + R * 0.24, ty - R * 0.23, tx + R * 0.21, ty - R * 0.12, tx + R * 0.12, ty - R * 0.08);
    ctx.bezierCurveTo(tx + R * 0.06, ty - R * 0.06, tx + R * 0.02, ty - R * 0.03, tx + R * 0.06, ty + R * 0.10);
    ctx.closePath();
    const g = ctx.createLinearGradient(tx - R * 0.16, ty - R * 0.28, tx + R * 0.12, ty + R * 0.08);
    g.addColorStop(0, T.c2);
    g.addColorStop(0.55, T.c3);
    g.addColorStop(1, T.deep);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,236,214,0.30)';
    ctx.lineWidth = Math.max(1, R * 0.011);
    ctx.stroke();
    // 꼬리 뿌리의 그늘
    ellipseGrad(ctx, tx, ty + R * 0.05, R * 0.20, R * 0.07, [
      [0, 'rgba(74,40,20,0.32)'],
      [1, 'rgba(74,40,20,0)'],
    ]);
    // 끝의 밝은 점
    ellipseGrad(ctx, tx + R * 0.09, ty - R * 0.20, R * 0.075, R * 0.045, [
      [0, 'rgba(255,240,220,0.70)'],
      [1, 'rgba(255,240,220,0)'],
    ]);
    ctx.restore();
  }

  /* 오로라 — 표면에서 천천히 반짝이는 별 */
  _drawAuroraTwinkle(ctx, cx, cy, R, V, pts) {
    const P = this._style();
    const stars = [[-0.52, -0.30, 1.0], [0.46, -0.46, 0.75], [0.30, 0.52, 0.85], [-0.34, 0.46, 0.6]];
    ctx.save();
    closedSpline(ctx, pts);
    ctx.clip();
    ctx.lineCap = 'round';
    stars.forEach(([ox, oy, k], i) => {
      const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(this.t * 1.6 + i * 1.7 + this.seed));
      const x = cx + ox * R, y = cy + oy * R;
      const s = R * 0.055 * k * (0.85 + 0.15 * pulse);
      ctx.strokeStyle = `rgba(255,255,255,${0.55 * pulse * P.gloss})`;
      ctx.lineWidth = Math.max(1, R * 0.011);
      ctx.beginPath();
      ctx.moveTo(x - s, y); ctx.lineTo(x + s, y);
      ctx.moveTo(x, y - s); ctx.lineTo(x, y + s);
      ctx.stroke();
      ellipseGrad(ctx, x, y, s * 0.55, s * 0.55, [
        [0, `rgba(255,255,255,${0.5 * pulse})`],
        [1, 'rgba(255,255,255,0)'],
      ]);
    });
    ctx.restore();
  }

  _drawEars(ctx, pts, T) {
    const idx = [Math.round(N * 0.14), Math.round(N * 0.86)];
    for (const i of idx) {
      const p = pts[i % N];
      const ang = Math.atan2(p.y - this.cy, p.x - this.cx);
      const ex = p.x - Math.cos(ang) * this.R * 0.06;
      const ey = p.y - Math.sin(ang) * this.R * 0.06;
      const er = this.R * 0.29;
      const g = ctx.createRadialGradient(ex - er * 0.3, ey - er * 0.35, er * 0.1, ex, ey, er * 1.1);
      g.addColorStop(0, T.c2);
      g.addColorStop(0.62, T.c3);
      g.addColorStop(1, T.deep);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(ex, ey, er, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = rgba(T.cheek, 0.45);
      ctx.beginPath();
      ctx.arc(ex - Math.cos(ang) * er * 0.15, ey - Math.sin(ang) * er * 0.15, er * 0.5, 0, TAU);
      ctx.fill();
    }
  }

  _drawCream(ctx, cx, cy, R, pts) {
    const top = pts.reduce((a, b) => (b.y < a.y ? b : a), pts[0]);
    const bx = (top.x + cx) / 2, by = top.y + R * 0.02;
    const V = ART.variant;
    const P = this._style();
    ctx.save();

    // 몸통에 드리우는 그림자
    ellipseGrad(ctx, bx + R * 0.02, by + R * 0.05, R * 0.40, R * 0.13, [
      [0, 'rgba(96,130,116,0.13)'],
      [0.6, 'rgba(96,130,116,0.05)'],
      [1, 'rgba(96,130,116,0)'],
    ]);

    // 크림 몸통 — 살짝 민트빛이 도는 흰색
    const body = ctx.createLinearGradient(bx - R * 0.1, by - R * 0.34, bx + R * 0.1, by + R * 0.2);
    body.addColorStop(0, '#ffffff');
    body.addColorStop(0.55, '#f5fffb');
    body.addColorStop(1, '#dff3ea');
    const mound = (x, y, rx, ry) => {
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
      ctx.fill();
    };
    ctx.fillStyle = body;
    mound(bx, by, R * 0.31, R * 0.155);
    // 봉우리 세 개
    const bumps = [[-0.17, -0.07, 0.125], [0.03, -0.12, 0.135], [0.20, -0.05, 0.11]];
    for (const [ox, oy, br] of bumps) mound(bx + R * ox, by + R * oy, R * br, R * br * 0.92);
    // 꼭대기 — 부드러운 봉우리 하나 더
    mound(bx + R * 0.01, by - R * 0.20, R * 0.085, R * 0.08);

    // 봉우리 음영 — 아래쪽을 살짝 가라앉혀 입체로
    ctx.globalCompositeOperation = 'source-atop';
    ellipseGrad(ctx, bx + R * 0.04, by + R * 0.22, R * 0.40, R * 0.22, [
      [0, 'rgba(150,196,178,0.34)'],
      [0.6, 'rgba(150,196,178,0.12)'],
      [1, 'rgba(150,196,178,0)'],
    ]);
    ctx.globalCompositeOperation = 'source-over';

    // 윤기
    ellipseGrad(ctx, bx - R * 0.18, by - R * 0.14, R * 0.13, R * 0.07, [
      [0, 'rgba(255,255,255,0.95)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    ellipseGrad(ctx, bx + R * 0.16, by - R * 0.08, R * 0.10, R * 0.05, [
      [0, `rgba(255,255,255,${0.8 * P.gloss})`],
      [1, 'rgba(255,255,255,0)'],
    ]);
    ctx.restore();
  }

  _drawLeaf(ctx, pts) {
    const R = this.R;
    const top = pts.reduce((a, b) => (b.y < a.y ? b : a), pts[0]);
    ctx.save();
    ctx.translate(top.x + R * 0.04, top.y + R * 0.02);
    ctx.rotate(-0.25);
    const g = ctx.createLinearGradient(0, -R * 0.2, 0, R * 0.1);
    g.addColorStop(0, '#c4ebc0');
    g.addColorStop(1, '#8fcf9e');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(-R * 0.085, -R * 0.02, R * 0.135, R * 0.062, 0.42, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#a9dcae';
    ctx.beginPath();
    ctx.ellipse(R * 0.075, -R * 0.035, R * 0.115, R * 0.055, -0.5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  _drawSprinkles(ctx, cx, cy, R) {
    ctx.save();
    for (const s of this.sparkle) {
      ctx.save();
      ctx.translate(cx + s.x, cy + s.y);
      ctx.rotate(s.rot);
      ctx.fillStyle = s.c;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(-s.len / 2, -1.2, s.len, 2.4, 1.2) : ctx.rect(-s.len / 2, -1.2, s.len, 2.4);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  _drawFace(ctx, cx, cy, R, T, pressed, P = ART_STYLE.A) {
    const ey = cy + R * 0.02;
    const ex = R * 0.29;
    const squint = pressed > 0.18;
    const blink = this.blink > 0.55;

    ctx.save();
    // v1.3.7 — 몸통이 가로로 늘어나면 눈·입도 살짝 따라 늘어나고 당긴 쪽으로 기운다
    const fs = this._faceStretch();
    if (fs.sx !== 1 || fs.sy !== 1 || fs.dx || fs.dy) {
      ctx.translate(cx + fs.dx, cy + fs.dy);
      ctx.scale(fs.sx, fs.sy);
      ctx.translate(-cx, -cy);
    }
    ctx.lineCap = 'round';
    ctx.strokeStyle = T.eye;
    ctx.fillStyle = T.eye;

    for (const s of [-1, 1]) {
      const x = cx + s * ex;
      // v1.7.1 — 어두운 몸통(돌)에서 눈이 묻히지 않게 뒤에 밝은 테
      if (T.eyeHalo) {
        ellipseGrad(ctx, x, ey, R * 0.098, R * 0.112, [
          [0, 'rgba(255,255,255,0.38)'],
          [0.62, 'rgba(255,255,255,0.14)'],
          [1, 'rgba(255,255,255,0)'],
        ]);
      }
      if (squint) {
        ctx.lineWidth = R * 0.045;
        ctx.beginPath();
        ctx.arc(x, ey + R * 0.035, R * 0.075, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      } else if (blink) {
        ctx.lineWidth = R * 0.04;
        ctx.beginPath();
        ctx.moveTo(x - R * 0.06, ey);
        ctx.quadraticCurveTo(x, ey + R * 0.028, x + R * 0.06, ey);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.ellipse(x, ey, R * 0.057, R * 0.068, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.beginPath();
        ctx.ellipse(x - R * 0.017, ey - R * 0.024, R * 0.02, R * 0.02, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = T.eye;
      }
    }

    // 볼 — 방사형 그라데이션 (B·C는 조금 더 촉촉하게)
    for (const s of [-1, 1]) {
      const bx = cx + s * R * 0.42, by = ey + R * 0.13;
      const rr = R * 0.155;
      ellipseGrad(ctx, bx, by, rr, rr * 0.72, [
        [0, rgba(T.cheek, 0.72 * P.cheek)],
        [0.45, rgba(T.cheek, 0.42 * P.cheek)],
        [0.78, rgba(T.cheek, 0.12 * P.cheek)],
        [1, rgba(T.cheek, 0)],
      ]);
      if (P.cheek > 0.85) {
        ellipseGrad(ctx, bx - R * 0.035, by - R * 0.03, R * 0.055, R * 0.035, [
          [0, 'rgba(255,255,255,0.30)'],
          [1, 'rgba(255,255,255,0)'],
        ]);
      }
    }

    // 입
    ctx.strokeStyle = T.eye;
    ctx.lineWidth = R * 0.032;
    if (squint) {
      ctx.fillStyle = rgba(T.eye, 0.85);
      ctx.beginPath();
      ctx.ellipse(cx, ey + R * 0.19, R * 0.055, R * 0.045, 0, 0, TAU);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(cx - R * 0.05, ey + R * 0.155);
      ctx.quadraticCurveTo(cx, ey + R * 0.21, cx + R * 0.05, ey + R * 0.155);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawSparkle(ctx, cx, cy, R) {
    const p = (Math.sin(this.t * 0.7 + this.seed) - 0.985) / 0.015;
    const a = Math.min(1, Math.max(0, p));
    const x = cx + R * 0.72, y = cy - R * 0.68;
    ctx.save();
    ctx.globalAlpha = a * 0.9;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 7, y); ctx.lineTo(x + 7, y);
    ctx.moveTo(x, y - 7); ctx.lineTo(x, y + 7);
    ctx.stroke();
    ctx.restore();
  }

  /* 렌더 계측 (진단용) */
  _faceStretch() {
    const e = clamp(this.elong || 0, 0, 1.4);
    if (e < 0.05) return { sx: 1, sy: 1, dx: 0, dy: 0 };
    let ux = 0, uy = 0, n = 0;
    for (const d of this.dents.values()) {
      const pl = Math.hypot(d.pullX, d.pullY);
      if (pl > this.R * 0.03) { ux += d.pullX / pl; uy += d.pullY / pl; n++; }
    }
    if (n) { ux /= n; uy /= n; }
    const k = Math.min(1, e);
    const sx = 1 + 0.13 * k * (0.55 + 0.45 * Math.abs(ux));
    const sy = 1 - 0.07 * k * (0.55 + 0.45 * Math.abs(ux));
    return { sx, sy, dx: ux * this.R * 0.05 * k, dy: uy * this.R * 0.035 * k };
  }

  /* 렌더 계측 (진단용) */
  artPerf() {
    return {
      variant: ART.get(),
      theme: this.themeInfo.id,
      canvas: [Math.round(this.w), Math.round(this.h)],
      R: Math.round(this.R),
      builds: this.builds,
      lastBuildMs: Math.round(this.lastBuildMs * 100) / 100,
      drawMs: Math.round(this.drawMs * 100) / 100,
      firstDrawMs: this.firstDrawMs === null ? null : Math.round(this.firstDrawMs * 100) / 100,
      layerPx: this.body ? [this.body.canvas.width, this.body.canvas.height] : null,
    };
  }

  debug() {
    const bb = this._bbox(this.pts);
    let pull = 0;
    for (const d of this.dents.values()) pull = Math.max(pull, Math.hypot(d.pullX, d.pullY));
    let reach = 0;
    for (const p of this.pts) reach = Math.max(reach, Math.hypot(p.x, p.y));
    return {
      type: 'squishy',
      theme: this.themeInfo.id,
      art: ART.get(),
      pressed: +this.pressedAmount().toFixed(3),
      dents: this.dents.size,
      maxDisp: +this.maxDisp().toFixed(2),
      stretch: +(pull / (this.R || 1)).toFixed(3),
      pullPx: +pull.toFixed(1),
      reach: +(reach / (this.R || 1)).toFixed(2),
      extent: [Math.round(bb.minX), Math.round(bb.maxX), Math.round(bb.minY), Math.round(bb.maxY)],
      span: [+(bb.w / (2 * this.R)).toFixed(2), +(bb.h / (2 * this.R)).toFixed(2)],
      clipped: !!this.clipped,
      points: this.pts.length,
      /* v1.7.2 — 쉬는 실루엣 진단: 프로필 이름과 각도별 반지름(반지름 대비) */
      shape: this._shapeKey || '',
      shapeRadii: this.pts.map((pt) => +(Math.hypot(pt.x, pt.y) / (this.R || 1)).toFixed(3)),
      R: Math.round(this.R),
      presses: this.pressCount,
      face: (() => { const f = this._faceStretch(); return [+f.sx.toFixed(3), +f.sy.toFixed(3)]; })(),
    };
  }
}
