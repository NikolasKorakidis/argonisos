// Saving the world in the browser: the player, the pack, time and the trial's progress, everything built, every tree
// felled and stone taken, the explored map, graves. Saved every minute, when the page closes or is hidden, and at a
// death; only once the game has begun (game.js).
import * as THREE from 'three';
import { loadPack, bake } from '../assets.js';
import { ITEMS } from './items.js';
import { regrid, extraOf, graveOf, regain } from './inventory.js';
import { resettle } from './resettle.js';
import { SKILLS, BASE, CONDITIONS } from '../player/stats.js';
import { SITES } from '../world/sites.js';

// KEY the save; BAK a save that couldn't be read whole, kept; PREV the previous good save, a quarter of an hour or more
// older than the save (ROTATE), which the title screen offers to go back to (PREV_AT: when it was made, ms)
const KEY = 'argonisos.world.v1', BAK = KEY + '.bak', PREV = KEY + '.prev', PREV_AT = PREV + '.at', LOST = 'argonisos.saveLost';
const ROTATE = 15 * 60000;
// What the player is told when a save couldn't be read (the title screen and a toast): it is kept, not thrown away
export const SAVE_LOST = 'Your saved world could not be loaded (it is damaged, or from a version too different). A copy of it is kept in this browser, and a new trial begins.';
// ...and when only part of it couldn't (each part is read on its own: load), what's lost, the rest kept
export const savePart = (parts) => `Part of your saved world could not be read (${parts.join(', ')}). Everything else is as you left it, and a copy of the save is kept in this browser.`;
export const hasSave = () => { try { return !!localStorage.getItem(KEY); } catch { return false; } };
// (a new trial: the save and the one before it both go; a save kept as damaged stays, as it's the player's only copy)
export function clearSave() { try { localStorage.removeItem(KEY); localStorage.removeItem(PREV); localStorage.removeItem(PREV_AT); localStorage.removeItem(HERO); } catch { /* private mode */ } }
// The previous good save, if there is one: when it was made and its day (the title screen's Restore), or null
export function prevSave() { try { const raw = localStorage.getItem(PREV); if (!raw) return null; const d = JSON.parse(raw); return d?.v === 1 && d.player ? { at: d.at, day: d.S?.day } : null; } catch { return null; } }
// Go back to it: the save as it is now kept as BAK (going back can be undone by hand), the previous one put in its place.
// The page is reloaded after (ui/title.js)
export function restorePrev() {
  try { const p = localStorage.getItem(PREV); if (!p) return false; const cur = localStorage.getItem(KEY); try { if (cur) localStorage.setItem(BAK, cur); } catch { /* no room for it */ } localStorage.setItem(KEY, p); return true; } catch { return false; }
}
// The look the player made, read from the save and nothing changed (the fight arena wears it: src/dev/arena.js), or null
export function savedLook() { try { return JSON.parse(localStorage.getItem(KEY) || 'null')?.player?.look ?? null; } catch { return null; } }

// The explored map's fog (map.js, a 1024² canvas) as a PNG: encoding it took a frame's worth of time on every save.
// Kept here and made again only once it has changed (map.fogV, counted up by game.js as new ground is uncovered); the
// minute's save has it made off the main thread first (freshenFog: toBlob), and a save that can't wait (the page going,
// a death) makes it at once only if it's out of date
const FOG = { url: null, v: -1, busy: false };
const fogV = (g) => g.map.fogV || 0;
export function freshenFog(g) {
  if (FOG.v === fogV(g) || FOG.busy || !g.map.fog.toBlob) return Promise.resolve();
  FOG.busy = true; const v = fogV(g), done = (url) => { if (url) { FOG.url = url; FOG.v = v; } FOG.busy = false; };
  return new Promise((res) => g.map.fog.toBlob((b) => { if (!b) { done(); res(); return; } const r = new FileReader(); r.onload = () => { done(r.result); res(); }; r.onerror = () => { done(); res(); }; r.readAsDataURL(b); }, 'image/png'));
}
const fogData = (g, wait) => { if (FOG.url && (FOG.v === fogV(g) || !wait)) return FOG.url; FOG.url = g.map.fog.toDataURL('image/png'); FOG.v = fogV(g); return FOG.url; };

