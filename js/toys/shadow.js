/* shadow.js — v1.8.4 새 장난감 「섀도우 굽기」 (레퍼런스 「말랑꾹」 4분면 아이섀도 팔레트)
   · 둥근 컴팩트에 4분면 파우더: 왼쪽 위 분홍 매트 · 오른쪽 위 은색 글리터 ·
     왼쪽 아래 분홍 글리터 · 오른쪽 아래 모브. 회색 십자로 칸을 나눈다.
   · 톡 누르면 자리에 가루가 눌려 들어간 자국이 남고(부드러운 파임 + 뽀득 소리),
     끌면 가루가 긁혀 나오며 부스러기가 톡톡 떨어진다.
   · 아래 바에서 「손가락 / 브러시」를 고른다 — 브러시는 넓고 보드랍게 쓸어 낸다.
   · 한 칸을 다 걷어 내면 반짝 표시가 찍히고, 네 칸이 다 비면 새 팔레트가 덮인다.

   레이어: scene(컴팩트·팬 바탕) · powder(4분면 파우더, 지워진다) · dent(눌린 자리 그늘, 같이 지워진다) */

import { clamp, rand, createLayer, resizeLayer, mulberry, roundRect, softShadow } from '../draw.js';

const TAU = Math.PI * 2;
const CW = 12;      // 칸당 가로 격자
const CH = 12;      // 칸당 세로 격자

/* 4분면 — 순서: 0 왼위 · 1 오른위 · 2 왼아래 · 3 오른아래 */
const PANS = [
  {
    id: 'matte-pink', name: '분홍 매트', kind: 'matte',
    c1: '#f7a9bd', c2: '#ec87a3', c3: '#d06487', crumb: '#f2a4bb',
    speck: 'rgba(255,255,255,0.55)',
  },
  {
    id: 'silver-glitter', name: '은색 글리터', kind: 'glitter',
    c1: '#eceaf3', c2: '#cbc8d8', c3: '#a6a3b7', crumb: '#d8d5e2',
    speck: 'rgba(255,255,255,0.95)',
  },
  {
    id: 'pink-glitter', name: '분홍 글리터', kind: 'glitter',
    c1: '#f7a2c1', c2: '#e47ca6', c3: '#c95a88', crumb: '#f2a3c1',
    speck: 'rgba(255,255,255,0.95)',
  },
  {
    id: 'mauve', name: '모브', kind: 'matte',
    c1: '#bb8290', c2: '#9d6372', c3: '#79455a', crumb: '#b87f8e',
    speck: 'rgba(255,255,255,0.45)',
  },
];

export class ShadowBake {
  constructor({ audio = null, haptic = null, onAction = null, onHud = null, onDone = null } = {}) {
    this.type = 'shadow';
    this.name = '섀도우 굽기';
    this.audio = audio;
    this.haptic = haptic;
    this.onAction = onAction;
    this.onHud = onHud;
    this.onDone = onDone;
    this.w = 0;
    this.h = 0;
    this.scene = createLayer();
    this.powder = createLayer();
    this.dent = createLayer();
    this.baseKey = '';
    this.active = new Map();
    this.barMode = 0;      // 0 손가락 · 1 브러시
    this.reset();
  }

  reset() {
    this.active.clear();
    this.t = 0;
    this.presses = 0;
    this.strokes = 0;
    this.cleared = 0;
    this.done = false;
    this.doneT = 0;
    this.crumbs = [];
    this.dust = [];
    this.sparks = [];
    this.rings = [];
    this.stamps = [null, null, null, null];
    this.cells = PANS.map(() => new Float32Array(CW * CH).fill(1));
    this.lastPt = null;
    this.lastSound = -9;
    this.rndSeed = (Math.random() * 9999) | 0;
    this._layout();
    this.baseKey = '';
    this._paintScene();
    this._paintPowder();
    this._hud();
  }

