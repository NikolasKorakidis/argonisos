// The hero's doings that take a moment: eating, praying at Zeus's altar, kneeling with a tribute or a head, sitting on
// the ground (by a fire it rests you), lying down in bed and getting up again, the gestures (wave, cheer), the kick,
// bending to pick something up, tossing something away, the hammer's blow as a piece goes up. Each is one of the hero's
// actions (player/hero.js action) with the game's side of it: what it costs, when its effect lands, what breaks it off.
// Nothing here can leave the player stuck: every pose ends by itself, on a move, on a hard blow, at death or a
// teleport (the seat goes: player.spawn), and nothing is used up or granted before its moment, so a save at any point
// keeps the game whole.
import * as THREE from 'three';
import { ITEMS } from './items.js';
import { input, hit } from '../input.js';
import { burst, punch } from '../render/fx.js';
import { smooth } from '../util/math.js';
import { waterAt } from '../world/river.js';
import { Night, Rouse, MORNING } from './night.js';
import { GET_UP } from '../player/hero.js';

// Eating: a slice of the drinking clip (the hand comes up, stays at the mouth, goes down), upper body only, walking at
// half speed; the food counts once it's done. A strike, the guard raised or a blow this hard breaks it off, the food kept
const EAT = { time: 2.4, from: 2.0, to: 5.6, lock: 0.5, hurt: 8 };
// Praying at the altar: kneeling this long before Zeus answers (then a moment more before getting up)
const PRAY = { time: 3.6, after: 0.9 };
// Sitting: where the camera's pivot comes down to (eye: the seated head's height, m, player.js SEAT_CAM). Resting by a
// fire under a roof, sitting or standing, is build/home.js
const SIT = { eye: 0.9 };
// Sitting cross-legged. The library's sitting clip (Mixamo "Sitting Idle") sits with the knees drawn up and the arms
// round them; over it (crossLegs) the legs are laid down and crossed, each knee out to its side and each shin across in
// front, the foot tucked under the other knee (the right shin in front of the left), and the hands come down to rest
// on the knees (hand: from the knee, towards the middle and up). Directions in the body's own frame: x its left, y up,
// z ahead; the right side is the left's mirror, but for the shins, which cross at different depths
const CROSS = { thigh: [0.78, -0.08, 0.62], shinL: [-0.93, -0.05, -0.36], shinR: [-0.995, -0.03, -0.07], toes: 0.8, hand: [0.18, 0.08] };
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3(), _f = new THREE.Vector3();
const _q = new THREE.Quaternion(), _p = new THREE.Quaternion(), _r = new THREE.Quaternion(), _body = new THREE.Quaternion(), _one = new THREE.Quaternion();
// turn a bone in the world by q (its children with it), only a share w of the way
function turn(bone, q, w) { if (w < 1) q.slerpQuaternions(_one, q, w); bone.parent.getWorldQuaternion(_p); bone.getWorldQuaternion(_r); bone.quaternion.copy(_p.invert().multiply(_r.premultiply(q))); bone.updateMatrixWorld(true); }
const dirOf = (b, c, out) => c.getWorldPosition(out).sub(b.getWorldPosition(_f)).normalize();
// A limb laid along two directions (world): bone a (towards its child b) along da, turned about that so the joint at b
// still bends as a hinge into db, then b (towards its child c) along db
function limb(a, b, c, da, db, w) {
  turn(a, _q.setFromUnitVectors(dirOf(a, b, _a), da), w);
  const cur = dirOf(b, c, _a), u = _b.copy(cur).addScaledVector(da, -cur.dot(da)), v = _c.copy(db).addScaledVector(da, -db.dot(da));
  if (u.lengthSq() > 1e-6 && v.lengthSq() > 1e-6) { u.normalize(); v.normalize(); turn(a, _q.setFromAxisAngle(da, Math.atan2(_a.crossVectors(u, v).dot(da), u.dot(v))), w); }
  turn(b, _q.setFromUnitVectors(dirOf(b, c, _a), db), w);
}
// (a direction in the body's frame, to the world)
const bodyDir = (x, y, z, out) => out.set(x, y, z).normalize().applyQuaternion(_body);
// (for a pose laid on from elsewhere: game/ascend.js. face(H): whose body bodyDir's directions are)
export const RIG = { limb, turn, dirOf, bodyDir, face: (H) => { H.root.updateMatrixWorld(true); H.root.getWorldQuaternion(_body); } };
function crossLegs(H, w) {
  const B = H.bones, bone = (n) => B['mixamorig' + n]; if (!bone('Hips') || !bone('LeftToeBase') || !bone('RightHand')) return;
  H.root.updateMatrixWorld(true); H.root.getWorldQuaternion(_body);
  for (const [side, k] of [['Left', 1], ['Right', -1]]) {
    const [tx, ty, tz] = CROSS.thigh, sh = k > 0 ? CROSS.shinL : CROSS.shinR, thigh = bodyDir(tx * k, ty, tz, _d), shin = bodyDir(sh[0] * k, sh[1], sh[2], _e);
    limb(bone(side + 'UpLeg'), bone(side + 'Leg'), bone(side + 'Foot'), thigh, shin, w);
    // the foot on its outer edge under the other knee, the toes ahead along the shin
    turn(bone(side + 'Foot'), _q.setFromUnitVectors(dirOf(bone(side + 'Foot'), bone(side + 'ToeBase'), _a), _b.copy(shin).add(bodyDir(0, -0.3, CROSS.toes, _c)).normalize()), w);
  }
  // the hands on the knees, the elbow out to the side and back
  const mid = bone('Hips').getWorldPosition(_f).clone();
  for (const [side, k] of [['Left', 1], ['Right', -1]]) {
    const T = bone(side + 'Leg').getWorldPosition(new THREE.Vector3());
    T.lerp(mid.clone().setY(T.y), CROSS.hand[0]); T.y += CROSS.hand[1] * H.k;
    armTo(B, side, T, bodyDir(k, -0.6, -0.4, new THREE.Vector3()), w);
  }
}
// An arm reaching for T (world): shoulder, elbow and hand as two bones, the elbow bent out towards pole
function armTo(B, side, T, pole, w) {
  const bone = (n) => B['mixamorig' + n], S = bone(side + 'Arm').getWorldPosition(new THREE.Vector3()), E = bone(side + 'ForeArm').getWorldPosition(new THREE.Vector3()), Hd = bone(side + 'Hand').getWorldPosition(new THREE.Vector3());
  const la = S.distanceTo(E), lb = E.distanceTo(Hd), n = T.clone().sub(S), d = Math.min(n.length(), (la + lb) * 0.999); n.normalize();
  const x = (la * la - lb * lb + d * d) / (2 * d), h = Math.sqrt(Math.max(0, la * la - x * x));
  pole.addScaledVector(n, -pole.dot(n)).normalize();
  const elbow = S.clone().addScaledVector(n, x).addScaledVector(pole, h), hand = S.clone().addScaledVector(n, d);
  limb(bone(side + 'Arm'), bone(side + 'ForeArm'), bone(side + 'Hand'), elbow.clone().sub(S).normalize(), hand.sub(elbow).normalize(), w);
}
// The kick: stamina, the clip's speed, when in it the foot lands (s), how far it reaches, the blow, how far a small
// creature is shoved back (m) and over how long (s)
const KICK = { cost: 10, rate: 1.25, at: 0.36, reach: 1.9, dmg: [[4, 'blunt']], shove: 1.6, shoveT: 0.25 };
// Bending to pick something up (a stretch of the clip, played fast), the toss (the moment the hand lets go, s, and how
// far ahead the thing lands, m), the hammer's blow (a stretch of the axe's chop)
const PICK = { from: 1.0, to: 4.4, rate: 4.2 };
const TOSS = { from: 0.1, to: 1.75, rate: 1.35, at: (0.88 - 0.1) / 1.35, far: 2.0 };
const HAMMER = { from: 0.25, to: 1.25, rate: 1.6 };
// The bed (build/pieces.js: 1.1 × 2.1, the pillow at its -z end): how high the body lies on it (when its top can't be
// found: bedTop), where the head goes along it, and the sleeping clip's way of lying: curled on the side, the head off to
// the right and a little ahead of the body's root, this far from it (on a body BODY_REF tall: hero.k)
const BED = { top: 0.5, pillow: -0.72, head: Math.atan2(-0.64, 0.36), len: 0.73 };
// The two ways to lie curled on the side: as Mixamo made the clip (the head to the body's right) and its mirror
// (tools/assets/moves.mjs mirror: the head to the left). Either way he lies facing one side of the bed, and sits up and
// gets off it on that side: so he lies facing the side that's clear (wakeSpot), never with his legs to swing out into a
// wall (the player, 2 Dec: "I slept in my bed and… the next morning… I just went through the wall, and outside of the
// house": the clip only ever got him up off its one side, and the push out of the wall when he let go of the bed put him
// on its far side)
const LIE = { R: { sleep: 'sleep', getUp: 'getUp', head: BED.head }, L: { sleep: 'sleepM', getUp: 'getUpM', head: -BED.head } };
// Where he gets up to beside a bed: side metres out from its middle line (half its width, then room for him), a little
// towards its foot (along); or foot metres beyond its middle at the end; r his own room (player.js RADIUS and a little
// more; past room metres more, more room counts for nothing), floor how far the floor there may be from the bed's. The
// getting up (wake): the clip from sitting up (from), at rate, blended in over blend seconds; at free (clip seconds)
// he's on his feet and let go, the clip fading into the idle meanwhile (hero.js GET_UP)
const WAKE = { side: 1.12, along: 0.1, foot: 1.65, r: 0.42, room: 0.15, floor: 0.35, from: 3.9, rate: 1.15, blend: 1.0, free: 5.6 };
// The first waking, in the grass (a new trial): lying asleep lie seconds, then the getting up from lying on his back as he
// stirs (from), slower, blended in over longer: in all some seven seconds before he's yours
const ROUSED = { lie: 1.8, from: 3.0, rate: 0.85, blend: 1.3 };
const _w1 = new THREE.Vector3(), _w2 = new THREE.Vector3();