// The layout of the land (which trees and pickups stand where). Saves remember felled trees and gathered pickups by their
// place in that layout, so when it changes (2: the woods of Pedias and bare rock on steep ground, Patch 4; 3: woods over
// most of Pedias, Patch 5; 4: the abandoned town and the small scenes about the island, Patch 11; 5: the temple's hill,
// its marble precinct and the meadow cleared round it; 6: a fifth fewer trees in the meadows' woods, new trees in the
// hills, the mushrooms gone and tomato bushes in the meadows, Patch 20; 7: Olympos's cliff bands, its own trees, rocks
// and high ground, Patch 24; 8: the meadows' flowers, a third of them, in patches, which moves the places of everything
// laid out after them in a cell, the tomato bushes and the river's plane trees among them; 9: the Labyrinth's great maze
// on its broad flat ground, the meadow and its woods cleared round it; 10: the Labyrinth moved across the river, its old
// field meadow again, a scene by it moved; 11: the woods let up to the edge of its flat ground; 12: the
// Labyrinth moved to the Dead Lands in the far eastern hills, its old field meadow again: resettle.js; 13: the Chimera's shrine become a lair on the
// island's southern end, the southern Giants' cave in the far north, the old places of both forest again) an older save keeps
// everything else but lets the trees and pickups come back. 15: half as many fiber bushes again; 16: Olympos carved anew, all that
// grows and lies on it moved: resettle.js.
export const WORLD_LAYOUT = 16;
// ---- Playing together (src/net/): which parts of a save are the world's, held by the room and shared by all in it, and which
// the hero's own, who goes from world to world with them. Of the trial: SHARED_TRIAL the world's (lists of what was found, maps
// of what was done), OWN_TRIAL the hero's (the power in you, the day you last prayed, Olympos's sight)
export const SHARED_TRIAL = { lists: ['scraps', 'carvings', 'looted'], maps: ['revealed', 'down', 'offered', 'paid', 'broken', 'labDead', 'guards'] };
const OWN_TRIAL = ['power', 'powerCd', 'prayDay', 'olympos', 'shown'], pick = (o, keys) => Object.fromEntries(keys.filter((k) => o?.[k] !== undefined).map((k) => [k, o[k]]));
// HERO: a hero with no world of their own on this computer yet (who has only ever played in a friend's)
const HERO = 'argonisos.hero.v1', read = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
// the room the saved world is open in, if it is (second: a second window of this browser, whose hero isn't the save's: net/room.js)
export const savedRoom = (second) => (second ? null : read(KEY)?.room || null);
const heroOf = (d) => ({ S: { ...pick(d.S, ['map', 'owl', 'guide', 'quest', 'held']), trial: pick(d.S.trial, OWN_TRIAL) }, player: pick(d.player, ['stats', 'look']), inv: d.inv, fog: d.fog });
// A friend's save: their hero as they are now, put into the save of their own world, or by themselves with none
function saveHero(g, data) {
  if (g.net.second) return true; const h = heroOf(data), own = read(KEY);
  try {
    if (own?.v === 1 && own.S && own.player) { Object.assign(own.S, { ...h.S, trial: { ...own.S.trial, ...h.S.trial } }); Object.assign(own.player, h.player); own.inv = h.inv; own.fog = h.fog; own.at = Date.now(); localStorage.setItem(KEY, JSON.stringify(own)); }
    else localStorage.setItem(HERO, JSON.stringify({ v: 1, ...h })); return true;
  } catch (e) { console.warn('save failed', e); return false; }
}
// A room's world with your hero in it, in the shape of a save: the world from the room (net/island.js worldOf), the hero from
// the save here if there is one; where you stand, where you last stood in that world, or else beside whoever is host
function shared(g) {
  const w = g.net.world(), own = g.net.second ? null : read(KEY), h = own?.v === 1 && own.S && own.player ? heroOf(own) : g.net.second ? null : read(HERO), home = g.net.home(), by = home || g.net.host() || g.spawnAt, side = home ? 0 : 1.6;
  return { v: 1, world: WORLD_LAYOUT, hero: !!h?.inv, S: { ...h?.S, trial: { ...h?.S?.trial, ...w.trial }, time: w.time.time, day: w.time.day, tier: w.tier, bed: home?.bed || null }, player: { ...h?.player, x: by.x + side, z: by.z + side, y: side ? undefined : by.y, yaw: by.yaw, cam: by.yaw === undefined ? undefined : by.yaw + Math.PI },
    inv: h?.inv, build: w.build, harvest: w.harvest, pickups: w.pickups, graves: w.graves.map((q) => ({ ...q, theirs: q.pid !== g.net.pid })), fog: h?.fog };
}
// Save now. auto: the minute's save, which takes the map's fog as last made (freshenFog) rather than making it here
export function save(g, { auto = false } = {}) {
  const P = g.player, S = g.S;
  // (saved on the death screen: as you'll wake, beside your bed with the pack in the grave, Zeus's Favour and No Skill
  // Drain on you and no food; with the bed gone (taken down, burnt), where the trial began, the bed forgotten: main.js
  // respawn. Beside the bed the height is the bed's floor, so a bed upstairs or on boards doesn't load you under them)
  // (and in bed, beside it where he'll get up: game/acts.js restSpot)
  const dead = P.dead || P.stats.dead, rest = !dead && g.acts?.restSpot;
  const bed = dead && S.bed ? g.acts?.bedNear?.(S.bed) : null, spot = bed ? g.acts.wakeSpot(bed) : null;
  const wake = dead ? (spot ? { x: spot.x, z: spot.z, y: bed.pos.y } : g.spawnAt || null) : rest || null;
  const stats = P.stats.toJSON(); if (dead) Object.assign(stats, { health: BASE.health, stamina: BASE.stamina, food: [], cond: { zeusBuff: CONDITIONS.zeusBuff.time, noSkillDrain: CONDITIONS.noSkillDrain.time } });
  const data = {
    v: 1, world: WORLD_LAYOUT, at: Date.now(),
    S: { time: S.time, day: S.day, tier: S.tier || 0, bed: dead && S.bed && !bed ? null : S.bed, trial: S.trial, map: S.map, owl: S.owl, guide: S.guide, quest: S.quest, held: g.lastHeld || [] },
    player: { x: wake ? wake.x : P.pos.x, y: wake ? wake.y : P.pos.y, z: wake ? wake.z : P.pos.z, yaw: P.yaw, cam: P.camYaw, stats, look: P.hero.look },
    inv: g.inv.toJSON(), build: g.build.toJSON(), harvest: g.harvest.toJSON(), pickups: g.pickups.toJSON(),
    fog: fogData(g, !auto), graves: g.graves?.toJSON() || [], offered: g.trial.st.offered, ...(g.net?.code && g.net.mine ? { room: g.net.code } : {}),
  };
  if (g.net?.code && !g.net.mine) return saveHero(g, data);
  const raw = JSON.stringify(data);
  try {
    // the previous good save kept (PREV) once the save is a quarter of an hour on from it: only a save known good (it
    // loaded whole, or this page wrote it), and a new trial begun over an old world's backup leaves the backup be
    // until the new one has been loaded once (so a world lost and given up for a new one can still be gone back to)
    const prevAt = Number(localStorage.getItem(PREV_AT)) || 0, hasPrev = prevAt > 0 || !!localStorage.getItem(PREV);
    if (Date.now() - prevAt > ROTATE && (g.loadedWhole || g.wrote) && (g.loaded || !hasPrev)) {
      const cur = localStorage.getItem(KEY);
      if (cur) try { localStorage.setItem(PREV, cur); localStorage.setItem(PREV_AT, String(Date.now())); } catch { /* no room for two: the save itself matters more */ }
    }
  } catch { /* storage blocked: the save below says so */ }
  try { localStorage.setItem(KEY, raw); g.wrote = true; return true; }
  catch (e) {
    // (full: the backup goes to make room, a save of now being worth more than one from a while ago)
    try { if (localStorage.getItem(PREV)) { localStorage.removeItem(PREV); localStorage.removeItem(PREV_AT); localStorage.setItem(KEY, raw); g.wrote = true; return true; } } catch { /* still no room */ }
    console.warn('save failed', e); return false;
  }
}

