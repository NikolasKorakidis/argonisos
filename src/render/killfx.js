// What flies out of a creature as it ends, with the cloud it goes in (the user, 21 Dec: "keep this, but also… blood if it's
// an animal… whimsical blue or green if it's a magic creature… for the skeletons something dark, and bones flying away and
// then just disappear"), Valheim's way: a splash of drops, pieces of what it was made of, and what is left of its magic.
// All of it squares and chips that bounce once or twice on the ground and shrink away in a second or two; nothing stays.
//   drops   its blood or sap: small cubes thrown up and out ([colours], how many)
//   bits    pieces of it, shards ([colours], how many, how big), of flesh, bark, leaf or hide
//   bones   how many, and how long (m)
//   motes   lights that float up out of it, glowing ([colours], how many): a magic creature's
//   smoke   a dark breath out of it (colour, how many)
import * as THREE from 'three';
import { fling } from './fx.js';
import { spawn } from './emit.js';
import { LIGHT } from '../world/sky.js';

// (colours darker than they should look: the game's light makes a plain colour much brighter)
const FLESH = [0x6a1c18, 0x7e302a, 0x4e1210], BLOOD = [0x6a0a08, 0x4e0606, 0x821410];
const beast = (n, size) => ({ drops: [BLOOD, 24 + n * 9], bits: [FLESH, 2 + n * 2, size], bones: [Math.round(n * 1.2), size * 2.2] });
const dryad = (k) => ({ drops: [[0x6ed23a, 0x9af060, 0x3fa83a], 40 * k], bits: [[0x5e4028, 0x7a5636, 0x4a7a2c, 0x6aa03a], 14 * k, 0.12], motes: [[0x4aff3a, 0x2affb0, 0x3ac8ff], 26 * k] });
const dead = { drops: [[0x2a2230, 0x3a2c44, 0x18141e], 26], bones: [16, 0.3], skull: 0.2, motes: [[0x6a4ad0, 0x3a7ad8], 7], smoke: [0x1a1522, 12] };
export const REMAINS = {
  rabbit: beast(1, 0.06), fox: beast(2, 0.08), hog: beast(4, 0.12), deer: beast(4, 0.13), dryadling: dryad(0.7), dryad: dryad(1.2), skeleton: dead, skeletonArcher: dead,
  giant: { drops: [[0x4a080e, 0x640f12, 0x34050a], 90], bits: [[0x7a6a58, 0x5e5044, 0x8f2a24, 0x6e1a18], 26, 0.3], bones: [9, 0.75] },
};
const rr = (a, b) => a + Math.random() * (b - a), any = (l) => l[Math.floor(Math.random() * l.length)], _p = new THREE.Vector3(), _v = new THREE.Vector3(), _c = new THREE.Color();
// at the middle of the body, floor the ground under it, wide and tall how much room it takes; k less of it all (a last blow's
// first spray, before the body goes). Returns how many pieces it threw, or 0 for a kind with none (a boss has an end of its own)
export function killFx(type, at, floor, { wide = 0.5, tall = 1, k = 1 } = {}) {
  const R = REMAINS[type]; if (!R) return 0; let n = 0; const big = Math.sqrt(Math.max(1, tall / 1.6)), few = (m) => Math.max(1, Math.round(m * k));
  const from = () => { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * wide; return _p.set(at.x + Math.cos(a) * r, Math.max(floor + 0.1, at.y + rr(-0.3, 0.3) * tall), at.z + Math.sin(a) * r); };
  const out = (s, up) => { const a = Math.random() * 6.283, q = s * rr(0.35, 1) * big; return _v.set(Math.cos(a) * q, up * rr(0.5, 1) * big, Math.sin(a) * q); };
  if (R.drops) for (let i = few(R.drops[1]); i--; n++) fling(from(), out(3.6, 5), { size: rr(0.035, 0.08) * big, life: rr(0.7, 1.3), color: any(R.drops[0]), floor, shape: 'cube' });
  if (R.bits) for (let i = few(R.bits[1]); i--; n++) fling(from(), out(3, 5), { size: R.bits[2] * rr(0.7, 1.4), life: rr(1.1, 1.7), color: any(R.bits[0]), floor });
  if (R.bones && k >= 1) for (let i = R.bones[0]; i--; n++) fling(from(), out(3.4, 5.5), { size: R.bones[1] * rr(0.7, 1.2), life: rr(1.3, 2), color: any([0x9c917a, 0x8c8068, 0x7a6e58]), floor, shape: 'bone' });
  if (R.skull && k >= 1) { fling(_p.copy(at).setY(at.y + tall * 0.4), out(1.6, 5), { size: R.skull, life: 2, color: 0x9c917a, floor, shape: 'cube' }); n++; }
  if (R.motes) for (let i = few(R.motes[1]); i--; n++) spawn(from(), out(1.4, 1.6), { life: rr(0.9, 1.8), size: rr(0.05, 0.1), grav: -0.9, col: any(R.motes[0]), k: 1.3, cover: 0.5, drag: 1.6, turb: 0.9, flick: 0.4, near: true });
  if (R.smoke && k >= 1) for (let i = R.smoke[1]; i--; n++) spawn(from(), out(1.2, 1.1), { life: rr(0.9, 1.5), size: rr(0.4, 0.75), grav: -0.5, col: _c.set(R.smoke[0]).multiplyScalar(0.35 + 0.65 * LIGHT.day), cover: 0.7, soft: 1, drag: 2, grow: 1.7, turb: 0.4, near: true });
  return n;
}
