// Gathering from the world. Trees take axe blows until they topple, crash down and leave a log; chop the log into wood.
// Bushes, and the stumps, fallen logs and driftwood lying about, are cut up for wood where they stand. Rocks and boulders
// give stone (and lightstone in the Yleos hills) to a pickaxe. Olive, pomegranate and oak trees can be picked for fruit,
// which grows back a day after the picking, and the meadows' tomato bushes for tomatoes, likewise. Every blow that lands is felt
// (Valheim's way, tester 14 Nov): the camera kicks by how hard it was (render/fx.js punch), heavy ones hold the swing a
// moment (player.hitStop), and chips, splinters, stone, sparks or leaves fly by what was struck; the wrong tool only clinks.
// A felled tree falls with its own weight, crushing whatever it comes down on (crush), and as it crashes down it pops into
// a log nearly as thick as its trunk that rolls down the slopes (Timber, below).
import * as THREE from 'three';
import { SPECIES, STRIDE, CELL } from '../world/flora.js';
import { biomeWeights, hash2, WORLD } from '../world/gen.js';
import { groundAt } from '../world/groundcut.js';
import { waterAt, riverAt } from '../world/river.js';
import { burst, dust, addShake, punch, impact, spark, bite } from '../render/fx.js';
import { voice } from '../audio/sound.js';
import { trunkMat, BARK_UV_MAT } from '../world/trees.js';
import { barkAt } from '../world/wood.js';
import { cutTree, logGeo, CUT_Y } from '../world/felled.js';
import { OWN } from '../world/flora-pack.js';
import { clearGrass } from '../world/grass.js';
import { clamp, smooth } from '../util/math.js';
import { pixelate } from '../render/pixel.js';

// Tree toughness and what it gives, by species
const BIG = new Set(['oak', 'plane', 'holm']), SMALL = new Set(['pomegranate', 'fig', 'cypress']);
const TREE_DROPS = {
  olive: [['oliveSeed', 0.5, 1, 2]], oak: [['acornSeed', 0.5, 1, 2]], pomegranate: [['pomegranateSeed', 0.5, 1, 2]],
  qpine: [['resin', 0.8, 1, 2], ['pineCone', 0.5, 1, 1]], fir: [['resin', 0.8, 1, 2], ['firCone', 0.5, 1, 1]], cypress: [['resin', 0.5, 1, 1]],
  qtree: [['feather', 0.3, 1, 2]], plane: [['feather', 0.4, 1, 2]], holm: [['acornSeed', 0.3, 1, 1]],
};
const FRUIT = { olive: ['olive', 3, 5], pomegranate: ['pomegranate', 2, 3], oak: ['acorn', 2, 4] };
// A tree picked bears again a whole game day (FRUIT_REGROW, in days) after it was picked, timed from the picking (picked:
// "cx,cz,i" → when, in days and the share of one, as the tomatoes are). It used to be by the calendar day: picked just
// before dawn it bore again just after it, and every night slept in bed ripened every tree on the island. (An older
// save's whole days count as picked at that day's dawn)
const FRUIT_REGROW = 1;
// How thick a felled tree's trunk really is: the solid model's points between 0.6 and 1.6 m above the ground (in its own
// units at this scale), their middle distance from the trunk's axis; the log it leaves and its stump take that girth
// (before, both came from the collider, about the same for every tree)
function trunkRadius(geo, s) {
  const p = geo.attributes.position, lo = 0.6 / s, hi = 1.6 / s, xs = [], zs = []; let cx = 0, cz = 0;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > lo && y < hi) { xs.push(p.getX(i)); zs.push(p.getZ(i)); cx += p.getX(i); cz += p.getZ(i); } }
  if (xs.length < 6) return null;
  cx /= xs.length; cz /= xs.length; const d = xs.map((x, i) => Math.hypot(x - cx, zs[i] - cz)).sort((a, b) => a - b);
  return d[Math.floor(d.length / 2)] * s;
}
const treeHP = (name, s) => (name === 'titan' ? 420 : BIG.has(name) ? 110 : SMALL.has(name) ? 40 : 70) * s;   // (a giant of the old forest takes a long while)
const rockHP = (name, s) => (name === 'boulder' ? 70 : 30) * s;
// Bushes and the woody things on the ground an axe cuts up for wood (tester, 14 Nov: "hit them a few times, then collect
// some wood"). A shrub takes blows by its height (under BUSH_H[0] two and one wood, under BUSH_H[1] three and two, taller
// four and three), the broom's whippy stems and the leafy bushes giving a little fiber too; the forest floor's stumps
// and fallen logs and the shore's driftwood are wood through and through, and a tomato bush's woody stems give a good
// armful (6 to 8, the design's numbers; Patch 20). The small plants (lavender, ferns, flowers, tall grass, moss, reeds)
// are left alone. Each is found by the blow among its near cell's items (most have no collider: you walk through bushes)
// and removed through the vegetation, so a save remembers it as it does a tree.
const WOODY = {
  bush: { leafy: true, extra: [['fiber', 0.35, 1, 1]] }, myrtle: { leafy: true }, broom: { leafy: true, extra: [['fiber', 0.6, 1, 2]] }, redbush: { leafy: true, extra: [['fiber', 0.25, 1, 1]] },
  stump: { hits: 4, wood: 2 }, log: { hits: 5, wood: 3 }, driftwood: { hits: 3, wood: 2 }, tomato: { leafy: true, hits: 3, wood: [6, 8] },
};
// A tomato bush picked bare grows its fruit back in a game day; picking gives 8 to 12 tomatoes and now and then a seed
const TOMATO = { regrow: 1, n: [8, 12], seed: 0.25 };
// A felled tree's stump: three blows of an axe, one or two wood
const STUMP = { hits: 3, wood: [1, 2] };
const WOODY_SP = SPECIES.map((s) => WOODY[s.name] || null), BUSH_H = [0.9, 1.6], SP_TOMATO = SPECIES.findIndex((s) => s.name === 'tomato');
// how far along a blow (from x, z the way dx, dz) a circle of radius r centred ox, oz from it is met, or null if it is missed
const along = (ox, oz, r, dx, dz) => { const t = ox * dx + oz * dz; if (t < -r) return null; const px = ox - dx * t, pz = oz - dz * t, d2 = px * px + pz * pz, rr = (r + 0.35) ** 2; return d2 > rr ? null : Math.max(0, t - Math.sqrt(rr - d2)); };
// ---- Timber (tester, 20 Nov: "physics on the trees"). A felled tree turns on its stump's cut (CUT above the ground) the
// way the last blow sent it, as a pole falls from its foot: slow to start and quicker as it leans, gravity's pull the
// weaker the taller the tree, a little air drag on the crown (FALL). It stops where some part of it meets the ground
// (sampled along the trunk with groundAt), a rock, a wall or another tree (fallHit), jolting back a little off a hard
// knock on anything but the ground; its trunk thickens into the crown towards the top (clear), so a crown lands in a
// neighbour's branches and not only the bare trunk against its bark. Meeting another tree it leans on it, unless it is
// the bigger of the two by a fifth in trunk (girth squared times height, size), when it breaks that one too and both come
// down; the second can never break a third (chain). FALL.pop after it crashes onto the ground (or comes to rest leaning
// on another tree) it pops into a log, Valheim's way: chips, dust, a shower of its leaves and a thud, and the log bounces
// and rolls on from there (before, it lay a second and then shrank away; the player, 2 Dec: "I want it to just
// immediately pop off a little bit, becomes wood").
const GRAV = 9.8, CUT = 0.35;
const FALL = { push: 0.3, k: 1.1, drag: 0.08, max: 2.2, step: 0.025, pop: 0.08, bigger: 1.2 };
const size = (t) => t.girth * t.girth * t.tall;
// The log it leaves (the player, 2 Dec: "the width of it to be 80–90% as big as the original tree"): LOG.width of the
// trunk's girth, LOG.length of the tree's height (its bare trunk, about), so a great tree leaves a great log. What it
// splits into grows with its size, but slowly (wood: 5 at a cubic metre of log, to the power 0.3): a sapling's 3 or 4,
// a meadow oak's 6 to 10, the greatest olives' and planes' 13; and it takes LOG.hp0 and LOG.hp a piece of wood in blows
// (a crude axe: 2 blows for a sapling's log, 3 or 4 for most, 5 for the greatest).
const LOG = { width: 0.85, length: 0.45, min: 2.4, max: 10, hp0: 10, hp: 4 };
const logWood = (vol) => Math.round(clamp(5 * vol ** 0.3, 2, 16));
// ---- A falling tree hurts (the player, 2 Dec: "if a tree falls on our hero, it's damaging him; in the early levels it can
// immediately kill him… if it falls on animals, it kills them immediately"). Valheim's way: a blow on contact, by the
// tree. Its trunk sweeps down as a capsule (crush: the trunk, and its crown as far out as it meets the ground, fallHit,
// and CRUSH.reach more for its bark and twigs), and whatever it crosses beyond the cut while it moves at least CRUSH.v
// m/s there takes one blow. On you, a blunt one no shield holds (a roll still takes you clear), of CRUSH.least for the
// smallest tree, growing with the trunk (size, girth² × height, to the power CRUSH.p, about its cube root) to
// CRUSH.most. Through armour (combat.js armorReduce): the smallest (45) kills a fresh hero (25 health) even in the
// first set (17 armour: 28 gets through); a middling meadow tree (size 6: 119) kills him in that set unless he has eaten
// well (102), and takes 81 in the Cretan set (38) and 50 in the Corinthian (71); the greatest olives and planes (size
// 25: 185) leave a hero in full Corinthian with three good meals (125 health) at about 11, and kill any less armoured
// or less fed. Every beast it comes down on is killed outright; a giant or a boss takes CRUSH.big times the blow (the
// greatest tree: 555, an eighth of the Minotaur).
const CRUSH = { v: 2.5, least: 45, m0: 0.25, p: 0.307, most: 190, crown: 0.4, reach: 0.3, big: 3, knock: 5 };
// A log is a rigid round trunk: its two ends are points held a length apart, each a radius off whatever it touches (the
// ground at points all along it, the round colliders of trunks, rocks, posts and walls, the stumps, the other logs),
// moved in substeps short enough that a fast log can't pass through a thin trunk (position-based, as games do it).
// Across its length it rolls: two thirds of gravity's pull down the slope (the rest goes into spinning it, as for any solid
// cylinder) against a little rolling resistance, so it stays put on gentle ground (under about 10°: roll) but once going
// rolls on down to about 6° (rolling) and gathers speed on steeper ground; along its length it slides only where the
// ground falls more steeply than its friction holds (about 31°). It bounces a little off a hard knock and glances off
// what it strikes at an angle (only the end that strikes is stopped); it floats where it reaches the sea, the river or the
// lake, and in the river the current takes it downstream (Patch 24: over the falls, too). Still for a
// moment, it sleeps (no more work) and is the splittable log there.
const ROLL = { mu: 0.6, roll: 0.12, rolling: 0.07, bounce: 0.22, wall: 0.3, wallMu: 0.3, sleepV: 0.06, sleepT: 0.5, maxV: 16, step: 1 / 120, steps: 8, iters: 3, life: 45, pop: 1.2, hurt: 2.2, most: 20 };
const GROUND = { ground: true };   // (what fallHit returns for the ground)
const _B = new THREE.Vector3(), _T = new THREE.Vector3(), _F = new THREE.Vector3(), _U = new THREE.Vector3();
const _a = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3(), _n = new THREE.Vector3(), _q = new THREE.Vector3(), _t = new THREE.Vector3(), _Q = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), UP_ = new THREE.Vector3(0, 1, 0);
const shrink = (x, d) => (x > d ? x - d : x < -d ? x + d : 0);   // (friction: takes up to d off a speed, never past naught)
// the ground under x, z: its height and slope, into out (h, the height; sx, sz, how it rises per metre along x and z;
// water: true where the land lies under the water, whose face, a little up the log, stands in: it floats; cx, cz: the
// current there, in the river)
function floorAt(x, z, R, out) {
  const h = groundAt(x, z), wl = waterAt(x, z), sea = Math.max(WORLD.SEA, wl) - R * 0.6, e = 0.4; out.water = h < sea; out.cx = out.cz = 0;
  if (out.water) { out.h = sea; out.sx = out.sz = 0; const r = wl > WORLD.SEA ? riverAt(x, z) : null; if (r) { out.cx = r.fx * r.speed; out.cz = r.fz * r.speed; } return out; }
  out.h = h; out.sx = (groundAt(x + e, z) - h) / e; out.sz = (groundAt(x, z + e) - h) / e; return out;
}
// push a log's ends a, b so its point u of the way along moves d along n (each end by its share: the nearer end more)
function push(a, b, u, n, d) { const wa = 1 - u, wb = u, s = d / (wa * wa + wb * wb); a.addScaledVector(n, wa * s); b.addScaledVector(n, wb * s); }
// How deep a log (ends a, b, radius R) sinks into an upright round thing (centre ox, oz, radius r, from y0 up to y1), the
// way out into n and the point along the log in HIT.u; -Infinity if it's clear. A low one (a stone, a stump) it can ride
// up and over, a tall one (a trunk, a wall) only push it aside
const HIT = { u: 0 };
function column(a, b, R, ox, oz, r, y0, y1, n) {
  const abx = b.x - a.x, abz = b.z - a.z, l2 = abx * abx + abz * abz, u = l2 > 1e-6 ? clamp(((ox - a.x) * abx + (oz - a.z) * abz) / l2, 0, 1) : 0.5; HIT.u = u;
  const qx = a.x + abx * u, qy = a.y + (b.y - a.y) * u, qz = a.z + abz * u, dx = qx - ox, dz = qz - oz, d = Math.hypot(dx, dz);
  if (d > r + R) return -Infinity;
  if (qy >= y0 && qy <= y1) {
    const side = r + R - d, up = y1 + R - qy;
    if (up < side) { n.set(0, 1, 0); return up; }
    if (d > 1e-4) n.set(dx / d, 0, dz / d); else n.set(-abz, 0, abx).normalize();
    return side;
  }
  const k = d > r ? r / d : 1, py = qy > y1 ? y1 : y0; n.set(dx - dx * k, qy - py, dz - dz * k); const l = n.length();   // (above or below it: against its rim)
  if (l >= R) return -Infinity; if (l > 1e-5) n.divideScalar(l); else n.set(0, 1, 0);
  return R - l;
}
// the nearest points of two segments (p1-q1, p2-q2), as fractions along each, into SS (Ericson, Real-Time Collision Detection 5.1.9)
const SS = [0, 0], _d1 = new THREE.Vector3(), _d2 = new THREE.Vector3(), _r = new THREE.Vector3();
function segSeg(p1, q1, p2, q2) {
  _d1.subVectors(q1, p1); _d2.subVectors(q2, p2); _r.subVectors(p1, p2);
  const a = _d1.dot(_d1), e = _d2.dot(_d2), f = _d2.dot(_r); let s = 0, t = 0;
  if (a <= 1e-8 && e <= 1e-8) { SS[0] = SS[1] = 0; return; }
  if (a <= 1e-8) t = clamp(f / e, 0, 1);
  else { const c = _d1.dot(_r); if (e <= 1e-8) s = clamp(-c / a, 0, 1); else { const b = _d1.dot(_d2), dn = a * e - b * b; s = dn > 1e-8 ? clamp((b * f - c * e) / dn, 0, 1) : 0; t = (b * s + f) / e; if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); } else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); } } }
  SS[0] = s; SS[1] = t;
}
// The logs' own sounds are sound.js's (none of the recordings is a log rolling): a live voice for each log rolling, its
// rumble louder and brighter the faster it goes and following it (voice('logRumble')), and a deep wooden thud, cracking
// from a hard blow, when it lands or strikes something (logThud), placed and mixed as the game's other sounds are.

