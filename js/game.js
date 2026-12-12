/* game.js — 미니게임 「말랑이 점프」 (v1.3.8)
   탭하면 점프, 다가오는 말랑 장애물을 넘는다. 거리가 점수, 5콤보마다 빨라진다.
   30~60초 한 판 — 부딪혀도 벌칙은 없고 조용히 끝나 점수·최고 기록을 보여준다.
   기존 스테이지 배경·오디오·의성어·진동을 그대로 재사용한다. */

import { drawStage } from './stage.js';
import { ART, clamp, ellipseGrad, softShadow, roundRect } from './draw.js';

const GRAVITY = 2900;
const JUMP_V = -1010;
const ROUND_MS = 60000;          // 한 판 최대 60초
const START_SPEED = 288;
const SPEED_STEP = 16;           // 5콤보마다
const COMBO_STEP = 5;
const SPACING = 12;              // px당 1점 → 거리 점수
const MAX_HEARTS = 3;            // 세 번 부딪히면 한 판을 마무리한다 (점수는 그대로)

const BLOB_COLORS = [
  ['#ffd9e4', '#ff9db7', '#ef7fa0'],
  ['#d9f5ec', '#8fd9c4', '#6fc2ac'],
  ['#e5ddff', '#b7a4ee', '#9a86d8'],
  ['#fff0d6', '#ffc98a', '#f0b06a'],
  ['#d9ecff', '#a6c9f2', '#86afdd'],
];

