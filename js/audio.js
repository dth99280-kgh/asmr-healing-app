/* audio.js — Web Audio API 실시간 합성 ASMR 엔진 (외부 오디오 파일 없음) */

/* ══════════════════════════════════════════════════════════
   v1.3.8 — 사운드 테마 4종
   합성 파라미터(오실레이터 종류 · 필터 주파수 · 감쇠 · 리버브 양)를
   프리셋 하나로 묶어 앱 전체 효과음의 톤을 바꾼다.
   ══════════════════════════════════════════════════════════ */
export const SOUND_THEMES = [
  {
    id: 'soft', name: '부드러운', sub: '포근한 기본 톤',
    osc: 'sine', wave: { sine: 'sine', triangle: 'sine', square: 'triangle', sawtooth: 'triangle' },
    low: 90, lowGain: 1.5, mid: 900, midGain: 1.0, high: 5200, highGain: -1.5,
    lp: 11000, decay: 1.00, reverb: 0.16, drive: 0.10,
  },
  {
    id: 'clear', name: '맑은', sub: '또랑또랑한 톤',
    osc: 'sine', wave: { sine: 'sine', triangle: 'triangle', square: 'square', sawtooth: 'sawtooth' },
    low: 70, lowGain: -0.5, mid: 1600, midGain: 0.8, high: 6000, highGain: 3.6,
    lp: 15000, decay: 0.70, reverb: 0.12, drive: 0.03,
  },
  {
    id: 'heavy', name: '묵직', sub: '낮고 깊은 톤',
    osc: 'sine', wave: { sine: 'sine', triangle: 'triangle', square: 'sawtooth', sawtooth: 'sawtooth' },
    low: 180, lowGain: 4.6, mid: 520, midGain: 0.6, high: 4200, highGain: -3.2,
    lp: 7200, decay: 1.55, reverb: 0.22, drive: 0.30,
  },
  {
    id: 'round', name: '동글동글', sub: '말랑한 중역 톤',
    osc: 'triangle', wave: { sine: 'sine', triangle: 'triangle', square: 'triangle', sawtooth: 'triangle' },
    low: 120, lowGain: 2.4, mid: 800, midGain: 2.8, high: 4800, highGain: -0.6,
    lp: 9600, decay: 1.20, reverb: 0.27, drive: 0.16,
  },
];

export function soundThemeById(id) {
  return SOUND_THEMES.find((t) => t.id === id) || SOUND_THEMES[0];
}

/* ══════════════════════════════════════════════════
   v1.4.0 — 토이별 효과음 레벨 맞춤
   합성음마다 게인 총합이 달라 토이를 바꿀 때 소리 크기가 튄다.
   대표 음의 실측 피크를 목표(-15dBFS)에 맞추는 트림을 버스에 건다.
   아래 값은 renderPeaks() 오프라인 렌더로 잰 실측 기준이다.
   ══════════════════════════════════════════════════ */
export const TOY_TRIM = {
  squishy: 0.85,
  wax: 1.58,
  keycap: 9.9,
  slime: 2.62,
  popit: 4.66,
  soap: 2.99,
  bubble: 6.62,
  sand: 11.88,
  jelly: 2.23,
};

/** 토이별 대표 효과음 — 레벨 측정과 회귀 확인에 같은 정의를 쓴다 */
export const TOY_SOUNDS = {
  squishy: (e) => e.squishPress(),
  wax: (e) => e.waxCrack(1),
  keycap: (e) => e.keyDown('blue'),
  slime: (e) => e.slimePull(),
  popit: (e) => e.popitPop(1),
  soap: (e) => e.soapSlice(),
  bubble: (e) => e.bubblePop(),
  sand: (e) => e.sandCarve(),
  jelly: (e) => e.jellySquish(),
};

