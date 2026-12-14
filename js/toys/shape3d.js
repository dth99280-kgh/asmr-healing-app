/* shape3d.js — v1.6.1 공용 입체 렌더 유틸 (절차적 경로)
   실루엣 경로(pathFn)를 받아 ① 안쪽 소프트 음영 ② 스페큘러 하이라이트 ③ 림 라이트
   ④ 접지 그림자 ⑤ 선택적 텍스처(주름·스프링클·알갱이)를 한 번에 입힌다.
   광원은 좌상단 고정. 정적 파트는 각 토이가 오프스크린 레이어에 한 번만 굽고,
   눌림·균열처럼 매 프레임 바뀌는 것만 런타임에 그린다. */

import { rgba, mix, clamp, withAlpha, softShadow } from '../draw.js';

const TAU = Math.PI * 2;

/* 광원 — 좌상단(-0.42, -0.52) */
export const LIGHT = { x: -0.42, y: -0.52, z: 0.74 };

/** 경로를 채운다. build(ctx)는 beginPath까지 스스로 한다 */
export function fillPath(ctx, build, style) {
  ctx.beginPath();
  build(ctx);
  ctx.fillStyle = style;
  ctx.fill();
}

export function strokePath(ctx, build, style, width = 1) {
  ctx.beginPath();
  build(ctx);
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.stroke();
}

