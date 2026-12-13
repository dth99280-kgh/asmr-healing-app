/* custom.js — v1.5.0 1단계 「나만의 커스텀 만들기」
   말랑꾹의 커스텀 만들기 구조(대상 토이 4종 × 색 6종 × 소리 3종 + 내 사진)를
   몽글꾹 파스텔 톤으로 옮긴다.

   - 색: 기준 디자인(토이별 대표 팔레트)의 명도·채도를 그대로 두고 색상(hue)만
     목표 색으로 옮겨 4종 토이 모두 같은 계열의 파스텔이 되게 한다.
   - 사진: 기기 안에서만 256×256 정사각 크롭 → 고른 색으로 물들여 텍스처를 만든다.
     (서버 전송 없음, 용량 초과 시 저장을 건너뛰고 알린다)
   - 소리: js/audio.js 의 customSound() 3종(말랑·크런치·샤베트)을 토이의 행동에
     맞춰 불러주는 프록시를 만든다.
   - 만든 조합은 localStorage에 최대 6개까지 남는다. */

import { art } from './screens.js';
import { SQUISHY_THEMES } from './toys/squishy.js';
import { WAX_THEMES } from './toys/wax.js';
import { KEYCAP_THEMES } from './toys/keycap.js';
import { SLIME_THEMES } from './toys/slime.js';

/* ── 1. 고를 수 있는 것들 ─────────────────────────────── */

export const CUSTOM_TOYS = [
  { id: 'squishy', name: '말랑이', noun: '말랑이' },
  { id: 'keycap', name: '키캡', noun: '키캡' },
  { id: 'wax', name: '왁뿌볼', noun: '왁뿌볼' },
  { id: 'slime', name: '슬라임', noun: '슬라임' },
];

/* 무지개는 한 색이 아니라 여러 색을 번갈아 쓰는 그라데이션이다 */
const RAINBOW_HUES = [342, 14, 46, 188, 266, 312];

export const CUSTOM_COLORS = [
  { id: 'white', name: '화이트', kind: 'white', hex: '#fffaf3', ball: 'radial-gradient(circle at 34% 30%,#ffffff,#f7efe2 72%)', swatch: 'linear-gradient(150deg,#ffffff,#f1eae0)' },
  { id: 'pink', name: '핑크', kind: 'hue', hue: 342, hex: '#ffb6c9', light: 3, sat: 4, ball: 'radial-gradient(circle at 34% 30%,#fff2f6,#ff9dbb 74%)', swatch: 'linear-gradient(150deg,#fff1f5,#ff9dbb)' },
  /* 노랑은 같은 명도에서도 탁해 보이므로 조금 밝고 쨍하게 올린다 */
  { id: 'yellow', name: '옐로우', kind: 'hue', hue: 44, hex: '#ffd77a', light: 11, sat: 12, ball: 'radial-gradient(circle at 34% 30%,#fffceb,#ffc94f 74%)', swatch: 'linear-gradient(150deg,#fffbe8,#ffcf63)' },
  { id: 'sky', name: '스카이', kind: 'hue', hue: 206, hex: '#a8cdf0', light: 3, sat: 3, ball: 'radial-gradient(circle at 34% 30%,#f2faff,#7fb6e8 74%)', swatch: 'linear-gradient(150deg,#eef8ff,#8fc0ea)' },
  { id: 'lavender', name: '라벤더', kind: 'hue', hue: 264, hex: '#c3b0f0', light: 3, sat: 3, ball: 'radial-gradient(circle at 34% 30%,#f8f3ff,#a98ff0 74%)', swatch: 'linear-gradient(150deg,#f6f1ff,#b39ff0)' },
  {
    id: 'rainbow', name: '무지개', kind: 'rainbow', hex: '#ffb6c9', light: 6, sat: 6,
    ball: 'linear-gradient(120deg,#ffd6e6,#ffeaa8 35%,#cfe6ff 68%,#d6f7ea)',
    swatch: 'linear-gradient(120deg,#ffd6e6,#ffeaa8 35%,#cfe6ff 68%,#d6f7ea)',
  },
];

