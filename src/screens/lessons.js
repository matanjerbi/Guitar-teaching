// מיקרופון, כיול, שיעור אקורד, דקת מעברים ומבחן מיקום
import { engine } from '../audio/engine.js';
import { CHORDS, displayName } from '../data/chords.js';
import { avgChroma, matchChord, diagnose, diagnoseText, poolFor } from '../grade.js';
import { chordSVG } from '../ui/diagram.js';
import { el, openLayer, closeNode, toast, sleep, vib, S } from '../ui/core.js';
import * as store from '../state.js';
import * as skills from '../skills.js';
import { actById } from '../data/songs.js';
import { showResults } from './results.js';
import { playSong } from './play.js';

// ───── מיקרופון ─────
async function autoFixMic() {
  const h = engine.health();
  if (h.chunks === 0 || h.silent) { await engine.restart({ simple: true }); await sleep(800); }
}
export async function ensureMicOnly() {
  try { await engine.start(); await autoFixMic(); engine.setSensitivity(S().gate, S().sens); return true; }
  catch { toast('אין גישה למיקרופון'); return false; }
}
export async function ensureMic() {
  try { await engine.start(); await autoFixMic(); engine.setSensitivity(S().gate, S().sens); }
  catch (e) {
    const node = el(`<div class="screen center"><div class="big-emo">🎤</div><h2>צריך גישה למיקרופון</h2><p>בלי מיקרופון אני לא שומע אותך מנגן. אשר את ההרשאה, או בהגדרות הטלפון ← אפליקציות ← גיטרה בדרך ← הרשאות.</p><p class="muted">${e.name || ''}</p><button class="btn primary" id="ok">הבנתי</button></div>`);
    const close = openLayer(node); node.querySelector('#ok').onclick = close;
    return false;
  }
  if (store.latency() == null) { await calibrate(true); if (store.latency() == null) store.setLatency(engine.defaultLatency()); }
  if (engine.btInput) toast('⚠️ הקלט מגיע ממיקרופון האוזניות. לזיהוי מדויק – נתק את המיקרופון שלהן או השתמש באוזניות בלי מיקרופון', 5000);
  return true;
}

export function micGuard(node) {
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
}

// ───── כיול ─────
export function calibrate(first = false) {
  return new Promise((resolve) => {
    const hp = S().headphones;
    const node = el(`<div class="screen center calib">
      <button class="x-btn" id="x">✕</button>
      <div class="big-emo" id="ce">🎚️</div><h2 id="ct">כיול ${hp ? 'עם אוזניות' : 'קצר'} (20 שניות)</h2>
      <p id="cp">${first ? 'לפני שמתחילים – אני צריך להכיר את הטלפון שלך: כמה רעש יש בחדר וכמה זמן לוקח לצליל להגיע.' : 'נמדוד שוב רעש רקע והשהיה.'}<br><br>${hp ? '🎧 חבר עכשיו את האוזניות – הכיול נשמר במיוחד בשבילן.' : 'הנח את הטלפון קרוב לגיטרה (חצי מטר בערך).'}</p>
      <div class="meter"><i id="cm"></i></div><div class="beats" id="cb"></div>
      <button class="btn primary big" id="cgo">התחל כיול</button></div>`);
    let stop = null, alive = true, unl = null;
    micGuard(node);
    const close = openLayer(node, { onClose: () => { alive = false; stop?.(); unl?.(); resolve(); } });
    const meter = setInterval(() => { if (!alive) return clearInterval(meter); node.querySelector('#cm').style.width = Math.min(100, engine.level * 2500) + '%'; }, 50);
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
      const gate = Math.max(0.0025, Math.min(0.03, noise * 3));
      store.setSetting('gate', gate); engine.setSensitivity(gate, S().sens);
      set('🎸', 'עכשיו פרוט Em על כל קליק', 'מכה אחת למטה, בדיוק עם הקליק. 4 קליקים ראשונים רק להקשבה.');
      const iv = 0.8, n = 14, start = engine.now() + 0.5;
      const times = Array.from({ length: n }, (_, i) => start + i * iv);
      stop = engine.metronome(times, times.map((_, i) => i < 4), Math.max(0.5, S().click));
      const onsets = [];
      unl = engine.listen({ onset: (o) => onsets.push(o.t) });
      const cb = node.querySelector('#cb'); cb.innerHTML = times.map((_, i) => `<i class="${i < 4 ? 'pre' : ''}"></i>`).join('');
      while (engine.now() < times[n - 1] + 0.7 && alive) {
        const k = Math.floor((engine.now() - start - engine.outLatency()) / iv);
        cb.querySelectorAll('i').forEach((d, i) => d.classList.toggle('on', i === k));
        await sleep(30);
      }
      unl(); unl = null;
      if (!alive) return;
      const diffs = [];
      times.slice(4).forEach((c) => { const o = onsets.filter((t) => t > c - 0.12 && t < c + 0.6).sort((a, b) => Math.abs(a - c - 0.18) - Math.abs(b - c - 0.18))[0]; if (o != null) diffs.push(o - c); });
      if (diffs.length < 5) {
        set('😕', 'לא שמעתי מספיק פריטות', `זיהיתי ${diffs.length} מתוך 10. נסה לפרוט חזק יותר או לקרב את הטלפון.`);
        const again = el('<button class="btn primary big">נסה שוב</button>'); node.appendChild(again);
        again.onclick = () => { again.remove(); node.querySelector('#cgo').click(); };
        return;
      }
      diffs.sort((a, b) => a - b);
      const mid = diffs.slice(Math.floor(diffs.length * 0.2), Math.ceil(diffs.length * 0.8));
      const lat = Math.max(0, Math.min(0.6, mid.reduce((a, b) => a + b, 0) / mid.length));
      store.setLatency(lat);
      const b = store.award('calib');
      set('✅', 'מכויל!', `השהיה${hp ? ' עם אוזניות' : ''}: <b>${Math.round(lat * 1000)}ms</b> · רעש רקע: ${noise < 0.003 ? 'שקט' : noise < 0.01 ? 'בינוני' : 'רועש'}${b ? `<br><br>🏅 תג חדש: ${b.icon} ${b.name}` : ''}`);
      const ok = el('<button class="btn primary big">מעולה, יאללה</button>'); node.appendChild(ok); ok.onclick = close;
    };
  });
}

