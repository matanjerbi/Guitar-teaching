// תוכנית הלימוד: שני מסלולים שמתקדמים במקביל – אקורדים ופריטות.
// שירים: עממיים / נחלת הכלל בעיבוד פשוט, ותרגילים מקוריים.
import { CHORDS, bassString, noteMidi } from './chords.js';

// meter: '4/4' (8 משבצות שמיניות), '3/4' (6), '6/8' (6 משבצות, 2 פעמות של 3)
const METER = { '4/4': { beats: 4, spb: 2 }, '3/4': { beats: 3, spb: 2 }, '6/8': { beats: 2, spb: 3 } };

const rep = (arr, n) => Array.from({ length: n }, () => arr).flat();

export const TRACKS = [
  { id: 'chords', name: 'אקורדים', icon: '🎸', color: '#ff8a2a' },
  { id: 'picking', name: 'פריטות', icon: '🤌', color: '#7c6cff' },
];

export const NODES = [
  // ───────── מסלול אקורדים ─────────
  { id: 'c-em', track: 'chords', kind: 'chord', chord: 'Em', title: 'האקורד הראשון: Em', stage: 'צעדים ראשונים' },
  { id: 'c-am', track: 'chords', kind: 'chord', chord: 'Am', title: 'Am – לה מינור' },
  { id: 'c-em-am', track: 'chords', kind: 'change', chords: ['Em', 'Am'], title: 'דקת מעברים: Em ↔ Am' },
  { id: 's-waves', track: 'chords', kind: 'song', title: 'גלים', sub: 'תרגיל ראשון – רבעים', meter: '4/4', bpm: 66, strum: 'D.D.D.D.', bars: rep(['Em', 'Em', 'Am', 'Am'], 3).concat(['Em', 'Am', 'Em', 'Em']) },

  { id: 'c-d', track: 'chords', kind: 'chord', chord: 'D', title: 'D – רה מז׳ור', stage: 'שני אקורדים, שיר אחד' },
  { id: 'c-a', track: 'chords', kind: 'chord', chord: 'A', title: 'A – לה מז׳ור' },
  { id: 'c-d-a', track: 'chords', kind: 'change', chords: ['D', 'A'], title: 'דקת מעברים: D ↔ A' },
  { id: 's-skip', track: 'chords', kind: 'song', title: 'Skip to My Lou', sub: 'שיר עם אמריקאי · D, A', meter: '4/4', bpm: 76, strum: 'D.D.D.D.', bars: rep(['D', 'D', 'A', 'A', 'D', 'D', 'A', 'D'], 2) },

  { id: 'c-g', track: 'chords', kind: 'chord', chord: 'G', title: 'G – סול מז׳ור', stage: 'שלושת הגדולים' },
  { id: 'c-c', track: 'chords', kind: 'chord', chord: 'C', title: 'C – דו מז׳ור' },
  { id: 'c-g-c', track: 'chords', kind: 'change', chords: ['G', 'C'], title: 'דקת מעברים: G ↔ C' },
  { id: 's-bday', track: 'chords', kind: 'song', title: 'יום הולדת שמח', sub: 'Happy Birthday · 3/4 · G, C, D', meter: '3/4', bpm: 92, strum: 'D.D.D.', bars: rep(['G', 'D', 'D', 'G', 'G', 'C', 'G D', 'G'], 2) },
  { id: 's-saints', track: 'chords', kind: 'song', title: 'When the Saints', sub: 'שיר עם · G, C, D', meter: '4/4', bpm: 96, strum: 'D.D.D.D.', bars: rep(['G', 'G', 'G', 'G', 'G', 'G', 'D', 'D', 'G', 'G', 'C', 'C', 'G', 'D', 'G', 'G'], 1) },

  { id: 'r-camp', track: 'chords', kind: 'song', title: 'קצב המדורה', sub: 'המקצב הכי שימושי: ↓ ↓↑ ↑↓↑', meter: '4/4', bpm: 66, strum: 'D.DU.UDU', bars: rep(['G', 'Em', 'C', 'D'], 3), stage: 'מקצב' },
  { id: 's-susanna', track: 'chords', kind: 'song', title: 'Oh! Susanna', sub: 'שיר עם · מקצב מדורה', meter: '4/4', bpm: 76, strum: 'D.DU.UDU', bars: ['G', 'G', 'G', 'D', 'G', 'G', 'D', 'G', 'C', 'C', 'G', 'G', 'G', 'G', 'D', 'G'] },
  { id: 's-four', track: 'chords', kind: 'song', title: 'ארבעת האקורדים', sub: 'G D Em C – הרצף של אלף שירי פופ', meter: '4/4', bpm: 84, strum: 'D.DU.UDU', bars: rep(['G', 'D', 'Em', 'C'], 4) },

  { id: 'c-e', track: 'chords', kind: 'chord', chord: 'E', title: 'E – מי מז׳ור', stage: 'צבעים חדשים' },
  { id: 'c-dm', track: 'chords', kind: 'chord', chord: 'Dm', title: 'Dm – רה מינור' },
  { id: 'c-e7', track: 'chords', kind: 'chord', chord: 'E7', title: 'E7 – מי שביעית' },
  { id: 's-hevenu', track: 'chords', kind: 'song', title: 'הבאנו שלום עליכם', sub: 'שיר עם · Am, Dm, E7', meter: '4/4', bpm: 84, strum: 'D.DU.UDU', bars: ['Am', 'Am', 'Dm', 'Am', 'Am', 'Am', 'E7', 'Am', 'Am', 'Dm', 'Am', 'E7', 'Am', 'Dm', 'E7', 'Am'] },
  { id: 's-hava', track: 'chords', kind: 'song', title: 'הבה נגילה', sub: 'עיבוד פשוט · E, Am, Dm', meter: '4/4', bpm: 92, strum: 'D.DU.UDU', bars: ['E', 'E', 'E', 'E', 'E', 'E', 'Am', 'E', 'Am', 'Am', 'Dm', 'Dm', 'E', 'E', 'Am', 'E'] },
  { id: 's-grace', track: 'chords', kind: 'song', title: 'Amazing Grace', sub: 'מזמור עממי · 3/4', meter: '3/4', bpm: 84, strum: 'D.DUDU', bars: ['G', 'G7', 'C', 'G', 'G', 'Em', 'D', 'D', 'G', 'G7', 'C', 'G', 'G', 'D', 'G', 'G'] },

  // ───────── מסלול פריטות ─────────
  { id: 'p-open', track: 'picking', kind: 'song', title: 'המיתרים הפתוחים', sub: 'צליל אחד בכל פעם · 6 ← 1 ← 6', meter: '4/4', bpm: 60, mono: true, melody: '6:0:2 5:0:2 4:0:2 3:0:2 2:0:2 1:0:2 2:0:2 3:0:2 4:0:2 5:0:2 6:0:4 | 1:0:2 2:0:2 3:0:2 4:0:2 5:0:2 6:0:2 5:0:2 4:0:2 3:0:2 2:0:2 1:0:4', stage: 'צליל אחד' },
  { id: 'p-ode', track: 'picking', kind: 'song', title: 'האודה לשמחה', sub: 'בטהובן · מיתרים 1 ו-2', meter: '4/4', bpm: 72, mono: true, melody: '1:0:2 1:0:2 1:1:2 1:3:2 1:3:2 1:1:2 1:0:2 2:3:2 2:1:2 2:1:2 2:3:2 1:0:2 1:0:3 2:3:1 2:3:4 1:0:2 1:0:2 1:1:2 1:3:2 1:3:2 1:1:2 1:0:2 2:3:2 2:1:2 2:1:2 2:3:2 1:0:2 2:3:3 2:1:1 2:1:4', req: ['p-open'] },
  { id: 'p-twinkle', track: 'picking', kind: 'song', title: 'כוכב קטן', sub: 'Twinkle Twinkle · מיתרים 1-2', meter: '4/4', bpm: 80, mono: true, melody: '2:1:2 2:1:2 1:3:2 1:3:2 1:5:2 1:5:2 1:3:4 1:1:2 1:1:2 1:0:2 1:0:2 2:3:2 2:3:2 2:1:4 1:3:2 1:3:2 1:1:2 1:1:2 1:0:2 1:0:2 2:3:4 1:3:2 1:3:2 1:1:2 1:1:2 1:0:2 1:0:2 2:3:4', req: ['p-ode'] },
  { id: 'p-arp1', track: 'picking', kind: 'song', title: 'פריטה ראשונה: בס-3-2-1', sub: 'אגודל על הבס, 3 אצבעות על 3-2-1', meter: '4/4', bpm: 56, pick: 'B.3.2.1.', bars: rep(['Em', 'Em', 'Am', 'Am'], 3), req: ['p-open', 'c-em-am'], stage: 'ארפג׳ו' },
  { id: 'p-arp2', track: 'picking', kind: 'song', title: 'פריטה זורמת: p-i-m-a-m-i', sub: 'G · C · D', meter: '4/4', bpm: 60, pick: 'B3212321', bars: rep(['G', 'C', 'G', 'D'], 3), req: ['p-arp1', 'c-g-c'] },
  { id: 'p-scarb', track: 'picking', kind: 'song', title: 'Scarborough Fair', sub: 'בלדה אנגלית עתיקה · 3/4', meter: '3/4', bpm: 72, pick: 'B32123', bars: ['Am', 'Am', 'G', 'Am', 'C', 'Am', 'D', 'Am', 'Am', 'C', 'G', 'Am', 'G', 'Em', 'D', 'Am'], req: ['p-arp2'] },
  { id: 'c-fmaj7', track: 'picking', kind: 'chord', chord: 'Fmaj7', title: 'Fmaj7 – ה-F הקל', req: ['p-scarb'] },
  { id: 'p-house', track: 'picking', kind: 'song', title: 'House of the Rising Sun', sub: 'בלוז עממי · 6/8', meter: '6/8', bpm: 40, pick: 'B32123', bars: ['Am', 'C', 'D', 'Fmaj7', 'Am', 'C', 'E', 'E', 'Am', 'C', 'D', 'Fmaj7', 'Am', 'E', 'Am', 'E'], req: ['c-fmaj7', 'c-e'] },
];

