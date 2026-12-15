/* beadszig.js — v1.8.1 새 장난감 「지그재그 구슬길」
   민트색 지그재그 홈 트랙. 8자 구슬길과 같은 엔진(BeadTrack)을 쓰되 트랙이 열려 있어
   위에서 들어온 구슬이 네 줄을 갈지자로 내려와 맨 아래 구멍으로 떨어진다.
   · 한 알이 떨어지면 다음 구슬이 위에서 기다렸다 굴러 내려온다.
   · 줄을 바꾸는 모서리에서 또각, 눈금마다 딸깍. */

import { BeadTrack } from './beads8.js';

const TAU = Math.PI * 2;

export class BeadsZig extends BeadTrack {
  constructor(opts = {}) {
    super(opts);
    this.type = 'beadszig';
    this.name = '지그재그 구슬길';
    this.closed = false;
    this.beadCount = 4;
    this.colors = ['#c8f0dd', '#ffd9e6', '#cfe3ff', '#ffe9b3'];
    this.bgTop = '#eefaf6';
    this.bgMid = '#f6fbf4';
    this.bgBot = '#eff6ff';
    this.boardTop = '#ffffff';
    this.boardMid = '#f2fdf8';
    this.boardBot = '#ddf3ea';
    this.trackOuter = 'rgba(140,204,182,.92)';
    this.trackInner = 'rgba(214,244,232,.99)';
    this.trackLine = 'rgba(122,188,166,.34)';
    this.reset();
  }

  _layout() {
    super._layout();
    this._zig = null;
  }

  /** 지그재그 폴리라인 — 다섯 줄 + 네 번의 U턴 + 마지막 낙하 */
  _zigPath() {
    const b = this.board;
    if (!(b.w > 20) || !(b.h > 20)) return [{ x: 0, y: 0 }, { x: 1, y: 1 }];
    if (this._zig) return this._zig;
    const rows = 5;
    const rowH = Math.min((b.h * 0.74) / (rows - 1), b.w * 0.34);
    const R = rowH / 2;
    const top = b.y + b.h * 0.075;
    const x0 = b.x + 6 + R;
    const x1 = b.x + b.w - 6 - R;
    const pts = [];
    const push = (x, y) => pts.push({ x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 });
    for (let i = 0; i < rows; i++) {
      const y = top + i * rowH;
      const right = i % 2 === 0;
      const n = 46;
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        const x = right ? x0 + (x1 - x0) * t : x1 - (x1 - x0) * t;
        // 아주 옅은 물결 — 홈이 살아 있어 보이게
        const wob = Math.sin(t * Math.PI * 2.0) * rowH * 0.05;
        push(x, y + wob);
      }
      if (i < rows - 1) {
        // U턴 — 끝에서 반 바퀴 돌아 다음 줄로
        const cx = right ? x1 : x0;
        const cy = y + R;
        const m = 26;
        for (let k = 1; k <= m; k++) {
          const t = k / m;
          const ang = -Math.PI / 2 + t * Math.PI;
          const px = cx + Math.cos(ang) * R * (right ? 1 : -1);
          const py = cy + Math.sin(ang) * R;
          push(px, py);
        }
      }
    }
    // 마지막 — 줄 끝에서 조금만 내려가 구멍으로 (긴 관을 그리지 않는다)
    const end = pts[pts.length - 1];
    const dir = (rows - 1) % 2 === 0 ? -1 : 1;
    const cupX = end.x + dir * R * 0.26;
    const cupY = Math.min(b.y + b.h * 0.955, end.y + rowH * 0.42);
    for (let k = 1; k <= 8; k++) {
      const t = k / 8;
      push(end.x + (cupX - end.x) * t, end.y + (cupY - end.y) * t);
    }
    this._zig = pts;
    this.cup = { x: cupX, y: cupY };
    return pts;
  }

  pathPoint(t) {
    const pts = this._zigPath();
    const f = Math.max(0, Math.min(0.99999, t)) * (pts.length - 1);
    const i = Math.floor(f);
    const k = f - i;
    const a = pts[i];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
  }

  draw(ctx) {
    super.draw(ctx);
    // 맨 아래 구슬 구멍 — 구슬이 빠지는 자리
    if (!this.cup) return;
    const c = this.cup;
    ctx.save();
    const rr = this.beadR * 1.55;
    // 구멍 둘레
    ctx.fillStyle = 'rgba(196,236,222,.95)';
    ctx.beginPath();
    ctx.arc(c.x, c.y, rr * 1.18, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.95)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // 구멍 속
    const g = ctx.createRadialGradient(c.x, c.y - rr * 0.3, rr * 0.1, c.x, c.y, rr);
    g.addColorStop(0, 'rgba(58,110,96,.92)');
    g.addColorStop(0.7, 'rgba(92,152,134,.85)');
    g.addColorStop(1, 'rgba(140,196,178,.6)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, rr, rr * 0.86, 0, 0, TAU);
    ctx.fill();
    if (this.flash > 0) {
      ctx.strokeStyle = `rgba(255,255,255,${(this.flash * 0.85).toFixed(2)})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(c.x, c.y, rr * (1.2 + (1 - this.flash) * 2.2), 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }
}
