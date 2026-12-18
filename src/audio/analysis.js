// ניתוח אודיו טהור (בלי Web Audio) – אותו קוד רץ באפליקציה ובבדיקות.
// מקבל דגימות גולמיות ומפיק לכל "הופ" (~10ms): עוצמה, שטף ספקטרלי (התקפות), כרומה (12 צלילים) וגובה צליל.

export class FFT {
  constructor(n) {
    this.n = n;
    this.rev = new Uint32Array(n);
    const bits = Math.log2(n);
    for (let i = 0; i < n; i++) {
      let r = 0;
      for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b);
      this.rev[i] = r;
    }
    this.cos = new Float32Array(n / 2);
    this.sin = new Float32Array(n / 2);
    for (let i = 0; i < n / 2; i++) {
      this.cos[i] = Math.cos((2 * Math.PI * i) / n);
      this.sin[i] = -Math.sin((2 * Math.PI * i) / n);
    }
    this.re = new Float32Array(n);
    this.im = new Float32Array(n);
  }
  // מחזיר מגניטודות (n/2) לתוך out
  mag(input, out) {
    const { n, rev, re, im } = this;
    for (let i = 0; i < n; i++) { re[rev[i]] = input[i]; im[rev[i]] = 0; }
    for (let size = 2; size <= n; size <<= 1) {
      const half = size >> 1, step = n / size;
      for (let i = 0; i < n; i += size) {
        for (let j = 0; j < half; j++) {
          const k = j * step, a = i + j, b = a + half;
          const tr = re[b] * this.cos[k] - im[b] * this.sin[k];
          const ti = re[b] * this.sin[k] + im[b] * this.cos[k];
          re[b] = re[a] - tr; im[b] = im[a] - ti;
          re[a] += tr; im[a] += ti;
        }
      }
    }
    for (let i = 0; i < n / 2; i++) out[i] = Math.hypot(re[i], im[i]);
    return out;
  }
}

const hann = (n) => { const w = new Float32Array(n); for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)); return w; };

export class Analyzer {
  constructor(sampleRate, { pitch = true, fmax = 800, pow = 1, peaks = true } = {}) {
    this.pow = pow; this.peaks = peaks;
    this.sr = sampleRate;
    this.hop = sampleRate > 30000 ? 512 : 256;
    this.nC = sampleRate > 30000 ? 8192 : 4096; // חלון כרומה
    this.nF = sampleRate > 30000 ? 2048 : 1024; // חלון התקפות
    this.buf = new Float32Array(this.nC * 2);
    this.filled = 0; // כמה דגימות סה"כ נכנסו
    this.fftC = new FFT(this.nC); this.fftF = new FFT(this.nF);
    this.wC = hann(this.nC); this.wF = hann(this.nF);
    this.tmpC = new Float32Array(this.nC); this.magC = new Float32Array(this.nC / 2);
    this.tmpF = new Float32Array(this.nF); this.magF = new Float32Array(this.nF / 2);
    this.prevLogF = new Float32Array(this.nF / 2);
    this.pending = 0; this.hopCount = 0;
    this.doPitch = pitch;
    // מיפוי בינים לצלילים
    this.binPc = []; // [bin, pc, weight]
    for (let k = 1; k < this.nC / 2; k++) {
      const f = (k * sampleRate) / this.nC;
      if (f < 70 || f > fmax) continue;
      const m = 69 + 12 * Math.log2(f / 440);
      const n = Math.round(m), d = m - n;
      const w = Math.exp(-(d * d) / (2 * 0.22 * 0.22));
      if (w > 0.05) this.binPc.push(k, ((n % 12) + 12) % 12, w);
    }
    this.fLo = Math.floor((60 * this.nF) / sampleRate);
    this.fHi = Math.ceil((3000 * this.nF) / sampleRate);
    this.lastChroma = new Float32Array(12);
    this.frames = [];
  }

  // chunk: Float32Array, startSample: מספר הדגימה הגלובלי של תחילת המקטע
  push(chunk, startSample) {
    const out = [];
    const N = this.buf.length;
    for (let i = 0; i < chunk.length; i++) {
      this.buf[this.filled % N] = chunk[i];
      this.filled++;
      this.pending++;
      if (this.pending >= this.hop) {
        this.pending = 0;
        const endSample = startSample + i + 1;
        out.push(this.frame(endSample));
      }
    }
    return out;
  }

  window(n, dst, w) {
    const N = this.buf.length;
    const start = this.filled - n;
    for (let i = 0; i < n; i++) {
      const idx = start + i;
      dst[i] = idx >= 0 ? this.buf[idx % N] * w[i] : 0;
    }
  }

