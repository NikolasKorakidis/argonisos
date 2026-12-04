// The player's pack: 10 × 4 slots, the top row doubling as the hotbar (keys 1-9 and 0), and a carry limit of 300.
// Over the limit you can still walk, but not run. Equipment (hands, armour) stays in its slot and is flagged as worn.
import { ITEMS } from './items.js';

// Worn, and so kept out of stacking, taking and merging: gear in a hand or on the body. The arrows chosen for the bow are
// marked worn too (worn: 'ammo', game.js) but stay an ordinary pile: new arrows join it, and the bow looses from it
const kept = (s) => !!s.worn && s.worn !== 'ammo';

export const COLS = 10, ROWS = 4, MAX_WEIGHT = 300;
// What a thing carries of its own as it leaves one place for another (the pack, the ground, a chest, a grave): its wear.
// A broken axe (dur 0) stays broken wherever it goes (review, Dec: dropped and picked up, or through a chest or the
// grave, it came back whole, a test of dur's truth rather than of its being there)
export const extraOf = (s) => (s && s.dur !== undefined ? { dur: s.dur } : undefined);
// The grave's side (save.js Graves): what you carried, each thing with the slot it was in and whether it was worn, and
// back into the pack from it, each into its old slot if that's free and worn again as it was (Valheim's way: gear you
// fell in is on you again when you take it back, if nothing else has taken its place and it isn't broken). Returns what
// didn't fit, for the ground
export const graveOf = (slots) => slots.map((s, at) => (s ? { ...s, at } : null)).filter(Boolean);
export function regain(inv, list) {
  const left = [], hands = inv.slots.some((o) => o?.worn === 'hand' || o?.worn === 'left');   // (something already taken up since: the grave's weapons go back in the pack unworn)
  for (const g of list) {
    const def = ITEMS[g.id]; if (!def) continue; const { at, worn, ...s } = g;
    // (its old slot, if free; a pile otherwise joins the pack's own piles, and gear goes to the first free slot, worn still)
    let i = Number.isInteger(at) && at >= 0 && at < inv.slots.length && !inv.slots[at] ? at : -1;
    if (i < 0 && def.stack > 1) { const n = inv.add(s.id, s.n, extraOf(s)); if (n) left.push({ ...s, n }); continue; }
    if (i < 0) i = inv.slots.indexOf(null); if (i < 0) { left.push(s); continue; }
    inv.slots[i] = s; inv.seen.add(s.id);
    if (worn && !(def.dur && s.dur <= 0) && !(hands && (worn === 'hand' || worn === 'left')) && !inv.slots.some((o) => o && o !== s && o.worn === worn)) s.worn = worn;
  }
  inv.onChange?.(); return left;
}
// The number key of each hotbar slot: 1 to 9, then 0 for the tenth, as on the keyboard's top row
export const hotKey = (i) => String((i + 1) % 10);
// A pack saved by a version with another width (8 until Patch 25) laid out on this one: each thing keeps its row and its
// place along it, so the hotbar stays as it was and the new slots at the end of each row come empty; anything a narrower
// layout can't hold where it was goes into the first free slot below the hotbar (none can be lost: the pack only grows)
export function regrid(slots, cols = COLS) {
  if (cols === COLS) return slots;
  const out = new Array(Math.max(COLS * ROWS, slots.length)).fill(null), rest = [];
  slots.forEach((s, i) => { if (!s) return; const r = Math.floor(i / cols), c = i % cols; if (c < COLS && r < ROWS && !out[r * COLS + c]) out[r * COLS + c] = s; else rest.push(s); });
  for (const s of rest) { let e = out.indexOf(null, COLS); if (e < 0) e = out.indexOf(null); if (e < 0) { e = out.length; out.push(null); } out[e] = s; }
  return out;
}

