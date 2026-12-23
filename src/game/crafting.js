// Crafting. A recipe shows up in the menu (C) once you have held every one of its materials (and, for a workbench's, have
// stood by one; for a tier's, hold its boss's head); it can be made when you carry everything and stand at the right
// station. Workbench recipes need a workbench close by, and (except rope) a roof over it. Some need a tier that a boss's
// head unlocks. The Build tab lists structures for the hammer (build/pieces.js): as in Valheim, a piece that needs a
// workbench (every building piece) is learned only once you've built one or stood by one, and is built within its reach.
import { ITEMS, RECIPES, SOURCES, heldSpeed, isHeld } from './items.js';
import { PIECES, BENCH_R } from '../build/pieces.js';
import { icon } from '../ui/icons.js';

const $ = (id) => document.getElementById(id);
const TIER_HINT = ['', 'Offer the Minotaur\'s head to learn this', 'Offer the Chimera\'s head to learn this'];
const TIER_KEY = ['', 'minotaurHead', 'chimeraHead'];   // (holding the head shows what offering it will teach)
const BATCH = 5;
// the hammer's tabs as a line says them (announce)
const KIND_WORD = { Crafting: 'crafting stations', Walls: 'walls', Stone: 'stone', Floors: 'floors', Roofs: 'roofs', Gables: 'gables', Beams: 'beams', Fences: 'fences', Decor: 'windows and trims', Furniture: 'furniture', Tools: 'tools' };   // (Shift-click, or the ×5 button: that many at once, or as many as you can)
// what each thing is used in (recipes and pieces), for the pack's info and the crafting panel (our own pieces: the packs'
// hundreds are of wood, rope and stone, which our own already name)
const USED = {}; for (const r of [...RECIPES, ...PIECES.filter((q) => !q.pack)]) for (const m of Object.keys(r.mats)) (USED[m] ||= new Set()).add(ITEMS[r.id]?.name ?? r.name);
export const usedIn = (id) => [...(USED[id] || [])];
// What a crafted thing breaks down into (Shift + right-click in the pack, crafting's undoing): its first recipe, made for gear only.
// Materials are left out, since several are made from each other (wood from a branch, rope from leather) and breaking
// them down would make something from nothing
const BREAKS = new Map(); for (const r of RECIPES) if (ITEMS[r.id].type !== 'material' && !BREAKS.has(r.id)) BREAKS.set(r.id, r);

