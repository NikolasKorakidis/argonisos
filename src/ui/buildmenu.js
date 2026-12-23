// The hammer's build menu (RMB with the hammer out): category tabs along the top (Q / E to step through them), a grid
// of the pieces you know, and a box describing the one under the cursor with its cost. Clicking a piece closes the
// menu and you're placing it straight away. RMB again puts the whole thing by, the piece in your hands with it (the user,
// 23 Dec: "then we should press again right click to not crafting"), and so do Tab, C and Esc, and putting the hammer away.
import { icon } from './icons.js';
import { ITEMS } from '../game/items.js';
import { BENCH_R } from '../build/pieces.js';
import { thumbOf, ask, pump } from './thumbs.js';
import { input, lock, unlock, consume } from '../input.js';

// Crafting pieces first, then the structure (our own pieces and RPGPP's in the same tabs, its stone ones in Stone), then
// the rest; after them, with the dev tools' Free build on, the building packs' pieces on trial (build/pieces.js packDef),
// a tab for each pack and kind ("Vikings · Walls"), shown only then
const CATS = ['Crafting', 'Walls', 'Stone', 'Floors', 'Roofs', 'Gables', 'Beams', 'Fences', 'Decor', 'Furniture', 'Tools'];
// (each tab's picture)
const CAT_ICON = { Crafting: 'anvil', Walls: 'wall', Stone: 'stone', Floors: 'floor', Roofs: 'roof', Gables: 'roofEnd', Beams: 'beam', Fences: 'fence', Decor: 'door', Furniture: 'chest', Tools: 'hammer' };