export class Harvest {
  constructor(g) {
    this.g = g; this.hp = new Map(); this.picked = new Map(); this.falling = []; this.logs = []; this.seq = 0; this.stumps = []; this.trees = new Map();
    this.bare = new Map(); this.bareT = 0;   // (the tomato bushes picked: "cx,cz,i" → when, in days)
    this.stumpMeshes = new Map();   // (one batch for each look of each tree: drawStumps)
  }
  // A strike landed (from player.onStrike): find what's in front and hit it with the held item
  strike(item) {
    const P = this.g.player, dir = new THREE.Vector3(Math.sin(P.yaw), 0, Math.cos(P.yaw));
    // (a tree, rock, log or stump: never one of the layout's empty slots, drawn at no size, review: felled from thin air)
    const c = this.g.colliders.pick(P.pos.x, P.pos.z, dir.x, dir.z, 2.3, (c) => c.ref && ((c.ref.sp !== undefined && !WOODY_SP[c.ref.sp] && c.ref.s > 0) || c.ref.log || c.ref.stump)), w = this.woodyAhead(P.pos, dir, 2.3);
    if (w && (!c || w.t <= (along(c.x - P.pos.x, c.z - P.pos.z, c.r, dir.x, dir.z) ?? Infinity))) return this.hitWoody(w, item, dir);   // (whichever the blow meets first)
    if (!c) return false;
    const at = new THREE.Vector3(c.x - dir.x * c.r * 0.9, P.up(1.1), c.z - dir.z * c.r * 0.9);
    if (c.ref.log) return this.hitLog(c, item, at);
    if (c.ref.stump) return this.hitStump(c.ref.stump, item, at, dir);
    const sp = SPECIES[c.ref.sp];
    if (sp.res === 'tree') return this.hitTree(c, sp, item, at, dir);
    if (sp.res === 'rock') return this.hitRock(c, sp, item, at, dir);
    return false;
  }
  // (a toast for the wrong tool, once in a while; a blow with it only clinks, and the strike says so, 'clink', so the tool
  // isn't worn by it: game.js)
  warn(key, msg) { if (this[key]) return; this.g.hud.toast(msg); this[key] = true; setTimeout(() => (this[key] = false), 6000); }
  // (what a blow took off a tree, a log, a rock, said where it landed: hud.js damageNumber)
  told(at, n) { this.g.hud.damageNumber?.(at, n, { thing: true }); }
  dmg(item, kind) { const d = item?.dmg?.find(([, k]) => k === kind)?.[0] ?? 0; return d; }
  hitTree(c, sp, item, at, dir) {
    const { player } = this.g, id = `${c.ref.cx},${c.ref.cz},${c.ref.i}`;
    if (!item?.chop) { burst(at, { color: 0x7a5236, n: 3, speed: 1.5 }); punch(0.1, dir); this.g.sound?.('clink', true); this.warn('warned', 'You need an <b>axe</b> to fell trees'); return 'clink'; }
    const max = treeHP(sp.name, c.ref.s), hp = (this.hp.get(id) ?? max) - this.dmg(item, 'slash') * player.stats.damageK('axe');
    player.stats.train('axe', 12.5); this.told(at, this.dmg(item, 'slash') * player.stats.damageK('axe'));
    // (a sapling's blow is a light one, a great trunk's a heavy one; every one a solid thud that holds the swing a moment
    // where the axe bites, a great trunk's longer; it rings lower too. The kick: render/fx.js punch's ladder)
    const size = Math.min(2, max / 70), k = clamp(0.16 + 0.1 * size, 0.18, 0.36);
    // (harder since Patch 45: the chips fly back at you, the view is knocked and shudders, the swing sticks in the wood, and
    // leaves come down out of the crown)
    impact(at, 'wood', k); bite(at, dir, 'wood', 0.35 + 0.3 * size, groundAt(at.x, at.z)); punch(clamp(0.5 + 0.17 * size, 0.55, 0.85), dir); addShake(0.05 + 0.05 * size); player.hitStop(size > 1.2 ? 0.09 : 0.065);
    if (sp.name !== 'dead' && sp.name !== 'qdead' && sp.name !== 'titan') { const T = this.treeSize(c.ref), up = 3.4 + 2 * Math.random(); for (let i = 0; i < 3; i++) { const a = Math.random() * 6.283, d = Math.random() * T.crown * 0.7; impact(_t.set(c.x + Math.cos(a) * d, c.y + up, c.z + Math.sin(a) * d), 'leaves', -0.2); } }
    this.g.sound?.('chop', 1.25 - 0.15 * size);
    this.wobble(c, dir);
    if (hp > 0) { this.hp.set(id, hp); return true; }
    this.hp.delete(id); this.fell(c, sp, dir); return true;
  }
  // the tree shakes with every blow, its crown swaying away from you (vegetation.js shake)
  wobble(c, dir) { this.g.veg.shake(c.ref.cx, c.ref.cz, c.ref.i, dir.x, dir.z); this.g.startle(c.ref); }
  // The last blow: the tree comes away from its stump and falls (topple). o.chain: knocked down by another falling tree,
  // so it can't knock down another itself (and isn't the player's doing: no skill, no kick); o.w: how fast it starts to turn
  fell(c, sp, dir, o = {}) {
    const { veg, colliders, player } = this.g, r = c.ref;
    veg.remove(r.cx, r.cz, r.i); colliders.removeOne(c); this.hp.delete(`${r.cx},${r.cz},${r.i}`);
    const v = veg.near.get(r.cx + ',' + r.cz)?.items, k = r.i * STRIDE, T = this.treeSize(r);
    // (our own trees are cut through where the axe went in, world/felled.js: the piece over the cut falls, and the foot of
    // that very tree stays, standing just as it was drawn; the carved giants, and a tree without the packs, tip over whole)
    const look = v ? v[k + 1] : 0, P = veg.geoFor(r.sp, look), own = P.own && cutTree(P.geo, sp.name, look), yaw = v ? v[k + 5] : 0, { cut } = T, y = (own && veg.footY(r.cx, r.cz, r.i)) ?? c.y;
    const obj = own ? veg.single(r.sp, look, own.top, barkAt(BARK_UV_MAT, c.x, c.z)) : veg.single(r.sp, look); obj.rotation.y = yaw; obj.scale.setScalar(r.s); obj.position.y = -cut;
    const pivot = new THREE.Group(); pivot.position.set(c.x, y + cut, c.z); pivot.add(obj); this.g.scene.add(pivot);
    const l = Math.hypot(dir.x, dir.z) || 1, dx = dir.x / l, dz = dir.z / l;   // (away from the blow)
    const f = { pivot, obj, sp, s: r.s, th: 0, w: o.w ?? 0.18, dx, dz, axis: new THREE.Vector3(dz, 0, -dx), t: 0, state: 'fall', x: c.x, y, z: c.z, ...T, own, look, chain: !!o.chain, broke: false, met: new Set() };
    if (o.theirs) f.theirs = true; else this.g.net?.tellAll('fell', { cx: r.cx, cz: r.cz, i: r.i, x: dx, z: dz });   // (another player's: seen to fall, its harm and its log theirs to say, net/island.js)
    f.obs = this.fallObstacles(f); this.falling.push(f); this.addStump(c.x, y, c.z, T.girth, own ? { sp: sp.name, v: look, s: r.s, a: yaw } : undefined);
    if (o.chain) return f;
    player.stats.train('gathering', 12.5); this.g.sound?.('creak'); punch(0.95, dir); addShake(0.22); player.hitStop(0.12);   // (the last blow goes through: a heavier kick)
    return f;
  }
  // The size of a standing tree (ref: its collider's) from its model as drawn: the trunk's girth, its height, how far its
  // crown reaches out, how high up it is cut (cut) and how deep it stands sunk into the ground (sink: what of it swings up from under
  // the cut as it falls; none of our own trees', whose foot stays behind) (cached by species, look and scale)
  treeSize(ref) {
    const it = this.g.veg.near.get(ref.cx + ',' + ref.cz)?.items, v = it ? it[ref.i * STRIDE + 1] : 0, key = ref.sp * 16 + v + ':' + ref.s.toFixed(3);
    let z = this.trees.get(key); if (z) return z;
    const P = this.g.veg.geoFor(ref.sp, v), geo = P.geo, s = ref.s; if (!geo.boundingBox) geo.computeBoundingBox();
    const b = geo.boundingBox.clone(); if (P.cards) { if (!P.cards.boundingBox) P.cards.computeBoundingBox(); b.union(P.cards.boundingBox); }
    const S = b.getSize(new THREE.Vector3());
    z = { girth: clamp(trunkRadius(geo, s) ?? SPECIES[ref.sp].col * s * 0.55, 0.12, 1.5), tall: geo.boundingBox.max.y * s, crown: ((S.x + S.z) / 4) * s, cut: P.own ? CUT_Y * s : CUT, sink: P.own ? -CUT_Y * s : Math.max(0, -geo.boundingBox.min.y) * s };
    this.trees.set(key, z); return z;
  }
  // What a falling tree might meet: the colliders ahead of it within its height and near its line (other trees', rocks',
  // walls', logs') and the stumps, each as how far along the line it stands (t), how far to the side (e), how wide it is
  // and from what height to what height it stands
  fallObstacles(f) {
    const out = [], reach = f.tall + 1, side = f.girth + f.crown * 0.3;
    const add = (c, x, z, r, y0, y1, tree) => { const ox = x - f.x, oz = z - f.z, t = ox * f.dx + oz * f.dz, e = ox * f.dz - oz * f.dx; if (t > 0.3 && t < reach + r && Math.abs(e) < r + side) out.push({ c, t, e, r, y0, y1, tree }); };
    for (const c of this.g.colliders.near(f.x + (f.dx * reach) / 2, f.z + (f.dz * reach) / 2, reach / 2 + 2)) {
      const tree = c.ref?.cx !== undefined && SPECIES[c.ref.sp]?.res === 'tree';
      add(c, c.x, c.z, c.r, c.y ?? -1e9, c.h !== undefined ? (c.y ?? 0) + c.h : tree ? c.y + this.treeSize(c.ref).tall : 1e9, tree);
    }
    return out;
  }
  // how far out from its axis the falling tree f reaches s metres up it: its trunk, then into the crown (k: how much of
  // the crown counts; branches give, so only some)
  clear(f, s, k) { return f.girth + f.crown * k * smooth(0.4 * f.tall, f.tall, s); }
  // Where the falling tree f's axis leaves its cut, into out: it turns over the near lip of the cut (as a felled trunk
  // does, on its hinge), so its foot moves on by its girth less its cosine and rises its girth's sine
  base(f, out) { const sn = Math.sin(f.th), cs = Math.cos(f.th), k = f.girth * (1 - cs); return out.set(f.x + f.dx * k, f.y + f.cut + f.girth * sn, f.z + f.dz * k); }
  // what the falling tree f, turned th from upright, would be into: the GROUND, one of its obstacles, or nothing (null)
  fallHit(f, th) {
    const sn = Math.sin(th), cs = Math.cos(th), L = f.tall * 0.92, y = f.y + f.cut;
    // (it turns over the near lip of its cut, so its foot rides up its own girth as it goes, base; only what reaches out
    // further than the trunk, the crown, can meet the ground beneath the lip's line. Turned about its axis, a thick
    // trunk's foot dug in at once and a great olive stopped a third of the way over, standing)
    for (let s = 1; s <= L; s += 0.7) if (y + s * cs - (this.clear(f, s, 0.4) - f.girth) * sn < groundAt(f.x + f.dx * (s * sn + f.girth * (1 - cs)), f.z + f.dz * (s * sn + f.girth * (1 - cs)))) return GROUND;
    for (const o of f.obs) {
      if (o.gone) continue; const tt = clamp(o.t, 0, L * sn), D = Math.hypot(o.t - tt, o.e), s = sn > 1e-3 ? Math.min(L, tt / sn) : 0, rho = this.clear(f, s, 0.25);
      if (D >= o.r + rho) continue; const h = y + s * cs; if (h - rho < o.y1 && h + rho > o.y0) return o;
    }
    return null;
  }
  // A felled tree on its way down, each frame: turning faster as it leans, in steps short enough not to pass through a
  // thin trunk, until something stops it (land: found to within a fraction of a degree); then lying, or leaning, a moment
  // until it pops into its log. True when it's done
  topple(f, dt) {
    f.t += dt;
    if (f.state === 'fall') {
      const n = Math.max(1, Math.ceil((Math.abs(f.w) * dt) / FALL.step)), h = dt / n;
      for (let k = 0; k < n && f.state === 'fall'; k++) {
        f.w += (FALL.push + ((FALL.k * GRAV) / Math.max(5, f.tall)) * Math.sin(f.th) - FALL.drag * f.w * Math.abs(f.w)) * h;
        const th = clamp(f.th + f.w * h, 0, FALL.max);
        if (f.w <= 0) { f.th = th; continue; }   // (jolted back off what it struck: nothing in its way going up)
        const hit = this.fallHit(f, th); if (!hit) { f.th = th; this.crush(f); if (th >= FALL.max) this.land(f, GROUND); continue; }
        let lo = f.th, hi = th, got = hit; for (let i = 0; i < 7; i++) { const m = (lo + hi) / 2, x = this.fallHit(f, m); if (x) { hi = m; got = x; } else lo = m; }
        f.th = lo; this.crush(f); this.land(f, got);
      }
    } else if (f.state === 'lean' && f.on.c && !this.live(f.on.c)) { f.state = 'fall'; f.w = 0.2; f.on.gone = true; }   // (what it leant on is gone: on down)
    else if (f.t > FALL.pop) { this.pop(f); return true; }
    f.pivot.rotation.set(0, 0, 0); f.pivot.rotateOnWorldAxis(f.axis, f.th); this.base(f, f.pivot.position);
    // (a tree stands sunk into the ground to hide its roots, flora-pack.js, and its model reaches down below the cut:
    // falling, it slides out along its length until its foot is at the cut, so the buried part doesn't swing up behind)
    f.obj.position.y = -f.cut + (f.sink + f.cut) * smooth(0.3, 1.2, f.th);
    return false;
  }
  // The fallen tree f, lying or leaning still, pops into its log (spawnLog): the tree gone at once (its instance buffers
  // freed: vegetation.js), chips and dust all along the log, its leaves and twigs showering down where the crown lay, and
  // a short wooden thud
  pop(f) {
    if (f.own) f.obj.children[0].material.dispose();   // (its own copy of the bark)
    this.g.veg.dropSingle(f.pivot); if (f.theirs) return; const l = this.spawnLog(f), [a, b] = l.P, big = clamp(l.R * 1.6, 0.5, 1.5), p = new THREE.Vector3();
    for (let k = 0; k <= 3; k++) { p.lerpVectors(a, b, k / 3); impact(p, 'wood', 0.4 * big); dust(p, Math.round(2 + 3 * big), 0x8a7a5c, 0.2 + 0.15 * big); }
    const sn = Math.sin(f.th), cs = Math.cos(f.th);
    for (const u of [0.55, 0.72, 0.9]) { const h = f.tall * u, x = f.x + f.dx * h * sn, z = f.z + f.dz * h * sn; impact(p.set(x, Math.max(groundAt(x, z) + 0.6, f.y + f.cut + h * cs), z), 'leaves', 1); }
    dust(p, 8, 0x6f8a46, 0.4);
    const at = l.mesh.position, P = this.g.player.pos, near = clamp(1 - Math.hypot(at.x - P.x, at.z - P.z) / 25, 0, 1);
    this.g.sound?.('logThud', { at: at.clone(), k: 0.45 + 0.35 * big }); if (near > 0.05) punch(0.3 * near);
  }
  // How hard the falling tree t ({ girth, tall }) strikes whoever it comes down on (CRUSH), before armour
  crushDmg(t) { return clamp(CRUSH.least * (size(t) / CRUSH.m0) ** CRUSH.p, CRUSH.least, CRUSH.most); }
  // The falling tree f as it is now: whoever its trunk (and its crown, CRUSH.crown) crosses beyond the cut, where it moves
  // at least CRUSH.v, takes its blow, once (f.crushed). The trunk as drawn: it slides out along its length as it falls
  // (topple), so its capsule runs from the cut to its top where the model has got to
  crush(f) {
    if (f.theirs) return;
    const len = f.tall * 0.95; if (f.w * len < CRUSH.v) return;
    const slide = -f.cut + (f.sink + f.cut) * smooth(0.3, 1.2, f.th), L = len + slide, sn = Math.sin(f.th), cs = Math.cos(f.th);
    this.base(f, _B); _T.set(_B.x + f.dx * sn * L, _B.y + cs * L, _B.z + f.dz * sn * L);
    const { player, creatures } = this.g, done = (f.crushed ||= new Set());
    const meet = (pos, r, h) => {
      if ((pos.x - f.x) * f.dx + (pos.z - f.z) * f.dz < 0) return null;   // (behind the cut, the chopper's side: it falls away from there)
      _F.set(pos.x, pos.y, pos.z); _U.set(pos.x, pos.y + Math.max(h, 1.1), pos.z); segSeg(_B, _T, _F, _U);   // (a piglet too: the boughs under the trunk hold it a little off the ground, and come down on whatever is lower)
      const s = SS[0] * L; _q.lerpVectors(_B, _T, SS[0]); _t.lerpVectors(_F, _U, SS[1]);
      return _q.distanceTo(_t) < this.clear(f, Math.max(0, s - slide), CRUSH.crown) + CRUSH.reach + r && f.w * s >= CRUSH.v ? _q.clone() : null;
    };
    if (!player.stats.dead && !done.has(player)) { const at = meet(player.pos, 0.38, player.tall); if (at) { done.add(player); this.crushPlayer(f, at); } }
    for (const c of creatures?.list || []) {
      if (c.dead || done.has(c) || Math.hypot(c.pos.x - f.x, c.pos.z - f.z) > f.tall + c.T.r + 2) continue;
      const at = meet(c.pos, c.T.r, c.T.h); if (!at) continue; done.add(c);
      // (a beast dies under it, whatever its health; a giant or a boss is struck hard but stands)
      creatures.hurt(c, [[c.boss || c.T.heavy ? this.crushDmg(f) * CRUSH.big : c.hp * 2 + 50, 'blunt']], at);
      impact(at, 'wood', 0.6); this.g.sound?.('logThud', { at, k: 1 });
    }
  }
  // the falling tree f comes down on you at at: its blow (no guard holds it), a heavy thud and the view shaken, and you
  // thrown aside out from under it, the way you stood off its line
  crushPlayer(f, at) {
    const { combat, player: P } = this.g, dmg = this.crushDmg(f);
    if (combat?.hitPlayer({ pos: at, dmgK: 1, T: {} }, [dmg, dmg, 'blunt'], { sure: true }) === 'dodged') return;
    const e = (P.pos.x - f.x) * f.dz - (P.pos.z - f.z) * f.dx, side = e < 0 ? -1 : 1;
    if (!P.stats.dead) { P.hv.x += f.dz * side * CRUSH.knock + f.dx * 2; P.hv.z += -f.dx * side * CRUSH.knock + f.dz * 2; P.vel.y = Math.max(P.vel.y, 3.5); P.onGround = false; }
    this.g.sound?.('logThud', { at, k: 1.2 }); impact(at, 'wood', 0.8); dust(at, 8, 0xa89a78, 0.35); punch(1, { x: f.dx, z: f.dz }); addShake(0.5);
  }
  // The falling tree f has met the ground or the obstacle hit: a crash the first time (dust, the crash, a kick of the
  // view by how near you stand), then it lies on the ground (to pop into its log at once), or jolts back off a hard knock
  // on something else until it comes to rest leaning on it.
  // Another tree it breaks instead if it is the bigger by a fifth (FALL.bigger, size), and not itself knocked down
  land(f, hit) {
    const sn = Math.sin(f.th), cs = Math.cos(f.th), P = this.g.player.pos;
    if (hit !== GROUND && hit.tree && !f.chain && !f.broke && size(f) > FALL.bigger * size(this.treeSize(hit.c.ref))) { this.collapse(f, hit); return; }
    if (!f.met.has(hit)) {
      f.met.add(hit);
      const s = hit === GROUND ? f.tall * 0.6 : clamp(hit.t / Math.max(sn, 0.05), 1, f.tall), at = new THREE.Vector3(f.x + f.dx * s * sn, f.y + f.cut + s * cs, f.z + f.dz * s * sn), big = clamp(f.s * (BIG.has(f.sp.name) || f.sp.name === 'titan' ? 1.2 : 1), 0.6, 1.6);
      if (hit === GROUND) { at.y = groundAt(at.x, at.z) + 0.3; dust(at, 22, 0xa89a78, 0.5); dust(new THREE.Vector3(f.x, f.y + 0.3, f.z), 10); this.g.sound?.('treeFall', { at, big }); }
      else {   // (into another tree's crown, or onto a rock or a wall)
        this.g.sound?.('treeFall', { at, big: big * 0.7 }); impact(at, hit.tree ? 'leaves' : 'wood', 0.8);
        if (hit.tree) this.g.veg.shake(hit.c.ref.cx, hit.c.ref.cz, hit.c.ref.i, f.dx, f.dz, 4); else dust(at, 10, 0x9b958c, 0.4);
      }
      const near = clamp(1 - Math.hypot(at.x - P.x, at.z - P.z) / 30, 0, 1) * Math.min(1.3, big) * (hit === GROUND ? 1 : 0.5); punch(0.8 * near, { x: f.dx, z: f.dz }); addShake(0.35 * near);
    }
    if (f.w > 0.7 && hit !== GROUND) { f.w *= -0.18; return; }   // (on the ground it lies at once: its log takes the bounce, pop)
    f.w = 0; f.state = hit === GROUND ? 'down' : 'lean'; f.on = hit; f.t = 0;
  }
  // The falling tree f, the bigger, breaks the tree o it fell on: that one comes down too, pushed the way f fell and away
  // from it, and f falls on through, slowed. Only the one: neither can break another (chain, broke)
  collapse(f, o) {
    o.gone = true; f.broke = true; const c = this.live(o.c);
    if (!c || f.theirs) return;
    const bx = c.x - f.x, bz = c.z - f.z, bl = Math.hypot(bx, bz) || 1, sn = Math.sin(f.th), at = new THREE.Vector3(c.x, f.y + f.cut + clamp(o.t / Math.max(sn, 0.05), 1, f.tall) * Math.cos(f.th), c.z);
    this.told(at, this.hp.get(`${c.ref.cx},${c.ref.cz},${c.ref.i}`) ?? treeHP(SPECIES[c.ref.sp].name, c.ref.s));   // (all it had left)
    this.fell(c, SPECIES[c.ref.sp], { x: f.dx + bx / bl, z: f.dz + bz / bl }, { chain: true, w: Math.max(0.5, f.w * 0.9) });
    f.w *= 0.55;
    impact(at, 'wood', 1); impact(at, 'leaves', 1); this.g.sound?.('chop', 0.6); this.g.sound?.('creak');   // (the crack of it going)
    const P = this.g.player.pos; punch(0.45 * clamp(1 - Math.hypot(c.x - P.x, c.z - P.z) / 30, 0, 1), { x: f.dx, z: f.dz });
  }
  // The collider c as it is now, or null if what it belonged to is gone (a tree felled, a log split, a wall pulled down):
  // a tree's or a log's is made again when its cell streams back in or the log moves, so they're known by what they are
  live(c) {
    const r = c.ref, { colliders, veg } = this.g;
    if (r?.log) return this.logs.includes(r.log) ? c : null;
    if (r?.cx === undefined) return colliders.groups.has(c.key) ? c : null;
    if (veg.removed.has(`${r.cx},${r.cz},${r.i}`)) return null;
    if (colliders.groups.get(c.key)?.includes(c)) return c;
    for (const k of colliders.near(c.x, c.z, 0.5)) if (k.ref?.cx === r.cx && k.ref.cz === r.cz && k.ref.i === r.i) return k;
    return null;
  }
  // A felled tree's stump. It stands in your way (a collider of its own, which logs and falling trees meet too), takes a
  // few blows of an axe for a little wood (Valheim's), and goes from under anything built over it (clearStumps, from
  // build.js: review, Nov, one stood up through a floor). The 512 nearest you are drawn
  // (o: which tree it was, sp its kind, v its look, s its size, a the way it faced; one from an older save has none of
  // these and shows an oak's foot of its girth)
  addStump(x, y, z, r, o) {
    const s = { x, y, z, r, ...(OWN.has(o?.sp) && { sp: o.sp, v: o.v & 7, s: o.s, a: o.a || 0 }), id: 'stump' + this.seq++ }; s.col = { x, z, r: r * 1.05, trunk: r * 1.05, y: y - 1, h: 1 + (s.sp ? CUT_Y * s.s : CUT), ref: { stump: s } };
    this.stumps.push(s); this.g.colliders?.addGroup(s.id, [s.col]); this.drawStumps(); clearGrass('stump' + x.toFixed(1) + z.toFixed(1), { x, z, r: r + 0.4 });
  }
  removeStump(s) { const i = this.stumps.indexOf(s); if (i < 0) return; this.stumps.splice(i, 1); this.g.colliders?.removeGroup(s.id); clearGrass('stump' + s.x.toFixed(1) + s.z.toFixed(1), null); this.drawStumps(); }
  clearStumps(under) { for (const s of [...this.stumps]) if (under(s.x, s.z, s.y)) this.removeStump(s); }
  hitStump(s, item, at, dir) {
    const { player } = this.g; at.y = s.y + 0.3;
    if (!item?.chop) { impact(at, 'dull'); punch(0.1, dir); this.g.sound?.('clink', true); this.warn('warned', 'Cut up a stump with an <b>axe</b>'); return 'clink'; }
    impact(at, 'wood', 0.4); bite(at, dir, 'wood', 0.45, groundAt(at.x, at.z)); punch(0.6, dir); addShake(0.06); player.hitStop(0.065); this.g.sound?.('chop', 1.1); player.stats.train('axe', 6);
    if ((s.hp = (s.hp ?? STUMP.hits) - 1) > 0) return true;
    this.removeStump(s); dust(new THREE.Vector3(s.x, s.y + 0.2, s.z), 10, 0x6e5e46, 0.3); impact(at, 'wood', 0.8);
    this.g.give('wood', Math.max(1, Math.round((STUMP.wood[0] + Math.floor(Math.random() * (STUMP.wood[1] - STUMP.wood[0] + 1))) * player.stats.skillK('gathering')))); player.stats.train('gathering', 6);
    return true;
  }
  // Each stump drawn as the foot of the tree it was, cut through (world/felled.js), in one batch for each look of each kind
  drawStumps() {
    const P = this.g.player?.pos, m = new THREE.Matrix4(), q = new THREE.Quaternion(), d = (s) => (s.x - P.x) ** 2 + (s.z - P.z) ** 2, by = new Map();
    const near = this.stumps.length > 512 && P ? [...this.stumps].sort((a, b) => d(a) - d(b)).slice(0, 512) : this.stumps.slice(-512); this.drawnAt = P ? { x: P.x, z: P.z } : null;
    for (const s of near) { const w = this.woodOf(s.sp || 'oak', s.sp ? s.v : 0), k = w ? w.key : 'carved'; (by.get(k) || by.set(k, { w, list: [] }).get(k)).list.push(s); }
    for (const [k, b] of this.stumpMeshes) if (!by.has(k)) b.count = 0;
    for (const [k, { w, list }] of by) {
      let b = this.stumpMeshes.get(k);
      if (!b || b.instanceMatrix.count < list.length) {
        if (b) { this.g.scene.remove(b); b.dispose(); }
        b = new THREE.InstancedMesh(w ? w.stump : new THREE.CylinderGeometry(0.85, 1, 0.5, 9).translate(0, 0.15, 0), w ? BARK_UV_MAT : trunkMat, Math.max(16, Math.ceil(list.length * 1.5))); b.castShadow = b.receiveShadow = true; b.frustumCulled = false; this.g.scene.add(b); this.stumpMeshes.set(k, b);
      }
      list.forEach((s, i) => { const sc = !w ? s.r * 1.1 : s.sp ? s.s : s.r / w.r; b.setMatrixAt(i, m.compose(_q.set(s.x, s.y - (w ? 0 : 0.05), s.z), q.setFromAxisAngle(UP_, s.a || 0), _t.set(sc, w ? Math.min(sc, 1.3) : 1, sc))); });
      b.count = list.length; b.instanceMatrix.needsUpdate = true;
    }
  }
  // a kind of tree's wood, look v: its foot and the rest of it, cut apart, how thick it is there, its bark's colour and which
  // bark it is (null where our own trees aren't: no packs, or one of the carved giants)
  woodOf(name, v = 0) {
    const sp = OWN.has(name) ? name : 'oak', i = SPECIES.findIndex((s) => s.name === sp), P = this.g.veg.geoFor(i, v); if (!P?.own) return null;
    const w = cutTree(P.geo, sp, v); if (!w.key) { const c = P.geo.attributes.color, p = P.geo.attributes.position, b = P.geo.attributes.aBark, t = [0, 0, 0]; let n = 0; for (let k = 0; k < p.count; k++) if (p.getY(k) > 0.6 && p.getY(k) < 2.2) { n++; t[0] += c.getX(k); t[1] += c.getY(k); t[2] += c.getZ(k); } w.tone = t.map((x) => x / Math.max(n, 1)); w.kind = Math.floor(b.getY(0) / 1000 + 0.1); w.key = sp + v; }
    return w;
  }
  update(dt) {
    this.growBack(dt); dt = Math.min(dt, 0.05); if (!(dt > 0)) return;
    const P = this.g.player.pos; if (this.stumps.length > 512 && (!this.drawnAt || Math.hypot(P.x - this.drawnAt.x, P.z - this.drawnAt.z) > 32)) this.drawStumps();   // (the nearest 512 again, once you've come a way)
    for (const l of this.logs) if (l.kick !== undefined && l.asleep) { l.kick += dt; l.mesh.position.y = l.y0 + 0.05 * Math.sin(l.kick * 45) * Math.exp(-l.kick * 14); if (l.kick > 0.4) { l.mesh.position.y = l.y0; delete l.kick; } }
    for (let i = this.falling.length - 1; i >= 0; i--) if (this.topple(this.falling[i], dt)) this.falling.splice(i, 1);
    this.roll(dt);
  }
  // The log a fallen tree leaves: its trunk, LOG.width as thick as it was and as long as the bare trunk of a tree that
  // tall (LOG.length of it), lying where the trunk lay; one that came to rest leaning leaves it standing at its foot,
  // leaning the same way, to topple, slide or stay as it may. Its wood and the blows it takes by its size (LOG)
  spawnLog(f) { return this.addLog({ ...this.logOf(f), awake: true }); }
  logOf(f) {
    const len = clamp(f.tall * LOG.length, LOG.min, LOG.max), R = f.girth * LOG.width, wood = logWood(Math.PI * R * R * len), sn = Math.sin(f.th), u = new THREE.Vector3(f.dx * sn, Math.cos(f.th), f.dz * sn), off = f.girth * 1.1 + R + 0.05, up = f.state === 'lean' && f.th < 1.2;
    const a = up ? new THREE.Vector3(f.x + f.dx * off, 0, f.z + f.dz * off) : this.base(f, new THREE.Vector3()).addScaledVector(u, off); if (up) a.y = groundAt(a.x, a.z) + R;
    return { a, b: a.clone().addScaledVector(u, len), R, L: len, sp: f.sp.name, s: f.s,  hp: LOG.hp0 + LOG.hp * wood, wood };
  }
  // A log in the world (d: its ends a, b; radius R, length L; sp, s, look, hp, wood; q, how its model is turned, from a
  // save; awake: moving, so its physics runs). Its colliders follow it (low: you can hop over), so it can be split even
  // as it rolls
  addLog(d) {
    const V = () => new THREE.Vector3(), log = { id: d.id || (this.tag || 'log') + this.seq++, R: d.R, L: d.L, sp: d.sp, s: d.s, hp: d.hp, wood: d.wood, P: [d.a, d.b], V: [V(), V()], old: [V(), V()], pre: [V(), V()],
      G: [{ w: 0, n: V(), water: false }, { w: 0, n: V(), water: false }], walls: [], at: d.a.clone(), e: V().subVectors(d.b, d.a).normalize(), spin: 0, turn: 0, bang: 0, asleep: !d.awake, still: 0, life: 0, cd: new Map(), mesh: new THREE.Group(), cols: [], fx: 0 };
    this.dress(log);
    if (d.q) log.mesh.quaternion.fromArray(d.q); else log.mesh.quaternion.setFromUnitVectors(X, log.e);
    log.mesh.position.lerpVectors(d.a, d.b, 0.5); this.g.scene.add(log.mesh); this.logs.push(log);
    if (d.awake) { const obs = this.logObstacles(log, 0); for (let i = 0; i < 6; i++) this.logStep(log, 1 / 240, obs); for (const v of log.V) v.set(0, 0, 0); log.spin = log.turn = 0; this.pose(log); }   // (put clear of the ground and what's round it before it moves)
    if (log.asleep) this.rest(log); else this.logCols(log);
    return log;
  }
  // the log's model: a length of that tree's trunk (world/felled.js), or the carved one without our own trees
  dress(l) {
    this.undress(l); const w = this.woodOf(l.sp), len = l.L, rad = l.R; let m;
    if (w) m = new THREE.Mesh(logGeo(len, rad, l.sp, w.tone, w.kind, hash2(l.at.x * 3.1, l.at.z * 7.3)), barkAt(BARK_UV_MAT, l.at.x, l.at.z));
    else {
      m = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad * 1.08, len, 10).rotateZ(Math.PI / 2), trunkMat);
      const ends = pixelate(new THREE.MeshStandardMaterial({ color: 0xd9b07a, roughness: 0.9 }), 'wood');
      for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.CircleGeometry(rad * 0.98, 10), ends); e.position.x = (sx * len) / 2 + sx * 0.005; e.rotation.y = (sx * Math.PI) / 2; m.add(e); }
    }
    m.castShadow = m.receiveShadow = true; l.mesh.add(m);
  }
  undress(l) { for (const o of [...l.mesh.children]) { l.mesh.remove(o); o.traverse((m) => { if (!m.isMesh) return; m.geometry.dispose(); if (m.material !== trunkMat) m.material.dispose(); }); } }
  // colliders all along the log (low: you can hop over it), close enough that you can't slip between them
  logCols(l) {
    const [a, b] = l.P, n = clamp(Math.ceil(l.L / (l.R * 1.8)) + 1, 3, 24), u0 = Math.min(0.45, l.R / l.L); l.cols = [];
    for (let k = 0; k < n; k++) { _q.lerpVectors(a, b, u0 + (1 - 2 * u0) * (k / (n - 1))); l.cols.push({ x: _q.x, z: _q.z, r: l.R + 0.1, h: l.R * 2, y: _q.y - l.R, ref: { log: l } }); }
    this.g.colliders.addGroup(l.id, l.cols);
  }
  // Each frame, every log still moving takes its substeps (as many as its speed needs), then turns its model to match,
  // carries its colliders along, shoves (and at speed hurts) whoever it rolls into, rumbles and thuds, and sleeps once it
  // has lain still a moment. Logs at rest cost nothing
  roll(dt) {
    for (const l of this.logs) {
      if (l.asleep) continue;
      l.life += dt; l.touch = false; l.bang = 0; l.struck = null; l.knock = null;
      // (a fixed step, ROLL.step: the same roll every time, whatever the frame rate; at most ROLL.steps a frame, a long
      // frame's rest let go rather than piled up. It used to be the frame cut into 2 to 12 by its speed, so a log came to
      // rest elsewhere on a slow machine than on a fast one)
      const obs = this.logObstacles(l, dt); l.acc = Math.min((l.acc || 0) + dt, ROLL.step * ROLL.steps);
      while (l.acc >= ROLL.step) { l.acc -= ROLL.step; this.logStep(l, ROLL.step, obs); }
      this.pose(l); this.logCols(l); this.shove(l); this.logFx(l, dt);
      if (l.knock) this.wake(l.knock);   // (a log struck hard enough by another rolls on too)
      l.still = Math.max(l.V[0].length(), l.V[1].length()) < ROLL.sleepV && l.touch ? l.still + dt : 0;
      if (l.still > ROLL.sleepT || l.life > ROLL.life || l.P[0].y < -40) this.rest(l);
    }
  }
  // what a moving log might touch this frame: the colliders round it (all but logs'; a tree by its trunk, not the round
  // you walk round), the stumps, and the other logs (into l.near)
  logObstacles(l, dt) {
    const [a, b] = l.P, mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, r = l.L / 2 + l.R + 1 + Math.max(l.V[0].length(), l.V[1].length()) * dt, obs = (l.obs ||= []), near = (l.near ||= []);
    obs.length = near.length = 0;
    for (const c of this.g.colliders.near(mx, mz, r)) {
      if (c.ref?.log || (c.x - mx) ** 2 + (c.z - mz) ** 2 > (r + c.r) ** 2) continue;
      c.trunk ??= c.ref?.cx !== undefined && SPECIES[c.ref.sp]?.res === 'tree' ? Math.min(c.r, this.treeSize(c.ref).girth + 0.05) : c.r; obs.push(c);
    }
    for (const m of this.logs) if (m !== l && Math.hypot(m.mesh.position.x - mx, m.mesh.position.z - mz) < r + m.L / 2 + m.R) near.push(m);
    return obs;
  }
  // One substep of a moving log (h seconds): gravity, then its ends put right against all it touches (a few passes), then
  // its speed from where they went, with friction, rolling resistance and bounce at each contact (ROLL)
  logStep(l, h, obs) {
    const [a, b] = l.P, R = l.R, N = Math.max(2, Math.ceil(l.L / 1.2)), G = l.G, W = l.walls, gs = (l.gs ||= []); W.length = 0; while (gs.length <= N) gs.push({ h: 0, sx: 0, sz: 0, x: 0, z: 0, water: false });
    for (let k = 0; k < 2; k++) { l.V[k].y -= GRAV * h; l.pre[k].copy(l.V[k]); l.old[k].copy(l.P[k]); l.P[k].addScaledVector(l.V[k], h); }
    for (let it = 0; it < ROLL.iters; it++) {
      const last = it === ROLL.iters - 1, near = last ? -0.02 : 0;   // (the last pass notes what it rests against, too)
      if (last) for (const g of G) { g.w = 0; g.n.set(0, 0, 0); g.water = false; }
      _d.subVectors(b, a); const len = _d.length(), dl = (len - l.L) / 2 / (len || 1); a.addScaledVector(_d, dl); b.addScaledVector(_d, -dl);   // (its length)
      for (let j = 0; j <= N; j++) {   // the ground all along it (looked up once a substep; the passes after go by its slope there)
        const u = j / N, f = gs[j]; _q.lerpVectors(a, b, u);
        if (it === 0) { floorAt(_q.x, _q.z, R, f); f.x = _q.x; f.z = _q.z; }
        const gap = _q.y - (f.h + f.sx * (_q.x - f.x) + f.sz * (_q.z - f.z)); if (gap > R * 1.5) continue;
        _n.set(-f.sx, 1, -f.sz).normalize(); const depth = R - gap * _n.y; if (depth < near) continue;
        if (depth > 0) push(a, b, u, _n, Math.min(depth, 0.3));
        if (last) { G[0].w += 1 - u; G[0].n.addScaledVector(_n, 1 - u); G[1].w += u; G[1].n.addScaledVector(_n, u); if (f.water) { G[0].water = G[1].water = true; l.cx = f.cx; l.cz = f.cz; } l.touch = true; l.at.copy(_q); }
      }
      for (const c of obs) {   // trunks, rocks, posts, walls, stumps
        const depth = column(a, b, R, c.x, c.z, c.trunk, c.y ?? -1e9, c.h !== undefined ? (c.y ?? 0) + c.h : 1e9, _n); if (depth < near) continue;
        if (depth > 0) push(a, b, HIT.u, _n, Math.min(depth, 0.3));
        if (last) { W.push({ u: HIT.u, n: _n.clone(), c }); l.touch = true; }
      }
      for (const m of l.near) {   // the other logs: one asleep stays put, one moving gives way by half
        segSeg(a, b, m.P[0], m.P[1]); const u = SS[0], w = SS[1]; _q.lerpVectors(a, b, u); _t.lerpVectors(m.P[0], m.P[1], w); _n.subVectors(_q, _t);
        const d = _n.length(), depth = R + m.R - d; if (depth < near) continue; if (d > 1e-4) _n.divideScalar(d); else _n.set(0, 1, 0);
        const k = m.asleep ? 1 : 0.5; if (depth > 0) { push(a, b, u, _n, Math.min(depth, 0.3) * k); if (!m.asleep) push(m.P[0], m.P[1], w, _n, -Math.min(depth, 0.3) * k); }
        if (last) { W.push({ u, n: _n.clone(), log: m }); l.touch = true; }
      }
    }
    for (let k = 0; k < 2; k++) l.V[k].subVectors(l.P[k], l.old[k]).divideScalar(h);
    _e.subVectors(b, a).normalize(); let spin = 0, ns = 0;
    for (let k = 0; k < 2; k++) {   // on the ground: it rolls across its length and drags along it
      const C = G[k]; if (C.w < 0.05) continue;
      const v = l.V[k], n = C.n.normalize(), w = Math.min(1, C.w), vp = l.pre[k].dot(n); let vn = v.dot(n);
      _t.copy(v).addScaledVector(n, -vn); _a.copy(_e).addScaledVector(n, -_e.dot(n)).normalize(); _c.crossVectors(n, _a);   // (its slide on the ground, along it and across it)
      let va = _t.dot(_a), vc = _t.dot(_c); const gN = GRAV * n.y * h * w;
      vc = shrink(vc + (GRAV * _c.y * h * w) / 3, (Math.abs(vc) < 0.05 ? ROLL.roll : ROLL.rolling) * gN); va = shrink(va, ROLL.mu * gN);   // (a third of gravity's pull down the slope goes into turning it)
      if (C.water) { const k2 = Math.max(0, 1 - 2.5 * h); va *= k2; vc *= k2; }
      if (vp < -2) { vn = Math.max(vn, -ROLL.bounce * vp); l.bang = Math.max(l.bang, -vp); }
      vn = Math.min(vn, Math.max(ROLL.pop, -ROLL.bounce * vp));   // (no more out of the ground than it came in with: no popping)
      v.copy(n).multiplyScalar(vn).addScaledVector(_a, va).addScaledVector(_c, vc);
      if (C.water && (l.cx || l.cz)) { const q = Math.min(1, h * 0.8); v.x += (l.cx - v.x) * q; v.z += (l.cz - v.z) * q; }   // (carried along by the river)
      spin -= vc / R; ns++;
    }
    for (const c of W) {   // what it struck: it bounces off a little (the end that struck the more) and drags along it
      const u = c.u, wa = 1 - u, wb = u, s = 1 / (wa * wa + wb * wb), n = c.n;
      _t.lerpVectors(l.V[0], l.V[1], u); const vp = _q.lerpVectors(l.pre[0], l.pre[1], u).dot(n), vn = _t.dot(n); let want = vn;
      if (vp < -1) { want = Math.max(vn, -ROLL.wall * vp); if (-vp > l.bang) { l.bang = -vp; l.struck = c; } }
      want = Math.min(want, Math.max(ROLL.pop, -ROLL.wall * vp));
      _d.copy(n).multiplyScalar(want - vn); _t.addScaledVector(n, -vn); const tl = _t.length(), fr = Math.min(tl, ROLL.wallMu * Math.max(0, want - vp)); if (tl > 1e-5) _d.addScaledVector(_t, -fr / tl);
      l.V[0].addScaledVector(_d, wa * s); l.V[1].addScaledVector(_d, wb * s);
      if (c.log?.asleep && -vp > 2) l.knock = c.log;
    }
    for (const v of l.V) if (v.length() > ROLL.maxV) v.setLength(ROLL.maxV);
    l.spin = ns ? spin / ns : l.spin * (1 - 0.3 * h); l.turn += l.spin * h;   // (it turns about its own length by the way it rolls)
  }
  // the log's model to its ends and the way it has turned
  pose(l) {
    const [a, b] = l.P; _e.subVectors(b, a).normalize();
    l.mesh.quaternion.premultiply(_Q.setFromUnitVectors(l.e, _e)).premultiply(_Q.setFromAxisAngle(_e, l.turn)).normalize(); l.e.copy(_e); l.turn = 0;
    l.mesh.position.lerpVectors(a, b, 0.5);
  }
  // a log come to rest: no more work for it until something wakes it, its colliders where it lies, the grass under it gone
  rest(l) {
    l.asleep = true; l.still = 0; for (const v of l.V) v.set(0, 0, 0); l.rumble?.stop(); l.rumble = null; delete l.y0;
    const [a, b] = l.P; this.logCols(l); clearGrass(l.id, { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, hw: l.L / 2 + 0.2, hd: l.R + 0.25, rot: Math.atan2(a.z - b.z, b.x - a.x) });
  }
  wake(l) { if (!l.asleep) return; l.asleep = false; l.life = l.still = 0; delete l.kick; delete l.y0; }
  // A moving log shoves aside whoever it reaches (the player, creatures) and, coming on fast enough, hurts them by how
  // fast and how heavy it is (Valheim's rolling logs) and knocks them back a little; a giant it can't shift stops it
  shove(l) {
    const [a, b] = l.P, mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, reach = l.L / 2 + l.R + 2, mass = Math.PI * l.R * l.R * l.L, { player, creatures, combat } = this.g;
    const meet = (pos, r, h) => {
      const abx = b.x - a.x, abz = b.z - a.z, l2 = abx * abx + abz * abz, u = l2 > 1e-6 ? clamp(((pos.x - a.x) * abx + (pos.z - a.z) * abz) / l2, 0, 1) : 0.5;
      const qx = a.x + abx * u, qy = a.y + (b.y - a.y) * u, qz = a.z + abz * u; if (qy + l.R < pos.y + 0.05 || qy - l.R > pos.y + h) return null;
      const dx = pos.x - qx, dz = pos.z - qz, d = Math.hypot(dx, dz), need = l.R + r, ll = Math.sqrt(l2) || 1; if (d >= need) return null;
      const ux = d > 1e-3 ? dx / d : -abz / ll, uz = d > 1e-3 ? dz / d : abx / ll; _t.lerpVectors(l.V[0], l.V[1], u);
      return { u, mx: ux, mz: uz, push: need - d, v: _t.x * ux + _t.z * uz, at: new THREE.Vector3(qx, qy, qz) };
    };
    const ready = (who) => { if (l.life - (l.cd.get(who) ?? -9) < 2.5) return false; l.cd.set(who, l.life); return true; }, under = (who) => l.life - (l.cd.get(who) ?? -9) < 0.9;   // (just struck down: it rolls on over them, not shoving them ahead of it to strike again)
    const dmg = (v) => clamp((v - ROLL.hurt) * (1 + 1.5 * mass), 0, ROLL.most);   // (a 5 m log at a run's pace: a few points; a great trunk coming fast: most of a fresh hero's health, ROLL.most of his 25, and so never all of it at once, as a falling tree's can be)
    const P = player.pos;
    if (!player.stats.dead && !under(player) && Math.hypot(P.x - mx, P.z - mz) < reach) {
      const m = meet(P, 0.38, player.tall);
      if (m) {
        P.x += m.mx * m.push; P.z += m.mz * m.push;
        if (m.v > ROLL.hurt && ready(player)) {
          const got = combat?.hitPlayer({ pos: m.at, dmgK: 1, T: {} }, [dmg(m.v), dmg(m.v), 'blunt']);
          if (got !== 'dodged') { const k = 2 + m.v * 0.5; player.hv.x += m.mx * k; player.hv.z += m.mz * k; player.vel.y = Math.max(player.vel.y, 3); player.onGround = false; this.slow(l, m, 0.15); }
        }
      }
    }
    for (const c of creatures?.list || []) {
      if (c.dead || under(c) || Math.hypot(c.pos.x - mx, c.pos.z - mz) > reach + c.T.r) continue;
      const m = meet(c.pos, c.T.r * 0.8, c.T.h); if (!m) continue;
      if (c.boss || c.T.heavy) { _n.set(-m.mx, 0, -m.mz); push(a, b, m.u, _n, m.push); this.slow(l, m, 1.3); continue; }   // (a giant stands his ground: the log stops against him)
      c.pos.x += m.mx * m.push; c.pos.z += m.mz * m.push;
      if (m.v > ROLL.hurt && ready(c)) { creatures.hurt(c, [[dmg(m.v), 'blunt']], m.at); c.pos.x += m.mx * 0.6; c.pos.z += m.mz * 0.6; this.slow(l, m, 0.25); }
    }
  }
  // take k of a log's speed into whoever it met (m: where along it, which way); more than 1, it bounces off them
  slow(l, m, k) { const wa = 1 - m.u, wb = m.u, s = 1 / (wa * wa + wb * wb), dv = Math.max(0, m.v) * k; for (const [v, w] of [[l.V[0], wa], [l.V[1], wb]]) { v.x -= m.mx * dv * w * s; v.z -= m.mz * dv * w * s; } }
  // A moving log's sounds and dust: its rumble as it rolls; a thud, dust and a shiver through the tree it struck (and the
  // view kicked, if you stand near) when it lands hard or strikes something; puffs of dust kicked up as it goes
  logFx(l, dt) {
    const rs = Math.abs(l.spin) * l.R, big = clamp(0.5 + l.R * l.L * 0.25, 0.5, 1.4);
    // (the rumble kept a moment through a bounce, so it isn't torn down and made again each time the log leaves the ground)
    if (rs > 0.6 && l.touch) { l.rumble ||= voice('logRumble'); l.rumble?.set(l.mesh.position, clamp(rs / 7, 0, 1), big); l.loose = 0; } else if (l.rumble && ((l.loose = (l.loose || 0) + dt) > 0.3 || rs <= 0.6)) { l.rumble.stop(); l.rumble = null; }
    l.fx -= dt;
    if (l.bang > 2.5 && l.fx <= 0) {
      l.fx = 0.15; const k = clamp((l.bang - 1.5) / 6, 0.15, 1) * big, p = l.struck ? new THREE.Vector3().lerpVectors(l.P[0], l.P[1], l.struck.u) : l.at.clone(), w = l.struck?.c;
      this.g.sound?.('logThud', { at: p, k }); dust(p, 6 + Math.round(10 * k), 0xa89a78, 0.35);
      if (w?.ref?.cx !== undefined && SPECIES[w.ref.sp]?.res === 'tree') this.g.veg.shake(w.ref.cx, w.ref.cz, w.ref.i, w.x - p.x, w.z - p.z, 2 * k); else if (w?.ref?.sp !== undefined) impact(p, 'stone', 0.3 * k);
      const P = this.g.player.pos, near = clamp(1 - Math.hypot(p.x - P.x, p.z - P.z) / 25, 0, 1) * k; if (near > 0.05) { punch(0.35 * near); addShake(0.15 * near); }
    } else if (rs > 1.5 && l.touch && (l.dustT = (l.dustT ?? 0) - dt) <= 0) { l.dustT = 0.3; dust(l.at.clone(), 3, 0xa89a78, 0.25); }
  }
  hitLog(c, item, at) {
    const log = c.ref.log, { player } = this.g;
    if (!item?.chop) { burst(at, { color: 0x7a5236, n: 3, speed: 1.5 }); punch(0.1); this.g.sound?.('clink', true); this.warn('warned', 'Split logs with an <b>axe</b>'); return 'clink'; }
    { const n = this.dmg(item, 'slash') * player.stats.damageK('axe'); log.hp -= n; this.told(at, n); } player.stats.train('axe', 12.5);
    burst(at, { color: 0xd9b07a, n: 10, speed: 3, size: 0.06 }); impact(at, 'wood', 0.3); { const F = player.yaw, d = { x: Math.sin(F), z: Math.cos(F) }; bite(at, d, 'wood', 0.6, groundAt(at.x, at.z)); punch(0.65, d); } addShake(0.08); player.hitStop(0.07); this.g.sound?.('chop', 0.95);
    if (log.asleep) { log.kick = 0; log.y0 ??= log.mesh.position.y; }   // (the log jumps under the blow, update; one rolling has other things to do)
    if (log.hp > 0) return true;
    this.g.scene.remove(log.mesh); this.undress(log); log.rumble?.stop();
    this.g.colliders.removeGroup(log.id); this.logs.splice(this.logs.indexOf(log), 1); clearGrass(log.id, null);
    dust(log.mesh.position, 16, 0xc8a878, 0.4);
    const k = player.stats.skillK('gathering');
    this.g.give('wood', Math.round(log.wood * k));
    for (const [id, p, a, b] of TREE_DROPS[log.sp] || []) if (Math.random() < p) this.g.give(id, a + Math.floor(Math.random() * (b - a + 1)));
    player.stats.train('gathering', 12.5);
    return true;
  }
  hitRock(c, sp, item, at, dir) {
    const { player } = this.g, id = `${c.ref.cx},${c.ref.cz},${c.ref.i}`;
    // (the wrong tool glances off: a dull clink, a chip or two and a spark, a little jolt)
    if (item?.tool !== 'mine') { impact(at, 'dull'); punch(0.11, dir); this.g.sound?.('clink'); this.warn('warnedR', 'You need a <b>pickaxe</b> to break rock'); return 'clink'; }
    const max = rockHP(sp.name, c.ref.s), hp = (this.hp.get(id) ?? max) - this.dmg(item, 'pierce') * 2.5 * player.stats.skillK('gathering');
    // (rock doesn't give: the hardest kick of all the everyday blows, jarring, with a shudder after it, and the swing held a
    // few frames where the pick bites: Valheim's pickaxe on stone)
    this.told(at, this.dmg(item, 'pierce') * 2.5 * player.stats.skillK('gathering'));
    const big = sp.name === 'boulder' || c.ref.s > 1.6; impact(at, 'stone', big ? 0.7 : 0.5); bite(at, dir, 'stone', big ? 1 : 0.75, groundAt(at.x, at.z)); punch(big ? 1.2 : 1.05, dir); addShake(big ? 0.3 : 0.24); player.hitStop(big ? 0.12 : 0.1); this.g.sound?.('mine', big ? 0.9 : 1.05);
    if (Math.random() < 0.5) this.g.give('stone', 1);
    if (hp > 0) { this.hp.set(id, hp); return true; }
    this.hp.delete(id);
    this.g.veg.remove(c.ref.cx, c.ref.cz, c.ref.i); this.g.colliders.removeOne(c);
    dust(new THREE.Vector3(c.x, c.y + 0.5, c.z), 24, 0x9b958c, 0.55); burst(new THREE.Vector3(c.x, c.y + 0.6, c.z), { color: 0x8f887e, n: 22, speed: 4, size: 0.14 }); spark(at, 5); punch(1.35, dir); addShake(0.45); for (let i = 0; i < 4; i++) { const a = i * 1.57 + Math.random(); bite(_t.set(c.x + Math.cos(a) * c.r * 0.5, c.y + 0.5, c.z + Math.sin(a) * c.r * 0.5), { x: -Math.cos(a), z: -Math.sin(a) }, 'stone', 1.1, groundAt(c.x, c.z)); }
    const w = biomeWeights(c.x, c.z), k = player.stats.skillK('gathering');
    this.g.give('stone', Math.round((2 + c.ref.s * 2) * k));
    if (w.y > 0.5 && (sp.name === 'boulder' || hash2(c.x, c.z) < 0.35)) this.g.give('lightstone', Math.round((1 + c.ref.s) * k));
    player.stats.train('gathering', 12.5);
    return true;
  }
  // The bush, stump, fallen log or driftwood a blow from pos the way dir meets first within reach, from the near cells' items:
  // { cx, cz, i, sp, v, s, x, y, z, r, t (how far along the blow) } or null
  woodyAhead(pos, dir, reach) {
    const veg = this.g.veg, R = reach + 1.5; let best = null;
    for (let cz = Math.floor((pos.z - R) / CELL); cz <= Math.floor((pos.z + R) / CELL); cz++) for (let cx = Math.floor((pos.x - R) / CELL); cx <= Math.floor((pos.x + R) / CELL); cx++) {
      const it = veg.near.get(cx + ',' + cz)?.items; if (!it) continue;
      for (let o = 0, i = 0; o < it.length; o += STRIDE, i++) {
        if (!WOODY_SP[it[o]] || !(it[o + 6] > 0)) continue;
        const ox = it[o + 2] - pos.x, oz = it[o + 4] - pos.z; if (ox * ox + oz * oz > R * R || Math.abs(it[o + 3] - pos.y) > 2.2 || veg.gone(`${cx},${cz},${i}`)) continue;
        const { r } = this.woodySize(it[o], it[o + 1], it[o + 6]), t = along(ox, oz, r, dir.x, dir.z);
        if (t !== null && t < reach && (!best || t < best.t)) best = { cx, cz, i, sp: it[o], v: it[o + 1], s: it[o + 6], x: it[o + 2], y: it[o + 3], z: it[o + 4], r, t };
      }
    }
    return best;
  }
  // how tall one stands and how wide it is round its foot (a stump's or log's collider, a bush's leafy bulk), in metres
  woodySize(sp, v, s) {
    const key = sp * 16 + v; let z = (this.sizes ||= new Map()).get(key);
    if (!z) { const P = this.g.veg.geoFor(sp, v), b = new THREE.Box3(); for (const g of [P.geo, P.cards]) if (g) { g.computeBoundingBox(); b.union(g.boundingBox); }
      const S = b.getSize(new THREE.Vector3()); z = { h: b.max.y, r: SPECIES[sp].col ?? Math.min(1.1, (S.x + S.z) / 4) * 0.8 }; this.sizes.set(key, z); }
    return { h: z.h * s, r: z.r * s };
  }
  // A blow on a bush or a piece of dead wood: it shakes and throws leaves and twigs (or chips), and on its last blow it is
  // gone and gives its wood. Without an axe a bush only rustles, and dead wood knocks
  hitWoody(b, item, dir) {
    const { player, veg } = this.g, w = WOODY_SP[b.sp], id = `${b.cx},${b.cz},${b.i}`, { h } = this.woodySize(b.sp, b.v, b.s);
    const at = new THREE.Vector3(b.x - dir.x * b.r * 0.6, b.y + clamp(h * 0.55, 0.25, 1.1), b.z - dir.z * b.r * 0.6);
    if (!item?.chop) {
      if (w.leafy) { veg.shake(b.cx, b.cz, b.i, dir.x, dir.z, 2); impact(at, 'leaves', 0.1); this.g.sound?.('rustle', 0.6); } else { impact(at, 'dull'); this.g.sound?.('clink', true); }
      punch(0.08, dir); this.warn('warnedB', `You need an <b>axe</b> to cut ${w.leafy ? 'bushes' : 'it'} for wood`); return 'clink';
    }
    const hits = w.hits ?? (h < BUSH_H[0] ? 2 : h < BUSH_H[1] ? 3 : 4), left = (this.hp.get(id) ?? hits) - 1;
    player.stats.train('axe', 6);
    if (w.leafy) { veg.shake(b.cx, b.cz, b.i, dir.x, dir.z, 5); impact(at, 'leaves', 0.5); this.g.sound?.('rustle'); }   // (the whole bush thrashes: vegetation.js shake)
    else { impact(at, 'wood', 0.4); this.g.sound?.('chop', 1.1); player.hitStop(0.03); }
    punch(w.leafy ? 0.18 : 0.35, dir);
    if (left > 0) { this.hp.set(id, left); return true; }
    this.hp.delete(id); veg.remove(b.cx, b.cz, b.i);
    for (const c of [...this.g.colliders.near(b.x, b.z, 1)]) if (c.ref?.i === b.i && c.ref.cx === b.cx && c.ref.cz === b.cz) this.g.colliders.removeOne(c);   // (a stump's or log's)
    const mid = new THREE.Vector3(b.x, b.y + clamp(h * 0.4, 0.2, 0.8), b.z);
    if (w.leafy) { impact(mid, 'leaves', 1); impact(mid.setY(mid.y + h * 0.3), 'leaves', 0.8); } else { impact(mid, 'wood', 0.8); dust(mid, 6, 0x6e5e46, 0.3); }
    punch(w.leafy ? 0.22 : 0.4, dir);
    const k = player.stats.skillK('gathering'), wood = Array.isArray(w.wood) ? w.wood[0] + Math.floor(Math.random() * (w.wood[1] - w.wood[0] + 1)) : w.wood ?? hits - 1;
    if (this.bare.delete(id)) veg.setBare(b.cx, b.cz, b.i, false);   // (a tomato bush cut down while bare: nothing left to grow back)
    this.g.give('wood', Math.max(1, Math.round(wood * k)));
    for (const [it, p, a, c] of w.extra || []) if (Math.random() < p) this.g.give(it, a + Math.floor(Math.random() * (c - a + 1)));
    player.stats.train('gathering', 6);
    return true;
  }
  // E on a fruit tree in reach: pick its fruit (again a day after it was last picked: FRUIT_REGROW)
  fruitTree(X) {
    const P = this.g.player, dir = new THREE.Vector3(Math.sin(P.yaw), 0, Math.cos(P.yaw));
    for (const c of this.g.colliders.near(P.pos.x, P.pos.z, 3)) {
      if (!c.ref || c.ref.sp === undefined) continue; const name = SPECIES[c.ref.sp].name; if (!FRUIT[name]) continue;
      const d = Math.hypot(c.x - P.pos.x, c.z - P.pos.z) - c.r; if (d > 1.6) continue;
      const fx = (c.x - P.pos.x) * dir.x + (c.z - P.pos.z) * dir.z; if (fx < -0.5) continue; const t = X ? X.post(c.x, c.y, c.z, c.r + 0.15, 6) : 0; if (t === null) continue;   // (X: only the one the crosshair is on)
      const id = `${c.ref.cx},${c.ref.cz},${c.ref.i}`, S = this.g.S, at = this.picked.get(id), ready = at === undefined || S.day + S.time - at >= FRUIT_REGROW;
      if (ready && at !== undefined) this.picked.delete(id);   // (grown back: forgotten, so the save doesn't keep every tree ever picked)
      return { t, c, name, id, ready, fruit: FRUIT[name] };
    }
    return null;
  }
  pick(t) {
    if (!t.ready) { this.g.hud.toast('Nothing ripe left on this tree. It bears again a day after it was picked.'); return; }
    this.picked.set(t.id, this.g.S.day + this.g.S.time); const [item, a, b] = t.fruit;
    this.g.give(item, a + Math.floor(Math.random() * (b - a + 1))); this.g.sound?.('pick');
    burst(new THREE.Vector3(t.c.x, t.c.y + 2.2, t.c.z), { color: 0x5d8a34, n: 8, speed: 1.2, size: 0.07, grav: 6 });
  }
  // E on a tomato bush within reach in front of you: { cx, cz, i, id, x, y, z, ready }, or null
  tomatoBush(X) {
    const P = this.g.player, veg = this.g.veg, sp = SP_TOMATO, fx = Math.sin(P.yaw), fz = Math.cos(P.yaw); let best = null;
    for (let cz = Math.floor((P.pos.z - 3) / CELL); cz <= Math.floor((P.pos.z + 3) / CELL); cz++) for (let cx = Math.floor((P.pos.x - 3) / CELL); cx <= Math.floor((P.pos.x + 3) / CELL); cx++) {
      const it = veg.near.get(cx + ',' + cz)?.items; if (!it) continue;
      for (let o = 0, i = 0; o < it.length; o += STRIDE, i++) {
        if (it[o] !== sp || !(it[o + 6] > 0)) continue;
        const ox = it[o + 2] - P.pos.x, oz = it[o + 4] - P.pos.z, d = Math.hypot(ox, oz) - 0.45 * it[o + 6]; if (d > 1.5 || ox * fx + oz * fz < -0.3 || Math.abs(it[o + 3] - P.pos.y) > 2) continue; const t = X ? X.post(it[o + 2], it[o + 3], it[o + 4], 0.4, 1) : 0; if (t === null) continue;
        const id = `${cx},${cz},${i}`; if (veg.gone(id) || (best && best.d < d)) continue;
        best = { t, cx, cz, i, id, x: it[o + 2], y: it[o + 3], z: it[o + 4], d, ready: !this.bare.has(id) };
      }
    }
    return best;
  }
  pickTomatoes(t) {
    if (!t.ready) { this.g.hud.toast('No ripe tomatoes on this bush. They grow back in a day.'); return; }
    const S = this.g.S, [a, b] = TOMATO.n; this.bare.set(t.id, S.day + S.time); this.g.veg.setBare(t.cx, t.cz, t.i, true);
    this.g.give('tomato', a + Math.floor(Math.random() * (b - a + 1))); if (Math.random() < TOMATO.seed) this.g.give('tomatoSeed', 1);
    this.g.sound?.('pick'); this.g.acts?.reach?.(); this.g.veg.shake(t.cx, t.cz, t.i, Math.sin(this.g.player.yaw), Math.cos(this.g.player.yaw), 1.5);
    burst(new THREE.Vector3(t.x, t.y + 0.6, t.z), { color: 0x5d8a34, n: 6, speed: 1, size: 0.05, grav: 6 });
  }
  // (once a second: bushes whose fruit has grown back are ripe again, and the ones still bare, after a load too, drawn so)
  growBack(dt) {
    if ((this.bareT -= dt) > 0 || !this.bare.size) return; this.bareT = 1; const S = this.g.S, now = S.day + S.time;
    for (const [id, t] of this.bare) { const [cx, cz, i] = id.split(',').map(Number); if (now - t >= TOMATO.regrow) this.bare.delete(id); this.g.veg.setBare(cx, cz, i, this.bare.has(id)); }
  }
  // (the logs where they lie, or where they had got to if still rolling, and those of trees still falling: they roll on
  // from there)
  toJSON() {
    const r = (v, k = 3) => v.map((x) => +x.toFixed(k));
    return { removed: [...this.g.veg.removed], hp: [...this.hp], picked: [...this.picked], bare: [...this.bare], stumps: this.stumps.map(({ x, y, z, r, sp, v, s, a }) => (sp ? { x, y, z, r, sp, v, s, a } : { x, y, z, r })),
      logs: [...this.logs.map((l) => ({ a: r(l.P[0].toArray()), b: r(l.P[1].toArray()), q: r(l.mesh.quaternion.toArray(), 4), R: l.R, L: l.L, sp: l.sp, s: l.s, hp: l.hp, wood: l.wood, moving: !l.asleep })),
        ...this.falling.map((f) => { const d = this.logOf(f); return { ...d, a: r(d.a.toArray()), b: r(d.b.toArray()), moving: true }; })] };   // (a tree still coming down: the log it will leave)
  }
  // (for those you play with, net/island.js: each log with a way to its row; and one taken away as another player split it)
  logRows(fn) { const r = (v, k = 3) => v.map((x) => +x.toFixed(k)); for (const l of this.logs) fn(l, () => ({ a: r(l.P[0].toArray()), b: r(l.P[1].toArray()), q: r(l.mesh.quaternion.toArray(), 4), R: l.R, L: l.L, sp: l.sp, s: l.s, hp: l.hp, wood: l.wood, moving: !l.asleep })); }
  dropLog(l) { const i = this.logs.indexOf(l); if (i < 0) return; this.g.colliders.removeGroup(l.id); this.logs.splice(i, 1); clearGrass(l.id, null); l.rumble?.stop(); l.rumble = null; dust(l.mesh.position.clone(), 12, 0x8a7a5c, 0.4); l.mesh.traverse((m) => { if (m.isMesh) m.geometry.dispose(); }); l.mesh.removeFromParent(); }
  loadLogs(list) { for (const d of list) this.addLog({ ...d, a: new THREE.Vector3().fromArray(d.a), b: new THREE.Vector3().fromArray(d.b), awake: d.moving }); }
}
