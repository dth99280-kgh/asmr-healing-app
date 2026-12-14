/* squishySurface.js — v1.7.1: 말랑이 새 디자인 11종의 표면 디테일
   몸통 텍스처(오프스크린) 안에 미리 구워 두는 그림이라, 늘어나고 눌릴 때
   표면 무늬도 몸통과 함께 따라 늘어난다 (스티커처럼 떠 있지 않다).

   좌표계: 텍스처 캔버스 중심 c, 말랑이 반지름 R. y는 아래로 증가.
   모든 무늬는 파스텔 3D 톤 — 레퍼런스 앱의 에셋을 복제하지 않고 같은 팔레트로 새로 그린다.
*/

import { mulberry, ellipseGrad } from '../draw.js';

const TAU = Math.PI * 2;

/* ── 작은 헬퍼 ─────────────────────────────────────── */

function softDot(ctx, x, y, rx, ry, color, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

/* ── 1. 망고 크런치 — 초록 왕관에서 노랑 몸통으로 ───────────── */
function mango(ctx, c, R) {
  // 위쪽 초록 기운 (가장자리로 갈수록 사라진다)
  let g = ctx.createRadialGradient(c - R * 0.10, c - R * 0.88, R * 0.04, c - R * 0.04, c - R * 0.52, R * 1.00);
  g.addColorStop(0, 'rgba(146,176,32,0.88)');
  g.addColorStop(0.34, 'rgba(174,198,46,0.62)');
  g.addColorStop(0.68, 'rgba(198,214,92,0.26)');
  g.addColorStop(1, 'rgba(208,222,120,0)');
  ctx.fillStyle = g;
  ctx.fillRect(c - R * 1.2, c - R * 1.2, R * 2.4, R * 2.4);

  // 아래쪽 따뜻한 노랑
  g = ctx.createRadialGradient(c + R * 0.12, c + R * 0.58, R * 0.06, c + R * 0.06, c + R * 0.30, R * 1.05);
  g.addColorStop(0, 'rgba(248,206,64,0.55)');
  g.addColorStop(0.55, 'rgba(246,214,96,0.24)');
  g.addColorStop(1, 'rgba(246,214,96,0)');
  ctx.fillStyle = g;
  ctx.fillRect(c - R * 1.2, c - R * 1.2, R * 2.4, R * 2.4);

  // 길게 흐르는 결 — 매끈한 망고 껍질
  const rnd = mulberry(9101);
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const x0 = c + (rnd() - 0.5) * R * 1.5;
    const y0 = c - R * 0.92 + rnd() * R * 0.3;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(x0 + (rnd() - 0.5) * R * 0.18, y0 + R * 0.9, x0 + (rnd() - 0.5) * R * 0.3, y0 + R * 1.7);
    ctx.strokeStyle = `rgba(255,255,220,${0.05 + rnd() * 0.05})`;
    ctx.lineWidth = R * (0.012 + rnd() * 0.02);
    ctx.stroke();
  }
  ctx.restore();

  // 꼭대기 초록이 가장 진한 자리
  ellipseGrad(ctx, c - R * 0.02, c - R * 0.92, R * 0.34, R * 0.20, [
    [0, 'rgba(132,164,26,0.55)'],
    [0.6, 'rgba(150,180,34,0.22)'],
    [1, 'rgba(150,180,34,0)'],
  ]);
}

/* ── 2. 만두 슬라임 — 촉촉한 분홍 만두 (주름은 deco가 그림) ──── */
function dumpling(ctx, c, R) {
  // 아래쪽 분홍 살
  ellipseGrad(ctx, c, c + R * 0.62, R * 1.02, R * 0.66, [
    [0, 'rgba(240,132,164,0.42)'],
    [0.55, 'rgba(244,158,186,0.18)'],
    [1, 'rgba(244,158,186,0)'],
  ]);
  // 꼭대기 하얀 살
  ellipseGrad(ctx, c, c - R * 0.78, R * 0.86, R * 0.50, [
    [0, 'rgba(255,252,252,0.62)'],
    [0.62, 'rgba(255,246,248,0.24)'],
    [1, 'rgba(255,246,248,0)'],
  ]);
  // 고운 밀가루
  const rnd = mulberry(2213);
  for (let i = 0; i < 34; i++) {
    const a = rnd() * TAU, d = Math.sqrt(rnd()) * R * 0.94;
    softDot(ctx, c + Math.cos(a) * d, c + Math.sin(a) * d * 0.9,
      R * (0.005 + rnd() * 0.011), R * (0.005 + rnd() * 0.011), `rgba(255,255,255,${0.28 + rnd() * 0.35})`);
  }
}