function hash(i) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export class SquishyJump {
  constructor({ audio = null, haptic = null, onAction = null, onHud = null, onEnd = null } = {}) {
    this.type = 'jump';
    this.name = '말랑이 점프';
    this.audio = audio;
    this.haptic = haptic;
    this.onAction = onAction;
    this.onHud = onHud;
    this.onEnd = onEnd;
    this.w = 0;
    this.h = 0;
    this.reset();
  }

  /* ── 판 준비 ─────────────────────────────────────── */
  reset() {
    this.over = false;
    this.started = false;
    this.reason = '';
    this.dist = 0;
    this.score = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.hearts = MAX_HEARTS;
    this.speed = START_SPEED;
    this.timeMs = 0;
    this.obs = [];
    this.nextSpawn = 0.9;
    this.seed = 0;
    this.land = 0;          // 착지 눌림 애니메이션
    this.hurt = 0;
    this.cleared = 0;
    this.squash = 0;
    this.lastHud = '';
    this._layout();
  }

  _layout() {
    const w = this.w, h = this.h;
    if (!(w > 10) || !(h > 10)) return;
    this.r = clamp(Math.min(w, h) * 0.085, 17, 34);
    this.groundY = h * 0.80;
    this.bx = w * 0.26;
    this.byGround = this.groundY - this.r;
    this.by = this.byGround;
    this.vy = 0;
    this.grounded = true;
  }

  resize(w, h) {
    const wasGrounded = this.grounded && !this.over;
    this.w = w;
    this.h = h;
    this._layout();
    if (!wasGrounded && this.over) { /* 결과 화면에서도 그대로 */ }
  }

  start() {
    this.started = true;
    this.paintHud();
  }

  /* ── 조작 ────────────────────────────────────────── */
  jump() {
    if (this.over) return false;
    if (!this.started) this.start();
    if (this.grounded) {
      this.vy = JUMP_V;
      this.grounded = false;
      this.squash = 1;
      if (this.audio) (this.audio.squishRelease ? this.audio.squishRelease() : this.audio.uiPop?.());
      if (this.haptic) this.haptic('jump');
      this.emit('jump', { x: this.bx, y: this.by - this.r * 0.4, power: 0.8 });
      return true;
    }
    // 공중에서 한 번 더 — 살짝만 떠오르게 (벌칙 없이 답답함만 푼다)
    if (this.vy > -420) {
      this.vy = Math.min(this.vy, -420);
      this.squash = 0.7;
      if (this.audio) this.audio.uiPop?.();
      this.emit('jump', { x: this.bx, y: this.by - this.r * 0.4, power: 0.5 });
      return true;
    }
    return false;
  }

  pointerDown() { return this.jump(); }
  pointerMove() {}
  pointerUp() {}
  cancelAll() {}

  emit(kind, info = {}) {
    if (typeof this.onAction === 'function') {
      try { this.onAction(kind, info); } catch (e) { /* 연출 실패는 조작을 막지 않는다 */ }
    }
  }

  /* ── 한 프레임 ───────────────────────────────────── */
  update(dt) {
    if (!(this.w > 10) || !(this.h > 10)) return;
    const d = Math.min(dt, 0.05);
    this.land = Math.max(0, this.land - d * 3.2);
    this.squash = Math.max(0, this.squash - d * 3.4);
    this.hurt = Math.max(0, this.hurt - d * 2);

    if (!this.over) {
      this.timeMs += d * 1000;
      this.dist += this.speed * d;
      this.score = Math.floor(this.dist / SPACING);
      if (this.timeMs >= ROUND_MS) { this.end('time'); this.paintHud(); return; }
    }

    // 공 물리
    this.vy += GRAVITY * d;
    this.by += this.vy * d;
    if (this.by >= this.byGround) {
      if (!this.grounded) { this.land = 1; if (this.haptic) this.haptic('land'); }
      this.by = this.byGround;
      this.vy = 0;
      this.grounded = true;
    }

    if (this.over) { this.updateObstacles(d, false); this.paintHud(); return; }

    // 장애물 등장
    this.nextSpawn -= d;
    if (this.nextSpawn <= 0) {
      this.spawn();
      const gap = clamp(1.22 - this.speed / 2000, 0.82, 1.3);
      this.nextSpawn = gap * (0.92 + Math.random() * 0.22);
    }
    this.updateObstacles(d, true);
    this.paintHud();
  }

  updateObstacles(d, live) {
    const r = this.r;
    for (let i = this.obs.length - 1; i >= 0; i--) {
      const o = this.obs[i];
      o.x -= this.speed * d;
      o.t += d;
      if (live && !o.passed && o.x + o.w < this.bx - r * 0.4) {
        o.passed = true;
        this.clearedOn(o);
      }
      if (live && !o.passed && this.hits(o)) {
        this.bump(o);
        return;
      }
      if (o.x + o.w < -40) this.obs.splice(i, 1);
    }
  }

  hits(o) {
    const r = this.r * 0.86;                 // 살짝 봐주는 판정
    const cx = clamp(this.bx, o.x, o.x + o.w);
    const cy = clamp(this.by, this.groundY - o.h, this.groundY);
    const dx = this.bx - cx;
    const dy = this.by - cy;
    return dx * dx + dy * dy < r * r;
  }

  spawn() {
    this.seed += 1;
    const rnd = hash(this.seed);
    const hgt = this.r * (1.25 + rnd * 0.85);
    const wid = this.r * (0.82 + hash(this.seed + 7) * 0.6);
    this.obs.push({
      x: this.w + wid + 10,
      w: wid,
      h: hgt,
      t: 0,
      passed: false,
      tint: BLOB_COLORS[this.seed % BLOB_COLORS.length],
      wob: rnd * 6.28,
    });
  }

  clearedOn() {
    this.combo += 1;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.cleared += 1;
    this.score = Math.floor(this.dist / SPACING);
    if (this.audio) this.audio.uiPop?.();
    if (this.haptic) this.haptic('clear');
    this.emit('clear', { x: this.bx + this.r * 0.6, y: this.by - this.r, power: 0.5 + Math.min(0.4, this.combo * 0.03) });
    if (this.combo % COMBO_STEP === 0) {
      this.speed = Math.min(780, this.speed + SPEED_STEP);
      if (this.audio) this.audio.uiTap?.();
      if (this.haptic) this.haptic('speed');
      this.emit('speed', { x: this.w * 0.5, y: this.h * 0.3, power: 1 });
    }
  }

  /** 부딪힘 — 벌칙 없이 하트만 하나 줄고 콤보가 쉬며, 장애물은 뒤로 밀린다 */
  bump(o) {
    this.hearts -= 1;
    this.combo = 0;
    this.hurt = 1;
    this.grounded = false;
    this.vy = Math.min(this.vy, -260);
    this.speed = Math.max(START_SPEED, this.speed - 24);
    o.passed = true;
    o.x -= this.r * 1.4;
    if (this.audio) this.audio.jellySquish?.();
    if (this.haptic) this.haptic('bump');
    this.emit('bump', { x: this.bx + this.r * 0.5, y: this.by, power: 0.9 });
    if (this.hearts <= 0) { this.end('collide'); return; }
    this.paintHud(true);
  }

  end(reason = 'collide') {
    if (this.over) return;
    this.over = true;
    this.reason = reason;
    this.score = Math.floor(this.dist / SPACING);
    if (reason === 'collide') {
      this.hurt = 1;
      this.vy = Math.min(this.vy, -240);
      this.grounded = false;
      if (this.audio) this.audio.jellySquish?.();
      if (this.haptic) this.haptic('end');
      this.emit('bump', { x: this.bx + this.r * 0.5, y: this.by, power: 0.9 });
    } else {
      if (this.audio) this.audio.jellyWobble?.();
      if (this.haptic) this.haptic('end');
    }
    this.paintHud(true);
    const result = this.result();
    if (typeof this.onEnd === 'function') {
      try { this.onEnd(result); } catch (e) { /* noop */ }
    }
    return result;
  }

  result() {
    return {
      score: this.score,
      combo: this.bestCombo,
      cleared: this.cleared,
      ms: Math.round(this.timeMs),
      reason: this.reason,
    };
  }

  paintHud(force = false) {
    if (typeof this.onHud !== 'function') return;
    const key = `${this.score}|${this.combo}|${this.hearts}|${this.over}`;
    if (!force && key === this.lastHud) return;
    this.lastHud = key;
    try {
      this.onHud({ score: this.score, combo: this.combo, hearts: this.hearts, over: this.over, ms: Math.round(this.timeMs) });
    } catch (e) { /* noop */ }
  }

  /* ── 그리기 ──────────────────────────────────────── */
  draw(ctx) {
    const { w, h, r } = this;
    if (!(w > 10) || !(h > 10)) return;
    drawStage(ctx, w, h, { variant: ART.variant });
    this._drawBackdrop(ctx);

    // 바닥 — 부드러운 말랑 지면 (그라데이션은 크기당 한 번만 만든다)
    const gy = this.groundY;
    const C = this._gradients(ctx);
    ctx.fillStyle = C.ground;
    ctx.fillRect(0, gy, w, h - gy);
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, gy + 1);
    ctx.lineTo(w, gy + 1);
    ctx.stroke();

    // 지면 위 옅은 물결 — 속도감
    ctx.save();
    const off = (this.dist * 0.35) % 64;
    ctx.strokeStyle = 'rgba(240,200,205,0.5)';
    ctx.lineWidth = 2;
    for (let x = -off; x < w + 64; x += 64) {
      ctx.beginPath();
      ctx.ellipse(x + 24, gy + 34, 20, 5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // 장애물
    for (const o of this.obs) this._drawBlob(ctx, o, false);

    // 말랑이 — 공중이면 살짝 늘고 착지하면 눌린다
    this._drawBall(ctx);

    // 결과 순간의 부드러운 빛
    if (this.over && this.hurt > 0) {
      ctx.save();
      ctx.globalAlpha = this.hurt;
      ctx.translate(this.bx, this.by);
      ctx.fillStyle = C.hurt;
      ctx.fillRect(-this.bx, -this.by, w, h);
      ctx.restore();
    }
  }

  /** 아주 먼 언덕과 구름 — 거리에 따라 천천히 흐르는 패럴랙스 (힐링 톤 유지) */
  _drawBackdrop(ctx) {
    const { w, h } = this;
    const gy = this.groundY;
    const layers = [
      { sp: 0.030, rx: w * 0.58, ry: gy * 0.24, col: 'rgba(255,232,238,0.58)' },
      { sp: 0.062, rx: w * 0.44, ry: gy * 0.16, col: 'rgba(252,226,242,0.48)' },
    ];
    layers.forEach((L, i) => {
      const span = w + L.rx * 2;
      const off = (this.dist * L.sp + i * span * 0.5) % span;
      ctx.fillStyle = L.col;
      for (let k = -1; k <= 1; k++) {
        const x = k * span - off + L.rx;
        ctx.beginPath();
        ctx.ellipse(x, gy + 2, L.rx, L.ry, 0, Math.PI, 0);
        ctx.fill();
      }
    });
    const clouds = [[0.16, 0.15, 1.0], [0.58, 0.09, 0.8], [0.84, 0.22, 0.62]];
    clouds.forEach(([cx0, cy0, s], i) => {
      const drift = (this.dist * (0.008 + i * 0.004) + i * 160) % (w + 260);
      const x = cx0 * w + drift - 80;
      const y = h * cy0;
      ctx.fillStyle = `rgba(255,255,255,${(0.46 * s).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(x, y, 44 * s, 15 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 28 * s, y + 4 * s, 26 * s, 10 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  /** 프레임마다 그라데이션을 새로 만들지 않도록 크기·공 반지름별로 캐시한다 */
  _gradients(ctx) {
    const key = `${Math.round(this.w)}x${Math.round(this.h)}x${Math.round(this.r)}`;
    if (this._gKey === key && this._g) return this._g;
    const gy = this.groundY;
    const ground = ctx.createLinearGradient(0, gy - 4, 0, this.h);
    ground.addColorStop(0, 'rgba(255,246,241,0.96)');
    ground.addColorStop(0.28, 'rgba(255,238,232,0.9)');
    ground.addColorStop(1, 'rgba(248,225,222,0.72)');
    const r = this.r;
    const ball = ctx.createRadialGradient(-r * 0.34, -r * 0.42, r * 0.15, 0, 0, r * 1.08);
    ball.addColorStop(0, '#fffaf6');
    ball.addColorStop(0.42, '#ffe2d8');
    ball.addColorStop(0.78, '#ffb9ab');
    ball.addColorStop(1, '#f19786');
    const hurt = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 5);
    hurt.addColorStop(0, 'rgba(255,190,214,0.30)');
    hurt.addColorStop(1, 'rgba(255,190,214,0)');
    this._g = { ground, ball, hurt, blobs: new Map() };
    this._gKey = key;
    return this._g;
  }

  /** 장애물 색·높이별 그라데이션 캐시 (재생성 없이 재사용) */
  _blobGrad(ctx, o) {
    const C = this._gradients(ctx);
    const key = `${o.tint[1]}|${Math.round(o.h)}`;
    let g = C.blobs.get(key);
    if (!g) {
      const hh = Math.round(o.h);
      g = ctx.createLinearGradient(0, -hh / 2, 0, hh / 2);
      g.addColorStop(0, o.tint[0]);
      g.addColorStop(0.55, o.tint[1]);
      g.addColorStop(1, o.tint[2]);
      if (C.blobs.size > 40) C.blobs.clear();
      C.blobs.set(key, g);
    }
    return g;
  }

  _drawBall(ctx) {
    const { bx, by, r } = this;
    const stretch = clamp(this.vy / 1400, -0.22, 0.26);
    const sx = 1 - stretch * 0.55 - this.land * 0.16 + this.squash * 0.04;
    const sy = 1 + stretch * 0.55 - this.land * 0.2 + this.squash * 0.1;

    softShadow(ctx, bx, this.groundY + 2, r * 1.15, r * 0.26, 0.24);

    ctx.save();
    ctx.translate(bx, by);
    ctx.scale(sx, sy);

    ctx.fillStyle = this._gradients(ctx).ball;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // 윗면 하이라이트
    ellipseGrad(ctx, -r * 0.3, -r * 0.42, r * 0.56, r * 0.4, [
      [0, 'rgba(255,255,255,0.75)'],
      [0.6, 'rgba(255,255,255,0.18)'],
      [1, 'rgba(255,255,255,0)'],
    ]);

    // 얼굴 — 콤보가 오르면 눈이 동그래진다
    const eyeR = r * (0.10 + Math.min(0.05, this.combo * 0.004));
    ctx.fillStyle = '#5c4240';
    ctx.beginPath();
    ctx.ellipse(-r * 0.28, -r * 0.06, eyeR, eyeR * 1.15, 0, 0, Math.PI * 2);
    ctx.ellipse(r * 0.28, -r * 0.06, eyeR, eyeR * 1.15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,143,174,0.62)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.5, r * 0.16, r * 0.15, r * 0.09, 0, 0, Math.PI * 2);
    ctx.ellipse(r * 0.5, r * 0.16, r * 0.15, r * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8b5b58';
    ctx.lineWidth = Math.max(1.4, r * 0.05);
    ctx.lineCap = 'round';
    if (this.over) {
      // 부딪힌 뒤 — 놀란 작은 입
      ctx.fillStyle = 'rgba(139,91,88,0.85)';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.2, r * 0.06, r * 0.05, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // 스쿼시 얼굴처럼 작게 웃는 입 (아래로 불룩한 곡선)
      ctx.beginPath();
      ctx.moveTo(-r * 0.1, r * 0.14);
      ctx.quadraticCurveTo(0, r * 0.26, r * 0.1, r * 0.14);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawBlob(ctx, o, small) {
    const top = this.groundY - o.h;
    const wob = Math.sin(o.t * 3.4 + o.wob) * 2.2;
    const cx = o.x + o.w / 2;
    const cy = top + o.h / 2 + wob * 0.3;

    softShadow(ctx, cx, this.groundY + 2, o.w * 0.72, o.h * 0.14, 0.22);

    ctx.save();
    ctx.translate(cx, cy);
    const sx = 1 + wob * 0.004;
    const sy = 1 - wob * 0.004;
    ctx.scale(sx, sy);
    ctx.fillStyle = this._blobGrad(ctx, o);
    roundRect(ctx, -o.w / 2, -o.h / 2, o.w, o.h, Math.min(o.w, o.h) * 0.42);
    ctx.fill();

    ellipseGrad(ctx, -o.w * 0.18, -o.h * 0.26, o.w * 0.30, o.h * 0.22, [
      [0, 'rgba(255,255,255,0.55)'],
      [1, 'rgba(255,255,255,0)'],
    ]);

    if (!small) {
      const er = Math.max(1.6, o.w * 0.07);
      ctx.fillStyle = 'rgba(84,64,84,0.62)';
      ctx.beginPath();
      ctx.ellipse(-o.w * 0.16, -o.h * 0.05, er, er * 1.1, 0, 0, Math.PI * 2);
      ctx.ellipse(o.w * 0.16, -o.h * 0.05, er, er * 1.1, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /* ── 검증용 ──────────────────────────────────────── */
  debug() {
    return {
      playing: this.started && !this.over,
      started: this.started,
      over: this.over,
      reason: this.reason,
      y: Math.round(this.by),
      groundY: Math.round(this.byGround),
      vy: Math.round(this.vy),
      grounded: this.grounded,
      score: this.score,
      combo: this.combo,
      bestCombo: this.bestCombo,
      hearts: this.hearts,
      maxHearts: MAX_HEARTS,
      speed: Math.round(this.speed),
      timeMs: Math.round(this.timeMs),
      obstacles: this.obs.length,
      cleared: this.cleared,
      maxMs: ROUND_MS,
      r: Math.round(this.r),
      w: Math.round(this.w),
      h: Math.round(this.h),
      result: this.over ? this.result() : null,
    };
  }

  /** 테스트용 — 말랑이 위에 새 장애물을 놓아 충돌을 만든다.
      기존 장애물을 지우고 하나만 놓으므로 판당 정확히 한 번씩 부딪힌다. */
  forceCollide() {
    this.obs.length = 0;
    this.obs.push({
      x: this.bx - this.r * 0.6,
      w: this.r * 1.2,
      h: this.r * 1.6,
      t: 0,
      passed: false,
      tint: BLOB_COLORS[this.obs.length % BLOB_COLORS.length],
      wob: 0,
    });
    return this.debug();
  }

  /** 테스트용 — 장애물을 하나 통과한 것과 같은 상태로 만든다 */
  forceClear() {
    this.clearedOn();
    return this.debug();
  }

  /** 테스트용 — 시간 종료와 같은 방식으로 판을 끝낸다 */
  forceEnd(reason = 'time') {
    this.timeMs = Math.max(this.timeMs, ROUND_MS);
    return this.end(reason);
  }
}

export { ROUND_MS, START_SPEED };
