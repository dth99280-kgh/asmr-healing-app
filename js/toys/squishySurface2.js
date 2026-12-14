/* squishySurface2.js — v1.7.2: 기존 4종 보정용 표면 (비누·수박·버터 스틱·감자빵)
   squishySurface.js 와 같은 좌표계(중심 c, 반지름 R, y 아래로)와 같은 규칙을 쓴다 —
   몸통 텍스처에 한 번 구워 넣어, 늘어나고 눌릴 때 무늬도 몸통과 함께 따라간다.
   레퍼런스 앱의 이미지를 복제하지 않고 같은 재질감을 우리 파스텔 팔레트로 다시 그린다.
*/

import { mulberry, ellipseGrad } from '../draw.js';

const TAU = Math.PI * 2;

function dot(ctx, x, y, rx, ry, color, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

/* ── 비누 크런치 — 매끈한 흰 비누 바 ─────────────────────────
   둥근 사각 단면, 약한 광. 가운데가 살짝 볼록하고 테두리는 부드럽게 깎인 느낌. */
function soap(ctx, c, R) {
  // 위쪽 면의 넓은 광 — 비누 특유의 반투명한 밝음
  ellipseGrad(ctx, c - R * 0.16, c - R * 0.36, R * 1.00, R * 0.52, [
    [0, 'rgba(255,255,255,0.85)'],
    [0.55, 'rgba(255,255,255,0.34)'],
    [1, 'rgba(255,255,255,0)'],
  ]);
  // 아래쪽 살짝 푸른 그늘 — 비누의 차가운 그림자
  ellipseGrad(ctx, c, c + R * 0.52, R * 1.05, R * 0.44, [
    [0, 'rgba(186,180,214,0.30)'],
    [0.62, 'rgba(196,190,222,0.12)'],
    [1, 'rgba(200,194,226,0)'],
  ]);
  // 테두리를 따라 흐르는 얇은 비누 광 — 깎인 모서리
  ctx.save();
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(c, c - R * 0.02, R * 1.02, R * 0.80, 0, Math.PI * 1.06, Math.PI * 1.74);
  ctx.strokeStyle = 'rgba(255,255,255,0.78)';
  ctx.lineWidth = Math.max(1.6, R * 0.055);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(c, c - R * 0.02, R * 1.00, R * 0.78, 0, Math.PI * 0.10, Math.PI * 0.62);
  ctx.strokeStyle = 'rgba(214,208,236,0.42)';
  ctx.lineWidth = Math.max(1.2, R * 0.030);
  ctx.stroke();
  ctx.restore();
  // 비누 속 기포 — 아주 옅은 알갱이 몇 개
  const rnd = mulberry(4181);
  for (let i = 0; i < 12; i++) {
    const a = rnd() * TAU, d = Math.sqrt(rnd()) * R * 0.78;
    dot(ctx, c + Math.cos(a) * d, c + Math.sin(a) * d * 0.72,
      R * (0.008 + rnd() * 0.012), R * (0.006 + rnd() * 0.010),
      `rgba(255,255,255,${0.30 + rnd() * 0.35})`);
  }
}

/* ── 수박 샤베트 — 진한 빨강 수박 공 ─────────────────────────
   잔 반점 + 미세 줄무늬, 촉촉한 광. 흰 테 없이 어두운 적색으로 가라앉는다. */
function melon(ctx, c, R) {
  // 둥근 공의 입체 — 위는 밝고 아래는 진하다
  ellipseGrad(ctx, c - R * 0.18, c - R * 0.34, R * 0.92, R * 0.84, [
    [0, 'rgba(255,150,164,0.55)'],
    [0.55, 'rgba(246,96,120,0.22)'],
    [1, 'rgba(246,96,120,0)'],
  ]);
  ellipseGrad(ctx, c + R * 0.10, c + R * 0.50, R * 0.98, R * 0.62, [
    [0, 'rgba(150,30,52,0.34)'],
    [0.6, 'rgba(160,36,58,0.14)'],
    [1, 'rgba(170,40,62,0)'],
  ]);
  // 미세 줄무늬 — 수박 껍질의 결을 아주 옅게
  const rnd = mulberry(7311);
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 11; i++) {
    const x0 = c - R * 1.0 + (R * 2.0 * (i + 0.5)) / 11 + (rnd() - 0.5) * R * 0.04;
    ctx.beginPath();
    ctx.moveTo(x0, c - R * 0.94);
    ctx.bezierCurveTo(x0 + R * 0.10, c - R * 0.30, x0 - R * 0.10, c + R * 0.34, x0 + R * 0.04, c + R * 0.94);
    ctx.strokeStyle = `rgba(150,26,48,${0.035 + rnd() * 0.035})`;
    ctx.lineWidth = R * (0.012 + rnd() * 0.016);
    ctx.stroke();
  }
  ctx.restore();
  // 잔 반점 — 아주 작은 밝은 점과 어두운 점이 섞여 있다
  for (let i = 0; i < 120; i++) {
    const a = rnd() * TAU, d = Math.sqrt(rnd()) * R * 0.96;
    const x = c + Math.cos(a) * d, y = c + Math.sin(a) * d * 0.88;
    const sz = R * (0.004 + rnd() * 0.008);
    if (rnd() < 0.55) {
      dot(ctx, x, y, sz, sz * 0.85, `rgba(255,206,214,${0.30 + rnd() * 0.40})`);
    } else {
      dot(ctx, x, y, sz * 1.1, sz, `rgba(126,16,36,${0.16 + rnd() * 0.22})`);
    }
  }
  // 촉촉한 물방울 — 굵은 광 두세 방울
  for (const [ox, oy, rr] of [[-0.30, -0.40, 0.10], [0.26, -0.16, 0.062], [0.04, 0.44, 0.052]]) {
    const x = c + ox * R, y = c + oy * R, r = rr * R;
    ellipseGrad(ctx, x, y, r, r * 0.86, [
      [0, 'rgba(255,255,255,0.86)'],
      [0.5, 'rgba(255,238,242,0.34)'],
      [1, 'rgba(255,238,242,0)'],
    ]);
    dot(ctx, x - r * 0.26, y - r * 0.30, r * 0.30, r * 0.22, 'rgba(255,255,255,0.92)', -0.5);
  }
}

