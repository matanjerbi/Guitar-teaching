// מצב השחקן: XP, רמות, כוכבים, רצף ימים, תגים, הגדרות.
const KEY = 'gp.v1';
const today = () => new Date().toLocaleDateString('en-CA');

const DEFAULT = () => ({
  xp: 0,
  nodes: {}, // id → { stars, best, plays, acc, bestSpeed }
  streak: { count: 0, last: null },
  daily: { date: today(), secs: 0 },
  badges: {}, // id → iso date
  history: [], // {id, date, score, stars, acc, speed}
  settings: { latency: null, latencyHP: null, headphones: false, backing: true, backVol: 0.7, gate: 0.004, sens: 1, click: 0.6, goalMin: 20, onboarded: false, placed: false, lefty: false, guitar: 'classical' },
  mySongs: [],
  stations: {},
  stats: { strums: 0, minutes: 0, bestChanges: {} },
});

let S = load();
function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) return { ...DEFAULT(), ...s, settings: { ...DEFAULT().settings, ...s.settings }, stats: { ...DEFAULT().stats, ...s.stats } }; } catch {}
  return DEFAULT();
}
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
export const get = () => S;
export const settings = () => S.settings;
export function setSetting(k, v) { S.settings[k] = v; save(); }
export function reset() { S = DEFAULT(); save(); }
// השהיה לפי פרופיל הפלט הנוכחי (רמקול / אוזניות)
export const latency = () => (S.settings.headphones ? S.settings.latencyHP ?? S.settings.latency : S.settings.latency);
export function setLatency(v) { if (S.settings.headphones) S.settings.latencyHP = v; else S.settings.latency = v; save(); }

// ───── רמות ─────
export const TITLES = ['מתחיל מוחלט', 'פורט ראשון', 'נגן מדורה', 'נגן סלון', 'מלווה שירה', 'נגן במה', 'גיטריסט', 'גיטריסט מתקדם', 'וירטואוז', 'אגדת רוק'];
const need = (lvl) => 250 + (lvl - 1) * 200; // XP למעבר מרמה lvl לבאה
export function levelInfo(xp = S.xp) {
  let lvl = 1, rest = xp;
  while (rest >= need(lvl)) { rest -= need(lvl); lvl++; }
  return { lvl, into: rest, need: need(lvl), title: TITLES[Math.min(TITLES.length - 1, Math.floor((lvl - 1) / 2))] };
}

// ───── רצף יומי ומטרה ─────
function touchDay() {
  const d = today();
  if (S.daily.date !== d) S.daily = { date: d, secs: 0 };
  if (S.streak.last !== d) {
    const y = new Date(); y.setDate(y.getDate() - 1);
    S.streak.count = S.streak.last === y.toLocaleDateString('en-CA') ? S.streak.count + 1 : 1;
    S.streak.last = d;
  }
}
export function streakAlive() {
  if (!S.streak.last) return 0;
  const y = new Date(); y.setDate(y.getDate() - 1);
  return S.streak.last === today() || S.streak.last === y.toLocaleDateString('en-CA') ? S.streak.count : 0;
}
export function addPractice(secs) {
  touchDay();
  S.daily.secs += secs;
  S.stats.minutes += secs / 60;
  save();
}
export const dailyProgress = () => (S.daily.date === today() ? S.daily.secs : 0) / 60 / S.settings.goalMin;

// ───── תגים ─────
export const BADGES = [
  { id: 'first', icon: '🎵', name: 'צליל ראשון', desc: 'סיימת שיעור ראשון' },
  { id: 'song', icon: '🎤', name: 'שיר ראשון', desc: 'ניגנת שיר שלם' },
  { id: 'perfect', icon: '⭐', name: 'שלמות', desc: '3 כוכבים בשיר' },
  { id: 'full', icon: '🚀', name: 'מהירות מלאה', desc: '3 כוכבים במהירות 100%' },
  { id: 'combo25', icon: '🔥', name: 'על הגל', desc: 'רצף של 25' },
  { id: 'combo60', icon: '☄️', name: 'בלתי ניתן לעצירה', desc: 'רצף של 60' },
  { id: 'changes30', icon: '⚡', name: 'ידיים מהירות', desc: '30 מעברים בדקה' },
  { id: 'streak3', icon: '📅', name: '3 ימים ברצף', desc: 'ניגנת 3 ימים רצוף' },
  { id: 'streak7', icon: '🏆', name: 'שבוע של נגינה', desc: '7 ימים ברצף' },
  { id: 'picker', icon: '🤌', name: 'מפרט', desc: 'סיימת פריטה ראשונה' },
  { id: 'chords8', icon: '🎸', name: 'אוצר אקורדים', desc: 'למדת 8 אקורדים' },
  { id: 'calib', icon: '🎚️', name: 'מכויל', desc: 'כיילת את המיקרופון' },
];
export function award(id) {
  if (S.badges[id]) return null;
  S.badges[id] = new Date().toISOString(); save();
  return BADGES.find((b) => b.id === id);
}

// ───── תוצאות ─────
export const nodeState = (id) => S.nodes[id] || { stars: 0, best: 0, plays: 0 };
export const starsTotal = () => Object.values(S.nodes).reduce((a, n) => a + (n.stars || 0), 0);

// מחזיר { xpGained, levelUp, newBadges, newBest, firstClear }
export function recordResult(node, { score, stars, acc, maxCombo = 0, speed = 1, extra = {} }) {
  touchDay();
  const before = levelInfo();
  const prev = nodeState(node.id);
  const n = (S.nodes[node.id] = { ...prev });
  n.plays = (n.plays || 0) + 1;
  const newBest = score > (n.best || 0);
  if (newBest) n.best = score;
  const firstClear = stars > 0 && !prev.stars;
  const starGain = Math.max(0, stars - (prev.stars || 0));
  n.stars = Math.max(prev.stars || 0, stars);
  n.acc = Math.max(prev.acc || 0, acc || 0);
  if (stars) n.bestSpeed = Math.max(prev.bestSpeed || 0, speed);
  if (speed >= 1) n.fullStars = Math.max(prev.fullStars || 0, stars);
  let xp = Math.round(15 + score / 120) + starGain * 60 + (firstClear ? 80 : 0) + (newBest && prev.best ? 20 : 0);
  S.xp += xp;
  S.history.unshift({ id: node.id, date: new Date().toISOString(), score, stars, acc, speed, ...extra });
  S.history = S.history.slice(0, 200);
  const newBadges = [];
  const give = (id) => { const b = award(id); if (b) newBadges.push(b); };
  if (stars) give('first');
  if (stars && node.kind === 'song' && !node.drill) give('song');
  if (stars === 3 && node.kind === 'song' && !node.drill) give('perfect');
  if (stars === 3 && node.kind === 'song' && !node.drill && speed >= 1) give('full');
  if (maxCombo >= 25) give('combo25');
  if (maxCombo >= 60) give('combo60');
  if (extra.changes >= 30) give('changes30');
  if (S.streak.count >= 3) give('streak3');
  if (S.streak.count >= 7) give('streak7');
  if (node.id === 'p-arp1' && stars) give('picker');
  const chordsLearned = Object.values(S.skills?.chords || {}).filter((x) => x.s >= 70).length;
  if (chordsLearned >= 8) give('chords8');
  save();
  const after = levelInfo();
  return { xpGained: xp, levelUp: after.lvl > before.lvl ? after : null, newBadges, newBest, firstClear };
}
