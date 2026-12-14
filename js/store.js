/* store.js — localStorage 영속화 (설정 · 즐겨찾기 · 누적 기록) */

const KEY = 'monggeulkkuk.state.v1';

export const TOY_IDS = [
  'squishy', 'wax', 'keycap',
  'slime', 'popit', 'soap', 'bubble', 'sand', 'jelly',
];

/* v1.3.5까지는 테마를 숫자 인덱스로 저장했다. v1.3.6부터는 디자인 id로 저장한다.
   아래는 그때의 4색 테마 id 순서를 그대로 박아 둔 이전 기록이다(순서를 바꾸지 말 것). */
export const LEGACY_THEME_IDS = {
  squishy: ['peach', 'mint', 'bear', 'straw'],
  wax: ['grapefruit', 'aurora', 'cherry', 'starlight'],
  keycap: ['pastel'],
  slime: ['mint', 'grape', 'peach', 'soda'],
  popit: ['peach', 'mint', 'lilac', 'butter'],
  soap: ['milk', 'lavender', 'mint', 'peach'],
  bubble: ['clear', 'mint', 'pink', 'lilac'],
  sand: ['beige', 'rose', 'mint', 'lilac'],
  jelly: ['strawberry', 'grape', 'lemon', 'soda'],
};

function defaultThemeId(id) {
  const list = LEGACY_THEME_IDS[id];
  return (list && list[0]) || null;
}

/* 숫자 인덱스 → id, id → 그대로. 모르는 값은 첫 디자인으로. */
export function migrateThemeValue(id, value) {
  const list = LEGACY_THEME_IDS[id] || [];
  if (typeof value === 'number' && Number.isFinite(value)) {
    const i = ((Math.trunc(value) % list.length) + list.length) % list.length;
    return list[i] || null;
  }
  if (typeof value === 'string' && value) return value;
  return defaultThemeId(id);
}

function defaults() {
  const stats = {};
  for (const id of TOY_IDS) stats[id] = { touches: 0, plays: 0, last: 0 };
  return {
    v: 1,
    settings: {
      volume: 0.75, sound: true, vibrate: true,
      soundTheme: 'soft',      // v1.3.8 — 사운드 테마
      photoSave: false,        // v1.3.8 — 사진을 이 기기에 저장할지
    },
    favorites: [],
    stats,
    recent: [],
    theme: {
      squishy: 'peach', wax: 'grapefruit', keycap: 'pastel',
      slime: 'mint', popit: 'peach', soap: 'milk', bubble: 'clear', sand: 'beige', jelly: 'strawberry',
    },
    keycapSwitch: 'blue',
    keycapLayout: '2x3',
    lastToy: null,             // v1.4.0 — 마지막으로 만진 토이 (홈 '이어서' 진입)
    best: { jump: 0, fidget: 0, iceRolls: 0, choco: 0 },   // v1.3.8 점프 · v1.5.0 3단계 도파민존 · v1.6.0 초코
    iceTrays: 0,                // v1.5.0 3단계 — 다 긁어서 비운 철판 수
    chocoTrays: 0,              // v1.6.0 — 다 깨서 비운 초콜릿 판 수
    requests: [],              // v1.6.0 — ＋ 장난감 요청: 이 기기에 적어 둔 요청 (서버 없음)
    jumpPlays: 0,              // v1.3.8 — 미니게임 플레이 횟수
    createdAt: Date.now(),
  };
}

