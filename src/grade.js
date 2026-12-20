// שיפוט ביצוע: תזמון, אקורד נכון, מיתרים שלא צלצלו, וסיכום "הערות מורה".
import { CHORDS, STRING_NAME, NOTE_NAMES, OPEN_MIDI, pcOf, chordTemplate, getTemplate, getPcs, ensureChord, displayName } from './data/chords.js';
import { midiFromHz } from './audio/analysis.js';

export const cos = (a, b) => { let s = 0, na = 0, nb = 0; for (let i = 0; i < 12; i++) { s += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; } return s / Math.sqrt(na * nb || 1); };
export const ALL_CHORDS = ['Em', 'Am', 'E', 'A', 'D', 'G', 'C', 'Dm', 'E7', 'A7', 'D7', 'G7', 'B7', 'Fmaj7', 'Em7'];
export const BASIC = ['Em', 'Am', 'E', 'A', 'D', 'G', 'C', 'Dm'];
export const poolFor = (chords) => [...new Set([...chords.map(ensureChord).filter(Boolean), ...BASIC])];

// חיפוש בינארי – המסגרות ממוינות לפי זמן
export function firstFrame(frames, t) { let lo = 0, hi = frames.length; while (lo < hi) { const m = (lo + hi) >> 1; if (frames[m].t < t) lo = m + 1; else hi = m; } return lo; }
export function avgChroma(frames, t0, t1, gate = 0) {
  const acc = new Float32Array(12); let n = 0, rms = 0;
  for (let i = firstFrame(frames, t0); i < frames.length; i++) {
    const f = frames[i];
    if (f.t > t1) break;
    rms += f.rms;
    if (f.rms < gate) continue;
    for (let k = 0; k < 12; k++) acc[k] += f.chroma[k];
    n++;
  }
  return { chroma: acc, n, energy: acc.reduce((a, b) => a + b, 0) };
}

// מה שמעתי לעומת מה שציפיתי
export function matchChord(chroma, expected, pool = ALL_CHORDS, capo = 0) {
  const ranked = pool.map((c) => [c, cos(chroma, getTemplate(c, capo))]).sort((a, b) => b[1] - a[1]);
  const exp = cos(chroma, getTemplate(expected, capo));
  const [best, bestCos] = ranked[0];
  const ok = best === expected || (exp >= bestCos - 0.035 && exp > 0.72);
  return { ok, exp, best: ok ? expected : best, bestCos, ranked };
}

// אבחון: אילו מיתרים לא צלצלו, ואילו צלילים זרים נשמעו
export function diagnose(chroma, chord, capo = 0) {
  const mx = Math.max(...chroma) || 1;
  const obs = chroma.map((v) => v / mx);
  const tmpl = getTemplate(chord, capo); const tm = Math.max(...tmpl);
  const pcs = getPcs(chord, capo);
  const { frets } = CHORDS[chord];
  const weak = [];
  for (const pc of pcs) {
    const expected = tmpl[pc] / tm;
    if (expected > 0.25 && obs[pc] < expected * 0.18) {
      // מיתרים שמנגנים את הצליל הזה
      const strings = frets.map((f, i) => (f >= 0 && pcOf(OPEN_MIDI[i] + f + capo) === pc ? i : -1)).filter((i) => i >= 0);
      // מיתר שנלחץ (לא פתוח) – הסבירות שהוא "מת" גבוהה יותר
      weak.push({ pc, strings });
    }
  }
  const foreign = [];
  for (let pc = 0; pc < 12; pc++) if (tmpl[pc] / tm < 0.12 && obs[pc] > 0.6) foreign.push(pc);
  // מיתר מושתק שמצלצל?
  const mutedRinging = frets.map((f, i) => (f < 0 && foreign.includes(pcOf(OPEN_MIDI[i] + capo)) ? i : -1)).filter((i) => i >= 0);
  return { weak, foreign, mutedRinging };
}