export const CUSTOM_SOUNDS = [
  { id: 'mallow', name: '말랑', sub: '부드러운 저음이 쫀득하게' },
  { id: 'crunch', name: '크런치', sub: '바삭한 고주파 알갱이' },
  { id: 'sorbet', name: '샤베트', sub: '사각사각 맑은 결정' },
];

export const MAX_PRESETS = 6;
const KEY = 'monggeulkkuk.custom.v1';

export const colorById = (id) => CUSTOM_COLORS.find((c) => c.id === id) || CUSTOM_COLORS[1];
export const soundById = (id) => CUSTOM_SOUNDS.find((s) => s.id === id) || CUSTOM_SOUNDS[0];
export const customToyById = (id) => CUSTOM_TOYS.find((t) => t.id === id) || CUSTOM_TOYS[0];

/* ── 2. 색 계산 (HSL 왕복) ─────────────────────────────── */

const clamp255 = (v) => Math.max(0, Math.min(255, Math.round(v)));

function hexToRgb(hex) {
  let h = String(hex || '').replace('#', '').trim();
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (h.length !== 6 || /[^0-9a-f]/i.test(h)) return { r: 255, g: 255, b: 255 };
  const n = parseInt(h, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

const rgbToHex = (r, g, b) => `#${[r, g, b]
  .map((v) => clamp255(v).toString(16).padStart(2, '0')).join('')}`;

function rgbToHsl({ r, g, b }) {
  const R = r / 255, G = g / 255, B = b / 255;
  const max = Math.max(R, G, B), min = Math.min(R, G, B);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let s = 0;
  if (d > 1e-6) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === R) h = ((G - B) / d + (G < B ? 6 : 0)) * 60;
    else if (max === G) h = ((B - R) / d + 2) * 60;
    else h = ((R - G) / d + 4) * 60;
  }
  return { h, s: s * 100, l: l * 100 };
}

function hslToHex(h, s, l) {
  const H = ((h % 360) + 360) % 360;
  const S = Math.max(0, Math.min(100, s)) / 100;
  const L = Math.max(0, Math.min(100, l)) / 100;
  if (S < 1e-4) {
    const v = L * 255;
    return rgbToHex(v, v, v);
  }
  const q = L < 0.5 ? L * (1 + S) : L + S - L * S;
  const p = 2 * L - q;
  const hue = (t) => {
    let T = t;
    if (T < 0) T += 1;
    if (T > 1) T -= 1;
    if (T < 1 / 6) return p + (q - p) * 6 * T;
    if (T < 1 / 2) return q;
    if (T < 2 / 3) return p + (q - p) * (2 / 3 - T) * 6;
    return p;
  };
  const k = H / 360;
  return rgbToHex(hue(k + 1 / 3) * 255, hue(k) * 255, hue(k - 1 / 3) * 255);
}

/** 기준 색을 고른 색 계열로 옮긴다. i는 팔레트 안에서의 자리(무지개용) */
function recolor(hex, color, i = 0, { lightAdd = 0, satMul = 1, satAdd = 0 } = {}) {
  const { h, s, l } = rgbToHsl(hexToRgb(hex));
  if (color.kind === 'white') {
    /* 화이트는 채도를 거의 지우고 밝기만 조금 올린다 — 순백이 아니라 우윳빛 */
    return hslToHex(h, s * 0.10, Math.min(99, l + 4 + lightAdd));
  }
  const hue = color.kind === 'rainbow' ? RAINBOW_HUES[i % RAINBOW_HUES.length] : color.hue;
  const tweak = color.light || 0;
  const sat = Math.max(0, Math.min(96,
    s * satMul + satAdd + (color.sat || 0) + (color.kind === 'rainbow' ? 4 : 0)));
  return hslToHex(hue, sat, Math.max(0, Math.min(100, l + lightAdd + tweak)));
}

const darken = (hex, k = 0.52) => {
  const { h, s, l } = rgbToHsl(hexToRgb(hex));
  return hslToHex(h, Math.min(100, s * 1.06), l * k);
};

/* ── 3. 토이별 팔레트 ─────────────────────────────────── */

const squishyBase = () => SQUISHY_THEMES[0];
const waxBase = () => WAX_THEMES[0];
const slimeBase = () => SLIME_THEMES[0];
const keycapBase = () => KEYCAP_THEMES[0].colors;