  frame(endSample) {
    this.hopCount++;
    const t = endSample / this.sr;
    // עוצמה (RMS על ההופ האחרון)
    const N = this.buf.length;
    let s = 0;
    for (let i = this.filled - this.hop; i < this.filled; i++) { const v = i >= 0 ? this.buf[i % N] : 0; s += v * v; }
    const rms = Math.sqrt(s / this.hop);
    // שטף ספקטרלי
    this.window(this.nF, this.tmpF, this.wF);
    this.fftF.mag(this.tmpF, this.magF);
    let flux = 0;
    for (let k = this.fLo; k < this.fHi; k++) {
      const l = Math.log1p(200 * this.magF[k]);
      const d = l - this.prevLogF[k];
      if (d > 0) flux += d;
      this.prevLogF[k] = l;
    }
    flux /= (this.fHi - this.fLo);
    // כרומה כל הופ שני
    let chroma = this.lastChroma;
    if (this.hopCount % 2 === 0) {
      this.window(this.nC, this.tmpC, this.wC);
      this.fftC.mag(this.tmpC, this.magC);
      chroma = new Float32Array(12);
      const bp = this.binPc;
      const M = this.magC, pk = this.peaks, pw = this.pow;
      for (let j = 0; j < bp.length; j += 3) {
        const k = bp[j];
        if (pk && (M[k] < M[k - 1] || M[k] < M[k + 1])) continue;
        chroma[bp[j + 1]] += Math.pow(M[k], pw) * bp[j + 2];
      }
      this.lastChroma = chroma;
    }
    let pitch = 0, conf = 0;
    if (this.doPitch && this.hopCount % 2 === 0 && rms > 0.002) [pitch, conf] = this.yin();
    const fr = { t, rms, flux, chroma, pitch, conf };
    return fr;
  }

  // YIN על אות מוקטן פי 2
  yin() {
    const dec = 2, W = Math.round(this.sr * 0.045 / dec), tauMax = Math.round(this.sr / dec / 70), tauMin = Math.round(this.sr / dec / 1100);
    const need = (W + tauMax) * dec;
    const N = this.buf.length, start = this.filled - need;
    if (start < 0) return [0, 0];
    const x = this.yx && this.yx.length === W + tauMax ? this.yx : (this.yx = new Float32Array(W + tauMax));
    for (let i = 0; i < x.length; i++) { const a = start + i * dec; x[i] = (this.buf[a % N] + this.buf[(a + 1) % N]) * 0.5; }
    const d = this.yd && this.yd.length === tauMax + 1 ? this.yd : (this.yd = new Float32Array(tauMax + 1));
    d[0] = 1;
    let run = 0, best = -1;
    for (let tau = 1; tau <= tauMax; tau++) {
      let s = 0;
      for (let i = 0; i < W; i++) { const v = x[i] - x[i + tau]; s += v * v; }
      run += s;
      d[tau] = run > 0 ? (s * tau) / run : 1;
    }
    for (let tau = tauMin; tau <= tauMax; tau++) {
      if (d[tau] < 0.15) {
        while (tau + 1 <= tauMax && d[tau + 1] < d[tau]) tau++;
        best = tau; break;
      }
    }
    if (best < 0) {
      let mn = 1;
      for (let tau = tauMin; tau <= tauMax; tau++) if (d[tau] < mn) { mn = d[tau]; best = tau; }
      if (mn > 0.35) return [0, 0];
    }
    const a = d[best - 1] ?? d[best], b = d[best], c = d[best + 1] ?? d[best];
    const den = a - 2 * b + c;
    const tt = den !== 0 ? best + (0.5 * (a - c)) / den : best;
    return [this.sr / dec / tt, 1 - b];
  }
}

// גלאי התקפות מקוון (מוסיף השהיה של הופ אחד)
export class OnsetDetector {
  constructor({ gate = 0.006, minGap = 0.07, k = 1.35, delta = 0.012, rel = 0.3 } = {}) {
    this.rel = rel; this.gate = gate; this.minGap = minGap; this.k = k; this.delta = delta;
    this.hist = []; this.peaks = []; this.prev = null; this.prev2 = null; this.last = -1;
  }
  // מחזיר זמן התקפה אם זוהתה במסגרת הקודמת
  step(fr) {
    let onset = null;
    const p = this.prev;
    if (p && this.prev2) {
      const h = this.hist;
      const mean = h.length ? h.reduce((a, b) => a + b, 0) / h.length : 0;
      const base = mean * this.k + this.delta;
      if (p.flux > base && p.flux >= this.prev2.flux && p.flux >= fr.flux && Math.max(p.rms, fr.rms) > this.gate && p.t - this.last > this.minGap) {
        // סף יחסי: חציון של שיאים אחרונים (גם כאלה שנדחו) – מסנן "רעידות" חלשות בתוך צליל מצלצל
        const pk = [...this.peaks].sort((a, b) => a - b);
        const med = pk.length >= 3 ? pk[pk.length >> 1] : 0;
        this.peaks.push(p.flux); if (this.peaks.length > 9) this.peaks.shift();
        if (p.flux >= med * this.rel) {
          onset = { t: p.t, strength: p.flux };
          this.last = p.t;
        }
      }
    }
    if (p) { this.hist.push(p.flux); if (this.hist.length > 40) this.hist.shift(); }
    this.prev2 = p; this.prev = fr;
    return onset;
  }
}

export const midiFromHz = (hz) => 69 + 12 * Math.log2(hz / 440);
