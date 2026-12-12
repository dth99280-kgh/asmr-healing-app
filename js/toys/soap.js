/* soap.js — 비누 자르기: 칼날이 지나가며 얇은 조각이 밀려 나오고 부스러기가 쌓인다 */

import { roundRect, softShadow, rgba, shade, clamp, rand } from '../draw.js';
import { emit } from './act.js';

export const SOAP_THEMES = [
  {
    id: 'milk', name: '우유 비누', swatch: 'linear-gradient(150deg,#ffffff,#f7efe4)',
    top1: '#ffffff', top2: '#fdf8f1', top3: '#f5ece0', wall: '#ece2d4', deep: '#cdbca6',
    curl: '#fffdf9', crumb: '#f4e9d9', ink: '#b3a08a', label: '#faf2e6',
  },
  {
    id: 'lavender', name: '라벤더 비누', swatch: 'linear-gradient(150deg,#faf7ff,#d5c8f5)',
    top1: '#fdfbff', top2: '#efe8fe', top3: '#ddd0f7', wall: '#cbbbf0', deep: '#a992d8',
    curl: '#fbf7ff', crumb: '#e2d8f8', label: '#efe6fd',
  },
  {
    id: 'mint', name: '민트 비누', swatch: 'linear-gradient(150deg,#f2fffb,#b4e8d6)',
    top1: '#fbfffd', top2: '#dcf7ec', top3: '#b9e7d6', wall: '#9bd3c0', deep: '#79b5a2',
    curl: '#f7fffc', crumb: '#cfeee1', label: '#e4f7ef',
  },
  {
    id: 'peach', name: '복숭아 비누', swatch: 'linear-gradient(150deg,#fff6f1,#ffcfb8)',
    top1: '#fffcf9', top2: '#ffe8db', top3: '#ffcdb6', wall: '#f0b199', deep: '#cf8f77',
    curl: '#fffaf6', crumb: '#ffe0cf', label: '#ffe9dd',
  },
  /* v1.3.6 — 이름 붙은 디자인 */
  {
    id: 'milkbar', name: '우유비누', swatch: 'linear-gradient(150deg,#ffffff,#f2e6d4)',
    top1: '#ffffff', top2: '#fdf6ec', top3: '#f2e6d4', wall: '#e6d8c2', deep: '#c6b294',
    curl: '#fffdf8', crumb: '#f2e8d8', ink: '#a8987f', label: '#f8efe0', gloss: 1.15,
  },
  {
    id: 'greentea', name: '녹차 비누', swatch: 'linear-gradient(150deg,#f8fffa,#b9dcc0)',
    top1: '#f9fffb', top2: '#dff2e2', top3: '#b9dcc0', wall: '#9cc9a6', deep: '#79a684',
    curl: '#f6fdf8', crumb: '#d4ecda', ink: '#7f9c86', label: '#e8f6ec', gloss: 1.05,
  },
  {
    id: 'goldmocha', name: '황금 모카', swatch: 'linear-gradient(150deg,#fffbf2,#ddbd90)',
    top1: '#fffcf5', top2: '#f4e2c4', top3: '#ddbd90', wall: '#cda97a', deep: '#a8845a',
    curl: '#fff9ef', crumb: '#ecd9bb', ink: '#94744c', label: '#f7ecd8', gloss: 0.95,
  },
];

const TAU = Math.PI * 2;

/* 준비 대기(v1.3.4) — 다 닳은 뒤 새 비누까지 0.6초(v1.3.3은 1.5초) */
const GONE_WAIT = 0.6;

export class Soap {
  constructor({ audio = null, haptic = null, onAction = null, theme = 0, idle = false } = {}) {
    this.type = 'soap';
    this.themes = SOAP_THEMES;
    this.themePanelLabel = '비누 색';
    this.audio = audio;
    this.haptic = haptic;
    this.onAction = onAction;
    this.idle = idle;
    this.theme = ((theme % SOAP_THEMES.length) + SOAP_THEMES.length) % SOAP_THEMES.length;
    this.t = 0;
    this.w = 0;
    this.h = 0;
    this.bar = null;
    this.floorY = 0;
    this.slices = [];
    this.crumbs = [];
    this.bladeX = null;
    this.cutting = false;
    this.cutAcc = 0;
    this.shaves = 0;
    this.pressCount = 0;
    this.thickness = 1;
    this.phase = 'bar';
    this.goneT = 0;
    this.barId = 1;
    this.lastSliceSfx = 0;
    this.glow = 0;
  }

