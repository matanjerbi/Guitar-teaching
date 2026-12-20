// המאמן: בונה "אימון היום" לפי התחנה הבאה, החולשות ומה שמתחיל להישכח.
import { get } from './state.js';
import { STATIONS, currentStation, critProgress, branchUnlocked, BRANCHES } from './data/stations.js';
import { ACTS, actById, SONGS, mySongs, compileSong, sectionsOf } from './data/songs.js';
import { chordScore, chordRaw, changeBest, weaknesses, skills, decayed } from './skills.js';
import { CHORDS } from './data/chords.js';

const ns = (id) => get().nodes[id] || {};
const dn = (c) => CHORDS[c]?.display || c;
const known = (c) => chordScore(c) >= 55;

export function songMinutes(act, speed = 1) {
  try { const s = compileSong(act); return Math.max(1, (s.lengthBeats * 60) / act.bpm / speed / 60 + 0.4); } catch { return 2; }
}

// השלב הבא ביחידת שיר
export function nextStep(act) {
  const st = ns(act.id).steps || {};
  if (!st.listen) return { step: 'listen' };
  if (!(st.rhythm >= 1)) return { step: 'rhythm' };
  const secs = sectionsOf(act);
  for (let i = 0; i < secs.length; i++) if (!(st.parts?.[i] >= 1)) return { step: 'parts', part: i };
  return { step: 'perform' };
}
export const STEP_HE = { listen: 'הכרות', rhythm: 'מקצב לבד', parts: 'חלקים', perform: 'הופעה' };

// השיר הבא שכדאי ללמוד: האקורדים שלו מוכרים, ועוד לא הושלם במהירות מלאה
export function nextSong(exclude = []) {
  const pool = [...SONGS(), ...mySongs()].filter((a) => !exclude.includes(a.id));
  const ready = (a) => [...new Set(a.bars.flatMap((b) => b.split(' ')))].every((c) => chordRaw(c) >= 50 || !CHORDS[c]);
  const notDone = pool.filter((a) => !(ns(a.id).fullStars >= 1));
  return notDone.filter(ready).sort((a, b) => (a.level || 3) - (b.level || 3))[0] || notDone.sort((a, b) => (a.level || 3) - (b.level || 3))[0] || null;
}

function speedFor(id) {
  const n = ns(id);
  if (n.fullStars >= 1) return 1;
  if (!n.bestSpeed) return 0.8;
  return Math.min(1, Math.round((n.bestSpeed + 0.1) * 10) / 10);
}

