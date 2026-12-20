// ספריית הפעילויות: שיעורי אקורד, דקות מעברים, תרגילי קצב, שירים, פריטות, סולו ובארה.
// השירים המובנים הם שירי עם / נחלת הכלל בעיבוד פשוט, או תרגילים מקוריים.
import { CHORDS, bassString, noteMidi, ensureChord } from './chords.js';

export const METER = { '4/4': { beats: 4, spb: 2 }, '3/4': { beats: 3, spb: 2 }, '6/8': { beats: 2, spb: 3 } };
const rep = (arr, n) => Array.from({ length: n }, () => arr).flat();

// דפוסי פריטה (שמיניות; 6/8 – שש משבצות)
export const PATTERNS = {
  quarters: { name: 'רבעים ↓ ↓ ↓ ↓', meter: '4/4', strum: 'D.D.D.D.' },
  eighths: { name: 'שמיניות ↓↑↓↑', meter: '4/4', strum: 'DUDUDUDU' },
  camp: { name: 'מקצב המדורה ↓ ↓↑ ↑↓↑', meter: '4/4', strum: 'D.DU.UDU' },
  pop: { name: 'פופ ↓ ↓ ↓↑ ↓↑', meter: '4/4', strum: 'D.D.DUDU' },
  ballad34: { name: 'בלדה 3/4 ↓ ↓↑ ↓↑', meter: '3/4', strum: 'D.DUDU' },
  waltz: { name: 'ואלס 3/4 ↓ ↓ ↓', meter: '3/4', strum: 'D.D.D.' },
  six8: { name: '6/8 ↓ ↓↑ ↓ ↓↑', meter: '6/8', strum: 'D.UD.U' },
  pick4: { name: 'פריטה בס-3-2-1', meter: '4/4', pick: 'B.3.2.1.' },
  pima: { name: 'פריטה p-i-m-a-m-i', meter: '4/4', pick: 'B3212321' },
  pick68: { name: 'פריטה 6/8', meter: '6/8', pick: 'B32123' },
};

const drill = (id, title, sub, chord, pattern, bpm, bars, extra = {}) => ({ id, kind: 'song', drill: true, title, sub, meter: PATTERNS[pattern].meter, bpm, strum: PATTERNS[pattern].strum, pick: PATTERNS[pattern].pick, bars: Array.isArray(chord) ? rep(chord, Math.ceil(bars / chord.length)).slice(0, bars) : rep([chord], bars), ...extra });

