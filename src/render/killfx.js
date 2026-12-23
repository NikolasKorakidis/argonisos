// What flies out of a creature as it ends, once, with the cloud it goes in (the user, 21 Dec: "keep this, but also… blood if
// it's an animal… whimsical blue or green if it's a magic creature… for the skeletons something dark, and bones"; and then
// "a little bit more impressive… blow a little bit further. It depends on the animal size… some sort of smoke as well, blood
// smoke… a blood stain also, pixelated"), Valheim's way. All of it in texels, and all but the stain gone in a few seconds:
//   size    how big an ending it is, 1 a hog's: how far it is thrown (about 4 m × size) and how much of everything
//   drops   its blood or sap: jets and a crown of small squares (the GPU's), and cubes that bounce ([colours], how many)
//   gobs    great drops that drip as they fly (how many)
//   bits    pieces of it, shards ([colours], how many, how big), of flesh, bark, leaf or hide
//   tufts   hair or leaves, light, coming down slowly ([colours], how many)
//   bones   how many, and how long (m)
//   mist    the smoke of it: a cloud of its blood hanging in the air and a ring of it low along the ground (colour, how many)
//   motes   lights that float up out of it, glowing ([colours], how many): a magic creature's
//   stain   what it leaves on the ground, its kind and its pool's radius (m): stain.js
import * as THREE from 'three';
import { fling } from './fx.js';
import { spawn } from './emit.js';
import { stain } from './stain.js';
import { LIGHT } from '../world/sky.js';