export function diagnoseText(chord, d) {
  const out = [];
  for (const w of d.weak) {
    const s = w.strings.map((i) => STRING_NAME[i]);
    const fretted = w.strings.filter((i) => CHORDS[chord].frets[i] > 0);
    if (fretted.length) out.push(`${s.join(' / ')} לא צלצל (צליל ${NOTE_NAMES[w.pc]}) – לחץ חזק יותר עם קצה האצבע, קרוב לשריג`);
    else out.push(`${s.join(' / ')} הפתוח לא צלצל (צליל ${NOTE_NAMES[w.pc]}) – כנראה אצבע שכנה נוגעת בו. כופף את האצבעות`);
  }
  for (const i of d.mutedRinging) out.push(`ניגנת את ${STRING_NAME[i]} – באקורד ${chord} לא פורטים עליו`);
  const other = d.foreign.filter((pc) => !d.mutedRinging.some((i) => pcOf(OPEN_MIDI[i]) === pc));
  if (other.length && !d.mutedRinging.length) out.push(`נשמע צליל זר (${other.map((p) => NOTE_NAMES[p]).join(', ')}) – אולי אצבע על השריג הלא נכון`);
  return out;
}

const TIMING = [[0.06, 'perfect', 100], [0.11, 'great', 70], [0.18, 'good', 40]];
export const JUDGE_HE = { perfect: 'מושלם!', great: 'מעולה', good: 'טוב', miss: 'פספוס', wrong: 'אקורד לא נכון', note: 'צליל לא נכון' };

// שופט אינקרמנטלי: מקבל מסגרות והתקפות בזמן אמת וסוגר אירועים כשהחלון שלהם עבר
export class Grader {
  // events: [{t: ctx-seconds, type, chord, dir, midi, string, mono, bar, beat, segStart, prevChord, idx}]
  constructor(events, { gate = 0.004, pool = ALL_CHORDS, timingOn = true, capo = 0, chordCheck = true } = {}) {
    this.events = events.map((e) => ({ ...e }));
    this.gate = gate; this.pool = pool; this.timingOn = timingOn; this.capo = capo; this.chordCheck = chordCheck;
    this.frames = []; this.onsets = []; this.used = new Set(); this.hitStr = [];
    this.next = 0; this.score = 0; this.combo = 0; this.maxCombo = 0; this.judged = [];
  }
  multiplier() { return this.combo >= 30 ? 4 : this.combo >= 20 ? 3 : this.combo >= 10 ? 2 : 1; }
  addFrame(f) { this.frames.push(f); }
  addOnset(o) { this.onsets.push(o); }

  // לסגור אירועים שעבר חלון השיפוט שלהם
  update(now) {
    const done = [];
    while (this.next < this.events.length) {
      const e = this.events[this.next];
      const until = e.t + Math.min(0.4, Math.max(0.22, (e.dur || 0.5) * 0.8));
      if (now < until) break;
      done.push(this.judge(e));
      this.next++;
    }
    return done;
  }
  finish() { return this.update(Infinity); }

  nearestOnset(t, win = 0.22, minS = 0) {
    let best = null, bd = win;
    for (let i = this.onsets.length - 1; i >= 0; i--) {
      const o = this.onsets[i];
      if (o.t < t - win - 0.5) break;
      const d = Math.abs(o.t - t);
      if (d <= bd && !this.used.has(o) && o.strength >= minS) { bd = d; best = o; }
    }
    return best;
  }

  minStrength() {
    const h = this.hitStr;
    if (h.length < 4) return 0;
    const srt = [...h].sort((a, b) => a - b);
    return srt[srt.length >> 1] * 0.22;
  }

