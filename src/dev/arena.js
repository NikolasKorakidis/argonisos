// The fight arena (index.html?arena, the dev page's Arena tab; only where the game is served from this computer or the
// local network: main.js). The real game, its AI, blows, effects, sound, music, camera and HUD, with the hero in the best
// armour and every weapon in the pack, and a panel (` or F2) to call up any creature at any level and age, fight either
// boss through the trial's own summons as often as wanted (the fight reset and its arena stood up again each time), set
// the fight's conditions, read what each blow did, and note what should be better. It starts on a trial of its own and
// never reads or writes the player's save (game.js); it only wears the look the player made, if there's a save to read.
import * as THREE from 'three';
import { ITEMS } from '../game/items.js';
import { TYPES } from '../creatures/creatures.js';
import { SKILLS, xpForLevel } from '../player/stats.js';
import { REACH } from '../game/combat.js';
import { MOVE } from '../game/trial.js';
import { dropEnd } from '../game/bossend.js';
import { TOPICS } from '../game/owl.js';
import { savedLook } from '../game/save.js';
import { SITES } from '../world/sites.js';
import { heightAt, biomeWeights, isRock } from '../world/gen.js';
import { treeDensity } from '../world/flora.js';
import { waterAt } from '../world/river.js';
import { stormWallDepth } from '../world/stormwall.js';
import { setWeather, snapWeather } from '../world/weather.js';
import { DAY_FRACTION } from '../world/sky.js';
import { setTimeBase } from '../render/fx.js';
import { bossAura } from '../render/bossfx.js';
import { scene } from '../render/core.js';
import { input, lock, unlock } from '../input.js';
import { icon } from '../ui/icons.js';
import { WEATHERS, teleportTo, spawnAhead, strikeDown, callBoss } from '../ui/devmenu.js';
import { arenaNotes } from './arena-notes.js';

// The kit: the hotbar the best weapons, the shields and both arrows (1 to 0), the rest of the weapons and the tools in the
// pack's second row, every set of armour below, and the best three foods (health and stamina full, Valheim's way)
const HOT = [['lightstoneSword'], ['lightstoneAxe'], ['lightstoneSpear'], ['lightstoneDagger'], ['cretanBow'], ['peltaShield'], ['crudeShield'], ['crudeTowerShield'], ['lightstoneArrow', 100], ['crudeArrow', 100]];
const SPARE = ['crudeAxe', 'crudeClub', 'crudeDagger', 'crudeSpear', 'crudeBow', 'torch', 'hammer', 'pickaxe', 'hoe'];
const SETS = { corinthian: ['corinthianHelmet', 'corinthianArmor', 'corinthianLegs', 'cretanCape'], cretan: ['cretanHelmet', 'cretanArmor', 'cretanLegs', 'cretanCape'], thrower: ['throwerHelmet', 'throwerArmor', 'throwerLegs'], none: [] };
const SET_NAME = { corinthian: 'Corinthian', cretan: 'Cretan', thrower: 'Thrower', none: 'No armour' };
const FOOD = ['cookedFish', 'cookedMeat', 'acorn'];
// the animals that come young, grown and big (models.js AGES), as the age picker names them
const AGED = { deer: ['Fawn', 'Doe', 'Stag'], hog: ['Piglet', 'Hog', 'Big hog'], fox: ['Cub', 'Fox', 'Big fox'], rabbit: ['Leveret', 'Hare', 'Big hare'] };
const ARENAS = { minotaur: 'labyrinth', chimera: 'chimera' }, LEFT_BEHIND = ['deerHide', 'olive', 'dryadHeart', 'pomegranate', 'minotaurHead', 'chimeraHead', 'minotaurHide', 'chimeraHide', 'sharpBone', 'rawMeat', 'leather', 'foxHide', 'resin', 'wood', 'log', 'stone', 'giantHide'];
const HOURS = [[6.5, 'Dawn'], [12, 'Noon'], [19.5, 'Dusk'], [0, 'Night'], [-1, 'Running']];
// an hour of the day as the day's fraction (main.js clockText: 06:00 to 21:00 the day, 21:00 to 06:00 the night)
const hourT = (h) => (h >= 6 && h < 21 ? ((h - 6) / 15) * DAY_FRACTION : DAY_FRACTION + (((h < 6 ? h + 24 : h) - 21) / 9) * (1 - DAY_FRACTION));
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// the settings, kept between visits (not the save's: this browser's dev settings)
const PREFS = 'argonisos.dev.arena';
const A = { god: false, stamina: false, freeze: false, wild: false, slow: 1, hour: 12, weather: 'clear', boxes: false, read: true, hold: true, skill: 20, set: 'corinthian', hand: 'lightstoneSword', left: 'peltaShield', arrow: 'lightstoneArrow', kind: 'hog', level: 0, age: -1, look: -1, n: 1, dist: 8, aware: false };
try { Object.assign(A, JSON.parse(localStorage.getItem(PREFS) || '{}')); } catch { /* defaults */ }
const keep = () => { try { localStorage.setItem(PREFS, JSON.stringify(A)); } catch { /* private mode */ } };

