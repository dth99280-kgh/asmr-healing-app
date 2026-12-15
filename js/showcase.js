/* showcase.js — NEW · HOT 배지 상수 (v1.3.6 · v1.5.0 2단계 갱신)
   서버·통계 없이 앱 안에서 정하는 로컬 상수다.
   NEW: 최근 추가한 디자인이 있는 토이 3종 / 그 디자인
   HOT: 대표 인기 토이 2종 */

export const NEW_TOY_IDS = ['wax', 'keycap', 'slime'];
export const HOT_TOY_IDS = ['squishy', 'popit'];

/* 바텀시트 그리드에서 NEW 표시를 붙이는 디자인 (토이 id → 디자인 id)
   v1.5.0 2단계에서 늘어난 대표 디자인을 앞세운다. */
export const NEW_DESIGNS = {
  wax: ['donut', 'tanghulu', 'egg'],
  /* v1.8.4 — 레퍼런스에만 있던 4종(푸딩·구운 빵·붕어빵·두쫀쿠)이 새로 들어왔다 */
  keycap: ['pudding', 'bread', 'fishbread', 'tteokku'],
  slime: ['watermelon', 'ocean'],
  /* v1.7.1 — 말랑이 새 디자인 11종 */
  squishy: ['mango', 'mandu', 'cheese', 'kiwi', 'pudding', 'morningbread', 'aurora', 'poop', 'milkbread', 'rock', 'potato'],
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
