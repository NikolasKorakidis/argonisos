// Wildlife and monsters. Stats come from the data table (speeds converted from ft/s). Creatures spawn out of sight
// around the player by biome and time of day, never close to a workbench, and fade away when you leave them far
// behind. Levels 0-2 (shown as owls over the name) add 25% health, damage and drops each.
//   passive: wander and graze, bolt when you come close or hurt them
//   aggressive: attack when you come close (hogs) or as soon as they see you (dryads, giants, skeletons)
//   Hogs and dryadlings won't come near a fire, and a hog keeps clear of the torch in your hand too, until you hit it (or
//   one of its family): then it fights on through fire and torch until the fight is over. A dryadling backs away from
//   your torch the first time it sees it in a fight, then pays it no mind; a dryad isn't afraid of fire at all.
//   Every blow is the attacker's clip played whole: it lands when the clip's strike does (models.js BLOWS), and only if
//   you're still within reach and in front of it then; the last moments of a swing go where it was aimed, so stepping
//   aside, backing off or rolling out of a wind-up you've read works. A dryad's thorns likewise leave her hand as her throw
//   lets go (combat.js throwAt).
//   Families: one hog spawn in four is a sow with one to three piglets, one deer in three a doe with her fawn. The young
//   keep to their mother's side, and the family acts as one: alarmed, fleeing or charging together.
import * as THREE from 'three';
import { heightAt, biomeWeights } from '../world/gen.js';
import { groundAt } from '../world/groundcut.js';
const QUAD = new Set(['deer', 'fox', 'rabbit', 'hog', 'chimera']);   // bodies that tilt with the ground
import { makeBody, preloadBodies, SWIFT } from './models.js';
import { Nav } from './nav.js';
import { burst, dust, addShake } from '../render/fx.js';
import { splatter } from '../player/hero-look.js';
import { goreOf, killFx, killCloud } from '../render/killfx.js';
import { spawn } from '../render/emit.js';
import { stepFx, clawFx, fallFx } from '../render/bossblows.js';
import { camera } from '../render/core.js';
import { stormWallDepth } from '../world/stormwall.js';
import { SPECIES } from '../world/flora.js';
import { waterAt } from '../world/river.js';
import { glance } from '../game/stone.js';
import { chimeraHurt, chimeraTake, headAt, chimeraWard } from '../game/chimera-fight.js';
import { deadAt, DEAD } from '../world/dead-form.js';
import { burntAt } from '../world/lair-form.js';
import { LAB_R } from '../world/maze.js';
import { icon } from '../ui/icons.js';
import { rr, angDiff, clamp } from '../util/math.js';

const FT = 0.3048, ri = (a, b) => Math.floor(rr(a, b + 1));
// how long before a blow lands the attacker stops turning after you (a heavy one a little sooner): long enough to see it
// coming and step out of the way
const COMMIT = 0.3;
// A blow parried (combat.js hitPlayer), Valheim's way: the one that struck is thrown back push metres and reels for secs,
// open, unable to strike, and every blow it takes meanwhile does k times the damage (heavy: a giant, thrown back less)
const _dz = new THREE.Vector3(), _dv = new THREE.Vector3();   // (dazed)
export const STAGGER = { secs: 1.8, push: 0.8, heavyPush: 0.4, k: 2 };
// flee: how far an animal notices you and bolts, in metres (a deer from 18 m, as in Valheim, so that the bow and
// sneaking are how you get one: senseK). drops: [item, min, max, chance]. fearFire: keeps out of the firelight (a lit fire within 7 m, or your lit torch);
// fury: once you hurt it, or its family, it fights through fire until the fight is over (c.angered); torchShy: your torch
// is no fire to it, but at its first sight of it in a fight it backs off that many seconds (c.torchSeen). (Patch 25, the
// Greek reviewer: the deer's health 10-14 → 50-65, the hog's since Patch 21, so a deer takes as many blows as a hog; a fawn,
// YOUNG_K, and a stag, by level, keep their shares of it. The tester, 22 Dec: hares a quarter faster, and off from a quarter
// further away; hogs a quarter tougher and hitting a quarter harder.)
export const TYPES = {
  rabbit: { name: 'Rabbit', hp: [3, 5], speed: [3.75 * FT, 18.75 * FT], passive: true, flee: 10, r: 0.3, h: 0.6, hops: true, mob: [1, 3], drops: [['rawMeat', 1, 1, 1], ['leather', 1, 1, 0.5], ['sharpBone', 1, 1, 0.2]] },
  fox: { name: 'Fox', hp: [7, 9], speed: [8 * FT, 20 * FT], passive: true, flee: 10, r: 0.4, h: 0.6, mob: [1, 2], drops: [['rawMeat', 1, 2, 1], ['foxHide', 1, 2, 0.5], ['sharpBone', 1, 1, 0.2]] },
  deer: { name: 'Deer', hp: [50, 65], speed: [5 * FT, 25 * FT], passive: true, flee: 18, r: 0.6, h: 1.4, mob: [1, 2], drops: [['rawMeat', 3, 4, 1], ['leather', 4, 4, 1], ['sharpBone', 1, 2, 0.2], ['deerHide', 1, 2, 1]] },
  hog: { name: 'Hog', hp: [63, 81], speed: [8 * FT, 25 * FT], aggro: 10 * FT, retaliate: true, dmg: [10, 15, 'pierce'], reach: 1.6, fearFire: true, fury: true, r: 0.6, h: 0.9, mob: [1, 3], drops: [['rawMeat', 1, 3, 1], ['leather', 3, 3, 1], ['sharpBone', 1, 1, 0.2]] },
  dryadling: { name: 'Dryadling', hp: [15, 25], speed: [3 * FT, 15 * FT], sight: 18, dmg: [4, 6, 'slash'], reach: 1.4, fearFire: true, torchShy: 2, r: 0.35, h: 1.1, mob: [1, 3], weak: ['fire'], resist: ['poison'], drops: [['resin', 1, 2, 1], ['wood', 2, 4, 0.5]], blood: 0x6a8a3a },
  dryad: { name: 'Dryad', hp: [36, 44], block: 14, speed: [5 * FT, 12 * FT], sight: 24, dmg: [6, 8, 'slash'], ranged: { dmg: [4, 6, 'pierce'], range: 16, every: 4.5 }, reach: 1.7, r: 0.45, h: 2, mob: [2, 4], weak: ['fire'], resist: ['poison'], drops: [['resin', 1, 4, 1], ['wood', 2, 4, 1], ['dryadHeart', 1, 1, 0.2]], blood: 0x6a8a3a },
  giant: { name: 'Giant', hp: [550, 650], speed: [4 * FT, 18 * FT], sight: 30, dmg: [50, 70, 'blunt'], reach: 3.6, r: 1.2, h: 6, mob: [1, 1], weak: ['pierce'], resist: ['blunt'], heavy: true, drops: [['log', 1, 2, 1], ['stone', 2, 4, 1], ['giantHide', 1, 2, 1]], thunder: 'big' },
  skeleton: { name: 'Skeleton', hp: [35, 55], block: 20, guard: 0.7, smart: true, speed: [6 * FT, 15 * FT], sight: 26, dmg: [20, 30, 'slash'], reach: 1.8, r: 0.4, h: 1.9, mob: [1, 3], weak: ['blunt'], resist: ['pierce', 'poison'], drops: [['sharpBone', 3, 5, 1]], blood: 0xd9cdb0,
    risen: { hp: 0.8, dmg: 0.6, pace: [0.55, 0.75] } },
  // a skeleton with a bow (bow: its arrows' damage, how far it shoots, the range it keeps, the seconds between shots); no
  // shield, and in close it strikes with the bow
  skeletonArcher: { name: 'Skeleton Archer', hp: [30, 45], smart: true, speed: [6 * FT, 14 * FT], sight: 30, bow: { dmg: [14, 20, 'pierce'], range: 24, keep: [8, 17], every: 3.2 }, dmg: [8, 12, 'blunt'], reach: 1.5, r: 0.4, h: 1.9, mob: [1, 2], weak: ['blunt'], resist: ['pierce', 'poison'], drops: [['sharpBone', 2, 4, 1]], blood: 0xd9cdb0 },
};
// The dead who think (smart: the skeletons), Valheim's way (its skeletons and draugr). They find their way round what
// stands (nav.js: a flow to you while they hunt you, a path anywhere else), keep a body's width from one another, and:
//   notice you by sight (in their field of view, view, within their sight, nothing solid between: sightLine) or by what
//   they hear (NOISE: how far your walking, running, sneaking and fighting carry), go to look where a noise came from,
//   and once they've seen you cry out and rouse the others of their kind within call metres;
//   hunt you while they see you, and for lose seconds after (round a corner after you); then go to where they last saw
//   you (and on a little the way you were going), look about there for search seconds, and go back to their post;
//   at their post stand watch (post.yaw), or walk their round (post.patrol), or wander about it;
//   fight simply and the same way every time, so each blow can be read and timed (the user, 2 Dec: "way too
//   unpredictable"): in turns, two at most (three, of five or more) pressing you at once (engage), each taking a turn
//   of turn blows and then standing back rest seconds if another is waiting; the others hold a ring ring metres out,
//   drifting slowly round it one way (drift, rad/s), facing you. One whose turn it is walks straight at you, stops at
//   striking distance, winds up (its BLOWS tense hold and cry), strikes, and recovers: cycle seconds from one blow to
//   the next, standing its ground, open for open seconds after its swing and then its shield raised (guard), which
//   then takes every blow from in front (none from behind, none while it swings). It steps back only if you're right
//   on top of it. A heavy blow on its shield breaks its guard and it reels.
const SMART = { view: 1.9, lose: 4.5, call: 22, search: [5, 8], turn: 2, rest: 2.3, cycle: 2, open: 0.5, ring: 5.5, drift: 0.12 };
// Everything but the bosses strikes half as often again as it did (HASTE; the user, 22 Dec: "all the enemies, the regular
// enemies… 50% faster"): most of it off the wait between blows, a little off the blow itself (SWIFT, models.js), whose
// wind-up must still be long enough to read
const HASTE = 1.5;
// How far you are heard, in metres: walking, sprinting, sneaking (less again the better you sneak), and fighting (a
// swing, a blow struck or met on your guard)
const NOISE = { walk: 8, sprint: 18, sneak: 2.5, fight: 16 };
const SEE_BLOCK = (k) => !k.low;   // (what hides you: anything standing, not the rubble underfoot)
// An archer's arrow: its speed (m/s), the pull of the ground on it, how long it flies; a dark shaft with a pale head and
// fletching, a little bright so it can be seen coming
const ARROW = { v: 24, grav: 7, life: 3 };
let arrowGeo = null; const arrowMat = new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 0.8, emissive: 0x2a2018, emissiveIntensity: 0.6 });
function makeArrow() {
  if (!arrowGeo) { const fl = new THREE.BoxGeometry(0.004, 0.05, 0.12).translate(0, 0, -0.3), parts = [new THREE.CylinderGeometry(0.012, 0.012, 0.72, 4).rotateX(Math.PI / 2), new THREE.ConeGeometry(0.03, 0.09, 4).rotateX(Math.PI / 2).translate(0, 0, 0.4), fl, fl.clone().rotateZ(Math.PI / 2)], pos = [], idx = []; let o = 0;
    for (const q of parts) { const a = q.attributes.position.array; for (let i = 0; i < a.length; i++) pos.push(a[i]); for (const i of q.index.array) idx.push(i + o); o += a.length / 3; q.dispose(); }
    arrowGeo = new THREE.BufferGeometry(); arrowGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); arrowGeo.setIndex(idx); arrowGeo.computeVertexNormals(); }
  const m = new THREE.Mesh(arrowGeo, arrowMat); m.castShadow = true; m.userData.nearShadow = true; return m;
}
// The dead a boss calls up (risen: summoned ones of a kind that has it): the Labyrinth's long dead, frailer and slower than
// Valtos's (hp, dmg: shares of the kind's; pace: each one's own share of its pace, so they come on unevenly). They claw
// up out of the ground over RISE seconds; at most ENGAGE of them come at you at once while the rest circle you a few
// metres out (HOLD), waiting their turn, and none while the boss is charging; each waits a while between its blows (GAP).
const RISE = 1.5, ENGAGE = 2, HOLD = [4.5, 6.5], GAP = [1.1, 2.1];
// A giant boss's body: how fast it turns walking and standing (rad/s: TYPES turn, or these), how fast it gathers speed
// and sheds it (m/s²: acc), and how hard it must be hit inside a few seconds to be staggered (poise, a share of its health)
const GIANT = { turn: [0.7, 0.9], acc: [2.2, 6], poise: 0.12 };
// what spawns where: [type, weight]
const TABLE = {
  pedias: { day: [['rabbit', 32], ['deer', 30], ['fox', 18], ['hog', 16], ['dryadling', 4]], night: [['hog', 30], ['fox', 20], ['deer', 15], ['dryadling', 25], ['rabbit', 10]] },
  yleos: { day: [['deer', 18], ['fox', 12], ['hog', 16], ['dryadling', 26], ['dryad', 22], ['giant', 4]], night: [['dryadling', 26], ['dryad', 30], ['hog', 14], ['giant', 12], ['deer', 6]] },
  // (the Dead Lands round the Labyrinth: no beast goes there, and by night a few of the fallen get up again)
  dead: { day: [], night: [['skeleton', 1]] },
};
const CAP = { pedias: 9, yleos: 11, dead: 4 };
// A mother with her young: how often a spawn of that kind is one, and how many young she has
const FAMILY = { hog: { p: 0.25, young: [1, 3] }, deer: { p: 0.3, young: [1, 1] } };
// The young (a body made small, by family or by chance): their own name, a smaller body to hit and be hit by, a little
// slower, and (in spawn) weaker, gentler and with less on them
const YOUNG_NAME = { hog: 'Piglet', deer: 'Fawn', rabbit: 'Leveret', fox: 'Fox Cub' }, YOUNG_K = 0.4, youngT = {};
const youngOf = (type) => { const T = TYPES[type]; return (youngT[type] ||= { ...T, name: YOUNG_NAME[type] ?? T.name, r: T.r * 0.6, h: T.h * 0.6, reach: (T.reach ?? 1) * 0.7, speed: [T.speed[0], T.speed[1] * 0.85] }); };
const calm = (c) => c.state === 'idle' || c.state === 'wander' || c.state === 'graze';
// what stops a giant boss: walls, columns and buildings, not the rubble of a ruin (low) or the trees and rocks it tramples
const BIG = (k) => !k.low && k.ref?.sp === undefined;
// ...and when going round would take it far out of its way, the stub of a broken wall no higher than its knee, which it
// strides over (steer)
const STRIDE = (k) => BIG(k) && !(k.h !== undefined && k.h < 3.6);
// ...and a Giant: all but what's lower than its knee, which it steps over
const OVER = (k) => !(k.h !== undefined && k.h < 1.6);
// (a tree a Giant's club goes through: no thicker than this, metres of trunk from its middle)
const FELL_GIRTH = 0.5;
const alive = (c) => c && !c.dead && !c.gone;

