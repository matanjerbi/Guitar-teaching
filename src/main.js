import './styles.css';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { KeepAwake } from '@capacitor-community/keep-awake';
import { engine } from './audio/engine.js';
import { CHORDS, STRING_NAME, NOTE_NAMES, pcOf } from './data/chords.js';
import { NODES, TRACKS, nodeById, compileSong } from './data/songs.js';
import { Grader, teacherReport, starsFor, avgChroma, matchChord, diagnose, diagnoseText, poolFor, JUDGE_HE } from './grade.js';
import { midiFromHz } from './audio/analysis.js';
import { chordSVG, noteBadge } from './ui/diagram.js';
import { Highway, chordColor } from './ui/highway.js';
import * as store from './state.js';

const $ = (s, r = document) => r.querySelector(s);
const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const native = Capacitor.isNativePlatform();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const vib = (p) => { try { navigator.vibrate?.(p); } catch {} };
const S = () => store.settings();
const stars = (n, max = 3) => Array.from({ length: max }, (_, i) => `<span class="st ${i < n ? 'on' : ''}">★</span>`).join('');
const KIND_ICON = { chord: '✋', change: '🔁', song: '🎵' };
const nodeIcon = (n) => (n.kind === 'song' && n.track === 'picking' ? '🤌' : KIND_ICON[n.kind]);
const isUnlocked = (n) => n.req.every((id) => store.nodeState(id).stars > 0);

const app = $('#app');
app.innerHTML = `
  <div id="view-path" class="view active"></div>
  <div id="view-trophies" class="view page"></div>
  <div id="view-settings" class="view page"></div>
  <nav class="tabs" id="tabs">
    <button data-tab="path" class="on"><span>🗺️</span>מסלול</button>
    <button data-tab="trophies"><span>🏆</span>הישגים</button>
    <button data-tab="settings"><span>⚙️</span>הגדרות</button>
  </nav>
  <div id="layer"></div>
  <div id="toast"></div>`;

// ───────── שכבות ─────────
const stack = [];
function openLayer(node, { onClose, sheet = false } = {}) {
  const wrap = el(`<div class="overlay ${sheet ? 'sheet-wrap' : ''}"></div>`);
  wrap.appendChild(node);
  wrap.style.pointerEvents = 'none';
  setTimeout(() => (wrap.style.pointerEvents = ''), 350);
  if (sheet) wrap.addEventListener('click', (e) => { if (e.target === wrap) closeLayer(); });
  $('#layer').appendChild(wrap);
  requestAnimationFrame(() => wrap.classList.add('in'));
  const entry = { wrap, onClose };
  stack.push(entry);
  return () => closeLayer(entry);
}
function closeLayer(entry = stack[stack.length - 1]) {
  if (!entry) return;
  const i = stack.indexOf(entry); if (i < 0) return;
  stack.splice(i, 1);
  entry.onClose?.();
  entry.wrap.classList.remove('in');
  setTimeout(() => entry.wrap.remove(), 250);
}
const closeAll = () => { while (stack.length) closeLayer(); };

function toast(msg, ms = 2200) {
  const t = $('#toast'); t.innerHTML = msg; t.classList.add('on');
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), ms);
}

if (native) App.addListener('backButton', () => { if (stack.length) closeLayer(); else App.exitApp(); });

// ───────── טאבים ─────────
let tab = 'path', track = 'chords';
$('#tabs').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  tab = b.dataset.tab;
  document.querySelectorAll('#tabs button').forEach((x) => x.classList.toggle('on', x === b));
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === 'view-' + tab));
  render();
});
function render() { if (tab === 'path') renderPath(); else if (tab === 'trophies') renderTrophies(); else renderSettings(); }

// ───────── מסלול ─────────
function header() {
  const L = store.levelInfo(), st = store.streakAlive(), dp = Math.min(1, store.dailyProgress());
  const C = 2 * Math.PI * 16;
  return `<div class="hdr">
    <div class="lvl"><div class="lvl-badge">${L.lvl}</div><div class="lvl-txt"><b>${L.title}</b><div class="xpbar"><i style="width:${(L.into / L.need) * 100}%"></i></div><small dir="ltr">${L.into} / ${L.need} XP</small></div></div>
    <div class="hdr-r">
      <div class="chip-st" title="רצף ימים">🔥<b>${st}</b></div>
      <div class="chip-st" title="כוכבים">⭐<b>${store.starsTotal()}</b></div>
      <div class="ring" title="מטרה יומית"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="16" class="rg-bg"/><circle cx="20" cy="20" r="16" class="rg-fg" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - dp)}"/></svg><span>${dp >= 1 ? '✓' : Math.round(dp * S().goalMin)}</span></div>
    </div></div>`;
}

function renderPath() {
  const v = $('#view-path');
  const nodes = NODES.filter((n) => n.track === track);
  const current = nodes.find((n) => isUnlocked(n) && !store.nodeState(n.id).stars);
  let html = header() + `<div class="track-sw">${TRACKS.map((t) => `<button data-track="${t.id}" class="${t.id === track ? 'on' : ''}" style="--c:${t.color}">${t.icon} ${t.name}</button>`).join('')}</div><div class="path">`;
  const xs = [50, 72, 50, 28];
  nodes.forEach((n, i) => {
    if (n.stage) html += `<div class="stage-lbl"><span>${n.stage}</span></div>`;
    const ns = store.nodeState(n.id), open = isUnlocked(n);
    const cls = !open ? 'locked' : n === current ? 'current' : ns.stars ? 'done' : '';
    html += `<div class="pnode ${cls}" style="--x:${xs[i % 4]}%" data-id="${n.id}">
      <button class="pn-btn" style="--c:${TRACKS.find((t) => t.id === n.track).color}">${open ? nodeIcon(n) : '🔒'}${n === current ? '<i class="pn-go">התחל</i>' : ''}</button>
      <div class="pn-st">${stars(ns.stars)}</div>
      <div class="pn-t">${n.title}</div></div>`;
  });
  html += `<div class="path-end">🏁 עוד שלבים בדרך…</div></div>`;
  v.innerHTML = html;
  v.querySelectorAll('[data-track]').forEach((b) => (b.onclick = () => { track = b.dataset.track; renderPath(); }));
  v.querySelectorAll('.pnode').forEach((d) => (d.onclick = () => {
    const n = nodeById(d.dataset.id);
    if (!isUnlocked(n)) { const need = n.req.map((id) => nodeById(id).title).join(' + '); return toast(`🔒 קודם: ${need}`); }
    nodeSheet(n);
  }));
  const cur = v.querySelector('.pnode.current');
  if (cur && !renderPath.scrolled) { renderPath.scrolled = true; setTimeout(() => cur.scrollIntoView({ block: 'center' }), 50); }
}

