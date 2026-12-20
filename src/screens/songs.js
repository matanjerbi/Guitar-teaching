// שירים: ספרייה, יחידת שיר של 4 שלבים, וייבוא דף אקורדים
import { el, openLayer, closeNode, toast, starsHtml, S, hooks } from '../ui/core.js';
import * as store from '../state.js';
import { SONGS, mySongs, setMySongs, compileSong, sectionsOf, PATTERNS, actById, METER } from '../data/songs.js';
import { nextStep, STEP_HE, songMinutes } from '../coach.js';
import { chordSVG } from '../ui/diagram.js';
import { displayName, CHORDS } from '../data/chords.js';
import { chordRaw } from '../skills.js';
import { parseSheet, buildSong } from '../sheet.js';
import { ensureMic } from './lessons.js';
import { playSong } from './play.js';

const EASY = { F: 'F(s)', Bm: 'Bm7', 'F/A': 'F(s)', Fmaj7: 'Fmaj7', Bb: 'A#', 'B7': 'B7' };
const ns = (id) => store.get().nodes[id] || {};
const chordsOf = (a) => [...new Set((a.bars || []).flatMap((b) => b.split(' ')))];
export const ytUrl = (a) => `https://www.youtube.com/results?search_query=${encodeURIComponent(a.yt || a.title)}`;

// שלב אחד ביחידת שיר → מפעיל את המסך המתאים
export async function runStep(a, step, { part = 0, speed, sing = false, wait = false, onDone } = {}) {
  if (step === 'listen') {
    return playSong(a, { listen: true, speed: 1, onListened: () => { const n = (store.get().nodes[a.id] ||= { stars: 0, best: 0, plays: 0 }); (n.steps ||= {}).listen = true; store.save(); hooks.render(); }, onDone });
  }
  if (!(await ensureMic())) return;
  if (step === 'rhythm') {
    const chs = chordsOf(a).slice(0, 2);
    const meter = METER[a.meter];
    const bars = Array.from({ length: 8 }, (_, i) => chs[Math.floor(i / 4) % chs.length]);
    return playSong({ id: a.id + '#rhythm', parentId: a.id, step: 'rhythm', kind: 'song', drill: true, title: `${a.title} · מקצב לבד`, meter: a.meter, bpm: a.bpm, strum: a.strum, pick: a.pick, bars, capo: a.capo }, { speed: speed ?? 0.7, backing: undefined, onDone, label: `מקצב לבד · ${chs.map(displayName).join(' ← ')}` });
  }
  if (step === 'parts') {
    const sec = sectionsOf(a)[part];
    const bars = a.bars.slice(sec.from, sec.to);
    const lines = a.lines?.filter((l) => l.from >= sec.from && l.to <= sec.to).map((l) => ({ ...l, from: l.from - sec.from, to: l.to - sec.from }));
    const twice = bars.length <= 8 ? [...bars, ...bars] : bars;
    const lines2 = lines && bars.length <= 8 ? [...lines, ...lines.map((l) => ({ ...l, from: l.from + bars.length, to: l.to + bars.length }))] : lines;
    return playSong({ id: `${a.id}#part${part}`, parentId: a.id, step: 'parts', part, kind: 'song', drill: true, title: `${a.title} · ${sec.name}`, meter: a.meter, bpm: a.bpm, strum: a.strum, pick: a.pick, bars: twice, lines: lines2, capo: a.capo }, { speed: speed ?? 0.85, sing, wait, onDone, label: `${a.title} · ${sec.name}` });
  }
  return playSong(a, { speed: speed ?? 1, sing, wait, onDone });
}