/* ── 3. 치즈 크런치 — 노란 큐브, 둥근 구멍 ──────────────── */
const CHEESE_HOLES = [
  [-0.54, -0.46, 0.19], [0.16, -0.58, 0.23], [0.58, -0.16, 0.16],
  [-0.64, 0.20, 0.13], [0.46, 0.36, 0.21], [-0.24, 0.62, 0.15],
  [0.04, 0.14, 0.095], [-0.36, -0.02, 0.085], [0.66, 0.64, 0.115],
  [-0.10, -0.20, 0.070],
];

function cheese(ctx, c, R) {
  const rnd = mulberry(7717);
  for (const [ox, oy, r] of CHEESE_HOLES) {
    const hx = c + ox * R, hy = c + oy * R, hr = r * R;
    // 구멍 안쪽 그늘
    ellipseGrad(ctx, hx + hr * 0.10, hy - hr * 0.08, hr * 1.06, hr * 0.98, [
      [0, 'rgba(196,162,74,0.94)'],
      [0.44, 'rgba(212,180,96,0.86)'],
      [0.78, 'rgba(232,206,132,0.46)'],
      [1, 'rgba(248,236,186,0)'],
    ]);
    // 위 가장자리 그늘 — 빛이 위에서 와서 구멍 위쪽이 어둡다
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(hx, hy, hr * 0.86, hr * 0.82, 0, 0, TAU);
    ctx.clip();
    ellipseGrad(ctx, hx, hy - hr * 0.72, hr * 0.92, hr * 0.46, [
      [0, 'rgba(148,116,44,0.55)'],
      [0.7, 'rgba(160,128,52,0.20)'],
      [1, 'rgba(160,128,52,0)'],
    ]);
    // 아래 반사광 — 구멍 바닥이 밝다
    ellipseGrad(ctx, hx, hy + hr * 0.62, hr * 0.72, hr * 0.34, [
      [0, 'rgba(255,250,214,0.72)'],
      [1, 'rgba(255,250,214,0)'],
    ]);
    ctx.restore();
    // 구멍 가장자리의 살짝 솟은 테
    ctx.beginPath();
    ctx.ellipse(hx, hy, hr * 0.98, hr * 0.94, 0, Math.PI * 0.86, Math.PI * 1.96);
    ctx.strokeStyle = 'rgba(255,250,206,0.62)';
    ctx.lineWidth = Math.max(1, hr * 0.16);
    ctx.stroke();
  }
  // 치즈 결 — 아주 옅은 균열
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const a = rnd() * TAU, d = (0.25 + rnd() * 0.55) * R;
    const x0 = c + Math.cos(a) * d, y0 = c + Math.sin(a) * d * 0.9;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(x0 + (rnd() - 0.5) * R * 0.3, y0 + R * 0.14, x0 + (rnd() - 0.5) * R * 0.44, y0 + R * 0.22);
    ctx.strokeStyle = `rgba(206,172,86,${0.14 + rnd() * 0.12})`;
    ctx.lineWidth = R * 0.012;
    ctx.stroke();
  }
  ctx.restore();
}

