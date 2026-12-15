/* haptics.js — 진동 패턴 테이블 (v1.3.8)
   웹 표준(Vibration API)은 진동 "강도"를 조절할 수 없다. 그래서 강도 대신
   상황마다 다른 길이·간격의 패턴으로 구분한다. 지원하지 않는 기기(iOS Safari 등)는
   조용히 무시하고 아무 일도 하지 않는다. */

/** 패턴 이름 → 진동 값(ms 또는 [진동, 쉼, 진동…]) */
export const VIB = {
  /* UI · 공통 */
  soft: 6,
  tap: 8,
  pop: 7,
  press: 12,
  drag: 6,
  release: 9,

  /* 키캡 — 6축 (v1.5.0 3단계: 택타일·조약돌 추가) */
  keytap: 7,
  'keytap-blue': [8, 14, 10],     // 청축: 짧고 강한 두 번
  'keytap-red': 6,                // 적축: 한 번 부드럽게
  'keytap-brown': 12,             // 갈축: 중간 한 번
  'keytap-topre': [20, 20, 24],   // 무접점: 길고 무르게 두 번
  'keytap-tactile': [11, 10, 15], // 택타일: 범프에서 한 번 버티고 세게
  'keytap-pebble': [6, 8, 7],     // 조약돌: 가볍게 세 번 또각

  /* 도파민존 — 피젯보드 */
  fidgetSwitch: [8, 12, 9],
  fidgetTick: 4,
  fidgetZip: [3, 7, 3, 7, 4],
  fidgetPress: 14,
  fidgetPop: [10, 16, 7],
  fidgetSpin: [4, 10, 3, 10, 4],
  /* v1.6.2 — 피젯보드 신규 5종 */
  fidgetTube: [5, 9, 5],
  fidgetSequin: 3,
  fidgetMagnet: [12, 7, 7],
  fidgetBoing: [8, 18, 5],
  fidgetGear: 4,

  /* 도파민존 — 철판 아이스크림 */
  iceScrape: [3, 8, 4],
  iceRoll: 8,
  iceDone: [10, 30, 14, 30, 20],

  /* 도파민존 — 초코 구슬 (v1.6.0) */
  chocoHit: 6,
  chocoCrack: [9, 12, 8],
  chocoBreak: [14, 16, 11, 14, 9],
  chocoBounce: 5,
  chocoDone: [9, 24, 12, 24, 16],

  /* 도파민존 — v1.7.0 신규 놀이 (초콜릿 블록 착지) */
  step: [7, 9, 6],

  /* 말랑이 */
  squishPress: [14, 12, 8],
  squishDrag: [5, 10, 5],
  squishRelease: [10, 24, 12],
  squishHold: [6, 30, 6],

  /* 버블팝 (팝잇 · 뽁뽁이) */
  popitPop: [6, 16, 7],
  bubblePop: [5, 16, 6],
  bubbleStreak: [4, 12, 5, 12, 6],

  /* 슬라임 — 늘어남 / 끊김 */
  slimePress: [10, 14, 8],
  slimePull: [3, 18, 3],
  slimeSnap: [12, 26, 8, 30, 14],

  /* 왁뿌볼 — 균열 / 파열 */
  waxCrack: [14, 20, 15],
  waxRub: 5,
  waxBurst: [26, 34, 16, 44, 28],
  /* v1.8.4 — 왁뿌볼 damage>0.6 구간의 '깊게 갈라질 때' 진동.
     wax.js 가 crackHard 를 부르는데 VIB 에 없어 진동이 울리지 않던 것을 채운다. */
  crackHard: [18, 16, 22, 14, 26],

  /* 비누 자르기 */
  soapPress: [5, 9, 5],
  soapSlice: [4, 10, 5],

  /* 모래 — 파기 / 관통 */
  sandCarve: 4,
  sandDig: [3, 8, 4],
  sandCut: [8, 26, 12],

  /* 젤리 */
  jellyPress: [9, 14, 9],
  jellyWobble: [7, 18, 6],
  jelly: 9,

  /* 결과 · 보상 */
  success: [10, 40, 16, 40, 24],
  fail: [22, 40, 18],
  reward: [8, 28, 8, 28, 10],

  /* 미니게임 */
  jump: [10],
  land: [7],
  clear: [5, 14, 6],
  speed: [12, 18, 12],
  end: [18, 30, 12],
};