// יחידת שיר: 4 שלבים
export function songUnit(a, { onDone } = {}) {
  const n = ns(a.id), st = n.steps || {}, secs = sectionsOf(a), nx = nextStep(a);
  const chs = chordsOf(a);
  let speed = n.fullStars >= 1 ? 1 : n.bestSpeed ? Math.min(1, n.bestSpeed + 0.1) : 0.8;
  let sing = false, wait = false;
  const stepRow = (k, label, done, extra = '') => `<button class="step ${done ? 'done' : ''} ${nx.step === k ? 'next' : ''}" data-step="${k}"><span class="sn">${done ? '✓' : ['listen', 'rhythm', 'parts', 'perform'].indexOf(k) + 1}</span><span class="st-t"><b>${label}</b><small>${extra}</small></span><span class="go">▶</span></button>`;
  const node = el(`<div class="sheet song-unit"><div class="grab"></div>
    <h2>🎵 ${a.title}</h2><p class="sh-sub">${a.sub || ''}${a.capo ? ` · <b>קאפו ${a.capo}</b>` : ''}</p>
    <div class="sh-stars">${starsHtml(n.fullStars || 0)} <small class="muted">${n.best ? `שיא ${n.best.toLocaleString()}` : ''}</small></div>
    <div class="sh-chords small">${chs.slice(0, 8).map((c) => `<div class="mini ${chordRaw(c) < 50 ? 'new' : ''}">${chordSVG(c, { w: 64, lefty: S().lefty })}</div>`).join('')}</div>
    <div class="sh-meta"><span>♩ ${a.bpm}</span><span>${a.meter}</span><span>${PATTERNS[Object.keys(PATTERNS).find((k) => PATTERNS[k].strum === a.strum)]?.name || ''}</span><span>⏱ ${Math.round(songMinutes(a) * 60)} שנ׳</span></div>
    <a class="btn yt" href="${ytUrl(a)}" target="_blank" rel="noopener">▶️ שמע את השיר המקורי ביוטיוב</a>
    <div class="steps">
      ${stepRow('listen', '1 · הכרות', st.listen, 'שומעים את השיר עם הליווי ורואים את המבנה')}
      ${stepRow('rhythm', '2 · מקצב לבד', st.rhythm >= 1, 'רק המקצב, על אקורד אחד-שניים, ב-70%')}
      ${secs.map((s, i) => stepRow('parts', `3 · ${s.name}`, st.parts?.[i] >= 1, 'לופ על החלק ב-85%').replace('data-step="parts"', `data-step="parts" data-part="${i}"`)).join('')}
      ${stepRow('perform', '4 · הופעה', n.fullStars >= 1, 'השיר המלא – הניקוד הראשי: זרימה')}
    </div>
    <div class="sh-lbl">מהירות להופעה</div><div class="speeds">${[0.6, 0.7, 0.8, 0.9, 1].map((s) => `<button data-s="${s}" class="${Math.abs(s - speed) < 0.01 ? 'on' : ''}">${Math.round(s * 100)}%</button>`).join('')}</div>
    <label class="tgl"><input type="checkbox" id="sing"><span></span> 🎙️ מצב שירה – שר תוך כדי, נבדק רק הקצב</label>
    <label class="tgl"><input type="checkbox" id="wait"><span></span> ⏸️ מצב המתנה – עוצר עד שתנגן נכון</label>
    ${!S().headphones ? '<p class="muted">🎧 הליווי המוזיקלי פועל עם אוזניות (מפעילים בהגדרות). בלי אוזניות – מטרונום.</p>' : ''}
    ${a.mine ? '<div class="row"><button class="btn ghost" id="edit">✏️ ערוך</button><button class="btn ghost" id="del">🗑️ מחק</button></div>' : ''}
  </div>`);
  const close = openLayer(node, { sheet: true });
  node.querySelectorAll('[data-s]').forEach((b) => (b.onclick = () => { speed = +b.dataset.s; node.querySelectorAll('[data-s]').forEach((x) => x.classList.toggle('on', x === b)); }));
  node.querySelector('#sing').onchange = (e) => (sing = e.target.checked);
  node.querySelector('#wait').onchange = (e) => (wait = e.target.checked);
  node.querySelectorAll('[data-step]').forEach((b) => (b.onclick = () => { close(); runStep(a, b.dataset.step, { part: +(b.dataset.part || 0), speed: b.dataset.step === 'perform' ? speed : undefined, sing, wait, onDone }); }));
  node.querySelector('#del')?.addEventListener('click', () => { if (!confirm('למחוק את השיר?')) return; store.get().mySongs = store.get().mySongs.filter((x) => x.id !== a.id); setMySongs(store.get().mySongs); store.save(); close(); hooks.render(); });
  node.querySelector('#edit')?.addEventListener('click', () => { close(); importScreen(a); });
}