export const ACTS = [
  // ── שיעורי אקורד ──
  ...['Em', 'Am', 'D', 'A', 'E', 'G', 'C', 'Dm', 'E7', 'A7', 'B7', 'D7', 'G7', 'Fmaj7', 'F(s)', 'Bm7', 'F', 'Bm'].map((c) => ({ id: 'c-' + c, kind: 'chord', chord: c, title: `אקורד ${CHORDS[c].display || c}` })),
  // ── דקות מעברים ──
  ...[['Em', 'Am'], ['D', 'A'], ['A', 'E'], ['G', 'C'], ['C', 'D'], ['G', 'D'], ['Am', 'Dm'], ['Em', 'G'], ['Am', 'E'], ['C', 'Am'], ['D', 'Em'], ['C', 'Fmaj7'], ['E7', 'Am'], ['C', 'F(s)'], ['Am', 'F'], ['G', 'Bm7'], ['F', 'Bm']].map(([a, b]) => ({ id: `ch-${a}-${b}`, kind: 'change', chords: [a, b], title: `דקת מעברים: ${CHORDS[a].display || a} ↔ ${CHORDS[b].display || b}` })),
  // ── תרגילי קצב (מקצב על אקורד אחד/שניים) ──
  drill('d-q60', 'שומר קצב · 60', 'דקה של רבעים בלי לעצור', ['Em', 'Em', 'Am', 'Am'], 'quarters', 60, 15),
  drill('d-q80', 'קצב 80', 'רבעים ב-80 BPM, דקה', ['G', 'G', 'C', 'C'], 'quarters', 80, 20),
  drill('d-8th70', 'שמיניות', '↓↑↓↑ ב-70 BPM, דקה', ['Am', 'Am', 'Em', 'Em'], 'eighths', 70, 18),
  drill('d-camp70', 'מקצב המדורה · 70', '↓ ↓↑ ↑↓↑ – המקצב הכי שימושי', ['G', 'G', 'D', 'D'], 'camp', 70, 18),
  drill('d-camp90', 'מקצב המדורה · 90', 'אותו מקצב, מהר יותר', ['G', 'D', 'Em', 'C'], 'camp', 90, 22),
  drill('d-camp110', 'מקצב המדורה · 110', 'מהירות של שירי קצב', ['G', 'D', 'Em', 'C'], 'camp', 110, 28),
  drill('d-ballad', 'מקצב בלדה 3/4', '↓ ↓↑ ↓↑ בשלושה רבעים', ['C', 'C', 'Am', 'Am', 'F(s)', 'F(s)', 'G', 'G'], 'ballad34', 80, 16),
  drill('d-six8', 'מקצב 6/8', '↓ ↓↑ ↓ ↓↑', ['Am', 'Am', 'E', 'E'], 'six8', 50, 16),

  // ── שירים (רצועת אקורדים) ──
  { id: 's-waves', kind: 'song', title: 'גלים', sub: 'תרגיל ראשון · Em, Am', meter: '4/4', bpm: 66, strum: 'D.D.D.D.', bars: rep(['Em', 'Em', 'Am', 'Am'], 3).concat(['Em', 'Am', 'Em', 'Em']), level: 1 },
  { id: 's-skip', kind: 'song', title: 'Skip to My Lou', sub: 'שיר עם אמריקאי · D, A', meter: '4/4', bpm: 76, strum: 'D.D.D.D.', bars: rep(['D', 'D', 'A', 'A', 'D', 'D', 'A', 'D'], 2), level: 1, yt: 'Skip to My Lou' },
  { id: 's-clementine', kind: 'song', title: 'Clementine', sub: 'שיר עם · 3/4 · G, D7', meter: '3/4', bpm: 96, strum: 'D.D.D.', bars: ['G', 'G', 'G', 'D7', 'D7', 'D7', 'G', 'G', 'G', 'G', 'D7', 'D7', 'G', 'D7', 'G', 'G'], level: 2, yt: 'Oh My Darling Clementine folk song' },
  { id: 's-bday', kind: 'song', title: 'יום הולדת שמח', sub: 'Happy Birthday · 3/4 · G, C, D', meter: '3/4', bpm: 92, strum: 'D.D.D.', bars: rep(['G', 'D', 'D', 'G', 'G', 'C', 'G D', 'G'], 2), level: 2 },
  { id: 's-saints', kind: 'song', title: 'When the Saints', sub: 'שיר עם · G, C, D', meter: '4/4', bpm: 96, strum: 'D.D.D.D.', bars: ['G', 'G', 'G', 'G', 'G', 'G', 'D', 'D', 'G', 'G', 'C', 'C', 'G', 'D', 'G', 'G'], level: 2, yt: 'When the Saints Go Marching In' },
  { id: 's-redriver', kind: 'song', title: 'Red River Valley', sub: 'שיר עם · G, C, D', meter: '4/4', bpm: 88, strum: 'D.DU.UDU', bars: ['G', 'G', 'G', 'D', 'G', 'G', 'D', 'D', 'G', 'G', 'C', 'C', 'G', 'D', 'G', 'G'], level: 3, yt: 'Red River Valley folk song' },
  { id: 'r-camp', kind: 'song', title: 'קצב המדורה', sub: 'G Em C D עם המקצב המלא', meter: '4/4', bpm: 70, strum: 'D.DU.UDU', bars: rep(['G', 'Em', 'C', 'D'], 3), level: 3 },
  { id: 's-susanna', kind: 'song', title: 'Oh! Susanna', sub: 'שיר עם · מקצב מדורה', meter: '4/4', bpm: 80, strum: 'D.DU.UDU', bars: ['G', 'G', 'G', 'D', 'G', 'G', 'D', 'G', 'C', 'C', 'G', 'G', 'G', 'G', 'D', 'G'], level: 3, yt: 'Oh Susanna Stephen Foster' },
  { id: 's-four', kind: 'song', title: 'ארבעת האקורדים', sub: 'G D Em C – הרצף של אלף שירי פופ', meter: '4/4', bpm: 84, strum: 'D.DU.UDU', bars: rep(['G', 'D', 'Em', 'C'], 4), level: 3 },
  { id: 's-swing', kind: 'song', title: 'Swing Low, Sweet Chariot', sub: 'ספיריצ׳ואל עממי · G, C, D7', meter: '4/4', bpm: 76, strum: 'D.DU.UDU', bars: ['G', 'G', 'C', 'G', 'G', 'G', 'D7', 'D7', 'G', 'G', 'C', 'G', 'G', 'D7', 'G', 'G'], level: 3, yt: 'Swing Low Sweet Chariot' },
  { id: 's-hevenu', kind: 'song', title: 'הבאנו שלום עליכם', sub: 'שיר עם · Am, Dm, E7', meter: '4/4', bpm: 84, strum: 'D.DU.UDU', bars: ['Am', 'Am', 'Dm', 'Am', 'Am', 'Am', 'E7', 'Am', 'Am', 'Dm', 'Am', 'E7', 'Am', 'Dm', 'E7', 'Am'], level: 4, yt: 'הבאנו שלום עליכם' },
  { id: 's-hava', kind: 'song', title: 'הבה נגילה', sub: 'עיבוד פשוט · E, Am, Dm', meter: '4/4', bpm: 92, strum: 'D.DU.UDU', bars: ['E', 'E', 'E', 'E', 'E', 'E', 'Am', 'E', 'Am', 'Am', 'Dm', 'Dm', 'E', 'E', 'Am', 'E'], level: 4, yt: 'הבה נגילה' },
  { id: 's-niggun', kind: 'song', title: 'ניגון במינור', sub: 'ניגון חסידי בסגנון עממי · Am, Dm, E7, G, C', meter: '4/4', bpm: 88, strum: 'D.DU.UDU', bars: ['Am', 'Am', 'Dm', 'Dm', 'G', 'G', 'C', 'E7', 'Am', 'Am', 'Dm', 'Dm', 'Am', 'E7', 'Am', 'Am'], level: 4 },
  { id: 's-grace', kind: 'song', title: 'Amazing Grace', sub: 'מזמור עממי · 3/4', meter: '3/4', bpm: 84, strum: 'D.DUDU', bars: ['G', 'G7', 'C', 'G', 'G', 'Em', 'D', 'D', 'G', 'G7', 'C', 'G', 'G', 'D', 'G', 'G'], level: 4, yt: 'Amazing Grace hymn' },
  { id: 's-valley', kind: 'song', title: 'Down in the Valley', sub: 'שיר עם · 3/4 · D, A7', meter: '3/4', bpm: 100, strum: 'D.DUDU', bars: ['D', 'D', 'D', 'A7', 'A7', 'A7', 'A7', 'D', 'D', 'D', 'D', 'A7', 'A7', 'A7', 'A7', 'D'], level: 4, yt: 'Down in the Valley folk song' },
  { id: 's-shenandoah', kind: 'song', title: 'Shenandoah', sub: 'בלדה עממית · C, F, Am, G', meter: '4/4', bpm: 72, strum: 'D.D.DUDU', bars: ['C', 'C', 'F(s)', 'C', 'Am', 'Am', 'F(s)', 'C', 'C', 'G', 'Am', 'F(s)', 'C', 'G', 'C', 'C'], level: 5, yt: 'Shenandoah folk song' },

  // ── פריטות ──
  { id: 'p-open', kind: 'song', title: 'המיתרים הפתוחים', sub: 'צליל אחד בכל פעם', meter: '4/4', bpm: 60, mono: true, melody: '6:0:2 5:0:2 4:0:2 3:0:2 2:0:2 1:0:2 2:0:2 3:0:2 4:0:2 5:0:2 6:0:4 1:0:2 2:0:2 3:0:2 4:0:2 5:0:2 6:0:2 5:0:2 4:0:2 3:0:2 2:0:2 1:0:4' },
  { id: 'p-ode', kind: 'song', title: 'האודה לשמחה', sub: 'בטהובן · מיתרים 1 ו-2', meter: '4/4', bpm: 72, mono: true, melody: '1:0:2 1:0:2 1:1:2 1:3:2 1:3:2 1:1:2 1:0:2 2:3:2 2:1:2 2:1:2 2:3:2 1:0:2 1:0:3 2:3:1 2:3:4 1:0:2 1:0:2 1:1:2 1:3:2 1:3:2 1:1:2 1:0:2 2:3:2 2:1:2 2:1:2 2:3:2 1:0:2 2:3:3 2:1:1 2:1:4', yt: 'Ode to Joy Beethoven' },
  { id: 'p-twinkle', kind: 'song', title: 'כוכב קטן', sub: 'Twinkle Twinkle · מיתרים 1-2', meter: '4/4', bpm: 80, mono: true, melody: '2:1:2 2:1:2 1:3:2 1:3:2 1:5:2 1:5:2 1:3:4 1:1:2 1:1:2 1:0:2 1:0:2 2:3:2 2:3:2 2:1:4 1:3:2 1:3:2 1:1:2 1:1:2 1:0:2 1:0:2 2:3:4 1:3:2 1:3:2 1:1:2 1:1:2 1:0:2 1:0:2 2:3:4' },
  { id: 'p-arp1', kind: 'song', title: 'פריטה ראשונה: בס-3-2-1', sub: 'אגודל על הבס, 3 אצבעות על 3-2-1', meter: '4/4', bpm: 56, pick: 'B.3.2.1.', bars: rep(['Em', 'Em', 'Am', 'Am'], 3), drill: true },
  { id: 'p-arp2', kind: 'song', title: 'פריטה זורמת: p-i-m-a-m-i', sub: 'G · C · D', meter: '4/4', bpm: 60, pick: 'B3212321', bars: rep(['G', 'C', 'G', 'D'], 3), drill: true },
  { id: 'p-scarb', kind: 'song', title: 'Scarborough Fair', sub: 'בלדה אנגלית עתיקה · 3/4 בפריטה', meter: '3/4', bpm: 72, pick: 'B32123', bars: ['Am', 'Am', 'G', 'Am', 'C', 'Am', 'D', 'Am', 'Am', 'C', 'G', 'Am', 'G', 'Em', 'D', 'Am'], yt: 'Scarborough Fair traditional' },
  { id: 'p-house', kind: 'song', title: 'House of the Rising Sun', sub: 'בלוז עממי · 6/8 בפריטה', meter: '6/8', bpm: 40, pick: 'B32123', bars: ['Am', 'C', 'D', 'Fmaj7', 'Am', 'C', 'E', 'E', 'Am', 'C', 'D', 'Fmaj7', 'Am', 'E', 'Am', 'E'], yt: 'House of the Rising Sun traditional' },

  // ── סולו (צלילים בודדים; L = לגאטו בלי פריטה, B = בנד לגובה הזה) ──
  { id: 'x-riff', kind: 'song', title: 'ריף ראשון', sub: 'ריף מקורי על המיתרים העבים', meter: '4/4', bpm: 80, mono: true, melody: '6:0:2 6:3:2 6:5:3 6:0:1 6:3:2 6:6:1 6:5:3 6:0:2 6:3:2 6:5:3 6:3:1 6:0:6 | 6:0:2 6:3:2 6:5:3 6:0:1 6:3:2 6:6:1 6:5:3 6:0:2 6:3:2 6:5:3 6:3:1 6:0:6' },
  { id: 'x-penta', kind: 'song', title: 'הקופסה הפנטטונית', sub: 'לה מינור פנטטוני · שריג 5', meter: '4/4', bpm: 70, mono: true, melody: '6:5:2 6:8:2 5:5:2 5:7:2 4:5:2 4:7:2 3:5:2 3:7:2 2:5:2 2:8:2 1:5:2 1:8:2 1:8:2 1:5:2 2:8:2 2:5:2 3:7:2 3:5:2 4:7:2 4:5:2 5:7:2 5:5:2 6:8:2 6:5:4' },
  { id: 'x-hammer', kind: 'song', title: 'האמר-און ופול-אוף', sub: 'פורטים פעם אחת, הצליל השני – רק ביד שמאל', meter: '4/4', bpm: 66, mono: true, melody: '3:5:2 3:7:2:L 3:5:2 3:7:2:L 2:5:2 2:8:2:L 2:5:2 2:8:2:L 3:7:2 3:5:2:L 3:7:2 3:5:2:L 2:8:2 2:5:2:L 2:8:2 2:5:4:L' },
  { id: 'x-slide', kind: 'song', title: 'סלייד', sub: 'מחליקים את האצבע בין השריגים בלי להרים', meter: '4/4', bpm: 66, mono: true, melody: '3:5:2 3:7:2:L 3:7:2 3:5:2:L 2:5:2 2:8:2:L 2:8:2 2:5:2:L 1:5:2 1:8:2:L 1:8:2 1:5:2:L 3:5:2 3:7:2:L 3:7:4' },
  { id: 'x-bend', kind: 'song', title: 'בנד', sub: 'דוחפים את המיתר עד שהצליל עולה טון שלם', meter: '4/4', bpm: 60, mono: true, melody: '3:7:2 3:9:4:B 2:8:2 2:10:4:B 3:7:2 3:9:4:B 2:8:2 2:10:4:B 1:5:4 2:8:4 2:10:8:B' },
  { id: 'x-solo1', kind: 'song', title: 'סולו ראשון', sub: 'סולו קצר בפנטטוני עם האמר ובנד', meter: '4/4', bpm: 76, mono: true, melody: '1:5:2 1:8:2 2:5:2 2:8:2 3:5:2 3:7:2:L 3:5:2 4:7:2 4:5:4 3:7:2 3:9:2:B 3:7:2 3:5:2 4:7:6 | 2:5:2 2:8:2 1:5:2 1:8:2 1:5:2 2:8:2 2:5:2 3:7:2 3:5:2 3:7:2:L 3:5:2 4:7:2 5:5:8' },
];