  get themeInfo() { return SOAP_THEMES[this.theme]; }

  setTheme(i) {
    this.theme = ((i % SOAP_THEMES.length) + SOAP_THEMES.length) % SOAP_THEMES.length;
  }

  /* ── 배치 ───────────────────────────────────────── */
  layout(w, h) {
    this.w = w; this.h = h;
    const bw = Math.min(w * 0.72, h * 0.50);
    const bh = bw * 0.40;
    const wall = bh * 0.24;
    const cx = w / 2;
    const cy = h * 0.40;
    this.bar = {
      x: cx - bw / 2, y: cy - bh / 2, w: bw, h: bh, wall,
      cx, cy,
    };
    this.floorY = Math.min(h - 26, cy + bh * 0.62 + wall + h * 0.30);
  }
  resize(w, h) { this.layout(w, h); }

  _inBar(x, y) {
    const b = this.bar;
    if (!b) return false;
    return x > b.x - b.w * 0.12 && x < b.x + b.w * 1.12
      && y > b.y - b.h * 0.55 && y < b.y + b.h + b.wall + b.h * 0.4;
  }

  /* ── 입력 ───────────────────────────────────────── */
  pointerDown(id, x, y) {
    // 대기 중 탭 — 기다리지 않고 새 비누를 바로 준다
    if (this.phase === 'gone') { this._newBar(); return true; }
    if (this.phase !== 'bar') return false;
    if (!this._inBar(x, y)) return false;
    this.cutting = true;
    this.bladeX = clamp(x, this.bar.x + this.bar.w * 0.06, this.bar.x + this.bar.w * 0.94);
    this.cutAcc = 0;
    this.pressCount++;
    if (!this.idle) { this.audio?.soapSlice(); this.haptic?.('press'); }
    return true;
  }

  pointerMove(id, x, y) {
    if (!this.cutting) return false;
    const prevX = this.bladeX;
    this.bladeX = clamp(x, this.bar.x + this.bar.w * 0.04, this.bar.x + this.bar.w * 0.96);
    const dx = Math.abs(this.bladeX - prevX);
    this.cutAcc += dx;
    const step = Math.max(10, this.bar.w * 0.055);
    while (this.cutAcc >= step) {
      this.cutAcc -= step;
      this._shave(prevX < this.bladeX ? 1 : -1);
    }
    return true;
  }

  pointerUp(id) {
    if (!this.cutting) return false;
    this.cutting = false;
    this.bladeX = null;
    if (!this.idle) this.haptic?.('release');
    emit(this, 'sliceEnd', { x: this.bar ? this.bar.cx : this.w / 2, y: this.bar ? this.bar.y + this.bar.h * 0.4 : this.h / 2, power: 0.4 });
    return true;
  }

  cancelAll() { this.cutting = false; this.bladeX = null; this.cutAcc = 0; }

  /** 얇은 비누 조각 하나가 밀려 나온다 */
  _shave(dir = 1) {
    if (this.phase !== 'bar') return;
    const b = this.bar;
    const T = this.themeInfo;
    const r = b.h * (0.19 + Math.random() * 0.08);
    // 조각은 비누 가운데 쪽으로 밀려나 바닥에 쌓인다
    const toward = this.bladeX > b.cx ? -1 : 1;
    const x = clamp(this.bladeX + toward * r * 0.45, b.x + 6, b.x + b.w - 6);
    const y = b.y + b.h * (0.14 + Math.random() * 0.46);

    this.slices.push({
      x, y,
      vx: toward * rand(16, 46) + rand(-8, 8),
      vy: rand(-90, -20),
      rot: rand(-0.6, 0.6),
      vr: dir * rand(2.5, 7),
      r,
      rb: r * (0.52 + Math.random() * 0.22),
      th: r * (0.44 + Math.random() * 0.12),
      rest: false,
      born: this.t,
    });
    if (this.slices.length > 22) this.slices.shift();

    for (let i = 0; i < 3; i++) {
      this.crumbs.push({
        x: x + rand(-r * 0.5, r * 0.5),
        y: y + rand(-r * 0.4, r * 0.4),
        vx: dir * rand(10, 70) + rand(-25, 25),
        vy: rand(-80, -10),
        r: rand(1.1, 2.6),
        life: 1,
      });
    }

    this.thickness = Math.max(0, this.thickness - 0.031);
    this.shaves++;

    if (!this.idle) {
      const now = this.t;
      if (now - this.lastSliceSfx > 0.05) {
        this.lastSliceSfx = now;
        this.audio?.soapSlice();
        this.haptic?.('slice');
        emit(this, 'slice', { x: this.bladeX || b.cx, y: b.y + b.h * 0.4, power: 0.7 });
      }
    }

    if (this.thickness <= 0.04) {
      this.phase = 'gone';
      this.goneT = 0;
      this.cutting = false;
      this.bladeX = null;
      if (!this.idle) this.audio?.soapCrumble();
    }
  }

