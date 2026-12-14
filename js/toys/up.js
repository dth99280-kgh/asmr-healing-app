/* up.js — v1.7.0 도파민존 「말랑 업」 (초콜릿 블록 오르기)
   말랑이가 초콜릿 블록에 통통 튀며 위로 올라간다. 좌우로 끌어 다음 블록에 착지시킨다.
   · 아래로 떨어지면 한 판 끝 — 판수와 최고 기록을 남긴다.
   · 착지할 때마다 블록이 살짝 눌리고 부스러기가 떨어진다(즉각 피드백). */

import { clamp, rand, rgba, softShadow, createLayer, resizeLayer, mulberry } from '../draw.js';

const TAU = Math.PI * 2;
const G = 2400;            // 중력(px/s²)
const BOUNCE = 880;        // 튀는 힘
const STEP_MS = 0;         // (문서용) 착지 판정은 프레임 단위

export class MalangUp {
  constructor({ audio = null, haptic = null, onAction = null, onHud = null, onEnd = null } = {}) {
    this.type = 'up';
    this.name = '말랑 업';
    this.audio = audio;
    this.haptic = haptic;
    this.onAction = onAction;
    this.onHud = onHud;
    this.onEnd = onEnd;
    this.w = 0;
    this.h = 0;
    this.layer = createLayer();
    this.baseKey = '';
    this.active = new Map();
    this.reset();
  }

  reset() {
    this.active.clear();
    this.over = false;
    this.t = 0;
    this.score = 0;
    this.camY = 0;
    this.targetX = null;
    this.plats = [];
    this.crumbs = [];
    this.squish = 0;
    this.hudT = 0;
    this.rndSeed = (Math.random() * 1000) | 0;
    const { w, h } = this;
    const bw = Math.max(120, Math.min(w * 0.62, w - 60));
    const bh = this._blockH();
    if (w > 20) {
      this.plats.push({ x: w * 0.5, y: h * 0.80, w: bw, h: bh, hit: true, tone: 1 });
      this.ball = { x: w * 0.5, y: h * 0.80 - bh - this._ballR(), vy: -BOUNCE * 0.75, r: this._ballR() };
      this._fill();
    } else {
      this.ball = { x: 0, y: 0, vy: 0, r: 12 };
    }
    this._hud();
  }

  _blockH() { return Math.max(34, Math.min(this.h * 0.072, 62)); }

  _ballR() { return Math.max(16, Math.min(this.w, this.h) * 0.062); }

