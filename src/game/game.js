// Gameplay glue: equipping from the hotbar, strikes and what they hit, E to interact, picking up and dropping, durability.
import * as THREE from 'three';
import { ITEMS, SET_BONUS, HEFT, heldSpeed, isHeld } from './items.js';
import { Pickups, KINDS } from '../world/pickups.js';
import { Harvest } from './harvest.js';
import { Crafting } from './crafting.js';
import { Build } from '../build/build.js';
import { Creatures } from '../creatures/creatures.js';
import { Combat } from './combat.js';
import { Acts } from './acts.js';
import { Structures } from '../world/structures.js';
import { Trial } from './trial.js';
import { Loot } from './loot.js';
import { SITES } from '../world/sites.js';
import { WorldMap } from '../ui/map.js';
import { Owl } from './owl.js';
import { Guide } from './guide.js';
import { BuildMenu } from '../ui/buildmenu.js';
import { Occlusion } from '../render/occlusion.js';
import { save, load, Graves, SAVE_LOST, savePart, freshenFog } from './save.js';
import { sound, updateAmbience, listen, fires, takeWing, birds, waters, GAIT } from '../audio/sound.js';
import { riverSounds } from '../world/river.js';
import { WIND } from '../world/wind.js';
import { LIGHT, DAY_FRACTION } from '../world/sky.js';
import { WEATHER, flashSky } from '../world/weather.js';
import { heightAt, biomeWeights, isRock, PEAK } from '../world/gen.js';
import { lairAir } from '../world/lair-form.js';
import { treeDensity } from '../world/flora.js';
import { groundAt } from '../world/groundcut.js';
import { heldModel, isLeftHanded } from '../player/held.js';
import { strikeKind } from '../player/hero.js';
import { updateFx, stepDust, landDust } from '../render/fx.js';
import { askLight, updateLights, plainLights, FIRE_SHADOW } from '../render/lights.js';
import { stepBodies } from '../render/bodyshade.js';
import { stepFigure, dropFigure } from '../render/figure.js';
import { updateStains } from '../render/stain.js';
import { FIRE_T, HAND_SEED, burnLight } from '../render/flame.js';
import { camera, renderer } from '../render/core.js';
import { setPixFx } from '../render/pixfx.js';
import { input, hit, act } from '../input.js';
import { extraOf } from './inventory.js';
import { crosshair } from './crosshair.js';
import { Quest } from './quest.js';
import { stepGore } from '../player/hero-look.js';
import { flushBirds, updateFlush } from '../render/flush.js';
import { BIRDS, BIRD_R } from '../world/bird-points.js';
import { updateDread } from './dread.js';
import { CONDITIONS, CORPSE_RUN } from '../player/stats.js';

