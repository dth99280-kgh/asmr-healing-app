/* app.js — 화면 라우팅 · 플레이 루프 · 입력 · PWA 등록 */

import { store } from './store.js';
import { audio } from './audio.js';
import { ART } from './draw.js';
import { drawStage, stageInfo } from './stage.js';
import { TOYS, toyById, createToy } from './toys/index.js';
import { SWITCHES } from './toys/keycap.js';
import * as screens from './screens.js';

/* ── 오류 수집 (검증용) ───────────────────────────────── */
window.__ASMR_ERRORS = [];
window.addEventListener('error', (e) => {
  window.__ASMR_ERRORS.push(String(e.message || e.error || 'error'));
});
window.addEventListener('unhandledrejection', (e) => {
  window.__ASMR_ERRORS.push('unhandledrejection: ' + String(e.reason && e.reason.message || e.reason));
});

/* ── 진동 ─────────────────────────────────────────────── */
const VIB = {
  press: 12,
  drag: 6,
  release: 9,
  crack: 14,
  crackHard: [16, 24, 20],
  shatter: [26, 36, 18, 46, 30],
  keytap: 7,
  'keytap-blue': [8, 14, 10],     // 청축: 짧고 강한 두 번
  'keytap-red': 6,                // 적축: 한 번 부드럽게
  'keytap-brown': 12,             // 갈축: 중간 한 번
  'keytap-topre': [20, 20, 24],   // 무접점: 길고 무르게 두 번
  soft: 5,
  pop: 7,
  snap: [10, 22, 14],
  slice: 5,
  carve: 4,
  jelly: 9,
};

function haptic(kind) {
  if (!store.state.settings.vibrate) return;
  if (typeof navigator.vibrate !== 'function') return;
  const v = VIB[kind];
  if (!v) return;
  try { navigator.vibrate(v); } catch (e) { /* noop */ }
}

