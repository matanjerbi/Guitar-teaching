// מפת התחנות: מסלול ראשי של 36 תחנות + שלושה ענפים. כל תחנה = קריטריונים מדידים.
import { chordScore, changeBest, songsDone, changesAtLeast, skills } from '../skills.js';
import { get } from '../state.js';
import { CHORDS } from './chords.js';

export const BRANCHES = [
  { id: 'main', name: 'המסלול', icon: '🔥', color: '#ff8a2a' },
  { id: 'pick', name: 'פריטה', icon: '🤌', color: '#7c6cff', unlock: 'm6' },
  { id: 'solo', name: 'סולו', icon: '🎸', color: '#ff5d73', unlock: 'm19' },
  { id: 'barre', name: 'בארה', icon: '💪', color: '#2ec4b6', unlock: 'm26' },
];

const CH = 75;
const chord = (c, min = CH) => ({ t: 'chord', c, min, label: `אקורד ${CHORDS[c]?.display || c} נקי`, act: 'c-' + c });
const change = (a, b, min) => ({ t: 'change', a, b, min, label: `${CHORDS[a]?.display || a} ↔ ${CHORDS[b]?.display || b}: ${min} מעברים בדקה`, act: `ch-${a}-${b}` });
const act = (id, stars, label, full = true) => ({ t: 'act', id, stars, full, label, act: id });
const songs = (n, stars = 1) => ({ t: 'songs', n, stars, label: `${n} שירים שלמים במהירות מלאה` });

