/* screens.js — 6개 화면 렌더링 (홈·선택·플레이·도감·즐겨찾기·설정) */

import { store, TOY_IDS } from './store.js';
import { TOYS, toyById } from './toys/index.js';
import { toyBadge, isNewDesign, shortName } from './showcase.js';

const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-9.2A4.1 4.1 0 0 1 12 7.6 4.1 4.1 0 0 1 19 10.8C19 15.6 12 20 12 20Z"/></svg>';
const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg>';
const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>';
const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="3"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>';

const FACE = '<span class="eye l"></span><span class="eye r"></span><span class="cheek l"></span><span class="cheek r"></span><span class="mouth"></span>';

const ART = {
  squishy: `<span class="pv">${FACE}</span>`,
  wax: '<span class="pv"></span>',
  keycap: '<span class="pv"><i class="kc-mini"></i><i class="kc-mini"></i><i class="kc-mini"></i><i class="kc-mini"></i></span>',
  slime: '<span class="pv"></span>',
  popit: `<span class="pv">${'<i class="bub"></i>'.repeat(9)}</span>`,
  soap: '<span class="pv"></span>',
  bubble: `<span class="pv">${'<i class="bub"></i>'.repeat(9)}</span>`,
  sand: '<span class="pv"></span>',
  jelly: '<span class="pv"></span>',
};

function art(id, cls) {
  return `<span class="${cls} art-${id}">${ART[id] || ''}</span>`;
}

const nf = (n) => (n >= 10000 ? `${(n / 10000).toFixed(1)}만` : n.toLocaleString('ko-KR'));

function isFav(id) { return store.state.favorites.includes(id); }

/* ── 1. 홈 ───────────────────────────────────────────── */
export function renderHome(root) {
  const s = store.state;
  const ready = TOYS.filter((t) => t.ready).sort((a, b) => a.order - b.order);
  const day = Math.floor(Date.now() / 86400000);
  const rec = ready[day % ready.length];
  const recStat = s.stats[rec.id];
  const recent = s.recent.map((r) => toyById(r.id)).filter(Boolean).slice(0, 5);
  const favs = s.favorites.map((id) => toyById(id)).filter((t) => t && t.ready);
  const total = store.totals();

  const quick = ready.map((t) => {
    const b = toyBadge(t.id);
    return `
    <button class="quick" data-open="${t.id}" aria-label="${t.name} 시작">
      ${b ? `<span class="flag b-${b.toLowerCase()}">${b}</span>` : ''}
      <span class="qv" style="background:${t.accent}"></span>
      <span>${t.name}</span>
      <small>${t.tag}</small>
    </button>`;
  }).join('');

  const recentHTML = recent.length
    ? `<div class="section">
        <div class="section-head">
          <h2 class="section-title">최근 만진 장난감</h2>
          <button class="link-btn" data-goto="collection">전체 보기</button>
        </div>
        <div class="h-scroll">
          ${recent.map((t) => {
            const st = s.stats[t.id];
            return `<button class="mini-card" data-open="${t.id}" aria-label="${t.name} 열기">
              ${art(t.id, 'mini-art')}
              <span class="mini-name">${t.name}</span>
              <span class="mini-meta">${st.touches ? `${nf(st.touches)}번 만짐` : '아직 안 만짐'}</span>
            </button>`;
          }).join('')}
        </div>
      </div>`
    : `<div class="section">
        <div class="section-head"><h2 class="section-title">최근 만진 장난감</h2></div>
        <p class="empty-note">아직 만진 장난감이 없어요.<br>아래에서 첫 토이를 골라보세요.</p>
      </div>`;

  root.innerHTML = `
    <div class="hero">
      <div class="hero-copy">
        <span class="hero-chip"><i class="dot"></i>오늘의 힐링 타임</span>
        <h2>손끝으로<br>듣는 <em>말랑함</em></h2>
        <p>말랑이를 꾹, 슬라임을 쭉,<br>비누를 사각. 3초면 충분해요.</p>
      </div>
      <div class="hero-canvas-wrap"><canvas id="hero-canvas" aria-label="말랑이 미리보기"></canvas></div>
      <div class="hero-cta">
        <button class="btn primary" data-open="squishy">지금 만져보기 ${ARROW}</button>
      </div>
    </div>

    <div class="quick-row stagger">${quick}</div>

    ${recentHTML}

    <div class="section">
      <div class="section-head">
        <h2 class="section-title">오늘의 추천 <small>매일 바뀌어요</small></h2>
      </div>
      <button class="rec-card" data-open="${rec.id}" aria-label="${rec.name} 시작">
        ${art(rec.id, 'rec-art')}
        <span class="rec-info">
          <span class="chip">TODAY</span>
          <span class="rec-name">${rec.name}</span>
          <span class="rec-desc">${recStat.plays ? `${recStat.plays}번 만져본 토이 · ${rec.desc}` : rec.desc}</span>
        </span>
        <span class="rec-go">${PLAY}</span>
      </button>
    </div>

    ${favs.length ? `<div class="section">
      <div class="section-head">
        <h2 class="section-title">즐겨찾기</h2>
        <button class="link-btn" data-goto="favorites">모두 보기</button>
      </div>
      <div class="fav-row">
        ${favs.slice(0, 4).map((t) => `<button class="fav-pill" data-open="${t.id}">
          <span class="dot" style="background:${t.accent}"></span>${t.name}</button>`).join('')}
      </div>
    </div>` : ''}

    <div class="section">
      <div class="info-note">
        <span aria-hidden="true">🌙</span>
        <span>한 번 열면 <b>오프라인</b>에서도 소리가 나요. 소리는 이어폰으로 들으면 더 좋아요.<br>지금까지 <b>${nf(total.touches)}</b>번 만졌어요.</span>
      </div>
    </div>
  `;
}

