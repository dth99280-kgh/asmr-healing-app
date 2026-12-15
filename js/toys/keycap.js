/* keycap.js — 키캡: 2.5D 아티산 키캡 패드 + 스위치별 타건음 */

import {
  roundRect, softShadow, rgba, shade, clamp,
  createLayer, resizeLayer, ART,
} from '../draw.js';
import { KEYCAP_SPECIALS, KEYCAP_PART_UNITS } from './keycapSpecials.js';
import { emit } from './act.js';
import {
  spriteMode, sprite, spriteOK, drawSprite, SPRITE_KEYS, wholePart, SPRITE_IDS, spriteBounds,
} from './art.js';

const TAU = Math.PI * 2;

/* 플라스틱 키캡 재질 — 시안별 연출 강도 */
const KEY_STYLE = {
  A: { spec: 0.55, topRefl: 0.55, step: 0.55, side: 0.75, contact: 0.55, plate: 0.6, pressShade: 0.8 },
  B: { spec: 1.00, topRefl: 1.00, step: 1.00, side: 1.00, contact: 1.00, plate: 1.0, pressShade: 1.0 },
  C: { spec: 1.12, topRefl: 1.05, step: 1.05, side: 1.05, contact: 1.05, plate: 1.0, pressShade: 1.0 },
};

/* v1.5.0 3단계 — 축 4종 → 6종. 감각 문구는 말랑꾹 최신판(12-13)의 6축 표기를 따랐다.
   sense = 버튼에 두 번째 줄로 보이는 감각어, feel = 패널에 한 줄로 보이는 몸느낌 설명 */
