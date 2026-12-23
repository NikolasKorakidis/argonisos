// The player: third-person movement with momentum, sprinting and jumping that cost stamina, swimming, collisions with
// trees, rocks and buildings, the storm wall's push-back, and the orbit camera.
import * as THREE from 'three';
import { camera, renderer } from '../render/core.js';
import { groundAt } from '../world/groundcut.js';
import { colliders } from '../world/colliders.js';
import { stormWallDepth, stormWallOut } from '../world/stormwall.js';
import { climbable, climbLimit, routeAt, CLIMB } from '../world/gen.js';
import { waterAt, riverAt } from '../world/river.js';
import { input, down, act } from '../input.js';
import { Hero, strikeOf, DODGE_MOVE, GET_UP } from './hero.js';
import { RUN, SPRINT, SWIM, SNEAK, AIM, BLOCK_K, GRAV, JUMP_V } from './speeds.js';
import { SETTINGS } from '../ui/settings.js';
import { Stats } from './stats.js';
import { clamp, lerp, smooth, angDiff } from '../util/math.js';
import { GAIT } from '../audio/sound.js';

const _cd = new THREE.Vector3(), _cb = new THREE.Vector3();
const SWIM_DEPTH = 1.35, RADIUS = 0.38;
// (SWIM_DEPTH, EYE and the shoulder's offset are on a body BODY_REF tall: each body's own by hero.k. EYE: how high the
// follow camera's pivot stands over his feet, standing, crouched and swimming; swimDeep, tall, up: below)
// PITCH: how far down and up you can look: up to 83°, near enough straight up, Valheim's way. (At 57° the gap in a roof
// right over your head couldn't be aimed at from inside, once the heroes' eyes came lower.)
export const PITCH = [-1.25, 1.45];
const EYE = { stand: 1.65, crouch: 1.35, oldCrouch: 1.45, swim: 1.2 };
// The water's surface over (x, z): the river's or the lake's where they are (river.js), else the sea's (0). You swim where
// it stands more than SWIM_DEPTH over the ground (his chest), and wade where it stands over your ankles: slower the deeper (WADE: the
// share of your speed left at swimming depth), and in the river the current carries you downstream (CURRENT: how much
// of its speed, swimming and wading)
const WADE = 0.55, CURRENT = { swim: 0.75, wade: 0.3 };
// The dodge (Space with RMB held, as in Valheim: with any weapon, the bow or bare hands; Shift is the sprint and its
// leap, never a dodge): its stamina, the stretch of it no blow lands (seconds in), how long after one before the next (s), and the
// most the ground may fall away (a ledge: the dodge stops at its edge) or rise (a bank too steep to roll up) in one
// frame's step, beyond what the step's own length allows (m). How far and how long: hero.js DODGE_MOVE
// (a jump from a sprint carries a little higher, a running leap: over a log or a gap it carries you on at the sprint's pace.
// Not up a steep slope or a face you slide on: a leap there would hop you up what's meant to be climbed only by the path)
const LEAP = 1.1;
const DODGE = { cost: 12, safe: [0.05, 0.55], cool: 0.25, drop: 0.6, rise: 0.05 };
// The quickest the hero turns to face the aim or the guard (radians a second): half round in about a quarter of a second
const TURN_MAX = 12;
// Seated (sitting on the ground: game/acts.js, seat.eye), the camera stays the follow camera, Valheim's way: the mouse
// orbits it and the wheel sets its distance as standing, but it looks at the hero square on rather than over his shoulder,
// its pivot let down to his head as he sits (seat.eye, metres over the ground on a body BODY_REF tall), eased there and back at SEAT_CAM a second.
// (Patch 20's free camera for pictures wandered metres off and kept WASD from standing you up: the reviewer, 30 Nov)
const SEAT_CAM = 4;
// The boss camera (Patch 21): in a fight with the Chimera (bossCam, from trial.js; the Minotaur's keeps the follow camera
// since Patch 25, TYPES bossCam) the follow camera eases back a little and up so the beast fits in the view: at least
// dist metres back, the point it looks at lift metres higher, the view a few degrees wider (fov); and while a boss arrives
// (focus: where it comes down) it turns to look that way. (Patch 26, the reviewer: 13 m back still felt far off, the hero
// small in the picture: now a modest step back, the third-person camera still, and instead of backing off to take in
// the 23 m beast the view leans up towards it (bossAt, its chest, from trial.js), half the way from where it looks, up to
// lean radians, when it's ahead and its bulk would rise out of the top of the picture)
const BOSS_CAM = { dist: 7, lift: 0.8, fov: 5, lean: 0.2, in: 0.9, out: 0.5 };
// After a loose the aim camera stays in a moment (s), so loosing arrow after arrow doesn't pump it in and out
const AIM_HOLD = 0.4;
// The camera held off what's solid (Patch 25, like Valheim: occlusion.js castCamera): the sphere swept (r, m), how far
// over the ground the line to it keeps (m), how quickly it eases back out once the way clears (1/s; in, it comes at once), and how close to the hero's
// middle it may come before he is hidden from it, and how far it must go again before he's back (m)
const CAM = { r: 0.25, over: 0.35, out: 3.5, hide: [0.55, 0.7] }, HIDE_LAYER = 6;
// (the nearest the camera comes in to the shoulder, looking up: updateCamera)
const CAM_IN = 1.4;
// Stunned (a boss's roar, a guard broken): no moving, jumping or striking; the hero reels (the big stagger played slow and
// whole) and sways dazed on his feet, and the view swims: blurred, greyed and wavering (DAZE: its blur in px, how much
// colour goes and how far it wavers, in degrees), easing in at once and out over its last moments
const DAZE = { blur: 1.6, grey: 0.45, wave: 0.7 };

