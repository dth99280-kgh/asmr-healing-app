/* store.js — localStorage 영속화 (설정 · 즐겨찾기 · 누적 기록) */

const KEY = 'monggeulkkuk.state.v1';

export const TOY_IDS = [
  'squishy', 'wax', 'keycap',
  'slime', 'popit', 'soap', 'bubble', 'sand', 'jelly',
];

function defaults() {
  const stats = {};
  for (const id of TOY_IDS) stats[id] = { touches: 0, plays: 0, last: 0 };
  return {
    v: 1,
    settings: { volume: 0.75, sound: true, vibrate: true },
    favorites: [],
    stats,
    recent: [],
    theme: {
      squishy: 0, wax: 0, keycap: 0,
      slime: 0, popit: 0, soap: 0, bubble: 0, sand: 0, jelly: 0,
    },
    keycapSwitch: 'blue',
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
  for (const k of Object.keys(out.theme)) out.theme[k] = Math.max(0, Number(out.theme[k]) || 0);
  out.keycapSwitch = ['blue', 'red', 'brown', 'topre'].includes(saved.keycapSwitch) ? saved.keycapSwitch : 'blue';
  out.createdAt = Number(saved.createdAt) || base.createdAt;
  return out;
}

function clamp01(n) { return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0.75; }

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

  setTheme(id, index) {
    this.state.theme[id] = index;
    this.save('theme');
  },

  setKeycapSwitch(name) {
    this.state.keycapSwitch = name;
    this.save('switch');
  },

  totals() {
    let touches = 0, plays = 0;
    for (const id of TOY_IDS) { touches += this.state.stats[id].touches; plays += this.state.stats[id].plays; }
    return { touches, plays, favorites: this.state.favorites.length };
  },

  reset() {
    this.state = defaults();
    try { localStorage.removeItem(KEY); } catch (e) { /* noop */ }
    this.save('reset');
  },

  clearAll() { this.reset(); },
};

export { KEY as STORAGE_KEY };
