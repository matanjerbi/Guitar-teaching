// ספריית אקורדים: צורות פתוחות למתחילים + מחולל צורות בארה לכל אקורד אחר.
// frets: מיתר 6 (E עבה) → מיתר 1 (e דק). -1 = מושתק, 0 = פתוח.
export const OPEN_MIDI = [40, 45, 50, 55, 59, 64]; // E2 A2 D3 G3 B3 E4
export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const NOTE_HE = ['דו', 'דו#', 'רה', 'רה#', 'מי', 'פה', 'פה#', 'סול', 'סול#', 'לה', 'לה#', 'סי'];
export const STRING_NAME = ['מיתר 6 (E עבה)', 'מיתר 5 (A)', 'מיתר 4 (D)', 'מיתר 3 (G)', 'מיתר 2 (B)', 'מיתר 1 (e דק)'];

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
  C7: { frets: [-1, 3, 2, 3, 1, 0], fingers: [0, 3, 2, 4, 1, 0], name: 'דו שביעית', tip: 'כמו C + אצבע 4 על שריג 3 במיתר 3.' },
  Fmaj7: { frets: [-1, -1, 3, 2, 1, 0], fingers: [0, 0, 3, 2, 1, 0], name: 'פה מז׳ור 7', tip: 'ה-F הקל: מדרגות 3-2-1 על מיתרים 4-3-2, ומיתר 1 פתוח.' },
  Cmaj7: { frets: [-1, 3, 2, 0, 0, 0], fingers: [0, 3, 2, 0, 0, 0], name: 'דו מז׳ור 7', tip: 'כמו C בלי האצבע הראשונה – מיתר 2 פתוח.' },
  Em7: { frets: [0, 2, 0, 0, 0, 0], fingers: [0, 2, 0, 0, 0, 0], name: 'מי מינור 7', tip: 'אצבע אחת בלבד: שריג 2 במיתר 5.' },
  Am7: { frets: [-1, 0, 2, 0, 1, 0], fingers: [0, 0, 2, 0, 1, 0], name: 'לה מינור 7', tip: 'כמו Am בלי האצבע על מיתר 3.' },
  Asus2: { frets: [-1, 0, 2, 2, 0, 0], fingers: [0, 0, 1, 2, 0, 0], name: 'לה סאס 2', tip: 'כמו A בלי האצבע על מיתר 2.' },
  Asus4: { frets: [-1, 0, 2, 2, 3, 0], fingers: [0, 0, 1, 2, 3, 0], name: 'לה סאס 4', tip: 'כמו A, ומיתר 2 עולה לשריג 3.' },
  Dsus2: { frets: [-1, -1, 0, 2, 3, 0], fingers: [0, 0, 0, 1, 3, 0], name: 'רה סאס 2', tip: 'כמו D, ומיתר 1 פתוח.' },
  Dsus4: { frets: [-1, -1, 0, 2, 3, 3], fingers: [0, 0, 0, 1, 2, 3], name: 'רה סאס 4', tip: 'כמו D, ומיתר 1 עולה לשריג 3.' },
  Cadd9: { frets: [-1, 3, 2, 0, 3, 0], fingers: [0, 2, 1, 0, 3, 0], name: 'דו אד 9', tip: 'כמו C, אבל מיתר 2 בשריג 3.' },
  'G/B': { frets: [-1, 2, 0, 0, 0, 3], fingers: [0, 1, 0, 0, 0, 3], name: 'סול עם סי בבס', tip: 'אקורד מעבר נפוץ בין C ל-Am.' },
  'F(s)': { frets: [-1, -1, 3, 2, 1, 1], fingers: [0, 0, 3, 2, 1, 1], name: 'F קטן', tip: 'F על 4 מיתרים: אצבע 1 שוכבת על מיתרים 1 ו-2 בשריג 1.', display: 'F' },
  F: { frets: [1, 3, 3, 2, 1, 1], fingers: [1, 3, 4, 2, 1, 1], name: 'פה מז׳ור (בארה)', tip: 'בארה: האצבע הראשונה שוכבת על כל המיתרים בשריג 1. לחץ עם הצד של האצבע, קרוב לשריג.', barre: 1 },
  Bm: { frets: [-1, 2, 4, 4, 3, 2], fingers: [0, 1, 3, 4, 2, 1], name: 'סי מינור (בארה)', tip: 'בארה בשריג 2 על מיתרים 5-1, וצורת Am מעליה.', barre: 2 },
  Bm7: { frets: [-1, 2, 4, 2, 3, 2], fingers: [0, 1, 3, 1, 2, 1], name: 'סי מינור 7', tip: 'בארה בשריג 2 עם שתי אצבעות בלבד מעליה – צעד ראשון ל-Bm.', barre: 2 },
};

