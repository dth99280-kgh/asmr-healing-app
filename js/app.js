/* app.js — 화면 라우팅 · 플레이 루프 · 입력 · PWA 등록 */

import { store, MAX_REQUESTS, REQUEST_MAX } from './store.js';
import { audio, SOUND_THEMES, TOY_TRIM } from './audio.js';
import { ART } from './draw.js';
import { drawStage, stageInfo, resetStage, sampleStage } from './stage.js';
import { backdropFor, BACKDROP_IDS, backdropInfo } from './backdrop.js';
import { TOYS, toyById, createToy, themeList, themeIndexOf } from './toys/index.js';
import { SWITCHES, SWITCH_PROFILES, KEYCAP_LAYOUTS } from './toys/keycap.js';
import { isNewDesign, shortName, toyBadge } from './showcase.js';
import { photoTexture } from './photo.js';
import {
  custom, CUSTOM_TOYS, CUSTOM_COLORS, CUSTOM_SOUNDS, MAX_PRESETS,
  colorById, soundById, customToyById, applyCustomLook,
  textureFor, photoFromFile, nextTextureVersion,
  audioProxy, statsOf, sheetHTML, sheetSub, presetLabel, presetSub,
} from './custom.js';
import { SquishyJump } from './game.js';
import { FidgetBoard, FIDGET_ITEMS } from './toys/fidget.js';
import { IronPlateIceCream, ICE_PALETTES } from './toys/icecream.js';
import { ChocoPuzzle } from './toys/choco.js';
import { HealingLoop, LOOP_KINDS } from './toys/loop.js';
import { AsmrToy, ASMR_KINDS } from './toys/asmr.js';
import { MalangUp, MalangFly } from './toys/up.js';
import { MalangShooting } from './toys/shot.js';
import { EPopit } from './toys/epopit.js';
import { JellyCut } from './toys/jellycut.js';
import { DOPA_TILES, dopaTile, dopaTileHTML, dopaTileCount } from './dopa.js';
import { EXTRA_TOYS, extraTile, extraTileHTML, extraTileCount } from './extra.js';
import { SandCarve } from './toys/sandcarve.js';
import { Foil } from './toys/foil.js';
import { GlassWipe } from './toys/glasswipe.js';
import { GlassBreak } from './toys/glassbreak.js';
import { Spinner } from './toys/spinner.js';
import { Gears } from './toys/gears.js';
import { TreeSpring } from './toys/treespring.js';
import { Piping } from './toys/piping.js';
import { Beads8 } from './toys/beads8.js';
import { BeadsZig } from './toys/beadszig.js';
import { WaterKeys } from './toys/waterkeys.js';
import { CatKeys } from './toys/catkeys.js';
import { GlassKiwi } from './toys/glasskiwi.js';
import { GlassBerry } from './toys/glassberry.js';
import { HeartScratch } from './toys/heartscratch.js';
import { ShadowBake } from './toys/shadow.js';
import { designThumb, clearThumbCache } from './toys/thumbs.js';
import { artPath, preloadSprites, spriteStats } from './toys/art.js';
import { VIB, VIB_GUIDE, patternFor, makeHaptic, vibrate, normalizePattern, PULSE_MAX, PATTERN_MAX } from './haptics.js';
import * as screens from './screens.js';

/* ── 오류 수집 (검증용) ───────────────────────────────── */
window.__ASMR_ERRORS = [];
window.addEventListener('error', (e) => {
  window.__ASMR_ERRORS.push(String(e.message || e.error || 'error'));
});
window.addEventListener('unhandledrejection', (e) => {
  window.__ASMR_ERRORS.push('unhandledrejection: ' + String(e.reason && e.reason.message || e.reason));
});

/* ── 진동 (v1.3.8 — 상황별 패턴 테이블은 js/haptics.js) ───── */
const vibOn = () => store.state.settings.vibrate !== false;
const haptic = makeHaptic({ type: null, enabled: vibOn });
const toyHaptic = (type) => makeHaptic({ type, enabled: vibOn });

/* ── 1단계: 연타 콤보 ─────────────────────────────────── */
const COMBO_WINDOW = 350;      // 이 안에 다음 입력이 오면 콤보 +1
const COMBO_RESET = 1000;      // 이만큼 입력이 없으면 0으로 리셋
const FX_MAX = 12;             // 동시에 떠 있는 의성어 최대 개수

/* ── v1.3.6: 행동에 맞는 의성어 ───────────────────────────
   토이가 올려보낸 행동(kind)에 붙은 단어만 쓴다. 한 행동 안의 동의어만 랜덤. */
const ACTION_WORDS = {
  squishy: { press: ['말랑'], pull: ['쭈욱'], hold: ['꾹'], release: ['말랑'] },
  slime: { press: ['말랑'], pull: ['쭈욱'], snap: ['뚝'], mix: ['주물주물'] },
  wax: { crack: ['아그작'], rub: ['우득'], burst: ['콰직'] },
  keycap: {
    keydown: { blue: '짤깍', red: '서걱', brown: '도각', topre: '보글', tactile: '도각', pebble: '또각' },
    keyup: ['톡'],
  },
  popit: { pop: ['톡'], newboard: ['톡톡'] },
  soap: { slice: ['사각'], sliceEnd: ['쓱'] },
  bubble: { pop: ['뽁'], pop3: ['톡톡'] },
  sand: { dig: ['사삭'], cut: ['사르르'] },
  jelly: { press: ['탱글'], wobble: ['말랑'] },
  jump: { jump: ['폴짝'], clear: ['통과'], speed: ['빠르게'], bump: ['말랑'] },
  /* v1.5.0 3단계 — 도파민존 */
  fidget: {
    flip: ['찰칵'], press: ['꾹'], popbtn: ['퐁'], tick: ['틱'], zip: ['쓱'], spin: ['드르륵'],
    /* v1.6.2 신규 5종 */
    tube: ['뽁'], sequin: ['쓱'], magnet: ['철컥'], boing: ['보잉'], gear: ['드르륵'],
  },
  icecream: {
    scrape: ['사각', '사각사각', '슥'], roll: ['말린 롤'], done: ['다 긁었다'], newtray: ['새 판'],
  },
  /* v1.6.0 4단계 — 초코 구슬 */
  choco: {
    pick: ['집었다'], flick: ['데굴'], crack: ['아그작'],
    break: ['파삭', '와그작'], bounce: ['또각'], done: ['다 깼다'], newtray: ['새 판'],
  },
  /* v1.7.0 — 도파민존 신규 12칸 */
  up: { land: ['딛'], step: ['딛'], fall: ['아래로'] },
  fly: { flap: ['팔랑'], score: ['통과'], crash: ['아야'] },
  mic: { press: ['드르륵'], rub: ['드르륵', '사각'] },
  ear: { press: ['보들'], rub: ['보들', '싹싹'], pop: ['톡'], done: ['다 닦았다'] },
  skin: { press: ['주르륵'], rub: ['주르륵', '보들'], done: ['촉촉'] },
  dog: { press: ['복슬'], rub: ['복슬', '쓰담'], done: ['좋아요'] },
  sea: { ripple: ['철썩'], spark2: ['찍'] },
  pond: { ripple: ['톡'], spark2: ['톡'] },
  fire: { ripple: ['타닥'], spark: ['타닥'] },
  jellycut: { slice: ['사르륵', '사각'], cup: ['한 컵'] },
  epopit: { pop: ['톡'], tick: ['틱'], clear: ['다 켰다'] },
  /* v1.8.0 — 새 장난감 8종 */
  sandcarve: { carve: ['사르르', '사박'], done: ['다 깎았다'] },
  foil: { press: ['콕', '오목'] },
  glasswipe: { wipe: ['쓱', '싹싹'] },
  glassbreak: { crack: ['금', '톡'], burst: ['와르르'] },
  spinner: { spin: ['드르륵', '팽팽'] },
  gears: { gear: ['드르륵', '또각'] },
  treespring: { press: ['꾹'], boing: ['보잉', '짤랑'] },
  piping: { squeeze: ['쭈욱', '쭉'] },
  /* v1.8.1 — 새 장난감 2차 */
  beads8: { press: ['집었다'], tick: ['딸깍', '데굴'], tilt: ['기울'], send: ['한 알', '톡'] },
  beadszig: { press: ['집었다'], tick: ['딸깍', '또각'], tilt: ['기울'], send: ['한 알', '톡'] },
  waterkeys: { press: ['톡'], hit: ['또롱', '물방울'] },
  catkeys: { press: ['야옹', '냐옹'], hit: ['골골'] },
  glasskiwi: { press: ['딸깍'], rub: ['반짝'] },
  glassberry: { press: ['딸깍'], rub: ['반짝'] },
  heartscratch: { press: ['긁'], scratch: ['사각', '사각사각'], done: ['다 긁었다'] },
  /* v1.8.4 — 섀도우 굽기 */
  shadow: { press: ['꾹', '뽀득'], scratch: ['사각', '보들'], done: ['다 걷어냈다'] },
};

/* 콤보는 이산 행동에서만 +1 — 늘리기·끌기의 move 샘플로는 오르지 않는다 */
const COMBO_ACTIONS = new Set([
  'press', 'keydown', 'pop', 'pop3', 'crack', 'slice', 'burst', 'snap', 'cut', 'newboard',
  'flip', 'popbtn', 'tick', 'zip', 'roll', 'break',
  /* v1.6.2 — 피젯 신규 */
  'tube', 'magnet', 'gear',
  /* v1.7.0 — 도파민존 신규 */
  'land', 'flap', 'cup', 'clear',
  /* v1.8.0 — 새 장난감 */
  'crack', 'burst', 'boing',
  /* v1.8.1 — 새 장난감 2차 */
  'tick', 'send', 'hit', 'scratch', 'rub',
]);

/* 같은 행동이 연달아 올 때 글자가 너무 자주 뜨지 않도록 */
const FX_GAP = {
  pull: 170, dig: 140, rub: 150, slice: 110, sliceEnd: 160, cut: 320,
  pop: 28, pop3: 28, keydown: 35, keyup: 35, press: 40, release: 50,
  hold: 500, wobble: 180, newboard: 300, crack: 30, burst: 300, snap: 300,
  /* v1.5.0 3단계 — 도파민존 */
  flip: 70, tick: 55, zip: 130, popbtn: 90, spin: 420, scrape: 150, roll: 260, done: 600,
  /* v1.6.2 — 피젯 신규 */
  tube: 110, sequin: 180, magnet: 160, boing: 420, gear: 120,
  mix: 260,
  /* v1.6.0 4단계 — 초코 구슬 */
  pick: 260, flick: 300, break: 90, bounce: 200, newtray: 420,
  /* v1.7.0 — 도파민존 신규 */
  rub: 150, ripple: 180, slice: 110, land: 90, flap: 120, score: 260, cup: 600, clear: 600,
  /* v1.8.0 — 새 장난감 */
  carve: 170, wipe: 220, spin: 420, gear: 140, squeeze: 190, boing: 380,
  spark: 120, spark2: 200, tick: 70, done: 800, press: 160, fall: 600, crash: 600,
};

/* v1.7.0 — 놀이 종류별 메타 */

function wordFor(type, action, info = {}) {
  const table = ACTION_WORDS[type];
  if (!table) return '';
  let entry = table[action];
  if (!entry && (action === undefined || action === null)) entry = table.press;
  if (!entry) return '';
  if (Array.isArray(entry)) return entry[(Math.random() * entry.length) | 0] || '';
  if (typeof entry === 'object') {
    const sw = info.switch || (info.toy && info.toy.switchType) || 'blue';
    return entry[sw] || entry.blue || '';
  }
  return '';
}

/* 의성어 DOM — 풀에서 재사용하고 CSS 애니메이션에만 맡긴다 (매 프레임 생성 없음) */
const FX = {
  layers: new Map(),
  pool: [],
  live: [],

  layerFor(host) {
    let layer = this.layers.get(host);
    if (layer && layer.isConnected) return layer;
    layer = host.querySelector(':scope > .fx-layer');
    if (!layer) {
      layer = document.createElement('div');
      layer.className = 'fx-layer';
      layer.setAttribute('aria-hidden', 'true');
      host.appendChild(layer);
    }
    this.layers.set(host, layer);
    return layer;
  },

  retire(node) {
    node.classList.remove('go');
    const i = this.live.indexOf(node);
    if (i >= 0) this.live.splice(i, 1);
  },

  onEnd(e) {
    const node = e.currentTarget;
    FX.retire(node);
    if (FX.pool.length < FX_MAX && !FX.pool.includes(node)) FX.pool.push(node);
  },

  spawn(el, x, y, word, comboN, power = 0.6) {
    if (!word || !el || !el.parentElement) return null;
    const host = el.parentElement;
    const layer = this.layerFor(host);
    const er = el.getBoundingClientRect();
    const hr = host.getBoundingClientRect();
    const px = er.left - hr.left + x;
    const py = er.top - hr.top + y;

    while (this.live.length >= FX_MAX) {
      const old = this.live[0];
      if (!old) break;
      this.retire(old);
    }
    let node = this.pool.pop();
    if (!node) {
      node = document.createElement('span');
      node.className = 'pop-word';
      node.addEventListener('animationend', FX.onEnd);
    }
    if (node.parentElement !== layer) layer.appendChild(node);
    node.textContent = word;

    // 콤보가 오를수록 커지고, 행동이 강할수록 조금 더 크고 진하게
    const pw = Math.max(0, Math.min(1, power));
    const s = 1 + Math.min(0.34, Math.max(0, comboN - 1) * 0.035) + pw * 0.26;
    const rot = (Math.random() * 16 - 8).toFixed(1);
    node.style.left = `${Math.round(px)}px`;
    node.style.top = `${Math.round(py)}px`;
    node.style.setProperty('--s', s.toFixed(2));
    node.style.setProperty('--o', (0.72 + pw * 0.28).toFixed(2));
    node.style.setProperty('--rot', `${rot}deg`);
    node.classList.remove('go');
    void node.offsetWidth;
    node.classList.add('go');
    this.live.push(node);
    return node;
  },

  clear() {
    for (const n of this.live.slice()) this.retire(n);
  },
};

const combo = {
  n: 0,
  tier: 0,
  last: 0,
  timer: 0,

  hit() {
    const now = performance.now();
    const dt = now - this.last;
    this.last = now;
    if (this.n > 0 && dt <= COMBO_WINDOW) this.n += 1;
    else this.n = 1;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.timer = 0; this.reset(); }, COMBO_RESET);
    this.paint(true);
    return this.n;
  },

  reset() {
    if (this.timer) { clearTimeout(this.timer); this.timer = 0; }
    const had = this.n > 0;
    this.n = 0;
    this.paint(false);
    return had;
  },

  paint(bump) {
    const el = document.getElementById('combo');
    const num = document.getElementById('combo-num');
    const ghost = document.getElementById('combo-ghost');
    if (!el || !num) return;
    const n = this.n;
    this.tier = n >= 30 ? 3 : n >= 20 ? 2 : n >= 10 ? 1 : 0;
    const on = n >= 2;                       // 1콤보는 조용히 넘긴다
    el.classList.toggle('is-on', on);
    el.dataset.tier = String(this.tier);
    if (!on) return;
    const prev = num.textContent;
    if (bump && ghost && prev !== String(n)) {
      ghost.textContent = prev;
      ghost.classList.remove('go');
      void ghost.offsetWidth;
      ghost.classList.add('go');
    }
    num.textContent = String(n);
    if (bump) {
      num.classList.remove('pop');
      void num.offsetWidth;
      num.classList.add('pop');
    }
  },

  state() {
    const el = document.getElementById('combo');
    const num = document.getElementById('combo-num');
    return {
      n: this.n,
      tier: this.tier,
      shown: !!(el && el.classList.contains('is-on')),
      size: num ? Math.round(parseFloat(getComputedStyle(num).fontSize) * 100) / 100 : 0,
      ghosts: document.querySelectorAll('.combo-ghost.go').length,
    };
  },
};

/* 입력 1회 보고 — 토이가 올린 행동으로 의성어·콤보를 처리한다 */
let lastFxAt = {};
let lastAction = null;
let inputHost = null;       // 지금 입력이 들어온 캔버스
let lastPt = { x: 0, y: 0 };

function reportAction(toy, action, info = {}) {
  if (!toy) return null;
  const type = toy.type;
  const isDiscrete = COMBO_ACTIONS.has(action);
  const body = String(action || 'press');
  const n = isDiscrete ? combo.hit() : combo.n;
  const power = Math.max(0, Math.min(1, Number(info.power) || 0.6));
  const word = wordFor(type, action, { ...info, toy });
  lastAction = { type, action: body, word, n, power };

  const now = performance.now();
  const key = `${type}:${body}`;
  const gap = FX_GAP[body] != null ? FX_GAP[body] : 80;
  if (now - (lastFxAt[key] || 0) < gap) return lastAction;
  lastFxAt[key] = now;

  const host = inputHost && inputHost.isConnected ? inputHost : canvas;
  const x = Number.isFinite(info.x) ? info.x : lastPt.x;
  const y = Number.isFinite(info.y) ? info.y : lastPt.y;
  if (word) FX.spawn(host, x, y, word, n, power);
  return lastAction;
}

/* 잔상은 애니메이션이 끝나면 바로 지운다 */
const ghostEl = document.getElementById('combo-ghost');
if (ghostEl) {
  ghostEl.addEventListener('animationend', () => {
    ghostEl.classList.remove('go');
    ghostEl.textContent = '';
  });
}

/* ── 입력 바인딩 (터치 우선 · 포인터 폴백) ───────────── */
const TOUCH_MODE = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);

/* v1.6.0 — 이 손을 토이가 받았는지 기록한다 (몰입 모드 '빈 배경' 판정용) */
const claimLog = new Map();

