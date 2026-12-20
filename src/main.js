import './styles.css';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { engine } from './audio/engine.js';
import { displayName } from './data/chords.js';
import { actById, setMySongs } from './data/songs.js';
import { STATIONS, BRANCHES, stationDone, stationOpen, stationPct, critProgress, branchUnlocked, currentStation, currentTitle, sweepStations, stationById } from './data/stations.js';
import { avgChroma, matchChord } from './grade.js';
import * as store from './state.js';
import * as skills from './skills.js';
import { $, el, openLayer, closeLayer, stack, toast, S, hooks } from './ui/core.js';
import { ensureMic, ensureMicOnly, calibrate, chordLesson, changeTrainer, strumWatcher, placementTest } from './screens/lessons.js';
import { playSong } from './screens/play.js';
import { songUnit, renderSongs, importScreen } from './screens/songs.js';
import { startSession } from './screens/session.js';

const native = Capacitor.isNativePlatform();

// ───────── מיגרציה מגרסה 1 ─────────
(function migrate() {
  const st = store.get();
  if (st.v2) return;
  const map = { 'c-em': 'c-Em', 'c-am': 'c-Am', 'c-d': 'c-D', 'c-a': 'c-A', 'c-g': 'c-G', 'c-c': 'c-C', 'c-e': 'c-E', 'c-dm': 'c-Dm', 'c-e7': 'c-E7', 'c-fmaj7': 'c-Fmaj7', 'c-em-am': 'ch-Em-Am', 'c-d-a': 'ch-D-A', 'c-g-c': 'ch-G-C' };
  for (const [o, n] of Object.entries(map)) if (st.nodes[o] && !st.nodes[n]) st.nodes[n] = st.nodes[o];
  for (const [id, n] of Object.entries(st.nodes)) {
    if (/^c-[A-Z]/.test(id) && n.stars) skills.setChordKnown(id.slice(2), 60 + n.stars * 8);
    if ((id.startsWith('s-') || id.startsWith('r-')) && n.stars) { const sk = skills.skills(); sk.songs[id] = { best: n.stars, full: n.bestSpeed >= 1 ? n.stars : 0, flow: 0, plays: n.plays || 1, t: Date.now() }; if (n.bestSpeed >= 1) n.fullStars = n.stars; }
  }
  for (const [id, b] of Object.entries(st.stats.bestChanges || {})) { const a = actById(map[id] || id); if (a?.chords) skills.onChanges(a.chords[0], a.chords[1], b); }
  if (st.history.length) st.settings.placed = true;
  st.v2 = true; store.save();
})();
setMySongs(store.get().mySongs);
sweepStations(); store.save();

const app = $('#app');
app.innerHTML = `
  <div id="view-path" class="view active"></div>
  <div id="view-songs" class="view page"></div>
  <div id="view-trophies" class="view page"></div>
  <div id="view-settings" class="view page"></div>
  <nav class="tabs" id="tabs">
    <button data-tab="path" class="on"><span>🗺️</span>מסלול</button>
    <button data-tab="songs"><span>🎵</span>שירים</button>
    <button data-tab="trophies"><span>🏆</span>הישגים</button>
    <button data-tab="settings"><span>⚙️</span>הגדרות</button>
  </nav>
  <div id="layer"></div>
  <div id="toast"></div>`;

if (native) App.addListener('backButton', () => { if (stack.length) closeLayer(); else App.exitApp(); });

