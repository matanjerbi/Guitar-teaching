// אימון היום: בחירת זמן → רשימת בלוקים מותאמת → מריצים אחד אחרי השני
import { el, openLayer, closeNode, toast, hooks } from '../ui/core.js';
import * as store from '../state.js';
import { buildSession } from '../coach.js';
import { stationPct } from '../data/stations.js';
import { ensureMic, chordLesson, changeTrainer, calibrate } from './lessons.js';
import { playSong, runSet } from './play.js';
import { runStep, importScreen } from './songs.js';

let SESSION = null;

export function startSession() {
  const node = el(`<div class="sheet"><div class="grab"></div>
    <h2>🎯 אימון היום</h2><p class="sh-sub">כמה זמן יש לך עכשיו?</p>
    <div class="mins">${[10, 20, 30, 45].map((m) => `<button data-m="${m}"><b>${m}</b><small>דקות</small></button>`).join('')}</div>
    <p class="muted">אני בונה אימון לפי התחנה הבאה שלך, החולשות שלך, ומה שמתחיל להישכח.</p></div>`);
  const close = openLayer(node, { sheet: true });
  node.querySelectorAll('[data-m]').forEach((b) => (b.onclick = async () => {
    close();
    if (!(await ensureMic())) return;
    SESSION = buildSession(+b.dataset.m);
    SESSION.t0 = Date.now();
    sessionScreen();
  }));
}

function blockIcon(b) { return { lesson: '✋', change: '🔁', play: '🎵', step: '🎶', set: '🎼', import: '📄', calib: '🎚️' }[b.mode] || '▶'; }

function sessionScreen() {
  const s = SESSION; if (!s) return;
  const doneN = s.blocks.filter((b) => b.done).length;
  const next = s.blocks.find((b) => !b.done);
  const node = el(`<div class="screen session">
    <div class="top"><button class="x-btn" id="x">✕</button><h3>🎯 אימון היום · ${s.minutes} דק׳</h3><div class="cnt"><b>${doneN}</b>/${s.blocks.length}</div></div>
    ${s.station ? `<div class="ses-st"><span>${s.station.icon}</span><div><small>התחנה הבאה</small><b>${s.station.title}</b><div class="xpbar"><i style="width:${Math.round(stationPct(s.station) * 100)}%"></i></div></div></div>` : ''}
    <div class="blocks">${s.blocks.map((b) => `<div class="blk ${b.done ? 'done' : ''} ${b === next ? 'next' : ''}" data-i="${b.i}">
      <div class="bi">${b.done ? '✓' : blockIcon(b)}</div>
      <div class="bt"><b>${b.title}</b><small>${b.why}</small>${b.result ? `<small class="res">${'★'.repeat(b.result.stars || 0)}${b.result.stars ? '' : 'נוסה'}</small>` : ''}</div>
      <div class="bm">${Math.max(1, Math.round(b.min))}′</div></div>`).join('')}</div>
    ${next ? `<button class="btn primary big" id="go">${doneN ? 'המשך ▶' : 'התחל ▶'} ${next.title}</button>` : `<button class="btn next big" id="fin">סיים אימון 🎉</button>`}
    ${next && doneN ? '<button class="btn ghost" id="skip">דלג על זה</button>' : ''}</div>`);
  const close = openLayer(node);
  node.querySelector('#x').onclick = () => { close(); hooks.render(); };
  const run = (b) => { close(); launch(b); };
  node.querySelector('#go')?.addEventListener('click', () => run(next));
  node.querySelector('#skip')?.addEventListener('click', () => { next.done = true; next.skipped = true; close(); sessionScreen(); });
  node.querySelectorAll('.blk').forEach((d) => (d.onclick = () => { const b = s.blocks[+d.dataset.i]; if (!b.done) run(b); }));
  node.querySelector('#fin')?.addEventListener('click', () => { close(); finishSession(); });
}

function launch(b) {
  const onDone = (r) => { b.done = true; b.result = r; sessionScreen(); };
  switch (b.mode) {
    case 'lesson': return chordLesson(b.act, { onDone });
    case 'change': return changeTrainer(b.act, { onDone });
    case 'play': return playSong(b.act, { speed: b.speed || 1, sing: b.sing, onDone });
    case 'step': return runStep(b.act, b.step, { part: b.part, speed: b.step === 'perform' ? b.speed : undefined, onDone });
    case 'set': return runSet(b.acts, { onDone });
    case 'import': importScreen(); b.done = true; return;
    case 'calib': return calibrate().then(() => onDone({ stars: 1 }));
  }
}

function finishSession() {
  const s = SESSION; SESSION = null;
  const real = s.blocks.filter((b) => b.done && !b.skipped).length;
  const mins = Math.round((Date.now() - s.t0) / 60000);
  const st = store.get();
  const bonus = real >= Math.ceil(s.blocks.length * 0.7) ? 60 + s.minutes * 2 : 15;
  st.xp += bonus; st.stats.sessions = (st.stats.sessions || 0) + 1; store.save();
  const node = el(`<div class="screen center"><div class="big-emo">🏁</div><h1>אימון הושלם!</h1>
    <p>${real} מתוך ${s.blocks.length} תרגילים · ${mins} דקות</p><p class="r-xpbig">+${bonus} XP בונוס אימון</p>
    ${s.station ? `<p class="muted">התחנה "${s.station.title}": ${Math.round(stationPct(s.station) * 100)}%</p>` : ''}
    <button class="btn primary big" id="ok">סגור</button></div>`);
  const close = openLayer(node);
  node.querySelector('#ok').onclick = () => { close(); hooks.render(); };
}