  judge(e) {
    const r = { ev: e, timing: 'miss', dt: null, points: 0, ok: false, notes: [] };
    const strum = e.type === 'strum';
    const o = this.nearestOnset(e.t, 0.22, strum ? this.minStrength() : 0);
    if (o) {
      this.used.add(o);
      if (strum) this.hitStr.push(o.strength);
      if (this.hitStr.length > 16) this.hitStr.shift();
      r.dt = o.t - e.t;
      const ad = Math.abs(r.dt);
      const tg = TIMING.find(([lim]) => ad <= lim);
      r.timing = tg ? tg[1] : 'good';
      r.points = tg ? tg[2] : 30;
    }
    const at = o ? o.t : e.t;
    const end = Math.min(at + Math.max(0.12, Math.min(0.4, (e.dur || 0.5) * 0.85)), at + 0.4);
    if (e.type === 'strum') {
      const { chroma, n } = avgChroma(this.frames, at + 0.05, end, this.gate);
      if (!this.chordCheck) { r.chordOk = true; r.heard = null; }
      else if (n >= 2) {
        const m = matchChord(chroma, e.chord, this.pool, this.capo);
        r.heard = m.best; r.match = m.exp; r.chordOk = m.ok;
        const d = diagnose(chroma, e.chord, this.capo);
        r.diag = d;
        r.clean = !d.weak.length && !d.mutedRinging.length;
      } else { r.heard = null; r.chordOk = false; }
    } else if (e.type === 'note') {
      r.chordOk = this.checkNote(e, at, end, r);
    }
    if (!o && (!this.timingOn || e.mono) && r.chordOk) { r.timing = 'good'; r.points = 40; }
    if (r.timing === 'miss') r.ok = false;
    else if (!r.chordOk) { r.ok = false; r.points = Math.round(r.points * 0.25); r.timing = e.type === 'strum' ? 'wrong' : 'note'; }
    else r.ok = true;
    if (r.ok) { this.combo++; this.maxCombo = Math.max(this.maxCombo, this.combo); } else this.combo = 0;
    r.points *= this.multiplier();
    if (r.ok && r.clean === false) r.points = Math.round(r.points * 0.8);
    this.score += r.points;
    r.combo = this.combo; r.mult = this.multiplier();
    this.judged.push(r);
    return r;
  }

  checkNote(e, at, end, r) {
    if (e.mono) {
      const midiExp = e.midi + this.capo;
      const ps = []; for (let i = firstFrame(this.frames, at + 0.03); i < this.frames.length && this.frames[i].t < Math.min(end, at + 0.2); i++) { const f = this.frames[i]; if (f.pitch > 0 && f.conf > 0.6) ps.push(midiFromHz(f.pitch)); }
      if (!ps.length) { r.heard = null; return false; }
      ps.sort((a, b) => a - b);
      const m = Math.round(ps[ps.length >> 1]);
      r.heardMidi = m;
      return pcOf(m) === pcOf(midiExp);
    }
    // ארפג'ו: איזה צליל "נכנס" ברגע הפריטה
    const before = avgChroma(this.frames, at - 0.09, at - 0.01, 0).chroma;
    const after = avgChroma(this.frames, at + 0.02, Math.min(end, at + 0.14), 0).chroma;
    const nb = Math.max(...before) || 1, na = Math.max(...after) || 1, scale = Math.max(nb, na);
    const nov = after.map((v, i) => Math.max(0, v - before[i] * 0.9) / scale);
    const pc = pcOf(e.midi + this.capo), mx = Math.max(...nov);
    r.heardPc = nov.indexOf(mx);
    if (mx < 0.02) return true; // לא ניתן לקבוע – לא מענישים
    return nov[pc] >= mx * 0.35 || (after[pc] / na > 0.45 && nov[pc] > 0.015);
  }

  // זרימה: כמה מהמכות נוגנו בכלל (בלי קשר לאקורד), וכמה "עצירות" (2+ מכות רצופות שנעלמו)
  flow() {
    const st = this.judged.filter((r) => r.ev.type === 'strum' || r.ev.mono);
    if (!st.length) return { flow: 1, stops: 0 };
    let stops = 0, run = 0;
    for (const r of st) { if (r.timing === 'miss') { run++; if (run === 2) stops++; } else run = 0; }
    return { flow: st.filter((r) => r.timing !== 'miss').length / st.length, stops };
  }

  accuracy() {
    if (!this.judged.length) return 0;
    return this.judged.filter((r) => r.ok).length / this.judged.length;
  }
}

// כוכבים לפי דיוק
export const starsFor = (acc) => (acc >= 0.9 ? 3 : acc >= 0.75 ? 2 : acc >= 0.55 ? 1 : 0);

const fmtMs = (s) => `${Math.round(Math.abs(s) * 1000)}ms`;
const where = (e) => `תיבה ${e.bar}, פעמה ${e.beat}`;

