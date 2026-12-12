/* showcase.js — NEW · HOT 배지 상수 (v1.3.6)
   서버·통계 없이 앱 안에서 정하는 로컬 상수다.
   NEW: 최근 추가한 디자인이 있는 토이 3종 / 그 디자인 3종
   HOT: 대표 인기 토이 2종 */

export const NEW_TOY_IDS = ['keycap', 'sand', 'jelly'];
export const HOT_TOY_IDS = ['squishy', 'popit'];

/* 바텀시트 그리드에서 NEW 표시를 붙이는 디자인 (토이 id → 디자인 id) */
export const NEW_DESIGNS = {
  keycap: ['fishbread'],
  sand: ['seolhwa'],
  jelly: ['peach'],
};

/* 토이 하나의 배지 — NEW가 있으면 NEW, 아니면 HOT, 둘 다 없으면 null */
export function toyBadge(id) {
  if (NEW_TOY_IDS.includes(id)) return 'NEW';
  if (HOT_TOY_IDS.includes(id)) return 'HOT';
  return null;
}

export function isNewDesign(toyId, designId) {
  const list = NEW_DESIGNS[toyId];
  return !!(list && list.includes(designId));
}

/* 시트 이름표는 10자 이내 + 줄임표 */
export function shortName(name, max = 10) {
  const s = String(name || '');
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}