function nodeSheet(n) {
  const ns = store.nodeState(n.id);
  let body = '';
  let speed = ns.bestSpeed && ns.stars ? Math.min(1, ns.bestSpeed + (ns.stars === 3 ? 0.1 : 0)) : n.kind === 'song' ? 0.8 : 1;
  let wait = false;
  if (n.kind === 'chord') body = `<div class="sh-chords big">${chordSVG(n.chord, { w: 150, lefty: S().lefty })}</div><p class="sh-tip">${CHORDS[n.chord].tip}</p><p class="sh-goal">🎯 המטרה: 5 פריטות נקיות. ככה שפחות ניסיונות – יותר כוכבים.</p>`;
  else if (n.kind === 'change') body = `<div class="sh-chords">${n.chords.map((c) => chordSVG(c, { w: 105, lefty: S().lefty })).join('<span class="sh-arr">⇄</span>')}</div><p class="sh-goal">⏱️ דקה אחת: כמה מעברים נקיים תספיק? 10 = ⭐ · 20 = ⭐⭐ · 30 = ⭐⭐⭐<br>${store.get().stats.bestChanges[n.id] ? `השיא שלך: <b>${store.get().stats.bestChanges[n.id]}</b>` : ''}</p>`;
  else {
    const song = compileSong(n);
    body = `${n.sub ? `<p class="sh-sub">${n.sub}</p>` : ''}
      ${song.chords.length ? `<div class="sh-chords small">${song.chords.map((c) => chordSVG(c, { w: 70, lefty: S().lefty })).join('')}</div>` : ''}
      <div class="sh-meta"><span>♩ ${n.bpm} BPM</span><span>${n.meter}</span><span>${song.events.length} ${song.events[0].type === 'note' ? 'צלילים' : 'מכות'}</span>${ns.best ? `<span>🏅 ${ns.best.toLocaleString()}</span>` : ''}</div>
      <div class="sh-lbl">מהירות</div><div class="speeds">${[0.6, 0.7, 0.8, 0.9, 1].map((s) => `<button data-s="${s}" class="${Math.abs(s - speed) < 0.01 ? 'on' : ''}">${Math.round(s * 100)}%</button>`).join('')}</div>
      <p class="sh-hint" id="spHint"></p>
      <label class="tgl"><input type="checkbox" id="waitT"><span></span> מצב המתנה – השיר עוצר עד שתנגן נכון (בלי לחץ זמן)</label>`;
  }
  const node = el(`<div class="sheet"><div class="grab"></div><h2>${nodeIcon(n)} ${n.title}</h2><div class="sh-stars">${stars(ns.stars)}</div>${body}<button class="btn primary big" id="go">${ns.stars ? 'שוב! 🔁' : 'יאללה ▶'}</button></div>`);
  const hint = () => { const h = node.querySelector('#spHint'); if (h) h.textContent = wait ? 'במצב המתנה אפשר להשיג עד ⭐ אחד' : speed < 0.8 ? 'במהירות הזו אפשר להשיג עד ⭐ אחד' : speed < 1 ? 'במהירות הזו אפשר להשיג עד ⭐⭐' : 'מהירות מלאה – כל 3 הכוכבים פתוחים! ניקוד ×1'; };
  node.querySelectorAll('[data-s]').forEach((b) => (b.onclick = () => { speed = +b.dataset.s; node.querySelectorAll('[data-s]').forEach((x) => x.classList.toggle('on', x === b)); hint(); }));
  const wt = node.querySelector('#waitT'); if (wt) wt.onchange = () => { wait = wt.checked; hint(); };
  hint();
  const close = openLayer(node, { sheet: true });
  node.querySelector('#go').onclick = async () => {
    close();
    if (!(await ensureMic())) return;
    if (n.kind === 'chord') chordLesson(n);
    else if (n.kind === 'change') changeTrainer(n);
    else playSong(n, { speed, wait });
  };
}

// ───────── מיקרופון וכיול ─────────
// אם מגיע שקט מוחלט או שלא מגיע כלום – מנסים מחדש בהגדרות ברירת המחדל של הטלפון
async function autoFixMic() {
  const h = engine.health();
  if (h.chunks === 0 || h.silent) {
    await engine.restart({ simple: true });
    await sleep(800);
  }
}
// באנר שמופיע במסך כשהמיקרופון לא מעביר קול, עם כפתור תיקון
function micGuard(node) {
  const bar = el(`<div class="mic-warn" style="display:none"><span>🎤 לא מגיע קול מהמיקרופון</span><button class="btn tiny">תקן</button></div>`);
  node.prepend(bar);
  let fixing = false;
  const iv = setInterval(() => {
    if (!node.isConnected) return clearInterval(iv);
    const h = engine.health();
    bar.style.display = !fixing && (h.stale || h.silent || h.state !== 'running') ? 'flex' : 'none';
  }, 700);
  bar.querySelector('button').onclick = async () => {
    fixing = true; bar.querySelector('span').textContent = '🔄 מפעיל מחדש…'; bar.style.display = 'flex';
    try { await engine.restart({ simple: engine.health().silent || engine.simple }); engine.setSensitivity(S().gate, S().sens); } catch { toast('אין גישה למיקרופון – בדוק הרשאות'); }
    await sleep(900); fixing = false; bar.querySelector('span').textContent = '🎤 לא מגיע קול מהמיקרופון';
  };
  return () => clearInterval(iv);
}
async function ensureMic() {
  try {
    await engine.start();
    await autoFixMic();
    engine.setSensitivity(S().gate, S().sens);
  } catch (e) {
    const node = el(`<div class="screen center"><div class="big-emo">🎤</div><h2>צריך גישה למיקרופון</h2><p>בלי מיקרופון אני לא שומע אותך מנגן. אשר את ההרשאה בחלון שנפתח, או בהגדרות הטלפון ← אפליקציות ← גיטרה בדרך ← הרשאות.</p><p class="muted">${e.name || ''}</p><button class="btn primary" id="ok">הבנתי</button></div>`);
    const close = openLayer(node); node.querySelector('#ok').onclick = close;
    return false;
  }
  if (S().latency == null) { await calibrate(true); if (S().latency == null) store.setSetting('latency', engine.defaultLatency()); }
  return true;
}