  resize(w, h) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this._paintBase();
    if (!this.plats.length) this.reset();
    else this._hud();
  }

  _hud() {
    if (typeof this.onHud === 'function') {
      this.onHud({ kind: 'up', score: this.score, unit: '판', combo: 0, hearts: null,
        meta: this.plats.length ? '좌우로 끌어 블록에 착지해요' : '' });
    }
  }

  _paintBase() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20)) return;
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key === this.baseKey) return;
    this.baseKey = key;
    const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
    const g = resizeLayer(this.layer, w, h, dpr);
    const sky = g.createLinearGradient(0, 0, w * 0.3, h);
    sky.addColorStop(0, '#e8ecff');
    sky.addColorStop(0.45, '#ffe9f1');
    sky.addColorStop(1, '#fff4e6');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    const rnd = mulberry(71);
    // 구름 — 아래로 흐르는 대신 화면에 고정
    for (let i = 0; i < 7; i++) {
      const cx = rnd() * w;
      const cy = rnd() * h;
      const s = Math.min(w, h) * (0.05 + rnd() * 0.05);
      g.globalAlpha = 0.5 + rnd() * 0.3;
      g.fillStyle = '#fff';
      for (const [dx, dy, rr] of [[-1, 0.08, 0.6], [-0.3, -0.14, 0.86], [0.4, -0.04, 0.7], [0.95, 0.1, 0.48]]) {
        g.beginPath();
        g.arc(cx + dx * s, cy + dy * s, rr * s, 0, TAU);
        g.fill();
      }
    }
    g.globalAlpha = 1;
  }

  /* 블록을 위로 계속 깔아 둔다 */
  _fill() {
    const { w, h } = this;
    const rnd = mulberry(this.rndSeed ^ 0x9e37);
    let top = Infinity;
    for (const p of this.plats) top = Math.min(top, p.y);
    if (!Number.isFinite(top)) top = h * 0.8;
    const stepY = Math.max(86, h * 0.150);
    const bh = this._blockH();
    let guard = 0;
    while (top > -h * 0.25 && guard < 40) {
      guard += 1;
      const prev = this.plats.reduce((a, p) => (Math.abs(p.y - top) < 1 ? p : a), null);
      const prevX = prev ? prev.x : w * 0.5;
      const pw = Math.max(110, Math.min(w * (0.42 + rnd() * 0.16), w - 44));
      const span = Math.max(0, w - pw - 22);
      // 첫 블록은 거의 같은 자리 — 시작하자마자 착지할 수 있게
      const warm = this.plats.length <= 2;
      let x = warm
        ? clamp(prevX + (rnd() * 2 - 1) * pw * 0.18, pw / 2 + 11, w - pw / 2 - 11)
        : clamp(prevX + (rnd() * 2 - 1) * span * 0.7, pw / 2 + 11, w - pw / 2 - 11);
      if (!warm && Math.abs(x - prevX) < pw * 0.10) x = clamp(prevX + (rnd() > 0.5 ? 1 : -1) * pw * 0.42, pw / 2 + 11, w - pw / 2 - 11);
      top -= stepY * (0.85 + rnd() * 0.3);
      this.plats.push({ x, y: top, w: pw, h: bh, hit: false, tone: rnd() });
    }
    if (this.plats.length > 60) this.plats.splice(0, this.plats.length - 60);
  }

  /* ── 입력 ─────────────────────────────────────────── */
  pointerDown(id, x) {
    if (this.over) return false;
    this.active.set(id, { x });
    this.targetX = x;
    return true;
  }

  pointerMove(id, x) {
    if (!this.active.has(id) || this.over) return false;
    this.targetX = x;
    return true;
  }

  pointerUp(id) {
    const had = this.active.delete(id);
    if (had && this.targetX != null) this.targetX = null;
    return had;
  }

  update(dt) {
    const d = Math.min(0.05, Math.max(0, dt));
    const { w, h } = this;
    if (!(w > 20) || this.over) return;
    this.t += d;
    this.squish = Math.max(0, this.squish - d * 3.4);

    const ball = this.ball;
    // 좌우 — 손가락을 부드럽게 따라간다 (즉각 반응)
    if (this.targetX != null) {
      const tx = clamp(this.targetX, ball.r, w - ball.r);
      ball.x += (tx - ball.x) * Math.min(1, d * 22);
    }
    const prevBottom = ball.y + ball.r * 0.9;
    ball.vy += G * d;
    ball.y += ball.vy * d;

    if (ball.vy > 0) {
      for (const p of this.plats) {
        const top = p.y;
        const bottom = ball.y + ball.r * 0.9;
        if (prevBottom <= top + 2 && bottom >= top && Math.abs(ball.x - p.x) <= p.w / 2 + ball.r * 0.35) {
          ball.y = top - ball.r * 0.9;
          ball.vy = -BOUNCE;
          this.squish = 1;
          if (!p.hit) {
            p.hit = true;
            this.score += 1;
            if (this.audio) this.audio.upStep(Math.min(12, this.score));
            if (this.haptic) this.haptic('land');
            if (this.onAction) this.onAction('land', { x: p.x, y: top, power: 1 });
            this._crumbs(p.x, top, p.w);
            this._hud();
          } else if (this.audio) {
            this.audio.upBounce(1);
          }
          break;
        }
      }
    }

    // 화면 위로 올라가면 카메라가 따라 올라간다
    const line = h * 0.42;
    if (ball.y < line) {
      const dy = line - ball.y;
      ball.y = line;
      this.camY += dy;
      for (const p of this.plats) p.y += dy;
      for (const c of this.crumbs) c.y += dy;
    }
    // 아래로 사라진 블록 정리 + 위쪽 채우기
    if (this.plats.length && this.plats[0].y > h + 80) this.plats.shift();
    this._fill();

    for (let i = this.crumbs.length - 1; i >= 0; i--) {
      const c = this.crumbs[i];
      c.life += d;
      c.vy += 620 * d;
      c.x += c.vx * d;
      c.y += c.vy * d;
      if (c.life > c.max || c.y > h + 30) this.crumbs.splice(i, 1);
    }

    if (ball.y - ball.r > h + 40) this._end();
  }

  _crumbs(x, y, pw) {
    for (let i = 0; i < 5; i++) {
      if (this.crumbs.length > 40) break;
      this.crumbs.push({
        x: x + rand(-pw * 0.45, pw * 0.45), y: y - 2,
        vx: rand(-70, 70), vy: rand(-150, -40), r: rand(1.4, 3.2),
        life: 0, max: rand(0.5, 0.9), tone: Math.random(),
      });
    }
  }

  /** 검증용 — 공을 아래로 떨어뜨려 한 판을 끝낸다 */
  forceFall() {
    if (this.over || !this.ball) return false;
    this.ball.y = this.h + this.ball.r * 2;
    this.ball.vy = 300;
    return true;
  }

  _end() {
    if (this.over) return;
    this.over = true;
    if (this.audio) this.audio.upFall();
    if (this.haptic) this.haptic('fail');
    if (typeof this.onEnd === 'function') this.onEnd({ score: this.score });
  }

  /* ── 그리기 ───────────────────────────────────────── */
  draw(ctx) {
    const { w, h } = this;
    if (!(w > 4) || !(h > 4)) return;
    if (this.layer && this.layer.canvas.width > 1) ctx.drawImage(this.layer.canvas, 0, 0, w, h);
    // 블록
    for (const p of this.plats) {
      if (p.y > h + 40 || p.y < -p.h - 40) continue;
      this._block(ctx, p);
    }
    // 부스러기
    for (const c of this.crumbs) {
      const k = c.life / c.max;
      ctx.fillStyle = c.tone > 0.5 ? `rgba(150,96,58,${(1 - k).toFixed(2)})` : `rgba(255,236,214,${(1 - k).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r * (1 - k * 0.3), 0, TAU);
      ctx.fill();
    }
    this._ball(ctx);
  }

  _block(ctx, p) {
    const sq = p.hit ? 1 : 0;
    const hh = p.h * (sq ? 0.92 : 1);
    const x = p.x - p.w / 2;
    const y = p.y + (p.h - hh);
    const white = p.tone > 0.82;
    // 그림자
    softShadow(ctx, p.x, p.y + p.h * 1.05, p.w * 0.48, p.h * 0.22, 0.22);
    // 몸통 — 초콜릿(진한 갈색) 또는 화이트 초콜릿
    const g = ctx.createLinearGradient(x, y, x, y + hh);
    if (white) {
      g.addColorStop(0, '#fffaf2');
      g.addColorStop(0.42, '#f6e6cf');
      g.addColorStop(1, '#ddc4a4');
    } else if (p.tone > 0.45) {
      g.addColorStop(0, '#b07a4f');
      g.addColorStop(0.38, '#8d5a37');
      g.addColorStop(1, '#5f3a24');
    } else {
      g.addColorStop(0, '#8a5c3c');
      g.addColorStop(0.4, '#6b4229');
      g.addColorStop(1, '#43291a');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, y, p.w, hh, Math.min(9, hh * 0.30)) : ctx.rect(x, y, p.w, hh);
    ctx.fill();
    // 2×3 칸 홈 — 위(어두움) → 아래(밝음) 베벨
    const cols = 3, rows = 2;
    const pad = Math.max(4, hh * 0.075);
    const cw = (p.w - pad * 2) / cols;
    const chh = (hh - pad * 2) / rows;
    const rr = Math.min(cw, chh) * 0.20;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const bx = x + pad + c * cw;
        const by = y + pad + r * chh;
        const iw = cw * 0.84, ih = chh * 0.78;
        const ix = bx + (cw - iw) / 2, iy = by + (chh - ih) / 2;
        // 홈 바닥
        ctx.fillStyle = white ? 'rgba(176,140,100,.34)' : 'rgba(38,20,10,.40)';
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(ix, iy, iw, ih, rr) : ctx.rect(ix, iy, iw, ih);
        ctx.fill();
        // 홈 아래쪽 밝은 면 (빛이 스며든 가장자리)
        ctx.fillStyle = white ? 'rgba(255,255,255,.55)' : 'rgba(255,206,150,.22)';
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(ix, iy + ih * 0.62, iw, ih * 0.38, [0, 0, rr, rr]);
        else ctx.rect(ix, iy + ih * 0.62, iw, ih * 0.38);
        ctx.fill();
      }
    }
    // 윗면 광택 — 초콜릿 바의 반들거림
    const gloss = ctx.createLinearGradient(x, y, x, y + hh * 0.42);
    gloss.addColorStop(0, 'rgba(255,255,255,.42)');
    gloss.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gloss;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x + p.w * 0.02, y + hh * 0.02, p.w * 0.96, hh * 0.36, Math.min(8, hh * 0.26))
      : ctx.rect(x + p.w * 0.02, y + hh * 0.02, p.w * 0.96, hh * 0.36);
    ctx.fill();
    // 아래 모서리 두께
    ctx.fillStyle = white ? 'rgba(150,116,80,.22)' : 'rgba(20,10,6,.22)';
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x + p.w * 0.012, y + hh * 0.88, p.w * 0.976, hh * 0.12, Math.min(8, hh * 0.28))
      : ctx.rect(x + p.w * 0.012, y + hh * 0.88, p.w * 0.976, hh * 0.12);
    ctx.fill();
    // 테두리
    ctx.strokeStyle = white ? 'rgba(255,255,255,.6)' : 'rgba(255,214,170,.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x + 0.5, y + 0.5, p.w - 1, hh - 1, Math.min(9, hh * 0.30))
      : ctx.rect(x + 0.5, y + 0.5, p.w - 1, hh - 1);
    ctx.stroke();
  }

  _ball(ctx) {
    const b = this.ball;
    const sq = this.squish;
    const R = b.r;
    softShadow(ctx, b.x, b.y + R * 0.95, R * 0.85, R * 0.28, 0.22);
    const rx = R * (1 + sq * 0.22);
    const ry = R * (1 - sq * 0.18);
    const g = ctx.createRadialGradient(b.x - R * 0.34, b.y - R * 0.40, R * 0.12, b.x, b.y, R * 1.05);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.55, '#fff6f2');
    g.addColorStop(1, '#f4cfc4');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + sq * R * 0.12, rx, ry, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.65)';
    ctx.beginPath();
    ctx.ellipse(b.x - rx * 0.34, b.y - ry * 0.36 + sq * R * 0.12, rx * 0.26, ry * 0.18, -0.6, 0, TAU);
    ctx.fill();
    // 새싹
    ctx.save();
    ctx.translate(b.x, b.y - ry * 0.96 + sq * R * 0.12);
    ctx.strokeStyle = '#8ccf9a';
    ctx.lineWidth = Math.max(1.6, R * 0.10);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -R * 0.26);
    ctx.stroke();
    ctx.fillStyle = '#9edfb0';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(s * R * 0.14, -R * 0.32, R * 0.16, R * 0.09, s * 0.7, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    // 표정 — 위로 갈 때 살짝 웃는 점 눈
    ctx.fillStyle = 'rgba(120,92,84,.72)';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(b.x + s * R * 0.30, b.y - R * 0.06 + sq * R * 0.12, Math.max(1.2, R * 0.075), 0, TAU);
      ctx.fill();
    }
  }

  debug() {
    return {
      type: this.type, over: this.over, score: this.score, plats: this.plats.length,
      ball: this.ball ? { x: Math.round(this.ball.x), y: Math.round(this.ball.y), vy: Math.round(this.ball.vy) } : null,
      camY: Math.round(this.camY), active: this.active.size, canvas: [Math.round(this.w), Math.round(this.h)],
    };
  }
}

export class MalangFly {
  constructor({ audio = null, haptic = null, onAction = null, onHud = null, onEnd = null } = {}) {
    this.type = 'fly';
    this.name = '말랑 플라이';
    this.audio = audio;
    this.haptic = haptic;
    this.onAction = onAction;
    this.onHud = onHud;
    this.onEnd = onEnd;
    this.w = 0;
    this.h = 0;
    this.layer = createLayer();
    this.baseKey = '';
    this.active = new Map();
    this.reset();
  }

  reset() {
    this.active.clear();
    this.over = false;
    this.t = 0;
    this.score = 0;
    this.pipes = [];
    this.sparkles = [];
    this.wing = 0;
    this.started = false;
    this.spawnT = 0;
    const { w, h } = this;
    this.ball = { x: w * 0.30, y: h * 0.44, vy: 0, r: Math.max(12, Math.min(w, h) * 0.045) };
    this._hud();
  }

  resize(w, h) {
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this._paintBase();
    if (!this.pipes.length && !this.started) this.reset();
    else this._hud();
  }

  _hud() {
    if (typeof this.onHud === 'function') {
      this.onHud({ kind: 'fly', score: this.score, unit: 'm', combo: 0, hearts: null,
        meta: this.started ? '탭해서 날아올라요' : '탭하면 날아올라요 · 초콜릿 기둥 사이로' });
    }
  }

  _paintBase() {
    const { w, h } = this;
    if (!(w > 20) || !(h > 20)) return;
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (key === this.baseKey) return;
    this.baseKey = key;
    const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
    const g = resizeLayer(this.layer, w, h, dpr);
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#dbe9ff');
    sky.addColorStop(0.45, '#eef4ff');
    sky.addColorStop(0.8, '#fff2e8');
    sky.addColorStop(1, '#ffe6d8');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    const rnd = mulberry(83);
    for (let i = 0; i < 8; i++) {
      const cx = rnd() * w, cy = rnd() * h, s = Math.min(w, h) * (0.04 + rnd() * 0.06);
      g.globalAlpha = 0.45 + rnd() * 0.35;
      g.fillStyle = '#fff';
      for (const [dx, dy, rr] of [[-1, 0.08, 0.6], [-0.3, -0.14, 0.86], [0.4, -0.04, 0.7], [0.95, 0.1, 0.48]]) {
        g.beginPath();
        g.arc(cx + dx * s, cy + dy * s, rr * s, 0, TAU);
        g.fill();
      }
    }
    g.globalAlpha = 1;
  }

  pointerDown(id) {
    if (this.over) return false;
    this.active.set(id, true);
    this.ball.vy = -Math.max(430, this.h * 0.62);
    this.wing = 1;
    this.started = true;
    if (this.audio) this.audio.flyFlap(1);
    if (this.haptic) this.haptic('tap');
    if (this.onAction) this.onAction('flap', { x: this.ball.x, y: this.ball.y, power: 1 });
    return true;
  }

  pointerMove() { return false; }

  pointerUp(id) { return this.active.delete(id); }

  _gap() { return Math.max(this.h * 0.26, 118); }

  update(dt) {
    const d = Math.min(0.05, Math.max(0, dt));
    const { w, h } = this;
    if (!(w > 20) || this.over) return;
    this.t += d;
    this.wing = Math.max(0, this.wing - d * 4);
    const b = this.ball;
    if (!this.started) {
      // 첫 탭 전에는 공중에 떠서 기다린다 (바로 떨어져 끝나는 일이 없게)
      b.y = h * 0.44 + Math.sin(this.t * 2.2) * Math.min(10, h * 0.012);
      b.vy = 0;
      return;
    }
    b.vy += 1420 * d;
    b.y += b.vy * d;
    if (b.y - b.r < 0) { b.y = b.r; b.vy = Math.max(0, b.vy); }
    if (b.y + b.r > h) { b.y = h - b.r; this._end(); return; }

    const speed = Math.min(w * 0.72, 150 + this.score * 2.2);
    const gapH = this._gap();
    this.spawnT -= d;
    if (this.spawnT <= 0) {
      this.spawnT = Math.max(1.05, 1.5 - this.score * 0.004);
      const gy = rand(h * 0.22, h * 0.74);
      this.pipes.push({ x: w + w * 0.12, gy, gap: gapH, passed: false });
    }
    for (let i = this.pipes.length - 1; i >= 0; i--) {
      const p = this.pipes[i];
      p.x -= speed * d;
      if (!p.passed && p.x + w * 0.06 < b.x - b.r) {
        p.passed = true;
        this.score += 10;
        if (this.audio) this.audio.flyScore(1);
        if (this.haptic) this.haptic('clear');
        if (this.onAction) this.onAction('score', { x: b.x, y: b.y, power: 1 });
        this.sparkles.push({ x: b.x, y: b.y, life: 0, max: 0.6 });
        this._hud();
      }
      const pw = w * 0.16;
      if (p.x + pw > b.x - b.r && p.x < b.x + b.r) {
        const inGap = b.y - b.r > p.gy && b.y + b.r < p.gy + p.gap;
        if (!inGap) { this._end(); return; }
      }
      if (p.x < -pw * 2) this.pipes.splice(i, 1);
    }
    for (let i = this.sparkles.length - 1; i >= 0; i--) {
      const s = this.sparkles[i];
      s.life += d;
      if (s.life > s.max) this.sparkles.splice(i, 1);
    }
  }

  _end() {
    if (this.over) return;
    this.over = true;
    if (this.audio) this.audio.flyCrash();
    if (this.haptic) this.haptic('fail');
    if (typeof this.onEnd === 'function') this.onEnd({ score: this.score });
  }

  draw(ctx) {
    const { w, h } = this;
    if (!(w > 4) || !(h > 4)) return;
    if (this.layer && this.layer.canvas.width > 1) ctx.drawImage(this.layer.canvas, 0, 0, w, h);
    const pw = w * 0.16;
    for (const p of this.pipes) {
      this._pipe(ctx, p.x, 0, pw, p.gy);
      this._pipe(ctx, p.x, p.gy + p.gap, pw, h - (p.gy + p.gap));
    }
    for (const s of this.sparkles) {
      const k = s.life / s.max;
      ctx.strokeStyle = `rgba(255,214,150,${(1 - k).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 8 + k * 26, 0, TAU);
      ctx.stroke();
    }
    this._ball(ctx);
  }

  _pipe(ctx, x, y, w, hh) {
    if (hh <= 0) return;
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#a5714c');
    g.addColorStop(0.35, '#c98f60');
    g.addColorStop(0.7, '#8c5c3e');
    g.addColorStop(1, '#6f472f');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, y, w, hh, Math.min(10, w * 0.22)) : ctx.rect(x, y, w, hh);
    ctx.fill();
    // 초콜릿 홈
    const cols = 2;
    const cw = w / cols;
    const cell = Math.min(cw, hh / 3);
    for (let r = 0; r * cell < hh; r++) {
      for (let c = 0; c < cols; c++) {
        const bx = x + c * cw + cw * 0.16;
        const by = y + r * cell + cell * 0.16;
        if (by + cell * 0.68 > y + hh) continue;
        ctx.fillStyle = 'rgba(0,0,0,.10)';
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(bx, by, cw * 0.68, cell * 0.68, cw * 0.12) : ctx.rect(bx, by, cw * 0.68, cell * 0.68);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.14)';
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(bx + cw * 0.08, by + cell * 0.08, cw * 0.5, cell * 0.24, cw * 0.1)
          : ctx.rect(bx + cw * 0.08, by + cell * 0.08, cw * 0.5, cell * 0.24);
        ctx.fill();
      }
    }
    ctx.fillStyle = 'rgba(255,255,255,.18)';
    ctx.fillRect(x, y, Math.max(2, w * 0.06), hh);
  }

  _ball(ctx) {
    const b = this.ball;
    const R = b.r;
    softShadow(ctx, b.x + R * 0.3, b.y + R * 0.8, R * 0.8, R * 0.24, 0.18);
    // 날개
    const flap = Math.sin(this.t * 22) * (0.4 + this.wing * 0.6);
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.rotate(s * (0.5 + flap * 0.5));
      ctx.beginPath();
      ctx.ellipse(-R * 0.2, s * R * 0.55, R * 0.62, R * 0.26, s * 0.4, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    const g = ctx.createRadialGradient(b.x - R * 0.34, b.y - R * 0.4, R * 0.1, b.x, b.y, R);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.6, '#fff7f3');
    g.addColorStop(1, '#f2cec6');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y, R, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(120,92,84,.75)';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(b.x + s * R * 0.28 + R * 0.2, b.y - R * 0.08, Math.max(1.2, R * 0.07), 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#9edfb0';
    ctx.beginPath();
    ctx.ellipse(b.x + R * 0.1, b.y - R * 0.92, R * 0.13, R * 0.07, 0.5, 0, TAU);
    ctx.fill();
  }

  debug() {
    return {
      type: this.type, over: this.over, score: this.score, pipes: this.pipes.length,
      started: this.started, active: this.active.size,
      ball: { x: Math.round(this.ball.x), y: Math.round(this.ball.y), vy: Math.round(this.ball.vy) },
      canvas: [Math.round(this.w), Math.round(this.h)],
    };
  }
}