// לשונית שירים
export function renderSongs(v) {
  const all = SONGS(), mine = mySongs();
  const row = (a) => { const n = ns(a.id); const nx = nextStep(a); const missing = chordsOf(a).filter((c) => chordRaw(c) < 50); return `<button class="song-row" data-id="${a.id}"><div class="sr-l"><b>${a.title}</b><small>${a.sub || ''}</small><small class="sr-ch">${chordsOf(a).slice(0, 6).map((c) => `<i class="${chordRaw(c) < 50 ? 'new' : ''}">${displayName(c)}</i>`).join('')}</small></div><div class="sr-r">${n.fullStars ? starsHtml(n.fullStars) : `<span class="sr-step">${STEP_HE[nx.step]}</span>`}${missing.length && !n.fullStars ? `<small class="muted">${missing.length} אקורדים חדשים</small>` : ''}</div></button>`; };
  v.innerHTML = `<h1>🎵 שירים</h1>
    <button class="btn primary big imp" id="imp">➕ הדבק שיר מטאב4יו</button>
    <p class="muted">מעתיקים את דף האקורדים מטאב4יו (או כל אתר אחר) ומדביקים – האפליקציה הופכת אותו לשיר עם ליווי, מרוץ ומילים. המילים נשמרות רק אצלך בטלפון.</p>
    ${mine.length ? `<h2>השירים שלי</h2><div class="songs">${mine.map(row).join('')}</div>` : ''}
    <h2>שירי עם ותרגילים</h2><div class="songs">${all.sort((a, b) => (a.level || 3) - (b.level || 3)).map(row).join('')}</div>`;
  v.querySelector('#imp').onclick = () => importScreen();
  v.querySelectorAll('.song-row').forEach((b) => (b.onclick = () => songUnit(actById(b.dataset.id))));
}

