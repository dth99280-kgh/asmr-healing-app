/* keycapSpecials.js — v1.6.1: 키캡 특수 디자인 9종을 "그 자체 형태"로 무대에 낸다
   (참고 캡처 1000022706 — 피아노·만두 클리커·네잎클로버·계란 후라이·고양이 발바닥·
    얼음틀·수박·토마토·대왕키캡)

   v1.6.1 변경 — v1.6.0의 "선 몇 개" 수준을 버리고 shape3d.js 공용 입체 유틸로 다시 그렸다.
   · 만두: 18주름이 꼭지 한 점으로 모이고 꼭지를 꼰 왕만두 + 세로 결이 보이는 짠 대나무 찜기
   · 피아노: 옆면 두께·건반 사이 홈·윗면 광택이 있는 흰 건반, 모서리 베벨 검은 건반,
     여러 로브가 겹친 구름 프레임 + 하단 물결 + 입체 노브 3개
   · 그 외: 원기둥 베이스(발바닥)·반투명 트레이(얼음·토마토)·단면 층(수박)·파스텔 키보드(대왕)

   각 디자인: geom(w,h) → plate + parts(눌리는 부품) · frame() 틀 · part() 부품.
   원화(sprite) 경로가 켜져 있으면 keycap.js가 이 대신 원화를 그린다. */

import { roundRect, rgba, mix, clamp, softShadow } from '../draw.js';
import {
  volume, cylinder, specular, innerVolume, fillPath, strokePath, contactShadow,
  pleats, bambooWeave, bevel, wavyEdge, refract, keyRing, sprinkle, LIGHT, TAU,
} from './shape3d.js';

function glossEllipse(ctx, x, y, rx, ry, rot = -0.5, a = 0.7) {
  specular(ctx, x, y, rx, ry, rot, a);
}