// Load the save, if there is one. Returns true when it loaded, false when there was none; 'lost' when it couldn't be read
// at all (not JSON, or made by a version this one can't follow): it is moved aside to KEY.bak, kept, and the page is to
// start again on a new trial (game.js), told so then (g.saveLost: the title screen and a toast). Should moving it aside
// fail (storage blocked), it is left where it was and this page goes on without saving over it. Each part of a save that
// could be read is loaded on its own (loadSave), so one damaged part loses only itself: g.saveDamaged names them, and the
// save as it was is kept as KEY.bak too
export function load(g) {
  if (g.net?.store) { const d = shared(g), failed = loadSave(g, d); if (failed.length) g.saveDamaged = failed; return d.hero; }   // (into a room: false for one with no hero yet, who is made first, as at a new game)
  if (g.net?.second) return false;
  let raw; try { raw = localStorage.getItem(KEY); g.saveLost = !!sessionStorage.getItem(LOST); sessionStorage.removeItem(LOST); } catch { return false; }
  if (!raw) return false;
  let d;
  try { d = JSON.parse(raw); if (!d || d.v !== 1 || !d.player || !d.S || !d.inv) throw new Error('not a save this version knows'); }
  catch (e) {
    console.warn('the save could not be loaded; kept as', BAK, e);
    try { localStorage.removeItem(KEY); localStorage.setItem(BAK, raw); sessionStorage.setItem(LOST, '1'); return 'lost'; }
    catch { try { localStorage.setItem(KEY, raw); } catch { /* still there, or nowhere to put it */ } g.saveBlocked = g.saveLost = true; return false; }
  }
  const failed = loadSave(g, d);
  if (failed.length) { g.saveDamaged = failed; try { localStorage.setItem(BAK, raw); } catch { /* no room: the save itself is still there until the next */ } }
  else g.loadedWhole = true;
  return true;
}
// What an older save holds that this version no longer knows is left out: items (in the pack, worn, in chests, dropped,
// in graves, eaten) whose ids are gone, and skills are merged onto this version's, so one added since starts
// at level 1 rather than missing
const known = (s) => !!(s && ITEMS[s.id]);
const wearable = (s) => { const d = ITEMS[s.id]; if (d.type === 'ammo') return s.worn === 'ammo'; return d.type === 'armor' ? d.slot === s.worn : (d.type === 'shield' || d.bow ? 'left' : 'hand') === s.worn && ['tool', 'weapon', 'shield'].includes(d.type); };
// Each part of the save in turn, each on its own: one that throws is named (for the player, in plain words) and left as
// a new game would have it, the rest loaded. Returns the names of those that failed
function loadSave(g, d) {
  const P = g.player, S = g.S, failed = [];
  const part = (name, fn) => { try { fn(); } catch (e) { console.warn(`the save's ${name} could not be read`, e); failed.push(name); } };
  let came = null; if ((d.world || 1) < WORLD_LAYOUT) part('the places that moved', () => { came = resettle(d, (id) => g.build.piece(id)); });   // (before anything is loaded: what stood where the ground has changed)
  if (came) setTimeout(() => g.hud.toast('The ground has shifted under something you had built, and it is gone. All it was made of and held lies under a <b>stone with a light over it</b>'), 9000);
  part('the day and the hour', () => { Object.assign(S, { time: d.S.time, day: d.S.day, tier: d.S.tier, bed: d.S.bed }); });
  part('the trial', () => {
    if (d.S.trial) Object.assign(g.trial.st, d.S.trial);
    { const T = g.trial.st; if (!T.power && (T.down?.chimera || T.down?.minotaur)) T.power = T.down.chimera ? 'claw' : 'roar'; }   // (a save from when a boss's power came only with its head on the offering stand)
    if (S.trial?.fight) { (S.trial.paid ||= {})[S.trial.fight] = true; delete S.trial.fight; }   // (saved mid-fight: the beast is gone, its tribute still on the altar, trial.js)
  });
  part('the map', () => { if (d.S.map) Object.assign(g.map.st, d.S.map); });
  part('the Owl', () => { if (d.S.owl) Object.assign(g.owl.st, d.S.owl); if (d.S.guide) Object.assign(g.guide.st, d.S.guide); });
  part('the first steps', () => { if (d.S.quest) Object.assign(g.quest.st, d.S.quest); else if (d.hero !== false) g.quest?.finish(); });   // (a game from before there were any is well past them)
  // the pack and the hero
  if (d.hero !== false) part('your pack', () => {
    g.inv.load({ slots: regrid(d.inv.slots || [], d.inv.cols || 8), seen: d.inv.seen || [] });   // (seen keeps more than items: '@workbench'; inventory.js leaves out unknown slots; a save without cols is from the 8-wide pack, before Patch 25)
    for (const s of g.inv.slots) if (s?.worn && !wearable(s)) delete s.worn;
    g.lastHeld = (d.S.held || []).filter((id) => ITEMS[id]);   // (what R takes up again: game.js holster)
  });
  if (d.hero !== false) part('your health and skills', () => {
    const st = d.player.stats || {}; P.stats.health = st.health ?? BASE.health; P.stats.stamina = st.stamina ?? BASE.stamina; P.stats.cond = st.cond || {};
    for (const k of Object.keys(SKILLS)) Object.assign(P.stats.skills[k], st.skills?.[k]);
    P.stats.food = (st.food || []).filter((f) => ITEMS[f.id]?.food).map((f) => ({ id: f.id, t: f.t, def: ITEMS[f.id].food }));
  });
  part('where you stood', () => { P.spawn(d.player.x, d.player.z); if (Number.isFinite(d.player.y)) P.pos.y = d.player.y; P.yaw = d.player.yaw ?? P.yaw; P.camYaw = d.player.cam ?? P.camYaw; });
  part('your look', () => { if (d.player.look) P.hero.setLook(d.player.look); });   // (the look made in the creator; older saves keep the one last chosen here)
  // the world's changes
  if ((d.world || 1) === WORLD_LAYOUT) {
    part('the trees felled', () => {
      for (const id of d.harvest.removed || []) g.veg.removed.add(id);
      g.harvest.hp = new Map(d.harvest.hp || []); g.harvest.picked = new Map(d.harvest.picked || []); g.harvest.bare = new Map(d.harvest.bare || []);   // (bare: the tomato bushes picked, drawn so once loaded: harvest.js growBack)
      for (const s of d.harvest.stumps || []) g.harvest.addStump(s.x, s.y, s.z, s.r, s);
      g.harvest.loadLogs(d.harvest.logs || []);   // (the felled trees' logs, where they came to rest: harvest.js)
    });
    part('what lies on the ground', () => { g.pickups.load({ taken: d.pickups?.taken || [], drops: (d.pickups?.drops || []).filter((q) => ITEMS[q.item]) }); });
  } else part('what lies on the ground', () => { g.pickups.load({ taken: [], drops: (d.pickups?.drops || []).filter((q) => ITEMS[q.item]) }); setTimeout(() => g.hud.toast('The land has changed since you were last here: the trees and what lies on the ground have grown back'), 4000); });
  part('what you built', () => {
    for (const p of d.build || []) { if (p.state?.slots) p.state.slots = p.state.slots.map((s) => (known(s) ? s : null)); }
    g.build.load(d.build || []);
  });
  part('the places you searched', () => {
    for (const u of g.structures.uses) { if (u.kind === 'scrap' && g.trial.st.scraps.includes(u.id)) u.taken = true; if (u.kind === 'carving' && g.trial.st.carvings.includes(u.id)) u.taken = true; if (u.kind === 'offering' && g.trial.st.offered[u.boss]) g.trial.mountHead(u); if (u.kind === 'loot' && g.trial.st.looted.includes(u.id) && u.lid) u.lid.rotation.x = -1.2; }
    for (const k of Object.keys(g.trial.st.broken || {})) g.structures.ruin(k, { live: false });   // (a site a boss broke stays in ruins: trial.js stage)
    g.trial.drawPower();
  });
  part('the map you explored', () => {
    if (!d.fog) return; FOG.url = d.fog; FOG.v = fogV(g);   // (the fog as saved is the fog until more is uncovered)
    const im = new Image(); im.onload = () => { const c = g.map.fctx, W = g.map.fog.width, H = g.map.fog.height; c.clearRect(0, 0, W, H); c.drawImage(im, 0, 0, W, H); for (const s of [SITES.labyrinth, SITES.chimera, SITES.caves[1]]) if (g.map.isKnown(s)) g.map.reveal(s); }; im.src = d.fog;   // (the places that have moved, if they're known, uncovered where they stand: the marks may be from before) (stretched to the mask's size: older saves kept a smaller one)
  });
  part('your grave', () => { g.graves?.load((d.graves || []).map((gr) => ({ ...gr, slots: (gr.slots || []).filter(known) })).filter((gr) => gr.slots.length)); });
  part('the recipes you know', () => { g.crafting.discover(true); });
  return failed;
}