// הופך את רשימת השיפוטים להערות מורה מפורטות + תובנות
export function teacherReport(judged, { mono = false } = {}) {
  const issues = [];
  const byChord = {}; const changes = {};
  let dts = [], upMiss = 0, upTot = 0, downMiss = 0, downTot = 0;
  for (const r of judged) {
    const e = r.ev;
    if (r.dt != null) dts.push(r.dt);
    if (e.dir === 'U') { upTot++; if (r.timing === 'miss') upMiss++; }
    if (e.dir === 'D') { downTot++; if (r.timing === 'miss') downMiss++; }
    if (e.type === 'strum') {
      const c = (byChord[e.chord] ||= { n: 0, ok: 0, wrongAs: {}, weak: {} });
      c.n++;
      if (r.chordOk) c.ok++; else if (r.heard) c.wrongAs[r.heard] = (c.wrongAs[r.heard] || 0) + 1;
      if (r.diag) for (const w of r.diag.weak) for (const s of w.strings) c.weak[s] = (c.weak[s] || 0) + 1;
    }
    if (e.segStart && e.prevChord && e.prevChord !== e.chord) {
      const k = `${e.prevChord}→${e.chord}`;
      const ch = (changes[k] ||= { n: 0, bad: 0, late: 0, lateSum: 0 });
      ch.n++;
      if (!r.ok) ch.bad++;
      if (r.dt != null && r.dt > 0.1) { ch.late++; ch.lateSum += r.dt; }
    }
    // הערה ספציפית
    if (r.timing === 'miss') issues.push({ t: e.t, sev: 2, text: `${where(e)}: פספסת את ה${e.type === 'strum' ? (e.dir === 'U' ? 'מכה למעלה' : 'מכה למטה') : 'צליל'}${e.chord ? ` (${e.chord})` : ''}` });
    else if (e.type === 'strum' && !r.chordOk) issues.push({ t: e.t, sev: 3, text: r.heard ? `${where(e)}: היה צריך ${e.chord} – שמעתי משהו שדומה ל-${r.heard}` : `${where(e)}: האקורד ${e.chord} לא נשמע ברור` });
    else if (e.type === 'note' && !r.chordOk) {
      const exp = `${STRING_NAME[e.string]}${e.fret ? ` שריג ${e.fret}` : ' פתוח'}`;
      const heard = r.heardMidi != null ? ` – שמעתי ${NOTE_NAMES[pcOf(r.heardMidi)]}` : r.heardPc != null ? ` – שמעתי ${NOTE_NAMES[r.heardPc]}` : '';
      issues.push({ t: e.t, sev: 3, text: `${where(e)}: היה צריך ${NOTE_NAMES[pcOf(e.midi)]} (${exp})${heard}` });
    } else if (r.dt != null && Math.abs(r.dt) > 0.11) issues.push({ t: e.t, sev: 1, text: `${where(e)}: ${r.dt > 0 ? 'איחרת' : 'הקדמת'} ב-${fmtMs(r.dt)}${e.segStart && e.prevChord !== e.chord ? ` במעבר ל-${e.chord}` : ''}` });
    if (r.ok && e.type === 'strum' && r.diag && (r.diag.weak.length || r.diag.mutedRinging.length)) {
      const t = diagnoseText(e.chord, r.diag)[0];
      if (t) issues.push({ t: e.t, sev: 1, text: `${where(e)} (${e.chord}): ${t}` });
    }
  }
  // תובנות כלליות
  const tips = [];
  const chordRows = Object.entries(byChord).map(([c, v]) => ({ chord: c, acc: v.ok / v.n, ...v })).sort((a, b) => a.acc - b.acc);
  const worst = chordRows[0];
  if (worst && worst.acc < 0.8) {
    const conf = Object.entries(worst.wrongAs).sort((a, b) => b[1] - a[1])[0];
    tips.push({ icon: '🎯', title: `האקורד שהכי צריך עבודה: ${worst.chord}`, text: `יצא נקי ב-${Math.round(worst.acc * 100)}% מהפעמים${conf ? `, ולפעמים נשמע כמו ${conf[0]}` : ''}. ${CHORDS[worst.chord].tip}`, practice: { kind: 'chord', chord: worst.chord } });
  }
  for (const row of chordRows) {
    const s = Object.entries(row.weak).sort((a, b) => b[1] - a[1])[0];
    if (s && s[1] >= Math.max(2, row.n * 0.3)) {
      tips.push({ icon: '🔇', title: `${STRING_NAME[s[0]]} לא מצלצל ב-${row.chord}`, text: `קרה ב-${s[1]} מתוך ${row.n} פריטות. ${CHORDS[row.chord].frets[s[0]] > 0 ? 'לחץ עם קצה האצבע ממש ליד השריג (לא באמצע).' : 'המיתר הפתוח נחנק – כנראה כרית של אצבע שכנה נוגעת בו. הרם ועגל את האצבעות.'}` });
      break;
    }
  }
  const chRows = Object.entries(changes).map(([k, v]) => ({ k, ...v, rate: (v.bad + v.late) / v.n })).filter((r) => r.n >= 2).sort((a, b) => b.rate - a.rate);
  if (chRows[0] && chRows[0].rate >= 0.34 && chRows[0].n >= 2) {
    const [a, b] = chRows[0].k.split('→');
    tips.push({ icon: '🔁', title: `המעבר הקשה: ${a} ← ${b}`, text: `${chRows[0].late ? `איחרת בממוצע ${fmtMs(chRows[0].lateSum / Math.max(1, chRows[0].late))}. ` : ''}טיפ: התחל להזיז את האצבעות כבר במכה האחרונה של ${a} – עדיף מיתרים פתוחים לרגע מאשר לאחר. תרגל "דקת מעברים" של המעבר הזה.`, practice: { kind: 'change', chords: [a, b] } });
  }
  if (dts.length >= 6) {
    const mean = dts.reduce((s, x) => s + x, 0) / dts.length;
    const half = dts.length >> 1;
    const m1 = dts.slice(0, half).reduce((s, x) => s + x, 0) / half, m2 = dts.slice(half).reduce((s, x) => s + x, 0) / (dts.length - half);
    if (mean > 0.045) tips.push({ icon: '🐢', title: 'אתה נגרר אחרי המטרונום', text: `בממוצע ${fmtMs(mean)} אחרי הפעמה. נסה לספור בקול "1-2-3-4" ולהקשיב לקליק.` });
    else if (mean < -0.045) tips.push({ icon: '🐇', title: 'אתה ממהר', text: `בממוצע ${fmtMs(mean)} לפני הפעמה. נשום, ותן לקליק "להוביל".` });
    else if (m2 - m1 > 0.05) tips.push({ icon: '📉', title: 'הקצב נשבר לקראת הסוף', text: 'בהתחלה היית מדויק ואחר כך התחלת לאחר. כנראה עייפות או חלק קשה – נסה את השיר ב-80% מהירות.' });
    else if (m1 - m2 > 0.05) tips.push({ icon: '⏩', title: 'האצת לקראת הסוף', text: 'בהתחלה היית מדויק ואחר כך התחלת לרוץ קדימה. התמקד בקליק.' });
    const sd = Math.sqrt(dts.reduce((s, x) => s + (x - mean) ** 2, 0) / dts.length);
    if (sd > 0.07 && Math.abs(mean) <= 0.045) tips.push({ icon: '🎚️', title: 'התזמון לא יציב', text: `הסטייה מהפעמה קופצת (±${fmtMs(sd)}). נסה לנגן את השיר ב-70% ולהתמקד רק בקצב.` });
  }
  if (upTot >= 6 && upMiss / upTot > 0.4 && upMiss / upTot > (downMiss / Math.max(1, downTot)) + 0.2) tips.push({ icon: '⬆️', title: 'המכות למעלה חלשות', text: 'הרבה מכות למעלה לא נשמעו. במכה למעלה מספיק לפגוע ב-3-4 המיתרים הדקים – אבל היד צריכה לעבור דרכם.' });
  if (!tips.length && judged.length) tips.push({ icon: '🌟', title: 'ביצוע נקי!', text: mono ? 'הצלילים מדויקים. נסה להעלות מהירות.' : 'האקורדים יצאו נקיים והתזמון טוב. אפשר להעלות מהירות או לעבור הלאה.' });
  issues.sort((a, b) => a.t - b.t);
  return { issues, tips, chordRows };
}

export { chordTemplate };
