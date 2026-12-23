// How a flame burns (the user, 19 Dec: "I see the fire playing around it, I want the light to play the same vibe… a
// realistic effect in the shadows. Same with my torch"). One burning for a fire's flame and its light alike, so they
// move as one: the flame leaning, its light comes from where it leans, the shadows of whatever stands round it swaying
// the other way; the flame sinking, the light sinks with it and reddens.
//   A real fire flickers on several scales of time at once: a slow breathing over seconds, a sway a couple of times a
// second, a flutter of five or six, a shiver faster still, and now and then a gutter, the flame pinched low for a third of
// a second by a draught or a pocket of damp. Each is a smooth noise of its own speed. Each fire has its own (seed), so no
// two keep time. With Reduce flashing on (FLASH.soft) only the slow breath and a little of the sway are left.
import * as THREE from 'three';
import { FLASH } from './fx.js';

// (the fires' clock: held while the screenshot tests hold the world still, game.js)
export const FIRE_T = { t: 0 };
// (a draught on every fire at once, k how strong, x and z the way it blows: what breathes in the Labyrinth, game/dread.js)
export const DRAUGHT = { k: 0, x: 0, z: 0 };
const h1 = (i, s) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
// (a smooth noise, -1 to 1, of unit wavelength)
const n1 = (t, s) => { const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); return (h1(i, s) * (1 - u) + h1(i + 1, s) * u) * 2 - 1; };
const GUTTER = { every: 3.7, share: 0.4 };   // (a chance of one in each stretch of this many seconds)
const LOW = new THREE.Color(0xff7226), MID = new THREE.Color(0xffa050), HIGH = new THREE.Color(0xffb468);
// The fire of this seed at the fires' clock: { k: how bright (about 1), col: its colour, x, y, z: how far its light has
// moved (in units of the fire's own size, each within about 1), h: how tall it stands (about 1) }, written into out
export function burn(seed, out = {}, wild = 1, t = FIRE_T.t) {
  const calm = FLASH.soft, w = wild * (calm ? 0.4 : 1), a = t + seed * 17.31;
  const breath = n1(a * 0.45, seed), sway = n1(a * 1.9, seed + 3.1), flutter = calm ? 0 : n1(a * 5.6, seed + 7.7), shiver = calm ? 0 : n1(a * 13, seed + 11.3);
  let dip = 0; if (!calm) { const i = Math.floor(a / GUTTER.every), at = h1(i, seed + 5) * 0.7 + 0.1, e = (a / GUTTER.every - i - at) * GUTTER.every; if (h1(i, seed + 9) < GUTTER.share && e > 0 && e < 0.75) dip = (e < 0.12 ? e / 0.12 : 1 - (e - 0.12) / 0.63) * (0.3 + 0.3 * h1(i, seed + 13)); }
  const up = 0.11 * breath + 0.12 * sway + 0.13 * flutter + 0.07 * shiver; out.k = Math.max(0.25, (1 + up * w) * (1 - dip * w)); out.h = Math.max(0.35, (1 + (0.9 * up + 0.08 * flutter) * w) * (1 - dip * w * 0.9));
  out.x = (0.62 * n1(a * 1.5, seed + 21) + 0.3 * n1(a * 4.6, seed + 23) + (calm ? 0 : 0.14 * n1(a * 11, seed + 25))) * w; out.z = (0.62 * n1(a * 1.35, seed + 31) + 0.3 * n1(a * 5.1, seed + 33) + (calm ? 0 : 0.14 * n1(a * 12, seed + 35))) * w; out.y = (out.h - 1) * 1.1;
  if (DRAUGHT.k > 0) { const d = DRAUGHT.k * (calm ? 0.6 : 1); out.k *= 1 - 0.85 * d; out.h *= 1 - 0.55 * d; out.x += DRAUGHT.x * d * 1.6; out.z += DRAUGHT.z * d * 1.6; }
  const c = out.col ||= new THREE.Color(), q = out.k - 1; c.copy(MID).lerp(q < 0 ? LOW : HIGH, Math.min(1, Math.abs(q) * (q < 0 ? 1.5 : 2)));
  return out;
}
// A light that burns: its place at rest p (a Vector3), kept, and its place now (out.at), moved as far as reach metres
export function burnLight(p, seed, reach, wild = 1, out = (p.burn ||= { at: new THREE.Vector3() })) { burn(seed, out, wild); out.at.set(p.x + out.x * reach, p.y + out.y * reach, p.z + out.z * reach); return out; }
// (a flame's own shape: as tall as it burns, narrower the taller, leaning the way its light has gone)
export function burnShape(f, b, lean = 0.22) { const n = 1 / Math.sqrt(Math.max(0.5, b.h)); f.scale.set(n, b.h, n); f.rotation.set(b.z * lean, f.rotation.y, -b.x * lean, 'ZXY'); }
// (a seed from where a fire stands)
export const fireSeed = (x, z) => (h1(Math.floor(x * 3), 1.7) + h1(Math.floor(z * 3), 4.3)) * 50;
// (the torch in your hand: its flame's, player/held.js, and its light's, game/game.js)
export const HAND_SEED = 3.37;