function bindToyInput(el, getToy, { onHit = null } = {}) {
  if (!el || el.dataset.inputBound) return;
  el.dataset.inputBound = '1';
  el.style.touchAction = 'none';
  const active = new Set();
  let boundToy = null;

  const toyNow = () => {
    const toy = getToy();
    if (toy !== boundToy) { active.clear(); boundToy = toy || null; }
    return toy;
  };
  const pos = (t) => {
    const r = el.getBoundingClientRect();
    return { x: t.clientX - r.left, y: t.clientY - r.top };
  };

  if (TOUCH_MODE) {
    el.addEventListener('touchstart', (e) => {
      const toy = toyNow();
      if (!toy) return;
      e.preventDefault();
      audio.unlock();
      for (const t of e.changedTouches) {
        const p = pos(t);
        inputHost = el; lastPt = p;
        const got = toy.pointerDown(t.identifier, p.x, p.y);
        claimLog.set(`t${t.identifier}`, got === true);
        if (got) {
          active.add(t.identifier);
          if (onHit) onHit(p.x, p.y);
        }
      }
    }, { passive: false });

    el.addEventListener('touchmove', (e) => {
      const toy = toyNow();
      if (!toy) return;
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (!active.has(t.identifier)) continue;
        const p = pos(t);
        inputHost = el; lastPt = p;
        toy.pointerMove(t.identifier, p.x, p.y);
      }
    }, { passive: false });

    const end = (e) => {
      const toy = getToy();
      if (!toy) { active.clear(); return; }
      for (const t of e.changedTouches) {
        if (!active.has(t.identifier)) continue;
        active.delete(t.identifier);
        toy.pointerUp(t.identifier);
      }
    };
    el.addEventListener('touchend', end);
    el.addEventListener('touchcancel', end);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  el.addEventListener('pointerdown', (e) => {
    if (TOUCH_MODE && e.pointerType === 'touch') return;
    const toy = toyNow();
    if (!toy) return;
    e.preventDefault();
    audio.unlock();
    try { el.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
    const p = pos(e);
    inputHost = el; lastPt = p;
    const got = toy.pointerDown(e.pointerId, p.x, p.y);
    claimLog.set(`p${e.pointerId}`, got === true);
    if (got) {
      active.add(e.pointerId);
      if (onHit) onHit(p.x, p.y);
    }
  });
  el.addEventListener('pointermove', (e) => {
    if (TOUCH_MODE && e.pointerType === 'touch') return;
    const toy = toyNow();
    if (!toy || !active.has(e.pointerId)) return;
    e.preventDefault();
    const p = pos(e);
    inputHost = el; lastPt = p;
    toy.pointerMove(e.pointerId, p.x, p.y);
  });
  const end = (e) => {
    if (TOUCH_MODE && e.pointerType === 'touch') return;
    const toy = getToy();
    if (!toy || !active.has(e.pointerId)) return;
    active.delete(e.pointerId);
    toy.pointerUp(e.pointerId);
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') end(e); });
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}

/* ── DOM ──────────────────────────────────────────────── */
const $ = (sel) => document.querySelector(sel);
const screensEl = {
  home: $('#screen-home'),
  select: $('#screen-select'),
  collection: $('#screen-collection'),
  favorites: $('#screen-favorites'),
  settings: $('#screen-settings'),
};
const bodies = {
  home: $('#home-body'),
  select: $('#select-body'),
  collection: $('#collection-body'),
  favorites: $('#favorites-body'),
  settings: $('#settings-body'),
};
const tabbar = $('#tabbar');
const playEl = $('#play');
const stageEl = $('#stage');
const canvas = $('#play-canvas');
const ctx2d = canvas.getContext('2d', { alpha: true });
const hintEl = $('#play-hint');
const playBottom = $('#play-bottom');
const playGlow = $('#play-glow');
const toastWrap = $('#toast-wrap');
const modalBack = $('#modal-back');
/* v1.3.8 — 미니게임 「말랑이 점프」 */
const gameEl = $('#game');
const gameStageEl = $('#game-stage');
const gameCanvas = $('#game-canvas');
const gameCtx = gameCanvas ? gameCanvas.getContext('2d', { alpha: true }) : null;

/* ── 상태 ─────────────────────────────────────────────── */
let current = 'home';
let playOpen = false;
let playToy = null;
let playId = null;
let heroToy = null;
let rafId = 0;
let lastT = 0;
let fps = 0;
let fpsBuf = [];
let drawMs = 0;
let canvasW = 0;
let canvasH = 0;
let hintTimer = 0;
let navReturn = 'select';
let gameOpen = false;
let gameToy = null;
let gameW = 0;
let gameH = 0;
let gameFpsBuf = [];
/* v1.5.0 1단계 — 나만의 커스텀 */
let customPlay = null;      // 지금 재생 중인 커스텀 조합
let csOpen = false;         // 커스텀 시트 열림
let csBusy = false;


/* ── 오디오 설정 반영 ─────────────────────────────────── */
function syncAudio() {
  audio.setVolume(store.state.settings.volume);
  audio.setEnabled(store.state.settings.sound);
  audio.setSoundTheme(store.getSoundTheme());
}

/* ── 토스트 ───────────────────────────────────────────── */
function toast(msg, ms = 2000) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  toastWrap.appendChild(el);
  while (toastWrap.children.length > 3) toastWrap.removeChild(toastWrap.firstChild);
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 280);
  }, ms);
}

/* ── 화면 이동 ────────────────────────────────────────── */
const TAB_OF = { home: 'home', select: 'select', collection: 'collection', settings: 'settings' };
/* v1.4.0 — 화면별 스크롤 위치 기억 (탭을 돌아다녀도 보던 자리로) */
const scrollMem = {};

/* ── 오프라인 상태 (v1.4.0) ────────────────────────────── */
function updateOnlineStatus() {
  const online = navigator.onLine !== false;
  const badge = document.getElementById('offline-badge');
  if (badge) {
    badge.hidden = online;
    badge.classList.toggle('is-on', !online);
  }
  const slot = document.getElementById('net-state');
  if (slot) {
    const swReady = !!(navigator.serviceWorker && navigator.serviceWorker.controller);
    slot.classList.toggle('off', !online);
    slot.innerHTML = `<i class="dot" aria-hidden="true"></i>${online ? (swReady ? '준비됨' : '준비 중') : '오프라인'}`;
  }
  return online;
}
window.addEventListener('online', updateOnlineStatus);
window.addEventListener('offline', updateOnlineStatus);
/* v1.4.0 — 새로고침·뒤로가기 복원·앱 복귀 때도 상태를 다시 읽는다 */
window.addEventListener('pageshow', updateOnlineStatus);
document.addEventListener('visibilitychange', () => { if (!document.hidden) updateOnlineStatus(); });

function paintTabs() {
  const tab = TAB_OF[current] || null;
  const tabs = [...tabbar.querySelectorAll('.tab')];
  tabbar.classList.toggle('no-tab', tab === null);
  tabs.forEach((b, i) => {
    const on = tab !== null && b.dataset.tab === tab;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-current', on ? 'page' : 'false');
    if (on) tabbar.style.setProperty('--i', i);
  });
}

function renderScreen(name) {
  switch (name) {
    case 'home': screens.renderHome(bodies.home); break;
    case 'select': screens.renderSelect(bodies.select); break;
    case 'collection': screens.renderCollection(bodies.collection); break;
    case 'favorites': screens.renderFavorites(bodies.favorites); break;
    case 'settings': screens.renderSettings(bodies.settings); wireSettings(); break;
    default: break;
  }
}

function go(name, { force = false, from = null } = {}) {
  if (!screensEl[name]) return;
  if (name === current && !force) return;
  if (name === 'favorites' && from) navReturn = from;
  const prev = current;
  if (screensEl[prev]) scrollMem[prev] = screensEl[prev].scrollTop;   // v1.4.0
  if (name !== 'favorites' && prev === 'favorites') navReturn = 'select';
  current = name;
  for (const [key, el] of Object.entries(screensEl)) el.classList.toggle('is-active', key === name);
  paintTabs();
  renderScreen(name);
  const el = screensEl[name];
  if (el) el.scrollTop = scrollMem[name] || 0;                        // v1.4.0
  if (name === 'home') mountHero();
  manageLoop();
}

/* ── 히어로 말랑이 ────────────────────────────────────── */
function mountHero() {
  const c = document.getElementById('hero-canvas');
  if (!c) return;
  if (!heroToy) heroToy = createToy('squishy', { audio, haptic: toyHaptic('squishy'), theme: 0,
    onAction: (kind, info) => reportAction(heroToy, kind, info) });
  audio.setToy('squishy');
  if (heroToy && heroToy.setPhotoTexture) {
    heroToy.setPhotoTexture(photoTexture.canvas, photoTexture.version, photoTexture.name);
  }
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = c.getBoundingClientRect();
  const w = Math.max(60, rect.width), h = Math.max(60, rect.height);
  c.width = Math.round(w * dpr);
  c.height = Math.round(h * dpr);
  const hctx = c.getContext('2d');
  hctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  heroToy.resize(w, h);

  bindToyInput(c, () => heroToy, {
    onHit: (x, y) => { lastPt = { x, y }; manageLoop(); },
  });
  manageLoop();
}

/* ── 플레이 화면 ──────────────────────────────────────── */
function openToy(id, { silent = false } = {}) {
  const meta = toyById(id);
  if (!meta) return false;
  if (!meta.ready) {
    toast(`${meta.name}은 2차 업데이트에서 만나요 ✨`);
    return false;
  }
  mountPlay(meta);
  if (!silent) store.play(id);
  return true;
}

function mountPlay(meta, opts = {}) {
  const cu = opts.custom || null;
  playId = meta.id;
  customPlay = cu ? { ...cu } : null;
  store.setLastToy(meta.id);   // v1.4.0 — 홈에서 '이어서' 진입
  const themeId = store.getTheme(meta.id);
  playToy = createToy(meta.id, {
    /* 커스텀은 고른 소리(말랑/크런치/샤베트)를 내는 오디오 프록시를 넘긴다 */
    audio: cu ? audioProxy(audio, cu.sound) : audio,
    haptic: toyHaptic(meta.id),
    theme: themeIndexOf(meta.id, themeId),
    switchType: store.state.keycapSwitch,
    layout: store.getKeycapLayout(),
    onAction: (kind, info) => reportAction(playToy, kind, info),
  });
  if (!playToy) { customPlay = null; return; }
  /* v1.8.5 — 슬라임은 캔버스를 화면 가장자리까지 채우고, 헤더·캐러샙·하단 패널은 그 위에 띄운다 */
  const fullStage = playToy.type === 'slime';
  playEl.classList.toggle('is-full', fullStage);
  if (playToy.setFull) playToy.setFull(fullStage);
  audio.setToy(cu ? null : meta.id);     // 커스텀 소리는 자체 레벨(트림 1.0)
  if (cu) {
    applyCustomLook(playToy, cu);
    if (opts.texture && playToy.setPhotoTexture) {
      playToy.setPhotoTexture(opts.texture, opts.texVersion || 1, '내 사진');
    }
  } else if (meta.id === 'squishy' && playToy.setPhotoTexture) {
    playToy.setPhotoTexture(photoTexture.canvas, photoTexture.version, photoTexture.name);
  }
  closeDesignSheet({ silent: true });

  $('#play-name').textContent = cu ? `나만의 ${meta.name}` : meta.name;
  $('#play-tag').textContent = cu
    ? `${colorById(cu.color).name} · ${soundById(cu.sound).name} 소리`
    : meta.tag;
  playGlow.style.setProperty('--glow', meta.glow || 'rgba(255,190,212,.5)');
  document.querySelectorAll('.play-actions .icon-btn').forEach((b) => { b.style.color = ''; });
  updateFavButton();

  // 토이를 바꾸면 콤보·의성어 잔상은 리셋
  combo.reset();
  FX.clear();
  paintToyTabs();

  hintEl.textContent = meta.hint || '';
  hintEl.classList.remove('gone');
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => hintEl.classList.add('gone'), 5200);

  playEl.classList.add('is-open');
  playEl.setAttribute('aria-hidden', 'false');
  playOpen = true;
  playEl.querySelector('.play-top').classList.add('enter');

  buildControls();
  refreshBackdrop();
  resizePlayCanvas();
  requestAnimationFrame(() => {
    resizePlayCanvas();
    manageLoop();
    const flash = $('#play-flash');
    flash.classList.remove('go');
    void flash.offsetWidth;
    flash.classList.add('go');
  });

  if (!history.state || !history.state.play) {
    try { history.pushState({ play: meta.id }, ''); } catch (e) { /* noop */ }
  }
  audio.unlock();
}

function closePlay({ fromHistory = false } = {}) {
  if (!playOpen) return;
  setFocus(false, { silent: true });
  endFocusHold();
  playOpen = false;
  customPlay = null;
  audio.setToy(null);
  closeDesignSheet({ silent: true });
  closeCustomSheet({ silent: true });
  playEl.classList.remove('is-open');
  playEl.classList.remove('is-full');
  playEl.style.removeProperty('--fb');
  playEl.setAttribute('aria-hidden', 'true');
  if (playToy) { playToy.cancelAll?.(); playToy = null; }
  playId = null;
  combo.reset();
  FX.clear();
  stopLoop();
  if (!fromHistory && history.state && history.state.play) {
    try { history.back(); } catch (e) { /* noop */ }
  }
  if (current === 'home') mountHero();
  manageLoop();
}

/* ══════════ v1.3.8 — 사운드 테마 · 사진으로 내 말랑이 ══════════ */
function applySoundTheme(id, { save = false } = {}) {
  const applied = audio.setSoundTheme(id);
  if (save) store.setSoundTheme(applied.id);
  return applied.id;
}

function refreshSettings() {
  if (current !== 'settings' || !bodies.settings) return;
  screens.renderSettings(bodies.settings);
  wireSettings();
}

/** 지금 사진 텍스처를 돌고 있는 말랑이들에 반영
    (설정의 "사진으로 내 말랑이"는 말랑이 전용 — 다른 토이의 커스텀 사진과 섞지 않는다) */
function applyPhotoTexture() {
  for (const toy of [playToy, heroToy]) {
    if (toy && toy.type === 'squishy' && toy.setPhotoTexture) {
      toy.setPhotoTexture(photoTexture.canvas, photoTexture.version, photoTexture.name);
    }
  }
}

async function usePhotoFile(file) {
  const res = await photoTexture.fromFile(file);
  if (!res.ok) {
    toast(res.reason === 'type'
      ? '이미지 파일만 고를 수 있어요'
      : '사진을 읽지 못했어요. 다른 사진으로 해보세요', 2200);
    return res;
  }
  applyPhotoTexture();
  if (store.getPhotoSave()) {
    const s = photoTexture.save();
    if (!s.ok) {
      store.setPhotoSave(false);
      toast('저장 공간이 부족해 기기에 저장하지 않았어요 · 이번에만 써요', 2800);
    } else {
      toast('사진을 말랑이에 얹고 기기에 저장했어요', 2000);
    }
  } else {
    toast('사진을 말랑이에 얹었어요 · 이번에만 써요', 2000);
  }
  refreshSettings();
  haptic('reward');
  return res;
}

function revertPhotoTexture() {
  photoTexture.revert();
  store.setPhotoSave(false);
  applyPhotoTexture();
  refreshSettings();
  audio.uiPop();
  haptic('soft');
  toast('기본 질감으로 돌아갔어요', 1600);
}

/* ══════════ v1.5.0 3단계 — 도파민존 (놀이 모음) ══════════
   허브(놀이 3종 고르기) → 말랑이 점프 · 피젯보드 · 철판 아이스크림.
   세 놀이는 같은 캔버스·같은 루프를 쓰고, 각자 update/draw/pointer* 를 갖는다. */

const GAME_META = {
  jump: {
    name: '말랑이 점프', tag: '탭해서 폴짝 · 넘으면 점수',
    hint: '탭하면 점프해요', unit: 'm', label: '최고',
  },
  fidget: {
    name: '피젯보드', tag: '10종 소도구를 자유롭게',
    hint: '기구를 눌러보고 돌려보세요', unit: '번', label: '한 판 최다',
  },
  shooting: {
    name: '말랑 슈팅', tag: '초콜릿 공을 당겨 말랑이를 맞혀요',
    hint: '공을 당겨 조준하고 놓으면 날아가요', unit: '개', label: '최고', best: 'save', plain: true,
  },
  icecream: {
    name: '철판 아이스크림', tag: '밀어서 말린 롤로 긁어요',
    hint: '손가락으로 밀어 긁어 보세요', unit: '롤', label: '한 판 최다',
  },
  choco: {
    name: '초코 구슬', tag: '구슬을 튕겨 초콜릿을 깨요',
    hint: '구슬을 끌어 빠르게 튕겨 초콜릿을 깨보세요', unit: '개', label: '최단',
  },
  /* ── v1.7.0 도파민존 신규 11종 ───────────────────── */
  up: {
    name: '말랑 업', tag: '초콜릿 블록을 딛고 올라가요',
    hint: '좌우로 끌어 다음 블록에 착지해요', unit: '판', label: '최고', best: 'save', plain: true,
  },
  fly: {
    name: '말랑 플라이', tag: '탭해서 초콜릿 기둥 사이를 날아요',
    hint: '화면을 탭하면 날아올라요', unit: 'm', label: '최고', best: 'save', plain: true,
  },
  mic: {
    name: '마이크 궁기', tag: '보풀을 손끝으로 긁어요',
    hint: '보풀 위를 문질러 보세요', unit: '번', label: '긁은 횟수', best: 'none', plain: true,
  },
  ear: {
    name: '귀 청소', tag: '면봉으로 보들보들 닦아요',
    hint: '면봉을 끌어 귀를 닦아 보세요', unit: '번', label: '닦은 횟수', best: 'none', plain: true,
  },
  skin: {
    name: '스킨케어', tag: '크림을 발라 문질러요',
    hint: '얼굴에 크림을 문질러 보세요', unit: '번', label: '문지른 횟수', best: 'none', plain: true,
  },
  dog: {
    name: '강아지 케어', tag: '복슬복슬 쓰다듬어요',
    hint: '강아지를 쓰다듬어 주세요', unit: '번', label: '쓰다듬은 횟수', best: 'none', plain: true,
  },
  sea: {
    name: '바다 물멍', tag: '파도를 바라보며 쉬어요',
    hint: '화면을 눌러 물결을 만들어 보세요', unit: '', label: '기록', best: 'none', plain: true,
  },
  pond: {
    name: '연못 물멍', tag: '연못 물결을 바라보며',
    hint: '연못을 눌러 보세요 · 물고기가 놀라요', unit: '', label: '기록', best: 'none', plain: true,
  },
  fire: {
    name: '마시멜로 불멍', tag: '장작불에 마시멜로를 구워요',
    hint: '불을 눌러 불티를 튀겨 보세요', unit: '', label: '기록', best: 'none', plain: true,
  },
  jellycut: {
    name: '바다 젤리 썰기', tag: '밀어서 얇게 썰어요',
    hint: '젤리 위를 밀어 얇게 썰어 보세요', unit: '%', label: '최고', best: 'save', plain: true,
  },
  epopit: {
    name: '전자 팝잇', tag: '불 켜진 버블을 톡톡',
    hint: '버블을 눌러 불을 켜 보세요', unit: '개', label: '최고 판', best: 'save', plain: true,
  },
  /* ── v1.8.0 새 장난감 8종 (레퍼런스 전체 장난감 목록) ── */
  sandcarve: {
    name: '키네틱 샌드 깎기', tag: '칼로 위에서 아래로 사르르 깎아요',
    hint: '칼을 드래그해 모래를 얇게 깎아 보세요', unit: '%', label: '기록', best: 'none', plain: false,
  },
  foil: {
    name: '호일 콕콕', tag: '은색 호일을 손끝으로 움푹',
    hint: '호일을 콕콕 눌러 자국을 내 보세요', unit: '곳', label: '기록', best: 'none', plain: false,
  },
  glasswipe: {
    name: '유리 닦기', tag: '김 서린 창을 천으로 쓱쓱',
    hint: '천을 끌어 김을 닦아 보세요', unit: '%', label: '기록', best: 'none', plain: false,
  },
  glassbreak: {
    name: '유리 깨기', tag: '톡톡 두드려 금을 내고 파열',
    hint: '유리를 세 번 두드려 보세요', unit: '번', label: '기록', best: 'none', plain: false,
  },
  spinner: {
    name: '피젯 스피너', tag: '끌어서 돌리면 관성으로 팽팽',
    hint: '스피너를 원을 그리듯 끌어 돌려 보세요', unit: '바퀴', label: '기록', best: 'none', plain: false,
  },
  gears: {
    name: '톱니 스피너', tag: '맞물린 기어 세 개가 함께',
    hint: '기어 하나를 끌어 돌려 보세요', unit: '바퀴', label: '기록', best: 'none', plain: false,
  },
  treespring: {
    name: '트리 스파이럴', tag: '눌렀다 놓으면 통통 튀어요',
    hint: '트리를 눌렀다 놓아 보세요', unit: '번', label: '기록', best: 'none', plain: false,
  },
  piping: {
    name: '짤주머니 짜기', tag: '크림을 쭉쭉 짜서 그려요',
    hint: '손가락을 끌어 크림을 짜 보세요 · 아래에서 색·굵기', unit: '줄', label: '기록', best: 'none', plain: false,
  },
  /* ── v1.8.1 새 장난감 2차 7종 ── */
  beads8: {
    name: '8자 구슬길', tag: '8자 트랙을 데굴데굴 구슬 굴리기',
    hint: '트랙을 밀어 기울이거나 구슬을 끌어 보세요', unit: '알', label: '보낸 구슬', best: 'none', plain: false,
  },
  beadszig: {
    name: '지그재그 구슬길', tag: '갈지자 네 줄을 따라 구슬이 내려와요',
    hint: '트랙을 기울여 구슬을 아래 구멍까지 보내세요', unit: '알', label: '보낸 구슬', best: 'none', plain: false,
  },
  waterkeys: {
    name: '물방울 키보드', tag: '키를 누르면 물방울이 톡',
    hint: '키를 눌러 물방울을 떨어뜨려 보세요 · 키마다 음이 달라요', unit: '번', label: '기록', best: 'none', plain: false,
  },
  catkeys: {
    name: '고양이 키보드', tag: '키를 누르면 야옹 · 골골',
    hint: '키를 눌러 고양이를 울려 보세요 · 키마다 울음이 달라요', unit: '번', label: '기록', best: 'none', plain: false,
  },
  glasskiwi: {
    name: '유리 키위', tag: '유리 속 키위를 반질반질',
    hint: '유리 키위를 톡 누르거나 문질러 보세요', unit: '번', label: '기록', best: 'none', plain: false,
  },
  glassberry: {
    name: '유리 딸기', tag: '유리 속 딸기가 반짝',
    hint: '유리 딸기를 톡 누르거나 문질러 보세요', unit: '번', label: '기록', best: 'none', plain: false,
  },
  heartscratch: {
    name: '핑크하트 스크래치', tag: '분홍 코팅을 긁으면 하트가 드러나요',
    hint: '손가락으로 코팅을 사각사각 긁어 보세요', unit: '%', label: '기록', best: 'none', plain: false,
  },
  /* ── v1.8.4 새 장난감 16번째 ── */
  shadow: {
    name: '섀도우 굽기', tag: '눌러도 긁어도 보드라운 아이섀도 팔레트',
    hint: '톡 누르면 가루가 눌리고, 끌면 긁혀 나와요 · 아래에서 손가락·브러시', unit: '%', label: '걷어낸 양', best: 'none', plain: false,
  },
  /* 기존 장난감을 도파민존 무대에서 그대로 쓰는 칸 */
  jelly: {
    name: '팔딱 젤리', tag: '탭하면 탱글탱글',
    hint: '젤리를 꾹 눌러보세요 · 놓으면 통통 튀어요', unit: '번', label: '기록', best: 'none', plain: true,
  },
  popit: {
    name: '팝잇', tag: '톡톡 눌러 뒤집어요',
    hint: '버블을 톡톡 눌러보세요', unit: '판', label: '기록', best: 'none', plain: true,
  },
};