function calibrate(first = false) {
  return new Promise((resolve) => {
    const node = el(`<div class="screen center calib">
      <button class="x-btn" id="x">✕</button>
      <div class="big-emo" id="ce">🎚️</div><h2 id="ct">כיול קצר (20 שניות)</h2>
      <p id="cp">${first ? 'לפני שמתחילים – אני צריך להכיר את הטלפון שלך: כמה רעש יש בחדר וכמה זמן לוקח לצליל להגיע.' : 'נמדוד שוב רעש רקע והשהיית מיקרופון.'}<br><br>הנח את הטלפון קרוב לגיטרה (חצי מטר בערך).</p>
      <div class="meter"><i id="cm"></i></div>
      <div class="beats" id="cb"></div>
      <button class="btn primary big" id="cgo">התחל כיול</button></div>`);
    let stop = null, alive = true;
    micGuard(node);
    const close = openLayer(node, { onClose: () => { alive = false; stop?.(); unl?.(); resolve(); } });
    const meter = setInterval(() => { if (!alive) return clearInterval(meter); node.querySelector('#cm').style.width = Math.min(100, engine.level * 2500) + '%'; }, 50);
    let unl = null;
    node.querySelector('#x').onclick = close;
    node.querySelector('#cgo').onclick = async () => {
      node.querySelector('#cgo').style.display = 'none';
      const set = (e, t, p) => { node.querySelector('#ce').textContent = e; node.querySelector('#ct').textContent = t; node.querySelector('#cp').innerHTML = p; };
      set('🤫', 'שקט רגע…', 'אל תנגן. מודד רעש רקע.');
      const lv = []; const t0 = performance.now();
      while (performance.now() - t0 < 1800 && alive) { lv.push(engine.level); await sleep(50); }
      if (!alive) return;
      lv.sort((a, b) => a - b);
      const noise = lv[Math.floor(lv.length * 0.8)] || 0.001;
      const gate = Math.max(0.003, Math.min(0.03, noise * 3));
      store.setSetting('gate', gate); engine.setSensitivity(gate, S().sens);
      set('🎸', 'עכשיו פרוט Em על כל קליק', 'מכה אחת למטה, בדיוק עם הקליק. 4 קליקים ראשונים רק להקשבה.');
      const iv = 0.8, n = 14, start = engine.now() + 0.5;
      const times = Array.from({ length: n }, (_, i) => start + i * iv);
      stop = engine.metronome(times, times.map((_, i) => i < 4), Math.max(0.5, S().click));
      const onsets = [];
      unl = engine.listen({ onset: (o) => onsets.push(o.t) });
      const cb = node.querySelector('#cb'); cb.innerHTML = times.map((_, i) => `<i class="${i < 4 ? 'pre' : ''}"></i>`).join('');
      while (engine.now() < times[n - 1] + 0.6 && alive) {
        const k = Math.floor((engine.now() - start - engine.outLatency()) / iv);
        cb.querySelectorAll('i').forEach((d, i) => d.classList.toggle('on', i === k));
        await sleep(30);
      }
      unl(); unl = null;
      if (!alive) return;
      const diffs = [];
      times.slice(4).forEach((c) => { const o = onsets.filter((t) => t > c - 0.12 && t < c + 0.5).sort((a, b) => Math.abs(a - c - 0.15) - Math.abs(b - c - 0.15))[0]; if (o != null) diffs.push(o - c); });
      if (diffs.length < 5) {
        set('😕', 'לא שמעתי מספיק פריטות', `זיהיתי ${diffs.length} מתוך 10. נסה לפרוט חזק יותר או לקרב את הטלפון.`);
        const again = el('<button class="btn primary big">נסה שוב</button>'); node.appendChild(again);
        again.onclick = () => { again.remove(); node.querySelector('#cgo').click(); };
        return;
      }
      diffs.sort((a, b) => a - b);
      const mid = diffs.slice(Math.floor(diffs.length * 0.2), Math.ceil(diffs.length * 0.8));
      const lat = Math.max(0, Math.min(0.5, mid.reduce((a, b) => a + b, 0) / mid.length));
      const spread = diffs[diffs.length - 1] - diffs[0];
      store.setSetting('latency', lat);
      const b = store.award('calib');
      set('✅', 'מכויל!', `השהיה: <b>${Math.round(lat * 1000)}ms</b> · רעש רקע: ${noise < 0.003 ? 'שקט' : noise < 0.01 ? 'בינוני' : 'רועש'}${spread > 0.2 ? '<br><small>הפריטות שלך התפזרו קצת – אפשר לכייל שוב מההגדרות.</small>' : ''}${b ? `<br><br>🏅 תג חדש: ${b.icon} ${b.name}` : ''}`);
      const ok = el('<button class="btn primary big">מעולה, יאללה</button>'); node.appendChild(ok); ok.onclick = close;
    };
  });
}

// ───────── זיהוי חי (לשיעורים) ─────────
// אחרי כל פריטה: מחכה ~300ms ומחזיר מה נשמע
function strumWatcher(onStrum) {
  let busyUntil = 0;
  return engine.listen({
    onset: (o) => {
      if (o.t < busyUntil) return;
      busyUntil = o.t + 0.25;
      setTimeout(() => onStrum(o), 340);
    },
  });
}
function hearChord(o, chord, pool) {
  const { chroma, n } = avgChroma(engine.frames, o.t + 0.06, o.t + 0.32, S().gate);
  if (n < 2) return null;
  const m = matchChord(chroma, chord, pool);
  const d = diagnose(chroma, chord);
  return { ...m, diag: d, clean: m.ok && !d.weak.length && !d.mutedRinging.length };
}
const stringStatus = (chord, d) => CHORDS[chord].frets.map((f, i) => (d.mutedRinging.includes(i) ? 'bad' : f < 0 ? null : d.weak.some((w) => w.strings.includes(i)) ? 'bad' : 'ok'));

// ───────── שיעור אקורד ─────────
function chordLesson(n) {
  const chord = n.chord, pool = poolFor([chord]), goal = 5;
  let ok = 0, tries = 0, done = false, t0 = Date.now();
  const node = el(`<div class="screen lesson">
    <div class="top"><button class="x-btn" id="x">✕</button><h3>${n.title}</h3><div class="cnt"><b id="ok">0</b>/${goal}</div></div>
    <div class="dots" id="dots">${'<i></i>'.repeat(goal)}</div>
    <div class="diag-big" id="dg">${chordSVG(chord, { w: 210, lefty: S().lefty })}</div>
    <div class="fb" id="fb"><b>פרוט את האקורד</b><span>מכה אחת למטה, ותן לו לצלצל</span></div>
    <div class="row"><button class="btn ghost" id="pl">🔊 איך זה נשמע</button><button class="btn ghost" id="ar">🔊 צליל-צליל</button></div>
    <p class="tip">💡 ${CHORDS[chord].tip}</p>
    <div class="meter small"><i id="lm"></i></div></div>`);
  let unl = null, raf = 0;
  micGuard(node);
  const close = openLayer(node, { onClose: () => { unl?.(); cancelAnimationFrame(raf); store.addPractice((Date.now() - t0) / 1000); } });
  node.querySelector('#x').onclick = close;
  node.querySelector('#pl').onclick = () => engine.playChord(chord);
  node.querySelector('#ar').onclick = () => engine.playChord(chord, { arpeggio: true });
  const meter = () => { node.querySelector('#lm').style.width = Math.min(100, engine.level * 2500) + '%'; raf = requestAnimationFrame(meter); }; meter();
  const fb = (cls, title, sub) => { const f = node.querySelector('#fb'); f.className = 'fb ' + cls; f.innerHTML = `<b>${title}</b><span>${sub}</span>`; };
  unl = strumWatcher((o) => {
    if (done) return;
    const h = hearChord(o, chord, pool); if (!h) return;
    tries++;
    node.querySelector('#dg').innerHTML = chordSVG(chord, { w: 210, status: stringStatus(chord, h.diag), lefty: S().lefty });
    if (h.clean) {
      ok++; vib(30);
      node.querySelector('#ok').textContent = ok;
      node.querySelectorAll('#dots i').forEach((d, i) => d.classList.toggle('on', i < ok));
      fb('good', ['נקי! 🔥', 'יפה מאוד!', 'בול! ✨', 'אש! 🎸', 'מושלם!'][ok - 1] || 'נקי!', ok < goal ? `עוד ${goal - ok}` : '');
      if (ok >= goal) {
        done = true;
        const st = tries <= goal + 1 ? 3 : tries <= goal + 4 ? 2 : 1;
        setTimeout(() => { close(); showResults(n, { stars: st, score: Math.round(1000 * (goal / tries)), acc: goal / tries, simple: `${goal} פריטות נקיות ב-${tries} ניסיונות` }); }, 900);
      }
    } else if (h.ok) {
      vib([10, 40, 10]);
      fb('warn', 'כמעט!', diagnoseText(chord, h.diag)[0] || 'אחד המיתרים לא צלצל טוב');
    } else {
      vib([10, 40, 10]);
      const t = diagnoseText(chord, h.diag)[0];
      fb('bad', `זה נשמע כמו ${h.best}`, t || 'בדוק את מיקום האצבעות לפי הדיאגרמה');
    }
  });
}

