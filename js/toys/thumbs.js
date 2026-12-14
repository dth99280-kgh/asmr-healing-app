/* thumbs.js — v1.6.1: 디자인 시트 썸네일을 본체와 같은 그림으로
   · 원화(sprite) 경로가 켜져 있고 그 디자인의 원화가 있으면 본체와 똑같은 원화를 그린다
     (레퍼런스 앱처럼 썸네일 = 실제 오브젝트 사진)
   · 없으면 예전처럼 실루엣(WAX_SHAPES)·무대 그림(KEYCAP_SPECIALS)을 작은 캔버스에 그린다
   한 번 만든 그림은 캐시한다. */

import { WAX_SHAPES } from './waxShapes.js';
import { KEYCAP_SPECIALS } from './keycapSpecials.js';
import { squishyThumb, SQUISHY_THEMES } from './squishy.js';
import { ART } from '../draw.js';
import {
  spriteMode, sprite, spriteOK, drawSprite, SPRITE_IDS, WAX_FILE,
} from './art.js';

const cache = new Map();

function circleFill(ctx, cx, cy, r, theme) {
  const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.08, cx, cy, r * 1.05);
  g.addColorStop(0, theme.shell ? theme.shell[0] : (theme.c1 || '#ffffff'));
  g.addColorStop(0.55, theme.shell ? theme.shell[1] : (theme.c2 || '#ffd7e0'));
  g.addColorStop(1, theme.shell ? theme.shell[2] : (theme.c3 || '#ff9aae'));
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.32, cy - r * 0.38, r * 0.24, r * 0.12, -0.6, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();
}

/** 원화 id 찾기 — 종류별 규칙 */
function spriteIdFor(toyId, theme) {
  if (toyId === 'wax') {
    const sid = WAX_FILE[theme.deco] || theme.deco || theme.id;
    return SPRITE_IDS.wax.includes(sid) ? sid : null;
  }
  if (toyId === 'keycap') return SPRITE_IDS.keycap.includes(theme.id) ? theme.id : null;
  if (toyId === 'slime') return SPRITE_IDS.slime.includes(theme.id) ? theme.id : null;
  return null;
}

/** 디자인 하나의 썸네일 data URL (없으면 '') */
export function designThumb(toyId, theme, size = 80) {
  if (!theme || typeof document === 'undefined') return '';
  const sid = spriteMode() ? spriteIdFor(toyId, theme) : null;
  if (sid) sprite(toyId, sid);              // 아직 안 받았으면 지금 받기 시작
  const useSprite = !!(sid && spriteOK(toyId, sid));
  // v1.7.1 — 말랑이는 몸통을 무대와 같은 그림으로 직접 구워 쓴다
  if (toyId === 'squishy') {
    const idx = SQUISHY_THEMES.indexOf(theme);
    const key = `squishy|${theme.id}|${size}|sq-${ART.get()}`;
    if (cache.has(key)) return cache.get(key);
    let url = '';
    try { url = squishyThumb(idx < 0 ? 0 : idx, size); } catch (e) { url = ''; }
    cache.set(key, url);
    return url;
  }
  const key = `${toyId}|${theme.id}|${size}|${useSprite ? 'spr' : 'proc'}`;
  if (cache.has(key)) return cache.get(key);
  let url = '';
  try {
    const c = document.createElement('canvas');
    const px = size * 2;
    c.width = px;
    c.height = px;
    const ctx = c.getContext('2d');
    ctx.scale(2, 2);
    const mid = size / 2;
    if (useSprite) {
      const img = sprite(toyId, sid);
      // 썸네일 받침 — 레퍼런스처럼 밝은 원 위에 오브젝트를 얹는다
      ctx.save();
      ctx.beginPath();
      ctx.arc(mid, mid, size * 0.485, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fill();
      ctx.restore();
      // v1.7.2 — 슬라임 원화는 가장자리에 페더가 구워져 있어 조금 크게 얹는다
      const box = size * (toyId === 'slime' ? 1.06 : 0.94);
      drawSprite(ctx, img, mid - box / 2, mid - box / 2, box, box);
    } else if (toyId === 'wax') {
      const shp = WAX_SHAPES[theme.deco];
      const R = size * 0.40;
      ctx.save();
      if (shp) {
        shp.path(ctx, mid, mid, R);
        ctx.clip();
        shp.draw(ctx, mid, mid, R, theme, 'B');
      } else {
        circleFill(ctx, mid, mid, R, theme);
      }
      ctx.restore();
      if (shp && !shp.noOutline) {
        shp.path(ctx, mid, mid, R);
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    } else if (toyId === 'keycap') {
      const sp = KEYCAP_SPECIALS[theme.id];
      if (sp) {
        const s = size * 0.94;
        const G = sp.geom(s, s);
        ctx.save();
        ctx.translate((size - s) / 2, (size - s) / 2);
        sp.frame(ctx, G, theme);
        for (const p of G.parts) sp.part(ctx, p, 0, theme);
        ctx.restore();
      } else {
        // 일반 키캡 — 팔레트 색 키 한 개
        const pal = (theme.colors && theme.colors[0]) || { base: '#ffd3e0', light: '#fff6fa', dark: '#e0a9bd' };
        const w = size * 0.56, h = w * 0.9;
        const x = (size - w) / 2, y = (size - h) / 2 + 2;
        ctx.beginPath();
        const rr = w * 0.2;
        ctx.moveTo(x + rr, y);
        ctx.arcTo(x + w, y, x + w, y + h, rr);
        ctx.arcTo(x + w, y + h, x, y + h, rr);
        ctx.arcTo(x, y + h, x, y, rr);
        ctx.arcTo(x, y, x + w, y, rr);
        ctx.closePath();
        const g = ctx.createLinearGradient(x, y, x, y + h);
        g.addColorStop(0, pal.light || '#fff');
        g.addColorStop(1, pal.base || '#ffd3e0');
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
    } else if (toyId === 'slime') {
      circleFill(ctx, mid, mid, size * 0.40, theme);
    } else {
      return '';
    }
    url = c.toDataURL('image/png');
  } catch (e) {
    url = '';
  }
  cache.set(key, url);
  return url;
}

/** 원화 경로가 바뀌면 썸네일 캐시를 비운다 */
export function clearThumbCache() { cache.clear(); }