export class BuildMenu {
  constructor(g) {
    this.g = g; this.open = false; this.cat = 'Crafting'; this.hover = null;
    const el = document.createElement('div'); el.id = 'buildMenu'; el.className = 'hidden';
    el.innerHTML = `<div class="pnl"><div class="bmtabs"><span class="kbd">Q</span><nav></nav><span class="kbd">E</span></div><div class="bmgrid"></div></div>
      <div class="pnl bminfo"></div>
      <div class="bmkeys"><span><span class="kbd">LMB</span> Place</span><span><span class="kbd">MMB</span> / <span class="kbd">X</span> Remove</span><span><span class="kbd">RMB</span> Open, and close</span><span><span class="kbd">R</span> / wheel Rotate</span><span><span class="kbd">Q</span> Free placement</span><span><span class="kbd">Tab</span> Stop building</span></div>`;
    document.body.appendChild(el); this.el = el;
    el.querySelector('nav').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && !b.disabled) { this.cat = b.dataset.c; this.draw(); } });
    const grid = el.querySelector('.bmgrid');
    grid.addEventListener('pointerover', (e) => { const t = e.target.closest('.bmtile'); if (t) { this.hover = t.dataset.id; this.drawInfo(); } });
    grid.addEventListener('focusin', (e) => { const t = e.target.closest('.bmtile'); if (t) { this.hover = t.dataset.id; this.drawInfo(); } });   // (by the keyboard: ui/menu.js)
    grid.addEventListener('click', (e) => { const t = e.target.closest('.bmtile'); if (t) this.pick(t.dataset.id); });
    el.addEventListener('contextmenu', (e) => e.preventDefault());   // (only that: Windows sends it as the button is let go, so closing on it shut the menu the same click had opened, unless RMB was held; the tester, 22 Dec. RMB pressed again closes it, heard here: the menu lies over the canvas, which is all input.js listens to, so it never did, 23 Dec)
    el.addEventListener('mousedown', (e) => { if (e.button === 2) this.shut(); });
    // (each tile's picture asked for as it comes into view, or nearly: ui/thumbs.js draws a few a frame, update)
    this.io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) ask(this.g.build.piece(e.target.dataset.id)); }, { root: grid, rootMargin: '160px 0px' });
  }
  // a piece's picture: its own model drawn (thumbs.js), or its icon until then (and for good without the packs)
  pic(p) { const t = thumbOf(p); return t ? `<img class="ic pk th" src="${t}" alt="" draggable="false">` : icon(p.icon, '', 'p_' + p.id); }
  pieces() { const C = this.g.crafting; return this.g.build.pieces.filter((p) => C.isKnown('b:' + p.id)); }   // (all of them with Free build on)
  cats(known = this.pieces()) { return [...CATS, ...new Set(known.filter((p) => p.trial).map((p) => p.cat))]; }
  toggle(on = !this.open) {
    if (on !== this.open) this.g.sound?.('ui', { open: on, kind: 'build' }); this.open = on; this.el.classList.toggle('hidden', !on); input.uiOpen = on;
    if (on) { this.armed = this.g.build.hammer; unlock(); this.g.crafting.discover(true); const known = this.pieces(); if (!known.some((p) => (p.cat || 'Tools') === this.cat)) this.cat = this.cats(known).find((c) => known.some((p) => (p.cat || 'Tools') === c)) || 'Crafting'; this.hover = this.g.build.sel; this.draw(); }
    else lock();
  }
  // put by: the menu, and whatever piece was up
  shut() { if (this.open) { this.toggle(false); this.g.build.stop(); } }
  step(d) { const known = this.pieces(), cats = this.cats(known).filter((c) => known.some((p) => (p.cat || 'Tools') === c)); if (!cats.length) return; this.cat = cats[(cats.indexOf(this.cat) + d + cats.length) % cats.length]; this.draw(); }
  pick(id) { this.toggle(false); this.g.build.select(id); }
  missing(p) { return !this.g.S.freeBuild && !this.g.inv.has(p.mats); }
  // (no workbench in reach of where you stand, for a piece that needs one: build.js inReach, Valheim's "Requires: Workbench")
  noBench(p) { return !!p.needs && !this.g.build.inReach(p, this.g.player.pos); }
  draw() {
    const known = this.pieces();
    // (only the tabs with something in them: a copy of the game without the packs has no Stone, Gables or Decor)
    this.el.querySelector('nav').innerHTML = this.cats(known).map((c) => { const n = known.filter((p) => (p.cat || 'Tools') === c).length; return n ? `<button data-c="${c}" class="${c === this.cat ? 'on' : ''}${CATS.includes(c) ? '' : ' pk'}">${CAT_ICON[c] ? icon(CAT_ICON[c]) : ''}<span>${c}</span><b>${n}</b></button>` : ''; }).join('');
    const list = known.filter((p) => (p.cat || 'Tools') === this.cat), sel = this.g.build.sel;
    const cells = list.map((p) => `<button class="bmtile${p.id === sel ? ' on' : ''}${this.missing(p) || this.noBench(p) ? ' no' : ''}" data-id="${p.id}" title="${p.name}">${this.pic(p)}<i>${p.name.replace(/^Wooden /, '')}</i></button>`);
    while (cells.length < 18) cells.push('<div class="bmtile empty"></div>');
    const grid = this.el.querySelector('.bmgrid'); grid.innerHTML = cells.join(''); if (this.drawn !== this.cat) { grid.scrollTop = 0; this.drawn = this.cat; }   // (another tab starts at its top)
    this.io.disconnect(); for (const t of grid.querySelectorAll('.bmtile[data-id]')) if (!t.querySelector('img.th')) this.io.observe(t);
    if (!list.find((p) => p.id === this.hover)) this.hover = list[0]?.id || null;
    this.drawInfo();
  }
  drawInfo() {
    const box = this.el.querySelector('.bminfo'), p = this.g.build.piece(this.hover);
    if (!p) { box.innerHTML = '<p class="empty">Gather wood and stone to learn what you can build.</p>'; return; }
    const cost = Object.entries(p.mats).map(([m, n]) => { const have = this.g.inv.count(m); return `<div class="slot${have < n && !this.g.S.freeBuild ? ' no' : ''}" title="${ITEMS[m].name}">${icon(ITEMS[m].icon)}<em>${have}/${n}</em></div>`; }).join('');
    const need = [this.missing(p) && this.g.inv.need(p.mats), this.noBench(p) && `Needs a workbench within ${BENCH_R} m`].filter(Boolean).join(' · ');   // (what's short, by how much; its line is always there, or the whole menu moved as you went from piece to piece)
    box.innerHTML = `<div class="big">${this.pic(p)}</div><div class="txt"><h3>${p.name}</h3><p>${p.desc || (p.hp ? `${p.hp} hit points` : '')}</p><i class="need">${need}</i></div><div class="cost">${cost || '<span class="free">No cost</span>'}</div>`;
  }
  update() {
    if (!this.open) return;
    if (this.armed && !this.g.build.hammer) { this.shut(); return; }   // (the hammer put away, broken or dropped)
    for (const p of pump(this.g.build)) {   // (pictures drawn this frame, into their tiles)
      const t = this.el.querySelector(`.bmtile[data-id="${CSS.escape(p.id)}"]`); if (t?.firstElementChild) { t.firstElementChild.outerHTML = this.pic(p); this.io.unobserve(t); }
      if (p.id === this.hover) this.drawInfo();
    }
    if (input.pressed.has('KeyQ')) this.step(-1); if (input.pressed.has('KeyE')) this.step(1);
    if (['Escape', 'Tab', 'KeyC', 'KeyI'].some((k) => input.pressed.has(k))) { this.shut(); consume('Escape', 'Tab', 'KeyC', 'KeyI'); input.clicks.length = 0; }   // used up: it mustn't also pause or open the pack
  }
}