// ───────── דקת מעברים ─────────
function changeTrainer(n) {
  const [a, b] = n.chords, pool = poolFor(n.chords), DUR = 60;
  let target = a, changes = 0, running = false, endAt = 0, tStart = Date.now(), bad = 0;
  const node = el(`<div class="screen lesson change">
    <div class="top"><button class="x-btn" id="x">✕</button><h3>${n.title}</h3><div class="cnt"><b id="ch">0</b> מעברים</div></div>
    <div class="timer"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" class="rg-bg"/><circle cx="50" cy="50" r="44" class="rg-fg" id="tr" stroke-dasharray="276.5" stroke-dashoffset="0"/></svg><span id="tt">60</span></div>
    <div class="pair"><div class="pc" id="pa">${chordSVG(a, { w: 130, lefty: S().lefty })}</div><div class="pc" id="pb">${chordSVG(b, { w: 130, lefty: S().lefty })}</div></div>
    <div class="fb" id="fb"><b>פרוט ${a} כדי להתחיל</b><span>כל פריטה נקייה = מעבר. השעון מתחיל בפריטה הראשונה</span></div>
    <div class="goals"><span class="g1">10 ⭐</span><span class="g2">20 ⭐⭐</span><span class="g3">30 ⭐⭐⭐</span></div></div>`);
  let unl = null, iv = 0;
  micGuard(node);
  const close = openLayer(node, { onClose: () => { unl?.(); clearInterval(iv); store.addPractice((Date.now() - tStart) / 1000); } });
  node.querySelector('#x').onclick = close;
  const hl = () => { node.querySelector('#pa').classList.toggle('on', target === a); node.querySelector('#pb').classList.toggle('on', target === b); };
  hl();
  const fb = (cls, t, s = '') => { const f = node.querySelector('#fb'); f.className = 'fb ' + cls; f.innerHTML = `<b>${t}</b><span>${s}</span>`; };
  const finish = () => {
    running = false; clearInterval(iv); unl?.(); unl = null;
    const best = store.get().stats.bestChanges;
    const prev = best[n.id] || 0; if (changes > prev) { best[n.id] = changes; store.save(); }
    const st = changes >= 30 ? 3 : changes >= 20 ? 2 : changes >= 10 ? 1 : 0;
    close();
    showResults(n, { stars: st, score: changes * 100, acc: changes / Math.max(1, changes + bad), extra: { changes }, simple: `${changes} מעברים נקיים בדקה${changes > prev && prev ? ` – שיא חדש! (קודם ${prev})` : ''}`, retry: () => changeTrainer(n) });
  };
  unl = strumWatcher((o) => {
    const h = hearChord(o, target, pool); if (!h) return;
    if (h.ok) {
      if (!running) {
        running = true; endAt = Date.now() + DUR * 1000;
        iv = setInterval(() => {
          const left = Math.max(0, (endAt - Date.now()) / 1000);
          node.querySelector('#tt').textContent = Math.ceil(left);
          node.querySelector('#tr').setAttribute('stroke-dashoffset', 276.5 * (1 - left / DUR));
          if (left <= 0) finish();
        }, 100);
      } else changes++;
      vib(20);
      node.querySelector('#ch').textContent = changes;
      node.querySelectorAll('.goals span').forEach((s, i) => s.classList.toggle('on', changes >= (i + 1) * 10));
      target = target === a ? b : a; hl();
      fb('good', `עכשיו ${target}!`, changes && changes % 10 === 0 ? `🔥 ${changes}!` : '');
    } else {
      bad++;
      fb('bad', `עוד לא ${target}`, h.best ? `שמעתי ${h.best}` : '');
    }
  });
}