  reset() {
    this.cancelAll();
    this.slices = [];
    this.crumbs = [];
    this.shaves = 0;
    this.thickness = 1;
    this.phase = 'bar';
    this.goneT = 0;
    this.barId++;
  }

  _newBar() {
    this.slices = [];
    this.crumbs = [];
    this.shaves = 0;
    this.thickness = 1;
    this.phase = 'bar';
    this.goneT = 0;
    this.barId++;
    if (!this.idle) this.audio?.uiPop?.();
  }

  /* ── 물리 ───────────────────────────────────────── */
  update(dt) {
    dt = Math.min(dt, 0.034);
    this.t += dt;
    this.glow += ((this.cutting ? 1 : 0) - this.glow) * Math.min(1, dt * 9);

    for (const s of this.slices) {
      if (s.rest) continue;
      s.vy += 780 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.rot += s.vr * dt;
      if (s.x < 10) { s.x = 10; s.vx = Math.abs(s.vx) * 0.4; }
      if (s.x > this.w - 10) { s.x = this.w - 10; s.vx = -Math.abs(s.vx) * 0.4; }

      const floor = this.floorY - (s.r * 0.55);
      if (s.y >= floor) {
        s.y = floor;
        if (Math.abs(s.vy) > 90) {
          s.vy *= -0.28;
          s.vx *= 0.5;
          s.vr *= 0.5;
        } else {
          s.vy = 0;
          s.vx *= 0.72;
          s.vr *= 0.72;
          if (Math.abs(s.vx) < 6) {
            s.rest = true;
            s.vx = 0;
            s.vr = 0;
            s.rot = rand(-0.35, 0.35) + (Math.random() < 0.5 ? 0 : Math.PI);
            s.rx = this.bar.cx + rand(-this.bar.w * 0.42, this.bar.w * 0.42);
            s.ry = floor + rand(-2, 2);
            s.x = s.rx;
            s.y = s.ry;
          }
        }
      }
    }

    for (const c of this.crumbs) {
      c.vy += 900 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.life -= dt * 0.7;
      if (c.y > this.floorY + 4) { c.y = this.floorY + 4; c.vy = 0; c.vx *= 0.6; }
    }
    this.crumbs = this.crumbs.filter((c) => c.life > 0);

    if (this.phase === 'gone') {
      this.goneT += dt;
      if (this.goneT > GONE_WAIT) this._newBar();
    }
  }