/* ── 4. 키위 샤베트 — 초록 단면, 흰 심, 검은 씨 ─────────────── */
function kiwi(ctx, c, R) {
  // 단면 속살 — 가운데가 밝다
  ellipseGrad(ctx, c - R * 0.05, c - R * 0.08, R * 0.52, R * 0.48, [
    [0, 'rgba(250,255,214,0.82)'],
    [0.55, 'rgba(240,252,180,0.42)'],
    [1, 'rgba(236,250,168,0)'],
  ]);
  // 흰 심
  ellipseGrad(ctx, c - R * 0.05, c - R * 0.08, R * 0.21, R * 0.19, [
    [0, 'rgba(255,255,246,0.98)'],
    [0.62, 'rgba(252,254,224,0.90)'],
    [0.88, 'rgba(246,250,206,0.42)'],
    [1, 'rgba(246,250,206,0)'],
  ]);
  softDot(ctx, c - R * 0.05, c - R * 0.09, R * 0.055, R * 0.05, 'rgba(224,232,168,0.85)');

  // 씨 — 심 둘레에 고르게 박힌 검은 점 (방사 방향으로 길쭉)
  const rnd = mulberry(3301);
  const rings = [[0.34, 18], [0.47, 17], [0.60, 15], [0.72, 11]];
  for (let ring = 0; ring < rings.length; ring++) {
    const n = rings[ring][1];
    const base = rings[ring][0];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + ring * 0.19 + rnd() * 0.10;
      const d = (base + rnd() * 0.06) * R;
      const x = c - R * 0.02 + Math.cos(a) * d;
      const y = c - R * 0.04 + Math.sin(a) * d * 0.92;
      const sz = R * (0.016 + rnd() * 0.010);
      softDot(ctx, x, y, sz * 1.9, sz, 'rgba(38,36,24,0.82)', a);
      softDot(ctx, x - sz * 0.3, y - sz * 0.35, sz * 0.7, sz * 0.42, 'rgba(255,255,255,0.30)', a);
    }
  }

  // 과육 섬유 — 중심에서 바깥으로
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 48; i++) {
    const a = rnd() * TAU;
    const d0 = (0.30 + rnd() * 0.10) * R;
    const d1 = d0 + (0.24 + rnd() * 0.26) * R;
    ctx.beginPath();
    ctx.moveTo(c - R * 0.02 + Math.cos(a) * d0, c - R * 0.04 + Math.sin(a) * d0 * 0.92);
    ctx.lineTo(c - R * 0.02 + Math.cos(a) * d1, c - R * 0.04 + Math.sin(a) * d1 * 0.92);
    ctx.strokeStyle = `rgba(255,255,236,${0.05 + rnd() * 0.07})`;
    ctx.lineWidth = R * (0.006 + rnd() * 0.008);
    ctx.stroke();
  }
  ctx.restore();

  // 껍질 쪽 진한 초록 테
  ellipseGrad(ctx, c, c, R * 1.10, R * 1.02, [
    [0, 'rgba(96,140,38,0)'],
    [0.74, 'rgba(96,140,38,0)'],
    [0.90, 'rgba(102,144,40,0.28)'],
    [1, 'rgba(88,128,32,0.50)'],
  ]);
}

/* ── 5. 푸딩 크런치 — 위에 진한 캐러멜, 아래 주황 푸딩 ───────── */
function pudding(ctx, c, R) {
  const top = c - R * 1.30;
  const edgeBase = c - R * 0.26;
  // 캐러멜 층 실루엣 (아래 모서리는 물결)
  const n = 13;
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const x = c - R * 1.30 + (R * 2.6 * i) / n;
    const t = i / n;
    const dip = Math.sin(t * Math.PI * 2.6 + 0.9) * R * 0.052;
    const ripple = Math.sin(t * Math.PI * 8.4) * R * 0.014;
    pts.push([x, edgeBase + dip + ripple]);
  }
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(c - R * 1.30, top);
  ctx.lineTo(c + R * 1.30, top);
  for (let i = pts.length - 1; i >= 0; i--) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  let g = ctx.createLinearGradient(0, top, 0, edgeBase + R * 0.14);
  g.addColorStop(0, 'rgba(134,66,24,0.94)');
  g.addColorStop(0.30, 'rgba(160,80,28,0.92)');
  g.addColorStop(0.72, 'rgba(188,100,34,0.90)');
  g.addColorStop(1, 'rgba(168,86,26,0.88)');
  ctx.fillStyle = g;
  ctx.fill();

  // 캐러멜 윗면 반사 — 젖은 광
  ellipseGrad(ctx, c - R * 0.30, c - R * 0.92, R * 0.60, R * 0.22, [
    [0, 'rgba(255,226,186,0.55)'],
    [0.55, 'rgba(255,208,156,0.24)'],
    [1, 'rgba(255,208,156,0)'],
  ]);
  ellipseGrad(ctx, c + R * 0.42, c - R * 0.66, R * 0.26, R * 0.10, [
    [0, 'rgba(255,240,214,0.42)'],
    [1, 'rgba(255,240,214,0)'],
  ]);

  // 캐러멜 아래로 지는 그늘 — 푸딩 살에 드리우는 그림자
  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    g = ctx.createLinearGradient(0, Math.min(y0, y1), 0, Math.max(y0, y1) + R * 0.20);
    g.addColorStop(0, 'rgba(176,86,26,0.42)');
    g.addColorStop(1, 'rgba(176,86,26,0)');
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x1, y1 + R * 0.22);
    ctx.lineTo(x0, y0 + R * 0.22);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
  }
  // 캐러멜 가장자리의 밝은 선
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.strokeStyle = 'rgba(255,214,160,0.42)';
  ctx.lineWidth = Math.max(1, R * 0.016);
  ctx.stroke();
  ctx.restore();

  // 푸딩 살결 — 아주 고운 결
  const rnd = mulberry(5519);
  for (let i = 0; i < 22; i++) {
    const a = rnd() * TAU, d = Math.sqrt(rnd()) * R * 0.9;
    const y = c + Math.sin(a) * d;
    if (y < edgeBase + R * 0.16) continue;
    softDot(ctx, c + Math.cos(a) * d, y, R * (0.01 + rnd() * 0.02), R * (0.008 + rnd() * 0.014),
      `rgba(255,226,170,${0.10 + rnd() * 0.16})`);
  }
}