export const KEYCAP_SPECIALS = {
  /* ══ 피아노 — 하늘 구름 프레임 + 흰/검은 건반 ═════════════ */
  piano: {
    geom(w, h) {
      const pad = Math.min(w, h) * 0.05;
      const fw = Math.min(w - pad * 2, h * 1.52);
      const fh = Math.min(h - pad * 2, fw * 0.70);
      const fx = (w - fw) / 2;
      const fy = (h - fh) / 2 + fh * 0.02;
      // 건반 영역 — 프레임 안쪽
      const inner = { x: fx + fw * 0.085, y: fy + fh * 0.455, w: fw * 0.83, h: fh * 0.40 };
      const whites = 7;
      const kw = inner.w / whites;
      const parts = [];
      /* 검은 건반을 먼저 — 히트 판정에서 흰 건반보다 우선한다 */
      const blackAt = [0, 1, 3, 4, 5];
      for (const i of blackAt) {
        const cx = inner.x + (i + 1) * kw;
        parts.push({
          kind: 'black', i,
          x: cx - kw * 0.30, y: inner.y - inner.h * 0.02,
          w: kw * 0.60, h: inner.h * 0.60,
        });
      }
      for (let i = 0; i < whites; i++) {
        parts.push({
          kind: 'white', i,
          x: inner.x + i * kw + kw * 0.045,
          y: inner.y,
          w: kw * 0.91,
          h: inner.h,
        });
      }
      return { plate: { x: fx, y: fy, w: fw, h: fh }, parts, inner, fx, fy, fw, fh };
    },

    frame(ctx, G) {
      const { fx, fy, fw, fh } = G;
      // 프레임 몸통 — 아래로 갈수록 짙어지는 하늘
      const body = ctx.createLinearGradient(fx, fy, fx, fy + fh);
      body.addColorStop(0, '#eaf7ff');
      body.addColorStop(0.45, '#c3e5fb');
      body.addColorStop(1, '#a3d3f2');
      roundRect(ctx, fx, fy, fw, fh, fh * 0.16);
      ctx.fillStyle = body;
      ctx.fill();

      ctx.save();
      roundRect(ctx, fx, fy, fw, fh, fh * 0.16);
      ctx.clip();

      // 상단 구름 — 크기가 다른 로브를 겹쳐 봉긋하게
      const lobes = [
        [0.06, 0.20, 0.13], [0.15, 0.12, 0.16], [0.26, 0.19, 0.14],
        [0.40, 0.15, 0.15], [0.50, 0.21, 0.12], [0.62, 0.10, 0.13],
        [0.74, 0.17, 0.15], [0.86, 0.11, 0.12], [0.95, 0.20, 0.14],
      ];
      for (const [lx, ly, lr] of lobes) {
        const cxp = fx + fw * lx;
        const cyp = fy + fh * ly;
        const rr = fh * lr;
        const cg = ctx.createRadialGradient(cxp - rr * 0.3, cyp - rr * 0.4, rr * 0.1, cxp, cyp, rr * 1.06);
        cg.addColorStop(0, '#ffffff');
        cg.addColorStop(0.62, '#fbfeff');
        cg.addColorStop(1, '#dcefff');
        ctx.beginPath();
        ctx.arc(cxp, cyp, rr, 0, TAU);
        ctx.fillStyle = cg;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = Math.max(1, rr * 0.05);
        ctx.stroke();
      }
      // 구름 아래 밝은 띠 — 구름이 프레임 위에 얹힌 느낌
      const under = ctx.createLinearGradient(0, fy + fh * 0.22, 0, fy + fh * 0.34);
      under.addColorStop(0, 'rgba(255,255,255,0.85)');
      under.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = under;
      ctx.fillRect(fx, fy + fh * 0.22, fw, fh * 0.14);

      // 하단 물결 — 프레임 아래쪽 가장자리
      ctx.beginPath();
      ctx.moveTo(fx - 2, fy + fh);
      for (let i = 0; i <= 12; i++) {
        const x = fx + (i / 12) * fw;
        const y = fy + fh * (0.90 + Math.sin(i * 1.35) * 0.035);
        ctx.quadraticCurveTo(x + fw / 24, y + fh * 0.06, x + fw / 12, y);
      }
      ctx.lineTo(fx + fw + 2, fy + fh + 4);
      ctx.lineTo(fx - 2, fy + fh + 4);
      ctx.closePath();
      const wg = ctx.createLinearGradient(0, fy + fh * 0.86, 0, fy + fh);
      wg.addColorStop(0, '#ffffff');
      wg.addColorStop(1, '#eef9ff');
      ctx.fillStyle = wg;
      ctx.fill();

      // 노브 3개 — 옆면이 있는 손잡이
      for (let i = 0; i < 3; i++) {
        const kx = fx + fw * (0.34 + i * 0.155);
        const ky = fy + fh * 0.245;
        const kr = fh * 0.052;
        contactShadow(ctx, kx, ky + kr * 0.95, kr * 1.1, kr * 0.42, 0.20);
        const kg = ctx.createLinearGradient(kx, ky - kr, kx, ky + kr);
        kg.addColorStop(0, '#ffffff');
        kg.addColorStop(0.55, '#f0f8ff');
        kg.addColorStop(1, '#b6d4ea');
        ctx.beginPath();
        ctx.ellipse(kx, ky + kr * 0.12, kr, kr * 0.92, 0, 0, TAU);
        ctx.fillStyle = kg;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.95)';
        ctx.lineWidth = Math.max(1, kr * 0.12);
        ctx.stroke();
        glossEllipse(ctx, kx - kr * 0.3, ky - kr * 0.28, kr * 0.42, kr * 0.26, -0.35, 0.9);
      }
      ctx.restore();

      // 프레임 테두리
      strokePath(ctx, (c) => roundRect(c, fx, fy, fw, fh, fh * 0.16), 'rgba(255,255,255,0.95)', Math.max(2.4, fw * 0.008));

      // 건반 받침 홈 — 건반이 놓이는 안쪽 그늘
      roundRect(ctx, G.inner.x - fw * 0.018, G.inner.y - fh * 0.045,
        G.inner.w + fw * 0.036, G.inner.h + fh * 0.10, fh * 0.05);
      ctx.fillStyle = 'rgba(196,222,240,0.85)';
      ctx.fill();
      const ig = ctx.createLinearGradient(0, G.inner.y - fh * 0.05, 0, G.inner.y + fh * 0.06);
      ig.addColorStop(0, 'rgba(120,164,196,0.42)');
      ig.addColorStop(1, 'rgba(120,164,196,0)');
      ctx.fillStyle = ig;
      ctx.fillRect(G.inner.x - fw * 0.018, G.inner.y - fh * 0.045, G.inner.w + fw * 0.036, fh * 0.10);
    },

    part(ctx, p, dz, T) {
      const y = p.y + dz;
      if (p.kind === 'white') {
        const depth = Math.max(2.5, p.h * 0.12);
        // 옆면(앞쪽 두께) — 눌리면 줄어든다
        const wallY = y + p.h - depth * (1 - clamp(dz / Math.max(1, p.h * 0.3), 0, 0.7));
        roundRect(ctx, p.x, y + p.h * 0.80, p.w, p.h * 0.20, Math.max(2, p.w * 0.14));
        const sg = ctx.createLinearGradient(0, wallY, 0, wallY + depth);
        sg.addColorStop(0, '#dfe9f2');
        sg.addColorStop(1, '#b9cbdb');
        ctx.fillStyle = sg;
        ctx.fill();
        // 상판
        roundRect(ctx, p.x, y, p.w, p.h * 0.90, Math.max(2.4, p.w * 0.16));
        const g = ctx.createLinearGradient(0, y, 0, y + p.h * 0.9);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.55, '#fdfeff');
        g.addColorStop(1, '#edf4fb');
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.95)';
        ctx.lineWidth = Math.max(1, p.w * 0.03);
        ctx.stroke();
        // 건반 사이 홈 — 왼쪽 어두운 선 + 오른쪽 밝은 선
        ctx.fillStyle = 'rgba(120,150,175,0.30)';
        ctx.fillRect(p.x - p.w * 0.05, y + p.h * 0.06, Math.max(1, p.w * 0.045), p.h * 0.84);
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.fillRect(p.x, y + p.h * 0.06, Math.max(1, p.w * 0.03), p.h * 0.84);
        // 윗면 광택
        glossEllipse(ctx, p.x + p.w * 0.46, y + p.h * 0.20, p.w * 0.34, p.h * 0.10, -0.15, 0.55);
        // 눌림 그늘
        if (dz > 0.4) {
          ctx.fillStyle = `rgba(96,124,150,${clamp(dz / (p.h * 0.22), 0, 0.24)})`;
          roundRect(ctx, p.x, y, p.w, p.h * 0.9, Math.max(2.4, p.w * 0.16));
          ctx.fill();
        }
        return;
      }
      // 검은 건반 — 모서리 베벨 + 광택 + 아래 그늘
      const bw = p.w, bh = p.h;
      contactShadow(ctx, p.x + bw / 2, y + bh * 1.02, bw * 0.62, bh * 0.14, 0.26);
      roundRect(ctx, p.x, y + bh * 0.06, bw, bh, Math.max(2, bw * 0.18));
      const sg = ctx.createLinearGradient(0, y + bh * 0.06, 0, y + bh);
      sg.addColorStop(0, '#4a4351');
      sg.addColorStop(1, '#221d28');
      ctx.fillStyle = sg;
      ctx.fill();
      roundRect(ctx, p.x, y, bw, bh * 0.94, Math.max(2, bw * 0.2));
      const g = ctx.createLinearGradient(p.x, y, p.x, y + bh * 0.94);
      g.addColorStop(0, '#5d5668');
      g.addColorStop(0.55, '#332c3c');
      g.addColorStop(1, '#1c1723');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = Math.max(1, bw * 0.05);
      ctx.stroke();
      // 왼쪽 모서리 베벨 하이라이트
      ctx.strokeStyle = 'rgba(255,255,255,0.42)';
      ctx.lineWidth = Math.max(1, bw * 0.06);
      ctx.beginPath();
      ctx.moveTo(p.x + bw * 0.10, y + bh * 0.16);
      ctx.lineTo(p.x + bw * 0.10, y + bh * 0.80);
      ctx.stroke();
      glossEllipse(ctx, p.x + bw * 0.44, y + bh * 0.18, bw * 0.26, bh * 0.12, -0.12, 0.42);
    },
  },

  /* ══ 만두 클리커 — 짠 대나무 찜기 + 18주름 왕만두 ═════════ */
  mandu: {
    geom(w, h) {
      const s = Math.min(w, h) * 0.86;
      const cx = w / 2, cy = h / 2;
      const plate = { x: cx - s / 2, y: cy - s / 2, w: s, h: s };
      // 만두는 찜기 위쪽에 살짝 얹힌다
      const bun = { x: cx - s * 0.265, y: cy - s * 0.22, w: s * 0.53, h: s * 0.54 };
      return { plate, parts: [{ kind: 'bun', ...bun }], cx, cy, s };
    },

    frame(ctx, G, T, toy) {
      const { cx, cy, s } = G;
      const t = (toy && toy.t) || 0;
      const rx = s * 0.455, ry = s * 0.165;
      const rimY = cy + s * 0.24;
      const wallH = s * 0.20;

      // 접지 그림자
      contactShadow(ctx, cx, rimY + wallH + ry * 0.9, s * 0.42, s * 0.085, 0.20);

      // ① 통 옆면 — 아래로 볼록한 원기둥 몸통
      const wallPath = (c) => {
        c.beginPath();
        c.moveTo(cx - rx, rimY);
        c.lineTo(cx - rx, rimY + wallH);
        c.ellipse(cx, rimY + wallH, rx, ry, 0, Math.PI, 0, true);
        c.lineTo(cx + rx, rimY);
        c.closePath();
      };
      const wg = ctx.createLinearGradient(cx - rx, 0, cx + rx, 0);
      wg.addColorStop(0, '#a9762f');
      wg.addColorStop(0.18, '#e0b678');
      wg.addColorStop(0.44, '#f6e0b4');
      wg.addColorStop(0.74, '#d6a869');
      wg.addColorStop(1, '#9c6a2c');
      ctx.beginPath();
      ctx.moveTo(cx - rx, rimY);
      ctx.lineTo(cx - rx, rimY + wallH);
      ctx.ellipse(cx, rimY + wallH, rx, ry, 0, Math.PI, 0, true);
      ctx.lineTo(cx + rx, rimY);
      ctx.closePath();
      ctx.fillStyle = wg;
      ctx.fill();

      // ② 세로 발(짠 대나무) — 통 옆면에만
      ctx.save();
      wallPath(ctx);
      ctx.clip();
      const slats = 34;
      for (let i = 0; i <= slats; i++) {
        const a = Math.PI + (i / slats) * Math.PI;     // 왼쪽 → 오른쪽
        const x = cx + Math.cos(a) * rx;
        const depth = Math.sin(a);                      // 1 = 정면
        ctx.strokeStyle = i % 2 ? `rgba(146,100,46,${0.18 + depth * 0.22})` : `rgba(255,244,216,${0.10 + depth * 0.22})`;
        ctx.lineWidth = Math.max(1.1, rx * 0.014);
        ctx.beginPath();
        ctx.moveTo(x, rimY);
        ctx.lineTo(x, rimY + wallH + ry * Math.sin(a) * 0.9);
        ctx.stroke();
      }
      // 가로로 엮은 띠 2줄
      for (const [f, a2] of [[0.42, 0.20], [0.78, 0.16]]) {
        ctx.strokeStyle = `rgba(140,96,42,${a2})`;
        ctx.lineWidth = Math.max(1.4, s * 0.009);
        ctx.beginPath();
        ctx.ellipse(cx, rimY + wallH * f, rx * 0.995, ry, 0, 0, Math.PI);
        ctx.stroke();
      }
      // 아래쪽 그늘
      const sh = ctx.createLinearGradient(0, rimY + wallH * 0.4, 0, rimY + wallH + ry);
      sh.addColorStop(0, 'rgba(120,78,30,0)');
      sh.addColorStop(1, 'rgba(120,78,30,0.34)');
      ctx.fillStyle = sh;
      ctx.fillRect(cx - rx, rimY + wallH * 0.4, rx * 2, wallH);
      ctx.restore();

      // ③ 아가리 — 안쪽이 움푹한 고리
      const rimRing = (c) => { c.beginPath(); c.ellipse(cx, rimY, rx, ry, 0, 0, TAU); };
      rimRing(ctx);
      ctx.fillStyle = '#f2dcb0';
      ctx.fill();
      ctx.save();
      rimRing(ctx);
      ctx.clip();
      // 안쪽 그늘 (아가리 안쪽 벽)
      const inner = ctx.createLinearGradient(0, rimY - ry, 0, rimY + ry);
      inner.addColorStop(0, 'rgba(255,248,232,0.95)');
      inner.addColorStop(0.42, 'rgba(214,175,118,0.55)');
      inner.addColorStop(1, 'rgba(120,78,30,0.62)');
      ctx.fillStyle = inner;
      ctx.fillRect(cx - rx, rimY - ry, rx * 2, ry * 2);
      bambooWeave(ctx, cx, rimY + ry * 0.18, rx * 0.96, ry * 0.88, { cols: 24, rows: 3, color: '#8f6127', a: 0.26 });
      ctx.restore();
      rimRing(ctx);
      ctx.strokeStyle = 'rgba(255,246,224,0.95)';
      ctx.lineWidth = Math.max(2, s * 0.013);
      ctx.stroke();
      rimRing(ctx);
      ctx.strokeStyle = 'rgba(160,112,50,0.5)';
      ctx.lineWidth = Math.max(1, s * 0.006);
      ctx.stroke();

      /* ④ 김 — v1.6.2: 정적 레이어에 굽지 않고(0.125초마다 갱신되는 '정지선'이었다),
         매 프레임 피어오르는 줄기로 keycap.js 가 그린다(_drawSteam). */
    },

    part(ctx, p, dz) {
      const y = p.y + dz;
      const { x, w, h } = p;
      const cx = x + w / 2;
      const cy = y + h * 0.56;
      const rx = w * 0.50;
      const ry = h * 0.46;

      // 만두 아래 접지 그늘 (찜기 위)
      contactShadow(ctx, cx, cy + ry * 0.96, rx * 0.86, ry * 0.20, 0.22);

      // 몸통 — 둥근 윗면이 부푼 왕만두
      const body = (c) => {
        c.beginPath();
        c.moveTo(cx - rx, cy + ry * 0.62);
        c.bezierCurveTo(cx - rx * 1.02, cy - ry * 0.42, cx - rx * 0.62, cy - ry * 1.02, cx, cy - ry * 0.98);
        c.bezierCurveTo(cx + rx * 0.62, cy - ry * 1.02, cx + rx * 1.02, cy - ry * 0.42, cx + rx, cy + ry * 0.62);
        c.bezierCurveTo(cx + rx * 0.6, cy + ry * 0.96, cx - rx * 0.6, cy + ry * 0.96, cx - rx, cy + ry * 0.62);
        c.closePath();
      };
      volume(ctx, body, {
        cx, cy: cy - ry * 0.1, R: rx,
        colors: ['#ffffff', '#fff7e8', '#e4cba4'],
        dark: '#b8955f', hiA: 0.44, darkA: 0.30,
        spec: { x: cx - rx * 0.36, y: cy - ry * 0.62, rx: rx * 0.30, ry: ry * 0.16, rot: -0.6, a: 0.85 },
        rim: { a: 0.55, width: Math.max(1.6, rx * 0.035) },
      });

      // 주름 — 꼭지에서 아래로 방사형으로 18갈래
      ctx.save();
      ctx.beginPath();
      body(ctx);
      ctx.clip();
      pleats(ctx, cx, cy - ry * 0.86, rx, {
        n: 18, inner: 0.10, outer: 1.15, spread: 1.16, light: 0.50, dark: 0.34,
      });
      // 주름 골의 그늘 — 위쪽이 진하고 아래로 옅어진다
      const fold = ctx.createLinearGradient(0, cy - ry, 0, cy + ry * 0.7);
      fold.addColorStop(0, 'rgba(196,166,122,0.28)');
      fold.addColorStop(0.55, 'rgba(196,166,122,0.10)');
      fold.addColorStop(1, 'rgba(196,166,122,0)');
      ctx.fillStyle = fold;
      ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);
      ctx.restore();

      // 꼭지 — 꼬아 올린 작은 덩이
      const kx = cx, ky = cy - ry * 0.94;
      contactShadow(ctx, kx, ky + rx * 0.10, rx * 0.16, rx * 0.05, 0.18);
      const kc = ctx.createRadialGradient(kx - rx * 0.04, ky - rx * 0.05, rx * 0.01, kx, ky, rx * 0.12);
      kc.addColorStop(0, '#fffdf6');
      kc.addColorStop(1, '#e8d6b8');
      ctx.beginPath();
      ctx.ellipse(kx, ky, rx * 0.105, rx * 0.085, -0.2, 0, TAU);
      ctx.fillStyle = kc;
      ctx.fill();
      ctx.strokeStyle = 'rgba(196,166,122,0.6)';
      ctx.lineWidth = Math.max(1, rx * 0.014);
      ctx.stroke();
      // 꼬임 홈
      ctx.strokeStyle = 'rgba(190,158,112,0.55)';
      ctx.beginPath();
      ctx.arc(kx, ky, rx * 0.055, -2.4, 1.2);
      ctx.stroke();
    },
  },

  /* ══ 네잎클로버 — 은색 키링 고리 + 볼록한 잎 4장 ═════════ */
  clover: {
    geom(w, h) {
      const s = Math.min(w, h) * 0.54;
      const cx = w / 2, cy = h * 0.615;
      return {
        plate: { x: cx - s * 0.78, y: cy - s * 1.05, w: s * 1.56, h: s * 1.8 },
        cx, cy, s,
        parts: [{ kind: 'clover', x: cx - s * 0.5, y: cy - s * 0.5, w: s, h: s }],
      };
    },
    frame(ctx, G) {
      const { cx, cy, s } = G;
      keyRing(ctx, cx, cy - s * 0.88, s * 0.15, { lw: Math.max(2.4, s * 0.032) });
      ctx.strokeStyle = 'rgba(196,201,214,0.9)';
      ctx.lineWidth = Math.max(2, s * 0.024);
      ctx.beginPath();
      ctx.moveTo(cx, cy - s * 0.74);
      ctx.lineTo(cx, cy - s * 0.58);
      ctx.stroke();
      // 고리 밑동 그림자
      contactShadow(ctx, cx, cy - s * 0.56, s * 0.13, s * 0.05, 0.18);
    },
    part(ctx, p, dz) {
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h / 2 + dz;
      const r = p.w * 0.30;
      // 줄기
      ctx.strokeStyle = '#4f9c3a';
      ctx.lineWidth = r * 0.17;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, cy + r * 1.55);
      ctx.quadraticCurveTo(cx + r * 0.24, cy + r * 0.95, cx, cy + r * 0.45);
      ctx.stroke();
      ctx.lineCap = 'butt';
      // 잎 4장 — 각 잎에 볼륨·광택
      const leaf = (ang) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        const build = (c) => {
          c.beginPath();
          c.moveTo(0, 0);
          c.bezierCurveTo(-r * 1.02, -r * 0.46, -r * 0.92, -r * 1.52, 0, -r * 1.24);
          c.bezierCurveTo(r * 0.92, -r * 1.52, r * 1.02, -r * 0.46, 0, 0);
          c.closePath();
        };
        volume(ctx, build, {
          cx: 0, cy: -r * 0.72, R: r,
          colors: ['#c9f6a2', '#6cc44a', '#3d8f2f'],
          dark: '#2f7a26', hiA: 0.40, darkA: 0.26,
          spec: { x: -r * 0.34, y: -r * 1.02, rx: r * 0.24, ry: r * 0.13, rot: -0.7, a: 0.85 },
          rim: { a: 0.5, width: Math.max(1.2, r * 0.045) },
        });
        // 잎맥 — 가운데 홈
        ctx.strokeStyle = 'rgba(52,120,40,0.42)';
        ctx.lineWidth = Math.max(1, r * 0.035);
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.16);
        ctx.lineTo(0, -r * 1.06);
        ctx.stroke();
        ctx.restore();
      };
      leaf(-0.02);
      leaf(Math.PI / 2);
      leaf(Math.PI);
      leaf(-Math.PI / 2);
      // 중심 — 잎이 모이는 볼록한 점
      const cg = ctx.createRadialGradient(cx - r * 0.05, cy - r * 0.06, r * 0.02, cx, cy, r * 0.22);
      cg.addColorStop(0, '#8ede63');
      cg.addColorStop(1, '#3d8f2f');
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.17, 0, TAU);
      ctx.fillStyle = cg;
      ctx.fill();
    },
  },

  /* ══ 계란 후라이 — 은색 고리 + 흰자 두께 + 볼록 노른자 ═══ */
  eggfry: {
    geom(w, h) {
      const s = Math.min(w, h) * 0.58;
      const cx = w / 2, cy = h * 0.615;
      return {
        plate: { x: cx - s * 0.82, y: cy - s * 1.06, w: s * 1.64, h: s * 1.82 },
        cx, cy, s,
        parts: [{ kind: 'egg', x: cx - s * 0.5, y: cy - s * 0.5, w: s, h: s }],
      };
    },
    frame(ctx, G) {
      const { cx, cy, s } = G;
      keyRing(ctx, cx, cy - s * 0.88, s * 0.15, { lw: Math.max(2.4, s * 0.032) });
      ctx.strokeStyle = 'rgba(196,201,214,0.9)';
      ctx.lineWidth = Math.max(2, s * 0.024);
      ctx.beginPath();
      ctx.moveTo(cx, cy - s * 0.74);
      ctx.lineTo(cx, cy - s * 0.54);
      ctx.stroke();
    },
    part(ctx, p, dz) {
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h / 2 + dz;
      const r = p.w * 0.50;
      // 흰자 — 물결 가장자리 + 두께
      const white = (c) => {
        c.beginPath();
        const n = 18;
        for (let i = 0; i <= n; i++) {
          const a = (i / n) * TAU;
          const rr = r * (0.87 + Math.sin(i * 2.1) * 0.10 + Math.cos(i * 0.8) * 0.045);
          const x = cx + Math.cos(a) * rr;
          const y = cy + Math.sin(a) * rr * 0.99;
          if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
        }
        c.closePath();
      };
      contactShadow(ctx, cx, cy + r * 0.92, r * 0.82, r * 0.14, 0.18);
      // 아래쪽 두께
      ctx.save();
      ctx.translate(0, r * 0.06);
      ctx.beginPath();
      white(ctx);
      ctx.fillStyle = '#f0e2c8';
      ctx.fill();
      ctx.restore();
      volume(ctx, white, {
        cx, cy, R: r,
        colors: ['#ffffff', '#fffdf5', '#f2e6d0'],
        dark: '#cdb894', hiA: 0.55, darkA: 0.20,
        spec: { x: cx - r * 0.42, y: cy - r * 0.46, rx: r * 0.24, ry: r * 0.12, rot: -0.6, a: 0.8 },
        rim: { a: 0.6, width: Math.max(1.4, r * 0.03) },
      });
      // 노른자 — 아래 그림자 + 볼록한 돔
      const yr = r * 0.35;
      contactShadow(ctx, cx, cy + yr * 0.72, yr * 1.02, yr * 0.34, 0.22);
      const yolk = (c) => { c.beginPath(); c.ellipse(cx, cy, yr, yr * 0.97, 0, 0, TAU); };
      volume(ctx, yolk, {
        cx, cy, R: yr,
        colors: ['#fff4b8', '#ffc63a', '#e88c10'],
        dark: '#c86f06', hiA: 0.62, darkA: 0.30,
        spec: { x: cx - yr * 0.30, y: cy - yr * 0.38, rx: yr * 0.34, ry: yr * 0.20, rot: -0.5, a: 0.95 },
        rim: { a: 0.5, width: Math.max(1, yr * 0.06) },
      });
      // 노른자 가장자리 들뜬 그늘
      ctx.strokeStyle = 'rgba(224,150,40,0.35)';
      ctx.lineWidth = Math.max(1.2, yr * 0.06);
      ctx.beginPath();
      ctx.ellipse(cx, cy + yr * 0.10, yr * 0.96, yr * 0.90, 0, 0.2, Math.PI - 0.2);
      ctx.stroke();
    },
  },

  /* ══ 고양이 발바닥 — 분홍 원기둥 베이스 + 젤리 패드 5개 ═══ */
  paw: {
    geom(w, h) {
      const s = Math.min(w, h) * 0.80;
      const cx = w / 2, cy = h / 2;
      return {
        plate: { x: cx - s * 0.60, y: cy - s * 0.62, w: s * 1.20, h: s * 1.24 },
        cx, cy, s,
        parts: [{ kind: 'paw', x: cx - s * 0.5, y: cy - s * 0.5, w: s, h: s }],
      };
    },
    frame(ctx, G) {
      const { cx, cy, s } = G;
      // 원형 베이스 — 측면 두께가 있는 원기둥
      contactShadow(ctx, cx, cy + s * 0.54, s * 0.50, s * 0.10, 0.20);
      cylinder(ctx, cx, cy + s * 0.30, s * 0.50, s * 0.21, s * 0.30, {
        top: '#ffe6ee', side: '#ffc9d9', dark: '#e59cb2',
      });
      // 베이스 테두리
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = Math.max(2, s * 0.016);
      ctx.beginPath();
      ctx.ellipse(cx, cy + s * 0.30, s * 0.50, s * 0.21, 0, 0, TAU);
      ctx.stroke();
      // 옆면 결 — 젤리 실린더의 옆면 반사
      const side = ctx.createLinearGradient(cx - s * 0.5, cy + s * 0.3, cx + s * 0.5, cy + s * 0.3);
      side.addColorStop(0, 'rgba(255,255,255,0.45)');
      side.addColorStop(0.35, 'rgba(255,255,255,0)');
      side.addColorStop(0.8, 'rgba(200,120,145,0.18)');
      side.addColorStop(1, 'rgba(180,100,128,0.28)');
      ctx.save();
      ctx.beginPath();
      ctx.rect(cx - s * 0.5, cy + s * 0.30, s, s * 0.30);
      ctx.clip();
      ctx.fillStyle = side;
      ctx.fillRect(cx - s * 0.5, cy + s * 0.26, s, s * 0.36);
      ctx.restore();
    },
    part(ctx, p, dz) {
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h * 0.78 + dz;
      const r = p.w * 0.50;
      const pad = (x, y, rx, ry, lift = 0) => {
        contactShadow(ctx, x, y + ry * 1.02, rx * 0.96, ry * 0.30, 0.16);
        const build = (c) => { c.beginPath(); c.ellipse(x, y - lift, rx, ry, 0, 0, TAU); };
        volume(ctx, build, {
          cx: x, cy: y - lift, R: Math.max(rx, ry),
          colors: ['#fff6f8', '#ffc9d4', '#ea93a8'],
          dark: '#cf7688', hiA: 0.55, darkA: 0.24,
          spec: { x: x - rx * 0.34, y: y - ry * 0.44 - lift, rx: rx * 0.30, ry: ry * 0.18, rot: -0.45, a: 0.9 },
          rim: { a: 0.55, width: Math.max(1.2, r * 0.028) },
        });
      };
      // 큰 패드 + 발가락 4개
      pad(cx, cy + r * 0.16, r * 0.40, r * 0.32);
      pad(cx - r * 0.44, cy - r * 0.20, r * 0.18, r * 0.20, r * 0.01);
      pad(cx - r * 0.15, cy - r * 0.44, r * 0.18, r * 0.20, r * 0.015);
      pad(cx + r * 0.15, cy - r * 0.44, r * 0.18, r * 0.20, r * 0.015);
      pad(cx + r * 0.44, cy - r * 0.20, r * 0.18, r * 0.20, r * 0.01);
    },
  },

  /* ══ 얼음 — 라벤더 실리콘 트레이 6칸 + 서리 낀 얼음 ══════ */
  ice: {
    geom(w, h) {
      const pad = Math.min(w, h) * 0.07;
      const tw = Math.min(w - pad * 2, h * 1.36);
      const th = tw * 0.66;
      const tx = (w - tw) / 2;
      const ty = (h - th) / 2;
      const cols = 3, rows = 2;
      const gap = tw * 0.045;
      const cw = (tw * 0.88 - gap * (cols - 1)) / cols;
      const ch = (th * 0.76 - gap * (rows - 1)) / rows;
      const ox = tx + tw * 0.06;
      const oy = ty + th * 0.16;
      const parts = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          parts.push({
            kind: 'cube', i: r * cols + c,
            x: ox + c * (cw + gap), y: oy + r * (ch + gap), w: cw, h: ch,
          });
        }
      }
      return { plate: { x: tx, y: ty, w: tw, h: th }, parts, tx, ty, tw, th };
    },
    frame(ctx, G) {
      const { tx, ty, tw, th } = G;
      contactShadow(ctx, tx + tw / 2, ty + th * 1.02, tw * 0.48, th * 0.10, 0.18);
      // 트레이 옆면 (두께)
      roundRect(ctx, tx, ty + th * 0.10, tw, th * 0.94, th * 0.17);
      ctx.fillStyle = '#c9b6e8';
      ctx.fill();
      // 트레이 윗면 — 라벤더
      roundRect(ctx, tx, ty, tw, th * 0.94, th * 0.17);
      const g = ctx.createLinearGradient(tx, ty, tx + tw * 0.5, ty + th);
      g.addColorStop(0, '#efe6ff');
      g.addColorStop(0.5, '#ded0f7');
      g.addColorStop(1, '#c3aee6');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = Math.max(2, th * 0.02);
      ctx.stroke();
      // 칸 홈 — 둥근 사각 움푹한 자리
      for (const p of G.parts) {
        roundRect(ctx, p.x - tw * 0.012, p.y - tw * 0.012, p.w + tw * 0.024, p.h + tw * 0.024, (p.h + tw * 0.024) * 0.26);
        const hg = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
        hg.addColorStop(0, 'rgba(120,98,170,0.42)');
        hg.addColorStop(0.35, 'rgba(140,118,190,0.16)');
        hg.addColorStop(1, 'rgba(255,255,255,0.55)');
        ctx.fillStyle = hg;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = Math.max(1, tw * 0.006);
        ctx.stroke();
      }
      // 트레이 윗면 광택
      glossEllipse(ctx, tx + tw * 0.30, ty + th * 0.10, tw * 0.30, th * 0.06, -0.06, 0.45);
    },
    part(ctx, p, dz) {
      const y = p.y + dz;
      const rr = p.h * 0.26;
      const build = (c) => roundRect(c, p.x, y, p.w, p.h, rr);
      // 얼음 알맹이 — 반투명 + 굴절
      const g = ctx.createLinearGradient(p.x, y, p.x + p.w * 0.6, y + p.h);
      g.addColorStop(0, 'rgba(255,255,255,0.94)');
      g.addColorStop(0.45, 'rgba(232,248,255,0.90)');
      g.addColorStop(1, 'rgba(196,230,248,0.94)');
      build(ctx);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.save();
      build(ctx);
      ctx.clip();
      // 사선 굴절 띠
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(p.x + p.w * 0.04, y + p.h * 0.92);
      ctx.lineTo(p.x + p.w * 0.40, y + p.h * 0.04);
      ctx.lineTo(p.x + p.w * 0.58, y + p.h * 0.04);
      ctx.lineTo(p.x + p.w * 0.22, y + p.h * 0.92);
      ctx.closePath();
      ctx.fill();
      // 아래쪽 푸른 반사
      const bg = ctx.createLinearGradient(0, y + p.h * 0.5, 0, y + p.h);
      bg.addColorStop(0, 'rgba(150,206,236,0)');
      bg.addColorStop(1, 'rgba(120,186,224,0.55)');
      ctx.fillStyle = bg;
      ctx.fillRect(p.x, y + p.h * 0.5, p.w, p.h * 0.5);
      // 서리 점
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 5; i++) {
        const fx = p.x + p.w * (0.18 + ((i * 37) % 70) / 100);
        const fy = y + p.h * (0.16 + ((i * 53) % 60) / 100);
        ctx.beginPath();
        ctx.arc(fx, fy, p.h * 0.022, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
      // 테두리 + 광택
      build(ctx);
      ctx.strokeStyle = 'rgba(255,255,255,0.98)';
      ctx.lineWidth = Math.max(1.4, p.h * 0.035);
      ctx.stroke();
      glossEllipse(ctx, p.x + p.w * 0.32, y + p.h * 0.18, p.w * 0.22, p.h * 0.10, -0.5, 0.8);
    },
  },

  /* ══ 수박 — 단면 층(껍질→흰테→과육) + 씨 + 광택 ══════════ */
  melon: {
    geom(w, h) {
      const R = Math.min(w * 0.42, h * 0.56);
      const cx = w / 2, cy = h - Math.max(10, h * 0.10);
      return {
        plate: { x: cx - R, y: cy - R, w: R * 2, h: R },
        cx, cy, R,
        parts: [{ kind: 'melon', x: cx - R, y: cy - R, w: R * 2, h: R }],
      };
    },
    frame(ctx, G) {
      const { cx, cy, R } = G;
      contactShadow(ctx, cx, cy + R * 0.06, R * 0.80, R * 0.10, 0.16);
    },
    part(ctx, p, dz) {
      const cx = p.x + p.w / 2;
      const R = p.w * 0.5;
      const cy = p.y + p.h + dz;
      const half = (r, c) => {
        ctx.beginPath();
        ctx.arc(cx, cy, r, Math.PI, TAU);
        ctx.closePath();
        ctx.fillStyle = c;
        ctx.fill();
      };
      // 두께 (아래 그림자)
      ctx.save();
      ctx.translate(0, R * 0.03);
      half(R, '#3f7a2e');
      ctx.restore();
      // 껍질 → 흰테 → 과육
      half(R, '#4f9a3a');
      // 껍질 줄무늬
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R, Math.PI, TAU);
      ctx.closePath();
      ctx.clip();
      for (let i = 0; i < 7; i++) {
        const a = Math.PI + 0.16 + (i / 6) * (Math.PI - 0.32);
        ctx.strokeStyle = 'rgba(28,74,22,0.5)';
        ctx.lineWidth = Math.max(2, R * 0.045);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * R * 0.90, cy + Math.sin(a) * R * 0.90);
        ctx.lineTo(cx + Math.cos(a) * R * 1.02, cy + Math.sin(a) * R * 1.02);
        ctx.stroke();
      }
      // 껍질 그라데이션
      const rg = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R);
      rg.addColorStop(0, 'rgba(120,190,90,0)');
      rg.addColorStop(1, 'rgba(40,96,30,0.45)');
      ctx.fillStyle = rg;
      ctx.fillRect(cx - R, cy - R, R * 2, R);
      ctx.restore();
      half(R * 0.925, '#eefbe0');
      // 과육
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.845, Math.PI, TAU);
      ctx.closePath();
      ctx.clip();
      const fg = ctx.createRadialGradient(cx, cy, R * 0.12, cx, cy, R * 0.86);
      fg.addColorStop(0, '#ff97a8');
      fg.addColorStop(0.62, '#f2546c');
      fg.addColorStop(1, '#d92b47');
      ctx.fillStyle = fg;
      ctx.fillRect(cx - R, cy - R, R * 2, R);
      // 과육 결 — 방사형 섬유
      ctx.strokeStyle = 'rgba(255,220,225,0.22)';
      ctx.lineWidth = Math.max(1, R * 0.012);
      for (let i = 0; i < 18; i++) {
        const a = Math.PI + (i / 17) * Math.PI;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * R * 0.2, cy + Math.sin(a) * R * 0.2);
        ctx.lineTo(cx + Math.cos(a) * R * 0.82, cy + Math.sin(a) * R * 0.82);
        ctx.stroke();
      }
      // 씨 — 난형, 하이라이트
      for (let i = 0; i < 9; i++) {
        const a = Math.PI + 0.26 + (i / 8) * (Math.PI - 0.52);
        const rr = R * (0.40 + (i % 2) * 0.16);
        const x = cx + Math.cos(a) * rr;
        const y = cy + Math.sin(a) * rr;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a + Math.PI / 2);
        ctx.beginPath();
        ctx.ellipse(0, 0, R * 0.030, R * 0.050, 0, 0, TAU);
        ctx.fillStyle = '#2b1a14';
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.ellipse(-R * 0.008, -R * 0.016, R * 0.010, R * 0.016, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      // 흰테 경계 그림자
      ctx.strokeStyle = 'rgba(214,60,80,0.25)';
      ctx.lineWidth = Math.max(1.4, R * 0.02);
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.845, Math.PI, TAU);
      ctx.stroke();
      // 단면 광택
      glossEllipse(ctx, cx - R * 0.34, cy - R * 0.34, R * 0.24, R * 0.11, -0.35, 0.5);
      glossEllipse(ctx, cx + R * 0.30, cy - R * 0.16, R * 0.12, R * 0.06, 0.3, 0.32);
    },
  },

  /* ══ 토마토 — 투명 하우징 4칸 + 꼭지 토마토 ═════════════ */
  tomato: {
    geom(w, h) {
      const pad = Math.min(w, h) * 0.075;
      const rw = Math.min(w - pad * 2, h * 1.66);
      const rh = rw * 0.46;
      const rx = (w - rw) / 2;
      const ry = (h - rh) / 2;
      const n = 4;
      const cell = rw / n;
      const parts = [];
      for (let i = 0; i < n; i++) {
        parts.push({
          kind: 'tomato', i,
          x: rx + i * cell + cell * 0.10, y: ry + rh * 0.18,
          w: cell * 0.80, h: rh * 0.70,
        });
      }
      return { plate: { x: rx, y: ry, w: rw, h: rh }, parts, rx, ry, rw, rh };
    },
    frame(ctx, G) {
      const { rx, ry, rw, rh } = G;
      contactShadow(ctx, rx + rw / 2, ry + rh * 1.06, rw * 0.44, rh * 0.12, 0.15);
      // 하우징 바깥 테 (플라스틱 두께)
      roundRect(ctx, rx, ry + rh * 0.05, rw, rh * 0.92, rh * 0.30);
      ctx.fillStyle = 'rgba(206,232,220,0.92)';
      ctx.fill();
      // 안쪽 유리
      roundRect(ctx, rx + rw * 0.008, ry, rw * 0.984, rh * 0.90, rh * 0.29);
      const g = ctx.createLinearGradient(rx, ry, rx + rw * 0.3, ry + rh);
      g.addColorStop(0, 'rgba(250,255,252,0.94)');
      g.addColorStop(0.45, 'rgba(238,250,246,0.80)');
      g.addColorStop(1, 'rgba(214,240,230,0.92)');
      ctx.fillStyle = g;
      ctx.fill();
      // 칸 분할
      ctx.strokeStyle = 'rgba(150,200,180,0.45)';
      ctx.lineWidth = Math.max(1.4, rh * 0.03);
      for (let i = 1; i < 4; i++) {
        const x = rx + (rw / 4) * i;
        ctx.beginPath();
        ctx.moveTo(x, ry + rh * 0.12);
        ctx.lineTo(x, ry + rh * 0.80);
        ctx.stroke();
      }
      // 바닥 받침
      roundRect(ctx, rx + rw * 0.02, ry + rh * 0.82, rw * 0.96, rh * 0.12, rh * 0.06);
      ctx.fillStyle = 'rgba(186,220,206,0.75)';
      ctx.fill();
      // 유리 반사 — 대각선 두 줄
      ctx.save();
      roundRect(ctx, rx, ry, rw, rh * 0.90, rh * 0.29);
      ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (const [fx, fw2] of [[0.06, 0.10], [0.19, 0.045]]) {
        ctx.beginPath();
        ctx.moveTo(rx + rw * fx, ry + rh * 0.94);
        ctx.lineTo(rx + rw * (fx + 0.30), ry - rh * 0.02);
        ctx.lineTo(rx + rw * (fx + 0.30 + fw2), ry - rh * 0.02);
        ctx.lineTo(rx + rw * (fx + fw2), ry + rh * 0.94);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      // 테두리
      roundRect(ctx, rx + rw * 0.008, ry, rw * 0.984, rh * 0.90, rh * 0.29);
      ctx.strokeStyle = 'rgba(255,255,255,0.98)';
      ctx.lineWidth = Math.max(1.6, rh * 0.028);
      ctx.stroke();
    },
    part(ctx, p, dz) {
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h * 0.60 + dz;
      const r = Math.min(p.w, p.h) * 0.46;
      contactShadow(ctx, cx, cy + r * 0.84, r * 0.78, r * 0.20, 0.16);
      // 토마토 몸통 — 살짝 눌린 구
      const build = (c) => { c.beginPath(); c.ellipse(cx, cy, r, r * 0.96, 0, 0, TAU); };
      volume(ctx, build, {
        cx, cy, R: r,
        colors: ['#ffb4a2', '#e8432c', '#a81a12'],
        dark: '#8e1610', hiA: 0.55, darkA: 0.30,
        spec: { x: cx - r * 0.34, y: cy - r * 0.36, rx: r * 0.28, ry: r * 0.16, rot: -0.5, a: 0.9 },
        rim: { a: 0.35, width: Math.max(1, r * 0.05) },
      });
      // 꼭지 — 초록 잎 5장
      const tx = cx, ty = cy - r * 0.86;
      ctx.save();
      ctx.fillStyle = '#4f9c3a';
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i - 2) * 0.62;
        ctx.save();
        ctx.translate(tx, ty);
        ctx.rotate(a + Math.PI / 2);
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.20, r * 0.10, r * 0.26, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#3f8a2e';
      ctx.beginPath();
      ctx.arc(tx, ty, r * 0.11, 0, TAU);
      ctx.fill();
      // 줄기
      ctx.strokeStyle = '#5c7a35';
      ctx.lineWidth = Math.max(1.6, r * 0.11);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx, ty - r * 0.04);
      ctx.lineTo(tx + r * 0.06, ty - r * 0.30);
      ctx.stroke();
      ctx.lineCap = 'butt';
      ctx.restore();
    },
  },

  /* ══ 대왕키캡 — 파스텔 미니 키보드 + 리본 + 얼굴 ═════════ */
  kingcap: {
    geom(w, h) {
      const pad = Math.min(w, h) * 0.085;
      const bw = Math.min(w - pad * 2, h * 1.58);
      const bh = bw * 0.58;
      const bx = (w - bw) / 2;
      const by = (h - bh) / 2 + bh * 0.02;
      const cols = 3, rows = 2;
      const gap = bw * 0.040;
      const cw = (bw * 0.84 - gap * (cols - 1)) / cols;
      const ch = (bh * 0.60 - gap * (rows - 1)) / rows;
      const ox = bx + bw * 0.085;
      const oy = by + bh * 0.20;
      const parts = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          parts.push({
            kind: 'cap', i: r * cols + c,
            x: ox + c * (cw + gap), y: oy + r * (ch + gap), w: cw, h: ch,
          });
        }
      }
      return { plate: { x: bx, y: by, w: bw, h: bh }, parts, bx, by, bw, bh };
    },
    frame(ctx, G) {
      const { bx, by, bw, bh } = G;
      contactShadow(ctx, bx + bw / 2, by + bh * 1.04, bw * 0.44, bh * 0.10, 0.16);
      // 하우징 아래 두께
      roundRect(ctx, bx, by + bh * 0.07, bw, bh * 0.93, bh * 0.17);
      ctx.fillStyle = '#e4b3c7';
      ctx.fill();
      // 하우징 윗면
      roundRect(ctx, bx, by, bw, bh * 0.95, bh * 0.17);
      const g = ctx.createLinearGradient(bx, by, bx + bw * 0.4, by + bh);
      g.addColorStop(0, '#fff3f8');
      g.addColorStop(0.5, '#fce3ee');
      g.addColorStop(1, '#f0d3e6');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = Math.max(2, bw * 0.006);
      ctx.stroke();
      // 키가 놓이는 홈
      roundRect(ctx, bx + bw * 0.07, by + bh * 0.155, bw * 0.86, bh * 0.66, bh * 0.10);
      ctx.fillStyle = 'rgba(226,178,200,0.55)';
      ctx.fill();
      // 오른쪽 위 리본
      const rx2 = bx + bw * 0.855, ry2 = by + bh * 0.15;
      const rr2 = bw * 0.030;
      ctx.save();
      ctx.fillStyle = '#ff9dc0';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(rx2 + s * rr2 * 1.05, ry2 - rr2 * 0.25, rr2 * 0.95, rr2 * 0.62, s * 0.5, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.lineWidth = Math.max(1, rr2 * 0.18);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(rx2, ry2 + rr2 * 0.05, rr2 * 0.36, 0, TAU);
      ctx.fillStyle = '#ff86b1';
      ctx.fill();
      // 리본 꼬리
      ctx.strokeStyle = '#ff9dc0';
      ctx.lineWidth = Math.max(1.6, rr2 * 0.30);
      ctx.beginPath();
      ctx.moveTo(rx2 - rr2 * 0.2, ry2 + rr2 * 0.3);
      ctx.quadraticCurveTo(rx2 - rr2 * 0.9, ry2 + rr2 * 1.2, rx2 - rr2 * 0.2, ry2 + rr2 * 1.6);
      ctx.stroke();
      ctx.restore();
      // 앞면 작은 캐릭터 얼굴
      const fx2 = bx + bw * 0.16, fy2 = by + bh * 0.855;
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.ellipse(fx2, fy2, bw * 0.026, bh * 0.055, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#c96a8f';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(fx2 + s * bw * 0.009, fy2 - bh * 0.010, bw * 0.004, 0, TAU);
        ctx.fill();
      }
      ctx.strokeStyle = '#c96a8f';
      ctx.lineWidth = Math.max(1, bw * 0.003);
      ctx.beginPath();
      ctx.arc(fx2, fy2 + bh * 0.008, bw * 0.008, 0.3, Math.PI - 0.3);
      ctx.stroke();
      // 하우징 광택
      glossEllipse(ctx, bx + bw * 0.30, by + bh * 0.055, bw * 0.24, bh * 0.05, -0.04, 0.5);
    },
    part(ctx, p, dz) {
      const y = p.y + dz;
      const cols = ['#ffd6e6', '#dcd6ff', '#c9efe3', '#ffe7bd', '#cfe3ff', '#ffd9cf'];
      const ink = ['#d4638a', '#7d6bd0', '#3f9c86', '#c08a3a', '#5a7fc0', '#c0714f'];
      const c = cols[p.i % cols.length];
      const ik = ink[p.i % ink.length];
      const capH = p.h * 0.86;
      // 측면
      roundRect(ctx, p.x, y + p.h * 0.14, p.w, capH, Math.max(2, p.h * 0.22));
      ctx.fillStyle = mix(c, ik, 0.42);
      ctx.fill();
      // 상판
      roundRect(ctx, p.x, y, p.w, capH, Math.max(2, p.h * 0.22));
      const g = ctx.createLinearGradient(p.x, y, p.x + p.w * 0.3, y + capH);
      g.addColorStop(0, mix(c, '#ffffff', 0.55));
      g.addColorStop(0.5, c);
      g.addColorStop(1, mix(c, ik, 0.16));
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.92)';
      ctx.lineWidth = Math.max(1.2, p.h * 0.045);
      ctx.stroke();
      // 오목한 윗면 (디시) — 키캡의 움푹한 느낌
      roundRect(ctx, p.x + p.w * 0.10, y + capH * 0.10, p.w * 0.80, capH * 0.72, capH * 0.18);
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fill();
      // 레전드
      ctx.fillStyle = ik;
      ctx.globalAlpha = 0.85;
      ctx.font = `900 ${Math.round(p.h * 0.34)}px system-ui, -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.i % 2 ? '★' : '♥', p.x + p.w / 2, y + capH * 0.50);
      ctx.globalAlpha = 1;
      // 광택
      glossEllipse(ctx, p.x + p.w * 0.34, y + capH * 0.18, p.w * 0.24, capH * 0.10, -0.35, 0.6);
    },
  },

  /* ══════════════════════════════════════════════════════════════
     v1.8.4 — 레퍼런스 키캡 시트 13종과 1:1 대조 뒤 새로 그린 10종
     · 다구 트레이 4종(푸딩 4구 · 구운 빵 6구 · 붕어빵 · 두쫀쿠 4구) — 부품형(하나씩 눌린다)
     · 단색이던 6종(우유 · 바다 · 별밤 · 다람쥐 · 반달 클래식 · 딸기) — 한 덩어리 미니 오브제
     원화가 있으면 keycap.js 는 원화를 그리고, ?art=proc 에서만 이 그림이 쓰인다.
     좌표는 모두 원화와 같은 정사각 상자(G.box, 0~1) 기준이라 원화·절차적 경로가 같은 자리에 놓인다.
     ══════════════════════════════════════════════════════════════ */
  pudding: {
    geom(w, h) { return trayGeom(w, h, 'pudding'); },
    frame(ctx, G) { drawTray(ctx, G.box, { fill0: '#fffaf5', fill1: '#f5e4d6', rim: '#efd7c4' }); },
    part(ctx, p, dz) { drawPudding(ctx, p, dz, p.i); },
  },
  bread: {
    geom(w, h) { return trayGeom(w, h, 'bread'); },
    frame(ctx, G) {
      drawTray(ctx, G.box, { fill0: '#fff8ee', fill1: '#f3e2cb', rim: '#e3c9a8', paper: true });
    },
    part(ctx, p, dz) { drawBun(ctx, p, dz, p.i); },
  },
  tteokku: {
    geom(w, h) { return trayGeom(w, h, 'tteokku'); },
    frame(ctx, G) {
      drawTray(ctx, G.box, { fill0: '#fffaf3', fill1: '#efe0cd', rim: '#e6d2ba', cells: 2 });
    },
    part(ctx, p, dz) { drawTteokku(ctx, p, dz); },
  },
  fishbread: {
    geom(w, h) {
      const B = artBox(w, h);
      return { plate: B, box: B, parts: unitsToParts('fishbread', B) };
    },
    frame(ctx, G) { drawFishPan(ctx, G.box); },
    part(ctx, p, dz) {
      const cx = p.x + p.w / 2, cy = p.y + p.h / 2 + dz;
      drawFishBread(ctx, cx, cy, p.w * 0.52, p.h * 0.46, p.i === 0 ? 0.10 : -0.26);
    },
  },
  milk: {
    geom(w, h) { return wholeGeom(w, h); },
    frame(ctx, G) { softShadow(ctx, G.box.x + G.box.w * 0.5, G.box.y + G.box.h * 0.80, G.box.w * 0.34, G.box.h * 0.045, 0.16); },
    part(ctx, p, dz) { drawMilk(ctx, p, dz); },
  },
  ocean: {
    geom(w, h) { return wholeGeom(w, h); },
    frame(ctx, G) { softShadow(ctx, G.box.x + G.box.w * 0.5, G.box.y + G.box.h * 0.775, G.box.w * 0.32, G.box.h * 0.045, 0.16); },
    part(ctx, p, dz) { drawOcean(ctx, p, dz); },
  },
  night: {
    geom(w, h) { return wholeGeom(w, h); },
    frame(ctx, G) { softShadow(ctx, G.box.x + G.box.w * 0.5, G.box.y + G.box.h * 0.80, G.box.w * 0.30, G.box.h * 0.042, 0.16); },
    part(ctx, p, dz) { drawStarJar(ctx, p, dz); },
  },
  squirrel: {
    geom(w, h) { return wholeGeom(w, h); },
    frame(ctx, G) { softShadow(ctx, G.box.x + G.box.w * 0.52, G.box.y + G.box.h * 0.78, G.box.w * 0.30, G.box.h * 0.044, 0.17); },
    part(ctx, p, dz) { drawSquirrel(ctx, p, dz); },
  },
  halfmoon: {
    geom(w, h) { return wholeGeom(w, h); },
    frame(ctx, G) { softShadow(ctx, G.box.x + G.box.w * 0.5, G.box.y + G.box.h * 0.79, G.box.w * 0.28, G.box.h * 0.042, 0.16); },
    part(ctx, p, dz) { drawHalfMoon(ctx, p, dz); },
  },
  strawberry: {
    geom(w, h) { return wholeGeom(w, h); },
    frame(ctx, G) { softShadow(ctx, G.box.x + G.box.w * 0.5, G.box.y + G.box.h * 0.745, G.box.w * 0.34, G.box.h * 0.045, 0.17); },
    part(ctx, p, dz) { drawStrawberry(ctx, p, dz); },
  },
};

/* v1.8.4 — 원화와 같은 자리에 부품을 놓기 위한 정사각 상자·단위 좌표.
   keycap.js 의 원화 배치(가로 94%·세로 90%, 가운데)와 같은 식을 쓴다. */
export function artBox(w, h) {
  const s = Math.min(w * 0.94, h * 0.90);
  return { x: w / 2 - s / 2, y: h * 0.5 - s / 2, w: s, h: s, s };
}

/* 트레이형 4종의 부품 자리 — 원화(512)에서 아이템마다 잰 정규 좌표 */
export const KEYCAP_PART_UNITS = {
  pudding: [
    { kind: 'pud', i: 0, nx: 0.185, ny: 0.180, nw: 0.268, nh: 0.200 },
    { kind: 'pud', i: 1, nx: 0.484, ny: 0.180, nw: 0.272, nh: 0.196 },
    { kind: 'pud', i: 2, nx: 0.180, ny: 0.392, nw: 0.268, nh: 0.232 },
    { kind: 'pud', i: 3, nx: 0.474, ny: 0.402, nw: 0.284, nh: 0.230 },
  ],
  bread: [
    { kind: 'bun', i: 0, nx: 0.432, ny: 0.298, nw: 0.180, nh: 0.140 },
    { kind: 'bun', i: 1, nx: 0.326, ny: 0.378, nw: 0.152, nh: 0.128 },
    { kind: 'bun', i: 2, nx: 0.592, ny: 0.402, nw: 0.168, nh: 0.134 },
    { kind: 'bun', i: 3, nx: 0.172, ny: 0.418, nw: 0.178, nh: 0.144 },
    { kind: 'bun', i: 4, nx: 0.362, ny: 0.452, nw: 0.160, nh: 0.152 },
    { kind: 'bun', i: 5, nx: 0.272, ny: 0.520, nw: 0.192, nh: 0.140 },
  ],
  tteokku: [
    { kind: 'tteok', i: 0, nx: 0.240, ny: 0.190, nw: 0.268, nh: 0.248 },
    { kind: 'tteok', i: 1, nx: 0.548, ny: 0.268, nw: 0.268, nh: 0.248 },
    { kind: 'tteok', i: 2, nx: 0.168, ny: 0.376, nw: 0.268, nh: 0.248 },
    { kind: 'tteok', i: 3, nx: 0.440, ny: 0.462, nw: 0.268, nh: 0.248 },
  ],
  fishbread: [
    { kind: 'fish', i: 0, nx: 0.374, ny: 0.126, nw: 0.462, nh: 0.252 },
    { kind: 'fish', i: 1, nx: 0.140, ny: 0.418, nw: 0.420, nh: 0.246 },
  ],
};

function unitsToParts(id, B) {
  return (KEYCAP_PART_UNITS[id] || []).map((u) => ({
    kind: u.kind, i: u.i,
    x: B.x + u.nx * B.w, y: B.y + u.ny * B.h,
    w: u.nw * B.w, h: u.nh * B.h,
  }));
}

function trayGeom(w, h, id) {
  const B = artBox(w, h);
  return { plate: B, box: B, parts: unitsToParts(id, B) };
}

function wholeGeom(w, h) {
  const B = artBox(w, h);
  return { plate: B, box: B, parts: [{ kind: 'whole', x: B.x, y: B.y, w: B.w, h: B.h }] };
}

/* ── 공용 그림 ─────────────────────────────────────────── */
function drawTray(ctx, B, { fill0 = '#fffaf4', fill1 = '#f2e2d3', rim = '#e8d2be', cells = 0, paper = false } = {}) {
  const x = B.x + B.w * 0.055, y = B.y + B.h * 0.185;
  const w = B.w * 0.89, h = B.h * 0.60, r = Math.min(w, h) * 0.20;
  softShadow(ctx, x + w / 2, y + h * 0.99, w * 0.46, h * 0.09, 0.16);
  // 트레이 측면(두께)
  roundRect(ctx, x, y + h * 0.10, w, h * 0.92, r);
  const side = ctx.createLinearGradient(0, y + h * 0.55, 0, y + h);
  side.addColorStop(0, fill1);
  side.addColorStop(1, mix(fill1, '#8c6a50', 0.28));
  ctx.fillStyle = side;
  ctx.fill();
  // 트레이 윗면
  roundRect(ctx, x, y, w, h * 0.90, r);
  const top = ctx.createLinearGradient(x, y, x + w * 0.35, y + h);
  top.addColorStop(0, '#ffffff');
  top.addColorStop(0.45, fill0);
  top.addColorStop(1, fill1);
  ctx.fillStyle = top;
  ctx.fill();
  ctx.strokeStyle = rgba(rim, 0.85);
  ctx.lineWidth = Math.max(1.4, w * 0.006);
  ctx.stroke();
  // 안쪽 오목한 홈
  roundRect(ctx, x + w * 0.055, y + h * 0.075, w * 0.89, h * 0.75, r * 0.72);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fill();
  ctx.strokeStyle = rgba(rim, 0.55);
  ctx.lineWidth = Math.max(1, w * 0.004);
  ctx.stroke();
  if (paper) {
    // 빵 트레이의 베이킹 페이퍼 — 가장자리가 살짝 말린다
    ctx.save();
    ctx.beginPath();
    roundRect(ctx, x + w * 0.02, y + h * 0.02, w * 0.96, h * 0.86, r * 0.7);
    ctx.clip();
    ctx.fillStyle = 'rgba(255,252,244,0.72)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(214,190,158,0.45)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(x + w * (0.1 + i * 0.19), y + h * 0.05);
      ctx.lineTo(x + w * (0.06 + i * 0.19), y + h * 0.82);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (cells) {
    // 칸막이 — 두쫀쿠 트레이의 십자 홈
    ctx.strokeStyle = rgba(rim, 0.75);
    ctx.lineWidth = Math.max(2, w * 0.016);
    const cx = x + w / 2, cy = y + h * 0.46;
    ctx.beginPath();
    ctx.moveTo(cx, y + h * 0.09);
    ctx.lineTo(cx, y + h * 0.83);
    ctx.moveTo(x + w * 0.07, cy);
    ctx.lineTo(x + w * 0.93, cy);
    ctx.stroke();
  }
}

function drawPudding(ctx, p, dz, i) {
  const COL = ['#f8d79a', '#f7c9d6', '#cfdca8', '#d8c3e6'];
  const TOP = ['#e0a257', '#ee9db3', '#9db970', '#ab8fc4'];
  const c = COL[i % 4], t = TOP[i % 4];
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h * 0.62 + dz;
  const r = Math.min(p.w, p.h) * 0.40;
  // 작은 그릇
  ctx.beginPath();
  ctx.moveTo(cx - r * 1.16, cy - r * 0.36);
  ctx.quadraticCurveTo(cx, cy + r * 1.02, cx + r * 1.16, cy - r * 0.36);
  ctx.closePath();
  const bowl = ctx.createLinearGradient(cx - r, cy - r * 0.4, cx + r, cy + r);
  bowl.addColorStop(0, mix(c, '#ffffff', 0.55));
  bowl.addColorStop(0.55, c);
  bowl.addColorStop(1, mix(c, '#7a5a50', 0.22));
  ctx.fillStyle = bowl;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = Math.max(1, r * 0.07);
  ctx.stroke();
  // 푸딩 몸통
  ctx.beginPath();
  ctx.ellipse(cx, cy - r * 0.52, r * 0.80, r * 0.50, 0, 0, TAU);
  const body = ctx.createLinearGradient(cx - r * 0.6, cy - r, cx + r * 0.6, cy - r * 0.1);
  body.addColorStop(0, mix(c, '#ffffff', 0.62));
  body.addColorStop(0.55, c);
  body.addColorStop(1, t);
  ctx.fillStyle = body;
  ctx.fill();
  // 캐러멜·토핑 윗면
  ctx.beginPath();
  ctx.ellipse(cx, cy - r * 0.92, r * 0.66, r * 0.22, 0, 0, TAU);
  ctx.fillStyle = t;
  ctx.fill();
  specular(ctx, cx - r * 0.28, cy - r * 0.30, r * 0.24, r * 0.12, -0.5, 0.6);
  // 크림 한 점
  ctx.fillStyle = '#fffaf6';
  ctx.beginPath();
  ctx.ellipse(cx, cy - r * 1.02, r * 0.17, r * 0.12, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx, cy - r * 1.12, r * 0.09, r * 0.08, 0, 0, TAU);
  ctx.fill();
}

function drawBun(ctx, p, dz, i) {
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h * 0.60 + dz;
  const r = Math.min(p.w, p.h) * 0.46;
  const rot = (i % 3 - 1) * 0.16;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  // 빵 몸통
  ctx.beginPath();
  ctx.ellipse(0, 0, r, r * 0.92, 0, 0, TAU);
  const g = ctx.createRadialGradient(-r * 0.30, -r * 0.40, r * 0.10, 0, 0, r * 1.12);
  g.addColorStop(0, '#f0c88e');
  g.addColorStop(0.42, '#e2ab68');
  g.addColorStop(1, '#c9884a');
  ctx.fillStyle = g;
  ctx.fill();
  // 구운 윗면 — 광택 있는 진한 갈색
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.26, r * 0.80, r * 0.52, 0, 0, TAU);
  const top = ctx.createRadialGradient(-r * 0.22, -r * 0.48, r * 0.08, 0, -r * 0.20, r * 0.9);
  top.addColorStop(0, '#e8b478');
  top.addColorStop(0.42, '#cf8f4c');
  top.addColorStop(1, '#b47436');
  ctx.fillStyle = top;
  ctx.fill();
  specular(ctx, -r * 0.24, -r * 0.52, r * 0.26, r * 0.11, -0.6, 0.7);
  // 밀가루 — 아주 옅은 흰 점
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU + i;
    ctx.fillStyle = 'rgba(255,252,244,0.5)';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.55, -r * 0.24 + Math.sin(a) * r * 0.30, r * 0.05, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = Math.max(1, r * 0.05);
  ctx.stroke();
  ctx.restore();
}

function drawTteokku(ctx, p, dz) {
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h * 0.58 + dz;
  const r = Math.min(p.w, p.h) * 0.44;
  // 초코 찹쌀볼
  ctx.beginPath();
  ctx.ellipse(cx, cy, r, r * 1.02, 0, 0, TAU);
  const g = ctx.createRadialGradient(cx - r * 0.32, cy - r * 0.42, r * 0.08, cx, cy, r * 1.1);
  g.addColorStop(0, '#7d4a33');
  g.addColorStop(0.45, '#5d3323');
  g.addColorStop(1, '#3f2015');
  ctx.fillStyle = g;
  ctx.fill();
  // 말차 가루 — 윗면에 초록으로 흩뿌려진 결
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy - r * 0.18, r * 0.92, r * 0.72, 0, 0, TAU);
  ctx.clip();
  const mg = ctx.createLinearGradient(cx - r * 0.5, cy - r * 0.9, cx + r * 0.6, cy + r * 0.2);
  mg.addColorStop(0, 'rgba(150,178,92,0.92)');
  mg.addColorStop(0.55, 'rgba(126,158,74,0.55)');
  mg.addColorStop(1, 'rgba(126,158,74,0)');
  ctx.fillStyle = mg;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 1.6);
  for (let k = 0; k < 26; k++) {
    const a = (k / 26) * TAU * 3.3;
    ctx.fillStyle = 'rgba(176,198,116,0.8)';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * r * 0.8 * Math.sin(k), cy - r * 0.3 + Math.sin(a) * r * 0.5, r * 0.035, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  specular(ctx, cx - r * 0.34, cy - r * 0.42, r * 0.30, r * 0.14, -0.5, 0.55);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = Math.max(1, r * 0.04);
  ctx.beginPath();
  ctx.ellipse(cx, cy, r, r * 1.02, 0, 0, TAU);
  ctx.stroke();
}

function drawFishPan(ctx, B) {
  const cx = B.x + B.w * 0.50;
  const cy = B.y + B.h * 0.50;
  const r = B.w * 0.44;
  softShadow(ctx, cx, cy + r * 0.94, r * 0.86, r * 0.10, 0.18);
  // 손잡이 두 개
  ctx.strokeStyle = '#31272a';
  ctx.lineWidth = Math.max(3, r * 0.055);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + s * r * 0.86, cy + r * 0.10, r * 0.16, -0.9 + (s > 0 ? 0 : Math.PI), 1.0 + (s > 0 ? 0 : Math.PI));
    ctx.stroke();
  }
  // 팬 몸통
  ctx.beginPath();
  ctx.ellipse(cx, cy, r, r * 0.94, 0, 0, TAU);
  const g = ctx.createRadialGradient(cx - r * 0.34, cy - r * 0.40, r * 0.10, cx, cy, r * 1.06);
  g.addColorStop(0, '#5b5153');
  g.addColorStop(0.55, '#3c3335');
  g.addColorStop(1, '#241d1f');
  ctx.fillStyle = g;
  ctx.fill();
  // 팬 안쪽 테
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.02, r * 0.86, r * 0.80, 0, 0, TAU);
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = Math.max(1.6, r * 0.03);
  ctx.stroke();
  // 붕어 모양 홈 두 개 — 팬에 찍힌 자리
  for (const [ox, oy, sc, rot] of [[-r * 0.36, r * 0.06, 0.40, -0.16], [r * 0.30, -r * 0.14, 0.34, 0.10]]) {
    ctx.save();
    ctx.translate(cx + ox, cy + oy);
    ctx.rotate(rot);
    ctx.scale(sc, sc);
    ctx.beginPath();
    fishPath(ctx, r * 0.92);
    ctx.fillStyle = 'rgba(22,17,19,0.55)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.lineWidth = Math.max(1.4, r * 0.02);
    ctx.stroke();
    ctx.restore();
  }
  specular(ctx, cx - r * 0.44, cy - r * 0.52, r * 0.32, r * 0.13, -0.5, 0.30);
}

function fishPath(ctx, R) {
  ctx.moveTo(-R * 0.95, 0);
  ctx.bezierCurveTo(-R * 0.60, -R * 0.46, -R * 0.10, -R * 0.50, R * 0.34, -R * 0.34);
  ctx.lineTo(R * 0.52, -R * 0.62);
  ctx.lineTo(R * 0.56, R * 0.60);
  ctx.lineTo(R * 0.34, R * 0.34);
  ctx.bezierCurveTo(-R * 0.10, R * 0.50, -R * 0.60, R * 0.46, -R * 0.95, 0);
  ctx.closePath();
}

function drawFishBread(ctx, cx, cy, w, h, rot) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.beginPath();
  fishPath(ctx, w);
  const g = ctx.createLinearGradient(-w * 0.5, -h * 0.5, w * 0.5, h * 0.6);
  g.addColorStop(0, '#f2c98c');
  g.addColorStop(0.42, '#e0a765');
  g.addColorStop(1, '#bf7d3c');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = Math.max(1.2, w * 0.035);
  ctx.stroke();
  // 비늘 결
  ctx.save();
  ctx.beginPath();
  fishPath(ctx, w);
  ctx.clip();
  ctx.strokeStyle = 'rgba(150,96,44,0.35)';
  ctx.lineWidth = Math.max(1, w * 0.022);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 5; col++) {
      const px = -w * 0.45 + col * w * 0.22 + (row % 2) * w * 0.10;
      const py = -h * 0.24 + row * h * 0.22;
      ctx.beginPath();
      ctx.arc(px, py, w * 0.11, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
  }
  ctx.restore();
  // 눈
  ctx.fillStyle = '#7a4a22';
  ctx.beginPath();
  ctx.arc(-w * 0.62, -h * 0.10, w * 0.055, 0, TAU);
  ctx.fill();
  specular(ctx, -w * 0.30, -h * 0.30, w * 0.24, h * 0.08, -0.4, 0.6);
  ctx.restore();
}

function drawMilk(ctx, p, dz) {
  const s = Math.min(p.w, p.h) * 0.30;
  const cx = p.x + p.w * 0.42;
  const base = p.y + p.h * 0.78 + dz;
  // 유리병
  const bw = s * 0.92, bh = s * 1.55;
  const bx = cx - bw / 2, by = base - bh;
  roundRect(ctx, bx, by + bh * 0.16, bw, bh * 0.84, bw * 0.30);
  const glass = ctx.createLinearGradient(bx, 0, bx + bw, 0);
  glass.addColorStop(0, 'rgba(255,255,255,0.92)');
  glass.addColorStop(0.45, 'rgba(250,252,255,0.82)');
  glass.addColorStop(1, 'rgba(222,232,242,0.92)');
  ctx.fillStyle = glass;
  ctx.fill();
  // 우유
  roundRect(ctx, bx + bw * 0.08, by + bh * 0.34, bw * 0.84, bh * 0.64, bw * 0.24);
  const milk = ctx.createLinearGradient(bx, by + bh * 0.3, bx + bw, base);
  milk.addColorStop(0, '#ffffff');
  milk.addColorStop(1, '#f3eee4');
  ctx.fillStyle = milk;
  ctx.fill();
  // 병 목과 파란 띠
  roundRect(ctx, cx - bw * 0.24, by - bh * 0.02, bw * 0.48, bh * 0.22, bw * 0.10);
  ctx.fillStyle = 'rgba(244,250,255,0.95)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(160,192,220,0.85)';
  ctx.lineWidth = Math.max(1, s * 0.05);
  roundRect(ctx, cx - bw * 0.30, by + bh * 0.12, bw * 0.60, bh * 0.07, bw * 0.03);
  ctx.stroke();
  // 빨대
  ctx.save();
  ctx.translate(cx + bw * 0.06, by - bh * 0.02);
  ctx.rotate(0.22);
  roundRect(ctx, -bw * 0.05, -bh * 0.36, bw * 0.10, bh * 0.42, bw * 0.05);
  ctx.fillStyle = '#c6dcf2';
  ctx.fill();
  ctx.restore();
  // 옆의 우유 잔
  const gw = s * 0.82, gh = s * 0.80;
  const gx = cx + s * 0.72;
  const gby = base - gh * 0.10;
  roundRect(ctx, gx, gby - gh, gw, gh, gw * 0.16);
  ctx.fillStyle = 'rgba(247,252,255,0.85)';
  ctx.fill();
  roundRect(ctx, gx + gw * 0.07, gby - gh * 0.72, gw * 0.86, gh * 0.66, gw * 0.12);
  ctx.fillStyle = '#fffdf8';
  ctx.fill();
  ctx.strokeStyle = 'rgba(174,204,226,0.9)';
  ctx.lineWidth = Math.max(1, s * 0.045);
  roundRect(ctx, gx, gby - gh, gw, gh, gw * 0.16);
  ctx.stroke();
  // 받침
  ctx.beginPath();
  ctx.ellipse(cx + s * 0.34, base + s * 0.06, s * 0.96, s * 0.16, 0, 0, TAU);
  ctx.fillStyle = '#f2e6d6';
  ctx.fill();
  specular(ctx, bx + bw * 0.26, by + bh * 0.42, bw * 0.20, bh * 0.20, -0.4, 0.55);
}

function drawOcean(ctx, p, dz) {
  const r = Math.min(p.w, p.h) * 0.30;
  const cx = p.x + p.w * 0.47;
  const cy = p.y + p.h * 0.50 + dz;
  // 유리 구
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  const g = ctx.createRadialGradient(cx - r * 0.34, cy - r * 0.40, r * 0.08, cx, cy, r * 1.08);
  g.addColorStop(0, 'rgba(255,255,255,0.96)');
  g.addColorStop(0.45, 'rgba(196,232,248,0.90)');
  g.addColorStop(1, 'rgba(126,190,222,0.94)');
  ctx.fillStyle = g;
  ctx.fill();
  // 속 파도
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.98, 0, TAU);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = r * 0.10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.95, cy + r * 0.10);
  ctx.bezierCurveTo(cx - r * 0.45, cy - r * 0.34, cx - r * 0.10, cy + r * 0.40, cx + r * 0.25, cy + r * 0.02);
  ctx.bezierCurveTo(cx + r * 0.55, cy - r * 0.30, cx + r * 0.75, cy + r * 0.18, cx + r * 0.98, cy - r * 0.04);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.arc(cx + Math.cos(i * 2.1) * r * 0.62, cy + Math.sin(i * 1.7) * r * 0.6, r * 0.055, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = Math.max(1.4, r * 0.05);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.stroke();
  specular(ctx, cx - r * 0.40, cy - r * 0.46, r * 0.30, r * 0.14, -0.6, 0.8);
  // 조개
  const sx = cx + r * 0.80, sy = cy + r * 0.78;
  ctx.beginPath();
  ctx.moveTo(sx - r * 0.34, sy + r * 0.16);
  ctx.bezierCurveTo(sx - r * 0.30, sy - r * 0.34, sx + r * 0.30, sy - r * 0.34, sx + r * 0.34, sy + r * 0.16);
  ctx.closePath();
  const sg = ctx.createLinearGradient(sx, sy - r * 0.3, sx, sy + r * 0.2);
  sg.addColorStop(0, '#fffdfa');
  sg.addColorStop(1, '#e8ded4');
  ctx.fillStyle = sg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(206,190,178,0.8)';
  ctx.lineWidth = Math.max(0.8, r * 0.022);
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(sx + i * r * 0.10, sy + r * 0.14);
    ctx.quadraticCurveTo(sx + i * r * 0.12, sy - r * 0.20, sx + i * r * 0.16, sy - r * 0.26);
    ctx.stroke();
  }
}

function drawStarJar(ctx, p, dz) {
  const s = Math.min(p.w, p.h) * 0.30;
  const cx = p.x + p.w * 0.50;
  const base = p.y + p.h * 0.80 + dz;
  const jw = s * 1.12, jh = s * 1.30;
  const jx = cx - jw / 2, jy = base - jh;
  // 유리병
  roundRect(ctx, jx, jy + jh * 0.10, jw, jh * 0.90, jw * 0.18);
  const glass = ctx.createLinearGradient(jx, jy, jx + jw, base);
  glass.addColorStop(0, 'rgba(255,255,255,0.92)');
  glass.addColorStop(0.55, 'rgba(240,238,255,0.78)');
  glass.addColorStop(1, 'rgba(214,210,240,0.86)');
  ctx.fillStyle = glass;
  ctx.fill();
  // 속 별 사탕
  ctx.save();
  roundRect(ctx, jx, jy + jh * 0.10, jw, jh * 0.90, jw * 0.18);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,252,238,0.55)';
  ctx.fillRect(jx, jy + jh * 0.34, jw, jh * 0.66);
  for (let i = 0; i < 16; i++) {
    const a = i * 2.399;
    const rr = Math.sqrt((i + 1) / 17) * jw * 0.40;
    const sx = cx + Math.cos(a) * rr;
    const sy = jy + jh * 0.72 - Math.abs(Math.sin(a)) * jh * 0.26 + (i % 4) * jh * 0.045;
    starShape(ctx, sx, sy, jw * 0.115, i % 2 ? 'rgba(198,180,240,0.95)' : 'rgba(255,242,206,0.95)');
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = Math.max(1.2, s * 0.045);
  roundRect(ctx, jx, jy + jh * 0.10, jw, jh * 0.90, jw * 0.18);
  ctx.stroke();
  // 코르크 마개
  roundRect(ctx, jx + jw * 0.10, jy - jh * 0.04, jw * 0.80, jh * 0.16, jw * 0.06);
  const cork = ctx.createLinearGradient(jx, jy, jx + jw, jy + jh * 0.14);
  cork.addColorStop(0, '#dcc094');
  cork.addColorStop(1, '#bd9a68');
  ctx.fillStyle = cork;
  ctx.fill();
  specular(ctx, jx + jw * 0.24, jy + jh * 0.34, jw * 0.16, jh * 0.16, -0.5, 0.7);
}

function starShape(ctx, x, y, r, fill) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU - Math.PI / 2;
    const rr = i % 2 ? r * 0.46 : r;
    ctx[i === 0 ? 'moveTo' : 'lineTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = Math.max(0.7, r * 0.14);
  ctx.stroke();
}

function drawSquirrel(ctx, p, dz) {
  const s = Math.min(p.w, p.h) * 0.30;
  const cx = p.x + p.w * 0.46;
  const base = p.y + p.h * 0.78 + dz;
  // 꼬리
  ctx.beginPath();
  ctx.moveTo(cx + s * 0.34, base - s * 0.20);
  ctx.bezierCurveTo(cx + s * 1.10, base - s * 0.30, cx + s * 1.16, base - s * 1.24, cx + s * 0.52, base - s * 1.30);
  ctx.bezierCurveTo(cx + s * 0.86, base - s * 0.96, cx + s * 0.70, base - s * 0.46, cx + s * 0.20, base - s * 0.34);
  ctx.closePath();
  const tail = ctx.createLinearGradient(cx, base - s * 1.3, cx + s, base);
  tail.addColorStop(0, '#f0cfa6');
  tail.addColorStop(0.6, '#dfa878');
  tail.addColorStop(1, '#c98a55');
  ctx.fillStyle = tail;
  ctx.fill();
  // 몸통
  ctx.beginPath();
  ctx.ellipse(cx, base - s * 0.44, s * 0.36, s * 0.46, 0, 0, TAU);
  const body = ctx.createLinearGradient(cx - s * 0.3, base - s * 0.9, cx + s * 0.3, base);
  body.addColorStop(0, '#f5dcb8');
  body.addColorStop(0.6, '#e8bf90');
  body.addColorStop(1, '#cf9a63');
  ctx.fillStyle = body;
  ctx.fill();
  // 배
  ctx.beginPath();
  ctx.ellipse(cx, base - s * 0.36, s * 0.20, s * 0.28, 0, 0, TAU);
  ctx.fillStyle = 'rgba(255,248,236,0.92)';
  ctx.fill();
  // 머리
  ctx.beginPath();
  ctx.arc(cx, base - s * 0.98, s * 0.30, 0, TAU);
  const head = ctx.createRadialGradient(cx - s * 0.12, base - s * 1.08, s * 0.05, cx, base - s * 0.98, s * 0.34);
  head.addColorStop(0, '#f8e3c4');
  head.addColorStop(1, '#e0b182');
  ctx.fillStyle = head;
  ctx.fill();
  // 귀
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + sx * s * 0.18, base - s * 1.20, s * 0.09, s * 0.12, sx * 0.3, 0, TAU);
    ctx.fillStyle = '#e5b588';
    ctx.fill();
  }
  // 눈·코·볼
  ctx.fillStyle = '#3a2620';
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + sx * s * 0.11, base - s * 1.00, s * 0.035, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#f0a8a0';
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + sx * s * 0.17, base - s * 0.93, s * 0.05, s * 0.032, 0, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#8b5a44';
  ctx.beginPath();
  ctx.ellipse(cx, base - s * 0.95, s * 0.024, s * 0.018, 0, 0, TAU);
  ctx.fill();
  // 도토리
  ctx.save();
  ctx.translate(cx - s * 0.02, base - s * 0.50);
  ctx.rotate(-0.2);
  ctx.beginPath();
  ctx.ellipse(0, s * 0.10, s * 0.15, s * 0.17, 0, 0, TAU);
  const ac = ctx.createLinearGradient(-s * 0.2, 0, s * 0.2, s * 0.3);
  ac.addColorStop(0, '#c98a55');
  ac.addColorStop(1, '#8f5a30');
  ctx.fillStyle = ac;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.02, s * 0.16, s * 0.09, 0, 0, TAU);
  ctx.fillStyle = '#8a5a36';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = Math.max(0.8, s * 0.02);
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(i * s * 0.06, -s * 0.09);
    ctx.lineTo(i * s * 0.07, s * 0.02);
    ctx.stroke();
  }
  ctx.restore();
  specular(ctx, cx - s * 0.12, base - s * 1.08, s * 0.10, s * 0.05, -0.5, 0.6);
}

function drawHalfMoon(ctx, p, dz) {
  const s = Math.min(p.w, p.h) * 0.30;
  const cx = p.x + p.w * 0.50;
  const base = p.y + p.h * 0.80 + dz;
  // 받침
  ctx.beginPath();
  ctx.ellipse(cx, base - s * 0.06, s * 0.58, s * 0.16, 0, 0, TAU);
  const stand = ctx.createLinearGradient(cx - s * 0.5, base, cx + s * 0.5, base - s * 0.2);
  stand.addColorStop(0, '#f4e8f0');
  stand.addColorStop(1, '#dcc7d6');
  ctx.fillStyle = stand;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx, base - s * 0.10, s * 0.58, s * 0.15, 0, 0, TAU);
  ctx.fillStyle = '#f8eef4';
  ctx.fill();
  // 초승달 — 두 원의 차
  const R = s * 1.02;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx + s * 0.20, base - s * 0.62, R, 0, TAU);
  ctx.clip();
  ctx.beginPath();
  ctx.arc(cx - s * 0.34, base - s * 0.80, R * 0.96, 0, TAU);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  // 달 몸통
  ctx.beginPath();
  ctx.arc(cx + s * 0.20, base - s * 0.62, R, 0, TAU);
  const moon = ctx.createLinearGradient(cx - R, base - R * 1.4, cx + R, base);
  moon.addColorStop(0, '#fffdf6');
  moon.addColorStop(0.45, '#f6eddc');
  moon.addColorStop(1, '#ded0c4');
  ctx.fillStyle = moon;
  ctx.fill();
  // 위 오목한 그늘
  const shade = ctx.createRadialGradient(cx - s * 0.34, base - s * 0.80, R * 0.5, cx - s * 0.34, base - s * 0.80, R * 1.02);
  shade.addColorStop(0, 'rgba(160,138,150,0.22)');
  shade.addColorStop(1, 'rgba(160,138,150,0)');
  ctx.fillStyle = shade;
  ctx.fill();
  ctx.restore();
  specular(ctx, cx - s * 0.34, base - s * 1.18, s * 0.14, s * 0.34, 0.35, 0.75);
}

function drawStrawberry(ctx, p, dz) {
  const s = Math.min(p.w, p.h) * 0.30;
  const cx = p.x + p.w * 0.44;
  const base = p.y + p.h * 0.76 + dz;
  // 반쪽 단면
  const w = s * 1.10, h = s * 1.34;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.5, base - h * 0.62);
  ctx.bezierCurveTo(cx - w * 0.58, base - h * 0.10, cx - w * 0.24, base, cx, base);
  ctx.bezierCurveTo(cx + w * 0.24, base, cx + w * 0.58, base - h * 0.10, cx + w * 0.5, base - h * 0.62);
  ctx.bezierCurveTo(cx + w * 0.30, base - h * 0.92, cx - w * 0.30, base - h * 0.92, cx - w * 0.5, base - h * 0.62);
  ctx.closePath();
  const g = ctx.createLinearGradient(cx - w * 0.5, base - h, cx + w * 0.5, base);
  g.addColorStop(0, '#ff8f86');
  g.addColorStop(0.45, '#f2635f');
  g.addColorStop(1, '#d9403f');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = Math.max(1.2, s * 0.04);
  ctx.stroke();
  // 단면 살 — 흰 코어와 방사 결
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.5, base - h * 0.62);
  ctx.bezierCurveTo(cx - w * 0.58, base - h * 0.10, cx - w * 0.24, base, cx, base);
  ctx.bezierCurveTo(cx + w * 0.24, base, cx + w * 0.58, base - h * 0.10, cx + w * 0.5, base - h * 0.62);
  ctx.bezierCurveTo(cx + w * 0.30, base - h * 0.92, cx - w * 0.30, base - h * 0.92, cx - w * 0.5, base - h * 0.62);
  ctx.closePath();
  ctx.clip();
  const core = ctx.createRadialGradient(cx, base - h * 0.58, s * 0.04, cx, base - h * 0.58, w * 0.46);
  core.addColorStop(0, '#fff6f2');
  core.addColorStop(0.55, '#ffd9d2');
  core.addColorStop(1, 'rgba(255,120,120,0.35)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.ellipse(cx, base - h * 0.56, w * 0.34, h * 0.34, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,226,214,0.75)';
  ctx.lineWidth = Math.max(1, s * 0.028);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * w * 0.16, base - h * 0.56 + Math.sin(a) * h * 0.16);
    ctx.lineTo(cx + Math.cos(a) * w * 0.48, base - h * 0.56 + Math.sin(a) * h * 0.46);
    ctx.stroke();
  }
  ctx.restore();
  // 꼭지 잎
  ctx.fillStyle = '#8cc06a';
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i - 2) * 0.44;
    ctx.beginPath();
    ctx.ellipse(cx + Math.cos(a) * w * 0.26, base - h * 0.86 + Math.sin(a) * h * 0.10,
      w * 0.16, h * 0.05, a, 0, TAU);
    ctx.fill();
  }
  // 옆의 통딸기
  const bx = cx + w * 0.86, by = base - h * 0.20;
  ctx.beginPath();
  ctx.moveTo(bx - w * 0.24, by - h * 0.34);
  ctx.bezierCurveTo(bx - w * 0.30, by - h * 0.02, bx - w * 0.12, by + h * 0.06, bx, by + h * 0.06);
  ctx.bezierCurveTo(bx + w * 0.12, by + h * 0.06, bx + w * 0.30, by - h * 0.02, bx + w * 0.24, by - h * 0.34);
  ctx.bezierCurveTo(bx + w * 0.14, by - h * 0.50, bx - w * 0.14, by - h * 0.50, bx - w * 0.24, by - h * 0.34);
  ctx.closePath();
  const g2 = ctx.createLinearGradient(bx - w * 0.2, by - h * 0.4, bx + w * 0.2, by);
  g2.addColorStop(0, '#ff9a90');
  g2.addColorStop(1, '#dd4a48');
  ctx.fillStyle = g2;
  ctx.fill();
  ctx.fillStyle = 'rgba(255,236,180,0.9)';
  for (let i = 0; i < 12; i++) {
    const a = i * 2.1;
    ctx.beginPath();
    ctx.ellipse(bx + Math.cos(a) * w * 0.14, by - h * 0.16 + Math.sin(a) * h * 0.14, w * 0.012, h * 0.016, 0, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = '#8cc06a';
  for (let i = 0; i < 4; i++) {
    const a = -Math.PI / 2 + (i - 1.5) * 0.5;
    ctx.beginPath();
    ctx.ellipse(bx + Math.cos(a) * w * 0.12, by - h * 0.42 + Math.sin(a) * h * 0.04,
      w * 0.10, h * 0.03, a, 0, TAU);
    ctx.fill();
  }
}

export function keycapSpecialFor(theme) {
  return (theme && KEYCAP_SPECIALS[theme.id]) || null;
}
