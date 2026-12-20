import { parseSheet, buildSong } from '../src/sheet.js';
import { PATTERNS, compileSong } from '../src/data/songs.js';
const txt = `שיר בדיקה
קאפו 2

פתיחה:
Am  F  C  G

בית:
Am          F
שורה ראשונה של מילים
C              G
שורה שנייה של מילים
Am     F    C   G   x2
שורה שלישית

פזמון:
F    G    Em   Am
מילים של פזמון
Dm   G7   C   Bm7/A
עוד מילים
`;
const p = parseSheet(txt);
console.log(p.title, 'capo', p.capo, p.lines.length);
p.lines.forEach(l => console.log(l.section, '|', l.chords.join(' '), '|', l.lyric, 'x'+l.repeat));
const s = buildSong(p, { pattern: PATTERNS.camp, bpm: 84 });
console.log(s.bars.join(' '), s.sections, s.lines.length);
const c = compileSong(s); console.log('events', c.events.length, 'chords', c.chords.join(','));
