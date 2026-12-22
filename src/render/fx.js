// Small effects: bursts of chips, splinters and dust, and the camera's shake. Instanced meshes do what is solid: chips that
// fall (rock shards from the team's particle pack, tools/assets) and sparks, unlit and bright enough for the bloom to catch;
// little cubes until the pack's shape loads. What floats is in the GPU pool (emit.js): dust in soft clouds, gold as light.
// (Dust was a mesh too, a low lump of the pack's: a boss's looked like a field of pale boulders.)
import * as THREE from 'three';
import { scene } from './core.js';
import { loadPack, bake } from '../assets.js';
import { mergeGeometries } from '../../vendor/three/jsm/utils/BufferGeometryUtils.js';
import { pixelate } from './pixel.js';
import { rr, spawn } from './emit.js';
import { facing, shaft } from './shaft.js';
import { groundLight, updateGroundLights } from './groundlight.js';
import { nova } from './nova.js';
import { pixFlat } from './pixfx.js';
import { askLight } from './lights.js';
import { lerp } from '../util/math.js';
import { LIGHT } from '../world/sky.js';

const N = 600, mat = pixelate(new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), 'grain');   // (the chips in texels, render/pixel.js)
const make = (mt = mat) => { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mt, N); m.count = 0; m.frustumCulled = false; m.castShadow = false; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); scene.add(m); return m; };
const chips = make(), glints = make(new THREE.MeshBasicMaterial({ toneMapped: false })), bones = make(), cubes = make(), MESHES = [chips, glints, bones, cubes], SHAPE = { bone: 2, cube: 3 };
// (a bone a unit long, a shaft with a pair of knobs at each end; the drops of blood and sap plain cubes: killfx.js)
bones.geometry.dispose(); bones.geometry = mergeGeometries([[0.18, 0.72, 0.18, 0, 0], ...[-1, 1].flatMap((e) => [[0.2, 0.2, 0.22, -0.11, e * 0.4], [0.2, 0.2, 0.22, 0.11, e * 0.4]])].map(([w, h, d, x, y]) => new THREE.BoxGeometry(w, h, d).translate(x, y, 0)));
// (a model's shape, a unit across, in place of the cube)
loadPack('fxShard').then((gl) => { const g = bake(gl.scene); g.computeBoundingBox(); const b = g.boundingBox, s = 1 / Math.max(...b.getSize(new THREE.Vector3()).toArray()), c = b.getCenter(new THREE.Vector3()); g.translate(-c.x, -c.y, -c.z).scale(s, s, s); chips.geometry.dispose(); chips.geometry = g; }).catch(() => {});
const P = [], SPARE = [];   // { p, v, s, life, t, c, rot, grav, glow }: the bits flying, and those spent, kept to be used again (nothing made per bit)
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _c = new THREE.Color();
// A burst of n bits at pos: colour, speed, size, how long they last, gravity (dust floats, chips fall)
// (glow: a spark, drawn unlit at several times its colour)
export function burst(pos, { color = 0x8a6a48, n = 10, speed = 3, size = 0.07, life = 0.9, grav = 14, up = 2.5, spread = 1, glow = false } = {}) {
  if (grav < 0 && !glow) { drift(pos, color, n, speed, size, life, grav, up, spread); return; }
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, sp = speed * (0.4 + Math.random() * 0.8);
    bit(pos.x + (Math.random() - 0.5) * 0.3 * spread, pos.y + Math.random() * 0.3, pos.z + (Math.random() - 0.5) * 0.3 * spread, Math.cos(a) * sp * spread, up * (0.5 + Math.random()), Math.sin(a) * sp * spread,
      size * (0.6 + Math.random() * 0.8), life * (0.7 + Math.random() * 0.6), _c.set(color).offsetHSL(0, 0, (Math.random() - 0.5) * 0.12).getHex(), grav, glow);
  }
}
// one bit: where, how fast, how big, how long, its colour (hex), gravity a spark or not
function bit(x, y, z, vx, vy, vz, s, life, c, grav, glow = false) {
  if (P.length >= N) SPARE.push(P.shift());
  const b = SPARE.pop() || { p: new THREE.Vector3(), v: new THREE.Vector3() }; b.p.set(x, y, z); b.v.set(vx, vy, vz);
  b.s = s; b.life = life; b.t = 0; b.c = c; b.rot = Math.random() * 6; b.spin = 6; b.grav = grav; b.glow = glow; b.shape = 0; b.floor = -1e9; b.trail = 0; b.drip = 0; P.push(b); return b;
}
// a piece thrown from p at v, that bounces on the ground (floor) and lies there till it has shrunk away (killfx.js). grav:
// less for what is light (a tuft of hair); trail: a colour it drips as it flies, in the GPU pool (0 none)
export function fling(p, v, { size = 0.1, life = 1.2, color = 0xffffff, floor = -1e9, shape, grav = 15, trail = 0 } = {}) { const b = bit(p.x, p.y, p.z, v.x, v.y, v.z, size, life, color, grav); b.floor = floor + size * 0.3; b.shape = SHAPE[shape] || 0; b.spin = 5 + Math.random() * 9; b.trail = trail; }
// ---- The dust the feet kick up (game.js, from the footfalls and landings, Valheim's way: by what's underfoot, its colour
// col), soft puffs in the GPU pool (emit.js: drawn and compiled with the rest, nothing made per puff), a little lighter
// than the ground and dimmed with the daylight (they are unlit). step: a running stride's puff, a couple of soft bits low
// over the heel drifting back the way the foot pushed (dx, dz: the way the hero runs), swelling and gone in well under a
// second; k 1 a run, more a sprint. land: a ring of them thrown out along the ground round the feet, more, bigger and
// further the harder the landing (k 0 a jump's, 1 a long drop's). FX.dust counts them (for the tests)
export const FX = { dust: 0 };
const DUST = { step: { n: 2, size: 0.26, life: 0.7, out: 0.6, up: 0.35, a: 0.55 }, land: { n: [8, 18], size: [0.3, 0.5], life: 1.0, out: [1.6, 3.6], up: 0.45, a: 0.6 } };
const _dv = new THREE.Vector3(), _dp = new THREE.Vector3(), _dc = new THREE.Color();
function puff(x, y, z, vx, vy, vz, size, life, col, a, drag) {
  _dc.set(col).offsetHSL(0, -0.05, 0.06 + (Math.random() - 0.5) * 0.06).multiplyScalar((0.3 + 0.7 * LIGHT.day) * a); FX.dust++;
  spawn(_dp.set(x, y, z), _dv.set(vx, vy, vz), { life, size, col: _dc, cover: a, soft: 1, near: true, drag, grow: 1.6, grav: -0.25, turb: 0.15, wind: 0.2, fade: 0.12 });
}
export function stepDust(at, col, dx, dz, k = 1) {
  const D = DUST.step, n = D.n + (k > 1.1 ? 1 : 0);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, o = D.out * (0.4 + Math.random() * 0.6) * k;
    puff(at.x + (Math.random() - 0.5) * 0.12, at.y + 0.06, at.z + (Math.random() - 0.5) * 0.12, -dx * o + Math.cos(a) * 0.3, D.up * (0.5 + Math.random()), -dz * o + Math.sin(a) * 0.3,
      D.size * (0.7 + Math.random() * 0.6) * Math.sqrt(k), D.life * (0.8 + Math.random() * 0.4), col, D.a, 3);
  }
}
export function landDust(at, col, k = 0.5) {
  const D = DUST.land, n = Math.round(lerp(D.n[0], D.n[1], k)), a0 = Math.random() * 6.283;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * 6.283 + (Math.random() - 0.5) * 0.4, sp = lerp(D.out[0], D.out[1], k) * (0.75 + Math.random() * 0.5), r = 0.15 + Math.random() * 0.1;
    puff(at.x + Math.cos(a) * r, at.y + 0.08, at.z + Math.sin(a) * r, Math.cos(a) * sp, D.up * (0.4 + Math.random()), Math.sin(a) * sp,
      lerp(D.size[0], D.size[1], k) * (0.7 + Math.random() * 0.6), D.life * (0.8 + Math.random() * 0.5), col, D.a, 2.5);
  }
}

