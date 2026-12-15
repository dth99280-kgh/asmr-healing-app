/* glassberry.js — v1.8.1 새 장난감 「유리 딸기」
   유리 키위와 같은 엔진(GlassFruit), 속만 딸기. 투명 돔 속 붉은 딸기가 유리 너머로
   반질반질 빛난다. 만지면 딸깍, 손끝 따라 광택이 미끄러지고 반짝이가 돈다. */

import { GlassFruit } from './glasskiwi.js';

const TAU = Math.PI * 2;

export class GlassBerry extends GlassFruit {
  constructor(opts = {}) {
    super(opts);
    this.type = 'glassberry';
    this.name = '유리 딸기';
    this.bgTop = '#fff1f4';
    this.bgMid = '#fff7f2';
    this.bgBot = '#fdeef6';
    this.plateColor = '#f2e4ee';
    this.floorTint = 'rgba(240,206,222,.35)';
    this.reset();
  }

  _hud() {
    if (typeof this.onHud !== 'function') return;
    this.onHud({
      kind: this.type, score: this.touches, unit: '번', combo: 0, hearts: null,
      meta: `${this.touches}번 만졌어요 · 유리 딸기를 톡 눌러 보세요`,
    });
  }

  _drawFruit(ctx, cx, cy, R) {
    ctx.save();
    // 딸기 몸통 — 아래로 좁아지는 하트 모양
    const top = cy - R * 0.86;
    const bot = cy + R * 0.96;
    const w = R * 0.84;
    const g = ctx.createRadialGradient(cx - R * 0.30, cy - R * 0.30, R * 0.06, cx, cy, R * 1.05);
    g.addColorStop(0, '#ff9aa8');
    g.addColorStop(0.30, '#f2505f');
    g.addColorStop(0.72, '#d92b45');
    g.addColorStop(1, '#a51c33');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx, bot);
    ctx.bezierCurveTo(cx - w * 1.10, cy + R * 0.34, cx - w * 1.02, top + R * 0.34, cx - w * 0.52, top + R * 0.06);
    ctx.bezierCurveTo(cx - w * 0.24, top - R * 0.14, cx + w * 0.24, top - R * 0.14, cx + w * 0.52, top + R * 0.06);
    ctx.bezierCurveTo(cx + w * 1.02, top + R * 0.34, cx + w * 1.10, cy + R * 0.34, cx, bot);
    ctx.closePath();
    ctx.fill();
    // 결 — 세로 골
    ctx.strokeStyle = 'rgba(140,20,44,.18)';
    ctx.lineWidth = Math.max(0.8, R * 0.02);
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * w * 0.30, top + R * 0.22);
      ctx.quadraticCurveTo(cx + i * w * 0.48, cy + R * 0.10, cx + i * w * 0.18, bot - R * 0.14);
      ctx.stroke();
    }
    // 씨 — 노란 알갱이
    for (let r = 0; r < 6; r++) {
      for (let c = -2; c <= 2; c++) {
        const y = top + R * (0.34 + r * 0.20);
        const spread = w * (0.72 - r * 0.10);
        const x = cx + c * spread * 0.44 + (r % 2 ? w * 0.10 : 0);
        if (Math.abs(c) > 2 - Math.floor(r / 3)) continue;
        ctx.fillStyle = 'rgba(255,236,150,.95)';
        ctx.beginPath();
        ctx.ellipse(x, y, Math.max(0.9, R * 0.028), Math.max(1.2, R * 0.045), 0.2, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(170,120,40,.35)';
        ctx.beginPath();
        ctx.ellipse(x, y - R * 0.012, Math.max(0.5, R * 0.014), Math.max(0.6, R * 0.02), 0.2, 0, TAU);
        ctx.fill();
      }
    }
    // 윤기 — 왼쪽 위
    ctx.fillStyle = 'rgba(255,255,255,.42)';
    ctx.beginPath();
    ctx.ellipse(cx - w * 0.34, cy - R * 0.28, w * 0.20, R * 0.30, -0.5, 0, TAU);
    ctx.fill();
    // 꼭지 — 초록 잎 다섯 장
    ctx.save();
    ctx.translate(cx, top + R * 0.12);
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i - 2) * 0.52;
      ctx.save();
      ctx.rotate(a + Math.PI / 2);
      const lg = ctx.createLinearGradient(0, -R * 0.42, 0, 0);
      lg.addColorStop(0, '#8fd06a');
      lg.addColorStop(1, '#4f9c46');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-R * 0.20, -R * 0.30, 0, -R * 0.46);
      ctx.quadraticCurveTo(R * 0.20, -R * 0.30, 0, 0);
      ctx.fill();
      ctx.restore();
    }
    // 꼭지 줄기
    ctx.strokeStyle = '#4e8f43';
    ctx.lineWidth = Math.max(2, R * 0.075);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -R * 0.04);
    ctx.lineTo(R * 0.06, -R * 0.30);
    ctx.stroke();
    ctx.restore();
    // 테두리
    ctx.strokeStyle = 'rgba(255,255,255,.30)';
    ctx.lineWidth = Math.max(0.8, R * 0.016);
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.99, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
}