  /* ── 렌더 ───────────────────────────────────────── */
  draw(ctx) {
    const b = this.bar;
    if (!b) return;
    const T = this.themeInfo;

    if (this.phase !== 'bar') {
      // 비누가 다 닳았을 때 — 부스러기 자리만 남는다
      softShadow(ctx, b.cx, b.y + b.h + b.wall + 8, b.w * 0.4, 14, 0.10);
    } else {
      const shrink = 1 - (1 - this.thickness) * 0.30;
      const bw = b.w * (0.72 + shrink * 0.28);
      const bh = b.h * (0.55 + shrink * 0.45);
      const x = b.cx - bw / 2;
      const y = b.y + (b.h - bh) * 0.5;
      const wall = b.wall * (0.4 + shrink * 0.6);

      // 바닥 그림자
      softShadow(ctx, b.cx, y + bh + wall + 14, bw * 0.44, 18, 0.19);

      // 앞면(두께)
      const wg = ctx.createLinearGradient(x, y + bh * 0.55, x, y + bh + wall);
      wg.addColorStop(0, T.wall);
      wg.addColorStop(1, shade(T.wall, -0.10));
      ctx.fillStyle = wg;
      roundRect(ctx, x, y + bh * 0.55, bw, bh * 0.45 + wall, bh * 0.30);
      ctx.fill();

      // 윗면
      const tg = ctx.createLinearGradient(x, y, x + bw * 0.35, y + bh);
      tg.addColorStop(0, T.top1);
      tg.addColorStop(0.45, T.top2);
      tg.addColorStop(1, T.top3);
      ctx.fillStyle = tg;
      roundRect(ctx, x, y, bw, bh, bh * 0.34);
      ctx.fill();

      // 윗면 광택 · 비눗기
      ctx.save();
      roundRect(ctx, x, y, bw, bh, bh * 0.34);
      ctx.clip();
      const sheen = ctx.createLinearGradient(x, y, x + bw * 0.55, y + bh);
      sheen.addColorStop(0, 'rgba(255,255,255,0.9)');
      sheen.addColorStop(0.42, 'rgba(255,255,255,0.12)');
      sheen.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(x, y, bw, bh);
      // 오른쪽 아래 그늘
      const gs = ctx.createLinearGradient(x, y + bh * 0.4, x, y + bh);
      gs.addColorStop(0, rgba(T.deep, 0));
      gs.addColorStop(1, rgba(T.deep, 0.12));
      ctx.fillStyle = gs;
      ctx.fillRect(x, y + bh * 0.4, bw, bh * 0.6);
      // 자른 자리(왼쪽)의 단면
      if (this.thickness < 0.98) {
        const cutW = (1 - this.thickness) * bw * 0.3;
        const cg = ctx.createLinearGradient(x + bw - cutW, y, x + bw, y);
        cg.addColorStop(0, rgba(T.deep, 0));
        cg.addColorStop(1, rgba(T.deep, 0.30));
        ctx.fillStyle = cg;
        ctx.fillRect(x + bw - cutW, y, cutW, bh);
      }
      ctx.restore();

      // 테두리
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1.5;
      roundRect(ctx, x + 0.8, y + 0.8, bw - 1.6, bh - 1.6, bh * 0.34);
      ctx.stroke();

      // 가운데 각인
      ctx.save();
      const lw = bw * 0.34, lh = bh * 0.30;
      ctx.fillStyle = rgba(T.deep, 0.10);
      ctx.beginPath();
      ctx.ellipse(b.cx, y + bh * 0.60, lw, lh, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = rgba(T.deep, 0.22);
      ctx.lineWidth = 1.2;
      ctx.stroke();
      const fs = Math.max(8, bh * 0.20);
      ctx.font = `800 ${fs}px -apple-system,"Apple SD Gothic Neo","Noto Sans KR",system-ui,sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = rgba(T.deep, 0.42);
      ctx.fillText('몽글꾹', b.cx, y + bh * 0.60 + fs * 0.04);
      ctx.restore();

      // 칼날
      if (this.cutting && this.bladeX != null) {
        this._drawBlade(ctx, this.bladeX, y, bh, wall, T);
      }
    }

    // 쌓인 조각
    for (const s of this.slices) this._drawSlice(ctx, s, T);

    // 부스러기
    for (const c of this.crumbs) {
      ctx.save();
      ctx.globalAlpha = clamp(c.life, 0, 1) * 0.85;
      ctx.fillStyle = T.crumb;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // 다 닳았을 때 안내
    if (this.phase === 'gone') {
      const a = clamp(this.goneT * 4, 0, 1);
      const fs = Math.max(11, Math.min(15, this.w * 0.036));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `800 ${fs}px -apple-system,"Apple SD Gothic Neo","Noto Sans KR",system-ui,sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const label = '새 비누 준비!';
      const tw = ctx.measureText(label).width + 28;
      const ly = this.bar.cy + 8;
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      roundRect(ctx, this.w / 2 - tw / 2, ly - fs, tw, fs * 2, fs);
      ctx.fill();
      ctx.fillStyle = this.themeInfo.deep;
      ctx.fillText(label, this.w / 2, ly + 1);
      ctx.restore();
    }
  }

  _drawSlice(ctx, s, T) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.rot);
    ctx.scale(1, 0.82);

    // 바닥에 깔린 조각의 그림자
    if (s.rest) {
      const sg = ctx.createRadialGradient(0, s.r * 0.55, 1, 0, s.r * 0.55, s.r * 0.9);
      sg.addColorStop(0, rgba(T.deep, 0.14));
      sg.addColorStop(1, rgba(T.deep, 0));
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.ellipse(0, s.r * 0.6, s.r * 0.85, s.r * 0.3, 0, 0, TAU);
      ctx.fill();
    }

    const g = ctx.createLinearGradient(-s.r, -s.r, s.r, s.r);
    g.addColorStop(0, '#fffefb');
    g.addColorStop(0.45, T.top2);
    g.addColorStop(1, shade(T.top3, -0.10));
    ctx.fillStyle = g;