// Dust thrown up by whatever comes down or is struck: a low bank of it rolling out along the ground and hanging, each soft
// cloud thin, so you see through it to what raised it; its size (metres) that of the lumps it is raised from
export function dust(pos, n = 14, color = 0xb8a684, size = 0.35) {
  const m = Math.min(40, Math.ceil(n * 1.2)), big = Math.sqrt(Math.min(3, size / 0.35));
  for (let i = 0; i < m; i++) { const a = Math.random() * 6.283, sp = 2.6 * big * (0.3 + Math.random()), r = Math.random() * 0.5 * big;
    puff(pos.x + Math.cos(a) * r, pos.y + Math.random() * 0.3 * big, pos.z + Math.sin(a) * r, Math.cos(a) * sp, 0.9 * big * (0.3 + Math.random()), Math.sin(a) * sp, size * (1.1 + Math.random() * 1.1), (1.1 + Math.random() * 0.9) * big, color, size > 0.2 ? 0.34 : 0.5, 2.4); }
}
// what floats up out of a burst: gold and anything as bright is light, in soft motes; the rest (a leaf, ash) small bits on the air
const _dl = new THREE.Color();
function drift(pos, color, n, speed, size, life, grav, up, spread) {
  const { r, g, b } = _dl.set(color), light = r * 0.3 + g * 0.6 + b * 0.1 > 0.55;
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, sp = speed * (0.4 + Math.random() * 0.8) * spread;
    spawn(_dp.set(pos.x + (Math.random() - 0.5) * 0.3 * spread, pos.y + Math.random() * 0.3, pos.z + (Math.random() - 0.5) * 0.3 * spread), _dv.set(Math.cos(a) * sp, up * (0.5 + Math.random()), Math.sin(a) * sp),
      { life: life * (0.7 + Math.random() * 0.6), size: size * (light ? 1.5 : 1) * (0.6 + Math.random() * 0.8), col: _dl, k: light ? 2.6 : 0.3 + 0.7 * LIGHT.day, cover: light ? 0 : 1, grav, drag: 0.8, turb: 0.3, wind: 0.2, flick: light ? 0.3 : 0, near: true }); }
}
// ---- The camera's shake (tester, 14 Nov: "like Valheim"; the player, 29 Nov: "a lot more shaking", Patch 29). Two kinds,
// both moving the camera a little after it has been placed (player.js), so nothing carries over into the next frame's
// follow and the view never drifts or wobbles:
// - punch(k, dir): an impact, a blow landing or taken. A quick kick that peaks within PUNCH_T0 and is gone by about a
//   quarter of a second, nodding the view along the blow (dir, across the ground) and jolting the camera that way, with a
//   short rattle over it. k from 0 to 1 for the everyday ones, more for a giant's (to 1.5). The ladder (combat.js,
//   harvest.js): a twig 0.15; your weapon in a beast 0.3 to 0.6 by its heft and the damage; an axe in a trunk 0.35 to
//   0.55; a beast's blow taken 0.45 to 0.9 by how much it hurt (a guard that held it 0.3 to 0.45, a parry 0.65); a pickaxe
//   on rock 0.75 to 0.85, the hardest of them (Valheim's pick on stone); a tree crashing down beside you 0.6, a boss's
//   blow 1 and over.
// - addShake(k): a rumble that dies away over a second or so (a boss's slam, thunder, the storm wall's buffeting).
// SHAKE.k is the setting (On 1, Reduced 0.35, Off 0: settings.js); every shake goes through it. CAP is the most the view
// may turn on any axis however many come at once (radians: 11°), CAP_P the furthest the camera may be jolted (m), so a
// slam, a roar and a blow landing together never throw the view about. The shake runs on real time (timeK's raw), so it
// plays out whole through a hit-stop or a boss's slow motion.
export const SHAKE = { k: 1 };
export const shake = { k: 0, kicks: [], n: 0, last: 0, log: [], turn: 0, peak: 0, jolt: 0 };   // (n, last, log: how many punches so far, the last one's strength and the last few's; turn, jolt: this frame's; peak: the largest turn since the tests last set it to 0)
const PUNCH_T0 = 0.03, PUNCH_END = 0.3, PUNCH_A = 0.1, PUNCH_P = 0.09, RUMBLE_A = 0.03, RUMBLE_P = 0.04, CAP = 0.19, CAP_P = 0.2;   // (seconds; radians at full strength: 5.7° and 1.7°; metres)
export function addShake(k) { shake.k = Math.min(1, shake.k + k); }
// a rumble held at k for as long as it's asked for each frame (the ground shaking as a boss comes)
export function rumble(k) { shake.k = Math.max(shake.k, Math.min(1, k)); }
export function punch(k, dir) {
  k = Math.min(1.5, k); if (!(k > 0)) return; shake.n++; shake.last = k; shake.log.push(k); if (shake.log.length > 8) shake.log.shift();
  if (shake.kicks.length > 6) shake.kicks.shift();
  const l = dir ? Math.hypot(dir.x, dir.z) : 0;
  shake.kicks.push({ k, t: 0, dx: l ? dir.x / l : 0, dz: l ? dir.z / l : 0, side: Math.random() < 0.5 ? -1 : 1, ph: Math.random() * 6.283 });
}
const _f = new THREE.Vector3(), _j = new THREE.Vector3();
function applyShake(dt, camera) {
  let pitch = 0, yaw = 0, roll = 0; _j.set(0, 0, 0);
  if (shake.kicks.length) camera.getWorldDirection(_f);
  const fx = _f.x, fz = _f.z, fl = Math.hypot(fx, fz) || 1;
  for (let i = shake.kicks.length - 1; i >= 0; i--) {
    const q = shake.kicks[i]; q.t += dt; if (q.t > PUNCH_END) { shake.kicks.splice(i, 1); continue; }
    const u = q.t / PUNCH_T0, env = u * Math.exp(1 - u), rattle = Math.sin(q.t * 65 + q.ph) * Math.exp(-q.t * 18), A = q.k * PUNCH_A, J = q.k * PUNCH_P;
    // (a blow going away from the camera nods the view down, one coming at it throws it up, one across it turns it; always
    // a little roll; and the camera itself jolted the way the blow goes, bouncing on the rattle)
    const aim = q.dx || q.dz, along = aim ? (q.dx * fx + q.dz * fz) / fl : 1, across = aim ? (q.dx * -fz + q.dz * fx) / fl : 0;
    pitch -= A * (0.6 * along * env + 0.35 * rattle); yaw -= A * (0.5 * across * env + 0.2 * q.side * rattle); roll += A * q.side * (0.3 * env + 0.25 * rattle);
    _j.x += J * (aim ? q.dx : fx / fl) * env * 0.7; _j.z += J * (aim ? q.dz : fz / fl) * env * 0.7; _j.y -= J * (0.3 * env + 0.4 * rattle);
  }
  if (shake.k > 0.001) {
    const t = performance.now() / 1000, k2 = shake.k * shake.k, a = k2 * RUMBLE_A, p = k2 * RUMBLE_P;
    pitch += a * (Math.sin(t * 37) * 0.6 + Math.sin(t * 61 + 1.3) * 0.4); yaw += a * (Math.sin(t * 43 + 2.1) * 0.6 + Math.sin(t * 71 + 0.4) * 0.4); roll += a * 0.5 * Math.sin(t * 29 + 4);
    _j.x += p * Math.sin(t * 53 + 0.7); _j.y += p * Math.sin(t * 47 + 2.6); _j.z += p * Math.sin(t * 59 + 5.1);
    shake.k = Math.max(0, shake.k - dt * 2.5);
  }
  const k = SHAKE.k, cap = (a) => Math.max(-CAP, Math.min(CAP, a * k)); shake.turn = shake.jolt = 0; if (!k || !(pitch || yaw || roll)) return;
  shake.turn = Math.max(Math.abs(cap(yaw)), Math.abs(cap(pitch)), Math.abs(cap(roll))); shake.peak = Math.max(shake.peak, shake.turn);   // (the largest turn this frame, for the tests)
  const jl = _j.length() * k; if (jl > 1e-5) { camera.position.addScaledVector(_j, Math.min(k, CAP_P / (jl / k))); shake.jolt = Math.min(jl, CAP_P); }
  camera.rotateY(cap(yaw)); camera.rotateX(cap(pitch)); camera.rotateZ(cap(roll));
}
export const shakeStep = applyShake;   // (for the tests: a shake stepped by hand, on a camera of their own)
// What a blow throws up, by what it struck: wood chips and pale splinters off a trunk or log, stone chips, dust and a
// spark off rock, leaves and twigs off a bush, a puff and a few sparks off a creature's hide. k: how hard (0 to 1)
export function impact(at, kind, k = 0.5) {
  const n = (a) => Math.max(1, Math.round(a * (0.6 + k)));
  if (kind === 'wood') { burst(at, { color: 0x9a7650, n: n(10), speed: 3.2, size: 0.09 }); burst(at, { color: 0xd8c09a, n: n(6), speed: 2.6, size: 0.06 }); burst(at, { color: 0x4e3a28, n: n(4), speed: 2, size: 0.11, life: 1.2 }); dust(at, n(2), 0x6e5e46, 0.14); }   // (chips, splinters, bark, a puff of sawdust: dust shows far paler in the sun than its colour)
  else if (kind === 'stone') { burst(at, { color: 0x8f897f, n: n(9), speed: 3.6, size: 0.08 }); dust(at, n(3), 0x645f57, 0.18); spark(at, n(4)); }
  else if (kind === 'leaves') { burst(at, { color: 0x4f6e2c, n: n(12), speed: 2, size: 0.1, grav: 3.5, life: 1.6, up: 2, spread: 1.4 }); burst(at, { color: 0x7a9a44, n: n(5), speed: 1.5, size: 0.07, grav: 3, life: 1.7, spread: 1.4 }); burst(at, { color: 0x6a4a30, n: n(4), speed: 2.4, size: 0.07 }); }   // (leaves drift down, twigs drop)
  else if (kind === 'hide') { dust(at, n(3), 0xc8b8a0, 0.2); spark(at, n(2)); }
  else if (kind === 'dull') { burst(at, { color: 0x9b958c, n: 3, speed: 1.6, size: 0.04 }); spark(at, 1); }
}
// a few hot, quick sparks (they fly fast, fall and burn out within a third of a second)
export function spark(at, n = 3) { burst(at, { color: 0xffc070, n, speed: 4.5, size: 0.045, grav: 9, life: 0.3, up: 2, glow: true }); }
// ---- The guard meeting a blow (combat.js hitPlayer, Patch 29). A parry rings out: a white-hot flash where the blow
// met the guard, a spray of sparks flung back the way it came, a ring of light and the place lit for a moment (the
// fire's light pool, lights.js), all of it in the GPU pool (emit.js) and the glints, so nothing new to compile. A plain
// block is duller: a few dull sparks, splinters or grit, no flash. away: the way the blow is thrown back (from the guard
// towards whoever struck); wood: a wooden guard (a shield, a club) rather than metal. FLASH.soft: the calm-flashes
// setting (settings.js), which takes the flash and the light down to under half.
export const FLASH = { soft: false };
const lit = [];   // { at, t, life, k }: lights asked for each frame while they last
export function parryFx(at, away, { wood = false } = {}) {
  const s = FLASH.soft ? 0.45 : 1, ax = away?.x ?? 0, az = away?.z ?? 0, al = Math.hypot(ax, az) || 1, dx = ax / al, dz = az / al;
  spawn(at, _v0.set(0, 0, 0), { life: 0.14, size: 0.8, col: 0xfff0d0, k: 4 * s, cover: 0, soft: 1, grow: 0.8, fade: 0.01 });   // (the flash: a soft disc of light, swelling and gone)
  spawn(at, _v0.set(0, 0, 0), { life: 0.08, size: 0.3, col: 0xffffff, k: 10 * s, cover: 0, soft: 1, fade: 0.01 });   // (its white-hot heart)
  for (let i = 0; i < 34; i++) {   // (the sparks, sprayed out of the guard back towards the one that struck, falling and burning out)
    const a = (Math.random() - 0.5) * 2.6, sp = 5 + Math.random() * 9, ca = Math.cos(a), sa = Math.sin(a);
    spawn(at, _v0.set((dx * ca - dz * sa) * sp, (Math.random() * 1.4 - 0.2) * sp * 0.6, (dz * ca + dx * sa) * sp), { life: 0.25 + Math.random() * 0.4, size: 0.05 + Math.random() * 0.05, col: wood ? 0xffc070 : 0xffe0a0, k: 6, cover: 0, grav: 14, drag: 1.6, heat: 0.7 });
  }
  for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283; spawn(at, _v0.set(dz * Math.cos(a) * 7, Math.sin(a) * 7, -dx * Math.cos(a) * 7), { life: 0.12, size: 0.12, col: 0xfff4dc, k: 6 * s, cover: 0, drag: 6, fade: 0.01 }); }   // (a ring of light bursting out round it, square to the blow)
  spark(at, 10); if (wood) burst(at, { color: 0xc8a070, n: 6, speed: 3, size: 0.05 });
  lit.push({ at: at.clone(), t: 0, life: 0.18, k: 26 * s });
}
export function blockFx(at, away, { wood = false } = {}) {
  burst(at, wood ? { color: 0x9a7a52, n: 8, speed: 2.4, size: 0.06 } : { color: 0x8c8478, n: 6, speed: 2.2, size: 0.045 }); dust(at, 3, wood ? 0x8a7458 : 0x8c867c, 0.16); spark(at, wood ? 1 : 3);
  void away;
}
const _v0 = new THREE.Vector3();
function updateLit(dt) { for (let i = lit.length - 1; i >= 0; i--) { const L = lit[i]; L.t += dt; if (L.t >= L.life) { lit.splice(i, 1); continue; } askLight(L.at, L.k * (1 - L.t / L.life) ** 2, 10, 0xffe8c0, 1.6, false); } }
// ---- A boss's arrival (trial.js): a pillar of light rising where it will come down, then the blast as it lands, a white
// flash and a shockwave racing out along the ground, the dust it raises following it out. One of each, made at load and kept
// in the scene unseen (so their shaders are compiled with the rest: main.js warmUp), moved and faded here.
const pillarM = shaft({ wide: 1, high: 80, soft: 0.5, col: [1, 0.7, 0.32], hot: [1, 0.96, 0.86] });
const waveL = groundLight('wave', 0xffb050);
const ARRIVE = { pillar: null, blast: null };
// the pillar over at (a Vector3 on the ground): it gathers for rise seconds, then shoots up as high as high, stands, and
// fades as the blast comes (blast() ends it)
export function pillar(at, { rise = 1.2, high = 70, r = 2.4 } = {}) { ARRIVE.pillar = { at: at.clone(), t: 0, rise, high, r }; }
// the blast at at: the flash, the shockwave out to reach metres over a second, its dust ring
export function blast(at, { reach = 38, dust: col = 0x6e6254 } = {}) { nova(at.clone().setY(at.y + 1.5), { r: reach * 0.42, secs: 0.6, sparks: 260, ground: at.y }); waveL.show('wave', at, reach); ARRIVE.blast = { at: at.clone(), t: 0, reach, col, last: 0 }; if (ARRIVE.pillar) ARRIVE.pillar.end = ARRIVE.pillar.t; }
function updateArrival(dt, cam) {
  const A = ARRIVE.pillar;
  if (A) { A.t += dt; const up = Math.min(1, A.t / A.rise), out = A.end !== undefined ? Math.min(1, (A.t - A.end) / 0.35) : 0, h = A.high * (0.08 + 0.92 * up * up);
    pillarM.visible = out < 1; pillarM.position.copy(A.at); facing(pillarM, cam); const w = A.r * (0.25 + 0.75 * up) * (1 + out * 0.8) * 1.2; pillarM.scale.set(w, h / 80, 1); pillarM.U.uT.value += dt * (1 + 2 * up); pillarM.U.uK.value = (0.2 + 0.9 * up) * (1 - out) * (0.92 + 0.08 * Math.sin(A.t * 37));
    if (Math.random() < dt * 30 * (1 - out)) burst(A.at, { color: 0x6e6254, n: 1, speed: 1.2, up: 6 + up * 8, grav: -2, size: 0.5 + 0.5 * up, life: 2, spread: 1.2 });   // (the dust drawn up the column)
    if (out >= 1) { ARRIVE.pillar = null; pillarM.visible = false; } }
  const B = ARRIVE.blast;
  if (B) { B.t += dt; const w = Math.min(1, B.t / 1.25), r = B.reach * (1 - (1 - w) ** 2.2); waveL.set(r, w, 1.5 * (1 - w) ** 1.2);
    // (the wall of dust the wave throws up as it passes, thinning as it goes out)
    if (w < 1) for (let i = 0, n = Math.round(9 * (1 - w)); i < n; i++) { const a = Math.random() * 6.283, x = Math.cos(a), z = Math.sin(a), v = (B.reach * 1.2) * (1 - w) ** 1.2; spawn(_c2.set(B.at.x + x * r, B.at.y + 0.3, B.at.z + z * r), _v0.set(x * v, rr(1.5, 5) * (1 - w * 0.6), z * v), { life: rr(1.4, 2.8), size: rr(1.2, 2.8), col: B.col, cover: 0.6, drag: 1.8, grow: 1.4, turb: 0.4 }); }
    if (w >= 1) { ARRIVE.blast = null; waveL.hide(); } }
}
const _c2 = new THREE.Vector3();
// ---- On the ground, for a boss fight (trial.js): rings racing out from a roar or a slam (ring), and marks lying on the
// ground: a glow where a blow or a bolt is about to fall, the shadow of a thrown rock where it will land (mark), and the
// cracks a slam leaves (cracks). A few of each made at load and kept in the scene unseen, as the arrival's are, each with
// its own copy of one material (one program), reused round and round.
const crackTex = (() => { const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); x.strokeStyle = '#fff'; x.lineCap = 'round';
  const arm = (px, py, a, len, w) => { for (let i = 0; i < 7 && len > 4; i++) { const nx = px + Math.cos(a) * len / 7 * 1.6, ny = py + Math.sin(a) * len / 7 * 1.6; x.lineWidth = w; x.beginPath(); x.moveTo(px, py); x.lineTo(nx, ny); x.stroke(); px = nx; py = ny; a += (Math.random() - 0.5) * 0.7; w *= 0.85; if (Math.random() < 0.25) arm(px, py, a + (Math.random() < 0.5 ? -0.8 : 0.8), len * 0.4, w * 0.7); } };
  for (let i = 0; i < 9; i++) arm(N / 2, N / 2, (i / 9) * Math.PI * 2 + Math.random() * 0.4, N * (0.32 + Math.random() * 0.14), 5); return new THREE.CanvasTexture(c); })();
