// ספריית אקורדים למתחילים.
// frets: מיתר 6 (E עבה) → מיתר 1 (e דק). -1 = מושתק (x), 0 = פתוח.
// fingers: מספר אצבע לכל מיתר (0 = בלי אצבע).
export const OPEN_MIDI = [40, 45, 50, 55, 59, 64]; // E2 A2 D3 G3 B3 E4
export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const NOTE_HE = ['דו', 'דו#', 'רה', 'רה#', 'מי', 'פה', 'פה#', 'סול', 'סול#', 'לה', 'לה#', 'סי'];
// אינדקס 0 = מיתר 6
export const STRING_NAME = ['מיתר 6 (E עבה)', 'מיתר 5 (A)', 'מיתר 4 (D)', 'מיתר 3 (G)', 'מיתר 2 (B)', 'מיתר 1 (e דק)'];
export const STRING_SHORT = ['6', '5', '4', '3', '2', '1'];

export const CHORDS = {
  Em: { frets: [0, 2, 2, 0, 0, 0], fingers: [0, 2, 3, 0, 0, 0], name: 'מי מינור', tip: 'האקורד הכי קל: אצבעות 2 ו-3 על השריג השני, מיתרים 5 ו-4. פורטים על כל 6 המיתרים.' },
  Am: { frets: [-1, 0, 2, 2, 1, 0], fingers: [0, 0, 2, 3, 1, 0], name: 'לה מינור', tip: 'אותה צורה כמו E, רק מיתר אחד למטה. לא פורטים את מיתר 6.' },
  E: { frets: [0, 2, 2, 1, 0, 0], fingers: [0, 2, 3, 1, 0, 0], name: 'מי מז׳ור', tip: 'כמו Em + אצבע 1 על שריג 1 במיתר 3. כל 6 המיתרים.' },
  A: { frets: [-1, 0, 2, 2, 2, 0], fingers: [0, 0, 1, 2, 3, 0], name: 'לה מז׳ור', tip: 'שלוש אצבעות צפופות על שריג 2. כופפו את האצבעות כדי שמיתר 1 יצלצל.' },
  D: { frets: [-1, -1, 0, 2, 3, 2], fingers: [0, 0, 0, 1, 3, 2], name: 'רה מז׳ור', tip: 'משולש קטן על 3 המיתרים הדקים. פורטים רק מ-4 ומטה, לא את 5 ו-6.' },
  G: { frets: [3, 2, 0, 0, 0, 3], fingers: [2, 1, 0, 0, 0, 3], name: 'סול מז׳ור', tip: 'אצבע 2 על מיתר 6, אצבע 1 על מיתר 5, אצבע 3 על מיתר 1. כל 6 המיתרים.' },
  C: { frets: [-1, 3, 2, 0, 1, 0], fingers: [0, 3, 2, 0, 1, 0], name: 'דו מז׳ור', tip: 'מדרגות: 3-2-1. שימו לב שאצבע 2 לא נוגעת במיתר 3 הפתוח. בלי מיתר 6.' },
  Dm: { frets: [-1, -1, 0, 2, 3, 1], fingers: [0, 0, 0, 2, 3, 1], name: 'רה מינור', tip: 'כמו D, אבל מיתר 1 יורד לשריג 1 עם האצבע הראשונה.' },
  E7: { frets: [0, 2, 0, 1, 0, 0], fingers: [0, 2, 0, 1, 0, 0], name: 'מי שביעית', tip: 'כמו E בלי אצבע 3. רק שתי אצבעות.' },
  A7: { frets: [-1, 0, 2, 0, 2, 0], fingers: [0, 0, 2, 0, 3, 0], name: 'לה שביעית', tip: 'כמו A בלי האצבע האמצעית; מיתר 3 פתוח.' },
  D7: { frets: [-1, -1, 0, 2, 1, 2], fingers: [0, 0, 0, 2, 1, 3], name: 'רה שביעית', tip: 'משולש הפוך של D. פורטים מ-4 ומטה.' },
  G7: { frets: [3, 2, 0, 0, 0, 1], fingers: [3, 2, 0, 0, 0, 1], name: 'סול שביעית', tip: 'כמו G, רק במיתר 1 שריג 1 במקום 3.' },
  B7: { frets: [-1, 2, 1, 2, 0, 2], fingers: [0, 2, 1, 3, 0, 4], name: 'סי שביעית', tip: 'ארבע אצבעות. מיתר 2 פתוח. אקורד מאתגר, קחו את הזמן.' },
  Fmaj7: { frets: [-1, -1, 3, 2, 1, 0], fingers: [0, 0, 3, 2, 1, 0], name: 'פה מז׳ור 7', tip: 'ה-F הקל: מדרגות 3-2-1 על מיתרים 4-3-2, ומיתר 1 פתוח.' },
  Em7: { frets: [0, 2, 0, 0, 0, 0], fingers: [0, 2, 0, 0, 0, 0], name: 'מי מינור 7', tip: 'אצבע אחת בלבד: שריג 2 במיתר 5.' },
  Asus2: { frets: [-1, 0, 2, 2, 0, 0], fingers: [0, 0, 1, 2, 0, 0], name: 'לה סאס 2', tip: 'כמו A בלי האצבע על מיתר 2.' },
};

// מיתר הבס של כל אקורד (אינדקס 0 = מיתר 6)
export function bassString(chord) {
  const f = CHORDS[chord].frets;
  return f.findIndex((x) => x >= 0);
}

export const noteMidi = (stringIdx, fret) => OPEN_MIDI[stringIdx] + fret;
export const pcOf = (midi) => ((midi % 12) + 12) % 12;

export function chordNotes(chord) {
  const { frets } = CHORDS[chord];
  return frets.map((f, i) => (f < 0 ? null : noteMidi(i, f)));
}

// תבנית כרומה של אקורד לפי הצלילים שבאמת מנוגנים, כולל הרמוניות עליונות
let HARM = [0, 12, 19, 24, 28, 31, 34, 36].map((d, h) => [d, 0.65 ** h]);
export function setHarm(h) { HARM = h; }
export function chordTemplate(chord) {
  const t = new Float32Array(12);
  for (const m of chordNotes(chord)) {
    if (m == null) continue;
    for (const [d, w] of HARM) t[pcOf(m + d)] += w;
  }
  return normalize(t);
}

export function normalize(v) {
  let s = 0;
  for (const x of v) s += x * x;
  s = Math.sqrt(s) || 1;
  const o = new Float32Array(v.length);
  for (let i = 0; i < v.length; i++) o[i] = v[i] / s;
  return o;
}

export const TEMPLATES = Object.fromEntries(Object.keys(CHORDS).map((c) => [c, chordTemplate(c)]));
export const CHORD_PCS = Object.fromEntries(Object.keys(CHORDS).map((c) => [c, [...new Set(chordNotes(c).filter((m) => m != null).map(pcOf))]]));