function blockForCrit(c, station) {
  const why = `לתחנה "${station.title}": ${c.label}`;
  const p = critProgress(c);
  const prog = p.unit === '⭐' ? '' : ` (עכשיו ${p.cur}${p.unit || ''} מתוך ${p.target}${p.unit || ''})`;
  switch (c.t) {
    case 'calib': return { mode: 'calib', title: 'כיול מיקרופון', why, min: 1 };
    case 'lessons':
    case 'chord': { const ch = c.c || 'Em'; return { mode: 'lesson', act: actById('c-' + ch), title: `אקורד ${dn(ch)}`, why: why + prog, min: 2 }; }
    case 'change': return { mode: 'change', act: actById(`ch-${c.a}-${c.b}`), title: `מעברים ${dn(c.a)} ↔ ${dn(c.b)}`, why: why + prog, min: 1.5 };
    case 'act': {
      const a = actById(c.id);
      if (a.kind === 'song' && !a.drill && !a.mono && !a.id.startsWith('p-')) return songBlock(a, why);
      const sp = c.full ? speedFor(a.id) : Math.max(0.7, speedFor(a.id));
      return { mode: 'play', act: a, speed: sp, title: a.title, why: why + (sp < 1 ? ` · היום ב-${Math.round(sp * 100)}%` : ''), min: songMinutes(a, sp) };
    }
    case 'songs': { const a = nextSong(); return a ? songBlock(a, `${why} (${p.cur}/${p.target})`) : null; }
    case 'changesAny': case 'chordsCount': {
      const pairs = ACTS.filter((x) => x.kind === 'change' && x.chords.every(known)).map((x) => ({ x, best: changeBest(...x.chords) })).filter((r) => r.best < (c.min || 30)).sort((a, b) => b.best - a.best);
      if (c.t === 'chordsCount') { const w = ['Em', 'Am', 'D', 'A', 'E', 'G', 'C', 'Dm', 'E7', 'A7', 'B7', 'Fmaj7'].filter((x) => chordScore(x) < c.min).sort((a, b) => chordScore(b) - chordScore(a))[0]; if (w) return { mode: 'lesson', act: actById('c-' + w), title: `אקורד ${dn(w)}`, why, min: 2 }; return null; }
      const r = pairs[0]; if (!r) return null;
      return { mode: 'change', act: r.x, title: r.x.title.replace('דקת מעברים: ', 'מעברים '), why: `${why} – הזוג הכי קרוב ליעד: ${r.best}/דק׳`, min: 1.5 };
    }
    case 'flowSongs': { const a = [...SONGS(), ...mySongs()].find((x) => ns(x.id).fullStars >= 1 && !skills().songs[x.id]?.clean) || nextSong(); return a ? { mode: 'play', act: a, speed: 1, title: `${a.title} – בלי לעצור`, why: why + ' · המטרה: היד הימנית לא עוצרת אף פעם', min: songMinutes(a) } : null; }
    case 'hum': { const a = [...SONGS(), ...mySongs()].find((x) => ns(x.id).fullStars >= 1); return a ? { mode: 'play', act: a, speed: 1, sing: true, title: `${a.title} – נגן ושיר`, why, min: songMinutes(a) } : null; }
    case 'sets': { const list = [...SONGS(), ...mySongs()].filter((x) => ns(x.id).fullStars >= 1).slice(0, c.n); return list.length >= c.n ? { mode: 'set', acts: list, title: `סט של ${c.n} שירים`, why, min: list.reduce((s, a) => s + songMinutes(a), 0) } : null; }
    case 'sheets': return { mode: 'import', title: 'הדבק שיר מטאב4יו', why: why + ' – בחר שיר שאתה אוהב', min: 4 };
    default: return null;
  }
}

function songBlock(a, why) {
  const nx = nextStep(a);
  const speed = nx.step === 'perform' ? speedFor(a.id) : nx.step === 'parts' ? 0.85 : 0.7;
  const min = nx.step === 'listen' ? 2 : nx.step === 'rhythm' ? 1.5 : nx.step === 'parts' ? songMinutes(a, 0.85) / 2 + 1 : songMinutes(a, speed);
  return { mode: 'step', act: a, step: nx.step, part: nx.part, speed, title: `${a.title} · ${STEP_HE[nx.step]}${nx.step === 'parts' ? ' ' + (sectionsOf(a)[nx.part]?.name || '') : ''}`, why, min };
}

