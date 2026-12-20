// להקת ליווי סינתטית: תופים, בס ופד אקורדים, מתוזמנים בדיוק על שעון ה-AudioContext.
import { getPcs, chordNotes, pcOf } from '../data/chords.js';

let noiseBuf = null;
function noise(ctx) {
  if (noiseBuf && noiseBuf.sampleRate === ctx.sampleRate) return noiseBuf;
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}
function kick(ctx, out, t, v) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9 * v, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.32);
}
function snare(ctx, out, t, v) {
  const s = ctx.createBufferSource(); s.buffer = noise(ctx);
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 0.8;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5 * v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
  s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + 0.18);
}
function hat(ctx, out, t, v) {
  const s = ctx.createBufferSource(); s.buffer = noise(ctx);
  const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18 * v, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + 0.06);
}
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
function bass(ctx, out, t, dur, midi, v) {
  const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  o.type = 'triangle'; o.frequency.value = hz(midi);
  f.type = 'lowpass'; f.frequency.value = 600;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.55 * v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.25 * v, t + 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.95);
  o.connect(f); f.connect(g); g.connect(out); o.start(t); o.stop(t + dur);
}
function pad(ctx, out, t, dur, midis, v) {
  const g = ctx.createGain(), f = ctx.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.value = 1100; f.Q.value = 0.3;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.09 * v, t + 0.08); g.gain.setValueAtTime(0.09 * v, t + dur - 0.1); g.gain.linearRampToValueAtTime(0.0001, t + dur);
  f.connect(g); g.connect(out);
  for (const m of midis) for (const det of [-6, 6]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = det; o.connect(f); o.start(t); o.stop(t + dur + 0.02); }
}

// שורש האקורד (הצליל הנמוך) והטריאדה באזור האמצעי
function voicing(chord, capo) {
  const notes = chordNotes(chord, capo).filter((m) => m != null);
  const root = Math.min(...notes);
  let r = root; while (r > 47) r -= 12; while (r < 36) r += 12;
  const pcs = getPcs(chord, capo);
  const mids = pcs.map((pc) => { let m = 60 + ((pc - 0 + 12) % 12); if (m > 67) m -= 12; return m; }).sort((a, b) => a - b);
  return { bassMidi: r, pad: mids };
}

// מתזמן ליווי לכל השיר. מחזיר פונקציית עצירה.
export function scheduleBacking(engine, song, startCtx, secPerBeat, { vol = 0.7, drums = true } = {}) {
  const ctx = engine.ctx;
  const bus = ctx.createGain(); bus.gain.value = vol; bus.connect(engine.out);
  const { beats, meter } = song;
  const six8 = meter === '6/8';
  const capo = song.capo || 0;
  for (const seg of song.segments) {
    const t0 = startCtx + seg.start * secPerBeat, dur = (seg.end - seg.start) * secPerBeat;
    const v = voicing(seg.chord, capo);
    pad(ctx, bus, t0, dur, v.pad, 1);
    // בס: שורש בתחילת כל פעמה "חזקה", חמישית באמצע תיבה
    const segBeats = seg.end - seg.start;
    for (let b = 0; b < segBeats - 1e-6; b++) {
      const abs = seg.start + b, inBar = Math.round(abs) % beats;
      const strong = six8 ? true : inBar === 0 || (beats === 4 && inBar === 2);
      if (!strong) continue;
      const m = inBar === 0 || six8 ? v.bassMidi : v.bassMidi + 7;
      bass(ctx, bus, startCtx + abs * secPerBeat, Math.min(segBeats - b, beats === 4 ? 2 : beats) * secPerBeat, m, 1);
    }
  }
  if (drums) {
    const total = Math.ceil(song.lengthBeats);
    for (let b = 0; b < total; b++) {
      const t = startCtx + b * secPerBeat, inBar = b % beats;
      if (six8) { kick(ctx, bus, t, 0.8); hat(ctx, bus, t, 0.7); hat(ctx, bus, t + secPerBeat / 3, 0.5); if (inBar === 1) snare(ctx, bus, t, 0.6); else hat(ctx, bus, t + (2 * secPerBeat) / 3, 0.5); continue; }
      if (beats === 3) { if (inBar === 0) kick(ctx, bus, t, 0.8); else snare(ctx, bus, t, 0.35); hat(ctx, bus, t, 0.6); continue; }
      if (inBar === 0 || inBar === 2) kick(ctx, bus, t, 0.85);
      if (inBar === 1 || inBar === 3) snare(ctx, bus, t, 0.7);
      hat(ctx, bus, t, 0.7); hat(ctx, bus, t + secPerBeat / 2, 0.45);
    }
  }
  return () => { try { bus.gain.cancelScheduledValues(ctx.currentTime); bus.gain.setValueAtTime(0, ctx.currentTime); bus.disconnect(); } catch {} };
}