// ───────── נגינת שיר ─────────
async function playSong(n, { speed = 1, wait = false } = {}) {
  const song = compileSong(n);
  const spb = 60 / song.bpm / speed;
  const lat = S().latency ?? engine.defaultLatency();
  const outLat = engine.outLatency();
  const noteSong = song.events[0].type === 'note';
  const node = el(`<div class="screen play">
    <div class="hud">
      <button class="x-btn" id="x">✕</button>
      <div class="hud-score"><b id="sc">0</b><small>${n.title}${speed !== 1 ? ` · ${Math.round(speed * 100)}%` : ''}${wait ? ' · המתנה' : ''}</small></div>
      <div class="hud-combo"><b id="cb">0</b><small>רצף</small><i id="mu">×1</i></div>
    </div>
    <div class="prog"><i id="pg"></i></div>
    <div class="hw-wrap"><canvas id="hw"></canvas><div class="pop" id="pop"></div><div class="count" id="cnt"></div></div>
    <div class="now">
      <div class="now-cur" id="nc"></div>
      <div class="now-side"><div class="now-next" id="nn"></div><div class="hear"><span class="mic">🎤</span><i class="lvl"><b id="lv"></b></i><span id="hr">…</span></div></div>
    </div></div>`);
  let alive = true, raf = 0, stopMetro = null, unl = null, recUrlP = null;
  micGuard(node);
  const t0wall = Date.now();
  const close = openLayer(node, {
    onClose: () => { alive = false; cancelAnimationFrame(raf); stopMetro?.(); unl?.(); engine.stopRecording(); KeepAwake.keepAwake && native && KeepAwake.allowSleep().catch(() => {}); store.addPractice((Date.now() - t0wall) / 1000); },
  });
  node.querySelector('#x').onclick = close;
  if (native) KeepAwake.keepAwake().catch(() => {});
  await sleep(320);
  const hw = new Highway(node.querySelector('#hw'), song, spb, { lefty: S().lefty });
  window.addEventListener('resize', () => hw.resize(), { once: true });
  engine.resetAnalysis({ pitch: song.mono });

  const pop = (txt, cls) => { const p = node.querySelector('#pop'); p.className = 'pop show ' + cls; p.textContent = txt; clearTimeout(pop.h); pop.h = setTimeout(() => (p.className = 'pop'), 450); };
  let lastCur = null;
  const showNow = (e, next) => {
    const key = e ? (e.chord || '') + ':' + (e.type === 'note' ? e.string + '.' + e.fret : '') : '';
    if (key === lastCur) return; lastCur = key;
    const nc = node.querySelector('#nc'), nn = node.querySelector('#nn');
    if (!e) { nc.innerHTML = ''; nn.innerHTML = ''; return; }
    if (noteSong && e.mono) nc.innerHTML = `<div class="big-note">${NOTE_NAMES[pcOf(e.midi)]}</div>${noteBadge(e.string, e.fret)}`;
    else nc.innerHTML = chordSVG(e.chord, { w: 118, lefty: S().lefty }) + (e.type === 'note' ? noteBadge(e.string, e.fret) : '');
    nn.innerHTML = next ? `<small>הבא</small>${next.mono ? `<b>${NOTE_NAMES[pcOf(next.midi)]}</b><small>מיתר ${6 - next.string} · ${next.fret || 'פתוח'}</small>` : `<b style="color:${chordColor(next.chord)}">${next.chord}</b>`}` : '';
  };

  // ספירה לאחור
  const cntEl = node.querySelector('#cnt');
  const countIn = song.beats === 2 ? 4 : song.beats; // 6/8: ארבע פעמות
  const startCtx = engine.now() + 0.4 + countIn * spb;
  const vis = () => engine.now() - startCtx - outLat; // זמן שיר ויזואלי (שניות)
  const total = song.lengthBeats * spb;
  // מה שמוצג כ"עכשיו"
  const curEvent = (t) => { let c = song.events[0]; for (const e of song.events) { if (e.tb * spb <= t + 0.12) c = e; else break; } return c; };
  const nextChange = (cur) => { if (!cur) return null; return song.events.find((e) => e.idx > cur.idx && (noteSong && cur.mono ? true : e.chord !== cur.chord)) || null; };

  if (!wait) {
    const beatsTotal = Math.ceil(song.lengthBeats);
    const times = [], acc = [];
    for (let k = -countIn; k < beatsTotal; k++) { times.push(startCtx + k * spb); acc.push(((k % song.beats) + song.beats) % song.beats === 0); }
    stopMetro = engine.metronome(times, acc, S().click);
    const grader = new Grader(song.events.map((e) => ({ ...e, t: startCtx + e.tb * spb + lat, dur: e.durB * spb })), { gate: S().gate, pool: poolFor(song.chords) });
    unl = engine.listen({ frame: (f) => grader.addFrame(f), onset: (o) => grader.addOnset(o) });
    const recStart = engine.startRecording();
    const loop = () => {
      if (!alive) return;
      const t = vis();
      if (t < 0) { const b = Math.ceil(-t / spb); cntEl.textContent = b <= countIn ? b : ''; cntEl.classList.toggle('on', b <= countIn); } else cntEl.classList.remove('on');
      for (const r of grader.update(engine.now())) {
        hw.setResult(r.ev.idx, r);
        pop(r.ok ? JUDGE_HE[r.timing] : r.timing === 'miss' ? 'פספוס' : r.ev.type === 'strum' ? `${r.heard || '?'} ✗` : 'צליל שגוי', r.ok ? r.timing : 'bad');
        node.querySelector('#sc').textContent = grader.score.toLocaleString();
        node.querySelector('#cb').textContent = grader.combo;
        const mu = node.querySelector('#mu'); mu.textContent = '×' + grader.multiplier(); mu.className = 'm' + grader.multiplier();
        if (r.ok && grader.combo && grader.combo % 10 === 0) vib(25);
        node.querySelector('#hr').textContent = r.ev.type === 'strum' ? (r.heard ? r.heard + (r.chordOk ? ' ✓' : '') : '…') : r.ok ? '✓' : '✗';
      }
      const cur = curEvent(Math.max(0, t)); showNow(cur, nextChange(cur));
      node.querySelector('#pg').style.width = Math.max(0, Math.min(100, (t / total) * 100)) + '%';
      node.querySelector('#lv').style.width = Math.min(100, engine.level * 2500) + '%';
      hw.draw(t, engine.level);
      if (t > total + 0.6) return finishRun();
      raf = requestAnimationFrame(loop);
    };
    const finishRun = async () => {
      alive = false; stopMetro?.(); unl?.();
      grader.finish();
      const url = await engine.stopRecording();
      const acc = grader.accuracy();
      const cap = speed < 0.8 ? 1 : speed < 1 ? 2 : 3;
      const st = Math.min(cap, starsFor(acc));
      const rep = teacherReport(grader.judged, { mono: song.mono });
      const score = Math.round(grader.score * speed);
      closeLayer(stack.find((s) => s.wrap.contains(node)));
      showResults(n, { stars: st, rawStars: starsFor(acc), cap, score, acc, maxCombo: grader.maxCombo, speed, rep, recUrl: url, recStart: recStart != null ? recStart : null, latency: lat, tally: tally(grader.judged), retry: (sp) => playSong(n, { speed: sp ?? speed }) });
    };
    raf = requestAnimationFrame(loop);
    return;
  }

  // ── מצב המתנה ──
  const pool = poolFor(song.chords);
  const waitPts = song.events.filter((e) => e.type === 'note' || e.segStart || e.idx === 0);
  let wi = 0, vt = -1.2, last = performance.now(), held = false, holdStart = 0, score = 0, solved = 0;
  const slow = {};
  let pendingCheck = null;
  unl = engine.listen({
    onset: (o) => {
      if (!held) return;
      clearTimeout(pendingCheck);
      pendingCheck = setTimeout(() => {
        const e = waitPts[wi]; if (!e || !held) return;
        let good = false, heard = '';
        if (e.type === 'strum') { const h = hearChord(o, e.chord, pool); good = h?.ok; heard = h?.best || ''; }
        else if (e.mono) {
          const ps = engine.frames.filter((f) => f.t > o.t + 0.03 && f.t < o.t + 0.22 && f.pitch > 0 && f.conf > 0.6).map((f) => Math.round(midiFromHz(f.pitch)));
          ps.sort((x, y) => x - y); const m = ps[ps.length >> 1];
          good = m != null && pcOf(m) === pcOf(e.midi); heard = m != null ? NOTE_NAMES[pcOf(m)] : '';
        } else { const { chroma } = avgChroma(engine.frames, o.t + 0.03, o.t + 0.2, 0); const mx = Math.max(...chroma) || 1; good = chroma[pcOf(e.midi)] / mx > 0.45; }
        node.querySelector('#hr').textContent = heard ? heard + (good ? ' ✓' : '') : good ? '✓' : '✗';
        if (good) {
          const took = (performance.now() - holdStart) / 1000;
          const pts = took < 1.5 ? 100 : took < 4 ? 60 : 30;
          score += pts; solved++;
          if (took > 3) slow[e.chord || NOTE_NAMES[pcOf(e.midi)]] = Math.max(slow[e.chord || NOTE_NAMES[pcOf(e.midi)]] || 0, took);
          hw.setResult(e.idx, { ok: true, timing: took < 1.5 ? 'perfect' : 'good', ev: e });
          pop(took < 1.5 ? 'מושלם!' : 'יפה', took < 1.5 ? 'perfect' : 'good'); vib(20);
          node.querySelector('#sc').textContent = score;
          node.querySelector('#cb').textContent = solved;
          held = false; wi++; last = performance.now();
        } else { pop('עוד לא', 'bad'); vib([10, 30, 10]); }
      }, 300);
    },
  });
  const loop = () => {
    if (!alive) return;
    const nowp = performance.now(), dt = (nowp - last) / 1000; last = nowp;
    const e = waitPts[wi];
    if (!held) {
      vt += dt;
      if (e && vt >= e.tb * spb) { vt = e.tb * spb; held = true; holdStart = nowp; }
    }
    // אירועים שאינם נקודות המתנה – מסומנים כאילו נאספו
    for (const ev of song.events) if (ev.tb * spb < vt - 0.05 && !hw.results.has(ev.idx) && !waitPts.includes(ev)) hw.results.set(ev.idx, { ok: true, ev });
    const cur = held ? e : curEvent(Math.max(0, vt)); showNow(cur, nextChange(cur));
    node.querySelector('#pg').style.width = Math.max(0, Math.min(100, (vt / total) * 100)) + '%';
    node.querySelector('#lv').style.width = Math.min(100, engine.level * 2500) + '%';
    hw.draw(vt, engine.level, held);
    if (!e && vt > total + 0.3) {
      alive = false; unl?.();
      closeLayer(stack.find((s) => s.wrap.contains(node)));
      const tips = Object.entries(slow).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([c, t]) => ({ icon: '🐢', title: `לקח זמן להגיע ל-${c}`, text: `עד ${t.toFixed(1)} שניות. ${CHORDS[c] ? 'תרגל את האקורד לבד ואז את המעבר אליו.' : ''}`, practice: CHORDS[c] ? { kind: 'chord', chord: c } : null }));
      if (!tips.length) tips.push({ icon: '🚀', title: 'הגעת לכל אקורד מהר', text: 'אתה מוכן לנסות בלי מצב המתנה, עם מטרונום.' });
      showResults(n, { stars: Math.min(1, solved === waitPts.length ? 1 : 0), cap: 1, score, acc: 1, speed, rep: { tips, issues: [] }, simple: `${solved} נקודות בלי לחץ זמן`, retry: () => playSong(n, { speed, wait: true }) });
      return;
    }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
}

