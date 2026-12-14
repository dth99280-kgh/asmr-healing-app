/* shot.js — v1.7.2 도파민존 「말랑 슈팅」
   레퍼런스(말랑꾹 도파민존)의 4번 칸 아이콘은 '초콜릿 공을 쏘아 파스텔 말랑이를 맞히는' 그림이다.
   실제 플레이 영상은 아직 확인하지 못했으므로, 여기서는 우리 해석으로 만든다 —
   · 초콜릿 공을 당겨(드래그) 조준하고 놓으면 그 반대로 날아간다 (새총)
   · 화면을 떠다니는 파스텔 말랑이에 맞으면 터지고 점수가 오른다
   · 점수·최고 기록, 발사/명중 소리·진동, 누르는 즉시 조준선이 따라붙는다 */

import { createLayer, resizeLayer, clamp, rand, mulberry } from '../draw.js';

const TAU = Math.PI * 2;
const MAX_TARGETS = 4;

const TARGET_TINTS = [
  ['#ffd3e2', '#f79ab9', '#d9708f'],   // 분홍
  ['#e2d6ff', '#b79bf0', '#8f6fc9'],   // 라일락
  ['#d6f5e6', '#93dfc0', '#5fae92'],   // 민트
  ['#ffe9c4', '#ffcf7d', '#d9a04c'],   // 살구
  ['#d8ecff', '#9cc9f2', '#6597c9'],   // 하늘
];

export class MalangShooting {
  constructor({ audio = null, haptic = null, onAction = null, onHud = null, onScore = null } = {}) {
    this.type = 'shot';
    this.name = '말랑 슈팅';
    this.audio = audio;
    this.haptic = haptic;
    this.onAction = onAction;
    this.onHud = onHud;
    this.onScore = onScore;
    this.w = 0;
    this.h = 0;
    this.layer = createLayer();
    this.baseKey = '';
    this.active = new Map();
    this.reset();
  }

  reset() {
    this.t = 0;
    this.score = 0;
    this.shots = 0;
    this.hits = 0;
    this.over = false;
    this.msg = '';
    this.msgT = 0;
    this.bursts = [];
    this.ripples = [];
    this.aim = null;              // { dx, dy } 손가락 방향
    this.ball = { x: this.w / 2, y: this.h * 0.82, vx: 0, vy: 0, flying: false, t: 0 };
    this.targets = [];
    this._fillTargets();
    this._hud();
  }

  resize(w, h) {
    const first = !(this.w > 20);
    const key = `${Math.round(w)}x${Math.round(h)}`;
    this.w = Math.max(1, w);
    this.h = Math.max(1, h);
    this._paintBase();
    this._layoutAnchors();
    // 화면 크기가 바뀌면 표적을 다시 배치한다 (0 크기에서 만들어진 자리 보정)
    if (first || key !== this._geoKey) {
      this._geoKey = key;
      this.targets = [];
      this._fillTargets();
    }
    this._hud();
  }

  _layoutAnchors() {
    const { w, h } = this;
    this.ballR = clamp(Math.min(w, h) * 0.055, 12, 26);
    this.targetR = clamp(Math.min(w, h) * 0.075, 16, 34);
    if (!this.ball.flying) {
      this.ball.x = w / 2;
      this.ball.y = h * 0.82;
    }
  }

  _fillTargets() {
    while (this.targets.length < MAX_TARGETS) {
      this.targets.push(this._newTarget(this.targets.length));
    }
  }

  _newTarget(i, avoid = null) {
    const { w, h } = this;
    const r = this.targetR || 22;
    const rnd = mulberry(1000 + i * 37 + Math.round(this.t * 60));
    for (let k = 0; k < 30; k++) {
      const x = rand(w * 0.17, w * 0.83);
      const y = rand(h * 0.13, h * 0.50);
      let ok = true;
      for (const o of this.targets) {
        if (!o || o === avoid) continue;
        if (Math.hypot(o.x - x, o.y - y) < r * 3.0) { ok = false; break; }
      }
      if (ok) {
        return {
          x, y, r,
          ph: rnd() * TAU,
          sp: 0.25 + rnd() * 0.45,
          amp: r * (0.20 + rnd() * 0.30),
          drift: (rnd() - 0.5) * w * 0.05,
          tint: TARGET_TINTS[Math.floor(rnd() * TARGET_TINTS.length)],
          born: this.t,
          dead: 0,
          scale: 0,
        };
      }
    }
    return { x: w * 0.5, y: h * 0.3, r, ph: 0, sp: 0.4, amp: r * 0.2, drift: 0,
      tint: TARGET_TINTS[0], born: this.t, dead: 0, scale: 0 };
  }

