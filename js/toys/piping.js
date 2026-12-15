/* piping.js — v1.8.0 새 장난감 「짤주머니 짜기」
   짤주머니 끝에서 크림이 쭉 — 손가락을 끌면 크림 선이 따라 그려지고, 잠깐 멈추면 도톰하게 쌓인다.
   · 색 4종(딸기·민트·라벤더·바닐라), 굵기 2단(보통·굵게) — 아래 버튼으로 고른다.
   · 톡 누르면 크림 한 송이(로제트)가 짜인다. 리셋으로 판을 새로. */

import { clamp, rand, softShadow, createLayer, resizeLayer, mulberry, roundRect } from '../draw.js';

const TAU = Math.PI * 2;

const CREAMS = [
  { id: 'straw', name: '딸기', light: '#fff0f4', main: '#ffc2d6', deep: '#f395b6' },
  { id: 'mint', name: '민트', light: '#f1fffa', main: '#b8efdb', deep: '#7fd2b6' },
  { id: 'lav', name: '라벤더', light: '#f6f1ff', main: '#d6c4f7', deep: '#b198e6' },
  { id: 'van', name: '바닐라', light: '#fffdf2', main: '#ffeeb8', deep: '#e8cf80' },
];

export class Piping {
  constructor({ audio = null, haptic = null, onAction = null, onHud = null, onDone = null } = {}) {
    this.type = 'piping';
    this.name = '짤주머니 짜기';
    this.audio = audio;
    this.haptic = haptic;
    this.onAction = onAction;
    this.onHud = onHud;
    this.onDone = onDone;
    this.w = 0;
    this.h = 0;
    this.scene = createLayer();
    this.cream = createLayer();
    this.baseKey = '';
    this.active = new Map();
    this.reset();
  }

  reset() {
    this.active.clear();
    this.t = 0;
    this.lines = 0;
    this.roses = 0;
    this.color = 0;
    this.pinned = -1;           // 색을 직접 고르기 전에는 줄마다 색이 바뀐다
    this.thick = 0;             // 0 보통 · 1 굵게
    this.stroke = null;
    this.lastSound = -9;
    this.blobs = [];
    this.rndSeed = (Math.random() * 9999) | 0;
    this._layout();
    this.baseKey = '';
    this._paintScene();
    this._paintCream();
    this._hud();
  }

