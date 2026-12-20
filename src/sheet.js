// מפענח דף אקורדים (כמו מטאב4יו): שורות אקורדים מעל שורות מילים, כותרות חלקים, קאפו וחזרות.
import { parseChordName, ensureChord } from './data/chords.js';

const SECTION_RE = /^\s*[\[(]?\s*(פזמון|בית|גשר|פתיחה|סיום|מעבר|אינטרו|סולו|chorus|verse|bridge|intro|outro|pre-?chorus|refrain)[^\n]{0,20}?[\])]?\s*:?\s*$/i;
const CAPO_RE = /(?:קאפו|capo)\s*(?:על\s*|בשריג\s*|on\s*|fret\s*)?(\d{1,2})/i;
const REPEAT_RE = /(?:^|\s)[x×](\d)|(\d)\s*[x×](?:\s|$)|פעמיים/i;
const JUNK = new Set(['|', '||', '-', '–', '/', '(', ')', '[', ']', '%', '...', '…', ':', '|:', ':|']);

function chordTokens(line) {
  const toks = line.replace(/[|()[\]]/g, ' ').trim().split(/\s+/).filter((t) => t && !JUNK.has(t));
  if (!toks.length) return null;
  const chords = [];
  let bad = 0;
  for (const t of toks) {
    if (/^[x×]\d$|^\d[x×]$/i.test(t)) continue;
    if (parseChordName(t)) chords.push(t.replace('♯', '#').replace('♭', 'b'));
    else bad++;
  }
  return chords.length && bad === 0 ? chords : null;
}

// מחזיר { title, artist, capo, lines: [{ section, chords, lyric, repeat }] }
export function parseSheet(text, { title = '', artist = '' } = {}) {
  const raw = text.replace(/\r/g, '').split('\n').map((l) => l.replace(/\u200f|\u200e/g, '').replace(/\s+$/, ''));
  let capo = 0;
  const m = text.match(CAPO_RE); if (m) capo = Math.min(11, +m[1]);
  const lines = [];
  let section = '';
  for (let i = 0; i < raw.length; i++) {
    const l = raw[i];
    if (!l.trim()) continue;
    if (CAPO_RE.test(l) && !chordTokens(l)) continue;
    if (SECTION_RE.test(l)) { section = l.replace(/[[\]():]/g, '').trim(); continue; }
    const ch = chordTokens(l);
    if (ch) {
      const next = raw[i + 1];
      const nextIsLyric = next && next.trim() && !chordTokens(next) && !SECTION_RE.test(next);
      const rep = (l.match(REPEAT_RE) || (nextIsLyric && next.match(REPEAT_RE)) || [])[0];
      const times = rep ? (/פעמיים/.test(rep) ? 2 : +(rep.match(/\d/) || [1])[0]) : 1;
      lines.push({ section, chords: ch, lyric: nextIsLyric ? next.trim().replace(REPEAT_RE, '').trim() : '', repeat: Math.min(4, times) });
      if (nextIsLyric) i++;
    } else if (!lines.length && !title && l.trim().length < 60) title = l.trim();
  }
  return { title, artist, capo, lines };
}

// בונה שיר מהניתוח. chordsPerBar: 1 = כל אקורד תיבה, 2 = שני אקורדים בתיבה, 0.5 = אקורד לשתי תיבות
export function buildSong(parsed, { bpm = 80, pattern, chordsPerBar = 1, id } = {}) {
  const bars = [], lines = [], sections = [];
  let lastSection = null;
  for (const ln of parsed.lines) {
    const chords = ln.chords.map((c) => ensureChord(c)).filter(Boolean);
    if (!chords.length) continue;
    for (let r = 0; r < ln.repeat; r++) {
      const start = bars.length;
      if (ln.section && ln.section !== lastSection) { sections.push({ name: ln.section, from: start, to: start }); lastSection = ln.section; }
      if (chordsPerBar >= 2) for (let i = 0; i < chords.length; i += 2) bars.push(chords.slice(i, i + 2).join(' '));
      else if (chordsPerBar === 0.5) for (const c of chords) bars.push(c, c);
      else for (const c of chords) bars.push(c);
      lines.push({ from: start, to: bars.length, lyric: ln.lyric, chords: ln.chords.join('  '), section: ln.section });
      if (sections.length) sections[sections.length - 1].to = bars.length;
    }
  }
  if (!sections.length && bars.length) sections.push({ name: 'כל השיר', from: 0, to: bars.length });
  return {
    id: id || 'my-' + Date.now().toString(36), kind: 'song', mine: true,
    title: parsed.title || 'שיר בלי שם', artist: parsed.artist || '', sub: parsed.artist || 'השיר שלי',
    meter: pattern.meter, bpm, strum: pattern.strum, pick: pattern.pick, bars, lines, sections: sections.filter((s) => s.to > s.from), capo: parsed.capo || 0,
    yt: `${parsed.title} ${parsed.artist}`.trim(), chordsPerBar, created: Date.now(),
  };
}