export function arena(g) {
  const P = g.player, C = g.creatures, T = g.trial, inv = g.inv;
  // what's going on: clock (game seconds), the log of blows, the hits for the DPS, the last kill, the place to come back to
  const R = { open: false, held: false, clock: 0, log: [], hits: [], kill: null, last: null, boss: null, bossT: 0, readT: 0, stateT: 0, places: null };
  const toast = (m) => g.hud.toast(m), quiet = (fn) => { const t = g.hud.toast; g.hud.toast = () => {}; try { fn(); } finally { g.hud.toast = t; } };
  const slotOf = (id) => inv.slots.findIndex((s) => s?.id === id);

  // ---- the hero: kit, armour, weapons, skills, food
  function kit() {
    const slots = new Array(inv.slots.length).fill(null), put = (i, id, n = 1) => { const d = ITEMS[id]; slots[i] = { id, n, ...(d.dur ? { dur: d.dur } : {}) }; inv.seen.add(id); };
    HOT.forEach(([id, n], i) => put(i, id, n)); SPARE.forEach((id, i) => put(10 + i, id));
    [...new Set(Object.values(SETS).flat())].forEach((id, i) => put(20 + i, id)); FOOD.forEach((id, i) => put(30 + i, id, 20));
    inv.slots = slots; inv.onChange?.(); quiet(() => { wear(A.set); wield(A.hand); if (A.left) wield(A.left); arrows(A.arrow); });
  }
  // (g.equip turns what's worn off again, so each only when it isn't on)
  function wield(id) { if (!id) { const i = inv.slots.findIndex((s) => s?.worn === 'hand'); if (i >= 0) g.equip(i); return; } const i = slotOf(id); if (i >= 0 && !inv.slots[i].worn) g.equip(i); }
  function unleft() { const i = inv.slots.findIndex((s) => s?.worn === 'left'); if (i >= 0) g.equip(i); }
  function arrows(id) { const i = slotOf(id); if (i >= 0 && inv.slots[i].worn !== 'ammo') g.equip(i); }
  function wear(set) { const want = SETS[set] || [];
    inv.slots.forEach((s, i) => { if (s?.worn && ITEMS[s.id].type === 'armor' && !want.includes(s.id)) g.equip(i); });
    for (const id of want) { const i = slotOf(id); if (i >= 0 && !inv.slots[i].worn) g.equip(i); } }
  function skills(L) { for (const k of Object.keys(SKILLS)) Object.assign(P.stats.skills[k], { level: L, xp: xpForLevel(L), seen: true }); }
  // full health and stamina on the best food, and nothing on you (no Zeus's Favour either: it would change the fight)
  function fill() { const S = P.stats; S.food = FOOD.map((id) => ({ id, t: ITEMS[id].food.duration, def: ITEMS[id].food })); for (const c of ['zeusBuff', 'wet', 'cold', 'freezing', 'stunned', 'poisoned', 'burning']) S.remove(c); S.health = S.maxHealth; S.stamina = S.maxStamina; }

  // ---- the places: a glade in the meadows near the start, a stretch of the forest, the two bosses' altars. Found once,
  // the nearest open, level, dry ground of each kind, away from the sites and the Giants' caves
  function places() {
    if (R.places) return R.places; const far = (x, z, list, r) => list.every((s) => !s || Math.hypot(s.x - x, s.z - z) > r);
    const sites = [SITES.labyrinth, SITES.chimera, SITES.temple, SITES.town, SITES.house], best = { meadow: null, forest: null }, bs = { meadow: Infinity, forest: Infinity };
    for (let x = -800; x <= 800; x += 25) for (let z = -800; z <= 800; z += 25) {
      const h = heightAt(x, z); if (h < 3 || waterAt(x, z) > h - 0.5 || isRock(x, z) || stormWallDepth(x, z) > 0) continue;
      if (Math.max(...[[4, 0], [-4, 0], [0, 4], [0, -4]].map(([a, b]) => Math.abs(heightAt(x + a, z + b) - h))) > 0.6 || !far(x, z, sites, 90) || !far(x, z, SITES.caves, 140)) continue;
      const w = biomeWeights(x, z), wood = Math.min(1, treeDensity(x, z, h, w) * 36), d = Math.hypot(x - g.spawnAt.x, z - g.spawnAt.z);
      if (w.p > 0.85 && wood < 0.03 && d < bs.meadow) { bs.meadow = d; best.meadow = { x, z }; }
      if (w.y > 0.85 && wood > 0.35 && d < bs.forest) { bs.forest = d; best.forest = { x, z }; }
    }
    const altar = (b) => { const u = g.structures.uses.find((v) => v.kind === 'summon' && v.boss === b); return u ? { x: u.at.x, z: u.at.z + 6 } : null; };
    return (R.places = { meadow: best.meadow || g.spawnAt, forest: best.forest || g.spawnAt, labyrinth: altar('minotaur'), shrine: altar('chimera') });
  }
  function go(k) { const p = places()[k]; if (!p) return; teleportTo(g, p.x, p.z); g.S.bed = { x: p.x, z: p.z }; R.place = k; }

  // ---- the bosses: called through the trial's own summons at their altars (devmenu.js callBoss); a fight reset ends
  // whatever is left of the last one (the beast, its dead, its storm, its bar and aura, the tribute, what it dropped) and
  // stands both arenas up again (structures.js restore), so the next summons breaks them as the first did
  function fight(boss) {
    reset(); const u = callBoss(g, boss); if (!u) return false;
    g.S.bed = { x: u.at.x, z: u.at.z + 6 }; R.place = ARENAS[boss]; return true;
  }
  function reset() {
    T.arrival = null; T.calling = null; P.focus = null;
    if (T.boss && !T.boss.dead) T.end();
    for (const c of [...C.list]) if (c.boss || c.summoned) C.remove(c);
    T.boss = null; dropEnd(T); T.fell = false; T.away = false; T.healBar(false); T.tiredBar(false); T.calm(); T.bar.classList.add('hidden'); bossAura(null);
    const st = T.st; st.down = {}; st.paid = {}; delete st.fight;
    for (const id of LEFT_BEHIND) { const n = inv.count(id); if (n) inv.take(id, n); }
    for (const d of [...g.pickups.drops]) if (d.extra?.auto) g.pickups.take(d);
    restore(); weather(); fill(); Object.assign(R, { boss: null, last: null, kill: null, log: [], hits: [] }); return true;
  }
  // (a site still coming down is let fall the rest of the way at once, then stood up)
  function restore() {
    const S = g.structures; let n = 0;
    for (const k of Object.values(ARENAS)) { const Ru = S.ruins?.[k]; if (!Ru?.broken) continue; const i = S.falling?.indexOf(Ru) ?? -1; if (i >= 0) { S.falling.splice(i, 1); S.settle(Ru); }
      if (S.restore(k)) { delete T.st.broken?.[k]; n++; } }
    return n;
  }
  const fighting = () => !!T.calling || !!T.arrival || (!!T.boss && !T.boss.dead);

  // ---- the world: time of day held (or running), the weather, slow motion, the creatures held still
  function weather() { setWeather(A.weather || null); snapWeather(); }
  function clock() { g.S.timeScale = A.hour < 0 ? 1 : 0; if (A.hour >= 0) g.S.time = hourT(A.hour); }
  function applyAll() { setTimeBase(A.slow); C.hold = A.freeze; g.S.peaceful = !A.wild; P.stats.god = false; read.classList.toggle('hidden', !A.read); clock(); }
  // spawn: A.n of A.kind A.dist metres in front of you, side by side
  function spawn() {
    const Ty = TYPES[A.kind], out = [];
    for (let i = 0; i < A.n; i++) {
      const o = { level: A.level, aware: A.aware }; if (AGED[A.kind]) { if (A.age >= 0) o.age = A.age; if (A.look >= 0) o.look = A.look; }
      const c = spawnAhead(g, A.kind, A.dist, o, (i - (A.n - 1) / 2) * Math.max(1.8, Ty.r * 3)); if (A.aware) c.state = Ty.passive ? 'flee' : 'chase'; out.push(c);
    }
    return out;
  }

  // ---- what each blow did: the creatures' hurt and the blows that land on you, wrapped to be read (nothing changed)
  const hurt0 = C.hurt.bind(C);
  C.hurt = (c, list, from, opts = {}) => {
    const dead = c.dead, reeling = c.staggerT > 0, n = hurt0(c, list, from, opts); if (dead) return n;   // (reeling: struck while staggered by a parry, for double)
    // (not yours: Zeus's bolt, or a boss's blow that caught it, creatures.js caught)
    const mine = from === P.pos || !!opts.ranged; if (!mine) { if (n > 0 && from) log(`${opts.by ? `${opts.by.T.name}${opts.by.move ? ` (${opts.by.move.k})` : ''}` : 'Lightning'} → ${c.T.name}: <strong>${n.toFixed(1)}</strong>${c.dead ? ' · killed' : ''}`, 'out'); return n; }
    const k = opts.k ?? 1, parts = list.map(([v, kind]) => `${Math.round(v * k)} ${kind}${c.T.weak?.includes(kind) ? ' ×1.5' : c.T.resist?.includes(kind) ? ' ×0.5' : ''}`).join(' + ');
    c._t0 ??= R.clock; c._blows = (c._blows || 0) + 1; R.last = c; R.hits.push({ t: R.clock, n });
    log(`${opts.ranged ? 'Arrow' : g.held()?.name ?? 'Fist'} → ${c.T.name}: <strong>${n.toFixed(1)}</strong> (${parts}${reeling ? ', staggered ×2' : ''})${c.dead ? ' · killed' : ''}`, 'out');
    if (c.dead) R.kill = { name: c.T.name + (c.level ? ' ' + '★'.repeat(c.level) : ''), secs: R.clock - c._t0, blows: c._blows };
    return n;
  };
  const hit0 = g.combat.hitPlayer.bind(g.combat);
  // (a blow met on the guard: parried, and whether it staggered, or blocked, and what got through)
  g.combat.hitPlayer = (c, d, o) => { const g0 = g.combat.lastGuard, r = hit0(c, d, o), gd = g.combat.lastGuard !== g0 ? g.combat.lastGuard : null, how = gd ? (gd.parry ? `parried${c.staggerT > 0 ? ', staggered' : ''}` : 'blocked') : '';
    log(`${c.T?.name ?? 'Zeus\'s bolt'}${c.move ? ` (${c.move.k})` : o?.from && c.T?.name ? ' (thrown)' : ''} → you: ${typeof r === 'number' ? `<strong>${r.toFixed(1)}</strong> ${d[2]}${how ? ` (${how})` : ''}${A.god ? ' (god mode)' : ''}` : how || r}`, 'in'); return r; };
  const dmg0 = P.stats.damage.bind(P.stats); P.stats.damage = (n) => { if (!A.god) dmg0(n); };
  function log(html, cls) { R.log.unshift({ html, cls, t: R.clock }); R.log.length = Math.min(R.log.length, 8); }
  // (frozen: nothing comes of the boss's storm or its waves of help either)
  const storm0 = T.storm.bind(T), help0 = T.help.bind(T);
  T.storm = (dt) => { if (!A.freeze) storm0(dt); }; T.help = (c) => { if (A.freeze) { T.helperT = 1; return; } help0(c); };
  // (fallen: your pack stays on you, no grave; lifted up again as you were, skills and food as the arena has them)
  g.graves.fall = () => {};
  const revive0 = P.revive.bind(P); P.revive = (x, z) => { revive0(x, z); skills(A.skill); fill(); };

  // ---- the target (the boss, else what you last struck, else the nearest) and the readouts
  function target() {
    const B = T.boss; if (B && !B.dead) return B; if (R.last && !R.last.dead && !R.last.gone) return R.last;
    let best = null, bd = 40; for (const c of C.list) { if (c.dead) continue; const d = c.pos.distanceTo(P.pos); if (d < bd) { bd = d; best = c; } } return best;
  }
  const dps = () => { const t0 = R.clock - 10; R.hits = R.hits.filter((h) => h.t > t0); if (!R.hits.length) return 0; return R.hits.reduce((s, h) => s + h.n, 0) / Math.max(1, Math.min(10, R.clock - R.hits[0].t + 0.5)); };
  const nameOf = (c) => `${c.T.name}${c.level ? ' ' + '★'.repeat(c.level) : ''}`;
  const into = (c) => (c?.boss && R.boss === c ? R.clock - R.bossT : c?._t0 !== undefined ? R.clock - c._t0 : null);
  const read = document.createElement('div'); read.id = 'arenaRead'; document.body.appendChild(read);
  function drawRead() {
    const c = target(), S = P.stats, held = g.held(), left = inv.slots.find((s) => s?.worn === 'left'), D = dps(), secs = into(c);
    const tgt = c ? `<b>${nameOf(c)}</b> ${c.state}${c.move ? ` · ${c.move.k}` : ''}${c.enraged ? ' · enraged' : ''}${c.tired > 0 ? ' · spent' : ''}<div class="hp"><i style="width:${(c.hp / c.max) * 100}%"></i></div>${c.hp.toFixed(0)} / ${c.max.toFixed(0)}${secs !== null ? ` · ${mmss(secs)} in` : ''}${D > 0 ? ` · ≈ ${Math.ceil(c.hp / D)} s to kill` : ''}` : '<b>No target</b> <span>spawn one from the panel</span>';
    read.innerHTML = `${tgt}<br><b>You</b> ${S.health.toFixed(0)}/${S.maxHealth.toFixed(0)} · stamina ${S.stamina.toFixed(0)}/${S.maxStamina.toFixed(0)} · armour ${g.armor()}<br>${held?.name ?? 'Bare hands'}${left ? ' + ' + ITEMS[left.id].name : ''}
      <br><b>DPS</b> ${D.toFixed(1)} (10 s)${R.kill ? ` · <b>Kill</b> ${R.kill.name} in ${R.kill.secs.toFixed(1)} s, ${R.kill.blows} blows` : ''}
      <div class="log">${R.log.slice(0, 4).map((l) => `<div class="${l.cls}">${l.html}</div>`).join('')}</div><div class="key">Panel: \` or F2${A.god ? ' · god mode' : ''}${A.stamina ? ' · endless stamina' : ''}${A.freeze ? ' · AI frozen' : ''}${A.slow < 1 ? ` · ×${A.slow}` : ''}</div>`;
  }

  // ---- hit boxes and ranges: each creature's body (white) and how far its blow reaches (red: inside it, facing you, it
  // can hit you), the boss's move in hand (orange), and your own swing (gold: what's inside it, in front, you strike)
  const RING = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 49 }, (_, i) => new THREE.Vector3(Math.sin((i / 48) * 6.2832), 0, Math.cos((i / 48) * 6.2832))));
  const ARC = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), ...Array.from({ length: 17 }, (_, i) => { const a = -1.1 + (i / 16) * 2.2; return new THREE.Vector3(Math.sin(a), 0, Math.cos(a)); }), new THREE.Vector3()]);
  const lineMat = (color) => new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.85, depthTest: false, fog: false });
  const MAT = { body: lineMat(0xffffff), reach: lineMat(0xff4a3a), move: lineMat(0xffa040), hero: lineMat(0xffd36a) }, pool = [], arc = new THREE.Line(ARC, MAT.hero);
  arc.frustumCulled = false; arc.renderOrder = 999; arc.visible = false; scene.add(arc);
  function boxes() {
    let n = 0; const ring = (x, y, z, r, mat) => { let l = pool[n++]; if (!l) { l = new THREE.Line(RING, mat); l.frustumCulled = false; l.renderOrder = 999; scene.add(l); pool.push(l); } l.material = mat; l.position.set(x, y + 0.15, z); l.scale.setScalar(Math.max(0.05, r)); l.visible = true; };
    if (A.boxes) {
      for (const c of C.list) { if (c.dead || c.pos.distanceTo(P.pos) > 60) continue; const Ty = c.T, f = { x: Math.sin(c.yaw), z: Math.cos(c.yaw) };
        if (Ty.body) for (const t of [Ty.body[0], (Ty.body[0] + Ty.body[1]) / 2, Ty.body[1]]) ring(c.pos.x + f.x * t, c.pos.y, c.pos.z + f.z * t, Ty.r, MAT.body); else ring(c.pos.x, c.pos.y, c.pos.z, Ty.r, MAT.body);
        if (Ty.reach) ring(c.pos.x, c.pos.y, c.pos.z, Ty.reach + Ty.r + 0.6, MAT.reach);
        const m = c.move?.k; if (m === 'sweep') ring(c.pos.x, c.pos.y, c.pos.z, MOVE.sweep.reach, MAT.move); else if (m === 'slam') ring(c.pos.x + f.x * MOVE.slam.ahead, c.pos.y, c.pos.z + f.z * MOVE.slam.ahead, MOVE.slam.core, MAT.move); else if (m === 'roar') ring(c.pos.x, c.pos.y, c.pos.z, MOVE.roar.r, MAT.move); else if (m === 'sting') ring(c.pos.x, c.pos.y, c.pos.z, 14, MAT.move); }
      const held = g.held(); arc.visible = !g.bow(); arc.position.set(P.pos.x, P.pos.y + 0.15, P.pos.z); arc.rotation.y = P.yaw; arc.scale.setScalar(REACH[held?.skill] ?? (held ? 2.1 : 1.7));
    } else arc.visible = false;
    for (let i = n; i < pool.length; i++) pool[i].visible = false;
  }

  // ---- every frame (after the game's own update): food kept fresh, gear unworn, stamina topped up if asked, the caves'
  // giants kept at home, the readouts
  const up0 = g.update; g.update = (dt, t) => { up0(dt, t); tick(dt); };
  function tick(dt) {
    R.clock += dt; const S = P.stats;
    for (const f of S.food) f.t = f.def.duration; if (A.stamina) S.stamina = S.maxStamina;
    for (const s of inv.slots) if (s?.dur !== undefined && ITEMS[s.id].dur) s.dur = ITEMS[s.id].dur;
    SITES.caves.forEach((_, i) => { T.st.guards[i] = g.S.day; });
    C.hold = A.freeze; if (T.boss && T.boss !== R.boss) { R.boss = T.boss; R.bossT = R.clock; }
    boxes(); if ((R.readT -= dt) <= 0 && A.read) { R.readT = 0.2; drawRead(); }
    if (R.open && (R.stateT -= dt) <= 0) { R.stateT = 0.5; drawState(); }
  }

  // ---- the panel
  const el = document.createElement('div'); el.id = 'arenaPanel'; el.className = 'hidden';
  const sect = (t, body) => `<section><p class="psub">${t}</p>${body}</section>`, tog = (k, name, note = '') => `<div class="set"><span>${name}${note ? ` <small>${note}</small>` : ''}</span><button class="btn small" data-t="${k}"></button></div>`;
  const opts = (list, v) => list.map(([k, n]) => `<option value="${k}"${String(k) === String(v) ? ' selected' : ''}>${n}</option>`).join('');
  const seg = (id, list) => `<div class="seg" id="${id}">${list.map(([v, l]) => `<button data-v="${v}">${l}</button>`).join('')}</div>`;
  const kinds = Object.entries(TYPES).filter(([, t]) => !t.boss).map(([k, t]) => [k, t.name]), hands = Object.values(ITEMS).filter((d) => d.type === 'weapon' || d.type === 'tool').map((d) => [d.id, d.name]);
  el.innerHTML = `<div class="pnl"><h2>The Arena</h2><button class="xbtn" id="arX" title="Close (\` or Esc)">${icon('close')}</button><div class="pbody">
    ${sect('Notes', `<textarea id="arNote" placeholder="What felt wrong, or right? Enter keeps it and takes you back to the fight (Shift+Enter: a new line). What you're fighting, with what and how far in are kept with it."></textarea>
      <div class="row"><button class="btn small" id="arSave">Keep the note</button><button class="btn small ghost" id="arCopy">Copy all notes</button><button class="btn small ghost" id="arWipe">Clear</button></div><div class="alist" id="arNotes"></div>`)}
    ${sect('Bosses', `<div class="row"><button class="btn small" data-boss="minotaur">Fight the Minotaur</button><button class="btn small" data-boss="chimera">Fight the Chimera</button></div>
      <div class="row"><button class="btn small ghost" id="arReset">Reset the fight</button><button class="btn small ghost" id="arRestore">Restore the arenas</button></div><p class="state" id="arFight"></p>
      <p class="hint">Takes you to the altar and lays the tribute: the storm, the fall of its arena, its dead and its end, as in the trial. A fight again resets the last and stands its arena up first.</p>`)}
    ${sect('Creatures', `<div class="row"><select id="arKind">${opts(kinds, A.kind)}</select><select id="arLvl">${opts([[0, 'Level 0'], [1, '★'], [2, '★★']], A.level)}</select></div>
      <div class="row"><select id="arAge"></select><select id="arLook">${opts([[-1, 'Any look'], ...[0, 1, 2, 3, 4, 5].map((i) => [i, `Look ${i + 1}`])], A.look)}</select></div>
      <div class="set"><span>How many</span>${seg('arN', [[1, '1'], [2, '2'], [3, '3'], [5, '5']])}</div>
      <div class="set"><span>Distance <b id="arDistV"></b></span><input type="range" id="arDist" min="3" max="40" step="1"></div>
      ${tog('aware', 'Aware at once', 'no sneak attack')}
      <div class="row"><button class="btn small" id="arSpawn">Spawn in front</button><button class="btn small ghost" id="arKill">Strike all down</button><button class="btn small ghost" id="arClear">Remove all</button></div>`)}
    ${sect('Gear', `<div class="row"><select id="arHand">${opts([['', 'Bare hands'], ...hands], A.hand)}</select><select id="arLeft">${opts([['', 'No shield'], ...Object.values(ITEMS).filter((d) => d.type === 'shield').map((d) => [d.id, d.name])], A.left)}</select></div>
      <div class="row"><select id="arArrow">${opts(Object.values(ITEMS).filter((d) => d.type === 'ammo').map((d) => [d.id, d.name]), A.arrow)}</select><button class="btn small ghost" id="arKit">Refill the kit</button></div>
      <div class="set"><span>Armour</span>${seg('arSet', Object.entries(SET_NAME))}</div>`)}
    ${sect('The hero', `${tog('god', 'God mode', 'blows land, nothing is lost')}${tog('stamina', 'Endless stamina')}
      <div class="set"><span>Skills <b id="arSkillV"></b> <small>damage, stamina, draw</small></span><input type="range" id="arSkill" min="1" max="100" step="1"></div>
      <div class="row"><button class="btn small ghost" id="arHeal">Full heal</button></div>`)}
    ${sect('The world', `${tog('freeze', 'Peaceful AI', 'everything stands still')}${tog('wild', 'Wild spawns', 'the island\'s own creatures come')}
      <div class="set"><span>Speed</span>${seg('arSlow', [[0.25, '×¼'], [0.5, '×½'], [1, '×1']])}</div>
      <div class="set"><span>Time</span>${seg('arHour', HOURS.map(([h, n]) => [h, n]))}</div>
      <div class="set"><span>Weather</span>${seg('arW', WEATHERS.slice(0, 7))}</div>
      ${tog('boxes', 'Hit boxes and ranges')}${tog('read', 'Readouts')}${tog('hold', 'Hold the fight while this is open')}
      <div class="row">${[['meadow', 'Meadow'], ['forest', 'Forest'], ['labyrinth', 'Labyrinth'], ['shrine', 'Chimera\'s shrine']].map(([k, n]) => `<button class="btn small ghost" data-go="${k}">${n}</button>`).join('')}<button class="btn small ghost" id="arDev">Dev tools</button></div>`)}
  </div></div>`;
  document.body.appendChild(el);
  const $ = (s) => el.querySelector(s);
  function drawAge() { const a = AGED[A.kind]; $('#arAge').innerHTML = opts([[-1, a ? 'Any age' : 'One age only'], ...(a || []).map((n, i) => [i, n])], a ? A.age : -1); $('#arAge').disabled = $('#arLook').disabled = !a; }
  function drawState() {
    const B = T.boss, ru = (k) => (g.structures.ruins?.[k]?.broken ? 'broken' : 'standing');
    $('#arFight').innerHTML = (T.calling || T.arrival ? `<b>${T.calling || T.arrival?.u.boss}</b> is coming…` : B && !B.dead ? `<b>${B.T.name}</b> ${B.hp.toFixed(0)} / ${B.max}${B.enraged ? ', enraged' : ''}${T.away ? ', you are out of the arena' : ''} · ${mmss(R.clock - R.bossT)} · help ${T.waves || 0}` : T.dying ? 'Zeus takes the body…' : 'No fight on.')
      + `<br>Labyrinth ${ru('labyrinth')} · Shrine ${ru('chimera')}`;
  }
  function drawNotes() { $('#arNotes').innerHTML = arenaNotes.all().slice().reverse().map((n) => `<p><span>${n.text.replace(/</g, '&lt;')}<small>${arenaNotes.about(n)} · ${arenaNotes.kit(n)}</small></span><button data-del="${n.id}" title="Forget this note">✕</button></p>`).join('') || '<p><span>No notes yet.</span></p>'; }
  function sync() {
    el.querySelectorAll('[data-t]').forEach((b) => { const on = A[b.dataset.t]; b.textContent = on ? 'On' : 'Off'; b.classList.toggle('ghost', !on); });
    for (const [id, v] of [['#arN', A.n], ['#arSlow', A.slow], ['#arHour', A.hour], ['#arW', A.weather], ['#arSet', A.set]]) el.querySelectorAll(id + ' button').forEach((b) => b.classList.toggle('on', b.dataset.v === String(v)));
    $('#arDist').value = A.dist; $('#arDistV').textContent = `${A.dist} m`; $('#arSkill').value = A.skill; $('#arSkillV').textContent = A.skill;
    $('#arHand').value = g.held()?.id ?? ''; $('#arLeft').value = inv.slots.find((s) => s?.worn === 'left' && ITEMS[s.id].type === 'shield')?.id ?? '';
    drawAge(); drawState(); drawNotes();
  }
  function show(on) {
    if (on === R.open) return; R.open = on; el.classList.toggle('hidden', !on);
    if (on) { input.uiOpen = true; unlock(); if (A.hold && !g.paused) { g.paused = true; R.held = true; } sync(); $('#arNote').focus(); }   // (the note box ready to type in)
    else { if (R.held) { g.paused = false; R.held = false; } input.uiOpen = !!(g.hud.open || g.map?.open); if (!input.uiOpen) lock(); document.activeElement?.blur?.(); }
  }
  // the panel's key (\` or F2: neither is the game's); while it's open the game doesn't hear what's typed in it
  addEventListener('keydown', (e) => {
    if (e.code === 'Backquote' || e.code === 'F2') { e.preventDefault(); e.stopPropagation(); if (R.open || !g.paused) show(!R.open); return; }
    if (!R.open) return; e.stopPropagation();
    if (e.code === 'Escape') { e.preventDefault(); show(false); } else if (e.code === 'Enter' && e.target === $('#arNote') && !e.shiftKey) { e.preventDefault(); if (note($('#arNote').value)) show(false); }
  }, true);
  function set(k, v) { A[k] = v; keep(); applyAll(); sync(); }
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.t) { set(b.dataset.t, !A[b.dataset.t]); if (b.dataset.t === 'stamina' || b.dataset.t === 'god') fill(); return; }
    if (b.dataset.boss) { show(false); fight(b.dataset.boss); return; }
    if (b.dataset.go) { show(false); go(b.dataset.go); return; }
    if (b.dataset.del) { arenaNotes.remove(b.dataset.del); drawNotes(); return; }
    const sg = b.closest('.seg'); if (sg && b.dataset.v !== undefined) {
      const v = b.dataset.v, k = { arN: 'n', arSlow: 'slow', arHour: 'hour', arW: 'weather', arSet: 'set' }[sg.id]; set(k, k === 'weather' || k === 'set' ? v : +v);
      if (k === 'weather') weather(); if (k === 'set') { quiet(() => wear(A.set)); fill(); } }
  });
  $('#arX').onclick = () => show(false);
  $('#arReset').onclick = () => { reset(); toast('The fight is reset: both arenas stand again'); sync(); };
  $('#arRestore').onclick = () => { if (fighting()) { toast('A fight is on: reset it first'); return; } toast(restore() ? 'The arenas stand again' : 'Both arenas are standing'); sync(); };
  $('#arSpawn').onclick = () => { show(false); spawn(); };
  $('#arKill').onclick = () => { toast(`${strikeDown(g)} creatures struck down`); };
  $('#arClear').onclick = () => { for (const c of [...C.list]) if (!c.boss && !c.summoned) C.remove(c); R.last = null; };
  $('#arKit').onclick = () => { kit(); fill(); sync(); };
  $('#arHeal').onclick = () => { fill(); toast('Healed'); };
  $('#arDev').onclick = () => { show(false); g.pause(true); g.devMenu.open(); };
  $('#arSave').onclick = () => note($('#arNote').value);
  $('#arCopy').onclick = () => copyNotes().then((ok) => toast(ok ? `${arenaNotes.all().length} notes copied: paste them to us` : 'Could not copy: the notes are in the browser\'s console (F12)'));
  $('#arWipe').onclick = () => { if (arenaNotes.all().length && confirm('Forget every arena note?')) { arenaNotes.clear(); drawNotes(); } };
  $('#arKind').onchange = (e) => { A.kind = e.target.value; keep(); drawAge(); };
  $('#arLvl').onchange = (e) => { A.level = +e.target.value; keep(); };
  $('#arAge').onchange = (e) => { A.age = +e.target.value; keep(); };
  $('#arLook').onchange = (e) => { A.look = +e.target.value; keep(); };
  $('#arDist').oninput = (e) => { A.dist = +e.target.value; keep(); $('#arDistV').textContent = `${A.dist} m`; };
  $('#arSkill').oninput = (e) => { A.skill = +e.target.value; keep(); skills(A.skill); $('#arSkillV').textContent = A.skill; };
  $('#arHand').onchange = (e) => { A.hand = e.target.value; keep(); wield(A.hand); sync(); };
  $('#arLeft').onchange = (e) => { A.left = e.target.value; keep(); if (A.left) wield(A.left); else unleft(); sync(); };
  $('#arArrow').onchange = (e) => { A.arrow = e.target.value; keep(); arrows(A.arrow); };

  // ---- notes: kept with what's being fought, in what, how far in and with what on
  function note(text) {
    if (!text?.trim()) return null; const c = target(), left = inv.slots.find((s) => s?.worn === 'left'), secs = into(c);
    const n = arenaNotes.add(text, { vs: c ? `${nameOf(c)}${c.young ? ' (young)' : ''} at ${Math.round((c.hp / c.max) * 100)}%${c.move ? `, ${c.move.k}` : ''}${c.enraged ? ', enraged' : ''}` : 'nothing',
      into: secs !== null ? `${mmss(secs)} into the fight` : '', gear: [g.held()?.name ?? 'Bare hands', left && ITEMS[left.id].name].filter(Boolean).join(' + '), armour: SET_NAME[A.set], skills: A.skill, place: R.place,
      flags: [A.god && 'god mode', A.stamina && 'endless stamina', A.freeze && 'AI frozen', A.slow < 1 && `speed ×${A.slow}`].filter(Boolean) });
    if (R.open) { $('#arNote').value = ''; drawNotes(); } toast('Note kept'); return n;
  }
  async function copyNotes() {
    const text = arenaNotes.text(); try { await navigator.clipboard.writeText(text); return true; } catch { /* the old way below */ }
    const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* nothing */ } ta.remove(); if (!ok) console.log(text); return ok;
  }

  // ---- the start: a fresh trial, the owl's say all heard (she never comes), no guided steps, the hero in the kit at
  // the meadow's glade, the pause menu's Save and New Game left out (Return to the Main Menu leaves for the dev page)
  g.owl.st.done = Object.keys(TOPICS); g.owl.st.queue = []; g.owl.st.met = true; g.owl.want = () => {}; g.owl.hint = () => {};
  g.guide?.set(false); g.structures.keep = true;
  const look = savedLook(); if (look) P.hero.setLook(look);
  for (const id of ['pSave', 'pNew']) document.getElementById(id)?.classList.add('hidden');
  const back = document.getElementById('pMain'); if (back) { back.textContent = 'Leave the arena'; back.onclick = () => { g.leaving = true; location.href = new URL('dev/', location.href).href; }; }
  for (const k of ['labyrinth', 'chimera']) T.st.revealed[k] = true;
  kit(); skills(A.skill); fill(); applyAll(); weather(); go('meadow');
  setTimeout(() => toast('The arena: <b>`</b> or <b>F2</b> opens its panel (creatures, bosses, gear, notes)'), 1500);
  g.arena = { A, R, kit, fill, skills, wear, wield, fight, reset, restore, spawn, go, places, note, copyNotes, notes: arenaNotes, show, set, target, dps, fighting };
  return g.arena;
}