/** 고른 색으로 만든 테마 객체 — 토이의 themeInfo 자리에 끼워 넣는다 */
export function paletteFor(toyId, colorId) {
  const color = colorById(colorId);
  const r = (hex, i = 0, opt) => recolor(hex, color, i, opt);
  const id = `custom-${colorId}`;
  const name = `${color.name} ${customToyById(toyId).noun}`;

  if (toyId === 'keycap') {
    const pal = keycapBase().map((c, i) => ({
      base: r(c.base, i),
      light: r(c.light, i, { lightAdd: 3 }),
      dark: r(c.dark, i),
      ink: darken(r(c.base, i), 0.52),
    }));
    return { id, name, swatch: color.swatch, colors: pal };
  }

  if (toyId === 'wax') {
    const T = waxBase();
    return {
      id, name, swatch: color.swatch,
      shell: [r(T.shell[0], 0), r(T.shell[1], 1), r(T.shell[2], 2)],
      deep: r(T.deep, 3, { lightAdd: -4 }),
      glitter: [r(T.glitter[0], 1, { lightAdd: 4 }), r(T.glitter[1], 2), r(T.glitter[2], 4), r(T.glitter[3], 3)],
      core: [r(T.core[0], 0, { lightAdd: 3 }), r(T.core[1], 1), r(T.core[2], 2)],
      spark: r(T.spark, 4, { lightAdd: 6 }),
      gloss: 1.24,
      fill: {
        id: 'custom',
        name: `${color.name} 크림`,
        c1: r(T.fill.c1, 0, { lightAdd: 3 }),
        c2: r(T.fill.c2, 1),
        c3: r(T.fill.c3, 2),
        speck: r(T.fill.speck, 3, { lightAdd: -8 }),
      },
    };
  }

  if (toyId === 'slime') {
    const T = slimeBase();
    return {
      id, name, swatch: color.swatch,
      c1: r(T.c1, 0, { lightAdd: 2 }),
      c2: r(T.c2, 1),
      c3: r(T.c3, 2),
      deep: r(T.deep, 3, { lightAdd: -3 }),
      glow: r(T.glow, 0, { lightAdd: 3 }),
      gloss: 1.18,
    };
  }

  const T = squishyBase();
  return {
    id, name, swatch: color.swatch,
    c1: r(T.c1, 0, { lightAdd: 1 }),
    c2: r(T.c2, 1),
    c3: r(T.c3, 2),
    deep: r(T.deep, 3),
    shadow: r(T.shadow, 4, { lightAdd: -3 }),
    cheek: '#ff8da4',
    eye: darken(r(T.deep, 3), 0.46),
    deco: 'sprinkle',
  };
}

/** 커스텀 재생 중인 토이에 팔레트를 끼운다. 디자인 목록은 건드리지 않는다. */
export function applyCustomLook(toy, preset) {
  if (!toy) return null;
  const look = paletteFor(preset.toy, preset.color);
  Object.defineProperty(toy, 'themeInfo', {
    configurable: true, enumerable: false, get: () => look,
  });
  toy.customLook = look;
  toy.customPreset = { ...preset };
  if (toy.themes) toy.themePanelLabel = '내 커스텀 색';
  if (typeof toy._paintThemeColors === 'function') toy._paintThemeColors();
  toy._toyKey = '';
  toy._artKey = '';
  toy.capLayers = null;
  toy.capIndex = null;
  /* 커스텀 재생 중에는 디자인 시트로 색을 바꾸지 않는다 (커스텀 시트에서 바꾼다) */
  toy.setTheme = function setThemeLocked() { return false; };
  return look;
}

/* ── 4. 사진 → 텍스처 ─────────────────────────────────── */

const TEX_SIDE = 256;
const photoCache = new Map();
let texVersion = 0;

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('decode'));
    img.src = url;
  });
}

function makeCanvas(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
}