/* ── 2. 선택 ─────────────────────────────────────────── */
export function renderSelect(root) {
  const s = store.state;
  const toys = [...TOYS].sort((a, b) => a.order - b.order);
  root.innerHTML = `
    <div class="toy-grid stagger">
      ${toys.map((t) => {
        const st = s.stats[t.id];
        const b = t.ready ? toyBadge(t.id) : null;
        return `<button class="toy-card ${t.ready ? '' : 'locked'} ${isFav(t.id) ? 'is-fav' : ''}"
          data-${t.ready ? 'open' : 'locked'}="${t.id}" aria-label="${t.name}${t.ready ? ' 열기' : ' 준비 중'}${b ? ` · ${b}` : ''}">
          ${t.ready ? '<span class="badge-new">바로 플레이</span>' : '<span class="badge-soon">2차 업데이트</span>'}
          <span class="fav-mark">${HEART}</span>
          ${art(t.id, 'toy-art')}
          <span class="toy-name">${t.name}${b ? `<span class="flag b-${b.toLowerCase()}">${b}</span>` : ''}</span>
          <span class="toy-desc">${t.desc}</span>
          ${t.ready ? `<span class="toy-stat">${nf(st.touches)}회 만짐 · ${nf(st.plays)}회 플레이</span>`
            : '<span class="toy-stat">다음 업데이트에서 만나요</span>'}
        </button>`;
      }).join('')}
    </div>
    <div class="info-note">
      <span aria-hidden="true">🫧</span>
      <span><b>9종</b>의 손끝 토이를 모두 만질 수 있어요. 마음에 드는 건 하트로 담아두세요.</span>
    </div>
  `;
}

/* ── 4. 도감 ─────────────────────────────────────────── */
export function renderCollection(root) {
  const s = store.state;
  const total = store.totals();
  const toys = [...TOYS].sort((a, b) => a.order - b.order);
  const collected = toys.filter((t) => t.ready && s.stats[t.id].touches > 0).length;

  root.innerHTML = `
    <div class="stat-panel">
      <div class="stat-cell"><b>${nf(total.touches)}</b><span>누적 터치</span></div>
      <div class="stat-cell"><b>${nf(total.plays)}</b><span>플레이 횟수</span></div>
      <div class="stat-cell"><b>${total.favorites}<em>/9</em></b><span>즐겨찾기</span></div>
    </div>

    <div class="section">
      <div class="section-head"><h2 class="section-title">도감 <small>${collected} / ${toys.length} 수집</small></h2></div>
      <div class="dex-list stagger">
        ${toys.map((t, i) => {
          const st = s.stats[t.id];
          const pct = Math.min(100, Math.round((st.touches / 300) * 100));
          if (!t.ready) {
            return `<button class="dex locked" data-locked="${t.id}" aria-label="${t.name} 준비 중">
              <span class="dex-art art-${t.id}">${ART[t.id] || ''}</span>
              <span class="dex-info">
                <span class="dex-name"><span class="no">${String(i + 1).padStart(2, '0')}</span>${t.name}</span>
                <span class="dex-meta"><span>2차 업데이트 예정</span></span>
              </span>
              <span class="dex-go">${LOCK}</span>
            </button>`;
          }
          return `<button class="dex" data-open="${t.id}" aria-label="${t.name} 열기">
            <span class="dex-art art-${t.id}">${ART[t.id] || ''}</span>
            <span class="dex-info">
              <span class="dex-name"><span class="no">${String(i + 1).padStart(2, '0')}</span>${t.name}
                ${isFav(t.id) ? '<span style="color:#f27a9e;font-size:10px">♥</span>' : ''}</span>
              <span class="dex-meta"><span>터치 <b>${nf(st.touches)}</b></span><span>플레이 <b>${nf(st.plays)}</b></span></span>
              <span class="dex-progress"><i style="width:${pct}%"></i></span>
            </span>
            <span class="dex-go">${PLAY}</span>
          </button>`;
        }).join('')}
      </div>
    </div>
  `;
}

