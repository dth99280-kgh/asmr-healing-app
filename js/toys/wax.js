/* wax.js — 왁뿌볼: 균열 전파 → 파열 → 자동 리셋 */

import { softShadow, rgba, clamp, rand, mix } from '../draw.js';

export const WAX_THEMES = [
  {
    id: 'grapefruit', name: '자몽 글리터', swatch: 'linear-gradient(150deg,#fff2ec,#ff9f8d)',
    shell: ['#ffdccf', '#ffb7a2', '#e88d76'], deep: '#cf7360',
    glitter: ['#fff8dd', '#ffd9a0', '#ffffff', '#ffe9c4'],
    core: ['#ffffff', '#ffd9c6', '#ff9d84'], spark: '#ffe6a8',
  },
  {
    id: 'aurora', name: '오로라', swatch: 'linear-gradient(150deg,#f4fffd,#8fded4)',
    shell: ['#e9fcf6', '#c3efe7', '#7fd0c6'], deep: '#4fb3ab',
    glitter: ['#ffffff', '#c9fff2', '#b9c8ff', '#e8fffb'],
    core: ['#ffffff', '#c8fff5', '#6fdccf'], spark: '#b9ffe9',
  },
  {
    id: 'cherry', name: '체리 소다', swatch: 'linear-gradient(150deg,#fff3f8,#ff9fb9)',
    shell: ['#ffe9f1', '#ffc2d6', '#f27fa6'], deep: '#d95f8b',
    glitter: ['#ffffff', '#ffd9e6', '#ffe9b0', '#fff'],
    core: ['#fff9fc', '#ffc6da', '#ff7fa6'], spark: '#ffe0ec',
  },
  {
    id: 'starlight', name: '별빛', swatch: 'linear-gradient(150deg,#f6f2ff,#9d8bf0)',
    shell: ['#efe9ff', '#c9bcff', '#8e7cf0'], deep: '#6f5cd6',
    glitter: ['#fff5c2', '#ffffff', '#dcd4ff', '#ffe9a8'],
    core: ['#fffdf2', '#d8ccff', '#9d8cf5'], spark: '#fff0b8',
  },
];

const TAU = Math.PI * 2;

export class Wax {
  constructor({ audio = null, haptic = null, theme = 0 } = {}) {
    this.type = 'wax';
    this.themes = WAX_THEMES;
    this.themePanelLabel = '왁스 색';
    this.audio = audio;
    this.haptic = haptic;
    this.theme = theme % WAX_THEMES.length;
    this.t = 0;
    this.R = 100;
    this.cx = 0;
    this.cy = 0;
    this.w = 0;
    this.h = 0;
    this.phase = 'shell';
    this.damage = 0;
    this.cracks = [];
    this.shards = [];
    this.parts = [];
    this.rings = [];
    this.taps = 0;
    this.appear = 1;
    this.reformT = 0;
    this.shatterT = 0;
    this.scrapeAcc = 0;
    this.lastScrape = 0;
    this.glitter = [];
    this.shake = 0;
    this.impacts = [];
    this.coreSeed = Math.random() * 10;
  }

  get themeInfo() { return WAX_THEMES[this.theme % WAX_THEMES.length]; }

  setTheme(i) {
    this.theme = ((i % WAX_THEMES.length) + WAX_THEMES.length) % WAX_THEMES.length;
    this.reset(true);
  }

  layout(w, h) {
    this.w = w; this.h = h;
    this.cx = w / 2;
    this.cy = h * 0.48;
    this.R = Math.min(w * 0.355, h * 0.278);
    this._seedGlitter();
  }
  resize(w, h) { this.layout(w, h); }