const tally = (judged) => judged.reduce((m, r) => ((m[r.timing] = (m[r.timing] || 0) + 1), m), {});

// ───────── תוצאות + דוח מורה ─────────
function showResults(n, R) {
  const res = store.recordResult(n, { score: R.score, stars: R.stars, acc: R.acc, maxCombo: R.maxCombo || 0, speed: R.speed || 1, extra: R.extra || {} });
  const L = store.levelInfo();
  const next = NODES.find((x) => x.track === n.track && NODES.indexOf(x) > NODES.indexOf(n) && isUnlocked(x) && !store.nodeState(x.id).stars) || NODES.find((x) => isUnlocked(x) && !store.nodeState(x.id).stars && x.id !== n.id);
  const T = R.tally || {};
  const rep = R.rep;
  const headline = R.stars === 3 ? 'מושלם! 🤘' : R.stars === 2 ? 'יפה מאוד!' : R.stars === 1 ? 'עברת! 💪' : 'כמעט… עוד ניסיון';
  const node = el(`<div class="screen results">
    <button class="x-btn" id="x">✕</button>
    <h2 class="r-h">${headline}</h2>
    <div class="r-stars">${[0, 1, 2].map((i) => `<span class="rs ${i < R.stars ? 'on' : ''} ${R.cap != null && i >= R.cap ? 'capped' : ''}" style="--d:${0.25 + i * 0.35}s">★</span>`).join('')}</div>
    ${R.cap != null && R.cap < 3 && (R.rawStars || 0) > R.stars ? `<p class="r-cap">ביצוע של ${R.rawStars} כוכבים – תעלה מהירות כדי לקבל אותם! 🚀</p>` : ''}
    <div class="r-score"><b id="rsc">0</b><small>נקודות</small>${res.newBest && store.nodeState(n.id).plays > 1 ? '<i class="nb">שיא חדש!</i>' : ''}</div>
    ${R.simple ? `<p class="r-simple">${R.simple}</p>` : `<div class="r-grid">
      <div><b>${Math.round(R.acc * 100)}%</b><small>דיוק</small></div>
      <div><b>${R.maxCombo || 0}</b><small>רצף מקס׳</small></div>
      <div><b>${T.perfect || 0}</b><small>מושלם</small></div>
      <div><b>${(T.miss || 0) + (T.wrong || 0) + (T.note || 0)}</b><small>טעויות</small></div></div>`}
    <div class="r-xp"><div class="r-xp-top"><span>+${res.xpGained} XP</span><span>רמה ${L.lvl} · ${L.title}</span></div><div class="xpbar"><i id="rxp" style="width:0"></i></div></div>
    ${res.levelUp ? `<div class="r-lvlup">🎉 עלית לרמה ${res.levelUp.lvl}! <b>${res.levelUp.title}</b></div>` : ''}
    ${res.newBadges.map((b) => `<div class="r-badge">${b.icon} תג חדש: <b>${b.name}</b> <small>${b.desc}</small></div>`).join('')}
    ${rep ? `<h3 class="r-sec">👨‍🏫 הערות המורה</h3><div class="tips">${rep.tips.map((t, i) => `<div class="tipc"><div class="tc-i">${t.icon}</div><div><b>${t.title}</b><p>${t.text}</p>${t.practice ? `<button class="btn tiny" data-pr="${i}">תרגל עכשיו ▶</button>` : ''}</div></div>`).join('')}</div>` : ''}
    ${rep && rep.issues.length ? `<h3 class="r-sec">📍 איפה בדיוק <small>${R.recUrl ? 'לחץ ▶ כדי לשמוע את עצמך' : ''}</small></h3>
      <div class="issues">${rep.issues.slice(0, 40).map((it, i) => `<div class="iss sev${it.sev}">${R.recUrl ? `<button class="playb" data-i="${i}">▶</button>` : ''}<span>${it.text}</span></div>`).join('')}${rep.issues.length > 40 ? `<p class="muted">ועוד ${rep.issues.length - 40}…</p>` : ''}</div>` : ''}
    ${R.recUrl ? `<audio id="rec" src="${R.recUrl}" preload="auto"></audio><button class="btn ghost" id="lis">🎧 שמע את כל ההקלטה</button>` : ''}
    <div class="r-btns">
      <button class="btn primary" id="again">שוב 🔁</button>
      ${R.speed && R.speed > 0.6 && R.stars < 2 ? `<button class="btn ghost" id="slower">לאט יותר (${Math.round((R.speed - 0.1) * 100)}%)</button>` : ''}
      ${R.speed && R.speed < 1 && R.stars >= 2 ? `<button class="btn ghost" id="faster">מהר יותר (${Math.round((R.speed + 0.1) * 100)}%) 🚀</button>` : ''}
      ${next && R.stars ? `<button class="btn next" id="next">הבא: ${next.title} ▶</button>` : ''}
    </div></div>`);
  const close = openLayer(node, { onClose: () => { const a = node.querySelector('#rec'); a?.pause(); render(); } });
  node.querySelector('#x').onclick = close;
  // אנימציות
  const target = R.score; const t0 = performance.now();
  const count = () => { const k = Math.min(1, (performance.now() - t0) / 1100); node.querySelector('#rsc').textContent = Math.round(target * (1 - (1 - k) ** 3)).toLocaleString(); if (k < 1) requestAnimationFrame(count); };
  requestAnimationFrame(count);
  setTimeout(() => (node.querySelector('#rxp').style.width = (L.into / L.need) * 100 + '%'), 400);
  if (R.stars) vib([30, 60, 30, 60, 60]);
  const again = () => { close(); R.retry ? R.retry() : n.kind === 'chord' ? chordLesson(n) : n.kind === 'change' ? changeTrainer(n) : playSong(n, { speed: R.speed }); };
  node.querySelector('#again').onclick = again;
  node.querySelector('#slower')?.addEventListener('click', () => { close(); playSong(n, { speed: Math.round((R.speed - 0.1) * 10) / 10 }); });
  node.querySelector('#faster')?.addEventListener('click', () => { close(); playSong(n, { speed: Math.round((R.speed + 0.1) * 10) / 10 }); });
  node.querySelector('#next')?.addEventListener('click', () => { close(); track = next.track; render(); nodeSheet(next); });
  node.querySelectorAll('[data-pr]').forEach((b) => (b.onclick = () => {
    const p = rep.tips[+b.dataset.pr].practice; close();
    if (p.kind === 'chord') chordLesson({ id: 'x-' + p.chord, kind: 'chord', chord: p.chord, title: `תרגול: ${p.chord}`, track: n.track, req: [] });
    else changeTrainer({ id: 'x-' + p.chords.join('-'), kind: 'change', chords: p.chords, title: `מעברים: ${p.chords.join(' ↔ ')}`, track: n.track, req: [] });
  }));
  const audio = node.querySelector('#rec');
  if (audio) {
    node.querySelector('#lis').onclick = () => { if (audio.paused) { audio.currentTime = 0; audio.play(); } else audio.pause(); };
    node.querySelectorAll('.playb').forEach((b) => (b.onclick = () => {
      const it = rep.issues[+b.dataset.i];
      audio.currentTime = Math.max(0, it.t - R.recStart - R.latency - 1.2);
      audio.play();
      clearTimeout(audio.h); audio.h = setTimeout(() => audio.pause(), 3000);
    }));
  }
}