export const actById = (id) => ACTS.find((a) => a.id === id) || mySong(id);
export const SONGS = () => ACTS.filter((a) => a.kind === 'song' && !a.drill && !a.id.startsWith('x-') && !a.id.startsWith('p-'));

// שירים שהמשתמש ייבא (נטענים מה-state)
let MY = [];
export const setMySongs = (arr) => { MY = arr || []; };
export const mySongs = () => MY;
function mySong(id) { return MY.find((s) => s.id === id); }

// הופך שיר/תרגיל לרשימת אירועים בזמן (בפעמות). opts.from/to – טווח תיבות (לופ של חלק)
export function compileSong(act, { from = 0, to = null } = {}) {
  const { beats, spb } = METER[act.meter];
  const slots = beats * spb;
  const events = [], segments = [];
  if (act.melody) {
    let slot = 0;
    for (const tok of act.melody.split(/\s+/)) {
      if (tok === '|' || !tok) continue;
      const [s, f, len, flag] = tok.split(':');
      const idx = 6 - Number(s);
      events.push({ type: 'note', tb: slot / spb, string: idx, fret: +f, midi: noteMidi(idx, +f), mono: true, lenB: +len / spb, legato: flag === 'L', bend: flag === 'B' });
      slot += +len;
    }
    const total = Math.ceil(slot / slots) * slots;
    return finalize(act, events, segments, total / spb, beats);
  }
  const bars = act.bars.slice(from, to ?? act.bars.length);
  const pat = act.strum || act.pick;
  bars.forEach((bar, bi) => {
    const parts = bar.split(' ').map((c) => ensureChord(c) || 'Em');
    parts.forEach((ch, pi) => {
      const start = bi * beats + (pi * beats) / parts.length;
      segments.push({ start, end: start + beats / parts.length, chord: ch, bar: from + bi });
    });
    for (let s = 0; s < slots; s++) {
      const tb = bi * beats + s / spb;
      const seg = segments.filter((g) => g.start <= tb + 1e-6).pop();
      const tok = pat[s % pat.length];
      if (!tok || tok === '.') continue;
      if (act.strum) events.push({ type: 'strum', tb, dir: tok, chord: seg.chord });
      else {
        const idx = tok === 'B' ? bassString(seg.chord) : 6 - Number(tok);
        const f = CHORDS[seg.chord].frets[idx];
        if (f < 0) continue;
        events.push({ type: 'note', tb, string: idx, fret: f, midi: noteMidi(idx, f), chord: seg.chord });
      }
    }
  });
  return finalize(act, events, segments, bars.length * beats, beats, from);
}

