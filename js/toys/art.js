/* art.js — v1.6.1: 생성 원화(래스터 스프라이트) 경로
   레퍼런스 앱처럼 "실제 3D 렌더"에 가까운 외형을 내려면 절차적 캔버스 그림만으로는
   한계가 있어, 항목별 원화(assets/art/{kind}/{id}.webp)를 얹는 경로를 함께 둔다.
   · 기본값은 sprite(원화) 경로, ?art=proc 또는 __ASMR.artPath('proc')로 절차적 경로를 쓴다.
   · 원화는 처음 한 번만 받아 메모리에 두고, 디자인 시트 썸네일은 같은 그림을
     76px 캔버스에 그려 data URL로 만든다(본체와 썸네일이 같은 렌더 경로).
   · 누름·균열·파열 같은 동적 표현은 원화를 자르지 않고 그 위에 얹는다(호출부 담당). */

const BASE = './assets/art/';

/* 원화가 있는 항목 — 파일이 없는 디자인은 자동으로 절차적 경로로 떨어진다 */
export const SPRITE_IDS = {
  keycap: ['piano', 'mandu', 'clover', 'eggfry', 'paw', 'ice', 'melon', 'tomato', 'kingcap',
    /* v1.8.4 — 레퍼런스 13종 대조 뒤 새로 그린 10종 */
    'pudding', 'bread', 'fishbread', 'tteokku', 'milk', 'ocean', 'night', 'squirrel', 'halfmoon', 'strawberry'],
  wax: ['donut', 'tanghulu', 'butter', 'dubai', 'chocopie', 'egg', 'mango', 'greenapple',
    'catpaw', 'strawberrycake', 'rainbow', 'watermelon', 'choco', 'grapefruit',
    /* v1.6.2 — 나머지 7종 원화 (21종 전부 통일) */
    'aurora', 'cherry', 'starlight', 'mintchoco', 'blueberry', 'yuzu', 'milktea'],
  slime: ['watermelon', 'cloud', 'sorbet', 'butter', 'pearlcrunch', 'waxbbu', 'ocean', 'kiwi', 'rainbow',
    'mint', 'grape', 'peach', 'soda', 'pearl', 'grapejelly', 'milktea'],
  /* v1.7.0 — 도파민존 18칸 허브 아이콘 + ASMR 무대 원화 15장 */
  dopa: ['jump', 'up', 'fly', 'icecream', 'mic', 'ear', 'skin', 'dog', 'sea', 'pond', 'fire',
    'fidget', 'jellycut', 'popit', 'epopit'],
};

/* 왁뿌볼 deco 이름 → 원화 파일 이름 (실루엣 이름과 원화 이름이 다른 것만) */
export const WAX_FILE = {
  apple: 'greenapple', paw: 'catpaw', cake: 'strawberrycake',
  /* v1.6.2 — 민트초코·블루베리는 실루엣 이름(mint·berry)과 원화 이름이 다르다 */
  mint: 'mintchoco', berry: 'blueberry',
};

/* v1.6.4 — 왁뿌볼 원화 중앙 정렬 보정
   원화 안에는 오브젝트와 함께 흰 접시·그림자가 베이크되어 있고, 그 접시가 디자인마다
   다른 방향으로 치우쳐 있어 '색이 있는 알맹이'가 무대 중심에서 최대 6% 밀려 보였다.
   work/wax_center_calc.py 로 21장 각각의 알맹이(채도·알파 가중) 무게중심을 재서,
   0.5에서 벗어난 만큼을 상쇄하는 이동량을 무대 크기(=S) 대비 비율로 적었다.
   값: [dx, dy] (클램프 ±0.08), 0.001 = 무대 폭의 0.1% */
export const WAX_CENTER_FIX = {
  aurora: [0.0407, 0.0310],
  blueberry: [0.0095, 0.0119],
  butter: [0.0182, -0.0419],
  catpaw: [-0.0312, -0.0060],
  cherry: [0.0020, 0.0366],
  choco: [0.0449, 0.0462],
  chocopie: [0.0395, 0.0431],
  donut: [0.0285, 0.0168],
  dubai: [-0.0633, 0.0147],
  egg: [0.0120, -0.0099],
  grapefruit: [0.0176, 0.0417],
  greenapple: [0.0238, -0.0156],
  mango: [0.0467, -0.0026],
  milktea: [-0.0065, -0.0619],
  mintchoco: [-0.0214, 0.0128],
  rainbow: [0.0119, -0.0310],
  starlight: [0.0014, -0.0181],
  strawberrycake: [0.0317, -0.0380],
  tanghulu: [0.0287, 0.0476],
  watermelon: [0.0084, 0.0140],
  yuzu: [-0.0014, -0.0010],
};