// ───────── הישגים ─────────
function renderTrophies() {
  const s = store.get(), L = store.levelInfo();
  const songs = NODES.filter((n) => n.kind === 'song');
  const done = songs.filter((n) => store.nodeState(n.id).stars).length;
  const hist = s.history.slice(0, 12);
  $('#view-trophies').innerHTML = `<h1>🏆 הישגים</h1>
    <div class="card lvl-card"><div class="lvl-badge xl">${L.lvl}</div><div><b>${L.title}</b><div class="xpbar"><i style="width:${(L.into / L.need) * 100}%"></i></div><small>${s.xp.toLocaleString()} XP סה״כ · עוד ${L.need - L.into} לרמה הבאה</small></div></div>
    <div class="stats"><div><b>${store.streakAlive()}</b><small>🔥 ימים ברצף</small></div><div><b>${Math.round(s.stats.minutes)}</b><small>⏱️ דקות נגינה</small></div><div><b>${done}/${songs.length}</b><small>🎵 שירים</small></div><div><b>${store.starsTotal()}</b><small>⭐ כוכבים</small></div></div>
    <h2>תגים</h2><div class="badges">${store.BADGES.map((b) => `<div class="bdg ${s.badges[b.id] ? 'on' : ''}"><span>${b.icon}</span><b>${b.name}</b><small>${b.desc}</small></div>`).join('')}</div>
    <h2>אחרונים</h2><div class="hist">${hist.length ? hist.map((h) => { const n = nodeById(h.id); return `<div class="hrow"><span>${n ? nodeIcon(n) + ' ' + n.title : h.id.replace('x-', 'תרגול ')}</span><span>${stars(h.stars)}</span><small>${new Date(h.date).toLocaleDateString('he-IL', { day: 'numeric', month: 'short' })}</small></div>`; }).join('') : '<p class="muted">עוד לא ניגנת. קדימה! 🎸</p>'}</div>`;
}