const flatMat = (o) => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, ...o });
const pool = (n, geo, mat) => Array.from({ length: n }, () => { const m = new THREE.Mesh(geo, pixFlat(mat.clone())); m.visible = false; m.frustumCulled = false; m.renderOrder = 5; scene.add(m); return m; });
const SPOTS = Array.from({ length: 16 }, () => groundLight('wave'));   // (the light each ring and mark is made of: groundlight.js)
const CRACKS = pool(4, new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), flatMat({ alphaMap: crackTex, color: 0x140f0a }));
const live = [];   // { m, t, life, f(m, t): sets it for its age t }
const take = (list) => { const m = list.find((x) => !x.visible) || list.reduce((a, b) => ((a.userData.t0 ?? 0) < (b.userData.t0 ?? 0) ? a : b)); for (let i = live.length - 1; i >= 0; i--) if (live[i].m === m) live.splice(i, 1); m.visible = true; m.userData.t0 = performance.now(); return m; };
const spot = (kind, at, far, color) => { const L = SPOTS.find((x) => !x.on) || SPOTS.reduce((a, b) => (a.t0 < b.t0 ? a : b)); for (let i = live.length - 1; i >= 0; i--) if (live[i].L === L) live.splice(i, 1); L.color.set(color); return L.show(kind, at, far); };
// a wave racing out along the ground from at to reach metres over time seconds, burning out as it goes (k: how bright; color);
// or (grow: false) how far something will reach: light drawn in from there, coming into sight and gone over time
export function ring(at, { reach = 15, time = 0.6, k = 0.9, color = 0xffb458, grow = true } = {}) {
  const L = spot(grow ? 'wave' : 'reach', at, reach, color), secs = grow ? time * 1.25 : time;
  live.push({ L, t: 0, life: secs, f: (_, t) => { const u = Math.min(1, t / secs); L.set(grow ? reach * (1 - (1 - u) ** 2) : reach, u, (grow ? 1.35 : 2) * k * (grow ? (1 - u) ** 1.1 * Math.min(1, t * 20) : Math.sin(Math.PI * u) ** 0.5)); } });
}
// A mark on the ground, r metres across its half, at (its y: the ground there): the earth cracking open with heat (a blow or a
// bolt to come; color) or a shadow (dark: where a rock will land). Returns it: set(k) brings it in and out (0..1, and r grown
// or shrunk with r2), done() lets it go. Left alone it fades out after life seconds.
export function mark(at, { r = 3, color = 0xff8040, shadow = false, life = 6 } = {}) {
  const L = spot(shadow ? 'shade' : 'heat', at, r, color); let R = r;
  const h = { L, m: { position: L.U.uAt.value }, get r() { return R; }, k: 0, t: 0, life, set: (k, r2) => { h.k = k; if (r2) R = r2; }, done: () => { h.life = Math.min(h.life, h.t + 0.25); h.out = true; } };
  live.push({ L, t: 0, life: 99, f: (_, t, e) => { h.t = t; const fade = h.out || t > h.life ? Math.max(0, 1 - (t - h.life + 0.25) / 0.25) : 1; L.set(R, h.k, Math.min(1, h.k * 2.5) * fade); if (fade <= 0) e.life = 0; } });
  return h;
}
// the cracks a great blow leaves in the ground, r metres out, dark, fading over life seconds
export function cracks(at, { r = 6, life = 7 } = {}) {
  const m = take(CRACKS); m.position.copy(at).setY(at.y + 0.1); m.scale.set(r, 1, r); m.rotation.y = Math.random() * 6.283;
  live.push({ m, t: 0, life, f: (m, t) => { m.material.opacity = 0.85 * Math.min(1, t * 12) * Math.min(1, (life - t) / 2); } });
}
function updateMarks(dt) {
  const end = (i) => { const e = live[i]; if (e.L) e.L.hide(); else e.m.visible = false; live.splice(i, 1); };
  for (let i = live.length - 1; i >= 0; i--) { const e = live[i]; e.t += dt; if (e.t >= e.life) { end(i); continue; } e.f(e.m, e.t, e); if (e.life <= 0) end(i); }
}
// ---- slow motion: a moment of it as a boss lands (main.js scales the frame's time by TIME.k, eased back to 1 over real
// time); and the fight arena's slow motion under it all, base (src/dev/arena.js: a quarter, half or full speed)
// The hit-stop (Valheim's freeze frame, Patch 29): a solid blow landing holds the whole world still for a few frames,
// the weapon in the hide and the beast mid-flinch, then lets go at once: hitStop(secs) of real time at STOP_K of its
// pace (a blow 0.05 s, a heavy one or a kill 0.08, a parry 0.14). Unlike slowMo it starts and ends in a frame. The
// sounds, the camera's shake and the mouse go on through it.
const TIME = { k: 1, hold: 0, low: 1, base: 1, stop: 0, raw: 0, log: [] }, STOP_K = 0.04;
export function slowMo(secs, k = 0.3) { TIME.hold = Math.max(TIME.hold, secs); TIME.low = Math.min(TIME.low, k); }
export function hitStop(secs) { TIME.stop = Math.max(TIME.stop, Math.min(0.25, secs)); TIME.stops = (TIME.stops || 0) + 1; TIME.lastStop = secs; TIME.log.push(secs); if (TIME.log.length > 8) TIME.log.shift(); }
export const setTimeBase = (k) => { TIME.base = k; };
export const timeState = () => ({ stop: TIME.stop, stops: TIME.stops || 0, last: TIME.lastStop || 0, log: TIME.log });   // (for the tests: the last few asked for in log)
export function timeK(raw) {
  TIME.raw = raw;
  if (TIME.hold > 0) { TIME.hold -= raw; TIME.k += (TIME.low - TIME.k) * Math.min(1, raw * 14); } else { TIME.low = 1; TIME.k += (1 - TIME.k) * Math.min(1, raw * 5); if (TIME.k > 0.995) TIME.k = 1; }
  if (TIME.stop > 0) { const held = Math.min(raw, TIME.stop); TIME.stop -= raw; return TIME.k * TIME.base * (STOP_K + (1 - STOP_K) * (1 - held / Math.max(raw, 1e-6))); }   // (a stop ending partway through a frame lets the rest of it run)
  return TIME.k * TIME.base;
}
export function updateFx(dt, camera) {
  updateArrival(dt, camera.position); updateMarks(dt); updateGroundLights(dt); updateLit(TIME.raw || dt);
  const n = [0, 0, 0, 0, 0];
  for (let i = P.length - 1; i >= 0; i--) {
    const b = P[i]; b.t += dt; if (b.t >= b.life) { P[i] = P[P.length - 1]; P.pop(); SPARE.push(b); continue; }   // (the last, already moved this frame, in its place)
    b.v.y -= b.grav * dt; b.v.multiplyScalar(1 - dt * (b.grav < 0 ? 2.5 : 0.6)); b.p.addScaledVector(b.v, dt); b.rot += dt * b.spin; if (b.p.y < b.floor) { b.p.y = b.floor; b.v.y = b.v.y < -1.5 ? b.v.y * -0.35 : 0; b.v.x *= 0.55; b.v.z *= 0.55; b.spin *= 0.35; }
    const k = 1 - Math.max(0, (b.t - b.life * 0.6) / (b.life * 0.4));
    if (b.trail && b.p.y > b.floor + 0.02 && (b.drip -= dt) <= 0) { b.drip = 0.022; spawn(b.p, _dv.copy(b.v).multiplyScalar(0.12), { life: 0.35 + Math.random() * 0.3, size: b.s * (0.35 + Math.random() * 0.35), grav: 9, col: _dc.set(b.trail).multiplyScalar(0.35 + 0.65 * LIGHT.day), near: true }); }   // (dripping as it goes)
    _e.set(b.rot, b.rot * 0.7, 0); _q.setFromEuler(_e); _s.setScalar(b.s * k);
    const k2 = b.shape || (b.glow ? 1 : 0), mesh = MESHES[k2]; mesh.setMatrixAt(n[k2], _m.compose(b.p, _q, _s)); _c.set(b.c); if (b.glow) _c.multiplyScalar(4 * k); mesh.setColorAt(n[k2], _c); n[k2]++;
  }
  // (only the bits alive are sent to the card, and nothing when there are none: the buffers hold room for 600 each)
  for (const [k2, mesh] of MESHES.entries()) { mesh.count = n[k2]; mesh.geometry.userData.bits = true; if (!n[k2]) continue; for (const [a, w] of [[mesh.instanceMatrix, 16], [mesh.instanceColor, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, n[k2] * w); a.needsUpdate = true; } }
  applyShake(TIME.raw || dt, camera);
}
