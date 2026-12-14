/* dopa.js — v1.7.0 도파민존 18칸 타일 목록 (데이터 주도)
   레퍼런스 「말랑꾹」 도파민존 16칸을 읽은 순서 그대로 두고, 우리 고유 2칸을 뒤에 붙였다.
   · 4번째 칸은 레퍼런스 캡처에서 스크롤바에 가려 이름을 확인하지 못해 우리 고유
     「철판 아이스크림」을 임시로 넣었다. 이름이 밝혀지면 이 배열의 4번째 항목만 바꾸면 된다.
   · art: [원화 폴더, 파일] — 허브 아이콘과 무대가 같은 그림을 쓴다. */

export const DOPA_TILES = [
  { id: 'jump', name: '말랑 점프', sub: '탭해서 폴짝', kind: 'game', art: ['dopa', 'jump'], fresh: false },
  { id: 'up', name: '말랑 업', sub: '초콜릿 블록 오르기', kind: 'game', art: ['dopa', 'up'], fresh: true },
  { id: 'fly', name: '말랑 플라이', sub: '탭해서 날아올라요', kind: 'game', art: ['dopa', 'fly'], fresh: true },
  /* ↓ 임시 자리 — 레퍼런스 4번 칸(초콜릿 구슬 그림, 이름은 스크롤바에 가려 미확인) */
  { id: 'icecream', name: '철판 아이스크림', sub: '밀어서 말린 롤로', kind: 'game', art: ['dopa', 'icecream'], slot4: true },
  { id: 'mic', name: '마이크 궁기', sub: '보풀을 손끝으로', kind: 'game', art: ['dopa', 'mic'], fresh: true },
  { id: 'ear', name: '귀 청소', sub: '면봉으로 보들보들', kind: 'game', art: ['dopa', 'ear'], fresh: true },
  { id: 'skin', name: '스킨케어', sub: '크림을 발라 문질러요', kind: 'game', art: ['dopa', 'skin'], fresh: true },
  { id: 'dog', name: '강아지 케어', sub: '복슬복슬 쓰다듬기', kind: 'game', art: ['dopa', 'dog'], fresh: true },
  { id: 'sea', name: '바다 물멍', sub: '파도를 바라보며', kind: 'game', art: ['dopa', 'sea'], fresh: true },
  { id: 'pond', name: '연못 물멍', sub: '물결을 바라보며', kind: 'game', art: ['dopa', 'pond'], fresh: true },
  { id: 'fire', name: '마시멜로 불멍', sub: '장작불에 구워요', kind: 'game', art: ['dopa', 'fire'], fresh: true },
  { id: 'fidget', name: '피젯보드', sub: '소도구 10종', kind: 'game', art: ['dopa', 'fidget'], fresh: false },
  { id: 'jellycut', name: '바다 젤리 썰기', sub: '밀어서 얇게', kind: 'game', art: ['dopa', 'jellycut'], fresh: true },
  { id: 'jelly', name: '팔딱 젤리', sub: '탱글하게 눌러요', kind: 'game', art: ['slime', 'grapejelly'], fresh: false },
  { id: 'popit', name: '팝잇', sub: '톡톡 뽁뽁', kind: 'game', art: ['dopa', 'popit'], fresh: false },
  { id: 'epopit', name: '전자 팝잇', sub: '불 켜진 버블', kind: 'game', art: ['dopa', 'epopit'], fresh: true },
  /* 우리 고유 2칸 */
  { id: 'choco', name: '초코 구슬', sub: '구슬을 튕겨 깨요', kind: 'game', art: ['wax', 'choco'], own: true },
  { id: 'wax', name: '왁뿌볼', sub: '톡톡 두드려 콰삭', kind: 'toy', toy: 'wax', art: ['wax', 'rainbow'], own: true },
];

export function dopaTile(id) {
  return DOPA_TILES.find((t) => t.id === id) || null;
}

export function dopaTileCount() { return DOPA_TILES.length; }

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

/** 타일 하나의 HTML — 아이콘은 원화(webp), 없으면 CSS 그라데이션 원으로 대체된다 */
export function dopaTileHTML(t, { best = '' } = {}) {
  const [kind, file] = t.art || [];
  const src = kind && file ? `./assets/art/${kind}/${file}.webp` : '';
  const badge = t.fresh ? '<em class="dt-new">NEW</em>' : '';
  return `
    <button class="dopa-tile${t.slot4 ? ' is-temp' : ''}" data-dopa="${esc(t.id)}" type="button"
      aria-label="${esc(t.name)} — ${esc(t.sub)}">
      <span class="dt-art" aria-hidden="true">
        ${src ? `<img src="${src}" alt="" loading="lazy" decoding="async">` : ''}
        <i class="dt-fill"></i>
      </span>
      ${badge}
      <b class="dt-name">${esc(t.name)}</b>
      <small class="dt-best" data-hub-best="${esc(t.id)}">${esc(best)}</small>
    </button>`;
}