// (colours darker than they should look: the game's light makes a plain colour much brighter)
const FLESH = [0x6a1c18, 0x7e302a, 0x4e1210], BLOOD = [0x6a0a08, 0x4e0606, 0x821410], BONE = [0x9c917a, 0x8c8068, 0x7a6e58];
const beast = (size, bit, hair, bones, pool) => ({ size, drops: [BLOOD, 34], gobs: 7, bits: [FLESH, 12, bit], tufts: [hair, 9], bones: [bones, bit * 2.2], mist: [0x6e0402, 22], stain: ['blood', pool] });
const dryad = (size, pool) => ({ size, drops: [[0x6ed23a, 0x9af060, 0x3fa83a], 40], gobs: 6, bits: [[0x5e4028, 0x7a5636], 14, 0.12], tufts: [[0x4a7a2c, 0x6aa03a, 0x8ac04a], 18], mist: [0x2c5a1c, 13], motes: [[0x4aff3a, 0x2affb0, 0x3ac8ff], 34], stain: ['sap', pool] });
const dead = { size: 1, drops: [[0x2a2230, 0x3a2c44, 0x18141e], 26], bones: [16, 0.3], skull: 0.2, motes: [[0x6a4ad0, 0x3a7ad8], 9], mist: [0x1a1522, 18], stain: ['dust', 0.75] };
export const REMAINS = {
  rabbit: beast(0.5, 0.06, [0x6a5a48, 0x857460], 2, 0.42), fox: beast(0.65, 0.08, [0x8a4218, 0xa85a26], 3, 0.55), hog: beast(1, 0.12, [0x3a2c22, 0x4e3c2e], 6, 0.95), deer: beast(1.35, 0.13, [0x7a5636, 0x94703f], 7, 1.15),
  dryadling: dryad(0.75, 0.6), dryad: dryad(1.15, 0.95), skeleton: dead, skeletonArcher: dead,
  giant: { size: 2.8, drops: [[0x4a080e, 0x640f12, 0x34050a], 60], gobs: 16, bits: [[0x7a6a58, 0x5e5044, 0x8f2a24, 0x6e1a18], 30, 0.3], bones: [11, 0.75], mist: [0x5a0204, 36], stain: ['giant', 2.7] },
};
export const goreOf = (type) => REMAINS[type]?.gobs ? REMAINS[type].drops[0] : null;   // (what of it sticks to whoever stands near: its blood or sap, player/hero-look.js splatter)
export const KILLS = { n: 0, last: null };   // (for the tests: how many endings so far, and the last one's)
const _p = new THREE.Vector3(), _v = new THREE.Vector3(), _c = new THREE.Color(), rr = (a, b) => a + Math.random() * (b - a), any = (l) => l[Math.floor(Math.random() * l.length)];
const G = 15;
// at the middle of the body, floor the ground under it, wide and tall how much room it takes; young: less of it all; ground(x,
// z): the ground there, for the stain; wet: it ends in water, which keeps no stain. Returns how many pieces it threw, or 0 for
// a kind with none (a boss has an end of its own)
export function killFx(type, at, floor, { wide = 0.5, tall = 1, young = false, ground = () => floor, wet = false } = {}) {
  const R = REMAINS[type]; if (!R) return 0; let n = 0; const S = R.size * (young ? 0.6 : 1), far = Math.sqrt(S), few = (m) => Math.max(1, Math.round(m * (young ? 0.6 : 1))), day = 0.35 + 0.65 * LIGHT.day, col = (c, k = 1) => _c.set(c).multiplyScalar(day * k);
  const from = (k = 1) => { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * wide * k; return _p.set(at.x + Math.cos(a) * r, Math.max(floor + 0.1, at.y + rr(-0.3, 0.3) * tall), at.z + Math.sin(a) * r); };
  // (out at up to s m/s for a hog, further for a bigger beast: a throw's reach goes by its speed squared)
  const out = (s, up) => { const a = Math.random() * 6.283, q = s * rr(0.3, 1) * far; return _v.set(Math.cos(a) * q, up * rr(0.55, 1) * far, Math.sin(a) * q); };
  const falls = (p, v) => (v.y + Math.sqrt(v.y * v.y + 2 * G * Math.max(0.05, p.y - floor))) / G;   // (seconds till it comes down)
  if (R.drops) {
    for (let i = few(R.drops[1]); i--; n++) fling(from(), out(6.5, 6), { size: rr(0.035, 0.085) * far, life: rr(0.9, 1.6), color: any(R.drops[0]), floor, shape: 'cube' });
    // (the jets: a string of drops thrown the one way at every speed, so each hangs in the air as an arc; and a crown between them)
    const jets = Math.round(5 + 3 * far), a0 = Math.random() * 6.283;
    for (let j = 0; j < jets; j++) { const a = a0 + (j + rr(-0.3, 0.3)) / jets * 6.283, s = rr(5, 8.5) * far, u = rr(4.5, 7.5) * far, c = any(R.drops[0]);
      for (let i = 0; i < 16; i++) { const k = 0.35 + 0.65 * i / 15, p = from(0.3), v = _v.set(Math.cos(a) * s * k + rr(-0.25, 0.25), u * (0.75 + 0.25 * k), Math.sin(a) * s * k + rr(-0.25, 0.25)); spawn(p, v, { life: falls(p, v) * 1.15, size: rr(0.04, 0.1) * far, grav: G, col: col(c, rr(0.8, 1.3)), near: true, fade: 0.01 }); } }
    for (let i = Math.round(70 * S); i--;) { const p = from(), v = out(7, 7); spawn(p, v, { life: falls(p, v) * 1.15, size: rr(0.03, 0.075) * far, grav: G, col: col(any(R.drops[0])), near: true, fade: 0.01 }); }
  }
  if (R.gobs) for (let i = few(R.gobs); i--; n++) fling(from(0.5), out(7.5, 8), { size: rr(0.09, 0.15) * far, life: rr(1.2, 1.8), color: any(R.drops[0]), floor, shape: 'cube', trail: any(R.drops[0]) });
  if (R.bits) for (let i = few(R.bits[1]); i--; n++) fling(from(), out(5.5, 6.5), { size: R.bits[2] * rr(0.7, 1.4), life: rr(1.3, 2.1), color: any(R.bits[0]), floor, trail: i % 3 || !R.gobs ? 0 : any(R.drops[0]) });
  if (R.tufts) for (let i = few(R.tufts[1]); i--; n++) fling(from(), out(3.2, 4.5), { size: rr(0.04, 0.08) * far, life: rr(1.6, 2.6), color: any(R.tufts[0]), floor, shape: 'cube', grav: 4.5 });
  if (R.bones) for (let i = few(R.bones[0]); i--; n++) fling(from(), out(5.5, 6.5), { size: R.bones[1] * rr(0.7, 1.2), life: rr(1.5, 2.4), color: any(BONE), floor, shape: 'bone' });
  if (R.skull) { fling(_p.copy(at).setY(at.y + tall * 0.4), out(2.4, 6), { size: R.skull, life: 2.4, color: 0x9c917a, floor, shape: 'cube' }); n++; }
  if (R.motes) for (let i = few(R.motes[1]); i--; n++) spawn(from(), out(2.4, 2), { life: rr(1.1, 2.4), size: rr(0.05, 0.1), grav: -0.9, col: any(R.motes[0]), k: 1.3, cover: 0.5, drag: 1.5, turb: 0.9, flick: 0.4, near: true });
  if (R.mist) {   // (the cloud of it, thrown out and stopped by the air, then hanging and thinning; and the ring of it, low along the ground)
    for (let i = few(R.mist[1]); i--; n++) spawn(from(), out(3.4, 2.6), { life: rr(1.1, 2.3), size: rr(0.5, 1) * far, grav: -0.18, col: col(R.mist[0], rr(0.75, 1.35)), cover: 0.72, soft: 1, drag: 2.8, grow: 1.5, turb: 0.35, wind: 0.12, near: true, fade: 0.03 });
    const m = few(R.mist[1]); for (let i = 0; i < m; i++) { const a = (i + Math.random()) / m * 6.283, s = rr(4.5, 7) * far; _p.set(at.x + Math.cos(a) * wide * 0.5, floor + 0.12 * far, at.z + Math.sin(a) * wide * 0.5); spawn(_p, _v.set(Math.cos(a) * s, 0.25, Math.sin(a) * s), { life: rr(0.7, 1.3), size: rr(0.35, 0.65) * far, col: col(R.mist[0], rr(0.7, 1.1)), cover: 0.6, soft: 1, drag: 3.6, grow: 1.2, near: true, fade: 0.03 }); n++; }
  }
  if (R.stain && !wet) stain(R.stain[0], at.x, at.z, R.stain[1] * (young ? 0.65 : 1), ground);
  KILLS.n++; KILLS.last = { type, size: S, pieces: n }; return n;
}

// the pale cloud a body goes in, in squares as the rest is, k its size (creatures.js vanish)
export function killCloud(at, k) {
  const day = 0.3 + 0.7 * LIGHT.day; for (let i = Math.round(9 + 5 * k); i--;) { const a = Math.random() * 6.283, s = rr(0.6, 2.8) * k, g = rr(0.42, 0.72) * day; _p.set(at.x + Math.cos(a) * 0.25 * k, at.y + rr(-0.2, 0.4) * k, at.z + Math.sin(a) * 0.25 * k);
    spawn(_p, _v.set(Math.cos(a) * s, rr(0.3, 1.9) * k, Math.sin(a) * s), { life: rr(0.8, 1.7), size: rr(0.35, 0.7) * k, col: _c.setRGB(g, g, g * 1.05), cover: 0.8, soft: 1, drag: 2.4, grow: 1.1, grav: -0.25, turb: 0.3, near: true, fade: 0.02 }); }
}