function finalize(act, events, segments, lengthBeats, beats, barOffset = 0) {
  let prevChord = null;
  events.forEach((e, i) => {
    const nx = events[i + 1];
    e.durB = nx ? nx.tb - e.tb : Math.max(1, e.lenB || 1);
    e.bar = Math.floor(e.tb / beats + 1e-6) + 1 + barOffset;
    e.beat = Math.floor((e.tb % beats) + 1e-6) + 1;
    e.segStart = e.chord != null && e.chord !== prevChord;
    e.prevChord = prevChord;
    if (e.chord) prevChord = e.chord;
    e.idx = i;
  });
  return { node: act, events, segments, lengthBeats, beats, bpm: act.bpm, meter: act.meter, spb: METER[act.meter].spb, mono: !!act.mono, capo: act.capo || 0, chords: [...new Set(segments.map((s) => s.chord))], barOffset };
}

// חלוקה לחלקים (לשלב "חלקים" ביחידת שיר)
export function sectionsOf(act) {
  if (act.sections?.length) return act.sections;
  if (!act.bars) return [];
  const n = act.bars.length;
  if (n <= 8) return [{ name: 'כל השיר', from: 0, to: n }];
  const half = Math.ceil(n / 2);
  return [{ name: 'חלק א׳', from: 0, to: half }, { name: 'חלק ב׳', from: half, to: n }];
}