function merge(base, saved) {
  if (!saved || typeof saved !== 'object') return base;
  const out = { ...base };
  out.settings = { ...base.settings, ...(saved.settings || {}) };
  out.settings.volume = clamp01(Number(out.settings.volume));
  out.settings.sound = out.settings.sound !== false;
  out.settings.vibrate = out.settings.vibrate !== false;
  out.settings.soundTheme = ['soft', 'clear', 'heavy', 'round'].includes(out.settings.soundTheme)
    ? out.settings.soundTheme : 'soft';
  out.settings.photoSave = out.settings.photoSave === true;
  out.favorites = Array.isArray(saved.favorites)
    ? saved.favorites.filter((id) => TOY_IDS.includes(id))
    : [];
  out.favorites = [...new Set(out.favorites)];
  out.stats = { ...base.stats };
  if (saved.stats && typeof saved.stats === 'object') {
    for (const id of TOY_IDS) {
      const s = saved.stats[id];
      if (s && typeof s === 'object') {
        out.stats[id] = {
          touches: Math.max(0, Math.min(1e7, Number(s.touches) || 0)),
          plays: Math.max(0, Math.min(1e7, Number(s.plays) || 0)),
          last: Number(s.last) || 0,
        };
      }
    }
  }
  out.recent = Array.isArray(saved.recent)
    ? saved.recent.filter((r) => r && TOY_IDS.includes(r.id)).slice(0, 8)
        .map((r) => ({ id: r.id, at: Number(r.at) || 0 }))
    : [];
  out.theme = { ...base.theme, ...(saved.theme && typeof saved.theme === 'object' ? saved.theme : {}) };
  for (const k of Object.keys(out.theme)) out.theme[k] = migrateThemeValue(k, out.theme[k]);
  out.keycapSwitch = ['blue', 'red', 'brown', 'topre', 'tactile', 'pebble'].includes(saved.keycapSwitch)
    ? saved.keycapSwitch : 'blue';
  out.keycapLayout = ['2x2', '2x3', '60'].includes(saved.keycapLayout) ? saved.keycapLayout : '2x3';
  out.lastToy = TOY_IDS.includes(saved.lastToy) ? saved.lastToy : null;
  const num = (v) => Math.max(0, Math.min(1e7, Math.round(Number(v) || 0)));
  out.best = {
    jump: num(saved.best && saved.best.jump),
    fidget: num(saved.best && saved.best.fidget),
    iceRolls: num(saved.best && saved.best.iceRolls),
    choco: num(saved.best && saved.best.choco),
  };
  out.iceTrays = num(saved.iceTrays);
  out.chocoTrays = num(saved.chocoTrays);
  out.requests = Array.isArray(saved.requests)
    ? saved.requests
        .filter((r) => r && typeof r.text === 'string' && r.text.trim())
        .slice(0, MAX_REQUESTS)
        .map((r, i) => ({
          id: String(r.id || `r${i}`).slice(0, 24),
          text: String(r.text).trim().slice(0, REQUEST_MAX),
          at: Number(r.at) || 0,
        }))
    : [];
  out.jumpPlays = Math.max(0, Math.min(1e7, Number(saved.jumpPlays) || 0));
  out.createdAt = Number(saved.createdAt) || base.createdAt;
  return out;
}

function clamp01(n) { return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0.75; }

/* v1.6.0 — 장난감 요청: 이 기기에만 적어 두는 목록 */
export const MAX_REQUESTS = 20;
export const REQUEST_MAX = 120;

/** 0 이상 정수로 다듬는다 (기록 계열) */
function numOf(v) { return Math.max(0, Math.min(1e7, Math.round(Number(v) || 0))); }

function read() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaults();
    return merge(defaults(), JSON.parse(raw));
  } catch (e) {
    return defaults();
  }
}