/* ── 6. 모닝빵 — 위는 분홍, 아래는 주황 ─────────────────── */
function morning(ctx, c, R) {
  // 분홍 크러스트
  let g = ctx.createRadialGradient(c, c - R * 1.02, R * 0.05, c, c - R * 0.52, R * 1.16);
  g.addColorStop(0, 'rgba(240,132,112,0.94)');
  g.addColorStop(0.30, 'rgba(246,154,120,0.82)');
  g.addColorStop(0.55, 'rgba(250,176,132,0.52)');
  g.addColorStop(0.78, 'rgba(252,196,150,0.20)');
  g.addColorStop(1, 'rgba(252,200,152,0)');
  ctx.fillStyle = g;
  ctx.fillRect(c - R * 1.2, c - R * 1.2, R * 2.4, R * 2.4);
  // 아래 노른 살
  g = ctx.createRadialGradient(c, c + R * 0.74, R * 0.05, c, c + R * 0.36, R * 0.92);
  g.addColorStop(0, 'rgba(250,222,150,0.62)');
  g.addColorStop(0.6, 'rgba(252,228,164,0.26)');
  g.addColorStop(1, 'rgba(252,228,164,0)');
  ctx.fillStyle = g;
  ctx.fillRect(c - R * 1.2, c - R * 1.2, R * 2.4, R * 2.4);
  // 부풀어 오른 자리 — 아주 옅은 밝은 테
  ellipseGrad(ctx, c - R * 0.30, c - R * 0.52, R * 0.46, R * 0.32, [
    [0, 'rgba(255,255,255,0.16)'],
    [1, 'rgba(255,255,255,0)'],
  ]);
  // 가루
  const rnd = mulberry(6613);
  for (let i = 0; i < 30; i++) {
    const a = rnd() * TAU, d = Math.sqrt(rnd()) * R * 0.9;
    softDot(ctx, c + Math.cos(a) * d, c + Math.sin(a) * d * 0.9,
      R * (0.005 + rnd() * 0.012), R * (0.005 + rnd() * 0.012), `rgba(255,255,255,${0.22 + rnd() * 0.30})`);
  }
}