let tab = 'path', branch = 'main';
function setTab(t) {
  tab = t;
  document.querySelectorAll('#tabs button').forEach((x) => x.classList.toggle('on', x.dataset.tab === t));
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === 'view-' + t));
  render();
}
$('#tabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setTab(b.dataset.tab); });
function render() {
  if (tab === 'path') renderPath();
  else if (tab === 'songs') renderSongs($('#view-songs'));
  else if (tab === 'trophies') renderTrophies();
  else renderSettings();
}
hooks.render = render;

// ───────── מפת התחנות ─────────
function header() {
  const L = store.levelInfo(), st = store.streakAlive(), dp = Math.min(1, store.dailyProgress());
  const C = 2 * Math.PI * 16;
  return `<div class="hdr">
    <div class="lvl"><div class="lvl-badge">${L.lvl}</div><div class="lvl-txt"><b>${currentTitle()}</b><div class="xpbar"><i style="width:${(L.into / L.need) * 100}%"></i></div><small dir="ltr">${L.into} / ${L.need} XP</small></div></div>
    <div class="hdr-r">
      <div class="chip-st">🔥<b>${st}</b></div>
      <div class="ring"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="16" class="rg-bg"/><circle cx="20" cy="20" r="16" class="rg-fg" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - dp)}"/></svg><span>${dp >= 1 ? '✓' : Math.round(dp * S().goalMin)}</span></div>
    </div></div>`;
}

function renderPath() {
  const v = $('#view-path');
  const list = STATIONS.filter((s) => s.b === branch);
  const cur = currentStation(branch);
  const br = BRANCHES.find((b) => b.id === branch);
  const mainCur = currentStation('main');
  let html = header();
  html += `<button class="train-btn" id="train"><span class="tb-i">🎯</span><span><b>אימון היום</b><small>${mainCur ? `לקראת "${mainCur.title}" · ${Math.round(stationPct(mainCur) * 100)}%` : 'מותאם לרמה שלך'}</small></span><span class="tb-go">▶</span></button>`;
  html += `<div class="track-sw">${BRANCHES.map((b) => `<button data-br="${b.id}" class="${b.id === branch ? 'on' : ''}" style="--c:${b.color}">${branchUnlocked(b.id) ? b.icon : '🔒'} ${b.name}</button>`).join('')}</div>`;
  if (!branchUnlocked(branch)) html += `<div class="br-lock">🔒 הענף נפתח בתחנה "${stationById(br.unlock).title}"</div>`;
  html += '<div class="path">';
  const xs = [50, 70, 78, 64, 44, 26, 20, 34];
  list.forEach((s, i) => {
    if (s.phase) html += `<div class="stage-lbl"><span>${s.phase}</span></div>`;
    const done = stationDone(s), open = stationOpen(s), isCur = s === cur && open;
    const pct = isCur ? stationPct(s) : done ? 1 : 0;
    const C = 2 * Math.PI * 41;
    html += `<div class="pnode ${done ? 'done' : isCur ? 'current' : open ? '' : 'locked'} ${s.big ? 'big' : ''}" style="--x:${xs[i % xs.length]}%" data-id="${s.id}">
      <button class="pn-btn" style="--c:${br.color}">${isCur ? `<svg class="pn-ring" viewBox="0 0 88 88"><circle cx="44" cy="44" r="41" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct)}"/></svg>` : ''}${open || done ? s.icon : '🔒'}${isCur ? '<i class="pn-go">אתה כאן</i>' : ''}</button>
      <div class="pn-t">${s.title}</div>${isCur ? `<div class="pn-p">${Math.round(pct * 100)}%</div>` : ''}</div>`;
  });
  html += '</div>';
  v.innerHTML = html;
  v.querySelector('#train').onclick = () => startSession();
  v.querySelectorAll('[data-br]').forEach((b) => (b.onclick = () => { branch = b.dataset.br; renderPath.scrolled = false; renderPath(); }));
  v.querySelectorAll('.pnode').forEach((d) => (d.onclick = () => stationSheet(stationById(d.dataset.id))));
  const c = v.querySelector('.pnode.current');
  if (c && !renderPath.scrolled) { renderPath.scrolled = true; setTimeout(() => c.scrollIntoView({ block: 'center' }), 60); }
}

function critRow(c, i) {
  const p = critProgress(c), done = p.cur >= p.target, pct = Math.min(1, p.cur / p.target);
  const u = p.unit || '';
  const val = c.t === 'calib' || c.t === 'lessons' ? (done ? '✓' : '') : `${p.cur}${u} / ${p.target}${u}`;
  const can = !done && (c.act || ['calib', 'sheets', 'songs', 'flowSongs', 'hum', 'sets', 'changesAny', 'chordsCount'].includes(c.t));
  return `<div class="crit ${done ? 'done' : ''}"><div class="cr-top"><span>${done ? '✅' : '⬜'} ${c.label}</span><b>${val}</b></div><div class="xpbar"><i style="width:${pct * 100}%"></i></div>${can ? `<button class="btn tiny" data-ci="${i}">תרגל ▶</button>` : ''}</div>`;
}

function stationSheet(s) {
  const open = stationOpen(s), done = stationDone(s);
  const node = el(`<div class="sheet"><div class="grab"></div>
    <div class="st-head"><div class="st-ic ${s.big ? 'big' : ''}">${s.icon}</div><div><h2>${s.title}</h2><p class="sh-sub">${s.desc}</p></div></div>
    ${done ? '<p class="st-done">✅ כבשת את התחנה הזו!</p>' : !open ? '<p class="muted">🔒 קודם צריך לכבוש את התחנה הקודמת</p>' : ''}
    <div class="crits">${s.crit.map(critRow).join('')}</div>
    ${open && !done ? '<button class="btn primary big" id="train">🎯 אימון היום</button>' : ''}</div>`);
  const close = openLayer(node, { sheet: true });
  node.querySelector('#train')?.addEventListener('click', () => { close(); startSession(); });
  node.querySelectorAll('[data-ci]').forEach((b) => (b.onclick = async () => {
    const c = s.crit[+b.dataset.ci]; close();
    if (c.t === 'calib') { if (await ensureMicOnly()) calibrate(); return; }
    if (c.t === 'sheets') return importScreen();
    if (!c.act) return startSession();
    launchAct(actById(c.act));
  }));
}

async function launchAct(a) {
  if (!a) return;
  if (a.kind === 'song' && !a.drill && !a.mono && !a.id.startsWith('p-') && !a.id.startsWith('x-')) return songUnit(a);
  if (!(await ensureMic())) return;
  const n = store.get().nodes[a.id] || {};
  if (a.kind === 'chord') chordLesson(a);
  else if (a.kind === 'change') changeTrainer(a);
  else playSong(a, { speed: n.fullStars ? 1 : n.bestSpeed ? Math.min(1, n.bestSpeed + 0.1) : 0.8 });
}

// ───────── הישגים ─────────
function renderTrophies() {
  const s = store.get(), L = store.levelInfo(), sk = skills.skills();
  const doneMain = STATIONS.filter((x) => x.b === 'main' && stationDone(x)).length;
  const chordRows = ['Em', 'Am', 'D', 'A', 'E', 'G', 'C', 'Dm', 'E7', 'A7', 'B7', 'Fmaj7', 'F(s)', 'Bm7', 'F', 'Bm'].filter((c) => sk.chords[c]).map((c) => ({ c, s: Math.round(skills.chordScore(c)) }));
  const ch = Object.entries(sk.changes).map(([k, x]) => ({ k: k.split('|').map(displayName).join(' ↔ '), best: x.best })).sort((a, b) => b.best - a.best).slice(0, 8);
  $('#view-trophies').innerHTML = `<h1>🏆 הישגים</h1>
    <div class="card lvl-card"><div class="lvl-badge xl">${L.lvl}</div><div><b>${currentTitle()}</b><div class="xpbar"><i style="width:${(L.into / L.need) * 100}%"></i></div><small>${s.xp.toLocaleString()} XP · ${doneMain}/36 תחנות</small></div></div>
    <div class="stats"><div><b>${store.streakAlive()}</b><small>🔥 ימים ברצף</small></div><div><b>${Math.round(s.stats.minutes)}</b><small>⏱️ דקות נגינה</small></div><div><b>${skills.songsDone()}</b><small>🎵 שירים שלמים</small></div><div><b>${s.stats.sessions || 0}</b><small>🎯 אימונים</small></div></div>
    <h2>🧠 המיומנויות שלך</h2>
    ${chordRows.length ? `<div class="card"><b>אקורדים</b><div class="sk-grid">${chordRows.map((r) => `<div class="sk"><span>${displayName(r.c)}</span><div class="xpbar"><i style="width:${r.s}%;background:${r.s >= 75 ? 'var(--gr)' : r.s >= 50 ? 'var(--gd)' : 'var(--rd)'}"></i></div><small>${r.s}</small></div>`).join('')}</div></div>` : '<p class="muted">עוד אין נתונים – נגן קצת ותראה כאן את המיומנויות שלך.</p>'}
    ${ch.length ? `<div class="card"><b>מעברים (לדקה)</b><div class="sk-grid">${ch.map((r) => `<div class="sk wide"><span>${r.k}</span><div class="xpbar"><i style="width:${Math.min(100, r.best / 0.4)}%"></i></div><small>${r.best}</small></div>`).join('')}</div></div>` : ''}
    <div class="card"><b>קצב</b><p class="muted">רבעים: ${sk.tempo.quarters || '—'} · מקצב מדורה: ${sk.tempo.camp || '—'} BPM · שירים בלי עצירה: ${sk.flowSongs || 0}</p></div>
    <h2>תגים</h2><div class="badges">${store.BADGES.map((b) => `<div class="bdg ${s.badges[b.id] ? 'on' : ''}"><span>${b.icon}</span><b>${b.name}</b><small>${b.desc}</small></div>`).join('')}</div>`;
}

// ───────── הגדרות ─────────
function renderSettings() {
  const st = S();
  const latNow = store.latency();
  $('#view-settings').innerHTML = `<h1>⚙️ הגדרות</h1>
    <label class="card tgl"><input type="checkbox" id="hp" ${st.headphones ? 'checked' : ''}><span></span> 🎧 אני מנגן עם אוזניות (מפעיל ליווי מוזיקלי)</label>
    <div class="card"><b>🎚️ כיול ${st.headphones ? 'אוזניות' : 'רמקול'}</b><p class="muted">השהיה: ${latNow != null ? Math.round(latNow * 1000) + 'ms' : 'לא מכויל'}${st.headphones ? ' · באוזניות בלוטות׳ זה חשוב במיוחד' : ''}</p><button class="btn primary" id="cal">כייל עכשיו</button></div>
    <div class="card"><b>🎶 עוצמת ליווי</b><div class="rng"><input type="range" id="bv" min="0.1" max="1" step="0.05" value="${st.backVol}"><span id="bvv">${Math.round(st.backVol * 100)}%</span></div>
      <label class="tgl"><input type="checkbox" id="bk" ${st.backing ? 'checked' : ''}><span></span> ליווי פעיל</label></div>
    <div class="card"><b>⏱️ תיקון השהיה ידני</b><p class="muted">אם אומרים לך כל הזמן "איחרת" כשאתה בטוח שלא – הגדל. אם "ממהר" – הקטן.</p>
      <div class="rng"><input type="range" id="lat" min="0" max="600" step="5" value="${Math.round((latNow ?? 0.12) * 1000)}"><span id="latv">${Math.round((latNow ?? 0.12) * 1000)}ms</span></div></div>
    <div class="card"><b>👂 רגישות זיהוי</b><p class="muted">גיטרה קלאסית שקטה יותר – אם פריטות חלשות לא נקלטות, הגבר.</p>
      <div class="rng"><input type="range" id="sens" min="0.5" max="1.6" step="0.1" value="${2.1 - st.sens}"><span id="sensv">${Math.round((2.1 - st.sens) * 100)}%</span></div></div>
    <div class="card"><b>🔔 עוצמת מטרונום</b><div class="rng"><input type="range" id="clk" min="0.1" max="1" step="0.05" value="${st.click}"><span id="clkv">${Math.round(st.click * 100)}%</span></div></div>
    <div class="card"><b>🎯 מטרה יומית</b><div class="speeds">${[10, 15, 20, 30, 45].map((m) => `<button data-g="${m}" class="${st.goalMin === m ? 'on' : ''}">${m}'</button>`).join('')}</div></div>
    <label class="card tgl"><input type="checkbox" id="lefty" ${st.lefty ? 'checked' : ''}><span></span> 🫲 נגן שמאלי</label>
    <div class="card"><b>🧭 מבחן מיקום</b><p class="muted">בודק מה אתה כבר יודע ומדלג על מה שעובר.</p><button class="btn ghost" id="place">עשה מבחן מיקום</button></div>
    <div class="card"><b>🧪 בדיקת מיקרופון</b><div class="meter"><i id="tm"></i></div><p class="muted" id="th">לחץ כדי לבדוק מה אני שומע</p><p class="muted diag" id="dgn" dir="ltr"></p><button class="btn ghost" id="test">בדוק</button></div>
    <div class="card"><b>💾 גיבוי התקדמות</b><p class="muted">מעתיק את כל ההתקדמות (כולל השירים שהדבקת) כטקסט.</p>
      <div class="row"><button class="btn primary" id="bkp">📋 העתק גיבוי</button><button class="btn ghost" id="rs">📥 שחזר</button></div>
      <textarea id="rsTxt" class="bk-txt" placeholder="הדבק כאן את טקסט הגיבוי" style="display:none"></textarea></div>
    <div class="card danger"><b>איפוס התקדמות</b><button class="btn ghost" id="rst">אפס הכל</button></div>
    <p class="muted center">גיטרה בדרך · גרסה ${__APP_VERSION__}</p>`;
  const v = $('#view-settings');
  v.querySelector('#hp').onchange = (e) => { store.setSetting('headphones', e.target.checked); if (e.target.checked && S().latencyHP == null) toast('🎧 כדאי לכייל עכשיו עם האוזניות מחוברות'); renderSettings(); };
  v.querySelector('#cal').onclick = async () => { if (await ensureMicOnly()) { await calibrate(); renderSettings(); } };
  v.querySelector('#bv').oninput = (e) => { store.setSetting('backVol', +e.target.value); v.querySelector('#bvv').textContent = Math.round(e.target.value * 100) + '%'; };
  v.querySelector('#bk').onchange = (e) => store.setSetting('backing', e.target.checked);
  v.querySelector('#lat').oninput = (e) => { store.setLatency(+e.target.value / 1000); v.querySelector('#latv').textContent = e.target.value + 'ms'; };
  v.querySelector('#sens').oninput = (e) => { const s = Math.round((2.1 - e.target.value) * 10) / 10; store.setSetting('sens', s); engine.setSensitivity(S().gate, s); v.querySelector('#sensv').textContent = Math.round(e.target.value * 100) + '%'; };
  v.querySelector('#clk').oninput = (e) => { store.setSetting('click', +e.target.value); v.querySelector('#clkv').textContent = Math.round(e.target.value * 100) + '%'; };
  v.querySelectorAll('[data-g]').forEach((b) => (b.onclick = () => { store.setSetting('goalMin', +b.dataset.g); renderSettings(); }));
  v.querySelector('#lefty').onchange = (e) => store.setSetting('lefty', e.target.checked);
  v.querySelector('#place').onclick = () => placementTest(afterPlacement);
  v.querySelector('#rst').onclick = () => { if (confirm('לאפס את כל ההתקדמות, הכוכבים, ה-XP והשירים?')) { const keep = { ...S() }; store.reset(); Object.entries(keep).forEach(([k, x]) => store.setSetting(k, x)); store.get().v2 = true; store.save(); setMySongs([]); toast('אופס'); render(); } };
  v.querySelector('#bkp').onclick = async () => {
    const txt = 'GP1:' + btoa(unescape(encodeURIComponent(JSON.stringify(store.get()))));
    try { await navigator.clipboard.writeText(txt); toast('✅ הגיבוי הועתק'); }
    catch { const t = v.querySelector('#rsTxt'); t.style.display = 'block'; t.value = txt; t.select(); toast('סמן והעתק את הטקסט'); }
  };
  v.querySelector('#rs').onclick = async () => {
    const t = v.querySelector('#rsTxt');
    let txt = t.style.display === 'block' ? t.value.trim() : '';
    if (!txt) { try { txt = (await navigator.clipboard.readText()).trim(); } catch {} }
    if (!txt.startsWith('GP1:')) { t.style.display = 'block'; t.value = ''; t.focus(); return toast('הדבק את טקסט הגיבוי בתיבה ולחץ שוב על שחזר'); }
    try { const data = JSON.parse(decodeURIComponent(escape(atob(txt.slice(4))))); if (!confirm(`לשחזר? (${data.xp || 0} XP) – ההתקדמות הנוכחית תוחלף`)) return; localStorage.setItem('gp.v1', JSON.stringify(data)); location.reload(); } catch { toast('הטקסט לא תקין'); }
  };
  v.querySelector('#test').onclick = async () => {
    if (!(await ensureMicOnly())) return;
    const th = v.querySelector('#th'); th.textContent = 'פרוט אקורד כלשהו…';
    const unl = strumWatcher((o) => {
      const { chroma, n } = avgChroma(engine.frames, o.t + 0.06, o.t + 0.32, S().gate);
      if (n < 2) return;
      const m = matchChord(chroma, 'Em');
      th.textContent = `שמעתי פריטה · הכי דומה ל-${m.ranked[0][0]} (${Math.round(m.ranked[0][1] * 100)}%), אחריו ${m.ranked[1][0]}`;
    });
    const iv = setInterval(() => { const m = v.querySelector('#tm'); if (!m || tab !== 'settings') { clearInterval(iv); unl(); return; } m.style.width = Math.min(100, engine.level * 2500) + '%'; const h = engine.health(); v.querySelector('#dgn').textContent = `${h.state} · ${h.sr}Hz · ${h.mode}${h.simple ? '/simple' : ''} · chunks ${h.chunks}${h.silent ? ' · SILENT' : ''}${h.stale ? ' · STALE' : ''} · lvl ${(h.level * 1000).toFixed(1)} · ${h.input || ''}${h.bt ? ' · BT!' : ''}`; }, 120);
    setTimeout(() => { clearInterval(iv); unl(); }, 30000);
  };
}

// ───────── פתיחה ─────────
function afterPlacement(known) {
  const fresh = sweepStations(); store.save(); setTab('path');
  const cur = currentStation('main');
  const node = el(`<div class="screen center"><div class="big-emo">🧭</div><h1>הוצבת!</h1>
    <p>${known.length ? `זיהיתי ${known.length} אקורדים שאתה כבר מכיר: <b>${known.map(displayName).join(', ')}</b>` : 'מתחילים מההתחלה – זה הכי טוב.'}</p>
    ${fresh.length ? `<p>דילגת ישר על <b>${fresh.length}</b> תחנות 🎉</p>` : ''}
    <p class="muted">התחנה שלך: <b>${cur ? cur.icon + ' ' + cur.title : '—'}</b></p>
    <button class="btn primary big" id="ok">למפה ▶</button></div>`);
  const close = openLayer(node);
  node.querySelector('#ok').onclick = close;
}

function onboarding() {
  const node = el(`<div class="screen center onb">
    <div class="big-emo">🎸</div><h1>גיטרה בדרך</h1>
    <p>36 תחנות ממתחיל ועד נגן מדורה – ואחר כך במה. אני מקשיב לך, מתקן, ובונה לך כל יום אימון לפי מה שחסר לך.</p>
    <ul class="onb-l"><li>🗺️ מפת תחנות – כל תחנה הישג מדיד</li><li>🎯 אימון יומי שמתאים את עצמו אליך</li><li>🎶 שירים עם ליווי, מילים ומצב שירה</li><li>📄 מדביקים שיר מטאב4יו ומנגנים אותו</li></ul>
    <button class="btn primary big" id="go">בוא נתחיל</button></div>`);
  const close = openLayer(node);
  node.querySelector('#go').onclick = async () => {
    store.setSetting('onboarded', true); close();
    if (!(await ensureMic())) return;
    const q = el(`<div class="screen center"><div class="big-emo">🧭</div><h2>מבחן מיקום קצר</h2><p>3–4 דקות: תנגן את האקורדים שאתה מכיר, ונבדוק מעברים וקצב. ככה תתחיל בדיוק במקום הנכון.</p><button class="btn primary big" id="p">יאללה</button><button class="btn ghost" id="s">אני מתחיל מאפס</button></div>`);
    const c2 = openLayer(q);
    q.querySelector('#p').onclick = () => { c2(); placementTest(afterPlacement); };
    q.querySelector('#s').onclick = () => { c2(); store.setSetting('placed', true); render(); };
  };
}

window.__gp = { playSong, actById, store, ensureMic };
render();
if (!S().onboarded) onboarding();
else if (!S().placed) setTimeout(() => toast('🧭 אפשר לעשות מבחן מיקום בהגדרות כדי לדלג על מה שאתה כבר יודע', 4500), 800);