export const store = {
  state: read(),
  listeners: new Set(),

  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
  emit(reason) { for (const fn of this.listeners) { try { fn(reason); } catch (e) { /* noop */ } } },

  save(reason = 'save') {
    try { localStorage.setItem(KEY, JSON.stringify(this.state)); } catch (e) { /* quota / private mode */ }
    this.emit(reason);
  },

  get settings() { return this.state.settings; },

  setSetting(key, value) {
    if (key === 'volume') value = clamp01(value);
    this.state.settings[key] = value;
    this.save('settings');
  },

  isFav(id) { return this.state.favorites.includes(id); },

  toggleFav(id) {
    const i = this.state.favorites.indexOf(id);
    if (i >= 0) this.state.favorites.splice(i, 1);
    else this.state.favorites.push(id);
    this.save('favorites');
    return i < 0;
  },

  touch(id, n = 1) {
    const s = this.state.stats[id];
    if (!s) return;
    s.touches += n;
    this.save('stats');
  },

  play(id) {
    const s = this.state.stats[id];
    if (!s) return;
    s.plays += 1;
    s.last = Date.now();
    this.state.recent = [{ id, at: s.last }, ...this.state.recent.filter((r) => r.id !== id)].slice(0, 6);
    this.save('stats');
  },

  setTheme(id, themeId) {
    this.state.theme[id] = String(themeId);
    this.save('theme');
  },

  getTheme(id) { return this.state.theme[id] || defaultThemeId(id); },

  setKeycapSwitch(name) {
    this.state.keycapSwitch = name;
    this.save('switch');
  },

  /* v1.3.7 — 키캡 배열 (2x2 / 2x3 / 60) */
  getKeycapLayout() { return this.state.keycapLayout || '2x3'; },

  setKeycapLayout(id) {
    if (!['2x2', '2x3', '60'].includes(id)) return false;
    this.state.keycapLayout = id;
    this.save('layout');
    return true;
  },

  totals() {
    let touches = 0, plays = 0;
    for (const id of TOY_IDS) { touches += this.state.stats[id].touches; plays += this.state.stats[id].plays; }
    return { touches, plays, favorites: this.state.favorites.length };
  },

  /* v1.4.0 — 마지막 토이 기억 */
  getLastToy() {
    const id = this.state.lastToy;
    return TOY_IDS.includes(id) ? id : null;
  },

  setLastToy(id) {
    if (!TOY_IDS.includes(id)) return null;
    if (this.state.lastToy === id) return id;
    this.state.lastToy = id;
    this.save('lastToy');
    return id;
  },

  /* v1.3.8 — 사운드 테마 */
  getSoundTheme() { return this.state.settings.soundTheme || 'soft'; },

  setSoundTheme(id) {
    if (!['soft', 'clear', 'heavy', 'round'].includes(id)) return false;
    this.state.settings.soundTheme = id;
    this.save('soundTheme');
    return true;
  },

  /* v1.3.8 — 사진 저장 옵션 */
  getPhotoSave() { return this.state.settings.photoSave === true; },

  setPhotoSave(on) {
    this.state.settings.photoSave = !!on;
    this.save('photoSave');
    return this.state.settings.photoSave;
  },

  /* v1.3.8 — 미니게임 기록 */
  getBestJump() { return Math.max(0, Number(this.state.best && this.state.best.jump) || 0); },

  /** 지금 판이 최고 기록이면 true */
  setBestJump(score) {
    const s = Math.max(0, Math.round(Number(score) || 0));
    if (!this.state.best) this.state.best = { jump: 0 };
    if (s <= this.getBestJump()) { this.save('jump'); return false; }
    this.state.best.jump = s;
    this.save('jump');
    return true;
  },

  addJumpPlay() {
    this.state.jumpPlays = (Number(this.state.jumpPlays) || 0) + 1;
    this.save('jump');
  },

  /* v1.5.0 3단계 — 도파민존 기록 */
  getBestFidget() { return numOf(this.state.best && this.state.best.fidget); },

  /** 피젯보드 한 판 최다 만짐 */
  setBestFidget(n) {
    const v = Math.max(0, Math.round(Number(n) || 0));
    if (!this.state.best) this.state.best = { jump: 0, fidget: 0, iceRolls: 0 };
    if (v <= this.getBestFidget()) return false;
    this.state.best.fidget = v;
    this.save('fidget');
    return true;
  },

  getBestIceRolls() { return numOf(this.state.best && this.state.best.iceRolls); },

  /** 철판 아이스크림 한 판 최다 롤 */
  setBestIceRolls(n) {
    const v = Math.max(0, Math.round(Number(n) || 0));
    if (!this.state.best) this.state.best = { jump: 0, fidget: 0, iceRolls: 0 };
    if (v <= this.getBestIceRolls()) return false;
    this.state.best.iceRolls = v;
    this.save('ice');
    return true;
  },

  getIceTrays() { return numOf(this.state.iceTrays); },

  addIceTray(n = 1) {
    this.state.iceTrays = numOf(this.state.iceTrays) + Math.max(1, Math.round(n));
    this.save('ice');
    return this.state.iceTrays;
  },

  /* v1.6.0 — 초코 구슬: 가장 빨리 다 깬 시간 (0.1초 단위, 0 = 기록 없음) */
  getBestChoco() { return numOf(this.state.best && this.state.best.choco); },

  /** seconds(초) — 지금 판이 최단 기록이면 true (짧을수록 좋다) */
  setBestChoco(seconds) {
    const v = Math.round((Number(seconds) || 0) * 10);
    if (!(v > 0)) return false;
    if (!this.state.best) this.state.best = { jump: 0, fidget: 0, iceRolls: 0, choco: 0 };
    const cur = this.getBestChoco();
    if (cur > 0 && v >= cur) return false;
    this.state.best.choco = v;
    this.save('choco');
    return true;
  },

  getChocoTrays() { return numOf(this.state.chocoTrays); },

  /* v1.7.0 — 도파민존 공통 기록 (놀이 id별 최고값). 값이 클수록 좋은 놀이만 쓴다. */
  getBestGame(kind) { return numOf(this.state.best && this.state.best[kind]); },

  setBestGame(kind, value) {
    const k = String(kind || '');
    if (!k) return false;
    const v = Math.max(0, Math.round(Number(value) || 0));
    if (!this.state.best) this.state.best = {};
    if (v <= numOf(this.state.best[k])) return false;
    this.state.best[k] = v;
    this.save(k);
    return true;
  },

  /** 놀이별 플레이 횟수 (판수) — 없으면 0 */
  getPlays(kind) { return numOf(this.state.plays && this.state.plays[kind]); },

  addPlay(kind, n = 1) {
    const k = String(kind || '');
    if (!k) return 0;
    if (!this.state.plays) this.state.plays = {};
    this.state.plays[k] = numOf(this.state.plays[k]) + Math.max(1, Math.round(n));
    this.save(k);
    return this.state.plays[k];
  },

  addChocoTray(n = 1) {
    this.state.chocoTrays = numOf(this.state.chocoTrays) + Math.max(1, Math.round(n));
    this.save('choco');
    return this.state.chocoTrays;
  },

  /* v1.6.0 — 장난감 요청 (기기 안에만 저장) */
  getRequests() { return (this.state.requests || []).map((r) => ({ ...r })); },

  addRequest(text) {
    const t = String(text || '').replace(/\s+/g, ' ').trim().slice(0, REQUEST_MAX);
    if (!t) return null;
    if (!Array.isArray(this.state.requests)) this.state.requests = [];
    while (this.state.requests.length >= MAX_REQUESTS) this.state.requests.shift();
    const item = { id: `q${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`, text: t, at: Date.now() };
    this.state.requests.push(item);
    this.save('requests');
    return item;
  },

  removeRequest(id) {
    if (!Array.isArray(this.state.requests)) return false;
    const i = this.state.requests.findIndex((r) => r.id === id);
    if (i < 0) return false;
    this.state.requests.splice(i, 1);
    this.save('requests');
    return true;
  },

  reset() {
    this.state = defaults();
    try { localStorage.removeItem(KEY); } catch (e) { /* noop */ }
    this.save('reset');
  },

  clearAll() { this.reset(); },
};

export { KEY as STORAGE_KEY };
