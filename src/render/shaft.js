// A shaft of light standing on the ground: one strip turned to face the eye, a bright heart in a soft wide halo, slow veils of
// light running up it. Smooth, as all light is. Zeus's Blessing over the altar (blessfx.js), what a boss leaves and the
// offering stand (beacon.js), and a boss's coming (fx.js pillar) are all this one shader, so there is one program for them.
import * as THREE from 'three';
import { over } from './core.js';
import { AIR_GLSL, AIR_U } from './over.js';

const VERT = `${AIR_GLSL} varying vec2 vL; varying float vAir; void main() { vL = position.xy; vec4 w = modelMatrix * vec4(position, 1.0); vAir = air(w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`;
const FRAG = `uniform float uT, uK, uWide, uHigh, uSoft; uniform vec3 uHot, uCol; varying vec2 vL; varying float vAir;
    float bH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float bN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(bH(i), bH(i + vec2(1, 0)), f.x), mix(bH(i + vec2(0, 1)), bH(i + vec2(1, 1)), f.x), f.y); }
    void main() {
      float x = abs(vL.x) / uWide, core = exp(-x * x * 7.0), halo = exp(-x * x * 0.8) * 0.26 * smoothstep(2.5, 1.6, x), g = 3.0 / uWide;
      float foot = smoothstep(0.0, uSoft, vL.y), top = 1.0 - smoothstep(uHigh * 0.3, uHigh, vL.y);
      float veil = bN(vec2(vL.x * 1.6 * g + 7.0, vL.y * 0.05 * g - uT * 0.5)) * 0.6 + bN(vec2(vL.x * 3.7 * g, vL.y * 0.12 * g - uT * 1.1)) * 0.4;
      float b = (core * (0.8 + 0.3 * veil) + halo * (0.45 + 1.1 * veil)) * foot * top * uK * vAir; if (b < 0.003) discard;
      gl_FragColor = vec4(mix(uCol, uHot, core * core * core) * b * 1.5, b * 0.6); }`;
// wide: the heart's width; high: how far up it goes; soft: over how many metres its foot comes in
export function shaft({ wide = 3, high = 460, soft = 2.2, col = [1, 0.62, 0.18], hot = [1, 0.93, 0.74] } = {}) {
  const U = { uT: { value: Math.random() * 40 }, uK: { value: 0 }, uWide: { value: wide }, uHigh: { value: high }, uSoft: { value: soft }, uCol: { value: new THREE.Vector3(...col) }, uHot: { value: new THREE.Vector3(...hot) }, ...AIR_U };
  // (premultiplied: it adds its light and also covers a little of what is behind, or against a bright sky by day it was all but gone)
  const mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, toneMapped: false, fog: false, vertexShader: VERT, fragmentShader: FRAG });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(wide * 5, high, 1, 8).translate(0, high / 2, 0), mat); m.visible = false; m.frustumCulled = false; m.renderOrder = 5; over.add(m); m.U = U; return m;
}
// turned to the eye at cam
export const facing = (m, cam) => { m.rotation.y = Math.atan2(cam.x - m.position.x, cam.z - m.position.z); };
