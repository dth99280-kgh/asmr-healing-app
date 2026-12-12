/* photo.js — 사진으로 내 말랑이 (v1.3.8)
   고른 사진을 기기 안에서만 읽어(서버 전송 없음) 256px 정사각 텍스처로 만든다.
   - 원형 마스크 + 가장자리 페더로 말랑이 표면에 부드럽게 얹힌다
   - 기본은 이번 세션에서만 쓰고, 설정에서 "이 기기에 저장"을 켜면 localStorage에 압축 저장
   - 저장 공간이 모자라면 저장을 건너뛰고 그 사실을 알린다 (조작은 그대로) */

export const PHOTO_KEY = 'monggeulkkuk.photo.v1';
export const PHOTO_META_KEY = 'monggeulkkuk.photo.v1.meta';
export const MAX_SIDE = 256;

function makeCanvas(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('decode'));
    img.src = url;
  });
}

export const photoTexture = {
  canvas: null,      // 지금 적용 중인 텍스처 (없으면 기본 질감)
  name: '',
  version: 0,        // 바뀔 때마다 +1 — 토이 아트 캐시를 무효화한다
  saved: false,      // 기기에 저장되어 있는가
  bytes: 0,          // 저장된 dataURL 길이(대략의 용량)
  source: 'none',    // 'file' | 'saved' | 'none'
  loading: false,
  error: '',

  /** File → 캔버스 텍스처. 실패해도 던지지 않고 이유를 돌려준다 */
  async fromFile(file) {
    if (!file) return { ok: false, reason: 'empty' };
    const type = String(file.type || '');
    if (type && !type.startsWith('image/')) return { ok: false, reason: 'type' };
    let url = '';
    this.loading = true;
    try {
      url = URL.createObjectURL(file);
      const img = await loadImage(url);
      const canvas = this._bake(img);
      this.canvas = canvas;
      this.name = (file.name || '내 사진').slice(0, 40);
      this.source = 'file';
      this.version += 1;
      this.error = '';
      return { ok: true, w: canvas.width, h: canvas.height, version: this.version };
    } catch (e) {
      this.error = 'decode';
      return { ok: false, reason: 'decode' };
    } finally {
      this.loading = false;
      if (url) { try { URL.revokeObjectURL(url); } catch (e) { /* noop */ } }
    }
  },

  /** 정사각 크롭 → MAX_SIDE → 원형 페더 마스크 */
  _bake(img) {
    const size = MAX_SIDE;
    const c = makeCanvas(size);
    const ctx = c.getContext('2d');
    const iw = img.naturalWidth || img.width || size;
    const ih = img.naturalHeight || img.height || size;
    const side = Math.min(iw, ih);                       // 가운데 정사각만 쓴다
    const sx = (iw - side) / 2;
    const sy = (ih - side) / 2;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);

    // 표면에 살짝 얹히도록 아주 옅게 밝힌다 (사진이 너무 어두우면 말랑이가 검게 보인다)
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = 'rgba(255,248,244,0.14)';
    ctx.fillRect(0, 0, size, size);

    // 원형 페더 마스크 — 가운데는 불투명, 가장자리는 서서히 사라진다
    ctx.globalCompositeOperation = 'destination-in';
    const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.30, size / 2, size / 2, size * 0.5);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.62, 'rgba(0,0,0,1)');
    g.addColorStop(0.82, 'rgba(0,0,0,0.82)');
    g.addColorStop(0.94, 'rgba(0,0,0,0.34)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    ctx.globalCompositeOperation = 'source-over';
    return c;
  },

  dataURL() {
    if (!this.canvas) return '';
    try { return this.canvas.toDataURL('image/jpeg', 0.82); } catch (e) { return ''; }
  },

  /** 기기에 저장 — 실패(용량 초과·사생활 모드)하면 조용히 이유만 돌려준다 */
  save() {
    const url = this.dataURL();
    if (!url) return { ok: false, reason: 'empty' };
    try {
      localStorage.setItem(PHOTO_KEY, url);
      const meta = { name: this.name || '내 사진', at: Date.now(), bytes: url.length };
      try { localStorage.setItem(PHOTO_META_KEY, JSON.stringify(meta)); } catch (e) { /* 본문만 저장돼도 충분 */ }
      this.saved = true;
      this.bytes = url.length;
      return { ok: true, bytes: url.length };
    } catch (e) {
      // QuotaExceededError 등 — 절반쯤 쓰다 만 값이 남지 않도록 정리
      try { localStorage.removeItem(PHOTO_KEY); localStorage.removeItem(PHOTO_META_KEY); } catch (err) { /* noop */ }
      this.saved = false;
      this.bytes = 0;
      return { ok: false, reason: 'quota' };
    }
  },

  /** 저장해 둔 사진을 다시 읽어 텍스처로 */
  async loadSaved() {
    let url = '';
    try { url = localStorage.getItem(PHOTO_KEY) || ''; } catch (e) { return { ok: false, reason: 'read' }; }
    if (!url) { this.saved = false; return { ok: false, reason: 'none' }; }
    try {
      const img = await loadImage(url);
      const c = makeCanvas(MAX_SIDE);
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, MAX_SIDE, MAX_SIDE);      // 이미 마스크·압축된 텍스처
      this.canvas = c;
      this.version += 1;
      this.saved = true;
      this.bytes = url.length;
      this.source = 'saved';
      try {
        const meta = JSON.parse(localStorage.getItem(PHOTO_META_KEY) || '{}');
        this.name = meta.name || '저장한 사진';
      } catch (e) { this.name = '저장한 사진'; }
      return { ok: true, w: MAX_SIDE, h: MAX_SIDE, version: this.version };
    } catch (e) {
      this.saved = false;
      return { ok: false, reason: 'decode' };
    }
  },

  removeSaved() {
    try { localStorage.removeItem(PHOTO_KEY); localStorage.removeItem(PHOTO_META_KEY); } catch (e) { /* noop */ }
    this.saved = false;
    this.bytes = 0;
    return { ok: true };
  },

  /** 기본 질감으로 되돌리기 — 화면의 사진과 기기에 저장된 사본을 함께 지운다 */
  revert() {
    this.canvas = null;
    this.name = '';
    this.source = 'none';
    this.version += 1;
    this.error = '';
    this.removeSaved();
    return { ok: true, version: this.version };
  },

  active() { return !!this.canvas; },

  snapshot() {
    let storedBytes = 0;
    try { storedBytes = (localStorage.getItem(PHOTO_KEY) || '').length; } catch (e) { storedBytes = -1; }
    return {
      active: !!this.canvas,
      w: this.canvas ? this.canvas.width : 0,
      h: this.canvas ? this.canvas.height : 0,
      version: this.version,
      saved: this.saved,
      bytes: this.bytes,
      storedBytes,
      name: this.name,
      source: this.source,
      loading: this.loading,
      error: this.error,
    };
  },
};