/* 기록 표시 단위 — 저장값은 모두 '클수록 좋은' 정수 */
const GAME_BEST_UNIT = {
  up: '판', fly: 'm', jellycut: '컵', epopit: '회', shooting: '개',
};

let gameKind = 'jump';
let gameFromHub = false;
let hubOpen = false;

function bestText(kind) {
  if (kind === 'jump') {
    const b = store.getBestJump();
    return b > 0 ? `${b}m` : '기록 없음';
  }
  if (kind === 'fidget') {
    const b = store.getBestFidget();
    return b > 0 ? `${b}번` : '기록 없음';
  }
  if (kind === 'choco') {
    const b = store.getBestChoco();
    return b > 0 ? `${(b / 10).toFixed(1)}초` : '기록 없음';
  }
  if (kind === 'icecream') {
    const b = store.getBestIceRolls();
    return b > 0 ? `${b}롤` : '기록 없음';
  }
  if (GAME_BEST_UNIT[kind]) {
    const b = store.getBestGame(kind);
    return b > 0 ? `${b}${GAME_BEST_UNIT[kind]}` : '';
  }
  return '';
}

function paintGameBest(best) {
  const b = document.getElementById('game-best');
  if (b) b.textContent = bestText(gameKind) || '기록 없음';
  const homeBest = document.getElementById('home-jump-best');
  if (homeBest) {
    const bj = store.getBestJump();
    homeBest.textContent = bj > 0 ? `최고 ${bj}m` : '첫 판이에요';
  }
  const hubBest = document.querySelectorAll('[data-hub-best]');
  hubBest.forEach((el) => {
    el.textContent = bestText(el.dataset.hubBest);
  });
  return b ? b.textContent : '';
}

function paintGameHead(kind) {
  const meta = GAME_META[kind] || GAME_META.jump;
  const name = document.getElementById('game-name');
  const tag = document.getElementById('game-tag');
  if (name) name.textContent = meta.name;
  if (tag) tag.textContent = meta.tag;
  const label = document.getElementById('game-best-label');
  if (label) label.textContent = meta.label;
  const unit = document.getElementById('game-unit');
  if (unit) unit.textContent = meta.unit;
  const hint = document.getElementById('game-hint');
  if (hint) hint.textContent = meta.hint;
  const bestWrap = document.getElementById('game-best-wrap');
  if (bestWrap) bestWrap.hidden = meta.best === 'none';
  const reset = document.getElementById('game-reset');
  if (reset) reset.hidden = !!meta.plain;
  const hearts = document.getElementById('game-hearts');
  if (hearts) hearts.hidden = kind !== 'jump';
  const combo = document.getElementById('game-combo');
  if (combo) combo.hidden = kind !== 'jump';
  paintGameBest();
}

function paintGameHud(h = {}) {
  const hud = document.getElementById('game-hud');
  const metaPlain = !!(GAME_META[gameKind] && GAME_META[gameKind].plain);
  if (hud) hud.hidden = h.plain === undefined ? metaPlain : !!h.plain;
  const sc = document.getElementById('game-score');
  if (sc) sc.textContent = String(h.score == null ? 0 : h.score);
  const unit = document.getElementById('game-unit');
  if (unit) unit.textContent = h.unit || GAME_META[gameKind].unit;
  const cb = document.getElementById('game-combo');
  if (cb) {
    const on = (h.combo || 0) > 1;
    cb.textContent = on ? `${h.combo} 콤보` : '';
    cb.classList.toggle('is-on', on);
  }
  const ht = document.getElementById('game-hearts');
  if (ht) {
    if (h.hearts == null) {
      ht.hidden = true;
    } else {
      ht.hidden = false;
      const max = h.maxHearts || 3;
      const key = `${h.hearts}/${max}`;
      if (ht.dataset.state !== key) {
        ht.dataset.state = key;
        ht.innerHTML = Array.from({ length: max }, (_, i) =>
          `<i class="gh-heart ${i < h.hearts ? 'is-on' : ''}"></i>`).join('');
      }
    }
  }
  const sp = document.getElementById('game-speed');
  if (sp) {
    const lvl = Math.max(1, Math.round((h.score || 0) / 60) + 1);
    sp.textContent = `속도 ${lvl}`;
  }
  const meta = document.getElementById('game-meta');
  if (meta) {
    let txt = '';
    if (h.kind === 'icecream') txt = `${h.pct || 0}% 긁음 · ${h.completed || 0}판 완료`;
    else if (h.kind === 'fidget') txt = '기구 10종 · 마음대로 만지기';
    else if (h.kind === 'asmr' || h.kind === 'loop' || h.kind === 'jellycut') txt = h.meta || '';
    else if (h.kind === 'up') txt = `이번에 ${h.score || 0}판 오름 · 최고 ${bestText('up') || '기록 없음'}`;
    else if (h.kind === 'fly') txt = `초콜릿 기둥 ${Math.round((h.score || 0) / 10)}개 통과`;
    else if (h.kind === 'epopit') txt = h.meta || '';
    else if (EXTRA_CLASSES[h.kind]) txt = h.meta || '';
    else if (h.kind === 'choco') {
      const sec = Number(h.seconds) || 0;
      txt = `${sec.toFixed(1)}초 · 남은 초코 ${h.left == null ? '–' : h.left} · ${h.completed || 0}판 완료`;
    }
    meta.textContent = txt;
    meta.hidden = !txt;
  }
}

function hideGameResult() {
  const panel = document.getElementById('game-result');
  if (!panel) return;
  panel.classList.remove('is-on');
  panel.setAttribute('aria-hidden', 'true');
}

function endRound(result) {
  const isBest = store.setBestJump(result.score);
  const best = store.getBestJump();
  paintGameBest(best);
  showResultPanel({
    score: result.score,
    unit: 'm',
    best: `${best}m`,
    combo: result.combo,
    note: result.reason === 'time' ? '60초를 가득 채웠어요' : '괜찮아요, 벌칙은 없어요',
    isBest: isBest && result.score > 0,
  });
}

/* v1.7.0 — 한 판 결과 패널 (점프·말랑 업·말랑 플라이가 같이 쓴다) */
function showResultPanel({ score = 0, unit = '', best = '', combo = 0, note = '', isBest = false } = {}) {
  const panel = document.getElementById('game-result');
  if (!panel) return null;
  const set = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
  set('gr-score', String(score));
  const su = document.querySelector('#game-result .gr-score span');
  if (su) su.textContent = unit;
  set('gr-best', best);
  set('gr-combo', String(combo));
  set('gr-note', note);
  const nw = document.getElementById('gr-new');
  if (nw) nw.hidden = !isBest;
  panel.classList.add('is-on');
  panel.setAttribute('aria-hidden', 'false');
  haptic(isBest ? 'success' : 'reward');
  return panel;
}

/* v1.7.0 — 판이 끝나는 놀이(말랑 업·말랑 플라이)의 기록 저장 + 결과 */
function finishGameRound(kind, r = {}) {
  const score = Math.max(0, Math.round(Number(r.score) || 0));
  const isBest = score > 0 && store.setBestGame(kind, score);
  const best = store.getBestGame(kind);
  const meta = GAME_META[kind] || {};
  const unit = GAME_BEST_UNIT[kind] || meta.unit || '';
  paintGameBest(best);
  paintGameHud({ score, unit: meta.unit, combo: 0, hearts: null, kind, plain: true });
  showResultPanel({
    score, unit: meta.unit,
    best: best > 0 ? `${best}${unit}` : '기록 없음',
    combo: 0,
    note: kind === 'up' ? '블록을 딛고 올라간 만큼 점수예요' : '기둥 사이를 지나간 거리예요',
    isBest: isBest && score > 0,
  });
}

/* ── 말랑이 점프 (기존 v1.3.8 그대로) ─────────────── */
function startRound() {
  if (!gameCanvas || !gameCtx) return null;
  hideGameResult();
  gameKind = 'jump';
  paintGameHead('jump');
  gameToy = new SquishyJump({
    audio,
    haptic: toyHaptic('jump'),
    onAction: (kind, info) => reportAction(gameToy, kind, info),
    onHud: (h) => paintGameHud(h),
    onEnd: (r) => endRound(r),
  });
  resizeGameCanvas();
  gameToy.start();
  store.addJumpPlay();
  paintGameHud({ score: 0, combo: 0, hearts: gameToy.hearts, heartsMax: gameToy.hearts, unit: 'm', kind: 'jump' });
  return gameToy;
}

/* ── 피젯보드 ─────────────────────────────────────── */
function startFidget() {
  if (!gameCanvas || !gameCtx) return null;
  hideGameResult();
  gameKind = 'fidget';
  paintGameHead('fidget');
  gameToy = new FidgetBoard({
    audio,
    haptic: toyHaptic('fidget'),
    onAction: (kind, info) => reportAction(gameToy, kind, info),
    onHud: (h) => {
      if (h.score > store.getBestFidget()) {
        store.setBestFidget(h.score);
        paintGameBest();
      }
      paintGameHud(h);
    },
  });
  resizeGameCanvas();
  paintGameHud({ score: 0, unit: '번', combo: 0, hearts: null, kind: 'fidget' });
  return gameToy;
}

/* ── 철판 아이스크림 ───────────────────────────────── */
function startIceCream() {
  if (!gameCanvas || !gameCtx) return null;
  hideGameResult();
  gameKind = 'icecream';
  paintGameHead('icecream');
  gameToy = new IronPlateIceCream({
    audio,
    haptic: toyHaptic('icecream'),
    onAction: (kind, info) => reportAction(gameToy, kind, info),
    onHud: (h) => {
      if (h.score > store.getBestIceRolls()) {
        store.setBestIceRolls(h.score);
        paintGameBest();
      }
      paintGameHud(h);
    },
    onDone: (r) => {
      store.addIceTray(1);
      if (r && r.rolls > store.getBestIceRolls()) store.setBestIceRolls(r.rolls);
      paintGameBest();
      haptic('reward');
    },
  });
  resizeGameCanvas();
  paintGameHud({ score: 0, unit: '롤', combo: 0, hearts: null, kind: 'icecream', pct: 0, completed: 0 });
  return gameToy;
}

function startGame(kind = 'jump') {
  if (kind === 'fidget') return startFidget();
  if (kind === 'icecream') return startIceCream();
  if (kind === 'choco') return startChoco();
  if (kind === 'up') return startUp();
  if (kind === 'fly') return startFly();
  if (kind === 'mic' || kind === 'ear' || kind === 'skin' || kind === 'dog') return startAsmr(kind);
  if (kind === 'sea' || kind === 'pond' || kind === 'fire') return startHealing(kind);
  if (kind === 'epopit') return startEPopit();
  if (kind === 'jellycut') return startJellyCut();
  if (kind === 'shooting') return startShooting();
  if (kind === 'jelly' || kind === 'popit') return startToyInZone(kind);
  if (EXTRA_CLASSES[kind]) return startExtra(kind);
  return startRound();
}

/* ── v1.7.0 도파민존 신규 놀이들 ──────────────────── */
function startUp() {
  if (!gameCanvas || !gameCtx) return null;
  hideGameResult();
  gameKind = 'up';
  paintGameHead('up');
  gameToy = new MalangUp({
    audio,
    haptic: toyHaptic('up'),
    onAction: (kind, info) => reportAction(gameToy, kind, info),
    onHud: (h) => paintGameHud(h),
    onEnd: (r) => finishGameRound('up', r),
  });
  resizeGameCanvas();
  store.addPlay('up');
  paintGameHud({ score: 0, unit: '판', combo: 0, hearts: null, kind: 'up', plain: true });
  return gameToy;
}

function startFly() {
  if (!gameCanvas || !gameCtx) return null;
  hideGameResult();
  gameKind = 'fly';
  paintGameHead('fly');
  gameToy = new MalangFly({
    audio,
    haptic: toyHaptic('fly'),
    onAction: (kind, info) => reportAction(gameToy, kind, info),
    onHud: (h) => paintGameHud(h),
    onEnd: (r) => finishGameRound('fly', r),
  });
  resizeGameCanvas();
  store.addPlay('fly');
  paintGameHud({ score: 0, unit: 'm', combo: 0, hearts: null, kind: 'fly', plain: true });
  return gameToy;
}

function startAsmr(kind) {
  if (!gameCanvas || !gameCtx) return null;
  hideGameResult();
  gameKind = kind;
  paintGameHead(kind);
  const meta = ASMR_KINDS[kind];
  gameToy = new AsmrToy({
    kind,
    audio,
    haptic: toyHaptic(kind),
    onAction: (a, info) => reportAction(gameToy, a, info),
    onHud: (h) => paintGameHud({ ...h, meta: h.kind === 'asmr' ? meta.hint : (h.meta || '') }),
  });
  resizeGameCanvas();
  store.addPlay(kind);
  paintGameHud({ kind: 'asmr', score: 0, unit: '번', combo: 0, hearts: null, meta: meta.hint, plain: true });
  return gameToy;
}

function startHealing(kind) {
  if (!gameCanvas || !gameCtx) return null;
  hideGameResult();
  gameKind = kind;
  paintGameHead(kind);
  const meta = LOOP_KINDS[kind];
  gameToy = new HealingLoop({
    kind,
    audio,
    haptic: toyHaptic(kind),
    onAction: (a, info) => reportAction(gameToy, a, info),
    onHud: (h) => paintGameHud({ ...h, kind: 'loop', meta: meta.meta }),
  });
  resizeGameCanvas();
  store.addPlay(kind);
  paintGameHud({ kind: 'loop', plain: true, meta: meta.meta, unit: '' });
  return gameToy;
}

function startEPopit() {
  if (!gameCanvas || !gameCtx) return null;
  hideGameResult();
  gameKind = 'epopit';
  paintGameHead('epopit');
  gameToy = new EPopit({
    audio,
    haptic: toyHaptic('epopit'),
    onAction: (a, info) => reportAction(gameToy, a, info),
    onHud: (h) => paintGameHud(h),
    onDone: (r) => {
      store.addPlay('epopit');
      if (r && r.boards > store.getBestGame('epopit')) store.setBestGame('epopit', r.boards);
      paintGameBest();
    },
  });
  resizeGameCanvas();
  paintGameHud({ kind: 'epopit', score: 0, unit: '개', combo: 0, hearts: null, meta: '', plain: true });
  return gameToy;
}

function startJellyCut() {
  if (!gameCanvas || !gameCtx) return null;
  hideGameResult();
  gameKind = 'jellycut';
  paintGameHead('jellycut');
  gameToy = new JellyCut({
    audio,
    haptic: toyHaptic('jellycut'),
    onAction: (a, info) => reportAction(gameToy, a, info),
    onHud: (h) => paintGameHud(h),
    onDone: (r) => {
      store.addPlay('jellycut');
      if (r && r.cups > store.getBestGame('jellycut')) store.setBestGame('jellycut', r.cups);
      paintGameBest();
    },
  });
  resizeGameCanvas();
  paintGameHud({ kind: 'jellycut', score: 0, unit: '%', combo: 0, hearts: null, meta: '0% 썰었어요 · 컵 0개', plain: true });
  return gameToy;
}

/* ── 말랑 슈팅 (v1.7.2) ────────────────────────────
   레퍼런스 실제 플레이 영상이 없어 우리 해석으로 만든 미니게임 —
   초콜릿 공을 당겨 쏘아 떠다니는 파스텔 말랑이를 터뜨린다. */
function startShooting() {
  if (!gameCanvas || !gameCtx) return null;
  hideGameResult();
  gameKind = 'shooting';
  paintGameHead('shooting');
  gameToy = new MalangShooting({
    audio,
    haptic: toyHaptic('shooting'),
    onAction: (kind, info) => reportAction(gameToy, kind, info),
    onHud: (h) => paintGameHud(h),
    onScore: (score) => {
      if (score > store.getBestGame('shooting')) store.setBestGame('shooting', score);
      paintGameBest();
    },
  });
  resizeGameCanvas();
  store.addPlay('shooting');
  paintGameHud({ score: 0, unit: '개', combo: 0, hearts: null, kind: 'shooting',
    meta: '초콜릿 공을 당겨 조준하고 놓으면 날아가요', plain: true });
  return gameToy;
}

