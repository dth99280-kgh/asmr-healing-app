/* act.js — 토이가 지금 무슨 행동이 일어났는지 앱에 알려주는 작은 통로 (v1.3.6)
   앱은 이 신호로 행동에 맞는 의성어와 콤보를 고른다. */

export function emit(toy, kind, info = {}) {
  const fn = toy && toy.onAction;
  if (typeof fn === 'function') {
    try { fn(kind, info || {}); } catch (e) { /* 연출 실패가 조작을 막지 않는다 */ }
  }
}
