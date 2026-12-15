/* catkeys.js — v1.8.1 새 장난감 「고양이 키보드」
   분홍 젤리 키마다 고양이 발바닥이 찍혀 있다. 누르면 키가 말랑하게 꺼지고, 아래 고양이가
   표정을 바꾸며 야옹(높은 키) · 골골(낮은 키) 하고 운다. 키마다 울음 높이가 다르다.
   · 세 번 두드리면 골골송 — 눈을 감고 볼이 부풀며 진동이 길게 남는다.
   · 키를 문지르면 옆 키로 옮겨 가며 연달아 운다. */

import { clamp, rand } from '../draw.js';
import { KeyBoard, keyBody, NOTES } from './keys.js';

const TAU = Math.PI * 2;
const NOTE_NAMES = ['낮은 도', '레', '미', '솔', '라', '도', '레', '미', '솔'];

export class CatKeys extends KeyBoard {
  constructor(opts = {}) {
    super(opts);
    this.type = 'catkeys';
    this.name = '고양이 키보드';
    this.cols = 3;
    this.rows = 3;
    this.bgTop = '#fff0f5';
    this.bgMid = '#fff6f0';
    this.bgBot = '#ffeef6';
    this.reset();
  }

  _hudText() {
    const n = this.lastNote != null ? NOTE_NAMES[this.lastNote] : '도';
    return `${this.hits}번 쓰다듬었어요 · 고양이 소리 ${n}`;
  }

  reset() {
    super.reset();
    this.lastNote = 0;
    this.purrs = 0;
    this.streak = 0;
    this.happy = 0;
    this.blink = 0;
    this.nextBlink = 1.4;
    this.bubble = 0;
    this.bubbleText = '';
    this.paws = [];
  }

  _layout() {
    super._layout();
    const g = this.grid;
    const b = this.board;
    if (!g || !b) return;
    // 키판을 위로 올려 아래에 고양이 얼굴 자리를 만든다
    const shift = Math.max(0, (g.y - (b.y + b.h * 0.04)));
    g.y -= shift;
    for (const k of this.keys) k.y -= shift;
    const faceTop = g.y + g.h + Math.max(6, b.h * 0.02);
    const faceH = Math.max(20, b.y + b.h - faceTop - 2);
    const R = Math.min(b.w * 0.30, faceH * 0.52);
    this.cat = { cx: b.x + b.w / 2, cy: faceTop + faceH * 0.52 + R * 0.18, R: Math.max(10, R) };
  }