  _hud() {
    if (typeof this.onHud === 'function') {
      this.onHud({
        kind: 'shot', score: this.score, unit: '개', combo: 0, hearts: null,
        meta: this.msg || '초콜릿 공을 당겨 조준하세요 · 말랑이를 맞히면 터져요',
      });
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
    sky.addColorStop(0, '#efe6ff');
    sky.addColorStop(0.42, '#f6ecff');
    sky.addColorStop(0.76, '#fff1f6');
    sky.addColorStop(1, '#ffe9ef');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    // 아래쪽 보라 바닥 — 새총이 놓인 자리
    const floor = g.createLinearGradient(0, h * 0.72, 0, h);
    floor.addColorStop(0, 'rgba(206,186,240,0)');
    floor.addColorStop(0.55, 'rgba(198,176,236,0.30)');
    floor.addColorStop(1, 'rgba(178,152,224,0.62)');
    g.fillStyle = floor;
    g.fillRect(0, h * 0.72, w, h * 0.28);
    // 은은한 반점
    const rnd = mulberry(4517);
    for (let i = 0; i < 26; i++) {
      const x = rnd() * w, y = rnd() * h * 0.8, r = 1 + rnd() * 2.6;
      g.globalAlpha = 0.10 + rnd() * 0.18;
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
  }

  /* ── 입력 ───────────────────────────────────────── */
  _near(x, y) {
    const d = Math.hypot(x - this.ball.x, y - this.ball.y);
    return d < (this.ballR || 18) * 4.2;
  }

  pointerDown(id, x, y) {
    if (this.over) return false;
    this.active.set(id, { x, y });
    if (this.ball.flying) return true;
    if (!this._near(x, y)) {
      // 공에서 조금 떨어진 곳을 눌러도 조준을 시작한다 (터치 즉각 반응)
      this.ball.x = clamp(this.ball.x, 0, this.w);
    }
    this.aim = { dx: 0, dy: 0, id };
    if (this.audio) this.audio.chocoFlick(0.4);
    if (this.haptic) this.haptic('tap');
    return true;
  }

  pointerMove(id, x, y) {
    const a = this.active.get(id);
    if (!a) return false;
    a.x = x;
    a.y = y;
    if (this.aim && this.aim.id === id && !this.ball.flying) {
      let dx = x - this.ball.x;
      let dy = y - this.ball.y;
      const len = Math.hypot(dx, dy);
      const max = Math.min(this.w, this.h) * 0.42;
      if (len > max) { dx = (dx / len) * max; dy = (dy / len) * max; }
      this.aim.dx = dx;
      this.aim.dy = dy;
      if (this.onAction) this.onAction('aim', { x, y, power: clamp(len / max, 0, 1) });
    }
    return true;
  }

  pointerUp(id) {
    if (!this.active.has(id)) return false;
    this.active.delete(id);
    if (this.aim && this.aim.id === id && !this.ball.flying) {
      const { dx, dy } = this.aim;
      this.aim = null;
      const len = Math.hypot(dx, dy);
      if (len < (this.ballR || 18) * 0.9) return true;   // 살짝 누른 건 발사 아님
      this._fire(dx, dy);
    }
    return true;
  }

  _fire(dx, dy) {
    const k = 6.0;                       // 당긴 만큼의 세기
    this.ball.vx = -dx * k;
    this.ball.vy = -dy * k;
    this.ball.flying = true;
    this.ball.t = 0;
    this.shots += 1;
    if (this.audio) this.audio.chocoFlick(1);
    if (this.haptic) this.haptic('tap');
    if (this.onAction) this.onAction('fire', { x: this.ball.x, y: this.ball.y, power: 1 });
  }

  /* ── 진행 ───────────────────────────────────────── */
  update(dt) {
    const d = Math.min(0.05, Math.max(0, dt));
    const { w, h } = this;
    if (!(w > 20) || this.over) return;
    this.t += d;
    if (this.msgT > 0) this.msgT -= d;

    // 표적 — 살짝 떠다니고, 태어날 때 톡 튀어나온다
    for (let i = 0; i < this.targets.length; i++) {
      const o = this.targets[i];
      o.scale = Math.min(1, o.scale + d * 4.2);
      if (o.dead > 0) {
        o.dead -= d;
        if (o.dead <= 0) {
          this.targets[i] = this._newTarget(i, o);
        }
        continue;
      }
      o.x += Math.sin(this.t * o.sp + o.ph) * o.amp * d * 1.6 + o.drift * d;
      o.y += Math.cos(this.t * o.sp * 1.3 + o.ph) * o.amp * d * 0.9;
      if (o.x < o.r * 1.2) { o.x = o.r * 1.2; o.drift = Math.abs(o.drift); }
      if (o.x > w - o.r * 1.2) { o.x = w - o.r * 1.2; o.drift = -Math.abs(o.drift); }
      if (o.y < o.r * 1.1) o.y = o.r * 1.1;
      if (o.y > h * 0.66) o.y = h * 0.66;
    }

    // 공
    const b = this.ball;
    if (b.flying) {
      b.t += d;
      b.vy += 620 * d;
      b.x += b.vx * d;
      b.y += b.vy * d;
      if (b.x < b.vx * d - this.ballR || b.x > w + this.ballR) {
        // 옆 벽에 부딪히면 튕긴다 — 한 번만
        if (b.x < 0 || b.x > w) { b.vx *= -0.7; b.x = clamp(b.x, 0, w); }
      }
      // 명중 판정
      for (const o of this.targets) {
        if (o.dead > 0) continue;
        if (Math.hypot(o.x - b.x, o.y - b.y) < o.r + this.ballR * 0.85) {
          this._pop(o);
          this._restBall();
          break;
        }
      }
      if (b.flying && (b.y > h + this.ballR * 2 || b.y < -h * 0.4 || b.t > 2.6)) {
        if (b.t > 2.6 && b.y > h) { /* 아래로 떨어짐 */ }
        this._restBall();
      }
    } else {
      b.y += (h * 0.82 - b.y) * Math.min(1, d * 9);
    }

    // 터진 조각
    for (const p of this.bursts) {
      p.vy += 900 * d;
      p.x += p.vx * d;
      p.y += p.vy * d;
      p.life -= d * 1.15;
    }
    this.bursts = this.bursts.filter((p) => p.life > 0);
    for (const r of this.ripples) { r.life -= d * 2.2; r.r += d * 220; }
    this.ripples = this.ripples.filter((r) => r.life > 0);
  }

  _restBall() {
    this.ball.flying = false;
    this.ball.t = 0;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.y = this.h * 0.82;
    this.ball.x = this.w / 2;
  }

  _pop(o) {
    o.dead = 0.001;
    this.score += 1;
    this.hits += 1;
    const n = 12;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + rand(-0.2, 0.2);
      const sp = rand(60, 230);
      this.bursts.push({
        x: o.x + Math.cos(a) * o.r * 0.4,
        y: o.y + Math.sin(a) * o.r * 0.4,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
        r: o.r * rand(0.10, 0.24), life: 1,
        c: o.tint[i % 3],
      });
    }
    this.ripples.push({ x: o.x, y: o.y, r: o.r * 0.6, life: 1, c: o.tint[1] });
    this.msg = `명중! ${this.score}개`;
    this.msgT = 1.2;
    if (this.audio) this.audio.popitPop(1);
    if (this.haptic) this.haptic('pop');
    if (this.onAction) this.onAction('hit', { x: o.x, y: o.y, power: 1 });
    if (typeof this.onScore === 'function') this.onScore(this.score);
    this._hud();
  }

  /* ── 그리기 ─────────────────────────────────────── */
  draw(ctx) {
    const { w, h } = this;
    if (!(w > 20)) return;
    ctx.drawImage(this.layer.canvas, 0, 0, w, h);

    // 조준선 — 당긴 반대 방향으로 점선
    if (this.aim && !this.ball.flying) {
      const { dx, dy } = this.aim;
      const len = Math.hypot(dx, dy);
      if (len > 6) {
        const ux = -dx / len, uy = -dy / len;
        const L = Math.min(w, h) * 0.7;
        ctx.save();
        // 실제 탄도와 같은 식으로 점을 찍는다 (발사 속도 = -당김 * 6, 중력 620)
        const vx = -dx * 6, vy = -dy * 6;
        for (let i = 1; i <= 20; i++) {
          const t = i * 0.055;
          const px = this.ball.x + vx * t;
          const py = this.ball.y + vy * t + 0.5 * 620 * t * t;
          if (py > this.h + 20) break;
          ctx.globalAlpha = 0.62 * (1 - i / 22) + 0.10;
          ctx.fillStyle = '#8f6fc9';
          ctx.beginPath();
          ctx.arc(px, py, Math.max(1.4, this.ballR * 0.15), 0, TAU);
          ctx.fill();
        }
        // 당긴 자리 — 손가락 쪽으로 늘어난 공
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = 'rgba(122,74,44,0.85)';
        ctx.beginPath();
        ctx.arc(this.ball.x + dx * 0.55, this.ball.y + dy * 0.55, this.ballR * 0.55, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }

    // 표적
    for (const o of this.targets) {
      if (o.dead > 0) continue;
      this._drawTarget(ctx, o);
    }

    // 터진 조각과 파문
    for (const r of this.ripples) {
      ctx.save();
      ctx.globalAlpha = clamp(r.life, 0, 1) * 0.55;
      ctx.strokeStyle = r.c;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
    for (const p of this.bursts) {
      ctx.save();
      ctx.globalAlpha = clamp(p.life, 0, 1);
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * clamp(p.life + 0.35, 0, 1), 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // 초콜릿 공
    this._drawBall(ctx);
  }

  _drawTarget(ctx, o) {
    const r = o.r * clamp(o.scale, 0, 1) * (1 + Math.sin(this.t * 2.2 + o.ph) * 0.03);
    const [c1, c2, c3] = o.tint;
    ctx.save();
    ctx.translate(o.x, o.y);
    // 그림자
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = c3;
    ctx.beginPath();
    ctx.ellipse(0, r * 1.05, r * 0.72, r * 0.20, 0, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    // 귀
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(sx * r * 0.52, -r * 0.82, r * 0.22, r * 0.20, sx * 0.3, 0, TAU);
      ctx.fillStyle = c2;
      ctx.fill();
    }
    // 몸통
    const g = ctx.createRadialGradient(-r * 0.30, -r * 0.36, r * 0.12, 0, 0, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.42, c1);
    g.addColorStop(0.85, c2);
    g.addColorStop(1, c3);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = Math.max(1, r * 0.06);
    ctx.stroke();
    // 얼굴
    ctx.fillStyle = 'rgba(78,52,66,0.92)';
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(sx * r * 0.28, -r * 0.06, Math.max(1.2, r * 0.075), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = '#ff9db4';
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(sx * r * 0.50, r * 0.18, r * 0.13, r * 0.09, 0, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(78,52,66,0.85)';
    ctx.lineWidth = Math.max(1, r * 0.055);
    ctx.beginPath();
    ctx.arc(0, r * 0.14, r * 0.14, 0.18 * Math.PI, 0.82 * Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  _drawBall(ctx) {
    const b = this.ball;
    const r = this.ballR || 18;
    ctx.save();
    if (!b.flying) {
      // 새총 — 두 갈래 나무 기둥
      ctx.save();
      ctx.strokeStyle = '#b08fd0';
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(4, r * 0.55);
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(b.x + sx * r * 0.95, b.y + r * 0.35);
        ctx.lineTo(b.x + sx * r * 1.05, b.y + r * 2.5);
        ctx.stroke();
      }
      ctx.lineWidth = Math.max(5, r * 0.62);
      ctx.beginPath();
      ctx.moveTo(b.x, b.y + r * 1.5);
      ctx.lineTo(b.x, b.y + r * 3.0);
      ctx.stroke();
      // 고무줄 두 줄
      ctx.strokeStyle = 'rgba(180,140,220,0.75)';
      ctx.lineWidth = Math.max(2, r * 0.18);
      ctx.beginPath();
      ctx.moveTo(b.x - r * 0.95, b.y + r * 0.30);
      ctx.lineTo(b.x, b.y + r * 0.05);
      ctx.lineTo(b.x + r * 0.95, b.y + r * 0.30);
      ctx.stroke();
      ctx.restore();
    }
    const g = ctx.createRadialGradient(b.x - r * 0.32, b.y - r * 0.38, r * 0.10, b.x, b.y, r);
    g.addColorStop(0, '#a9744e');
    g.addColorStop(0.42, '#7c4a2c');
    g.addColorStop(1, '#4a2a17');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y, r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,240,224,0.85)';
    ctx.beginPath();
    ctx.ellipse(b.x - r * 0.34, b.y - r * 0.40, r * 0.22, r * 0.13, -0.6, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /* 진단용 */
  debug() {
    return {
      type: 'shot', score: this.score, shots: this.shots, hits: this.hits,
      flying: this.ball.flying, aiming: !!this.aim,
      targets: this.targets.filter((o) => o.dead <= 0).length,
      targetList: this.targets.filter((o) => o.dead <= 0)
        .map((o) => [Math.round(o.x), Math.round(o.y), Math.round(o.r)]),
      ball: [Math.round(this.ball.x), Math.round(this.ball.y)],
    };
  }
}