export function buildSession(minutes) {
  const blocks = [];
  const used = new Set(), usedActs = new Set();
  const add = (b) => { if (!b) return false; const k = (b.act?.id || b.mode) + (b.step || '') + (b.part ?? '') + (b.sing ? 's' : ''); if (used.has(k)) return false; used.add(k); if (b.act) usedActs.add(b.act.id); blocks.push(b); return true; };
  let budget = minutes;
  const spend = (b) => { if (add(b)) budget -= b.min; };

  const cur = currentStation('main');
  // 1. חימום – המעבר החלש מבין האקורדים שאתה מכיר
  if (minutes >= 10) {
    const pairs = ACTS.filter((x) => x.kind === 'change' && x.chords.every(known)).map((x) => ({ x, best: changeBest(...x.chords) })).sort((a, b) => a.best - b.best);
    if (pairs[0]) spend({ mode: 'change', act: pairs[0].x, title: `חימום: ${pairs[0].x.chords.map(dn).join(' ↔ ')}`, why: pairs[0].best ? `המעבר החלש שלך כרגע (${pairs[0].best} בדקה)` : 'מעבר שעוד לא מדדנו – בוא נראה איפה אתה', min: 1.5, warm: true });
  }
  // 2. מיקוד – מה שחסר לתחנה הבאה
  if (cur) for (const c of cur.crit) { const p = critProgress(c); if (p.cur < p.target && budget > 1) spend(blockForCrit(c, cur)); }
  // 2ב. הצצה לתחנה שאחריה
  if (cur && budget > 4) {
    const after = STATIONS.filter((x) => x.b === 'main')[STATIONS.filter((x) => x.b === 'main').indexOf(cur) + 1];
    const c = after?.crit.find((x) => { const p = critProgress(x); return p.cur < p.target; });
    const b = c && blockForCrit(c, after);
    if (b) { b.why = `הצצה קדימה – ${b.why}`; spend(b); }
  }
  // 3. יישום בשיר
  if (budget > 3) { const a = nextSong([...usedActs]); if (a) spend(songBlock(a, 'יישום: לנגן מוזיקה אמיתית, לא רק תרגילים')); }
  // 4. חזרה – אקורד שדועך או שיר שלא נוגן מזמן
  if (budget > 2 && minutes >= 20) {
    const w = weaknesses().chords.find((x) => x.raw >= 60 && x.raw - x.s >= 6);
    if (w) spend({ mode: 'lesson', act: actById('c-' + w.c), title: `חזרה: ${dn(w.c)}`, why: `לא תרגלת אותו כבר זמן מה – הוא מתחיל להישכח`, min: 1.5 });
    else {
      const old = Object.entries(skills().songs).filter(([id, x]) => x.full >= 1 && Date.now() - x.t > 5 * 86400000).sort((a, b) => a[1].t - b[1].t)[0];
      if (old) { const a = actById(old[0]); if (a) spend({ mode: 'play', act: a, speed: 1, title: `חזרה: ${a.title}`, why: 'שיר שכבר ידעת – כדי שיישאר ביד', min: songMinutes(a) }); }
    }
  }
  // 5. ענף צדדי (בערך 20% מהזמן)
  if (budget > 2 && minutes >= 20) {
    for (const br of BRANCHES.filter((b) => b.id !== 'main' && branchUnlocked(b.id))) {
      const st = currentStation(br.id); if (!st) continue;
      const c = st.crit.find((x) => { const p = critProgress(x); return p.cur < p.target; });
      const b = c && blockForCrit(c, st);
      if (b) { b.branch = br; spend(b); break; }
    }
  }
  // אם נשאר הרבה זמן – עוד שיר
  // השלב הבא באותו שיר (אם יש זמן)
  for (const b of [...blocks]) if (budget > 3 && b.mode === 'step' && b.step !== 'perform') {
    const order = ['listen', 'rhythm', 'parts', 'perform'];
    const nx = order[order.indexOf(b.step) + 1];
    const nb = { ...songBlock(b.act, 'ממשיכים באותו שיר'), step: nx, part: 0 };
    nb.title = `${b.act.title} · ${STEP_HE[nx]}${nx === 'parts' ? ' ' + (sectionsOf(b.act)[0]?.name || '') : ''}`;
    nb.speed = nx === 'perform' ? 0.8 : nx === 'parts' ? 0.85 : 0.7;
    if (add(nb)) budget -= nb.min;
  }
  // מעברים נוספים בין אקורדים מוכרים
  for (const x of ACTS.filter((x) => x.kind === 'change' && x.chords.every(known)).sort((a, b) => changeBest(...a.chords) - changeBest(...b.chords))) {
    if (budget < 2) break;
    if (add({ mode: 'change', act: x, title: x.title.replace('דקת מעברים: ', 'מעברים '), why: `עוד דקת מעברים (${changeBest(...x.chords)} בדקה כרגע)`, min: 1.5 })) budget -= 1.5;
  }
  while (budget > 4) { const a = nextSong([...usedActs]); if (!a || !add(songBlock(a, 'עוד שיר לרפרטואר'))) break; budget -= blocks[blocks.length - 1].min; }
  return { minutes, station: cur, blocks: blocks.map((b, i) => ({ ...b, i, done: false })), created: Date.now() };
}
