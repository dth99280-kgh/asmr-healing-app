/* extra.js — v1.8.0 「새 장난감」 8종 타일 목록 (도파민존 허브의 아래 줄)
   레퍼런스 「말랑꾹」의 전체 장난감 목록에서 우리에게 없던 것 중 1차 8종.
   DOPA_TILES(놀이 18칸)는 그대로 두고, 이 목록은 그 아래 '새 장난감' 줄로 붙는다.
   · art: [폴더, 파일] — 허브 아이콘과 무대가 같은 그림을 쓰진 않지만 이름·톤을 맞춘다.
   · kind 는 app.js 의 GAME_META·startGame 이 받는 대로. */

export const EXTRA_TOYS = [
  { id: 'sandcarve', name: '키네틱 샌드 깎기', sub: '칼로 사르르', art: ['extra', 'sandcarve'], fresh: false },
  { id: 'foil', name: '호일 콕콕', sub: '은색 호일 움푹', art: ['extra', 'foil'], fresh: false },
  { id: 'glasswipe', name: '유리 닦기', sub: '김 서린 창 닦기', art: ['extra', 'glasswipe'], fresh: false },
  { id: 'glassbreak', name: '유리 깨기', sub: '톡톡 두드려 파열', art: ['extra', 'glassbreak'], fresh: false },
  { id: 'spinner', name: '피젯 스피너', sub: '손끝으로 팽팽', art: ['extra', 'spinner'], fresh: false },
  { id: 'gears', name: '톱니 스피너', sub: '맞물린 기어', art: ['extra', 'gears'], fresh: false },
  { id: 'treespring', name: '트리 스파이럴', sub: '눌렀다 통통', art: ['extra', 'treespring'], fresh: false },
  { id: 'piping', name: '짤주머니 짜기', sub: '크림을 쭉쭉', art: ['extra', 'piping'], fresh: false },
];

export function extraTile(id) {
  return EXTRA_TOYS.find((t) => t.id === id) || null;
}

export function extraTileCount() { return EXTRA_TOYS.length; }

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

/** 타일 하나의 HTML — 아이콘은 원화(webp), 없으면 CSS 그라데이션 원이 대신한다 */
export function extraTileHTML(t) {
  const [kind, file] = t.art || [];
  const src = kind && file ? `./assets/art/${kind}/${file}.webp` : '';
  const badge = t.fresh ? '<em class="dt-new">NEW</em>' : '';
  return `
    <button class="dopa-tile extra-tile" data-extra="${esc(t.id)}" type="button"
      aria-label="${esc(t.name)} — ${esc(t.sub)}">
      <span class="dt-art" aria-hidden="true">
        ${src ? `<img src="${src}" alt="" loading="lazy" decoding="async">` : ''}
        <i class="dt-fill"></i>
      </span>
      ${badge}
      <b class="dt-name">${esc(t.name)}</b>
      <small class="dt-best" data-extra-sub="${esc(t.id)}">${esc(t.sub)}</small>
    </button>`;
}
