// מודל המיומנויות: מה אתה יודע, כמה טוב, ומה מתחיל להישכח.
import { get, save } from './state.js';

const DAY = 86400000;
const S = () => (get().skills ||= { chords: {}, changes: {}, tempo: {}, songs: {}, picking: { s: 0, n: 0 }, flowSongs: 0, sets: 0, hum: 0, sheets: 0, lessons: 0 });
const pairKey = (a, b) => [a, b].sort().join('|');

// דעיכה: עד 25% אחרי חודשיים בלי תרגול
export const decayed = (s, t) => (t ? s * (1 - Math.min(0.25, ((Date.now() - t) / DAY) * 0.004)) : s);

export function chordScore(c) { const x = S().chords[c]; return x ? decayed(x.s, x.t) : 0; }
export function chordRaw(c) { return S().chords[c]?.s || 0; }
export function changeBest(a, b) { return S().changes[pairKey(a, b)]?.best || 0; }
export function changeSpeed(a, b) { return S().changes[pairKey(a, b)]?.ms || null; }
export const skills = S;

export function onChordAttempt(c, { clean, ok }) {
  const x = (S().chords[c] ||= { s: 0, n: 0, t: 0 });
  const v = clean ? 100 : ok ? 65 : 10;
  const w = x.n < 5 ? 0.3 : 0.15;
  x.s = Math.round(x.s * (1 - w) + v * w);
  x.n++; x.t = Date.now();
  save();
}
export function setChordKnown(c, s = 80) { S().chords[c] = { s: Math.max(chordRaw(c), s), n: 5, t: Date.now() }; save(); }

export function onChanges(a, b, perMin, avgMs) {
  const k = pairKey(a, b);
  const x = (S().changes[k] ||= { best: 0, last: 0, t: 0 });
  x.best = Math.max(x.best, Math.round(perMin)); x.last = Math.round(perMin); x.t = Date.now();
  if (avgMs) x.ms = x.ms ? Math.round(x.ms * 0.6 + avgMs * 0.4) : Math.round(avgMs);
  save();
}

export function onLesson() { S().lessons++; save(); }

// אחרי שיר / תרגיל
export function onSongResult(act, { grader, rep, speed, stars, singMode }) {
  const sk = S();
  const bpm = act.bpm * speed;
  // אקורדים מתוך השיר
  for (const row of rep?.chordRows || []) {
    const x = (sk.chords[row.chord] ||= { s: 0, n: 0, t: 0 });
    const w = Math.min(0.35, 0.05 * row.n);
    x.s = Math.round(x.s * (1 - w) + row.acc * 100 * w); x.n += row.n; x.t = Date.now();
  }
  // מעברים: אם המעבר הצליח ברוב הפעמים בקצב השיר – זה אומר X מעברים בדקה
  const beatsPerChange = {};
  const segs = grader?.events?.filter((e) => e.segStart && e.prevChord) || [];
  const okBy = {};
  for (const r of grader?.judged || []) {
    const e = r.ev; if (!e.segStart || !e.prevChord || e.prevChord === e.chord) continue;
    const k = pairKey(e.prevChord, e.chord);
    (okBy[k] ||= { n: 0, ok: 0 }).n++;
    if (r.ok) okBy[k].ok++;
  }
  if (segs.length > 1) {
    const avgBeats = (segs[segs.length - 1].tb - segs[0].tb) / Math.max(1, segs.length - 1);
    for (const [k, v] of Object.entries(okBy)) if (v.n >= 2 && v.ok / v.n >= 0.75) beatsPerChange[k] = avgBeats;
    for (const [k, b] of Object.entries(beatsPerChange)) {
      const perMin = Math.min(60, bpm / Math.max(1, b));
      const [a, c] = k.split('|'); onChanges(a, c, perMin);
    }
  }
  const fl = grader?.flow?.() || { flow: 0, stops: 0 };
  // קצב: אם התרגיל עבר
  if (stars > 0 && act.strum) {
    const key = act.strum.includes('U') ? (act.strum === 'DUDUDUDU' ? 'eighths' : 'pattern') : 'quarters';
    sk.tempo[key] = Math.max(sk.tempo[key] || 0, Math.round(bpm));
    if (act.strum === 'D.DU.UDU') sk.tempo.camp = Math.max(sk.tempo.camp || 0, Math.round(bpm));
  }
  if (act.pick || (act.mono && act.id.startsWith('p-'))) {
    const p = sk.picking; const v = (grader?.accuracy?.() || 0) * 100;
    p.s = Math.round(p.s * 0.8 + v * 0.2); p.n++;
  }
  // שירים
  if (!act.drill && act.kind === 'song') {
    const x = (sk.songs[act.id] ||= { best: 0, full: 0, flow: 0, plays: 0, t: 0 });
    x.plays++; x.t = Date.now();
    x.best = Math.max(x.best, stars);
    if (speed >= 1) x.full = Math.max(x.full, stars);
    if (speed >= 1 && stars > 0) x.flow = Math.max(x.flow, fl.flow);
    if (speed >= 1 && stars > 0 && fl.stops === 0 && fl.flow >= 0.97 && !x.clean) { x.clean = true; sk.flowSongs++; }
    if (singMode && speed >= 1 && fl.flow >= 0.9 && !x.hum) { x.hum = true; sk.hum++; }
    if (act.id.startsWith('my-') && stars > 0 && !x.sheet) { x.sheet = true; sk.sheets++; }
  }
  save();
  return fl;
}

export const songsDone = (minStars = 1) => Object.entries(S().songs).filter(([id, x]) => x.full >= minStars && !id.startsWith('p-') && !id.startsWith('x-')).length;
export const changesAtLeast = (min) => Object.values(S().changes).filter((x) => x.best >= min).length;
export function onSet(n) { S().sets = Math.max(S().sets || 0, n); save(); }

// החולשות הבולטות כרגע (לבניית אימון ולתצוגה)
export function weaknesses() {
  const sk = S();
  const chords = Object.entries(sk.chords).map(([c, x]) => ({ c, s: decayed(x.s, x.t), raw: x.s, t: x.t })).sort((a, b) => a.s - b.s);
  const changes = Object.entries(sk.changes).map(([k, x]) => ({ pair: k.split('|'), best: x.best, t: x.t })).sort((a, b) => a.best - b.best);
  return { chords, changes };
}