/** 가운데 정사각 크롭 → 256px → JPEG dataURL (기기 안에서만) */
async function bakePhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const c = makeCanvas(TEX_SIDE);
    const ctx = c.getContext('2d');
    const iw = img.naturalWidth || img.width || TEX_SIDE;
    const ih = img.naturalHeight || img.height || TEX_SIDE;
    const side = Math.min(iw, ih);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, (iw - side) / 2, (ih - side) / 2, side, side, 0, 0, TEX_SIDE, TEX_SIDE);
    return c.toDataURL('image/jpeg', 0.72);
  } finally {
    try { URL.revokeObjectURL(url); } catch (e) { /* noop */ }
  }
}

/** 기기에서 고른 사진 파일 → 저장할 dataURL */
export async function photoFromFile(file) {
  if (!file) return { ok: false, reason: 'empty' };
  const type = String(file.type || '');
  if (type && !type.startsWith('image/')) return { ok: false, reason: 'type' };
  try {
    const dataURL = await bakePhoto(file);
    return { ok: true, dataURL, name: (file.name || '내 사진').slice(0, 40), bytes: dataURL.length };
  } catch (e) {
    return { ok: false, reason: 'decode' };
  }
}

/** 사진 + 색 → 토이 표면 텍스처 (사진이 없으면 null — 색은 팔레트가 맡는다) */
export async function textureFor(colorId, photo) {
  if (!photo) return null;
  const key = `${colorId}|${photo.length}|${photo.slice(-40)}`;
  if (photoCache.has(key)) return photoCache.get(key);
  const color = colorById(colorId);
  const look = paletteFor('squishy', colorId);
  const main = look.c3;

  const c = makeCanvas(TEX_SIDE);
  const ctx = c.getContext('2d');
  /* 바탕 — 고른 색 */
  if (color.kind === 'rainbow') {
    const g = ctx.createLinearGradient(0, 0, TEX_SIDE, TEX_SIDE);
    RAINBOW_HUES.forEach((h, i) => g.addColorStop(i / (RAINBOW_HUES.length - 1), hslToHex(h, 72, 82)));
    ctx.fillStyle = g;
  } else {
    const g = ctx.createRadialGradient(TEX_SIDE * 0.38, TEX_SIDE * 0.32, 8, TEX_SIDE * 0.5, TEX_SIDE * 0.5, TEX_SIDE * 0.72);
    g.addColorStop(0, recolorForTexture(color, 0, 10));
    g.addColorStop(0.62, main);
    g.addColorStop(1, recolorForTexture(color, 2, -8));
    ctx.fillStyle = g;
  }
  ctx.fillRect(0, 0, TEX_SIDE, TEX_SIDE);

  try {
    const img = await loadImage(photo);
    /* 사진의 밝기만 받아 고른 색으로 물들인다(luminosity) — 파스텔 톤이 유지된다 */
    ctx.save();
    ctx.globalCompositeOperation = 'luminosity';
    ctx.globalAlpha = 0.92;
    ctx.drawImage(img, 0, 0, TEX_SIDE, TEX_SIDE);
    ctx.restore();
    /* 살짝만 대비를 받쳐 무니가 또렸해지도록 */
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.20;
    ctx.drawImage(img, 0, 0, TEX_SIDE, TEX_SIDE);
    ctx.restore();
    /* 과하게 어두워진 부분은 색으로 한 번 더 덮어 밝힌다 */
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = main;
    ctx.fillRect(0, 0, TEX_SIDE, TEX_SIDE);
    ctx.restore();
  } catch (e) {
    /* 사진을 못 읽어도 색 텍스처로 계속 */
  }

  /* 위에서 내려오는 부드러운 빛 + 가장자리 페더 */
  const hi = ctx.createLinearGradient(0, 0, TEX_SIDE * 0.6, TEX_SIDE);
  hi.addColorStop(0, 'rgba(255,255,255,0.34)');
  hi.addColorStop(0.5, 'rgba(255,255,255,0.06)');
  hi.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hi;
  ctx.fillRect(0, 0, TEX_SIDE, TEX_SIDE);

  ctx.globalCompositeOperation = 'destination-in';
  const fade = ctx.createRadialGradient(TEX_SIDE / 2, TEX_SIDE / 2, TEX_SIDE * 0.31, TEX_SIDE / 2, TEX_SIDE / 2, TEX_SIDE * 0.5);
  fade.addColorStop(0, 'rgba(0,0,0,1)');
  fade.addColorStop(0.64, 'rgba(0,0,0,1)');
  fade.addColorStop(0.84, 'rgba(0,0,0,0.80)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, TEX_SIDE, TEX_SIDE);
  ctx.globalCompositeOperation = 'source-over';

  if (photoCache.size > 8) photoCache.delete(photoCache.keys().next().value);
  photoCache.set(key, c);
  return c;
}

function recolorForTexture(color, i, lightAdd) {
  return recolor('#ffd9c9', color, i, { lightAdd });
}

export function nextTextureVersion() {
  texVersion += 1;
  return texVersion;
}

export function clearTextureCache() {
  photoCache.clear();
}

/* ── 5. 소리 — 토이의 행동을 커스텀 소리로 바꿔주는 프록시 ── */

const proxyStats = new WeakMap();

export function audioProxy(base, soundId) {
  const stats = { sound: soundId, calls: 0, byAction: {} };
  const hit = (action, power = 1) => {
    stats.calls += 1;
    stats.byAction[action] = (stats.byAction[action] || 0) + 1;
    if (base && typeof base.customSound === 'function') base.customSound(soundId, action, power);
  };
  const map = {
    squishPress: () => hit('press', 1),
    squishDrag: () => hit('drag', 0.7),
    squishRelease: () => hit('release', 1),
    keyDown: () => hit('tap', 1),
    keyUp: () => hit('up', 0.6),
    waxCrack: (p) => hit('press', p || 1),
    waxScrape: () => hit('drag', 0.6),
    waxShatter: () => hit('burst', 1.35),
    waxReset: () => hit('release', 0.8),
    slimePull: () => hit('drag', 0.8),
    slimeSnap: () => hit('burst', 1.2),
    slimeRelease: () => hit('release', 0.9),
  };
  const bound = new Map();
  const proxy = new Proxy(base, {
    get(target, prop) {
      if (Object.prototype.hasOwnProperty.call(map, prop)) return map[prop];
      const v = Reflect.get(target, prop, target);
      if (typeof v === 'function') {
        let b = bound.get(prop);
        if (!b) { b = v.bind(target); bound.set(prop, b); }
        return b;
      }
      return v;
    },
  });
  proxyStats.set(proxy, stats);
  return proxy;
}

export const statsOf = (proxy) => proxyStats.get(proxy) || null;

/* ── 6. 저장 (localStorage · 최대 6개) ─────────────────── */

const isToy = (id) => CUSTOM_TOYS.some((t) => t.id === id);
const isColor = (id) => CUSTOM_COLORS.some((c) => c.id === id);
const isSound = (id) => CUSTOM_SOUNDS.some((s) => s.id === id);

function normalizePreset(p) {
  if (!p || typeof p !== 'object') return null;
  if (!isToy(p.toy) || !isColor(p.color) || !isSound(p.sound)) return null;
  const photo = typeof p.photo === 'string' && p.photo.startsWith('data:image/') && p.photo.length < 240000
    ? p.photo : '';
  return {
    id: presetId(p.toy, p.color, p.sound, !!photo),
    toy: p.toy,
    color: p.color,
    sound: p.sound,
    photo,
    at: Number(p.at) || Date.now(),
  };
}

const presetId = (toy, color, sound, hasPhoto) => `${toy}-${color}-${sound}${hasPhoto ? '-p' : ''}`;

export function presetLabel(p) {
  return `${colorById(p.color).name} ${customToyById(p.toy).noun}`;
}

export function presetSub(p) {
  return `${soundById(p.sound).name} 소리${p.photo ? ' · 내 사진' : ''}`;
}

export function presetSwatch(p) {
  const c = colorById(p.color);
  return p.photo ? `url(${p.photo})` : c.swatch;
}

function readPresets() {
  let raw = [];
  try { raw = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { raw = []; }
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const p of raw) {
    const n = normalizePreset(p);
    if (n && !out.some((q) => q.id === n.id)) out.push(n);
    if (out.length >= MAX_PRESETS) break;
  }
  return out;
}

export const custom = {
  presets: [],
  draft: { toy: 'squishy', color: 'pink', sound: 'mallow', photo: '', photoName: '' },
  lastSaved: 'idle',      // 'idle' | 'ok' | 'quota'

  load() {
    this.presets = readPresets();
    return this.presets;
  },

  beginDraft(seed = {}) {
    const base = { toy: 'squishy', color: 'pink', sound: 'mallow', photo: '', photoName: '' };
    const d = { ...base, ...seed };
    if (!isToy(d.toy)) d.toy = base.toy;
    if (!isColor(d.color)) d.color = base.color;
    if (!isSound(d.sound)) d.sound = base.sound;
    d.photo = typeof d.photo === 'string' && d.photo.startsWith('data:image/') ? d.photo : '';
    this.draft = d;
    return d;
  },

  /** 초안을 그대로 저장(같은 조합이면 시각만 갱신) — 최대 6개, 넘치면 오래된 것부터 */
  upsert(preset) {
    const n = normalizePreset({ ...preset, at: Date.now() });
    if (!n) return null;
    const list = this.presets.slice();
    const i = list.findIndex((p) => p.id === n.id);
    if (i >= 0) list.splice(i, 1);
    list.unshift(n);
    this.presets = list.slice(0, MAX_PRESETS);
    this.save();
    return n;
  },

  remove(id) {
    const before = this.presets.length;
    this.presets = this.presets.filter((p) => p.id !== id);
    this.save();
    return before !== this.presets.length;
  },

  byId(id) {
    return this.presets.find((p) => p.id === id) || null;
  },

  save() {
    const write = (list) => {
      localStorage.setItem(KEY, JSON.stringify(list));
    };
    try {
      write(this.presets);
      this.lastSaved = 'ok';
      return { ok: true };
    } catch (e) {
      /* 용량 초과 — 사진을 뺀 색·소리 조합으로 줄여 다시 시도한다 */
      const slim = this.presets.map((p) => ({ ...p, photo: '' }));
      try {
        write(slim);
        this.presets = slim;
        this.lastSaved = 'quota';
        return { ok: true, reason: 'quota', stripped: true };
      } catch (err) {
        this.lastSaved = 'quota';
        return { ok: false, reason: 'quota' };
      }
    }
  },

  clearAll() {
    this.presets = [];
    photoCache.clear();
    try { localStorage.removeItem(KEY); } catch (e) { /* noop */ }
    return true;
  },

  resetDraft() {
    this.draft = { toy: 'squishy', color: 'pink', sound: 'mallow', photo: '', photoName: '' };
    return this.draft;
  },
};

custom.load();

/* ── 7. 시트 마크업 ───────────────────────────────────── */

const SND_ICONS = {
  mallow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 13c1.7-3.6 3.3-3.6 5 0s3.3 3.6 5 0 3.3-3.6 5 0"/></svg>',
  crunch: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15l3-5 3 4 3-7 3 5 4-3"/></svg>',
  sorbet: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M3 12h18M6 6l12 12M18 6 6 18"/></svg>',
};

/** 시트 본문 — 상태(초안 + 저장 목록)를 받아 HTML 문자열로 */
export function sheetHTML(state) {
  const draft = state.draft || custom.draft;
  const presets = state.presets || [];
  const hasPhoto = !!draft.photo;
  const toyName = customToyById(draft.toy).noun;

  const toys = CUSTOM_TOYS.map((t) => {
    const on = t.id === draft.toy;
    return `<button class="cs-toy ${on ? 'is-on' : ''}" data-cs-toy="${t.id}"
      role="radio" aria-checked="${on}" aria-label="${t.name} 커스텀">
      ${art(t.id, 'cs-toy-art')}
      <span class="cs-toy-name">${t.name}</span>
    </button>`;
  }).join('');

  const colors = CUSTOM_COLORS.map((c) => {
    const on = c.id === draft.color;
    return `<button class="cs-color ${on ? 'is-on' : ''}" data-cs-color="${c.id}"
      role="radio" aria-checked="${on}" aria-label="${c.name}">
      <i class="cs-color-dot" style="background:${c.ball || c.swatch}" aria-hidden="true"></i>
      <span>${c.name}</span>
    </button>`;
  }).join('');

  const sounds = CUSTOM_SOUNDS.map((s) => {
    const on = s.id === draft.sound;
    return `<button class="cs-snd ${on ? 'is-on' : ''}" data-cs-sound="${s.id}"
      role="radio" aria-checked="${on}" aria-label="${s.name} 소리 · ${s.sub}">
      <span class="cs-snd-ico" aria-hidden="true">${SND_ICONS[s.id] || ''}</span>
      <span class="cs-snd-text"><b>${s.name}</b><small>${s.sub}</small></span>
      <span class="cs-snd-play" aria-hidden="true">${on ? '미리듣기' : '듣기'}</span>
    </button>`;
  }).join('');

  const saved = presets.length ? `<div class="cs-saved">${presets.map((p) => `
    <div class="cs-saved-item">
      <button class="cs-saved-open" data-cs-preset="${p.id}" aria-label="${presetLabel(p)} ${presetSub(p)} 로 만지기">
        <i class="cs-saved-sw" style="background:${presetSwatch(p)};background-size:cover;background-position:center" aria-hidden="true"></i>
        <span class="cs-saved-text"><b>${presetLabel(p)}</b><small>${presetSub(p)}</small></span>
      </button>
      <button class="cs-saved-del" data-cs-del="${p.id}" aria-label="${presetLabel(p)} 지우기">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
      </button>
    </div>`).join('')}</div>`
    : `<p class="cs-empty" role="status">아직 만든 커스텀이 없어요.<br>조합을 고르고 아래 버튼을 누르면 여기에 쌓여요.</p>`;

  return `
    <div class="cs-block">
      <div class="cs-label"><span>무엇을 만들까요</span><em>4종</em></div>
      <div class="cs-toys" role="radiogroup" aria-label="커스텀 대상 장난감">${toys}</div>
    </div>

    <div class="cs-block">
      <div class="cs-label"><span>내 사진</span><em>${hasPhoto ? '사진 + 색' : '색만 쓰는 중'}</em></div>
      <div class="cs-photo">
        <button class="cs-photo-btn ${hasPhoto ? 'has' : ''}" data-cs-photo
          aria-label="${hasPhoto ? '사진 바꾸기' : '사진 넣기'}">
          ${hasPhoto ? `<img src="${draft.photo}" alt="">` : '<span class="cs-plus" aria-hidden="true">+</span>'}
          ${hasPhoto ? `<i class="cs-photo-tint" style="background:${colorById(draft.color).swatch}" aria-hidden="true"></i>` : ''}
        </button>
        <div class="cs-photo-meta">
          <b>${hasPhoto ? `사진을 ${colorById(draft.color).name} 빛으로 물들여 써요` : '사진을 넣으면 무늬가 돼요'}</b>
          <span>기기 안에서 256px로 줄여 써요 · 서버로 보내지 않아요</span>
        </div>
        ${hasPhoto ? '<button class="cs-photo-clear" data-cs-photo-clear aria-label="사진 빼기">빼기</button>' : ''}
      </div>
      <input type="file" id="cs-photo-input" accept="image/*" hidden>
    </div>

    <div class="cs-block">
      <div class="cs-label"><span>색 고르기</span><em>6종</em></div>
      <div class="cs-colors" role="radiogroup" aria-label="색 고르기">${colors}</div>
    </div>

    <div class="cs-block">
      <div class="cs-label"><span>소리 고르기</span><em>눌러서 들어보세요</em></div>
      <div class="cs-sounds" role="radiogroup" aria-label="소리 고르기">${sounds}</div>
      <p class="cs-note">말랑은 낮고 둥근 쫀득, 크런치는 바삭한 고주파 알갱이, 샤베트는 맑은 과립이 사각사각.</p>
    </div>

    <div class="cs-block">
      <div class="cs-label"><span>만든 커스텀</span><em>${presets.length} / ${MAX_PRESETS}</em></div>
      ${saved}
    </div>

    <p class="cs-note cs-note-end">지금 조합 · <b>${colorById(draft.color).name} ${toyName}</b> · ${soundById(draft.sound).name} 소리${hasPhoto ? ' · 내 사진' : ''}</p>
  `;
}

export function sheetSub(draft) {
  const d = draft || custom.draft;
  return `${customToyById(d.toy).name} · ${colorById(d.color).name} · ${soundById(d.sound).name} 소리`;
}
