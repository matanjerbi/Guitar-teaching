// כלי UI משותפים: שכבות, טוסט, עזרים קטנים
import * as store from '../state.js';
export const $ = (s, r = document) => r.querySelector(s);
export const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const vib = (p) => { try { navigator.vibrate?.(p); } catch {} };
export const S = () => store.settings();
export const starsHtml = (n, max = 3) => Array.from({ length: max }, (_, i) => `<span class="st ${i < n ? 'on' : ''}">★</span>`).join('');

export const stack = [];
export function openLayer(node, { onClose, sheet = false } = {}) {
  const wrap = el(`<div class="overlay ${sheet ? 'sheet-wrap' : ''}"></div>`);
  wrap.appendChild(node);
  wrap.style.pointerEvents = 'none';
  setTimeout(() => (wrap.style.pointerEvents = ''), 350);
  if (sheet) wrap.addEventListener('click', (e) => { if (e.target === wrap) closeLayer(entry); });
  $('#layer').appendChild(wrap);
  requestAnimationFrame(() => wrap.classList.add('in'));
  const entry = { wrap, onClose, node };
  stack.push(entry);
  return () => closeLayer(entry);
}
export function closeLayer(entry = stack[stack.length - 1]) {
  if (!entry) return;
  const i = stack.indexOf(entry); if (i < 0) return;
  stack.splice(i, 1);
  entry.onClose?.();
  entry.wrap.classList.remove('in');
  setTimeout(() => entry.wrap.remove(), 250);
}
export const closeNode = (node) => closeLayer(stack.find((s) => s.wrap.contains(node)));
export function toast(msg, ms = 2400) {
  const t = $('#toast'); t.innerHTML = msg; t.classList.add('on');
  clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), ms);
}
// רענון המסך הראשי אחרי שינויים (נקבע ע"י main)
export const hooks = { render: () => {} };