/* ── v1.8.0·v1.8.1·v1.8.4 새 장난감 16종 — 같은 무대(캔버스·루프)에서 각자 update/draw/pointer ── */
const EXTRA_CLASSES = {
  sandcarve: SandCarve, foil: Foil, glasswipe: GlassWipe, glassbreak: GlassBreak,
  spinner: Spinner, gears: Gears, treespring: TreeSpring, piping: Piping,
  beads8: Beads8, beadszig: BeadsZig, waterkeys: WaterKeys, catkeys: CatKeys,
  glasskiwi: GlassKiwi, glassberry: GlassBerry, heartscratch: HeartScratch,
  shadow: ShadowBake,
};

function startExtra(kind) {
  const Cls = EXTRA_CLASSES[kind];
  if (!Cls || !gameCanvas || !gameCtx) return null;
  hideGameResult();
  gameKind = kind;
  paintGameHead(kind);
  gameToy = new Cls({
    audio,
    haptic: toyHaptic(kind),
    onAction: (a, info) => reportAction(gameToy, a, info),
    onHud: (h) => paintGameHud(h),
    onDone: (r) => { store.addPlay(kind); paintGameBest(); },
  });
  resizeGameCanvas();
  store.addPlay(kind);
  const m = GAME_META[kind] || {};
  paintGameHud({ score: 0, unit: m.unit || '', combo: 0, hearts: null, kind, plain: false, meta: m.hint });
  return gameToy;
}

/* 팔딱 젤리 · 팝잇 — 기존 장난감 구현을 도파민존 무대에서 그대로 쓴다 */
function startToyInZone(kind) {
  if (!gameCanvas || !gameCtx) return null;
  hideGameResult();
  gameKind = kind;
  paintGameHead(kind);
  const toy = createToy(kind, {
    audio,
    haptic: toyHaptic(kind),
    theme: 0,
    onAction: (a, info) => reportAction(gameToy, a, info),
  });
  if (!toy) return startRound();
  gameToy = toy;
  gameToy._zone = true;
  resizeGameCanvas();
  paintGameHud({ score: 0, unit: GAME_META[kind] ? GAME_META[kind].unit : '', combo: 0, hearts: null, kind });
  return gameToy;
}

/* ── 초코 구슬 (v1.6.0 4단계) ──────────────────────── */
function startChoco() {
  if (!gameCanvas || !gameCtx) return null;
  hideGameResult();
  gameKind = 'choco';
  paintGameHead('choco');
  gameToy = new ChocoPuzzle({
    audio,
    haptic: toyHaptic('choco'),
    onAction: (kind, info) => reportAction(gameToy, kind, info),
    onHud: (h) => paintGameHud(h),
    onDone: (r) => {
      store.addChocoTray(1);
      if (r && r.seconds > 0) store.setBestChoco(r.seconds);
      paintGameBest();
      haptic('chocoDone');
    },
  });
  resizeGameCanvas();
  paintGameHud({ score: 0, unit: '개', combo: 0, hearts: null, kind: 'choco', seconds: 0, completed: 0, left: gameToy.left });
  return gameToy;
}

function resetGame() {
  if (!gameToy) return false;
  if (gameKind === 'jump') { startRound(); return true; }
  if (gameKind === 'up') { startUp(); return true; }
  if (gameKind === 'fly') { startFly(); return true; }
  if (gameKind === 'shooting') { startShooting(); return true; }
  if (GAME_META[gameKind] && GAME_META[gameKind].plain) { startGame(gameKind); return true; }
  gameToy.reset();
  if (GAME_META[gameKind] && GAME_META[gameKind].unit === '') {
    paintGameHud({ kind: gameKind, plain: true, meta: GAME_META[gameKind].hint });
  } else {
    paintGameHud({ score: 0, unit: GAME_META[gameKind] ? GAME_META[gameKind].unit : '', combo: 0, hearts: null, kind: gameKind,
      ...(gameKind === 'choco' ? { seconds: 0, left: gameToy.left || 0, completed: 0 } : {}) });
  }
  audio.uiPop();
  haptic('soft');
  toast('새로 준비했어요', 1200);
  return true;
}

function resizeGameCanvas() {
  if (!gameCanvas || !gameCtx || !gameToy || !gameStageEl) return;
  const rect = gameStageEl.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  gameW = Math.max(1, rect.width);
  gameH = Math.max(1, rect.height);
  gameCanvas.width = Math.round(gameW * dpr);
  gameCanvas.height = Math.round(gameH * dpr);
  gameCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  gameToy.resize(gameW, gameH);
}

/* ── 허브 — 레퍼런스처럼 4열 그리드, 칸은 데이터(DOPA_TILES)가 정한다 ── */
function hubBest(kind) {
  const b = bestText(kind);
  return b === '기록 없음' ? '' : b.replace('기록 없음', '');
}
function paintHub() {
  const host = document.getElementById('dopa-list');
  if (!host) return;
  host.innerHTML = DOPA_TILES.map((t) => dopaTileHTML(t, { best: hubBest(t.id) })).join('');
  host.dataset.count = String(DOPA_TILES.length);
  // 원화가 없는 칸은 CSS 그라데이션 원이 대신한다 (빈 칸이 생기지 않게)
  host.querySelectorAll('.dopa-tile img').forEach((img) => {
    img.addEventListener('error', () => { img.remove(); });
  });
  paintExtras();
  // 18칸(4열) 마지막 줄의 남는 두 칸은 '장난감 요청'이 채운다
  host.insertAdjacentHTML('beforeend',
    `<button class="dopa-req" data-rq-open="1" type="button" aria-label="갖고 싶은 장난감 요청하기">
      <span class="dr-plus" aria-hidden="true">＋</span>
      <span class="dr-text">장난감 요청</span>
    </button>`);
}

/** v1.8.1 — 새 장난감 줄(16종, v1.8.4)을 그린다 (아이콘 로드 실패 시 CSS 원이 대신) */
function paintExtras() {
  const host = document.getElementById('extra-list');
  if (!host) return;
  host.innerHTML = EXTRA_TOYS.map((t) => extraTileHTML(t)).join('');
  host.dataset.count = String(EXTRA_TOYS.length);
  host.querySelectorAll('.dopa-tile img').forEach((img) => {
    img.addEventListener('error', () => { img.remove(); });
  });
  const c = document.getElementById('extra-count');
  if (c) c.textContent = String(extraTileCount());
}

/** 허브 칸 하나를 연다 — 놀이는 도파민존 무대에서, 장난감은 플레이 화면에서 */
function openDopaTile(id) {
  const tile = dopaTile(id) || extraTile(id);
  if (!tile) return false;
  audio.unlock();
  if (tile.kind === 'toy' && tile.toy) {
    /* history.back()을 부르면 비동기 popstate가 방금 연 플레이 화면까지 닫아 버린다 */
    closeGame({ fromHistory: true });
    const ok = openToy(tile.toy);
    if (!ok) toast('장난감을 여는 데 문제가 있었어요', 1600);
    return ok;
  }
  return openGame(id, { fromHub: true });
}

function showHub() {
  hubOpen = true;
  gameToy = null;
  gameKind = 'jump';
  audio.setToy(null);
  hideGameResult();
  const hub = document.getElementById('dopa-hub');
  if (hub) hub.hidden = false;
  if (gameStageEl) gameStageEl.hidden = true;
  const bestWrap = document.getElementById('game-best-wrap');
  if (bestWrap) bestWrap.hidden = true;
  const reset = document.getElementById('game-reset');
  if (reset) reset.hidden = true;
  const name = document.getElementById('game-name');
  const tag = document.getElementById('game-tag');
  if (name) name.textContent = '도파민존';
  if (tag) tag.textContent = `놀이 ${dopaTileCount()}가지`;
  paintHub();
  manageLoop();
}

function hideHub() {
  hubOpen = false;
  const hub = document.getElementById('dopa-hub');
  if (hub) hub.hidden = true;
  if (gameStageEl) gameStageEl.hidden = false;
}

function openDopamine() {
  if (!gameEl) return false;
  audio.unlock();
  gameOpen = true;
  gameFromHub = false;
  gameEl.classList.add('is-open');
  gameEl.setAttribute('aria-hidden', 'false');
  bindGameInput();
  showHub();
  if (!history.state || !history.state.game) {
    try { history.pushState({ game: 'dopa' }, ''); } catch (e) { /* noop */ }
  }
  return true;
}

function openGame(kind = 'jump', { fromHub = false } = {}) {
  if (!gameEl || !gameCanvas || !gameCtx) return false;
  audio.unlock();
  gameOpen = true;
  gameFromHub = !!fromHub;
  gameKind = GAME_META[kind] ? kind : 'jump';
  gameEl.classList.add('is-open');
  gameEl.setAttribute('aria-hidden', 'false');
  bindGameInput();
  hideHub();
  audio.setToy(gameKind);
  startGame(gameKind);
  requestAnimationFrame(() => { resizeGameCanvas(); manageLoop(); });
  if (!history.state || !history.state.game) {
    try { history.pushState({ game: gameKind }, ''); } catch (e) { /* noop */ }
  }
  const hint = document.getElementById('game-hint');
  if (hint) { hint.classList.remove('gone'); }
  return true;
}

function gameBack() {
  if (hubOpen) { closeGame(); return; }
  if (gameFromHub) { showHub(); return; }
  closeGame();
}

function closeGame({ fromHistory = false } = {}) {
  if (!gameOpen) return;
  if (gameOpen && gameToy && gameKind === 'fidget') store.setBestFidget(gameToy.touches || 0);
  if (gameOpen && gameToy && gameKind === 'icecream') store.setBestIceRolls(gameToy.rollCount || 0);
  if (gameOpen && gameToy && gameKind === 'choco' && gameToy.trayBest > 0) store.setBestChoco(gameToy.trayBest);
  gameOpen = false;
  gameToy = null;
  hubOpen = false;
  audio.setToy(null);
  hideGameResult();
  if (gameEl) {
    gameEl.classList.remove('is-open');
    gameEl.setAttribute('aria-hidden', 'true');
  }
  const hub = document.getElementById('dopa-hub');
  if (hub) hub.hidden = true;
  if (gameStageEl) gameStageEl.hidden = false;
  if (!fromHistory && history.state && history.state.game) {
    try { history.back(); } catch (e) { /* noop */ }
  }
  if (current === 'home') mountHero();
  manageLoop();
}

let gameBound = false;
function bindGameInput() {
  if (!gameCanvas || gameBound) return;
  gameBound = true;
  gameCanvas.style.touchAction = 'none';
  const local = (cx, cy) => {
    const r = gameCanvas.getBoundingClientRect();
    return { x: cx - r.left, y: cy - r.top };
  };
  const down = (clientX, clientY, id) => {
    if (!gameOpen || !gameToy) return;
    if (gameKind === 'jump' && gameToy.over) { startRound(); return; }
    const p = local(clientX, clientY);
    inputHost = gameCanvas;
    lastPt = p;
    gameToy.pointerDown(id, p.x, p.y);
    const hint = document.getElementById('game-hint');
    if (hint) hint.classList.add('gone');
  };
  const move = (clientX, clientY, id) => {
    if (!gameOpen || !gameToy) return;
    const p = local(clientX, clientY);
    lastPt = p;
    if (gameToy.pointerMove) gameToy.pointerMove(id, p.x, p.y);
  };
  const up = (id) => {
    if (!gameOpen || !gameToy) return;
    if (gameToy.pointerUp) gameToy.pointerUp(id);
  };
  gameCanvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    audio.unlock();
    for (const t of e.changedTouches) down(t.clientX, t.clientY, t.identifier);
  }, { passive: false });
  gameCanvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) move(t.clientX, t.clientY, t.identifier);
  }, { passive: false });
  const touchEnd = (e) => {
    for (const t of e.changedTouches) up(t.identifier);
  };
  gameCanvas.addEventListener('touchend', touchEnd);
  gameCanvas.addEventListener('touchcancel', touchEnd);

  gameCanvas.addEventListener('pointerdown', (e) => {
    if (TOUCH_MODE && e.pointerType === 'touch') return;
    e.preventDefault();
    audio.unlock();
    down(e.clientX, e.clientY, e.pointerId);
  });
  gameCanvas.addEventListener('pointermove', (e) => {
    if (TOUCH_MODE && e.pointerType === 'touch') return;
    if (!gameToy || gameToy.active.size === 0) return;
    move(e.clientX, e.clientY, e.pointerId);
  });
  gameCanvas.addEventListener('pointerup', (e) => {
    if (TOUCH_MODE && e.pointerType === 'touch') return;
    up(e.pointerId);
  });
  gameCanvas.addEventListener('pointercancel', (e) => {
    if (TOUCH_MODE && e.pointerType === 'touch') return;
    up(e.pointerId);
  });
  gameCanvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

/* ── 상단 빠른 토글 (효과음 · 진동) ───────────────── */
function paintQuickToggles() {
  const s = store.state.settings;
  const sound = s.sound !== false;
  const vibe = s.vibrate !== false;
  const bs = document.getElementById('qt-sound');
  const bv = document.getElementById('qt-vibe');
  if (bs) {
    bs.classList.toggle('is-off', !sound);
    bs.setAttribute('aria-pressed', String(sound));
    bs.setAttribute('aria-label', sound ? '효과음 끄기' : '효과음 켜기');
    bs.title = sound ? '효과음 켜짐' : '효과음 꺼짐';
  }
  if (bv) {
    bv.classList.toggle('is-off', !vibe);
    bv.setAttribute('aria-pressed', String(vibe));
    bv.setAttribute('aria-label', vibe ? '진동 끄기' : '진동 켜기');
    bv.title = vibe ? '진동 켜짐' : '진동 꺼짐';
  }
  // 설정 화면 스위치도 같은 상태를 보여준다
  const swS = document.getElementById('sw-sound');
  const swV = document.getElementById('sw-vibe');
  if (swS) swS.setAttribute('aria-checked', String(sound));
  if (swV) swV.setAttribute('aria-checked', String(vibe));
}

function updateFavButton() {
  const b = $('#play-fav');
  if (!b || !playId) return;
  const on = store.isFav(playId);
  b.classList.toggle('is-fav', on);
  b.setAttribute('aria-pressed', String(on));
  b.setAttribute('aria-label', on ? '즐겨찾기 해제' : '즐겨찾기 추가');
}

/* ══════════ v1.6.0 4단계 — 몰입 모드 (UI 숨기기) ══════════
   규칙: 플레이 무대의 '빈 배경' — 토이가 손을 받지 않은 자리 — 를 움직이지 않고
   0.5초 누르면 상단 바·장난감 탭·하단 패널이 사라지고 장난감만 커진다.
   토이를 잡은 손(끌기·꾹 누르기)은 토이 조작으로 남기고 몰입 모드로 보내지 않는다.
   나가는 길: 빈 배경을 다시 0.5초 누르기 · '복귀' 힌트 탭 · 몰입 버튼 · Esc. */
const FOCUS_HOLD_MS = 500;
const FOCUS_MOVE_TOL = 10;
let focusMode = false;
let focusHoldTimer = 0;
let focusPress = null;
let lastTouchAt = 0;

function setFocus(on, { silent = false } = {}) {
  const next = !!on && playOpen;
  if (next === focusMode) return focusMode;
  focusMode = next;
  if (playEl) playEl.classList.toggle('is-focus', focusMode);
  const exit = document.getElementById('focus-exit');
  if (exit) exit.hidden = !focusMode;
  if (focusMode) {
    if (hintEl) hintEl.classList.add('gone');
    if (sheetOpen) closeDesignSheet({ silent: true });
    if (csOpen) closeCustomSheet({ silent: true });
  }
  requestAnimationFrame(() => {
    if (!playOpen) return;
    resizePlayCanvas();
    manageLoop();
  });
  if (!silent) {
    if (focusMode) audio.uiTap(); else audio.uiPop();
    haptic('soft');
    toast(focusMode ? '몰입 모드 · 빈 곳을 0.5초 누르면 돌아와요' : '화면을 되돌렸어요', 1500);
  }
  return focusMode;
}

function focusToggle() { return setFocus(!focusMode); }

function armFocusHold(id, x, y) {
  if (!playOpen || sheetOpen || csOpen || rqOpen) { endFocusHold(); return; }
  endFocusHold();
  const stamp = { id, x, y, moved: false };
  focusPress = stamp;
  focusHoldTimer = setTimeout(() => {
    focusHoldTimer = 0;
    if (!focusPress || focusPress !== stamp || stamp.moved) return;
    const claimed = claimLog.get(stamp.id) === true;
    focusPress = null;
    if (claimed) return;              // 토이를 잡은 손 — 그대로 둔다
    setFocus(!focusMode);
  }, FOCUS_HOLD_MS);
}

function moveFocusHold(x, y) {
  if (!focusPress) return;
  if (Math.hypot(x - focusPress.x, y - focusPress.y) > FOCUS_MOVE_TOL) {
    focusPress.moved = true;
    endFocusHold();
  }
}

function endFocusHold() {
  if (focusHoldTimer) { clearTimeout(focusHoldTimer); focusHoldTimer = 0; }
  focusPress = null;
}

stageEl.addEventListener('touchstart', (e) => {
  lastTouchAt = performance.now();
  if (!playOpen || e.touches.length !== 1) { endFocusHold(); return; }
  if (e.target && e.target.closest && e.target.closest('button')) { endFocusHold(); return; }
  const t = e.touches[0];
  armFocusHold(`t${t.identifier}`, t.clientX, t.clientY);
}, { passive: true });
stageEl.addEventListener('touchmove', (e) => {
  if (!focusPress || e.touches.length !== 1) return;
  moveFocusHold(e.touches[0].clientX, e.touches[0].clientY);
}, { passive: true });
stageEl.addEventListener('touchend', () => { endFocusHold(); }, { passive: true });
stageEl.addEventListener('touchcancel', () => { endFocusHold(); }, { passive: true });

/* 데스크톱 마우스·펜 — 같은 규칙 (토이가 받지 않은 빈 곳에서만)
   터치 직후 브라우저가 따라 보내는 호환 마우스 이벤트는 무시한다 */
stageEl.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch') return;
  if (performance.now() - lastTouchAt < 700) return;
  if (e.target && e.target.closest && e.target.closest('button')) return;
  armFocusHold(`p${e.pointerId}`, e.clientX, e.clientY);
});
stageEl.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch') return;
  moveFocusHold(e.clientX, e.clientY);
});
stageEl.addEventListener('pointerup', (e) => { if (e.pointerType !== 'touch') endFocusHold(); });
stageEl.addEventListener('pointercancel', (e) => { if (e.pointerType !== 'touch') endFocusHold(); });

/* ══════════ v1.6.0 4단계 — ＋ 장난감 요청 (기기 안 저장) ══════════ */
const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC_MAP[c]);

let rqOpen = false;
let rqWired = false;

function whenText(at) {
  const n = Number(at) || 0;
  if (!n) return '';
  const d = new Date(n);
  const now = new Date();
  const day = (x) => `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`;
  if (day(d) === day(now)) return '오늘';
  const y = new Date(now.getTime() - 86400000);
  if (day(d) === day(y)) return '어제';
  return `${d.getMonth() + 1}월 ${d.getDate()}일`;
}

