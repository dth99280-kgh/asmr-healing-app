/* backdrop.js — v1.5.0 2단계 「디자인별 배경 질감」
   고른 디자인(테마)의 성격에 맞춰 플레이 스테이지 배경 분위기를 바꾼다.
   배경은 크기×배경 종류당 한 번만 오프스크린에 그리고(stage.js 캐시),
   매 프레임은 drawImage 1회만 한다 — 60fps 유지.
   기본(pastel)은 v1.3.6까지 쓰던 파스텔 무대 그대로다. */

import { bokehField, mulberry, rgba } from './draw.js';

const TAU = Math.PI * 2;

/* ── 공용 헬퍼 ─────────────────────────────────────────── */

function wash(ctx, w, h, stops, x0 = 0, y0 = 0, x1 = 0, y1 = h) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [p, c] of stops) g.addColorStop(p, c);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function glow(ctx, x, y, r, color, a0 = 0.3, a1 = 0) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(1, r));
  g.addColorStop(0, rgba(color, a0));
  g.addColorStop(0.55, rgba(color, a0 * 0.45));
  g.addColorStop(1, rgba(color, a1));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

function wavePath(ctx, w, y, amp, len, phase) {
  ctx.beginPath();
  ctx.moveTo(-w * 0.05, y);
  for (let x = -w * 0.05; x <= w * 1.05; x += w / 24) {
    ctx.lineTo(x, y + Math.sin((x / len) * TAU + phase) * amp);
  }
}

function star(ctx, x, y, r, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + r * 0.22, y - r * 0.22, x + r, y);
  ctx.quadraticCurveTo(x + r * 0.22, y + r * 0.22, x, y + r);
  ctx.quadraticCurveTo(x - r * 0.22, y + r * 0.22, x - r, y);
  ctx.quadraticCurveTo(x - r * 0.22, y - r * 0.22, x, y - r);
  ctx.fill();
  ctx.restore();
}

