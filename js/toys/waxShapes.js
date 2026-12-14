/* waxShapes.js — v1.6.0 4단계: 왁뿌볼 디자인별 실제 실루엣 (참고 캡처 1000022708 기준)
   구형 껍질 위에 작은 그림을 얹던 방식에서, 디자인마다 실제 외곽선(도넛 링·탕후루 꼬치·
   버터 블록·초코바·초코파이 원반·달걀·망고·사과·고양이 발바닥·케이크 단면)을 그린다.
   모든 좌표는 중심(cx,cy)과 반지름 R 기준 — 무대·썸네일이 같은 함수를 쓴다. */

import { roundRect, rgba, clamp, mix, rand } from '../draw.js';

const TAU = Math.PI * 2;

/* ── 공통 유틸 ───────────────────────────────────────── */
function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
}

function gloss(ctx, x, y, rx, ry, rot = -0.5, a = 0.75) {
  ctx.save();
  ctx.globalAlpha = a;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();
}

function fillPath(ctx, build, style) {
  ctx.beginPath();
  build(ctx);
  ctx.fillStyle = style;
  ctx.fill();
}

/* ── 디자인별 실루엣 ─────────────────────────────────── */
export const WAX_SHAPES = {
  /* 도넛 — 가운데 구멍 뚫린 링 + 파스텔 아이싱 + 스프링클 */
  donut: {
    hole: 0.34,
    path(ctx, cx, cy, R) {
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, TAU);
      ctx.moveTo(cx + R * 0.34, cy);
      ctx.arc(cx, cy, R * 0.34, 0, TAU, true);
    },
    hit(x, y, R) {
      const d = Math.hypot(x, y);
      return d < R * 0.96 && d > R * 0.36;
    },
    draw(ctx, cx, cy, R, T, s) {
      // 도우
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, TAU);
      ctx.moveTo(cx + R * 0.34, cy);
      ctx.arc(cx, cy, R * 0.34, 0, TAU, true);
      ctx.clip();
      const dough = ctx.createLinearGradient(cx, cy - R, cx, cy + R);
      dough.addColorStop(0, '#f7d9ae');
      dough.addColorStop(0.55, '#e8b672');
      dough.addColorStop(1, '#c98f4e');
      ctx.fillStyle = dough;
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
      // 튀긴 결
      ctx.strokeStyle = 'rgba(176,118,62,0.22)';
      ctx.lineWidth = R * 0.02;
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU + 0.3;
        ctx.beginPath();
        ctx.arc(cx, cy, R * (0.52 + (i % 3) * 0.12), a, a + 0.5);
        ctx.stroke();
      }
      // 아이싱 (핑크) — 가장자리 물결
      const ice = ctx.createLinearGradient(cx, cy - R, cx, cy + R * 0.2);
      ice.addColorStop(0, '#ffe6f2');
      ice.addColorStop(0.5, '#ffbcd8');
      ice.addColorStop(1, '#ef8fbb');
      ctx.fillStyle = ice;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.93, 0, TAU);
      ctx.arc(cx, cy, R * 0.40, 0, TAU, true);
      ctx.fill();
      ctx.beginPath();
      const n = 13;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * TAU;
        const rr = R * (0.90 + Math.sin(i * 2.3) * 0.045);
        const x = cx + Math.cos(a) * rr;
        const y = cy + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = R * 0.03;
      ctx.stroke();
      // 스프링클
      const cols = ['#fff3b0', '#b7e0ff', '#ffd0e2', '#c9f2d8', '#e2d4ff', '#ffffff'];
      for (let i = 0; i < 46; i++) {
        const a = (i * 2.399) % TAU;
        const rr = R * (0.46 + ((i * 37) % 100) / 100 * 0.42);
        const x = cx + Math.cos(a) * rr;
        const y = cy + Math.sin(a) * rr;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a * 3 + i);
        ctx.fillStyle = cols[i % cols.length];
        roundRect(ctx, -R * 0.045, -R * 0.016, R * 0.09, R * 0.032, R * 0.016);
        ctx.fill();
        ctx.restore();
      }
      // 아이싱 광택
      gloss(ctx, cx - R * 0.30, cy - R * 0.36, R * 0.34, R * 0.16, -0.55, 0.6);
      // 구멍 안쪽 그늘
      const shade = ctx.createRadialGradient(cx, cy, R * 0.30, cx, cy, R * 0.46);
      shade.addColorStop(0, 'rgba(120,72,30,0.5)');
      shade.addColorStop(1, 'rgba(120,72,30,0)');
      ctx.fillStyle = shade;
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
      ctx.restore();
      // 링 두께 (안쪽 테두리)
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.34, 0, TAU);
      ctx.strokeStyle = 'rgba(150,96,42,0.55)';
      ctx.lineWidth = R * 0.035;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, TAU);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = R * 0.02;
      ctx.stroke();
    },
  },

  /* 탕후루 — 대나무 꼬치에 사탕 코팅 과일 3알 */
  tanghulu: {
    noOutline: true,
    path(ctx, cx, cy, R) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, R * 0.42, R * 1.02, -0.16, 0, TAU);
    },
    hit(x, y, R) {
      // 꼬치와 사탕 알을 모두 포함하는 캡슐 근사
      const a = -0.16;
      const ux = Math.cos(a), uy = Math.sin(a);
      const px = -(Math.sin(a)), py = Math.cos(a);
      const along = x * ux + y * uy;
      const across = Math.abs(x * px + y * py);
      return Math.abs(along) < R * 1.02 && across < R * 0.46;
    },
    draw(ctx, cx, cy, R, T, s) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.16);
      // 대나무 꼬치
      const stick = ctx.createLinearGradient(-R * 0.05, 0, R * 0.05, 0);
      stick.addColorStop(0, '#e8cfa8');
      stick.addColorStop(0.5, '#d3b184');
      stick.addColorStop(1, '#a9835a');
      ctx.fillStyle = stick;
      roundRect(ctx, -R * 0.045, -R * 1.02, R * 0.09, R * 2.04, R * 0.045);
      ctx.fill();
      // 사탕 과일 3알 (꼬치 끝이 위)
      const balls = [
        { y: -R * 0.56, c: ['#ffd0d8', '#f0516b', '#c01e3c'], r: 0.34 },
        { y: R * 0.02, c: ['#ffe0b0', '#ff9e3d', '#d96a12'], r: 0.33 },
        { y: R * 0.58, c: ['#e6f7c8', '#8fc94a', '#5a8f22'], r: 0.30 },
      ];
      for (const b of balls) {
        const rr = R * b.r;
        const g = ctx.createRadialGradient(-rr * 0.3, b.y - rr * 0.35, rr * 0.1, 0, b.y, rr);
        g.addColorStop(0, b.c[0]);
        g.addColorStop(0.55, b.c[1]);
        g.addColorStop(1, b.c[2]);
        ctx.beginPath();
        ctx.arc(0, b.y, rr, 0, TAU);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = R * 0.015;
        ctx.stroke();
        gloss(ctx, -rr * 0.34, b.y - rr * 0.36, rr * 0.34, rr * 0.18, -0.6, 0.85);
      }
      // 설탕 코팅 하이라이트
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = R * 0.012;
      ctx.beginPath();
      ctx.moveTo(-R * 0.2, -R * 0.85);
      ctx.quadraticCurveTo(-R * 0.34, 0, -R * 0.2, R * 0.86);
      ctx.stroke();
      ctx.restore();
    },
  },

  /* 버터 — 포장지 두른 직사각 버터 블록 */
  butter: {
    path(ctx, cx, cy, R) {
      roundRect(ctx, cx - R * 0.92, cy - R * 0.56, R * 1.84, R * 1.12, R * 0.12);
    },
    hit(x, y, R) {
      return Math.abs(x) < R * 0.92 && Math.abs(y) < R * 0.56;
    },
    draw(ctx, cx, cy, R, T, s) {
      const x0 = cx - R * 0.92, y0 = cy - R * 0.56, w = R * 1.84, h = R * 1.12;
      // 그림자
      ctx.save();
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = '#8a6a3a';
      roundRect(ctx, x0 + R * 0.02, y0 + h * 0.94, w, h * 0.12, R * 0.06);
      ctx.fill();
      ctx.restore();
      // 버터 몸통
      const body = ctx.createLinearGradient(x0, y0, x0, y0 + h);
      body.addColorStop(0, '#fff7d0');
      body.addColorStop(0.45, '#ffe89a');
      body.addColorStop(1, '#f2c75c');
      ctx.fillStyle = body;
      roundRect(ctx, x0, y0, w, h, R * 0.1);
      ctx.fill();
      // 윗면 베벨
      const top = ctx.createLinearGradient(x0, y0, x0, y0 + h * 0.34);
      top.addColorStop(0, 'rgba(255,255,255,0.85)');
      top.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = top;
      roundRect(ctx, x0 + R * 0.04, y0 + R * 0.04, w - R * 0.08, h * 0.36, R * 0.07);
      ctx.fill();
      // 포장지 (양쪽 끝) — 크림색 종이 + BUTTER 글자
      for (const side of [-1, 1]) {
        const pw = w * 0.30;
        const px = side < 0 ? x0 : x0 + w - pw;
        const paper = ctx.createLinearGradient(px, y0, px + pw * side, y0 + h);
        paper.addColorStop(0, '#fffdf6');
        paper.addColorStop(0.6, '#f6efdf');
        paper.addColorStop(1, '#e8dcc4');
        ctx.fillStyle = paper;
        ctx.save();
        roundRect(ctx, x0, y0, w, h, R * 0.1);
        ctx.clip();
        ctx.fillRect(px, y0, pw, h);
        // 주름
        ctx.strokeStyle = 'rgba(190,172,140,0.5)';
        ctx.lineWidth = R * 0.014;
        for (let i = 1; i < 4; i++) {
          const xx = px + (pw / 4) * i;
          ctx.beginPath();
          ctx.moveTo(xx, y0 + R * 0.02);
          ctx.lineTo(xx, y0 + h - R * 0.02);
          ctx.stroke();
        }
        ctx.restore();
      }
      // 가운데 라벨 띠 (BUTTER · SALTED)
      ctx.save();
      const lw = R * 0.96, lh = R * 0.34;
      ctx.fillStyle = 'rgba(255,252,240,0.92)';
      roundRect(ctx, cx - lw / 2, cy - lh / 2, lw, lh, R * 0.04);
      ctx.fill();
      ctx.strokeStyle = 'rgba(210,182,120,0.55)';
      ctx.lineWidth = R * 0.012;
      ctx.stroke();
      ctx.fillStyle = 'rgba(120,96,52,0.9)';
      ctx.font = `900 ${Math.round(R * 0.15)}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('BUTTER', cx, cy - lh * 0.10);
      ctx.font = `700 ${Math.round(R * 0.065)}px system-ui, -apple-system, sans-serif`;
      ctx.fillStyle = 'rgba(150,124,72,0.85)';
      ctx.fillText('SALTED', cx, cy + lh * 0.26);
      ctx.restore();
      // 블록 모서리
      ctx.strokeStyle = 'rgba(198,152,64,0.55)';
      ctx.lineWidth = R * 0.018;
      roundRect(ctx, x0, y0, w, h, R * 0.1);
      ctx.stroke();
    },
  },

  /* 두바이 초콜릿 — 칸 나뉜 직사각 초코바 + 피스타치오 */
  dubai: {
    path(ctx, cx, cy, R) {
      roundRect(ctx, cx - R * 0.86, cy - R * 0.66, R * 1.72, R * 1.32, R * 0.12);
    },
    hit(x, y, R) {
      return Math.abs(x) < R * 0.86 && Math.abs(y) < R * 0.66;
    },
    draw(ctx, cx, cy, R, T, s) {
      const x0 = cx - R * 0.86, y0 = cy - R * 0.66, w = R * 1.72, h = R * 1.32;
      ctx.save();
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = '#2a1a10';
      roundRect(ctx, x0 + R * 0.02, y0 + h * 0.96, w, h * 0.12, R * 0.06);
      ctx.fill();
      ctx.restore();
      const g = ctx.createLinearGradient(x0, y0, x0 + w * 0.4, y0 + h);
      g.addColorStop(0, '#7a5238');
      g.addColorStop(0.4, '#54331f');
      g.addColorStop(1, '#3a2214');
      ctx.fillStyle = g;
      roundRect(ctx, x0, y0, w, h, R * 0.12);
      ctx.fill();
      // 칸 분할 (3×2 필로우)
      const cols = 3, rows = 2;
      const pad = R * 0.06;
      const cw = (w - pad * (cols + 1)) / cols;
      const ch = (h - pad * (rows + 1)) / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const bx = x0 + pad + c * (cw + pad);
          const by = y0 + pad + r * (ch + pad);
          const pg = ctx.createLinearGradient(bx, by, bx, by + ch);
          pg.addColorStop(0, '#8a5f3f');
          pg.addColorStop(0.5, '#5f3a24');
          pg.addColorStop(1, '#4a2c1a');
          ctx.fillStyle = pg;
          roundRect(ctx, bx, by, cw, ch, R * 0.06);
          ctx.fill();
          // 필로우 광택
          ctx.fillStyle = 'rgba(255,225,190,0.22)';
          roundRect(ctx, bx + cw * 0.12, by + ch * 0.10, cw * 0.76, ch * 0.20, R * 0.04);
          ctx.fill();
          // 피스타치오 알갱이
          for (let i = 0; i < 5; i++) {
            const px2 = bx + cw * (0.2 + ((i * 37) % 70) / 100);
            const py2 = by + ch * (0.55 + ((i * 53) % 40) / 100);
            ctx.fillStyle = i % 2 ? '#a9cf5e' : '#c9e08a';
            circle(ctx, px2, py2, R * 0.028);
            ctx.fill();
          }
        }
      }
      // 금빛 테
      ctx.strokeStyle = 'rgba(228,196,132,0.55)';
      ctx.lineWidth = R * 0.016;
      roundRect(ctx, x0, y0, w, h, R * 0.12);
      ctx.stroke();
    },
  },

  /* 초코파이 — 납작한 초코 원반 + 마시멜로 크림 단면 */
  chocopie: {
    path(ctx, cx, cy, R) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, R * 1.0, R * 0.64, 0, 0, TAU);
    },
    hit(x, y, R) {
      return (x / (R * 1.0)) ** 2 + (y / (R * 0.64)) ** 2 < 1;
    },
    draw(ctx, cx, cy, R, T, s) {
      const rx = R * 1.0, ry = R * 0.64;
      ctx.save();
      // 아래 초코 케이크
      const lower = ctx.createLinearGradient(cx, cy, cx, cy + ry);
      lower.addColorStop(0, '#6d452c');
      lower.addColorStop(1, '#452a1a');
      ctx.fillStyle = lower;
      ctx.beginPath();
      ctx.ellipse(cx, cy + ry * 0.12, rx, ry, 0, 0, TAU);
      ctx.fill();
      // 마시멜로 크림 띠
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, cy + ry * 0.12, rx * 0.96, ry * 0.92, 0, 0, TAU);
      ctx.clip();
      const cream = ctx.createLinearGradient(cx, cy - ry * 0.1, cx, cy + ry * 0.2);
      cream.addColorStop(0, '#ffffff');
      cream.addColorStop(1, '#ffeef2');
      ctx.fillStyle = cream;
      ctx.fillRect(cx - rx, cy - ry * 0.12, rx * 2, ry * 0.30);
      ctx.restore();
      // 윗 초코 캡
      const cap = ctx.createRadialGradient(cx - rx * 0.35, cy - ry * 0.55, ry * 0.1, cx, cy - ry * 0.1, rx);
      cap.addColorStop(0, '#8a5a3a');
      cap.addColorStop(0.55, '#5e3a24');
      cap.addColorStop(1, '#3f2617');
      ctx.fillStyle = cap;
      ctx.beginPath();
      ctx.ellipse(cx, cy - ry * 0.24, rx, ry * 0.66, 0, 0, TAU);
      ctx.fill();
      // 초코 광택
      gloss(ctx, cx - rx * 0.34, cy - ry * 0.52, rx * 0.30, ry * 0.16, -0.2, 0.45);
      // 파이 가장자리 물결
      ctx.strokeStyle = 'rgba(255,225,190,0.35)';
      ctx.lineWidth = R * 0.02;
      ctx.beginPath();
      ctx.ellipse(cx, cy - ry * 0.24, rx * 0.98, ry * 0.64, 0, 0, TAU);
      ctx.stroke();
      ctx.restore();
    },
  },

  /* 계란 — 달걀 실루엣 */
  egg: {
    path(ctx, cx, cy, R) {
      const rx = R * 0.72, ry = R * 0.94;
      ctx.beginPath();
      ctx.moveTo(cx, cy - ry);
      ctx.bezierCurveTo(cx + rx * 0.95, cy - ry * 0.55, cx + rx, cy + ry * 0.45, cx, cy + ry);
      ctx.bezierCurveTo(cx - rx, cy + ry * 0.45, cx - rx * 0.95, cy - ry * 0.55, cx, cy - ry);
      ctx.closePath();
    },
    hit(x, y, R) {
      const rx = R * 0.74, ry = R * 0.95;
      // 위로 갈수록 좁아지는 달걀 근사
      const t = clamp((y + ry) / (2 * ry), 0, 1);
      const width = rx * (0.55 + 0.55 * Math.sin(Math.PI * (0.12 + t * 0.82)));
      return Math.abs(x) < width && Math.abs(y) < ry;
    },
    draw(ctx, cx, cy, R, T, s) {
      const rx = R * 0.72, ry = R * 0.94;
      const g = ctx.createRadialGradient(cx - rx * 0.4, cy - ry * 0.5, rx * 0.1, cx, cy, ry);
      g.addColorStop(0, '#fffdf6');
      g.addColorStop(0.7, '#fdf1dc');
      g.addColorStop(1, '#e8d3ae');
      ctx.beginPath();
      ctx.moveTo(cx, cy - ry);
      ctx.bezierCurveTo(cx + rx * 0.95, cy - ry * 0.55, cx + rx, cy + ry * 0.45, cx, cy + ry);
      ctx.bezierCurveTo(cx - rx, cy + ry * 0.45, cx - rx * 0.95, cy - ry * 0.55, cx, cy - ry);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = R * 0.018;
      ctx.stroke();
      gloss(ctx, cx - rx * 0.38, cy - ry * 0.46, rx * 0.30, ry * 0.22, -0.5, 0.7);
      // 껍질 반점
      ctx.fillStyle = 'rgba(214,180,132,0.35)';
      for (let i = 0; i < 14; i++) {
        const a = (i * 2.399) % TAU;
        const rr = Math.sqrt((i * 37) % 100 / 100) * 0.78;
        circle(ctx, cx + Math.cos(a) * rx * rr, cy + Math.sin(a) * ry * rr, R * (0.008 + (i % 3) * 0.006));
        ctx.fill();
      }
    },
  },

  /* 망고 — 한쪽이 볼록한 망고 실루엣 */
  mango: {
    path(ctx, cx, cy, R) {
      ctx.beginPath();
      ctx.moveTo(cx - R * 0.10, cy - R * 0.92);
      ctx.bezierCurveTo(cx + R * 0.72, cy - R * 0.80, cx + R * 0.86, cy + R * 0.10, cx + R * 0.34, cy + R * 0.70);
      ctx.bezierCurveTo(cx - R * 0.10, cy + R * 1.02, cx - R * 0.82, cy + R * 0.52, cx - R * 0.70, cy - R * 0.10);
      ctx.bezierCurveTo(cx - R * 0.62, cy - R * 0.62, cx - R * 0.42, cy - R * 0.86, cx - R * 0.10, cy - R * 0.92);
      ctx.closePath();
    },
    hit(x, y, R) {
      return ((x + R * 0.04) / (R * 0.78)) ** 2 + ((y - R * 0.02) / (R * 0.88)) ** 2 < 1;
    },
    draw(ctx, cx, cy, R, T, s) {
      const g = ctx.createLinearGradient(cx - R * 0.6, cy - R * 0.9, cx + R * 0.5, cy + R * 0.9);
      g.addColorStop(0, '#ffe98f');
      g.addColorStop(0.45, '#ffc352');
      g.addColorStop(1, '#e8722a');
      ctx.beginPath();
      ctx.moveTo(cx - R * 0.10, cy - R * 0.92);
      ctx.bezierCurveTo(cx + R * 0.72, cy - R * 0.80, cx + R * 0.86, cy + R * 0.10, cx + R * 0.34, cy + R * 0.70);
      ctx.bezierCurveTo(cx - R * 0.10, cy + R * 1.02, cx - R * 0.82, cy + R * 0.52, cx - R * 0.70, cy - R * 0.10);
      ctx.bezierCurveTo(cx - R * 0.62, cy - R * 0.62, cx - R * 0.42, cy - R * 0.86, cx - R * 0.10, cy - R * 0.92);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = R * 0.02;
      ctx.stroke();
      // 붉은 홍조
      const blush = ctx.createRadialGradient(cx + R * 0.30, cy + R * 0.20, R * 0.05, cx + R * 0.30, cy + R * 0.20, R * 0.66);
      blush.addColorStop(0, 'rgba(232,90,40,0.45)');
      blush.addColorStop(1, 'rgba(232,90,40,0)');
      ctx.fillStyle = blush;
      ctx.fill();
      gloss(ctx, cx - R * 0.34, cy - R * 0.46, R * 0.24, R * 0.34, -0.5, 0.6);
      // 꼭지
      ctx.strokeStyle = '#8a6a3a';
      ctx.lineWidth = R * 0.05;
      ctx.beginPath();
      ctx.moveTo(cx - R * 0.10, cy - R * 0.92);
      ctx.lineTo(cx - R * 0.02, cy - R * 1.04);
      ctx.stroke();
    },
  },

  /* 청사과 — 사과 실루엣 + 꼭지·잎 */
  apple: {
    path(ctx, cx, cy, R) {
      ctx.beginPath();
      ctx.moveTo(cx, cy - R * 0.78);
      ctx.bezierCurveTo(cx + R * 0.98, cy - R * 0.86, cx + R * 1.02, cy + R * 0.42, cx + R * 0.30, cy + R * 0.86);
      ctx.bezierCurveTo(cx + R * 0.06, cy + R * 1.0, cx - R * 0.06, cy + R * 1.0, cx - R * 0.30, cy + R * 0.86);
      ctx.bezierCurveTo(cx - R * 1.02, cy + R * 0.42, cx - R * 0.98, cy - R * 0.86, cx, cy - R * 0.78);
      ctx.closePath();
    },
    hit(x, y, R) {
      return (x / (R * 0.86)) ** 2 + ((y - R * 0.08) / (R * 0.82)) ** 2 < 1;
    },
    draw(ctx, cx, cy, R, T, s) {
      const g = ctx.createRadialGradient(cx - R * 0.34, cy - R * 0.36, R * 0.1, cx, cy + R * 0.1, R * 1.05);
      g.addColorStop(0, '#e6ffc4');
      g.addColorStop(0.45, '#a6dd65');
      g.addColorStop(1, '#5f9a34');
      ctx.beginPath();
      ctx.moveTo(cx, cy - R * 0.78);
      ctx.bezierCurveTo(cx + R * 0.98, cy - R * 0.86, cx + R * 1.02, cy + R * 0.42, cx + R * 0.30, cy + R * 0.86);
      ctx.bezierCurveTo(cx + R * 0.06, cy + R * 1.0, cx - R * 0.06, cy + R * 1.0, cx - R * 0.30, cy + R * 0.86);
      ctx.bezierCurveTo(cx - R * 1.02, cy + R * 0.42, cx - R * 0.98, cy - R * 0.86, cx, cy - R * 0.78);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = R * 0.02;
      ctx.stroke();
      // 사과 홈
      ctx.strokeStyle = 'rgba(70,110,30,0.45)';
      ctx.lineWidth = R * 0.035;
      ctx.beginPath();
      ctx.moveTo(cx, cy - R * 0.78);
      ctx.quadraticCurveTo(cx + R * 0.1, cy - R * 0.42, cx, cy - R * 0.16);
      ctx.stroke();
      // 광택
      gloss(ctx, cx - R * 0.40, cy - R * 0.36, R * 0.26, R * 0.36, -0.45, 0.55);
      // 꼭지 + 잎
      ctx.strokeStyle = '#7a5a32';
      ctx.lineWidth = R * 0.05;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, cy - R * 0.80);
      ctx.quadraticCurveTo(cx + R * 0.06, cy - R * 1.0, cx - R * 0.02, cy - R * 1.06);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + R * 0.02, cy - R * 0.96);
      ctx.bezierCurveTo(cx + R * 0.36, cy - R * 1.18, cx + R * 0.52, cy - R * 1.02, cx + R * 0.34, cy - R * 0.86);
      ctx.bezierCurveTo(cx + R * 0.22, cy - R * 0.80, cx + R * 0.10, cy - R * 0.84, cx + R * 0.02, cy - R * 0.96);
      ctx.closePath();
      ctx.fillStyle = '#5fae3c';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = R * 0.012;
      ctx.stroke();
      ctx.lineCap = 'butt';
    },
  },

  /* 고양이 발바닥 — 젤리 패드 실루엣 (큰 패드 + 발가락 4개) */
  paw: {
    path(ctx, cx, cy, R) {
      ctx.beginPath();
      // 큰 패드
      ctx.ellipse(cx, cy + R * 0.26, R * 0.56, R * 0.48, 0, 0, TAU);
      // 발가락 4개
      const toes = [
        [-R * 0.60, -R * 0.22, R * 0.24],
        [-R * 0.22, -R * 0.52, R * 0.26],
        [R * 0.22, -R * 0.52, R * 0.26],
        [R * 0.60, -R * 0.22, R * 0.24],
      ];
      for (const [dx, dy, rr] of toes) {
        ctx.moveTo(cx + dx + rr, cy + dy);
        ctx.ellipse(cx + dx, cy + dy, rr, rr * 1.06, 0, 0, TAU);
      }
    },
    hit(x, y, R) {
      if (((x) / (R * 0.56)) ** 2 + ((y - R * 0.26) / (R * 0.48)) ** 2 < 1) return true;
      const toes = [[-0.60, -0.22, 0.26], [-0.22, -0.52, 0.28], [0.22, -0.52, 0.28], [0.60, -0.22, 0.26]];
      return toes.some(([dx, dy, rr]) => (x / R - dx) ** 2 + (y / R - dy) ** 2 < rr * rr);
    },
    draw(ctx, cx, cy, R, T, s) {
      const pad = (x, y, rx, ry, lift = 0) => {
        const g = ctx.createRadialGradient(x - rx * 0.3, y - ry * 0.4, rx * 0.1, x, y, Math.max(rx, ry) * 1.15);
        g.addColorStop(0, '#fff3f4');
        g.addColorStop(0.42, '#ffc3ca');
        g.addColorStop(1, '#e58f9c');
        ctx.beginPath();
        ctx.ellipse(x, y - lift, rx, ry, 0, 0, TAU);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.lineWidth = R * 0.016;
        ctx.stroke();
        gloss(ctx, x - rx * 0.32, y - ry * 0.46 - lift, rx * 0.30, ry * 0.18, -0.5, 0.7);
      };
      // 바닥 그림자
      ctx.save();
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = '#b06a76';
      ctx.beginPath();
      ctx.ellipse(cx, cy + R * 0.82, R * 0.62, R * 0.12, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
      pad(cx, cy + R * 0.26, R * 0.56, R * 0.48);
      pad(cx - R * 0.60, cy - R * 0.22, R * 0.24, R * 0.26, R * 0.02);
      pad(cx - R * 0.22, cy - R * 0.52, R * 0.26, R * 0.28, R * 0.03);
      pad(cx + R * 0.22, cy - R * 0.52, R * 0.26, R * 0.28, R * 0.03);
      pad(cx + R * 0.60, cy - R * 0.22, R * 0.24, R * 0.26, R * 0.02);
    },
  },

  /* 딸기 케이크 — 크림 돔 + 도트 띠 + 위 딸기 */
  cake: {
    path(ctx, cx, cy, R) {
      ctx.beginPath();
      ctx.moveTo(cx - R * 0.86, cy + R * 0.62);
      ctx.bezierCurveTo(cx - R * 1.02, cy - R * 0.30, cx - R * 0.52, cy - R * 0.86, cx, cy - R * 0.86);
      ctx.bezierCurveTo(cx + R * 0.52, cy - R * 0.86, cx + R * 1.02, cy - R * 0.30, cx + R * 0.86, cy + R * 0.62);
      ctx.closePath();
    },
    hit(x, y, R) {
      if (y > R * 0.62) return false;
      const yy = (y - R * 0.62) / (R * 1.48);
      const w = R * (0.86 * Math.sqrt(Math.max(0, 1 - yy * yy)) + 0.0);
      return Math.abs(x) < Math.max(w, R * 0.2) && y > -R * 0.9;
    },
    draw(ctx, cx, cy, R, T, s) {
      // 크림 돔
      const g = ctx.createLinearGradient(cx - R * 0.6, cy - R * 0.9, cx + R * 0.5, cy + R * 0.6);
      g.addColorStop(0, '#fffdfd');
      g.addColorStop(0.55, '#fff1f3');
      g.addColorStop(1, '#ffd9e0');
      ctx.beginPath();
      ctx.moveTo(cx - R * 0.86, cy + R * 0.62);
      ctx.bezierCurveTo(cx - R * 1.02, cy - R * 0.30, cx - R * 0.52, cy - R * 0.86, cx, cy - R * 0.86);
      ctx.bezierCurveTo(cx + R * 0.52, cy - R * 0.86, cx + R * 1.02, cy - R * 0.30, cx + R * 0.86, cy + R * 0.62);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
      // 분홍 아이싱 (위 1/3)
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx - R * 0.86, cy + R * 0.62);
      ctx.bezierCurveTo(cx - R * 1.02, cy - R * 0.30, cx - R * 0.52, cy - R * 0.86, cx, cy - R * 0.86);
      ctx.bezierCurveTo(cx + R * 0.52, cy - R * 0.86, cx + R * 1.02, cy - R * 0.30, cx + R * 0.86, cy + R * 0.62);
      ctx.closePath();
      ctx.clip();
      const ic = ctx.createLinearGradient(cx, cy - R * 0.86, cx, cy - R * 0.1);
      ic.addColorStop(0, '#ffd0dd');
      ic.addColorStop(1, '#ff9fbc');
      ctx.fillStyle = ic;
      ctx.fillRect(cx - R, cy - R, R * 2, R * 0.82);
      // 아이싱 물결 끝
      ctx.beginPath();
      ctx.moveTo(cx - R, cy - R * 0.06);
      for (let i = 0; i <= 12; i++) {
        const x = cx - R + (i / 12) * R * 2;
        ctx.quadraticCurveTo(x + R * 0.08, cy - R * 0.06 + Math.sin(i * 1.7) * R * 0.08, x + R * 0.16, cy - R * 0.06);
      }
      ctx.strokeStyle = 'rgba(255,235,242,0.95)';
      ctx.lineWidth = R * 0.08;
      ctx.stroke();
      // 크림 도트 띠
      const dotColors = ['#ff8fae', '#ffd166', '#8fd9c4', '#a9c9f2'];
      for (let i = 0; i < 9; i++) {
        const t = i / 8;
        const x = cx - R * 0.8 + t * R * 1.6;
        const y = cy + R * 0.34 + Math.sin(t * Math.PI) * R * 0.06;
        ctx.fillStyle = dotColors[i % dotColors.length];
        circle(ctx, x, y, R * 0.055);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        circle(ctx, x - R * 0.014, y - R * 0.018, R * 0.02);
        ctx.fill();
      }
      ctx.restore();
      // 크림 광택
      gloss(ctx, cx - R * 0.34, cy - R * 0.52, R * 0.26, R * 0.34, -0.5, 0.6);
      // 위 딸기
      const sx = cx, sy = cy - R * 0.74;
      const sg = ctx.createRadialGradient(sx - R * 0.05, sy - R * 0.06, R * 0.02, sx, sy, R * 0.17);
      sg.addColorStop(0, '#ff9aa8');
      sg.addColorStop(0.6, '#f0384f');
      sg.addColorStop(1, '#b3142c');
      ctx.beginPath();
      ctx.moveTo(sx, sy + R * 0.16);
      ctx.bezierCurveTo(sx + R * 0.18, sy + R * 0.02, sx + R * 0.14, sy - R * 0.16, sx, sy - R * 0.14);
      ctx.bezierCurveTo(sx - R * 0.14, sy - R * 0.16, sx - R * 0.18, sy + R * 0.02, sx, sy + R * 0.16);
      ctx.closePath();
      ctx.fillStyle = sg;
      ctx.fill();
      // 씨
      ctx.fillStyle = 'rgba(255,240,180,0.9)';
      for (let i = 0; i < 6; i++) {
        circle(ctx, sx + Math.cos(i * 2.1) * R * 0.06, sy + Math.sin(i * 2.1) * R * 0.05 + R * 0.02, R * 0.012);
        ctx.fill();
      }
      // 꼭지
      ctx.strokeStyle = '#4f8f38';
      ctx.lineWidth = R * 0.02;
      ctx.beginPath();
      ctx.moveTo(sx, sy - R * 0.14);
      ctx.lineTo(sx, sy - R * 0.24);
      ctx.stroke();
    },
  },
};

/* 이 디자인들이 실루엣을 쓴다 */
export function waxShapeFor(theme) {
  return (theme && WAX_SHAPES[theme.deco]) || null;
}
