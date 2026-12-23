// What every menu shares: the keyboard's way through it, and its sliders.
// The arrows go from one thing to the nearest in that direction, whatever the panel (Tab too, forwards and back, where Tab
// isn't the key that shuts it), Enter or Space presses it; Escape closes each menu as it always did, in the menu's own code.
// The keys are taken here before the game hears them (input.js), so Enter on a button in the pack isn't Enter in the world.
import { input } from '../input.js';

// The menus, the uppermost first: only the first that is up has the keyboard. tab: whether Tab moves about in it (Tab shuts
// the pack, and does nothing in the build menu or the map, as in Valheim)
const LAYERS = [['#dropAsk', 1], ['#notes', 1], ['#party', 1], ['#intros', 1], ['#creator', 1], ['#owlTalk', 1], ['#owlCounsel', 1], ['#devPanel', 1], ['#pause', 1], ['#title', 1], ['#buildMenu', 0], ['#mapPanel', 0], ['#invPanel', 0]];
const CAN = 'button:not(:disabled), input:not(:disabled), select, .slot[data-i]';
const DIR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const seen = (e) => { const r = e.getClientRects(); return r.length > 0 && getComputedStyle(e).visibility !== 'hidden'; };
export function topMenu() { for (const [s, tab] of LAYERS) for (const e of document.querySelectorAll(s)) if (!e.classList.contains('hidden') && !e.classList.contains('out') && seen(e)) return { el: e, tab }; return null; }

let last = null;   // (where the keyboard last was, for when what it was on has been drawn anew)
const mid = (r) => [r.left + r.width / 2, r.top + r.height / 2];
const go = (e) => { if (!e) return; e.focus({ focusVisible: true }); last = e.getBoundingClientRect(); };
const list = (el) => [...el.querySelectorAll(CAN)].filter(seen);
const nearest = (all, r) => { const [x, y] = mid(r); let best = null, bd = Infinity; for (const e of all) { const [a, b] = mid(e.getBoundingClientRect()), d = Math.hypot(a - x, b - y); if (d < bd) { bd = d; best = e; } } return best; };
// the nearest thing on that side: near ahead counts for most, and one in line before one aslant
function beside(all, from, [dx, dy]) {
  const [x, y] = mid(from); let best = null, bd = Infinity;
  for (const e of all) {
    const r = e.getBoundingClientRect(), [a, b] = mid(r), ahead = (a - x) * dx + (b - y) * dy; if (ahead < 4) continue;
    const over = dx ? Math.min(from.bottom, r.bottom) - Math.max(from.top, r.top) : Math.min(from.right, r.right) - Math.max(from.left, r.left);   // (how much of their sides face each other)
    const gap = dx ? (dx > 0 ? r.left - from.right : from.left - r.right) : (dy > 0 ? r.top - from.bottom : from.top - r.bottom), side = Math.abs(dx ? b - y : a - x), d = Math.max(0, gap) + (over > 0 ? side * 0.15 : 200 + side * 2);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}
addEventListener('keydown', (e) => {
  const m = topMenu(); if (!m) return;
  const at = document.activeElement, inside = at !== document.body && m.el.contains(at), typing = inside && (at.matches('input:not([type=range]), textarea, select'));
  const move = DIR[e.code], tab = e.code === 'Tab' && m.tab;
  if (typing && !tab) return;
  if (tab || (move && !(inside && at.type === 'range' && move[0]))) {
    const all = list(m.el); if (!all.length) return; e.preventDefault(); e.stopPropagation();
    if (!inside) { go(last && m.el === last.of ? nearest(all, last) : all.find((q) => q.matches('[data-first]')) || all[0]); if (last) last.of = m.el; return; }
    const from = at.getBoundingClientRect(); go(tab ? all[(all.indexOf(at) + (e.shiftKey ? -1 : 1) + all.length) % all.length] : beside(all.filter((q) => q !== at), from, move)); if (last) last.of = m.el; return;
  }
  if ((e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') && inside && at.matches(':focus-visible')) {
    e.stopPropagation();
    if (at.matches('.slot')) { e.preventDefault(); if (at.closest('#invGrid')) at.dispatchEvent(new PointerEvent('pointerdown', { button: 2, bubbles: true })); else at.click(); }
    // (pressed, it may have been drawn anew: the keyboard goes back to where it was, if the same menu is still up)
    const r = at.getBoundingClientRect(); setTimeout(() => { const n = topMenu(); if (n?.el === m.el && !m.el.contains(document.activeElement)) { go(nearest(list(m.el), r)); if (last) last.of = m.el; } }, 60);
  }
}, true);
// (a menu shut leaves nothing of itself in hand, or the next Space in the world would press its button again)
addEventListener('keyup', () => { const at = document.activeElement; if (at && at !== document.body && !input.uiOpen && !topMenu()) at.blur(); });

// ---- sliders: how far each is along, for the clay that fills its channel (ui.css --v)
export function fill(r) { r.style.setProperty('--v', ((r.value - r.min) / (r.max - r.min || 1)) * 100 + '%'); }
export const fillAll = (el) => el.querySelectorAll('input[type=range]').forEach(fill);
addEventListener('input', (e) => { if (e.target.type === 'range') fill(e.target); });