function paintRequestSheet() {
  const list = document.getElementById('rq-list');
  const total = document.getElementById('rq-total');
  const items = store.getRequests();
  if (total) total.textContent = String(items.length);
  if (list) {
    list.innerHTML = items.length
      ? items.slice().reverse().map((r) => `
        <li class="rq-item" data-rq-row="${esc(r.id)}">
          <span class="rq-text">${esc(r.text)}</span>
          <span class="rq-when">${esc(whenText(r.at))}</span>
          <button class="rq-del" type="button" data-rq-del="${esc(r.id)}" aria-label="이 요청 지우기">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
          </button>
        </li>`).join('')
      : '<li class="rq-empty">아직 적어 둔 요청이 없어요 · 첫 장난감을 적어 보세요</li>';
  }
  const inp = document.getElementById('rq-input');
  const save = document.getElementById('rq-save');
  if (save && inp) save.disabled = !inp.value.trim();
  const count = document.getElementById('rq-count');
  if (count && inp) count.textContent = `${inp.value.length} / ${REQUEST_MAX}`;
  const sub = document.getElementById('rq-sub');
  if (sub) sub.textContent = items.length
    ? `이 기기에 ${items.length}개 적어 두었어요 · 다음 업데이트 때 참고할게요`
    : '적어 두면 다음 업데이트 때 참고할게요';
  return items.length;
}

function wireRequestSheet() {
  if (rqWired) return;
  rqWired = true;
  const inp = document.getElementById('rq-input');
  if (inp) {
    inp.addEventListener('input', () => {
      const save = document.getElementById('rq-save');
      if (save) save.disabled = !inp.value.trim();
      const count = document.getElementById('rq-count');
      if (count) count.textContent = `${inp.value.length} / ${REQUEST_MAX}`;
    });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); saveRequest(); }
    });
  }
}

function openRequestSheet() {
  const sheet = document.getElementById('request-sheet');
  const back = document.getElementById('request-back');
  if (!sheet) return false;
  audio.unlock();
  wireRequestSheet();
  paintRequestSheet();
  if (back) { back.hidden = false; back.classList.add('is-on'); }
  void sheet.offsetWidth;
  sheet.classList.add('is-open');
  sheet.setAttribute('aria-hidden', 'false');
  rqOpen = true;
  audio.uiTap();
  haptic('soft');
  setTimeout(() => {
    if (!rqOpen) return;
    const body = document.getElementById('request-body');
    if (body) body.scrollTop = 0;
    if (TOUCH_MODE) return;         // 모바일은 키보드가 시트를 가리지 않게 직접 누르게 둔다
    const inp = document.getElementById('rq-input');
    if (inp) { try { inp.focus({ preventScroll: true }); } catch (e) { /* noop */ } }
  }, 260);
  return true;
}

function closeRequestSheet({ silent = false } = {}) {
  const sheet = document.getElementById('request-sheet');
  const back = document.getElementById('request-back');
  if (!sheet) return;
  const was = rqOpen;
  sheet.classList.remove('is-open');
  sheet.setAttribute('aria-hidden', 'true');
  if (back) { back.classList.remove('is-on'); back.hidden = true; }
  rqOpen = false;
  if (was && !silent) { audio.uiTap(); haptic('soft'); }
}

function saveRequest() {
  const inp = document.getElementById('rq-input');
  if (!inp) return null;
  const item = store.addRequest(inp.value);
  if (!item) {
    toast('하고 싶은 장난감을 먼저 적어 주세요', 1600);
    haptic('fail');
    return null;
  }
  inp.value = '';
  paintRequestSheet();
  audio.uiPop();
  haptic('reward');
  toast(`적어 두었어요 · ${store.getRequests().length}번째 요청`, 1900);
  return item;
}

function deleteRequest(id) {
  if (!store.removeRequest(id)) return false;
  paintRequestSheet();
  audio.uiTap();
  haptic('soft');
  toast('요청을 지웠어요', 1300);
  return true;
}

/* ── 플레이 캔버스 ────────────────────────────────────── */
/* v1.8.5 — 위·아래에 떠 있는 UI가 가리는 높이 (전체 화면 슬라임이 피해 가는 자리) */
function playInsets() {
  const sr = stageEl.getBoundingClientRect();
  const tw = document.querySelector('.toy-tabs-wrap');
  const tr = tw ? tw.getBoundingClientRect() : null;
  const br = playBottom ? playBottom.getBoundingClientRect() : null;
  const top = tr && tr.height > 0 ? Math.max(0, Math.round(tr.bottom - sr.top)) : 0;
  const bottom = br && br.height > 0 ? Math.max(0, Math.round(sr.bottom - br.top)) : 0;
  return { top, bottom };
}

function resizePlayCanvas() {
  if (!playToy) return;
  const rect = stageEl.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvasW = Math.max(1, rect.width);
  canvasH = Math.max(1, rect.height);
  canvas.width = Math.round(canvasW * dpr);
  canvas.height = Math.round(canvasH * dpr);
  ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (playToy.setInsets && playToy.fullStage) {
    const ins = playInsets();
    playToy.setInsets(ins.top, ins.bottom);
    playEl.style.setProperty('--fb', `${ins.bottom}px`);
  }
  playToy.resize(canvasW, canvasH);
}

const ro = new ResizeObserver(() => {
  if (playOpen) { resizePlayCanvas(); manageLoop(); }
  if (gameOpen) { resizeGameCanvas(); manageLoop(); }
});
ro.observe(stageEl);
if (gameStageEl) ro.observe(gameStageEl);

/* ── 입력 ─────────────────────────────────────────────── */
bindToyInput(canvas, () => (playOpen ? playToy : null), {
  onHit: (x, y) => {
    if (playId) store.touch(playId);
    hintEl.classList.add('gone');
  },
});

/* ── 스테이지 좌우 스와이프 — 이전/다음 토이 ───────────────
   기존 bindToyInput 의 터치 처리는 건드리지 않고, 바깥(.stage)에서
   손 떼는 순간의 이동량만 보고 판단한다.
   조건: 스테이지 좌/우 가장자리 48px 안에서 시작(가운데는 토이 조작용) ·
   60px 이상 가로 이동 · 수평 우세 · 손을 떼는 순간까지 움직이는 플릭.
   가운데에서 시작하는 비누 밀기·모래 파기처럼 가로로 오래 끄는 동작이나
   키캡 글라이드는 토이 진행을 잃지 않도록 전환으로 잡지 않는다. */
const SWIPE_MIN_X = 60;
const SWIPE_MAX_MS = 900;
const SWIPE_STILL_MS = 140;
const SWIPE_EDGE = 48;
const SWIPE_RATIO = 1.6;
let swipeStart = null;
let swipeDbg = null;          // 마지막 스와이프 판정 (검증용)

stageEl.addEventListener('touchstart', (e) => {
  if (!playOpen || e.touches.length !== 1) { swipeStart = null; return; }
  const t = e.touches[0];
  const r = stageEl.getBoundingClientRect();
  const edge = t.clientX <= r.left + SWIPE_EDGE || t.clientX >= r.right - SWIPE_EDGE;
  swipeStart = { x: t.clientX, y: t.clientY, t0: performance.now(), lastT: 0, edge };
}, { passive: true });

stageEl.addEventListener('touchmove', (e) => {
  if (!swipeStart) return;
  if (e.touches.length !== 1) { swipeStart = null; return; }   // 두 손가락이 되면 취소
  swipeStart.lastT = performance.now();
}, { passive: true });

stageEl.addEventListener('touchcancel', () => { swipeStart = null; }, { passive: true });

stageEl.addEventListener('touchend', (e) => {
  const s = swipeStart;
  swipeStart = null;
  if (!s || !playOpen) return;
  if (e.touches.length) return;                                   // 다른 손가락이 남아 있음
  const t = e.changedTouches && e.changedTouches[0];
  if (!t) return;
  const now = performance.now();
  const dx = t.clientX - s.x;
  const dy = t.clientY - s.y;
  const dur = now - s.t0;
  const still = s.lastT ? now - s.lastT : Infinity;              // 마지막 이동 후 멈춘 시간
  const flat = Math.abs(dx) >= SWIPE_MIN_X && Math.abs(dx) > Math.abs(dy) * SWIPE_RATIO;
  const flick = flat && s.edge && dur <= SWIPE_MAX_MS && still <= SWIPE_STILL_MS;
  swipeDbg = { dx: Math.round(dx), dy: Math.round(dy), ms: Math.round(dur),
               still: Math.round(still), edge: !!s.edge, flat, flick };
  if (!flick) return;
  stepToy(dx < 0 ? 1 : -1);
}, { passive: true });

/* ── 토이 전환 (탭 · 스와이프 공통) ──────────────────────── */
function readyToys() {
  return TOYS.filter((t) => t.ready).sort((a, b) => a.order - b.order);
}

function stepToy(dir) {
  const list = readyToys();
  const i = list.findIndex((t) => t.id === playId);
  if (i < 0) return false;
  const next = list[(i + dir + list.length) % list.length];
  if (!next || next.id === playId) return false;
  return openToy(next.id);
}

function paintToyTabs() {
  const host = document.getElementById('toy-tabs');
  if (!host) return;
  /* v1.6.0 — 맨 앞 커스텀 탭 + NEW/HOT 배지 (말랑꾹 상단 탭 구성 참고) */
  const customTab = `
    <button class="toy-tab toy-tab-custom" data-custom-open type="button"
      aria-label="나만의 커스텀 만들기" aria-haspopup="dialog">
      <span class="flag b-new">NEW</span>
      <span class="tt-art art-custom" aria-hidden="true"><i class="ct-dot d1"></i><i class="ct-dot d2"></i><i class="ct-dot d3"></i><i class="ct-plus">+</i></span>
      <span class="tt-name">커스텀</span>
    </button>`;
  host.innerHTML = customTab + readyToys().map((t) => {
    const b = toyBadge(t.id);
    return `
    <button class="toy-tab ${t.id === playId ? 'is-on' : ''}" data-toytab="${t.id}"
      aria-label="${t.name}로 바로 바꾸기" aria-pressed="${t.id === playId}">
      ${b ? `<span class="flag b-${b.toLowerCase()}">${b}</span>` : ''}
      ${screens.art(t.id, 'tt-art')}
      <span class="tt-name">${t.name}</span>
    </button>`;
  }).join('');
  const on = host.querySelector('.toy-tab.is-on');
  if (on && host.scrollWidth > host.clientWidth) {
    const left = on.offsetLeft - (host.clientWidth - on.offsetWidth) / 2;
    try { host.scrollTo({ left: Math.max(0, left), behavior: 'smooth' }); } catch (err) { host.scrollLeft = Math.max(0, left); }
  }
}

/* ── 루프 ─────────────────────────────────────────────── */
function activeToy() {
  if (gameOpen && gameToy) return gameToy;
  if (playOpen) return playToy;
  if (current === 'home' && heroToy && document.getElementById('hero-canvas')) return heroToy;
  return null;
}

function manageLoop() {
  const toy = activeToy();
  if (toy && !rafId) {
    lastT = 0;
    rafId = requestAnimationFrame(tick);
  } else if (!toy && rafId) {
    stopLoop();
  }
}

function stopLoop() {
  if (rafId) cancelAnimationFrame(rafId);
  rafId = 0;
}

function tick(t) {
  rafId = requestAnimationFrame(tick);
  const toy = activeToy();
  if (!toy) { stopLoop(); return; }
  const dt = lastT ? Math.min(0.05, (t - lastT) / 1000) : 1 / 60;
  lastT = t;

  if (gameOpen && gameToy && gameCtx) {
    const d0 = performance.now();
    gameCtx.clearRect(0, 0, gameW, gameH);
    if (gameToy._zone) drawStage(gameCtx, gameW, gameH, { variant: ART.variant, backdrop: 'pastel' });
    gameToy.update(dt);
    gameToy.draw(gameCtx);
    const dm = performance.now() - d0;
    drawMs = drawMs ? drawMs * 0.9 + dm * 0.1 : dm;
    gameFpsBuf.push(dt);
    if (gameFpsBuf.length > 60) gameFpsBuf.shift();
    const gsum = gameFpsBuf.reduce((a, b) => a + b, 0);
    fps = gameFpsBuf.length / Math.max(0.0001, gsum);
  } else if (playOpen && playToy) {
    const d0 = performance.now();
    ctx2d.clearRect(0, 0, canvasW, canvasH);
    /* v1.8.5 — 전체 화면 슬라임은 자기 표면으로 캔버스를 채우므로 공용 무대를 깔지 않는다 */
    if (!playToy.fullStage) drawStage(ctx2d, canvasW, canvasH, { variant: ART.variant, backdrop: backdropId });
    playToy.update(dt);
    playToy.draw(ctx2d);
    const dm = performance.now() - d0;
    drawMs = drawMs ? drawMs * 0.9 + dm * 0.1 : dm;
    fpsBuf.push(dt);
    if (fpsBuf.length > 60) fpsBuf.shift();
    const sum = fpsBuf.reduce((a, b) => a + b, 0);
    fps = fpsBuf.length / Math.max(0.0001, sum);
  } else if (heroToy) {
    const c = document.getElementById('hero-canvas');
    if (c) {
      const hctx = c.getContext('2d');
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = c.width / dpr, h = c.height / dpr;
      const d0 = performance.now();
      hctx.clearRect(0, 0, w, h);
      drawStage(hctx, w, h, { variant: ART.variant, backdrop: heroToy && heroToy.themeInfo ? backdropFor(heroToy.themeInfo) : 'pastel' });
      heroToy.update(dt);
      heroToy.draw(hctx);
      const dm = performance.now() - d0;
      drawMs = drawMs ? drawMs * 0.9 + dm * 0.1 : dm;
    }
  }
}

/* ── 플레이 하단 컨트롤 — 디자인 바텀시트 (v1.3.6) ───── */
function currentDesign() {
  const list = themeList(playId);
  const i = themeIndexOf(playId, store.getTheme(playId));
  return { list, index: i, theme: list[i] || null };
}

function designRowHTML(t) {
  if (!t) return '';
  const label = playToy.themePanelLabel || '재질 · 색상';
  return `<button class="design-row" id="design-open" data-design-open
      aria-haspopup="dialog" aria-expanded="${sheetOpen}" aria-label="디자인 고르기, 지금 ${shortName(t.name)}">
      <span class="dc-swatch" style="background:${t.swatch}" aria-hidden="true"></span>
      <span class="dc-meta"><em>${label}</em><b>${shortName(t.name)}</b></span>
      <span class="dc-caret" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m6 15 6-6 6 6"/></svg></span>
    </button>`;
}

function customRowHTML(p) {
  const c = colorById(p.color);
  const toy = customToyById(p.toy);
  const sw = p.photo ? `url(${p.photo})` : c.swatch;
  const swStyle = p.photo ? `${sw};background-size:cover;background-position:center` : sw;
  return `<button class="design-row custom-row" id="custom-edit" data-custom-open type="button"
      aria-haspopup="dialog" aria-label="나만의 커스텀, ${c.name} ${toy.noun} · ${soundById(p.sound).name} 소리. 고치기">
      <span class="dc-swatch" style="background:${swStyle}" aria-hidden="true"></span>
      <span class="dc-meta"><em>나만의 커스텀</em><b>${c.name} ${toy.noun} · ${soundById(p.sound).name} 소리</b></span>
      <span class="dc-caret" aria-hidden="true">고치기</span>
    </button>`;
}

function buildControls() {
  if (!playToy) return;
  const sound = store.state.settings.sound;
  const vibe = store.state.settings.vibrate;
  const { theme } = currentDesign();

  const toggles = `
    <div class="toggle-row">
      <button class="toggle-btn ${sound ? 'is-on' : 'is-off'}" data-toggle="sound" aria-pressed="${sound}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 10v4h3l4 3.5v-15L8 6H5z"/><path d="M16.5 8.5a4.5 4.5 0 0 1 0 7"/></svg>
        효과음 ${sound ? '켜짐' : '꺼짐'}
      </button>
      <button class="toggle-btn ${vibe ? 'is-on' : 'is-off'}" data-toggle="vibe" aria-pressed="${vibe}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M3 9v6M21 9v6"/></svg>
        진동 ${vibe ? '켜짐' : '꺼짐'}
      </button>
    </div>`;

  /* v1.5.0 1단계 — 커스텀 재생 중엔 디자인 대신 '내 커스텀' 줄(무대 높이를 그대로 두려고 한 줄만) */
  const rowStack = customPlay ? customRowHTML(customPlay) : designRowHTML(theme);

  /* v1.6.0 4단계 — 하단 우측: 몰입 모드 · ＋ 장난감 요청 (장난감을 가리지 않도록 패널 안에) */
  const foot = `
    <div class="panel-foot">
      <button class="panel-mini" id="focus-enter" type="button"
        aria-label="몰입 모드 — 무대 빈 곳을 0.5초 길게 눌러도 됩니다">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4H4v5M15 4h5v5M15 20h5v-5M9 20H4v-5"/></svg>
        <span>몰입</span>
      </button>
      <button class="panel-mini accent" id="toy-request" type="button" aria-haspopup="dialog"
        aria-label="장난감 요청 적어 두기">
        <span class="pm-plus" aria-hidden="true">＋</span>
        <span>장난감 요청</span>
      </button>
    </div>`;

  let body = '';
  if (playToy.type === 'keycap') {
    const cur = SWITCHES.find((s) => s.id === playToy.switchType) || SWITCHES[0];
    const lay = playToy.keyLayout || '2x3';
    body = `
      <div class="panel-label panel-label-feel">
        <span>스위치 <em class="pl-count">6축</em></span>
        <em class="pl-feel"><b>${cur.name} · ${cur.sense || cur.desc}</b><i>${cur.feel || ''}</i></em>
      </div>
      <div class="switch-row">
        ${SWITCHES.map((s) => `<button class="switch-btn ${s.id === playToy.switchType ? 'is-on' : ''}"
          data-switch="${s.id}" aria-pressed="${s.id === playToy.switchType}"
          aria-label="${s.name} · ${s.sense || s.desc}"
          style="${s.id === playToy.switchType ? `border-color:${s.color}` : ''}">
          <span class="sw-text"><b>${s.name}</b><em>${s.desc}</em></span></button>`).join('')}
      </div>
      <div class="layout-row" role="group" aria-label="키 배열">
        <span class="layout-label">키 배열</span>
        ${KEYCAP_LAYOUTS.map((l) => `<button class="layout-btn ${l.id === lay ? 'is-on' : ''}"
          data-layout="${l.id}" aria-pressed="${l.id === lay}" title="${l.hint}">${l.name}</button>`).join('')}
      </div>
      <div class="design-gap">${rowStack}</div>
      ${toggles}
      ${foot}`;
  } else {
    body = `${rowStack}
      ${toggles}
      ${foot}`;
  }
  playBottom.innerHTML = `<div class="panel">${body}</div>`;
  paintQuickToggles();
}

/* ── 디자인 바텀시트 ──────────────────────────────────── */
let sheetOpen = false;

function paintSheet() {
  const grid = document.getElementById('design-grid');
  const sub = document.getElementById('ds-sub');
  if (!grid || !playId) return;
  const list = themeList(playId);
  const meta = toyById(playId);
  const curId = store.getTheme(playId);
  const isKeycap = playId === 'keycap' && playToy && playToy.type === 'keycap';
  if (sub) {
    sub.textContent = isKeycap
      ? `${meta ? meta.name : ''} · 디자인 ${list.length} · 축 ${SWITCHES.length} · 배열 ${KEYCAP_LAYOUTS.length}`
      : `${meta ? meta.name : ''} · ${list.length}가지 디자인`;
  }
  grid.innerHTML = list.map((t) => {
    const on = t.id === curId;
    const nw = isNewDesign(playId, t.id);
    const img = designThumb(playId, t, 76);
    const sw = img ? `background-image:url(${img});background-size:cover;background-position:center;background-color:transparent` : `background:${t.swatch}`;
    return `<button class="theme-btn ds-item ${on ? 'is-on' : ''} ${nw ? 'is-new' : ''}" data-theme="${t.id}"
      role="option" aria-selected="${on}" aria-label="${t.name}${nw ? ' (새 디자인)' : ''}">
      <i class="sw ${img ? 'sw-img' : ''}" style="${sw}"></i>
      <span class="ds-name">${shortName(t.name)}</span>
      ${nw ? '<em class="ds-flag">NEW</em>' : ''}
    </button>`;
  }).join('');
  paintSheetSections(isKeycap);
}