function snowflake(ctx, x, y, r, color, alpha, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(0.8, r * 0.10);
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const ux = Math.cos(a), uy = Math.sin(a);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(ux * r, uy * r);
    ctx.stroke();
    // 가지 두 개
    const bx = ux * r * 0.58, by = uy * r * 0.58;
    for (const s of [-1, 1]) {
      const ba = a + s * 0.62;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(ba) * r * 0.34, by + Math.sin(ba) * r * 0.34);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function cloudPuff(ctx, x, y, r, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  for (const [ox, oy, k] of [[-0.62, 0.10, 0.62], [-0.18, -0.22, 0.80], [0.34, -0.06, 0.70], [0.72, 0.16, 0.50], [0.02, 0.24, 0.86]]) {
    ctx.beginPath();
    ctx.ellipse(x + ox * r, y + oy * r, r * k, r * k * 0.74, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/* ── 배경 장면들 ───────────────────────────────────────── */
/* 각 함수는 (ctx, w, h, variant) — variant는 아트 시안 A/B/C */

function paintPastel(ctx, w, h, variant) {
  // 바닥 쪽으로 아주 옅게 따뜻해지는 기운
  const floor = ctx.createLinearGradient(0, h * 0.35, 0, h);
  floor.addColorStop(0, 'rgba(255,250,244,0)');
  floor.addColorStop(0.55, 'rgba(255,244,234,0.10)');
  floor.addColorStop(1, 'rgba(255,231,214,0.16)');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 0, w, h);

  const key = ctx.createRadialGradient(w * 0.24, h * 0.12, 0, w * 0.24, h * 0.12, Math.max(w, h) * 0.72);
  key.addColorStop(0, 'rgba(255,255,255,0.24)');
  key.addColorStop(0.45, 'rgba(255,251,248,0.08)');
  key.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = key;
  ctx.fillRect(0, 0, w, h);

  bokehField(ctx, w, h, {
    seed: 91,
    count: variant === 'A' ? 6 : variant === 'B' ? 7 : 8,
    tint: variant === 'C' ? '255,246,251' : '255,252,250',
    aMax: variant === 'A' ? 0.15 : 0.18,
  });
}

function paintWater(ctx, w, h) {
  wash(ctx, w, h, [
    [0, '#f2fdff'], [0.42, '#e2f7fc'], [0.78, '#cfeef9'], [1, '#bfe6f4'],
  ]);
  // 수면의 결 — 위에서 아래로 조금씩 멀어지는 물결
  for (let i = 1; i <= 6; i++) {
    const y = h * (0.20 + i * 0.115);
    ctx.save();
    ctx.globalAlpha = 0.16 + (i % 2) * 0.07;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.2, h * 0.0045);
    wavePath(ctx, w, y, h * 0.012 * (0.6 + i * 0.10), w * 0.26, i * 0.9);
    ctx.stroke();
    ctx.restore();
  }
  // 물속 빛 — 대각으로 스며드는 코스틱
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 5; i++) {
    const x = w * (0.10 + i * 0.20);
    const g = ctx.createLinearGradient(x, h * 0.15, x + w * 0.14, h * 0.85);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(214,255,252,0.20)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, h * 0.12);
    ctx.lineTo(x + w * 0.07, h * 0.12);
    ctx.lineTo(x + w * 0.21, h * 0.92);
    ctx.lineTo(x + w * 0.14, h * 0.92);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  // 잔 물방울
  const rnd = mulberry(523);
  for (let i = 0; i < 14; i++) {
    const x = rnd() * w;
    const y = h * (0.18 + rnd() * 0.72);
    const r = Math.min(w, h) * (0.006 + rnd() * 0.016);
    ctx.save();
    ctx.globalAlpha = 0.22 + rnd() * 0.2;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha *= 0.7;
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.arc(x - r * 0.28, y - r * 0.30, r * 0.34, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  glow(ctx, w * 0.5, h * 0.16, Math.max(w, h) * 0.55, '#ffffff', 0.20);
}

function paintWatermelon(ctx, w, h) {
  wash(ctx, w, h, [[0, '#fff7f9'], [0.5, '#ffeaf0'], [1, '#ffdde6']]);
  // 아래쪽 둥근 초록 껍질 — 수박 단면의 테두리
  const r = Math.max(w, h);
  const g = ctx.createRadialGradient(w * 0.5, h * 1.18, r * 0.34, w * 0.5, h * 1.18, r * 0.86);
  g.addColorStop(0, 'rgba(208,244,196,0)');
  g.addColorStop(0.62, 'rgba(198,240,186,0.34)');
  g.addColorStop(0.80, 'rgba(150,216,130,0.30)');
  g.addColorStop(1, 'rgba(150,216,130,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // 껍질의 진한 줄무늬
  ctx.save();
  ctx.globalAlpha = 0.10;
  ctx.strokeStyle = '#6fa85e';
  ctx.lineWidth = Math.max(2, w * 0.012);
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 1.22, r * (0.86 - Math.abs(i) * 0.012), Math.PI * 1.10 + i * 0.16, Math.PI * 1.90 + i * 0.16);
    ctx.stroke();
  }
  ctx.restore();
  // 수박씨 — 배경에 아주 옅게 떠 있는 씨앗
  const rnd = mulberry(88);
  for (let i = 0; i < 6; i++) {
    const x = w * (0.08 + rnd() * 0.84);
    const y = h * (0.10 + rnd() * 0.50);
    const s = Math.min(w, h) * (0.005 + rnd() * 0.005);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rnd() * TAU);
    ctx.globalAlpha = 0.10;
    ctx.fillStyle = '#5c3a44';
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 1.5, s * 0.85, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  glow(ctx, w * 0.5, h * 0.30, Math.max(w, h) * 0.62, '#ffffff', 0.22);
}

function paintClouds(ctx, w, h) {
  wash(ctx, w, h, [[0, '#f7fcff'], [0.55, '#edf6ff'], [1, '#e2effc']]);
  const rnd = mulberry(311);
  for (let i = 0; i < 6; i++) {
    const x = w * (0.06 + rnd() * 0.92);
    const y = h * (0.08 + rnd() * 0.80);
    const r = Math.min(w, h) * (0.11 + rnd() * 0.09);
    cloudPuff(ctx, x, y + r * 0.18, r, '#c9ddf5', 0.16);
    cloudPuff(ctx, x, y, r, '#ffffff', 0.62);
  }
  bokehField(ctx, w, h, { seed: 77, count: 5, tint: '235,246,255', aMax: 0.20 });
  glow(ctx, w * 0.24, h * 0.10, Math.max(w, h) * 0.6, '#ffffff', 0.22);
}

function paintSparkle(ctx, w, h) {
  wash(ctx, w, h, [[0, '#fffdfa'], [0.5, '#fff5f3'], [1, '#ffecee']]);
  // 설탕 알갱이 — 샤베트·소르베 표면 위에 흩날리는 결정
  const rnd = mulberry(1206);
  for (let i = 0; i < 90; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = Math.min(w, h) * (0.0018 + rnd() * 0.0042);
    ctx.save();
    ctx.globalAlpha = 0.20 + rnd() * 0.42;
    ctx.fillStyle = rnd() > 0.72 ? '#ffe6ba' : '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  bokehField(ctx, w, h, { seed: 41, count: 6, tint: '255,248,240', aMax: 0.20 });
}

function paintButter(ctx, w, h) {
  wash(ctx, w, h, [[0, '#fffdf4'], [0.48, '#fff6df'], [1, '#ffedc8']]);
  // 부드러운 크림 소용돌이
  ctx.save();
  ctx.lineCap = 'round';
  const rnd = mulberry(604);
  for (let i = 0; i < 5; i++) {
    const cx = w * (0.12 + rnd() * 0.78);
    const cy = h * (0.14 + rnd() * 0.72);
    const r = Math.min(w, h) * (0.10 + rnd() * 0.10);
    ctx.globalAlpha = 0.22;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2, h * 0.010);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0.3, Math.PI * 1.45);
    ctx.stroke();
    ctx.globalAlpha = 0.10;
    ctx.strokeStyle = '#e2b978';
    ctx.lineWidth = Math.max(1.2, h * 0.006);
    ctx.beginPath();
    ctx.arc(cx + r * 0.18, cy + r * 0.14, r * 0.72, 0.5, Math.PI * 1.7);
    ctx.stroke();
  }
  ctx.restore();
  const rnd2 = mulberry(605);
  for (let i = 0; i < 26; i++) {
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#fffdf6';
    ctx.beginPath();
    ctx.arc(rnd2() * w, rnd2() * h, Math.min(w, h) * (0.002 + rnd2() * 0.003), 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  glow(ctx, w * 0.32, h * 0.18, Math.max(w, h) * 0.62, '#fff9e4', 0.26);
}

function paintPearl(ctx, w, h) {
  wash(ctx, w, h, [[0, '#fdfbff'], [0.5, '#f7f1fb'], [1, '#efe6f6']]);
  // 진주 광택 — 무지갯빛 고리
  const rnd = mulberry(913);
  const hues = ['#ffd9e8', '#d9ecff', '#d7fff2', '#f2e2ff', '#fff1cf'];
  for (let i = 0; i < 9; i++) {
    const x = w * rnd();
    const y = h * rnd();
    const r = Math.min(w, h) * (0.06 + rnd() * 0.12);
    ctx.save();
    ctx.globalAlpha = 0.20;
    ctx.strokeStyle = hues[i % hues.length];
    ctx.lineWidth = Math.max(2, r * 0.10);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
  bokehField(ctx, w, h, { seed: 55, count: 7, tint: '252,246,255', aMax: 0.22 });
}

function paintRainbow(ctx, w, h) {
  wash(ctx, w, h, [[0, '#fffdfd'], [0.55, '#fff8fb'], [1, '#fdf4ff']]);
  const bands = ['#ffd3e2', '#ffe6b8', '#fdf6b0', '#cdeec9', '#c9e4ff', '#dccdff'];
  const cx = w * 0.5, cy = h * 1.30;
  const base = Math.max(w, h) * 0.92;
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  for (let i = 0; i < bands.length; i++) {
    ctx.globalAlpha = 0.13;
    ctx.strokeStyle = bands[i];
    ctx.lineWidth = Math.max(w, h) * 0.055;
    ctx.beginPath();
    ctx.arc(cx, cy, base + i * Math.max(w, h) * 0.052, Math.PI * 1.06, Math.PI * 1.94);
    ctx.stroke();
  }
  ctx.restore();
  bokehField(ctx, w, h, { seed: 33, count: 6, tint: '255,252,255', aMax: 0.20 });
}

function paintKiwi(ctx, w, h) {
  wash(ctx, w, h, [[0, '#fbfff2'], [0.5, '#f1fbdd'], [1, '#e6f6c8']]);
  // 키위 단면의 방사 줄 — 옅은 햇살 모양
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = '#d9eeb0';
  ctx.lineWidth = Math.max(1.4, w * 0.006);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU;
    ctx.beginPath();
    ctx.moveTo(w * 0.5 + Math.cos(a) * Math.min(w, h) * 0.14, h * 0.46 + Math.sin(a) * Math.min(w, h) * 0.14);
    ctx.lineTo(w * 0.5 + Math.cos(a) * Math.max(w, h) * 0.72, h * 0.46 + Math.sin(a) * Math.max(w, h) * 0.72);
    ctx.stroke();
  }
  ctx.restore();
  // 씨앗
  const rnd = mulberry(145);
  for (let i = 0; i < 26; i++) {
    const a = rnd() * TAU;
    const d = Math.min(w, h) * (0.18 + rnd() * 0.34);
    const x = w * 0.5 + Math.cos(a) * d;
    const y = h * 0.46 + Math.sin(a) * d * 0.86;
    ctx.save();
    ctx.globalAlpha = 0.20;
    ctx.fillStyle = '#4a3f2a';
    ctx.beginPath();
    ctx.ellipse(x, y, Math.min(w, h) * 0.006, Math.min(w, h) * 0.0035, a, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  glow(ctx, w * 0.36, h * 0.20, Math.max(w, h) * 0.6, '#ffffff', 0.24);
}

function paintFrost(ctx, w, h) {
  wash(ctx, w, h, [[0, '#f6fdff'], [0.5, '#e8f6ff'], [1, '#d8edfe']]);
  const rnd = mulberry(727);
  for (let i = 0; i < 7; i++) {
    snowflake(ctx, rnd() * w, h * (0.05 + rnd() * 0.9), Math.min(w, h) * (0.045 + rnd() * 0.065),
      '#ffffff', 0.55, rnd() * TAU);
  }
  // 서리 결정의 미세한 가루
  for (let i = 0; i < 70; i++) {
    ctx.save();
    ctx.globalAlpha = 0.18 + rnd() * 0.4;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(rnd() * w, rnd() * h, Math.min(w, h) * (0.0015 + rnd() * 0.003), 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  glow(ctx, w * 0.5, h * 0.14, Math.max(w, h) * 0.7, '#eaf9ff', 0.34);
}

function paintNight(ctx, w, h) {
  wash(ctx, w, h, [[0, '#33305a'], [0.45, '#3c3a66'], [0.8, '#4b4676'], [1, '#575089']]);
  // 달빛
  glow(ctx, w * 0.78, h * 0.14, Math.min(w, h) * 0.42, '#fff6d8', 0.36);
  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = '#fff8e2';
  ctx.beginPath();
  ctx.arc(w * 0.78, h * 0.14, Math.min(w, h) * 0.050, 0, TAU);
  ctx.fill();
  ctx.restore();
  // 별
  const rnd = mulberry(1201);
  for (let i = 0; i < 46; i++) {
    star(ctx, rnd() * w, rnd() * h * 0.9, Math.min(w, h) * (0.0035 + rnd() * 0.008),
      rnd() > 0.6 ? '#fff0bf' : '#ffffff', 0.30 + rnd() * 0.55);
  }
  // 아래쪽 은은한 안개
  const mist = ctx.createLinearGradient(0, h * 0.62, 0, h);
  mist.addColorStop(0, 'rgba(146,140,196,0)');
  mist.addColorStop(1, 'rgba(146,140,196,0.22)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, h * 0.62, w, h * 0.38);
}

function paintChoco(ctx, w, h) {
  wash(ctx, w, h, [[0, '#fbf3ea'], [0.5, '#f3e4d4'], [1, '#ead6c0']]);
  // 코코아 가루 — 어둡고 고운 입자
  const rnd = mulberry(490);
  for (let i = 0; i < 80; i++) {
    ctx.save();
    ctx.globalAlpha = 0.10 + rnd() * 0.24;
    ctx.fillStyle = '#6b4227';
    ctx.beginPath();
    ctx.arc(rnd() * w, rnd() * h, Math.min(w, h) * (0.0015 + rnd() * 0.0045), 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  // 초코 소스가 흐른 자국
  ctx.save();
  ctx.globalAlpha = 0.10;
  ctx.strokeStyle = '#6b3f22';
  ctx.lineWidth = Math.max(3, h * 0.014);
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const y = h * (0.24 + i * 0.24);
    ctx.beginPath();
    ctx.moveTo(-w * 0.05, y);
    ctx.bezierCurveTo(w * 0.28, y - h * 0.05, w * 0.62, y + h * 0.05, w * 1.05, y - h * 0.02);
    ctx.stroke();
  }
  ctx.restore();
  glow(ctx, w * 0.30, h * 0.16, Math.max(w, h) * 0.6, '#fff1e0', 0.26);
}

function paintBerry(ctx, w, h) {
  wash(ctx, w, h, [[0, '#fff8fb'], [0.48, '#ffeef4'], [1, '#ffdfe9']]);
  // 딸기 씨앗처럼 점점이 박힌 결
  const rnd = mulberry(808);
  for (let i = 0; i < 34; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#d97a92';
    ctx.beginPath();
    ctx.ellipse(x, y, Math.min(w, h) * 0.004, Math.min(w, h) * 0.0068, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  // 크림이 한 번 휘저어진 자리
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(3, h * 0.016);
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 1.06, Math.max(w, h) * 0.62, Math.PI * 1.10, Math.PI * 1.90);
  ctx.stroke();
  ctx.restore();
  bokehField(ctx, w, h, { seed: 19, count: 5, tint: '255,246,250', aMax: 0.20 });
}

function paintSprinkle(ctx, w, h) {
  wash(ctx, w, h, [[0, '#fffdf8'], [0.5, '#fff6ec'], [1, '#ffeedf']]);
  // 분홍 글레이즈
  const gz = ctx.createRadialGradient(w * 0.5, h * 0.30, 0, w * 0.5, h * 0.30, Math.max(w, h) * 0.68);
  gz.addColorStop(0, 'rgba(255,214,230,0.42)');
  gz.addColorStop(0.7, 'rgba(255,214,230,0.16)');
  gz.addColorStop(1, 'rgba(255,214,230,0)');
  ctx.fillStyle = gz;
  ctx.fillRect(0, 0, w, h);
  // 스프링클 — 짧은 알록달록 선
  const rnd = mulberry(1602);
  const cols = ['#ff9ec1', '#ffd479', '#a9e0a2', '#9fc8f5', '#cbb0f2', '#fff0f5'];
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 28; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const a = rnd() * TAU;
    const len = Math.min(w, h) * (0.012 + rnd() * 0.016);
    ctx.globalAlpha = 0.30 + rnd() * 0.35;
    ctx.strokeStyle = cols[Math.floor(rnd() * cols.length)];
    ctx.lineWidth = Math.max(1.6, Math.min(w, h) * 0.008);
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(a) * len / 2, y - Math.sin(a) * len / 2);
    ctx.lineTo(x + Math.cos(a) * len / 2, y + Math.sin(a) * len / 2);
    ctx.stroke();
  }
  ctx.restore();
  glow(ctx, w * 0.5, h * 0.20, Math.max(w, h) * 0.62, '#ffffff', 0.24);
}

function paintPaw(ctx, w, h) {
  wash(ctx, w, h, [[0, '#fffdfa'], [0.5, '#fff6f4'], [1, '#ffedee']]);
  const drawPaw = (x, y, r, rot, alpha, color) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.34, r * 0.62, r * 0.52, 0, 0, TAU);
    ctx.fill();
    const toes = [[-0.62, -0.26, 0.26], [-0.22, -0.52, 0.24], [0.22, -0.52, 0.24], [0.62, -0.26, 0.26]];
    for (const [ox, oy, k] of toes) {
      ctx.beginPath();
      ctx.ellipse(ox * r, oy * r, r * k, r * k * 0.86, 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  };
  const r = Math.min(w, h) * 0.10;
  drawPaw(w * 0.18, h * 0.22, r, -0.28, 0.16, '#f2a9ba');
  drawPaw(w * 0.82, h * 0.44, r * 0.8, 0.34, 0.12, '#f2a9ba');
  drawPaw(w * 0.34, h * 0.76, r * 0.9, 0.12, 0.10, '#f2a9ba');
  bokehField(ctx, w, h, { seed: 67, count: 5, tint: '255,250,250', aMax: 0.20 });
}

function paintCandy(ctx, w, h) {
  wash(ctx, w, h, [[0, '#fff6f8'], [0.45, '#ffe9ef'], [1, '#ffd8e2']]);
  glow(ctx, w * 0.5, h * 0.22, Math.max(w, h) * 0.72, '#ff8fae', 0.26);
  // 유리 사탕의 반사 — 사선의 밝은 띠
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 3; i++) {
    const g = ctx.createLinearGradient(w * (0.1 + i * 0.3), 0, w * (0.3 + i * 0.3), h);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.20)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
  // 설탕 반짝이
  const rnd = mulberry(303);
  for (let i = 0; i < 16; i++) {
    star(ctx, rnd() * w, rnd() * h * 0.85, Math.min(w, h) * (0.005 + rnd() * 0.010), '#ffffff', 0.30 + rnd() * 0.4);
  }
}

function paintPiano(ctx, w, h) {
  wash(ctx, w, h, [[0, '#fffdf9'], [0.6, '#fff8f2'], [1, '#f7f0ea']]);
  // 아래쪽 건반 띠 — 무대 바닥에 놓인 피아노
  const stripY = h * 0.86;
  const stripH = h * 0.14;
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = '#5a4a5e';
  ctx.fillRect(0, stripY, w, stripH);
  const keys = 14;
  const kw = w / keys;
  ctx.globalAlpha = 0.30;
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < keys; i++) ctx.fillRect(i * kw + 1.5, stripY, kw - 3, stripH);
  ctx.globalAlpha = 0.26;
  ctx.fillStyle = '#2f2733';
  for (let i = 0; i < keys; i++) {
    if (i % 7 === 2 || i % 7 === 6) continue;
    ctx.fillRect(i * kw + kw * 0.68, stripY, kw * 0.30, stripH * 0.58);
  }
  ctx.restore();
  // 오선지 결
  ctx.save();
  ctx.globalAlpha = 0.10;
  ctx.strokeStyle = '#9a8a9e';
  ctx.lineWidth = 1;
  for (let i = 0; i < 5; i++) {
    const y = h * 0.20 + i * h * 0.045;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.restore();
  glow(ctx, w * 0.36, h * 0.14, Math.max(w, h) * 0.6, '#ffffff', 0.24);
}

function paintClover(ctx, w, h) {
  wash(ctx, w, h, [[0, '#fbfff5'], [0.5, '#f0fbe4'], [1, '#e3f6d2']]);
  const leaf = (x, y, r, rot, alpha) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#9ed47a';
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + Math.PI / 4;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * r * 0.44, Math.sin(a) * r * 0.44, r * 0.42, r * 0.30, a, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  };
  const rnd = mulberry(741);
  for (let i = 0; i < 5; i++) {
    leaf(rnd() * w, rnd() * h, Math.min(w, h) * (0.05 + rnd() * 0.05), rnd() * TAU, 0.12 + rnd() * 0.10);
  }
  // 잔디 결
  ctx.save();
  ctx.globalAlpha = 0.14;
  ctx.strokeStyle = '#8cc46a';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 10; i++) {
    const x = w * rnd();
    const y = h * (0.55 + rnd() * 0.45);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 3, y - h * 0.03, x + 1, y - h * 0.055);
    ctx.stroke();
  }
  ctx.restore();
  glow(ctx, w * 0.5, h * 0.16, Math.max(w, h) * 0.6, '#ffffff', 0.22);
}

function paintSteam(ctx, w, h) {
  wash(ctx, w, h, [[0, '#fffcfa'], [0.5, '#fff5ef'], [1, '#fbeade']]);
  // 김이 올라오는 자리 — 부드러운 곡선 두 겹
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const x = w * (0.16 + i * 0.22);
    ctx.globalAlpha = 0.16;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(4, w * 0.022);
    ctx.beginPath();
    ctx.moveTo(x, h * 0.78);
    ctx.bezierCurveTo(x - w * 0.06, h * 0.58, x + w * 0.06, h * 0.42, x - w * 0.02, h * 0.20);
    ctx.stroke();
  }
  ctx.restore();
  // 밀가루 먼지
  const rnd = mulberry(2110);
  for (let i = 0; i < 34; i++) {
    ctx.save();
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(rnd() * w, rnd() * h, Math.min(w, h) * (0.002 + rnd() * 0.004), 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  glow(ctx, w * 0.5, h * 0.20, Math.max(w, h) * 0.62, '#fffaf2', 0.26);
}

function paintTomato(ctx, w, h) {
  wash(ctx, w, h, [[0, '#fffbf6'], [0.5, '#fff2ec'], [1, '#ffe6df']]);
  glow(ctx, w * 0.5, h * 0.26, Math.max(w, h) * 0.60, '#ff7f6a', 0.24);
  // 덩굴 잎 — 위쪽 구석에 옅게
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#7fb867';
  for (const [x, y, r, a] of [[w * 0.12, h * 0.10, 0.10, -0.5], [w * 0.86, h * 0.16, 0.08, 0.7], [w * 0.22, h * 0.62, 0.06, 0.3]]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.min(w, h) * r, Math.min(w, h) * r * 0.42, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  // 물방울
  const rnd = mulberry(1515);
  for (let i = 0; i < 10; i++) {
    ctx.save();
    ctx.globalAlpha = 0.20;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(rnd() * w, h * (0.1 + rnd() * 0.8), Math.min(w, h) * 0.008, 0, TAU);
    ctx.stroke();
    ctx.restore();
  }
  bokehField(ctx, w, h, { seed: 87, count: 5, tint: '255,250,246', aMax: 0.20 });
}

function paintMoon(ctx, w, h) {
  wash(ctx, w, h, [[0, '#2c3054'], [0.5, '#3a3b64'], [1, '#4c4677']]);
  // 초승달
  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = '#fff6d9';
  ctx.beginPath();
  ctx.arc(w * 0.74, h * 0.18, Math.min(w, h) * 0.085, 0, TAU);
  ctx.fill();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.arc(w * 0.74 - Math.min(w, h) * 0.045, h * 0.18 - Math.min(w, h) * 0.012, Math.min(w, h) * 0.078, 0, TAU);
  ctx.fill();
  ctx.restore();
  glow(ctx, w * 0.74, h * 0.18, Math.min(w, h) * 0.34, '#fff3c9', 0.26);
  const rnd = mulberry(1977);
  for (let i = 0; i < 40; i++) {
    star(ctx, rnd() * w, rnd() * h * 0.92, Math.min(w, h) * (0.003 + rnd() * 0.007),
      rnd() > 0.55 ? '#ffeeb8' : '#ffffff', 0.26 + rnd() * 0.5);
  }
  const mist = ctx.createLinearGradient(0, h * 0.6, 0, h);
  mist.addColorStop(0, 'rgba(140,136,190,0)');
  mist.addColorStop(1, 'rgba(140,136,190,0.20)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, h * 0.6, w, h * 0.4);
}

function paintMint(ctx, w, h) {
  wash(ctx, w, h, [[0, '#f6fffb'], [0.5, '#e8faf2'], [1, '#d9f4e8']]);
  // 민트 속 초코칩
  const rnd = mulberry(663);
  for (let i = 0; i < 30; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const s = Math.min(w, h) * (0.006 + rnd() * 0.010);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rnd() * TAU);
    ctx.globalAlpha = 0.24;
    ctx.fillStyle = '#5a3a2c';
    ctx.beginPath();
    ctx.moveTo(-s, -s * 0.7);
    ctx.lineTo(s * 0.9, -s * 0.9);
    ctx.lineTo(s, s * 0.7);
    ctx.lineTo(-s * 0.8, s * 0.9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  glow(ctx, w * 0.36, h * 0.16, Math.max(w, h) * 0.6, '#ffffff', 0.24);
}

function paintYuzu(ctx, w, h) {
  wash(ctx, w, h, [[0, '#fffdf2'], [0.5, '#fff7d9'], [1, '#ffefc0']]);
  // 유자 껍질의 오돌토돌한 홈
  const rnd = mulberry(1207);
  for (let i = 0; i < 46; i++) {
    ctx.save();
    ctx.globalAlpha = 0.10 + rnd() * 0.12;
    ctx.fillStyle = '#e0a93e';
    ctx.beginPath();
    ctx.arc(rnd() * w, rnd() * h, Math.min(w, h) * (0.004 + rnd() * 0.007), 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  // 즙이 톡 터진 자리
  for (let i = 0; i < 4; i++) {
    const x = w * rnd(), y = h * rnd();
    ctx.save();
    ctx.globalAlpha = 0.12;
    ctx.strokeStyle = '#f2c04b';
    ctx.lineWidth = 1.4;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * Math.min(w, h) * 0.012, y + Math.sin(a) * Math.min(w, h) * 0.012);
      ctx.lineTo(x + Math.cos(a) * Math.min(w, h) * 0.055, y + Math.sin(a) * Math.min(w, h) * 0.055);
      ctx.stroke();
    }
    ctx.restore();
  }
  glow(ctx, w * 0.5, h * 0.22, Math.max(w, h) * 0.6, '#fffbe4', 0.26);
}

function paintAutumn(ctx, w, h) {
  wash(ctx, w, h, [[0, '#fffcf4'], [0.5, '#fdf3e0'], [1, '#f6e6ca']]);
  const rnd = mulberry(2323);
  // 낙엽
  for (let i = 0; i < 8; i++) {
    const x = rnd() * w, y = rnd() * h;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rnd() * TAU);
    ctx.globalAlpha = 0.13 + rnd() * 0.10;
    ctx.fillStyle = rnd() > 0.5 ? '#d99a56' : '#c9a25e';
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.min(w, h) * 0.026, Math.min(w, h) * 0.013, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  // 도토리 점
  for (let i = 0; i < 18; i++) {
    ctx.save();
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = '#a97a45';
    ctx.beginPath();
    ctx.arc(rnd() * w, rnd() * h, Math.min(w, h) * (0.003 + rnd() * 0.005), 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  glow(ctx, w * 0.34, h * 0.16, Math.max(w, h) * 0.6, '#fff7e6', 0.26);
}

function paintHoney(ctx, w, h) {
  wash(ctx, w, h, [[0, '#fffcf2'], [0.5, '#fff3d6'], [1, '#ffe8b8']]);
  // 벌집 육각형 — 아주 옅게 깔린다
  ctx.save();
  ctx.globalAlpha = 0.11;
  ctx.strokeStyle = '#d9a23c';
  ctx.lineWidth = Math.max(1.2, Math.min(w, h) * 0.006);
  const s = Math.min(w, h) * 0.075;
  const dx = s * Math.sqrt(3);
  for (let row = -1; row < h / (s * 1.5) + 2; row++) {
    for (let col = -1; col < w / dx + 2; col++) {
      const cx = col * dx + (row % 2 ? dx / 2 : 0);
      const cy = row * s * 1.5;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU + Math.PI / 6;
        const px = cx + Math.cos(a) * s;
        const py = cy + Math.sin(a) * s;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }
  ctx.restore();
  // 꿀 한 방울 흐른 자리
  glow(ctx, w * 0.5, h * 0.24, Math.max(w, h) * 0.6, '#ffd66e', 0.24);
}

export const BACKDROPS = {
  pastel: { name: '파스텔 무대', paint: paintPastel },
  water: { name: '물결', paint: paintWater },
  watermelon: { name: '수박 물', paint: paintWatermelon },
  clouds: { name: '구름', paint: paintClouds },
  sparkle: { name: '설탕 결정', paint: paintSparkle },
  butter: { name: '버터 크림', paint: paintButter },
  pearl: { name: '진주 광택', paint: paintPearl },
  rainbow: { name: '무지개', paint: paintRainbow },
  kiwi: { name: '키위', paint: paintKiwi },
  frost: { name: '서리 결정', paint: paintFrost },
  night: { name: '별밤', paint: paintNight },
  choco: { name: '코코아', paint: paintChoco },
  berry: { name: '베리', paint: paintBerry },
  sprinkle: { name: '스프링클', paint: paintSprinkle },
  paw: { name: '발바닥', paint: paintPaw },
  candy: { name: '사탕 광택', paint: paintCandy },
  piano: { name: '건반', paint: paintPiano },
  clover: { name: '클로버', paint: paintClover },
  steam: { name: '김이 오르는', paint: paintSteam },
  tomato: { name: '토마토', paint: paintTomato },
  moon: { name: '초승달', paint: paintMoon },
  mint: { name: '민트초코', paint: paintMint },
  yuzu: { name: '유자', paint: paintYuzu },
  autumn: { name: '가을', paint: paintAutumn },
  honey: { name: '벌집', paint: paintHoney },
};

export const BACKDROP_IDS = Object.keys(BACKDROPS);

/** 디자인(테마)이 고른 배경 id — 없으면 기본 파스텔 무대 */
export function backdropFor(theme) {
  const id = theme && theme.bg;
  return (id && BACKDROPS[id]) ? id : 'pastel';
}

/** 배경을 한 장 그린다 (stage.js가 크기별로 캐시) */
export function paintBackdrop(ctx, w, h, { id = 'pastel', variant = 'B' } = {}) {
  const scene = BACKDROPS[id] || BACKDROPS.pastel;
  ctx.save();
  scene.paint(ctx, w, h, variant);
  ctx.restore();
}

export function backdropInfo(id) {
  const s = BACKDROPS[id] || BACKDROPS.pastel;
  return { id: (BACKDROPS[id] ? id : 'pastel'), name: s.name };
}