// ───── תורת אקורדים: שם → צלילים ─────
const ENH = { Db: 'C#', Eb: 'D#', Gb: 'F#', Ab: 'G#', Bb: 'A#', Cb: 'B', Fb: 'E', 'E#': 'F', 'B#': 'C' };
const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], sus2: [0, 2, 7], sus4: [0, 5, 7], sus: [0, 5, 7], add9: [0, 2, 4, 7], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], dim: [0, 3, 6], dim7: [0, 3, 6, 9], aug: [0, 4, 8], 9: [0, 4, 7, 10, 2], 5: [0, 7], m9: [0, 3, 7, 10, 2], '7sus4': [0, 5, 7, 10] };
export const CHORD_RE = /^([A-G](?:#|b)?)(maj7|M7|m7|m6|m9|m|7sus4|sus2|sus4|sus|add9|dim7|dim|aug|6|7|9|5)?(?:\/([A-G](?:#|b)?))?$/;

export function parseChordName(raw) {
  const s = raw.trim().replace('♯', '#').replace('♭', 'b');
  const m = s.match(CHORD_RE);
  if (!m) return null;
  const root = ENH[m[1]] || m[1];
  let q = m[2] || '';
  if (q === 'M7') q = 'maj7';
  if (q === 'sus') q = 'sus4';
  const bass = m[3] ? ENH[m[3]] || m[3] : null;
  return { root, rootPc: NOTE_NAMES.indexOf(root), q, intervals: QUAL[q] || QUAL[''], bass, bassPc: bass ? NOTE_NAMES.indexOf(bass) : null, name: s };
}

// צורות בסיס להזזה לאורך הצוואר
const SHAPES = {
  E: { '': [0, 2, 2, 1, 0, 0], m: [0, 2, 2, 0, 0, 0], 7: [0, 2, 0, 1, 0, 0], m7: [0, 2, 0, 0, 0, 0], maj7: [0, 2, 1, 1, 0, 0], sus4: [0, 2, 2, 2, 0, 0] },
  A: { '': [-1, 0, 2, 2, 2, 0], m: [-1, 0, 2, 2, 1, 0], 7: [-1, 0, 2, 0, 2, 0], m7: [-1, 0, 2, 0, 1, 0], maj7: [-1, 0, 2, 1, 2, 0], sus2: [-1, 0, 2, 2, 0, 0], sus4: [-1, 0, 2, 2, 3, 0] },
};
function barreShape(p) {
  const pick = (set) => (set[p.q] ? p.q : p.q.startsWith('m') && !p.q.startsWith('maj') ? 'm' : p.q.includes('7') ? '7' : '');
  const qe = pick(SHAPES.E), qa = pick(SHAPES.A);
  const fe = (p.rootPc - 4 + 12) % 12 || 12;
  const fa = (p.rootPc - 9 + 12) % 12 || 12;
  const useA = fa <= fe;
  const base = useA ? SHAPES.A[qa] : SHAPES.E[qe];
  const f = useA ? fa : fe;
  return { frets: base.map((x) => (x < 0 ? -1 : x + f)), fingers: base.map((x) => (x < 0 ? 0 : x === 0 ? 1 : Math.min(4, x + 1))), barre: f };
}

// מוודא שאקורד קיים בספרייה (מייצר צורה אם צריך). מחזיר את המפתח או null.
export function ensureChord(name) {
  if (!name) return null;
  if (CHORDS[name]) return name;
  const p = parseChordName(name);
  if (!p) return null;
  const baseName = p.root + p.q;
  if (CHORDS[baseName]) {
    CHORDS[name] = p.bass ? { ...CHORDS[baseName], name: `${baseName} עם ${p.bass} בבס`, tip: `נגן ${baseName}. הבס ${p.bass} אופציונלי.` } : CHORDS[baseName];
    return name;
  }
  const sh = barreShape(p);
  CHORDS[name] = { ...sh, name: `${p.root + p.q} (בארה)`, tip: `אקורד בארה בשריג ${sh.barre}. אם עוד קשה – נסה קאפו או גרסה פשוטה.`, generated: true };
  return name;
}

export function bassString(chord) { return CHORDS[ensureChord(chord)].frets.findIndex((x) => x >= 0); }
export const noteMidi = (stringIdx, fret) => OPEN_MIDI[stringIdx] + fret;
export const pcOf = (midi) => ((midi % 12) + 12) % 12;
export function chordNotes(chord, capo = 0) {
  const { frets } = CHORDS[ensureChord(chord)];
  return frets.map((f, i) => (f < 0 ? null : noteMidi(i, f) + capo));
}

let HARM = [0, 12, 19, 24, 28, 31, 34, 36].map((d, h) => [d, 0.65 ** h]);
export function setHarm(h) { HARM = h; for (const k in TCACHE) delete TCACHE[k]; }
export function normalize(v) {
  let s = 0; for (const x of v) s += x * x; s = Math.sqrt(s) || 1;
  const o = new Float32Array(v.length); for (let i = 0; i < v.length; i++) o[i] = v[i] / s; return o;
}
export function chordTemplate(chord, capo = 0) {
  const t = new Float32Array(12);
  for (const m of chordNotes(chord, capo)) { if (m == null) continue; for (const [d, w] of HARM) t[pcOf(m + d)] += w; }
  return normalize(t);
}
const TCACHE = {};
export const getTemplate = (c, capo = 0) => (TCACHE[c + '@' + capo] ||= chordTemplate(c, capo));
export const getPcs = (c, capo = 0) => [...new Set(chordNotes(c, capo).filter((m) => m != null).map(pcOf))];
export const displayName = (c) => CHORDS[c]?.display || c;
export const TEMPLATES = new Proxy({}, { get: (_, c) => getTemplate(c) });
export const CHORD_PCS = new Proxy({}, { get: (_, c) => getPcs(c) });