/* v1.6.0 4단계 — 키캡 시트를 디자인 / 축 / 배열 3섹션으로 */
function paintSheetSections(isKeycap) {
  const secSwitch = document.getElementById('ds-sec-switch');
  const secLayout = document.getElementById('ds-sec-layout');
  const designHead = document.getElementById('ds-design-now');
  const curTheme = currentDesign().theme;
  if (designHead) designHead.textContent = curTheme ? shortName(curTheme.name) : '';
  if (secSwitch) secSwitch.hidden = !isKeycap;
  if (secLayout) secLayout.hidden = !isKeycap;
  if (!isKeycap) return;
  const cur = SWITCHES.find((s) => s.id === playToy.switchType) || SWITCHES[0];
  const sendSw = document.getElementById('ds-switch-now');
  if (sendSw) sendSw.textContent = `${cur.name} · ${cur.sense || cur.desc}`;
  const row = document.getElementById('ds-switch-row');
  if (row) {
    row.innerHTML = SWITCHES.map((s) => `<button class="switch-btn ${s.id === playToy.switchType ? 'is-on' : ''}"
      data-switch="${s.id}" aria-pressed="${s.id === playToy.switchType}"
      aria-label="${s.name} · ${s.sense || s.desc}"
      style="${s.id === playToy.switchType ? `border-color:${s.color}` : ''}">
      <span class="sw-text"><b>${s.name}</b><em>${s.desc}</em></span></button>`).join('');
  }
  const lay = playToy.keyLayout || '2x3';
  const layNow = document.getElementById('ds-layout-now');
  if (layNow) {
    const l = KEYCAP_LAYOUTS.find((x) => x.id === lay) || KEYCAP_LAYOUTS[0];
    layNow.textContent = l ? `${l.name}${l.id === '60' ? ' · 간이 60%' : ''}` : '';
  }
  const lrow = document.getElementById('ds-layout-row');
  if (lrow) {
    lrow.innerHTML = KEYCAP_LAYOUTS.map((l) => `<button class="layout-btn ${l.id === lay ? 'is-on' : ''}"
      data-layout="${l.id}" aria-pressed="${l.id === lay}" title="${l.hint}">${l.name}</button>`).join('');
  }
  return { sw: cur.id, layout: lay };
}

function openDesignSheet() {
  const sheet = document.getElementById('design-sheet');
  const back = document.getElementById('design-back');
  if (!sheet || !playId) return false;
  paintSheet();
  if (back) { back.hidden = false; back.classList.add('is-on'); }
  void sheet.offsetWidth;
  sheet.classList.add('is-open');
  sheet.style.transform = '';
  sheet.setAttribute('aria-hidden', 'false');
  sheetOpen = true;
  const btn = document.getElementById('design-open');
  if (btn) btn.setAttribute('aria-expanded', 'true');
  audio.uiTap();
  haptic('soft');
  return true;
}

function closeDesignSheet({ silent = false } = {}) {
  const sheet = document.getElementById('design-sheet');
  const back = document.getElementById('design-back');
  if (!sheet) return;
  sheet.classList.remove('is-open');
  sheet.style.transform = '';
  sheet.setAttribute('aria-hidden', 'true');
  if (back) back.classList.remove('is-on');
  if (sheetOpen && !silent) { audio.uiTap(); haptic('soft'); }
  sheetOpen = false;
  const btn = document.getElementById('design-open');
  if (btn) btn.setAttribute('aria-expanded', 'false');
}

/* ───────── v1.8.3 — 시트를 아래로 쓸어내려 닫기 (내부 스크롤과 분리) ─────────
   예전에는 시트 바깥 scrollTop이 0이면 어떤 터치에서든 닫기 드래그를 시작했다.
   키캡처럼 안쪽(.ds-sections·.ds-grid)이 스크롤되는 시트는 바깥 scrollTop이 늘 0이라,
   목록을 스크롤하는 동안에도 시트가 손가락을 따라 내려가 닫혔다.
   이제 닫기 드래그는 ① 시트 안 모든 스크롤 영역이 최상단이고
   ② 터치가 스크롤 영역 밖(그립·헤더·여백)에서 시작할 때만 시작한다.
   제스처 도중 어느 스크롤 영역이든 움직이면 즉시 취소하고 원래 자리로 되돌린다. */
const SHEET_SCROLL_SEL = '.ds-sections, .ds-grid, .cs-body, .rq-body';

function sheetScrollBoxes(root) {
  const out = [];
  if (root.scrollHeight - root.clientHeight > 2) out.push(root);
  root.querySelectorAll(SHEET_SCROLL_SEL).forEach((el) => {
    if (el.scrollHeight - el.clientHeight > 2) out.push(el);
  });
  return out;
}

function attachSwipeClose(root, isOpen, onClose) {
  if (!root) return;
  let drag = null;
  const reset = () => { root.style.transition = ''; root.style.transform = ''; };
  root.addEventListener('touchstart', (e) => {
    drag = null;
    if (!isOpen() || e.touches.length !== 1) return;
    const target = e.target;
    if (target && target.closest && target.closest(SHEET_SCROLL_SEL)) return;
    const boxes = sheetScrollBoxes(root);
    if (boxes.some((b) => b.scrollTop > 0)) return;
    drag = { y: e.touches[0].clientY, dy: 0, boxes, tops: boxes.map((b) => b.scrollTop) };
  }, { passive: true });
  root.addEventListener('touchmove', (e) => {
    if (!drag) return;
    if (e.touches.length !== 1) { drag = null; reset(); return; }
    for (let i = 0; i < drag.boxes.length; i++) {
      if (drag.boxes[i].scrollTop !== drag.tops[i]) { drag = null; reset(); return; }
    }
    const dy = e.touches[0].clientY - drag.y;
    drag.dy = dy;
    if (dy > 0) {
      root.style.transition = 'none';
      root.style.transform = `translateY(${Math.round(dy)}px)`;
    }
  }, { passive: true });
  const endDrag = () => {
    if (!drag) return;
    const dy = drag.dy;
    drag = null;
    root.style.transition = '';
    if (dy > 70) onClose();
    else root.style.transform = '';
  };
  root.addEventListener('touchend', endDrag);
  root.addEventListener('touchcancel', endDrag);
}

const sheetEl = document.getElementById('design-sheet');
attachSwipeClose(sheetEl, () => sheetOpen, closeDesignSheet);

/* ══════════ v1.5.0 1단계 — 나만의 커스텀 만들기 ══════════ */

function paintCustomSheet() {
  const body = document.getElementById('custom-body');
  if (!body) return;
  const top = body.scrollTop;
  body.innerHTML = sheetHTML({ draft: custom.draft, presets: custom.presets });
  body.scrollTop = top;
  const sub = document.getElementById('cs-sub');
  if (sub) sub.textContent = sheetSub(custom.draft);
  const apply = document.getElementById('cs-apply');
  if (apply) {
    const d = custom.draft;
    apply.textContent = `이 조합으로 만지기 · ${colorById(d.color).name} ${customToyById(d.toy).noun}`;
  }
  const inp = document.getElementById('cs-photo-input');
  const pick = body.querySelector('[data-cs-photo]');
  if (pick && inp) {
    pick.addEventListener('click', () => { audio.unlock(); inp.click(); });
  }
  if (inp) {
    inp.addEventListener('change', async () => {
      const f = inp.files && inp.files[0];
      inp.value = '';
      if (!f) return;
      await useCustomPhotoFile(f);
    });
  }
}

function openCustomSheet({ reset = false, preset = null } = {}) {
  const sheet = document.getElementById('custom-sheet');
  const back = document.getElementById('custom-back');
  if (!sheet) return false;
  audio.unlock();
  closeDesignSheet({ silent: true });
  const seed = preset
    ? { toy: preset.toy, color: preset.color, sound: preset.sound, photo: preset.photo || '' }
    : reset
      ? {}
      : {
        toy: customPlay ? customPlay.toy : (playId || store.getLastToy() || 'squishy'),
        color: customPlay ? customPlay.color : custom.draft.color,
        sound: customPlay ? customPlay.sound : custom.draft.sound,
        photo: customPlay ? (customPlay.photo || '') : '',
      };
  custom.beginDraft(seed);
  paintCustomSheet();
  if (back) { back.hidden = false; back.classList.add('is-on'); }
  void sheet.offsetWidth;
  sheet.classList.add('is-open');
  sheet.setAttribute('aria-hidden', 'false');
  csOpen = true;
  /* 클릭 뒤 브라우저의 기본 포커스 이동이 끝난 다음 틱에 시트의 닫기 버튼으로 */
  const closeBtn = document.getElementById('custom-close');
  if (closeBtn) {
    requestAnimationFrame(() => {
      if (!csOpen) return;
      setTimeout(() => {
        if (!csOpen || document.activeElement === closeBtn) return;
        try { closeBtn.focus({ preventScroll: true }); } catch (e) { /* noop */ }
      }, 0);
    });
  }
  audio.uiTap();
  haptic('soft');
  return true;
}

function closeCustomSheet({ silent = false } = {}) {
  const sheet = document.getElementById('custom-sheet');
  const back = document.getElementById('custom-back');
  if (!sheet) return;
  const was = csOpen;
  sheet.classList.remove('is-open');
  sheet.style.transform = '';
  sheet.setAttribute('aria-hidden', 'true');
  if (back) back.classList.remove('is-on');
  csOpen = false;
  if (was && !silent) { audio.uiTap(); haptic('soft'); }
}

function setCustomPart(part, id) {
  const d = custom.draft;
  if (part === 'toy') { if (!CUSTOM_TOYS.some((t) => t.id === id)) return; d.toy = id; }
  else if (part === 'color') { if (!CUSTOM_COLORS.some((c) => c.id === id)) return; d.color = id; }
  else if (part === 'sound') {
    if (!CUSTOM_SOUNDS.some((s) => s.id === id)) return;
    d.sound = id;
    audio.unlock();
    audio.customSound(id, 'press', 1);      // 고르는 순간 짧게 미리듣기
    setTimeout(() => { try { audio.customSound(id, 'release', 0.7); } catch (e) { /* noop */ } }, 165);
    haptic('soft');
  }
  paintCustomSheet();
}

async function useCustomPhotoFile(file) {
  const res = await photoFromFile(file);
  if (!res.ok) {
    toast(res.reason === 'type'
      ? '이미지 파일만 고를 수 있어요'
      : '사진을 읽지 못했어요. 다른 사진으로 해보세요', 2300);
    return res;
  }
  custom.draft.photo = res.dataURL;
  custom.draft.photoName = res.name;
  paintCustomSheet();
  toast('사진을 넣었어요 · 이 기기 안에서만 써요', 1900);
  haptic('reward');
  return res;
}

function clearCustomPhoto() {
  custom.draft.photo = '';
  custom.draft.photoName = '';
  paintCustomSheet();
  audio.uiTap();
  haptic('soft');
}

async function openCustomToy(preset) {
  const meta = toyById(preset.toy);
  if (!meta || !meta.ready) return false;
  const texture = await textureFor(preset.color, preset.photo);
  const texVersion = texture ? nextTextureVersion() : 0;
  mountPlay(meta, { custom: { ...preset }, texture, texVersion });
  if (!playOpen) return false;
  store.play(meta.id);
  return true;
}

async function applyCustomDraft() {
  if (csBusy) return false;
  csBusy = true;
  try {
    const d = { ...custom.draft };
    custom.upsert({ ...d });
    if (custom.lastSaved === 'quota') {
      toast('저장 공간이 부족해 사진 없이 저장했어요 · 지금은 사진 그대로 써요', 2600);
    }
    closeCustomSheet({ silent: true });
    await openCustomToy({ toy: d.toy, color: d.color, sound: d.sound, photo: d.photo });
    audio.uiPop();
    haptic('reward');
    return true;
  } finally {
    csBusy = false;
  }
}

function applyCustomPreset(id) {
  const p = custom.byId(id);
  if (!p) return false;
  custom.beginDraft({ toy: p.toy, color: p.color, sound: p.sound, photo: p.photo });
  return applyCustomDraft();
}

function deleteCustomPreset(id) {
  const p = custom.byId(id);
  if (!custom.remove(id)) return false;
  paintCustomSheet();
  toast(p ? `${presetLabel(p)}을(를) 지웠어요` : '지웠어요', 1600);
  haptic('soft');
  return true;
}

/* 시트를 아래로 쓸어내려 닫기 — 디자인 시트와 같은 규칙(v1.8.3) */
const customSheetEl = document.getElementById('custom-sheet');
attachSwipeClose(customSheetEl, () => csOpen, closeCustomSheet);

function setTheme(themeId) {
  if (!playToy) return;
  const list = themeList(playId);
  if (!list.length) return;
  const idx = themeIndexOf(playId, themeId);
  const t = list[idx];
  playToy.setTheme(idx);
  store.setTheme(playId, t.id);
  backdropId = backdropFor(t);
  buildControls();
  paintSheet();
  if (playToy.fullStage) resizePlayCanvas();   // v1.8.5 — 테마가 바뀌면 표면을 다시 굽는다
  audio.uiTap();
  haptic('soft');
}

/* v1.5.0 2단계 — 고른 디자인에 맞는 무대 배경 id (stage.js가 크기별로 캐시) */
let backdropId = 'pastel';
function refreshBackdrop() {
  const { theme } = currentDesign();
  backdropId = backdropFor(theme);
  return backdropId;
}

function setSwitch(id) {
  if (!playToy) return;
  playToy.setSwitch(id);
  store.setKeycapSwitch(id);
  buildControls();
  if (sheetOpen) paintSheet();
  // 선택 즉시 그 스위치 소리를 한 번 들려준다 (사운드 꺼져 있으면 조용히 넘어감)
  if (playToy.preview) playToy.preview();
  else audio.uiTap();
  haptic(`keytap-${playToy.switchType}`);
}

function setLayout(id) {
  if (!playToy || !playToy.setLayout) return;
  if (!playToy.setLayout(id)) return;
  store.setKeycapLayout(id);
  buildControls();
  if (sheetOpen) paintSheet();
  audio.uiTap();
  haptic('soft');
  toast(id === '60' ? '간이 60% 배열 · 60키' : `키 배열 ${id.replace('x', '×')}`, 1200);
}

function toggleSetting(key) {
  const prop = key === 'vibe' ? 'vibrate' : key;
  const next = !store.state.settings[prop];
  store.setSetting(prop, next);
  if (prop === 'sound') audio.setEnabled(next);
  buildControls();
  if (next) {
    audio.unlock();
    if (prop === 'sound') audio.uiPop();
  }
  haptic('soft');
  paintQuickToggles();
  toast(next ? (prop === 'sound' ? '효과음을 켰어요' : '진동을 켰어요') : (prop === 'sound' ? '효과음을 껐어요' : '진동을 껐어요'), 1300);
  return next;
}

/* ── 설정 화면 이벤트 ─────────────────────────────────── */
function wireSettings() {
  const range = document.getElementById('vol-range');
  if (range) {
    const apply = () => {
      const v = Number(range.value) / 100;
      range.style.setProperty('--fill', `${range.value}%`);
      const label = document.getElementById('vol-value');
      if (label) label.textContent = `${range.value}%`;
      store.setSetting('volume', v);
      audio.setVolume(v);
    };
    range.addEventListener('input', apply);
    range.addEventListener('change', () => { haptic('soft'); });
  }
  const swS = document.getElementById('sw-sound');
  const swV = document.getElementById('sw-vibe');
  if (swS) swS.addEventListener('click', () => {
    const next = !store.state.settings.sound;
    store.setSetting('sound', next);
    audio.setEnabled(next);
    swS.setAttribute('aria-checked', String(next));
    if (next) { audio.unlock(); audio.uiPop(); }
    haptic('soft');
  });
  if (swV) swV.addEventListener('click', () => {
    const next = !store.state.settings.vibrate;
    store.setSetting('vibrate', next);
    swV.setAttribute('aria-checked', String(next));
    if (next) haptic('press');
  });

  /* v1.3.8 — 사운드 테마 선택·미리듣기 */
  document.querySelectorAll('.snd-pick').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.sndtheme;
      audio.unlock();
      applySoundTheme(id, { save: true });
      audio.previewTheme(id);
      haptic('soft');
      refreshSettings();
    });
  });
  document.querySelectorAll('.snd-preview').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      audio.unlock();
      audio.previewTheme(btn.dataset.sndplay);
      btn.classList.remove('go');
      void btn.offsetWidth;
      btn.classList.add('go');
      haptic('soft');
    });
  });

  /* v1.3.8 — 진동 느껴보기 (지원하지 않는 기기는 조용히 안내만) */
  const vt = document.getElementById('vib-test');
  if (vt) vt.addEventListener('click', () => {
    audio.unlock();
    const p = patternFor(null, 'reward');
    const ok = vibrate(p && p.value);
    if (!ok) toast('이 기기는 진동을 지원하지 않아요', 1800);
    else toast('보상 패턴을 울렸어요', 1200);
    haptic('soft');
  });

  /* v1.3.8 — 사진으로 내 말랑이 */
  const inp = document.getElementById('photo-input');
  const pick = document.getElementById('photo-pick');
  if (pick && inp) pick.addEventListener('click', () => { audio.unlock(); inp.click(); });
  if (inp) inp.addEventListener('change', async () => {
    const f = inp.files && inp.files[0];
    inp.value = '';
    if (!f) return;
    await usePhotoFile(f);
  });
  const rev = document.getElementById('photo-revert');
  if (rev) rev.addEventListener('click', () => revertPhotoTexture());
  const psave = document.getElementById('photo-save');
  if (psave) psave.addEventListener('click', () => {
    const next = !store.getPhotoSave();
    if (next && !photoTexture.active()) {
      toast('먼저 사진을 골라주세요', 1600);
      return;
    }
    store.setPhotoSave(next);
    if (next) {
      const s = photoTexture.save();
      if (!s.ok) {
        store.setPhotoSave(false);
        toast('저장 공간이 부족해 기기에 저장하지 않았어요', 2400);
      } else {
        toast('이 기기에 사진을 저장했어요', 1600);
      }
    } else {
      photoTexture.removeSaved();
      toast('기기 저장을 끄고 이번 세션에서만 써요', 1800);
    }
    haptic('soft');
    refreshSettings();
  });
}

/* ── 모달 ─────────────────────────────────────────────── */
let modalOkAction = null;
function openModal({ title, desc, ok, action }) {
  $('#modal-title').textContent = title;
  $('#modal-desc').textContent = desc;
  $('#modal-ok').textContent = ok;
  modalOkAction = action;
  modalBack.hidden = false;
  $('#modal-cancel').focus();
}
function closeModal() {
  modalBack.hidden = true;
  modalOkAction = null;
}