/* ── 입력 바인딩 (터치 우선 · 포인터 폴백) ───────────── */
const TOUCH_MODE = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);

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
        if (toy.pointerDown(t.identifier, p.x, p.y)) {
          active.add(t.identifier);
          if (onHit) onHit();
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
    if (toy.pointerDown(e.pointerId, p.x, p.y)) {
      active.add(e.pointerId);
      if (onHit) onHit();
    }
  });
  el.addEventListener('pointermove', (e) => {
    if (TOUCH_MODE && e.pointerType === 'touch') return;
    const toy = toyNow();
    if (!toy || !active.has(e.pointerId)) return;
    e.preventDefault();
    const p = pos(e);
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


/* ── 오디오 설정 반영 ─────────────────────────────────── */
function syncAudio() {
  audio.setVolume(store.state.settings.volume);
  audio.setEnabled(store.state.settings.sound);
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
  if (name !== 'favorites' && prev === 'favorites') navReturn = 'select';
  current = name;
  for (const [key, el] of Object.entries(screensEl)) el.classList.toggle('is-active', key === name);
  paintTabs();
  renderScreen(name);
  const el = screensEl[name];
  if (el) el.scrollTop = 0;
  if (name === 'home') mountHero();
  manageLoop();
}

/* ── 히어로 말랑이 ────────────────────────────────────── */
function mountHero() {
  const c = document.getElementById('hero-canvas');
  if (!c) return;
  if (!heroToy) heroToy = createToy('squishy', { audio, haptic, theme: 0 });
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = c.getBoundingClientRect();
  const w = Math.max(60, rect.width), h = Math.max(60, rect.height);
  c.width = Math.round(w * dpr);
  c.height = Math.round(h * dpr);
  const hctx = c.getContext('2d');
  hctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  heroToy.resize(w, h);

  bindToyInput(c, () => heroToy, { onHit: () => manageLoop() });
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

function mountPlay(meta) {
  playId = meta.id;
  playToy = createToy(meta.id, {
    audio,
    haptic,
    theme: store.state.theme[meta.id] || 0,
    switchType: store.state.keycapSwitch,
  });
  if (!playToy) return;

  $('#play-name').textContent = meta.name;
  $('#play-tag').textContent = meta.tag;
  playGlow.style.setProperty('--glow', meta.glow || 'rgba(255,190,212,.5)');
  document.querySelectorAll('.play-actions .icon-btn').forEach((b) => { b.style.color = ''; });
  updateFavButton();

  hintEl.textContent = meta.hint || '';
  hintEl.classList.remove('gone');
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => hintEl.classList.add('gone'), 5200);

  playEl.classList.add('is-open');
  playEl.setAttribute('aria-hidden', 'false');
  playOpen = true;
  playEl.querySelector('.play-top').classList.add('enter');

  buildControls();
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
  playOpen = false;
  playEl.classList.remove('is-open');
  playEl.setAttribute('aria-hidden', 'true');
  if (playToy) { playToy.cancelAll?.(); playToy = null; }
  playId = null;
  stopLoop();
  if (!fromHistory && history.state && history.state.play) {
    try { history.back(); } catch (e) { /* noop */ }
  }
  if (current === 'home') mountHero();
  manageLoop();
}

function updateFavButton() {
  const b = $('#play-fav');
  if (!b || !playId) return;
  const on = store.isFav(playId);
  b.classList.toggle('is-fav', on);
  b.setAttribute('aria-pressed', String(on));
  b.setAttribute('aria-label', on ? '즐겨찾기 해제' : '즐겨찾기 추가');
}

/* ── 플레이 캔버스 ────────────────────────────────────── */
function resizePlayCanvas() {
  if (!playToy) return;
  const rect = stageEl.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvasW = Math.max(1, rect.width);
  canvasH = Math.max(1, rect.height);
  canvas.width = Math.round(canvasW * dpr);
  canvas.height = Math.round(canvasH * dpr);
  ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
  playToy.resize(canvasW, canvasH);
}

const ro = new ResizeObserver(() => {
  if (playOpen) { resizePlayCanvas(); manageLoop(); }
});
ro.observe(stageEl);

/* ── 입력 ─────────────────────────────────────────────── */
bindToyInput(canvas, () => (playOpen ? playToy : null), {
  onHit: () => {
    if (playId) store.touch(playId);
    hintEl.classList.add('gone');
  },
});

/* ── 루프 ─────────────────────────────────────────────── */
function activeToy() {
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

  if (playOpen && playToy) {
    const d0 = performance.now();
    ctx2d.clearRect(0, 0, canvasW, canvasH);
    drawStage(ctx2d, canvasW, canvasH, { variant: ART.variant });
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
      drawStage(hctx, w, h, { variant: ART.variant });
      heroToy.update(dt);
      heroToy.draw(hctx);
      const dm = performance.now() - d0;
      drawMs = drawMs ? drawMs * 0.9 + dm * 0.1 : dm;
    }
  }
}

/* ── 플레이 하단 컨트롤 ───────────────────────────────── */
function buildControls() {
  if (!playToy) return;
  const meta = toyById(playId);
  const sound = store.state.settings.sound;
  const vibe = store.state.settings.vibrate;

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

  let body = '';
  if (playToy.type === 'keycap') {
    const cur = SWITCHES.find((s) => s.id === playToy.switchType) || SWITCHES[0];
    body = `
      <div class="panel-label"><span>스위치</span><em>${cur.name} · ${cur.desc}</em></div>
      <div class="switch-row">
        ${SWITCHES.map((s) => `<button class="switch-btn ${s.id === playToy.switchType ? 'is-on' : ''}"
          data-switch="${s.id}" aria-pressed="${s.id === playToy.switchType}">
          <i class="kd" style="${s.id === playToy.switchType ? `background:${s.color}` : ''}"></i>${s.name}</button>`).join('')}
      </div>
      ${toggles}`;
  } else if (Array.isArray(playToy.themes) && playToy.themes.length) {
    const themes = playToy.themes;
    const idx = playToy.theme || 0;
    const cur = themes[idx % themes.length];
    const label = playToy.themePanelLabel || '재질 · 색상';
    body = `
      <div class="panel-label"><span>${label}</span><em>${cur.name}</em></div>
      <div class="theme-row">
        ${themes.map((t, i) => `<button class="theme-btn ${i === idx ? 'is-on' : ''}" data-theme="${i}"
          aria-pressed="${i === idx}">
          <i class="sw" style="background:${t.swatch}"></i><span>${t.name.split(' ')[0]}</span></button>`).join('')}
      </div>
      ${toggles}`;
  }
  playBottom.innerHTML = `<div class="panel">${body}</div>`;
}

function setTheme(i) {
  if (!playToy) return;
  playToy.setTheme(i);
  store.setTheme(playId, i);
  buildControls();
  audio.uiTap();
  haptic('soft');
}

function setSwitch(id) {
  if (!playToy) return;
  playToy.setSwitch(id);
  store.setKeycapSwitch(id);
  buildControls();
  // 선택 즉시 그 스위치 소리를 한 번 들려준다 (사운드 꺼져 있으면 조용히 넘어감)
  if (playToy.preview) playToy.preview();
  else audio.uiTap();
  haptic(`keytap-${playToy.switchType}`);
}

function toggleSetting(key) {
  const next = !store.state.settings[key];
  store.setSetting(key, next);
  if (key === 'sound') audio.setEnabled(next);
  buildControls();
  if (next) {
    audio.unlock();
    if (key === 'sound') audio.uiPop();
  }
  haptic('soft');
  toast(next ? (key === 'sound' ? '효과음을 켰어요' : '진동을 켰어요') : (key === 'sound' ? '효과음을 껐어요' : '진동을 껐어요'), 1300);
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
  const el = e.target.closest('[data-open],[data-locked],[data-goto],[data-action],[data-theme],[data-switch],[data-toggle],[data-tab],.icon-btn,.btn,.tab,.quick,.toy-card,.dex,.fav-card,.rec-card,.mini-card,.fav-pill');
  if (!el) return;
  const id = el.id;

  if (el.dataset.open) { audio.unlock(); openToy(el.dataset.open); return; }
  if (el.dataset.locked) {
    const meta = toyById(el.dataset.locked);
    toast(`${meta ? meta.name : '이 토이'}은 2차 업데이트에서 만나요 ✨`);
    audio.uiTap();
    return;
  }
  if (el.dataset.goto) { go(el.dataset.goto, { from: current === 'favorites' ? null : current }); return; }
  if (el.dataset.theme) { setTheme(Number(el.dataset.theme)); return; }
  if (el.dataset.switch) { setSwitch(el.dataset.switch); return; }
  if (el.dataset.toggle) { toggleSetting(el.dataset.toggle); return; }
  if (el.dataset.tab) { go(el.dataset.tab); return; }

  switch (id) {
    case 'home-settings': go('settings'); break;
    case 'play-back': closePlay(); break;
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
      desc: '누적 터치 수, 즐겨찾기, 설정이 모두 지워져요. 되돌릴 수 없어요.',
      ok: '초기화',
      action: () => {
        store.reset();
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
    if (!modalBack.hidden) closeModal();
    else if (playOpen) closePlay();
  }
  if ((e.key === 'Enter' || e.key === ' ') && document.activeElement) {
    const a = document.activeElement;
    if (a.matches('.toy-card,.dex,.fav-card,.rec-card,.mini-card,.quick')) {
      e.preventDefault();
      a.click();
    }
  }
});

window.addEventListener('popstate', () => {
  if (playOpen) closePlay({ fromHistory: true });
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
  // URL ?art=A|B|C 로 시안을 고정할 수 있다 (기본 B — 2026-12 사용자가 고른 "쫀득 3D")
  try {
    const q = new URLSearchParams(location.search);
    if (q.get('art')) ART.set(q.get('art'));
  } catch (e) { /* noop */ }
  syncAudio();
  go('home', { force: true });
  paintTabs();

  // 오디오 잠금 해제 (첫 제스처)
  const unlockOnce = () => {
    audio.unlock();
    syncAudio();
    window.removeEventListener('pointerdown', unlockOnce);
    window.removeEventListener('keydown', unlockOnce);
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
    version: '1.3.4',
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
    vibTable: () => ({ ...VIB }),
    audioGain: () => (audio.master ? Math.round(audio.master.gain.value * 100) / 100 : null),
    audioUnlocked: () => audio.unlocked,
    openToy: (id) => openToy(id),
    closePlay: () => closePlay(),
    go: (n) => go(n),
    store,
    toys: TOYS,
    errors: () => window.__ASMR_ERRORS.slice(),
  };
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