export const STATIONS = [
  // שלב א׳ · ההתחלה
  { id: 'm1', b: 'main', phase: 'ההתחלה', icon: '🎸', title: 'מחזיק גיטרה', desc: 'כיול המיקרופון ושיעור ראשון', crit: [{ t: 'calib', label: 'כיול מיקרופון' }, { t: 'lessons', n: 1, label: 'שיעור ראשון', act: 'c-Em' }] },
  { id: 'm2', b: 'main', icon: '✋', title: 'צליל ראשון', desc: 'האקורד הראשון שלך יוצא נקי', crit: [chord('Em')] },
  { id: 'm3', b: 'main', icon: '✌️', title: 'שני אקורדים', desc: 'Em ו-Am נקיים', crit: [chord('Em'), chord('Am')] },
  { id: 'm4', b: 'main', icon: '🔁', title: 'מעבר ראשון', desc: 'עוברים בין שני אקורדים בלי לחשוב', crit: [change('Em', 'Am', 10)] },
  { id: 'm5', b: 'main', icon: '⏱️', title: 'שומר קצב', desc: 'דקה של רבעים ב-60 בלי לעצור', crit: [act('d-q60', 1, 'שומר קצב · 60 במהירות מלאה')] },
  { id: 'm6', b: 'main', icon: '🎵', title: 'שיר ראשון', desc: 'שיר שלם מההתחלה עד הסוף', crit: [act('s-waves', 1, 'השיר "גלים"', false)] },
  // שלב ב׳ · הבסיס
  { id: 'm7', b: 'main', phase: 'הבסיס', icon: '🖐️', title: 'ארבעה אקורדים', desc: 'מוסיפים D ו-A', crit: [chord('D'), chord('A')] },
  { id: 'm8', b: 'main', icon: '⚡', title: 'מחליף מתחיל', desc: 'D↔A מהר יותר', crit: [change('D', 'A', 15)] },
  { id: 'm9', b: 'main', icon: '🚀', title: 'מהירות מלאה', desc: 'שיר במהירות המקורית', crit: [act('s-skip', 1, 'Skip to My Lou ב-100%')] },
  { id: 'm10', b: 'main', icon: '👑', title: 'השלישייה הגדולה', desc: 'G, C, D – הבסיס של מאות שירים', crit: [chord('G'), chord('C'), chord('D')] },
  { id: 'm11', b: 'main', icon: '🔁', title: 'מחליף', desc: 'המעבר הכי חשוב בגיטרה', crit: [change('G', 'C', 20)] },
  { id: 'm12', b: 'main', icon: '🎶', title: 'שלושה בשיר', desc: 'שיר עם G-C-D', crit: [act('s-saints', 2, 'When the Saints ⭐⭐ ב-100%')] },
  { id: 'm13', b: 'main', icon: '🏃', title: 'קצב 80', desc: 'רבעים ב-80, דקה', crit: [act('d-q80', 1, 'קצב 80 במהירות מלאה')] },
  // שלב ג׳ · המקצב
  { id: 'm14', b: 'main', phase: 'המקצב', icon: '↕️', title: 'שמיניות', desc: 'היד זזה למטה ולמעלה כמו מטוטלת', crit: [act('d-8th70', 1, 'שמיניות ב-70')] },
  { id: 'm15', b: 'main', icon: '🥁', title: 'איש המקצב', desc: 'מקצב המדורה ב-70, דקה', crit: [act('d-camp70', 1, 'מקצב המדורה · 70')] },
  { id: 'm16', b: 'main', icon: '🎧', title: 'מקצב בשיר', desc: 'המקצב המלא בתוך שיר', crit: [act('r-camp', 1, '"קצב המדורה" ב-100%')] },
  { id: 'm17', b: 'main', icon: '🔄', title: 'לופ הפופ', desc: 'G D Em C במהירות מלאה', crit: [act('s-four', 1, '"ארבעת האקורדים" ב-100%')] },
  { id: 'm18', b: 'main', icon: '⚡', title: 'מחליף מהיר', desc: '30 מעברים בדקה בשלושה זוגות', crit: [{ t: 'changesAny', n: 3, min: 30, label: '3 זוגות אקורדים ב-30 מעברים לדקה' }] },
  { id: 'm19', b: 'main', icon: '🌊', title: 'בלי לעצור', desc: 'שיר שלם בלי עצירה אחת', crit: [{ t: 'flowSongs', n: 1, label: 'שיר ב-100% מהירות בלי אף עצירה' }] },
  // שלב ד׳ · הרחבה
  { id: 'm20', b: 'main', phase: 'הרחבה', icon: '🎨', title: 'שמונה אקורדים', desc: 'מוסיפים E ו-Dm', crit: [chord('E'), chord('Dm')] },
  { id: 'm21', b: 'main', icon: '🌙', title: 'צבע מינור', desc: 'שיר במינור', crit: [act('s-hevenu', 1, '"הבאנו שלום עליכם" ב-100%')] },
  { id: 'm22', b: 'main', icon: '💃', title: 'מקצב בלדה', desc: 'שלושה רבעים', crit: [act('s-grace', 1, 'Amazing Grace ב-100%')] },
  { id: 'm23', b: 'main', icon: '7️⃣', title: 'שביעיות', desc: 'E7, A7, B7', crit: [chord('E7', 70), chord('A7', 70), chord('B7', 65)] },
  { id: 'm24', b: 'main', icon: '🖐️', title: 'חמישה שירים', desc: '5 שירים שלמים', crit: [songs(5)] },
  { id: 'm25', b: 'main', icon: '🔥', title: 'קצב 90', desc: 'מקצב המדורה ב-90', crit: [act('d-camp90', 1, 'מקצב המדורה · 90')] },
  // שלב ה׳ · מדורה
  { id: 'm26', b: 'main', phase: 'מדורה', icon: '🌉', title: 'F קל', desc: 'הגשר ל-F', crit: [chord('Fmaj7')] },
  { id: 'm27', b: 'main', icon: '🔟', title: 'עשרה שירים', desc: '10 שירים שלמים', crit: [songs(10)] },
  { id: 'm28', b: 'main', icon: '⚡', title: 'מחליף ברק', desc: '40 מעברים בדקה', crit: [{ t: 'changesAny', n: 3, min: 40, label: '3 זוגות ב-40 מעברים לדקה' }] },
  { id: 'm29', b: 'main', icon: '📄', title: 'קורא דפים', desc: 'שיר שהדבקת מדף אקורדים', crit: [{ t: 'sheets', n: 1, label: 'שיר מיובא עם ⭐ ב-100%' }] },
  { id: 'm30', b: 'main', icon: '🔥', title: 'נגן מדורה', desc: 'כל מה שצריך כדי לנגן ליד מדורה', big: true, crit: [{ t: 'chordsCount', n: 8, min: 75, label: '8 אקורדים נקיים' }, { t: 'changesAny', n: 3, min: 40, label: '3 זוגות ב-40 מעברים לדקה' }, act('d-camp90', 1, 'מקצב המדורה ב-90'), songs(10)] },
  // שלב ו׳ · אחרי המדורה
  { id: 'm31', b: 'main', phase: 'הבמה', icon: '🎙️', title: 'מזמזם', desc: 'לנגן ולשיר בלי שהקצב נשבר', crit: [{ t: 'hum', n: 1, label: 'שיר שלם במצב שירה, זרימה 90%+' }] },
  { id: 'm32', b: 'main', icon: '🎼', title: 'סט מדורה', desc: '3 שירים ברצף', crit: [{ t: 'sets', n: 3, label: 'סט של 3 שירים ברצף' }] },
  { id: 'm33', b: 'main', icon: '💯', title: '15 שירים', desc: 'רפרטואר אמיתי', crit: [songs(15)] },
  { id: 'm34', b: 'main', icon: '🏎️', title: 'קצב 110', desc: 'שירי קצב מהירים', crit: [act('d-camp110', 1, 'מקצב המדורה · 110')] },
  { id: 'm35', b: 'main', icon: '🎤', title: 'נגן במה', desc: '25 שירים וסט של 5', big: true, crit: [songs(25), { t: 'sets', n: 5, label: 'סט של 5 שירים ברצף' }] },
  { id: 'm36', b: 'main', icon: '🌟', title: 'אגדת המדורה', desc: '40 שירים', big: true, crit: [songs(40)] },

  // ── ענף פריטה ──
  { id: 'p1', b: 'pick', icon: '☝️', title: 'צליל בודד', desc: 'פורטים מיתר אחד בכל פעם', crit: [act('p-open', 1, 'המיתרים הפתוחים')] },
  { id: 'p2', b: 'pick', icon: '🎼', title: 'מנגינה ראשונה', desc: 'האודה לשמחה', crit: [act('p-ode', 1, 'האודה לשמחה')] },
  { id: 'p3', b: 'pick', icon: '👍', title: 'בס-3-2-1', desc: 'אגודל על הבס, 3 אצבעות', crit: [act('p-arp1', 1, 'פריטה ראשונה')] },
  { id: 'p4', b: 'pick', icon: '🌀', title: 'p-i-m-a', desc: 'פריטה זורמת', crit: [act('p-arp2', 1, 'פריטה זורמת')] },
  { id: 'p5', b: 'pick', icon: '🏰', title: 'ארפג׳ו בשיר', desc: 'Scarborough Fair', crit: [act('p-scarb', 1, 'Scarborough Fair')] },
  { id: 'p6', b: 'pick', icon: '🌅', title: 'בלדה בפריטה', desc: 'House of the Rising Sun', crit: [act('p-house', 1, 'House of the Rising Sun'), chord('Fmaj7', 70)] },
  { id: 'p7', b: 'pick', icon: '🤌', title: 'מפרט', desc: 'שליטה בפריטה', big: true, crit: [act('p-house', 2, 'House of the Rising Sun ⭐⭐ ב-100%'), act('p-scarb', 2, 'Scarborough Fair ⭐⭐ ב-100%')] },
  // ── ענף סולו ──
  { id: 's1', b: 'solo', icon: '🤘', title: 'ריף ראשון', desc: 'ריף על המיתרים העבים', crit: [act('x-riff', 1, 'ריף ראשון')] },
  { id: 's2', b: 'solo', icon: '📦', title: 'קופסה פנטטונית', desc: 'הסולם של רוב הסולואים', crit: [act('x-penta', 1, 'הקופסה הפנטטונית')] },
  { id: 's3', b: 'solo', icon: '🔨', title: 'האמר-און', desc: 'צליל בלי פריטה', crit: [act('x-hammer', 1, 'האמר-און ופול-אוף')] },
  { id: 's4', b: 'solo', icon: '🛝', title: 'סלייד', desc: 'החלקה בין שריגים', crit: [act('x-slide', 1, 'סלייד')] },
  { id: 's5', b: 'solo', icon: '🌈', title: 'בנד', desc: 'מותחים את המיתר', crit: [act('x-bend', 1, 'בנד')] },
  { id: 's6', b: 'solo', icon: '🎸', title: 'סולו ראשון', desc: 'הכול ביחד', crit: [act('x-solo1', 1, 'סולו ראשון')] },
  { id: 's7', b: 'solo', icon: '⚡', title: 'גיטריסט סולו', desc: 'סולו נקי במהירות מלאה', big: true, crit: [act('x-solo1', 3, 'סולו ראשון ⭐⭐⭐ ב-100%'), act('x-penta', 3, 'פנטטוני ⭐⭐⭐ ב-100%')] },
  // ── ענף בארה ──
  { id: 'b1', b: 'barre', icon: '🌉', title: 'Fmaj7', desc: 'ה-F בלי בארה', crit: [chord('Fmaj7')] },
  { id: 'b2', b: 'barre', icon: '🤏', title: 'F קטן', desc: 'בארה על 2 מיתרים', crit: [chord('F(s)', 70), change('C', 'F(s)', 15)] },
  { id: 'b3', b: 'barre', icon: '🖖', title: 'Bm7', desc: 'בארה ראשונה בשריג 2', crit: [chord('Bm7', 70)] },
  { id: 'b4', b: 'barre', icon: '💪', title: 'F מלא', desc: 'בארה על 6 מיתרים', crit: [chord('F', 65)] },
  { id: 'b5', b: 'barre', icon: '🦾', title: 'Bm', desc: 'בארה על צורת Am', crit: [chord('Bm', 65)] },
  { id: 'b6', b: 'barre', icon: '🏆', title: 'מאסטר בארה', desc: 'מעברים לבארה בקצב', big: true, crit: [change('Am', 'F', 20), change('F', 'Bm', 15)] },
];