  _layout() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20)) {
      this.pal = null;
      this.bar = { y: 0, h: 1 };
      return;
    }
    const padTop = Math.max(44, h * 0.085);
    const pad = clamp(Math.min(w, h) * 0.045, 8, 20);
    const barH = Math.max(58, h * 0.098);
    const availH = h - padTop - pad * 0.6 - barH;
    const r = Math.max(24, Math.min((w - pad * 2) * 0.5, availH * 0.5) * 0.96);
    const cx = w / 2;
    const cy = padTop + pad * 0.4 + availH * 0.5;
    this.pal = {
      cx, cy, r,
      panR: r * 0.845,
      rim: Math.max(3, r * 0.055),      // 회색 십자 두께
      out: r * 1.005,
    };
    this.bar = { y: h - barH, h: barH };
    /* 네 칸의 중심·반지름 — 그림과 입력이 같은 식을 쓴다 */
    const q = r * 0.42;
    this.quads = [
      { cx: cx - q, cy: cy - q, a0: Math.PI, a1: Math.PI * 1.5 },
      { cx: cx + q, cy: cy - q, a0: Math.PI * 1.5, a1: TAU },
      { cx: cx - q, cy: cy + q, a0: Math.PI * 0.5, a1: Math.PI },
      { cx: cx + q, cy: cy + q, a0: 0, a1: Math.PI * 0.5 },
    ];
  }

  resize(w, h) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this._layout();
    this.baseKey = '';
    this._paintScene();
    this._paintPowder();
    this._hud();
  }

  _dpr() { return Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2); }

  _hud() {
    if (typeof this.onHud !== 'function') return;
    const pct = Math.round(this.cleared * 100);
    this.onHud({
      kind: this.type, score: pct, unit: '%', combo: 0, hearts: null,
      meta: `${pct}% 걷어냈어요 · ${this.barMode ? '브러시' : '손가락'}으로 눌러도 긁어도 좋아요`,
    });
  }

  /* ── 칸 하나의 부채꼴 경로 (팬 중심에서) ───────────────── */
  _quadPath(g, i, shrink = 0) {
    const p = this.pal;
    const q = this.quads[i];
    const rr = p.panR - shrink;
    g.beginPath();
    g.moveTo(p.cx, p.cy);
    g.arc(p.cx, p.cy, rr, q.a0, q.a1);
    g.closePath();
  }

  /* ── 컴팩트 · 팬 바탕 (정적) ───────────────────────────── */
  _paintScene() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20) || !this.pal) return;
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key === this.baseKey) return;
    this.baseKey = key;
    const g = resizeLayer(this.scene, w, h, this._dpr());
    const rnd = mulberry(this.rndSeed);
    const p = this.pal;

    const bg = g.createLinearGradient(0, 0, w * 0.4, h);
    bg.addColorStop(0, '#fff7fa');
    bg.addColorStop(0.55, '#fbf5ff');
    bg.addColorStop(1, '#f2f4ff');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 30; i++) {
      g.fillStyle = `rgba(255,255,255,${(0.15 + rnd() * 0.35).toFixed(2)})`;
      g.beginPath();
      g.arc(rnd() * w, rnd() * h, 0.8 + rnd() * 2.2, 0, TAU);
      g.fill();
    }

    // 아래 바 바탕
    g.fillStyle = 'rgba(255,255,255,.72)';
    roundRect(g, 0, this.bar.y, w, this.bar.h + 2, 0);
    g.fill();
    g.strokeStyle = 'rgba(214,198,232,.35)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(0, this.bar.y);
    g.lineTo(w, this.bar.y);
    g.stroke();

    // 컴팩트 아래 그림자
    softShadow(g, p.cx, p.cy + p.r * 0.98, p.r * 0.80, p.r * 0.12, 0.20);

    // 흰 케이스 — 위에서 본 둥근 테
    const rim = g.createLinearGradient(p.cx - p.r, p.cy - p.r, p.cx + p.r, p.cy + p.r);
    rim.addColorStop(0, '#ffffff');
    rim.addColorStop(0.48, '#fbf8fd');
    rim.addColorStop(1, '#eae5f2');
    g.beginPath();
    g.arc(p.cx, p.cy, p.r, 0, TAU);
    g.fillStyle = rim;
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.95)';
    g.lineWidth = Math.max(1.4, p.r * 0.016);
    g.stroke();
    // 케이스 안쪽 어깨 — 파인 느낌
    g.beginPath();
    g.arc(p.cx, p.cy, p.panR * 1.09, 0, TAU);
    g.strokeStyle = 'rgba(196,184,212,.45)';
    g.lineWidth = Math.max(2, p.r * 0.028);
    g.stroke();

    // 팬 바닥(파우더 밑) — 크림색 금속, 파우더를 걷어 내면 드러난다
    g.save();
    g.beginPath();
    g.arc(p.cx, p.cy, p.panR, 0, TAU);
    g.clip();
    const pan = g.createRadialGradient(p.cx - p.panR * 0.35, p.cy - p.panR * 0.4, p.panR * 0.1,
      p.cx, p.cy, p.panR * 1.05);
    pan.addColorStop(0, '#f6eff0');
    pan.addColorStop(0.60, '#e2d4d9');
    pan.addColorStop(1, '#bca7b1');
    g.fillStyle = pan;
    g.fillRect(p.cx - p.panR, p.cy - p.panR, p.panR * 2, p.panR * 2);
    // 판 바탕 — 아주 옅은 동심 브러싱 결 (긁으면 드러나는 판의 질감)
    g.strokeStyle = 'rgba(176,158,168,.10)';
    g.lineWidth = Math.max(0.6, p.r * 0.004);
    for (let k = 1; k <= 14; k++) {
      g.beginPath();
      g.arc(p.cx, p.cy, p.panR * (k / 15), 0, TAU);
      g.stroke();
    }
    // 작은 각인 점 — 판 가운데 둘레
    g.fillStyle = 'rgba(190,170,182,.26)';
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU;
      g.beginPath();
      g.arc(p.cx + Math.cos(a) * p.panR * 0.13, p.cy + Math.sin(a) * p.panR * 0.13, p.r * 0.010, 0, TAU);
      g.fill();
    }
    // 가장자리 안쪽 그늘 — 팬이 오목해 보이게
    const inner = g.createRadialGradient(p.cx, p.cy, p.panR * 0.62, p.cx, p.cy, p.panR);
    inner.addColorStop(0, 'rgba(120,86,96,0)');
    inner.addColorStop(1, 'rgba(120,86,96,0.38)');
    g.fillStyle = inner;
    g.fillRect(p.cx - p.panR, p.cy - p.panR, p.panR * 2, p.panR * 2);
    g.restore();


  }

  /* ── 파우더 (지워지는 레이어) ──────────────────────────── */
  _paintPowder() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20) || !this.pal) return;
    const p = this.pal;
    const g = resizeLayer(this.powder, w, h, this._dpr());
    g.clearRect(0, 0, w, h);
    const rnd = mulberry(this.rndSeed + 31);

    for (let i = 0; i < 4; i++) {
      const P = PANS[i];
      const q = this.quads[i];
      g.save();
      g.beginPath();
      g.arc(p.cx, p.cy, p.panR - 1, 0, TAU);
      g.clip();
      this._quadPath(g, i, p.rim * 0.52);
      g.clip();
      // 가루 바탕 — 칸 가운데가 도톰하게 눌린 돔, 가장자리로 갈수록 짙다
      const mid = (q.a0 + q.a1) / 2;
      const qcx = p.cx + Math.cos(mid) * p.panR * 0.40;
      const qcy = p.cy + Math.sin(mid) * p.panR * 0.40;
      const lg = g.createRadialGradient(qcx - p.panR * 0.16, qcy - p.panR * 0.16, p.panR * 0.04,
        qcx, qcy, p.panR * 0.92);
      lg.addColorStop(0, P.c1);
      lg.addColorStop(0.50, P.c2);
      lg.addColorStop(1, P.c3);
      g.fillStyle = lg;
      g.beginPath();
      g.arc(p.cx, p.cy, p.panR, 0, TAU);
      g.fill();

      // 가루 결 — 아주 옅은 눌린 결 두 줄 + 고운 알갱이
      for (let k = 1; k <= 2; k++) {
        g.strokeStyle = `rgba(255,255,255,${(0.06 + rnd() * 0.04).toFixed(2)})`;
        g.lineWidth = Math.max(2, p.panR * 0.035);
        g.beginPath();
        g.arc(p.cx, p.cy, p.panR * (0.30 + k * 0.22), 0, TAU);
        g.stroke();
      }
      for (let k = 0; k < 700; k++) {
        const a2 = rnd() * TAU;
        const rr2 = Math.sqrt(rnd()) * p.panR * 0.97;
        const sz = 0.4 + rnd() * 1.3;
        g.fillStyle = rnd() > 0.35
          ? `rgba(255,255,255,${(0.06 + rnd() * 0.16).toFixed(2)})`
          : `rgba(120,80,100,${(0.03 + rnd() * 0.05).toFixed(2)})`;
        g.beginPath();
        g.arc(p.cx + Math.cos(a2) * rr2, p.cy + Math.sin(a2) * rr2, sz, 0, TAU);
        g.fill();
      }
      // 광택 — 눌린 파우더의 보드라운 빛
      const spec = g.createRadialGradient(
        p.cx + Math.cos((q.a0 + q.a1) / 2) * p.panR * 0.30,
        p.cy + Math.sin((q.a0 + q.a1) / 2) * p.panR * 0.30, p.panR * 0.02,
        p.cx + Math.cos((q.a0 + q.a1) / 2) * p.panR * 0.30,
        p.cy + Math.sin((q.a0 + q.a1) / 2) * p.panR * 0.30, p.panR * 0.92);
      spec.addColorStop(0, P.kind === 'glitter' ? 'rgba(255,255,255,.26)' : 'rgba(255,255,255,.10)');
      spec.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = spec;
      g.beginPath();
      g.arc(p.cx, p.cy, p.panR, 0, TAU);
      g.fill();

      if (P.kind === 'glitter') {
        // 글리터 — 작은 반짝 알갱이
        const n = 120;
        for (let k = 0; k < n; k++) {
          const a = rand(0, TAU), rr = Math.sqrt(rnd()) * p.panR * 0.94;
          const x = p.cx + Math.cos(a) * rr, y = p.cy + Math.sin(a) * rr;
          const s = 0.8 + rnd() * rnd() * 2.8;
          g.fillStyle = rnd() > 0.45 ? P.speck : 'rgba(180,178,190,0.55)';
          g.beginPath();
          g.arc(x, y, s, 0, TAU);
          g.fill();
        }
      }
      g.restore();
    }
    /* 눌린 자리 그늘 레이어 — 파우더와 같은 크기로 맞춰 둔다(처음 한 번) */
    resizeLayer(this.dent, w, h, this._dpr());

    // 팬 가장자리 — 파우더가 테에 닿는 자리의 짙은 그늘
    const vig = g.createRadialGradient(p.cx, p.cy, p.panR * 0.72, p.cx, p.cy, p.panR);
    vig.addColorStop(0, 'rgba(110,64,84,0)');
    vig.addColorStop(1, 'rgba(110,64,84,0.18)');
    g.fillStyle = vig;
    g.beginPath();
    g.arc(p.cx, p.cy, p.panR, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(120,78,96,.42)';
    g.lineWidth = Math.max(1.4, p.r * 0.014);
    g.beginPath();
    g.arc(p.cx, p.cy, p.panR - 1.5, 0, TAU);
    g.stroke();
  }

  /* ── 입력 ─────────────────────────────────────────────── */
  _quadAt(x, y) {
    const p = this.pal;
    if (!p) return -1;
    const dx = x - p.cx, dy = y - p.cy;
    if (Math.hypot(dx, dy) > p.panR) return -1;
    // 십자 테 위는 칸이 아니다
    if (Math.abs(dx) < p.rim * 0.62 || Math.abs(dy) < p.rim * 0.62) return -1;
    return (dy < 0 ? 0 : 2) + (dx < 0 ? 0 : 1);
  }

  _chipPos(i) {
    const b = this.bar;
    const w = Math.min(126, this.w * 0.36);
    const gap = Math.min(16, this.w * 0.04);
    const total = w * 2 + gap;
    const x0 = this.w / 2 - total / 2 + w / 2;
    return { x: x0 + i * (w + gap), y: b.y + b.h * 0.52, w, h: Math.min(38, b.h * 0.56) };
  }

  _inBar(x, y) { return this.bar && y >= this.bar.y - 6; }

  pointerDown(id, x, y) {
    if (this._inBar(x, y)) {
      for (let i = 0; i < 2; i++) {
        const c = this._chipPos(i);
        if (x >= c.x - c.w / 2 - 4 && x <= c.x + c.w / 2 + 4
          && y >= c.y - c.h / 2 - 6 && y <= c.y + c.h / 2 + 6) {
          const next = i;
          if (next !== this.barMode) {
            this.barMode = next;
            if (this.audio) this.audio.uiTap();
            if (this.haptic) this.haptic('tap');
            this._hud();
          }
          return true;
        }
      }
      return false;
    }
    const qi = this._quadAt(x, y);
    if (qi < 0) return false;
    if (this.done) return false;
    this.active.set(id, { x, y, quad: qi });
    this.lastPt = { x, y };
    this._press(x, y, qi);
    return true;
  }

  pointerMove(id, x, y) {
    this.moves = (this.moves || 0) + 1;
    const a = this.active.get(id);
    if (!a) return false;
    const d = Math.hypot(x - a.x, y - a.y);
    if (d < 1.2) return false;
    const from = { x: a.x, y: a.y };
    a.x = x; a.y = y;
    const qi = this._quadAt(x, y);
    if (qi < 0) { this.lastPt = { x, y }; return true; }
    a.quad = qi;
    this._scratch(from.x, from.y, x, y, qi);
    this.lastPt = { x, y };
    return true;
  }

  pointerUp(id) {
    const had = this.active.delete(id);
    if (had) {
      this.lastPt = null;
      if (this.haptic) this.haptic('soft');
    }
    return had;
  }

  /* ── 톡 누르기 — 가루가 자리에 눌려 들어간다 ───────────── */
  _press(x, y, qi) {
    const p = this.pal;
    if (!p) return;
    const R = Math.max(11, p.panR * 0.100) * (this.barMode ? 1.4 : 1);
    // 파우더를 부드럽게 눌러 들어간 자국 (가장자리로 갈수록 덜 지워진다)
    const pg = this.powder.ctx;
    if (pg) {
      pg.save();
      pg.beginPath();
      pg.arc(p.cx, p.cy, p.panR - 1, 0, TAU);
      pg.clip();
      pg.globalCompositeOperation = 'destination-out';
      const rg = pg.createRadialGradient(x, y, 0, x, y, R);
      rg.addColorStop(0, 'rgba(0,0,0,0.55)');
      rg.addColorStop(0.55, 'rgba(0,0,0,0.34)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      pg.fillStyle = rg;
      pg.beginPath();
      pg.ellipse(x, y, R, R * 0.94, 0, 0, TAU);
      pg.fill();
      // 테두리 페더
      pg.strokeStyle = 'rgba(0,0,0,.18)';
      pg.lineWidth = Math.max(2, R * 0.28);
      pg.beginPath();
      pg.ellipse(x, y, R * 0.92, R * 0.88, 0, 0, TAU);
      pg.stroke();
      pg.restore();
    }
    // 눌린 자리 그늘 — 살짝 꺼진 느낌
    const dg = this.dent.ctx;
    if (dg) {
      dg.save();
      dg.globalCompositeOperation = 'source-over';
      dg.lineCap = 'round';
      // 위쪽 테두리 그늘 — 손끝이 눌러 들어간 자리
      dg.strokeStyle = 'rgba(92,54,70,0.36)';
      dg.lineWidth = Math.max(2, R * 0.20);
      dg.beginPath();
      dg.ellipse(x, y, R * 0.84, R * 0.80, 0, Math.PI * 1.06, Math.PI * 1.94);
      dg.stroke();
      // 아래쪽 테두리 밝은 턱 — 꺼진 바닥의 반사
      dg.strokeStyle = 'rgba(255,255,255,0.70)';
      dg.lineWidth = Math.max(2, R * 0.17);
      dg.beginPath();
      dg.ellipse(x, y + R * 0.04, R * 0.82, R * 0.78, 0, Math.PI * 0.06, Math.PI * 0.94);
      dg.stroke();
      // 자국 가운데 — 살짝 눌린 평평한 면
      const rg2 = dg.createRadialGradient(x, y, R * 0.05, x, y, R * 0.86);
      rg2.addColorStop(0, 'rgba(96,58,74,0.10)');
      rg2.addColorStop(0.78, 'rgba(96,58,74,0.05)');
      rg2.addColorStop(1, 'rgba(96,58,74,0)');
      dg.fillStyle = rg2;
      dg.beginPath();
      dg.ellipse(x, y, R * 0.86, R * 0.82, 0, 0, TAU);
      dg.fill();
      dg.restore();
    }
    this.presses += 1;
    // 가루 먼지 — 뽀득 눌린 자리에서 한 번 퍼진다
    const P = PANS[qi];
    for (let i = 0; i < 7; i++) {
      const a = rand(0, TAU), sp = rand(10, 46);
      this.dust.push({
        x: x + Math.cos(a) * R * 0.4, y: y + Math.sin(a) * R * 0.4,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 8,
        r: rand(2, 6), life: 0, max: rand(0.35, 0.75), c: P.crumb,
      });
    }
    this.rings.push({ x, y, r0: R * 0.5, r1: R * 1.9, life: 0, max: 0.42 });
    this._clearCells(x, y, R * 0.8, qi, 0.42);
    if (this.audio) this.audio.shadowTamp(this.barMode ? 0.8 : 1);
    if (this.haptic) this.haptic('press');
    if (this.onAction) this.onAction('press', { x, y, power: 0.7 });
  }

  /* ── 긁기 / 쓸기 ──────────────────────────────────────── */
  _scratch(px, py, x, y, qi) {
    const p = this.pal;
    if (!p) return;
    const brush = !!this.barMode;
    const R = Math.max(7, p.panR * (brush ? 0.105 : 0.055));
    const pg = this.powder.ctx;
    if (pg) {
      pg.save();
      pg.beginPath();
      pg.arc(p.cx, p.cy, p.panR - 1, 0, TAU);
      pg.clip();
      pg.globalCompositeOperation = 'destination-out';
      pg.lineCap = 'round';
      pg.lineJoin = 'round';
      pg.strokeStyle = brush ? 'rgba(0,0,0,.62)' : 'rgba(0,0,0,.94)';
      pg.lineWidth = R * (brush ? 1.5 : 0.95);
      pg.beginPath();
      pg.moveTo(px, py);
      pg.lineTo(x, y);
      pg.stroke();
      pg.strokeStyle = brush ? 'rgba(0,0,0,.40)' : 'rgba(0,0,0,.58)';
      pg.lineWidth = R * (brush ? 0.9 : 0.48);
      pg.stroke();
      // 가장자리 페더 — 지운 자리의 테두리가 종이처럼 서지 않게
      pg.strokeStyle = 'rgba(0,0,0,.16)';
      pg.lineWidth = R * (brush ? 2.3 : 1.6);
      pg.stroke();
      pg.restore();
    }
    const dg = this.dent.ctx;
    if (dg) {
      dg.save();
      dg.beginPath();
      dg.arc(p.cx, p.cy, p.panR - 1, 0, TAU);
      dg.clip();
      dg.globalCompositeOperation = 'destination-out';
      dg.lineCap = 'round';
      dg.lineWidth = R * (brush ? 1.5 : 1.0);
      dg.beginPath();
      dg.moveTo(px, py);
      dg.lineTo(x, y);
      dg.stroke();
      dg.restore();
    }
    this.strokes += 1;
    const P = PANS[qi];
    // 부스러기 — 긁힌 자리에서 가루 조각이 톡톡 (브러시는 더 잘게, 더 많이)
    const n = brush ? 4 : 2;
    for (let i = 0; i < n; i++) {
      this.crumbs.push({
        x: x + rand(-R * 0.5, R * 0.5), y: y + rand(-2, 4),
        vx: rand(-52, 52), vy: rand(-96, -18), r: rand(1.0, brush ? 2.2 : 3.0),
        rot: rand(0, TAU), vr: rand(-8, 8), life: 0, max: rand(0.45, 0.95), c: P.crumb,
      });
    }
    if (this.crumbs.length > 90) this.crumbs.splice(0, this.crumbs.length - 90);
    if (brush) {
      for (let i = 0; i < 2; i++) {
        this.dust.push({
          x: x + rand(-R, R), y: y + rand(-R * 0.4, R * 0.4),
          vx: rand(-16, 16), vy: rand(-30, -6), r: rand(3, 8),
          life: 0, max: rand(0.4, 0.9), c: P.c1,
        });
      }
    }
    if (this.audio && this.t - this.lastSound > (brush ? 0.16 : 0.09)) {
      this.lastSound = this.t;
      if (brush) this.audio.shadowBrush(1);
      else this.audio.waxScrape();
    }
    if (this.haptic && this.strokes % 7 === 0) this.haptic('rub');
    if (this.onAction && this.strokes % 5 === 0) this.onAction('scratch', { x, y, power: brush ? 0.45 : 0.6 });
    this._clearCells(x, y, R, qi, brush ? 0.92 : 0.76);
  }

  _clearCells(x, y, R, qi, amt) {
    const p = this.pal;
    const cells = this.cells[qi];
    if (!p || !cells) return;
    // 칸의 대략적인 경계 상자 (부채꼴이지만 격자는 단순하게)
    /* 칸의 경계 상자 — 팬 원을 십자로 나눈 사분면 그 자체 */
    const ox = p.cx + (qi % 2 ? 0 : -p.panR);
    const oy = p.cy + (qi < 2 ? -p.panR : 0);
    const cw = p.panR / CW;
    const ch = p.panR / CH;
    const cc = (x - ox) / cw;
    const cr = (y - oy) / ch;
    const rc = Math.max(1, R / Math.min(cw, ch));
    for (let r = Math.max(0, Math.floor(cr - rc)); r <= Math.min(CH - 1, Math.ceil(cr + rc)); r++) {
      for (let c = Math.max(0, Math.floor(cc - rc)); c <= Math.min(CW - 1, Math.ceil(cc + rc)); c++) {
        if (Math.hypot(c + 0.5 - cc, r + 0.5 - cr) > rc) continue;
        cells[r * CW + c] = Math.max(0, cells[r * CW + c] - amt);
      }
    }
    let clear = 0;
    for (let i = 0; i < cells.length; i++) if (cells[i] < 0.35) clear += 1;
    const qPct = clear / cells.length;
    let sum = 0;
    for (let i = 0; i < 4; i++) {
      const cs = this.cells[i];
      let cl = 0;
      for (let k = 0; k < cs.length; k++) if (cs[k] < 0.35) cl += 1;
      sum += cl / cs.length;
    }
    this.cleared = sum / 4;
    if (qPct >= 0.72 && !this.stamps[qi]) this._stamp(qi);
    this._hud();
    /* 네 칸 모두 걷어 냈거나(칸마다 72% 표시) 전체 95%면 새 팔레트 */
    if (!this.done && (this.stamps.every(Boolean) || this.cleared >= 0.95)) this._finish();
  }

  /* 한 칸을 다 걷어 내면 반짝 표시 */
  _stamp(qi) {
    this.stamps[qi] = { t: 0 };
    const q = this.quads[qi];
    const p = this.pal;
    for (let i = 0; i < 14; i++) {
      const a = rand(0, TAU);
      this.sparks.push({
        x: q.cx + rand(-p.panR * 0.2, p.panR * 0.2),
        y: q.cy + rand(-p.panR * 0.2, p.panR * 0.2),
        vx: Math.cos(a) * rand(16, 60), vy: Math.sin(a) * rand(16, 60) - 20,
        r: rand(1.8, 4.4), life: 0, max: rand(0.6, 1.2), star: true,
      });
    }
    if (this.audio) this.audio.epopBeep(5 + qi);
    if (this.haptic) this.haptic('tap');
  }

  _finish() {
    this.done = true;
    this.doneT = 0;
    if (this.audio) { this.audio.asmrDone(); this.audio.epopBeep(7); }
    if (this.haptic) this.haptic('reward');
    if (this.onAction) this.onAction('done', { x: this.pal.cx, y: this.pal.cy, power: 1 });
    if (this.onDone) this.onDone({ cleared: 1 });
    for (let i = 0; i < 22; i++) {
      const a = rand(0, TAU);
      this.sparks.push({
        x: this.pal.cx + rand(-this.pal.panR, this.pal.panR),
        y: this.pal.cy + rand(-this.pal.panR, this.pal.panR),
        vx: Math.cos(a) * rand(20, 90), vy: Math.sin(a) * rand(20, 90) - 30,
        r: rand(2, 5), life: 0, max: rand(0.8, 1.6), star: true,
      });
    }
  }

  update(dt) {
    const d = Math.min(0.05, Math.max(0, dt));
    this.t += d;
    for (let i = this.crumbs.length - 1; i >= 0; i--) {
      const s = this.crumbs[i];
      s.life += d;
      s.vy += 900 * d;
      s.x += s.vx * d;
      s.y += s.vy * d;
      s.rot += s.vr * d;
      if (s.life > s.max) this.crumbs.splice(i, 1);
    }
    for (let i = this.dust.length - 1; i >= 0; i--) {
      const s = this.dust[i];
      s.life += d;
      s.x += s.vx * d;
      s.y += s.vy * d;
      s.vx *= 1 - 1.6 * d;
      s.vy *= 1 - 1.2 * d;
      if (s.life > s.max) this.dust.splice(i, 1);
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life += d;
      s.vy += 90 * d;
      s.x += s.vx * d;
      s.y += s.vy * d;
      if (s.life > s.max) this.sparks.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const s = this.rings[i];
      s.life += d;
      if (s.life > s.max) this.rings.splice(i, 1);
    }
    for (let i = 0; i < 4; i++) if (this.stamps[i]) this.stamps[i].t += d;
    if (this.done) {
      this.doneT += d;
      // 다 걷어 내면 잠깐 반짝하고 새 팔레트가 덮인다
      if (this.doneT > 1.7) {
        this.done = false;
        this.doneT = 0;
        this.cells = PANS.map(() => new Float32Array(CW * CH).fill(1));
        this.cleared = 0;
        this.presses = 0;
        this.strokes = 0;
        this.stamps = [null, null, null, null];
        this.crumbs = [];
        this.dust = [];
        this.sparks = [];
        this._paintPowder();
        const dg = this.dent.ctx;
        if (dg) dg.clearRect(0, 0, this.w, this.h);
        this._hud();
        if (this.audio) this.audio.uiPop();
      }
    }
  }

  draw(ctx) {
    const { w, h } = this;
    if (!(w > 4) || !(h > 4) || !this.pal) return;
    if (this.scene.canvas.width > 1) ctx.drawImage(this.scene.canvas, 0, 0, w, h);
    // 파우더 위에 눌린 자리 그늘을 얹는다 (파우더가 불투명하므로 순서가 중요하다)
    if (this.powder.canvas.width > 1) ctx.drawImage(this.powder.canvas, 0, 0, w, h);
    if (this.dent.canvas.width > 1) ctx.drawImage(this.dent.canvas, 0, 0, w, h);
    const p = this.pal;
    this._drawCross(ctx);

    // 눌린 자리에서 퍼지는 링
    for (const s of this.rings) {
      const k = s.life / s.max;
      const rr = s.r0 + (s.r1 - s.r0) * k;
      ctx.save();
      ctx.strokeStyle = `rgba(255,255,255,${(0.42 * (1 - k)).toFixed(2)})`;
      ctx.lineWidth = 2.2 * (1 - k) + 0.4;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, rr, rr * 0.9, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    // 먼지
    for (const s of this.dust) {
      const k = s.life / s.max;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 0.45 * (1 - k));
      ctx.fillStyle = s.c;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * (1 + k * 0.7), 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    // 부스러기
    for (const s of this.crumbs) {
      const k = s.life / s.max;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - k);
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.fillStyle = s.c;
      ctx.beginPath();
      ctx.ellipse(0, 0, s.r * 1.5, s.r * 0.72, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    // 반짝
    for (const s of this.sparks) {
      const k = s.life / s.max;
      star(ctx, s.x, s.y, s.r * (1 - k * 0.3), Math.max(0, 1 - k));
    }
    // 다 걷어 낸 칸의 반짝 표시
    for (let i = 0; i < 4; i++) {
      const st = this.stamps[i];
      if (!st) continue;
      const q = this.quads[i];
      const k = clamp(st.t / 0.6, 0, 1);
      ctx.save();
      ctx.globalAlpha = 0.55 * k;
      star(ctx, q.cx, q.cy, p.panR * 0.13, 0.9);
      ctx.restore();
    }
    // 완료 반짝 — 컴팩트 둘레 링
    if (this.done) {
      const k = clamp(this.doneT / 1.3, 0, 1);
      ctx.save();
      ctx.strokeStyle = `rgba(255,255,255,${(0.9 * (1 - k)).toFixed(2)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.cx, p.cy, p.r * (1 + k * 0.06), 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    this._drawBar(ctx);
  }

  /* 아래 바 — 손가락 / 브러시 */
  _drawBar(ctx) {
    const b = this.bar;
    if (!b || !(b.h > 1)) return;
    ctx.save();
    for (let i = 0; i < 2; i++) {
      const c = this._chipPos(i);
      const on = (i === 0) === (this.barMode === 0);
      const x = c.x - c.w / 2, y = c.y - c.h / 2;
      ctx.beginPath();
      roundRect(ctx, x, y, c.w, c.h, c.h / 2);
      ctx.fillStyle = on ? 'rgba(255,255,255,.98)' : 'rgba(255,255,255,.42)';
      ctx.fill();
      ctx.strokeStyle = on ? 'rgba(214,160,186,.95)' : 'rgba(206,190,220,.5)';
      ctx.lineWidth = on ? 1.8 : 1;
      ctx.stroke();
      // 아이콘 — 손가락 / 브러시
      const ix = x + c.h * 0.52, iy = c.y;
      const s = c.h * 0.30;
      ctx.strokeStyle = on ? '#b8607f' : 'rgba(150,134,166,.85)';
      ctx.fillStyle = ctx.strokeStyle;
      ctx.lineWidth = Math.max(1.2, s * 0.34);
      ctx.lineCap = 'round';
      if (i === 0) {
        ctx.beginPath();
        ctx.moveTo(ix, iy + s);
        ctx.lineTo(ix, iy - s * 0.9);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(ix, iy - s * 1.05, s * 0.36, 0, TAU);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(ix - s * 0.25, iy + s);
        ctx.lineTo(ix - s * 0.25, iy - s * 0.2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(ix - s * 0.25, iy - s * 0.2);
        ctx.quadraticCurveTo(ix - s * 1.0, iy - s * 0.55, ix - s * 1.05, iy + s * 0.35);
        ctx.quadraticCurveTo(ix - s * 0.6, iy + s * 0.85, ix - s * 0.2, iy + s * 0.4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.lineCap = 'butt';
      // 글자
      ctx.fillStyle = on ? '#8f4462' : 'rgba(140,126,158,.9)';
      ctx.font = `700 ${Math.round(c.h * 0.42)}px system-ui,-apple-system,sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(i === 0 ? '손가락' : '브러시', x + c.h * 0.92, c.y + 0.5);
      if (this.barMode === i) {
        // 고른 표시 — 둘레 옅은 광
        ctx.beginPath();
        roundRect(ctx, x - 1, y - 1, c.w + 2, c.h + 2, c.h / 2 + 1);
        ctx.strokeStyle = 'rgba(255,190,214,.5)';
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  /* 회색 십자 — 네 칸을 가르는 테. 파우더 위에 그려야 테가 드러난다 */
  _drawCross(ctx) {
    const p = this.pal;
    if (!p) return;
    const rw = p.rim;
    ctx.save();
    ctx.lineCap = 'round';
    // 테 밑동 그늘 — 파우더가 테에 눌린 자리
    ctx.strokeStyle = 'rgba(120,92,106,0.30)';
    ctx.lineWidth = rw * 1.35;
    ctx.beginPath();
    ctx.moveTo(p.cx - p.panR + rw * 0.4, p.cy);
    ctx.lineTo(p.cx + p.panR - rw * 0.4, p.cy);
    ctx.moveTo(p.cx, p.cy - p.panR + rw * 0.4);
    ctx.lineTo(p.cx, p.cy + p.panR - rw * 0.4);
    ctx.stroke();
    // 테 본체 — 위에서 본 금속
    ctx.strokeStyle = '#9a97a3';
    ctx.lineWidth = rw;
    ctx.beginPath();
    ctx.moveTo(p.cx - p.panR + rw * 0.4, p.cy);
    ctx.lineTo(p.cx + p.panR - rw * 0.4, p.cy);
    ctx.moveTo(p.cx, p.cy - p.panR + rw * 0.4);
    ctx.lineTo(p.cx, p.cy + p.panR - rw * 0.4);
    ctx.stroke();
    // 위쪽 하이라이트
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = Math.max(1, rw * 0.24);
    ctx.beginPath();
    ctx.moveTo(p.cx - p.panR + rw * 0.5, p.cy - rw * 0.26);
    ctx.lineTo(p.cx + p.panR - rw * 0.5, p.cy - rw * 0.26);
    ctx.moveTo(p.cx - rw * 0.26, p.cy - p.panR + rw * 0.5);
    ctx.lineTo(p.cx - rw * 0.26, p.cy + p.panR - rw * 0.5);
    ctx.stroke();
    // 가운데 — 테가 만나는 작은 원
    ctx.beginPath();
    ctx.arc(p.cx, p.cy, rw * 0.62, 0, TAU);
    ctx.fillStyle = '#a5a2ae';
    ctx.fill();
    ctx.restore();
  }

  /* 검증용 — 레이어가 실제로 칠해졌는지 픽셀로 확인 */
  _sample() {
    const out = {};
    for (const [k, lay] of [['powder', this.powder], ['dent', this.dent]]) {
      try {
        const c = lay.canvas;
        const ctx = lay.ctx;
        const d = ctx.getImageData(0, 0, c.width, c.height).data;
        let n = 0;
        for (let i = 3; i < d.length; i += 4 * 97) if (d[i] > 4) n++;
        out[k] = { w: c.width, h: c.height, scale: lay.scale, hits: n };
      } catch (e) { out[k] = { err: String(e) }; }
    }
    return out;
  }

  debug() {
    const q = this.cells.map((cs) => {
      let cl = 0;
      for (let i = 0; i < cs.length; i++) if (cs[i] < 0.35) cl += 1;
      return Math.round((cl / cs.length) * 100);
    });
    return {
      type: this.type, pct: Math.round(this.cleared * 100),
      presses: this.presses, strokes: this.strokes, moves: this.moves || 0,
      active: this.active.size,
      quads: q, mode: this.barMode ? 'brush' : 'finger',
      crumbs: this.crumbs.length, dust: this.dust.length, sparks: this.sparks.length,
      done: this.done, canvas: [Math.round(this.w), Math.round(this.h)],
      pal: this.pal ? [Math.round(this.pal.cx), Math.round(this.pal.cy), Math.round(this.pal.r)] : null,
      chips: [this._chipPos(0), this._chipPos(1)].map((c) => [Math.round(c.x), Math.round(c.y), Math.round(c.w), Math.round(c.h)]),
      layers: this._sample(),
    };
  }
}

function star(ctx, x, y, r, a) {
  if (!(r > 0)) return;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, a));
  ctx.fillStyle = 'rgba(255,247,214,.95)';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * TAU - Math.PI / 2;
    const rr = i % 2 ? r * 0.34 : r;
    ctx[i === 0 ? 'moveTo' : 'lineTo'](x + Math.cos(ang) * rr, y + Math.sin(ang) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