function ellipseGrad(ctx, x, y, rx, ry, stops) {
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  for (const [p, c] of stops) g.addColorStop(p, c);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(Math.max(0.0001, rx), Math.max(0.0001, ry));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** 볼륨 — 실루엣 안쪽에 좌상단 밝음 / 우하단 그늘을 깐다 (클립은 호출부) */
export function innerVolume(ctx, cx, cy, R, { hi = '#ffffff', dark = '#7a5a78', hiA = 0.32, darkA = 0.26, skew = 1 } = {}) {
  ellipseGrad(ctx, cx + LIGHT.x * -R * 0.42, cy + LIGHT.y * -R * 0.42, R * 0.92, R * 0.82, [
    [0, rgba(hi, hiA)],
    [0.45, rgba(hi, hiA * 0.32)],
    [1, rgba(hi, 0)],
  ]);
  ellipseGrad(ctx, cx + R * 0.40 * skew, cy + R * 0.46, R * 1.24, R * 1.16, [
    [0, rgba(dark, darkA)],
    [0.42, rgba(dark, darkA * 0.42)],
    [1, rgba(dark, 0)],
  ]);
}

/** 스페큘러 — 광택 하이라이트 한 덩어리(+작은 점) */
export function specular(ctx, x, y, rx, ry, rot = -0.5, a = 0.8, soft = 0.55) {
  ctx.save();
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, `rgba(255,255,255,${a})`);
  g.addColorStop(soft, `rgba(255,255,255,${a * 0.42})`);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(Math.max(0.0001, rx), Math.max(0.0001, ry));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** 림 라이트 — 위쪽 모서리만 밝게 (클립된 경로 위에 stroke) */
export function rimLight(ctx, cx, cy, R, { color = '#ffffff', a = 0.55, width = 2, from = 0.86 } = {}) {
  const g = ctx.createLinearGradient(0, cy - R, 0, cy + R);
  g.addColorStop(0, withAlpha(color, a));
  g.addColorStop(0.42, withAlpha(color, a * 0.34));
  g.addColorStop(0.8, withAlpha(color, 0));
  g.addColorStop(1, withAlpha(color, a * 0.26));
  ctx.strokeStyle = g;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(cx, cy, R * from, 0, TAU);
  ctx.stroke();
}

/** 접지 그림자 — 바닥에 닿는 부드러운 타원 */
export function contactShadow(ctx, x, y, rx, ry, a = 0.18) {
  softShadow(ctx, x, y, rx, ry, a);
}

/**
 * 한 번에 입체를 입힌다.
 * @param {Function} build 실루엣 경로 (beginPath 포함)
 * @param {Object} o cx, cy, R, colors[3], dark, hiA, darkA, spec{x,y,rx,ry,rot,a}, rim{...}, gloss
 */
export function volume(ctx, build, o = {}) {
  const { cx = 0, cy = 0, R = 40 } = o;
  const cols = o.colors || ['#ffffff', '#ffd9e6', '#e8a5bd'];
  const g = ctx.createLinearGradient(cx + LIGHT.x * R, cy + LIGHT.y * R, cx + R * 0.7, cy + R * 0.9);
  g.addColorStop(0, mix(cols[0], '#ffffff', 0.28));
  g.addColorStop(0.42, cols[1]);
  g.addColorStop(1, cols[2]);
  ctx.save();
  ctx.beginPath();
  build(ctx);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.clip();
  innerVolume(ctx, cx, cy, R, {
    dark: o.dark || cols[2],
    hiA: o.hiA ?? 0.30,
    darkA: o.darkA ?? 0.24,
  });
  if (o.spec !== false) {
    const s = o.spec || { x: cx - R * 0.30, y: cy - R * 0.42, rx: R * 0.34, ry: R * 0.17, rot: -0.55, a: 0.72 };
    specular(ctx, s.x, s.y, s.rx, s.ry, s.rot, s.a);
    if (o.spec2 !== false) specular(ctx, s.x + R * 0.52, s.y + R * 0.72, s.rx * 0.32, s.ry * 0.34, s.rot, 0.5);
  }
  if (o.texture) o.texture(ctx, cx, cy, R);
  ctx.restore();
  if (o.rim !== false) {
    strokePath(ctx, build, withAlpha('#ffffff', (o.rim && o.rim.a) || 0.5), (o.rim && o.rim.width) || Math.max(1.2, R * 0.03));
  }
  return ctx;
}

/** 원기둥 — 위면 + 두께가 있는 옆면 (젤리 패드·키캡 베이스) */
export function cylinder(ctx, cx, cy, rx, ry, h, { top, side, dark, spec } = {}) {
  // 옆면
  const sg = ctx.createLinearGradient(cx - rx, 0, cx + rx, 0);
  sg.addColorStop(0, mix(side || '#e0a9bd', '#ffffff', 0.30));
  sg.addColorStop(0.42, side || '#f0c3d2');
  sg.addColorStop(1, dark || '#c98da3');
  ctx.beginPath();
  ctx.ellipse(cx, cy + h * 0.5, rx, ry, 0, 0, TAU);
  ctx.fillStyle = sg;
  ctx.fill();
  ctx.beginPath();
  ctx.rect(cx - rx, cy - ry * 0.02, rx * 2, h * 0.5 + ry * 0.02);
  ctx.fillStyle = sg;
  ctx.fill();
  // 위면
  const tg = ctx.createLinearGradient(cx - rx * 0.4, cy - ry, cx + rx * 0.5, cy + ry);
  tg.addColorStop(0, mix(top || '#fff4f8', '#ffffff', 0.4));
  tg.addColorStop(1, top || '#ffe3ec');
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
  ctx.fillStyle = tg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = Math.max(1, rx * 0.02);
  ctx.stroke();
  if (spec !== false) specular(ctx, cx - rx * 0.34, cy - ry * 0.50, rx * 0.34, ry * 0.34, -0.4, 0.55);
}

/** 캡슐(알약) — 스프링클·알갱이 */
export function sprinkle(ctx, x, y, len, thick, rot, c1, c2) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const r = thick / 2;
  ctx.beginPath();
  ctx.moveTo(-len / 2 + r, -r);
  ctx.lineTo(len / 2 - r, -r);
  ctx.arc(len / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(-len / 2 + r, r);
  ctx.arc(-len / 2 + r, 0, r, Math.PI / 2, -Math.PI / 2);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -r, 0, r);
  g.addColorStop(0, mix(c1, '#ffffff', 0.5));
  g.addColorStop(0.55, c1);
  g.addColorStop(1, c2 || mix(c1, '#000000', 0.14));
  ctx.fillStyle = g;
  ctx.fill();
  // 하이라이트 점
  ctx.globalAlpha = 0.75;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(-len * 0.14, -r * 0.34, len * 0.16, r * 0.26, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** 부드러운 베벨 테두리 — 안쪽으로 밝은 선 + 바깥으로 그늘 */
export function bevel(ctx, build, { w = 2, light = 0.55, dark = 0.18, inset = 1 } = {}) {
  ctx.save();
  ctx.beginPath();
  build(ctx);
  ctx.clip();
  strokePath(ctx, build, withAlpha('#ffffff', light), w * 2);
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = dark;
  strokePath(ctx, build, '#5d4152', w * 6);
  ctx.restore();
}

/** 그레인 텍스처 — 굽기 전용(정적) */
export function speckle(ctx, cx, cy, R, { n = 18, color = '#c98f4e', a = 0.18, size = 0.03, seed = 7 } = {}) {
  let s = seed >>> 0;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const ang = rnd() * TAU;
    const rr = Math.sqrt(rnd()) * R * 0.82;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr, R * size * (0.5 + rnd()), 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

/** 주름 — 한 점으로 모이는 방사형 선 (만두) */
export function pleats(ctx, cx, cy, R, { n = 18, top = 0.18, spread = 0.95, inner = 0.16, outer = 0.92, light = 0.55, dark = 0.4 } = {}) {
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const a = Math.PI * (0.5 - spread / 2) + t * Math.PI * spread;   // 아래(+y) 방향으로 펼침
    const jitter = (i % 2 ? 1.03 : 0.97);
    const x0 = cx + Math.cos(a) * R * inner * jitter;
    const y0 = cy + Math.sin(a) * R * inner * jitter;
    const x1 = cx + Math.cos(a) * R * outer * jitter;
    const y1 = cy + Math.sin(a) * R * outer * jitter;
    // 그늘
    ctx.strokeStyle = withAlpha('#b08a5c', dark);
    ctx.lineWidth = Math.max(1.4, R * 0.035);
    ctx.beginPath();
    ctx.moveTo(x0 + R * 0.012, y0 + R * 0.012);
    ctx.quadraticCurveTo((x0 + x1) / 2 + R * 0.05, (y0 + y1) / 2 + R * 0.02, x1, y1);
    ctx.stroke();
    // 밝은 마루
    ctx.strokeStyle = withAlpha('#ffffff', light);
    ctx.lineWidth = Math.max(1, R * 0.024);
    ctx.beginPath();
    ctx.moveTo(x0 - R * 0.008, y0 - R * 0.01);
    ctx.quadraticCurveTo((x0 + x1) / 2 - R * 0.02, (y0 + y1) / 2 - R * 0.02, x1 - R * 0.01, y1 - R * 0.012);
    ctx.stroke();
  }
}

/** 짠 대나무 결 — 세로 발 + 가로 띠 (찜기) */
export function bambooWeave(ctx, cx, cy, rx, ry, { cols = 26, rows = 4, color = '#a9762f', a = 0.3, band = 0.14 } = {}) {
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
  ctx.clip();
  for (let i = 0; i <= cols; i++) {
    const x = cx - rx + (i / cols) * rx * 2;
    ctx.strokeStyle = withAlpha(color, a * (i % 2 ? 0.7 : 1));
    ctx.lineWidth = Math.max(1, rx * 0.012);
    ctx.beginPath();
    ctx.moveTo(x, cy - ry);
    ctx.lineTo(x, cy + ry);
    ctx.stroke();
    ctx.strokeStyle = withAlpha('#fff6e2', a * 0.55);
    ctx.beginPath();
    ctx.moveTo(x + rx * 0.012, cy - ry);
    ctx.lineTo(x + rx * 0.012, cy + ry);
    ctx.stroke();
  }
  for (let r = 0; r <= rows; r++) {
    const y = cy - ry + (r / rows) * ry * 2;
    ctx.strokeStyle = withAlpha(color, a * 1.1);
    ctx.lineWidth = Math.max(1.2, ry * band * 0.10);
    ctx.beginPath();
    ctx.moveTo(cx - rx, y);
    ctx.lineTo(cx + rx, y);
    ctx.stroke();
  }
  ctx.restore();
}

/** 옅은 김 — 위로 흔들리는 곡선 3줄 */
export function steam(ctx, cx, cy, R, { n = 3, a = 0.28, t = 0, color = '#ffffff' } = {}) {
  ctx.save();
  ctx.strokeStyle = withAlpha(color, a);
  ctx.lineWidth = Math.max(1.6, R * 0.05);
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = cx + (i - (n - 1) / 2) * R * 0.34;
    const ph = t * 1.2 + i * 1.7;
    ctx.beginPath();
    ctx.moveTo(x, cy + R * 0.02);
    ctx.bezierCurveTo(
      x + Math.sin(ph) * R * 0.18, cy - R * 0.26,
      x - Math.sin(ph + 1.1) * R * 0.18, cy - R * 0.52,
      x + Math.sin(ph + 2.0) * R * 0.10, cy - R * 0.78,
    );
    ctx.stroke();
  }
  ctx.restore();
}

/** 물결 가장자리 — 아이싱이 흘러내리는 테두리 */
export function wavyEdge(ctx, cx, cy, R, { n = 11, amp = 0.035, from = 0.0, to = TAU, phase = 0 } = {}) {
  ctx.beginPath();
  const steps = 64;
  for (let i = 0; i <= steps; i++) {
    const a = from + (i / steps) * (to - from);
    const rr = R * (1 + Math.sin(a * n + phase) * amp);
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
}

/** 반투명 재질의 굴절 띠 (얼음·유리) */
export function refract(ctx, build, { w, h, a = 0.6 } = {}) {
  ctx.save();
  ctx.beginPath();
  build(ctx);
  ctx.clip();
  ctx.globalAlpha = a;
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.05)');
  g.addColorStop(0.7, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/** 금속 키링 고리 — 은색 링 + 하이라이트 */
export function keyRing(ctx, cx, cy, r, { lw = 3, tint = '#c9ccd8' } = {}) {
  const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.35, tint);
  g.addColorStop(0.7, '#9aa0b2');
  g.addColorStop(1, '#dfe3ee');
  ctx.save();
  ctx.strokeStyle = g;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = lw * 0.38;
  ctx.beginPath();
  ctx.arc(cx - r * 0.12, cy - r * 0.14, r * 0.86, -2.5, -0.5);
  ctx.stroke();
  ctx.restore();
}

export { TAU, clamp };
