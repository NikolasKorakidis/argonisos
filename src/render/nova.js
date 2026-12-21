// A blast of light round the hero (the user, 21 Dec: "a bright explosion all around my hero, 10 times bigger than it is right
// now"): the Minotaur's Roar given him (trial.js usePower), and the end of the power going into him (game/ascend.js). A shell
// of fire in texels racing out from him, white at its birth, gold, then torn to red rags as it thins; sparks flung out along
// the ground and up; the place lit. One shell and one light, made at load and kept unseen (render/over.js); the sparks are
// the pool's (emit.js). The bending of the air, the ring on the ground and the grass laid flat are bossfx.js boom's.
import * as THREE from 'three';
import { over } from './core.js';
import { AIR_GLSL, AIR_U } from './over.js';
import { spawn, rr } from './emit.js';
import { askLight } from './lights.js';
import { LIGHTNING } from '../world/lightning.js';

const U = { uU: { value: 0 }, uK: { value: 0 }, uSeed: { value: 0 }, uRise: { value: 0 }, ...AIR_U };
const mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
  vertexShader: `${AIR_GLSL} varying vec3 vD, vW, vC; varying float vAir, vR; void main() { vD = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vC = modelMatrix[3].xyz; vR = length(modelMatrix[0].xyz); vAir = air(w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform float uU, uK, uSeed, uRise; varying vec3 vD, vW, vC; varying float vAir, vR;
    float nH(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
    float nN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(nH(i), nH(i + vec3(1, 0, 0)), f.x), mix(nH(i + vec3(0, 1, 0)), nH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(nH(i + vec3(0, 0, 1)), nH(i + vec3(1, 0, 1)), f.x), mix(nH(i + vec3(0, 1, 1)), nH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
    void main() {
      vec3 d = normalize(vD); float la = asin(clamp(d.y, -1.0, 1.0)), n = 72.0, row = floor(la / 3.14159 * n) + 0.5, wide = max(6.0, floor(n * 2.0 * cos(row / n * 3.14159))), col = floor((atan(d.z, d.x) / 6.28319 + 0.5) * wide) + 0.5;   // (squares over the ball, as many round it as each row has room for)
      float a = (col / wide - 0.5) * 6.28319, l = row / n * 3.14159; vec3 q = vec3(cos(a) * cos(l), sin(l), sin(a) * cos(l));
      float m = nN(q * 4.0 + vec3(uSeed, -uRise, 0.0)) * 0.62 + nN(q * 10.0 + vec3(0.0, -uRise * 1.7, uSeed)) * 0.38, k = m + 0.62 - uU * 1.32;   // (torn away from its thin places first)
      if (k < 0.12) discard;
      vec3 c = k < 0.26 ? vec3(0.8, 0.13, 0.02) : k < 0.42 ? vec3(1.0, 0.36, 0.05) : k < 0.62 ? vec3(1.0, 0.68, 0.2) : vec3(1.0, 0.92, 0.66);
      vec3 cw = vC + q * vR; float far = length(cameraPosition - vW), rim = 1.0 - abs(dot(q, normalize(cameraPosition - cw))); if (rim > 0.8 + 0.12 * nH(q * 91.0) && length(cameraPosition - vC) > vR) discard;   // (seen through where it faces you, thick at its rim, all worked out at each square's middle, and the outermost squares left out, or its outline would be a smooth circle; gone as it passes the eye)
      float b = (0.28 + 0.9 * floor(rim * 5.0) / 4.0) * smoothstep(1.0, 7.0, far) * uK * vAir; if (b < 0.004) discard; gl_FragColor = vec4(c * b, 1.0); }` });
const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat); shell.visible = false; shell.frustumCulled = false; shell.renderOrder = 6; over.add(shell);
export const NOVA = { n: 0, r: 0, on: false };   // (for the tests)
const N = { t: 0, secs: 1, r: 10, k: 1, at: new THREE.Vector3() }, _p = new THREE.Vector3(), _v = new THREE.Vector3();
// at: its middle; r: how far the shell goes (m), over secs; sparks: how many; ground: the height of the ground under it
export function nova(at, { r = 30, secs = 1.1, sparks = 500, ground = at.y - 1, k = 1 } = {}) {
  const soft = LIGHTNING.soft ? 0.45 : 1; NOVA.n++; NOVA.r = r; NOVA.on = true; N.t = 0; N.secs = secs; N.r = r; N.k = k * soft; N.at.copy(at); U.uSeed.value = Math.random() * 50;
  const s0 = r * 1.5;   // (thrown fast and stopped by the air, so they hang where the shell went)
  for (let i = 0; i < sparks; i++) {
    const a = Math.random() * 6.283, low = i % 3 > 0, e = low ? rr(0.02, 0.22) : rr(0.2, 1.35), s = s0 * rr(0.3, 1); _p.set(at.x + Math.cos(a) * 0.6, at.y + rr(-0.6, 0.6), at.z + Math.sin(a) * 0.6);
    spawn(_p, _v.set(Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s * 0.7, Math.sin(a) * Math.cos(e) * s), { life: rr(0.7, 2.4), size: rr(0.07, 0.2), col: i % 5 ? 0xffb848 : 0xfff2d0, k: 4.5 * soft, cover: 0, drag: 2.1, grav: rr(-0.4, 2.5), heat: 0.7, turb: 0.8, flick: 0.5 }); }
  for (let i = 0; i < 60; i++) { const a = (i + Math.random()) / 60 * 6.283, s = r * rr(0.7, 1.2); _p.set(at.x + Math.cos(a), ground + 0.3, at.z + Math.sin(a)); spawn(_p, _v.set(Math.cos(a) * s, 0.6, Math.sin(a) * s), { life: rr(1.2, 2.4), size: rr(0.9, 2), col: 0x6e6254, cover: 0.5, soft: 1, drag: 2.2, grow: 1.6, grav: -0.1 }); }   // (the dust it drives before it)
}
export function updateNova(dt) {
  if (!NOVA.on) return; N.t += dt; const u = N.t / N.secs; if (u >= 1) { NOVA.on = false; shell.visible = false; return; }
  shell.visible = true; shell.position.copy(N.at); shell.scale.setScalar(0.6 + N.r * (1 - (1 - u) ** 2.4)); U.uU.value = u; U.uK.value = N.k * 1.5 * (1 - u * u); U.uRise.value = N.t * 1.6;
  askLight(N.at, 260 * N.k * (1 - u) ** 2, Math.max(24, N.r * 1.6), 0xffd890, 1.5, false);
}
export function endNova() { NOVA.on = false; shell.visible = false; }
