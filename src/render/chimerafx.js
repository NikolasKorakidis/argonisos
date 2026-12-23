// What the Chimera's three heads throw about (game/chimera-fight.js): the goat's fire, from the glow gathering in its throat
// to the stream of it running out along the ground, and what it leaves burning; the gobs it spits and the serpent's venom;
// the lair's own flames flaring up; the goat choking on its fire. All of it from the GPU pool (emit.js), so nothing here has
// a shader of its own to be built in the middle of a fight; the lights are the pool's (lights.js). What glows goes through
// Reduce flashing (LIGHTNING.soft), as the rest of the bosses' does (bossblows.js).
import * as THREE from 'three';
import { spawn, rr } from './emit.js';
import { askLight } from './lights.js';
import { scorch } from './bossblows.js';
import { LIGHTNING } from '../world/lightning.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), soft = () => (LIGHTNING.soft ? 0.45 : 1), some = (n) => Math.floor(n + Math.random());
const FIRE = 0xff7a20, DEEP = 0xff5210, HOT = 0xfff0c0, SMOKE = 0x1e1a18, VENOM = 0xa6bc3c, MIST = 0x66762e;
// the fire gathering (k: how full its throat is, 0..1): embers drawn in to its jaws, the glow between its teeth, its light on its own neck
export function fillFx(p, f, k, dt) {
  for (let i = some(dt * (30 + 120 * k)); i > 0; i--) { const a = rr(0, 6.283), b = rr(-1, 1), r = rr(1.5, 3.2), o = V(Math.cos(a) * r, b * r * 0.7, Math.sin(a) * r).addScaledVector(f, 1), L = rr(0.3, 0.5); spawn(p.clone().add(o), o.multiplyScalar(-0.95 / L), { life: L, size: rr(0.07, 0.16), col: FIRE, k: 3.4 * soft(), cover: 0, flick: 0.4, fade: 0.3 }); }
  for (let i = some(dt * 40 * k); i > 0; i--) spawn(p.clone().add(V(rr(-0.3, 0.3), rr(-0.2, 0.2), rr(-0.3, 0.3))), V(rr(-0.3, 0.3), rr(0.6, 1.6), rr(-0.3, 0.3)), { life: rr(0.25, 0.5), size: rr(0.5, 1) * (0.5 + k), col: k > 0.7 ? 0xffb050 : DEEP, k: 1.8 * k * soft(), cover: 0.05, soft: 1, heat: 0.7, grow: 1, flick: 0.4 });
  askLight(p.clone(), 26 * k * soft(), 16, 0xff8a30, undefined, false);
}
// the fire pouring, each frame: from its jaws p down to the ground at a, then out along the ground to b, as wide as it has spread
export function streamFx(p, a, b, dt) {
  const T = 0.34, v0 = a.clone().addScaledVector(b.clone().sub(a).normalize(), 1.5).sub(p).divideScalar(T), along = b.clone().sub(a), side = V(along.z, 0, -along.x).normalize(), out = along.clone().normalize();
  for (let i = some(dt * 190); i > 0; i--) { const v = v0.clone().multiplyScalar(rr(0.9, 1.08)).addScaledVector(side, rr(-2.4, 2.4)).add(V(0, rr(-1, 2), 0)), core = Math.random() < 0.35; spawn(p, v, core ? { life: T * rr(0.95, 1.2), size: rr(0.6, 1), col: HOT, k: 3 * soft(), cover: 0.05, grow: 2.4, soft: 1, heat: 0.5 } : { life: T * rr(1.05, 1.5), size: rr(0.8, 1.4), col: FIRE, k: 2.3 * soft(), cover: 0.12, grow: 2.6, soft: 1, heat: 0.9, turb: 0.8, flick: 0.3 }); }
  for (let i = some(dt * 170); i > 0; i--) { const u = Math.random() ** 1.25, w = 1.1 + u * 2.2, q = a.clone().addScaledVector(along, u).addScaledVector(side, rr(-w, w)); q.y += 0.3; spawn(q, out.clone().multiplyScalar(rr(5, 13)).addScaledVector(side, rr(-2, 2)).add(V(0, rr(0.8, 4.5), 0)), { life: rr(0.45, 0.85), size: rr(1, 2), col: Math.random() < 0.3 ? 0xffa040 : DEEP, k: 2.1 * soft(), cover: 0.15, drag: 2, grow: 1.6, soft: 1, heat: 1, grav: -4, flick: 0.3, fade: 0.1, delay: T * 0.6 }); }
  for (let i = some(dt * 26); i > 0; i--) { const q = a.clone().addScaledVector(along, Math.random()); q.y += 1; spawn(q, V(rr(-1, 1), rr(1.5, 3), rr(-1, 1)), { life: rr(1.6, 2.8), size: rr(1.6, 2.6), col: SMOKE, cover: 0.8, drag: 0.8, grow: 2.2, soft: 1, grav: -1, wind: 0.6, turb: 0.5, fade: 0.3, delay: 0.4 }); }
  for (let i = some(dt * 60); i > 0; i--) { const q = a.clone().addScaledVector(along, Math.random()); spawn(q, V(rr(-3, 3), rr(3, 8), rr(-3, 3)), { life: rr(0.8, 1.6), size: rr(0.05, 0.1), col: 0xffa040, k: 3.5 * soft(), cover: 0, drag: 0.5, grav: 7, heat: 0.9, flick: 0.5, delay: 0.2 }); }
  askLight(a.clone().lerp(b, 0.35).setY(a.y + 2.5), 42 * soft(), 30, 0xff8a30, undefined, false);
}
// ground burning (or venom seething) over r metres, each frame; k thins it as it dies
export function poolFx(p, r, k, dt, venom) {
  for (let i = some(dt * 11 * r * r * k); i > 0; i--) { const a = rr(0, 6.283), d = Math.sqrt(Math.random()) * r, q = V(p.x + Math.cos(a) * d, p.y + 0.15, p.z + Math.sin(a) * d);
    if (venom) spawn(q, V(rr(-0.2, 0.2), rr(0.3, 1), rr(-0.2, 0.2)), Math.random() < 0.5 ? { life: rr(0.5, 1), size: rr(0.08, 0.2), col: VENOM, k: 1.8 * soft(), cover: 0.4, grav: 1.5 } : { life: rr(1.2, 2), size: rr(0.9, 1.6), col: MIST, k: 0.7, cover: 0.4, grow: 1.4, soft: 1, wind: 0.3, turb: 0.3, fade: 0.3 });
    else spawn(q, V(rr(-0.4, 0.4), rr(1.2, 3.4), rr(-0.4, 0.4)), Math.random() < 0.14 ? { life: rr(1.4, 2.4), size: rr(0.9, 1.5), col: SMOKE, cover: 0.7, grow: 2, soft: 1, wind: 0.6, turb: 0.4, fade: 0.3, delay: 0.3 } : { life: rr(0.35, 0.75), size: rr(0.6, 1.2), col: Math.random() < 0.35 ? 0xffa040 : DEEP, k: 1.9 * soft(), cover: 0.12, soft: 1, heat: 1, grav: -2, flick: 0.3, fade: 0.15, wind: 0.2 }); }
  askLight(p.clone().setY(p.y + 1), (venom ? 7 : 16) * k * soft(), 12, venom ? VENOM : 0xff8a30);
}
// a gob of fire (or venom) on its way: the burning heart of it and what streams off behind
export function gobFx(p, v, dt, venom) {
  for (let i = some(dt * 90); i > 0; i--) spawn(p.clone().add(V(rr(-0.25, 0.25), rr(-0.25, 0.25), rr(-0.25, 0.25))), v.clone().multiplyScalar(0.25), venom ? { life: rr(0.2, 0.5), size: rr(0.4, 0.9), col: VENOM, k: 1.6 * soft(), cover: 0.3, soft: 0.6 } : { life: rr(0.2, 0.5), size: rr(0.5, 1.1), col: Math.random() < 0.16 ? 0xffc070 : Math.random() < 0.5 ? FIRE : DEEP, k: 1.9 * soft(), cover: 0.4, soft: 1, heat: 1, flick: 0.3 });
  if (Math.random() < dt * 30) spawn(p, v.clone().multiplyScalar(0.1), { life: rr(0.8, 1.4), size: rr(0.7, 1.2), col: venom ? MIST : SMOKE, cover: 0.6, grow: 2, soft: 1, wind: 0.4, fade: 0.2 }); askLight(p.clone(), (venom ? 8 : 18) * soft(), 14, venom ? VENOM : 0xff8a30, undefined, false);
}
// the fire screamed up at the sky, each frame: a column of it out of the goat's jaws, breaking apart as it climbs
export function fountainFx(p, dt) {
  for (let i = some(dt * 170); i > 0; i--) { const hot = Math.random() < 0.3; spawn(p.clone().add(V(rr(-0.3, 0.3), 0.6, rr(-0.3, 0.3))), V(rr(-2.2, 2.2), rr(20, 32), rr(-2.2, 2.2)), hot ? { life: rr(0.3, 0.55), size: rr(0.6, 1), col: HOT, k: 3 * soft(), cover: 0.05, grow: 2, soft: 1, heat: 0.5 } : { life: rr(0.5, 1.1), size: rr(0.8, 1.6), col: Math.random() < 0.5 ? FIRE : DEEP, k: 2.3 * soft(), cover: 0.12, drag: 0.7, grow: 2, soft: 1, heat: 1, flick: 0.3 }); }
  for (let i = some(dt * 40); i > 0; i--) spawn(p.clone().setY(p.y + 2), V(rr(-5, 5), rr(12, 24), rr(-5, 5)), { life: rr(1.2, 2.4), size: rr(0.06, 0.12), col: 0xffa040, k: 4 * soft(), cover: 0, grav: 11, drag: 0.4, heat: 0.9, flick: 0.4 });
  askLight(p.clone().setY(p.y + 4), 60 * soft(), 40, 0xff8a30, undefined, false);
}
// what runs from its jaws when it does nothing: the goat's embers and a thread of smoke, the serpent's venom off its fangs
export function drip(p, dt, venom) {
  if (!p) return;
  if (venom) { if (Math.random() < dt * 9) spawn(p.add(V(rr(-0.7, 0.7), -0.8, rr(-0.7, 0.7))), V(rr(-0.2, 0.2), -0.4, rr(-0.2, 0.2)), { life: rr(0.9, 1.5), size: rr(0.09, 0.2), col: VENOM, k: 1.7 * soft(), cover: 0.5, grav: 11 }); if (Math.random() < dt * 3) spawn(p.clone().setY(p.y - 0.4), V(rr(-0.4, 0.4), rr(-0.5, 0), rr(-0.4, 0.4)), { life: rr(1.4, 2.2), size: rr(0.7, 1.3), col: MIST, k: 0.6, cover: 0.25, grow: 1.8, soft: 1, wind: 0.4, turb: 0.4, fade: 0.35 }); return; }
  if (Math.random() < dt * 12) spawn(p.clone().add(V(rr(-0.3, 0.3), 0, rr(-0.3, 0.3))), V(rr(-0.5, 0.5), rr(-0.6, 0.8), rr(-0.5, 0.5)), { life: rr(0.8, 1.6), size: rr(0.05, 0.11), col: Math.random() < 0.4 ? 0xffa040 : DEEP, k: 3.4 * soft(), cover: 0, grav: 2.5, wind: 0.5, heat: 0.9, flick: 0.5 }); if (Math.random() < dt * 5) smokeFx(p, 1);
}
// where a gob comes down. Fire: flames thrown out low over the ground, each covering what is behind it (added together they
// went to one white ball), a short white heart, clods of ash and rock out of the hole, embers, and smoke rolling up after
export function splashFx(p, r, venom) {
  if (!venom) {
    for (let i = 0; i < 34; i++) { const a = rr(0, 6.283), d = Math.sqrt(Math.random()) * r * 0.7, s = rr(1.2, 3.4) * r, c = Math.cos(a), n = Math.sin(a); spawn(V(p.x + c * d, p.y + 0.25, p.z + n * d), V(c * s, rr(1.5, 6.5), n * s), { life: rr(0.35, 0.85), size: rr(0.5, 1.15), col: i % 4 ? DEEP : 0xffa040, k: 1.7 * soft(), cover: 0.55, drag: 3, grow: 1.5, soft: 1, heat: 1, grav: -2, flick: 0.35 }); }
    for (let i = 0; i < 4; i++) spawn(p.clone().add(V(rr(-0.4, 0.4), 0.4, rr(-0.4, 0.4))), V(0, rr(1, 3), 0), { life: rr(0.1, 0.18), size: rr(0.7, 1.1), col: HOT, k: 1.8 * soft(), cover: 0.3, grow: 1.6, soft: 1, heat: 0.6 });
    for (let i = 0; i < 22; i++) { const a = rr(0, 6.283), s = rr(1, 3.2) * r; spawn(p.clone().setY(p.y + 0.3), V(Math.cos(a) * s, rr(5, 12), Math.sin(a) * s), { life: rr(0.9, 1.6), size: rr(0.08, 0.26), col: 0x241d19, cover: 1, grav: 17, drag: 0.2 }); }
    for (let i = 0; i < 26; i++) { const a = rr(0, 6.283), s = rr(0.6, 2.6) * r; spawn(p.clone().setY(p.y + 0.4), V(Math.cos(a) * s, rr(4, 13), Math.sin(a) * s), { life: rr(0.8, 1.7), size: rr(0.05, 0.1), col: 0xffa040, k: 3.6 * soft(), cover: 0, grav: 8, drag: 0.5, heat: 0.9, flick: 0.5, wind: 0.3 }); }
    for (let i = 0; i < 9; i++) spawn(p.clone().add(V(rr(-1, 1) * r * 0.5, rr(0.4, 1.4), rr(-1, 1) * r * 0.5)), V(rr(-1.2, 1.2), rr(2, 4.5), rr(-1.2, 1.2)), { life: rr(1.6, 2.8), size: rr(1.1, 1.9), col: SMOKE, cover: 0.75, drag: 1, grow: 2.3, soft: 1, grav: -1, wind: 0.6, turb: 0.5, fade: 0.25, delay: rr(0.05, 0.3) });
  }
  if (venom) for (let i = 0; i < 46; i++) { const a = rr(0, 6.283), s = rr(1.5, 4) * r; spawn(p.clone().setY(p.y + 0.3), V(Math.cos(a) * s, rr(2, 7), Math.sin(a) * s), { life: rr(0.5, 1), size: rr(0.1, 0.24), col: VENOM, k: 2.2 * soft(), cover: 0.4, grav: 12, drag: 0.8 }); }
  if (!venom) scorch(p, { r: r * 1.05, glow: 6 }); askLight(p.clone().setY(p.y + 1.5), 30 * soft(), 20, venom ? VENOM : 0xff9a40, undefined, false);
}
// one of the lair's flames: the ground hissing and glowing before it (k 0..1), then the fire standing up out of it
export function ventWarnFx(p, r, k, dt) { for (let i = some(dt * (14 + 60 * k)); i > 0; i--) { const a = rr(0, 6.283), d = Math.sqrt(Math.random()) * r * (0.3 + 0.7 * k); spawn(V(p.x + Math.cos(a) * d, p.y + 0.1, p.z + Math.sin(a) * d), V(rr(-0.3, 0.3), rr(0.8, 3) * (0.5 + k), rr(-0.3, 0.3)), { life: rr(0.3, 0.7), size: rr(0.3, 0.7), col: DEEP, k: 1.8 * soft(), cover: 0.08, soft: 1, heat: 1, flick: 0.5 }); } askLight(p.clone().setY(p.y + 0.8), 16 * k * soft(), 14, 0xff8a30, undefined, false); }
export function ventFx(p, r, k, dt) {
  for (let i = some(dt * 150 * k); i > 0; i--) { const a = rr(0, 6.283), d = Math.sqrt(Math.random()) * r * 0.75; spawn(V(p.x + Math.cos(a) * d, p.y + 0.2, p.z + Math.sin(a) * d), V(-Math.cos(a) * 0.6, rr(6, 15), -Math.sin(a) * 0.6), { life: rr(0.4, 0.8), size: rr(1.1, 2), col: Math.random() < 0.25 ? HOT : Math.random() < 0.6 ? FIRE : DEEP, k: 2.2 * soft(), cover: 0.12, drag: 1, grow: 1.2, soft: 1, heat: 1, turb: 1, flick: 0.3 }); }
  if (Math.random() < dt * 14) spawn(p.clone().setY(p.y + 5), V(rr(-1, 1), rr(2, 4), rr(-1, 1)), { life: rr(2, 3), size: rr(1.8, 3), col: SMOKE, cover: 0.8, grow: 2, soft: 1, wind: 0.7, turb: 0.5, fade: 0.3 }); askLight(p.clone().setY(p.y + 3), 46 * k * soft(), 26, 0xff8a30, undefined, false);
}
// the goat choking on its own fire: it bursts out of its jaws all ways, then black smoke pours off it
export function chokeFx(p) {
  for (let i = 0; i < 90; i++) { const a = rr(0, 6.283), s = rr(2, 9); spawn(p, V(Math.cos(a) * s, rr(-2, 7), Math.sin(a) * s), { life: rr(0.3, 0.8), size: rr(0.8, 1.8), col: i % 3 ? FIRE : HOT, k: 2.6 * soft(), cover: 0.1, drag: 2.4, grow: 1.6, soft: 1, heat: 1 }); }
  for (let i = 0; i < 40; i++) spawn(p.clone(), V(rr(-5, 5), rr(0, 8), rr(-5, 5)), { life: rr(0.8, 1.6), size: rr(0.06, 0.12), col: 0xffa040, k: 4 * soft(), cover: 0, grav: 9, drag: 0.4, heat: 0.9 });
  smokeFx(p, 26, 1.4); askLight(p.clone(), 60 * soft(), 34, 0xffa040, undefined, false);
}
export function smokeFx(p, n = 2, over = 0) { for (let i = 0; i < n; i++) spawn(p.clone().add(V(rr(-0.4, 0.4), rr(-0.2, 0.4), rr(-0.4, 0.4))), V(rr(-0.5, 0.5), rr(0.8, 2.2), rr(-0.5, 0.5)), { life: rr(1.4, 2.6), size: rr(0.6, 1.2), col: 0x141110, cover: 0.85, drag: 0.7, grow: 2.4, soft: 1, wind: 0.5, turb: 0.5, fade: 0.2, delay: Math.random() * over }); }
// blood and venom off a head that has been struck hard (col: what it bleeds)
export function woundFx(p, col = 0x7a1208) { for (let i = 0; i < 26; i++) { const a = rr(0, 6.283), s = rr(1, 4); spawn(p, V(Math.cos(a) * s, rr(1, 5), Math.sin(a) * s), { life: rr(0.5, 1), size: rr(0.1, 0.26), col, cover: 1, grav: 13 }); } }
// a paw raked through the air, each frame: its claws' four bright tracks behind it
export function rakeFx(a, b, f) { const along = b.clone().sub(a), n = Math.min(34, Math.ceil(along.length() / 0.07)); for (let i = 0; i < n; i++) for (let k = -1.5; k < 2; k++) spawn(a.clone().addScaledVector(along, (i + Math.random()) / n).addScaledVector(f, 0.9).add(V(0, 0.45 + k * 0.34, 0)), V(0, rr(-0.2, 0.1), 0), { life: rr(0.12, 0.24), size: rr(0.08, 0.14), col: 0xffd2a0, k: 0.5 * soft(), cover: 0.25, fade: 0.02, soft: 0.6 }); }
// spittle flung off the lion's jaws as they open and as they snap shut
export function slaverFx(p, f, n = 8) { for (let i = 0; i < n; i++) spawn(p, f.clone().multiplyScalar(rr(1, 5)).add(V(rr(-2, 2), rr(-1, 2), rr(-2, 2))), { life: rr(0.4, 0.8), size: rr(0.05, 0.12), col: 0xe8ecd8, k: 0.9, cover: 0.7, grav: 12 }); }
// ---- its phases. A ring of fire running out over the ground from o, its front at r metres, each frame: flames standing up
// along it but where a rock shelters the ground behind it (open(a, r): whether the front burns at that heading)
export function ringFx(o, r, open, dt, k = 1) {
  const n = some(dt * r * 55 * k); for (let i = 0; i < n; i++) { const a = rr(0, 6.283); if (!open(a, r)) continue; const q = V(o.x + Math.sin(a) * r, o.y + 0.2, o.z + Math.cos(a) * r), out = V(Math.sin(a), 0, Math.cos(a));
    spawn(q, out.clone().multiplyScalar(rr(3, 7)).add(V(0, rr(6, 13), 0)), Math.random() < 0.25 ? { life: rr(0.3, 0.55), size: rr(1, 1.8), col: HOT, k: 2.6 * soft(), cover: 0.06, grow: 1.8, soft: 1, heat: 0.8 } : { life: rr(0.45, 0.85), size: rr(1.6, 2.8), col: Math.random() < 0.5 ? FIRE : DEEP, k: 2.2 * soft(), cover: 0.12, drag: 1.5, grow: 1.6, soft: 1, heat: 1, turb: 0.8, flick: 0.3 }); }
  if (Math.random() < dt * r * 0.6) { const a = rr(0, 6.283); if (open(a, r)) spawn(V(o.x + Math.sin(a) * r, o.y + 2.5, o.z + Math.cos(a) * r), V(rr(-1, 1), rr(2, 4), rr(-1, 1)), { life: rr(1.8, 2.8), size: rr(1.6, 2.6), col: SMOKE, cover: 0.8, grow: 2, soft: 1, wind: 0.6, turb: 0.5, fade: 0.3 }); }
}
// the beast burning as it lies curled (pts: points along its back), the fire welling up out of its hide
export function burnFx(pts, k, dt) {
  for (const p of pts) { for (let i = some(dt * 110 * k); i > 0; i--) spawn(p.clone().add(V(rr(-2, 2), rr(-0.6, 1.2), rr(-2, 2))), V(rr(-0.6, 0.6), rr(2.5, 7), rr(-0.6, 0.6)), { life: rr(0.45, 0.9), size: rr(1, 2.2), col: Math.random() < 0.3 ? HOT : Math.random() < 0.6 ? FIRE : DEEP, k: 2.2 * soft(), cover: 0.1, grow: 1.4, soft: 1, heat: 1, turb: 0.7, flick: 0.4 });
    if (Math.random() < dt * 5 * k) spawn(p.clone().setY(p.y + 2), V(rr(-0.5, 0.5), rr(1.5, 3), rr(-0.5, 0.5)), { life: rr(1.6, 2.6), size: rr(1.4, 2.4), col: SMOKE, cover: 0.85, grow: 2.2, soft: 1, wind: 0.5, turb: 0.5, fade: 0.3 }); }
  askLight(pts[Math.floor(pts.length / 2)].clone().setY(pts[0].y + 2), 50 * k * soft(), 30, 0xff8a30, undefined, false);
}
// the air of each phase about you (p): embers drifting in the red of the goat's, motes of venom in the green of the serpent's
export function airFx(p, kind, dt) {
  for (let i = some(dt * 22); i > 0; i--) { const a = rr(0, 6.283), d = rr(2, 16), q = V(p.x + Math.cos(a) * d, p.y + rr(-1, 9), p.z + Math.sin(a) * d);
    if (kind === 'ember') spawn(q, V(rr(-0.6, 0.6), rr(0.4, 1.6), rr(-0.6, 0.6)), { life: rr(2, 3.5), size: rr(0.04, 0.09), col: Math.random() < 0.4 ? 0xffa040 : DEEP, k: 3 * soft(), cover: 0, drag: 0.4, wind: 1, turb: 0.8, flick: 0.6, fade: 0.3 });
    else spawn(q, V(rr(-0.3, 0.3), rr(-0.2, 0.4), rr(-0.3, 0.3)), { life: rr(2.5, 4), size: rr(0.05, 0.1), col: VENOM, k: 1.4 * soft(), cover: 0.2, drag: 0.5, wind: 0.6, turb: 0.6, fade: 0.3 }); }
}
// a rock cracked by the fire (p: its foot, h: how tall): splinters and dust off it, embers in the cracks
export function crackFx(p, h) {
  for (let i = 0; i < 30; i++) { const a = rr(0, 6.283), s = rr(2, 6); spawn(p.clone().setY(p.y + rr(0.5, h)), V(Math.cos(a) * s, rr(1, 5), Math.sin(a) * s), { life: rr(0.6, 1.2), size: rr(0.08, 0.2), col: 0x5a5650, cover: 1, grav: 14, drag: 0.3 }); }
  for (let i = 0; i < 14; i++) spawn(p.clone().add(V(rr(-1.5, 1.5), rr(0.2, h * 0.7), rr(-1.5, 1.5))), V(rr(-1, 1), rr(0.5, 2), rr(-1, 1)), { life: rr(1.6, 2.6), size: rr(1.2, 2.2), col: 0x6a6258, cover: 0.7, grow: 2, soft: 1, wind: 0.4, fade: 0.3 });
  for (let i = 0; i < 24; i++) spawn(p.clone().setY(p.y + rr(0.3, h)), V(rr(-2, 2), rr(1, 4), rr(-2, 2)), { life: rr(0.6, 1.4), size: rr(0.05, 0.1), col: 0xffa040, k: 3.5 * soft(), cover: 0, grav: 6, heat: 0.9 });
}
// and broken: the stone burst apart, pieces flung out and a cloud of dust rolling off it
export function breakFx(p, r, h) {
  for (let i = 0; i < 70; i++) { const a = rr(0, 6.283), s = rr(3, 11); spawn(p.clone().setY(p.y + rr(0.3, h)), V(Math.cos(a) * s, rr(2, 9), Math.sin(a) * s), { life: rr(0.8, 1.6), size: rr(0.15, 0.45), col: i % 4 ? 0x4e4a45 : 0x2a2622, cover: 1, grav: 16, drag: 0.2 }); }
  for (let i = 0; i < 30; i++) { const a = rr(0, 6.283), d = rr(0, r * 1.4); spawn(V(p.x + Math.cos(a) * d, p.y + rr(0.3, h * 0.8), p.z + Math.sin(a) * d), V(Math.cos(a) * rr(1, 4), rr(0.5, 2.5), Math.sin(a) * rr(1, 4)), { life: rr(2, 3.5), size: rr(2, 3.6), col: 0x6e665c, cover: 0.75, drag: 0.8, grow: 2.2, soft: 1, wind: 0.5, turb: 0.4, fade: 0.25 }); }
  for (let i = 0; i < 40; i++) spawn(p.clone().setY(p.y + rr(0.3, h)), V(rr(-5, 5), rr(2, 8), rr(-5, 5)), { life: rr(0.8, 1.6), size: rr(0.06, 0.12), col: 0xffa040, k: 4 * soft(), cover: 0, grav: 9, drag: 0.4, heat: 0.9 });
  askLight(p.clone().setY(p.y + h * 0.6), 40 * soft(), 22, 0xff9a40, undefined, false);
}
// a blow on it while it burns, or while it lies as dead: fire off its hide where you struck, and nothing taken
export function wardFx(p, d) { for (let i = 0; i < 18; i++) spawn(p, d.clone().multiplyScalar(rr(2, 5)).add(V(rr(-2, 2), rr(0, 3), rr(-2, 2))), { life: rr(0.25, 0.5), size: rr(0.3, 0.7), col: i % 3 ? FIRE : HOT, k: 2.4 * soft(), cover: 0.1, drag: 2, grow: 1.4, soft: 1, heat: 1 }); }
// venom off the serpent as it swells and rises out of the body
export function swellFx(p, k, dt) { for (let i = some(dt * 50 * k); i > 0; i--) spawn(p.clone().add(V(rr(-1.2, 1.2), rr(-0.8, 0.8), rr(-1.2, 1.2))), V(rr(-0.8, 0.8), rr(0.5, 2.2), rr(-0.8, 0.8)), Math.random() < 0.5 ? { life: rr(0.5, 1), size: rr(0.1, 0.22), col: VENOM, k: 2 * soft(), cover: 0.3, grav: 4 } : { life: rr(1.2, 2.2), size: rr(1, 1.8), col: MIST, k: 0.8, cover: 0.4, grow: 1.6, soft: 1, wind: 0.3, turb: 0.4, fade: 0.3 }); askLight(p.clone(), 14 * k * soft(), 16, VENOM, undefined, false); }