/* ── 5. 즐겨찾기 ─────────────────────────────────────── */
export function renderFavorites(root) {
  const s = store.state;
  const favs = s.favorites.map((id) => toyById(id)).filter((t) => t && t.ready);

  if (!favs.length) {
    root.innerHTML = `
      <div class="card fav-empty">
        <div class="big" aria-hidden="true">🤍</div>
        <h3>아직 즐겨찾기가 없어요</h3>
        <p>플레이 화면 오른쪽 위 하트를 누르면<br>여기에 모아둘 수 있어요.</p>
        <button class="btn primary" data-goto="select" style="margin-top:18px">장난감 고르기 ${ARROW}</button>
      </div>`;
    return;
  }

  root.innerHTML = `
    <div class="fav-list stagger">
      ${favs.map((t) => {
        const st = s.stats[t.id];
        return `<button class="fav-card" data-open="${t.id}" aria-label="${t.name} 열기">
          ${art(t.id, 'dex-art')}
          <span class="dex-info">
            <span class="dex-name">${t.name}</span>
            <span class="dex-meta"><span>${t.tag}</span><span>터치 <b>${nf(st.touches)}</b></span></span>
          </span>
          <span class="fav-play">${PLAY}</span>
        </button>`;
      }).join('')}
    </div>
    <div class="info-note" style="margin-top:16px">
      <span aria-hidden="true">💗</span>
      <span>즐겨찾기는 이 기기에만 저장돼요. 로그인 없이도 그대로 남아 있어요.</span>
    </div>
  `;
}

/* ── 6. 설정 ─────────────────────────────────────────── */
export function renderSettings(root) {
  const st = store.state.settings;
  const vol = Math.round(st.volume * 100);
  const total = store.totals();

  root.innerHTML = `
    <div id="install-slot"></div>

    <div class="set-card">
      <div class="set-row" style="border-bottom:0;padding-bottom:6px">
        <span class="set-ico" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M5 10v4h3l4 3.5v-15L8 6H5z"/><path d="M16.5 8.5a4.5 4.5 0 0 1 0 7M19 6a8 8 0 0 1 0 12"/></svg>
        </span>
        <span class="set-text">
          <span class="set-title">마스터 볼륨</span>
          <span class="set-desc">모든 ASMR 소리의 크기를 조절해요</span>
        </span>
        <span class="vv" id="vol-value">${vol}%</span>
      </div>
      <div class="vol-wrap">
        <input type="range" id="vol-range" min="0" max="100" step="1" value="${vol}"
          aria-label="마스터 볼륨" style="--fill:${vol}%">
      </div>
    </div>

    <div class="set-card">
      <div class="set-row">
        <span class="set-ico" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M5 10v4h3l4 3.5v-15L8 6H5z"/><path d="M16 9.5 20 14M20 9.5 16 14"/></svg>
        </span>
        <span class="set-text">
          <span class="set-title">효과음</span>
          <span class="set-desc">쫀득·콰사삭·찰칵 소리를 재생해요</span>
        </span>
        <button class="switch" id="sw-sound" role="switch" aria-checked="${st.sound}" aria-label="효과음 켜기"></button>
      </div>
      <div class="set-row">
        <span class="set-ico" aria-hidden="true">
          <svg viewBox="0 0 24 24"><rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M3 9v6M21 9v6"/></svg>
        </span>
        <span class="set-text">
          <span class="set-title">진동</span>
          <span class="set-desc">손끝의 타건감을 진동으로 함께 느껴요</span>
        </span>
        <button class="switch" id="sw-vibe" role="switch" aria-checked="${st.vibrate}" aria-label="진동 켜기"></button>
      </div>
    </div>

    <div class="set-card">
      <div class="set-row">
        <span class="set-ico" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M4 7h16M7 12h10M10 17h4"/></svg>
        </span>
        <span class="set-text">
          <span class="set-title">저장된 데이터</span>
          <span class="set-desc">터치 ${nf(total.touches)}회 · 플레이 ${nf(total.plays)}회 · 즐겨찾기 ${total.favorites}개</span>
        </span>
        <button class="btn ghost" data-action="reset" style="height:38px;font-size:12px;padding:0 12px">초기화</button>
      </div>
    </div>

    <div class="about">
      <b>몽글꾹 v1.3.6</b> · 9종 · 무료 · 로그인 없이<br>
      기록은 이 기기에만 저장되고, 오프라인에서도 동작해요.<br>
      <span style="opacity:.8">소리를 들으며 천천히 숨을 골라보세요.</span>
    </div>
  `;
}

export { art, HEART, PLAY, ARROW };