const REACH = 2.9, _wall = new THREE.Vector3();   // (how far from where you stand a thing on the ground can be to be picked up, metres)
export function installGame(g) {
  const { player, inv, hud } = g;
  g.pickups = new Pickups(g.scene, g.pool);
  g.birdsNear = [];
  // a tree struck: if birds sing in it (world/bird-points.js) they are out of it, and it is quiet for a minute and a half
  g.flushed = new Map(); g.startle = ({ cx, cz, i }) => { const id = `${cx},${cz},${i}`, b = BIRDS.find((q) => q[3] === cx && q[4] === cz && q[5] === i); if (!b || g.flushed.get(id) > performance.now()) return; g.flushed.set(id, performance.now() + 9e4); g.birdsNear = g.birdsNear.filter((q) => q.id !== id); flushBirds(b[0], b[1], b[2], g.player.pos.x, g.player.pos.z); takeWing({ x: b[0], y: b[1], z: b[2] }); };
  g.harvest = new Harvest(g);
  g.build = new Build(g);
  g.crafting = new Crafting(g);
  g.SITES = SITES;
  g.structures = new Structures(g);
  g.creatures = new Creatures(g);
  g.trial = new Trial(g);
  g.loot = new Loot(g);   // (the jars, baskets and woodpiles left about the places: E searches them)
  g.map = new WorldMap(g);
  // (the explored map's fog counted each time new ground is uncovered, so a save makes its picture again only then:
  // save.js FOG. Standing still it's uncovered at the same spot twice a second, which changes nothing)
  { const m = g.map, un = m.uncover.bind(m); let lx = NaN, lz = NaN; m.fogV = 0; m.uncover = (x, z, r) => { if (!(Math.hypot(x - lx, z - lz) < 1)) { m.fogV++; lx = x; lz = z; } un(x, z, r); }; }
  g.owl = new Owl(g);
  g.guide = new Guide(g); g.quest = new Quest(g);
  g.buildMenu = new BuildMenu(g);
  g.occlusion = new Occlusion(g);
  g.ITEMS = ITEMS; g.graves = new Graves(g); { const od = g.onDeath; g.onDeath = () => { g.graves.fall(); g.sound('death', { voice: !womanVoice() }); od?.(); }; }
  g.combat = new Combat(g); player.onFall = (n) => g.combat.lost(n);   // (a fall's hurt said as a blow's is)
  g.acts = new Acts(g);
  g.pickups.landAt = (x, z, fy) => { const gy = Math.max(groundAt(x, z), -1.2); return fy === undefined ? gy : Math.max(gy, g.build.floorAt(x, z, fy + 0.3), g.structures.floorAt(x, z, fy + 0.3)); };   // (on what you built, or on the rock over a cave, before the ground below)
  player.floorAt = (p) => Math.max(g.build.floorAt(p.x, p.z, p.y), g.structures.floorAt(p.x, p.z, p.y));
  player.camBlock = (a, b) => { const p = g.build.rayBlock(a, b), q = g.structures.rayBlock(a, b); return p === null ? q : q === null ? p : Math.min(p, q); };   // (walls you built, and the rock of a cave you're in)
  g.underRoof = (p) => g.build.underRoof(p) || g.structures.underRoof(p);
  g.nearFire = (p) => !!g.build.nearFire(p) || g.structures.nearSacredFire(p);
  g.weatherRain = () => WEATHER.k.rain;
  g.flashSky = flashSky;
  g.nearMsg = (pos, m) => { if (pos.distanceTo(player.pos) < 25) hud.toast(m); };
  g.sound = sound;
  // (the team's hurt and death cries are a man's: a woman hero takes her blows without them, sound.js)
  const womanVoice = () => player.hero.look?.body === 'woman'; g.heroVoice = () => !womanVoice();
  // what the feet come down on, for the footsteps and landings: water (swimming or wading), a building's boards, a site's
  // paving or bare rock (the one slope rule), the sand along the shore (not the marsh), the forest's leaf litter, or the
  // meadows' grass and earth
  const surface = () => { const p = player.pos; if (player.swimming || player.wading > 0.05 || groundAt(p.x, p.z) < 0) return 'water'; if (g.build.floorAt(p.x, p.z, p.y) > p.y - 0.1) return 'wood';
    if (g.structures.floorAt(p.x, p.z, p.y) > p.y - 0.1 || isRock(p.x, p.z)) return 'stone'; const w = biomeWeights(p.x, p.z); return heightAt(p.x, p.z) < 1.6 && w.v < 0.5 ? 'sand' : w.y > 0.5 ? 'leaves' : 'ground'; };
  // footsteps and landings by how near the camera is: as loud as ever zoomed right in (1.8 m), a quarter fully out (11 m)
  player.onStep = (k, side) => { const on = k === 'step' || k === 'land' ? surface() : undefined; sound(k, on, 1 - 0.75 * Math.min(1, Math.max(0, (player.camDist - 1.8) / 9.2))); if (on) kickDust(k, on, side); };
  // ...and the dust they kick up (Valheim's way, by what's underfoot: none off water or boards), a little puff at each
  // stride's footfall running or sprinting (not walking or sneaking: faster than DUST_RUN), a ring of it on landing from a
  // fall, more the harder (GAIT.fall, m/s: from a jump's 6 to a long drop's 16)
  const DUST_COL = { ground: 0xb4a27e, leaves: 0x7e6c54, sand: 0xd4c4a0, stone: 0xa6a298 }, DUST_RUN = 3.2, _foot = new THREE.Vector3();
  const kickDust = (k, on, side) => {
    const col = DUST_COL[on], P = player; if (!col) return;
    if (k === 'land') { landDust(_foot.set(P.pos.x, P.groundHere(P.pos.x, P.pos.z, P.pos.y + 0.3), P.pos.z), col, Math.min(1, Math.max(0, (GAIT.fall - 6) / 10))); return; }
    const b = side && P.hero.bones[`mixamorig${side}Foot`]; if (!b || P.sneaking || P.speed < DUST_RUN) return;
    b.getWorldPosition(_foot); _foot.y = P.groundHere(_foot.x, _foot.z, P.pos.y + 0.3); const l = Math.hypot(P.hv.x, P.hv.z) || 1;
    stepDust(_foot, col, P.hv.x / l, P.hv.z / l, P.sprinting ? 1.4 : 1);
  };

  // ---- giving items: into the pack, the rest at your feet
  g.give = (id, n = 1, extra) => {
    const left = inv.add(id, n, extra); if (n - left > 0) hud.pickup(id, n - left);
    if (left > 0) { g.pickups.drop(id, left, player.pos.x + (Math.random() - 0.5), player.pos.z + (Math.random() - 0.5), extra, player.pos.y); hud.toast('Your pack is full'); }
  };
  // dropping something out of the pack: tossed ahead of you (acts.toss), leaving the pack as it leaves your hand
  hud.onDrop = (i) => { const s = inv.slots[i]; if (!s) return; g.acts.toss((far) => {
    const j = inv.slots.indexOf(s); if (j < 0) return;   // (gone meanwhile: into a chest, a grave)
    if (s.worn) unequip(j); const d = inv.drop(j), f = new THREE.Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw));
    g.pickups.drop(d.id, d.n, player.pos.x + f.x * far, player.pos.z + f.z * far, extraOf(d), player.pos.y); }); };

  // ---- equipment: one item in the right hand, a shield or bow in the left; armour in its own slots
  const worn = (slot) => inv.slots.findIndex((s) => s?.worn === slot);
  g.held = () => { const i = worn('hand'); return i >= 0 ? ITEMS[inv.slots[i].id] : null; };
  g.bow = () => { const i = worn('left'); return i >= 0 && ITEMS[inv.slots[i].id].bow ? ITEMS[inv.slots[i].id] : null; };
  g.heldSlot = () => { const i = worn('hand'); return i >= 0 ? inv.slots[i] : null; };
  // The arrows the bow looses (Valheim's way): the pile chosen in the pack (right-click or its number, worn: 'ammo'), or,
  // none chosen or that pile spent, the first arrows in the pack, which are then chosen. Their id, or null with none left
  g.ammo = () => {
    let i = worn('ammo'); if (i < 0) { i = inv.slots.findIndex((s) => s && ITEMS[s.id].type === 'ammo'); if (i < 0) return null; inv.slots[i].worn = 'ammo'; hud.dirtyInv = true; }
    return inv.slots[i].id;
  };
  g.equippedTool = (tool) => g.held()?.tool === tool;
  g.torchLit = () => g.equippedTool('light') && !player.swimming && !player.dead;   // (a torch in your hand burns, out of the water: a fire the creatures that fear fire keep clear of, creatures.js)
  // (armour worn through, at no durability, protects not at all: no armour, no resistance, no warmth, until it's mended at a
  // workbench; the HUD marks it broken. It used to protect as if new)
  const wornWhole = (s) => s?.worn && !(s.dur !== undefined && s.dur <= 0);
  g.warmArmor = () => inv.slots.some((s) => wornWhole(s) && ITEMS[s.id].warm);
  g.frostproof = () => inv.slots.some((s) => wornWhole(s) && ITEMS[s.id].noFreeze);   // (the Cretan Cape: no cold at all where it freezes)
  g.resists = (kind) => inv.slots.some((s) => wornWhole(s) && ITEMS[s.id].resist?.includes(kind));   // (combat.js: a blow of that kind halved)
  g.armor = () => { let a = 0; const sets = {}; for (const s of inv.slots) if (wornWhole(s) && ITEMS[s.id].armor) { a += ITEMS[s.id].armor; const st = ITEMS[s.id].set; sets[st] = (sets[st] || 0) + 1; } if (Object.values(sets).some((n) => n >= 3)) a *= SET_BONUS; return Math.round(a); };
  hud.armor = g.armor;
  function refreshLook() {
    const r = worn('hand'), l = worn('left');
    const bare = g.acts?.cine?.bareHands, rid = r >= 0 && !bare ? inv.slots[r].id : null, lid = l >= 0 && !bare ? inv.slots[l].id : null;   // (bare: lifted up by a boss's power, ascend.js)
    if (rid !== g._rid) { g._rid = rid; player.hero.holdRight(null); if (rid && !isLeftHanded(rid)) heldModel(rid).then((m) => { if (g._rid === rid) { player.hero.holdRight(m); g.torchLight = m?.userData.light || null; } }); else g.torchLight = null; }
    if (lid !== g._lid) { g._lid = lid; player.hero.holdLeft(null); if (lid) heldModel(lid).then((m) => { if (g._lid === lid) player.hero.holdLeft(m); }); }
    // the shield last carried, taken off (or put away for a bow or a spear) but still in the pack, hangs on the back, as a
    // shield put away does in Valheim (hero.slingShield); gone once another is taken up or it leaves the pack
    if (lid && ITEMS[lid].type === 'shield') g._shield = inv.slots[l];
    const bid = g._shield && !g._shield.worn && inv.slots.includes(g._shield) ? g._shield.id : null;
    if (bid !== g._bid) { g._bid = bid; player.hero.slingShield(null); if (bid) heldModel(bid).then((m) => { if (g._bid === bid) player.hero.slingShield(m); }); }
    const id = (slot) => { const i = worn(slot); return i >= 0 ? inv.slots[i].id : null; };
    player.hero.wear({ head: id('head'), body: id('body'), legs: id('legs'), cape: id('cape') });
    let sp = 0, hands = 0; for (const s of inv.slots) if (s?.worn) { const d = ITEMS[s.id]; if (isHeld(d)) hands += heldSpeed(d); else sp += d.speed || 0; } player.speedMod = sp + Math.max(-HEFT.most, hands);   // (what's in the hands by its weight: items.js)
    let rg = 0; for (const s of inv.slots) if (wornWhole(s) && ITEMS[s.id].regen) rg += ITEMS[s.id].regen; player.stats.gearRegen = rg;   // (stats.js healthRegenK)
    player.overweight = inv.overweight;
    hud.dirtyInv = true;
  }
  g.refreshLook = () => refreshLook();
  function unequip(i) { const s = inv.slots[i]; if (!s) return; delete s.worn; refreshLook(); }
  // (quiet: no draw sound, R taking up a weapon and its shield together plays it once)
  g.equip = (i, { quiet = false } = {}) => {
    const s = inv.slots[i]; if (!s) return; const d = ITEMS[s.id];
    if (!s.worn && d.dur && s.dur <= 0) { hud.toast(`Your ${d.name.toLowerCase()} is broken: mend it at a workbench`); return; }   // (broken tools, weapons and armour stay in the pack)
    // (what's in the hands changes only between swings, Valheim's way: pressed mid-swing it waits for the swing to end,
    // as the blow is struck with what it was begun with: player.strikeSlot. Before, a sword swapped in before the blow
    // landed struck a punch with the sword's damage)
    if (player.swing > 0 && d.type !== 'armor' && d.type !== 'ammo') { g.afterSwing = () => g.equip(i, { quiet }); return; }
    // (arrows: chosen for the bow, or no longer; nothing is drawn or put away, so no clip and no sound but the pack's)
    if (d.type === 'ammo') { const o = worn('ammo'); if (o >= 0) delete inv.slots[o].worn; if (o !== i) { s.worn = 'ammo'; hud.toast(`Arrows: ${d.name.toLowerCase()}`); } hud.dirtyInv = true; return; }
    if (s.worn) { player.equip = { kind: 'disarm', t: 0 }; unequip(i); if (d.type !== 'armor' && !quiet) g.sound('sheathe'); return; }
    if (d.type === 'armor') { const o = inv.slots.findIndex((x) => x?.worn === d.slot); if (o >= 0) delete inv.slots[o].worn; s.worn = d.slot; refreshLook(); hud.toast(`Wearing ${d.name.toLowerCase()}`); return; }
    const slot = d.type === 'shield' || d.bow ? 'left' : 'hand';
    const clear = (w) => { const o = worn(w); if (o >= 0) delete inv.slots[o].worn; };
    clear(slot);
    if (d.bow || d.hands === 2) { clear('hand'); clear('left'); }                                   // bows and spears take both hands
    if (slot === 'left') { const o = worn('hand'); if (o >= 0 && ITEMS[inv.slots[o].id].hands === 2) clear('hand'); }
    if (slot === 'hand') { const o = worn('left'); if (o >= 0 && ITEMS[inv.slots[o].id].bow) clear('left'); }
    s.worn = slot;
    player.equip = { kind: 'equip', t: 0 }; if (!quiet) g.sound('draw');
    g.lastHeld = ['hand', 'left'].map(worn).filter((k) => k >= 0).map((k) => inv.slots[k].id);   // (what R takes up again: by kind, so it outlasts the very thing breaking, or going through a chest or the grave)
    refreshLook();
  };
  // R, Valheim's hide and show: with anything in your hands it all goes away; with your hands empty, what you last held
  // comes out again (a weapon and its shield, a tool, the bow), if one like it is still in the pack and not broken: the
  // best worn of them (g.lastHeld: their ids, kept with the save)
  g.holster = () => {
    if (player.swing > 0) { g.afterSwing = () => g.holster(); return true; }   // (not mid-swing: g.equip)
    const held = ['hand', 'left'].map(worn).filter((i) => i >= 0).map((i) => inv.slots[i]);
    if (held.length) { for (const s of held) delete s.worn; player.equip = { kind: 'disarm', t: 0 }; g.sound('sheathe'); refreshLook(); return true; }
    const back = [];
    for (const id of g.lastHeld || []) {
      let best = -1; inv.slots.forEach((s, i) => { if (s?.id === id && s.n && !(ITEMS[id].dur && s.dur <= 0) && (best < 0 || (s.dur ?? 0) > (inv.slots[best].dur ?? 0))) best = i; });
      if (best >= 0) back.push(best);
    }
    const keep = g.lastHeld; for (const i of back) g.equip(i, { quiet: true }); g.lastHeld = keep;
    if (back.length) g.sound('draw');
    return back.length > 0;
  };
  inv.onChange = ((base) => () => { base?.(); for (const s of inv.slots) if (s?.worn && !s.n) delete s.worn; refreshLook(); })(inv.onChange);

  // ---- strikes. A swing's stamina goes by the weapon's heft (SWING): a dagger or a fist is quick and cheap, a sword a
  // little more, an axe or a club dearer, a spear's two-handed thrust the dearest; a tool's swing costs what it always has
  const SWING = { unarmed: 4, dagger: 4, sword: 5, axe: 6, mace: 6, spear: 7 }, swingCost = (d) => (d?.type === 'weapon' || !d ? SWING[d?.skill ?? 'unarmed'] : null) ?? 5;
  player.holding = () => g.heldSlot();
  player.onStrike = (kind, sweep = null) => {
    // (struck with what the swing began with: had that left the hand meanwhile (dropped, broken), the blow is lost; a
    // blow asked for outside a swing, as the tests do, is struck with what's in the hand)
    const slot = player.swing > 0 ? player.strikeSlot ?? null : g.heldSlot(); if (slot && (slot.worn !== 'hand' || !inv.slots.includes(slot))) return;
    const item = slot ? ITEMS[slot.id] : null, move = player.swing > 0 ? player.strikeMove : null, first = !sweep || !player.struck?.size; if (sweep) player.struck ||= new Set();
    // (a spin, struck frame by frame as it comes round, meets a tree or a rock only if it met nobody, and wears the spear once)
    const hitSomething = g.combat.strike(item, move, sweep, sweep && player.struck) || ((!sweep || (sweep.end && !player.struck.size)) && g.harvest.strike(item)) || false;
    // (a wrong tool's clink wears nothing; at naught a tool breaks but stays in the pack, put away until it's mended at a
    // workbench, Valheim's way: review, Nov, it used to be lost for good)
    if (hitSomething && hitSomething !== 'clink' && first && slot?.dur !== undefined) {
      const name = ITEMS[slot.id].name.toLowerCase(), was = slot.dur; slot.dur = Math.max(0, slot.dur - 1);
      if (slot.dur <= 0) { hud.toast(`Your ${name} broke: mend it at a workbench`); delete slot.worn; player.equip = { kind: 'disarm', t: 0 }; } else if (was > ITEMS[slot.id].dur * 0.1 && slot.dur <= ITEMS[slot.id].dur * 0.1) hud.toast(`Your ${name} is wearing out`);
      hud.dirtyInv = true; refreshLook();
    }
    if (!item && first) player.stats.train('unarmed', 12.5);
  };

  // ---- E: what the crosshair is on (crosshair.js), if it is within reach and nothing stands before it
  function target() {
    const X = crosshair.set(camera, player.pos), P = player.pos, f = new THREE.Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw)); let best = null, bt = Infinity;
    const offer = (t, u) => { if (u && t !== null && t !== undefined && t < bt) { bt = t; best = u; } };
    const owl = g.owl.interactable(P); if (owl) { const q = g.owl.pos; offer(X.post(q.x, q.y - 0.7, q.z, 1.1, 2.2), owl); }
    for (const v of g.pickups.visible) if (Math.hypot(v.x - P.x, v.z - P.z) < REACH && Math.abs(v.y - P.y) < 2.5) offer(X.post(v.x, v.y + 0.12, v.z, v.kind === 'bush' ? 0.42 : 0.3, v.kind === 'bush' ? 0.4 : 0.1), { v });
    for (const a of g.combat.arrows) if (a.stuck && a.whole) { const q = a.m.position; if (Math.hypot(q.x - P.x, q.z - P.z) < REACH && Math.abs(q.y - P.y - 1) < 2) offer(X.post(q.x, q.y - 0.15, q.z, 0.28, 0.3), { label: `Pull out the ${ITEMS[a.id].name.toLowerCase()}`, use: () => { const got = g.combat.pull(a); if (got) { g.give(got.id, 1); g.sound('pick'); g.acts.reach(); } } }); }
    for (const u of [g.graves.interactable(P, X), g.trial.interactable(P, X), g.loot.interactable(P, f, X), g.build?.interactable?.(P, f, X)]) if (u) offer(u.t, u);
    { const tb = g.harvest.tomatoBush(X); if (tb) offer(tb.t, { label: tb.ready ? 'Pick tomatoes' : 'No ripe tomatoes', sub: 'Tomato bush', use: () => g.harvest.pickTomatoes(tb) }); }
    { const t = g.harvest.fruitTree(X); if (t) offer(t.t, { kind: 'fruit', t, label: t.ready ? `Pick ${t.fruit[0]}s` : 'Picked clean' }); }
    if (!best) return owl;   // (nothing else to use: the owl waiting by you, wherever you look)
    { const w = g.build.rayBlock(X.origin, _wall.copy(X.origin).addScaledVector(X.dir, bt)); if (w !== null && w < bt - 0.5 && w > 0.5) return null; }   // (a wall of yours before it)
    const p = best.v; if (!p) return best;
    // (a drop of something this version no longer knows, from an old save, is named by its id rather than stopping the frame)
    { const K = KINDS[p.kind], id = p.kind === 'drop' ? p.item : K.item, n = p.kind === 'drop' ? p.n : 1, name = ITEMS[id]?.name ?? String(id); return { kind: 'pickup', p, label: `${K.verb || 'Pick up'} ${K.label || name}${n > 1 ? ` ×${n}` : ''}`, sub: K.label ? `+${K.n[0]} ${name.toLowerCase()}` : '' }; }
  }
  g.interact = () => {
    const t = target(); if (!t) return;
    if (t.kind === 'pickup') { if (t.p.kind !== 'drop') player.stats.learn('gathering'); const have = ([id, n, extra]) => { g.give(id, n, extraOf(extra)); g.sound('pick'); }; if (t.p.kind === 'drop' && g.net?.on) g.net.claim(t.p, (ok) => { if (ok) have([t.p.item, t.p.n, t.p.extra]); }); else have(g.pickups.take(t.p)); g.acts.reach(); return; }   // (the first thing picked up off the land finds Gathering)
    if (t.kind === 'fruit') { g.harvest.pick(t.t); return; }
    t.use?.();
  };

  // ---- per frame
  const _bw = { p: 0, y: 0, v: 0, r: 0 }, _look = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), torchAt = new THREE.Vector3(), torchRel = { on: false, p: new THREE.Vector3(), yaw: 0, y: 0 };   // (torchRel: where the torch's light is carried, in the hero's own frame)
  FIRE_SHADOW.self = player.root;
  // walls round you: of eight ways out at head height, six or more meet a wall within 6 m (what you built, or a site's)
  const walled = (P) => { let n = 0; _a.set(P.x, P.y + 1.5, P.z); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; _b.set(P.x + Math.cos(a) * 6, P.y + 1.5, P.z + Math.sin(a) * 6); if (g.build.rayBlock(_a, _b) !== null || g.structures.rayBlock?.(_a, _b) != null) n++; } return n >= 6; };
  // reaching the top of Olympos
  const olympos = (P) => { const pk = SITES.peak; if (!pk) return; const d = Math.hypot(P.x - pk.x, P.z - pk.z);
    if (d < 40 && P.y > pk.y - 25 && !g.atPeak) { g.atPeak = true; hud.region('Olympos', 'The seat of Zeus. All Argonisos lies below you'); sound('reveal'); } else if (d > 140) g.atPeak = false; };
  // A torch burns down while it's lit in your hand (Valheim's: some ten minutes from new), going out at naught; mended
  // at a workbench like any tool
  const TORCH_LIFE = 600, _burnt = { n: -1 };
  function burnTorch(dt) {
    const s = g.heldSlot(); if (!s || !g.torchLit() || s.dur === undefined) return;
    s.dur = Math.max(0, s.dur - (ITEMS[s.id].dur / TORCH_LIFE) * dt); const n = Math.ceil(s.dur); if (n !== _burnt.n) { _burnt.n = n; hud.dirtyInv = true; }
    if (s.dur <= 0) { hud.toast(`Your ${ITEMS[s.id].name.toLowerCase()} burned out: mend it at a workbench`); delete s.worn; player.equip = { kind: 'disarm', t: 0 }; refreshLook(); }
  }
  // armour worn through says so once (it stays on, protecting nothing: g.armor)
  const told = new WeakSet();
  function wearCheck() { for (const s of inv.slots) if (s?.worn && ITEMS[s.id].type === 'armor' && s.dur <= 0 && !told.has(s)) { told.add(s); hud.toast(`Your ${ITEMS[s.id].name.toLowerCase()} is worn through and protects you no more: mend it at a workbench`); } }
  // What you can carry: more on a Corpse Run (stats.js)
  g.carry = () => { const b = player.stats.has('corpseRun') ? CORPSE_RUN.carry : 0; if (b !== inv.bonus) { inv.bonus = b; hud.dirtyInv = true; } player.overweight = inv.overweight; };
  // ---- the cold, Valheim's way (main.js, after the world's other conditions). Anywhere, night or being wet makes you
  // Cold (wet: rain with no roof over you, or a swim). High in the hills (HILLS) and on Olympos, the night or the rain
  // freeze you, and the heights (HEIGHTS: Olympos's upper slopes and its snow) freeze you always; out in it a while
  // (FREEZE_AFTER s, Cold meanwhile) you're Freezing: no health comes back and it slowly goes (stats.js FREEZE). A fire
  // near you (under a roof by one too) keeps all of it off; warm armour turns Freezing to Cold and keeps Cold off, and the
  // Cretan Cape (noFreeze) keeps off all of it. Gear worn through warms no more (g.warmArmor)
  const HILLS = 120, HEIGHTS = 280, FREEZE_AFTER = 15;
  let chill = 0, warned = false;
  g.climate = (dt = 0) => {
    const st = player.stats, P = player.pos, night = g.S.time >= DAY_FRACTION - 0.01 || LIGHT.night > 0.4, wet = st.has('wet');
    const fire = st.has('nearFire'), warm = g.warmArmor(), proof = g.frostproof();
    const peak = PEAK.on && Math.hypot(P.x - PEAK.x, P.z - PEAK.z) < PEAK.r, high = Math.max(P.y, heightAt(P.x, P.z));
    const freezes = !fire && (high > HEIGHTS || ((high > HILLS || peak) && (night || wet)));
    const cold = !fire && !proof && (freezes || ((night || wet) && !warm));
    chill = freezes && !warm && !proof ? chill + dt : 0;
    const freezing = chill >= FREEZE_AFTER;
    st.set('cold', cold && !freezing); st.set('freezing', freezing);
    if (freezing && !warned) { warned = true; hud.toast(`<b>${CONDITIONS.freezing.name}</b>: you are losing health to the cold. Get to a fire, or wear something warm.`); }
  };
  g.update = (dt) => {
    g.altUsed = null; g.acts.update(dt);
    if (g.S.still) FIRE_T.t = 100; else FIRE_T.t += dt;   // (the fires' clock: render/flame.js)
    setPixFx(FIRE_T.t, renderer.domElement.height);   // (and the effects' texels: render/pixfx.js)
    if (g.torchLight?.parent) {   // (before a menu or the owl's cards can end the frame: the torch went out while you looked in your pack)
      // (its light doesn't bounce with the hand: it is carried where the hand is on average, seen from the hero, eased over
      // a second or so on the move, and its wandering held in as he runs. It shook at every step, and every shadow in the
      // Labyrinth with it: the user, 19 Dec)
      const going = Math.min(1, Math.hypot(player.hv.x, player.hv.z) / 4), yaw = player.yaw, c = Math.cos(yaw), s = Math.sin(yaw), q = g.torchLight.getWorldPosition(torchAt).sub(player.pos), fresh = !torchRel.on;
      const rel = _a.set(q.x * c - q.z * s, q.y, q.x * s + q.z * c), ease = fresh ? 1 : 1 - Math.exp(-dt / (0.15 + 1.1 * going)); torchRel.on = true; torchRel.p.lerp(rel, ease); torchRel.yaw += Math.atan2(Math.sin(yaw - torchRel.yaw), Math.cos(yaw - torchRel.yaw)) * (fresh ? 1 : 1 - Math.exp(-dt / 0.22)); torchRel.y = fresh || Math.abs(player.pos.y - torchRel.y) > 1.5 ? player.pos.y : torchRel.y + (player.pos.y - torchRel.y) * (1 - Math.exp(-dt / 0.12));
      { const c2 = Math.cos(torchRel.yaw), s2 = Math.sin(torchRel.yaw), r = torchRel.p; torchAt.set(player.pos.x + r.x * c2 + r.z * s2, torchRel.y + r.y, player.pos.z - r.x * s2 + r.z * c2); }
      const b = burnLight(torchAt, HAND_SEED, 0.06 * (1 - 0.8 * going)); const deep = LIGHT.dark || 0; askLight(torchAt, (7.6 + 5 * deep) * b.k, 14 + 5 * deep, b.col, undefined, 'hand', undefined, b.at); FIRE_SHADOW.figure = stepFigure(player, dt); } else { torchRel.on = false; dropFigure(); }   // (burning as its flame does, held.js; it moves: it casts the fire's shadows only in the Labyrinth's dark, render/lights.js, his own by a steady figure of him, render/figure.js)
    stepGore(dt, player.swimming ? 14 : player.stats.has('underRoof') ? 0 : 1.5 * WEATHER.k.rain); updateFlush(dt); updateDread(dt, g); g.owl.update(dt); g.guide.update(dt); g.quest.update(dt); g.buildMenu.update();
    olympos(player.pos);
    if (g.owl.open && !g.net?.together) { hud.prompt(null); return; }
    if (hit('KeyM') || (hit('Escape') && g.map.open)) g.map.toggle();
    g.map.update(dt);
    { const f = g.build.nearFire(player.pos, 9), fd = f ? Math.max(0, 1 - f.pos.distanceTo(player.pos) / 9) : g.structures.nearSacredFire(player.pos) ? 0.5 : 0;
      // where you are, sampled twice a second: the biome, how much sea is around you, and how wooded it is round you and
      // just where you stand (the same density the trees are laid out by: the meadows' woods count as much as the forest's)
      if (!(g.ambT > 0)) { g.ambT = 0.5; const P = player.pos, bw = biomeWeights(P.x, P.z), wood = (x, z) => Math.min(1, treeDensity(x, z, heightAt(x, z), biomeWeights(x, z, _bw)) * 36);
        let sea = 0, trees = 0; for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; if (heightAt(P.x + Math.cos(a) * 45, P.z + Math.sin(a) * 45) < -0.5) sea++; trees += wood(P.x + Math.cos(a) * 18, P.z + Math.sin(a) * 18); }
        const deep = wood(P.x, P.z); g.amb = { forest: Math.max(bw.y, (trees / 8 + deep) / 2), deep, marsh: bw.v, sea: sea / 8, pedias: bw.p, yleos: bw.y, walled: player.stats.has('underRoof') && walled(P) };
        // the fires burning near you, the nearest few, each heard where it stands (sound.js fires): your campfires and
        // torches, and the sites' own (the temple's, the Giants' caves')
        const near = []; for (const f of g.build.placed) if ((f.def.fire || f.def.torch) && f.state.lit && f.pos.distanceTo(P) < 25) near.push({ id: f.uid, x: f.pos.x, y: f.pos.y + 0.4, z: f.pos.z, k: f.def.fire ? 0.6 + Math.min(1, f.state.fuel / 3) * 0.4 : 0.3, d: f.pos.distanceTo(P) });
        (g.structures.lights || []).forEach((l, i) => { const d = l.distanceTo(P); if (d < 25) near.push({ id: 'site' + i, x: l.x, y: l.y, z: l.z, k: 1, d }); });
        g.birdsNear = BIRDS.filter((b) => Math.hypot(b[0] - P.x, b[2] - P.z) < BIRD_R + 6 && !g.veg.removed.has(`${b[3]},${b[4]},${b[5]}`) && !(g.flushed.get(`${b[3]},${b[4]},${b[5]}`) > performance.now())).map((b) => ({ id: b[3] + ',' + b[4] + ',' + b[5], x: b[0], y: b[1], z: b[2] }));
        g.fires = near.sort((a, b) => a.d - b.d).slice(0, 3); } g.ambT -= dt;
      // (under a roof you hear the rain drum on it; with walls round you as well, you're inside: the world comes muffled)
      const roof = player.stats.has('underRoof'), inside = (roof && g.amb.walled) || !!g.structures.inCave?.(player.pos);
      listen(camera.position, camera.getWorldDirection(_look)); fires(g.fires || []); birds(g.birdsNear, player.pos, BIRD_R); waters(riverSounds(camera.position));   // (the river's water: river.js)
      updateAmbience(dt, { wind: Math.min(1, Math.max(0, (WIND.speed - 2.3) / 8)), gust: WIND.gust, windDir: { x: WIND.dir.x, z: WIND.dir.y }, rain: WEATHER.k.rain, night: LIGHT.night, dusk: LIGHT.dusk, fire: fd, roof: roof ? 1 : 0, inside: inside ? 1 : 0, lair: lairAir(player.pos.x, player.pos.z), ...g.amb }); }
    if (hit('KeyC') && !g.map.open && !g.buildMenu.open && !(g.build.sel && g.build.hammer)) hud.toggle(!hud.open);   // C opens and closes the pack and crafting, on whichever tab you left it
    if (input.uiOpen || player.dead) { hud.prompt(null); if (g.net?.on) { g.pickups.update(player.pos, g.S.day); g.harvest.update(dt); } g.build.update(dt); g.creatures.update(dt); g.combat.update(dt); g.structures.update(dt); g.trial.fight(dt); return; }   // (a fight goes on behind a menu, as in Valheim: trial.js fight)
    const t = g.acts.held ? null : target();   // (nothing to use while asleep or getting up: acts.js held)
    if (!g.build.active && !(g.build.hammer && g.build.aimPiece)) hud.prompt(t ? 'E' : null, t?.label, t?.sub, t?.alt);
    // (asleep or getting up, E uses nothing: on the bed it started the night again)
    if (act('KeyE') && !g.acts.held) g.interact();
    if (act('KeyR') && !g.build.placing && !g.acts.held) g.holster();   // (while a building piece is up, R turns it instead: build.js)
    if (t?.alt && act(`Key${t.alt.key}`)) { t.alt.use(); g.altUsed = t.alt.key; }   // e.g. F: put out the fire (and not the boss power)
    if (g.afterSwing && player.swing <= 0) { const f = g.afterSwing; g.afterSwing = null; if (!player.dead) f(); }   // (a hotbar key or R pressed mid-swing: g.equip)
    // attack / use with LMB (the hammer and the bow have their own handlers: the bow's is held to draw, combat.js updateBow)
    for (const b of input.clicks) {
      if (b !== 0) continue;
      const d = g.held();
      if (d?.tool === 'build' && g.build?.active) continue;
      if (g.bow()) continue;
      player.strike(strikeKind(d), swingCost(d));
    }
    if (input.lmb && !input.clicks.length && player.swing <= 0 && !g.bow() && !(g.held()?.tool === 'build' && g.build?.active)) player.strike(strikeKind(g.held()), swingCost(g.held()));   // hold to keep swinging
    g.pickups.update(player.pos, g.S.day);
    g.harvest.update(dt);
    g.build.update(dt);
    g.creatures.update(dt);
    g.combat.update(dt);
    g.structures.update(dt);
    g.graves.update(dt);
    burnTorch(dt); wearCheck(); g.carry();
    g.trial.update(dt);
    // loot from kills is picked up as you walk over it
    for (const d of [...g.pickups.drops]) if (d.extra?.auto && Math.hypot(d.x - player.pos.x, d.z - player.pos.z) < 1.8 && Math.abs(d.y - player.pos.y) < 2) { if (g.net?.on) { g.net.claim(d, (ok) => { if (ok) { g.give(d.item, d.n); g.sound('pick'); } }); continue; } g.pickups.take(d); g.give(d.item, d.n); g.sound('pick'); }
  };
  // (who may throw a soft shadow by the fires: you, whoever plays with you, and what lives near; render/bodyshade.js)
  const shades = []; const throwShade = () => { const L = plainLights(); shades.length = 0;
    if (L.length) { shades.push({ root: player.hero.root, pos: player.pos }); for (const c of g.creatures?.list || []) shades.push({ root: c.body.obj, pos: c.pos }); if (g.net?.together) for (const o of g.net.others.values()) if (o.root) shades.push({ root: o.root, pos: o.pos }); }
    stepBodies(shades, L, camera.position); };
  g.lateUpdate = (dt) => { updateFx(dt, camera); updateStains(dt, player.pos, g.weatherRain(), g.underRoof); if (!(g.paused && g.started) || g.net?.together) updateLights(dt, g.S.still); throwShade(); g.occlusion.update(dt); };
  hud.onToggle = (on) => { if (on) g.crafting.open(); };
  // (the fight arena, src/dev/arena.js, starts on a trial of its own: the player's save is never read here, nor written)
  g.loaded = g.S.arena || g.S.olympos ? false : load(g); g.loot.sync();   // (what the save says was searched, shown emptied)
  // (a save that couldn't be read: load kept a copy of it beside the save and starts the page again on a new trial,
  // saving nothing meanwhile; the title screen and a toast say so, save.js)
  if (g.loaded === 'lost') { g.loaded = false; g.save = () => false; location.reload(); }
  else if (g.S.arena || g.S.olympos) g.save = () => false;
  else {
    if (g.saveLost) setTimeout(() => hud.toast(SAVE_LOST), 3000);
    if (g.saveDamaged) setTimeout(() => hud.toast(savePart(g.saveDamaged)), 3500);
    // (a save that fails, the browser's storage full, says so on the HUD, once in a while rather than every minute; a
    // death saves at once, the grave and where you'll wake, so closing the page on the death screen keeps the grave)
    let warnedT = -1e9;
    // (nothing is saved before the game has begun: on the title screen, in the creator or the loading screen a save
    // of the new trial's first moments went over the old one, and Continue offered "Day 1")
    g.save = (o) => { if (g.saveBlocked || !g.started) return false; const ok = save(g, o); if (!ok && performance.now() - warnedT > 300000) { warnedT = performance.now(); hud.toast('<b>Could not save</b>: the browser\'s storage for this page is full or blocked'); } return ok; };
    const od = g.onDeath; g.onDeath = () => { od?.(); g.save(); };
    // the minute's save: the map's fog made off the main thread first, then the rest when the browser has a moment
    // (requestIdleCallback, at most a few seconds late), so it doesn't stall a frame in a fight
    const idle = (fn) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 3000 }) : setTimeout(fn, 0));
    setInterval(() => { if (g.started) freshenFog(g).then(() => idle(() => g.save({ auto: true }))); }, 60000);
    // ...and as the page goes: closed, reloaded, or hidden (a tab switched, the window minimised, a phone's app put
    // away: the page may never get to say it's closing). Audio's own pause on hiding is main.js's
    let byeT = -1e9; const bye = () => { if (performance.now() - byeT < 2000) return; byeT = performance.now(); g.save(); };   // (closing fires two or three of these at once: one save)
    addEventListener('beforeunload', bye); addEventListener('pagehide', bye);
    document.addEventListener('visibilitychange', () => { if (document.hidden) bye(); });
  }
  refreshLook();
  if (!g.lastHeld?.length) g.lastHeld = ['hand', 'left'].map(worn).filter((k) => k >= 0).map((k) => inv.slots[k].id);   // (an older save: what's in the hands now)
}
