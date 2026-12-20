// מסך הנגינה: המרוץ, ליווי, מילים, מצב שירה, מצב המתנה, הקשבה, וסטים.
import { Capacitor } from '@capacitor/core';
import { KeepAwake } from '@capacitor-community/keep-awake';
import { engine } from '../audio/engine.js';
import { scheduleBacking } from '../audio/backing.js';
import { CHORDS, NOTE_NAMES, pcOf, displayName } from '../data/chords.js';
import { compileSong } from '../data/songs.js';
import { Grader, teacherReport, starsFor, avgChroma, poolFor, JUDGE_HE } from '../grade.js';
import { midiFromHz } from '../audio/analysis.js';
import { chordSVG, noteBadge } from '../ui/diagram.js';
import { Highway, chordColor } from '../ui/highway.js';
import { el, openLayer, closeNode, sleep, vib, S, toast } from '../ui/core.js';
import * as store from '../state.js';
import { micGuard, hearChord } from './lessons.js';
import { showResults } from './results.js';

const native = Capacitor.isNativePlatform();
const tally = (judged) => judged.reduce((m, r) => ((m[r.timing] = (m[r.timing] || 0) + 1), m), {});

export async function playSong(act, opts = {}) {
  const { speed = 1, wait = false, sing = false, listen = false, range = null } = opts;
  const song = compileSong(act, range || {});
  const spb = 60 / song.bpm / speed;
  const lat = store.latency() ?? engine.defaultLatency();
  const outLat = S().headphones ? Math.max(engine.outLatency(), lat - 0.06) : engine.outLatency();
  const noteSong = song.events[0]?.type === 'note';
  const backingOn = listen || (opts.backing ?? (S().backing && S().headphones));
  const capo = song.capo;
  const node = el(`<div class="screen play">
    <div class="hud">
      <button class="x-btn" id="x">✕</button>
      <div class="hud-score"><b id="sc">${listen ? '🎧' : '0'}</b><small>${opts.label || act.title}${speed !== 1 ? ` · ${Math.round(speed * 100)}%` : ''}${wait ? ' · המתנה' : ''}${sing ? ' · 🎙️ שירה' : ''}${capo ? ` · קאפו ${capo}` : ''}</small></div>
      ${listen ? '' : '<div class="hud-combo"><b id="cb">0</b><small>רצף</small><i id="mu">×1</i></div>'}
    </div>
    <div class="prog"><i id="pg"></i></div>
    <div class="hw-wrap"><canvas id="hw"></canvas><div class="pop" id="pop"></div><div class="count" id="cnt"></div>${listen ? '<div class="listen-tag">🎧 הקשבה – רק תסתכל ותקשיב</div>' : ''}</div>
    ${act.lines ? '<div class="lyr" id="lyr"><div class="lyr-c" id="lc"></div><div class="lyr-l" id="ll"></div><div class="lyr-n" id="ln"></div></div>' : ''}
    <div class="now">
      <div class="now-cur" id="nc"></div>
      <div class="now-side"><div class="now-next" id="nn"></div>${listen ? '' : '<div class="hear"><span class="mic">🎤</span><i class="lvl"><b id="lv"></b></i><span id="hr">…</span></div>'}</div>
    </div></div>`);
  let alive = true, raf = 0, stopMetro = null, stopBack = null, unl = null;
  const t0wall = Date.now();
  if (!listen) micGuard(node);
  const close = openLayer(node, {
    onClose: () => {
      alive = false; cancelAnimationFrame(raf); stopMetro?.(); stopBack?.(); unl?.(); engine.stopRecording();
      if (native) KeepAwake.allowSleep().catch(() => {});
      store.addPractice((Date.now() - t0wall) / 1000);
      try { if (listen && !finished && vis() > total * 0.5) opts.onListened?.(); } catch {}
    },
  });
  let finished = false;
  node.querySelector('#x').onclick = close;
  if (native) KeepAwake.keepAwake().catch(() => {});
  if (listen) { try { await engine.start(); } catch {} } // הקשבה לא צריכה מיקרופון, אבל צריך את מנוע האודיו
  await sleep(320);
  const hw = new Highway(node.querySelector('#hw'), song, spb, { lefty: S().lefty });
  engine.resetAnalysis({ pitch: song.mono && !sing });

  const pop = (txt, cls) => { const p = node.querySelector('#pop'); p.className = 'pop show ' + cls; p.textContent = txt; clearTimeout(pop.h); pop.h = setTimeout(() => (p.className = 'pop'), 450); };
  let lastCur = null, lastLine = -1;
  const showNow = (e, next) => {
    const key = e ? (e.chord || '') + ':' + (e.type === 'note' ? e.string + '.' + e.fret : '') : '';
    if (key === lastCur) return; lastCur = key;
    const nc = node.querySelector('#nc'), nn = node.querySelector('#nn');
    if (!e) { nc.innerHTML = ''; nn.innerHTML = ''; return; }
    if (noteSong && e.mono) nc.innerHTML = `<div class="big-note">${NOTE_NAMES[pcOf(e.midi)]}</div>${noteBadge(e.string, e.bend ? e.fret - 2 : e.fret)}${e.bend ? '<div class="tech">בנד ⤴</div>' : e.legato ? '<div class="tech">בלי לפרוט ⌒</div>' : ''}`;
    else nc.innerHTML = chordSVG(e.chord, { w: 118, lefty: S().lefty }) + (e.type === 'note' ? noteBadge(e.string, e.fret) : '');
    nn.innerHTML = next ? `<small>הבא</small>${next.mono ? `<b>${NOTE_NAMES[pcOf(next.midi)]}</b><small>מיתר ${6 - next.string} · ${next.fret || 'פתוח'}</small>` : `<b style="color:${chordColor(next.chord)}">${displayName(next.chord)}</b>`}` : '';
  };
  const showLyrics = (t) => {
    if (!act.lines) return;
    const seg = song.segments.filter((s) => s.start * spb <= t + 0.1).pop();
    const bar = seg ? seg.bar : song.barOffset;
    const i = act.lines.findIndex((l) => bar >= l.from && bar < l.to);
    if (i === lastLine) return; lastLine = i;
    const L = act.lines[i], N = act.lines[i + 1];
    node.querySelector('#lc').textContent = L ? L.chords : '';
    node.querySelector('#ll').textContent = L ? L.lyric || '🎵' : '';
    node.querySelector('#ln').textContent = N ? N.lyric || N.chords : '';
  };

  const cntEl = node.querySelector('#cnt');
  const countIn = song.beats === 2 ? 4 : song.beats;
  const startCtx = engine.now() + 0.4 + countIn * spb;
  const vis = () => engine.now() - startCtx - outLat;
  const total = song.lengthBeats * spb;
  const curEvent = (t) => { let c = song.events[0]; for (const e of song.events) { if (e.tb * spb <= t + 0.12) c = e; else break; } return c; };
  const nextChange = (cur) => (cur ? song.events.find((e) => e.idx > cur.idx && (noteSong && cur.mono ? true : e.chord !== cur.chord)) || null : null);

  if (!wait) {
    const beatsTotal = Math.ceil(song.lengthBeats);
    const times = [], acc = [];
    for (let k = -countIn; k < (backingOn ? 0 : beatsTotal); k++) { times.push(startCtx + k * spb); acc.push(((k % song.beats) + song.beats) % song.beats === 0); }
    stopMetro = engine.metronome(times, acc, S().click);
    if (backingOn) stopBack = scheduleBacking(engine, song, startCtx, spb, { vol: S().backVol });
    let grader = null, recStart = null;
    if (!listen) {
      grader = new Grader(song.events.map((e) => ({ ...e, t: startCtx + e.tb * spb + lat, dur: e.durB * spb })), { gate: S().gate, pool: poolFor(song.chords), capo, chordCheck: !sing });
      unl = engine.listen({ frame: (f) => grader.addFrame(f), onset: (o) => grader.addOnset(o) });
      recStart = engine.startRecording();
    }
    const loop = () => {
      if (!alive) return;
      const t = vis();
      if (t < 0) { const b = Math.ceil(-t / spb); cntEl.textContent = b <= countIn ? b : ''; cntEl.classList.toggle('on', b <= countIn); } else cntEl.classList.remove('on');
      if (grader) for (const r of grader.update(engine.now())) {
        hw.setResult(r.ev.idx, r);
        pop(r.ok ? JUDGE_HE[r.timing] : r.timing === 'miss' ? 'פספוס' : r.ev.type === 'strum' ? `${displayName(r.heard) || '?'} ✗` : 'צליל שגוי', r.ok ? r.timing : 'bad');
        node.querySelector('#sc').textContent = grader.score.toLocaleString();
        node.querySelector('#cb').textContent = grader.combo;
        const mu = node.querySelector('#mu'); mu.textContent = '×' + grader.multiplier(); mu.className = 'm' + grader.multiplier();
        if (r.ok && grader.combo && grader.combo % 10 === 0) vib(25);
        node.querySelector('#hr').textContent = sing ? (r.timing !== 'miss' ? '✓' : '✗') : r.ev.type === 'strum' ? (r.heard ? displayName(r.heard) + (r.chordOk ? ' ✓' : '') : '…') : r.ok ? '✓' : '✗';
      }
      const cur = curEvent(Math.max(0, t)); showNow(cur, nextChange(cur)); showLyrics(Math.max(0, t));
      node.querySelector('#pg').style.width = Math.max(0, Math.min(100, (t / total) * 100)) + '%';
      const lv = node.querySelector('#lv'); if (lv) lv.style.width = Math.min(100, engine.level * 2500) + '%';
      hw.draw(t, listen ? 0 : engine.level);
      if (t > total + 0.6) return finishRun();
      raf = requestAnimationFrame(loop);
    };
    const finishRun = async () => {
      finished = true; alive = false; stopMetro?.(); stopBack?.(); unl?.();
      if (listen) { closeNode(node); opts.onListened?.(); toast('🎧 הכרת את השיר – עכשיו תורך'); opts.onDone?.({ listened: true }); return; }
      grader.finish();
      const recP = engine.stopRecording();
      const acc = sing ? grader.flow().flow : grader.accuracy();
      const cap = speed < 0.8 ? 1 : speed < 1 ? 2 : 3;
      const raw = starsFor(acc);
      const st = Math.min(cap, raw);
      const rep = teacherReport(grader.judged, { mono: song.mono });
      const fl = grader.flow();
      if (fl.stops > 0) rep.tips.unshift({ icon: '✋', title: `עצרת ${fl.stops} פעמים`, text: 'במדורה החוק הראשון: היד הימנית לא עוצרת. אם האקורד הבא לא מוכן – תמשיך לפרוט על מיתרים פתוחים ותיכנס לאקורד כשתצליח.' });
      const score = Math.round(grader.score * speed);
      closeNode(node);
      showResults(act, { stars: st, rawStars: raw, cap, score, acc, flow: fl, maxCombo: grader.maxCombo, speed, rep, grader, sing, recP, recStart, latency: lat, tally: tally(grader.judged), retry: (sp) => playSong(act, { ...opts, speed: sp ?? speed }) }, opts);
    };
    raf = requestAnimationFrame(loop);
    return;
  }

  // ── מצב המתנה ──
  const pool = poolFor(song.chords);
  const waitPts = song.events.filter((e) => e.type === 'note' || e.segStart || e.idx === 0);
  let wi = 0, vt = -1.2, last = performance.now(), held = false, holdStart = 0, score = 0, solved = 0, pendingCheck = null;
  const slow = {};
  unl = engine.listen({
    onset: (o) => {
      if (!held) return;
      clearTimeout(pendingCheck);
      pendingCheck = setTimeout(() => {
        const e = waitPts[wi]; if (!e || !held) return;
        let good = false, heard = '';
        if (e.type === 'strum') { const h = hearChord(o, e.chord, pool, capo); good = h?.ok; heard = h ? displayName(h.best) : ''; }
        else if (e.mono) {
          const ps = engine.frames.filter((f) => f.t > o.t + 0.03 && f.t < o.t + 0.22 && f.pitch > 0 && f.conf > 0.6).map((f) => Math.round(midiFromHz(f.pitch)));
          ps.sort((x, y) => x - y); const m = ps[ps.length >> 1];
          good = m != null && pcOf(m) === pcOf(e.midi + capo); heard = m != null ? NOTE_NAMES[pcOf(m)] : '';
        } else { const { chroma } = avgChroma(engine.frames, o.t + 0.03, o.t + 0.2, 0); const mx = Math.max(...chroma) || 1; good = chroma[pcOf(e.midi + capo)] / mx > 0.45; }
        node.querySelector('#hr').textContent = heard ? heard + (good ? ' ✓' : '') : good ? '✓' : '✗';
        if (good) {
          const took = (performance.now() - holdStart) / 1000;
          score += took < 1.5 ? 100 : took < 4 ? 60 : 30; solved++;
          const k = e.chord || NOTE_NAMES[pcOf(e.midi)];
          if (took > 3) slow[k] = Math.max(slow[k] || 0, took);
          hw.setResult(e.idx, { ok: true, timing: took < 1.5 ? 'perfect' : 'good', ev: e });
          pop(took < 1.5 ? 'מושלם!' : 'יפה', took < 1.5 ? 'perfect' : 'good'); vib(20);
          node.querySelector('#sc').textContent = score; node.querySelector('#cb').textContent = solved;
          held = false; wi++; last = performance.now();
        } else { pop('עוד לא', 'bad'); vib([10, 30, 10]); }
      }, 300);
    },
  });
  const loop = () => {
    if (!alive) return;
    const nowp = performance.now(), dt = (nowp - last) / 1000; last = nowp;
    const e = waitPts[wi];
    if (!held) { vt += dt; if (e && vt >= e.tb * spb) { vt = e.tb * spb; held = true; holdStart = nowp; } }
    for (const ev of song.events) if (ev.tb * spb < vt - 0.05 && !hw.results.has(ev.idx) && !waitPts.includes(ev)) hw.results.set(ev.idx, { ok: true, ev });
    const cur = held ? e : curEvent(Math.max(0, vt)); showNow(cur, nextChange(cur)); showLyrics(Math.max(0, vt));
    node.querySelector('#pg').style.width = Math.max(0, Math.min(100, (vt / total) * 100)) + '%';
    node.querySelector('#lv').style.width = Math.min(100, engine.level * 2500) + '%';
    hw.draw(vt, engine.level, held);
    if (!e && vt > total + 0.3) {
      alive = false; unl?.(); finished = true;
      closeNode(node);
      const tips = Object.entries(slow).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([c, t]) => ({ icon: '🐢', title: `לקח זמן להגיע ל-${displayName(c)}`, text: `עד ${t.toFixed(1)} שניות. ${CHORDS[c] ? 'תרגל את האקורד לבד ואז את המעבר אליו.' : ''}`, practice: CHORDS[c] ? { kind: 'chord', chord: c } : null }));
      if (!tips.length) tips.push({ icon: '🚀', title: 'הגעת לכל אקורד מהר', text: 'אתה מוכן לנסות בלי מצב המתנה, עם קצב.' });
      showResults(act, { stars: solved === waitPts.length ? 1 : 0, cap: 1, score, acc: 1, speed, rep: { tips, issues: [] }, simple: `${solved} נקודות בלי לחץ זמן`, retry: () => playSong(act, opts) }, opts);
      return;
    }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
}

