// סינתיסייזר גיטרה (Karplus-Strong) לבדיקות
import { CHORDS, OPEN_MIDI } from '../src/data/chords.js';
let seed = 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
export function pluck(out, sr, t0, midi, amp = 0.25, dur = 2.5, bright = 0.5) {
  const f = 440 * 2 ** ((midi - 69) / 12);
  const P = Math.round(sr / f);
  const ring = new Float32Array(P);
  for (let i = 0; i < P; i++) ring[i] = rnd() * 2 - 1;
  let idx = 0; const s0 = Math.round(t0 * sr), n = Math.round(dur * sr);
  const damp = 0.996;
  for (let i = 0; i < n && s0 + i < out.length; i++) {
    const a = ring[idx], b = ring[(idx + 1) % P];
    const v = damp * (bright * a + (1 - bright) * 0.5 * (a + b));
    ring[idx] = v; idx = (idx + 1) % P;
    if (s0 + i >= 0) out[s0 + i] += a * amp;
  }
}
export function strum(out, sr, t0, chord, { dir = 'D', amp = 0.2, spread = 0.012, dur = 2, frets } = {}) {
  const fr = frets || CHORDS[chord].frets;
  const order = [0, 1, 2, 3, 4, 5]; if (dir === 'U') order.reverse();
  let k = 0;
  for (const s of order) { if (fr[s] < 0) continue; pluck(out, sr, t0 + k * spread, OPEN_MIDI[s] + fr[s], amp * (s < 2 ? 1.1 : 1), dur); k++; }
}
export function noise(out, amp = 0.002) { for (let i = 0; i < out.length; i++) out[i] += (rnd() * 2 - 1) * amp; }
// גוזר את הצלילים שמתחילים לפני t ממשיכים לצלצל – מדמה החלפת אקורד (משתיק את הקודם)
export function render(events, sr, len) {
  const out = new Float32Array(Math.round(len * sr));
  const sorted = [...events].sort((a, b) => a.t - b.t);
  sorted.forEach((e, i) => {
    const next = sorted[i + 1];
    const dur = next ? Math.max(0.05, next.t - e.t + 0.05) : 2;
    if (e.type === 'strum') strum(out, sr, e.t, e.chord, { dir: e.dir, dur, frets: e.frets });
    else pluck(out, sr, e.t, e.midi, 0.3, e.dur || 1.5);
  });
  noise(out);
  return out;
}