export function toyTrim(type) {
  const v = TOY_TRIM[type];
  return Number.isFinite(v) && v > 0 ? v : 1;
}

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.bus = null;
    this.toy = null;
    this.offline = false;
    this.revSend = null;
    this.conv = null;
    this.noiseBuf = null;
    this.tone = null;                 // 마스터 톤 체인 (v1.3.8)
    this.theme = 'soft';
    this.themeParams = SOUND_THEMES[0];
    this.previewCount = 0;
    this._impulseKey = '';
    this.volume = 0.75;
    this.enabled = true;
    this.unlocked = false;
    /* v1.8.3 — 짧은 소리 동시 발화 제한(연타 때 보이스가 쌓여 버벅이지 않게) */
    this._voiceLog = new Map();
    this.voiceDrops = 0;
    this.voicePeak = 0;
  }

  /* ── 준비 ───────────────────────────────────────── */
  ensure() {
    if (this.ctx) {
      if (!this.offline && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return this.ctx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      const ctx = new AC({ latencyHint: 'interactive' });
      this.ctx = ctx;
      this._createChain(ctx);
      if (!this.offline && ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    } catch (e) {
      return null;
    }
  }

  /* v1.4.0 — 노드 체인을 분리해 오프라인 렌더(레벨 측정)에서도 같은 체인을 쓴다.
     소리 → bus(토이별 트림) → master(볼륨) → drive → EQ → lowpass → 컴프레서 → 리미터 → 출력 */
  _createChain(ctx) {
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 22;
    comp.ratio.value = 3.2;
    comp.attack.value = 0.004;
    comp.release.value = 0.22;

    /* v1.4.0 — 연타로 피크가 겹칠 때 0dBFS를 넘지 않게 받는 안전 리미터 */
    const lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -3;
    lim.knee.value = 0;
    lim.ratio.value = 20;
    lim.attack.value = 0.001;
    lim.release.value = 0.12;

    const master = ctx.createGain();
    master.gain.value = this.enabled ? this.volume : 0;
    this.master = master;

    /* v1.4.0 — 토이별 레벨 트림 버스 (토이마다 피크 편차를 ±2dB 안으로) */
    const bus = ctx.createGain();
    bus.gain.value = toyTrim(this.toy);
    this.bus = bus;

    const T = this.themeParams;
    const drive = ctx.createWaveShaper();
    drive.curve = this._driveCurve(T.drive);
    drive.oversample = '2x';
    const low = ctx.createBiquadFilter();
    low.type = 'lowshelf';
    low.frequency.value = T.low;
    low.gain.value = T.lowGain;
    const mid = ctx.createBiquadFilter();
    mid.type = 'peaking';
    mid.frequency.value = T.mid;
    mid.Q.value = 1.1;
    mid.gain.value = T.midGain;
    const high = ctx.createBiquadFilter();
    high.type = 'highshelf';
    high.frequency.value = T.high;
    high.gain.value = T.highGain;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = T.lp;
    lp.Q.value = 0.6;

    bus.connect(master);
    master.connect(drive);
    drive.connect(low);
    low.connect(mid);
    mid.connect(high);
    high.connect(lp);
    lp.connect(comp);
    comp.connect(lim);
    lim.connect(ctx.destination);
    this.tone = { drive, low, mid, high, lp, comp, lim };

    // 짧은 공간감(리버브) 버스 — 노이즈 임펄스로 생성 (감쇠·양은 테마가 정한다)
    const conv = ctx.createConvolver();
    conv.buffer = this._impulse(0.55 * T.decay, 2.6);
    this._impulseKey = `${T.decay}`;
    const wet = ctx.createGain();
    wet.gain.value = T.reverb;
    wet.connect(conv);
    conv.connect(bus);
    this.revSend = wet;
    this.conv = conv;

    this.noiseBuf = this._noise(2.2);
    return ctx;
  }

  /* ── v1.4.0 — 토이별 레벨 트림 ───────────────────── */
  setToy(type) {
    this.toy = type || null;
    if (this.bus) {
      const g = toyTrim(this.toy);
      try { this.bus.gain.setTargetAtTime(g, this.ctx.currentTime, 0.02); } catch (e) { this.bus.gain.value = g; }
    }
    return this.toy;
  }

  /** 토이별 대표 효과음의 오프라인 렌더 피크·단기 RMS(dBFS) — 디테일 패스 검증용 */
  async renderPeaks(types = Object.keys(TOY_TRIM), { dur = 0.9, sampleRate = 22050, winMs = 40, runs = 3 } = {}) {
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OAC) return null;
    const out = {};
    for (const type of types) {
      const fn = TOY_SOUNDS[type];
      if (!fn) continue;
      let peakDb = 0;
      let rmsDb = 0;
      const N = Math.max(1, runs);
      for (let r = 0; r < N; r++) {
        const off = new OAC(1, Math.ceil(sampleRate * dur), sampleRate);
        const e = new AudioEngine();
        e.offline = true;
        e.ctx = off;
        e.volume = this.volume;
        e.theme = this.theme;
        e.themeParams = this.themeParams;
        e.toy = type;
        e._createChain(off);
        fn(e);
        const buf = await off.startRendering();
        const d = buf.getChannelData(0);
        let peak = 0;
        for (let i = 0; i < d.length; i++) {
          const v = d[i] < 0 ? -d[i] : d[i];
          if (v > peak) peak = v;
        }
        peakDb += 20 * Math.log10(Math.max(1e-6, peak)) / N;
        /* 단기(40ms) RMS의 최대 — 피크보다 '들리는 크기'에 가깝게 맞추기 위한 값 */
        const win = Math.max(1, Math.round(sampleRate * winMs / 1000));
        let rms = 0;
        for (let s = 0; s + win <= d.length; s += win) {
          let acc = 0;
          for (let i = s; i < s + win; i++) acc += d[i] * d[i];
          const q = Math.sqrt(acc / win);
          if (q > rms) rms = q;
        }
        rmsDb += 20 * Math.log10(Math.max(1e-6, rms)) / N;
      }
      out[type] = {
        peak: Math.round(peakDb * 10) / 10,
        rms: Math.round(rmsDb * 10) / 10,
      };
    }
    return out;
  }

  /** 연타 클리핑 검사 — 대표 음을 같은 시점에 여러 번 겹쳐 렌더한 피크(dBFS) */
  async renderBurstPeak(type = 'wax', repeats = 10, { dur = 1.2, sampleRate = 22050 } = {}) {
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const fn = TOY_SOUNDS[type];
    if (!OAC || !fn) return null;
    const off = new OAC(1, Math.ceil(sampleRate * dur), sampleRate);
    const e = new AudioEngine();
    e.offline = true;
    e.ctx = off;
    e.volume = this.volume;
    e.theme = this.theme;
    e.themeParams = this.themeParams;
    e.toy = type;
    e._createChain(off);
    for (let i = 0; i < repeats; i++) fn(e);
    const buf = await off.startRendering();
    const d = buf.getChannelData(0);
    let peak = 0;
    for (let i = 0; i < d.length; i++) {
      const v = d[i] < 0 ? -d[i] : d[i];
      if (v > peak) peak = v;
    }
    return { dBFS: Math.round(20 * Math.log10(Math.max(1e-6, peak)) * 10) / 10, repeats };
  }

  unlock() {
    const ctx = this.ensure();
    if (ctx && ctx.state === 'running') this.unlocked = true;
  }

  /* ── v1.3.8 사운드 테마 ───────────────────────────── */

  /** 소프트 클리핑 커브 — 테마의 drive 만큼 배음을 더한다 */
  _driveCurve(drive = 0) {
    const n = 1024;
    const k = 1 + Math.max(0, Math.min(1, drive)) * 7;
    const norm = Math.tanh(k);
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      curve[i] = Math.tanh(x * k) / norm;
    }
    return curve;
  }

  /** 테마 선택 — 저장은 호출한 쪽(store)이 맡고, 여기서는 소리만 바꾼다 */
  setSoundTheme(id) {
    const T = soundThemeById(id);
    this.theme = T.id;
    this.themeParams = T;
    if (this.ctx && this.tone) {
      const now = this.ctx.currentTime;
      const set = (p, v, tc = 0.03) => { try { p.setTargetAtTime(v, now, tc); } catch (e) { p.value = v; } };
      set(this.tone.low.frequency, T.low);
      set(this.tone.low.gain, T.lowGain);
      set(this.tone.mid.frequency, T.mid);
      set(this.tone.mid.gain, T.midGain);
      set(this.tone.high.frequency, T.high);
      set(this.tone.high.gain, T.highGain);
      set(this.tone.lp.frequency, T.lp);
      set(this.tone.drive.curve, this._driveCurve(T.drive));
      if (this.revSend) set(this.revSend.gain, T.reverb);
      if (this.conv && this._impulseKey !== `${T.decay}`) {
        this.conv.buffer = this._impulse(0.55 * T.decay, 2.6);
        this._impulseKey = `${T.decay}`;
      }
    }
    return T;
  }

  /** 검증·표시용 — 지금 실제로 걸려 있는 톤 값 */
  soundTheme() {
    const T = this.themeParams;
    const t = this.tone;
    return {
      id: this.theme,
      name: T.name,
      themeCount: SOUND_THEMES.length,
      osc: T.osc,
      preset: { low: T.low, lowGain: T.lowGain, mid: T.mid, midGain: T.midGain,
        high: T.high, highGain: T.highGain, lp: T.lp, decay: T.decay, reverb: T.reverb, drive: T.drive },
      applied: t ? {
        lowGain: Math.round(t.low.gain.value * 10) / 10,
        midGain: Math.round(t.mid.gain.value * 10) / 10,
        highGain: Math.round(t.high.gain.value * 10) / 10,
        lp: Math.round(t.lp.frequency.value),
        reverbGain: this.revSend ? Math.round(this.revSend.gain.value * 1000) / 1000 : null,
        impulse: this._impulseKey,
        curve: !!(t.drive.curve && t.drive.curve.length),
      } : null,
      previews: this.previewCount,
      unlocked: this.unlocked,
    };
  }

  /** 미리듣기 — 짧은 3음(도·미·솔)과 톡 소리. 지금 선택된 테마는 건드리지 않고
      그 테마의 파형·필터로만 별도 체인을 만들어 들려준다. */
  previewTheme(id) {
    const T = soundThemeById(id);
    this.previewCount += 1;
    const ctx = this._ready();
    if (!ctx) return T.id;
    const t = ctx.currentTime;

    // 미리듣기 전용 톤 체인
    const out = ctx.createGain();
    out.gain.value = 0.85;
    const low = ctx.createBiquadFilter();
    low.type = 'lowshelf'; low.frequency.value = T.low; low.gain.value = T.lowGain;
    const mid = ctx.createBiquadFilter();
    mid.type = 'peaking'; mid.frequency.value = T.mid; mid.Q.value = 1.1; mid.gain.value = T.midGain;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = T.lp; lp.Q.value = 0.6;
    out.connect(low); low.connect(mid); mid.connect(lp); lp.connect(this.master); /* 프리뷰는 트림 제외 */

    [523.25, 659.25, 783.99].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = T.osc;
      const g = ctx.createGain();
      const st = t + i * 0.11;
      o.frequency.setValueAtTime(f, st);
      g.gain.setValueAtTime(0.0001, st);
      g.gain.exponentialRampToValueAtTime(0.12, st + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.42 * T.decay);
      o.connect(g); g.connect(out);
      o.start(st); o.stop(st + 0.45 * T.decay + 0.05);
    });
    // 짧은 톡 — 테마의 필터를 따라간다
    const n = this._noiseSrc(t, 0.06);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = Math.min(T.lp * 0.6, 5200);
    bp.Q.value = 3.2;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(0.11, t + 0.004);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    n.connect(bp); bp.connect(ng); ng.connect(out);
    return T.id;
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
    if (!this.offline && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  /* v1.8.3 — 짧은 효과음 하나가 동시에 몇 개까지 울릴지 제한한다.
     gap: 같은 소리를 이 간격(ms) 안에 또 요청하면 생략(중복 방지)
     max: 최근 400ms 안에 이미 이만큼 울렸으면 생략 */
  _allowVoice(key, gap = 0, max = 99) {
    if (!this.ctx) return true;
    const now = this.ctx.currentTime * 1000;
    let log = this._voiceLog.get(key);
    if (!log) { log = []; this._voiceLog.set(key, log); }
    while (log.length && now - log[0] > 400) log.shift();
    if (log.length >= max) { this.voiceDrops++; return false; }
    if (gap && log.length && now - log[log.length - 1] < gap) { this.voiceDrops++; return false; }
    log.push(now);
    if (log.length > this.voicePeak) this.voicePeak = log.length;
    return true;
  }

  voiceStats() {
    const out = {};
    this._voiceLog.forEach((v, k) => { if (v.length) out[k] = v.length; });
    return { active: out, drops: this.voiceDrops, peak: this.voicePeak };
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
    pan.connect(this.bus);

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
    o.connect(og); og.connect(this.bus); og.connect(this.revSend);
    o.start(t); o.stop(t + 0.21);

    // 아주 짧은 "쫀" 텍스처
    const c = this._noiseSrc(t, 0.06);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 5;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.0001, t);
    cg.gain.exponentialRampToValueAtTime(0.12, t + 0.005);
    cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
    c.connect(bp); bp.connect(cg); cg.connect(this.bus);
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
    pan.connect(this.bus);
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
    o.connect(g); g.connect(this.bus); g.connect(this.revSend);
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
    n.connect(lp); lp.connect(ng); ng.connect(this.bus);
  }

  /* ── 왁뿌볼 ───────────────────────────────────────── */
  waxCrack(power = 1) {
    const ctx = this._ready(); if (!ctx) return;
    /* v1.8.3 — 연타 때 같은 균열 소리가 400ms 안에 5개를 넘거나 30ms 안에 겹치면 생략 */
    if (!this._allowVoice('waxCrack', 30, 5)) return;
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
    pan.connect(this.bus);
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
    o.connect(og); og.connect(this.bus);
    o.start(t); o.stop(t + 0.07);
  }

  waxScrape() {
    const ctx = this._ready(); if (!ctx) return;
    if (!this._allowVoice('waxScrape', 40, 4)) return;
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
    n.connect(bp); bp.connect(g); g.connect(this.bus);
  }

  /* ── v1.8.4 섀도우 굽기 — 눌린 가루(뽀득) · 브러시로 쓸기(보드랍게) ───── */
  shadowTamp(power = 1) {
    const ctx = this._ready(); if (!ctx) return;
    if (!this._allowVoice('shadowTamp', 30, 4)) return;
    const t = ctx.currentTime;
    // 낮게 톡 눌리는 몸통
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(210 + Math.random() * 60, t);
    o.frequency.exponentialRampToValueAtTime(96, t + 0.09);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.12 * power, t + 0.006);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    o.connect(og); og.connect(this.bus);
    o.start(t); o.stop(t + 0.13);
    // 가루가 눌리는 보드라운 소리
    const n = this._noiseSrc(t, 0.12);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1400 + Math.random() * 500, t);
    lp.frequency.exponentialRampToValueAtTime(520, t + 0.1);
    lp.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.11 * power, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    n.connect(lp); lp.connect(g);
    const pan = this._pan(g, (Math.random() - 0.5) * 0.4);
    pan.connect(this.bus);
    pan.connect(this.revSend);
  }

  shadowBrush(power = 1) {
    const ctx = this._ready(); if (!ctx) return;
    if (!this._allowVoice('shadowBrush', 40, 4)) return;
    const t = ctx.currentTime;
    const dur = 0.20;
    const n = this._noiseSrc(t, dur);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1500 + Math.random() * 500, t);
    bp.frequency.linearRampToValueAtTime(2400 + Math.random() * 600, t + dur * 0.6);
    bp.frequency.linearRampToValueAtTime(1300, t + dur);
    bp.Q.value = 1.1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.070 * power, t + 0.035);   // 부드러운 시작 — 브러시가 지나가는 결
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(bp); bp.connect(g);
    const pan = this._pan(g, (Math.random() - 0.5) * 0.5);
    pan.connect(this.bus);
    pan.connect(this.revSend);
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
    n.connect(hp); hp.connect(g); g.connect(this.bus); g.connect(this.revSend);

    // 낮은 울림
    const b = ctx.createOscillator();
    b.type = 'sine';
    b.frequency.setValueAtTime(150, t);
    b.frequency.exponentialRampToValueAtTime(58, t + 0.35);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.0001, t);
    bg.gain.exponentialRampToValueAtTime(0.42, t + 0.01);
    bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    b.connect(bg); bg.connect(this.bus);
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
      pan.connect(this.bus); pan.connect(this.revSend);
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
    o.connect(g); g.connect(this.bus); g.connect(this.revSend);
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
      n.connect(bp); bp.connect(g); g.connect(this.bus);

      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.setValueAtTime(r(1900, 2300), t + 0.002);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, t + 0.002);
      og.gain.exponentialRampToValueAtTime(0.075, t + 0.004);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200;
      o.connect(lp); lp.connect(og); og.connect(this.bus);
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
      n.connect(lp); lp.connect(g); g.connect(this.bus); g.connect(this.revSend);

      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(r(170, 205), t);
      o.frequency.exponentialRampToValueAtTime(110, t + 0.08);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, t);
      og.gain.exponentialRampToValueAtTime(0.22, t + 0.012);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      o.connect(og); og.connect(this.bus);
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
      n.connect(bp); bp.connect(g); g.connect(this.bus); g.connect(this.revSend);

      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(r(230, 270), t);
      o.frequency.exponentialRampToValueAtTime(140, t + 0.09);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, t);
      og.gain.exponentialRampToValueAtTime(0.18, t + 0.008);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      o.connect(og); og.connect(this.bus);
      o.start(t); o.stop(t + 0.12);
    } else if (type === 'tactile') {
      // v1.5.0 3단계 — 택타일: 뚜렷한 범프가 "도각" 하고 걸리는 소리
      // 좁은 밴드의 크랙(범프) + 낮게 깔리는 묵직한 몸통 + 아주 짧은 금속 틱
      const n = this._noiseSrc(t, 0.11);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = r(2400, 3000); bp.Q.value = 4.5;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.32, t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
      n.connect(bp); bp.connect(g); g.connect(this.bus); g.connect(this.revSend);

      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(r(185, 215), t);
      o.frequency.exponentialRampToValueAtTime(126, t + 0.1);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, t);
      og.gain.exponentialRampToValueAtTime(0.24, t + 0.006);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      o.connect(og); og.connect(this.bus);
      o.start(t); o.stop(t + 0.12);

      const k = ctx.createOscillator();
      k.type = 'square';
      k.frequency.setValueAtTime(r(1150, 1320), t + 0.008);
      const kg = ctx.createGain();
      kg.gain.setValueAtTime(0.0001, t + 0.008);
      kg.gain.exponentialRampToValueAtTime(0.05, t + 0.01);
      kg.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
      k.connect(kg); kg.connect(this.bus);
      k.start(t + 0.008); k.stop(t + 0.04);
    } else if (type === 'pebble') {
      // v1.5.0 3단계 — 조약돌: 맑고 둥근 "또각". 높은 톡 + 짧은 유리 배음, 낮은 몸통은 얇게
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(r(1750, 1950), t);
      o.frequency.exponentialRampToValueAtTime(980, t + 0.045);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, t);
      og.gain.exponentialRampToValueAtTime(0.3, t + 0.0025);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
      o.connect(og); og.connect(this.bus); og.connect(this.revSend);
      o.start(t); o.stop(t + 0.07);

      const n = this._noiseSrc(t, 0.07);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = r(3600, 4400);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.19, t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
      n.connect(hp); hp.connect(g); g.connect(this.bus);

      const b = ctx.createOscillator();
      b.type = 'sine';
      b.frequency.setValueAtTime(r(320, 360), t);
      b.frequency.exponentialRampToValueAtTime(220, t + 0.06);
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(0.0001, t);
      bg.gain.exponentialRampToValueAtTime(0.13, t + 0.005);
      bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
      b.connect(bg); bg.connect(this.bus);
      b.start(t); b.stop(t + 0.08);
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
      o.connect(og); og.connect(this.bus); og.connect(this.revSend);
      o.start(t); o.stop(t + 0.26);

      const n = this._noiseSrc(t, 0.2);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 620;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.24, t + 0.016);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
      n.connect(lp); lp.connect(g); g.connect(this.bus); g.connect(this.revSend);
    }
  }

  keyUp(type) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const r = (a, b) => a + Math.random() * (b - a);
    const light = type === 'blue' || type === 'brown' || type === 'tactile' || type === 'pebble';

    const n = this._noiseSrc(t, 0.08);
    const f = ctx.createBiquadFilter();
    f.type = light ? 'highpass' : 'lowpass';
    f.frequency.value = light ? r(2600, 3600) : r(700, 1000);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(light ? 0.14 : 0.11, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
    n.connect(f); f.connect(g); g.connect(this.bus);

    if (light) {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(r(1500, 2100), t);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, t);
      og.gain.exponentialRampToValueAtTime(0.045, t + 0.003);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
      o.connect(og); og.connect(this.bus);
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
    pan.connect(this.bus); pan.connect(this.revSend);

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
    o.connect(lp); lp.connect(og); og.connect(this.bus);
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
    n.connect(hp); hp.connect(g); g.connect(this.bus); g.connect(this.revSend);

    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(430 + Math.random() * 120, t);
    o.frequency.exponentialRampToValueAtTime(130, t + 0.09);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.17, t + 0.006);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(og); og.connect(this.bus); og.connect(this.revSend);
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
      pan.connect(this.bus); pan.connect(this.revSend);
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
    pan.connect(this.bus);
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
    pan.connect(this.bus); pan.connect(this.revSend);
    o.start(t); o.stop(t + 0.12);

    // 실리콘 튕기는 클릭
    const n = this._noiseSrc(t, 0.04);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 2400 + Math.random() * 1200; bp.Q.value = 4;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(0.14, t + 0.002);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
    n.connect(bp); bp.connect(ng); ng.connect(this.bus);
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
    pan.connect(this.bus); pan.connect(this.revSend);
    o.start(t); o.stop(t + 0.09);

    const n = this._noiseSrc(t, 0.03);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 2600;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(0.1, t + 0.002);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.026);
    n.connect(hp); hp.connect(ng); ng.connect(this.bus);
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
    pan.connect(this.bus); pan.connect(this.revSend);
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
    n.connect(bp); bp.connect(g); g.connect(this.bus);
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
    pan.connect(this.bus);

    // 낮게 깔리는 모래 울림
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 380;
    const lpg = ctx.createGain();
    lpg.gain.setValueAtTime(0.0001, t);
    lpg.gain.exponentialRampToValueAtTime(0.045, t + 0.02);
    lpg.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    n.connect(lp); lp.connect(lpg); lpg.connect(this.bus);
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
    pan.connect(this.bus);

    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(124, t);
    o.frequency.exponentialRampToValueAtTime(76, t + 0.42);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.028 * power, t + 0.03);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    o.connect(og); og.connect(this.bus);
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
    o.connect(g); g.connect(this.bus); g.connect(this.revSend);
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
    n.connect(lp); lp.connect(ng); ng.connect(this.bus);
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
      o.connect(g); g.connect(this.bus); g.connect(this.revSend);
      o.start(st); o.stop(st + 0.36);
    });
  }

  /* ══════════════════════════════════════════════════════
     v1.5.0 3단계 — 도파민존 소리
     피젯보드: 스위치 찰칵 · 돌림쇠 틱 · 지퍼 쓱 · 팝 버튼 퐁 · 회전 휠 드르륵
     철판 아이스크림: 사각사각 긁기 · 말린 롤이 떨어지는 톡
     ══════════════════════════════════════════════════════ */
  fidgetSwitch(on = true) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const r = (a, b) => a + Math.random() * (b - a);
    // 플라스틱 로커가 넘어가는 두 마디 — 켤 때는 조금 높게, 끌 때는 낮게
    const base = on ? 1 : 0.82;
    const n = this._noiseSrc(t, 0.05);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = r(2300, 2800) * base; bp.Q.value = 3.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.26, t + 0.0018);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
    n.connect(bp); bp.connect(g); g.connect(this.bus);

    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(r(760, 860) * base, t + 0.012);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t + 0.012);
    og.gain.exponentialRampToValueAtTime(0.075, t + 0.014);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
    o.connect(og); og.connect(this.bus);
    o.start(t + 0.012); o.stop(t + 0.05);
  }

  fidgetTick(power = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const r = (a, b) => a + Math.random() * (b - a);
    const P = Math.max(0.3, Math.min(1.4, Number(power) || 1));
    // 12노치 톱니가 하나 넘어가는 아주 짧은 틱
    const n = this._noiseSrc(t, 0.03);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = r(2400, 3200);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16 * P, t + 0.0012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.018);
    n.connect(hp); hp.connect(g); g.connect(this.bus);

    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(r(1250, 1550), t);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.055 * P, t + 0.0015);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.024);
    o.connect(og); og.connect(this.bus);
    o.start(t); o.stop(t + 0.03);
  }

  fidgetZip(speed = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const P = Math.max(0.35, Math.min(1.5, Number(speed) || 1));
    // 지퍼 이빨이 맞물리며 지나가는 "쓱" — 밴드패스가 위로 미끄러진다
    const n = this._noiseSrc(t, 0.13);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.Q.value = 1.6;
    bp.frequency.setValueAtTime(900 + 500 * P, t);
    bp.frequency.exponentialRampToValueAtTime(1900 + 900 * P, t + 0.1);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.1 * P, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    n.connect(bp); bp.connect(g);
    const p = this._pan(g, (Math.random() - 0.5) * 0.5);
    p.connect(this.bus);
  }

  fidgetPress() {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    // 실리콘 돔이 안으로 오므라드는 낮은 "꾹"
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(240, t);
    o.frequency.exponentialRampToValueAtTime(150, t + 0.08);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    o.connect(g); g.connect(this.bus); g.connect(this.revSend);
    o.start(t); o.stop(t + 0.11);
  }

  fidgetPop() {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    // 손을 떼면 돔이 튀어 오르는 "퐁"
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(430, t);
    o.frequency.exponentialRampToValueAtTime(150, t + 0.05);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.24, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    o.connect(g); g.connect(this.bus); g.connect(this.revSend);
    o.start(t); o.stop(t + 0.1);

    const n = this._noiseSrc(t, 0.04);
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(0.09, t + 0.002);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
    n.connect(hp); hp.connect(ng); ng.connect(this.bus);
  }

  fidgetSpin(speed = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const P = Math.max(0.25, Math.min(1.6, Number(speed) || 1));
    // 날개가 공기를 가르며 드르륵 — 낮게 깔리는 밴드 노이즈가 천천히 내려간다
    const n = this._noiseSrc(t, 0.5);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.Q.value = 0.9;
    bp.frequency.setValueAtTime(520 + 420 * P, t);
    bp.frequency.exponentialRampToValueAtTime(240, t + 0.46);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.09 * P, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.48);
    n.connect(bp); bp.connect(g); g.connect(this.bus);
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(96 + 30 * P, t);
    o.frequency.exponentialRampToValueAtTime(58, t + 0.4);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.07 * P, t + 0.02);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    o.connect(og); og.connect(this.bus);
    o.start(t); o.stop(t + 0.45);
  }

  /* ── v1.6.2 피젯보드 신규 5종 ───────────────────────── */
  /* 팝튜브 — 주름이 톡톡 튀어나오는 짧은 팝 여러 개 */
  fidgetTubePop(n = 1, power = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const r = (a, b) => a + Math.random() * (b - a);
    const P = Math.max(0.3, Math.min(1.4, Number(power) || 1));
    const count = Math.max(1, Math.min(4, Math.round(n) || 1));
    for (let i = 0; i < count; i++) {
      const st = t + i * r(0.005, 0.014);
      const o = ctx.createOscillator();
      o.type = 'sine';
      const f0 = r(540, 780) * (1 - i * 0.07);
      o.frequency.setValueAtTime(f0, st);
      o.frequency.exponentialRampToValueAtTime(Math.max(150, f0 * 0.34), st + 0.036);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, st);
      g.gain.exponentialRampToValueAtTime(0.19 * P, st + 0.0025);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.046);
      o.connect(g); g.connect(this.bus);
      o.start(st); o.stop(st + 0.055);

      const nz = this._noiseSrc(st, 0.02);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = r(1700, 2600);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, st);
      ng.gain.exponentialRampToValueAtTime(0.085 * P, st + 0.0018);
      ng.gain.exponentialRampToValueAtTime(0.0001, st + 0.022);
      nz.connect(hp); hp.connect(ng); ng.connect(this.bus);
    }
  }

  /* 스팽글 — 마른 천이 살랑 뒤집히는 소리 */
  fidgetSequin(power = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const r = (a, b) => a + Math.random() * (b - a);
    const P = Math.max(0.3, Math.min(1.4, Number(power) || 1));
    for (let i = 0; i < 3; i++) {
      const st = t + i * r(0.01, 0.032);
      const nz = this._noiseSrc(st, 0.07);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.Q.value = r(2.6, 5.5);
      bp.frequency.setValueAtTime(r(3800, 6800), st);
      bp.frequency.exponentialRampToValueAtTime(r(5200, 8200), st + 0.05);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, st);
      g.gain.exponentialRampToValueAtTime(0.055 * P * r(0.7, 1), st + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.065);
      nz.connect(bp); bp.connect(g);
      const p = this._pan(g, (Math.random() - 0.5) * 0.6);
      p.connect(this.bus);
    }
  }

  /* 자석 볼 — 금속이 자석에 달라붙는 "철컥" */
  fidgetMagnet(power = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const r = (a, b) => a + Math.random() * (b - a);
    const P = Math.max(0.3, Math.min(1.4, Number(power) || 1));
    // 딱 — 첫 부딪힘
    const nz = this._noiseSrc(t, 0.05);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = r(2600, 3400); bp.Q.value = 4.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.2 * P, t + 0.0015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
    nz.connect(bp); bp.connect(g); g.connect(this.bus);
    // 챙 — 금속이 남기는 짧은 울림 두 개
    for (let i = 0; i < 2; i++) {
      const st = t + 0.004 + i * r(0.018, 0.03);
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(r(1750, 2300) * (1 - i * 0.12), st);
      o.frequency.exponentialRampToValueAtTime(r(900, 1200), st + 0.05);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, st);
      og.gain.exponentialRampToValueAtTime(0.075 * P, st + 0.002);
      og.gain.exponentialRampToValueAtTime(0.0001, st + 0.06);
      o.connect(og); og.connect(this.bus); og.connect(this.revSend);
      o.start(st); o.stop(st + 0.07);
    }
  }

  /* 스프링 — 당겼다 놓으면 보잉 하고 떨린다 */
  fidgetBoing(power = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const P = Math.max(0.3, Math.min(1.4, Number(power) || 1));
    const f0 = 150 + 90 * P;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(f0 * 1.35, t);
    o.frequency.exponentialRampToValueAtTime(f0, t + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.2 * P, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    // 떨림 — 주파수를 흔드는 LFO
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(17, t);
    lfo.frequency.exponentialRampToValueAtTime(6, t + 0.45);
    const lg = ctx.createGain();
    lg.gain.setValueAtTime(f0 * 0.16, t);
    lg.gain.exponentialRampToValueAtTime(f0 * 0.012, t + 0.45);
    lfo.connect(lg); lg.connect(o.frequency);
    o.connect(g); g.connect(this.bus); g.connect(this.revSend);
    o.start(t); o.stop(t + 0.52);
    lfo.start(t); lfo.stop(t + 0.5);
  }

  /* 톱니 기어 — 이가 맞물려 넘어가는 또각 (조금 낮고 단단하게) */
  fidgetGear(power = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const r = (a, b) => a + Math.random() * (b - a);
    const P = Math.max(0.3, Math.min(1.4, Number(power) || 1));
    const n = this._noiseSrc(t, 0.035);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = r(1500, 2100); bp.Q.value = 3.0;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.14 * P, t + 0.0013);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.024);
    n.connect(bp); bp.connect(g); g.connect(this.bus);
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(r(560, 700), t);
    o.frequency.exponentialRampToValueAtTime(r(300, 380), t + 0.03);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.05 * P, t + 0.0018);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
    o.connect(og); og.connect(this.bus);
    o.start(t); o.stop(t + 0.04);
  }

  iceScrape(power = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const r = (a, b) => a + Math.random() * (b - a);
    const P = Math.max(0.3, Math.min(1.4, Number(power) || 1));
    // 차가운 철판 위를 주걱으로 긁는 사각사각 — 짧은 알갱이 3~4개
    const grains = 3 + ((Math.random() * 2) | 0);
    for (let i = 0; i < grains; i++) {
      const st = t + i * r(0.012, 0.026);
      const n = this._noiseSrc(st, 0.05);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = r(2600, 4200); bp.Q.value = r(2.4, 4.2);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, st);
      g.gain.exponentialRampToValueAtTime(0.11 * P * r(0.6, 1), st + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, st + r(0.016, 0.032));
      n.connect(bp); bp.connect(g); g.connect(this.bus);
    }
    // 판이 울리는 얇은 금속 잔향
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(r(3200, 3900), t + 0.01);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t + 0.01);
    og.gain.exponentialRampToValueAtTime(0.022 * P, t + 0.015);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(og); og.connect(this.bus);
    o.start(t + 0.01); o.stop(t + 0.14);
  }

  iceRoll() {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    // 말린 롤이 접시에 톡 놓이는 소리
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(520, t);
    o.frequency.exponentialRampToValueAtTime(320, t + 0.06);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.11, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    o.connect(g); g.connect(this.bus); g.connect(this.revSend);
    o.start(t); o.stop(t + 0.09);
  }

  iceNewTray() {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    // 새 판이 얼어붙는 맑은 두 음
    [0, 1].forEach((i) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      const st = t + i * 0.1;
      o.frequency.setValueAtTime(i ? 780 : 620, st);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, st);
      g.gain.exponentialRampToValueAtTime(0.09, st + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.3);
      o.connect(g); g.connect(this.bus); g.connect(this.revSend);
      o.start(st); o.stop(st + 0.32);
    });
  }

  /* ── v1.6.0 도파민존 ④ 초코 구슬 ─────────────────── */
  /** 구슬이 초콜릿 판 위를 굴러가는 짧은 데굴 — 세기에 따라 밝기만 오른다 */
  chocoFlick(power = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const r = (a, b) => a + Math.random() * (b - a);
    const P = Math.max(0.2, Math.min(1.2, Number(power) || 0.6));
    const n = this._noiseSrc(t, 0.07);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = r(1400, 2400) + P * 900; bp.Q.value = r(1.2, 2.4);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.045 * P, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    n.connect(bp); bp.connect(g); g.connect(this.bus);
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(r(2600, 3400), t);
    o.frequency.exponentialRampToValueAtTime(r(1900, 2400), t + 0.05);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.016 * P, t + 0.004);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    o.connect(og); og.connect(this.bus);
    o.start(t); o.stop(t + 0.07);
  }

  /** 초콜릿에 금이 가는 아그작 — 짧고 바삭한 두어 알갱이 */
  chocoCrack(power = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const r = (a, b) => a + Math.random() * (b - a);
    const P = Math.max(0.3, Math.min(1.3, Number(power) || 0.8));
    for (let i = 0; i < 3; i++) {
      const st = t + i * r(0.008, 0.02);
      const n = this._noiseSrc(st, 0.05);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = r(2200, 3800); bp.Q.value = r(1.6, 3.2);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, st);
      g.gain.exponentialRampToValueAtTime(0.1 * P * r(0.7, 1), st + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, st + r(0.02, 0.04));
      n.connect(bp); bp.connect(g); g.connect(this.bus);
    }
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(r(760, 980), t);
    o.frequency.exponentialRampToValueAtTime(r(420, 520), t + 0.05);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.055 * P, t + 0.003);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    o.connect(og); og.connect(this.bus);
    o.start(t); o.stop(t + 0.08);
  }

  /** 초콜릿이 파삭 깨지는 소리 — 부스러기 잔향 + 낮은 툭 */
  chocoBreak(power = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const r = (a, b) => a + Math.random() * (b - a);
    const P = Math.max(0.35, Math.min(1.3, Number(power) || 0.9));
    const n = this._noiseSrc(t, 0.28);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = r(1100, 1700);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.24 * P, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    n.connect(hp); hp.connect(g); g.connect(this.bus); g.connect(this.revSend);
    for (let i = 0; i < 5; i++) {
      const st = t + 0.01 + Math.random() * 0.16;
      const n2 = this._noiseSrc(st, 0.03);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = r(2400, 4600); bp.Q.value = r(2, 4);
      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.0001, st);
      g2.gain.exponentialRampToValueAtTime(0.05 * P * r(0.5, 1), st + 0.002);
      g2.gain.exponentialRampToValueAtTime(0.0001, st + r(0.012, 0.03));
      n2.connect(bp); bp.connect(g2); g2.connect(this.bus);
    }
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(190, t);
    o.frequency.exponentialRampToValueAtTime(96, t + 0.11);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.13 * P, t + 0.005);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    o.connect(og); og.connect(this.bus);
    o.start(t); o.stop(t + 0.15);
  }

  /** 구슬이 쟁반 벽에 부딪히는 또각 */
  chocoBounce(power = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const P = Math.max(0.2, Math.min(1.2, Number(power) || 0.5));
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(620, t);
    o.frequency.exponentialRampToValueAtTime(380, t + 0.06);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.06 * P, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    o.connect(g); g.connect(this.bus); g.connect(this.revSend);
    o.start(t); o.stop(t + 0.09);
  }

  /** 한 판 다 깼을 때 — 세 음이 올라가는 종 */
  chocoDone() {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    [660, 880, 1180].forEach((f, i) => {
      const st = t + i * 0.09;
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, st);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, st);
      g.gain.exponentialRampToValueAtTime(0.1, st + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.34);
      o.connect(g); g.connect(this.bus); g.connect(this.revSend);
      o.start(st); o.stop(st + 0.36);
    });
  }

  /** 새 초콜릿 판이 깔리는 소리 — 낮은 두 음 */
  chocoNew() {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    [420, 560].forEach((f, i) => {
      const st = t + i * 0.1;
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, st);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, st);
      g.gain.exponentialRampToValueAtTime(0.08, st + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.28);
      o.connect(g); g.connect(this.bus); g.connect(this.revSend);
      o.start(st); o.stop(st + 0.3);
    });
  }

  /* ══════════════════════════════════════════════════════
     v1.7.0 — 도파민존 힐링 루프 3종 (바다·연못·불멍)
     손대지 않아도 들리는 아주 작은 소리 + 누를 때의 반응.
     ══════════════════════════════════════════════════════ */
  /** 파도가 밀려와 부서지는 소리 — 낮게 깔리는 노이즈 + 물러나는 숨 */
  seaSplash(power = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const P = Math.max(0.2, Math.min(1.6, Number(power) || 1));
    const n = this._noiseSrc(t, 0.7);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1100 * P, t);
    lp.frequency.exponentialRampToValueAtTime(420, t + 0.65);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16 * P, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.68);
    n.connect(lp); lp.connect(g); g.connect(this.bus); g.connect(this.revSend);
    // 밀려오는 물의 낮은 몸통
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(180, t);
    o.frequency.exponentialRampToValueAtTime(96, t + 0.5);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.06 * P, t + 0.06);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    o.connect(og); og.connect(this.bus);
    o.start(t); o.stop(t + 0.58);
  }

  /** 연못에 물방울이 톡 — 짧고 동그란 음이 아래로 떨어진다 */
  pondPlop(power = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const P = Math.max(0.2, Math.min(1.6, Number(power) || 1));
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(760, t);
    o.frequency.exponentialRampToValueAtTime(210, t + 0.11);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.13 * P, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g); g.connect(this.bus); g.connect(this.revSend);
    o.start(t); o.stop(t + 0.18);
    const n = this._noiseSrc(t, 0.06);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 1.6;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(0.05 * P, t + 0.004);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    n.connect(bp); bp.connect(ng); ng.connect(this.bus);
  }

  /** 물속에서 올라오는 작은 방울 */
  pondBubble(power = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const P = Math.max(0.2, Math.min(1.4, Number(power) || 1));
    for (let i = 0; i < 2; i++) {
      const st = t + i * 0.07;
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(280 + i * 120, st);
      o.frequency.exponentialRampToValueAtTime(620 + i * 160, st + 0.08);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, st);
      g.gain.exponentialRampToValueAtTime(0.06 * P, st + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.1);
      o.connect(g); g.connect(this.bus);
      o.start(st); o.stop(st + 0.12);
    }
  }

  /** 장작이 타닥 — 불규칙한 짧은 틱 세 개 */
  fireCrackle(power = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const P = Math.max(0.2, Math.min(1.6, Number(power) || 1));
    const r = (a, b) => a + Math.random() * (b - a);
    for (let i = 0; i < 3; i++) {
      const st = t + r(0, 0.11);
      const n = this._noiseSrc(st, 0.05);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = r(1200, 3200); bp.Q.value = r(2, 6);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, st);
      g.gain.exponentialRampToValueAtTime(0.09 * P * r(0.5, 1), st + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, st + r(0.015, 0.04));
      n.connect(bp); bp.connect(g); g.connect(this.bus);
    }
  }

  /** 불티가 튀는 아주 짧은 고음 */
  fireSpark(power = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const P = Math.max(0.2, Math.min(1.4, Number(power) || 1));
    const n = this._noiseSrc(t, 0.03);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 3000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.07 * P, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
    n.connect(hp); hp.connect(g); g.connect(this.bus);
  }

  /* ══════════════════════════════════════════════════════
     v1.7.0 — 도파민존 ASMR 4종 (마이크 · 귀 · 스킨 · 강아지)
     ══════════════════════════════════════════════════════ */
  /** 마이크 보풀을 긁는 드르륵 — 중고역 노이즈를 살짝 흔든다 */
  micScratch(power = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const P = Math.max(0.2, Math.min(1.6, Number(power) || 1));
    const dur = 0.10 + Math.random() * 0.06;
    const n = this._noiseSrc(t, dur);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1700 + Math.random() * 700, t);
    bp.frequency.linearRampToValueAtTime(2300 + Math.random() * 900, t + dur);
    bp.Q.value = 1.1;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 700;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.065 * P, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(bp); bp.connect(hp); hp.connect(g); g.connect(this.bus);
  }

  /** 귀를 면봉으로 보들보들 — 낮게 깔리는 부드러운 노이즈 */
  earRub(power = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const P = Math.max(0.2, Math.min(1.6, Number(power) || 1));
    const dur = 0.13 + Math.random() * 0.05;
    const n = this._noiseSrc(t, dur);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 900 + Math.random() * 340;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 620; bp.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.075 * P, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(lp); lp.connect(bp); bp.connect(g); g.connect(this.bus);
  }

  /** 귀지가 떨어지는 아주 작은 톡 */
  earPop(power = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const P = Math.max(0.2, Math.min(1.4, Number(power) || 1));
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(560, t);
    o.frequency.exponentialRampToValueAtTime(280, t + 0.05);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.06 * P, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    o.connect(g); g.connect(this.bus);
    o.start(t); o.stop(t + 0.08);
  }

  /** 크림이 미끌미끌 — 젖은 문지름 */
  skinRub(power = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const P = Math.max(0.2, Math.min(1.6, Number(power) || 1));
    const dur = 0.14 + Math.random() * 0.06;
    const n = this._noiseSrc(t, dur);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(950 + Math.random() * 250, t);
    bp.frequency.linearRampToValueAtTime(1500 + Math.random() * 300, t + dur);
    bp.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.07 * P, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(bp); bp.connect(g); g.connect(this.bus);
    // 미끄러지는 얇은 고음
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(1500 + Math.random() * 400, t);
    o.frequency.linearRampToValueAtTime(2100 + Math.random() * 400, t + dur);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.012 * P, t + 0.02);
    og.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(og); og.connect(this.bus); g.connect(this.revSend);
    o.start(t); o.stop(t + dur + 0.02);
  }

  /** 강아지 털을 쓰다듬는 복슬복슬 */
  dogPet(power = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const P = Math.max(0.2, Math.min(1.6, Number(power) || 1));
    const dur = 0.12 + Math.random() * 0.06;
    const n = this._noiseSrc(t, dur);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 700 + Math.random() * 380;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.08 * P, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(lp); lp.connect(g); g.connect(this.bus);
    // 기분 좋은 낮은 숨소리
    if (Math.random() > 0.72) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(220, t + 0.02);
      o.frequency.exponentialRampToValueAtTime(180, t + 0.18);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, t + 0.02);
      og.gain.exponentialRampToValueAtTime(0.035 * P, t + 0.06);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      o.connect(og); og.connect(this.bus);
      o.start(t + 0.02); o.stop(t + 0.24);
    }
  }

  /** 강아지가 아주 좋아할 때 — 올라가는 세 음 */
  dogHappy() {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    [440, 554.37, 659.25].forEach((f, i) => {
      const st = t + i * 0.11;
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, st);
      g.gain.exponentialRampToValueAtTime(0.075, st + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.34);
      o.connect(g); g.connect(this.bus); g.connect(this.revSend);
      o.start(st); o.stop(st + 0.36);
    });
  }

  /** ASMR 한 판 끝 — 맑은 두 음 */
  asmrDone() {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    [783.99, 1046.5].forEach((f, i) => {
      const st = t + i * 0.12;
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, st);
      g.gain.exponentialRampToValueAtTime(0.08, st + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.45);
      o.connect(g); g.connect(this.bus); g.connect(this.revSend);
      o.start(st); o.stop(st + 0.48);
    });
  }

  /* ══════════════════════════════════════════════════════
     v1.7.0 — 도파민존 미니게임 (말랑 업 · 말랑 플라이)
     ══════════════════════════════════════════════════════ */
  /** 초콜릿 블록에 착지 — 층이 높을수록 음이 올라간다 */
  upStep(n = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const f = 300 + Math.min(24, Math.max(0, Number(n) || 0)) * 26;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 1.6, t + 0.09);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.10, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g); g.connect(this.bus); g.connect(this.revSend);
    o.start(t); o.stop(t + 0.18);
    const nz = this._noiseSrc(t, 0.05);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 1.2;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(0.04, t + 0.004);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    nz.connect(bp); bp.connect(ng); ng.connect(this.bus);
  }

  /** 같은 블록에서 다시 튀는 가벼운 퐁 */
  upBounce(power = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const P = Math.max(0.2, Math.min(1.4, Number(power) || 1));
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(420, t);
    o.frequency.exponentialRampToValueAtTime(620, t + 0.07);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.055 * P, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    o.connect(g); g.connect(this.bus);
    o.start(t); o.stop(t + 0.12);
  }

  /** 아래로 떨어져 한 판 끝 — 내려가는 두 음 */
  upFall() {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    [0, 1].forEach((i) => {
      const st = t + i * 0.12;
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(i ? 330 : 440, st);
      o.frequency.exponentialRampToValueAtTime(i ? 180 : 260, st + 0.24);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, st);
      g.gain.exponentialRampToValueAtTime(0.085, st + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.32);
      o.connect(g); g.connect(this.bus); g.connect(this.revSend);
      o.start(st); o.stop(st + 0.36);
    });
  }

  /** 날개짓 — 짧게 부풀었다 사라지는 바람 */
  flyFlap(power = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const P = Math.max(0.2, Math.min(1.4, Number(power) || 1));
    const n = this._noiseSrc(t, 0.13);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(600, t);
    bp.frequency.exponentialRampToValueAtTime(1500, t + 0.1);
    bp.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.075 * P, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    n.connect(bp); bp.connect(g); g.connect(this.bus);
  }

  /** 기둥 사이 통과 — 밝은 한 음 */
  flyScore(power = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const P = Math.max(0.2, Math.min(1.4, Number(power) || 1));
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(880, t);
    o.frequency.exponentialRampToValueAtTime(1180, t + 0.07);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.075 * P, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g); g.connect(this.bus); g.connect(this.revSend);
    o.start(t); o.stop(t + 0.22);
  }

  /** 부딪혀 한 판 끝 */
  flyCrash() {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const n = this._noiseSrc(t, 0.22);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 900;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.11, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    n.connect(lp); lp.connect(g); g.connect(this.bus);
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(300, t);
    o.frequency.exponentialRampToValueAtTime(150, t + 0.2);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.08, t + 0.02);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
    o.connect(og); og.connect(this.bus); g.connect(this.revSend);
    o.start(t); o.stop(t + 0.28);
  }

  /* ══════════════════════════════════════════════════════
     v1.7.0 — 전자 팝잇 · 바다 젤리 썰기
     ══════════════════════════════════════════════════════ */
  /** 전자 팝잇 — 버블마다 다른 음 (도·레·미… 7음) */
  epopBeep(pitch = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const scale = [523.25, 587.33, 659.25, 783.99, 880, 987.77, 1174.66];
    const f = scale[Math.max(0, Math.min(scale.length - 1, Math.round(pitch) - 1))];
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(f, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.085, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
    o.connect(g); g.connect(this.bus); g.connect(this.revSend);
    o.start(t); o.stop(t + 0.28);
    // 버튼 느낌의 아주 짧은 클릭
    const n = this._noiseSrc(t, 0.02);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 2500;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(0.03, t + 0.002);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.025);
    n.connect(hp); hp.connect(ng); ng.connect(this.bus);
  }

  /* ── v1.8.0 새 장난감 — 짤주머니 크림 ──────────────── */
  /** 크림이 짜지는 소리 — 낮게 부풀어 오르는 숨결 + 쫀득한 저음 */
  creamSquirt(power = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const P = Math.max(0.3, Math.min(1.4, Number(power) || 1));
    const dur = 0.20;
    // 숨이 새는 듯한 공기 소리
    const n = this._noiseSrc(t, dur + 0.04);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(320 + 260 * P, t);
    bp.frequency.linearRampToValueAtTime(560 + 320 * P, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.055 * P, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(bp); bp.connect(g);
    this._pan(g, (Math.random() - 0.5) * 0.5).connect(this.bus);

    // 쫀득한 크림 덩어리 — 아주 낮은 사인
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(150 + 40 * P, t);
    o.frequency.exponentialRampToValueAtTime(96, t + dur);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.05 * P, t + 0.025);
    og.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.9);
    o.connect(og); og.connect(this.bus); og.connect(this.revSend);
    o.start(t); o.stop(t + dur + 0.02);
  }

  /* ── v1.8.1 새 장난감 — 물방울·고양이 ──────────────── */
  /** 물방울이 톡 떨어지는 소리 — 높이가 pitch 배율 */
  waterDrop(pitch = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const P = Math.max(0.6, Math.min(2.4, Number(pitch) || 1));
    const f0 = 620 * P;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(f0 * 1.9, t);
    o.frequency.exponentialRampToValueAtTime(f0, t + 0.045);
    o.frequency.exponentialRampToValueAtTime(f0 * 1.35, t + 0.10);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
    o.connect(g); g.connect(this.bus); g.connect(this.revSend);
    o.start(t); o.stop(t + 0.18);
    // 물이 튀는 물방울 — 물기 어린 두 번째 방울
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.setValueAtTime(f0 * 2.4, t + 0.055);
    o2.frequency.exponentialRampToValueAtTime(f0 * 1.9, t + 0.13);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, t + 0.055);
    g2.gain.exponentialRampToValueAtTime(0.06, t + 0.062);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
    o2.connect(g2); g2.connect(this.bus); g2.connect(this.revSend);
    o2.start(t + 0.05); o2.stop(t + 0.16);
    // 아주 짧은 물기 클릭
    const n = this._noiseSrc(t, 0.04);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 2400 * P; bp.Q.value = 2.2;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(0.05, t + 0.003);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
    n.connect(bp); bp.connect(ng); ng.connect(this.bus);
  }

  /** 고양이 야옹 — pitch 배율로 울음 높이가 달라진다 */
  catMeow(pitch = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const P = Math.max(0.6, Math.min(2.0, Number(pitch) || 1));
    const f0 = 330 * P;
    const dur = 0.44;
    // 성대 — 톱니에 가까운 소리를 밴드패스로 골라 고양이 소리로
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0 * 0.86, t);
    o.frequency.exponentialRampToValueAtTime(f0 * 1.18, t + 0.10);
    o.frequency.exponentialRampToValueAtTime(f0 * 0.94, t + dur * 0.7);
    o.frequency.exponentialRampToValueAtTime(f0 * 0.72, t + dur);
    // 떨림
    const lfo = ctx.createOscillator();
    lfo.type = 'sine'; lfo.frequency.value = 7.5;
    const lg = ctx.createGain(); lg.gain.value = f0 * 0.03;
    lfo.connect(lg); lg.connect(o.frequency);
    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass'; f1.frequency.value = f0 * 2.6; f1.Q.value = 4.5;
    const f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass'; f2.frequency.value = f0 * 5.2; f2.Q.value = 5.5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.14, t + 0.035);
    g.gain.setValueAtTime(0.14, t + dur * 0.55);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const mix1 = ctx.createGain(); mix1.gain.value = 0.7;
    const mix2 = ctx.createGain(); mix2.gain.value = 0.35;
    o.connect(f1); f1.connect(mix1); mix1.connect(g);
    o.connect(f2); f2.connect(mix2); mix2.connect(g);
    g.connect(this.bus); g.connect(this.revSend);
    o.start(t); o.stop(t + dur + 0.02);
    lfo.start(t); lfo.stop(t + dur);
  }

  /** 고양이 골골송 — 낮게 울리는 진동 */
  catPurr(power = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const P = Math.max(0.3, Math.min(1.4, Number(power) || 1));
    const dur = 0.72;
    const n = this._noiseSrc(t, dur + 0.05);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.10 * P, t + 0.06);
    g.gain.setValueAtTime(0.10 * P, t + dur * 0.8);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    // 골골 — 28Hz 로 진폭을 흔든다
    const am = ctx.createGain();
    am.gain.value = 0.55;
    const lfo = ctx.createOscillator();
    lfo.type = 'sine'; lfo.frequency.value = 26;
    const lg = ctx.createGain(); lg.gain.value = 0.45;
    lfo.connect(lg); lg.connect(am.gain);
    n.connect(lp); lp.connect(am); am.connect(g); g.connect(this.bus);
    lfo.start(t); lfo.stop(t + dur);
    const o = ctx.createOscillator();
    o.type = 'sine'; o.frequency.value = 82;
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.05 * P, t + 0.08);
    og.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.9);
    o.connect(og); og.connect(this.bus);
    o.start(t); o.stop(t + dur);
  }

  /** 이미 켜진 버블 — 아주 작은 틱 */
  epopTick(power = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const P = Math.max(0.2, Math.min(1.2, Number(power) || 1));
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.value = 1200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.02 * P, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
    o.connect(g); g.connect(this.bus);
    o.start(t); o.stop(t + 0.04);
  }

  /** 한 판 완성 — 올라가는 네 음 */
  epopClear() {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const st = t + i * 0.085;
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, st);
      g.gain.exponentialRampToValueAtTime(0.075, st + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.34);
      o.connect(g); g.connect(this.bus); g.connect(this.revSend);
      o.start(st); o.stop(st + 0.36);
    });
  }

  /** 젤리를 주걱으로 미는 축축한 사르륵 */
  jellySlice(power = 1) {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const P = Math.max(0.3, Math.min(1.6, Number(power) || 1));
    const dur = 0.09 + Math.random() * 0.05;
    const n = this._noiseSrc(t, dur);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(900 + Math.random() * 400, t);
    bp.frequency.linearRampToValueAtTime(1500 + Math.random() * 600, t + dur);
    bp.Q.value = 1.8;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 4200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.10 * P, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(bp); bp.connect(lp); lp.connect(g); g.connect(this.bus);
    // 젤리가 밀리는 축축한 몸통
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(300 + Math.random() * 90, t);
    o.frequency.exponentialRampToValueAtTime(190, t + dur);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.03 * P, t + 0.012);
    og.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(og); og.connect(this.bus);
    o.start(t); o.stop(t + dur + 0.02);
  }

  /** 한 컵 완성 — 컵이 놓이는 맑은 두 음 */
  jellyCup() {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    [659.25, 880].forEach((f, i) => {
      const st = t + i * 0.1;
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, st);
      g.gain.exponentialRampToValueAtTime(0.08, st + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.4);
      o.connect(g); g.connect(this.bus); g.connect(this.revSend);
      o.start(st); o.stop(st + 0.42);
    });
  }

  /* ══════════════════════════════════════════════════════
     v1.5.0 — 나만의 커스텀 소리 3종
     말랑  : 부드러운 저음 쫀득 (사인 몸통 + 낮게 깔리는 노이즈)
     크런치: 바삭한 고주파 입자 (짧은 노이즈 알갱이 여러 개)
     샤베트: 사각사각 맑은 과립 (좁은 공명 대역 + 아주 짧은 고음 결정)
     토이의 행동(press/drag/release/burst/tap/up)을 그대로 받아 세기를 바꾼다.
     ══════════════════════════════════════════════════════ */
  customSound(kind = 'mallow', action = 'press', power = 1) {
    const ctx = this._ready(); if (!ctx) return null;
    const P = Math.max(0.35, Math.min(1.6, Number(power) || 1));
    const t = ctx.currentTime;
    this.customCount = (this.customCount || 0) + 1;
    this.customLast = { kind, action };
    if (kind === 'crunch') this._crunchSound(t, action, P);
    else if (kind === 'sorbet') this._sorbetSound(t, action, P);
    else this._mallowSound(t, action, P);
    return kind;
  }

  /** 짧은 미리듣기 — 고른 소리를 두 번(다르게) 들려준다 */
  previewCustom(kind = 'mallow') {
    const ctx = this._ready();
    this.previewCustomCount = (this.previewCustomCount || 0) + 1;
    this.customPreviewKind = kind;
    if (!ctx) return null;
    this.customSound(kind, 'press', 1);
    const second = kind === 'crunch' ? 'drag' : 'release';
    setTimeout(() => { try { this.customSound(kind, second, 0.85); } catch (e) { /* noop */ } }, 170);
    return kind;
  }

  _mallowSound(t, action, P) {
    const ctx = this.ctx;
    const dur = action === 'burst' ? 0.42 : action === 'release' ? 0.28 : 0.22;

    // ① 몸통 — 낮게 시작해 내려앉는 둥근 사인
    const o = ctx.createOscillator();
    o.type = 'sine';
    const f0 = (action === 'burst' ? 168 : 232) * (0.94 + Math.random() * 0.12);
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f0 * (action === 'release' ? 1.34 : 0.54), t + dur * 0.82);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.34 * P, t + 0.016);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.bus); g.connect(this.revSend);
    o.start(t); o.stop(t + dur + 0.02);

    // ② 부드러운 공기 — 낮게 깔리는 노이즈
    const n = this._noiseSrc(t, dur * 0.92);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1250, t);
    lp.frequency.exponentialRampToValueAtTime(330, t + dur * 0.8);
    lp.Q.value = 0.9;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(0.18 * P, t + 0.02);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.92);
    n.connect(lp); lp.connect(ng);
    const pan = this._pan(ng, (Math.random() - 0.5) * 0.3);
    pan.connect(this.bus);

    // ③ 놓을 때의 쫀득한 되튐 — 아주 짧은 저역
    if (action === 'release' || action === 'burst') {
      const r = ctx.createOscillator();
      r.type = 'sine';
      r.frequency.setValueAtTime(140, t + 0.03);
      r.frequency.exponentialRampToValueAtTime(210, t + 0.13);
      const rg = ctx.createGain();
      rg.gain.setValueAtTime(0.0001, t + 0.03);
      rg.gain.exponentialRampToValueAtTime(0.13 * P, t + 0.05);
      rg.gain.exponentialRampToValueAtTime(0.0001, t + 0.19);
      r.connect(rg); rg.connect(this.bus); rg.connect(this.revSend);
      r.start(t + 0.03); r.stop(t + 0.2);
    }
  }

  _crunchSound(t, action, P) {
    const ctx = this.ctx;
    const span = action === 'drag' ? 0.26 : action === 'burst' ? 0.38 : 0.22;
    const grains = action === 'drag' ? 11 : action === 'burst' ? 22 : 16;

    // 바삭한 알갱이 — 아주 짧은 노이즈를 여러 번, 대역을 조금씩 달리
    for (let i = 0; i < grains; i++) {
      const at = t + Math.random() * span;
      const d = 0.005 + Math.random() * 0.006;
      const n = this._noiseSrc(at, d + 0.004);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 2400 + Math.random() * 1600;
      const pk = ctx.createBiquadFilter();
      pk.type = 'peaking';
      pk.frequency.value = 4200 + Math.random() * 2600;
      pk.gain.value = 7 + Math.random() * 5;
      pk.Q.value = 1.4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime((0.072 + Math.random() * 0.042) * P, at + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, at + d);
      n.connect(hp); hp.connect(pk); pk.connect(g);
      const pan = this._pan(g, (Math.random() - 0.5) * 1.3);
      pan.connect(this.bus);
    }

    // 바삭함 밑을 받치는 낮은 무게
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(118, t);
    o.frequency.exponentialRampToValueAtTime(72, t + 0.12);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.07 * P, t + 0.012);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
    o.connect(og); og.connect(this.bus);
    o.start(t); o.stop(t + 0.17);
  }

  _sorbetSound(t, action, P) {
    const ctx = this.ctx;
    const dur = action === 'drag' ? 0.30 : action === 'burst' ? 0.50 : 0.32;

    // ① 맑은 결정의 쉬익 — 좁은 밴드패스 두 겹
    [[5200, 9, 0.18], [7600, 12, 0.11]].forEach(([freq, q, gain]) => {
      const n = this._noiseSrc(t, dur);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = freq * (0.96 + Math.random() * 0.08);
      bp.Q.value = q;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(gain * P, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      n.connect(bp); bp.connect(g);
      const pan = this._pan(g, (Math.random() - 0.5) * 0.6);
      pan.connect(this.bus); pan.connect(this.revSend);
    });

    // ② 사각사각 결정 — 아주 짧은 고음 톤 여러 개
    const scale = [3140, 3960, 4680, 5580, 6620, 7840];
    const hits = action === 'burst' ? 9 : 5;
    for (let i = 0; i < hits; i++) {
      const at = t + 0.01 + Math.random() * dur * 0.55;
      const f = scale[(Math.random() * scale.length) | 0] * (0.94 + Math.random() * 0.14);
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, at);
      o.frequency.exponentialRampToValueAtTime(f * 0.96, at + 0.06);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.10 * P, at + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.06 + Math.random() * 0.05);
      o.connect(g);
      const pan = this._pan(g, (Math.random() - 0.5) * 1.2);
      pan.connect(this.bus); pan.connect(this.revSend);
      o.start(at); o.stop(at + 0.12);
    }
  }

  /** 세 소리의 오프라인 분석 — 밝기(고역 비율)·알갱이 수·꼬리·피크를 재어 구분을 검증한다 */
  async renderCustom(kinds = ['mallow', 'crunch', 'sorbet'], { dur = 0.9, sampleRate = 22050, runs = 4 } = {}) {
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OAC) return null;
    const out = {};
    for (const kind of kinds) {
      const acc = { peak: 0, rms: 0, bright: 0, grains: 0, tail: 0, zcr: 0, len: 0 };
      const N = Math.max(1, runs);
      for (let r = 0; r < N; r++) {
        const off = new OAC(1, Math.ceil(sampleRate * dur), sampleRate);
        const e = new AudioEngine();
        e.offline = true;
        e.ctx = off;
        e.volume = this.volume;
        e.theme = this.theme;
        e.themeParams = this.themeParams;
        e.toy = null;                       // 커스텀 소리는 토이 트림 없이(1.0)
        e._createChain(off);
        e.customSound(kind, 'press', 1);
        const buf = await off.startRendering();
        const d = buf.getChannelData(0);
        const m = this._scanBuffer(d, sampleRate);
        acc.peak += m.peak / N;
        acc.rms += m.rms / N;
        acc.bright += m.bright / N;
        acc.grains += m.grains / N;
        acc.tail += m.tail / N;
        acc.zcr += m.zcr / N;
        acc.len += m.len / N;
      }
      out[kind] = {
        peak: Math.round(acc.peak * 10) / 10,
        rms: Math.round(acc.rms * 10) / 10,
        bright: Math.round(acc.bright * 1000) / 1000,
        grains: Math.round(acc.grains * 10) / 10,
        tail: Math.round(acc.tail * 1000) / 1000,
        zcr: Math.round(acc.zcr),
        len: Math.round(acc.len * 1000) / 1000,
      };
    }
    return out;
  }

  /** v1.5.0 3단계 — 키캡 6축 타건음의 오프라인 지문(밝기·영교차·길이·피크). 축이 실제로 다른 소리인지 비교한다 */
  async renderKeySounds(types = ['blue', 'red', 'brown', 'topre', 'tactile', 'pebble'],
    { dur = 0.6, sampleRate = 22050, runs = 3 } = {}) {
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OAC) return null;
    const out = {};
    for (const type of types) {
      const acc = { peak: 0, rms: 0, bright: 0, grains: 0, tail: 0, zcr: 0, len: 0 };
      const N = Math.max(1, runs);
      for (let r = 0; r < N; r++) {
        const off = new OAC(1, Math.ceil(sampleRate * dur), sampleRate);
        const e = new AudioEngine();
        e.offline = true;
        e.ctx = off;
        e.volume = this.volume;
        e.theme = this.theme;
        e.themeParams = this.themeParams;
        e.toy = 'keycap';
        e._createChain(off);
        e.keyDown(type);
        e.keyUp(type);
        const buf = await off.startRendering();
        const d = buf.getChannelData(0);
        const m = this._scanBuffer(d, sampleRate);
        acc.peak += m.peak / N;
        acc.rms += m.rms / N;
        acc.bright += m.bright / N;
        acc.grains += m.grains / N;
        acc.tail += m.tail / N;
        acc.zcr += m.zcr / N;
        acc.len += m.len / N;
      }
      out[type] = {
        peak: Math.round(acc.peak * 10) / 10,
        rms: Math.round(acc.rms * 10) / 10,
        bright: Math.round(acc.bright * 1000) / 1000,
        zcr: Math.round(acc.zcr),
        len: Math.round(acc.len * 1000) / 1000,
      };
    }
    return out;
  }

  _scanBuffer(d, sampleRate) {
    let peak = 0, sum = 0, dsum = 0, zc = 0, prev = 0;
    for (let i = 0; i < d.length; i++) {
      const v = d[i];
      const a = v < 0 ? -v : v;
      if (a > peak) peak = a;
      sum += v * v;
      const dv = v - prev;
      dsum += dv * dv;
      if ((v >= 0) !== (prev >= 0)) zc += 1;
      prev = v;
    }
    const n = Math.max(1, d.length);
    const rms = Math.sqrt(sum / n);
    const drms = Math.sqrt(dsum / n);
    /* 고역 비율 — 표본 차분의 RMS / 원신호 RMS. 클수록 밝은 소리 */
    const bright = drms / Math.max(1e-9, rms);
    /* 꼬리 — 0.30초 뒤 구간의 에너지 비중 (맑은 소리일수록 오래 남는다) */
    const cut = Math.min(n - 1, Math.floor(sampleRate * 0.30));
    let tailE = 0, allE = 0;
    for (let i = 0; i < n; i++) { allE += d[i] * d[i]; if (i >= cut) tailE += d[i] * d[i]; }
    const tail = tailE / Math.max(1e-9, allE);
    /* 알갱이 수 — 6ms 포락선이 자기 최대의 22%를 위로 넘는 구간의 수 */
    const win = Math.max(1, Math.round(sampleRate * 0.006));
    const env = [];
    for (let s = 0; s + win <= n; s += win) {
      let acc = 0;
      for (let i = s; i < s + win; i++) acc += d[i] * d[i];
      env.push(Math.sqrt(acc / win));
    }
    const envMax = env.reduce((a, b) => Math.max(a, b), 0) || 1;
    let grains = 0, inside = false;
    for (const v of env) {
      const on = v > envMax * 0.22;
      if (on && !inside) grains += 1;
      inside = on;
    }
    /* 울린 길이 — 피크의 0.5%를 마지막으로 넘는 지점(초). 잔향이 긴 소리일수록 길다 */
    let lastOn = 0;
    const thr = peak * 0.005;
    for (let i = n - 1; i >= 0; i--) { if ((d[i] < 0 ? -d[i] : d[i]) > thr) { lastOn = i; break; } }
    return {
      peak: 20 * Math.log10(Math.max(1e-6, peak)),
      rms: 20 * Math.log10(Math.max(1e-6, rms)),
      bright, tail, zcr: zc / (n / sampleRate), grains,
      len: lastOn / sampleRate,
    };
  }

  /* ── UI ───────────────────────────────────────────── */
  /** 테마가 정한 파형 — 밝기·둥글기를 테마마다 다르게 */
  _type(preferred = 'sine') {
    const w = this.themeParams && this.themeParams.wave;
    return (w && w[preferred]) || preferred;
  }

  uiTap() {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = this._type('sine');
    o.frequency.setValueAtTime(880, t);
    o.frequency.exponentialRampToValueAtTime(1320, t + 0.05);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.07, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    o.connect(g); g.connect(this.master); /* UI음은 토이 트림 제외 */
    o.start(t); o.stop(t + 0.1);
  }

  uiPop() {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = this._type('sine');
    o.frequency.setValueAtTime(420, t);
    o.frequency.exponentialRampToValueAtTime(900, t + 0.07);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.13, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g); g.connect(this.master); g.connect(this.revSend); /* UI음은 토이 트림 제외 */
    o.start(t); o.stop(t + 0.18);
  }

  /** 신규 방문 시 한 번 재생되는 부드러운 웰컴 톤 */
  welcome() {
    const ctx = this._ready(); if (!ctx) return;
    const t = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = this._type('sine');
      o.frequency.value = f;
      const g = ctx.createGain();
      const st = t + i * 0.09;
      g.gain.setValueAtTime(0.0001, st);
      g.gain.exponentialRampToValueAtTime(0.06, st + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.6);
      o.connect(g); g.connect(this.master); g.connect(this.revSend); /* 웰컴도 트림 제외 */
      o.start(st); o.stop(st + 0.65);
    });
  }
}

export const audio = new AudioEngine();