/* ── 전역 클릭 위임 ───────────────────────────────────── */
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-open],[data-locked],[data-goto],[data-action],[data-theme],[data-switch],[data-toggle],[data-quick],[data-tab],[data-toytab],[data-layout],[data-design-open],[data-design-close],[data-game],[data-game-close],[data-game-restart],[data-game-reset],[data-dopa],[data-extra],[data-dopa-open],[data-rq-open],[data-custom-open],[data-cs-toy],[data-cs-color],[data-cs-sound],[data-cs-photo-clear],[data-cs-preset],[data-cs-del],[data-rq-del],.icon-btn,.btn,.tab,.quick,.toy-card,.dex,.fav-card,.rec-card,.mini-card,.fav-pill,.game-card,.dopa-card,.dopa-item,.ds-close,.panel-mini,.focus-exit');
  if (!el) return;
  const id = el.id;

  if ('customOpen' in el.dataset) { openCustomSheet(); return; }
  if ('rqDel' in el.dataset) { deleteRequest(el.dataset.rqDel); return; }
  if (el.dataset.csToy) { setCustomPart('toy', el.dataset.csToy); return; }
  if (el.dataset.csColor) { setCustomPart('color', el.dataset.csColor); return; }
  if (el.dataset.csSound) { setCustomPart('sound', el.dataset.csSound); return; }
  if ('csPhotoClear' in el.dataset) { clearCustomPhoto(); return; }
  if (el.dataset.csPreset) { applyCustomPreset(el.dataset.csPreset); return; }
  if (el.dataset.csDel) { deleteCustomPreset(el.dataset.csDel); return; }
  if (el.dataset.quick) { toggleSetting(el.dataset.quick); return; }
  if ('dopaOpen' in el.dataset) { openDopamine(); return; }
  if ('rqOpen' in el.dataset) { openRequestSheet(); return; }
  if (el.dataset.dopa) { openDopaTile(el.dataset.dopa); return; }
  if (el.dataset.extra) { openDopaTile(el.dataset.extra); return; }
  if ('gameReset' in el.dataset) { resetGame(); return; }
  if ('game' in el.dataset) { openGame(el.dataset.game || 'jump'); return; }
  if ('gameClose' in el.dataset) { closeGame(); return; }
  if ('gameRestart' in el.dataset) { startGame(gameKind); return; }
  if ('designOpen' in el.dataset) { openDesignSheet(); return; }
  if ('designClose' in el.dataset) { closeDesignSheet(); return; }
  if (id === 'design-back') { closeDesignSheet(); return; }
  if (el.dataset.open) { audio.unlock(); openToy(el.dataset.open); return; }
  if (el.dataset.toytab) {
    audio.unlock();
    if (el.dataset.toytab !== playId && openToy(el.dataset.toytab)) {
      audio.uiTap();
      haptic('soft');
    }
    return;
  }
  if (el.dataset.locked) {
    const meta = toyById(el.dataset.locked);
    toast(`${meta ? meta.name : '이 토이'}은 2차 업데이트에서 만나요 ✨`);
    audio.uiTap();
    return;
  }
  if (el.dataset.goto) { go(el.dataset.goto, { from: current === 'favorites' ? null : current }); return; }
  /* v1.8.2 — 디자인을 고르면 시트를 바로 닫아, 바뀐 모습을 X 누르지 않고 그 자리에서 본다.
     키캡의 축(data-switch)·배열(data-layout)은 연속 조작이라 시트를 열어 둔다(아래 분기). */
  if (el.dataset.theme) { setTheme(el.dataset.theme); if (sheetOpen) closeDesignSheet(); return; }
  if (el.dataset.switch) { setSwitch(el.dataset.switch); return; }
  if (el.dataset.layout) { setLayout(el.dataset.layout); return; }
  if (el.dataset.toggle) { toggleSetting(el.dataset.toggle); return; }
  if (el.dataset.tab) { go(el.dataset.tab); return; }

  switch (id) {
    case 'home-settings': go('settings'); break;
    case 'game-back': gameBack(); break;
    case 'play-back': closePlay(); break;
    case 'toy-request': openRequestSheet(); break;
    case 'request-close': closeRequestSheet(); break;
    case 'request-back': closeRequestSheet(); break;
    case 'rq-save': saveRequest(); break;
    case 'focus-enter': focusToggle(); break;
    case 'focus-exit': setFocus(false); break;
    case 'custom-close': closeCustomSheet(); break;
    case 'custom-back': closeCustomSheet(); break;
    case 'cs-apply': applyCustomDraft(); break;
    case 'game-reset': resetGame(); break;
    case 'play-reset':
      if (playToy) {
        playToy.reset();
        audio.uiPop();
        haptic('soft');
        toast('새로 준비했어요', 1200);
      }
      break;
    case 'play-fav': {
      if (!playId) break;
      const on = store.toggleFav(playId);
      updateFavButton();
      audio.uiPop();
      haptic('soft');
      toast(on ? '즐겨찾기에 담았어요 ♥' : '즐겨찾기에서 뺐어요', 1300);
      break;
    }
    case 'select-fav': go('favorites', { from: 'select' }); break;
    case 'collection-fav': go('favorites', { from: 'collection' }); break;
    case 'favorites-back': go(navReturn || 'select'); break;
    case 'modal-cancel': closeModal(); break;
    case 'modal-ok': {
      const act = modalOkAction;
      closeModal();
      if (act) act();
      break;
    }
    default: break;
  }
});

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  if (el.dataset.action === 'reset') {
    audio.unlock();
    openModal({
      title: '정말 초기화할까요?',
      desc: '누적 터치 수, 즐겨찾기, 설정, 저장한 사진이 모두 지워져요. 되돌릴 수 없어요.',
      ok: '초기화',
      action: () => {
        store.reset();
        custom.clearAll();
        photoTexture.revert();
        applyPhotoTexture();
        syncAudio();
        current = 'settings';
        renderScreen('settings');
        toast('모든 기록을 초기화했어요', 1800);
        haptic('soft');
      },
    });
  }
});

/* 키보드 접근성 */
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (rqOpen) closeRequestSheet();
    else if (csOpen) closeCustomSheet();
    else if (gameOpen) closeGame();
    else if (sheetOpen) closeDesignSheet();
    else if (!modalBack.hidden) closeModal();
    else if (focusMode) setFocus(false);
    else if (playOpen) closePlay();
    return;
  }
  /* v1.4.0 — 데스크톱 키보드 조작: 플레이 중 ←/→ 토이 전환, 탭바 ←/→ 포커스 이동 */
  if (playOpen && !sheetOpen && !csOpen && !gameOpen && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
    e.preventDefault();
    stepToy(e.key === 'ArrowLeft' ? -1 : 1);
    return;
  }
  if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && document.activeElement &&
      document.activeElement.closest && document.activeElement.closest('#tabbar')) {
    const tabs = [...tabbar.querySelectorAll('.tab')];
    const i = tabs.indexOf(document.activeElement);
    if (i >= 0) {
      e.preventDefault();
      tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length].focus();
    }
    return;
  }
  if ((e.key === 'Enter' || e.key === ' ') && document.activeElement) {
    const a = document.activeElement;
    if (a.matches('.toy-card,.dex,.fav-card,.rec-card,.mini-card,.quick,.game-card')) {
      e.preventDefault();
      a.click();
    }
  }
});

window.addEventListener('popstate', () => {
  if (gameOpen) closeGame({ fromHistory: true });
  else if (playOpen) closePlay({ fromHistory: true });
});

window.addEventListener('resize', () => {
  if (playOpen) resizePlayCanvas();
  else if (current === 'home') mountHero();
});

/* ── 설치 프롬프트 ────────────────────────────────────── */
let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  if (current === 'settings') paintInstall();
});
const paintInstall = () => {
  const slot = document.getElementById('install-slot');
  if (!slot || !deferredPrompt) return;
  slot.innerHTML = `
    <div class="install-card">
      <span class="set-ico" aria-hidden="true">
        <svg viewBox="0 0 24 24"><path d="M12 4v10M8 10l4 4 4-4"/><path d="M5 17.5V20h14v-2.5"/></svg>
      </span>
      <span class="set-text">
        <span class="set-title">홈 화면에 추가</span>
        <span class="set-desc">앱처럼 전체 화면으로 열리고 오프라인에서도 동작해요</span>
      </span>
      <button class="btn primary" id="install-btn" style="height:38px;font-size:12px;padding:0 12px;border-radius:12px">설치</button>
    </div>`;
  const b = document.getElementById('install-btn');
  if (b) b.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    try { await deferredPrompt.userChoice; } catch (e) { /* noop */ }
    deferredPrompt = null;
    paintInstall();
  });
};
window.addEventListener('appinstalled', () => { deferredPrompt = null; paintInstall(); toast('홈 화면에 추가했어요'); });

