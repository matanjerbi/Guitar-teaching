// מסך תוצאות + דוח מורה + חגיגת תחנה חדשה
import { el, openLayer, closeNode, vib, hooks } from '../ui/core.js';
import * as store from '../state.js';
import * as skills from '../skills.js';
import { sweepStations, currentTitle } from '../data/stations.js';
import { actById } from '../data/songs.js';
import { displayName } from '../data/chords.js';

export function showResults(act, R, opts = {}) {
  // שלבים ביחידת שיר נשמרים על השיר-האב
  if (act.parentId) {
    const n = (store.get().nodes[act.parentId] ||= { stars: 0, best: 0, plays: 0 });
    n.steps ||= {};
    if (act.step === 'rhythm') n.steps.rhythm = Math.max(n.steps.rhythm || 0, R.stars);
    if (act.step === 'parts') { n.steps.parts ||= {}; n.steps.parts[act.part] = Math.max(n.steps.parts[act.part] || 0, R.stars); }
    store.save();
  }
  const res = store.recordResult(act, { score: R.score, stars: R.stars, acc: R.acc, maxCombo: R.maxCombo || 0, speed: R.speed || 1, extra: R.extra || {} });
  if (R.grader) skills.onSongResult(act.parentId ? { ...act, drill: true } : act, { grader: R.grader, rep: R.rep, speed: R.speed || 1, stars: R.stars, singMode: R.sing });
  const fresh = sweepStations(); store.save();
  const L = store.levelInfo();
  const T = R.tally || {};
  const rep = R.rep;
  const headline = R.stars === 3 ? 'מושלם! 🤘' : R.stars === 2 ? 'יפה מאוד!' : R.stars === 1 ? 'עברת! 💪' : 'כמעט… עוד ניסיון';
  const flowPct = R.flow ? Math.round(R.flow.flow * 100) : null;
  const node = el(`<div class="screen results">
    <button class="x-btn" id="x">✕</button>
    <h2 class="r-h">${headline}</h2>
    <div class="r-stars">${[0, 1, 2].map((i) => `<span class="rs ${i < R.stars ? 'on' : ''} ${R.cap != null && i >= R.cap ? 'capped' : ''}" style="--d:${0.25 + i * 0.35}s">★</span>`).join('')}</div>
    ${R.cap != null && R.cap < 3 && (R.rawStars || 0) > R.stars ? `<p class="r-cap">ביצוע של ${R.rawStars} כוכבים – תעלה מהירות כדי לקבל אותם! 🚀</p>` : ''}
    <div class="r-score"><b id="rsc">0</b><small>נקודות</small>${res.newBest && store.nodeState(act.id).plays > 1 ? '<i class="nb">שיא חדש!</i>' : ''}</div>
    ${R.simple ? `<p class="r-simple">${R.simple}</p>` : `<div class="r-grid">
      ${flowPct != null ? `<div class="hl"><b>${flowPct}%</b><small>🌊 זרימה</small></div>` : ''}
      <div><b>${Math.round(R.acc * 100)}%</b><small>${R.sing ? 'קצב' : 'דיוק'}</small></div>
      <div><b>${R.maxCombo || 0}</b><small>רצף מקס׳</small></div>
      <div><b>${(T.miss || 0) + (T.wrong || 0) + (T.note || 0)}</b><small>טעויות</small></div></div>`}
    <div class="r-xp"><div class="r-xp-top"><span>+${res.xpGained} XP</span><span>רמה ${L.lvl} · ${currentTitle()}</span></div><div class="xpbar"><i id="rxp" style="width:0"></i></div></div>
    ${res.levelUp ? `<div class="r-lvlup">🎉 עלית לרמה ${res.levelUp.lvl}!</div>` : ''}
    ${res.newBadges.map((b) => `<div class="r-badge">${b.icon} תג חדש: <b>${b.name}</b> <small>${b.desc}</small></div>`).join('')}
    ${rep && rep.tips.length ? `<h3 class="r-sec">👨‍🏫 הערות המורה</h3><div class="tips">${rep.tips.map((t, i) => `<div class="tipc"><div class="tc-i">${t.icon}</div><div><b>${t.title}</b><p>${t.text}</p>${t.practice && !opts.onDone ? `<button class="btn tiny" data-pr="${i}">תרגל עכשיו ▶</button>` : ''}</div></div>`).join('')}</div>` : ''}
    ${rep && rep.issues.length ? `<h3 class="r-sec">📍 איפה בדיוק <small>${R.recP ? 'לחץ ▶ כדי לשמוע את עצמך' : ''}</small></h3>
      <div class="issues">${rep.issues.slice(0, 40).map((it, i) => `<div class="iss sev${it.sev}">${R.recP ? `<button class="playb" data-i="${i}">▶</button>` : ''}<span>${it.text}</span></div>`).join('')}${rep.issues.length > 40 ? `<p class="muted">ועוד ${rep.issues.length - 40}…</p>` : ''}</div>` : ''}
    ${R.recP ? `<audio id="rec" preload="auto"></audio><button class="btn ghost" id="lis">🎧 שמע את כל ההקלטה</button>` : ''}
    <div class="r-btns">
      ${opts.onDone ? `<button class="btn next" id="cont">${opts.inSet ? 'לשיר הבא ▶' : 'המשך ▶'}</button>` : ''}
      <button class="btn ${opts.onDone ? 'ghost' : 'primary'}" id="again">שוב 🔁</button>
      ${!opts.onDone && R.speed && R.speed > 0.6 && R.stars < 2 ? `<button class="btn ghost" id="slower">לאט יותר (${Math.round((R.speed - 0.1) * 100)}%)</button>` : ''}
      ${!opts.onDone && R.speed && R.speed < 1 && R.stars >= 2 ? `<button class="btn ghost" id="faster">מהר יותר (${Math.round((R.speed + 0.1) * 100)}%) 🚀</button>` : ''}
    </div></div>`);
  let continued = false;
  const result = { stars: R.stars, score: R.score, acc: R.acc };
  const close = openLayer(node, { onClose: () => { node.querySelector('#rec')?.pause(); hooks.render(); if (!continued && opts.onDone) opts.onDone(result); } });
  node.querySelector('#x').onclick = close;
  const target = R.score; const t0 = performance.now();
  const count = () => { const k = Math.min(1, (performance.now() - t0) / 1100); node.querySelector('#rsc').textContent = Math.round(target * (1 - (1 - k) ** 3)).toLocaleString(); if (k < 1) requestAnimationFrame(count); };
  requestAnimationFrame(count);
  setTimeout(() => (node.querySelector('#rxp').style.width = (L.into / L.need) * 100 + '%'), 400);
  if (R.stars) vib([30, 60, 30, 60, 60]);
  node.querySelector('#cont')?.addEventListener('click', () => { continued = true; close(); opts.onDone(result); });
  node.querySelector('#again').onclick = () => { continued = true; close(); R.retry?.(); };
  node.querySelector('#slower')?.addEventListener('click', () => { continued = true; close(); R.retry?.(Math.round((R.speed - 0.1) * 10) / 10); });
  node.querySelector('#faster')?.addEventListener('click', () => { continued = true; close(); R.retry?.(Math.round((R.speed + 0.1) * 10) / 10); });
  node.querySelectorAll('[data-pr]').forEach((b) => (b.onclick = async () => {
    const p = rep.tips[+b.dataset.pr].practice; continued = true; close();
    const { chordLesson, changeTrainer } = await import('./lessons.js');
    if (p.kind === 'chord') chordLesson(actById('c-' + p.chord) || { id: 'x-' + p.chord, kind: 'chord', chord: p.chord, title: `תרגול: ${displayName(p.chord)}` });
    else changeTrainer(actById(`ch-${p.chords[0]}-${p.chords[1]}`) || actById(`ch-${p.chords[1]}-${p.chords[0]}`) || { id: 'x-' + p.chords.join('-'), kind: 'change', chords: p.chords, title: `מעברים: ${p.chords.map(displayName).join(' ↔ ')}` });
  }));
  const audio = node.querySelector('#rec');
  if (audio) R.recP.then((url) => { if (url) audio.src = url; else { node.querySelectorAll('.playb,#lis').forEach((x) => x.remove()); } });
  if (audio) {
    node.querySelector('#lis').onclick = () => { if (audio.paused) { audio.currentTime = 0; audio.play(); } else audio.pause(); };
    node.querySelectorAll('.playb').forEach((b) => (b.onclick = () => {
      const it = rep.issues[+b.dataset.i];
      audio.currentTime = Math.max(0, it.t - R.recStart - R.latency - 1.2); audio.play();
      clearTimeout(audio.h); audio.h = setTimeout(() => audio.pause(), 3000);
    }));
  }
  if (fresh.length) setTimeout(() => celebrate(fresh), 900);
}

export function celebrate(list) {
  const s = list[list.length - 1];
  const node = el(`<div class="screen center celebrate">
    <div class="confetti">${Array.from({ length: 40 }, (_, i) => `<i style="--x:${Math.random() * 100}%;--d:${Math.random() * 1.5}s;--c:${['#ff8a2a', '#ffd166', '#7c6cff', '#3ddc97', '#ff5d73'][i % 5]}"></i>`).join('')}</div>
    <div class="cel-ic ${s.big ? 'big' : ''}">${s.icon}</div>
    <small class="muted">תחנה חדשה${list.length > 1 ? ` (+${list.length - 1} נוספות)` : ''}</small>
    <h1>${s.title}</h1><p>${s.desc}</p>
    ${s.b === 'main' ? `<p class="cel-t">התואר שלך עכשיו: <b>${currentTitle()}</b></p>` : ''}
    <button class="btn primary big" id="ok">יאללה לתחנה הבאה 🚀</button></div>`);
  vib([50, 80, 50, 80, 120]);
  const close = openLayer(node);
  node.querySelector('#ok').onclick = close;
}