/** 토이별 행동(kind) → 패턴 이름. 표에 없으면 kind를 그대로 쓴다. */
export const VIB_TOY = {
  squishy: { press: 'squishPress', drag: 'squishDrag', release: 'squishRelease', hold: 'squishHold' },
  wax: { crack: 'waxCrack', rub: 'waxRub', burst: 'waxBurst', crackHard: 'crackHard' },
  keycap: { keydown: 'keytap', keyup: 'pop' },      // 실제 입력은 keytap-<switch>로 온다
  slime: { press: 'slimePress', pull: 'slimePull', drag: 'slimePull', release: 'soft', snap: 'slimeSnap' },
  popit: { pop: 'popitPop', newboard: 'reward' },
  soap: { press: 'soapPress', slice: 'soapSlice', sliceEnd: 'soft', release: 'soft' },
  bubble: { pop: 'bubblePop', pop3: 'bubbleStreak' },
  sand: { carve: 'sandCarve', dig: 'sandDig', drag: 'sandCarve', cut: 'sandCut', release: 'soft' },
  jelly: { press: 'jellyPress', wobble: 'jellyWobble', release: 'jellyWobble' },
  jump: { jump: 'jump', land: 'land', clear: 'clear', speed: 'speed', end: 'end', bump: 'fail' },
  fidget: {
    flip: 'fidgetSwitch', tick: 'fidgetTick', zip: 'fidgetZip',
    press: 'fidgetPress', popbtn: 'fidgetPop', spin: 'fidgetSpin',
    /* v1.6.2 */
    tube: 'fidgetTube', sequin: 'fidgetSequin', magnet: 'fidgetMagnet',
    boing: 'fidgetBoing', gear: 'fidgetGear',
  },
  icecream: {
    scrape: 'iceScrape', roll: 'iceRoll', newtray: 'iceDone', done: 'iceDone',
  },
  choco: {
    pick: 'chocoHit', flick: 'chocoHit', crack: 'chocoCrack', break: 'chocoBreak',
    bounce: 'chocoBounce', done: 'chocoDone', newtray: 'chocoDone',
  },
  /* v1.7.0 — 도파민존 신규 */
  up: { land: 'step', step: 'step', fall: 'fail' },
  /* v1.8.0 — 새 장난감 8종 */
  sandcarve: { carve: 'sandCarve', release: 'soft' },
  foil: { press: 'fidgetPress' },
  glasswipe: { wipe: 'drag', release: 'soft' },
  glassbreak: { crack: 'waxCrack', burst: 'waxBurst' },
  spinner: { spin: 'fidgetSpin', tick: 'fidgetTick', press: 'fidgetPress' },
  gears: { gear: 'fidgetGear', spin: 'fidgetSpin', press: 'fidgetPress' },
  treespring: { press: 'fidgetPress', boing: 'fidgetBoing' },
  piping: { squeeze: 'drag', press: 'press', release: 'release' },
  /* v1.8.1 — 새 장난감 2차 */
  beads8: { press: 'fidgetPress', tick: 'fidgetTick', tilt: 'soft', send: 'reward' },
  beadszig: { press: 'fidgetPress', tick: 'fidgetTick', tilt: 'soft', send: 'reward' },
  waterkeys: { press: 'tap', hit: 'pop' },
  catkeys: { press: 'tap', hit: 'reward' },
  glasskiwi: { press: 'fidgetPress', rub: 'rub' },
  glassberry: { press: 'fidgetPress', rub: 'rub' },
  heartscratch: { press: 'fidgetPress', scratch: 'rub', done: 'reward' },
  /* v1.8.4 — 섀도우 굽기 */
  shadow: { press: 'fidgetPress', scratch: 'rub', done: 'reward' },
  fly: { flap: 'tap', score: 'clear', crash: 'fail' },
  epopit: { pop: 'popitPop', tick: 'fidgetTick', clear: 'reward' },
  jellycut: { slice: 'soapSlice', cup: 'reward' },
  mic: { rub: 'rub', press: 'press' },
  ear: { rub: 'rub', pop: 'tap', done: 'success' },
  skin: { rub: 'rub', press: 'press', done: 'success' },
  dog: { rub: 'rub', done: 'success' },
  sea: { ripple: 'tap', spark: 'pop' },
  pond: { ripple: 'tap', spark: 'pop' },
  fire: { ripple: 'pop', spark: 'popitPop' },
  shooting: { aim: 'soft', fire: 'tap', hit: 'pop', miss: 'fail' },
};