export const SWITCHES = [
  { id: 'blue', name: '청축', desc: '찰칵', sense: '찰칵 클릭', feel: '짧고 단단 · 바닥에서 톡 튕김', color: '#8fc7ff' },
  { id: 'red', name: '적축', desc: '서걱', sense: '매끈 조용', feel: '길고 가볍 · 스르륵 끝까지', color: '#ff9f9f' },
  { id: 'brown', name: '갈축', desc: '살짝', sense: '살짝 걸림', feel: '중간쯤 살짝 걸렸다 넘어감', color: '#d8b184' },
  { id: 'topre', name: '무접점', desc: '보글', sense: '목직 쫀득', feel: '가장 깊고 무르게 · 느리게 돌아옴', color: '#c4b3f5' },
  { id: 'tactile', name: '택타일', desc: '도각', sense: '도각 걸림', feel: '뚜렷한 중간 범프 · 묵직하게 걸린 뒤 톡', color: '#7fd7b2' },
  { id: 'pebble', name: '조약돌', desc: '또각', sense: '또각 맑음', feel: '짧게 닿는 둥근 감촉 · 맑게 또각', color: '#f2c14e' },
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
  /* v1.5.0 3단계 — 택타일: 갈축보다 이르고(0.34) 좁은(0.06) 범프에서 묵직하게 버틴다.
     저항(drag)이 크고 넘어설 때 스냅(snap)이 세서 "도각" 하고 확 걸린다. */
  tactile: {
    travel: 0.88,
    downStiff: 1230, downDamp: 28, kick: 6.3,
    upStiff: 840, upDamp: 19, bottomRest: 0.18, minPress: -0.10,
    bump: { at: 0.34, width: 0.06, drag: 430, snap: 4.1 },
  },
  /* v1.5.0 3단계 — 조약돌: 둥글게 닿아 짧게 반발한다. 복원 스프링이 세고 감쇠가 커
     손을 떼면 가장 빨리 제자리로 돌아온다(짧은 반발). */
  pebble: {
    travel: 0.95,
    downStiff: 760, downDamp: 26, kick: 6.4,
    upStiff: 1620, upDamp: 31, bottomRest: 0.12, minPress: -0.07,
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
    colors: [PAL('#ffcfe0', '#fff2f7', '#eda3bd', '#a85478'), CREAM], icons: ['paw'],
  },
  {
    id: 'melon', name: '수박', swatch: 'linear-gradient(150deg,#eafbdd,#8ecb74 55%,#ffb3c2)',
    colors: [PAL('#a9d98a', '#effbe0', '#7db35e', '#4f7a39'), PAL('#ffb3c2', '#fff0f4', '#ea8a9e', '#a85268')], icons: ['melon'],
  },
  {
    id: 'milk', name: '우유', swatch: 'linear-gradient(150deg,#ffffff,#f0e6d6)',
    colors: [CREAM, PAL('#ffffff', '#ffffff', '#efe6d8', '#a3937c')],
  },
  {
    id: 'ocean', name: '바다', swatch: 'linear-gradient(150deg,#eef9ff,#7fc3e8)',
    colors: [PAL('#bfe6fa', '#f2fbff', '#8fc7e6', '#4b7f9e'), PAL('#a8ead9', '#eefdf8', '#77cab6', '#3f7f6e')], bg: 'water',
  },
  {
    id: 'night', name: '별밤', swatch: 'linear-gradient(150deg,#efeaff,#7f74c9)',
    colors: [PAL('#cfc6f5', '#f4f0ff', '#a99ce6', '#61538f'), PAL('#ffe9b8', '#fffaea', '#e6cd8a', '#8f7430')], bg: 'night',
  },
  /* v1.5.0 2단계 — 말랑꾹 최신 키캡 13종 + 기존 디자인에 아이콘 레전드.
     icons = 키캡 상판에 실제로 그리는 그림(글자 대신). bg = 배경 질감. */
  {
    id: 'tomato', name: '토마토', swatch: 'linear-gradient(150deg,#ffe7e2,#e8553f)',
    colors: [PAL('#ffb3a6', '#fff1ee', '#e87362', '#a83a2c'), PAL('#a9d98a', '#f2fce2', '#7fb35e', '#4f7a39')],
    icons: ['tomato', 'leaf'], bg: 'tomato',
  },
  {
    id: 'kingcap', name: '대왕키캡', swatch: 'linear-gradient(150deg,#fff4f8,#c9a6f0)',
    colors: [PAL('#ffd3e0', '#fff3f8', '#e6a2b9', '#a3506f'), PAL('#d9d0ff', '#f5f1ff', '#b3a3ea', '#5f4d9c')],
    icons: ['kingcap'], bg: 'pearl',
  },
  {
    id: 'ice', name: '얼음', swatch: 'linear-gradient(150deg,#f4fdff,#a8d8ec 60%,#7fb6d9)',
    colors: [PAL('#cfeaf8', '#f6feff', '#9cc7de', '#4f7f9a'), PAL('#e6f6ff', '#ffffff', '#bcdcee', '#5e8ba6')],
    icons: ['ice'], bg: 'frost',
  },
  {
    id: 'mandu', name: '만두 클리커', swatch: 'linear-gradient(150deg,#fffdf6,#eeddbd)',
    colors: [PAL('#fff1d6', '#fffdf4', '#e8d4ac', '#9a8151'), PAL('#fffaf0', '#ffffff', '#efe2c8', '#8f7a52')],
    icons: ['mandu'], bg: 'steam',
  },
  {
    id: 'clover', name: '네잎클로버', swatch: 'linear-gradient(150deg,#f6fff0,#8ecf74)',
    colors: [PAL('#c6ecae', '#f2fce6', '#8ecf74', '#4a7c37'), PAL('#e6f7cf', '#fbfff4', '#b8e096', '#5f8f45')],
    icons: ['clover'], bg: 'clover',
  },
  {
    id: 'eggfry', name: '계란 후라이', swatch: 'linear-gradient(150deg,#fffef8,#ffd15c)',
    colors: [PAL('#fffdf6', '#ffffff', '#efe6d2', '#a3937c'), PAL('#ffe19b', '#fffbea', '#f2c45c', '#9a7522')],
    icons: ['eggfry'], bg: 'butter',
  },
  {
    id: 'piano', name: '피아노', swatch: 'linear-gradient(140deg,#ffffff 40%,#3a3340 41%,#3a3340 60%,#ffffff 61%)',
    colors: [PAL('#ffffff', '#ffffff', '#e6dfe8', '#3a3340'), PAL('#3f3846', '#5a5262', '#2a2430', '#f6f1f8')],
    icons: ['piano'], bg: 'piano',
  },
  {
    id: 'pudding', name: '푸딩', swatch: 'linear-gradient(150deg,#fff8dc,#f2c15c 60%,#a9713a)',
    colors: [PAL('#ffe9a8', '#fffbe6', '#e6c46a', '#8f6b21'), PAL('#e8c98f', '#fff6df', '#c9a05e', '#7d5a2a')],
    icons: ['pudding'], bg: 'candy',
  },
  {
    id: 'cloudbread', name: '구름 빵', swatch: 'linear-gradient(150deg,#ffffff,#dfeaff)',
    colors: [PAL('#ffffff', '#ffffff', '#e2ebfa', '#7f8fae'), PAL('#dcecff', '#f7fbff', '#b9d2ee', '#5f7f9e')],
    icons: ['cloudbread'], bg: 'clouds',
  },
  {
    id: 'tteokku', name: '두쫀쿠', swatch: 'linear-gradient(150deg,#fffdf8,#e8d6bc 60%,#5a3a2c)',
    colors: [PAL('#f7ecd9', '#fffdf8', '#e2cdae', '#8f7452'), PAL('#e6d5c0', '#fffaf2', '#c9a98a', '#6b4f35')],
    icons: ['tteokku'], bg: 'steam',
  },
  /* v1.8.4 — 레퍼런스 시트의 「구운 빵」 6구 트레이 */
  {
    id: 'bread', name: '구운 빵', swatch: 'linear-gradient(150deg,#fff7e6,#e6bd84 58%,#bd8b48)',
    colors: [PAL('#f8e3c2', '#fffaf0', '#dcb389', '#8f6430'), PAL('#f4d6ab', '#fff7e8', '#d1a76f', '#7d5726')],
  },
  {
    id: 'squirrel', name: '다람쥐', swatch: 'linear-gradient(150deg,#fff6e6,#c98a4b)',
    colors: [PAL('#e6b98a', '#fff4e2', '#c98a4b', '#7d4f24'), PAL('#f2d9b0', '#fffaf0', '#d9b788', '#8f6b3a')],
    icons: ['squirrel'], bg: 'autumn',
  },
  {
    id: 'halfmoon', name: '반달 클래식', swatch: 'linear-gradient(150deg,#f4f1ff,#6a6396 60%,#2f2b4a)',
    colors: [PAL('#cfc6f5', '#f4f0ff', '#a99ce6', '#61538f'), PAL('#ffe9b8', '#fffaea', '#e6cd8a', '#8f7430')],
    icons: ['halfmoon'], bg: 'moon',
  },
  {
    id: 'strawberry', name: '딸기', swatch: 'linear-gradient(150deg,#fff3f6,#f2607e 62%,#8ecb74)',
    colors: [PAL('#ffc4d2', '#fff2f6', '#ea8a9e', '#a83a52'), PAL('#f7d9e2', '#fffafb', '#e0b3c2', '#8f4f62')],
    icons: ['strawberry'], bg: 'berry',
  },
];

/* v1.5.0 2단계 — 키캡 상판에 그리는 그림 레전드. 글자 대신 실제 모양을 그린다.
   ctx는 키 상판 스프라이트(폭 w·높이 h), c는 키 색 팔레트. */