  _seedGlitter() {
    const n = 40;
    this.glitter = [];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const r = Math.sqrt(Math.random()) * 0.82;
      this.glitter.push({
        a, r,
        size: 1 + Math.random() * 2.8,
        c: this.themeInfo.glitter[Math.floor(Math.random() * this.themeInfo.glitter.length)],
        tw: Math.random() * TAU,
        sp: 0.06 + Math.random() * 0.16,
      });
    }
  }

  reset(instant = false) {
    this.phase = 'shell';
    this.damage = 0;
    this.cracks = [];
    this.shards = [];
    this.parts = [];
    this.rings = [];
    this.impacts = [];
    this.taps = 0;
    this.appear = instant ? 1 : 0;
    this.reformT = 0;
    this.shatterT = 0;
    this.shake = 0;
    this.coreSeed = Math.random() * 10;
    this._seedGlitter();
  }

  /* ── 입력 ───────────────────────────────────────── */
  pointerDown(id, x, y) {
    if (this.phase !== 'shell') return false;
    const lx = x - this.cx, ly = y - this.cy;
    const d = Math.hypot(lx, ly);
    if (d > this.R * 1.02) return false;

    this.taps++;
    this.addCrack(lx, ly);
    const power = 0.55 + this.damage * 0.7;
    this.audio?.waxCrack(power);
    this.haptic?.(this.damage > 0.6 ? 'crackHard' : 'crack');
    this.shake = Math.min(1, this.shake + 0.25);
    this._burst(lx, ly, 5 + Math.floor(this.damage * 8));

    if (this.damage >= 1) this.shatter();
    return true;
  }

  pointerMove(id, x, y) {
    if (this.phase !== 'shell') return false;
    const lx = x - this.cx, ly = y - this.cy;
    const d = Math.hypot(lx, ly);
    if (d > this.R * 1.02) return false;
    this.scrapeAcc += 1;
    if (this.scrapeAcc > 3 && this.t - this.lastScrape > 0.075) {
      this.scrapeAcc = 0;
      this.lastScrape = this.t;
      this.addCrack(lx, ly, 0.55);
      this.audio?.waxScrape();
      this.damage = Math.min(1, this.damage + 0.03);
      this._burst(lx, ly, 2);
      if (this.damage >= 1) this.shatter();
    }
    return true;
  }

  pointerUp() { return true; }

  addCrack(x, y, scale = 1) {
    const R = this.R;
    const branches = Math.random() < 0.4 ? 3 : 2;
    for (let b = 0; b < branches; b++) {
      const pts = [{ x, y }];
      let ang = Math.atan2(y, x) + (Math.random() - 0.5) * 0.6 + (b - 1) * 0.42;
      let px = x, py = y;
      const steps = 4 + Math.floor(Math.random() * 4);
      for (let i = 0; i < steps; i++) {
        ang += (Math.random() - 0.5) * 0.6;
        const step = R * (0.07 + Math.random() * 0.075) * scale;
        const nx = px + Math.cos(ang) * step;
        const ny = py + Math.sin(ang) * step;
        if (Math.hypot(nx, ny) > R * 0.97) break;
        px = nx; py = ny;
        pts.push({ x: px, y: py });
        // 잔가지
        if (Math.random() < 0.4 && pts.length > 2) {
          const ba = ang + (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.6);
          const bl = R * (0.05 + Math.random() * 0.07);
          const bx = px + Math.cos(ba) * bl, by = py + Math.sin(ba) * bl;
          if (Math.hypot(bx, by) < R * 0.96) {
            this.cracks.push({ pts: [{ x: px, y: py }, { x: bx, y: by }], born: this.t, w: 1.0, fresh: 1 });
          }
        }
      }
      this.cracks.push({ pts, born: this.t, w: 1.5 + Math.random() * 0.9, fresh: 1 });
    }
    this.damage = Math.min(1, this.damage + 0.088 * scale * (1 + this.damage * 0.7));
    this.impacts.push({ x, y, r: 2 + Math.random() * 2.2, born: this.t });
    if (this.impacts.length > 14) this.impacts.shift();
    if (this.cracks.length > 120) this.cracks.splice(0, this.cracks.length - 120);
  }

  _burst(x, y, n) {
    const T = this.themeInfo;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const sp = rand(30, 160);
      this.parts.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
        r: rand(1, 2.6), life: 1, decay: rand(0.9, 2.1),
        c: T.glitter[Math.floor(Math.random() * T.glitter.length)],
      });
    }
  }

  shatter() {
    if (this.phase !== 'shell') return;
    this.phase = 'shatter';
    this.shatterT = 1.75;
    const R = this.R;
    const T = this.themeInfo;
    const n = 20;
    const angles = [];
    for (let i = 0; i < n; i++) angles.push(Math.random() * TAU);
    angles.sort((a, b) => a - b);

    this.shards = angles.map((a, i) => {
      const a2 = i === n - 1 ? angles[0] + TAU : angles[i + 1];
      const inner = R * (0.12 + Math.random() * 0.3);
      const outer = R * (0.9 + Math.random() * 0.12);
      const mid = (a + a2) / 2;
      const poly = [
        { x: Math.cos(mid) * inner, y: Math.sin(mid) * inner },
        { x: Math.cos(a) * outer * 0.97, y: Math.sin(a) * outer * 0.97 },
        { x: Math.cos(mid + (a2 - a) * 0.12) * outer, y: Math.sin(mid + (a2 - a) * 0.12) * outer },
        { x: Math.cos(a2) * outer * 0.97, y: Math.sin(a2) * outer * 0.97 },
      ];
      const cx = poly.reduce((s, p) => s + p.x, 0) / poly.length;
      const cy = poly.reduce((s, p) => s + p.y, 0) / poly.length;
      const rel = poly.map((p) => ({ x: p.x - cx, y: p.y - cy }));
      const sp = rand(120, 340) * (R / 150);
      return {
        x: cx, y: cy,
        vx: Math.cos(mid) * sp + rand(-50, 50),
        vy: Math.sin(mid) * sp - rand(60, 210),
        rot: 0, vr: rand(-7, 7),
        poly: rel, life: 1,
        tint: mix(T.shell[1], T.shell[2], Math.random()),
        edge: T.shell[0],
      };
    });

    // 파편 + 반짝임 폭발
    for (let i = 0; i < 46; i++) {
      const a = Math.random() * TAU;
      const sp = rand(60, 420);
      this.parts.push({
        x: Math.cos(a) * R * 0.6, y: Math.sin(a) * R * 0.6,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80,
        r: rand(1.2, 3.4), life: 1, decay: rand(0.7, 1.6),
        c: T.glitter[Math.floor(Math.random() * T.glitter.length)],
      });
    }
    this.rings.push({ r: R * 0.4, life: 1, max: R * 2.1 });

    this.audio?.waxShatter();
    this.haptic?.('shatter');
    this.shake = 1;
  }

  /* ── 업데이트 ───────────────────────────────────── */
  update(dt) {
    dt = Math.min(dt, 0.034);
    this.t += dt;
    this.shake = Math.max(0, this.shake - dt * 3.4);

    if (this.phase === 'shell') {
      this.appear = Math.min(1, this.appear + dt * 4.2);
      for (const c of this.cracks) if (c.fresh) c.fresh = Math.max(0, c.fresh - dt * 4);
    } else if (this.phase === 'shatter') {
      this.shatterT -= dt;
      const g = 980;
      for (const s of this.shards) {
        s.vy += g * dt;
        s.vx *= 1 - 0.9 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.rot += s.vr * dt;
        if (s.x > this.R * 2 || s.y > this.R * 2.4) s.vx *= 0.9;
        if (this.shatterT < 0.7) s.life = Math.max(0, s.life - dt * 1.5);
      }
      for (const p of this.parts) {
        p.vy += 520 * dt;
        p.vx *= 1 - 1.4 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= p.decay * dt;
      }
      this.parts = this.parts.filter((p) => p.life > 0);
      for (const r of this.rings) {
        r.r += (r.max - r.r) * 6 * dt;
        r.life -= dt * 1.5;
      }
      this.rings = this.rings.filter((r) => r.life > 0);
      this.coreGlow = clamp(1 - this.shatterT / 1.75, 0, 1);

      if (this.shatterT <= 0) {
        this.phase = 'reform';
        this.reformT = 0.6;
        this.appear = 0;
        this.cracks = [];
        this.damage = 0;
        this.shards = [];
        this.parts = [];
        this.rings = [];
        this.impacts = [];
        this._seedGlitter();
        this.audio?.waxReset();
      }
    } else if (this.phase === 'reform') {
      this.reformT -= dt;
      this.appear = Math.min(1, this.appear + dt * 3.4);
      if (this.reformT <= 0) {
        this.phase = 'shell';
        this.appear = 1;
        this.taps = 0;
      }
    }

    // 표면 글리터 트윙클
    for (const g of this.glitter) g.a += g.sp * dt * 0.06;
  }

  /* ── 렌더 ───────────────────────────────────────── */
  draw(ctx) {
    const { cx, cy, R } = this;
    const T = this.themeInfo;
    const sx = this.shake > 0 ? rand(-1, 1) * this.shake * 5 : 0;
    const sy = this.shake > 0 ? rand(-1, 1) * this.shake * 5 : 0;

    ctx.save();
    ctx.translate(cx + sx, cy + sy);

    if (this.phase === 'shell' || this.phase === 'reform') {
      softShadow(ctx, 0, R * 0.98, R * 0.86, R * 0.24, 0.26);
      this._drawShell(ctx, T, R);
    }

    if (this.phase === 'shatter' || (this.phase === 'shell' && this.damage > 0.75)) {
      this._drawCore(ctx, T, R);
    }

    if (this.phase === 'shatter') {
      for (const r of this.rings) {
        ctx.save();
        ctx.strokeStyle = `rgba(255,255,255,${0.55 * Math.max(0, r.life)})`;
        ctx.lineWidth = 2.5 * Math.max(0, r.life) + 0.5;
        ctx.beginPath();
        ctx.arc(0, 0, r.r, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
      for (const s of this.shards) {
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.globalAlpha = Math.max(0, s.life);
        const g = ctx.createLinearGradient(-R * 0.3, -R * 0.3, R * 0.3, R * 0.3);
        g.addColorStop(0, T.shell[0]);
        g.addColorStop(0.55, s.tint);
        g.addColorStop(1, T.deep);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(s.poly[0].x, s.poly[0].y);
        for (let i = 1; i < s.poly.length; i++) ctx.lineTo(s.poly[i].x, s.poly[i].y);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }
      for (const p of this.parts) {
        ctx.globalAlpha = Math.max(0, p.life) * 0.95;
        ctx.fillStyle = p.c;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * Math.max(0.2, p.life), 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  _drawShell(ctx, T, R) {
    const sc = this.appear < 1 ? 0.55 + 0.45 * easeOutBack(this.appear) : 1;
    const scale = this.phase === 'reform' ? 0.55 + 0.45 * easeOutBack(this.appear) : sc;
    ctx.save();
    ctx.scale(scale, scale);

    // 왁스 몸체 — 위에서 내려오는 빛
    const g = ctx.createLinearGradient(0, -R, 0, R);
    g.addColorStop(0, T.shell[0]);
    g.addColorStop(0.38, T.shell[1]);
    g.addColorStop(0.84, T.shell[2]);
    g.addColorStop(1, mix(T.shell[2], T.deep, 0.6));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, TAU);
    ctx.fill();

    // 안쪽 왁스 두께 + 하단 음영
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, TAU);
    ctx.clip();
    const rim = ctx.createRadialGradient(0, 0, R * 0.62, 0, 0, R);
    rim.addColorStop(0, 'rgba(255,255,255,0)');
    rim.addColorStop(0.68, rgba(T.deep, 0.05));
    rim.addColorStop(0.92, rgba(T.deep, 0.2));
    rim.addColorStop(1, rgba(T.deep, 0.46));
    ctx.fillStyle = rim;
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, TAU);
    ctx.fill();

    const bg = ctx.createLinearGradient(0, R * 0.35, 0, R);
    bg.addColorStop(0, rgba(T.deep, 0));
    bg.addColorStop(1, rgba(T.deep, 0.16));
    ctx.fillStyle = bg;
    ctx.fillRect(-R, R * 0.3, R * 2, R * 0.72);
    ctx.restore();

    // 안쪽 글리터
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.94, 0, TAU);
    ctx.clip();
    for (const gl of this.glitter) {
      const x = Math.cos(gl.a) * gl.r * R;
      const y = Math.sin(gl.a) * gl.r * R;
      const tw = 0.55 + 0.45 * Math.sin(this.t * 2.2 + gl.tw);
      ctx.globalAlpha = 0.45 + tw * 0.5;
      ctx.fillStyle = gl.c;
      ctx.beginPath();
      ctx.arc(x, y, gl.size * (0.8 + tw * 0.45), 0, TAU);
      ctx.fill();
      if (gl.size > 2.6) {
        // 반짝이는 십자 플레어
        ctx.globalAlpha = 0.5 * tw;
        ctx.strokeStyle = gl.c;
        ctx.lineWidth = 0.9;
        const s2 = gl.size * 2.4;
        ctx.beginPath();
        ctx.moveTo(x - s2, y); ctx.lineTo(x + s2, y);
        ctx.moveTo(x, y - s2); ctx.lineTo(x, y + s2);
        ctx.stroke();
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;

    // 부드러운 상단 광택
    const gloss = ctx.createRadialGradient(-R * 0.3, -R * 0.34, R * 0.02, -R * 0.28, -R * 0.3, R * 0.6);
    gloss.addColorStop(0, 'rgba(255,255,255,0.16)');
    gloss.addColorStop(0.45, 'rgba(255,255,255,0.05)');
    gloss.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gloss;
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, TAU);
    ctx.fill();

    // 스페큘러 (작고 선명하게)
    ctx.save();
    ctx.translate(-R * 0.34, -R * 0.4);
    ctx.rotate(-0.62);
    const sp = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.3);
    sp.addColorStop(0, 'rgba(255,255,255,0.95)');
    sp.addColorStop(0.7, 'rgba(255,255,255,0.6)');
    sp.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sp;
    ctx.beginPath();
    ctx.ellipse(0, 0, R * 0.17, R * 0.082, 0, 0, TAU);
    ctx.fill();
    ctx.restore();

    // 테두리
    ctx.strokeStyle = rgba(T.deep, 0.2);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, R - 1, 0, TAU);
    ctx.stroke();

    // 상단 얇은 하이라이트 아크
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, R - 2.4, Math.PI * 1.08, Math.PI * 1.72);
    ctx.stroke();

    // 균열
    this._drawCracks(ctx, T, R);

    // 충돌 지점의 하얀 자국
    for (const im of this.impacts) {
      const a = clamp((this.t - im.born) / 0.18, 0, 1);
      ctx.globalAlpha = 0.7 * a;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(im.x, im.y, im.r * (0.6 + 0.4 * a), 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 0.32 * a;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(im.x, im.y, im.r * 2.8, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // 파열 직전 지글거림
    if (this.damage > 0.72) {
      const pulse = 0.5 + 0.5 * Math.sin(this.t * 16);
      ctx.strokeStyle = `rgba(255,255,255,${0.18 + pulse * 0.2})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.985, 0, TAU);
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawCracks(ctx, T, R) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // 그림자(홈)를 먼저 깔고
    for (const c of this.cracks) {
      const prog = clamp((this.t - c.born) / 0.26, 0, 1);
      if (prog <= 0) continue;
      ctx.strokeStyle = 'rgba(118,66,74,0.22)';
      ctx.lineWidth = c.w + 1.2;
      this._traceCrack(ctx, c.pts, prog, 1.1, 0);
    }
    // 그 위로 끝이 가늘어지는 빛나는 균열
    for (const c of this.cracks) {
      const prog = clamp((this.t - c.born) / 0.26, 0, 1);
      if (prog <= 0) continue;
      this._traceCrack(ctx, c.pts, prog, 0, c.w);
    }
    ctx.restore();
  }

  _traceCrack(ctx, pts, prog, dy, baseW) {
    const n = pts.length;
    const total = n - 1;
    const head = prog * total;
    if (total <= 0) return;

    if (baseW <= 0) {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y + dy);
      for (let i = 1; i <= total; i++) {
        if (i <= head) {
          ctx.lineTo(pts[i].x, pts[i].y + dy);
        } else {
          const t = head - (i - 1);
          if (t > 0) {
            ctx.lineTo(pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t,
              pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t + dy);
          }
          break;
        }
      }
      ctx.stroke();
      return;
    }

    for (let i = 1; i <= total; i++) {
      if (i - 1 >= head) break;
      const t = Math.min(1, head - (i - 1));
      const a = pts[i - 1], b = pts[i];
      const x2 = a.x + (b.x - a.x) * t;
      const y2 = a.y + (b.y - a.y) * t;
      const f = (i - 0.5) / total;
      ctx.strokeStyle = `rgba(255,255,255,${Math.max(0.45, 0.95 - 0.4 * f)})`;
      ctx.lineWidth = Math.max(0.35, baseW * (1 - 0.62 * f));
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + dy);
      ctx.lineTo(x2, y2 + dy);
      ctx.stroke();
    }
  }

  _drawCore(ctx, T, R) {
    const glow = this.phase === 'shatter' ? clamp(this.coreGlow * 1.4, 0, 1) : 0.35;
    const pulse = 0.9 + 0.1 * Math.sin(this.t * 3 + this.coreSeed);
    const rr = R * 0.62 * (this.phase === 'reform' ? 0.6 : 1);

    ctx.save();
    ctx.shadowColor = rgba(T.spark, 0.9);
    ctx.shadowBlur = 40 * glow;
    const g = ctx.createRadialGradient(-rr * 0.3, -rr * 0.34, rr * 0.05, 0, 0, rr * 1.15);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.42, T.core[1]);
    g.addColorStop(0.85, T.core[2]);
    g.addColorStop(1, rgba(T.core[2], 0.55));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rr * pulse, 0, TAU);
    ctx.fill();

    // 속 반짝이
    ctx.shadowBlur = 0;
    for (let i = 0; i < 14; i++) {
      const a = this.coreSeed + i * 2.399 + this.t * 0.4;
      const rad = rr * (0.2 + ((i * 37) % 70) / 100);
      const x = Math.cos(a) * rad, y = Math.sin(a) * rad * 0.95;
      const s = (1.2 + ((i * 13) % 10) / 6) * (0.7 + 0.5 * Math.sin(this.t * 3 + i));
      ctx.fillStyle = i % 3 === 0 ? '#ffffff' : T.spark;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(x, y, s, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  debug() {
    return {
      type: 'wax',
      phase: this.phase,
      damage: +this.damage.toFixed(3),
      cracks: this.cracks.length,
      shards: this.shards.length,
      taps: this.taps,
      theme: this.themeInfo.id,
    };
  }
}

function easeOutBack(x) {
  const c1 = 1.70158, c3 = c1 + 1;
  const t = clamp(x, 0, 1);
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}
