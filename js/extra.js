/* extra.js — 「새 장난감」 16종 타일 목록 (도파민존 허브의 아래 줄)
   레퍼런스 「말랑꾹」의 전체 장난감 목록에서 우리에게 없던 15종에
   2026-12-15 사용자가 승인한 「섀도우 굽기」를 더해 16종(v1.8.4).
   1차 8종(v1.8.0) · 2차 7종(v1.8.1) · 16번째(v1.8.4)를 한 줄로 보여 준다.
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
  { id: 'beads8', name: '8자 구슬길', sub: '데굴데굴 여덟 자', art: ['extra', 'beads8'], fresh: false },
  { id: 'beadszig', name: '지그재그 구슬길', sub: '갈지자로 데굴', art: ['extra', 'beadszig'], fresh: false },
  { id: 'waterkeys', name: '물방울 키보드', sub: '톡 누르면 물방울', art: ['extra', 'waterkeys'], fresh: false },
  { id: 'catkeys', name: '고양이 키보드', sub: '야옹 골골 발바닥', art: ['extra', 'catkeys'], fresh: false },
  { id: 'glasskiwi', name: '유리 키위', sub: '유리 속 초록 키위', art: ['extra', 'glasskiwi'], fresh: false },
  { id: 'glassberry', name: '유리 딸기', sub: '유리 속 빨간 딸기', art: ['extra', 'glassberry'], fresh: false },
  { id: 'heartscratch', name: '핑크하트 스크래치', sub: '긁으면 하트가', art: ['extra', 'heartscratch'], fresh: false },
  { id: 'shadow', name: '섀도우 굽기', sub: '눌리고 긁히는 4분면', art: ['extra', 'shadow'], fresh: true },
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