export class Inventory {
  constructor() {
    this.slots = new Array(COLS * ROWS).fill(null);    // { id, n, dur?, worn? }
    this.seen = new Set();                              // every item id ever held (recipes are discovered from these)
    this.onChange = null; this.onNew = null;
    this.bonus = 0;                                     // carried over MAX_WEIGHT for a while (Corpse Run: game.js)
  }
  get weight() { let w = 0; for (const s of this.slots) if (s) w += ITEMS[s.id].weight * s.n; return w; }
  get maxWeight() { return MAX_WEIGHT + this.bonus; }
  get overweight() { return this.weight > this.maxWeight; }
  count(id) { let n = 0; for (const s of this.slots) if (s?.id === id) n += s.n; return n; }
  has(mats) { return Object.entries(mats).every(([id, n]) => this.count(id) >= n); }
  // what's short of mats, said plainly: "Need 1 more wood, 2 more rope" (review: "Missing materials" never said what)
  need(mats) { const short = Object.entries(mats).map(([id, n]) => [id, n - this.count(id)]).filter(([, k]) => k > 0); return short.length ? 'Need ' + short.map(([id, k]) => `${k} more ${ITEMS[id].name.toLowerCase()}`).join(', ') : null; }
  // Room for n more of an item (stacking into existing piles first)
  room(id) { const st = ITEMS[id].stack; let r = 0; for (const s of this.slots) r += !s ? st : s.id === id && !kept(s) ? st - s.n : 0; return r; }
  // Add n of an item; returns how many didn't fit
  add(id, n = 1, extra = {}) {
    const def = ITEMS[id]; if (!def) { console.warn('unknown item', id); return n; }
    const first = !this.seen.has(id); this.seen.add(id);
    for (const s of this.slots) { if (n <= 0) break; if (s?.id === id && s.n < def.stack && !kept(s)) { const k = Math.min(n, def.stack - s.n); s.n += k; n -= k; } }
    // new piles: the hotbar row first for tools and weapons, the pack (rows 2-4) first for everything else
    const order = [...this.slots.keys()]; if (!['tool', 'weapon', 'shield', 'food'].includes(def.type)) order.push(...order.splice(0, COLS));
    for (const i of order) { if (n <= 0) break; if (!this.slots[i]) { const k = Math.min(n, def.stack); this.slots[i] = { id, n: k, ...(def.dur ? { dur: def.dur } : {}), ...extra }; n -= k; } }
    if (first) this.onNew?.(id);
    this.onChange?.(); return n;
  }
  // Take n of an item out (from the fullest piles last so stacks stay tidy); returns how many were taken
  take(id, n = 1) {
    let left = n;
    for (let i = this.slots.length - 1; i >= 0 && left > 0; i--) { const s = this.slots[i]; if (s?.id === id && !kept(s)) { const k = Math.min(left, s.n); s.n -= k; left -= k; if (s.n <= 0) this.slots[i] = null; } }
    if (left < n) this.onChange?.();
    return n - left;
  }
  takeMats(mats) { if (!this.has(mats)) return false; for (const [id, n] of Object.entries(mats)) this.take(id, n); return true; }
  // drag a → b: onto a pile of the same thing it tops that pile up; if nothing fits (a full pile, two axes) they swap
  move(a, b) {
    if (a === b) return; const A = this.slots[a], B = this.slots[b]; if (!A) return;
    const k = B && B.id === A.id && !kept(A) && !kept(B) ? Math.min(A.n, ITEMS[A.id].stack - B.n) : 0;
    if (k > 0) { B.n += k; A.n -= k; if (A.n <= 0) this.slots[a] = null; }
    else { this.slots[a] = B; this.slots[b] = A; }
    this.onChange?.();
  }
  // halve a pile into the first empty slot of the pack (below the hotbar: a split pile of stones has no place on the number keys),
  // the hotbar only when the pack is full
  split(a) {
    const A = this.slots[a]; if (!A || A.n < 2) return; let e = this.slots.indexOf(null, COLS); if (e < 0) e = this.slots.indexOf(null); if (e < 0) return;
    const k = Math.floor(A.n / 2); A.n -= k; this.slots[e] = { id: A.id, n: k }; this.onChange?.();
  }
  // Sort the slots from..to: identical plain piles merge (up to the stack size), then everything is ordered by name.
  // Worn items keep their slots; anything carrying data of its own (durability...) is moved but never merged.
  sort(from = 0, to = this.slots.length) {
    const idx = []; for (let i = from; i < to; i++) if (!this.slots[i]?.worn) idx.push(i);
    const items = idx.map((i) => this.slots[i]).filter(Boolean), out = [], piles = new Map();
    const plain = (it) => Object.keys(it).every((k) => k === 'id' || k === 'n');
    for (const it of items) {
      const st = ITEMS[it.id]?.stack ?? 1;
      if (st <= 1 || !plain(it)) { out.push(it); continue; }
      let n = it.n; const list = piles.get(it.id) || piles.set(it.id, []).get(it.id);
      for (const p of list) { const k = Math.min(n, st - p.n); p.n += k; n -= k; if (!n) break; }
      while (n > 0) { const k = Math.min(n, st), p = { id: it.id, n: k }; out.push(p); list.push(p); n -= k; }
    }
    out.sort((a, b) => (ITEMS[a.id]?.name ?? a.id).localeCompare(ITEMS[b.id]?.name ?? b.id) || b.n - a.n);
    idx.forEach((i, k) => (this.slots[i] = out[k] || null));
    this.onChange?.();
  }
  drop(i) { const s = this.slots[i]; this.slots[i] = null; this.onChange?.(); return s; }
  worn(slot) { return this.slots.find((s) => s?.worn === slot) || null; }
  toJSON() { return { slots: this.slots, cols: COLS, seen: [...this.seen] }; }   // (cols: how wide the pack was, for regrid)
  load(o) { this.slots = o.slots.map((s) => (s && ITEMS[s.id] ? s : null)); while (this.slots.length < COLS * ROWS) this.slots.push(null); this.seen = new Set(o.seen); this.onChange?.(); }
}