// ───── זיהוי חי ─────
export function strumWatcher(onStrum) {
  let busyUntil = 0;
  return engine.listen({ onset: (o) => { if (o.t < busyUntil) return; busyUntil = o.t + 0.25; setTimeout(() => onStrum(o), 340); } });
}
export function hearChord(o, chord, pool, capo = 0) {
  const { chroma, n } = avgChroma(engine.frames, o.t + 0.06, o.t + 0.32, S().gate);
  if (n < 2) return null;
  const m = matchChord(chroma, chord, pool, capo);
  const d = diagnose(chroma, chord, capo);
  return { ...m, diag: d, clean: m.ok && !d.weak.length && !d.mutedRinging.length };
}
const stringStatus = (chord, d) => CHORDS[chord].frets.map((f, i) => (d.mutedRinging.includes(i) ? 'bad' : f < 0 ? null : d.weak.some((w) => w.strings.includes(i)) ? 'bad' : 'ok'));

// ───── שיעור אקורד ─────
export function chordLesson(act, opts = {}) {
  const chord = act.chord, pool = poolFor([chord]), goal = 5;
  let ok = 0, tries = 0, done = false; const t0 = Date.now();
  const node = el(`<div class="screen lesson">
    <div class="top"><button class="x-btn" id="x">✕</button><h3>${act.title}</h3><div class="cnt"><b id="ok">0</b>/${goal}</div></div>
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
    skills.onChordAttempt(chord, h);
    node.querySelector('#dg').innerHTML = chordSVG(chord, { w: 210, status: stringStatus(chord, h.diag), lefty: S().lefty });
    if (h.clean) {
      ok++; vib(30);
      node.querySelector('#ok').textContent = ok;
      node.querySelectorAll('#dots i').forEach((d, i) => d.classList.toggle('on', i < ok));
      fb('good', ['נקי! 🔥', 'יפה מאוד!', 'בול! ✨', 'אש! 🎸', 'מושלם!'][ok - 1] || 'נקי!', ok < goal ? `עוד ${goal - ok}` : '');
      if (ok >= goal) {
        done = true; skills.onLesson();
        const st = tries <= goal + 1 ? 3 : tries <= goal + 4 ? 2 : 1;
        setTimeout(() => { closeNode(node); showResults(act, { stars: st, score: Math.round(1000 * (goal / tries)), acc: goal / tries, simple: `${goal} פריטות נקיות ב-${tries} ניסיונות`, retry: () => chordLesson(act, opts) }, opts); }, 900);
      }
    } else if (h.ok) { vib([10, 40, 10]); fb('warn', 'כמעט!', diagnoseText(chord, h.diag)[0] || 'אחד המיתרים לא צלצל טוב'); }
    else { vib([10, 40, 10]); fb('bad', `זה נשמע כמו ${displayName(h.best)}`, diagnoseText(chord, h.diag)[0] || 'בדוק את מיקום האצבעות לפי הדיאגרמה'); }
  });
}

// ───── דקת מעברים ─────
export function changeTrainer(act, opts = {}) {
  const [a, b] = act.chords, pool = poolFor(act.chords), DUR = opts.duration || 60;
  let target = a, changes = 0, running = false, endAt = 0, bad = 0, lastOk = 0; const gaps = [];
  const tStart = Date.now();
  const node = el(`<div class="screen lesson change">
    <div class="top"><button class="x-btn" id="x">✕</button><h3>${act.title}</h3><div class="cnt"><b id="ch">0</b> מעברים</div></div>
    <div class="timer"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" class="rg-bg"/><circle cx="50" cy="50" r="44" class="rg-fg" id="tr" stroke-dasharray="276.5" stroke-dashoffset="0"/></svg><span id="tt">${DUR}</span></div>
    <div class="pair"><div class="pc" id="pa">${chordSVG(a, { w: 130, lefty: S().lefty })}</div><div class="pc" id="pb">${chordSVG(b, { w: 130, lefty: S().lefty })}</div></div>
    <div class="fb" id="fb"><b>פרוט ${displayName(a)} כדי להתחיל</b><span>כל פריטה נקייה = מעבר. השעון מתחיל בפריטה הראשונה</span></div>
    ${DUR === 60 ? '<div class="goals"><span>10 ⭐</span><span>20 ⭐⭐</span><span>30 ⭐⭐⭐</span></div>' : ''}</div>`);
  let unl = null, iv = 0;
  micGuard(node);
  const close = openLayer(node, { onClose: () => { unl?.(); clearInterval(iv); store.addPractice((Date.now() - tStart) / 1000); } });
  node.querySelector('#x').onclick = close;
  const hl = () => { node.querySelector('#pa').classList.toggle('on', target === a); node.querySelector('#pb').classList.toggle('on', target === b); };
  hl();
  const fb = (cls, t, s = '') => { const f = node.querySelector('#fb'); f.className = 'fb ' + cls; f.innerHTML = `<b>${t}</b><span>${s}</span>`; };
  const finish = () => {
    running = false; clearInterval(iv); unl?.(); unl = null;
    const perMin = changes * (60 / DUR);
    const best = store.get().stats.bestChanges; const prev = best[act.id] || 0;
    if (perMin > prev) { best[act.id] = Math.round(perMin); store.save(); }
    const avgMs = gaps.length ? gaps.reduce((s, x) => s + x, 0) / gaps.length : null;
    skills.onChanges(a, b, perMin, avgMs);
    if (opts.onMeasure) { closeNode(node); return opts.onMeasure(perMin); }
    const st = perMin >= 30 ? 3 : perMin >= 20 ? 2 : perMin >= 10 ? 1 : 0;
    closeNode(node);
    showResults(act, { stars: st, score: changes * 100, acc: changes / Math.max(1, changes + bad), extra: { changes: Math.round(perMin) }, simple: `${changes} מעברים נקיים${perMin > prev && prev ? ` – שיא חדש! (קודם ${prev})` : ''}${avgMs ? ` · ממוצע ${(avgMs / 1000).toFixed(1)} שנ׳ למעבר` : ''}`, retry: () => changeTrainer(act, opts) }, opts);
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
      } else { changes++; if (lastOk) gaps.push(o.t * 1000 - lastOk); }
      lastOk = o.t * 1000;
      vib(20);
      node.querySelector('#ch').textContent = changes;
      node.querySelectorAll('.goals span').forEach((s, i) => s.classList.toggle('on', changes >= (i + 1) * 10));
      target = target === a ? b : a; hl();
      fb('good', `עכשיו ${displayName(target)}!`, changes && changes % 10 === 0 ? `🔥 ${changes}!` : '');
    } else { bad++; fb('bad', `עוד לא ${displayName(target)}`, h.best ? `שמעתי ${displayName(h.best)}` : ''); }
  });
}

// ───── מבחן מיקום ─────
const PLACE_CHORDS = ['Em', 'Am', 'D', 'A', 'E', 'G', 'C', 'Dm'];
export async function placementTest(onFinish) {
  if (!(await ensureMic())) return;
  const knownList = [];
  let idx = 0, good = 0, tries = 0, unl = null;
  const node = el(`<div class="screen lesson place">
    <div class="top"><button class="x-btn" id="x">✕</button><h3>מבחן מיקום</h3><div class="cnt" id="pc">1/${PLACE_CHORDS.length}</div></div>
    <p class="muted center" id="pi">נגן כל אקורד שאתה מכיר. לא מכיר? דלג – זה בסדר גמור.</p>
    <div class="diag-big" id="dg"></div>
    <div class="fb" id="fb"><b></b><span></span></div>
    <div class="row"><button class="btn ghost" id="skip">לא מכיר את זה ⏭</button></div></div>`);
  micGuard(node);
  const close = openLayer(node, { onClose: () => unl?.() });
  node.querySelector('#x').onclick = close;
  const fb = (cls, t, s = '') => { const f = node.querySelector('#fb'); f.className = 'fb ' + cls; f.innerHTML = `<b>${t}</b><span>${s}</span>`; };
  const show = () => {
    const c = PLACE_CHORDS[idx]; good = 0; tries = 0;
    node.querySelector('#pc').textContent = `${idx + 1}/${PLACE_CHORDS.length}`;
    node.querySelector('#dg').innerHTML = chordSVG(c, { w: 190, lefty: S().lefty });
    fb('', `פרוט ${c}`, 'פעמיים נקי וממשיכים');
  };
  const next = () => {
    idx++;
    if (idx < PLACE_CHORDS.length) return show();
    unl?.(); unl = null;
    phase2();
  };
  node.querySelector('#skip').onclick = () => next();
  show();
  unl = strumWatcher((o) => {
    const c = PLACE_CHORDS[idx]; if (!c) return;
    const h = hearChord(o, c, poolFor([c])); if (!h) return;
    tries++;
    if (h.ok) { good++; vib(20); fb('good', good >= 2 ? `✓ ${c}` : 'יפה! עוד פעם', ''); if (good >= 2) { knownList.push({ c, score: h.clean ? 85 : 72 }); setTimeout(next, 500); } }
    else { fb('bad', `שמעתי ${displayName(h.best)}`, tries >= 4 ? 'אפשר לדלג' : 'נסה שוב'); if (tries >= 5) setTimeout(next, 400); }
  });
  const phase2 = async () => {
    for (const k of knownList) skills.setChordKnown(k.c, k.score);
    if (knownList.length) skills.onLesson();
    const pairs = [['Em', 'Am'], ['G', 'C'], ['D', 'A'], ['C', 'D'], ['Am', 'Dm']].filter((p) => p.every((x) => knownList.some((k) => k.c === x)));
    if (pairs.length) {
      node.querySelector('#dg').innerHTML = '';
      fb('', 'עכשיו בדיקת מעברים', `${pairs[0].join(' ↔ ')} במשך 30 שניות`);
      node.querySelector('#skip').style.display = 'none';
      await sleep(1600);
      closeNode(node);
      const actC = actById(`ch-${pairs[0][0]}-${pairs[0][1]}`) || { id: 'place', kind: 'change', chords: pairs[0], title: 'מבחן מעברים' };
      changeTrainer({ ...actC, title: 'מבחן מעברים · 30 שנ׳' }, { duration: 30, onMeasure: () => phase3() });
    } else { closeNode(node); phase3(); }
  };
  const phase3 = () => {
    if (knownList.length < 2) return finish();
    const node3 = el(`<div class="screen center"><div class="big-emo">⏱️</div><h2>בדיקה אחרונה: קצב</h2><p>30 שניות של מכות ברבעים עם מטרונום. מכה אחת למטה על כל קליק.</p><button class="btn primary big" id="go">יאללה</button><button class="btn ghost" id="sk">דלג</button></div>`);
    const c3 = openLayer(node3);
    node3.querySelector('#sk').onclick = () => { c3(); finish(); };
    node3.querySelector('#go').onclick = () => {
      c3();
      const ch = knownList.slice(0, 2).map((k) => k.c);
      playSong({ id: 'd-q60', kind: 'song', drill: true, title: 'מבחן קצב', meter: '4/4', bpm: 60, strum: 'D.D.D.D.', bars: [ch[0], ch[0], ch[1], ch[1], ch[0], ch[0], ch[1], ch[1]] }, { speed: 1, quiet: true, onDone: () => finish() });
    };
  };
  const finish = () => {
    store.setSetting('placed', true);
    onFinish?.(knownList.map((k) => k.c));
  };
}