// ───────── הגדרות ─────────
function renderSettings() {
  const st = S();
  $('#view-settings').innerHTML = `<h1>⚙️ הגדרות</h1>
    <div class="card"><b>🎚️ כיול מיקרופון</b><p class="muted">השהיה נוכחית: ${st.latency != null ? Math.round(st.latency * 1000) + 'ms' : 'לא מכויל'}</p><button class="btn primary" id="cal">כייל מחדש</button></div>
    <div class="card"><b>⏱️ תיקון השהיה ידני</b><p class="muted">אם המשחק אומר שאתה מאחר כל הזמן כשאתה בטוח שלא – הגדל. אם "ממהר" – הקטן.</p>
      <div class="rng"><input type="range" id="lat" min="0" max="450" step="5" value="${Math.round((st.latency ?? 0.12) * 1000)}"><span id="latv">${Math.round((st.latency ?? 0.12) * 1000)}ms</span></div></div>
    <div class="card"><b>👂 רגישות זיהוי</b><p class="muted">אם פריטות חלשות לא נקלטות – הגבר. אם רעשים נספרים כפריטה – הנמך.</p>
      <div class="rng"><input type="range" id="sens" min="0.5" max="1.6" step="0.1" value="${2.1 - st.sens}"><span id="sensv">${Math.round((2.1 - st.sens) * 100)}%</span></div></div>
    <div class="card"><b>🔔 עוצמת מטרונום</b><div class="rng"><input type="range" id="clk" min="0.1" max="1" step="0.05" value="${st.click}"><span id="clkv">${Math.round(st.click * 100)}%</span></div><p class="muted">טיפ: עם אוזניות הזיהוי מדויק יותר.</p></div>
    <div class="card"><b>🎯 מטרה יומית</b><div class="speeds">${[5, 10, 15, 20, 30].map((m) => `<button data-g="${m}" class="${st.goalMin === m ? 'on' : ''}">${m}'</button>`).join('')}</div></div>
    <label class="card tgl"><input type="checkbox" id="lefty" ${st.lefty ? 'checked' : ''}><span></span> 🫲 נגן שמאלי (הפוך דיאגרמות ומסלולים)</label>
    <div class="card"><b>🧪 בדיקת מיקרופון</b><div class="meter"><i id="tm"></i></div><p class="muted" id="th">לחץ כדי לבדוק מה אני שומע</p><p class="muted diag" id="dgn" dir="ltr"></p><button class="btn ghost" id="test">בדוק</button></div>
    <div class="card"><b>💾 גיבוי התקדמות</b><p class="muted">מעתיק את כל ההתקדמות (כוכבים, XP, כיול) כטקסט. שמור אותו בוואטסאפ/פתקים, ואחרי התקנה מחדש הדבק אותו כאן.</p>
      <div class="row"><button class="btn primary" id="bk">📋 העתק גיבוי</button><button class="btn ghost" id="rs">📥 שחזר</button></div>
      <textarea id="rsTxt" class="bk-txt" placeholder="הדבק כאן את טקסט הגיבוי" style="display:none"></textarea></div>
    <div class="card danger"><b>איפוס התקדמות</b><button class="btn ghost" id="rst">אפס הכל</button></div>
    <p class="muted center">גיטרה בדרך · גרסה ${__APP_VERSION__}</p>`;
  const v = $('#view-settings');
  v.querySelector('#cal').onclick = async () => { if (await ensureMicOnly()) { await calibrate(); renderSettings(); } };
  v.querySelector('#lat').oninput = (e) => { store.setSetting('latency', +e.target.value / 1000); v.querySelector('#latv').textContent = e.target.value + 'ms'; };
  v.querySelector('#sens').oninput = (e) => { const s = Math.round((2.1 - e.target.value) * 10) / 10; store.setSetting('sens', s); engine.setSensitivity(S().gate, s); v.querySelector('#sensv').textContent = Math.round(e.target.value * 100) + '%'; };
  v.querySelector('#clk').oninput = (e) => { store.setSetting('click', +e.target.value); v.querySelector('#clkv').textContent = Math.round(e.target.value * 100) + '%'; };
  v.querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => { store.setSetting('goalMin', +b.dataset.g); renderSettings(); }));
  v.querySelector('#lefty').onchange = (e) => store.setSetting('lefty', e.target.checked);
  v.querySelector('#bk').onclick = async () => {
    const txt = 'GP1:' + btoa(unescape(encodeURIComponent(JSON.stringify(store.get()))));
    try { await navigator.clipboard.writeText(txt); toast('✅ הגיבוי הועתק – הדבק אותו בצ׳אט שמור או בפתקים'); }
    catch { const t = v.querySelector('#rsTxt'); t.style.display = 'block'; t.value = txt; t.select(); toast('סמן והעתק את הטקסט'); }
  };
  v.querySelector('#rs').onclick = async () => {
    const t = v.querySelector('#rsTxt');
    let txt = t.style.display === 'block' ? t.value.trim() : '';
    if (!txt) { try { txt = (await navigator.clipboard.readText()).trim(); } catch {} }
    if (!txt.startsWith('GP1:')) { t.style.display = 'block'; t.value = ''; t.focus(); return toast('הדבק את טקסט הגיבוי בתיבה ולחץ שוב על שחזר'); }
    try {
      const data = JSON.parse(decodeURIComponent(escape(atob(txt.slice(4)))));
      if (!confirm(`לשחזר? (${data.xp || 0} XP, ${Object.keys(data.nodes || {}).length} שלבים) – ההתקדמות הנוכחית תוחלף`)) return;
      localStorage.setItem('gp.v1', JSON.stringify(data));
      location.reload();
    } catch { toast('הטקסט לא תקין'); }
  };
  v.querySelector('#rst').onclick = () => { if (confirm('לאפס את כל ההתקדמות, הכוכבים וה-XP?')) { const keep = { ...S() }; store.reset(); Object.entries(keep).forEach(([k, x]) => store.setSetting(k, x)); toast('אופס'); render(); } };
  v.querySelector('#test').onclick = async () => {
    if (!(await ensureMicOnly())) return;
    const th = v.querySelector('#th'); th.textContent = 'פרוט אקורד כלשהו…';
    let unl = strumWatcher((o) => {
      const { chroma, n } = avgChroma(engine.frames, o.t + 0.06, o.t + 0.32, S().gate);
      if (n < 2) return;
      const m = matchChord(chroma, 'Em');
      th.textContent = `שמעתי פריטה · הכי דומה ל-${m.ranked[0][0]} (${Math.round(m.ranked[0][1] * 100)}%), אחריו ${m.ranked[1][0]}`;
    });
    const iv = setInterval(() => { const m = v.querySelector('#tm'); if (!m || tab !== 'settings') { clearInterval(iv); unl(); return; } m.style.width = Math.min(100, engine.level * 2500) + '%'; const h = engine.health(); v.querySelector('#dgn').textContent = `${h.state} · ${h.sr}Hz · ${h.mode}${h.simple ? '/simple' : ''} · chunks ${h.chunks}${h.silent ? ' · SILENT' : ''}${h.stale ? ' · STALE' : ''} · lvl ${(h.level * 1000).toFixed(1)}`; }, 120);
    setTimeout(() => { clearInterval(iv); unl(); }, 30000);
  };
}
async function ensureMicOnly() { try { await engine.start(); await autoFixMic(); engine.setSensitivity(S().gate, S().sens); return true; } catch { toast('אין גישה למיקרופון'); return false; } }

// ───────── פתיחה ראשונה ─────────
function onboarding() {
  const node = el(`<div class="screen center onb">
    <div class="big-emo">🎸</div><h1>גיטרה בדרך</h1>
    <p>אני מקשיב לך מנגן ומתקן: איזה אקורד יצא, איזה מיתר לא צלצל, ואיפה איחרת.</p>
    <ul class="onb-l"><li>🗺️ מסלול שלבים – אקורדים ופריטות במקביל</li><li>🎮 מרוץ בזמן אמת עם ניקוד, רצפים וכוכבים</li><li>👨‍🏫 דוח מורה אחרי כל שיר + שמיעה חוזרת</li></ul>
    <button class="btn primary big" id="go">בוא נתחיל</button></div>`);
  const close = openLayer(node);
  node.querySelector('#go').onclick = async () => {
    store.setSetting('onboarded', true);
    close();
    if (await ensureMic()) nodeSheet(NODES[0]);
  };
}

render();
if (!S().onboarded) onboarding();
