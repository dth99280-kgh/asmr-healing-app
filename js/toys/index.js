/* toys/index.js — 장난감 메타데이터와 팩토리 */

import { Squishy } from './squishy.js';
import { Wax } from './wax.js';
import { Keycap } from './keycap.js';
import { Slime } from './slime.js';
import { Popit } from './popit.js';
import { Soap } from './soap.js';
import { Bubblewrap } from './bubble.js';
import { Sand } from './sand.js';
import { Jelly } from './jelly.js';

import { SQUISHY_THEMES } from './squishy.js';
import { WAX_THEMES } from './wax.js';
import { KEYCAP_THEMES } from './keycap.js';
import { SLIME_THEMES } from './slime.js';
import { POPIT_THEMES } from './popit.js';
import { SOAP_THEMES } from './soap.js';
import { BUBBLE_THEMES } from './bubble.js';
import { SAND_THEMES } from './sand.js';
import { JELLY_THEMES } from './jelly.js';

/* 토이별 디자인 목록 — 바텀시트가 읽는다 */
export const THEME_LISTS = {
  squishy: SQUISHY_THEMES,
  wax: WAX_THEMES,
  keycap: KEYCAP_THEMES,
  slime: SLIME_THEMES,
  popit: POPIT_THEMES,
  soap: SOAP_THEMES,
  bubble: BUBBLE_THEMES,
  sand: SAND_THEMES,
  jelly: JELLY_THEMES,
};

export function themeList(id) { return THEME_LISTS[id] || []; }

/** 디자인 id(또는 숫자 인덱스) → 그 토이의 배열 인덱스 */
export function themeIndexOf(id, themeId) {
  const list = themeList(id);
  if (!list.length) return 0;
  if (typeof themeId === 'number' && Number.isFinite(themeId)) {
    return ((Math.trunc(themeId) % list.length) + list.length) % list.length;
  }
  const i = list.findIndex((t) => t.id === themeId);
  return i < 0 ? 0 : i;
}

export const TOYS = [
  {
    id: 'squishy', name: '말랑이', tag: '쫀득 말랑', order: 1, ready: true,
    desc: '꾹 누르면 쫀득하게 되돌아와요',
    accent: 'linear-gradient(150deg,#ffe3ec,#ff9fba)',
    glow: 'rgba(255,178,204,.55)',
    hint: '공을 꾹 눌러보세요 · 잡아당겨도 돼요',
  },
  {
    id: 'wax', name: '왁뿌볼', tag: '바삭 콰사삭', order: 2, ready: true,
    desc: '톡톡 두드리면 콰삭 터져요',
    accent: 'linear-gradient(150deg,#fff0f6,#ff9fbf)',
    glow: 'rgba(255,170,200,.55)',
    hint: '볼을 톡톡 두드려 균열을 내보세요',
  },
  {
    id: 'keycap', name: '키캡', tag: '6축 타건', order: 3, ready: true,
    desc: '스위치 6종의 타건감을 손끝으로',
    accent: 'linear-gradient(150deg,#f2ecff,#b9a6f0)',
    glow: 'rgba(190,168,245,.55)',
    hint: '키캡을 눌러 소리를 들어보세요',
  },
  {
    id: 'slime', name: '슬라임', tag: '쫀득 쭉쭉', order: 4, ready: true,
    desc: '끈적하게 늘어나는 투명 슬라임',
    accent: 'linear-gradient(150deg,#e9fff8,#8ed9c5)',
    glow: 'rgba(140,225,203,.55)',
    hint: '잡아당겨 보세요 · 아래 색을 골라 섞을 수도 있어요',
  },
  {
    id: 'popit', name: '팝잇', tag: '톡톡 뽁뽁', order: 5, ready: true,
    desc: '톡톡 눌러 뒤집는 실리콘 버블',
    accent: 'linear-gradient(150deg,#fffaf0,#ffc98a)',
    glow: 'rgba(255,200,140,.55)',
    hint: '버블을 톡톡 눌러보세요 · 다 누르면 새 판이 와요',
  },
  {
    id: 'soap', name: '비누 자르기', tag: '사각 사르륵', order: 6, ready: true,
    desc: '사각사각 얇게 밀어내는 비누',
    accent: 'linear-gradient(150deg,#f2f8ff,#a9c8f5)',
    glow: 'rgba(168,200,245,.55)',
    hint: '비누 위를 좌우로 밀어 얇게 잘라보세요',
  },
  {
    id: 'bubble', name: '뽁뽁이', tag: '뽁뽁 뽁뽁', order: 7, ready: true,
    desc: '손끝으로 뽁뽁 터지는 에어캡',
    accent: 'linear-gradient(150deg,#f6f8ff,#bcccf5)',
    glow: 'rgba(180,200,245,.55)',
    hint: '손가락으로 쓱 지나가며 터뜨려 보세요',
  },
  {
    id: 'sand', name: '모래 자르기', tag: '사락 사박', order: 8, ready: true,
    desc: '골을 파면 흘러내리는 키네틱 샌드',
    accent: 'linear-gradient(150deg,#fffaf2,#f6cfa0)',
    glow: 'rgba(246,205,160,.55)',
    hint: '모래를 그어 자르세요 · 다 긁으면 새 모래가 와요',
  },
  {
    id: 'jelly', name: '젤리', tag: '탱글 쫀득', order: 9, ready: true,
    desc: '누르면 탱글, 놓으면 지글지글',
    accent: 'linear-gradient(150deg,#fff4ff,#ffa9e8)',
    glow: 'rgba(255,170,232,.55)',
    hint: '젤리를 꾹 눌러보세요 · 놓으면 통통 튀어요',
  },
];

export function toyById(id) { return TOYS.find((t) => t.id === id) || null; }

export function createToy(id, opts = {}) {
  switch (id) {
    case 'squishy': return new Squishy(opts);
    case 'wax': return new Wax(opts);
    case 'keycap': return new Keycap(opts);
    case 'slime': return new Slime(opts);
    case 'popit': return new Popit(opts);
    case 'soap': return new Soap(opts);
    case 'bubble': return new Bubblewrap(opts);
    case 'sand': return new Sand(opts);
    case 'jelly': return new Jelly(opts);
    default: return null;
  }
}