/* ── 7. 오로라 — 분홍·보라·파랑·민트가 섞인 별빛 구체 ────────── */
function aurora(ctx, c, R) {
  const blobs = [
    [c - R * 0.46, c - R * 0.28, R * 0.66, 'rgba(255,164,214,0.58)'],
    [c + R * 0.04, c - R * 0.56, R * 0.58, 'rgba(192,164,255,0.52)'],
    [c + R * 0.52, c - R * 0.04, R * 0.54, 'rgba(146,188,255,0.46)'],
    [c + R * 0.18, c + R * 0.46, R * 0.58, 'rgba(150,240,214,0.52)'],
    [c - R * 0.56, c + R * 0.34, R * 0.48, 'rgba(186,212,255,0.34)'],
    [c + R * 0.34, c - R * 0.44, R * 0.34, 'rgba(255,222,244,0.40)'],
  ];
  for (const [x, y, r, col] of blobs) {
    ellipseGrad(ctx, x, y, r, r * 0.94, [
      [0, col],
      [0.52, col.replace(/[\d.]+\)$/, '0.22)')],
      [1, col.replace(/[\d.]+\)$/, '0)')],
    ]);
  }
  // 은하수 띠
  ctx.save();
  ctx.translate(c, c);
  ctx.rotate(-0.62);
  const band = ctx.createLinearGradient(0, -R * 0.72, 0, R * 0.72);
  band.addColorStop(0, 'rgba(255,255,255,0)');
  band.addColorStop(0.34, 'rgba(255,246,255,0.10)');
  band.addColorStop(0.50, 'rgba(255,255,255,0.22)');
  band.addColorStop(0.66, 'rgba(236,246,255,0.10)');
  band.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = band;
  ctx.fillRect(-R * 1.2, -R * 0.72, R * 2.4, R * 1.44);
  ctx.restore();

  // 별 — 작은 점
  const rnd = mulberry(6607);
  for (let i = 0; i < 34; i++) {
    const a = rnd() * TAU, d = Math.sqrt(rnd()) * R * 0.94;
    const sz = R * (0.004 + rnd() * 0.009);
    softDot(ctx, c + Math.cos(a) * d, c + Math.sin(a) * d * 0.94, sz, sz,
      `rgba(255,255,255,${0.45 + rnd() * 0.50})`);
  }
  // 네 갈래 반짝임
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const a = rnd() * TAU, d = Math.sqrt(rnd()) * R * 0.80;
    const x = c + Math.cos(a) * d, y = c + Math.sin(a) * d * 0.94;
    const s = R * (0.035 + rnd() * 0.035);
    ctx.strokeStyle = `rgba(255,255,255,${0.45 + rnd() * 0.35})`;
    ctx.lineWidth = Math.max(1, R * 0.010);
    ctx.beginPath();
    ctx.moveTo(x - s, y); ctx.lineTo(x + s, y);
    ctx.moveTo(x, y - s); ctx.lineTo(x, y + s);
    ctx.stroke();
  }
  ctx.restore();
}

/* ── 8. 똥 — 갈색 소프트아이스크림 소용돌이 ─────────────────
   아래로 갈수록 넓어지는 3단 — 단마다 밝은 윗면과 그 아래 그늘. */
function poop(ctx, c, R) {
  const tiers = [[-0.60, 0.70], [-0.14, 0.90], [0.30, 1.00]];
  const edge = (yy, k, w) => {
    const arr = [];
    for (let i = 0; i <= 26; i++) {
      const t = i / 26;
      const x = c - R * w + R * 2 * w * t;
      const d = (x - c) / (R * w);
      arr.push([x, yy + R * k * d * d]);
    }
    return arr;
  };
  const line = (arr, close) => {
    ctx.beginPath();
    arr.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    if (close) ctx.closePath();
  };

  ctx.save();
  ctx.lineCap = 'round';
  for (const [ty, w] of tiers) {
    const y0 = c + ty * R;
    // 단의 볼록한 윗면 — 밝은 테, 그 바로 아래 진한 그늘선
    line(edge(y0, 0.20, w));
    ctx.strokeStyle = 'rgba(255,232,204,0.40)';
    ctx.lineWidth = Math.max(1.4, R * 0.030);
    ctx.stroke();
    line(edge(y0 + R * 0.055, 0.215, w));
    ctx.strokeStyle = 'rgba(52,26,11,0.52)';
    ctx.lineWidth = Math.max(1.6, R * 0.062);
    ctx.stroke();
    // 그 아래로 지는 그늘 — 위 단에 가려진 자리
    const top = edge(y0 + R * 0.012, 0.20, w);
    const bot = edge(y0 + R * 0.24, 0.26, w * 0.985).reverse();
    line(top.concat(bot), true);
    const g = ctx.createLinearGradient(0, y0, 0, y0 + R * 0.30);
    g.addColorStop(0, 'rgba(50,24,10,0.58)');
    g.addColorStop(0.42, 'rgba(62,32,14,0.34)');
    g.addColorStop(0.78, 'rgba(72,38,18,0.12)');
    g.addColorStop(1, 'rgba(78,44,22,0)');
    ctx.fillStyle = g;
    ctx.fill();
  }
  ctx.restore();

  // 꼭대기 소용돌이 — 안쪽으로 말리는 홈
  ctx.save();
  ctx.strokeStyle = 'rgba(88,50,26,0.26)';
  ctx.lineWidth = R * 0.052;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(c - R * 0.48, c - R * 0.62);
  ctx.bezierCurveTo(c - R * 0.26, c - R * 0.86, c + R * 0.22, c - R * 0.90, c + R * 0.24, c - R * 0.70);
  ctx.bezierCurveTo(c + R * 0.26, c - R * 0.55, c + R * 0.04, c - R * 0.50, c - R * 0.02, c - R * 0.62);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,228,198,0.34)';
  ctx.lineWidth = R * 0.022;
  ctx.beginPath();
  ctx.moveTo(c - R * 0.44, c - R * 0.68);
  ctx.bezierCurveTo(c - R * 0.22, c - R * 0.92, c + R * 0.20, c - R * 0.96, c + R * 0.21, c - R * 0.74);
  ctx.stroke();
  ctx.restore();

  // 젖은 광
  ellipseGrad(ctx, c - R * 0.42, c - R * 0.26, R * 0.20, R * 0.52, [
    [0, 'rgba(255,234,206,0.26)'],
    [0.6, 'rgba(255,234,206,0.08)'],
    [1, 'rgba(255,234,206,0)'],
  ]);
  ellipseGrad(ctx, c + R * 0.54, c + R * 0.18, R * 0.12, R * 0.32, [
    [0, 'rgba(255,226,196,0.16)'],
    [1, 'rgba(255,226,196,0)'],
  ]);
}

