import { Analyzer, OnsetDetector } from '../src/audio/analysis.js';
import { compileSong, actById as nodeById } from '../src/data/songs.js';
import { poolFor, Grader, teacherReport, starsFor } from '../src/grade.js';
import { CHORDS } from '../src/data/chords.js';
import { render } from './synth.mjs';
const sr = 48000;
function simulate(id, mutate = () => {}, { speed = 1, jitter = 0.02 } = {}) {
  const song = compileSong(nodeById(id));
  const spb = 60 / song.bpm / speed, lead = 1.0;
  const play = [];
  song.events.forEach((e) => {
    const p = { t: lead + e.tb * spb + (Math.random() - 0.5) * 2 * jitter, type: e.type === 'strum' ? 'strum' : 'note', chord: e.chord, dir: e.dir, midi: e.midi, dur: e.durB * spb + 1 };
    if (mutate(e, p) === false) return;
    play.push(p);
  });
  const audio = render(play, sr, lead + song.lengthBeats * spb + 1.5);
  const an = new Analyzer(sr, { pitch: song.mono }); const od = new OnsetDetector();
  const g = new Grader(song.events.map((e) => ({ ...e, t: lead + e.tb * spb, dur: e.durB * spb })), { pool: poolFor(song.chords) });
  for (let i = 0; i < audio.length; i += 1024) for (const f of an.push(audio.subarray(i, i + 1024), i)) { g.addFrame(f); const o = od.step(f); if (o) g.addOnset(o); g.update(f.t); }
  g.finish();
  const rep = teacherReport(g.judged, { mono: song.mono });
  const acc = g.accuracy();
  console.log(`\n== ${id}: acc ${(acc * 100).toFixed(0)}% stars ${starsFor(acc)} score ${g.score} maxCombo ${g.maxCombo} events ${song.events.length}`);
  const tally = {}; g.judged.forEach((r) => tally[r.timing] = (tally[r.timing] || 0) + 1); console.log(tally);
  rep.issues.slice(0, 8).forEach((i) => console.log('  -', i.text));
  rep.tips.forEach((t) => console.log('  *', t.icon, t.title, '|', t.text.slice(0, 110)));
  return { g, rep, acc };
}
const which = process.argv[2];
if (!which || which === 'clean') for (const id of ['s-waves', 's-skip', 's-bday', 'r-camp', 's-hevenu', 's-grace']) simulate(id);
if (!which || which === 'mono') for (const id of ['p-open', 'p-ode', 'p-twinkle']) simulate(id);
if (!which || which === 'arp') for (const id of ['p-arp1', 'p-arp2', 'p-scarb', 'p-house', 'x-penta', 'x-hammer', 'x-bend']) simulate(id, () => {}, { jitter: 0.01 });
if (!which || which === 'errors') {
  // טעויות: בתיבה 3 מנגן A במקום D, מעברים ל-A מאחרים 150ms, מדלג על מכות בתיבה 6
  simulate('s-skip', (e, p) => {
    if (e.bar === 3 || e.bar === 4) p.chord = 'D';
    if (e.segStart && e.chord === 'A') p.t += 0.15;
    if (e.bar === 6 && e.beat > 2) return false;
  });
  // C עם מיתר 2 מת (שריג 1 לא נלחץ טוב) – מדמה ע"י frets מותאם
  simulate('s-bday', (e, p) => { if (p.chord === 'C') p.frets = [-1, 3, 2, 0, -1, 0]; });
  simulate('p-ode', (e, p) => { if (e.bar === 2) p.midi += 2; });
  simulate('s-skip', () => {}, { jitter: 0.0, speed: 1 }); 
}