// ───── סט: כמה שירים ברצף ─────
export function runSet(acts, opts = {}) {
  let i = 0, okAll = true; const results = [];
  const nextOne = () => {
    if (i >= acts.length) return finish();
    const a = acts[i];
    const node = el(`<div class="screen center"><div class="big-emo">🎼</div><h2>שיר ${i + 1} מתוך ${acts.length}</h2><h1>${a.title}</h1><p class="muted">מתחילים בעוד <b id="c">5</b>…</p><button class="btn ghost" id="x">עצור את הסט</button></div>`);
    const close = openLayer(node);
    let n = 5; const iv = setInterval(() => { n--; node.querySelector('#c').textContent = n; if (n <= 0) { clearInterval(iv); close(); playSong(a, { speed: 1, sing: opts.sing, inSet: true, onDone: (r) => { results.push(r); if (!(r?.stars >= 1)) okAll = false; i++; nextOne(); } }); } }, 1000);
    node.querySelector('#x').onclick = () => { clearInterval(iv); close(); opts.onDone?.({ stars: 0 }); };
  };
  const finish = async () => {
    const { onSet } = await import('../skills.js');
    if (okAll) onSet(acts.length);
    const node = el(`<div class="screen center"><div class="big-emo">${okAll ? '🎉' : '💪'}</div><h2>${okAll ? `סט של ${acts.length} שירים!` : 'הסט נגמר'}</h2><p>${okAll ? 'ניגנת את כולם ברצף. ככה נראית מדורה.' : 'חלק מהשירים עוד לא עברו – נסה שוב כשתרגיש מוכן.'}</p><button class="btn primary big" id="ok">סגור</button></div>`);
    const close = openLayer(node);
    node.querySelector('#ok').onclick = () => { close(); opts.onDone?.({ stars: okAll ? 1 : 0 }); };
  };
  nextOne();
}