/* ── 9. 우유빵 — 순백의 둥근 빵 ─────────────────────────── */
function milkbread(ctx, c, R) {
  ellipseGrad(ctx, c, c + R * 0.76, R * 1.04, R * 0.58, [
    [0, 'rgba(228,208,190,0.34)'],
    [0.55, 'rgba(232,214,196,0.14)'],
    [1, 'rgba(232,214,196,0)'],
  ]);
  // 위쪽 살짝 접힌 자리
  ctx.save();
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(c - R * 0.46, c - R * 0.50);
  ctx.quadraticCurveTo(c, c - R * 0.72, c + R * 0.46, c - R * 0.50);
  ctx.strokeStyle = 'rgba(214,199,186,0.18)';
  ctx.lineWidth = Math.max(1, R * 0.020);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(c - R * 0.44, c - R * 0.54);
  ctx.quadraticCurveTo(c, c - R * 0.76, c + R * 0.44, c - R * 0.54);
  ctx.strokeStyle = 'rgba(255,255,255,0.72)';
  ctx.lineWidth = Math.max(1, R * 0.020);
  ctx.stroke();
  ctx.restore();
  // 고운 가루
  const rnd = mulberry(9923);
  for (let i = 0; i < 26; i++) {
    const a = rnd() * TAU, d = Math.sqrt(rnd()) * R * 0.9;
    softDot(ctx, c + Math.cos(a) * d, c + Math.sin(a) * d * 0.9,
      R * (0.005 + rnd() * 0.010), R * (0.005 + rnd() * 0.010), `rgba(255,255,255,${0.30 + rnd() * 0.40})`);
  }
  ellipseGrad(ctx, c - R * 0.24, c - R * 0.62, R * 0.52, R * 0.34, [
    [0, 'rgba(255,255,255,0.30)'],
    [1, 'rgba(255,255,255,0)'],
  ]);
}