  _layout() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20)) {
      this.board = { x: 0, y: 0, w: 1, h: 1, r: 8 };
      this.bar = { y: 0, h: 1 };
      return;
    }
    const padTop = Math.max(44, h * 0.085);
    const pad = clamp(Math.min(w, h) * 0.05, 10, 22);
    const barH = Math.max(62, h * 0.105);
    const bh = h - padTop - pad * 0.8 - barH;
    this.board = { x: pad, y: padTop + pad * 0.4, w: w - pad * 2, h: bh, r: Math.min(26, w * 0.06) };
    this.bar = { y: h - barH, h: barH };
  }

  resize(w, h) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this._layout();
    this.baseKey = '';
    this._paintScene();
    this._paintCream();
    this._hud();
  }

  _dpr() { return Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2); }

  _hud() {
    if (typeof this.onHud === 'function') {
      this.onHud({
        kind: 'piping', score: this.lines, unit: '줄', combo: 0, hearts: null,
        meta: `${CREAMS[this.color].name} 크림 · ${this.thick ? '굵게' : '보통'} · ${this.lines}줄 짰어요`,
      });
    }
  }

  _paintScene() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20) || !this.board) return;
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key === this.baseKey) return;
    this.baseKey = key;
    const g = resizeLayer(this.scene, w, h, this._dpr());
    const bg = g.createLinearGradient(0, 0, w * 0.45, h);
    bg.addColorStop(0, '#fff6fb');
    bg.addColorStop(0.5, '#f7f2ff');
    bg.addColorStop(1, '#eef8f7');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    const b = this.board;
    const rnd = mulberry(this.rndSeed);
    // 케이크 보드 — 파스텔 접시 판
    softShadow(g, b.x + b.w / 2, b.y + b.h * 0.99, b.w * 0.52, b.h * 0.04, 0.20);
    const board = g.createLinearGradient(b.x, b.y, b.x + b.w * 0.2, b.y + b.h);
    board.addColorStop(0, '#ffffff');
    board.addColorStop(0.55, '#fbf7ff');
    board.addColorStop(1, '#efe9fa');
    g.fillStyle = board;
    roundRect(g, b.x, b.y, b.w, b.h, b.r);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.98)';
    g.lineWidth = Math.max(1.8, b.w * 0.008);
    roundRect(g, b.x, b.y, b.w, b.h, b.r);
    g.stroke();
    // 판 위 아주 옅은 결
    g.save();
    roundRect(g, b.x, b.y, b.w, b.h, b.r);
    g.clip();
    for (let i = 0; i < 7; i++) {
      g.strokeStyle = `rgba(196,182,220,${(0.05 + rnd() * 0.05).toFixed(2)})`;
      g.lineWidth = 1;
      const y0 = b.y + b.h * (i / 7);
      g.beginPath();
      g.moveTo(b.x, y0);
      g.bezierCurveTo(b.x + b.w * 0.3, y0 - 8, b.x + b.w * 0.7, y0 + 10, b.x + b.w, y0 - 2);
      g.stroke();
    }
    g.restore();

    // 아래 컨트롤 바 바탕
    g.fillStyle = 'rgba(255,255,255,.72)';
    roundRect(g, 0, this.bar.y, w, this.bar.h + 2, 0);
    g.fill();
    g.strokeStyle = 'rgba(206,190,232,.35)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(0, this.bar.y);
    g.lineTo(w, this.bar.y);
    g.stroke();
  }

  _paintCream() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20)) return;
    const g = resizeLayer(this.cream, w, h, this._dpr());
    g.clearRect(0, 0, w, h);
  }

  /* 색·굵기 버튼 자리 — 그리기와 입력이 같은 식을 쓴다 */
  _dotPos(i) {
    const b = this.bar;
    const n = CREAMS.length;
    const gap = Math.min(46, (this.w - 120) / n);
    const total = gap * (n - 1);
    const x0 = this.w / 2 - total / 2 - Math.min(52, this.w * 0.13);
    return { x: x0 + gap * i, y: b.y + b.h * 0.44, r: Math.min(13, gap * 0.32) };
  }

  _thickPos(i) {
    const b = this.bar;
    return { x: this.w - Math.min(46, this.w * 0.10) - i * Math.min(42, this.w * 0.095), y: b.y + b.h * 0.44, r: Math.min(15, this.w * 0.040) };
  }

  _inBar(x, y) {
    return this.bar && y >= this.bar.y - 6;
  }

  pointerDown(id, x, y) {
    if (this._inBar(x, y)) {
      // 아래 바 — 색·굵기 고르기
      for (let i = 0; i < CREAMS.length; i++) {
        const p = this._dotPos(i);
        if (Math.hypot(x - p.x, y - p.y) < p.r * 1.7) {
          this.color = i;
          this.pinned = i;
          if (this.audio) this.audio.uiTap();
          if (this.haptic) this.haptic('tap');
          this._hud();
          return true;
        }
      }
      for (let i = 0; i < 2; i++) {
        const p = this._thickPos(i);
        if (Math.hypot(x - p.x, y - p.y) < p.r * 1.7) {
          this.thick = i === 0 ? 1 : 0;
          if (this.audio) this.audio.uiTap();
          if (this.haptic) this.haptic('tap');
          this._hud();
          return true;
        }
      }
      return false;
    }
    if (this.pinned < 0) this.color = (this.color + 1) % CREAMS.length;
    this._hud();
    this.active.set(id, { x, y, last: this.t, dist: 0 });
    this.stroke = { color: this.color, thick: this.thick, pts: [{ x, y, w: this._width(0) }] };
    if (this.audio) this.audio.creamSquirt(0.6);
    if (this.haptic) this.haptic('press');
    return true;
  }

  pointerMove(id, x, y) {
    const p = this.active.get(id);
    if (!p) return false;
    const px = p.x, py = p.y;
    const d = Math.hypot(x - px, y - py);
    if (d < 1.6) return false;
    const now = this.t;
    const speed = d / Math.max(0.016, now - p.last);
    p.x = x; p.y = y;
    p.last = now;
    p.dist += d;
    const wdt = this._width(speed);
    this.stroke.pts.push({ x, y, w: wdt });
    if (this.stroke.pts.length > 900) this.stroke.pts.splice(0, 300);
    if (this.audio && this.t - this.lastSound > 0.10) {
      this.lastSound = this.t;
      this.audio.creamSquirt(clamp(0.5 + wdt / 40, 0.5, 1.2));
    }
    if (this.haptic && Math.random() > 0.7) this.haptic('drag');
    if (this.onAction) this.onAction('squeeze', { x, y, power: clamp(wdt / 34, 0.3, 1) });
    return true;
  }

  pointerUp(id) {
    const p = this.active.get(id);
    const had = this.active.delete(id);
    if (had && p) {
      if (this.stroke) {
        if (p.dist > 18) this._paintPath(this.cream.ctx, this.stroke);
        else this._rose(p.x, p.y);
      }
      this.lines += 1;
      this._hud();
      if (this.audio) this.audio.uiPop();
      if (this.haptic) this.haptic('release');
    }
    this.stroke = null;
    return had;
  }

  /** 굵기 — 천천히 그으면 도톰, 빠르면 가늘게 (버튼으로 기본 굵기 바꿈) */
  _width(speed) {
    const base = this.thick ? 40 : 32;
    return clamp(base - clamp(speed * 1.0, 0, 9) + this._wobble(), 18, 46);
  }

  _wobble() { return Math.sin(this.t * 9) * 1.2; }

  /** 크림 한 점 — 원형 테두리 + 하이라이트 */
  _blob(g, x, y, r, ci) {
    const c = CREAMS[ci];
    const gr = g.createRadialGradient(x - r * 0.34, y - r * 0.40, r * 0.1, x, y, r * 1.06);
    gr.addColorStop(0, '#ffffff');
    gr.addColorStop(0.34, c.light);
    gr.addColorStop(0.78, c.main);
    gr.addColorStop(1, c.deep);
    g.fillStyle = gr;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.55)';
    g.lineWidth = Math.max(0.8, r * 0.10);
    g.beginPath();
    g.arc(x, y, r * 0.94, 0.2, Math.PI - 0.2);
    g.stroke();
  }

  /** 한 줄의 크림 — 점을 이어 곡선으로, 튜브처럼 (점마다 칠하면 구슬처럼 보인다) */
  _paintPath(g, stroke) {
    if (!g || !stroke || !stroke.pts.length) return;
    const pts = stroke.pts;
    const c = CREAMS[stroke.color];
    const w = pts[pts.length - 1].w || 20;
    const path = () => {
      g.beginPath();
      if (pts.length < 3) {
        g.moveTo(pts[0].x, pts[0].y);
        g.lineTo(pts[pts.length - 1].x + 0.1, pts[pts.length - 1].y + 0.1);
        return;
      }
      g.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i].x + pts[i + 1].x) / 2;
        const my = (pts[i].y + pts[i + 1].y) / 2;
        g.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
      }
      const last = pts[pts.length - 1];
      g.lineTo(last.x, last.y);
    };
    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    // 바닥 그림자
    g.save();
    g.translate(0, w * 0.16);
    g.strokeStyle = 'rgba(150,126,172,.20)';
    g.lineWidth = w;
    path();
    g.stroke();
    g.restore();
    // 크림 본체
    g.strokeStyle = c.main;
    g.lineWidth = w;
    path();
    g.stroke();
    // 위쪽 하이라이트 — 튜브의 빛
    g.save();
    g.translate(-w * 0.04, -w * 0.22);
    g.strokeStyle = c.light;
    g.globalAlpha = 0.85;
    g.lineWidth = w * 0.34;
    path();
    g.stroke();
    g.restore();
    // 아래쪽 결
    g.save();
    g.translate(0, w * 0.26);
    g.strokeStyle = c.deep;
    g.globalAlpha = 0.35;
    g.lineWidth = w * 0.20;
    path();
    g.stroke();
    g.restore();
    // 짜낸 결 — 튜브를 가로지르는 둥근 마디
    let acc = 0;
    let nextAt = Math.max(7, w * 0.72);
    g.save();
    g.strokeStyle = c.deep;
    g.globalAlpha = 0.30;
    g.lineWidth = Math.max(1, w * 0.13);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b2 = pts[i];
      const d = Math.hypot(b2.x - a.x, b2.y - a.y);
      acc += d;
      if (acc < nextAt) continue;
      acc = 0;
      nextAt = Math.max(7, w * (0.62 + Math.random() * 0.3));
      const ang = Math.atan2(b2.y - a.y, b2.x - a.x) + Math.PI / 2;
      g.beginPath();
      g.moveTo(b2.x - Math.cos(ang) * w * 0.34, b2.y - Math.sin(ang) * w * 0.34);
      g.quadraticCurveTo(b2.x + Math.cos(ang + Math.PI / 2) * w * 0.06, b2.y + Math.sin(ang + Math.PI / 2) * w * 0.06,
        b2.x + Math.cos(ang) * w * 0.34, b2.y + Math.sin(ang) * w * 0.34);
      g.stroke();
    }
    g.restore();
    // 시작·끝 동그란 마감
    if (pts.length < 6) this._blob(g, pts[0].x, pts[0].y, w * 0.5, stroke.color);
    g.restore();
  }

  /** 톡 누르면 크림 한 송이 — 소용돌이 */
  _rose(x, y) {
    const g = this.cream.ctx;
    if (!g) return;
    const ci = this.color;
    const R = this.thick ? 20 : 15;
    g.save();
    softShadow(g, x, y + R * 0.3, R * 1.1, R * 0.5, 0.16);
    this._blob(g, x, y, R * 0.86, ci);
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + i * (TAU / 3) + this.t * 0.3;
      const rr = R * (0.52 - i * 0.10);
      const cx = x + Math.cos(a) * rr;
      const cy = y + Math.sin(a) * rr;
      this._blob(g, cx, cy, R * (0.34 - i * 0.06), ci);
    }
    g.restore();
    this.roses += 1;
    if (this.audio) this.audio.creamSquirt(0.7);
    if (this.haptic) this.haptic('press');
    if (this.onAction) this.onAction('squeeze', { x, y, power: 0.7 });
  }

  update(dt) {
    const d = Math.min(0.05, Math.max(0, dt));
    this.t += d;
    for (let i = this.blobs.length - 1; i >= 0; i--) {
      const b = this.blobs[i];
      b.life += d;
      if (b.life > b.max) this.blobs.splice(i, 1);
    }
  }

  draw(ctx) {
    const { w, h } = this;
    if (!(w > 4) || !(h > 4)) return;
    if (this.scene.canvas.width > 1) ctx.drawImage(this.scene.canvas, 0, 0, w, h);
    if (this.cream.canvas.width > 1) ctx.drawImage(this.cream.canvas, 0, 0, w, h);
    // 지금 짜고 있는 줄 — 레이어에 굽지 않고 매 프레임 그린다 (끊김 없는 곡선)
    if (this.stroke && this.stroke.pts.length) this._paintPath(ctx, this.stroke);
    this._drawBag(ctx);
    this._drawBar(ctx);
  }

  _drawBag(ctx) {
    const p = this.active.values().next().value;
    if (!p) return;
    const s = Math.max(30, Math.min(this.w, this.h) * 0.14);
    ctx.save();
    ctx.translate(p.x + s * 0.55, p.y - s * 0.62);
    ctx.rotate(0.5);
    // 짤주머니 천 — 하늘색 삼각 천
    const g = ctx.createLinearGradient(-s * 0.5, -s * 0.7, s * 0.4, s * 0.4);
    g.addColorStop(0, '#e8f4ff');
    g.addColorStop(0.6, '#cfe8fb');
    g.addColorStop(1, '#b2d4f0');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-s * 0.52, -s * 0.72);
    ctx.lineTo(s * 0.44, -s * 0.30);
    ctx.lineTo(s * 0.10, s * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.9)';
    ctx.lineWidth = Math.max(1.2, s * 0.035);
    ctx.stroke();
    // 주름
    ctx.strokeStyle = 'rgba(255,255,255,.55)';
    ctx.lineWidth = Math.max(1, s * 0.025);
    for (let i = 1; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(-s * 0.52 + i * s * 0.2, -s * 0.72 + i * s * 0.18);
      ctx.lineTo(s * 0.20 - i * s * 0.05, -s * 0.34 + i * s * 0.22);
      ctx.stroke();
    }
    // 은색 노즐
    const nz = ctx.createLinearGradient(0, s * 0.3, s * 0.2, s * 0.7);
    nz.addColorStop(0, '#ffffff');
    nz.addColorStop(0.5, '#e2e9f2');
    nz.addColorStop(1, '#c2cfe0');
    ctx.fillStyle = nz;
    ctx.beginPath();
    ctx.moveTo(s * 0.04, s * 0.36);
    ctx.lineTo(s * 0.20, s * 0.38);
    ctx.lineTo(s * 0.12, s * 0.66);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(180,194,214,.9)';
    ctx.lineWidth = Math.max(0.8, s * 0.02);
    ctx.stroke();
    ctx.restore();
  }

  _drawBar(ctx) {
    const b = this.bar;
    if (!b || !(this.w > 20)) return;
    ctx.save();
    // 색 고르기
    for (let i = 0; i < CREAMS.length; i++) {
      const p = this._dotPos(i);
      const c = CREAMS[i];
      const on = i === this.color;
      if (on) {
        ctx.strokeStyle = 'rgba(150,120,180,.55)';
        ctx.lineWidth = Math.max(1.6, p.r * 0.20);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 1.30, 0, TAU);
        ctx.stroke();
      }
      const g = ctx.createRadialGradient(p.x - p.r * 0.3, p.y - p.r * 0.35, 1, p.x, p.y, p.r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.5, c.main);
      g.addColorStop(1, c.deep);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.9)';
      ctx.lineWidth = Math.max(1, p.r * 0.16);
      ctx.stroke();
    }
    // 굵기
    for (let i = 0; i < 2; i++) {
      const p = this._thickPos(i);
      const thick = i === 0;
      const on = (this.thick === 1) === thick;
      ctx.fillStyle = on ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.55)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = on ? 'rgba(150,120,180,.55)' : 'rgba(180,164,204,.35)';
      ctx.lineWidth = Math.max(1.2, p.r * 0.14);
      ctx.stroke();
      // 굵기 표시 — 가는 짜기 / 굵은 짜기 (점 크기로)
      const rr = thick ? p.r * 0.56 : p.r * 0.28;
      ctx.fillStyle = on ? 'rgba(120,96,150,.80)' : 'rgba(150,134,176,.55)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, rr, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  debug() {
    return {
      type: this.type, lines: this.lines, roses: this.roses, color: CREAMS[this.color].id,
      thick: this.thick, squeezing: this.active.size > 0,
      pts: this.stroke ? this.stroke.pts.length : 0,
      active: this.active.size, canvas: [Math.round(this.w), Math.round(this.h)],
    };
  }
}