    // 말린 비누 리본 — 바깥 호와 안쪽 호를 잇는 초승달
    ctx.beginPath();
    ctx.arc(0, 0, s.r, Math.PI * 0.92, Math.PI * 2.12, false);
    ctx.arc(0, 0, s.r - s.th, Math.PI * 2.12, Math.PI * 0.92, true);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rgba(T.deep, 0.22);
    ctx.lineWidth = 0.9;
    ctx.stroke();

    // 리본 하이라이트
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = Math.max(0.8, s.th * 0.3);
    ctx.beginPath();
    ctx.arc(0, 0, s.r - s.th * 0.42, Math.PI * 1.0, Math.PI * 2.05);
    ctx.stroke();

    // 말린 끝 — 리본이 감긴 부분
    const ea = Math.PI * 0.92;
    const ex = Math.cos(ea) * (s.r - s.th * 0.5);
    const ey = Math.sin(ea) * (s.r - s.th * 0.5);
    ctx.fillStyle = shade(T.top3, 0.02);
    ctx.beginPath();
    ctx.arc(ex, ey, s.th * 0.52, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = rgba(T.deep, 0.18);
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = Math.max(0.7, s.th * 0.2);
    ctx.beginPath();
    ctx.arc(ex - s.th * 0.14, ey - s.th * 0.14, s.th * 0.26, Math.PI * 0.8, Math.PI * 1.9);
    ctx.stroke();

    // 두께 그림자 (아래쪽)
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, s.r, Math.PI * 0.92, Math.PI * 2.12, false);
    ctx.arc(0, 0, s.r - s.th, Math.PI * 2.12, Math.PI * 0.92, true);
    ctx.closePath();
    ctx.clip();
    const dsg = ctx.createLinearGradient(0, -s.r, 0, s.r);
    dsg.addColorStop(0, 'rgba(255,255,255,0)');
    dsg.addColorStop(1, rgba(T.deep, 0.18));
    ctx.fillStyle = dsg;
    ctx.fillRect(-s.r, -s.r, s.r * 2, s.r * 2);
    ctx.restore();

    ctx.restore();
  }

  _drawBlade(ctx, x, y, bh, wall, T) {
    ctx.save();
    ctx.globalAlpha = 0.92;
    // 칼날 그림자
    ctx.fillStyle = rgba(T.deep, 0.14);
    ctx.fillRect(x + 2.4, y - 4, 3.4, bh + wall + 8);
    // 칼날 몸체
    const g = ctx.createLinearGradient(x - 2, 0, x + 2, 0);
    g.addColorStop(0, 'rgba(255,255,255,0.98)');
    g.addColorStop(0.45, 'rgba(226,235,245,0.98)');
    g.addColorStop(1, 'rgba(168,186,205,0.95)');
    ctx.fillStyle = g;
    roundRect(ctx, x - 1.8, y - 14, 3.6, bh + wall + 24, 1.8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 0.9;
    ctx.stroke();
    // 칼끝
    ctx.fillStyle = 'rgba(196,210,226,0.95)';
    ctx.beginPath();
    ctx.moveTo(x - 1.8, y + bh + wall + 8);
    ctx.lineTo(x + 1.8, y + bh + wall + 8);
    ctx.lineTo(x, y + bh + wall + 15);
    ctx.closePath();
    ctx.fill();
    // 손잡이 쪽 반짝임
    const a = 0.35 + this.glow * 0.45;
    ctx.globalAlpha = a;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y - 8, 2.4 + this.glow * 1.6, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  debug() {
    let resting = 0;
    for (const s of this.slices) if (s.rest) resting++;
    return {
      type: 'soap',
      theme: this.themeInfo.id,
      shaves: this.shaves,
      slices: this.slices.length,
      resting,
      crumbs: this.crumbs.length,
      thickness: +this.thickness.toFixed(3),
      phase: this.phase,
      cut: this.cutting,
      bladeX: this.bladeX == null ? null : +this.bladeX.toFixed(1),
      presses: this.pressCount,
      barId: this.barId,
      bar: this.bar ? { x: +this.bar.x.toFixed(1), y: +this.bar.y.toFixed(1), w: +this.bar.w.toFixed(1), h: +this.bar.h.toFixed(1) } : null,
      floorY: +this.floorY.toFixed(1),
    };
  }
}
