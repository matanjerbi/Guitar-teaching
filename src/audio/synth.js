// סינתיסייזר גיטרה קטן (Karplus-Strong) – כדי לשמוע איך אקורד צריך להישמע
import { CHORDS, OPEN_MIDI } from '../data/chords.js';

function pluckInto(out, sr, t0, midi, amp) {
  const f = 440 * 2 ** ((midi - 69) / 12);
  const P = Math.max(2, Math.round(sr / f));
  const ring = new Float32Array(P);
  for (let i = 0; i < P; i++) ring[i] = Math.random() * 2 - 1;
  let idx = 0; const s0 = Math.round(t0 * sr);
  for (let i = 0; s0 + i < out.length; i++) {
    const a = ring[idx], b = ring[(idx + 1) % P];
    ring[idx] = 0.996 * (0.5 * a + 0.25 * (a + b));
    idx = (idx + 1) % P;
    out[s0 + i] += a * amp * Math.min(1, i / 30);
  }
}

export function chordBuffer(ctx, chord, { arpeggio = false } = {}) {
  const sr = ctx.sampleRate, dur = arpeggio ? 3.2 : 2.4;
  const buf = ctx.createBuffer(1, Math.round(sr * dur), sr);
  const out = buf.getChannelData(0);
  const fr = CHORDS[chord].frets;
  let k = 0;
  fr.forEach((f, s) => { if (f >= 0) { pluckInto(out, sr, arpeggio ? k * 0.28 : k * 0.018, OPEN_MIDI[s] + f, 0.22); k++; } });
  return buf;
}

export function noteBuffer(ctx, midi) {
  const sr = ctx.sampleRate;
  const buf = ctx.createBuffer(1, Math.round(sr * 1.6), sr);
  pluckInto(buf.getChannelData(0), sr, 0, midi, 0.35);
  return buf;
}