export class Acts {
  constructor(g) {
    this.g = g; this.pose = null; this.eating = null; this.later = []; this.shoves = [];
    // (the HUD comes back as soon as the pointer is let go: the pause menu, a panel opened)
    document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) this.bare(false); });
  }
  // Seated, F10 hides the HUD for a picture (everything over the game's canvas); it's back when you stand
  bare(on) {
    if (!!this.hudOff === on) return; this.hudOff = on;
    if (!document.getElementById('bareStyle')) document.head.insertAdjacentHTML('beforeend', '<style id="bareStyle">body.bare > :not(canvas):not(.cine) { visibility: hidden !important; }</style>');
    document.body.classList.toggle('bare', on);
  }
  get P() { return this.g.player; }
  get H() { return this.g.player.hero; }
  // free to start something: alive, standing on something, not swimming, rolling or already posed
  free() { const P = this.P; return !P.dead && !P.swimming && P.onGround && !P.dodge && !this.pose; }
  // Hold the hero in a seat (player.js), posed by an action; the seat lets go when the pose ends
  seatIn(kind, act, o, seat) {
    const P = this.P; this.endPose();
    const s = { x: P.pos.x, z: P.pos.z, yaw: P.yaw, ...seat, leave: (why) => this.leave(why) };
    P.seat = s; return (this.pose = { kind, h: this.H.action(act, o), seat: s, t: 0 });
  }
  // End whatever pose is held, at once (another takes its place, death, a teleport)
  endPose(fade = 0.3) {
    const p = this.pose; if (!p) return; this.pose = null; this.bare(false);
    p.h?.stop(fade); p.wake?.stop(fade); if (this.P.seat === p.seat) this.P.seat = null;
    if (p.kind === 'pray') this.g.hud.progress(null);
  }
  // Trying to move or jump while posed: stand up from sitting, give up a prayer, rise from kneeling (asleep and getting
  // up, the move waits)
  leave(why) {
    const p = this.pose; if (!p) return;
    if (p.kind === 'sit') this.stand();
    else if (p.kind === 'pray') { p.onCancel?.(why); this.rise(); }
    else if (p.kind === 'kneel') this.rise();
  }
  rise() { this.endPose(0.6); }
  // A blow landed on you (combat.hitPlayer): a hard one breaks off eating, praying or sitting
  hurt(dmg) {
    if (dmg > 0) this.woken();
    if (dmg < Math.min(EAT.hurt, this.P.stats.maxHealth * 0.15)) return;
    if (this.eating) this.stopEat('hit');
    const p = this.pose; if (p?.kind === 'sit') this.stand(); else if (p?.kind === 'pray' || p?.kind === 'kneel') this.leave('hit');
  }
  // any blow at all wakes a sleeper (the night broken off where it got to, no rest from it: night.js cut)
  woken() { const p = this.pose; if (p?.kind !== 'sleep' || p.rouse) return; if (this.cine instanceof Night && !this.cine.done) this.cine.cut(); else this.wake(p); }
  reset() { this.endPose(0); this.endCine(); if (this.eating) this.stopEat(); }

  // ---- eating (the hotbar, or right click in the pack): checked first, eaten when it's done
  eat(i) {
    const g = this.g, P = this.P, s = g.inv.slots[i], d = s && ITEMS[s.id]; if (!d?.food || P.dead) return;
    if (this.eating) return;   // (one mouthful at a time)
    const why = P.stats.canEat(s.id, d.food); if (why) { g.hud.toast(`${d.name}: ${why}`); return; }
    this.eating = { id: s.id, def: d, t: 0, h: this.H.action('drink', { upper: true, layer: true, from: EAT.from, to: EAT.to, rate: (EAT.to - EAT.from) / EAT.time, lock: EAT.lock, blend: 0.25, fade: 0.35, quiet: true }) }; g.sound?.('eat', { food: d.food });
  }
  stopEat(why) {
    const e = this.eating; if (!e) return; this.eating = null; e.h.stop(0.3); this.g.hud.progress(null);
    if (why === 'hit' || why === 'strike') this.g.hud.toast(`You stop eating. The ${e.def.name.toLowerCase()} is still in your pack.`);
  }
  eatStep(dt) {
    const e = this.eating, g = this.g, P = this.P; if (!e) return;
    if (P.swing > 0 || P.blocking) { this.stopEat('strike'); return; }
    if (P.swimming || !g.inv.count(e.id)) { this.stopEat(); return; }   // (in the water, or the food left the pack meanwhile)
    e.t += dt; g.hud.progress(e.t / EAT.time, `Eating ${e.def.name.toLowerCase()}`, e.def.icon);
    if (e.t < EAT.time) return;
    this.stopEat();
    const d = e.def, why = P.stats.eat(e.id, d.food); if (why) { g.hud.toast(`${d.name}: ${why}`); return; }
    g.inv.take(e.id, 1); g.hud.toast(d.food.health < 0 ? `That ${d.name.toLowerCase()} made you sick` : `Ate ${d.name.toLowerCase()}`);
  }

  // ---- praying and kneeling, facing at (a Vector3). pray: kneel time seconds, the ring filling and a glow rising off
  // the altar, then onDone (Zeus answers); moving first calls onCancel. kneel: the same pose for a while, nothing hangs on
  // it (a tribute laid, a head offered); time undefined: until rise()
  pray(at, { time = PRAY.time, onDone, onCancel } = {}) {
    if (this.P.dead || this.P.swimming) return false;
    if (this.eating) this.stopEat();
    const p = this.kneelPose(at, 'pray'); Object.assign(p, { at, time, onDone, onCancel, glowT: 0 }); return true;
  }
  kneel(at, time) { if (this.P.dead || this.P.swimming) return; const p = this.kneelPose(at, 'kneel'); p.end = time; }
  kneelPose(at, kind) {
    const P = this.P, yaw = Math.atan2(at.x - P.pos.x, at.z - P.pos.z);
    return this.seatIn(kind, 'pray', { upper: false, loop: true, lock: true, feet: false, blend: 0.7, fade: 0.6 }, { yaw, ease: 5 });
  }
  prayStep(p, dt) {
    const k = Math.min(1, p.t / p.time);
    this.g.hud.progress(k, 'Praying to Zeus', 'zeus');
    // a glow gathering over the altar as the prayer goes on
    if ((p.glowT -= dt) <= 0) { p.glowT = 0.3; burst(p.at.clone().setY(p.at.y + 1.2), { color: 0xffe08a, n: 2 + Math.round(k * 8), speed: 0.5 + k, size: 0.05 + k * 0.03, grav: -1.5 - k * 2, life: 1.3, up: 1 }); }
    if (k < 1) return;
    this.g.hud.progress(null); p.kind = 'kneel'; p.end = p.t + PRAY.after; p.onDone?.();
  }

  // ---- sitting cross-legged on the ground (X), facing a fire if one burns close by. Seated, the camera orbits the hero
  // as it does standing, square on and let down to his head (seat.eye: player.js updateCamera), and F10 hides the HUD for
  // a picture. X again, Space or a move stands you up (Valheim's way)
  sit() {
    const g = this.g, P = this.P; if (!this.free() || P.speed > 3 || !this.H.has('sit')) return;
    const f = g.build.nearFire(P.pos, 4), yaw = f ? Math.atan2(f.pos.x - P.pos.x, f.pos.z - P.pos.z) : P.yaw;
    this.seatIn('sit', 'sit', { upper: false, loop: true, lock: true, feet: false, blend: 0.6, fade: 0.3, pose: crossLegs }, { yaw, eye: SIT.eye });
  }
  // from sitting to your feet: the second half of getting up off the ground, carried along by its own travel
  stand() {
    const p = this.pose; if (p?.kind !== 'sit') return;
    p.kind = 'stand'; p.seat.ease = 20; p.seat.eye = 0; this.bare(false); p.h.stop(0.3);
    p.h = this.H.action('getUp', { upper: 'auto', layer: true, from: 4.05, to: GET_UP.end, rate: 1.9, root: 'move', feet: false, lock: true, lockFor: 0.8, blend: 0.3, fade: GET_UP.fade(1.9) });
  }

  // ---- sleeping (build.js sleep): lie down on the bed facing the side that's clear, the night passes (night.js: the
  // camera out over the house, the sky wheeling round to morning, a saying), then get up off that side, beside the bed.
  // rest(): the night's rest, given at dawn
  sleep(bed, rest) {
    const g = this.g, P = this.P, spot = this.wakeSpot(bed, P.pos); this.endPose(0); this.endCine();
    if (P.dead || P.swimming || !this.H.has('sleep') || !this.H.has('getUp')) { g.hud.sleep(() => { const S = g.S; if (S.time > 0.5) S.day++; S.time = MORNING; rest?.(); }); return; }
    const p = this.lie(bed, spot);
    const night = () => { this.cine = new Night(g, bed, { dawn: () => rest?.(), wake: () => { if (this.pose === p && p.kind === 'sleep') this.wake(p); } }); this.cine.pose = p; };
    // (in company the night passes once everyone is lying down, for all at once: net/room.js sleepers; a move gets you up again)
    if (g.net?.together) { p.waiting = true; g.waiting = () => { p.waiting = false; p.t = 0; if (this.pose === p) night(); }; } else night();
  }
  // Waking at your bed after a fall (main.js respawn): lying in it a moment, then up off its clear side. S.bed: where the
  // spawn was set (bx, bz: the bed itself; an older save has only where it put you, by the bed's foot). False with no
  // bed there any more (taken down, burnt), and you wake on the ground where you are, as before
  wakeAtBed(at) {
    const bed = at && this.bedNear(at); if (!bed || this.P.dead || !this.H.has('sleep')) return false;
    const spot = this.wakeSpot(bed); this.endCine(); this.P.spawn(spot.x, spot.z); this.P.pos.y = this.P.groundHere(spot.x, spot.z, bed.pos.y + 0.4);
    const p = this.lie(bed, spot, 0.01); p.wakeAt = 0.8; return true;
  }
  bedNear(at) {
    let best = null, bd = 2.6; const x = at.bx ?? at.x, z = at.bz ?? at.z;
    for (const q of this.g.build.near(x, z, 3)) if (q.def.bed && !q.gone) { const d = Math.hypot(q.pos.x - x, q.pos.z - z); if (d < bd) { bd = d; best = q; } }
    return best;
  }
  // Lying down on the bed: on the side that faces spot (where he'll get up to), the head on the pillow
  lie(bed, spot, blend = 0.9) {
    const r = bed.rot, ax = new THREE.Vector3(Math.sin(r), 0, Math.cos(r)), head = bed.pos.clone().addScaledVector(ax, BED.pillow), root = head.addScaledVector(ax, BED.len * this.H.k);
    // (the head lies toward the pillow: the bed's -z, which is the way rot + π points; of the two ways, the one facing spot)
    const dx = spot.x - root.x, dz = spot.z - root.z, facing = (v) => { const y = r + Math.PI - v.head; return Math.sin(y) * dx + Math.cos(y) * dz; };
    const v = facing(LIE.L) > facing(LIE.R) && this.H.has(LIE.L.getUp) && this.H.has(LIE.L.sleep) ? LIE.L : LIE.R, top = this.bedTop(bed, root);
    const p = this.seatIn('sleep', v.sleep, { upper: false, loop: true, lock: true, feet: false, blend, fade: 0.6 }, { x: root.x, z: root.z, yaw: r + Math.PI - v.head, lift: top, ease: blend < 0.1 ? 60 : 4, liftEase: blend < 0.1 ? 60 : 3 });
    Object.assign(p, { top, lie: v, spot, bed }); return p;
  }
  // Where to get up to beside a bed: of either side, its foot, where you stood to lie down (from) and a ring round it, the
  // place with the most room that's on the bed's own floor and that nothing (a wall, a post, a chest, another bed) stands
  // between it and the bed; the sides first, and the side you came from before the other. With nowhere at all (a bed
  // boxed in on every side), where you stood
  wakeSpot(bed, from) {
    const c = bed.pos, r = bed.rot, ax = [Math.sin(r), Math.cos(r)], lat = [Math.cos(r), -Math.sin(r)], at = (a, l, pref) => ({ x: c.x + ax[0] * a + lat[0] * l, z: c.z + ax[1] * a + lat[1] * l, pref });
    const near = from && Math.hypot(from.x - c.x, from.z - c.z) < 4, came = near ? Math.sign((from.x - c.x) * lat[0] + (from.z - c.z) * lat[1]) : 0;
    const list = [at(WAKE.along, WAKE.side, 0.3 + 0.05 * came), at(WAKE.along, -WAKE.side, 0.3 - 0.05 * came), at(WAKE.foot, 0, 0.15)];
    if (near) list.push({ x: from.x, z: from.z, pref: 0.1 });
    for (const rr of [1.5, 1.9, 2.4]) for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; list.push({ x: c.x + Math.cos(a) * rr, z: c.z + Math.sin(a) * rr, pref: -0.05 * rr }); }
    let best = null;
    for (const s of list) { const k = this.roomAt(s.x, s.z, bed); if (k < 0) continue; const sc = Math.min(k, WAKE.room) + s.pref; if (!best || sc > best.sc) best = { x: s.x, z: s.z, sc }; }
    return best || (near ? { x: from.x, z: from.z } : at(WAKE.along, WAKE.side));
  }
  // How much room there is to stand at (x, z) beside the bed (m to the nearest thing solid, less his own), or -1: not on
  // the bed's floor, in the water, or something between the bed and there (looked for from the bed's edge, at knee and at
  // head height: what you built and the sites' own houses)
  roomAt(x, z, bed) {
    const g = this.g, c = bed.pos, y = c.y, fl = this.P.groundHere(x, z, y + 0.4); if (Math.abs(fl - y) > WAKE.floor || waterAt(x, z) > fl + 0.3) return -1;
    let k = 1;
    for (const o of g.colliders.near(x, z, 2)) { if (o.h !== undefined && (fl > (o.y ?? -1e9) + o.h - 0.3 || fl + 1.7 < (o.y ?? -1e9))) continue; k = Math.min(k, Math.hypot(x - o.x, z - o.z) - o.r - WAKE.r); }
    if (k < 0) return -1;
    const dx = x - c.x, dz = z - c.z, r = bed.rot, l = Math.abs(dx * Math.cos(r) - dz * Math.sin(r)), a = Math.abs(dx * Math.sin(r) + dz * Math.cos(r)), out = Math.min(1, 0.62 / Math.max(l, 1e-3), 1.12 / Math.max(a, 1e-3));
    for (const h of [0.75, 1.5]) {
      _w1.set(c.x + dx * out, y + h, c.z + dz * out); _w2.set(x, y + h, z); if (_w1.distanceToSquared(_w2) < 1e-4) continue;
      if (g.build.rayBlock(_w1, _w2) !== null || (g.structures.rayBlock?.(_w1, _w2) ?? null) !== null) return -1;
    }
    return k;
  }
  // How high the bed's top lies at (a point on it) over its foot: straight down onto what's drawn of it (the pack's low
  // pallet, or the carved bed: the carved shape stays for aiming, unseen, under the pack's), a little sunk into it
  bedTop(bed, at) {
    const list = []; bed.obj.traverse((m) => { if (!m.isMesh) return; for (let o = m; o; o = o.parent) if (!o.visible) return; list.push(m); });
    const hitAt = new THREE.Raycaster(new THREE.Vector3(at.x, bed.pos.y + 3, at.z), new THREE.Vector3(0, -1, 0), 0, 4).intersectObjects(list, false)[0];
    return hitAt ? Math.max(0, hitAt.point.y - bed.pos.y - 0.03) : BED.top;
  }
  // From lying curled on the side to sitting up facing the side he lies towards (in bed, the legs swung over it), then
  // onto your feet: the getting-up clip blended in over the sleeping one, which stays until it's fully in. o: the
  // first waking's slower start (ROUSED)
  wake(p, o = {}) {
    p.kind = 'wake'; p.seat.ease = 20; p.t = 0; p.fix = { x: 0, z: 0 };
    // (held until he's let go on his feet; the rest of the clip plays out over a walk begun then, from the waist up)
    const from = o.from ?? WAKE.from, rate = o.rate ?? WAKE.rate;
    p.wake = this.H.action((p.lie || LIE.R).getUp, { upper: 'auto', layer: true, from, to: GET_UP.end, rate, root: 'move', feet: false, lock: true, lockFor: (WAKE.free - from) / rate + 0.05, blend: o.blend ?? WAKE.blend, fade: GET_UP.fade(rate) });
    p.drop = (o.blend ?? WAKE.blend) + 0.05;
  }
  wakeStep(p) {
    const h = p.wake, s = p.seat;
    if (p.t > p.drop && p.h && !p.h.end) p.h.stop(0);   // (the sleeping pose goes once the getting up is fully in)
    if (!h.C.ready) { if (p.t > 4.5) this.endPose(); return; }   // (the clip never came)
    // down off the mattress as the hips rise, and carried to the spot beside the bed: the clip's own travel takes him most
    // of the way, and what's left (from where it would leave him) is made up as he stands, so he ends just there
    const k = smooth(4.5, WAKE.free, h.time); if (p.top) { s.lift = p.top * (1 - k); s.liftNow = s.lift; }
    if (p.spot) {
      const left = this.travel(h, h.time, WAKE.free), bx = s.x - p.fix.x, bz = s.z - p.fix.z;
      p.fix.x = (p.spot.x - bx - left.x) * k; p.fix.z = (p.spot.z - bz - left.z) * k; s.x = bx + p.fix.x; s.z = bz + p.fix.z;
    }
    if (h.time >= WAKE.free || h.done) { if (this.P.seat === s) this.P.seat = null; this.pose = null; }   // (on your feet: the rest of the clip plays out)
  }
  // the clip's own travel between two of its times, in the world (as hero.js runActions carries him along it)
  travel(h, t0, t1) {
    const R = h.C.root; if (!R || t1 <= t0) return { x: 0, z: 0 };
    const a = R.evaluate(t0), ax = a[0], az = a[2], b = R.evaluate(t1), dx = (b[0] - ax) * this.H.s, dz = (b[2] - az) * this.H.s, y = this.P.yaw;
    return { x: dx * Math.cos(y) + dz * Math.sin(y), z: -dx * Math.sin(y) + dz * Math.cos(y) };
  }
  // ---- The first waking (a new trial, ui/title.js): asleep in the grass where the trial begins, then slowly up (stirring,
  // sitting up, getting to his feet), the camera low by his head until he stands (night.js Rouse); only then is he yours
  // (a move waits, as getting out of bed does). Returns how ready it is to be seen (0..1: its clips fetched; the loading
  // screen waits on it, a few seconds at most)
  rouse() {
    const P = this.P, H = this.H, t0 = performance.now(); if (P.dead || P.swimming) return () => 1;
    this.endPose(0); this.endCine();
    const p = this.seatIn('sleep', LIE.R.sleep, { upper: false, loop: true, lock: true, feet: false, blend: 0.01, fade: 0.6 }, { yaw: P.yaw, ease: 60 });
    Object.assign(p, { lie: LIE.R, wakeAt: ROUSED.lie, rouse: true });
    this.cine = new Rouse(this.g, p); this.cine.pose = p;
    return () => (H.has(LIE.R.sleep) && H.has(LIE.R.getUp)) || performance.now() - t0 > 8000 ? 1 : 0.97;
  }
  // asleep, getting up, or under a shot over the camera: the hammer's aim, its ghost and the support colours put away
  // meanwhile, and the E prompts (build.js, game.js)
  get held() { const k = this.pose?.kind; return !!this.cine || k === 'sleep' || k === 'wake'; }
  // the shot over the camera (the night, the first waking) let go
  endCine() { if (this.cine) { this.cine.end(); this.cine = null; this.bare(false); } }
  // where you'd stand if the game were saved now: lying in bed, beside it, where you'll get up (save.js)
  get restSpot() { const p = this.pose; return p?.spot && (p.kind === 'sleep' || p.kind === 'wake') ? { x: p.spot.x, z: p.spot.z, y: p.bed.pos.y } : null; }

  // ---- gestures: a wave (G; the owl's farewell), a cheer (H; a boss down)
  wave() {
    const P = this.P, p = this.pose; if (P.dead || P.swimming || (p && p.kind !== 'sit') || !this.H.has('wave')) return;
    const h = this.H.action('wave', { upper: p ? true : 'auto', layer: !!p, loop: true, blend: 0.3, fade: 0.4, quiet: true });
    this.later.push({ t: 2.1, fn: () => h.stop() });
  }
  cheer() {
    if (!this.free() || !this.H.has('victory')) return;
    this.H.action('victory', { upper: 'auto', from: 0.3, to: 4.2, rate: 1.15, blend: 0.3, fade: 0.5, quiet: true });
  }

  // the Minotaur's Roar let out of him (trial.js usePower): the arms flung wide
  roar() { if (this.free() && this.H.has('victory')) this.H.action('victory', { upper: 'auto', from: 0.45, to: 2.6, rate: 1.5, blend: 0.1, fade: 0.45, quiet: true }); }

  // ---- the kick (Q): a shove with the foot. Little damage, but a small creature is pushed back and staggered
  kick() {
    const g = this.g, P = this.P, H = this.H;
    if (!this.free() || P.swing > 0 || H.moveK < 0.9 || P.aiming || P.blocking || !H.has('kick')) return;
    if (!P.stats.use(KICK.cost, 'unarmed')) { g.hud.toast('Too tired to kick'); return; }
    P.yaw = Math.atan2(-Math.sin(P.camYaw), -Math.cos(P.camYaw));
    H.action('kick', { upper: false, root: 'keep', rate: KICK.rate, blend: 0.08, fade: 0.25, lock: true, lockFor: 0.75 });
    g.sound?.('jump');
    this.later.push({ t: KICK.at, fn: () => {
      if (P.dead) return; const c = g.creatures.inArc(P.pos, P.yaw, KICK.reach, 0.8)[0]; if (!c) return;
      g.creatures.hurt(c, KICK.dmg, P.pos, { k: P.stats.damageK('unarmed') }); P.stats.train('unarmed', 6); punch(0.4, { x: Math.sin(P.yaw), z: Math.cos(P.yaw) }); g.sound?.('hit', { at: c.pos });
      if (!c.T.heavy && !c.boss && c.T.r <= 0.9 && !c.dead) { c.hitT = 0.7; const d = c.pos.clone().sub(P.pos).setY(0).normalize(); this.shoves.push({ c, d, left: KICK.shoveT }); }
    } });
  }

  // ---- small things: bending to pick something up (E on a pickup), tossing something out of the pack (it leaves your
  // hand at the throw's release: release() takes it out of the pack then), the hammer's blow as a piece goes up
  reach() {
    const P = this.P; if (P.speed > 2.5 || !P.onGround || P.swimming || this.pose || P.swing > 0 || !this.H.has('pickUp')) return;
    this.H.action('pickUp', { upper: 'auto', layer: true, from: PICK.from, to: PICK.to, rate: PICK.rate, blend: 0.12, fade: 0.22, lock: 0.6, lockFor: 0.45, quiet: true });
  }
  toss(release) {
    const P = this.P; if (P.dead || P.swimming || this.pose || !this.H.has('throw')) { release(TOSS.far * 0.6); return; }
    this.H.action('throw', { upper: 'auto', layer: true, from: TOSS.from, to: TOSS.to, rate: TOSS.rate, blend: 0.15, fade: 0.3, quiet: true });
    this.later.push({ t: TOSS.at, fn: () => release(TOSS.far) });
  }
  hammer(at) {
    const P = this.P; if (P.dead || P.swimming || this.pose || !this.H.has('chop')) return;
    if (P.speed < 0.3 && at) P.yaw = Math.atan2(at.x - P.pos.x, at.z - P.pos.z);
    this.H.action('chop', { upper: true, layer: true, from: HAMMER.from, to: HAMMER.to, rate: HAMMER.rate, blend: 0.08, fade: 0.2, quiet: true });
  }

  // ---- per frame (game.update, first: it runs with the pack open too)
  update(dt) {
    const g = this.g, P = this.P;
    // things timed off an action (a toss's release, a kick landing), and creatures being shoved back
    for (const l of [...this.later]) if ((l.t -= dt) <= 0) { this.later.splice(this.later.indexOf(l), 1); l.fn(); }
    for (const s of [...this.shoves]) { const k = Math.min(dt, s.left); s.left -= dt; s.c.pos.addScaledVector(s.d, (KICK.shove / KICK.shoveT) * k); if (s.left <= 0 || s.c.dead) this.shoves.splice(this.shoves.indexOf(s), 1); }
    if (P.dead) { g.waiting = null; this.reset(); return; }
    const p = this.pose; if (g.waiting && !p?.waiting) g.waiting = null;
    if (p && P.seat !== p.seat) { this.endPose(); if (this.cine?.pose === p) this.endCine(); }   // (the seat went: a teleport, a respawn)
    else if (p) {
      p.t += dt;
      if (p.kind === 'pray') this.prayStep(p, dt);
      else if (p.kind === 'kneel' && p.end !== undefined && p.t >= p.end) this.rise();
      else if (p.kind === 'stand' && (p.h.time >= WAKE.free || p.h.done)) { if (P.seat === p.seat) P.seat = null; this.pose = null; }
      else if (p.kind === 'wake') this.wakeStep(p);
      else if (p.kind === 'sleep' && p.wakeAt !== undefined && p.t >= p.wakeAt) this.wake(p, p.rouse ? ROUSED : {});   // (the first waking, a respawn at the bed)
      else if (p.waiting) { if (!g.net.together) { const f = g.waiting; g.waiting = null; f?.(); } else if (p.t > 1 && !input.uiOpen && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space'].some((k) => input.keys[k])) { p.waiting = false; g.waiting = null; this.wake(p); } }
      else if (p.kind === 'sleep' && p.t > 15) this.wake(p);   // (the night should have passed long since)
    }
    // the shot over the camera, the HUD hidden for it
    const cn = this.cine; if (cn) { cn.update(dt); if (cn.done) { this.cine = null; this.bare(false); } else this.bare(cn.hide && !input.uiOpen); }   // (the pack or a menu open over it shows; paused, this doesn't run and the pause menu shows)
    this.eatStep(dt);
    // the keys: X sit or stand (with the hammer in hand X takes down what it's aimed at: build.js), G wave, H cheer,
    // Q kick (but with the hammer's piece up, Q turns free placement on and off: build.js). Seated, X is the sitting's
    // own (stand up): nothing else takes it
    if (input.uiOpen || g.owl?.open) return;
    const sat = this.pose?.kind === 'sit';
    if (hit('KeyX')) { if (sat) this.stand(); else if (!this.pose && !g.equippedTool?.('build')) this.sit(); }
    if (sat) { if (hit('F10')) this.bare(!this.hudOff); input.pressed.delete('KeyX'); }
    if (hit('KeyG')) this.wave();
    if (hit('KeyH')) this.cheer();
    if (hit('KeyQ') && !g.build?.placing) this.kick();
  }
}