const ICONS = {
  tomato(ctx, w, h, c) {
    const m = Math.min(w, h), cx = w / 2, cy = h / 2 + m * 0.03, r = m * 0.25;
    const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.38, r * 0.1, cx, cy, r * 1.05);
    g.addColorStop(0, '#ff9a86');
    g.addColorStop(0.62, '#ef5b47');
    g.addColorStop(1, '#c93a2c');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r, r * 0.94, 0, 0, TAU);
    ctx.fill();
    // 꼭지 잎
    ctx.fillStyle = '#5f9a48';
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i - 2) * 0.52;
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * r * 0.42, cy - r * 0.78 + Math.sin(a) * r * 0.22, r * 0.28, r * 0.12, a, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = Math.max(1.2, m * 0.02);
    ctx.beginPath();
    ctx.arc(cx - r * 0.28, cy - r * 0.28, r * 0.30, Math.PI * 1.05, Math.PI * 1.42);
    ctx.stroke();
  },
  leaf(ctx, w, h) {
    const m = Math.min(w, h), cx = w / 2, cy = h / 2, r = m * 0.30;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.5);
    ctx.fillStyle = '#7fbb5e';
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.quadraticCurveTo(0, -r * 0.9, r, 0);
    ctx.quadraticCurveTo(0, r * 0.9, -r, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = Math.max(1, m * 0.018);
    ctx.beginPath();
    ctx.moveTo(-r * 0.8, 0);
    ctx.lineTo(r * 0.8, 0);
    ctx.stroke();
    ctx.restore();
  },
  kingcap(ctx, w, h, c) {
    const m = Math.min(w, h), cx = w / 2, cy = h / 2;
    const kw = m * 0.56, kh = m * 0.40, r = m * 0.08;
    // 왕관 표식
    ctx.fillStyle = 'rgba(255,214,120,0.95)';
    ctx.beginPath();
    ctx.moveTo(cx - kw * 0.30, cy - kh * 0.52);
    ctx.lineTo(cx - kw * 0.20, cy - kh * 0.78);
    ctx.lineTo(cx - kw * 0.02, cy - kh * 0.58);
    ctx.lineTo(cx + kw * 0.16, cy - kh * 0.80);
    ctx.lineTo(cx + kw * 0.30, cy - kh * 0.52);
    ctx.closePath();
    ctx.fill();
    // 큰 키캡 그림자와 상판
    ctx.fillStyle = 'rgba(120,90,140,0.18)';
    roundRect(ctx, cx - kw * 0.5, cy - kh * 0.24 + m * 0.05, kw, kh, r);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    roundRect(ctx, cx - kw * 0.5, cy - kh * 0.34, kw, kh, r);
    ctx.fill();
    ctx.strokeStyle = rgba(c.ink, 0.55);
    ctx.lineWidth = Math.max(1.2, m * 0.018);
    roundRect(ctx, cx - kw * 0.5, cy - kh * 0.34, kw, kh, r);
    ctx.stroke();
    ctx.fillStyle = rgba(c.ink, 0.75);
    ctx.font = `900 ${m * 0.17}px system-ui,sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('K', cx, cy - kh * 0.34 + kh * 0.53);
  },
  ice(ctx, w, h) {
    const m = Math.min(w, h), cx = w / 2, cy = h / 2, r = m * 0.27;
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i / 6) * TAU;
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.45, 'rgba(206,240,255,0.72)');
    g.addColorStop(1, 'rgba(140,196,228,0.80)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = Math.max(1.2, m * 0.02);
    ctx.stroke();
    // 반투명 얼음 속 결
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = Math.max(0.8, m * 0.012);
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.5, cy - r * 0.2);
    ctx.lineTo(cx + r * 0.2, cy - r * 0.6);
    ctx.moveTo(cx - r * 0.3, cy + r * 0.45);
    ctx.lineTo(cx + r * 0.5, cy + r * 0.05);
    ctx.stroke();
    // 반짝임
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.32, cy - r * 0.30, r * 0.20, r * 0.09, -0.6, 0, TAU);
    ctx.fill();
    ctx.restore();
  },
  mandu(ctx, w, h) {
    const m = Math.min(w, h), cx = w / 2, cy = h / 2 + m * 0.06, r = m * 0.30;
    ctx.save();
    // 만두 몸통 — 반원
    const g = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
    g.addColorStop(0, '#fffdf6');
    g.addColorStop(0.7, '#f7ecd4');
    g.addColorStop(1, '#e6d4b0');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(150,120,80,0.45)';
    ctx.lineWidth = Math.max(1, m * 0.016);
    ctx.stroke();
    // 주름 — 위쪽 가장자리의 잔 물결
    ctx.strokeStyle = 'rgba(170,140,98,0.6)';
    for (let i = 1; i <= 4; i++) {
      const a = Math.PI * (i / 5);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r * 0.98, cy + Math.sin(a) * r * 0.30);
      ctx.quadraticCurveTo(cx + Math.cos(a) * r * 0.72, cy - r * 0.28, cx + Math.cos(a) * r * 0.40, cy - r * 0.58);
      ctx.stroke();
    }
    ctx.restore();
  },
  clover(ctx, w, h) {
    const m = Math.min(w, h), cx = w / 2, cy = h / 2 - m * 0.02, r = m * 0.26;
    ctx.fillStyle = '#6db451';
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + Math.PI / 4;
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * r * 0.46, cy + Math.sin(a) * r * 0.46, r * 0.44, r * 0.32, a, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = '#4f8a3a';
    ctx.lineWidth = Math.max(1.4, m * 0.022);
    ctx.beginPath();
    ctx.moveTo(cx, cy + r * 0.16);
    ctx.quadraticCurveTo(cx + r * 0.28, cy + r * 0.52, cx + r * 0.16, cy + r * 0.82);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.34, cy - r * 0.34, r * 0.16, r * 0.08, -0.6, 0, TAU);
    ctx.fill();
  },
  eggfry(ctx, w, h) {
    const m = Math.min(w, h), cx = w / 2, cy = h / 2, r = m * 0.34;
    // 흰자 — 일그러진 둥근 사각
    ctx.fillStyle = '#fffdf8';
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 1.06, r * 0.86, 0.12, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fffefb';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.3;
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * r * 0.82, cy + Math.sin(a) * r * 0.66, r * 0.30, r * 0.24, a, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(190,170,130,0.35)';
    ctx.lineWidth = Math.max(1, m * 0.014);
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 1.06, r * 0.86, 0.12, 0, TAU);
    ctx.stroke();
    // 노른자
    const g = ctx.createRadialGradient(cx - r * 0.12, cy - r * 0.16, r * 0.06, cx + r * 0.06, cy + r * 0.04, r * 0.46);
    g.addColorStop(0, '#ffe9a0');
    g.addColorStop(0.6, '#ffc93f');
    g.addColorStop(1, '#ef9f20');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.44, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.16, cy - r * 0.18, r * 0.14, r * 0.08, -0.6, 0, TAU);
    ctx.fill();
  },
  piano(ctx, w, h, c) {
    const m = Math.min(w, h), cx = w / 2, cy = h / 2;
    const kw = m * 0.62, kh = m * 0.34;
    ctx.fillStyle = '#4a4250';
    roundRect(ctx, cx - kw / 2, cy - kh / 2 - m * 0.02, kw, kh + m * 0.04, m * 0.03);
    ctx.fill();
    const n = 7;
    const ww = kw / n;
    ctx.fillStyle = '#fffdf8';
    for (let i = 0; i < n; i++) {
      roundRect(ctx, cx - kw / 2 + i * ww + 0.8, cy - kh / 2, ww - 1.6, kh, m * 0.012);
      ctx.fill();
    }
    ctx.fillStyle = '#2f2833';
    for (let i = 0; i < n - 1; i++) {
      if (i % 7 === 2 || i % 7 === 6) continue;
      ctx.fillRect(cx - kw / 2 + (i + 0.68) * ww, cy - kh / 2, ww * 0.30, kh * 0.58);
    }
    ctx.strokeStyle = rgba(c.ink, 0.35);
    ctx.lineWidth = 1;
    roundRect(ctx, cx - kw / 2, cy - kh / 2 - m * 0.02, kw, kh + m * 0.04, m * 0.03);
    ctx.stroke();
  },
  pudding(ctx, w, h) {
    const m = Math.min(w, h), cx = w / 2, cy = h / 2 + m * 0.06, r = m * 0.28;
    // 푸딩 몸통
    const g = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
    g.addColorStop(0, '#fff3bf');
    g.addColorStop(1, '#e8b44a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.86, cy + r * 0.55);
    ctx.quadraticCurveTo(cx - r * 0.76, cy - r * 0.66, cx, cy - r * 0.70);
    ctx.quadraticCurveTo(cx + r * 0.76, cy - r * 0.66, cx + r * 0.86, cy + r * 0.55);
    ctx.quadraticCurveTo(cx, cy + r * 0.86, cx - r * 0.86, cy + r * 0.55);
    ctx.fill();
    // 캐러멜
    ctx.fillStyle = '#b06a2e';
    ctx.beginPath();
    ctx.ellipse(cx, cy - r * 0.62, r * 0.50, r * 0.20, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.20, cy - r * 0.52);
    ctx.quadraticCurveTo(cx - r * 0.10, cy - r * 0.10, cx - r * 0.24, cy + r * 0.10);
    ctx.quadraticCurveTo(cx - r * 0.02, cy - r * 0.10, cx - r * 0.02, cy - r * 0.52);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath();
    ctx.ellipse(cx + r * 0.30, cy - r * 0.12, r * 0.10, r * 0.18, 0.3, 0, TAU);
    ctx.fill();
  },
  cloudbread(ctx, w, h) {
    const m = Math.min(w, h), cx = w / 2, cy = h / 2, r = m * 0.28;
    ctx.fillStyle = '#fdfeff';
    for (const [ox, oy, k] of [[-0.60, 0.14, 0.46], [-0.20, -0.20, 0.62], [0.26, -0.10, 0.54], [0.62, 0.16, 0.40], [0.00, 0.24, 0.62]]) {
      ctx.beginPath();
      ctx.ellipse(cx + ox * r, cy + oy * r, r * k, r * k * 0.86, 0, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(170,196,224,0.55)';
    ctx.lineWidth = Math.max(1, m * 0.014);
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.28, r * 0.92, r * 0.50, 0, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.30, cy - r * 0.30, r * 0.20, r * 0.10, -0.4, 0, TAU);
    ctx.fill();
  },
  tteokku(ctx, w, h) {
    const m = Math.min(w, h), cx = w / 2, cy = h / 2, r = m * 0.26;
    const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r * 1.1);
    g.addColorStop(0, '#fffdf6');
    g.addColorStop(0.7, '#f4e8d2');
    g.addColorStop(1, '#dcc9a8');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r, r * 0.92, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = Math.max(1, m * 0.014);
    ctx.stroke();
    // 초코 속
    const cg = ctx.createRadialGradient(cx - r * 0.1, cy - r * 0.12, r * 0.05, cx, cy, r * 0.42);
    cg.addColorStop(0, '#7a4f34');
    cg.addColorStop(1, '#3f2718');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.40, 0, TAU);
    ctx.fill();
    // 쫀득한 늘어남 한 줄
    ctx.strokeStyle = 'rgba(90,58,40,0.65)';
    ctx.lineWidth = Math.max(1.4, m * 0.018);
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.30, cy + r * 0.34);
    ctx.quadraticCurveTo(cx + r * 0.55, cy + r * 0.62, cx + r * 0.40, cy + r * 0.86);
    ctx.stroke();
  },
  squirrel(ctx, w, h, c) {
    const m = Math.min(w, h), cx = w / 2, cy = h / 2, r = m * 0.24;
    // 꼬리
    ctx.strokeStyle = '#c9823f';
    ctx.lineWidth = Math.max(4, m * 0.10);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx + r * 0.9, cy + r * 0.1, r * 0.62, -1.1, 1.5);
    ctx.stroke();
    // 머리 + 귀
    ctx.fillStyle = '#d79a5c';
    ctx.beginPath();
    ctx.arc(cx - r * 0.10, cy, r * 0.86, 0, TAU);
    ctx.fill();
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx - r * 0.10 + s * r * 0.52, cy - r * 0.66, r * 0.26, r * 0.34, s * 0.3, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#fff6e8';
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.10, cy + r * 0.20, r * 0.36, r * 0.30, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#3a2a1c';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(cx - r * 0.10 + s * r * 0.30, cy - r * 0.10, r * 0.10, 0, TAU);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.10, cy + r * 0.24, r * 0.09, r * 0.07, 0, 0, TAU);
    ctx.fill();
  },
  halfmoon(ctx, w, h) {
    const m = Math.min(w, h), cx = w / 2, cy = h / 2, r = m * 0.28;
    ctx.save();
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(cx - r * 0.52, cy - r * 0.12, r * 0.92, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(255,252,232,0.95)';
    ctx.beginPath();
    ctx.arc(cx + r * 0.82, cy - r * 0.72, r * 0.14, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + r * 0.34, cy + r * 0.86, r * 0.09, 0, TAU);
    ctx.fill();
  },
  strawberry(ctx, w, h) {
    const m = Math.min(w, h), cx = w / 2, cy = h / 2 + m * 0.04, r = m * 0.27;
    const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.34, r * 0.1, cx, cy, r * 1.05);
    g.addColorStop(0, '#ff9aae');
    g.addColorStop(0.6, '#f2607e');
    g.addColorStop(1, '#c93a5c');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx, cy + r * 0.92);
    ctx.quadraticCurveTo(cx - r * 1.06, cy + r * 0.10, cx - r * 0.62, cy - r * 0.56);
    ctx.quadraticCurveTo(cx, cy - r * 0.86, cx + r * 0.62, cy - r * 0.56);
    ctx.quadraticCurveTo(cx + r * 1.06, cy + r * 0.10, cx, cy + r * 0.92);
    ctx.fill();
    // 씨
    ctx.fillStyle = '#ffe9b8';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      const x = cx + Math.cos(a) * r * 0.52;
      const y = cy + Math.sin(a) * r * 0.46 + r * 0.10;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 0.045, r * 0.028, a, 0, TAU);
      ctx.fill();
    }
    // 꼭지
    ctx.fillStyle = '#6db451';
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i - 2) * 0.5;
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * r * 0.34, cy - r * 0.66 + Math.sin(a) * r * 0.12, r * 0.22, r * 0.10, a, 0, TAU);
      ctx.fill();
    }
  },
  paw(ctx, w, h) {
    const m = Math.min(w, h), cx = w / 2, cy = h / 2 + m * 0.04, r = m * 0.26;
    ctx.fillStyle = 'rgba(244,140,164,0.92)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.34, r * 0.62, r * 0.52, 0, 0, TAU);
    ctx.fill();
    for (const [ox, oy, k] of [[-0.62, -0.26, 0.26], [-0.22, -0.54, 0.24], [0.22, -0.54, 0.24], [0.62, -0.26, 0.26]]) {
      ctx.beginPath();
      ctx.ellipse(cx + ox * r, cy + oy * r, r * k, r * k * 0.88, 0, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.14, cy + r * 0.20, r * 0.22, r * 0.12, -0.3, 0, TAU);
    ctx.fill();
  },
  melon(ctx, w, h) {
    const m = Math.min(w, h), cx = w / 2, cy = h / 2 + m * 0.06, r = m * 0.30;
    // 부채꼴 수박 조각
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.35);
    ctx.fillStyle = '#8ecb74';
    ctx.beginPath();
    ctx.moveTo(-r, r * 0.52);
    ctx.quadraticCurveTo(0, -r * 0.86, r, r * 0.52);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff0f4';
    ctx.beginPath();
    ctx.moveTo(-r * 0.86, r * 0.40);
    ctx.quadraticCurveTo(0, -r * 0.68, r * 0.86, r * 0.40);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f2607e';
    ctx.beginPath();
    ctx.moveTo(-r * 0.74, r * 0.30);
    ctx.quadraticCurveTo(0, -r * 0.54, r * 0.74, r * 0.30);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3f2a34';
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * r * 0.30;
      ctx.beginPath();
      ctx.ellipse(x, r * 0.04, r * 0.055, r * 0.032, 0.3, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  },
};

export const KEYCAP_ICONS = Object.keys(ICONS);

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

    /* v1.5.0 — 커스텀 사진 무늬 (키캡 상판) */
    this.texture = null;
    this.textureVersion = 0;
    this.textureName = '';
  }

  /** 사진 텍스처 (null이면 기본 키캡 색). 버전이 바뀌면 캡 스프라이트를 다시 굽는다 */
  setPhotoTexture(canvas, version = 0, name = '') {
    const changed = this.texture !== (canvas || null) || this.textureVersion !== version;
    this.texture = canvas || null;
    this.textureVersion = version;
    this.textureName = name || '';
    if (changed) { this._artKey = ''; this.capLayers = null; this.capIndex = null; }
    return !!this.texture;
  }

  textureInfo() {
    return {
      active: !!this.texture,
      version: this.textureVersion,
      name: this.textureName,
      built: !!(this.capLayers && this.capLayers.length),
      key: this._artKey,
    };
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
    /* v1.5.0 2단계 — 디자인마다 레전드(그림 아이콘/글자)가 달라진다 */
    for (const k of this.keys) {
      k.glyph = this._legendFor(this.keyLayout === '60' && k.combo != null ? k.combo : k.i, k.i);
    }
    this.capLayers = null;    // 디자인마다 키캡 스프라이트를 새로 굽는다
    this.capIndex = null;
    this._artKey = '';   // 색이 바뀌면 정적 아트를 다시 굽는다
    /* v1.6.0 — 특수 디자인은 무대 배치 자체가 달라진다 */
    this.cancelAll();
    if (this.w && this.h) this.layout(this.w, this.h);
  }

  _palette(i) {
    const colors = (this.themeInfo && this.themeInfo.colors) || KEY_COLORS;
    return colors[i % colors.length];
  }

  /* v1.5.0 2단계 — 디자인에 icons가 있으면 글자 대신 그 그림을 레전드로 쓴다 */
  _legendFor(slot, i) {
    const icons = this.themeInfo && this.themeInfo.icons;
    if (icons && icons.length) return icons[slot % icons.length];
    return this.keyLayout === '60' ? GLYPHS[slot % GLYPHS.length] : GLYPHS[i % 6];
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
    /* v1.6.0 — 특수 디자인(피아노·만두·클로버·계란후라이·발바닥·얼음·수박·토마토·대왕키캡)은
       그 자체 형태로 배치한다. 부품 하나하나가 눌리는 키가 된다.
       v1.6.1 — 원화(sprite) 경로에서는 같은 부품 배치를 원화 좌표(0~1)로 잡는다. */
    const id = this.themeInfo.id;
    const spec = KEYCAP_SPECIALS[id];
    this.special = spec || null;
    this.specialId = spec ? id : null;
    this.specialLayer = null;
    this._specialKey = '';
    this.spriteId = (SPRITE_IDS.keycap.includes(id)) ? id : null;
    this.spriteImg = this.spriteId ? sprite('keycap', this.spriteId) : null;
    this.spriteLayout = !!(spec && spriteMode() && this.spriteId && spriteOK('keycap', this.spriteId));
    this._artMode = spriteMode();
    if (this.spriteLayout) {
      const old = this.keys;
      /* v1.6.3 — 원화는 그림마다 투명 여백이 달라, 정사각 90%에 넣으면 실제 그림(피아노 건반 등)이
         무대보다 훨씬 작게 보이고 건반 눌림도 눈에 안 들어왔다. 그림의 실제 영역(알파 bbox)을 기준으로
         무대 가로 94%·세로 90%를 채우도록 키우고, 그림 중심이 무대 중심에 오게 rect 를 옮긴다.
         키(부품) 좌표는 원화 0~1 좌표라 같은 비례로 함께 커진다 — 건반 하나하나가 커지고 누르기 쉬워진다. */
      const bb = spriteBounds('keycap', id) || { x: 0, y: 0, w: 1, h: 1, cx: 0.5, cy: 0.5 };
      const bw = Math.max(0.05, bb.w), bh = Math.max(0.05, bb.h);
      const size = Math.min((w * 0.94) / bw, (h * 0.90) / bh);
      const cx = w / 2, cy = h * 0.5;
      const rect = { x: cx - bb.cx * size, y: cy - bb.cy * size, w: size, h: size };
      /* v1.8.4 — 다구 트레이(푸딩·구운 빵·붕어빵·두쫀쿠)는 원화 위에 부품 자리를
         같은 정규 좌표로 얹는다(원화에서 잰 KEYCAP_PART_UNITS). */
      const units = KEYCAP_PART_UNITS[id];
      const map = SPRITE_KEYS[id] || (units
        ? units.map((u) => ({ kind: u.kind, i: u.i, nx: u.nx, ny: u.ny, nw: u.nw, nh: u.nh }))
        : wholePart());
      this.G = { plate: { ...rect }, parts: [], sprite: rect };
      this.spriteRect = rect;
      this._spriteBB = bb;   // v1.6.3 — 그림자의 기준이 되는 그림 실제 영역
      this.plate = { ...rect };
      this.maxDepth = Math.max(6, size * 0.035);
      this.rad = 8;
      this.gap = 0; this.cols = 0; this.rows = 0; this.kw = 0; this.kh = 0;
      this.keys = map.map((pp, idx) => {
        const prev = old[idx];
        return {
          i: idx,
          x: rect.x + pp.nx * size, y: rect.y + pp.ny * size,
          w: pp.nw * size, h: pp.nh * size,
          press: prev ? prev.press : 0, v: prev ? prev.v : 0,
          held: false, downPlayed: false, crept: false,
          color: this._palette(idx), glyph: this._legendFor(idx, idx), combo: idx,
          glow: 0, part: pp,
        };
      });
      this._artKey = '';
      return;
    }
    if (spec) {
      const G = spec.geom(w, h);
      const old = this.keys;
      this.G = G;
      this.plate = G.plate;
      this.maxDepth = Math.max(7, Math.min(G.plate.w, G.plate.h) * 0.05);
      this.rad = 10;
      this.gap = 0; this.cols = 0; this.rows = 0; this.kw = 0; this.kh = 0;
      this.keys = G.parts.map((pp, idx) => {
        const prev = old[idx];
        return {
          i: idx, x: pp.x, y: pp.y, w: pp.w, h: pp.h,
          press: prev ? prev.press : 0, v: prev ? prev.v : 0,
          held: false, downPlayed: false, crept: false,
          color: this._palette(idx), glyph: this._legendFor(idx, idx), combo: idx,
          glow: 0, part: pp,
        };
      });
      this._artKey = '';
      return;
    }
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
      /* v1.5.0 2단계 — 바깥 여백을 조금 넓혀 디자인별 배경이 판 둘레로 보이게 한다 */
      padX = Math.max(22, w * 0.090);
      padY = Math.max(16, h * 0.050);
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
      ? Math.max(7, kh * 0.168)
      : Math.max(9, kh * 0.172);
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
          glyph: this._legendFor(this.keyLayout === '60' ? combo : i, i),
          combo,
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
    // v1.6.2 — 누른 지점을 기억해 두고, 원화 위에 물결 링을 그린다
    this._pressPt = { x, y, t: this.t || 0 };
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
    /* v1.6.1 — 원화가 늦게 도착했거나 ?art=proc 으로 바뀌면 배치를 다시 잡는다 */
    const wantSprite = spriteMode() && !!this.specialId && !!this.spriteId && spriteOK('keycap', this.spriteId);
    if (wantSprite !== !!this.spriteLayout || this._artMode !== spriteMode()) {
      this.refreshArt();
      if (!this.plate || !this.keys.length) return;
    }
    const t0 = (typeof performance !== 'undefined' ? performance.now() : 0);
    if (this.special) {
      this._drawSpecial(ctx, t0);
      return;
    }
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

  /* v1.6.0 — 특수 디자인 렌더: 틀 + 눌리는 부품들 */
  _drawSpecial(ctx, t0) {
    const G = this.G;
    const T = this.themeInfo;
    if (this.spriteId && spriteMode()) {
      if (!this.spriteImg || !this.spriteImg.complete) this.spriteImg = sprite('keycap', this.spriteId);
      if (spriteOK('keycap', this.spriteId)) {
        this._drawSpecialSprite(ctx, t0);
        return;
      }
    }
    // 틀은 정적 레이어에 한 번만 굽고(구름·짠 결처럼 무거운 그림), 부품만 매 프레임
    this._ensureSpecialFrame();
    if (this.specialLayer) {
      ctx.drawImage(this.specialLayer.canvas, 0, 0, this.specialLayer.w, this.specialLayer.h);
    } else {
      softShadow(ctx, G.plate.x + G.plate.w / 2, G.plate.y + G.plate.h + 14,
        G.plate.w * 0.44, 16, 0.12);
      this.special.frame(ctx, G, T, this);
    }
    for (const k of this.keys) {
      const press = clamp(k.press, this.profile.minPress, this.travel);
      const dz = this.maxDepth * press * 1.8;
      if (k.glow > 0.02) {
        ctx.save();
        ctx.globalAlpha = k.glow * 0.35;
        ctx.shadowColor = k.color ? k.color.base : '#ffd0e2';
        ctx.shadowBlur = 24 * k.glow;
        ctx.fillStyle = k.color ? k.color.base : '#ffd0e2';
        roundRect(ctx, k.x - 3, k.y - 3, k.w + 6, k.h + 6, 8);
        ctx.fill();
        ctx.restore();
      }
      this.special.part(ctx, k.part, dz, T, this);
    }
    // v1.6.2 — 만두는 김이 은은하게 계속 피어오른다 (매 프레임)
    if (this.specialId === 'mandu') {
      const pl = G.plate;
      this._drawSteam(ctx, pl.x + pl.w * 0.47, pl.y + pl.h * 0.30, pl.w * 0.9);
    }
    if (t0) {
      const dt = performance.now() - t0;
      this.drawMs = this.drawMs ? this.drawMs * 0.9 + dt * 0.1 : dt;
    }
  }

  /* 틀(배경·찜기·구름) 정적 레이어 — 김처럼 천천히 움직이는 것은 1초에 몇 번만 다시 굽는다 */
  _ensureSpecialFrame() {
    if (!this.special) return;
    const w = Math.round(this.w), h = Math.round(this.h);
    const tq = Math.floor((this.t || 0) * 8);   // 0.125초 단위로만 갱신
    const key = `${ART.variant}|${this.specialId}|${w}x${h}|${tq}`;
    if (key === this._specialKey && this.specialLayer) return;
    this._specialKey = key;
    const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
    const ss = clamp(dpr, 2, 2.5);
    this.specialLayer = this.specialLayer || createLayer();
    const ctx = resizeLayer(this.specialLayer, w, h, ss);
    softShadow(ctx, this.G.plate.x + this.G.plate.w / 2, this.G.plate.y + this.G.plate.h + 14,
      this.G.plate.w * 0.44, 16, 0.12);
    this.special.frame(ctx, this.G, this.themeInfo, this);
  }

  /* v1.6.1 — 원화 경로: 원화 한 장 + 눌린 부품만 그 부분을 잘라 아래로 내린다 */
  _drawSpecialSprite(ctx, t0) {
    const img = this.spriteImg;
    const R = this.spriteRect;
    let press = 0;
    for (const k of this.keys) {
      const p = clamp(k.press, this.profile.minPress, this.travel) / Math.max(0.001, this.travel);
      press = Math.max(press, p);
    }
    const cx = R.x + R.w / 2;
    const bottom = R.y + R.h;
    /* v1.6.3 — 원화의 투명 여백을 빼고 실제 그림 기준으로 그림자·눌림 중심을 잡는다 */
    const B = this._spriteBB || { x: 0, y: 0, w: 1, h: 1 };
    const cw = B.w * R.w, chh = B.h * R.h;
    const ccx = R.x + (B.x + B.w / 2) * R.w;
    const cbot = R.y + (B.y + B.h) * R.h;
    const whole = !!(this.keys.length === 1 && this.keys[0].part && this.keys[0].part.kind === 'whole');
    // 바닥 그림자 — 원화에 구워진 그림자 위에 아주 옅게만 더한다
    softShadow(ctx, ccx, cbot - chh * 0.06, cw * 0.40, chh * 0.09, 0.12 + press * 0.06);

    /* v1.6.2 — 원화 누름 반응을 확실하게.
       한 덩어리(만두·발바닥·얼음·토마토·수박·클로버·계란후라이)는 가로로 퍼지고 세로로 눌리며
       아래로 내려앉는다 — 눈에 보이는 5~10px 변화. */
    ctx.save();
    if (whole) {
      const sinkY = press * 9;
      ctx.translate(ccx, cbot + sinkY);
      ctx.scale(1 + press * 0.060, 1 - press * 0.110);
      ctx.translate(-ccx, -cbot);
    } else {
      ctx.translate(ccx, cbot);
      ctx.scale(1 + press * 0.006, 1 - press * 0.012);
      ctx.translate(-ccx, -cbot);
    }
    drawSprite(ctx, img, R.x, R.y, R.w, R.h);

    for (const k of this.keys) {
      const p = clamp(k.press, this.profile.minPress, this.travel) / Math.max(0.001, this.travel);
      if (p < 0.04) continue;
      const rect = k.part;
      if (rect.kind === 'whole') continue;
      const sx = R.x + rect.nx * R.w;
      const sy = R.y + rect.ny * R.h;
      const sw = rect.nw * R.w;
      const sh = rect.nh * R.h;
      /* v1.6.2 — 부품형(피아노·대왕키캡)은 8~12px 확실히 내려간다.
         위쪽 홈은 진한 그늘로 덮어, 잘라 낸 조각 위에 다른 키가 겹쳐 보이는 느낌을 지운다. */
      const sink = Math.min(12, 8 + 4 * p);
      // ① 홈 — 키가 빠져나간 자리
      const gr = ctx.createLinearGradient(0, sy - 1, 0, sy + sink);
      gr.addColorStop(0, `rgba(34,22,36,${0.48 * p})`);
      gr.addColorStop(0.55, `rgba(34,22,36,${0.30 * p})`);
      gr.addColorStop(1, `rgba(34,22,36,${0.16 * p})`);
      ctx.fillStyle = gr;
      ctx.fillRect(sx, sy - 1, sw, sink + 1);
      // ② 조각 — 제자리로 내려간 사각형 안에서만
      ctx.save();
      ctx.beginPath();
      ctx.rect(sx, sy + sink, sw, Math.max(2, sh - sink));
      ctx.clip();
      drawSprite(ctx, img, R.x, R.y + sink, R.w, R.h);
      // 조각 윗면의 눌림 그늘
      const fh = Math.min(7, sh * 0.26);
      const gs = ctx.createLinearGradient(0, sy + sink, 0, sy + sink + fh);
      gs.addColorStop(0, `rgba(34,22,36,${0.42 * p})`);
      gs.addColorStop(1, 'rgba(34,22,36,0)');
      ctx.fillStyle = gs;
      ctx.fillRect(sx, sy + sink, sw, fh);
      // 조각 아래쪽 — 바닥에 닿은 자리의 밝은 선 (타격감)
      ctx.fillStyle = `rgba(255,255,255,${0.20 * p})`;
      ctx.fillRect(sx, sy + sh - Math.max(1.5, sh * 0.05), sw, Math.max(1.5, sh * 0.05));
      ctx.restore();
      // ③ 홈 아래 모서리의 밝은 턱 — 홈과 조각의 경계를 부드럽게
      ctx.fillStyle = `rgba(255,255,255,${0.16 * p})`;
      ctx.fillRect(sx, sy + sink - 1, sw, 1);
    }
    ctx.restore();

    /* v1.6.2 — 눌린 자리에서 퍼지는 물결 링 (부품형은 그 키 둘레, 한 덩어리는 손끝 둘레) */
    if (press > 0.05) {
      const pt = this._pressPt;
      const t = this.t || 0;
      const age = pt ? clamp(t - pt.t, 0, 0.5) : 0.5;
      const k = age / 0.5;
      let bx = pt ? pt.x : cx;
      let by = pt ? pt.y : R.y + R.h * 0.5;
      let r0 = R.w * 0.05;
      let r1 = R.w * 0.13;
      // 부품형이면 눌린 키의 아래쪽 가운데에서 퍼진다
      let kw = 0;
      for (const kk of this.keys) {
        const p = clamp(kk.press, this.profile.minPress, this.travel) / Math.max(0.001, this.travel);
        if (p > 0.05 && kk.part.kind !== 'whole') {
          kw = kk.part.nw * R.w;
          bx = R.x + (kk.part.nx + kk.part.nw * 0.5) * R.w;
          by = R.y + (kk.part.ny + kk.part.nh) * R.h;
          r0 = kw * 0.42;
          r1 = kw * 1.06;   // v1.6.3 — 손가락에 가리지 않게 건반 밖까지 퍼진다
          break;
        }
      }
      const rr = r0 + (r1 - r0) * k;
      const al = Math.min(1, press * 1.4);
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(bx, by, rr, rr * 0.66, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255,255,255,${0.5 * (1 - k) * al})`;
      ctx.lineWidth = 2.4 * (1 - k) + 0.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(bx, by, rr * 1.85, rr * 1.24, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255,255,255,${0.26 * (1 - k) * al})`;
      ctx.lineWidth = 1.6 * (1 - k) + 0.4;
      ctx.stroke();
      ctx.restore();
    }

    // v1.6.2 — 만두 클리커의 김 — 원화 위에 매 프레임 피어오른다
    if (this.specialId === 'mandu') {
      this._drawSteam(ctx, R.x + R.w * 0.47, R.y + R.h * 0.185, R.w * 0.92);
    }
    if (t0) {
      const dt = performance.now() - t0;
      this.drawMs = this.drawMs ? this.drawMs * 0.9 + dt * 0.1 : dt;
    }
  }

  /* v1.6.2 — 김이 피어오르는 애니메이션.
     줄기마다 태어나 상승 → 퍼짐 → 사라짐을 반복한다. 매 프레임 계산만 하고 배열을 만들지 않아
     60fps 예산을 거의 쓰지 않는다(줄기 5개 × 베지어 1개). */
  _drawSteam(ctx, x, y, s) {
    const t = this.t || 0;
    const n = 6;
    const rise = s * 0.26;
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const speed = 0.26 + (i % 3) * 0.045;
      const ph = (t * speed + i * 0.21) % 1;
      // 0→0.18 살아나고, 0.75→1 사라진다
      const fade = Math.min(1, ph / 0.18) * Math.min(1, (1 - ph) / 0.28);
      if (fade <= 0.01) continue;
      const bx = x + (i - (n - 1) / 2) * s * 0.072 + Math.sin(ph * 3.1 + i * 1.7) * s * 0.016;
      const yy = y - ph * rise;
      const sway = Math.sin(ph * 5.8 + i * 2.1) * s * 0.030;
      const len = s * (0.085 + 0.075 * ph);
      const w = Math.max(1.6, s * (0.014 + 0.020 * ph));
      // 세 겹 — 가는 심 + 중간 번짐 + 넓고 옅은 안개
      for (let k = 0; k < 3; k++) {
        const lw = w * (1 + k * 1.9);
        const al = (0.26 - k * 0.07) * fade;
        if (al <= 0.01) continue;
        ctx.strokeStyle = `rgba(255,255,255,${al})`;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(bx, yy);
        ctx.bezierCurveTo(
          bx + sway * (1 + k * 0.2), yy - len * 0.36,
          bx - sway * 1.6, yy - len * 0.70,
          bx + sway * 2.1, yy - len,
        );
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /** v1.6.1 — ?art=proc 전환 시 배치를 다시 잡는다 */
  refreshArt() {
    this.specialLayer = null;
    this._specialKey = '';
    this._artKey = '';
    this.capLayers = null;
    this.capIndex = null;
    if (this.w && this.h) this.layout(this.w, this.h);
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
    const key = `${ART.variant}|${this.switchType}|${this.keyLayout}|${this.themeInfo.id}|${Math.round(this.w)}x${Math.round(this.h)}|${Math.round(k0.w)}x${Math.round(k0.h)}|tex:${this.texture ? this.textureVersion : 'none'}`;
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
      const ck = `${ci}:${String(k.glyph)}`;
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
    pg.addColorStop(0, 'rgba(255,255,255,0.58)');
    pg.addColorStop(1, 'rgba(236,229,250,0.54)');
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

    /* v1.5.0 — 커스텀 사진 무늬: 상판에 사진을 인쇄하듯 얹는다 */
    if (this.texture) {
      ctx.save();
      ctx.globalAlpha = 0.68;
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(this.texture, 0, 0, w, h);
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.drawImage(this.texture, 0, 0, w, h);
      ctx.restore();
    }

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

    // 레전드 — 그림 아이콘이면 실제 모양을, 아니면 글자를 그린다
    if (ICONS[glyph]) {
      ctx.save();
      ICONS[glyph](ctx, w, h, c);
      ctx.restore();
      return;
    }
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
      special: this.special ? this.themeInfo.id : null,
      artPath: this.spriteLayout ? 'sprite' : 'proc',
      parts: this.special ? this.keys.length : 0,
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
      sense: (this.switchInfo && this.switchInfo.sense) || '',
      feel: (this.switchInfo && this.switchInfo.feel) || '',
      bump: prof.bump ? { ...prof.bump } : null,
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
