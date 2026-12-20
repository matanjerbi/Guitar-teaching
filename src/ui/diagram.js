// דיאגרמת אקורד ב-SVG. מיתר 6 משמאל (כמו שמסתכלים על הגיטרה מקדימה).
import { CHORDS } from '../data/chords.js';

// status: מערך 6 – 'ok' | 'bad' | null לצביעת מיתרים לפי מה שנשמע
export function chordSVG(chord, { w = 120, status = null, name = true, lefty = false } = {}) {
  const c = CHORDS[chord]; if (!c) return '';
  const frets = lefty ? [...c.frets].reverse() : c.frets;
  const fingers = lefty ? [...c.fingers].reverse() : c.fingers;
  const st = status ? (lefty ? [...status].reverse() : status) : null;
  const pad = 16, top = name ? 40 : 22, gw = 100, gh = 108, nf = 4;
  const fretted = frets.filter((f) => f > 0);
  const base = fretted.length && Math.max(...fretted) > 4 ? Math.min(...fretted) : 1;
  const sx = (i) => pad + (i * gw) / 5, fy = (f) => top + (f * gh) / nf;
  const H = top + gh + 14, W = gw + pad * 2;
  let s = `<svg class="chord-svg" viewBox="0 0 ${W} ${H}" width="${w}" height="${(w * H) / W}">`;
  if (name) s += `<text x="${W / 2}" y="20" text-anchor="middle" class="cd-name">${c.display || chord}</text>`;
  if (base === 1) s += `<rect x="${pad - 1}" y="${top - 4}" width="${gw + 2}" height="5" rx="2" class="cd-nut"/>`;
  else s += `<text x="${pad - 4}" y="${top + 17}" text-anchor="end" class="cd-base">${base}</text><line x1="${pad}" x2="${pad + gw}" y1="${top}" y2="${top}" class="cd-fret"/>`;
  for (let f = 1; f <= nf; f++) s += `<line x1="${pad}" x2="${pad + gw}" y1="${fy(f)}" y2="${fy(f)}" class="cd-fret"/>`;
  for (let i = 0; i < 6; i++) {
    const cls = st && st[i] ? ` cd-${st[i]}` : '';
    s += `<line x1="${sx(i)}" x2="${sx(i)}" y1="${top}" y2="${top + gh}" class="cd-str${cls}" stroke-width="${1 + (lefty ? i : 5 - i) * 0.35}"/>`;
    const f = frets[i];
    if (f < 0) s += `<text x="${sx(i)}" y="${top - 9}" text-anchor="middle" class="cd-x${cls}">×</text>`;
    else if (f === 0) s += `<circle cx="${sx(i)}" cy="${top - 13}" r="5" class="cd-o${cls}"/>`;
    else {
      const y = (fy(f - base) + fy(f - base + 1)) / 2;
      s += `<circle cx="${sx(i)}" cy="${y}" r="9.5" class="cd-dot${cls}"/><text x="${sx(i)}" y="${y + 4.5}" text-anchor="middle" class="cd-fn">${fingers[i] || ''}</text>`;
    }
  }
  return s + '</svg>';
}

// טאב קטן לצליל בודד
export function noteBadge(stringIdx, fret) {
  return `<div class="note-badge"><span class="nb-s">מיתר ${6 - stringIdx}</span><span class="nb-f">${fret === 0 ? 'פתוח' : 'שריג ' + fret}</span></div>`;
}