export class Player {
  constructor(scene) {
    // (the look last chosen on this computer, until a saved game or the creator gives another)
    this.hero = new Hero(scene, SETTINGS.look || (SETTINGS.hero && { body: SETTINGS.hero })); this.root = this.hero.root;
    this.pos = this.root.position; this.vel = new THREE.Vector3(); this.hv = new THREE.Vector3();
    this.yaw = 0; this.camYaw = 0; this.camPitch = -0.25; this.camDist = 5.5; this.camT = new THREE.Vector3(); this.camInit = false;
    this.seatK = 0; this.seatEye = 0;   // (seated, the camera's pivot let down to the head: updateCamera)
    this.bossCam = false; this.bossK = 0; this.focus = null; this.bossAt = null;   // (the boss camera: BOSS_CAM)
    this.onGround = true; this.swimming = false; this.sprinting = false; this.sneaking = false; this.jumped = false; this.jumpBuf = 0;
    this.speed = 0; this.winded = false; this.swing = 0; this.swingKind = 'punch'; this.swingHit = false; this.equip = null; this.bow = null;
    this.strikeMove = null; this.combo = 0; this.comboT = 0; this.dodge = null; this.dodgeCd = 0; this.guardUp = false;
    this.stats = new Stats(); this.dead = false; this.deadT = 0; this.lean = 0; this.bank = 0; this.lastYaw = 0; this.swimD = 0; this.sprintD = 0;
    this.speedMod = 0;            // from equipment (-0.05 per heavy item etc.)
    this.overweight = false; this.frozen = false;  // frozen: no control (menus, cutscenes)
    this.onStrike = null; this.onStep = null; this.onToast = null;
    this.holding = null;          // what's in the hand (game.js): taken as a swing begins, so the blow is struck with what it was begun with
    // a seat: the hero held in one place by what he's doing (sitting, kneeling, lying in bed: game/acts.js), not walking.
    // { x, z } where the body goes (eased there; an action's own travel moves it), yaw the way it faces, lift how far over
    // the floor it lies (a bed), ease how quickly it gets there, leave(why) called when you try to move or jump ('move' |
    // 'jump': stand up, stop praying...)
    this.seat = null;
    this.stats.onDeath = () => this.die();
    // a footstep each time a foot comes down in the stride the legs are playing (hero.update), on the ground; side: which
    // foot ('Left' | 'Right', for the dust it kicks up: game.js)
    this.hero.onFootfall = (side) => { if (this.onGround && !this.swimming) { GAIT.k = this.sneaking ? 0.5 : this.sprinting ? 1.3 : 1; this.onStep?.('step', side); } };   // (louder sprinting, softer sneaking: sound.js)
  }
  // how tall the hero is (m), a height on his body (h: measured on one BODY_REF tall, speeds.js) in the world, and how deep the
  // water he swims in from
  get tall() { return this.hero.height; }
  up(h) { return this.pos.y + h * this.hero.k; }
  get swimDeep() { return SWIM_DEPTH * this.hero.k; }
  spawn(x, z) { this.seat = null; this.pos.set(x, Math.max(groundAt(x, z), waterAt(x, z) - this.swimDeep), z); this.vel.set(0, 0, 0); this.hv.set(0, 0, 0); this.camInit = false; this.seatK = 0; }
  get camForward() { return new THREE.Vector3(-Math.sin(this.camYaw) * Math.cos(this.camPitch), Math.sin(this.camPitch), -Math.cos(this.camYaw) * Math.cos(this.camPitch)); }
  // Start a strike (LMB). kind: hero.js strikeKind ('punch', 'tool' or a weapon's skill). Costs stamina; the hit lands
  // partway through the swing (onStrike), where the move's weapon meets what's in front; blows that follow each other
  // closely go through the weapon's moves in turn (a combo)
  strike(kind, cost) {
    if (this.swing > 0 || this.dead || this.swimming || this.equip || this.hero.moveK < 0.5 || this.stats.has('stunned')) return false;
    if (!this.stats.use(cost, kind === 'punch' ? 'unarmed' : null)) { this.onToast?.('Too tired'); return false; }
    this.combo = this.comboT > 0 && this.swingKind === kind ? this.combo + 1 : 0; this.strikeMove = strikeOf(kind, this.combo);
    this.swing = 1; this.strikes = (this.strikes || 0) + 1; this.swingKind = kind; this.swingHit = false; this.struck = null; this.stopT = 0; this.strikeSlot = this.holding?.() ?? null; this.yaw = Math.atan2(-Math.sin(this.camYaw), -Math.cos(this.camYaw));
    this.stats.learn(kind === 'punch' ? 'unarmed' : kind);   // (the first swing finds its skill, before any blow lands; a tool's has none)
    return true;
  }
  // A blow that lands hard holds the swing for a moment where the weapon meets what it hit (Valheim's freeze frame): t
  // seconds, 0.03 to 0.08 (two to five frames), the swing going on at a tenth of its pace meanwhile
  hitStop(t) { this.stopT = Math.max(this.stopT || 0, t); }
  die() { if (this.dead) return; this.seat = null; this.dead = true; this.deadT = 0; this.swing = 0; this.bow = null; this.dodge = null; this.fell = this.hero.die(); }
  // no blow lands in the heart of a dodge roll
  get dodging() { return !!this.dodge && this.dodge.t > DODGE.safe[0] && this.dodge.t < DODGE.safe[1]; }
  // A dodge's frame: the hero carried along its clip's own travel (hero.dodge path, scaled to DODGE_MOVE.dist), the way it
  // goes, whichever way he faces; walls stop him (colliders, after), and so does the edge of a drop or a bank too steep,
  // where he stops and finishes the move in place
  dodgeStep(dt) {
    const d = this.dodge; d.t += dt; const f = d.path(d.t / DODGE_MOVE.time), step = (f - d.f) * DODGE_MOVE.dist; d.f = f;
    if (!d.stopped && step > 0) {
      const x = this.pos.x + d.dx * step, z = this.pos.z + d.dz * step, g = this.groundHere(x, z, this.pos.y + 0.3), y = this.onGround ? this.pos.y : g;
      if (g < y - step - DODGE.drop || g > y + step + DODGE.rise) d.stopped = true; else { this.pos.x = x; this.pos.z = z; }
    }
    if (d.t >= DODGE_MOVE.time) this.endDodge();
  }
  endDodge() { this.dodge = null; this.dodgeCd = DODGE.cool; }
  update(dt) {
    const S = this.stats; this.daze(dt);
    // ---- camera input
    if (input.locked && !input.uiOpen) {
      this.camYaw -= input.dx * 0.0022 * input.sens; this.camPitch = clamp(this.camPitch - input.dy * 0.0022 * input.sens, PITCH[0], PITCH[1]);
      this.camDist = clamp(this.camDist + input.wheel * 0.6, 1.8, 11);
    }
    const ground = groundAt(this.pos.x, this.pos.z), wl = waterAt(this.pos.x, this.pos.z); this.waterLevel = wl; const deep = this.swimDeep;
    this.swimming = ground < wl - deep && this.pos.y <= wl - deep + 0.15;
    this.wading = !this.swimming && wl - this.pos.y > 0.25 ? Math.min(1, (wl - this.pos.y - 0.25) / (deep - 0.25)) : 0;   // (0 on dry land, 1 all but out of your depth)
    if (this.dead) { this.updateDead(dt); this.updateCamera(dt); return; }
    if (this.seat) { this.updateSeat(dt); this.updateCamera(dt); return; }
    // ---- movement intent
    const ctl = !this.frozen && !S.has('stunned');
    const ix = ctl ? (down('KeyD') ? 1 : 0) - (down('KeyA') ? 1 : 0) : 0, iz = ctl ? (down('KeyW') ? 1 : 0) - (down('KeyS') ? 1 : 0) : 0, shift = down('ShiftLeft') || down('ShiftRight');
    const want = new THREE.Vector3();
    this.sprinting = false;
    if (ctl && act('ControlLeft')) this.sneaking = !this.sneaking;
    const H = this.hero, held = H.moveK;   // (an action may hold the player still or slow them: a hard landing, a stagger, a roll)
    if (ix || iz) {
      const fx = -Math.sin(this.camYaw), fz = -Math.cos(this.camYaw), l = Math.hypot(ix, iz);
      want.set((fx * iz - fz * ix) / l, 0, (fz * iz + fx * ix) / l);
      if (S.stamina <= 0.5) this.winded = true; else if (S.stamina > 12) this.winded = false;
      const aiming = this.aiming;
      const canSprint = shift && !this.winded && !this.swimming && !aiming && !this.overweight && this.swing <= 0 && !this.blocking;
      if (shift && this.overweight && !this.warnedW) { this.onToast?.('Carrying too much to run'); this.warnedW = true; setTimeout(() => (this.warnedW = false), 4000); }
      if (canSprint) this.sneaking = false;
      this.sprinting = canSprint;
      const base = this.swimming ? SWIM * S.skillK('swimming') : canSprint ? SPRINT * S.skillK('sprinting') : this.sneaking ? SNEAK : aiming ? AIM : RUN;
      want.multiplyScalar(base * S.speedK * (1 + this.speedMod) * (this.overweight && !this.swimming ? 0.6 : 1) * (this.blocking ? BLOCK_K : 1) * (this.swing > 0 ? this.strikeMove?.walk ?? 1 : 1) * held * (1 - (1 - WADE) * this.wading));
      // the lie of the land: slower and leaning in up a slope, a little quicker leaning back down one
      if (this.onGround && !this.swimming) { const d = want.clone().normalize(), e = 0.7; this.slope = clamp((this.groundHere(this.pos.x + d.x * e, this.pos.z + d.z * e) - this.groundHere(this.pos.x - d.x * e, this.pos.z - d.z * e)) / (2 * e), -1, 1);
        want.multiplyScalar(this.slope > 0 ? 1 - 0.35 * Math.min(this.slope, 0.8) : 1 + 0.12 * Math.min(-this.slope, 0.6)); }
    } else this.slope = 0;
    // Olympos is climbed, not walked (gen.js CLIMB): on its upper slopes, ground steeper than CLIMB.slip under your feet
    // (off the path) slides you back down it, whatever you do (moves below refuse what's too steep to walk up). Off the
    // path there's no jump at a face either: ground a stride ahead, the way you go, rising more than you could walk up
    // leaves nothing to jump for (faced), and you can't jump out of a slide (the path's rock steps are jumped from flat)
    const steep = climbable(this.pos.x, this.pos.z); this.sliding = false; this.faced = false;
    if (steep && this.onGround && !this.swimming) {
      if (want.lengthSq()) { const l = Math.hypot(want.x, want.z), x = this.pos.x + want.x / l, z = this.pos.z + want.z / l; this.faced = routeAt(x, z).k <= 0.5 && this.groundHere(x, z) - this.groundHere(this.pos.x, this.pos.z) > CLIMB.up; }
      const e = 0.7, gx = (this.groundHere(this.pos.x + e, this.pos.z) - this.groundHere(this.pos.x - e, this.pos.z)) / (2 * e), gz = (this.groundHere(this.pos.x, this.pos.z + e) - this.groundHere(this.pos.x, this.pos.z - e)) / (2 * e), gr = Math.hypot(gx, gz);
      if (gr > climbLimit(this.pos.x, this.pos.z, true)) { const k = 3 + 6 * Math.min(1, (gr - 1) * 2); want.multiplyScalar(0.25); want.x -= (gx / gr) * k; want.z -= (gz / gr) * k; this.sliding = true; this.sprinting = false; }
    }
    // momentum: accelerate into a run, ease to a stop, little air control
    const acc = !this.onGround && !this.swimming ? 2.5 : want.lengthSq() ? 11 : 14;
    this.hv.x += (want.x - this.hv.x) * Math.min(1, acc * dt); this.hv.z += (want.z - this.hv.z) * Math.min(1, acc * dt);
    let speed = Math.hypot(this.hv.x, this.hv.z); if (speed < 0.05) { speed = 0; this.hv.set(0, 0, 0); }
    this.speed = speed;
    // stamina for sprinting and swimming, skill XP by distance (12.5 xp per 10 ft sprinted / 5 ft swum)
    if (this.sprinting && speed > 3) { S.drain(5 * (1 + clamp(this.slope || 0, 0, 0.8)), dt, 'sprinting'); this.sprintD += speed * dt; if (this.sprintD > 3.05) { this.sprintD = 0; S.train('sprinting', 12.5); } }
    if (this.swimming && speed > 0.3) { S.drain(5, dt, 'swimming'); this.swimD += speed * dt; if (this.swimD > 1.52) { this.swimD = 0; S.train('swimming', 12.5); this.onStep?.('swim'); } }   // (a stroke's sound each stretch swum)
    if (this.sneaking && speed > 0.3) { S.drain(5, dt, 'sneaking'); this.sneakD = (this.sneakD || 0) + speed * dt; if (this.sneakD > 3.05) { this.sneakD = 0; S.train('sneaking', 12.5); } }
    if (this.sneaking && S.stamina <= 0.5) this.sneaking = false;
    if (this.swimming) { S.add('wet'); if (S.stamina <= 0.5 && speed > 0.3) S.damage(5 * dt); }
    let mx = this.hv.x * dt, mz = this.hv.z * dt;
    // ...and a move that would take you up onto ground steeper than CLIMB.up (off the path) is refused (the part of it
    // across the slope still goes), on foot or in the air, unless you're on the path and already above where it lands: so
    // a rock step can be jumped onto, but a face can't be hopped up, nor a ledge off the path mounted however high you
    // jump, since the cliff bands' flat shoulders are reached only by the path (the speed you were going at is kept, as
    // against a wall, for the jump)
    if (steep && (mx || mz)) {
      const too = (dx, dz) => { const l = Math.hypot(dx, dz), x = this.pos.x + dx, z = this.pos.z + dz, g1 = this.groundHere(x, z), g0 = this.groundHere(this.pos.x, this.pos.z); return l > 1e-5 && g1 > (routeAt(x, z).k > 0.5 ? this.pos.y : g0) + 0.02 && (g1 - Math.min(this.pos.y, g0)) / l > climbLimit(x, z); };
      if (too(mx, mz)) {
        const e = 0.3, gx = this.groundHere(this.pos.x + e, this.pos.z) - this.groundHere(this.pos.x - e, this.pos.z), gz = this.groundHere(this.pos.x, this.pos.z + e) - this.groundHere(this.pos.x, this.pos.z - e), gl = Math.hypot(gx, gz) || 1, up = (mx * gx + mz * gz) / gl;
        if (up > 0) { mx -= (gx / gl) * up; mz -= (gz / gl) * up; } if (too(mx, mz)) mx = mz = 0;
      }
    }
    this.pos.x += mx; this.pos.z += mz;
    // the river's current, swimming or wading (none in the lake, little in the deep reach: river.js)
    if (this.swimming || this.wading > 0) { const r = riverAt(this.pos.x, this.pos.z); if (r && r.speed > 0.05) { const k = Math.min(r.speed, 1.8) * (this.swimming ? CURRENT.swim : CURRENT.wade * this.wading) * dt; this.pos.x += r.fx * k; this.pos.z += r.fz * k; } }
    // the travel an action asks for (a stagger back, getting up), from the hero's last frame; and the dodge's (dodgeStep)
    this.pos.x += H.step.x; this.pos.z += H.step.z; H.step.set(0, 0, 0);
    if (this.dodge) this.dodgeStep(dt); else if (this.dodgeCd > 0) this.dodgeCd -= dt;
    // facing: where you move, or where the camera looks while striking, aiming or blocking (then the legs walk the way
    // you go: hero.js plays the backing-up and sideways clips)
    if (this.dodge) this.yaw += angDiff(this.dodge.yaw, this.yaw) * Math.min(1, dt * 20);
    else if (this.aiming || this.blocking || this.swing > 0) { const ty = Math.atan2(-Math.sin(this.camYaw), -Math.cos(this.camYaw)); this.yaw += clamp(angDiff(ty, this.yaw) * Math.min(1, dt * 14), -TURN_MAX * dt, TURN_MAX * dt); }   // (round to the aim quickly, but not in a blink)
    else if (speed > 0.3 && want.lengthSq()) { const ty = Math.atan2(want.x, want.z); this.yaw += angDiff(ty, this.yaw) * Math.min(1, dt * (this.onGround ? 10 : 4)); }
    // ---- collisions: trees, rocks, buildings
    // (caught between things that push him each into the other for half a second, he is set down at the nearest clear spot
    // beside them: no wall, door or rock keeps anyone for good)
    if (colliders.resolve(this.pos, RADIUS, this.pos.y) && colliders.depth(this.pos, RADIUS) > 0.12) { if ((this.caughtT = (this.caughtT || 0) + dt) > 0.5) { const q = colliders.clearSpot(this.pos, RADIUS, (x, z) => this.groundHere(x, z, this.pos.y + 0.3)); if (q) { this.pos.x = q.x; this.pos.z = q.z; this.freed = (this.freed || 0) + 1; } this.caughtT = 0; } } else this.caughtT = 0;
    // ---- Zeus's storm wall: the wind throws you back out
    const sw = stormWallDepth(this.pos.x, this.pos.z);
    if (sw > 0) {
      const o = stormWallOut(this.pos.x, this.pos.z); this.pos.x += o.x * dt * (4 + sw * 14); this.pos.z += o.y * dt * (4 + sw * 14);
      this.hv.x = o.x * 5; this.hv.z = o.y * 5;
      if (!this.warnedS) { this.onToast?.('The storm of Zeus will not let you pass. Valtos is closed to you for now.'); this.warnedS = true; setTimeout(() => (this.warnedS = false), 8000); }
    }
    // ---- jump and gravity
    if (ctl && act('Space')) this.jumpBuf = 0.15;
    if (this.jumpBuf > 0) this.jumpBuf -= dt;
    // ...or a dodge: with RMB held (the guard up, the bow drawn, or bare hands: guardUp, combat.js), the way the keys point
    // (straight back with none held). Shift + Space is a jump, a running leap when sprinting
    const dodgeKey = this.blocking || this.guardUp;
    if (this.jumpBuf > 0 && dodgeKey && this.onGround && !this.swimming && !this.dodge && this.dodgeCd <= 0 && held > 0.9 && H.has('roll')) {
      this.jumpBuf = 0;
      if (!S.use(DODGE.cost, 'jumping')) this.onToast?.('Too tired to roll');
      else {
        const fx = -Math.sin(this.camYaw), fz = -Math.cos(this.camYaw), dir = ix || iz ? Math.atan2(fx * iz - fz * ix, fz * iz + fx * ix) : this.yaw + Math.PI;
        const d = { t: 0, f: 0, dx: Math.sin(dir), dz: Math.cos(dir) };
        Object.assign(d, H.dodge(dir, this.yaw, this.aiming || this.blocking, this.speed > RUN * 0.8, (why) => { if (why !== 'end' && this.dodge === d) this.endDodge(); }));
        this.dodge = d; this.hv.set(0, 0, 0); this.sprinting = false; this.onStep?.('roll');
      }
    }
    if (this.jumpBuf > 0 && !dodgeKey && this.onGround && !this.swimming && !this.sliding && !this.faced && this.swing <= 0 && held > 0.9) {
      this.jumpBuf = 0;
      if (S.use(5, 'jumping')) { this.vel.y = JUMP_V * Math.sqrt(S.skillK('jumping')) * (this.sprinting && !this.sliding && this.slope < 0.5 ? LEAP : 1); this.onGround = false; this.jumped = true; S.train('jumping', 2.5); this.onStep?.('jump'); }
      else this.onToast?.('Too tired to jump');
    }
    const wasAir = !this.onGround && this.vel.y < -6;
    const g2 = groundAt(this.pos.x, this.pos.z), w2 = waterAt(this.pos.x, this.pos.z) - deep, floor = Math.max(g2, w2), fl = Math.max(floor, this.floorAt ? this.floorAt(this.pos) : -1e9);
    if (this.swimming && g2 < w2) { this.pos.y = lerp(this.pos.y, w2, Math.min(1, dt * 6)); this.vel.y = 0; this.onGround = false; }
    else {
      this.vel.y -= GRAV * dt; this.pos.y += this.vel.y * dt;
      // walk down slopes without bouncing: snap to the ground if it's just below
      if (this.onGround && this.vel.y <= 0 && this.pos.y - fl < 0.35 + speed * dt * 1.5) this.pos.y = fl;
      if (this.pos.y <= fl) {
        // (water deep enough to swim in breaks a fall, Valheim's way: a dive off a cliff into the lake or the deep reach does
        // no harm. Coming down fast, the hero passes the swimming depth within a frame, onto the floor the water makes for
        // him there, the swimming depth under its surface, which counted as a hard landing)
        const dive = w2 > g2 && fl === w2;
        if (wasAir) { GAIT.fall = -this.vel.y; this.onStep?.('land'); const fall = -this.vel.y; if (!dive) { if (fall > 13) { S.damage((fall - 13) * 2); this.onFall?.((fall - 13) * 2); } H.landed(fall); } }
        this.pos.y = fl; this.vel.y = 0; this.onGround = true; this.jumped = false;
      } else if (this.pos.y > fl + 0.05) this.onGround = false;
    }
    // ---- strikes
    if (this.swing > 0) {
      const m = this.strikeMove || strikeOf(this.swingKind), held = this.stopT > 0, u0 = 1 - this.swing; this.swing -= (dt / m.time) * (held ? 0.1 : 1); if (held) this.stopT -= dt;
      // (a spin strikes all the way round, what its point has passed since the last frame: from, to, against the facing)
      if (m.sweep) { const a = clamp(u0, ...m.sweep), b = clamp(1 - this.swing, ...m.sweep); if (b > a) this.onStrike?.(this.swingKind, { from: m.point(a), to: m.point(b), start: a === m.sweep[0], end: b === m.sweep[1] }); }
      else if (!this.swingHit && this.swing < 1 - m.at) { this.swingHit = true; this.onStrike?.(this.swingKind); }
      if (this.swing <= 0) { this.swing = 0; this.comboT = 0.45; }
    } else if (this.comboT > 0) this.comboT -= dt;
    if (this.equip) { this.equip.t += dt / 0.9; if (this.equip.t >= 1) { this.equip.done?.(); this.equip = null; } }
    // ---- body lean and bank into turns
    const yawRate = angDiff(this.yaw, this.lastYaw) / Math.max(dt, 1e-3); this.lastYaw = this.yaw;
    this.lean = lerp(this.lean, this.onGround ? clamp(speed / 8, 0, 1) * 0.09 + clamp(this.slope || 0, -0.6, 0.6) * 0.22 * clamp(speed / 3, 0, 1) : 0, Math.min(1, dt * 6));
    this.bank = lerp(this.bank, clamp(-yawRate * 0.03 * clamp(speed / 5, 0, 1), -0.12, 0.12), Math.min(1, dt * 6));
    this.root.rotation.set(this.lean, this.yaw, this.bank + (this.sway || 0));
    // ---- animation
    // (the way the legs go against the facing, while it's held another way: aiming, blocking, striking; and after, until
    // the hero has turned to where he goes, so the legs keep going his way as he turns, not wheeling through the strafes)
    let moveRel = 0; const facing = this.aiming || this.blocking || this.swing > 0;
    if (speed > 0.3) { const r = angDiff(Math.atan2(this.hv.x, this.hv.z), this.yaw); this.relHeld = facing || (this.relHeld && Math.abs(r) > 0.2); if (this.relHeld) moveRel = r; } else this.relHeld = false;
    this.told = { moveRel, moving: !!(ix || iz) || this.jumpBuf > 0, baseY: 0 };   // (for those you play with: net/others.js)
    H.update(dt, { baseY: this.sneaking && !H.crouches ? -0.12 : 0, speed, sprinting: this.sprinting, onGround: this.onGround || this.swimming, jumped: this.jumped, vy: this.vel.y, moving: !!(ix || iz) || this.jumpBuf > 0, swimming: this.swimming, water: this.waterLevel, moveRel,
      sneaking: this.sneaking && !this.swimming, guard: this.guard, blocking: this.blocking && !this.dodge, swing: this.swing, swingKind: this.swingKind, strike: this.strikeMove,
      equip: this.equip, bow: this.bow, aimPt: this.aimPt, ground: this.groundFn ||= (x, z, y) => this.groundHere(x, z, y), rootY: this.pos.y });
    this.updateCamera(dt);
  }
  // Stunned: the hero reels as it begins (the big stagger, slowed), then sways on his feet; the view swims (DAZE)
  daze(dt) {
    const on = this.stats.has('stunned') && !this.dead, left = this.stats.cond.stunned || 0;
    if (on && !this.dazed && this.hero.has('hitLarge')) this.hero.action('hitLarge', { upper: false, rate: 0.7, root: 'keep', lock: true, blend: 0.08, fade: 0.5 });
    this.dazed = on; this.dazeT = on ? (this.dazeT || 0) + dt : 0;
    const k = on ? Math.min(1, this.dazeT * 8, left / 0.6) : 0, el = renderer.domElement;
    if (k > 0.002) { const t = this.dazeT, w = Math.sin(t * 5.3) * DAZE.wave * k; el.style.filter = `blur(${(DAZE.blur * k).toFixed(2)}px) saturate(${(1 - DAZE.grey * k).toFixed(2)})`; el.style.transform = `scale(${1 + 0.025 * k}) rotate(${(w * 0.6).toFixed(3)}deg) skewX(${(Math.sin(t * 3.7) * DAZE.wave * k).toFixed(3)}deg)`; this.dazeOn = true; }
    else if (this.dazeOn) { el.style.filter = el.style.transform = ''; this.dazeOn = false; }
    this.sway = on && !this.seat ? Math.sin(this.dazeT * 2.6) * 0.07 * k : 0;   // (swaying on his feet)
  }
  // what you'd stand on at (x, z): the ground (pressed down under floors), or a floor, step or stair within reach of y
  groundHere(x, z, y = this.pos.y) { return Math.max(groundAt(x, z), waterAt(x, z) - this.swimDeep, this.floorAt ? this.floorAt({ x, z, y }) : -1e9); }
  get aiming() { return !!this.bow && (this.bow.st === 'draw' || this.bow.st === 'aim' || this.bow.st === 'loose'); }
  // Dead: the hero falls (one of the deaths, hero.die, held on the ground; or, before those clips are in, the body tipped
  // over) and lies there until revived
  updateDead(dt) {
    this.deadT += dt;
    if (!this.fell) this.root.rotation.z = lerp(this.root.rotation.z, Math.PI / 2, Math.min(1, dt * 4));
    else this.root.rotation.set(0, this.yaw, 0);
    this.vel.y -= GRAV * dt; this.pos.y = Math.max(this.pos.y + this.vel.y * dt, Math.max(groundAt(this.pos.x, this.pos.z), waterAt(this.pos.x, this.pos.z) - this.swimDeep) + (this.fell ? 0 : 0.3));
    this.hero.step.set(0, 0, 0); this.hero.update(dt, { speed: 0, onGround: true, ...(this.fell ? { ground: this.groundFn ||= (x, z, y) => this.groundHere(x, z, y), rootY: this.pos.y } : {}) });
  }
  // Lifted up again where you wake: the hero gets up off the ground (lying on his back at first, the screen still dark),
  // held still until he's on his feet
  revive(x, z) {
    this.dead = false; this.fell = false; this.hero.revive(); this.root.rotation.set(0, this.yaw, 0); this.stats.revive(); this.spawn(x, z);
    if (this.hero.has('getUp')) this.hero.action('getUp', { upper: false, from: 2.4, to: GET_UP.end, rate: 1.3, root: 'move', feet: false, lock: true, lockFor: 2.6, blend: 0.01, fade: GET_UP.fade(1.3) });
  }
  // Held in a seat: no walking, no falling; the body eased onto its place, facing its way, the hero posed by the action
  // that put him there. Trying to move or jump asks the seat to let go (seat.leave)
  updateSeat(dt) {
    const s = this.seat, H = this.hero, k = Math.min(1, dt * (s.ease ?? 6)), ctl = !this.frozen && !this.stats.has('stunned');
    const moving = ctl && ['KeyW', 'KeyA', 'KeyS', 'KeyD'].some(down), jump = ctl && act('Space');
    s.x += H.step.x; s.z += H.step.z; H.step.set(0, 0, 0);   // (the travel an action asks for: getting up)
    this.pos.x += (s.x - this.pos.x) * k; this.pos.z += (s.z - this.pos.z) * k;
    const fl = this.groundHere(this.pos.x, this.pos.z, this.pos.y + 0.3); this.pos.y += (fl - this.pos.y) * Math.min(1, dt * 12);
    if (s.yaw !== undefined) this.yaw += angDiff(s.yaw, this.yaw) * k;
    this.hv.set(0, 0, 0); this.vel.set(0, 0, 0); this.speed = 0; this.onGround = true; this.jumped = false; this.jumpBuf = 0; this.sprinting = false; this.sneaking = false; this.slope = 0;
    this.lean = 0; this.bank = 0; this.lastYaw = this.yaw; this.root.rotation.set(0, this.yaw, 0);
    if (this.equip) { this.equip.t += dt / 0.9; if (this.equip.t >= 1) { this.equip.done?.(); this.equip = null; } }
    s.liftNow = lerp(s.liftNow ?? 0, s.lift ?? 0, Math.min(1, dt * (s.liftEase ?? 4)));
    this.told = { moveRel: 0, moving: false, baseY: s.liftNow };
    H.update(dt, { baseY: s.liftNow, speed: 0, onGround: true, moving: moving || jump, equip: this.equip, ground: this.groundFn ||= (x, z, y) => this.groundHere(x, z, y), rootY: this.pos.y + s.liftNow, floorY: s.lift ? this.pos.y + s.liftNow : undefined });
    if ((moving || jump) && this.seat === s) s.leave?.(moving ? 'move' : 'jump');
  }
  // ---- orbit camera over the right shoulder (seated, square on: SEAT_CAM); pulls in close while aiming; never dips into the ground
  updateCamera(dt) {
    const e = (r) => Math.min(1, dt * r), eye = !this.dead && this.seat?.eye; if (eye) this.seatEye = eye;
    this.seatK = lerp(this.seatK, eye ? 1 : 0, e(SEAT_CAM)); const L = this.seatK < 0.001 ? 0 : this.seatK;
    if (this.focus && !this.dead) { const f = this.focus; this.camYaw += angDiff(Math.atan2(this.pos.x - f.x, this.pos.z - f.z), this.camYaw) * e(2.2); this.camPitch = lerp(this.camPitch, -0.12, e(1.5)); }
    const raw = this.pos.clone(); raw.y += lerp(this.swimming ? EYE.swim : this.sneaking ? (this.hero.crouches ? EYE.crouch : EYE.oldCrouch) : EYE.stand, this.seatEye, L) * this.hero.k;
    // (a jump of the hero (spawn, teleport) takes the camera along at once, not sweeping over from where it was)
    const jump = !this.camInit || this.camT.distanceTo(raw) > 8; if (jump) { this.camT.copy(raw); this.camInit = true; }
    this.camT.x += (raw.x - this.camT.x) * Math.min(1, dt * 16); this.camT.z += (raw.z - this.camT.z) * Math.min(1, dt * 16); this.camT.y += (raw.y - this.camT.y) * Math.min(1, dt * 8);
    const bw = this.bow; this.aimK = lerp(this.aimK || 0, this.aiming || (bw?.st === 'lower' && bw.shot && bw.t < AIM_HOLD) ? 1 : 0, Math.min(1, dt * 8));
    const want0 = this.bossCam ? 1 : 0; this.bossK = lerp(this.bossK, want0, e(want0 > this.bossK ? BOSS_CAM.in : BOSS_CAM.out)); const bk = this.bossK * (1 - this.aimK);
    const k = this.aimK, dist = lerp(lerp(this.camDist, Math.max(this.camDist, BOSS_CAM.dist), bk), 2.3, k), pitch = this.camPitch;
    const right = new THREE.Vector3(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
    const target = this.camT.clone().addScaledVector(right, (0.45 + 0.35 * k) * this.hero.k * (1 - L)); target.y -= 0.15 * this.hero.k * k; target.y += BOSS_CAM.lift * bk;
    // (the shoulder looked over is out of the wall the hero's right side is against: cast to from his head, CAM)
    if (L < 0.999) { const free = this.cast(this.camT, target); if (free !== null) target.sub(this.camT).setLength(free).add(this.camT); }
    const fov = lerp(60 + BOSS_CAM.fov * bk, 50, k); if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    const off = new THREE.Vector3(Math.sin(this.camYaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(this.camYaw) * Math.cos(pitch)).multiplyScalar(dist);
    // where the camera would be with nothing in the way: over the ground where it stands and over the river's water, never
    // under it
    // Looking up, the camera swinging down behind the hero comes in towards his shoulder along its own line rather than
    // riding up over the ground, Valheim's way, so the view keeps the pitch asked of it: raised, it looked up at no more
    // than some 25° however far the mouse went, and a roof's top 6 m up could not be aimed at from anywhere in reach (the
    // user, Dec: building a roof). No nearer than CAM_IN to the shoulder; past that, raised as before
    const floorAt = (p) => { const wc = waterAt(p.x, p.z); return Math.max(groundAt(p.x, p.z) + 0.5, wc > 0.05 ? wc + 0.3 : -0.6); };
    const want = target.clone().add(off);
    for (let i = 0; i < 2 && off.y < -1e-3 && want.y < floorAt(want); i++) { const k = clamp((target.y - floorAt(want)) / -off.y, Math.min(1, CAM_IN / dist), 1); want.copy(target).addScaledVector(off, k); }
    want.y = Math.max(want.y, floorAt(want));
    // That point followed smoothly (camW), then the camera put on the line from the shoulder to it, in front of the first
    // solid thing between (CAM: a hill, a wall, a roof, a rock, a trunk; never leaves): in at once when something comes
    // between, out again eased as it clears, so brushing past a trunk is one quick step in and a glide back, no pumping
    if (jump || !this.camW) (this.camW ||= new THREE.Vector3()).copy(want); else this.camW.lerp(want, Math.min(1, dt * (14 + k * 10)));
    const dir = this.camW.clone().sub(target), full = dir.length(), free = this.cast(target, this.camW, { over: CAM.over, r: CAM.r }) ?? full;
    this.camD = jump || this.camD === undefined ? free : Math.min(free, full, this.camD + Math.max(0, full - this.camD) * e(CAM.out));
    this.camFree = free; camera.position.copy(target).addScaledVector(dir.normalize(), this.camD);
    const wf = waterAt(camera.position.x, camera.position.z); if (wf > 0.05 && camera.position.y < wf + 0.2 && target.y > wf) camera.position.y = wf + 0.2;   // (pulled in over the water, still over it)
    camera.lookAt(dir.negate().add(target)); this.hideNear();   // (at a point beyond the one looked at, the same way: pulled right in to it, the view still faces the hero's way)
    // (the boss camera's lean: up towards the beast ahead, by half of how far above the middle of the picture its chest is)
    if (bk > 0.01 && this.bossAt) { const look = camera.getWorldDirection(_cd), to = _cb.copy(this.bossAt).sub(camera.position), hd = Math.hypot(to.x, to.z) || 1, ahead = (look.x * to.x + look.z * to.z) / ((Math.hypot(look.x, look.z) || 1) * hd);
      const tilt = clamp((Math.atan2(to.y, hd) - Math.asin(clamp(look.y, -1, 1))) * 0.5, 0, BOSS_CAM.lean) * smooth(0.3, 0.8, ahead) * bk; if (tilt > 1e-4) camera.rotateX(tilt); }
  }
  // How far the camera may go from a towards b before it meets something solid (occlusion.js castCamera, installed as
  // camCast; o its options), or null with no world to cast against (the creator, a test that turns it off)
  cast(a, b, o) { const f = this.camCast?.(a, b, o); return f === undefined || f === null ? null : f; }
  // The camera pulled right in to the hero (backed into a corner): his body would fill the view from inside, so it is
  // drawn only into the sun's shadows meanwhile (the trees' shadow layer, vegetation.js SHADE_LAYER: the shadow cameras
  // see it, the view doesn't), and back once the camera is clear of him (CAM.hide: in and out, metres from his middle)
  hideNear() {
    const c = camera.position, p = this.pos, h = Math.hypot(c.x - p.x, c.z - p.z), up = c.y - p.y, inside = up > -0.2 && up < this.tall + 0.1 && h < (this.heroHidden ? CAM.hide[1] : CAM.hide[0]);
    if (inside) { const set = (this.hidMeshes ||= new Set()); this.root.traverse((m) => { if ((m.isMesh || m.isSkinnedMesh) && !set.has(m)) { set.add(m); m.userData.camMask = m.layers.mask; m.layers.set(HIDE_LAYER); } }); }
    else if (this.heroHidden) { for (const m of this.hidMeshes) m.layers.mask = m.userData.camMask ?? 1; this.hidMeshes.clear(); }
    this.heroHidden = inside;
  }
}
