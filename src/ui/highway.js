// "המרוץ": האקורדים והצלילים יורדים לעבר קו הפגיעה בזמן אמת.
import { displayName } from '../data/chords.js';
const LANE = ['#ff5d73', '#ffa24c', '#ffd84d', '#5be37d', '#4cc3ff', '#b67cff']; // מיתר 6..1
const CHORD_COL = { Em: '#4cc3ff', Am: '#b67cff', E: '#2ec4b6', A: '#ff5d73', D: '#ffa24c', G: '#5be37d', C: '#ffd84d', Dm: '#ff7ab6', E7: '#36d6c3', A7: '#ff8f8f', D7: '#ffbe7a', G7: '#8ef0a5', B7: '#9aa5ff', Fmaj7: '#f7a8ff', Em7: '#7fd8ff', Asus2: '#ff9e9e' };
export const chordColor = (c) => CHORD_COL[c] || '#ffffff';

export class Highway {
  constructor(canvas, song, spb, { lefty = false } = {}) {
    this.cv = canvas; this.g = canvas.getContext('2d');
    this.song = song; this.spb = spb; this.lefty = lefty;
    this.results = new Map(); this.bursts = [];
    this.resize();
  }
  resize() {
    const r = this.cv.getBoundingClientRect(), d = window.devicePixelRatio || 1;
    this.W = r.width; this.H = r.height;
    this.cv.width = Math.round(r.width * d); this.cv.height = Math.round(r.height * d);
    this.g.setTransform(d, 0, 0, d, 0, 0);
    this.y0 = this.H * 0.86;
    this.pps = Math.max(110, Math.min(260, 55 / this.spb)) * (this.H / 640); // פיקסלים לשנייה
  }
  setResult(idx, r) { this.results.set(idx, r); if (r.ok) this.bursts.push({ idx, t: performance.now(), r }); }
  laneX(stringIdx) {
    const i = this.lefty ? 5 - stringIdx : stringIdx;
    const m = this.W * 0.08, lw = (this.W - 2 * m) / 6;
    return m + lw * (i + 0.5);
  }

  draw(now, level = 0, waiting = false) {
    const { g, W, H, y0, pps, song, spb } = this;
    g.clearRect(0, 0, W, H);
    const tTop = now + y0 / pps, tBot = now - (H - y0) / pps;
    const Y = (t) => y0 - (t - now) * pps;
    const note = song.events[0]?.type === 'note';

    // רקע מקטעי אקורד
    for (const s of song.segments) {
      const a = s.start * spb, b = s.end * spb;
      if (b < tBot || a > tTop) continue;
      g.fillStyle = chordColor(s.chord) + '14';
      g.fillRect(0, Y(b), W, Y(a) - Y(b));
    }
    // מסלולי מיתרים
    if (note) {
      for (let i = 0; i < 6; i++) {
        const x = this.laneX(i);
        g.strokeStyle = LANE[i] + '40'; g.lineWidth = 1 + (5 - i) * 0.5;
        g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke();
      }
    }
    // קווי פעמה ותיבה
    const b0 = Math.floor(tBot / spb), b1 = Math.ceil(tTop / spb);
    for (let b = Math.max(0, b0); b <= Math.min(b1, song.lengthBeats); b++) {
      const y = Y(b * spb), bar = b % song.beats === 0;
      g.strokeStyle = bar ? 'rgba(255,255,255,.28)' : 'rgba(255,255,255,.08)';
      g.lineWidth = bar ? 2 : 1;
      g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
      if (bar && b < song.lengthBeats) { g.fillStyle = 'rgba(255,255,255,.35)'; g.font = '600 11px system-ui'; g.textAlign = 'right'; g.fillText(String(b / song.beats + 1), W - 6, y - 4); }
    }
    // תוויות אקורד בתחילת מקטע
    for (const s of song.segments) {
      const t = s.start * spb; if (t < tBot - 1 || t > tTop) continue;
      const y = Y(t), lbl = displayName(s.chord);
      g.font = '800 20px system-ui'; const tw = g.measureText(lbl).width + 22;
      const x = 8;
      g.fillStyle = chordColor(s.chord); roundRect(g, x, y - 34, tw, 28, 14); g.fill();
      g.fillStyle = '#0b0a14'; g.textAlign = 'left'; g.fillText(lbl, x + 11, y - 13);
    }
    // קו פגיעה
    const glow = Math.min(1, level * 25);
    g.fillStyle = `rgba(255,138,42,${0.18 + glow * 0.5})`; g.fillRect(0, y0 - 3, W, 6);
    g.fillStyle = waiting ? '#ffd166' : '#ff8a2a'; g.fillRect(0, y0 - 1.5, W, 3);
    if (note) for (let i = 0; i < 6; i++) { g.strokeStyle = LANE[i]; g.lineWidth = 3; g.beginPath(); g.arc(this.laneX(i), y0, 15, 0, 7); g.stroke(); }

    // אירועים
    for (const e of song.events) {
      const t = e.tb * spb; if (t < tBot - 0.2 || t > tTop + 0.2) continue;
      const res = this.results.get(e.idx);
      if (res && res.ok) continue; // נאסף
      const y = Y(t);
      const faded = res && !res.ok;
      g.globalAlpha = faded ? 0.3 : 1;
      if (e.type === 'strum') {
        const col = chordColor(e.chord), w = W * (e.dir === 'U' ? 0.42 : 0.6), x = (W - w) / 2 + 28, h = e.dir === 'U' ? 16 : 22;
        g.fillStyle = col; roundRect(g, x, y - h / 2, w, h, h / 2); g.fill();
        g.fillStyle = '#0b0a14'; g.font = '900 16px system-ui'; g.textAlign = 'center';
        g.fillText(e.dir === 'U' ? '▲' : '▼', x + w / 2, y + 6);
      } else {
        const x = this.laneX(e.string), col = LANE[e.string];
        g.fillStyle = col; g.beginPath(); g.arc(x, y, 15, 0, 7); g.fill();
        g.fillStyle = '#0b0a14'; g.font = '900 15px system-ui'; g.textAlign = 'center';
        g.fillText(e.bend ? (e.fret - 2) + '↑' : String(e.fret), x, y + 5.5);
        if (e.legato) { g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.arc(x, y - 22, 9, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
        if (e.durB > 1.1 && e.mono) { g.fillStyle = col + '55'; g.fillRect(x - 4, Y(t + e.durB * spb * 0.9), 8, y - 15 - Y(t + e.durB * spb * 0.9)); }
      }
      g.globalAlpha = 1;
    }
    // פיצוצי הצלחה
    const pnow = performance.now();
    this.bursts = this.bursts.filter((b) => pnow - b.t < 450);
    for (const b of this.bursts) {
      const k = (pnow - b.t) / 450, e = b.r.ev;
      const x = e.type === 'note' ? this.laneX(e.string) : W / 2 + 28;
      g.strokeStyle = b.r.timing === 'perfect' ? `rgba(255,209,102,${1 - k})` : `rgba(91,227,125,${1 - k})`;
      g.lineWidth = 4 * (1 - k) + 1;
      g.beginPath(); g.ellipse(x, y0, 20 + k * (e.type === 'note' ? 30 : W * 0.35), 10 + k * 22, 0, 0, 7); g.stroke();
    }
  }
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
