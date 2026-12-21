// The ground's own pieces rising round the hero as a boss's power goes into him (game/ascend.js; the user, 21 Dec: "some rocks
// and other elements elevate around in an area"): stones, clods of earth, blocks of old marble and bones, shaken loose, lifted
// and hung there turning, wheeling slowly about him, faster and closer as the light comes in; then thrown outward by the
// blast, bouncing, and sinking away where they come to rest. Three instanced meshes made at load, kept unseen and used again.
import * as THREE from 'three';
import { scene } from './core.js';
import { pixelate } from './pixel.js';
import { spawn, rr } from './emit.js';
import { LIGHT } from '../world/sky.js';
import { seeded, smooth } from '../util/math.js';

const die = seeded(77), rough = (g, k) => { const p = g.attributes.position, seen = new Map(); for (let i = 0; i < p.count; i++) { const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join(); if (!seen.has(key)) seen.set(key, 1 - k / 2 + die() * k); const m = seen.get(key); p.setXYZ(i, p.getX(i) * m, p.getY(i) * m, p.getZ(i) * m); } g.computeVertexNormals(); return g; };
const mats = { rock: pixelate(new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), 'stone'), plain: pixelate(new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), 'grain') };
const make = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.userData.nearShadow = true; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); scene.add(m); return m; };
const KINDS = [
  { m: make(rough(new THREE.DodecahedronGeometry(0.55, 0), 0.5), mats.rock, 46), size: [0.16, 0.85], cols: [0x6e6a62, 0x565248, 0x7c766a], n: 46 },
  { m: make(rough(new THREE.IcosahedronGeometry(0.5, 0), 0.6), mats.plain, 26), size: [0.12, 0.4], cols: [0x3c2c1e, 0x4a3726, 0x33261a], n: 26 },   // (clods)
  { m: make(rough(new THREE.BoxGeometry(1, 0.55, 0.7), 0.16), mats.rock, 14), size: [0.3, 0.95], cols: [0x9a9484, 0x868072], n: 14 },   // (blocks of old marble)
];
export const FLOAT = { on: false, t: 0, list: [], high: 0 };   // (for the tests)
const S = { at: new THREE.Vector3(), burst: null }, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _v = new THREE.Vector3(), _c = new THREE.Color();
// round at (the hero's feet), out to reach metres; ground(x, z): the ground there; clear(x, z): whether something may rise there
export function levitate(at, { reach = 13, ground, clear = () => true } = {}) {
  S.at.copy(at); S.burst = null; FLOAT.on = true; FLOAT.t = 0; FLOAT.high = 0; FLOAT.list.length = 0;
  for (const K of KINDS) { let n = 0;
    for (let i = 0; i < K.n; i++) { const a = Math.random() * 6.283, r = 2.3 + (reach - 2.3) * Math.random() ** 0.8, x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r; if (!clear(x, z)) continue; const s = K.size[0] + (K.size[1] - K.size[0]) * Math.random() ** 2 * Math.min(1, 0.35 + r / reach);
      FLOAT.list.push({ K, i: n, a, r, s, g: ground(x, z), h: rr(0.6, 5.2) * (1.15 - 0.5 * r / reach), d: rr(0, 1.4) + r * 0.09, sp: rr(0.3, 1.2) * (Math.random() < 0.5 ? -1 : 1), ph: Math.random() * 6.283, p: new THREE.Vector3(x, 0, z), v: null, rot: Math.random() * 6 }); K.m.setColorAt(n++, _c.set(K.cols[i % K.cols.length])); }
    K.m.count = n; K.m.visible = n > 0; K.m.instanceColor.needsUpdate = true; }
}
// the blast: everything thrown outward
export function hurl() { if (FLOAT.on && S.burst === null) S.burst = FLOAT.t; }
// pull: how far the light has come in (0..1): they wheel faster and draw closer
export function updateLevitate(dt, pull = 0) {
  if (!FLOAT.on) return; const t = (FLOAT.t += dt), day = 0.3 + 0.7 * LIGHT.day, out = S.burst === null ? 0 : t - S.burst; FLOAT.high = 0; if (out > 6) { endLevitate(); return; }
  for (const o of FLOAT.list) {
    let sink = 0, turn;
    if (S.burst === null) {
      const u = (t - o.d) / 2.8, up = u > 0 ? 1 - (1 - Math.min(1, u)) ** 2.2 : 0, shake = u > -0.35 && u < 0.2 ? 0.05 * o.s : 0; o.a += dt * (0.07 + 0.9 * pull * pull) * up * (1.4 - 0.05 * o.r); const r = o.r * (1 - 0.35 * pull * up);
      turn = o.rot += dt * o.sp * up * (1 + 2.5 * pull); o.p.set(S.at.x + Math.cos(o.a) * r + rr(-shake, shake), o.g - o.s * 0.55 + (o.h + o.s * 0.55) * up + Math.sin(t * 1.3 + o.ph) * 0.14 * up + pull * 0.6 * up, S.at.z + Math.sin(o.a) * r + rr(-shake, shake));
      if (up > 0.02 && up < 0.95 && Math.random() < dt * 5) spawn(_p.copy(o.p).setY(o.p.y - o.s * 0.4), _v.set(rr(-0.2, 0.2), -0.3, rr(-0.2, 0.2)), { life: rr(0.5, 1.1), size: rr(0.03, 0.09), grav: 7, col: _c.set(0x4a3a2a).multiplyScalar(day), near: true });   // (earth falling off it)
    } else {
      if (!o.v) { const s = rr(7, 15) / (0.7 + o.s * 0.6); o.v = new THREE.Vector3(Math.cos(o.a) * s, rr(2, 7), Math.sin(o.a) * s); o.sp *= 6; }
      o.v.y -= 15 * dt; o.p.addScaledVector(o.v, dt); if (o.p.y < o.g + o.s * 0.3) { o.p.y = o.g + o.s * 0.3; o.v.y = o.v.y < -2 ? o.v.y * -0.3 : 0; o.v.x *= 0.6; o.v.z *= 0.6; o.sp *= 0.5; } turn = o.rot += dt * o.sp; sink = smooth(3.8, 5.8, out + (o.ph % 1) * 0.6);
    }
    FLOAT.high = Math.max(FLOAT.high, o.p.y - o.g); _e.set(turn, turn * 0.6 + o.ph, turn * 0.3); o.K.m.setMatrixAt(o.i, _m.compose(_p.copy(o.p).setY(o.p.y - sink * o.s * 1.2), _q.setFromEuler(_e), _s.setScalar(o.s)));
  }
  for (const K of KINDS) K.m.instanceMatrix.needsUpdate = true;
  // (grit drawn up off the ground between them, and falling light: the pool's)
  if (S.burst === null && t < 12) for (let i = 0; i < 3; i++) if (Math.random() < dt * 28) { const a = Math.random() * 6.283, r = rr(0.6, 11); spawn(_p.set(S.at.x + Math.cos(a) * r, S.at.y + 0.1, S.at.z + Math.sin(a) * r), _v.set(-Math.sin(a) * 0.5, rr(0.5, 1.6), Math.cos(a) * 0.5), { life: rr(1.6, 3.4), size: rr(0.03, 0.09), grav: -0.35, col: i ? _c.set(0x5a4a38).multiplyScalar(day) : 0xffc060, k: i ? 1 : 3, cover: i ? 1 : 0, turb: 0.3, near: true }); }
}
export function endLevitate() { FLOAT.on = false; FLOAT.list.length = 0; for (const K of KINDS) { K.m.visible = false; K.m.count = 0; } }