export class Creatures {
  constructor(g) { this.g = g; this.list = []; this.t = 0; this.plates = new Map(); preloadBodies(); this.nav = new Nav(g.colliders, BIG, (c) => g.trial?.clearLine(c, c.pos.distanceTo(g.player.pos)), OVER); this.unsticks = 0; this.unjams = 0; this.calls = 0; this.noise = 0; this.clashT = 0; this.pv = new THREE.Vector3(); this.pp0 = null; this.box = document.createElement('div'); this.box.id = 'plates'; document.getElementById('hud').appendChild(this.box); }
  spawn(type, x, z, o = {}) {
    const T = TYPES[type], level = o.level ?? (Math.random() < 0.12 ? (Math.random() < 0.25 ? 2 : 1) : 0), k = 1 + 0.25 * level;
    const net = this.g.net?.on, body = makeBody(type, level, x, z, o.young, T.size, T.pace, o.look === undefined ? { ...o, look: [x, z] } : o), y = Math.max(heightAt(x, z), -0.3), young = !!body.young, yk = young ? YOUNG_K : 1;
    body.obj.position.set(x, y, z); body.obj.rotation.order = 'YXZ'; body.obj.userData.nearShadow = true; this.g.scene.add(body.obj);   // (it moves: it casts into the near shadow map only, render/core.js)
    const c = { type, T: young ? youngOf(type) : T, body, level, young, dropK: yk, hp: rr(...T.hp) * k * yk, max: 0, pos: body.obj.position, yaw: Math.random() * 6.28, speed: 0, state: 'idle', t: Math.random() * 4, target: null, home: new THREE.Vector3(x, y, z),
      atkCd: rr(0.5, 1.5), rangedCd: rr(2, 4), hitT: 0, flash: 0, aware: !!o.aware, dmgK: k * yk, deadT: 0, boss: o.boss, summoned: o.summoned, vy: 0, stuck: 0, lastP: new THREE.Vector3(x, y, z) };
    // (one that thinks: where it last saw you and which way you were going, and its post: where it stands watch, facing
    // post.yaw, or the round it walks, post.patrol ([{x, z}…], waiting post.wait seconds at each), from where it rose)
    if (T.smart) { c.lastSeen = o.aware ? this.g.player.pos.clone() : new THREE.Vector3(x, y, z); c.lastVel = new THREE.Vector3(); c.seenT = o.aware ? 0 : 99; c.spin = Math.random() < 0.5 ? -1 : 1;
      if (o.post) { const q = o.post === true ? {} : o.post; c.post = { x, z, yaw: q.yaw ?? c.yaw, patrol: q.patrol?.map((p) => ({ x: p.x, z: p.z })) || null, wait: q.wait || [2, 5], i: 0 }; c.yaw = c.post.yaw; } }
    if (o.summoned && T.risen && !o.far) { const R = T.risen; c.hp *= R.hp; c.dmgK *= R.dmg; c.pace = rr(...R.pace); c.rise = RISE; c.slot = Math.random() * 6.283; c.spin = Math.random() < 0.5 ? -1 : 1; c.rattleT = rr(1, 3); this.g.sound?.('boneRise', { at: c.pos }); }
    if (!o.far) { c.born = [x, z]; if (o.look !== undefined || o.age !== undefined) c.pick = { look: o.look, age: o.age }; if (net) c.mineT = performance.now(); }   // (what the others need to make the same one, kept from the first: a friend may come later: net/beasts.js)
    c.max = c.hp; this.list.push(c); return c;
  }
  knows(type) { return Object.hasOwn(TYPES, type); }
  // ---- the spawner
  biomeKey(x, z) { if (burntAt(x, z) > 0.25) return null;   // (nothing lives on the burnt rock of the Chimera's lair)
    if (deadAt(x, z) > 0.25) return Math.hypot(x - DEAD.x, z - DEAD.z) < LAB_R + 12 ? null : 'dead'; const w = biomeWeights(x, z); return w.v > 0.4 ? null : w.y > w.p ? 'yleos' : 'pedias'; }
  trySpawn() {
    const P = this.g.player.pos, key = this.biomeKey(P.x, P.z), W = this.g.net?.beasts; if (!key || (W && !W.spawns(P))) return;   // (with friends by, one of you brings them for all)
    const near = this.list.filter((c) => !c.dead && !c.boss && c.pos.distanceTo(P) < 90).length; if (near >= CAP[key]) return;
    const night = this.g.S.time >= 0.72 || this.g.S.time < 0.02;
    for (let tries = 0; tries < 6; tries++) {
      const a = Math.random() * 6.283, d = rr(42, 75), x = P.x + Math.cos(a) * d, z = P.z + Math.sin(a) * d, h = heightAt(x, z);
      if (h < 1.2 || waterAt(x, z) > h - 0.3 || stormWallDepth(x, z) > 0) continue;   // (nor in the river or the lake)
      const bk = this.biomeKey(x, z); if (!bk) continue;
      if (W?.watched(x, z, 38)) continue;   // (nor under a friend's eyes)
      if (this.g.build?.nearStation('workbench', new THREE.Vector3(x, h, z), 30)) continue;   // no spawns in the player's camp
      // out of sight: behind the camera, or far enough
      const toC = new THREE.Vector3(x - camera.position.x, 0, z - camera.position.z).normalize(), f = new THREE.Vector3(); camera.getWorldDirection(f); f.y = 0; f.normalize();
      if (toC.dot(f) > 0.55 && d < 60) continue;
      const tbl = TABLE[bk][night ? 'night' : 'day']; if (!tbl.length || (bk === 'dead' && this.g.trial?.fighting)) continue; const tot = tbl.reduce((s, [, w]) => s + w, 0); let pick = Math.random() * tot, type = tbl[0][0];
      for (const [t, w] of tbl) { pick -= w; if (pick <= 0) { type = t; break; } }
      const [m0, m1] = TYPES[type].mob, n = ri(m0, m1), F = FAMILY[type], lone = F ? false : undefined;   // (hogs and deer are young only with their mothers)
      if (F && Math.random() < F.p) { this.spawnFamily(type, x, z, night, Math.max(1, CAP[key] - near - 1)); return; }
      for (let i = 0; i < n; i++) { const xx = x + rr(-4, 4), zz = z + rr(-4, 4); if (bk !== 'dead' && deadAt(xx, zz) > 0.25) continue; if (heightAt(xx, zz) > 1 && waterAt(xx, zz) < heightAt(xx, zz) - 0.3) this.spawn(type, xx, zz, { level: night && Math.random() < 0.3 ? ri(1, 2) : undefined, young: lone }); }
      return;
    }
  }
  // A mother (grown; a doe, never a stag) and her young about her, facing the way she does, each with its own place at her
  // side to keep to (slot: the angle from her heading, slotR: how far)
  spawnFamily(type, x, z, night, room = 3) {
    const F = FAMILY[type]; let lv = night && Math.random() < 0.3 ? ri(1, 2) : Math.random() < 0.12 ? (Math.random() < 0.25 ? 2 : 1) : 0;
    if (type === 'deer') lv = Math.min(lv, 1);
    const M = this.spawn(type, x, z, { level: lv, young: false }), n = Math.min(ri(...F.young), room); M.brood = [];
    for (let i = 0; i < n; i++) {
      const slot = Math.PI + (n > 1 ? (i / (n - 1) - 0.5) * 1.8 : rr(-0.6, 0.6)) + rr(-0.15, 0.15), slotR = M.T.r + rr(0.7, 1.3), a = M.yaw + slot;
      const xx = x + Math.sin(a) * slotR, zz = z + Math.cos(a) * slotR; if (heightAt(xx, zz) <= 1 || waterAt(xx, zz) > heightAt(xx, zz) - 0.3) continue;
      const y = this.spawn(type, xx, zz, { level: 0, young: true }); Object.assign(y, { mother: M, slot, slotR, yaw: M.yaw }); M.brood.push(y);
    }
    return M;
  }
  // A mother and her young are one family: when one of them takes fright or turns on you, so do the others
  kin(c) { const M = alive(c.mother) ? c.mother : c; return (M.brood || []).concat(M).filter((k) => k !== c && alive(k)); }
  rouse(c, st = c.state === 'attack' || c.state === 'throw' ? 'chase' : c.state) {
    for (const k of this.kin(c)) {
      if (k.state === st || k.state === 'attack' || k.state === 'throw' || (st === 'alert' && !calm(k))) continue;
      k.aware = true; k.state = st;
      if (st === 'alert') { k.alertT = c.alertT + rr(0, 0.25); k.alertD = k.pos.distanceTo(this.g.player.pos); }
      else if (st === 'flee') k.t = c.t;
    }
  }
  // How far it notices you, as a share of its normal range: full in its field of view (about 220° in front), a third
  // behind where it can only hear you; less while grazing; half when you sneak, and less again the better you sneak (the
  // Sneaking skill: about 0.3 at its height) and with a bow made for hunting in your hands (its sneak); more when you sprint
  senseK(c, pp, P) {
    const toP = Math.atan2(pp.x - c.pos.x, pp.z - c.pos.z), off = Math.abs(Math.atan2(Math.sin(toP - c.yaw), Math.cos(toP - c.yaw)));
    let k = off < 1.9 ? 1 : 0.33;
    if (c.state === 'graze') k *= 0.7;
    if (P.sneaking) k *= 0.5 * (1 - 0.004 * ((P.stats.skills.sneaking?.level ?? 1) - 1)) * (1 - (this.g.bow?.()?.sneak || 0)); else if (P.sprinting) k *= off < 1.9 ? 1.2 : 2;
    return k;
  }
  // ---- damage dealt to a creature. Returns the damage done
  hurt(c, dmgList, from, opts = {}) {
    if (c.dead) return 0; if (c.stone && !opts.sure) { glance(this.g, c, opts.by ? null : from); return 0; } if (c.ward && !opts.sure) { chimeraWard(this.g, c, opts.by ? null : from); return 0; }   // (stone: nothing hurts him, game/stone.js; sure: the dev tools' own, which nothing stops)
    let total = 0; const told = opts.told;   // (told: a friend's blow, worked out on their computer already: net/beasts.js)
    for (const [n0, kind] of dmgList) { let n = n0; if (!opts.by && c.T.weak?.includes(kind)) n *= 1.5; if (!opts.by && c.T.resist?.includes?.(kind)) n *= 0.5; total += n; }   // (a boss's blow, by: whole, as to you unarmoured)
    total *= opts.k ?? 1;
    if (c.tired > 0 && !told) total *= c.T.tiredK ?? 1.5;   // (a boss spent and heaving for breath takes blows harder: trial.js)
    if (!c.aware && opts.backstab) { total *= opts.backstab; this.g.hud.toast('<b>Sneak attack!</b>'); }
    // (by: another creature's blow, a boss's (caught): not yours, so no din of yours in it, and no guard or resistance holds it)
    const reeling = c.staggerT > 0, was = c.state, P = (opts.who || this.g.player).pos, byYou = !!from && !opts.by && (told || opts.ranged || Math.hypot(from.x - P.x, from.z - P.z) < 3); if (reeling && !(c.stunT > 0) && !told) total *= STAGGER.k;   // (staggered: open to the counter, double damage; not for all of a roar's long stun, stun)
    let broke = !!opts.broke;
    if (told) { /* (its guard met it there) */ } else if (c.T.smart && c.T.block && !reeling && !opts.ranged && !opts.by && from) {
      // one that thinks takes a blow from in front on its shield while it holds it up (guarding, between its own blows,
      // once it's raised), none while it swings or stands unaware; a heavy one breaks its guard and it reels: any blunt
      // blow of a weapon (a club's or a mace's, the dead's bane), or any blow three times its block. Never a kick or a bare
      // fist (opts.armed: a weapon's swing, combat.js strike)
      const front = Math.abs(angDiff(Math.atan2(from.x - c.pos.x, from.z - c.pos.z), c.yaw)) < 1.2, up = was === 'chase' || was === 'alert' || was === 'search';
      if (front && up && c.guarding && (c.body.guardK ?? 0) > 0.8) {   // (only once it's up, plain to see: models.js raise)
        const raw = total; total = Math.max(0, total - c.T.block * 1.5); c.blocks = (c.blocks || 0) + 1;
        burst(c.pos.clone().setY(c.pos.y + c.T.h * 0.6).addScaledVector(new THREE.Vector3(Math.sin(c.yaw), 0, Math.cos(c.yaw)), 0.4), { color: 0xd8d0c0, n: 9, speed: 2.4 }); this.g.sound?.('boneRattle', { at: c.pos, k: 0.6 });
        if (raw >= c.T.block * 3 || (opts.armed && dmgList.some(([n, kind]) => kind === 'blunt' && n > 0))) broke = true;
      }
    // (the others with a guard of their own, a dryad's, take one blow in four on it; not a boss: its guard is its moves)
    } else if (c.T.block && !c.boss && c.state === 'chase' && !reeling && Math.random() < 0.25 && !opts.ranged && !opts.by) { total = Math.max(0, total - c.T.block); burst(c.pos.clone().setY(c.pos.y + c.T.h * 0.6), { color: 0xd8d0c0, n: 6, speed: 2 }); }
    if (c.ch && !told) total = chimeraTake(this.g.trial, c, total, from, opts);   // (in its last phase the Chimera's body takes little: game/chimera-fight.js)
    if (!told && this.g.net?.on && !opts.sure && !opts.by) total /= this.g.net.beasts.burden(c.pos);   // (with friends by it takes more killing)
    if (c.floor && !opts.sure) total = Math.min(total, Math.max(0, c.hp - c.floor));   // (never past the health at which he turns to stone, however great the blow: trial.js begin)
    if (c.far) {   // (a friend's computer runs it: felt here at once, taken off its health there)
      if (c.boss && opts.by === c) return 0; const at = c.low ? new THREE.Vector3(c.low.x, c.low.y + 0.6, c.low.z) : c.pos.clone().setY(c.pos.y + c.T.h * 0.6), N = this.g.net.beasts; c.flash = 1; N.felt(c, at, total); if (byYou) { this.clashT = 1; this.g.hud.damageNumber?.(at, total, { stagger: reeling }); }
      N.hit(c, total, from, c.ch && from && !opts.by && opts.head === undefined ? { ...opts, head: headAt(this.g.trial, c, from, opts) || false } : opts, broke); return total;
    }
    c.hp -= total; c.flash = 1; c.aware = true; if (byYou && !opts.who) this.clashT = 1;   // (the din of it carries: NOISE.fight)
    if (c.ch) chimeraHurt(this.g.trial, c, total, from, opts);   // (which of the Chimera's heads took it: game/chimera-fight.js)
    // (a giant doesn't flinch at every blow: only enough of them inside a few seconds stagger it, its poise, and never in
    // the middle of a move)
    if (!c.boss) c.hitT = Math.max(c.hitT, 0.25); else if ((c.poise = (c.poise || 0) + total) >= c.max * (c.T.poise ?? GIANT.poise) && !c.move) { c.poise = 0; c.hitT = 0.9; }
    const at = c.low ? new THREE.Vector3(c.low.x, c.low.y + 0.6, c.low.z) : c.pos.clone().setY(c.pos.y + c.T.h * 0.6);
    burst(at, { color: c.T.blood ?? 0x8a1a10, n: 8 + Math.min(12, total), speed: 2.6, size: 0.06 });
    if (!opts.who) this.g.hud.damageNumber?.(at, total, { stagger: reeling });
    // (knocked back by the blow, by the weapon's chance of it: thrown back over a moment, not snapped there)
    if (opts.knock && from && Math.random() < opts.knock && !c.T.heavy) { const d = c.pos.clone().sub(from).setY(0).normalize(); c.shove = { x: d.x * 0.9, z: d.z * 0.9, t: 0.22, d: 0.22 }; }
    if (c.T.passive) { c.state = 'flee'; c.t = rr(5, 8); }
    else if (c.state !== 'attack') { c.state = 'chase'; c.retreat = false; }
    // (one that thinks knows where you are now, and cries out to the others if it hadn't been hunting you)
    if (c.T.smart && c.hp > 0 && byYou) { c.seenT = 0; c.lastSeen.copy(P); if (was !== 'chase' && was !== 'attack' && was !== 'throw' && !c.summoned) this.call(c, P); }
    // (hurt one and the whole family stops minding the fire, and joins in: but only for a blow of yours, not a boss's or a
    // falling tree's, which sends no sow's piglets at you)
    if (byYou) { if (c.T.fury) for (const k of [c, ...this.kin(c)]) k.angered = true; this.rouse(c); }
    if (broke && c.hp > 0) this.stagger(c, from, 1.2);
    if (c.hp <= 0) this.kill(c, from);
    return total;
  }
  // A boss's blow falls on every other creature it catches as it would on you (the user, 2 Dec: "if any of the bosses'
  // attacks hit the skeletons or any other enemies or living animals around, they kill them"): its own risen dead, the
  // forest it called, whatever wanders in. blow(k): the blow's own test of you, made of k where it stands and as broad as
  // it is, giving its damage to you ([lo, hi, kind]) if it's caught, or nothing. It is dealt whole, as to you unarmoured
  // (no guard or resistance softens it), and nothing short of a giant gets up from it: as it would hurt you, or as much as
  // its life if that's more. A giant (heavy) takes what it would deal you, and keeps its feet if that isn't enough. Never
  // the boss itself.
  // Not one with a wall or a column between it and where the blow comes from (cover), as you wouldn't be.
  caught(c, blow, from) {
    let n = 0; if (c.far) return 0;   // (a friend's computer sees to it)
    for (const k of this.list) { if (k === c || k.dead || k.gone || k.boss) continue; const d = blow(k); if (!d || this.cover(from || c.pos, k.pos)) continue;
      const raw = rr(d[0], d[1]) * c.dmgK; this.hurt(k, [[k.T.heavy ? raw : Math.max(raw, k.hp + 1), d[2]]], from || c.pos, { by: c }); n++; }
    return n;
  }
  // Which way a body on the rig falls: away from the blow (from), the way there's room to lie: struck from in front, on its
  // back, or over on its side; from behind, or now and then anyway, a Giant goes down on its knees and then on its face
  falls(c, from, as) {
    if (as) { const t = c.body.die?.(String(as[0])); if (t) c.down = { t, a: +as[1] || 0, how: String(as[0]) }; return; }   // (as it fell for the friend whose it was)
    const ahead = !from || Math.abs(angDiff(Math.atan2(from.x - c.pos.x, from.z - c.pos.z), c.yaw)) < 1.9, H = c.T.heavy, L = c.T.h * 0.95;
    const ways = [['back', Math.PI, ahead ? 2 : 0.4], ['left', Math.PI / 2, ahead ? 1.7 : 1], ...(H ? [['knees', 0, ahead ? 1.3 : 3]] : [])].map(([how, a, k]) => ({ how, a: c.yaw + a, k: k * rr(0.3, 1) + (H ? 4 * Math.min(1, this.clearTo(c, c.yaw + a, L, OVER) / L) : 0) })).sort((p, q) => q.k - p.k);
    const down = c.body.die?.(ways[0].how); if (down) c.down = { t: down, a: ways[0].a, how: ways[0].how };
  }
  // ...and as it falls it comes to lie along the ground there (its slope under the length of it), and a Giant shakes it
  lies(c, dt) {
    const D = c.down, T = c.T, u = Math.min(1, c.deadT / D.t), half = T.h * 0.45, g = (x, z) => this.groundAt(x, z, c.pos.y), fx = Math.sin(D.a), fz = Math.cos(D.a), x = c.pos.x + fx * half, z = c.pos.z + fz * half, e = T.h * 0.3, sy = Math.sin(c.yaw), cy = Math.cos(c.yaw);
    if (c.speed > 0.05) { c.speed *= Math.exp(-dt * 4); c.pos.x += sy * c.speed * dt; c.pos.z += cy * c.speed * dt; this.g.colliders.resolve(c.pos, T.r * 0.8, c.pos.y, T.heavy ? OVER : undefined); }   // (its last step carrying it on)
    const sf = clamp((g(x + sy * e, z + cy * e) - g(x - sy * e, z - cy * e)) / (2 * e), -0.6, 0.6), ss = clamp((g(x + cy * e, z - sy * e) - g(x - cy * e, z + sy * e)) / (2 * e), -0.6, 0.6), k = u * u;
    const along = sf * (fx * sy + fz * cy) + ss * (fx * cy - fz * sy), y = g(c.pos.x, c.pos.z) * (1 - k) + (g(x, z) - along * half) * k;
    c.pos.y += (y - c.pos.y) * Math.min(1, dt * 12); c.body.obj.rotation.x = -Math.atan(sf) * k; c.body.obj.rotation.z = Math.atan(ss) * k;
    if (!T.heavy) return; const near = Math.max(0, 1 - c.pos.distanceTo(this.g.player.pos) / 40);
    if (D.how === 'knees' && !D.knee && c.deadT > 0.7) { D.knee = true; this.g.sound?.('giantStep', { at: c.pos, k: 0.8 }); addShake(0.25 * near); stepFx(c.pos.clone().addScaledVector(new THREE.Vector3(sy, 0, cy), 1), 1.2); }
    if (!D.hit && u >= 1) { D.hit = true; const at = new THREE.Vector3(x, g(x, z) + 0.2, z); this.g.sound?.('slam', { at, big: true }); addShake(0.8 * near); fallFx(at, D.a, T.h * 0.9); }
  }
  // (as: a friend's, fallen on their computer, and how: net/beasts.js)
  kill(c, from, as) {
    c.dead = true; c.state = 'dead'; c.deadT = 0; c.hp = 0; this.g.sound?.('kill', { at: c.pos.clone(), type: c.type, boss: !!c.boss }); c.crumble = c.type.startsWith('skeleton'); if (!c.boss && !c.crumble) this.falls(c, from, as?.how);   // (nothing flies out of it yet: all of it at once, as the body goes, vanish and crumble; twice over looked like a mistake, the user, 21 Dec)
    this.g.onKill?.(c, as?.end); if (!as) this.g.net?.beasts?.died(c, from, c.boss ? this.g.trial.endSaid() : null);
  }
  // what flies out of it (render/killfx.js), once, with the cloud it goes in: blood, sap or dark, its bones, its stain on the
  // ground; from the middle of the body as it stands or lies
  splash(c) {
    const h = c.T.h * (c.young ? 0.6 : 1), D = c.down, x = c.pos.x + (D ? Math.sin(D.a) * h * 0.45 : 0), z = c.pos.z + (D ? Math.cos(D.a) * h * 0.45 : 0), y = this.groundAt(x, z, c.pos.y + 1);
    killFx(c.type, new THREE.Vector3(x, y + (D ? Math.max(0.3, h * 0.12) : h * 0.55), z), y, { wide: D ? Math.max(c.T.r, h * 0.3) : c.T.r, tall: h, young: c.young, ground: (gx, gz) => this.groundAt(gx, gz, y + 0.6), wet: waterAt(x, z) > y + 0.05 });
    // (and on the hero, if near enough to be caught by it: hero-look.js)
    { const P = this.g.player, dx = x - P.pos.x, dz = z - P.pos.z, near = Math.hypot(dx, dz) - c.T.r, reach = 2.2 + 1.1 * h, col = goreOf(c.type); if (col && near < reach && Math.abs(y - P.pos.y) < 3) splatter(dx, dz, 0.75 + Math.random() * 0.6, P.yaw, col[0], Math.min(1, 0.35 + 0.65 * (1 - near / reach))); }
  }
  // when a body has lain long enough: a small thunderclap, and it's gone, leaving its drops (a boss's has had Zeus's
  // bolt already, and its ashes are blowing away: trial.js presence)
  vanish(c) {
    const at = c.pos.clone().setY(c.pos.y + 0.5);
    if (!c.boss) this.splash(c);
    if (!c.ashen) { killCloud(at, c.T.thunder === 'big' ? 2 : c.young ? 0.6 : Math.min(1.2, 0.5 + c.T.h * 0.4)); burst(at, { color: 0xbfd0ff, n: 16, speed: 4, size: 0.05, grav: -2 });
      if (c.pos.distanceTo(this.g.player.pos) < 25) { addShake(c.T.thunder === 'big' ? 0.5 : 0.15); this.g.flashSky?.(c.T.thunder === 'big' ? 0.5 : 0.18); }
      this.g.sound?.('thunder', c.T.thunder === 'big' ? 1.2 : 0.6, { at }); }
    // (what it leaves; the young less of each, but never none; not what fell already, c.dropped: a boss's head, at the kill, trial.js)
    if (!c.summoned && !c.far) for (const [id, a, b, ch] of c.T.drops) if (!c.dropped?.has(id) && Math.random() < ch) { const n0 = ri(a, b) * (1 + 0.25 * c.level), n = c.young ? Math.max(1, Math.round(n0 * c.dropK)) : Math.round(n0); if (n > 0) this.g.pickups.drop(id, n, c.pos.x + rr(-0.6, 0.6), c.pos.z + rr(-0.6, 0.6), { auto: true }, c.pos.y); }
    // (and the arrows still whole in it: combat.js ARROW.KEEP)
    { const n = {}; for (const id of c.arrows || []) n[id] = (n[id] || 0) + 1; for (const id in n) this.g.pickups.drop(id, n[id], c.pos.x + rr(-0.6, 0.6), c.pos.z + rr(-0.6, 0.6), { auto: true }, c.pos.y); }
    this.remove(c);
  }
  remove(c) { c.gone = true; this.g.scene.remove(c.body.obj); c.body.dispose(); this.list.splice(this.list.indexOf(c), 1); this.plates.get(c)?.remove(); this.plates.delete(c); }
  // ---- per frame
  update(dt) {
    const g = this.g, P = g.player, pp = P.pos;
    this.t -= dt; if (this.t <= 0) { this.t = 3; if (!g.S.peaceful) this.trySpawn(); }
    this.listen(dt, P, pp); this.engage(pp); const W = g.net?.beasts; W?.step(dt);
    // (in a boss's arena, the ways round what stands: nav.js)
    const B = g.trial?.boss; this.nav.update(dt, B && !B.dead ? B.arena : null, this.list, pp);   // (kept while you're away: its way home is over it, trial.js home)
    for (let i = this.list.length - 1; i >= 0; i--) {
      const c = this.list[i], T = c.T;
      if (c.dead && c.crumble) {   // a skeleton falls apart where it stands: its bones clatter down and it's gone (crumble)
        c.deadT += dt; if (c.deadT > 0.12) this.crumble(c); continue; }
      // (a boss lies until Zeus's bolt has turned it to ash, trial.js presence: glow, ashen; or a while, should nothing come)
      // (staged: the Minotaur's fall is the end's own, his clips and his bones moved by it: game/bossend.js)
      if (c.dead) { c.deadT += dt; c.body.animate('dead', 0, dt); if (c.down) this.lies(c, dt); if (c.staged) c.body.feet(dt, this.groundFn ||= (x, z, y) => this.groundAt(x, z, y), c.pos.y, false); c.flash = Math.max(0, c.flash - dt * 3); c.body.flash(c.flash, c.glow || 0); if (c.boss ? c.ashen || c.deadT > 40 : c.deadT > (c.down ? c.down.t + (T.heavy ? 3 : 1.2) : T.heavy ? 3 : 2)) this.vanish(c); continue; }
      // (the fight arena's peaceful AI, src/dev/arena.js: all that lives stands where it is, flinching at a blow, until it's
      // let go; a boss coming down out of the sky still lands)
      if (this.hold && !(c.boss && (c.fall !== undefined || c.intro > 0))) { c.hitT -= dt; c.staggerT = (c.staggerT || 0) - dt; c.speed = 0; c.flash = Math.max(0, c.flash - dt * 4); c.body.flash(c.flash, c.glow); c.body.animate(c.staggerT > 0 ? 'stagger' : c.hitT > 0 ? 'hit' : 'idle', 0, dt); continue; }
      if (c.far) { if (W.follow(c, dt)) this.shown(c, dt, P, pp); continue; }   // (one a friend's computer runs)
      const d = c.pos.distanceTo(pp);
      if (d > 140 && !c.boss) { this.remove(c); continue; }
      c.t -= dt; c.atkCd -= dt; c.rangedCd -= dt; c.hitT -= dt; if (c.staggerT > 0) c.staggerT -= dt; if (c.stunT > 0) this.dazed(c, dt); if (c.poise) c.poise = Math.max(0, c.poise - dt * c.max * 0.03); c.flash = Math.max(0, c.flash - dt * 4); c.body.flash(c.flash, c.glow);
      // decide
      if (P.dead && c.state === 'chase') { c.state = T.smart && !c.summoned ? 'return' : 'idle'; c.aware = false; c.route = null; }   // (a fight over, it is caught unawares again: a sneak attack works on it; one that thinks goes back to its post)
      if (P.dead || calm(c)) c.angered = c.torchSeen = false;   // (the fight is over: it calmed down or lost you)
      // the fire it keeps away from: a lit one near it, or the torch in your hand (no fire to a dryadling, torchShy), and
      // none once it's angered (fury)
      const lit = !!g.torchLit?.(), fire = T.fearFire && !c.angered ? g.build?.nearFire(c.pos, 7) || (lit && !T.torchShy && d < 7 ? { pos: pp } : null) : null;
      // noticing you: a field of view in front, only hearing behind; sneaking halves it, sprinting is heard further
      if (!P.dead && calm(c) && !T.smart) {   // (one that thinks has senses of its own: sense)
        const base = T.passive ? T.flee : (T.sight || T.aggro || 0), range = base * this.senseK(c, pp, P) * (g.S.time > 0.75 && !T.passive ? 0.75 : 1);
        if (d < range) {
          // a moment of alarm first: it freezes, lifts its head and turns to look at you, then bolts (or charges)
          if (c.boss) { c.state = 'chase'; c.aware = true; }
          else { c.state = 'alert'; c.alertT = T.alert ?? (T.passive ? 1.2 : 0.7); c.alertD = d; c.aware = true; g.sound?.('alert', { at: c.pos, hostile: !T.passive, type: c.type }); this.rouse(c); }   // (a hostile one cries out, an animal only starts: sound.js)
        }
      }
      if (c.state === 'alert' && !T.smart) {
        c.alertT -= dt; const P2 = P.pos, close = d < c.alertD * 0.55 || d < 1.5;   // rushing it cuts the moment short
        if (P.dead) c.state = 'idle';
        else if (c.alertT <= 0 || close || (P.sprinting && d < (T.flee || 8) * 1.2)) { if (T.passive) { c.state = 'flee'; c.t = rr(4, 7); } else { c.state = 'chase'; if (T.heavy) g.sound?.('roar', { at: c.pos, giant: true }); } this.rouse(c); }
        else if (d > (T.passive ? T.flee : (T.sight || T.aggro || 8)) * 1.6) { c.state = 'idle'; c.t = rr(2, 4); c.aware = false; }   // you backed off: it settles down
        void P2;
      }
      // a dryadling's first sight of your torch in a fight: it backs off a moment (torchShy), then comes on regardless
      if (T.torchShy && lit && !c.torchSeen && (c.state === 'chase' || c.state === 'alert') && d < (T.sight || 8)) { c.torchSeen = true; c.state = 'flee'; c.t = T.torchShy; c.retreat = true; }
      let want = 0, face = c.yaw, special = null;
      if (c.boss && (!P.dead || c.stone)) special = g.trial?.bossThink(c, dt, d);   // (stone stands as it is, whoever has fallen)
      else if (c.boss && c.ctl) { g.trial?.cancelMove(c); c.ctl = null; }   // (you fell: what it was doing stops, a charge run out, a leap come down, and it stands)
      const M = alive(c.mother) ? c.mother : null, brood = c.brood?.some(alive);
      if ((c.summoned || T.smart) && c.state === 'chase' && !(c.rise > 0) && c.speed > 0.6 && (c.rattleT = (c.rattleT ?? rr(1, 3)) - dt) <= 0) { c.rattleT = rr(1.8, 4); g.sound?.('boneRattle', { at: c.pos }); }   // (its bones clacking as it comes)
      if (T.smart && !c.boss) { const r = this.think(c, dt, d, P, pp); want = r.want; face = r.face; }   // (one that thinks: think)
      else if (c.state === 'flee') {
        // away from you, weaving (a hare jinks hard from side to side); the young after their mother, and she no faster than they can run
        let away = Math.atan2(c.pos.x - pp.x, c.pos.z - pp.z); if (M?.state === 'flee' && c.pos.distanceTo(M.pos) > 3) away = Math.atan2(M.pos.x - c.pos.x, M.pos.z - c.pos.z);
        face = away + (T.hops ? (Math.sin(c.t * 3.3) > 0 ? 0.6 : -0.6) : Math.sin(c.t * 2) * 0.4); want = T.speed[1] * (brood ? 0.85 : 1);
        if (c.retreat) { if (c.t <= 0) { c.state = 'chase'; c.retreat = false; } }   // (only backing off from your torch: then back at you)
        else if (c.t <= 0 && d > 25) { c.state = 'idle'; c.t = rr(2, 5); c.aware = false; }
      } else if (c.state === 'chase' || c.state === 'attack') {
        // in a boss's arena, its way round what stands (nav.js); in the Labyrinth before it's broken, round by the gaps in
        // its rings; else straight at you, a boss steering round what's in its way
        const way = this.nav.toward(c, pp), wp = way || g.structures?.navTarget?.(c.pos, pp) || pp;
        face = Math.atan2(wp.x - c.pos.x, wp.z - c.pos.z); want = T.speed[1] * (T.heavy ? 0.75 : 0.85) * (c.pace ?? 1);
        if (T.heavy && !c.boss && !way) face = this.avoid(c, face, Math.min(d - T.reach, 5), dt);   // (a Giant with no way to be had: round what's in front of it)
        if (c.boss) { if (way) c.stride = false; else face = this.steer(c, face, d, dt); }   // (round what still stands between it and you)
        const wait = c.summoned && !c.engaged && (!way || c.navDirect) ? this.circle(c, pp, dt) : null; if (wait) { face = wait.face; want = wait.want; }   // (not its turn: round you at a distance, once it has found its way to you)
        // won't come into the firelight (backing out of it, and striking nothing on the way)
        let shy = false; if (fire) { const away = Math.atan2(c.pos.x - fire.pos.x, c.pos.z - fire.pos.z); if (c.pos.distanceTo(fire.pos) < 6.5) { face = away; want = T.speed[0] * 1.5; shy = true; } else if (d < 9) want = 0; }
        // (easing off in time, not running on into you; but not while something stands between, a boulder you're hiding
        // behind: it comes on round it, nav.js)
        const stopAt = T.reach + T.r * 0.5, hid = way && !c.navDirect && d > T.r + 1; if (!shy && !wait && !hid && d < stopAt + (c.boss ? 0 : c.speed * 0.25)) want = 0;
        if (d < stopAt && !shy && !hid) { want = 0; if (c.atkCd <= 0 && !c.move && !(T.moves && c.boss) && !wait && !(c.rise > 0)) this.strike(c); }   // (a boss with moves of its own makes them: trial.js)
        if (T.ranged && c.state === 'chase' && d > 5 && d < T.ranged.range && c.rangedCd <= 0 && !c.move) { c.rangedCd = (T.ranged.every + rr(-1, 1)) / (c.boss ? 1 : HASTE); this.strike(c, 'throw'); }
        if (!c.boss && (d > 60 || (c.t < -30 && d > 30))) { c.state = 'idle'; c.t = rr(2, 4); c.aware = false; }   // (a boss in its fight keeps after you over the whole of its arena: trial.js FLEE and its leash)
      } else if (c.state === 'alert' || c.state === 'throw') {
        face = Math.atan2(pp.x - c.pos.x, pp.z - c.pos.z); want = 0;   // freeze and stare (or stand and throw)
      } else if (M) {   // a young one beside its mother: it keeps to its place by her, trotting to catch up when she moves off
        if (c.t <= 0) { c.state = T.passive && Math.random() < 0.5 ? 'graze' : 'idle'; c.t = rr(2, 5); }
        const a = M.yaw + c.slot, tx = M.pos.x + Math.sin(a) * c.slotR, tz = M.pos.z + Math.cos(a) * c.slotR, dm = Math.hypot(tx - c.pos.x, tz - c.pos.z);
        c.follow = dm > (c.follow ? 0.35 : 1.1);
        if (c.follow) { face = Math.atan2(tx - c.pos.x, tz - c.pos.z); want = Math.min(T.speed[1] * 0.75, Math.max(T.speed[0] * 0.6, dm * 1.2, M.speed * 1.15)); if (c.state === 'graze') c.state = 'idle'; }
        c.home.copy(c.pos);   // (should she fall, it stays about where it lost her)
      } else {   // idle / wander / graze near home
        if (c.t <= 0) { const r = Math.random(); c.state = r < 0.4 ? 'idle' : r < 0.7 && T.passive ? 'graze' : 'wander'; c.t = rr(3, 8); c.wanderYaw = Math.random() * 6.28; if (c.pos.distanceTo(c.home) > 25) c.wanderYaw = Math.atan2(c.home.x - c.pos.x, c.home.z - c.pos.z); }
        if (c.state === 'wander') { face = T.heavy ? this.avoid(c, c.wanderYaw, 5, dt) : c.wanderYaw; want = T.speed[0];
          // a hare goes by fits and starts: a few hops, a pause to sit up and look about, a few more a little to one side
          if (T.hops) { c.hopT = (c.hopT ?? 0) - dt; if (c.hopT < -(c.rest ?? 0)) { c.hopT = rr(0.5, 1.1); c.rest = rr(0.6, 1.8); c.wanderYaw += rr(-0.9, 0.9); } want = c.hopT > 0 ? T.speed[0] * 1.6 : 0; } }
      }
      if (c.state === 'attack' || c.state === 'throw') { want = 0; face = this.swing(c, dt, P, pp, d); }
      // rising out of the ground (a boss's dead): sunk at first, clawing its way up over RISE seconds, the earth bursting
      if (c.rise > 0) { c.rise -= dt; const k = 1 - Math.max(0, c.rise) / RISE; c.ctl = c.rise > 0 ? { want: 0, face: Math.atan2(pp.x - c.pos.x, pp.z - c.pos.z), air: -T.h * 1.05 * (1 - k) ** 1.6 } : null; special = c.rise > 0 ? 'rise' : null;
        if (Math.random() < dt * 10 * (1 - k * 0.6)) { const a = Math.random() * 6.283, p = c.pos.clone(); p.x += Math.cos(a) * 0.4; p.z += Math.sin(a) * 0.4; p.y = this.groundAt(p.x, p.z, p.y) + 0.1; burst(p, { color: 0x5e4c3a, n: 3, speed: 2, size: 0.09, up: 3.5 }); if (Math.random() < 0.4) dust(p, 2, 0x7a6a56, 0.3); } }
      // a boss move in progress steers: its own speed and heading (snapped for a leap), how fast it may turn and gather or
      // shed speed, or a leap through the air
      if (c.staggerT > 0) { want = 0; face = c.yaw; c.look = undefined; }   // (reeling: it neither comes on nor turns after you)
      // (a boss that found itself stuck walks off the way that's open for a moment, on its way home too: unstick)
      const freed = c.free?.t > 0 && (!c.ctl || c.ctl.home), ctl = freed ? null : c.ctl; if (ctl) { want = ctl.want; if (ctl.face !== undefined) face = ctl.face; if (ctl.snap) c.yaw = face; if (ctl.want === 0 && !c.boss) c.speed *= 0.8; }
      else if (freed) { c.free.t -= dt; face = c.free.dir; want = Math.max(want, T.speed[1] * 0.55); }
      // move: turn towards the wanted heading, accelerate, follow the ground, avoid deep water and the storm. A giant boss
      // turns slowly, its weight swinging round (no faster than T.turn, slower walking than standing), and turns in an arc
      // as it walks, slowing for a sharp turn rather than spinning on the spot; it gathers speed over a few strides and
      // takes a while to stop (T.acc). Its body is told how fast it turns, so its feet step it round (models.js)
      // (one that thinks may look one way and go another: stepping round you or backing off, facing you: c.look)
      const look = ctl || freed ? undefined : c.look, off = angDiff(look ?? face, c.yaw); let turn = off * Math.min(1, dt * (T.heavy ? 2.5 : 6));
      if (c.boss && !ctl?.snap) { const [tw, ts] = T.turn || GIANT.turn, lim = (ctl?.turn ?? (c.speed > 1.5 ? tw : ts)) * dt; turn = Math.max(-lim, Math.min(lim, turn)); if (!ctl && Math.abs(off) > 0.7) want *= Math.max(0.3, Math.cos(off)); }
      c.yaw += turn; c.body.turn = dt > 0 ? turn / dt : 0;
      if (c.boss) { const [up, dn] = T.acc || GIANT.acc; c.speed += Math.max(-(ctl?.dec ?? dn) * dt, Math.min((ctl?.acc ?? up) * dt, want - c.speed)); }
      else c.speed += (want - c.speed) * Math.min(1, dt * (T.hops ? 9 : 4));   // (a hare is off, or stopped, at once)
      if (c.hitT > 0) c.speed *= c.boss ? 1 - Math.min(1, dt * 3) : 0.5;
      if (c.shove?.t > 0) { const k = Math.min(dt, c.shove.t) / c.shove.d; c.shove.t -= dt; c.pos.x += c.shove.x * k; c.pos.z += c.shove.z * k; }   // (unstick: shouldered free over a moment)
      const mv = look === undefined ? (c.mv = c.yaw) : (c.mv = (c.mv ?? c.yaw) + angDiff(face, c.mv ?? c.yaw) * Math.min(1, dt * 8)); if (T.smart) c.body.dir = Math.cos(mv - c.yaw);   // (which way it goes, and so which way its legs walk: models.js)
      const nx = ctl?.at ? ctl.at.x : c.pos.x + Math.sin(mv) * c.speed * dt, nz = ctl?.at ? ctl.at.z : c.pos.z + Math.cos(mv) * c.speed * dt, nh = heightAt(nx, nz);
      const nw = waterAt(nx, nz);   // (the river's and the lake's water as the sea's: wading its shallows, never its deep)
      if (nh - nw > (T.heavy ? -1.2 : nw > 0.05 ? -0.45 : 0.2) && stormWallDepth(nx, nz) === 0) { c.pos.x = nx; c.pos.z = nz; } else { c.wanderYaw = c.yaw + Math.PI; c.speed *= 0.3; if (c.state === 'flee') c.yaw += 1; }
      // room for each: they don't stand in one another or in you (a family or a herd spreads round you rather than into one spot)
      if (!c.boss && !T.heavy) {
        for (const o of this.list) { if (o === c || o.dead) continue; const dx = c.pos.x - o.pos.x, dz = c.pos.z - o.pos.z, need = (T.r + o.T.r) * (c.summoned && o.summoned ? 2.2 : T.smart && o.T.smart ? 1.6 : 0.75), dd = dx * dx + dz * dz;   // (a boss's dead keep an arm's length apart, the others that think a little less)
          if (dd < need * need && dd > 1e-6) { const q = (need / Math.sqrt(dd) - 1) * 0.5; c.pos.x += dx * q; c.pos.z += dz * q; } }
        const dx = c.pos.x - pp.x, dz = c.pos.z - pp.z, need = 0.4 + T.r * 0.7, dd = dx * dx + dz * dz;
        if (!P.dead && dd < need * need && dd > 1e-6 && Math.abs(c.pos.y - pp.y) < 1.5) { const q = need / Math.sqrt(dd) - 1; c.pos.x += dx * q; c.pos.z += dz * q; }
      }
      g.colliders.resolve(c.pos, T.r * 0.8, c.pos.y, c.boss ? (c.stride ? STRIDE : BIG) : T.heavy ? OVER : undefined);   // (a giant boss steps over rubble and through the undergrowth)
      if (c.boss && !P.dead) this.shoulder(c, pp);
      const fl = Math.max(this.groundAt(c.pos.x, c.pos.z, c.pos.y), -0.4); if (ctl?.air !== undefined) c.pos.y = fl + ctl.air; else c.pos.y += (fl - c.pos.y) * Math.min(1, dt * 12);
      // stuck against a wall while chasing: hit it (a boss works its way free instead: unstick)
      if (c.boss) this.unstick(c, want, dt); else if (T.smart || T.heavy) this.unjam(c, want, dt, face);   // (one that thinks finds another way: unjam)
      c.stuck = c.pos.distanceTo(c.lastP) < 0.05 * dt * 60 && want > 0.5 ? c.stuck + dt : 0; c.lastP.copy(c.pos);
      if (c.stuck > 1.2 && (c.state === 'chase') && c.atkCd <= 0 && !c.boss && !T.smart && !T.heavy && (!c.summoned || c.engaged)) { this.strike(c); c.stuck = 0; }
      c.body.obj.rotation.y = c.yaw;
      this.along(c, dt, ctl?.air !== undefined);
      c.body.guard = c.guarding && c.state === 'chase' && !(c.staggerT > 0) ? 1 : 0;   // (its shield up: models.js raise)
      c.body.animate(special && special !== 'run' ? special : c.stunT > 0 ? c.reel ? 'stagger' : 'idle' : c.staggerT > 0 ? 'stagger' : c.state === 'attack' || c.state === 'throw' ? c.state : c.hitT > 0 ? 'hit' : c.state, c.speed, dt);
      c.body.feet?.(dt, this.groundFn ||= (x, z, y) => this.groundAt(x, z, y), c.pos.y, ctl?.air === undefined && c.hitT <= 0);
      if ((c.boss || T.heavy) && ctl?.air === undefined && !c.stone) for (const p of c.body.footfalls?.(dt) || []) this.stomp(c, p);
    }
    this.flyArrows(dt); this.updatePlates();
  }
  // a blow or a throw under way (one a friend's computer runs, c.far, too: its blow is met here by you alone). Returns the way it faces
  swing(c, dt, P, pp, d) {
    const g = this.g, T = c.T;
    // the swing (or the throw) as its clip goes: it turns after you through the wind-up, then is committed (COMMIT
    // before the blow); the blow lands as the clip's does, if you're still within reach and in front of it
    const toP = Math.atan2(pp.x - c.pos.x, pp.z - c.pos.z); c.atkE += dt; const face = c.atkE < c.hitAt - (c.state === 'throw' ? 0.1 : T.heavy ? COMMIT * 1.4 : COMMIT) ? toP : c.yaw;
    if (c.state === 'throw' && !c.hitDone && !T.bow) g.combat.charge?.(c, c.atkE / c.hitAt);   // (the glow gathering in her hand)
    if (!c.hitDone && c.atkE >= c.hitAt) { c.hitDone = true;
      if (c.state === 'throw') { if (T.bow) this.loose(c); else this.throwThorn(c); }
      else { const front = Math.abs(angDiff(toP, c.yaw)) < (T.heavy ? 1 : 0.75), walled = !P.dead && front && this.walled(c, pp, d); c.blowAt = { e: c.atkE, hit: front && d < T.reach + T.r + 0.6 && !P.dead && !walled, walled };
        const fall = c.pos.clone().addScaledVector(new THREE.Vector3(Math.sin(c.yaw), 0, Math.cos(c.yaw)), c.boss ? T.reach * 0.8 : 3);
        // (a boss's blow strikes down whatever else stands in front of it within its reach, as it would you: caught)
        if (c.boss) this.caught(c, (k) => Math.abs(angDiff(Math.atan2(k.pos.x - c.pos.x, k.pos.z - c.pos.z), c.yaw)) < (T.heavy ? 1 : 0.75) && Math.hypot(k.pos.x - c.pos.x, k.pos.z - c.pos.z) - k.T.r < T.reach + T.r + 0.6 && T.dmg, fall);
        if (c.blowAt.hit) g.combat.hitPlayer(c, T.dmg); else if (T.heavy) { dust(fall, c.boss ? 12 : 18, undefined, c.boss ? 0.6 : 0.35); addShake(c.boss ? 0.7 * this.near(c) : 0.3); }
        if (T.heavy) g.sound?.('slam', { at: fall, big: c.boss });   // (a giant's or the Minotaur's blow comes down like a slam, hit or miss)
        if (c.boss) clawFx(c, fall.clone().setY(c.pos.y + 0.2));   // (a boss's common blow, the Chimera's claws: their tears through the air, bossblows.js)
        if (!c.far) this.hitBuildings(c); } }
    if (c.atkE >= c.atkT && !c.far) { c.state = 'chase'; c.recoverE = 0; }   // (recovering: open a moment, then its shield up: hunt)
    return face;
  }
  // One a friend's computer runs, as it is seen here: where it is and what it is about are told (net/beasts.js follow); its body,
  // its blows on you, its steps and the ground it lies along are this computer's own
  shown(c, dt, P, pp) {
    const g = this.g, T = c.T, d = c.pos.distanceTo(pp); let special = null; c.flash = Math.max(0, c.flash - dt * 4); if (c.stunT > 0) { c.stun0 = performance.now() / 1000 + c.stunT; this.dazed(c, dt); } c.body.flash(c.flash, c.glow);
    if (c.boss) special = g.trial?.bossThink(c, dt, d); else if (c.state === 'attack' || c.state === 'throw') this.swing(c, dt, P, pp, d);
    if (c.rise > 0) { special = 'rise'; if (Math.random() < dt * 8) { const a = Math.random() * 6.283, p = c.pos.clone(); p.x += Math.cos(a) * 0.4; p.z += Math.sin(a) * 0.4; p.y = this.groundAt(p.x, p.z, p.y + 2) + 0.1; burst(p, { color: 0x5e4c3a, n: 3, speed: 2, size: 0.09, up: 3.5 }); } }
    if (c.gone) return; if (c.boss && !P.dead) this.shoulder(c, pp); c.body.obj.rotation.y = c.yaw; this.along(c, dt);
    c.body.guard = c.guarding && c.state === 'chase' && !(c.staggerT > 0) ? 1 : 0;
    c.body.animate(special && special !== 'run' ? special : c.stunT > 0 ? c.reel ? 'stagger' : 'idle' : c.staggerT > 0 ? 'stagger' : c.state === 'attack' || c.state === 'throw' ? c.state : c.hitT > 0 ? 'hit' : c.state, c.speed, dt);
    const low = c.pos.y - this.groundAt(c.pos.x, c.pos.z, c.pos.y) < 0.5; c.body.feet?.(dt, this.groundFn ||= (x, z, y) => this.groundAt(x, z, y), c.pos.y, low && c.hitT <= 0);
    if ((c.boss || T.heavy) && low && !c.stone) for (const p of c.body.footfalls?.(dt) || []) this.stomp(c, p);
  }
  // four-footed creatures lie along the slope they stand on: nose up a hill, down it going down
  along(c, dt, air) {
    if (!QUAD.has(c.type)) return; const T = c.T, e = T.r * 1.3 + 0.3, fx = Math.sin(c.yaw) * e, fz = Math.cos(c.yaw) * e, rise = this.groundAt(c.pos.x + fx, c.pos.z + fz, c.pos.y) - this.groundAt(c.pos.x - fx, c.pos.z - fz, c.pos.y);
    c.pitch = (c.pitch || 0) + (-Math.atan2(rise, 2 * e) * (air ? 0 : 1) - (c.pitch || 0)) * Math.min(1, dt * 8); c.body.obj.rotation.x = c.pitch;
  }
  // ---- one that thinks (TYPES smart: SMART). What it wants this frame, { want: its speed, face: the heading it goes };
  // c.look where it faces if that's not where it goes (stepping round you, backing off), c.guarding while its shield is up
  think(c, dt, d, P, pp) {
    const st0 = c.state; c.look = undefined; c.guarding = false; c.seenT += dt; c.turnRest = Math.max(0, (c.turnRest || 0) - dt); c.backing = false;
    if ((c.senseT = (c.senseT ?? Math.random() * 0.2) - dt) <= 0) { c.senseT = 0.2; this.sense(c, d, P, pp); }
    const watching = calm(c) || st0 === 'search' || st0 === 'return';
    // seen: a moment's stare, a cry, the others of its kind roused (call), then the hunt; heard: off to see what it was
    if (watching && c.sees) { c.state = 'alert'; c.alertT = rr(0.45, 0.8); c.alertD = d; c.aware = true; c.route = null; this.g.sound?.('alert', { at: c.pos, hostile: true, type: c.type }); this.call(c, pp); }
    else if (watching && c.heard) { if (st0 !== 'search') this.g.sound?.('boneRattle', { at: c.pos, k: 0.5 }); if (st0 !== 'search' || Math.hypot(c.heard.x - c.goal.x, c.heard.z - c.goal.z) > 3) this.seek(c, c.heard.x, c.heard.z); }
    c.heard = null;
    switch (c.state) {
      case 'attack': case 'throw': return { want: 0, face: c.yaw };   // (its blow goes on as anything's does: update)
      case 'alert': {   // (staring at you, or where it was told you are; rushing it cuts the moment short)
        c.alertT -= dt; const at = c.sees ? pp : c.lastSeen; if (c.alertT <= 0 || d < c.alertD * 0.55 || d < 2 || (P.sprinting && c.sees && d < 10)) c.state = 'chase';
        return { want: 0, face: Math.atan2(at.x - c.pos.x, at.z - c.pos.z) };
      }
      case 'chase': return this.hunt(c, dt, d, P, pp);
      case 'search': return this.search(c, dt);
      case 'return': return this.homeward(c, dt);
      default: return this.watch(c, dt);
    }
  }
  // What it notices, a few times a second: you in sight (c.sees: within its sight, less by night and when you sneak, in
  // its field of view, nothing solid between: sightLine; once it hunts you it keeps you in view all round and further),
  // else you heard (c.heard: about where the noise came from, NOISE, less far through a wall)
  sense(c, d, P, pp) {
    const T = c.T, hunting = c.state === 'chase' || c.state === 'attack' || c.state === 'throw'; c.sees = false; if (P.dead) return;
    let range = T.sight * (this.g.S.time > 0.75 || this.g.S.time < 0.02 ? 0.75 : 1);
    if (hunting) range *= 1.5;
    else if (Math.abs(angDiff(Math.atan2(pp.x - c.pos.x, pp.z - c.pos.z), c.yaw)) > SMART.view) range = 0;
    else if (P.sneaking) range *= 0.5 * (1 - 0.004 * ((P.stats.skills.sneaking?.level ?? 1) - 1)) * (1 - (this.g.bow?.()?.sneak || 0));
    if (d < range && this.sightLine(c, pp)) { c.sees = true; c.seenT = 0; c.lastSeen.copy(pp); c.lastVel.copy(this.pv); return; }
    if (!hunting && d < this.noise && (d < this.noise * 0.6 || this.sightLine(c, pp))) c.heard = { x: pp.x + rr(-2, 2), z: pp.z + rr(-2, 2) };
  }
  // Nothing solid between its eyes and you (your chest): a collider the line passes through, at the height the line is
  // there (the rubble underfoot doesn't hide you: SEE_BLOCK)
  sightLine(c, pp) {
    const ax = c.pos.x, az = c.pos.z, ay = c.pos.y + c.T.h * 0.9, ux = pp.x - ax, uz = pp.z - az, uy = pp.y + 1.2 - ay, L2 = ux * ux + uz * uz; if (L2 < 1e-4) return true;
    for (const k of this.g.colliders.near(ax + ux / 2, az + uz / 2, Math.sqrt(L2) / 2 + 1)) {
      if (!SEE_BLOCK(k)) continue; const t = ((k.x - ax) * ux + (k.z - az) * uz) / L2; if (t <= 0.02 || t >= 0.98) continue;
      if ((ax + ux * t - k.x) ** 2 + (az + uz * t - k.z) ** 2 > k.r * k.r * 0.8) continue;
      if (k.h !== undefined) { const y = ay + uy * t, b = k.y ?? -1e9; if (y < b || y > b + k.h) continue; }
      return false;
    }
    return true;
  }
  // its cry rouses the others of its kind within SMART.call metres that aren't after you already, each told where you are
  // (a moment's stare their way, then they come: alert)
  call(c, pp) {
    for (const k of this.list) {
      if (k === c || k.dead || k.far || !k.T.smart || k.summoned || k.boss || k.state === 'chase' || k.state === 'attack' || k.state === 'throw' || k.state === 'alert') continue;
      if (Math.hypot(k.pos.x - c.pos.x, k.pos.z - c.pos.z) > SMART.call) continue;
      k.state = 'alert'; k.alertT = rr(0.35, 0.8); k.alertD = k.pos.distanceTo(pp); k.aware = true; k.seenT = 0; k.lastSeen.copy(pp); k.route = null; k.calledBy = c; this.calls++;
      this.g.sound?.('boneRattle', { at: k.pos, k: 0.7, delay: rr(0.1, 0.4) });
    }
  }
  // off to look at (x, z): where it heard something, or last saw you
  seek(c, x, z) { c.state = 'search'; (c.goal ||= new THREE.Vector3()).set(x, c.pos.y, z); c.arrived = false; c.searchE = 0; c.route = null; c.peek = null; c.aware = false; }
  // ---- the hunt: by the way to you (nav.js), round you a few metres out while it isn't its turn (engage), and when it is,
  // its blows, keeping its distance between them (space). Lost you (out of sight lose seconds): to where it last saw you,
  // and on a little the way you went (the boss's dead always know where you are)
  hunt(c, dt, d, P, pp) {
    const T = c.T, toP = Math.atan2(pp.x - c.pos.x, pp.z - c.pos.z);
    if (!c.summoned && ((c.seenT > SMART.lose && d > 2.5) || d > 60)) { const v = c.lastVel, k = Math.min(1.2, 6 / Math.max(0.1, Math.hypot(v.x, v.z))), x = c.lastSeen.x + v.x * k, z = c.lastSeen.z + v.z * k;
      if (this.nav.fits(c, x, z) && this.nav.open({ T, boss: c.boss, pos: c.lastSeen }, x, z)) this.seek(c, x, z); else this.seek(c, c.lastSeen.x, c.lastSeen.z); return { want: 0, face: c.yaw }; }
    const way = this.nav.toward(c, pp), wp = way || this.g.structures?.navTarget?.(c.pos, pp) || pp, direct = !way || c.navDirect, run = T.speed[1] * 0.85 * (c.pace ?? 1);
    // (no way to you at all, by its grid: out of sight, it has lost you; in sight, across what it can't pass, it stands
    // and watches you rather than pressing into the wall between)
    if (!way && c.navNone && !c.summoned) { if (c.seenT > 0.5) { c.seenT = SMART.lose + 0.01; return { want: 0, face: c.yaw }; } return { want: 0, face: toP }; }
    let face = Math.atan2(wp.x - c.pos.x, wp.z - c.pos.z); if (!way) face = this.avoid(c, face, Math.min(d - T.reach, 3), dt);   // (no grid to go by: round what's in front of it)
    if (T.bow) return this.shoot(c, dt, d, P, pp, toP, face, run, direct);
    // not its turn: holding its place on the ring once it has found its way to you, shield up
    if (!c.engaged && direct && !(c.rise > 0)) { c.waiting = true; return this.ring(c, pp, dt, d, toP); }
    c.waiting = false;
    if (!direct && d > T.r + 1) return { want: run, face: this.apart(c, face) };   // (round what stands between it and you)
    // its turn: straight at you, stopping at striking distance; its blow once it's ready and nothing stands between;
    // between blows it stands its ground facing you, open a moment after its swing (open), then its shield raised. It
    // follows you at a walk if you step away, and steps back only if you're right on top of it (backing)
    const stopAt = T.reach + T.r * 0.5;
    if (c.atkCd > 0 || c.rise > 0) {
      c.recoverE = (c.recoverE ?? 9) + dt; c.guarding = c.recoverE > SMART.open && !(c.rise > 0);
      if (d > stopAt + 1.2) return { want: T.speed[1] * 0.5 * (c.pace ?? 1), face: this.apart(c, face) };
      if (d < stopAt - 0.8) { c.backing = true; c.look = toP; return { want: 1, face: toP + Math.PI }; }
      return { want: 0, face: toP };
    }
    if (d < stopAt && !this.walled(c, pp, d)) { this.strike(c); return { want: 0, face: toP }; }
    return { want: d < stopAt + c.speed * 0.25 ? 0 : run, face: this.apart(c, face) };
  }
  // Waiting its turn: its own place on a ring SMART.ring metres round you, taken where it came in and drifting slowly round
  // one way (spin), never darting; facing you as it goes. Too far, it walks in to the ring; too close (its turn just over),
  // it walks back out to it
  ring(c, pp, dt, d, toP) {
    const T = c.T, walk = T.speed[1] * 0.45 * (c.pace ?? 1); c.guarding = true; c.look = toP;
    if (c.slot === undefined || !c.wasWaiting) c.slot = Math.atan2(c.pos.x - pp.x, c.pos.z - pp.z); c.wasWaiting = true;
    const R = (c.ringR ||= SMART.ring + (c.summoned ? 0 : rr(-0.5, 0.5)));
    if (d > R + 2.5) { c.look = undefined; return { want: walk * 1.4, face: this.apart(c, toP) }; }
    if (d < R - 1.8) return { want: walk, face: toP + Math.PI };
    // (its place eases away from another's too near it on the ring, slowly, so they spread round you rather than jostle)
    let push = 0; for (const o of this.list) if (o !== c && o.waiting && !o.dead && o.slot !== undefined && o.wasWaiting) { const da = angDiff(c.slot, o.slot); if (Math.abs(da) < 0.5) push += Math.sign(da || c.spin) * (0.5 - Math.abs(da)); }
    const next = c.slot + (c.spin * SMART.drift + Math.max(-0.25, Math.min(0.25, push * 0.8))) * dt, tx = pp.x + Math.sin(next) * R, tz = pp.z + Math.cos(next) * R;
    // (a place in a wall or behind one from it: its place moves on round past it, a little quicker, the same way, while it stands)
    const free = this.nav.fits(c, tx, tz) && this.nav.open(c, tx, tz); c.slot = free ? next : next + c.spin * 0.8 * dt; if (!free) return { want: 0, face: toP };
    // (it walks to its place once it has fallen a little behind it, and stands when there: no shuffling on the spot)
    const sx = pp.x + Math.sin(c.slot) * R - c.pos.x, sz = pp.z + Math.cos(c.slot) * R - c.pos.z, l = Math.hypot(sx, sz); c.ringGo = l > (c.ringGo ? 0.3 : 0.8);
    return c.ringGo ? { want: Math.min(walk, 0.4 + l), face: Math.atan2(sx, sz) } : { want: 0, face: toP };
  }
  // ---- an archer (TYPES bow): it keeps its range (bow.keep), backing off at a walk as you close in while there's room
  // behind it (cornered, it strikes with its bow), standing to shoot at a steady beat, and only along a clear line to you,
  // no wall and none of its own in the way (clearShot); else it comes on by the way to you until it has one. Its draw is
  // the tell: the bow raised and drawn, held a moment, then loosed at where you stand then (loose)
  shoot(c, dt, d, P, pp, toP, face, run) {
    const T = c.T, B = T.bow; c.look = toP;
    if ((c.shotT = (c.shotT || 0) - dt) <= 0) { c.shotT = 0.2; c.shotOk = d < B.range && this.clearShot(c, pp); }
    if (d < T.reach + T.r * 0.5 && c.atkCd <= 0 && !this.walled(c, pp, d)) { this.strike(c); return { want: 0, face: toP }; }   // (you're on it: a blow with the bow)
    const room = (a, m = 1.5) => { const x = c.pos.x + Math.sin(a) * m, z = c.pos.z + Math.cos(a) * m; return this.nav.fits(c, x, z) && this.nav.open(c, x, z) && this.clearTo(c, a, m + 0.2, null) >= m && !this.crowded(c, x, z); };
    // (a way to step that it keeps while it's open, the first of these that is: never a new one every frame)
    const keep = (k, list) => { if (c[k] !== undefined && room(toP + c[k])) return toP + c[k]; for (const o of list) if (room(toP + o)) { c[k] = o; return toP + o; } c[k] = undefined; return null; };
    // too close: back off at a walk, facing you, straight away from you if it can, else a little to one side
    if (d < B.keep[0]) { const a = keep('backOff', [Math.PI, Math.PI + 0.7 * c.spin, Math.PI - 0.7 * c.spin]); if (a !== null) { c.backing = true; return { want: T.speed[0] * 1.1, face: a }; } } else c.backOff = undefined;
    // no clear line from close in: a few steps to one side for one, not on into you; else on until it has one
    if (!c.shotOk && d < B.keep[0] + 3) { const a = keep('sideOff', [c.spin * Math.PI / 2, -c.spin * Math.PI / 2]); if (a !== null) return { want: T.speed[0], face: a }; } else c.sideOff = undefined;
    if (!c.shotOk || d > B.keep[1]) { c.look = undefined; return { want: run, face: this.apart(c, face) }; }
    // in range with a clear line: it stands and shoots, one draw every bow.every seconds
    if (c.rangedCd <= 0 && Math.abs(angDiff(toP, c.yaw)) < 0.5) { c.rangedCd = B.every / HASTE; this.strike(c, 'throw'); return { want: 0, face: toP }; }
    return { want: 0, face: toP };
  }
  // a clear line for an arrow from c to you: nothing solid between (sightLine) and none of the others within an arm's
  // length of it
  clearShot(c, pp) {
    if (!this.sightLine(c, pp)) return false; const ax = c.pos.x, az = c.pos.z, ux = pp.x - ax, uz = pp.z - az, L2 = ux * ux + uz * uz;
    for (const o of this.list) { if (o === c || o.dead) continue; const t = ((o.pos.x - ax) * ux + (o.pos.z - az) * uz) / L2; if (t <= 0 || t >= 1) continue; if (Math.hypot(ax + ux * t - o.pos.x, az + uz * t - o.pos.z) < o.T.r + 0.5) return false; }
    return true;
  }
  // The arrow loosed: from its bow hand at where you stand (your chest), on an arc; held if a wall or one of its own has
  // come between since it drew (held: counted, for the tests)
  loose(c) {
    const pp = (c.far ? this.g.net.beasts.prey(c) : this.g.player).pos; if (!c.far && !this.clearShot(c, pp)) { this.held = (this.held || 0) + 1; return; }
    const from = c.body.point?.('mixamorigLeftHand') || c.pos.clone().setY(c.pos.y + c.T.h * 0.75), to = pp.clone().setY(pp.y + 1.2), t = Math.max(0.05, from.distanceTo(to) / ARROW.v), v = to.clone().sub(from).divideScalar(t); v.y += 0.5 * ARROW.grav * t;
    const m = (this.spareArrows ||= []).pop() || makeArrow(); m.position.copy(from); m.lookAt(from.clone().add(v)); this.g.scene.add(m);
    (this.arrows ||= []).push({ m, v, c, dmg: c.T.bow.dmg, life: ARROW.life, stuck: 0 }); this.shots = (this.shots || 0) + 1;
    if (this.near(c) > 0.3) this.g.sound?.('bow');
  }
  // Arrows in flight: one meeting you (from your knees to your head) is a blow (combat.js hitPlayer: blocked, parried or
  // rolled under as any thrown thing); one meeting another creature, a wall, a trunk or the ground stops there, does
  // nothing, and is gone a few seconds later
  flyArrows(dt) {
    const A = this.arrows; if (!A?.length) return; const P = this.g.player, pp = P.pos, Co = this.g.colliders, done = (i) => { this.g.scene.remove(A[i].m); this.spareArrows.push(A[i].m); A.splice(i, 1); };
    for (let i = A.length - 1; i >= 0; i--) {
      const a = A[i], p = a.m.position;
      if (a.stuck) { if ((a.stuck -= dt) <= 0) done(i); continue; }
      const prev = p.clone(); a.v.y -= ARROW.grav * dt; p.addScaledVector(a.v, dt); a.m.lookAt(p.clone().add(a.v)); a.life -= dt;
      let hit = false; if (!P.dead && !a.passed) for (let k = 1; k <= 3 && !hit; k++) { const q = prev.clone().lerp(p, k / 3), y = Math.max(pp.y + 0.35, Math.min(pp.y + 1.75, q.y)); hit = Math.hypot(q.x - pp.x, q.z - pp.z) < 0.45 && Math.abs(q.y - y) < 0.3; }
      if (hit) { if (this.g.combat.hitPlayer(a.c, a.dmg, { from: prev }) === 'dodged') a.passed = true; else { done(i); continue; } }
      let stop = p.y < heightAt(p.x, p.z) || a.life <= 0;
      if (!stop) for (const o of this.list) if (o !== a.c && !o.dead && Math.hypot(o.pos.x - p.x, o.pos.z - p.z) < o.T.r + 0.15 && p.y > o.pos.y && p.y < o.pos.y + o.T.h) { stop = true; this.kinShot = (this.kinShot || 0) + 1; break; }   // (counted: it should never come to this, clearShot)
      if (!stop) for (const k of Co.near(p.x, p.z, 1)) if (Math.hypot(k.x - p.x, k.z - p.z) < k.r && (k.h === undefined || (p.y > (k.y ?? -1e9) && p.y < (k.y ?? 0) + k.h))) { stop = true; break; }
      if (stop) { a.stuck = 4; this.g.sound?.('arrowThud', { at: p.clone() }); }
    }
  }
  // ---- looking where it heard you or lost you: there by its path, then a while looking about (a few steps this way and
  // that, a turn of its head), then back to its post
  search(c, dt) {
    const T = c.T, G = c.goal; c.searchE += dt;
    if (!c.arrived) { const r = this.walk(c, G.x, G.z, T.speed[1] * 0.6, dt); if (r.dist < 1.6 || r.none || c.searchE > 25) { c.arrived = true; c.searchT = rr(...SMART.search); c.peekT = 0; c.route = null; } return r; }
    if ((c.searchT -= dt) <= 0) { c.state = 'return'; c.route = null; c.searchE = 0; return { want: 0, face: c.yaw }; }
    if ((c.peekT -= dt) <= 0) {
      c.peekT = rr(1.3, 2.4); c.peek = null; c.peekYaw = c.yaw + rr(1, 2.4) * (Math.random() < 0.5 ? -1 : 1);
      if (Math.random() < 0.55) for (let i = 0; i < 4; i++) { const a = Math.random() * 6.283, r = rr(2.5, 6), x = G.x + Math.sin(a) * r, z = G.z + Math.cos(a) * r; if (this.nav.fits(c, x, z) && this.nav.open(c, x, z)) { c.peek = { x, z }; break; } }
    }
    if (c.peek) { const r = this.walk(c, c.peek.x, c.peek.z, T.speed[0] * 1.2, dt); if (r.dist < 0.8 || r.none) c.peek = null; return r; }
    return { want: 0, face: c.peekYaw };
  }
  // back to its post (or where it rose), and on with its watch there
  homeward(c, dt) {
    const h = c.post || c.home; c.searchE = (c.searchE || 0) + dt; const r = this.walk(c, h.x, h.z, c.T.speed[0] * 1.3, dt);
    if (r.dist < 1.2 || r.none || c.searchE > 60) { c.state = c.post?.patrol ? 'wander' : 'idle'; c.t = rr(1, 3); c.route = null; }
    return r;
  }
  // ---- at peace: walking its round (post.patrol), a pause at each point; standing its post, facing the way it keeps
  // watch, a look to one side or the other now and then; or, with no post, idling and wandering about where it rose
  watch(c, dt) {
    const T = c.T, Po = c.post;
    if (Po?.patrol?.length) {
      if (c.state !== 'wander') { if (c.t <= 0) { c.state = 'wander'; Po.i = (Po.i + 1) % Po.patrol.length; c.route = null; } return { want: 0, face: c.yaw }; }
      const p = Po.patrol[Po.i], r = this.walk(c, p.x, p.z, T.speed[0], dt); if (r.dist < 1 || r.none) { c.state = 'idle'; c.t = rr(...Po.wait); c.route = null; } return r;
    }
    if (Po) {
      if (Math.hypot(Po.x - c.pos.x, Po.z - c.pos.z) > 2 && c.t <= 0) { c.state = 'return'; c.searchE = 0; return { want: 0, face: c.yaw }; }
      if (c.t <= 0) { c.t = rr(3, 7); c.glance = Math.random() < 0.6 ? rr(-1, 1) : 0; }
      c.state = 'idle'; return { want: 0, face: Po.yaw + (c.glance || 0) };
    }
    if (c.t <= 0) { c.state = Math.random() < 0.5 ? 'idle' : 'wander'; c.t = rr(3, 8); c.wanderYaw = c.pos.distanceTo(c.home) > 15 ? Math.atan2(c.home.x - c.pos.x, c.home.z - c.pos.z) : Math.random() * 6.283; }
    return c.state === 'wander' ? { want: T.speed[0], face: this.avoid(c, c.wanderYaw, 2.5, dt) } : { want: 0, face: c.yaw };
  }
  // walking to (tx, tz) by its path there (nav.js goTo), or straight and round what's in its way where there's no grid;
  // none: there's no way there at all; dist: how far it is
  walk(c, tx, tz, speed, dt) {
    const dist = Math.hypot(tx - c.pos.x, tz - c.pos.z); if (dist < 0.4) return { want: 0, face: c.yaw, dist };
    const wp = this.nav.goTo(c, tx, tz); if (wp === false) return { want: 0, face: c.yaw, dist, none: true };
    const p = wp || { x: tx, z: tz }; let face = Math.atan2(p.x - c.pos.x, p.z - c.pos.z); if (!wp) face = this.avoid(c, face, Math.min(dist, 3), dt);
    return { want: Math.min(speed, 0.5 + dist * 1.5), face: this.apart(c, face), dist };
  }
  // Round what's in front of it, with no grid to go by: the heading nearest the one it wants whose way is open for look
  // metres, going round the same side for a moment after (sideT), so it doesn't dither
  avoid(c, face, look, dt) {
    c.sideT = Math.max(0, (c.sideT || 0) - dt); if (!c.sideT) c.side = 0; if (look < 0.8) return face;
    const open = (a) => this.clearTo(c, a, look, c.T.heavy ? OVER : null) >= look - 0.3; if (open(face)) return face;
    const sides = c.side ? [c.side, -c.side] : [c.spin || 1, -(c.spin || 1)];
    for (const off of [0.5, 1, 1.5, 2.1]) for (const s of sides) if (open(face + s * off)) { c.side = s; c.sideT = 1.5; return face + s * off; }
    return face;
  }
  // a body's width from the others round it: its heading bent away from any closer than that (so a group comes on spread
  // out, not in a file treading on one another's heels)
  apart(c, face) {
    let sx = 0, sz = 0;
    for (const o of this.list) { if (o === c || o.dead || o.T.heavy) continue; const dx = c.pos.x - o.pos.x, dz = c.pos.z - o.pos.z, R = c.T.r + o.T.r + 0.6, d2 = dx * dx + dz * dz; if (d2 > R * R || d2 < 1e-6) continue; const d = Math.sqrt(d2), k = (R - d) / (R * d); sx += dx * k; sz += dz * k; }
    return sx || sz ? Math.atan2(Math.sin(face) + sx * 0.8, Math.cos(face) + sz * 0.8) : face;
  }
  crowded(c, x, z) { for (const o of this.list) if (o !== c && !o.dead && Math.hypot(o.pos.x - x, o.pos.z - z) < c.T.r + o.T.r + 0.2) return true; return false; }
  // Stuck (wanting to go, but hardly moving for half a second: c.jam): your building in its way, it strikes it; else a
  // fresh way, and a moment's walk the way that's most open, leaning where it wanted to go; still stuck after another
  // second, it shoulders a metre that way, so it's never pinned for long. (unjams: how often; the tests' maze keeps count)
  unjam(c, want, dt, face) {
    const moved = Math.hypot(c.pos.x - c.lastP.x, c.pos.z - c.lastP.z), busy = c.ctl || c.state === 'attack' || c.staggerT > 0 || c.rise > 0 || c.hitT > 0;
    c.jam = !busy && want > 0.5 && moved < Math.max(c.speed, 0.5) * dt * 0.3 ? (c.jam || 0) + dt : Math.max(0, (c.jam || 0) - dt * 2); if (c.jam < 0.5) return;
    // (held up by one of its own in front: it waits for it a moment, rather than darting off another way; one standing
    // in its way for good, it goes round after all)
    if (this.crowded(c, c.pos.x + Math.sin(face) * 0.9, c.pos.z + Math.cos(face) * 0.9) && (c.heldT = (c.heldT || 0) + dt) < 2) { c.jam = 0.3; return; }
    c.heldT = 0;
    const wall = this.g.colliders.pick(c.pos.x, c.pos.z, Math.sin(c.yaw), Math.cos(c.yaw), c.T.r + 1.2, (k) => k.ref?.piece || (c.T.heavy && this.fells(k)));   // (or, a Giant, the tree it can knock down)
    if (wall && c.atkCd <= 0 && c.state === 'chase') { this.strike(c); c.jam = 0; return; }
    if (c.route) c.route.at = 0; if (c.nav) c.nav.at = 0;
    let best = face, bs = -1e9; for (let i = 0; i < 12; i++) { const a = face + (i / 12) * Math.PI * 2, sc = this.clearTo(c, a, c.T.heavy ? 5 : 3, c.T.heavy ? OVER : null) + 1.5 * Math.cos(angDiff(a, face)) - (this.crowded(c, c.pos.x + Math.sin(a), c.pos.z + Math.cos(a)) ? 3 : 0); if (sc > bs) { bs = sc; best = a; } }
    if (!(c.free?.t > 0)) { c.free = { dir: best, t: 0.6 }; this.unjams++; }
    if (c.jam > 1.3) { c.shove = { x: Math.sin(best), z: Math.cos(best), t: 0.3, d: 0.3 }; c.jam = 0.5; }
  }
  // How you move (pv: your speed over the ground) and how far that's heard (noise, NOISE), for the ones that think
  listen(dt, P, pp) {
    const v = this.pv; if (this.pp0 && dt > 0) { v.set((pp.x - this.pp0.x) / dt, 0, (pp.z - this.pp0.z) / dt); if (v.length() > 25) v.set(0, 0, 0); } (this.pp0 ||= pp.clone()).copy(pp);   // (a leap across the island isn't speed)
    this.clashT = Math.max(0, this.clashT - dt); const sp = Math.hypot(v.x, v.z), skill = 1 - 0.004 * ((P.stats.skills.sneaking?.level ?? 1) - 1);
    const fight = P.swing > 0 || this.clashT > 0 || performance.now() - (this.g.combat?.lastGuard?.at ?? -1e9) < 600;
    this.noise = P.dead ? 0 : Math.max(sp < 0.4 ? 0 : P.sneaking ? NOISE.sneak * skill : P.sprinting ? NOISE.sprint : NOISE.walk, fight ? NOISE.fight : 0);
  }
  // ---- a boss's dead and the others that think: whose turn it is to come at you, up to ENGAGE; none while the boss
  // charges (they keep out of its way and leave you to dodge it)
  engage(pp) {
    // (with others that think hunting you too, a guard of the maze beside the boss's dead, they share the turns: no more
    // press you at once for there being two kinds of them)
    const boss = this.g.trial?.boss, charging = boss && boss.move?.k === 'charge' && boss.move.ph >= 1;
    const hs = this.list.filter((c) => !c.dead && !c.far && !(c.rise > 0) && (c.summoned || (c.T.smart && !c.T.bow && (c.state === 'chase' || c.state === 'attack')))), free = hs.filter((c) => !c.summoned).length;
    // ...those already swinging keep it; of the others that think, those that haven't just had a turn (turnRest) come
    // before those that have; then the nearest by the way they must go (one with a wall between counts as further). Two at
    // most, three when five or more of the others that think are after you. (Archers keep their distance and take no turn: shoot)
    // (the ones whose turn it is keep it against one a little nearer, so no two swap back and forth)
    const n = free && hs.length >= 5 ? 3 : ENGAGE, key = (c) => (c.state === 'attack' ? -1e3 : 0) + (!c.summoned && c.turnRest > 0 ? 500 : 0) + c.pos.distanceTo(pp) + (c.nav?.ok && !c.navDirect ? 12 : 0) - (c.engaged ? 3 : 0);
    for (const c of hs) c.turnKey = key(c); hs.sort((a, b) => a.turnKey - b.turnKey); hs.forEach((c, i) => { c.engaged = !charging && i < n; });
  }
  // ...the others circle you, each at its own place on a ring a few metres out (slot, drifting round its own way: spin,
  // the ring's radius breathing in and out a little), facing you once there; returns the heading and speed for it
  circle(c, pp, dt) {
    c.slot += c.spin * dt * 0.22; const R = HOLD[0] + (HOLD[1] - HOLD[0]) * (0.5 + 0.5 * Math.sin(c.slot * 1.7)), dx = pp.x + Math.sin(c.slot) * R - c.pos.x, dz = pp.z + Math.cos(c.slot) * R - c.pos.z, l = Math.hypot(dx, dz);
    // (a place in a rock or a wall, you standing by it: it moves on round to one it fits, facing you as it goes)
    // (or one behind a wall from it: it comes on to the ring's edge meanwhile)
    const d = Math.hypot(c.pos.x - pp.x, c.pos.z - pp.z);
    if (!this.nav.fits(c, c.pos.x + dx, c.pos.z + dz) || !this.nav.open(c, c.pos.x + dx, c.pos.z + dz)) { c.slot += c.spin * dt * 1.5; return { face: Math.atan2(pp.x - c.pos.x, pp.z - c.pos.z), want: d > HOLD[1] + 0.5 ? c.T.speed[1] * 0.5 * (c.pace ?? 1) : 0 }; }
    if (d < HOLD[0] - 1) return { face: Math.atan2(c.pos.x - pp.x, c.pos.z - pp.z), want: c.T.speed[1] * 0.5 * (c.pace ?? 1) };   // (too close: backing off first)
    return l > 0.8 ? { face: Math.atan2(dx, dz), want: Math.min(c.T.speed[1] * 0.8 * (c.pace ?? 1), l * 1.2) } : { face: Math.atan2(pp.x - c.pos.x, pp.z - c.pos.z), want: 0 };
  }
  // A skeleton's end: it falls apart where it stands, its bones and skull flung out and clattering down in the cloud it goes
  // in, all in the one moment (a summoned one without the thunder, or a boss's dozen dead would drown him out)
  crumble(c) {
    const at = c.pos.clone(); c.fell = true; this.g.sound?.('boneCrumble', { at }); dust(at.clone().setY(at.y + 0.6), 10, 0xb8ab90, 0.4);
    if (c.summoned) { this.splash(c); this.remove(c); } else this.vanish(c);
  }
  // ---- a giant boss finding its way. Its body is a capsule along its heading (T.body: from how far behind its middle to
  // how far in front) as thick as T.r; gap() is how far a point is from the line down its middle, and the nearest point on it.
  gap(c, x, z) {
    const [b0, b1] = c.T.body || [0, 0], fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), t = Math.max(b0, Math.min(b1, (x - c.pos.x) * fx + (z - c.pos.z) * fz));
    const px = c.pos.x + fx * t, pz = c.pos.z + fz * t; return { d: Math.hypot(x - px, z - pz), x: px, z: pz };
  }
  // how far it could go along heading a before something solid stands in its way (three rays: its middle and its flanks)
  clearTo(c, a, look, filter = BIG) {
    const dx = Math.sin(a), dz = Math.cos(a), w = c.T.r * 0.6; let best = look;
    for (const o of [0, -w, w]) { const k = this.g.colliders.pick(c.pos.x + dz * o, c.pos.z - dx * o, dx, dz, look, filter); if (k) best = Math.min(best, Math.max(0, (k.x - c.pos.x) * dx + (k.z - c.pos.z) * dz - k.r)); }
    return best;
  }
  // Round what still stands between it and where it's going (a wall's stub, a column, the altar): the heading nearest the
  // one it wants whose way is open for a body's length, going round the same side as the last time for a couple of
  // seconds after (sideT), so it doesn't dither from one side of a stub to the other
  steer(c, face, d, dt) {
    c.sideT = Math.max(0, (c.sideT || 0) - dt); if (!c.sideT) c.side = 0; c.stride = false;
    const look = Math.min(d, c.T.r * 2 + 6), open = (a, f) => this.clearTo(c, a, look, f) >= look - 0.5; if (look < c.T.r + 1 || open(face)) return face;
    const sides = c.side ? [c.side, -c.side] : Math.random() < 0.5 ? [1, -1] : [-1, 1];
    for (const off of [0.35, 0.7, 1.05]) for (const s of sides) if (open(face + s * off)) { c.side = s; c.sideT = 2; return face + s * off; }
    if (open(face, STRIDE)) { c.stride = true; return face; }   // (rather than a long way round: over the wall's stub)
    for (const off of [1.4, 1.8, 2.3]) for (const s of sides) if (open(face + s * off)) { c.side = s; c.sideT = 2; return face + s * off; }
    c.stride = true; return face;
  }
  // Stuck: it wants to go but has hardly moved for half a second (c.jam): it walks off a moment the way that's most open,
  // leaning towards you; still stuck after a second and a half, it shoulders a couple of metres that way over half a
  // second (c.shove), so it is never pinned for longer than that. Against a building of yours it strikes it instead.
  // (walking home, trial.js home, it works itself free the same way, leaning towards its arena, and strikes nothing)
  unstick(c, want, dt) {
    const home = c.ctl?.home && c.ctl.want > 0, moved = Math.hypot(c.pos.x - c.lastP.x, c.pos.z - c.lastP.z), busy = home ? false : c.ctl || c.state !== 'chase';
    c.jam = !busy && want > 1 && moved < Math.max(c.speed, 1) * dt * 0.3 ? (c.jam || 0) + dt : Math.max(0, (c.jam || 0) - dt * 2);
    if (c.jam < 0.5) return;
    const f = new THREE.Vector3(Math.sin(c.yaw), 0, Math.cos(c.yaw)), wall = this.g.colliders.pick(c.pos.x, c.pos.z, f.x, f.z, c.T.r + 1.5, (k) => k.ref?.piece);
    if (wall && c.atkCd <= 0 && !home) { this.strike(c); c.jam = 0; return; }
    const pp = home ? (c.route?.ok && c.route.n ? c.route.pts[c.route.i] : c.arena) : c.nav?.ok ? c.nav : this.g.player.pos, toP = Math.atan2(pp.x - c.pos.x, pp.z - c.pos.z); let best = toP, bs = -1e9;   // (leaning the way its path goes, if it has one)
    for (let i = 0; i < 16; i++) { const a = toP + (i / 16) * Math.PI * 2, sc = this.clearTo(c, a, 10) + 3 * Math.cos(angDiff(a, toP)); if (sc > bs) { bs = sc; best = a; } }
    if (!(c.free?.t > 0)) { c.free = { dir: best, t: 1.1 }; this.unsticks++; }   // (counted: with the ways in an arena it should hardly ever come to this, tests/suites/creatures.mjs)
    if (c.jam > 1.5) { c.shove = { x: Math.sin(best) * 2, z: Math.cos(best) * 2, t: 0.5, d: 0.5 }; c.jam = 0.5; }
  }
  // you don't stand inside a giant: it shoulders you aside
  shoulder(c, pp) {
    const T = c.T, q = this.gap(c, pp.x, pp.z), need = T.r * 0.75; if (q.d >= need || Math.abs(pp.y - c.pos.y) > T.h * 0.5) return;
    const dx = pp.x - q.x, dz = pp.z - q.z, l = Math.hypot(dx, dz);
    if (l > 1e-3) { pp.x = q.x + (dx / l) * need; pp.z = q.z + (dz / l) * need; } else { pp.x = q.x + Math.cos(c.yaw) * need; pp.z = q.z - Math.sin(c.yaw) * need; }
  }
  // A boss's foot coming down: a deep thud from where it lands, a puff of dust, and the ground trembling under you near it
  stomp(c, p) {
    const near = Math.max(0, 1 - c.pos.distanceTo(this.g.player.pos) / 50), k = (c.T.size ?? 1.3) / 3.3;
    this.g.sound?.('giantStep', { at: p, k }); if (near > 0) addShake(0.42 * near * near * k);
    dust(p.setY(Math.max(p.y, c.pos.y) + 0.1), 2, 0x7a6c5c, 0.35 * k); stepFx(p, k);   // (a puff of dust round the foot and grit thrown up: bossblows.js)
  }
  // what a creature stands on: the ground, or a floor or a site's steps within reach
  groundAt(x, z, y) { const g = this.g; return Math.max(groundAt(x, z), g.build?.floorAt(x, z, y) ?? -1e9, g.structures?.floorAt(x, z, y) ?? -1e9); }
  // A wall (one you built, or a site's) between it and you, standing taller than your waist and its own: a blow struck
  // at you through it goes into the wall instead (hitBuildings), so inside your house you're safe from what's outside
  // (the line between must pass through one, or within a hand of it; through it alone if either of you stands right
  // against it: a skeleton pressed against the boulder you're hiding by can still reach round it to you)
  walled(c, pp, d) {
    const top = Math.max(c.pos.y, pp.y) + 0.8, low = Math.min(c.pos.y, pp.y) + 1.5, ax = c.pos.x, az = c.pos.z, ux = pp.x - ax, uz = pp.z - az, L2 = Math.max(1e-6, ux * ux + uz * uz);
    for (const k of this.g.colliders.near((ax + pp.x) / 2, (az + pp.z) / 2, d / 2 + 1)) {
      if (k.low || !(k.ref?.piece || k.ref?.site) || !(k.h === undefined || ((k.y ?? 0) + k.h > top && (k.y ?? 0) < low))) continue;
      let R = k.r + 0.35; if (Math.hypot(ax - k.x, az - k.z) < R + 0.15 || Math.hypot(pp.x - k.x, pp.z - k.z) < R + 0.15) R = k.r;
      const t = Math.max(0, Math.min(1, ((k.x - ax) * ux + (k.z - az) * uz) / L2)); if (Math.hypot(ax + ux * t - k.x, az + uz * t - k.z) < R) return true;
    }
    return false;
  }
  // a tree a Giant's blow would bring down: none of the great ones
  fells(k) { const r = k.ref; return r?.cx !== undefined && r.s > 0 && SPECIES[r.sp]?.res === 'tree' && this.g.harvest.treeSize(r).girth < FELL_GIRTH; }
  hitBuildings(c) {
    const B = this.g.build, f = new THREE.Vector3(Math.sin(c.yaw), 0, Math.cos(c.yaw));
    // (a Giant's club goes through a tree in its way, Valheim's trolls' way: it comes down the way the blow went)
    if (c.T.heavy && !c.boss) { const k = this.g.colliders.pick(c.pos.x, c.pos.z, f.x, f.z, c.T.reach + c.T.r * 0.5, (q) => this.fells(q)); if (k) this.g.harvest.fell(k, SPECIES[k.ref.sp], f, { chain: true, w: 0.5 }); }
    if (!B) return;
    const hit = this.g.colliders.pick(c.pos.x, c.pos.z, f.x, f.z, c.T.reach + c.T.r, (k) => k.ref?.piece); if (hit) B.damage(hit.ref.piece, rr(c.T.dmg[0], c.T.dmg[1]) * c.dmgK * (c.T.heavy ? 2 : 1));
  }
  // Cover from a boss's blow: something standing between where it comes from and where it would land (a wall, a column,
  // the boulders round the Labyrinth's ruin, what you built: what stops a giant, BIG, standing higher than a man's waist
  // over the lower of the two; not the rubble, nor the trees and rocks it tramples). One the blow starts in, or its
  // target stands in, doesn't count: the axe biting beside a column, a skeleton pressed against a boulder.
  cover(from, to) {
    const ax = from.x, az = from.z, ux = to.x - ax, uz = to.z - az, L2 = ux * ux + uz * uz; if (L2 < 0.01) return false;
    const low = Math.min(from.y, to.y) + 1.2;
    for (const k of this.g.colliders.near(ax + ux / 2, az + uz / 2, Math.sqrt(L2) / 2 + 1)) {
      if (!BIG(k) || (k.h !== undefined && (k.y ?? 0) + k.h < low)) continue;
      if (Math.hypot(ax - k.x, az - k.z) < k.r || Math.hypot(to.x - k.x, to.z - k.z) < k.r) continue;
      const t = clamp(((k.x - ax) * ux + (k.z - az) * uz) / L2, 0, 1); if (Math.hypot(ax + ux * t - k.x, az + uz * t - k.z) < k.r * 0.9) return true;
    }
    return false;
  }
  // A boss's blow on what you built (Valheim's way: a boss breaks what stands in its way): every piece of yours with a part
  // within r of at (given arc, within arc radians either side of its heading too), no higher than the beast stands, each
  // once, as hard as the blow (dmg: [lo, hi]) twice over, as a giant's blow on a wall is (hitBuildings). Returns how many.
  smash(c, at, r, dmg, arc) {
    const B = this.g.build; if (!B || c.far) return 0; const hit = new Set();
    for (const k of this.g.colliders.near(at.x, at.z, r + 1)) { const p = k.ref?.piece; if (!p || p.gone || hit.has(p) || p.pos.y > c.pos.y + c.T.h) continue;
      const dx = k.x - at.x, dz = k.z - at.z; if (Math.hypot(dx, dz) - k.r > r || (arc !== undefined && Math.abs(angDiff(Math.atan2(dx, dz), c.yaw)) > arc)) continue; hit.add(p); }
    for (const p of hit) B.damage(p, rr(dmg[0], dmg[1]) * c.dmgK * 2);   // (each after all are found: a piece broken takes its colliders with it)
    this.smashed = (this.smashed || 0) + hit.size; return hit.size;   // (smashed: counted, for the tests)
  }
  throwThorn(c) { this.g.combat?.throwAt(c, c.T.ranged.dmg, { from: c.body.hand?.() }); }
  // A blow (or a throw: kind) taken up: its timing from the body's clip (models.js cue), or a quick one while the body
  // isn't in yet. atkE counts up from the start; the blow lands at hitAt, the move is over at atkT, and the next can't
  // start until it is.
  // Every blow is told before it comes (Patch 29, Valheim's way): the creature's cry as it gathers itself (a hog's
  // snorting grunt, a dryad's creak and hiss, a skeleton's rattle, a giant's grunt: sound.js windup), the wind-up held at
  // its height a moment (models.js BLOWS tense), then the whoosh of it coming in just before it lands.
  strike(c, kind = 'attack') {
    const T = c.T, q = c.body.cue?.(kind) || { hit: T.heavy ? 0.65 : 0.3, dur: T.heavy ? 1.1 : 0.55 };
    c.state = kind; c.blowN = (c.blowN || 0) + 1; c.atkE = 0; c.hitAt = q.hit; c.atkT = q.dur; c.hitDone = false; c.blowAt = null;
    // (one that thinks waits longer between its blows, keeping its distance meanwhile, and after its turn's blows stands back
    // a while if another is waiting: SMART turn, rest)
    if (kind === 'attack' && T.smart && !c.summoned) { c.blows = (c.blows || 0) + 1; if (c.blows >= SMART.turn) { c.blows = 0; c.turnRest = SMART.rest; } }
    this.windup(c, kind); if (kind === 'throw' && T.bow) return q;
    if (kind === 'attack') { const gap = T.heavy ? rr(1, 1.6) : rr(0.4, 1); c.atkCd = T.smart && !c.summoned ? Math.max(SMART.cycle, q.dur + 0.25) : c.boss ? q.dur + gap : Math.max(q.dur + 0.12, (q.dur * SWIFT + gap) / HASTE) + (c.summoned && T.risen ? rr(...GAP) / HASTE : 0); }
    return q;
  }
  // the sound of it coming
  windup(c, kind) {
    const g = this.g, T = c.T; if (kind === 'throw' && !T.bow) { g.sound?.('thornCast', this.near(c)); return; } g.sound?.('windup', { at: c.pos, type: c.type, young: c.young });
    if (kind === 'throw') { if (this.near(c) > 0.6) g.sound?.('bowDraw'); } else g.sound?.('swing', { at: c.pos, delay: Math.max(0, c.hitAt - 0.22), heavy: T.heavy, kind: 'axe' });   // (an archer's draw: its tell, the bow's creak heard close by)
  }
  // A blow parried (combat.js): the one that struck thrown back from where you stand (from), its blow broken off, reeling
  // for STAGGER.secs (models.js: its stagger, over its body's own weight), unable to strike or turn after you, and taking
  // double damage meanwhile (hurt). Never a boss. Returns whether it staggered.
  stagger(c, from, secs = STAGGER.secs) {
    if (!c || c.dead || c.boss) return false; if (c.far) this.g.net.beasts.reel(c, secs);
    c.staggerT = secs; c.hitT = Math.max(c.hitT || 0, secs); c.atkCd = Math.max(c.atkCd || 0, secs + 0.4); c.rangedCd = Math.max(c.rangedCd || 0, secs + 1);
    if (c.state === 'attack' || c.state === 'throw') { c.state = 'chase'; c.hitDone = true; }
    const dx = c.pos.x - from.x, dz = c.pos.z - from.z, l = Math.hypot(dx, dz) || 1, push = c.T?.heavy ? STAGGER.heavyPush : STAGGER.push;
    c.shove = { x: (dx / l) * push, z: (dz / l) * push, t: 0.3, d: 0.3 };
    this.g.sound?.('stagger', { at: c.pos.clone?.() ?? c.pos, type: c.type, young: c.young });
    return true;
  }
  // Stunned by the hero's roar (trial.js ROAR) for secs, far longer than a parry's reel: it stands where it is, swaying, now
  // and then reeling again, lights going round its head, and neither comes on nor strikes nor runs. Blows do it no more harm
  // than they would (hurt). Never a boss
  stun(c, secs) { if (!c || c.dead || c.boss) return false; if (c.far) { this.g.net.beasts.reel(c, secs, true); return true; } this.stagger(c, this.g.player.pos, secs); c.stunT = secs; c.stun0 = secs; return true; }
  dazed(c, dt) {
    c.stunT -= dt; const e = c.stun0 - c.stunT; c.reel = e % 4.2 < 1.7; if (c.stunT <= 0 || c.staggerT <= 0) { c.stunT = 0; c.reel = false; return; }
    if ((c.dazeT = (c.dazeT || 0) - dt) > 0 || c.pos.distanceTo(this.g.player.pos) > 60) return; c.dazeT = 0.09;
    const h = c.T.h * (c.young ? 0.6 : 1), r = 0.28 + h * 0.12, y = c.pos.y + h * 1.08 + 0.15; for (const k of [0, 1, 2]) { const a = e * 3.4 + k * 2.094; spawn(_dz.set(c.pos.x + Math.cos(a) * r, y + Math.sin(e * 2 + k) * 0.06, c.pos.z + Math.sin(a) * r), _dv.set(0, 0.05, 0), { life: 0.42, size: 0.05 + h * 0.022, col: 0xffd060, k: 2.6, cover: 0.3, near: true, fade: 0.01 }); }
  }
  // how loud something a creature does is where you stand (full within 6 m, gone by 40)
  near(c) { return Math.max(0, Math.min(1, 1 - (c.pos.distanceTo(this.g.player.pos) - 6) / 34)); }
  // creatures in an arc in front of a point (for melee)
  inArc(from, yaw, reach, arc = 1.1) {
    const out = [];
    // (the Chimera's serpent, its head on the ground, is met there: c.low, game/chimera-fight.js)
    for (const c of this.list) { if (c.dead) continue; if (c.low) { const dx = c.low.x - from.x, dz = c.low.z - from.z, d = Math.hypot(dx, dz) - c.low.r; if (d <= reach && (d <= 0.5 || Math.abs(angDiff(Math.atan2(dx, dz), yaw)) <= arc)) { out.push(c); continue; } } const q = c.T.body ? this.gap(c, from.x, from.z) : c.pos, dx = q.x - from.x, dz = q.z - from.z, d = Math.hypot(dx, dz) - c.T.r; if (d > reach) continue; if (Math.abs(angDiff(Math.atan2(dx, dz), yaw)) > arc && d > 0.5) continue; if (Math.abs(c.pos.y - from.y) > c.T.h + 1.5) continue; out.push(c); }
    return out;
  }
  // ---- health bars over creatures that are hurt or hunting you
  updatePlates() {
    const P = this.g.player.pos, v = new THREE.Vector3();
    const show = this.list.filter((c) => !c.dead && (c.hp < c.max || c.state === 'chase' || c.state === 'attack' || c.state === 'throw' || c.boss) && c.pos.distanceTo(P) < 30).slice(0, 8);
    for (const [c, el] of this.plates) if (!show.includes(c)) { el.remove(); this.plates.delete(c); }
    for (const c of show) {
      if (c.boss) continue;
      let el = this.plates.get(c);
      if (!el) { el = document.createElement('div'); el.className = 'plate'; el.innerHTML = `<b>${c.T.name}${`<i class="lvl" title="Level ${c.level}">${icon('owl')}</i>`.repeat(c.level)}</b><span><u></u></span>`; /* an owl for each level (same levels as before) */ this.box.appendChild(el); this.plates.set(c, el); }
      v.copy(c.pos); v.y += c.T.h + 0.5; v.project(camera);
      if (v.z > 1) { el.style.display = 'none'; continue; }
      el.style.display = ''; el.style.transform = `translate(${(v.x * 0.5 + 0.5) * innerWidth}px, ${(-v.y * 0.5 + 0.5) * innerHeight}px) translate(-50%, -100%)`;
      el.querySelector('u').style.width = (c.hp / c.max) * 100 + '%';
    }
  }
  toJSON() { return []; }
}