// כל צומת דורש את הקודם במסלול שלו (אלא אם הוגדר req)
NODES.forEach((n, i) => {
  if (n.req) return;
  const prev = NODES.slice(0, i).reverse().find((p) => p.track === n.track);
  n.req = prev ? [prev.id] : [];
});

export const nodeById = (id) => NODES.find((n) => n.id === id);

// הופך שיר לרשימת אירועים בזמן (בפעמות)
export function compileSong(node) {
  const { beats, spb } = METER[node.meter];
  const slots = beats * spb;
  const events = [], segments = [];
  if (node.melody) {
    let slot = 0;
    for (const tok of node.melody.split(/\s+/)) {
      if (tok === '|' || !tok) continue;
      const [s, f, len] = tok.split(':').map(Number);
      const idx = 6 - s;
      events.push({ type: 'note', tb: slot / spb, string: idx, fret: f, midi: noteMidi(idx, f), mono: true, lenB: len / spb });
      slot += len;
    }
    const total = Math.ceil(slot / slots) * slots;
    return finalize(node, events, segments, total / spb, beats);
  }
  node.bars.forEach((bar, bi) => {
    const parts = bar.split(' ');
    parts.forEach((ch, pi) => {
      const start = bi * beats + (pi * beats) / parts.length;
      segments.push({ start, end: start + beats / parts.length, chord: ch });
    });
    for (let s = 0; s < slots; s++) {
      const tb = bi * beats + s / spb;
      const seg = segments.filter((g) => g.start <= tb + 1e-6).pop();
      const tok = (node.strum || node.pick)[s];
      if (!tok || tok === '.') continue;
      if (node.strum) events.push({ type: 'strum', tb, dir: tok, chord: seg.chord });
      else {
        const idx = tok === 'B' ? bassString(seg.chord) : 6 - Number(tok);
        const f = CHORDS[seg.chord].frets[idx];
        if (f < 0) continue;
        events.push({ type: 'note', tb, string: idx, fret: f, midi: noteMidi(idx, f), chord: seg.chord });
      }
    }
  });
  return finalize(node, events, segments, node.bars.length * beats, beats);
}

function finalize(node, events, segments, lengthBeats, beats) {
  let prevChord = null;
  events.forEach((e, i) => {
    const nx = events[i + 1];
    e.durB = nx ? nx.tb - e.tb : Math.max(1, e.lenB || 1);
    e.bar = Math.floor(e.tb / beats + 1e-6) + 1;
    e.beat = Math.floor((e.tb % beats) + 1e-6) + 1;
    e.segStart = e.chord != null && e.chord !== prevChord;
    e.prevChord = prevChord;
    if (e.chord) prevChord = e.chord;
    e.idx = i;
  });
  return { node, events, segments, lengthBeats, beats, bpm: node.bpm, meter: node.meter, spb: METER[node.meter].spb, mono: !!node.mono, chords: [...new Set(segments.map((s) => s.chord))] };
}
