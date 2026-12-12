/* audio.js — Web Audio API 실시간 합성 ASMR 엔진 (외부 오디오 파일 없음) */

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.revSend = null;
    this.noiseBuf = null;
    this.volume = 0.75;
    this.enabled = true;
    this.unlocked = false;
  }

  /* ── 준비 ─────────────────────────────────────────── */
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return this.ctx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      const ctx = new AC({ latencyHint: 'interactive' });
      this.ctx = ctx;

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 22;
      comp.ratio.value = 3.2;
      comp.attack.value = 0.004;
      comp.release.value = 0.22;

      const master = ctx.createGain();
      master.gain.value = this.enabled ? this.volume : 0;
      master.connect(comp);
      comp.connect(ctx.destination);
      this.master = master;

      // 짧은 공간감(리버브) 버스 — 노이즈 임펄스로 생성
      const conv = ctx.createConvolver();
      conv.buffer = this._impulse(0.55, 2.6);
      const wet = ctx.createGain();
      wet.gain.value = 0.16;
      wet.connect(conv);
      conv.connect(master);
      this.revSend = wet;

      this.noiseBuf = this._noise(2.2);
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    } catch (e) {
      return null;
    }
  }

  unlock() {
    const ctx = this.ensure();
    if (ctx && ctx.state === 'running') this.unlocked = true;
  }

  _impulse(dur, decay) {
    const ctx = this.ctx;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay);
      }
    }
    return buf;
  }

  _noise(dur) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + w * 0.35) * 0.72; // 살짝 부드러운 노이즈
      d[i] = Math.max(-1, Math.min(1, w * 0.7 + last));
    }
    return buf;
  }

  /* ── 설정 ─────────────────────────────────────────── */
  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master) this.master.gain.setTargetAtTime(this.enabled ? this.volume : 0, this.ctx.currentTime, 0.03);
  }
  setEnabled(on) {
    this.enabled = !!on;
    if (this.master) this.master.gain.setTargetAtTime(this.enabled ? this.volume : 0, this.ctx.currentTime, 0.02);
  }
  get audible() { return this.enabled && this.volume > 0.001; }

  /* ── 내부 빌더 ────────────────────────────────────── */
  _ready() {
    if (!this.audible) return null;
    const ctx = this.ensure();
    if (!ctx) return null;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  _noiseSrc(t, dur) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    src.playbackRate.value = 1;
    const offset = Math.random() * (this.noiseBuf.duration - dur - 0.05);
    src.start(t, Math.max(0, offset));
    src.stop(t + dur + 0.02);
    return src;
  }

  _pan(node, v) {
    if (!this.ctx.createStereoPanner) return node;
    const p = this.ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, v));
    node.connect(p);
    return p;
  }

  /* ── 말랑이 ───────────────────────────────────────── */
  squishPress() {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const dur = 0.24;

    // 눌리는 저역 "뿌욱"
    const n = this._noiseSrc(t, dur);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1600, t);
    lp.frequency.exponentialRampToValueAtTime(320, t + 0.20);
    lp.Q.value = 1.3;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(0.42, t + 0.014);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.21);
    n.connect(lp); lp.connect(ng);
    const pan = this._pan(ng, (Math.random() - 0.5) * 0.35);
    pan.connect(this.master);

    // 젤리 몸통의 낮은 톤
    const o = ctx.createOscillator();
    o.type = 'sine';
    const f = 200 + Math.random() * 70;
    o.frequency.setValueAtTime(f * 1.7, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.72, t + 0.15);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.26, t + 0.02);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.19);
    o.connect(og); og.connect(this.master); og.connect(this.revSend);
    o.start(t); o.stop(t + 0.21);

    // 아주 짧은 "쫀" 텍스처
    const c = this._noiseSrc(t, 0.06);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 5;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.0001, t);
    cg.gain.exponentialRampToValueAtTime(0.12, t + 0.005);
    cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
    c.connect(bp); bp.connect(cg); cg.connect(this.master);
  }

  squishDrag() {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const dur = 0.2;
    const n = this._noiseSrc(t, dur + 0.05);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    const f0 = 620 + Math.random() * 520;
    bp.frequency.setValueAtTime(f0, t);
    bp.frequency.exponentialRampToValueAtTime(f0 * 0.62, t + dur);
    bp.Q.value = 4.5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(bp); bp.connect(g);
    const pan = this._pan(g, (Math.random() - 0.5) * 0.7);
    pan.connect(this.master);
    pan.connect(this.revSend);
  }

  squishRelease() {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;

    // "뽀용" 튕기는 톤
    const o = ctx.createOscillator();
    o.type = 'sine';
    const f = 150 + Math.random() * 60;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 3.1, t + 0.11);
    o.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.24);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.28, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
    o.connect(g); g.connect(this.master); g.connect(this.revSend);
    o.start(t); o.stop(t + 0.28);

    // 손가락이 떨어질 때의 "뿌"
    const n = this._noiseSrc(t, 0.16);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2200, t);
    lp.frequency.exponentialRampToValueAtTime(600, t + 0.14);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(0.2, t + 0.008);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
    n.connect(lp); lp.connect(ng); ng.connect(this.master);
  }

  /* ── 왁뿌볼 ───────────────────────────────────────── */
  waxCrack(power = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const dur = 0.09 + power * 0.05;

    const n = this._noiseSrc(t, dur + 0.02);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1500 + Math.random() * 900;
    const pk = ctx.createBiquadFilter();
    pk.type = 'peaking';
    pk.frequency.value = 3600 + Math.random() * 1600;
    pk.gain.value = 8;
    pk.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.3 + power * 0.16, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(hp); hp.connect(pk); pk.connect(g);
    const pan = this._pan(g, (Math.random() - 0.5) * 0.6);
    pan.connect(this.master);
    pan.connect(this.revSend);

    // 바삭한 유리질 클릭
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(2600 + Math.random() * 1800, t);
    o.frequency.exponentialRampToValueAtTime(1200 + Math.random() * 600, t + 0.035);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.09 + power * 0.05, t + 0.003);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    o.connect(og); og.connect(this.master);
    o.start(t); o.stop(t + 0.07);
  }

  waxScrape() {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const n = this._noiseSrc(t, 0.14);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2800 + Math.random() * 1400, t);
    bp.frequency.linearRampToValueAtTime(2000 + Math.random() * 900, t + 0.12);
    bp.Q.value = 3;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.075, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    n.connect(bp); bp.connect(g); g.connect(this.master);
  }

  waxShatter() {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;

    // 큰 파열 노이즈
    const n = this._noiseSrc(t, 0.7);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 900;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.55, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    n.connect(hp); hp.connect(g); g.connect(this.master); g.connect(this.revSend);

    // 낮은 울림
    const b = ctx.createOscillator();
    b.type = 'sine';
    b.frequency.setValueAtTime(150, t);
    b.frequency.exponentialRampToValueAtTime(58, t + 0.35);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.0001, t);
    bg.gain.exponentialRampToValueAtTime(0.42, t + 0.01);
    bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    b.connect(bg); bg.connect(this.master);
    b.start(t); b.stop(t + 0.45);

    // 유리 조각이 흩어지는 딸랑임
    const scale = [1180, 1480, 1760, 2110, 2480, 2940, 3520, 4180];
    for (let i = 0; i < 9; i++) {
      const d = 0.02 + Math.random() * 0.34;
      const f = scale[Math.floor(Math.random() * scale.length)] * (0.9 + Math.random() * 0.25);
      const o = ctx.createOscillator();
      o.type = Math.random() < 0.5 ? 'sine' : 'triangle';
      o.frequency.setValueAtTime(f, t + d);
      o.frequency.exponentialRampToValueAtTime(f * 0.94, t + d + 0.3);
      const og = ctx.createGain();
      const peak = 0.075 + Math.random() * 0.07;
      og.gain.setValueAtTime(0.0001, t + d);
      og.gain.exponentialRampToValueAtTime(peak, t + d + 0.006);
      og.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.22 + Math.random() * 0.3);
      o.connect(og);
      const pan = this._pan(og, (Math.random() - 0.5) * 1.4);
      pan.connect(this.master); pan.connect(this.revSend);
      o.start(t + d); o.stop(t + d + 0.6);
    }
  }

  waxReset() {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(520, t);
    o.frequency.exponentialRampToValueAtTime(1040, t + 0.16);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g); g.connect(this.master); g.connect(this.revSend);
    o.start(t); o.stop(t + 0.32);
  }

  /* ── 키캡 ─────────────────────────────────────────── */
  keyDown(type) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const r = (a, b) => a + Math.random() * (b - a);

    if (type === 'blue') {
      // 청축: 날카로운 찰칵
      const n = this._noiseSrc(t, 0.09);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = r(3800, 5200); bp.Q.value = 6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.34, t + 0.0025);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
      n.connect(bp); bp.connect(g); g.connect(this.master);

      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.setValueAtTime(r(1900, 2300), t + 0.002);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, t + 0.002);
      og.gain.exponentialRampToValueAtTime(0.075, t + 0.004);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200;
      o.connect(lp); lp.connect(og); og.connect(this.master);
      o.start(t + 0.002); o.stop(t + 0.035);
    } else if (type === 'red') {
      // 적축: 부드러운 서걱
      const n = this._noiseSrc(t, 0.14);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = r(1000, 1400); lp.Q.value = 0.9;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.3, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
      n.connect(lp); lp.connect(g); g.connect(this.master); g.connect(this.revSend);

      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(r(170, 205), t);
      o.frequency.exponentialRampToValueAtTime(110, t + 0.08);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, t);
      og.gain.exponentialRampToValueAtTime(0.22, t + 0.012);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      o.connect(og); og.connect(this.master);
      o.start(t); o.stop(t + 0.12);
    } else if (type === 'brown') {
      // 갈축: 도각, 중간의 걸리는 느낌
      const n = this._noiseSrc(t, 0.12);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = r(1500, 2000); bp.Q.value = 1.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.3, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
      n.connect(bp); bp.connect(g); g.connect(this.master); g.connect(this.revSend);

      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(r(230, 270), t);
      o.frequency.exponentialRampToValueAtTime(140, t + 0.09);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, t);
      og.gain.exponentialRampToValueAtTime(0.18, t + 0.008);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      o.connect(og); og.connect(this.master);
      o.start(t); o.stop(t + 0.12);
    } else {
      // 무접점: 깊은 보글
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(r(125, 150), t);
      o.frequency.exponentialRampToValueAtTime(78, t + 0.16);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, t);
      og.gain.exponentialRampToValueAtTime(0.34, t + 0.012);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
      o.connect(og); og.connect(this.master); og.connect(this.revSend);
      o.start(t); o.stop(t + 0.26);

      const n = this._noiseSrc(t, 0.2);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 620;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.24, t + 0.016);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
      n.connect(lp); lp.connect(g); g.connect(this.master); g.connect(this.revSend);
    }
  }

  keyUp(type) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const r = (a, b) => a + Math.random() * (b - a);
    const light = type === 'blue' || type === 'brown';

    const n = this._noiseSrc(t, 0.08);
    const f = ctx.createBiquadFilter();
    f.type = light ? 'highpass' : 'lowpass';
    f.frequency.value = light ? r(2600, 3600) : r(700, 1000);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(light ? 0.14 : 0.11, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
    n.connect(f); f.connect(g); g.connect(this.master);

    if (light) {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(r(1500, 2100), t);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, t);
      og.gain.exponentialRampToValueAtTime(0.045, t + 0.003);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
      o.connect(og); og.connect(this.master);
      o.start(t); o.stop(t + 0.05);
    }
  }

  /* ── 슬라임 ───────────────────────────────────────── */
  slimePull() {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const dur = 0.2;

    // 끈적하게 늘어나는 "쭉" — 밴드패스가 위로 미끄러진다
    const n = this._noiseSrc(t, dur + 0.05);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    const f0 = 520 + Math.random() * 220;
    bp.frequency.setValueAtTime(f0, t);
    bp.frequency.exponentialRampToValueAtTime(f0 * 2.4, t + dur);
    bp.Q.value = 7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.11, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(bp); bp.connect(g);
    const pan = this._pan(g, (Math.random() - 0.5) * 0.5);
    pan.connect(this.master); pan.connect(this.revSend);

    // 점성이 버티는 낮은 톤
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    const f = 78 + Math.random() * 26;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 1.35, t + dur * 0.85);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 520; lp.Q.value = 2.5;
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.055, t + 0.04);
    og.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(lp); lp.connect(og); og.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  slimeSnap() {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;

    // 끊어지는 "찍" — 짧은 노이즈 + 하강 톤
    const n = this._noiseSrc(t, 0.07);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 1700 + Math.random() * 800;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    n.connect(hp); hp.connect(g); g.connect(this.master); g.connect(this.revSend);

    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(430 + Math.random() * 120, t);
    o.frequency.exponentialRampToValueAtTime(130, t + 0.09);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.17, t + 0.006);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(og); og.connect(this.master); og.connect(this.revSend);
    o.start(t); o.stop(t + 0.14);

    // 튀어오른 방울의 작은 소리
    for (let i = 0; i < 3; i++) {
      const d = 0.02 + Math.random() * 0.09;
      const p = ctx.createOscillator();
      p.type = 'sine';
      const pf = 900 + Math.random() * 700;
      p.frequency.setValueAtTime(pf, t + d);
      p.frequency.exponentialRampToValueAtTime(pf * 1.6, t + d + 0.05);
      const pg = ctx.createGain();
      pg.gain.setValueAtTime(0.0001, t + d);
      pg.gain.exponentialRampToValueAtTime(0.05, t + d + 0.004);
      pg.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.06);
      p.connect(pg);
      const pan = this._pan(pg, (Math.random() - 0.5) * 1.2);
      pan.connect(this.master); pan.connect(this.revSend);
      p.start(t + d); p.stop(t + d + 0.08);
    }
  }

  slimeRelease() {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const n = this._noiseSrc(t, 0.2);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1200, t);
    lp.frequency.exponentialRampToValueAtTime(260, t + 0.18);
    lp.Q.value = 2.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.19);
    n.connect(lp); lp.connect(g);
    const pan = this._pan(g, (Math.random() - 0.5) * 0.4);
    pan.connect(this.master);
  }

  /* ── 팝잇 · 뽁뽁이 ─────────────────────────────────── */
  popitPop(power = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const f = (430 + Math.random() * 220) * (0.85 + power * 0.3);

    // "뽁" — 짧게 톡 튀는 톤
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(f * 1.9, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.55, t + 0.07);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.3, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    o.connect(g);
    const pan = this._pan(g, (Math.random() - 0.5) * 0.7);
    pan.connect(this.master); pan.connect(this.revSend);
    o.start(t); o.stop(t + 0.12);

    // 실리콘 튕기는 클릭
    const n = this._noiseSrc(t, 0.04);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 2400 + Math.random() * 1200; bp.Q.value = 4;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(0.14, t + 0.002);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
    n.connect(bp); bp.connect(ng); ng.connect(this.master);
  }

  bubblePop() {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const f = 620 + Math.random() * 520;

    // 얇은 필름이 터지는 "뽁"
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.36, t + 0.055);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.26, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
    o.connect(g);
    const pan = this._pan(g, (Math.random() - 0.5) * 1.1);
    pan.connect(this.master); pan.connect(this.revSend);
    o.start(t); o.stop(t + 0.09);

    const n = this._noiseSrc(t, 0.03);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 2600;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(0.1, t + 0.002);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.026);
    n.connect(hp); hp.connect(ng); ng.connect(this.master);
  }

  /* ── 비누 자르기 ──────────────────────────────────── */
  soapSlice() {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const dur = 0.13;

    // 사각사각 — 얇은 칼날이 비누를 밀어내는 소리
    const n = this._noiseSrc(t, dur + 0.02);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 1800 + Math.random() * 700;
    const pk = ctx.createBiquadFilter();
    pk.type = 'peaking'; pk.frequency.value = 4200 + Math.random() * 1200;
    pk.gain.value = 7; pk.Q.value = 1.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.15, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(hp); hp.connect(pk); pk.connect(g);
    const pan = this._pan(g, (Math.random() - 0.5) * 0.6);
    pan.connect(this.master); pan.connect(this.revSend);
  }

  soapCrumble() {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const n = this._noiseSrc(t, 0.18);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400 + Math.random() * 900, t);
    bp.frequency.linearRampToValueAtTime(900, t + 0.15);
    bp.Q.value = 1.1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.07, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    n.connect(bp); bp.connect(g); g.connect(this.master);
  }

  /* ── 모래 자르기 ──────────────────────────────────── */
  sandCarve() {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const dur = 0.11;

    // 사박사박 — 입자가 밀려나는 마른 소리
    const n = this._noiseSrc(t, dur + 0.02);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    const f0 = 760 + Math.random() * 620;
    bp.frequency.setValueAtTime(f0, t);
    bp.frequency.linearRampToValueAtTime(f0 * 0.7, t + dur);
    bp.Q.value = 2.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.11, t + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(bp); bp.connect(g);
    const pan = this._pan(g, (Math.random() - 0.5) * 0.8);
    pan.connect(this.master);

    // 낮게 깔리는 모래 울림
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 380;
    const lpg = ctx.createGain();
    lpg.gain.setValueAtTime(0.0001, t);
    lpg.gain.exponentialRampToValueAtTime(0.045, t + 0.02);
    lpg.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    n.connect(lp); lp.connect(lpg); lpg.connect(this.master);
  }

  /** 관통한 모래가 쏟아지는 낮은 사르르 — v1.3.6 */
  sandPour(power = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const dur = 0.62;

    const n = this._noiseSrc(t, dur + 0.05);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1150 + Math.random() * 350, t);
    lp.frequency.exponentialRampToValueAtTime(300, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.07 * power, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.018, t + dur * 0.62);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(lp); lp.connect(g);
    const pan = this._pan(g, (Math.random() - 0.5) * 0.5);
    pan.connect(this.master);

    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(124, t);
    o.frequency.exponentialRampToValueAtTime(76, t + 0.42);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.028 * power, t + 0.03);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    o.connect(og); og.connect(this.master);
    o.start(t); o.stop(t + 0.55);
  }

  /* ── 젤리 ─────────────────────────────────────────── */
  jellySquish() {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;

    // 탱글 — 눌릴 때의 쫀득한 낮은 톤
    const o = ctx.createOscillator();
    o.type = 'sine';
    const f = 190 + Math.random() * 40;
    o.frequency.setValueAtTime(f * 1.5, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.62, t + 0.13);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.24, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g); g.connect(this.master); g.connect(this.revSend);
    o.start(t); o.stop(t + 0.18);

    // 젤리 표면이 눌리는 질퍽한 텍스처
    const n = this._noiseSrc(t, 0.09);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1500, t);
    lp.frequency.exponentialRampToValueAtTime(500, t + 0.08);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(0.1, t + 0.008);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    n.connect(lp); lp.connect(ng); ng.connect(this.master);
  }

  jellyWobble() {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;

    // 놓았을 때 지글지글 흔들리는 보잉
    [0, 1].forEach((i) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      const f = (150 + i * 88) * (0.94 + Math.random() * 0.12);
      const st = t + i * 0.03;
      o.frequency.setValueAtTime(f, st);
      o.frequency.exponentialRampToValueAtTime(f * 1.22, st + 0.06);
      o.frequency.exponentialRampToValueAtTime(f * 0.96, st + 0.3);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, st);
      g.gain.exponentialRampToValueAtTime(i ? 0.09 : 0.17, st + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.34);
      o.connect(g); g.connect(this.master); g.connect(this.revSend);
      o.start(st); o.stop(st + 0.36);
    });
  }

  /* ── UI ───────────────────────────────────────────── */
  uiTap() {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(880, t);
    o.frequency.exponentialRampToValueAtTime(1320, t + 0.05);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.07, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + 0.1);
  }

  uiPop() {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(420, t);
    o.frequency.exponentialRampToValueAtTime(900, t + 0.07);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.13, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g); g.connect(this.master); g.connect(this.revSend);
    o.start(t); o.stop(t + 0.18);
  }

  /** 신규 방문 시 한 번 재생되는 부드러운 웰컴 톤 */
  welcome() {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const g = ctx.createGain();
      const st = t + i * 0.09;
      g.gain.setValueAtTime(0.0001, st);
      g.gain.exponentialRampToValueAtTime(0.06, st + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.6);
      o.connect(g); g.connect(this.master); g.connect(this.revSend);
      o.start(st); o.stop(st + 0.65);
    });
  }
}

export const audio = new AudioEngine();