  _paintBoard(g) {
    const b = this.board;
    g.save();
    g.fillStyle = 'rgba(255,255,255,.58)';
    const r = Math.min(26, b.w * 0.06);
    g.beginPath();
    g.moveTo(b.x + r, b.y);
    g.arcTo(b.x + b.w, b.y, b.x + b.w, b.y + b.h, r);
    g.arcTo(b.x + b.w, b.y + b.h, b.x, b.y + b.h, r);
    g.arcTo(b.x, b.y + b.h, b.x, b.y, r);
    g.arcTo(b.x, b.y, b.x + b.w, b.y, r);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.92)';
    g.lineWidth = 1.5;
    g.stroke();
    g.restore();
  }

  _onPress(k) {
    this.lastNote = k.i % NOTE_NAMES.length;
    const idx = k.i % NOTES.length;
    if (this.t - (this.lastHitT || 0) > 0.9) this.streak = 1;
    else this.streak += 1;
    this.lastHitT = this.t;
    this.happy = 1;
    this.bubble = 1;
    const purr = this.streak % 3 === 0;
    if (purr) {
      this.purrs += 1;
      this.bubbleText = '골골골';
      if (this.audio) this.audio.catPurr(0.8);
      if (this.haptic) this.haptic('boing');
    } else {
      this.bubbleText = ['야옹', '야옹~', '냐옹', '미야'][(Math.random() * 4) | 0];
      if (this.audio) this.audio.catMeow(1 + idx * 0.08);
      if (this.haptic) this.haptic('tap');
    }
    // 발바닥 자국 — 키에서 통통 튀는 분홍 하트
    for (let i = 0; i < 5; i++) {
      this.fx.push({
        x: k.x + rand(0.2, 0.8) * k.w, y: k.y + k.h * 0.4,
        vx: rand(-40, 40), vy: rand(-110, -40), g: 320,
        life: 0, max: rand(0.5, 0.95), r: rand(2, 4), c: '#ffb8d4', heart: true,
      });
    }
    this._hits(0.7);
  }

  _updateExtra(d) {
    if (this.happy > 0) this.happy = Math.max(0, this.happy - d * 2.2);
    if (this.bubble > 0) this.bubble = Math.max(0, this.bubble - d * 0.9);
    this.nextBlink -= d;
    if (this.nextBlink <= 0) {
      this.blink = 1;
      this.nextBlink = rand(2.2, 4.8);
    }
    if (this.blink > 0) this.blink = Math.max(0, this.blink - d * 6);
  }

  _drawKey(ctx, k) {
    const press = k.press;
    const top = keyBody(ctx, k, press, {
      side: 'rgba(230,158,190,.85)',
      top: '#fffdfe', mid: '#ffeaf3', bottom: '#ffd0e3',
      edge: 'rgba(255,255,255,.95)', sheen: 'rgba(255,255,255,.6)',
    });
    const cx = k.x + k.w / 2;
    const cy = top + k.h * 0.5;
    const s = Math.min(k.w, k.h) * 0.30;
    ctx.save();
    // 발바닥 — 큰 볼록 + 네 개의 작은 콩
    ctx.fillStyle = k.glow > 0 ? `rgba(255,150,190,${(0.55 + k.glow * 0.4).toFixed(2)})` : 'rgba(255,166,199,.75)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + s * 0.28, s * 0.62, s * 0.50, 0, 0, TAU);
    ctx.fill();
    const toes = [[-0.62, -0.30], [-0.22, -0.52], [0.22, -0.52], [0.62, -0.30]];
    for (const [dx, dy] of toes) {
      ctx.beginPath();
      ctx.ellipse(cx + dx * s, cy + dy * s, s * 0.24, s * 0.30, dx * 0.5, 0, TAU);
      ctx.fill();
    }
    // 발바닥 광
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.beginPath();
    ctx.ellipse(cx - s * 0.24, cy + s * 0.12, s * 0.18, s * 0.12, -0.4, 0, TAU);
    ctx.fill();
    if (press > 0.02) {
      ctx.strokeStyle = `rgba(255,140,184,${(press * 0.7).toFixed(2)})`;
      ctx.lineWidth = Math.max(1.4, k.w * 0.024);
      ctx.beginPath();
      ctx.ellipse(cx, cy, s * (1.1 + (1 - press) * 0.6), s * (0.95 + (1 - press) * 0.5), 0, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawFront(ctx) {
    for (const p of this.fx) {
      const k = p.life / p.max;
      ctx.globalAlpha = Math.max(0, 1 - k);
      ctx.fillStyle = p.c;
      if (p.heart) {
        drawHeart(ctx, p.x, p.y, p.r * (1 - k * 0.35));
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    this._drawCat(ctx);
  }

  _drawCat(ctx) {
    const c = this.cat;
    if (!c || c.R < 6) return;
    const R = c.R;
    const happy = clamp(this.happy, 0, 1);
    const bob = Math.sin(this.t * 2.2) * R * 0.03 + happy * R * 0.04;
    const cx = c.cx;
    const cy = c.cy + bob;
    ctx.save();
    // 그림자
    ctx.fillStyle = 'rgba(196,140,170,.18)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + R * 0.94, R * 0.78, R * 0.14, 0, 0, TAU);
    ctx.fill();
    // 귀
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(cx + side * R * 0.62, cy - R * 0.62);
      ctx.rotate(side * (0.24 + happy * 0.16));
      ctx.fillStyle = '#ffd7e6';
      ctx.beginPath();
      ctx.moveTo(-R * 0.26, R * 0.20);
      ctx.quadraticCurveTo(0, -R * 0.62, R * 0.30, -R * 0.06);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffb3cf';
      ctx.beginPath();
      ctx.moveTo(-R * 0.10, R * 0.10);
      ctx.quadraticCurveTo(0, -R * 0.34, R * 0.16, -R * 0.02);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // 얼굴
    const g = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.1, cx, cy, R * 1.05);
    g.addColorStop(0, '#fffafd');
    g.addColorStop(0.6, '#fff0f6');
    g.addColorStop(1, '#ffe0ee');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, R * 0.94, R * 0.86, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.95)';
    ctx.lineWidth = Math.max(1, R * 0.05);
    ctx.stroke();
    // 눈 — 평소엔 동그랗게, 기뻐하면 ^ ^, 깜빡이  짧게 감는다
    const eyeY = cy - R * 0.08;
    const ex = R * 0.40;
    const blink = this.blink;
    for (const side of [-1, 1]) {
      const x = cx + side * ex;
      if (happy > 0.25) {
        ctx.strokeStyle = '#6b4a5e';
        ctx.lineWidth = Math.max(2, R * 0.075);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(x, eyeY + R * 0.06, R * 0.15, Math.PI * 1.08, Math.PI * 1.92);
        ctx.stroke();
      } else if (blink > 0.2) {
        ctx.strokeStyle = '#6b4a5e';
        ctx.lineWidth = Math.max(2, R * 0.06);
        ctx.beginPath();
        ctx.moveTo(x - R * 0.15, eyeY);
        ctx.lineTo(x + R * 0.15, eyeY);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#5b4152';
        ctx.beginPath();
        ctx.ellipse(x, eyeY, R * 0.115, R * 0.145, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.9)';
        ctx.beginPath();
        ctx.arc(x - R * 0.03, eyeY - R * 0.05, R * 0.035, 0, TAU);
        ctx.fill();
      }
    }
    // 코
    ctx.fillStyle = '#ff9dbf';
    ctx.beginPath();
    ctx.moveTo(cx - R * 0.07, cy + R * 0.14);
    ctx.lineTo(cx + R * 0.07, cy + R * 0.14);
    ctx.lineTo(cx, cy + R * 0.22);
    ctx.closePath();
    ctx.fill();
    // 입 — 우는 동안 동그랗게 벌어진다
    const open = happy * R * 0.16;
    ctx.strokeStyle = '#b0748c';
    ctx.lineWidth = Math.max(1.4, R * 0.045);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy + R * 0.22);
    ctx.lineTo(cx, cy + R * 0.30);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx - R * 0.10, cy + R * 0.30, R * 0.10, 0, Math.PI * 0.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + R * 0.10, cy + R * 0.30, R * 0.10, Math.PI * 0.1, Math.PI);
    ctx.stroke();
    if (open > 0.5) {
      ctx.fillStyle = '#e4829f';
      ctx.beginPath();
      ctx.ellipse(cx, cy + R * 0.36, R * 0.10, open * 0.8 + R * 0.03, 0, 0, TAU);
      ctx.fill();
    }
    // 수염
    ctx.strokeStyle = 'rgba(190,150,170,.75)';
    ctx.lineWidth = Math.max(1, R * 0.02);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 2; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + side * R * 0.30, cy + R * 0.22 + i * R * 0.07);
        ctx.lineTo(cx + side * R * 0.90, cy + R * 0.12 + i * R * 0.14);
        ctx.stroke();
      }
    }
    // 볼
    ctx.fillStyle = `rgba(255,168,196,${(0.30 + happy * 0.35).toFixed(2)})`;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + side * R * 0.60, cy + R * 0.20, R * 0.16, R * 0.10, 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    // 말풍선
    if (this.bubble > 0.05) {
      const a = Math.min(1, this.bubble * 2.4);
      const text = this.bubbleText || '야옹';
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `900 ${Math.max(13, R * 0.42)}px system-ui, -apple-system, "Apple SD Gothic Neo", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const tw = ctx.measureText(text).width + R * 0.6;
      const th = R * 0.62;
      const bx = Math.min(this.w - tw / 2 - 8, Math.max(tw / 2 + 8, cx + R * 0.55));
      const by = Math.max(th / 2 + 8, cy - R * 1.22 - this.bubble * R * 0.10);
      ctx.fillStyle = 'rgba(255,255,255,.96)';
      ctx.strokeStyle = 'rgba(255,175,205,.9)';
      ctx.lineWidth = 1.6;
      const r = th * 0.42;
      ctx.beginPath();
      ctx.moveTo(bx - tw / 2 + r, by - th / 2);
      ctx.arcTo(bx + tw / 2, by - th / 2, bx + tw / 2, by + th / 2, r);
      ctx.arcTo(bx + tw / 2, by + th / 2, bx - tw / 2, by + th / 2, r);
      ctx.arcTo(bx - tw / 2, by + th / 2, bx - tw / 2, by - th / 2, r);
      ctx.arcTo(bx - tw / 2, by - th / 2, bx + tw / 2, by - th / 2, r);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#b4569b';
      ctx.fillText(text, bx, by + 1);
      ctx.restore();
    }
  }

  debug() {
    return {
      ...super.debug(), purrs: this.purrs, happy: Math.round(this.happy * 100) / 100,
      bubble: this.bubbleText, lastNote: this.lastNote, noteName: NOTE_NAMES[this.lastNote || 0],
      cat: this.cat ? [Math.round(this.cat.R)] : null,
    };
  }
}

function drawHeart(ctx, x, y, r) {
  ctx.beginPath();
  ctx.moveTo(x, y + r * 0.85);
  ctx.bezierCurveTo(x - r * 1.5, y - r * 0.25, x - r * 0.55, y - r * 1.15, x, y - r * 0.42);
  ctx.bezierCurveTo(x + r * 0.55, y - r * 1.15, x + r * 1.5, y - r * 0.25, x, y + r * 0.85);
  ctx.closePath();
  ctx.fill();
}