/* ── 10. 돌 크런치 — 짙은 회색, 거친 표면 ──────────────────── */
function rock(ctx, c, R) {
  const rnd = mulberry(4507);
  // 큰 얼룩 (밝은 회색 / 어두운 회색)
  for (let i = 0; i < 16; i++) {
    const a = rnd() * TAU, d = Math.sqrt(rnd()) * R * 0.92;
    const rr = R * (0.16 + rnd() * 0.24);
    const light = rnd() < 0.45;
    ellipseGrad(ctx, c + Math.cos(a) * d, c + Math.sin(a) * d * 0.94, rr, rr * 0.82, [
      [0, light ? 'rgba(158,158,172,0.30)' : 'rgba(40,40,50,0.34)'],
      [0.6, light ? 'rgba(158,158,172,0.12)' : 'rgba(40,40,50,0.14)'],
      [1, 'rgba(0,0,0,0)'],
    ]);
  }
  // 균열
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const a = rnd() * TAU, d = (0.15 + rnd() * 0.6) * R;
    let x = c + Math.cos(a) * d, y = c + Math.sin(a) * d * 0.9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const seg = 3 + Math.floor(rnd() * 3);
    for (let k = 0; k < seg; k++) {
      x += (rnd() - 0.5) * R * 0.34;
      y += (rnd() - 0.35) * R * 0.26;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgba(32,32,40,${0.20 + rnd() * 0.22})`;
    ctx.lineWidth = R * (0.008 + rnd() * 0.010);
    ctx.stroke();
  }
  ctx.restore();
  // 자갈 요철 — 밝은 면 + 아래 그늘
  for (let i = 0; i < 30; i++) {
    const a = rnd() * TAU, d = Math.sqrt(rnd()) * R * 0.94;
    const x = c + Math.cos(a) * d, y = c + Math.sin(a) * d * 0.92;
    const rr = R * (0.020 + rnd() * 0.030);
    ellipseGrad(ctx, x - rr * 0.2, y - rr * 0.3, rr, rr * 0.8, [
      [0, `rgba(190,190,204,${0.24 + rnd() * 0.20})`],
      [0.7, 'rgba(170,170,184,0.06)'],
      [1, 'rgba(170,170,184,0)'],
    ]);
    ellipseGrad(ctx, x + rr * 0.25, y + rr * 0.55, rr * 0.9, rr * 0.55, [
      [0, 'rgba(28,28,36,0.30)'],
      [1, 'rgba(28,28,36,0)'],
    ]);
  }
  // 고운 모래 알갱이
  for (let i = 0; i < 90; i++) {
    const a = rnd() * TAU, d = Math.sqrt(rnd()) * R * 0.96;
    const sz = R * (0.003 + rnd() * 0.007);
    softDot(ctx, c + Math.cos(a) * d, c + Math.sin(a) * d * 0.94, sz, sz,
      rnd() < 0.5 ? `rgba(214,214,226,${0.30 + rnd() * 0.40})` : `rgba(24,24,32,${0.28 + rnd() * 0.34})`);
  }
}

/* ── 11. 물감자 — 납작한 연노랑 감자, 작은 점들 ─────────────── */
function potato(ctx, c, R) {
  const rnd = mulberry(8123);
  // 흙빛 얼룩
  for (let i = 0; i < 6; i++) {
    const a = rnd() * TAU, d = Math.sqrt(rnd()) * R * 0.86;
    const rr = R * (0.18 + rnd() * 0.22);
    ellipseGrad(ctx, c + Math.cos(a) * d, c + Math.sin(a) * d * 0.8, rr, rr * 0.62, [
      [0, `rgba(206,182,120,${0.16 + rnd() * 0.14})`],
      [1, 'rgba(206,182,120,0)'],
    ]);
  }
  // 작은 점들 — 감자 껍질의 점
  for (let i = 0; i < 22; i++) {
    const a = rnd() * TAU, d = Math.sqrt(rnd()) * R * 0.90;
    const x = c + Math.cos(a) * d, y = c + Math.sin(a) * d * 0.80;
    const sz = R * (0.007 + rnd() * 0.014);
    softDot(ctx, x, y, sz * 1.3, sz, `rgba(166,136,72,${0.34 + rnd() * 0.30})`, rnd() * TAU);
    if (rnd() < 0.5) softDot(ctx, x - sz * 0.3, y - sz * 0.4, sz * 0.5, sz * 0.35, 'rgba(255,252,226,0.45)');
  }
  // 큰 눈(싹 자국) 두 곳
  const eyes = [[-0.30, -0.10], [0.34, 0.26]];
  for (const [ox, oy] of eyes) {
    const x = c + ox * R, y = c + oy * R;
    ellipseGrad(ctx, x, y, R * 0.085, R * 0.062, [
      [0, 'rgba(160,128,64,0.46)'],
      [0.7, 'rgba(176,146,84,0.20)'],
      [1, 'rgba(176,146,84,0)'],
    ]);
    softDot(ctx, x - R * 0.008, y + R * 0.006, R * 0.026, R * 0.016, 'rgba(126,96,42,0.55)');
  }
  // 납작하게 눌린 윗면
  ellipseGrad(ctx, c, c - R * 0.46, R * 0.86, R * 0.36, [
    [0, 'rgba(255,253,224,0.42)'],
    [1, 'rgba(255,253,224,0)'],
  ]);
}

/* ── 표 ─────────────────────────────────────────────── */
const SURFACES = {
  mango, dumpling, cheese, kiwi, pudding, morning, aurora, poop, milkbread, rock, potato,
};

export function paintSurface(ctx, c, R, T) {
  const fn = T && SURFACES[T.surface];
  if (fn) fn(ctx, c, R, T);
}