/* v1.7.2 — 슬라임 원화 테두리 띠 색. tools/clean_slime.py 가 원화마다 잰 값으로,
   원화 가장자리를 젤 색으로 이어 붙일 때 쓴다(원화를 다시 구으면 json도 함께 갱신). */
export const SLIME_RIM = {
  butter: '#dac68a',
  cloud: '#d4e6ee',
  grape: '#c08dd4',
  grapejelly: '#85419c',
  kiwi: '#c6d38d',
  milktea: '#cbb49c',
  mint: '#9edec4',
  ocean: '#6db9bf',
  peach: '#f7a78f',
  pearl: '#ded6cd',
  pearlcrunch: '#ecd5e8',
  rainbow: '#d5c8c3',
  soda: '#a3dfea',
  sorbet: '#eaa58c',
  watermelon: '#e17a78',
  waxbbu: '#efd8d4',
};

/** 슬라임 원화 테두리 색 — 없으면 null (호출부가 테마 색으로 대신한다) */
export function slimeRim(id) {
  return SLIME_RIM[id] || null;
}

const cache = new Map();

let mode = 'sprite';
try {
  if (typeof location !== 'undefined' && /[?&]art=proc\b/.test(location.search)) mode = 'proc';
  if (typeof location !== 'undefined' && /[?&]art=sprite\b/.test(location.search)) mode = 'sprite';
} catch (e) { /* 무시 */ }

export function artPath(next) {
  if (next === undefined) return mode;
  const v = String(next).toLowerCase();
  if (v === 'sprite' || v === 'proc') mode = v;
  return mode;
}

export function spriteMode() { return mode === 'sprite'; }

export function spriteUrl(kind, id) { return `${BASE}${kind}/${id}.webp`; }

/** 왁뿌볼 원화의 중앙 정렬 이동량 [dx, dy] (무대 크기 대비) — 없으면 [0, 0] */
export function waxCenterFix(id) {
  return WAX_CENTER_FIX[id] || [0, 0];
}

/** 원화 이미지 — 없거나 실패하면 null */
export function sprite(kind, id) {
  if (!id || typeof document === 'undefined') return null;
  const key = `${kind}/${id}`;
  let rec = cache.get(key);
  if (rec) return rec.ok ? rec.img : null;
  rec = { ok: false, img: null };
  cache.set(key, rec);
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    rec.ok = true;
    rec.img = img;
    rec.w = img.naturalWidth || 512;
    rec.h = img.naturalHeight || 512;
    pending.delete(key);
  };
  img.onerror = () => { rec.ok = false; pending.delete(key); };
  img.src = spriteUrl(kind, id);
  pending.add(key);
  return img.complete && img.naturalWidth ? (rec.ok = true, rec.img = img, img) : null;
}

const pending = new Set();

/** 원화를 미리 받아 둔다 — 다 받으면 로드된 장수를 돌려준다 */
export function preloadSprites(kinds = ['keycap', 'wax', 'slime', 'dopa']) {
  if (typeof document === 'undefined') return Promise.resolve(0);
  const jobs = [];
  for (const kind of kinds) {
    for (const id of SPRITE_IDS[kind] || []) jobs.push(loaded(kind, id));
  }
  return Promise.all(jobs).then((rs) => rs.filter(Boolean).length);
}

function loaded(kind, id) {
  const key = `${kind}/${id}`;
  const rec0 = cache.get(key);
  if (rec0 && rec0.ok) return Promise.resolve(true);
  if (rec0 && !pending.has(key)) return Promise.resolve(false);
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    const rec = { ok: false, img: null };
    cache.set(key, rec);
    pending.add(key);
    img.onload = () => {
      rec.ok = true; rec.img = img;
      pending.delete(key);
      resolve(true);
    };
    img.onerror = () => {
      rec.ok = false;
      pending.delete(key);
      resolve(false);
    };
    img.src = spriteUrl(kind, id);
  });
}