// ---- graves: when you fall, everything you carried stays where you fell, under a little marble stele with a light (the
// Ancient Empire pack's marble finial on its plinth, tools/assets sStele, once it's loaded; a carved slab without the pack)
const STELE_H = 1.1, steleMat = new THREE.MeshStandardMaterial({ color: 0xe0d8c8, roughness: 0.6 });
export class Graves {
  constructor(g) {
    this.g = g; this.list = []; this.stele = null;
    loadPack('sStele').then((gl) => {
      let map = null; gl.scene.traverse((m) => { if (m.isMesh && !map) map = m.material.map; });
      const geo = bake(gl.scene); geo.computeBoundingBox(); const b = geo.boundingBox, k = STELE_H / (b.max.y - b.min.y);
      geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2).scale(k, k, k);
      this.stele = { geo, mat: new THREE.MeshStandardMaterial({ map, color: 0xa8a49c, roughness: 0.6 }) }; for (const gr of this.list) this.dress(gr);
    }).catch(() => {});
  }
  dress(gr) {
    const st = gr.stone; st.clear(); const add = (geo, mat, y = 0) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = m.receiveShadow = true; st.add(m); };
    if (this.stele) { add(this.stele.geo, this.stele.mat); return; }
    add(new THREE.BoxGeometry(0.5, 0.9, 0.16), steleMat, 0.45); add(new THREE.CylinderGeometry(0.25, 0.25, 0.16, 12, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), steleMat, 0.9);
  }
  make(x, y, z, slots) {
    const grp = new THREE.Group(); grp.position.set(x, y, z);
    const stone = new THREE.Group(); grp.add(stone);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.25, 40, 8, 1, true).translate(0, 20, 0), new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }));   // (one pass: added light needs no order)
    grp.add(beam); this.g.scene.add(grp);
    const gr = { grp, stone, beam, x, y, z, slots }; this.dress(gr); this.list.push(gr); return gr;
  }
  // on death: put everything you carry in a grave, each thing with its slot and whether it was worn (inventory.js graveOf)
  fall() { const P = this.g.player, slots = graveOf(this.g.inv.slots); if (!slots.length) return; this.make(P.pos.x, P.pos.y, P.pos.z, slots); this.g.inv.slots.fill(null); this.g.inv.onChange?.(); }
  interactable(pos, X) { for (const gr of this.list) { const t = X ? X.post(gr.x, gr.y ?? pos.y, gr.z, 0.6, 1) : 0; if (Math.hypot(gr.x - pos.x, gr.z - pos.z) < 2.6 && t !== null) return gr.theirs ? { t, label: 'Theirs to take back', sub: `${gr.name || 'A friend'}'s grave`, use: () => {} } : { t, label: 'Take back your belongings', sub: 'Your grave', use: () => this.recover(gr) }; } return null; }
  // taking it all back: into the pack as it was, the gear you fell in worn again (inventory.js regain), what won't fit at
  // your feet; and a short Corpse Run to carry it home (Valheim's: stats.js)
  recover(gr) {
    for (const s of regain(this.g.inv, gr.slots)) this.g.pickups.drop(s.id, s.n, gr.x, gr.z, extraOf(s), gr.y);
    this.lift(gr); this.g.sound?.('chime');
    this.g.player.stats.add('corpseRun'); this.g.hud.toast('You take back what was yours. <b>Corpse Run</b>: you carry more and go quicker for a while');
  }
  lift(gr) { this.g.scene.remove(gr.grp); this.list.splice(this.list.indexOf(gr), 1); }
  update(dt) { const t = performance.now() * 0.001; for (const gr of this.list) gr.beam.material.opacity = 0.14 + Math.sin(t * 2) * 0.05; void dt; }
  toJSON() { return this.list.map((g) => ({ x: g.x, y: g.y, z: g.z, slots: g.slots, ...(g.theirs ? { pid: g.pid, key: g.key, name: g.name, theirs: true } : {}) })); }
  load(list) { for (const o of list) Object.assign(this.make(o.x, o.y, o.z, o.slots), o.pid ? { pid: o.pid, key: o.key, name: o.name, theirs: !!o.theirs } : {}); }
}