/* ── 버터 스틱 — 노란 막대 + 포장지 띠 + 'BUTTER' 라벨 ───────── */
function butterstick(ctx, c, R) {
  // 막대 위쪽 면의 밝은 결
  ellipseGrad(ctx, c, c - R * 0.34, R * 1.16, R * 0.42, [
    [0, 'rgba(255,255,240,0.72)'],
    [0.6, 'rgba(255,252,222,0.26)'],
    [1, 'rgba(255,252,222,0)'],
  ]);
  // 아래쪽 그늘
  ellipseGrad(ctx, c, c + R * 0.44, R * 1.16, R * 0.38, [
    [0, 'rgba(196,150,70,0.34)'],
    [0.6, 'rgba(206,162,84,0.14)'],
    [1, 'rgba(210,168,90,0)'],
  ]);
  // 포장지 띠 — 가운데를 가로지르는 크림색 띠 (양 끝 접힌 선)
  const bw = R * 0.50;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(c - bw, c - R * 0.98);
  ctx.lineTo(c + bw, c - R * 0.98);
  ctx.lineTo(c + bw * 0.94, c + R * 0.98);
  ctx.lineTo(c - bw * 0.94, c + R * 0.98);
  ctx.closePath();
  const g = ctx.createLinearGradient(c - bw, 0, c + bw, 0);
  g.addColorStop(0, 'rgba(255,250,226,0.92)');
  g.addColorStop(0.16, 'rgba(255,253,240,0.98)');
  g.addColorStop(0.84, 'rgba(255,253,240,0.98)');
  g.addColorStop(1, 'rgba(248,236,198,0.92)');
  ctx.fillStyle = g;
  ctx.fill();
  // 띠 가장자리 접힌 그늘
  ctx.strokeStyle = 'rgba(206,168,96,0.34)';
  ctx.lineWidth = Math.max(1.4, R * 0.018);
  ctx.beginPath();
  ctx.moveTo(c - bw, c - R * 1.0); ctx.lineTo(c - bw, c + R * 1.0);
  ctx.moveTo(c + bw, c - R * 1.0); ctx.lineTo(c + bw, c + R * 1.0);
  ctx.stroke();
  ctx.restore();
  // 'BUTTER' 라벨 — 띠 가운데, 작은 세리프
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fs = Math.max(7, R * 0.155);
  ctx.font = `700 ${fs}px Georgia, "Times New Roman", serif`;
  ctx.fillStyle = 'rgba(122,104,118,0.82)';
  ctx.fillText('BUTTER', c, c - R * 0.40);
  ctx.strokeStyle = 'rgba(122,104,118,0.34)';
  ctx.lineWidth = Math.max(1, R * 0.009);
  ctx.beginPath();
  ctx.moveTo(c - R * 0.30, c - R * 0.26);
  ctx.lineTo(c + R * 0.30, c - R * 0.26);
  ctx.stroke();
  ctx.restore();
  // 버터 결 — 아주 옅은 세로 잔결
  const rnd = mulberry(5171);
  for (let i = 0; i < 16; i++) {
    const x = c + (rnd() - 0.5) * R * 2.2;
    const y = c + (rnd() - 0.5) * R * 1.5;
    if (Math.abs(x - c) < bw * 1.05) continue;
    dot(ctx, x, y, R * (0.006 + rnd() * 0.010), R * (0.018 + rnd() * 0.030),
      `rgba(255,252,222,${0.16 + rnd() * 0.16})`);
  }
}