/* ── 시작 ─────────────────────────────────────────────── */
function boot() {
  window.__ASMR_T0 = performance.now();
  // URL ?art=A|B|C 로 시안을 고정할 수 있다 (기본 B — 2026-12 사용자가 고른 "쫀득 3D")
  // ?toy=<id>&play=1 — 1탭 진입(매니페스트 shortcut) : 해당 토이 플레이 화면을 바로 연다
  let deepToy = null;
  try {
    const q = new URLSearchParams(location.search);
    if (q.get('art')) ART.set(q.get('art'));
    if (q.get('play') === '1') {
      const meta = toyById(q.get('toy'));
      if (meta && meta.ready) deepToy = meta.id;      // 잘못된 값은 그냥 무시하고 홈으로
    }
  } catch (e) { /* noop */ }
  syncAudio();
  go('home', { force: true });
  paintTabs();
  paintQuickToggles();
  updateOnlineStatus();
  paintGameBest(store.getBestJump());
  // v1.3.8 — 기기에 저장해 둔 얼굴 사진이 있으면 말랑이에 다시 얹는다
  if (store.getPhotoSave()) {
    photoTexture.loadSaved().then((r) => {
      if (r && r.ok) { applyPhotoTexture(); refreshSettings(); }
    }).catch(() => { /* 저장된 사진 없음 */ });
  }
  if (deepToy) requestAnimationFrame(() => { if (!playOpen) openToy(deepToy); });

  // 오디오 잠금 해제 (첫 제스처) — 브라우저가 막고 있으면 한 번만 부드럽게 안내
  let unlockHinted = false;
  const unlockOnce = () => {
    audio.unlock();
    syncAudio();
    window.removeEventListener('pointerdown', unlockOnce);
    window.removeEventListener('keydown', unlockOnce);
    setTimeout(() => {
      const silent = audio.ctx && audio.ctx.state !== 'running';
      if (silent && store.state.settings.sound && !unlockHinted) {
        unlockHinted = true;
        toast('소리는 화면을 한 번 더 누르면 켜져요', 2000);
      }
    }, 220);
  };
  window.addEventListener('pointerdown', unlockOnce, { passive: true });
  window.addEventListener('keydown', unlockOnce);

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {
        window.__ASMR_ERRORS.push('sw-register-failed');
      });
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopLoop();
    else manageLoop();
  });
  window.__ASMR = {
    ready: true,
    version: '1.8.5',
    // 아트 시안 런타임 전환 — ?art=A|B|C 또는 __ASMR.artVariant('B')
    artVariant: (v) => {
      const now = v === undefined || v === null ? ART.get() : ART.set(v);
      manageLoop();
      const c = document.getElementById('hero-canvas');
      if (!playOpen && current === 'home' && c) mountHero();
      return now;
    },
    artPerf: () => {
      const toy = playOpen ? playToy : heroToy;
      return toy && toy.artPerf ? toy.artPerf() : null;
    },
    /* v1.6.1 — 원화(sprite) / 절차적(proc) 아트 경로 전환 */
    artPath: (v) => {
      const now = artPath(v);
      clearThumbCache();
      for (const t of [playToy, heroToy]) {
        if (t && t.refreshArt) t.refreshArt();
      }
      if (sheetOpen) paintSheet();
      manageLoop();
      return now;
    },
    artMode: () => artPath(),
    /* v1.6.1 검증용 — 왁뿌볼을 지금 부숴 본다 */
    waxShatter: () => {
      const t = playToy && playToy.type === 'wax' ? playToy : null;
      if (!t || !t.shatterNow) return false;
      t.shatterNow();
      manageLoop();
      return true;
    },
    artStats: () => spriteStats(),
    preloadArt: () => preloadSprites().then((n) => ({ loaded: n, ...spriteStats() })),
    screen: () => current,
    toy: () => (playOpen ? playToy && playToy.type : null),
    toyDebug: () => (playToy ? playToy.debug() : null),
    fps: () => Math.round(fps * 10) / 10,
    perf: () => ({
      fps: Math.round(fps * 10) / 10,
      drawMs: Math.round(drawMs * 100) / 100,
      variant: ART.get(),
      canvas: [Math.round(canvasW), Math.round(canvasH)],
    }),
    stageInfo: () => stageInfo(),
    audioState: () => (audio.ctx ? audio.ctx.state : 'none'),
    /* v1.8.3 — 연타 최적화 검증용 */
    voices: () => audio.voiceStats(),
    hapticStats: () => (playToy && playToy.haptic ? { throttled: playToy.haptic.throttled || 0 } : null),
    probeVoices: (n = 8) => { for (let i = 0; i < n; i++) audio.waxCrack(1); return audio.voiceStats(); },
    probeHaptic: (n = 8) => {
      const h = playToy && playToy.haptic;
      if (!h) return null;
      for (let i = 0; i < n; i++) h('crack');
      return { throttled: h.throttled || 0 };
    },
    vibTable: () => ({ ...VIB }),
    vibNormalize: (v) => normalizePattern(v),
    vibLimits: () => ({ pulse: PULSE_MAX, pattern: PATTERN_MAX }),
    audioGain: () => (audio.master ? Math.round(audio.master.gain.value * 100) / 100 : null),
    audioUnlocked: () => audio.unlocked,
    openToy: (id) => openToy(id),
    closePlay: () => closePlay(),
    go: (n) => go(n),
    /* 1단계 검증용 */
    combo: () => combo.state(),
    comboReset: () => combo.reset(),
    onoWords: () => JSON.parse(JSON.stringify(ACTION_WORDS)),
    onoWord: (id, action, switchType) => wordFor(id, action, { switch: switchType }),
    comboActions: () => [...COMBO_ACTIONS],
    lastAction: () => (lastAction ? { ...lastAction } : null),
    fx: () => ({
      live: FX.live.length,
      pooled: FX.pool.length,
      nodes: document.querySelectorAll('.pop-word').length,
      words: [...document.querySelectorAll('.pop-word.go')].map((e) => e.textContent),
    }),
    toyTabs: () => [...document.querySelectorAll('#toy-tabs .toy-tab')]
      .map((b) => b.dataset.toytab).filter(Boolean),
    currentTab: () => {
      const on = document.querySelector('#toy-tabs .toy-tab.is-on');
      return on ? on.dataset.toytab : null;
    },
    stepToy: (dir) => stepToy(dir),
    swipe: () => swipeDbg,
    /* v1.3.6 검증용 — 디자인 바텀시트 */
    sheet: () => {
      const grid = document.getElementById('design-grid');
      const items = grid ? [...grid.querySelectorAll('.ds-item')] : [];
      return {
        open: sheetOpen,
        title: (document.getElementById('ds-title') || {}).textContent || '',
        count: items.length,
        cols: grid ? getComputedStyle(grid).gridTemplateColumns.split(' ').length : 0,
        selected: items.filter((b) => b.classList.contains('is-on')).map((b) => b.dataset.theme),
        newMarks: items.filter((b) => b.classList.contains('is-new')).map((b) => b.dataset.theme),
        dimmed: !!(document.getElementById('design-back') &&
          document.getElementById('design-back').classList.contains('is-on')),
        rowLabel: (document.querySelector('.design-row .dc-meta b') || {}).textContent || '',
        caret: !!document.querySelector('.design-row .dc-caret'),
      };
    },
    designList: (id) => themeList(id).map((t) => ({ id: t.id, name: t.name, swatch: t.swatch })),
    /* v1.5.0 2단계 검증용 — 디자인·배경 */
    allDesigns: () => Object.fromEntries(TOYS.map((t) => [t.id, themeList(t.id).map((d) => ({
      id: d.id, name: d.name, swatch: d.swatch, bg: d.bg || null,
      deco: d.deco || (d.fill && d.fill.deco) || d.pat || null,
      surface: d.surface || null,   // v1.7.2 — 몸통 텍스처에 굽는 표면 무늬(squishySurface*)
      icons: d.icons ? d.icons.slice() : null,
    }))])),
    designCount: () => TOYS.reduce((n, t) => n + themeList(t.id).length, 0),
    backdrop: () => ({ id: backdropId, ...backdropInfo(backdropId), stage: stageInfo() }),
    backdrops: () => BACKDROP_IDS.map((id) => ({ id, ...backdropInfo(id) })),
    stageReset: () => { resetStage(); return stageInfo(); },
    stagePixel: (fx, fy) => sampleStage(fx, fy),
    selectDesign: (toyId, id) => {
      if (playOpen && playId !== toyId) openToy(toyId);
      setTheme(id);
      return themeList(toyId).find((t) => t.id === id) ? id : null;
    },
    /* v1.3.7 검증용 — 키캡 배열 */
    keycapLayout: () => (playToy && playToy.keyLayout) || store.getKeycapLayout(),
    keycapLayouts: () => KEYCAP_LAYOUTS.map((l) => ({ ...l })),
    setKeycapLayout: (id) => { setLayout(id); return playToy ? playToy.keyLayout : null; },
    layoutButtons: () => [...document.querySelectorAll('.layout-btn')].map((b) => ({ id: b.dataset.layout, on: b.classList.contains('is-on') })),
    design: () => {
      const { list, index, theme } = currentDesign();
      return {
        id: theme ? theme.id : null,
        name: theme ? theme.name : null,
        index,
        count: list.length,
        ids: list.map((t) => t.id),
      };
    },
    /* v1.3.8 검증용 — 사운드 테마 */
    soundThemes: () => SOUND_THEMES.map((t) => ({ id: t.id, name: t.name, sub: t.sub })),
    soundTheme: () => audio.soundTheme(),
    setSoundTheme: (id) => { const r = applySoundTheme(id, { save: true }); refreshSettings(); return r; },
    previewSoundTheme: (id) => audio.previewTheme(id),
    soundThemeButtons: () => [...document.querySelectorAll('#settings-body .snd-item')].map((b) => ({
      id: b.dataset.snd,
      on: b.classList.contains('is-on'),
      picked: (b.querySelector('.snd-pick') || {}).getAttribute
        ? b.querySelector('.snd-pick').getAttribute('aria-pressed') : null,
      hasPreview: !!b.querySelector('.snd-preview'),
    })),
    /* v1.3.8 검증용 — 진동 패턴 */
    vibGuide: () => VIB_GUIDE.map((g) => ({ ...g })),
    vibFor: (type, kind) => patternFor(type, kind),
    vibNote: () => {
      const el = document.getElementById('vib-note');
      return el ? el.textContent.trim() : '';
    },
    /* v1.3.8 검증용 — 사진 텍스처 */
    photo: () => photoTexture.snapshot(),
    photoPick: () => {
      const i = document.getElementById('photo-input');
      return i ? { accept: i.getAttribute('accept'), type: i.type } : null;
    },
    setPhotoFile: async (b64, name = 'test.png') => { /* 테스트용 직접 주입 */
      const bin = atob(String(b64 || '').split(',').pop());
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      const file = new File([arr], name, { type: 'image/png' });
      return usePhotoFile(file);
    },
    clearPhoto: () => { revertPhotoTexture(); return photoTexture.snapshot(); },
    photoSaveOption: () => ({ on: store.getPhotoSave(), saved: photoTexture.saved }),
    setPhotoSaveOption: (on) => { store.setPhotoSave(!!on); return store.getPhotoSave(); },
    squishyTexture: () => (playToy && playToy.textureInfo ? playToy.textureInfo() : null),
    /* v1.3.8 검증용 — 미니게임 「말랑이 점프」 */
    openGame: (kind, opts) => openGame(kind || 'jump', opts || {}),
    openDopamine: () => openDopamine(),
    gameBack: () => { gameBack(); return { open: gameOpen, hub: hubOpen }; },
    hub: () => {
      const grid = document.getElementById('dopa-list');
      const tiles = [...document.querySelectorAll('#dopa-list .dopa-tile')];
      const cs = grid ? getComputedStyle(grid) : null;
      return {
        open: hubOpen,
        count: tiles.length,
        cols: cs ? cs.gridTemplateColumns.split(' ').filter(Boolean).length : 0,
        display: cs ? cs.display : '',
        cards: tiles.map((b) => ({
          id: b.dataset.dopa,
          name: (b.querySelector('.dt-name') || {}).textContent || '',
          desc: (b.querySelector('.dt-best') || {}).textContent || '',
          best: (b.querySelector('[data-hub-best]') || {}).textContent || '',
          art: !!(b.querySelector('img') && b.querySelector('img').complete && b.querySelector('img').naturalWidth),
          visible: !b.closest('[hidden]'),
          w: Math.round(b.getBoundingClientRect().width),
        })),
        ids: tiles.map((b) => b.dataset.dopa),
        request: !!document.querySelector('#dopa-list .dopa-req'),
        extraIds: [...document.querySelectorAll('#extra-list .dopa-tile')].map((b) => b.dataset.extra),
        extraCount: document.querySelectorAll('#extra-list .dopa-tile').length,
        extraArt: [...document.querySelectorAll('#extra-list .dopa-tile img')].filter((i) => i.complete && i.naturalWidth).length,
        extraVisible: [...document.querySelectorAll('#extra-list .dopa-tile')].every((b) => b.getBoundingClientRect().height > 0),
      };
    },
    /* v1.8.0 — 새 장난감 8종 진단 */
    extra: () => (gameToy && EXTRA_CLASSES[gameToy.type] ? gameToy.debug() : null),
    extraTiles: () => EXTRA_TOYS.map((t) => ({ ...t, art: t.art ? t.art.slice() : null })),
    openTile: (id) => openDopaTile(id),
    dopaTiles: () => DOPA_TILES.map((t) => ({ ...t, art: t.art ? t.art.slice() : null })),
    loopDebug: () => (gameToy && gameToy.type && LOOP_KINDS[gameToy.type] ? gameToy.debug() : null),
    asmr: () => (gameToy && ASMR_KINDS[gameToy.type] ? gameToy.debug() : null),
    up: () => (gameToy && gameToy.type === 'up' ? gameToy.debug() : null),
    upFail: () => (gameToy && gameToy.type === 'up' && gameToy.forceFall ? gameToy.forceFall() : null),
    fly: () => (gameToy && gameToy.type === 'fly' ? gameToy.debug() : null),
    epopit: () => (gameToy && gameToy.type === 'epopit' ? gameToy.debug() : null),
    jellycut: () => (gameToy && gameToy.type === 'jellycut' ? gameToy.debug() : null),
    gameToy: () => (gameToy ? { type: gameToy.type, debug: gameToy.debug ? gameToy.debug() : null } : null),
    bestGame: (kind) => store.getBestGame(kind),
    plays: () => JSON.parse(JSON.stringify(store.state.plays || {})),
    gameKind: () => gameKind,
    gameFromHub: () => gameFromHub,
    setGame: (kind) => { openGame(kind, { fromHub: !!(document.getElementById('dopa-hub') && !document.getElementById('dopa-hub').hidden) }); return gameKind; },
    resetGame: () => resetGame(),
    fidget: () => (gameToy && gameToy.type === 'fidget' ? gameToy.debug() : null),
    icecream: () => (gameToy && gameToy.type === 'icecream' ? gameToy.debug() : null),
    choco: () => (gameToy && gameToy.type === 'choco' ? gameToy.debug() : null),
    chocoForceClear: () => (gameToy && gameToy.type === 'choco' ? gameToy.forceBreakAll() : null),
    bestChoco: () => store.getBestChoco(),
    chocoTrays: () => store.getChocoTrays(),
    fidgetItems: () => FIDGET_ITEMS.map((i) => ({ ...i })),
    icePalettes: () => ICE_PALETTES.map((p) => ({ id: p.id, name: p.name, colors: p.colors.slice() })),
    bestFidget: () => store.getBestFidget(),
    bestIceRolls: () => store.getBestIceRolls(),
    iceTrays: () => store.getIceTrays(),
    /* v1.6.0 4단계 — 몰입 모드 검증용 */
    focus: () => {
      const vis = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return {
          display: cs.display, visibility: cs.visibility,
          visible: cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0,
          w: Math.round(r.width), h: Math.round(r.height),
          top: Math.round(r.top), bottom: Math.round(r.bottom),
        };
      };
      return {
        on: focusMode, holdMs: FOCUS_HOLD_MS, moveTol: FOCUS_MOVE_TOL, rule: 'blank',
        top: vis('.play-top'), tabs: vis('.toy-tabs-wrap'), bottom: vis('.play-bottom'),
        tools: vis('.panel-foot'), stage: vis('#stage'), exit: vis('#focus-exit'),
        exitHidden: !!(document.getElementById('focus-exit') || {}).hidden,
        canvas: [Math.round(canvasW), Math.round(canvasH)],
        docW: document.documentElement.scrollWidth, vw: window.innerWidth,
      };
    },
    setFocus: (on) => setFocus(!!on),
    /* v1.6.0 4단계 — ＋ 장난감 요청 검증용 */
    request: () => {
      const inp = document.getElementById('rq-input');
      const save = document.getElementById('rq-save');
      return {
        open: rqOpen,
        items: store.getRequests(),
        count: store.getRequests().length,
        max: MAX_REQUESTS,
        limit: REQUEST_MAX,
        value: inp ? inp.value : '',
        saveDisabled: !!(save && save.disabled),
        sub: (document.getElementById('rq-sub') || {}).textContent || '',
        stored: (() => {
          try { return (JSON.parse(localStorage.getItem('monggeulkkuk.state.v1') || '{}').requests || []).length; } catch (e) { return -1; }
        })(),
        rows: document.querySelectorAll('#rq-list .rq-item').length,
      };
    },
    openRequest: () => openRequestSheet(),
    closeRequest: () => { closeRequestSheet(); return rqOpen; },
    setRequestText: (t) => {
      const inp = document.getElementById('rq-input');
      if (!inp) return '';
      inp.value = String(t || '');
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      return inp.value;
    },
    saveRequest: () => { const it = saveRequest(); return it ? { ...it } : null; },
    deleteRequest: (id) => deleteRequest(id),
    /* v1.6.0 4단계 — 키캡 시트 3섹션 검증용 */
    sheetSections: () => {
      const sec = (id) => {
        const el = document.getElementById(id);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return {
          hidden: !!el.hidden,
          title: ((el.querySelector('.ds-sec-title span') || {}).textContent || '').trim(),
          note: ((el.querySelector('.ds-sec-title em') || {}).textContent || '').trim(),
          h: Math.round(r.height),
        };
      };
      const btns = (sel) => [...document.querySelectorAll(sel)].map((b) => {
        const r = b.getBoundingClientRect();
        return {
          id: b.dataset.switch || b.dataset.layout, on: b.classList.contains('is-on'),
          w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10,
        };
      });
      return {
        design: sec('ds-sec-design'), switch: sec('ds-sec-switch'), layout: sec('ds-sec-layout'),
        switches: btns('#ds-switch-row .switch-btn'), layouts: btns('#ds-layout-row .layout-btn'),
        order: [...document.querySelectorAll('#ds-sections .ds-sec')].map((s) => s.id),
      };
    },
    switches: () => SWITCHES.map((s) => ({ ...s })),
    switchProfiles: () => JSON.parse(JSON.stringify(SWITCH_PROFILES)),
    keySounds: (types) => audio.renderKeySounds(types),
    quickToggles: () => {
      const r = (id) => {
        const el = document.getElementById(id);
        if (!el) return null;
        const b = el.getBoundingClientRect();
        return {
          id, on: el.getAttribute('aria-pressed') === 'true', label: el.getAttribute('aria-label'),
          w: Math.round(b.width * 10) / 10, h: Math.round(b.height * 10) / 10,
          left: Math.round(b.left), top: Math.round(b.top), right: Math.round(b.right), bottom: Math.round(b.bottom),
          off: el.classList.contains('is-off'),
        };
      };
      const ix = (a, b) => a && b && !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
      const snd = r('qt-sound'); const vib = r('qt-vibe');
      const back = r('play-back'); const fav = r('play-fav'); const rst = r('play-reset');
      return {
        sound: snd, vibe: vib, back, fav, reset: rst,
        overlaps: [[snd, back], [snd, fav], [snd, rst], [vib, back], [vib, fav], [vib, rst], [snd, vib]]
          .filter(([a, b]) => ix(a, b)).length,
        inView: !!snd && !!vib && snd.top >= 0 && snd.left >= 0 && vib.right <= window.innerWidth + 0.5,
      };
    },
    closeGame: () => { closeGame(); return gameOpen; },
    gameRestart: () => { startRound(); return gameToy ? gameToy.debug() : null; },
    game: () => (gameToy ? gameToy.debug() : null),
    gameOpen: () => gameOpen,
    gameBest: () => store.getBestJump(),
    gameForceEnd: (reason = 'time') => (gameToy ? gameToy.forceEnd(reason) : null),
    gameForceCollide: () => (gameToy ? gameToy.forceCollide() : null),
    gameForceClear: () => (gameToy ? gameToy.forceClear() : null),
    gameHud: () => ({
      score: (document.getElementById('game-score') || {}).textContent || '',
      unit: (document.getElementById('game-unit') || {}).textContent || '',
      combo: (document.getElementById('game-combo') || {}).textContent || '',
      meta: (document.getElementById('game-meta') || {}).textContent || '',
      heartsHidden: !!(document.getElementById('game-hearts') || {}).hidden,
      resultOn: !!(document.getElementById('game-result') || {}).classList
        && document.getElementById('game-result').classList.contains('is-on'),
      resultScore: (document.getElementById('gr-score') || {}).textContent || '',
      resultBest: (document.getElementById('gr-best') || {}).textContent || '',
      newMark: !(document.getElementById('gr-new') || {}).hidden,
      name: (document.getElementById('game-name') || {}).textContent || '',
      tag: (document.getElementById('game-tag') || {}).textContent || '',
    }),
    jumpPlays: () => Number(store.state.jumpPlays) || 0,
    /* v1.5.0 1단계 — 나만의 커스텀 만들기 검증용 */
    custom: {
      open: (opts) => openCustomSheet(opts || {}),
      close: () => { closeCustomSheet(); return csOpen; },
      apply: () => applyCustomDraft(),
      setToy: (id) => { setCustomPart('toy', id); return custom.draft.toy; },
      setColor: (id) => { setCustomPart('color', id); return custom.draft.color; },
      setSound: (id) => { setCustomPart('sound', id); return custom.draft.sound; },
      setPhoto: async (b64, name = 'custom-fixture.png') => {
        const bin = atob(String(b64 || '').split(',').pop());
        const arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        const file = new File([arr], name, { type: 'image/png' });
        const res = await useCustomPhotoFile(file);
        return { ok: !!res.ok, bytes: (custom.draft.photo || '').length };
      },
      clearPhoto: () => { clearCustomPhoto(); return !!custom.draft.photo; },
      preview: (id) => { audio.unlock(); audio.previewCustom(id || custom.draft.sound); return id || custom.draft.sound; },
      previewCount: () => Number(audio.previewCustomCount) || 0,
      audioCount: () => Number(audio.customCount) || 0,
      audioLast: () => (audio.customLast ? { ...audio.customLast } : null),
      applyPreset: (id) => applyCustomPreset(id),
      removePreset: (id) => deleteCustomPreset(id),
      clearPresets: () => { custom.clearAll(); paintCustomSheet(); return custom.presets.length; },
      play: (preset) => openCustomToy({ ...preset }),
      editing: () => (customPlay
        ? { toy: customPlay.toy, color: customPlay.color, sound: customPlay.sound, photo: !!customPlay.photo }
        : null),
      texture: () => (playToy && playToy.textureInfo ? playToy.textureInfo() : null),
      look: () => {
        if (!playToy || !playToy.themeInfo) return null;
        const t = playToy.themeInfo;
        return { id: t.id, name: t.name, swatch: t.swatch, keys: Object.keys(t) };
      },
      soundStats: () => {
        if (!playToy) return null;
        const s = statsOf(playToy.audio);
        return s ? { sound: s.sound, calls: s.calls, byAction: { ...s.byAction } } : null;
      },
      audioPeaks: (kinds) => audio.renderCustom(kinds),
      state: () => {
        const pick = (sel, attr) => {
          const n = document.querySelector(`#custom-body ${sel}.is-on`);
          return n ? n.dataset[attr] : null;
        };
        return {
          open: csOpen,
          draft: { toy: custom.draft.toy, color: custom.draft.color, sound: custom.draft.sound, hasPhoto: !!custom.draft.photo },
          photoBytes: (custom.draft.photo || '').length,
          presets: custom.presets.map((p) => ({
            id: p.id, toy: p.toy, color: p.color, sound: p.sound, photo: !!p.photo,
            label: presetLabel(p), sub: presetSub(p),
          })),
          max: MAX_PRESETS,
          saved: custom.lastSaved,
          playing: customPlay
            ? { toy: customPlay.toy, color: customPlay.color, sound: customPlay.sound, photo: !!customPlay.photo }
            : null,
          counts: {
            toys: document.querySelectorAll('#custom-body .cs-toy').length,
            colors: document.querySelectorAll('#custom-body .cs-color').length,
            sounds: document.querySelectorAll('#custom-body .cs-snd').length,
            saved: document.querySelectorAll('#custom-body .cs-saved-item').length,
          },
          selected: {
            toy: pick('.cs-toy', 'csToy'),
            color: pick('.cs-color', 'csColor'),
            sound: pick('.cs-snd', 'csSound'),
          },
          applyLabel: (document.getElementById('cs-apply') || {}).textContent || '',
          sub: (document.getElementById('cs-sub') || {}).textContent || '',
        };
      },
      layout: () => {
        const sheet = document.getElementById('custom-sheet');
        const body = document.getElementById('custom-body');
        const r = sheet ? sheet.getBoundingClientRect() : null;
        return {
          vw: window.innerWidth, vh: window.innerHeight,
          docW: document.documentElement.scrollWidth,
          overflowX: document.documentElement.scrollWidth - window.innerWidth,
          sheet: r ? { top: Math.round(r.top), bottom: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) } : null,
          body: body ? { sh: body.scrollHeight, ch: body.clientHeight, sw: body.scrollWidth, cw: body.clientWidth } : null,
          visible: !!(sheet && sheet.classList.contains('is-open')),
          stored: (() => { try { return (localStorage.getItem('monggeulkkuk.custom.v1') || '').length; } catch (e) { return -1; } })(),
        };
      },
      presetsRaw: () => custom.presets.map((p) => ({ ...p, photo: p.photo ? 'data' : '' })),
      colors: () => CUSTOM_COLORS.map((c) => ({ id: c.id, name: c.name, kind: c.kind })),
      sounds: () => CUSTOM_SOUNDS.map((s) => ({ ...s })),
      toys: () => CUSTOM_TOYS.map((t) => ({ ...t })),
    },
    /* v1.4.0 — 디테일 패스 검증용 */
    online: () => navigator.onLine !== false,
    offlineBadge: () => {
      const b = document.getElementById('offline-badge');
      return b ? { hidden: b.hidden, on: b.classList.contains('is-on'), text: b.textContent.trim() } : null;
    },
    netState: () => (document.getElementById('net-state') || {}).textContent || '',
    lastToy: () => store.getLastToy(),
    heroCta: () => {
      const b = document.querySelector('.hero-cta .btn');
      return b ? { text: b.textContent.trim(), toy: b.dataset.open } : null;
    },
    scrollState: () => ({ screen: current, top: screensEl[current] ? screensEl[current].scrollTop : 0, mem: { ...scrollMem } }),
    setScroll: (v) => { if (screensEl[current]) screensEl[current].scrollTop = v; return screensEl[current].scrollTop; },
    audioToy: () => audio.toy,
    toyTrim: (t) => TOY_TRIM[t] || 1,
    audioPeaks: (types, runs) => audio.renderPeaks(types || undefined, runs ? { runs } : undefined),
    audioVolume: (v) => { audio.setVolume(v); return audio.volume; },
    audioBurst: (type, n) => audio.renderBurstPeak(type, n),
    audioLimiter: () => (audio.tone && audio.tone.lim ? Math.round(audio.tone.lim.threshold.value) : null),
    reducedMotion: () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    motion: (el) => {
      const n = typeof el === 'string' ? document.querySelector(el) : el;
      if (!n) return null;
      const cs = getComputedStyle(n);
      return {
        transition: cs.transitionDuration, animation: cs.animationDuration,
        iterations: cs.animationIterationCount, transform: cs.transform,
      };
    },
    touchTargets: () => {
      const out = [];
      const sel = 'button,[role="switch"],input[type="range"]';
      for (const el of document.querySelectorAll(sel)) {
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden' || el.closest('[hidden]')) continue;
        if (el.closest('.play') && !playOpen) continue;
        if (el.closest('.game') && !gameOpen) continue;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        if (r.width < 44 || r.height < 44) {
          out.push({
            id: el.id || '', cls: String(el.className || '').slice(0, 40),
            w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10,
            label: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 20),
          });
        }
      }
      return out;
    },
    layout: () => {
      const pick = (id) => {
        const el = document.getElementById(id);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) };
      };
      return {
        vw: window.innerWidth, vh: window.innerHeight,
        docW: document.documentElement.scrollWidth,
        app: pick('app'), stage: pick('stage'), bottom: pick('play-bottom'),
        tabbar: pick('tabbar'), screen: current,
        screenW: screensEl[current] ? [screensEl[current].scrollWidth, screensEl[current].clientWidth] : null,
      };
    },
    bootTime: () => (window.__ASMR_T0 ? Math.round((performance.now() - window.__ASMR_T0) * 10) / 10 : null),
    loop: () => ({ raf: rafId, play: playOpen, game: gameOpen, toy: playToy ? playToy.type : null }),
    domCount: () => document.getElementsByTagName('*').length,
    fxNodes: () => document.querySelectorAll('.pop-word').length,
    toastText: () => {
      const ts = [...document.querySelectorAll('.toast')];
      return ts.length ? ts[ts.length - 1].textContent : '';
    },
    store,
    toys: TOYS,
    errors: () => window.__ASMR_ERRORS.slice(),
  };
  /* v1.6.1 — 원화 스프라이트를 먼저 받고 ready 를 올린다(첫 화면부터 원화가 보이게).
     2.6초 안에 다 안 오면 그때까지 받은 것만 쓰고 시작한다. */
  window.__ASMR.ready = false;
  let artReadyDone = false;
  const artReady = () => {
    if (artReadyDone) return;
    artReadyDone = true;
    window.__ASMR.ready = true;
    manageLoop();
  };
  preloadSprites().then(artReady, artReady);
  setTimeout(artReady, 2600);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
