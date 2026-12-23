// The birds of a singing tree (world/bird-points.js) taking wing when it is struck: a handful of them out of its crown, away
// from you and up, each beating its wings in bursts and gliding between, gone into the distance in a few seconds. The tree is
// quiet until they come back to it (game.js). One small mesh, unseen until it is wanted; its shader is made with the others'
// (main.js hiddenEffects).
import * as THREE from 'three';
import { scene } from './core.js';
import { clamp, smooth } from '../util/math.js';

const MANY = 7, LASTS = 6, CLOCK = { value: 0 }, rr = (a, b) => a + Math.random() * (b - a);
// a thrush, its head along +z: a body of eight faces, a tail and two wings, each wing two triangles that bend at the wrist
const shape = () => {
  const P = [], C = [], tri = (a, b, c, k) => { P.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) C.push(0.09 * k, 0.07 * k, 0.05 * k); };
  const N = [0, 0.01, 0.15], T = [0, 0.01, -0.13], U = [0, 0.045, 0.02], D = [0, -0.045, 0.02], L = [-0.042, 0, 0.02], R = [0.042, 0, 0.02];
  for (const e of [N, T]) for (const [a, b, k] of [[U, R, 1], [R, D, 1.9], [D, L, 1.9], [L, U, 1]]) if (e === N) tri(e, b, a, k); else tri(e, a, b, k);
  tri([0, 0.012, -0.1], [-0.045, 0.012, -0.24], [0.045, 0.012, -0.24], 0.8);
  for (const s of [-1, 1]) { const a = [s * 0.03, 0.02, 0.07], b = [s * 0.03, 0.02, -0.06], c = [s * 0.17, 0.02, 0.09], d = [s * 0.15, 0.02, -0.06], e = [s * 0.32, 0.02, -0.03]; tri(a, b, c, 1.1); tri(b, d, c, 1.2); tri(c, d, e, 0.8); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
};
const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide });
mat.onBeforeCompile = (s) => { s.uniforms.uWing = CLOCK; s.vertexShader = 'uniform float uWing;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  { float n = float(gl_InstanceID), far = max(0.0, abs(position.x) - 0.03), beat = smoothstep(-0.25, 0.35, sin(uWing * 3.1 + n * 2.3)), a = mix(0.18, sin(uWing * (52.0 + n * 3.0) + n * 1.7), beat);
    transformed.y += far * a * 1.1; transformed.x *= 1.0 - 0.35 * abs(a) * step(0.03, abs(position.x)); }`); };
mat.customProgramCacheKey = () => 'birdwings';
const mesh = new THREE.InstancedMesh(shape(), mat, MANY); mesh.visible = false; mesh.frustumCulled = false; mesh.castShadow = false; scene.add(mesh);
const flock = [], _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _s = new THREE.Vector3();
export const FLUSH = { get flying() { return flock.length; } };   // (for the tests)
// out of the crown at (x, y, z), away from (fx, fz)
export function flushBirds(x, y, z, fx, fz) {
  const away = Math.atan2(x - fx, z - fz); flock.length = 0;
  for (let i = 0; i < MANY; i++) flock.push({ p: new THREE.Vector3(x + rr(-1.4, 1.4), y + rr(-1.6, 0.8), z + rr(-1.4, 1.4)), a: away + rr(-1.5, 1.5), turn: rr(-0.35, 0.35), v: 3, top: rr(7.5, 10.5), up: rr(2.4, 4.2), t: -rr(0, 0.45) });
}
export function updateFlush(dt) {
  if (!flock.length) { if (mesh.visible) mesh.visible = false; return; }
  CLOCK.value += dt; mesh.visible = true; let n = 0;
  for (const b of flock) { b.t += dt; if (b.t < 0 || b.t > LASTS) continue; b.v += (b.top - b.v) * Math.min(1, dt * 2.5); b.a += b.turn * dt; b.up += (0.7 - b.up) * Math.min(1, dt * 0.8);
    b.p.x += Math.sin(b.a) * b.v * dt; b.p.z += Math.cos(b.a) * b.v * dt; b.p.y += (b.up + Math.sin(b.t * 5 + b.top) * 0.5) * dt;
    _q.setFromEuler(_e.set(-clamp(b.up / b.v, 0, 0.6), b.a, -b.turn * 1.4)); mesh.setMatrixAt(n++, _m.compose(b.p, _q, _s.setScalar(1.35 * smooth(0, 0.2, b.t) * (1 - smooth(LASTS - 1.2, LASTS, b.t))))); }
  mesh.count = n; mesh.instanceMatrix.needsUpdate = true; if (!n && flock.every((b) => b.t > LASTS)) { flock.length = 0; mesh.visible = false; mesh.count = MANY; }
}