/* ── 감자빵 — 노란 감자, 분홍 점과 눈 자국 ─────────────────── */
function gamjabang(ctx, c, R) {
  const rnd = mulberry(9241);
  // 위쪽 노란 살
  ellipseGrad(ctx, c - R * 0.10, c - R * 0.40, R * 0.92, R * 0.60, [
    [0, 'rgba(255,252,206,0.62)'],
    [0.6, 'rgba(255,248,186,0.22)'],
    [1, 'rgba(255,248,186,0)'],
  ]);
  // 아래쪽 그늘 — 감자 껍질 톤
  ellipseGrad(ctx, c + R * 0.06, c + R * 0.52, R * 0.96, R * 0.50, [
    [0, 'rgba(196,158,74,0.34)'],
    [0.6, 'rgba(204,168,86,0.14)'],
    [1, 'rgba(208,172,90,0)'],
  ]);
  // 분홍 점 — 레퍼런스 감자의 발그레한 자국
  const blush = [[-0.40, -0.26, 0.13], [0.30, -0.34, 0.10], [0.44, 0.20, 0.085], [-0.16, 0.40, 0.075]];
  for (const [ox, oy, rr] of blush) {
    ellipseGrad(ctx, c + ox * R, c + oy * R, R * rr, R * rr * 0.82, [
      [0, 'rgba(244,158,158,0.52)'],
      [0.55, 'rgba(246,172,168,0.22)'],
      [1, 'rgba(248,180,176,0)'],
    ]);
  }
  // 눈 자국 — 작은 움푹한 자리에 짙은 점
  const eyes = [[-0.12, -0.10], [0.20, 0.24], [-0.34, 0.10]];
  for (const [ox, oy] of eyes) {
    const x = c + ox * R, y = c + oy * R;
    ellipseGrad(ctx, x, y, R * 0.10, R * 0.075, [
      [0, 'rgba(178,140,66,0.42)'],
      [0.7, 'rgba(190,154,82,0.18)'],
      [1, 'rgba(192,158,88,0)'],
    ]);
    dot(ctx, x - R * 0.006, y + R * 0.008, R * 0.030, R * 0.019, 'rgba(146,110,44,0.55)', ox);
  }
  // 고운 가루 — 빵 느낌
  for (let i = 0; i < 30; i++) {
    const a = rnd() * TAU, d = Math.sqrt(rnd()) * R * 0.92;
    dot(ctx, c + Math.cos(a) * d, c + Math.sin(a) * d * 0.84,
      R * (0.005 + rnd() * 0.010), R * (0.005 + rnd() * 0.010),
      `rgba(255,255,236,${0.28 + rnd() * 0.34})`);
  }
}

const SURFACES2 = { soap, melon, butterstick, gamjabang };

export function paintSurface2(ctx, c, R, T) {
  const fn = T && SURFACES2[T.surface];
  if (fn) fn(ctx, c, R, T);
  return !!fn;
}

export function hasSurface2(name) { return !!SURFACES2[name]; }