/** 설정 화면에 보여줄 짧은 안내 — 어떤 상황을 패턴으로 나눴는지 */
export const VIB_GUIDE = [
  { key: 'keycap', label: '키캡 6축' },
  { key: 'bubble', label: '버블팝' },
  { key: 'slime', label: '슬라임 늘어남·끊김' },
  { key: 'wax', label: '왁뿌 균열·파열' },
  { key: 'soap', label: '자르기' },
  { key: 'sand', label: '모래 관통' },
  { key: 'fidget', label: '피젯보드 10종' },
  { key: 'choco', label: '초코 구슬 깨기' },
  { key: 'sea', label: '물멍 · 불멍' },
  { key: 'mic', label: 'ASMR 4종' },
  { key: 'up', label: '말랑 업 · 플라이' },
  { key: 'epopit', label: '전자 팝잇 · 젤리 썰기' },
  { key: 'sandcarve', label: '새 장난감 16종' },
  { key: 'result', label: '성공·실패·보상' },
];

/** (토이, 행동) → 실제로 울릴 진동 값 */
export function patternFor(type, kind) {
  const map = VIB_TOY[type];
  const key = (map && map[kind]) || kind;
  const v = VIB[key];
  return v === undefined ? null : { key, value: v };
}

/* v1.4.0 — 패턴 정리: 한 번의 진동은 40ms 이하, 전체 길이는 300ms 이하로 다듬는다.
   길게 한 번 우는 펄스가 남지 않게 하고, 이상값(0/음수/NaN)은 버린다. */
export const PULSE_MAX = 40;
export const PATTERN_MAX = 300;

export function normalizePattern(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value <= 0) return null;
    return Math.max(1, Math.min(PULSE_MAX, Math.round(value)));
  }
  if (!Array.isArray(value)) return null;
  const out = [];
  let total = 0;
  for (let i = 0; i < value.length; i++) {
    const raw = Number(value[i]);
    if (!Number.isFinite(raw) || raw <= 0) continue;
    const capped = i % 2 === 0 ? Math.min(PULSE_MAX, raw) : Math.min(80, raw);
    const v = Math.round(capped);
    if (v < 1) continue;
    if (total + v > PATTERN_MAX) break;
    out.push(v);
    total += v;
  }
  while (out.length && out[out.length - 1] === 0) out.pop();
  return out.length ? out : null;
}

/** 지원하지 않는 기기·꺼진 설정에서는 조용히 아무 일도 하지 않는다 */
export function vibrate(value) {
  const v = normalizePattern(value);
  if (v === null) return false;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return false;
  try { navigator.vibrate(v); return true; } catch (e) { return false; }
}

/** 앱이 토이에 넘겨주는 haptic 함수를 만든다 */
export function makeHaptic({ type = null, enabled = () => true } = {}) {
  /* v1.8.3 — 같은 패턴이 40ms 안에 또 오면 무시한다(연타 때 진동이 겹겹이 쌓이는 것 방지) */
  let lastKey = null;
  let lastAt = 0;
  const fn = (kind) => {
    if (!enabled()) return null;
    const p = patternFor(type, kind);
    if (!p) return null;
    const now = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    if (p.key === lastKey && now - lastAt < 40) { fn.throttled = (fn.throttled || 0) + 1; return null; }
    lastKey = p.key;
    lastAt = now;
    vibrate(p.value);
    return p;
  };
  fn.lastPattern = null;
  fn.throttled = 0;
  return fn;
}