export function spriteStats() {
  let ready = 0, total = 0, failed = 0;
  for (const [key, rec] of cache) {
    total += 1;
    if (rec.ok) ready += 1;
    else if (!pending.has(key)) failed += 1;
  }
  return { mode, ready, total, failed, pending: pending.size };
}

/** 원화가 준비됐는지 — 안 됐으면 호출부가 절차적 그림으로 넘어간다 */
export function spriteOK(kind, id) {
  const rec = cache.get(`${kind}/${id}`);
  return !!(rec && rec.ok && rec.img);
}

/* 원화의 실제 그림 영역(alpha bbox) — 동적 효과를 그림 안쪽에만 그릴 때 쓴다.
   0~1 정규 좌표로 돌려주고, 한 번 계산하면 캐시한다. */
const bboxCache = new Map();
export function spriteBounds(kind, id) {
  const key = `${kind}/${id}`;
  if (bboxCache.has(key)) return bboxCache.get(key);
  const rec = cache.get(key);
  if (!rec || !rec.ok || typeof document === 'undefined') return null;
  let out = null;
  try {
    const N = 64;
    const cv = document.createElement('canvas');
    cv.width = cv.height = N;
    const c2 = cv.getContext('2d');
    c2.drawImage(rec.img, 0, 0, N, N);
    const px = c2.getImageData(0, 0, N, N).data;
    let x0 = N, y0 = N, x1 = -1, y1 = -1;
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        if (px[(y * N + x) * 4 + 3] > 40) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }
    if (x1 >= x0) {
      out = {
        x: x0 / N, y: y0 / N,
        w: (x1 - x0 + 1) / N, h: (y1 - y0 + 1) / N,
        cx: (x0 + x1 + 1) / (2 * N), cy: (y0 + y1 + 1) / (2 * N),
      };
    }
  } catch (e) { out = null; }
  bboxCache.set(key, out);
  return out;
}

/** 원화를 캔버스에 그린다 (dest rect 기준, 종횡비 유지·가운데) */
export function drawSprite(ctx, img, x, y, w, h, alpha = 1) {
  if (!img) return false;
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;
  const s = Math.min(w / iw, h / ih);
  const dw = iw * s, dh = ih * s;
  ctx.save();
  if (alpha !== 1) ctx.globalAlpha *= alpha;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  ctx.restore();
  return true;
}

/* ── 키캡 특수 형태의 부품(키) 배치 — 원화 좌표(0~1)로 적어 둔다.
   원화를 만든 뒤 그 위에 좌표 격자를 얹어 보고 잰 값이다.
   kind: 'white' | 'black' | 'cap' | 'whole' */
export const SPRITE_KEYS = {
  piano: (() => {
    const out = [];
    /* v1.6.2 — 흰 건반의 위쪽 경계를 검은 건반 아래(0.505)로 내렸다.
       예전 0.395 는 검은 건반 얼굴과 겹쳐, 누를 때 잘라 내리는 사각형이 검은 건반을 가로질렀다. */
    const L = 0.172, Rr = 0.800, top = 0.505, bot = 0.615;
    const kw = (Rr - L) / 7;
    // 검은 건반을 먼저 넣어 히트 판정에서 흰 건반보다 우선하게 한다
    for (const cxp of [0.254, 0.342, 0.478, 0.570, 0.664]) {
      out.push({ kind: 'black', nx: cxp - 0.024, ny: 0.400, nw: 0.048, nh: 0.100 });
    }
    for (let i = 0; i < 7; i++) {
      out.push({ kind: 'white', nx: L + i * kw + 0.004, ny: top, nw: kw - 0.008, nh: bot - top });
    }
    return out;
  })(),
  kingcap: (() => {
    const out = [];
    const L = 0.145, Rr = 0.822, top = 0.268, bot = 0.582;
    const kw = (Rr - L) / 6;
    for (let i = 0; i < 6; i++) {
      out.push({ kind: 'cap', nx: L + i * kw + 0.006, ny: top, nw: kw - 0.012, nh: bot - top });
    }
    return out;
  })(),
};

/** 원화 한 장짜리(통째로 눌리는) 항목의 기본 부품 */
export function wholePart() {
  return [{ kind: 'whole', nx: 0, ny: 0, nw: 1, nh: 1 }];
}