export const stationById = (id) => STATIONS.find((s) => s.id === id);

// ערך נוכחי ויעד לכל קריטריון → { cur, target, done }
export function critProgress(c) {
  const st = get(); const sk = skills();
  const ns = (id) => st.nodes[id] || {};
  switch (c.t) {
    case 'calib': return { cur: st.settings.latency != null || st.settings.latencyHP != null ? 1 : 0, target: 1 };
    case 'lessons': return { cur: Math.min(c.n, sk.lessons || 0), target: c.n };
    case 'chord': return { cur: Math.round(chordScore(c.c)), target: c.min, unit: '%' };
    case 'change': return { cur: changeBest(c.a, c.b), target: c.min, unit: '/דק׳' };
    case 'act': { const n = ns(c.id); return { cur: c.full ? n.fullStars || 0 : n.stars || 0, target: c.stars, unit: '⭐' }; }
    case 'songs': return { cur: songsDone(c.stars), target: c.n };
    case 'changesAny': return { cur: changesAtLeast(c.min), target: c.n };
    case 'flowSongs': return { cur: sk.flowSongs || 0, target: c.n };
    case 'hum': return { cur: sk.hum || 0, target: c.n };
    case 'sets': return { cur: sk.sets || 0, target: c.n };
    case 'sheets': return { cur: sk.sheets || 0, target: c.n };
    case 'chordsCount': return { cur: ['Em', 'Am', 'D', 'A', 'E', 'G', 'C', 'Dm', 'E7', 'A7', 'B7', 'Fmaj7'].filter((x) => chordScore(x) >= c.min).length, target: c.n };
    default: return { cur: 0, target: 1 };
  }
}
const critDone = (c) => { const p = critProgress(c); return p.cur >= p.target; };