export class Crafting {
  constructor(g) {
    this.g = g; this.tab = 'craft'; this.selBy = { craft: null, build: null }; this.scrollBy = { craft: 0, build: 0 }; this.known = new Set(); this.fresh = new Set();
    const p = document.createElement('div'); p.className = 'pnl'; p.id = 'craftPanel';
    p.innerHTML = `<h2>Craft</h2><div class="pbody"><div id="craftTabs"><button data-t="craft" class="on">${icon('anvil')} Craft</button><button data-t="build">${icon('hammer')} Build</button></div>
      <div id="craftList"></div><div id="craftDetail"></div></div>`;
    $('invPanel').prepend(p); this.panel = p;
    p.querySelectorAll('#craftTabs button').forEach((b) => (b.onclick = () => { this.tab = b.dataset.t; this.draw(); }));
    $('craftList').addEventListener('scroll', () => { this.scrollBy[this.tab] = $('craftList').scrollTop; });
    $('craftList').addEventListener('click', (e) => { const r = e.target.closest('.rrow'); if (!r) return; this.sel = r.dataset.id; this.fresh.delete(this.sel); this.draw(); });
    $('craftList').addEventListener('dblclick', (e) => { const r = e.target.closest('.rrow'); if (r) this.make(r.dataset.id); });
    $('craftDetail').addEventListener('click', (e) => { if (e.target.closest('#craftGo')) this.make(this.sel, e.shiftKey ? BATCH : 1); if (e.target.closest('#craftGo5')) this.make(this.sel, BATCH); if (e.target.closest('#repairAll')) { this.repairAll(); this.draw(); } const rb = e.target.closest('[data-repair]'); if (rb) { this.repair(+rb.dataset.repair); this.draw(); } });
    g.inv.onNew = (id) => { this.discover(); g.onFirstItem?.(id); };
    g.hud.salvage = (i) => this.salvage(i); g.hud.onBreak = (i) => this.breakDown(i); g.hud.breakable = (id) => BREAKS.has(id);   // (the pack's Shift + right-click: hud.js confirmBreak)
    this.discover(true);
  }
  // Known to you: learned, or anything at all while the dev tools' Free build is on (every piece and every recipe, boss
  // tiers too, free: the learned list itself is left alone, so turning it off hides again what you haven't learned)
  isKnown(key) { return !!this.g.S.freeBuild || this.known.has(key); }
  // Find recipes newly revealed by what you've held
  // each tab remembers what was selected and how far down the list you were, so the menu reopens where you left it
  get sel() { return this.selBy[this.tab]; }
  set sel(v) { this.selBy[this.tab] = v; }
  // Valheim's rule: a recipe once every one of its materials has been held (the first rope used to reveal 42 at once, gear
  // for bosses not yet met among them, a toast each), a workbench's once you've stood by one, and a boss tier's only once
  // its head is yours (held, or offered: it then shows what offering it will teach). What's new comes in one toast
  learnable(r, seen) {
    if (!Object.keys(r.mats).every((m) => seen.has(m))) return false;
    if (r.at && !seen.has('@' + r.at)) return false;
    return !r.tier || (this.g.S.tier || 0) >= r.tier || seen.has(TIER_KEY[r.tier]);
  }
  // (opened: the station just built, whose pieces are told of in a line of their own: announce)
  discover(silent, opened) {
    const seen = this.g.inv.seen, list = this.list(), B = this.g.build;
    if (!seen.has('@workbench') && (B?.nearStation?.('workbench', this.g.player.pos, 8) || B?.placed?.some((p) => p.def.station === 'workbench'))) { seen.add('@workbench'); opened = 'workbench'; }   // (a bench built, or stood by)
    const fresh = [];
    for (const r of list) if (!this.known.has(r.key) && this.learnable(r, seen)) { this.known.add(r.key); if (!silent) { this.fresh.add(r.key); fresh.push(r); } }
    if (fresh.length) this.announce(fresh, opened);
    if (this.g.hud.open) this.draw();
  }
  // (several found at once, or within a moment, as a pile of loot lands in the pack: one toast for them all)
  // Building pieces have a line of their own, by kind: the hundreds a workbench opens, or a few learned later ("New to
  // build: walls and floors"), never named one by one past three
  announce(list, opened) {
    (this.news ||= []).push(...list); if (opened) this.opened = opened; clearTimeout(this.newsT);
    this.newsT = setTimeout(() => {
      const items = this.news.filter((r) => r.kind !== 'piece'), pieces = this.news.filter((r) => r.kind === 'piece'), bench = this.opened; this.news = []; this.opened = null;
      if (items.length) { const names = items.slice(0, 3).map((r) => `<b>${r.name}</b>`).join(', '), more = items.length > 3 ? ` and ${items.length - 3} more` : ''; this.g.hud.toast(items.length === 1 ? `New recipe: ${names} <span class="kbd">C</span>` : `${items.length} new recipes: ${names}${more} <span class="kbd">C</span>`); }
      if (!pieces.length) return;
      const kinds = [...new Set(pieces.map((r) => KIND_WORD[r.cat]).filter(Boolean))], what = kinds.length > 3 ? `${kinds.slice(0, 3).join(', ')} and more` : kinds.length > 1 ? `${kinds.slice(0, -1).join(', ')} and ${kinds.at(-1)}` : kinds[0];
      this.g.hud.toast(bench ? `The workbench opens building: ${what} in the hammer's menu` : pieces.length <= 3 ? `New to build: ${pieces.map((r) => `<b>${r.name}</b>`).join(', ')}` : `New to build: ${what} in the hammer's menu`);
    }, 250);
  }
  list() {
    const out = RECIPES.map((r) => ({ key: r.id + (r.n ? 'x' + r.n : ''), id: r.id, name: ITEMS[r.id].name + (r.n > 1 ? ` ×${r.n}` : ''), icon: ITEMS[r.id].icon, mats: r.mats, at: r.at || null, tier: r.tier || 0, n: r.n || 1, kind: 'item' }));
    // (the packs' pieces on trial are the hammer menu's alone, with Free build on, and RPGPP's only where its models are:
    // pieces.js packDef, build.js packOn; a piece's station is what it's learned by, not where it's chosen: blocker)
    for (const p of this.g.build?.pieces || []) if (!p.trial && (!p.pack || this.g.build.packOn)) out.push({
      key: 'b:' + p.id, id: p.id, name: p.name, icon: p.icon, mats: p.mats, at: p.needs || null, tier: p.tier || 0, n: 1, kind: 'piece', cat: p.cat });
    return out;
  }
  // Why a recipe can't be made right now (null if it can)
  blocker(r) {
    const g = this.g;
    if (g.S.freeBuild) return r.kind === 'piece' && !g.equippedTool?.('build') ? 'Hold the hammer to build' : null;   // dev: everything is free
    if (r.tier > (g.S.tier || 0)) return TIER_HINT[r.tier];
    if (r.kind === 'piece') { if (!g.equippedTool?.('build')) return 'Hold the hammer to build'; }
    if (r.at === 'workbench' && r.kind === 'item') {
      const wb = g.build?.nearStation?.('workbench', g.player.pos, 6);
      if (!wb) return 'Needs a workbench nearby';
      if (r.id !== 'rope' && !g.build.sheltered(wb.pos, 1.2)) return 'The workbench needs a roof over it';
    }
    if (!g.inv.has(r.mats)) return g.inv.need(r.mats);   // ("Need 1 more wood, 2 more rope")
    if (r.kind === 'item' && g.inv.room(r.id) < r.n) return 'No room in your pack';
    return null;
  }
  make(key, times = 1) {
    const r = this.list().find((x) => x.key === key); if (!r) return;
    const why = this.blocker(r); if (why) { this.g.hud.toast(why); return; }
    if (r.kind === 'piece') { this.g.hud.toggle(false); this.g.build.select(r.id); return; }        // building: pick the piece, place it in the world
    let made = 0; while (made < times && (made === 0 || !this.blocker(r))) { if (!this.g.S.freeBuild) this.g.inv.takeMats(r.mats); this.g.inv.add(r.id, r.n); made++; }   // (×5: as many as you can, up to five)
    this.g.hud.pickup(r.id, r.n * made); this.g.sound?.('craft');
    this.g.player.stats.train('gathering', 0);
    this.draw();
  }
  open(tab) { if (tab) this.tab = tab; this.discover(true); this.draw(); }
  // ---- Breaking down: a crafted thing gives back half of each of its materials, rounded down but at least one of each, one
  // at a time (a batch for what is made several at once: ten arrows). What it gives, or why it can't be broken down
  salvage(i) {
    const s = this.g.inv.slots[i], r = s && BREAKS.get(s.id); if (!r) return 'Only crafted gear can be broken down';
    if (s.worn && s.worn !== 'ammo') return 'Take it off before you break it down';   // (the arrows chosen for the bow are only a pile)
    const n = r.n || 1; if (s.n < n) return `Needs ${n} to break down`;
    return { id: s.id, n, mats: Object.fromEntries(Object.entries(r.mats).map(([m, k]) => [m, Math.max(1, Math.floor(k / 2))])) };
  }
  breakDown(i) {
    const s = this.g.inv.slots[i], b = this.salvage(i); if (typeof b === 'string') { this.g.hud.toast(b); return false; }
    s.n -= b.n; if (s.n <= 0) this.g.inv.slots[i] = null;
    const P = this.g.player.pos;   // (what the pack can't hold falls at your feet, as a full pack's loot does)
    for (const [m, k] of Object.entries(b.mats)) { const left = this.g.inv.add(m, k); if (left) this.g.pickups?.drop(m, left, P.x, P.z, undefined, P.y); this.g.hud.pickup(m, k); }
    this.g.inv.onChange?.(); this.g.sound?.('craft'); this.draw(); return true;
  }
  // ---- Repair at the workbench: free (the bench is all it needs), one item at a time, made as good as new
  nearBench() { return this.g.build?.nearStation?.('workbench', this.g.player.pos, 6); }
  needsRepair(slot) { const def = ITEMS[slot?.id]; return !!def?.dur && slot.dur < def.dur; }
  damaged() { return this.g.inv.slots.map((s, i) => [s, i]).filter(([s]) => this.needsRepair(s)); }
  repair(i) {
    const s = this.g.inv.slots[i]; if (!this.needsRepair(s)) return;
    if (!this.nearBench()) { this.g.hud.toast('Repairs need a workbench nearby'); return; }
    s.dur = ITEMS[s.id].dur; this.g.inv.onChange?.(); this.g.sound?.('repair'); this.g.hud.toast(`${ITEMS[s.id].name} repaired`);
  }
  repairAll() {
    const list = this.damaged(); if (!list.length) return; if (!this.nearBench()) { this.g.hud.toast('Repairs need a workbench nearby'); return; }
    for (const [s] of list) s.dur = ITEMS[s.id].dur; this.g.inv.onChange?.(); this.g.sound?.('repair'); this.g.hud.toast(list.length > 1 ? `${list.length} things repaired` : `${ITEMS[list[0][0].id].name} repaired`);
  }
  drawRepair() {
    const list = this.damaged();
    $('craftDetail').innerHTML = `<div class="big">${icon('repair')}</div><h3>Repair Items</h3><p class="desc">Worn tools, weapons and armour are mended at the workbench, as good as new, broken ones too. It costs nothing.</p>${list.length > 1 ? '<button class="btn small" id="repairAll">Repair all</button>' : ''}
      <div class="repairList">${list.length ? list.map(([s, i]) => { const d = ITEMS[s.id];
        return `<div class="rp"><i>${icon(d.icon)}</i><span><b>${d.name}</b><u><s style="width:${(s.dur / d.dur) * 100}%"></s></u>${s.dur <= 0 ? ' <em>broken</em>' : ''}</span><button class="btn small" data-repair="${i}">Repair</button></div>`; }).join('') : '<p class="desc"><i>Nothing in your pack needs repairing.</i></p>'}</div>`;
  }
  draw() {
    if (!this.g.hud.open) return;
    this.panel.querySelectorAll('#craftTabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === this.tab));
    this.panel.querySelector('h2').textContent = this.tab === 'craft' ? 'Craft' : 'Build';
    const list = this.list().filter((r) => (this.tab === 'craft' ? r.kind === 'item' : r.kind === 'piece') && this.isKnown(r.key));
    if (this.tab === 'craft' && this.nearBench()) list.unshift({ key: 'repair', kind: 'repair', name: `Repair Items${this.damaged().length ? ` (${this.damaged().length})` : ''}`, icon: 'repair', mats: {}, tier: 0 });
    if (!list.length) { $('craftList').innerHTML = `<p class="empty">${this.tab === 'craft' ? 'Pick things up to learn what you can make from them.' : 'Gather wood to learn what you can build.'}</p>`; $('craftDetail').innerHTML = ''; return; }
    if (!this.sel || !list.find((r) => r.key === this.sel)) this.sel = list.find((r) => r.kind !== 'repair')?.key || list[0].key;
    if (this.tab === 'build') list.sort((a, b) => (a.cat === 'Crafting' ? 0 : 1) - (b.cat === 'Crafting' ? 0 : 1));   // crafting pieces first
    const groups = new Map(); for (const r of list) { const k = r.kind === 'piece' ? r.cat || 'Structures' : r.kind === 'repair' || r.at ? 'Workbench' : 'By hand'; (groups.get(k) || groups.set(k, []).get(k)).push(r); }
    const scroll = this.scrollBy[this.tab];
    $('craftList').innerHTML = [...groups].map(([k, rs]) => `<p class="psub">${k}</p>` + rs.map((r) => {
      const why = r.kind === 'repair' ? null : this.blocker(r); return `<button class="rrow${r.key === this.sel ? ' on' : ''}${why ? ' no' : ''}${r.tier > (this.g.S.tier || 0) ? ' locked' : ''}" data-id="${r.key}"><i>${icon(r.icon)}</i><span>${r.name}</span>${this.fresh.has(r.key) ? '<em>new</em>' : ''}</button>`;
    }).join('')).join('');
    $('craftList').scrollTop = scroll;
    if (this.sel === 'repair' && list.find((x) => x.key === 'repair')) { this.drawRepair(); return; }
    const r = list.find((x) => x.key === this.sel), why = this.blocker(r), d = r.kind === 'item' ? ITEMS[r.id] : this.g.build.piece(r.id);
    const short = Object.entries(r.mats).filter(([m, n]) => this.g.inv.count(m) < n && SOURCES[m]).map(([m]) => m);   // (where to find what's short)
    const stats = [];
    if (d.dmg) stats.push('Damage ' + d.dmg.map(([n, k]) => `${n} ${k}`).join(' + ')); if (d.block) stats.push(`Block ${d.block}`); if (d.armor) stats.push(`Armour ${d.armor}`);
    if (d.food) stats.push(`+${d.food.health} health · +${d.food.stamina} stamina`); if (d.hp) stats.push(`${d.hp} hit points`); const sp = Math.round((isHeld(d) ? heldSpeed(d) : d.speed || 0) * 100); if (sp) stats.push(`${sp > 0 ? '+' : ''}${sp}% speed${isHeld(d) ? ' in the hand' : ''}`); if (d.resist) stats.push(`Resists ${d.resist.join(', ')}`); if (d.regen) stats.push(`+${Math.round(d.regen * 100)}% health regeneration`);
    $('craftDetail').innerHTML = `<div class="big">${icon(r.icon)}</div><h3>${r.name}</h3><p class="desc">${d.desc || d.note || ''}${stats.length ? `<br>${stats.join(' · ')}` : ''}</p>
      <div class="cost">${Object.entries(r.mats).map(([m, n]) => { const have = this.g.inv.count(m); return `<div class="slot${have < n ? ' no' : ''}" title="${ITEMS[m].name}: ${n} needed, ${have} carried${SOURCES[m] ? ` · ${SOURCES[m]}` : ''}">${icon(ITEMS[m].icon)}<em>${have >= n ? n : `${have}/${n}`}</em></div>`; }).join('')}</div>
      ${short.length ? `<p class="srcs">${short.map((m) => `<b>${ITEMS[m].name}</b>: ${SOURCES[m]}`).join('<br>')}</p>` : ''}
      ${r.at ? `<p class="where">${icon('anvil')} ${r.kind === 'piece' ? `Within ${BENCH_R} m of a workbench` : 'At a workbench'}</p>` : ''}<button class="btn" id="craftGo" ${why ? 'disabled' : ''} title="${r.kind === 'item' ? `Shift-click: make ${BATCH}` : ''}">${why || (r.kind === 'piece' ? 'Build' : 'Craft')}</button>${!why && r.kind === 'item' && this.g.inv.has(Object.fromEntries(Object.entries(r.mats).map(([m, n]) => [m, n * 2]))) ? `<button class="btn small" id="craftGo5">Craft ×${BATCH}</button>` : ''}`;
  }
}
