import { Analyzer, OnsetDetector } from '../src/audio/analysis.js';
import { compileSong } from '../src/data/songs.js';
import { Grader, poolFor } from '../src/grade.js';
import { CHORDS, ensureChord } from '../src/data/chords.js';
import { render } from './synth.mjs';
const sr = 48000;
const act = { id: 'my-t', kind: 'song', meter: '4/4', bpm: 80, strum: 'D.DU.UDU', bars: ['Am', 'F(s)', 'C', 'G', 'Am', 'F(s)', 'C', 'G'], capo: 2 };
const song = compileSong(act); const spb = 60 / 80, lead = 1;
for (const wrongCapo of [false, true]) {
  const play = song.events.map((e) => ({ t: lead + e.tb * spb, type: 'strum', chord: e.chord, dir: e.dir, frets: CHORDS[e.chord].frets.map((f) => (f < 0 ? -1 : f + (wrongCapo ? 0 : 2))) }));
  const audio = render(play, sr, lead + song.lengthBeats * spb + 1.5);
  const an = new Analyzer(sr, { pitch: false }); const od = new OnsetDetector();
  const g = new Grader(song.events.map((e) => ({ ...e, t: lead + e.tb * spb, dur: e.durB * spb })), { pool: poolFor(song.chords), capo: 2 });
  for (let i = 0; i < audio.length; i += 1024) for (const f of an.push(audio.subarray(i, i + 1024), i)) { g.addFrame(f); const o = od.step(f); if (o) g.addOnset(o); g.update(f.t); }
  g.finish();
  console.log(wrongCapo ? 'without capo (should fail):' : 'with capo 2:', Math.round(g.accuracy() * 100) + '%', 'flow', g.flow());
}
// barre chord generation
for (const c of ['Bm', 'F#m', 'C#m', 'Bb', 'G#', 'Am7', 'Dsus4', 'A/C#', 'Ebmaj7']) { const k = ensureChord(c); console.log(c, k && CHORDS[k].frets.join(',')); }