// תחנה "נכבשת" פעם אחת ונשארת כבושה (גם אם ציון דועך)
export function stationDone(s) { return !!get().stations?.[s.id] || s.crit.every(critDone); }
export function stationPct(s) { return s.crit.reduce((a, c) => { const p = critProgress(c); return a + Math.min(1, p.cur / p.target); }, 0) / s.crit.length; }
export function branchUnlocked(b) { const br = BRANCHES.find((x) => x.id === b); return !br.unlock || stationDone(stationById(br.unlock)); }
export function stationOpen(s) {
  if (!branchUnlocked(s.b)) return false;
  const list = STATIONS.filter((x) => x.b === s.b); const i = list.indexOf(s);
  return i === 0 || stationDone(list[i - 1]);
}
// מסמן תחנות שהושלמו עכשיו; מחזיר את החדשות
export function sweepStations() {
  const st = get(); st.stations ||= {};
  const fresh = [];
  for (const s of STATIONS) if (!st.stations[s.id] && stationOpen(s) && s.crit.every(critDone)) { st.stations[s.id] = new Date().toISOString(); fresh.push(s); }
  return fresh;
}
export const currentStation = (b = 'main') => STATIONS.find((s) => s.b === b && !stationDone(s));
export function currentTitle() {
  const done = STATIONS.filter((s) => s.b === 'main' && stationDone(s));
  return done.length ? done[done.length - 1].title : 'מתחיל';
}