// ייבוא דף אקורדים
export function importScreen(existing = null) {
  const node = el(`<div class="screen import">
    <div class="top"><button class="x-btn" id="x">✕</button><h3>${existing ? 'עריכת שיר' : 'הדבקת שיר'}</h3></div>
    <div class="imp-f"><input id="t" placeholder="שם השיר" value="${existing?.title || ''}"><input id="ar" placeholder="זמר / להקה" value="${existing?.artist || ''}"></div>
    <textarea id="txt" placeholder="הדבק כאן את דף האקורדים – שורות אקורדים מעל שורות מילים, כמו בטאב4יו">${existing?.raw || ''}</textarea>
    <div class="imp-opts">
      <label>מקצב<select id="pat">${Object.entries(PATTERNS).filter(([, p]) => p.strum || p.pick).map(([k, p]) => `<option value="${k}" ${(existing ? existing.strum === p.strum && existing.pick === p.pick : k === 'camp') ? 'selected' : ''}>${p.name}</option>`).join('')}</select></label>
      <label>קצב (BPM)<input id="bpm" type="number" min="40" max="180" value="${existing?.bpm || 80}"></label>
      <label>אקורדים לתיבה<select id="cpb"><option value="0.5">אקורד = 2 תיבות (שיר איטי)</option><option value="1" selected>אקורד = תיבה</option><option value="2">2 אקורדים בתיבה (מהיר)</option></select></label>
      <label>קאפו<input id="capo" type="number" min="0" max="11" value="${existing?.capo ?? ''}" placeholder="אוטומטי"></label>
    </div>
    <label class="tgl"><input type="checkbox" id="easy" ${existing?.easy === false ? '' : 'checked'}><span></span> החלף אקורדי בארה בגרסה קלה (F → F קטן, Bm → Bm7)</label>
    <div class="imp-prev" id="prev"><p class="muted">התצוגה המקדימה תופיע כאן</p></div>
    <p class="muted">💡 קצב: אם לא בטוח – שמע את השיר ביוטיוב וספור. רוב שירי המדורה 70–100. אפשר לשנות אחר כך.</p>
    <button class="btn primary big" id="save" disabled>שמור שיר ▶</button></div>`);
  const close = openLayer(node);
  node.querySelector('#x').onclick = close;
  if (existing) node.querySelector('#cpb').value = String(existing.chordsPerBar || 1);
  let built = null;
  const update = () => {
    const txt = node.querySelector('#txt').value;
    const p = parseSheet(txt, { title: node.querySelector('#t').value.trim(), artist: node.querySelector('#ar').value.trim() });
    const capoIn = node.querySelector('#capo').value; if (capoIn !== '') p.capo = +capoIn;
    if (!node.querySelector('#t').value.trim() && p.title) node.querySelector('#t').placeholder = p.title;
    const prev = node.querySelector('#prev');
    if (!p.lines.length) { prev.innerHTML = '<p class="muted">לא מצאתי שורות אקורדים עדיין</p>'; node.querySelector('#save').disabled = true; built = null; return; }
    const easy = node.querySelector('#easy').checked;
    if (easy) for (const ln of p.lines) ln.chords = ln.chords.map((c) => EASY[c] || c);
    built = buildSong(p, { bpm: +node.querySelector('#bpm').value || 80, pattern: PATTERNS[node.querySelector('#pat').value], chordsPerBar: +node.querySelector('#cpb').value, id: existing?.id });
    built.raw = txt; built.easy = easy;
    const chs = [...new Set(built.bars.flatMap((b) => b.split(' ')))];
    const hard = chs.filter((c) => CHORDS[c]?.generated || CHORDS[c]?.barre);
    const secs = built.sections.map((s) => `<span>${s.name} · ${s.to - s.from} תיבות</span>`).join('');
    prev.innerHTML = `<div class="sh-meta">${secs}</div>
      <p><b>${chs.length}</b> אקורדים · <b>${built.bars.length}</b> תיבות · ${Math.round(songMinutes(built) * 60)} שניות${built.capo ? ` · <b>קאפו ${built.capo}</b>` : ''}</p>
      <div class="sh-chords small">${chs.slice(0, 12).map((c) => `<div class="mini ${chordRaw(c) < 50 ? 'new' : ''}">${chordSVG(c, { w: 58, lefty: S().lefty })}</div>`).join('')}</div>
      ${hard.length ? `<p class="warn">⚠️ אקורדי בארה: ${hard.map(displayName).join(', ')} – אפשר לתרגל אותם, או לבחור גרסה עם קאפו בטאב4יו.</p>` : ''}
      <div class="lyr-prev">${built.lines.slice(0, 4).map((l) => `<div><i>${l.chords}</i><span>${l.lyric || ''}</span></div>`).join('')}</div>`;
    node.querySelector('#save').disabled = false;
  };
  ['#txt', '#t', '#ar', '#bpm', '#pat', '#cpb', '#capo', '#easy'].forEach((s) => node.querySelector(s).addEventListener('input', update));
  update();
  node.querySelector('#save').onclick = () => {
    if (!built) return;
    built.title = node.querySelector('#t').value.trim() || built.title;
    built.artist = node.querySelector('#ar').value.trim();
    built.sub = built.artist || 'השיר שלי';
    built.yt = `${built.title} ${built.artist}`.trim();
    const list = store.get().mySongs || [];
    const i = list.findIndex((x) => x.id === built.id);
    if (i >= 0) list[i] = built; else list.unshift(built);
    store.get().mySongs = list; setMySongs(list); store.save();
    close(); hooks.render(); toast(`✅ "${built.title}" נשמר`);
    songUnit(built);
  };
}
