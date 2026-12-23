// A pool of GPU particles for the bosses' blows, the fight's storm and a boss's end (bossblows.js, bossfx.js): one draw of
// up to N points, each written once as it is born (where, how fast, how long, how big, its colour, how it moves) into a
// ring of buffers, and moved from then on by the vertex shader alone (as the rain, the fireflies and the aura are):
// drag slowing it, gravity (or, below zero, heat lifting it), the wind (wind.js) carrying it, eddies turning it, growing
// as smoke does or cooling as an ember does, fading in and out. Only the bits written since the last frame are sent to the
// card (addUpdateRange). Blended premultiplied like the aura: smoke and dust cover (cover 1), embers and sparks add light
// (cover 0), and anything between.
import * as THREE from 'three';
import { scene, over, renderer } from './core.js';
import { AIR_GLSL, AIR_U } from './over.js';
import { ATMO } from './atmosphere.js';
import { WIND } from '../world/wind.js';
import { FX_TEXEL, FX_CELLS, FX_MIN_PX } from './pixfx.js';

const N = 24000;
export const EMIT = { n: 0, now: 0, born: 0 };   // (born: how many so far, for the tests)
const A = { p: new Float32Array(N * 3), v: new Float32Array(N * 3), a: new Float32Array(N * 4), c: new Float32Array(N * 4), b: new Float32Array(N * 4), d: new Float32Array(N * 4) };
const geo = new THREE.BufferGeometry(), attr = {};
for (const [k, name, w] of [['p', 'position', 3], ['v', 'aV', 3], ['a', 'aA', 4], ['c', 'aC', 4], ['b', 'aB', 4], ['d', 'aD', 4]]) {
  A[k + 'w'] = w; const at = new THREE.BufferAttribute(A[k], w).setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, at); attr[k] = at; }
A.a.fill(-1e9);   // (every slot long dead to begin with)
const U = { uNow: { value: 0 }, uWind: { value: new THREE.Vector3() }, uScale: { value: 400 }, uFogR: { value: new THREE.Vector2(300, 2400) }, drain: ATMO.drain, ...AIR_U };
const mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
  vertexShader: `${AIR_GLSL}
    uniform float uNow, uScale, drain; uniform vec3 uWind; uniform vec2 uFogR;
    attribute vec3 aV; attribute vec4 aA, aC, aB, aD; varying vec4 vC; varying float vSoft, vCover, vS, vCells;
    // aA: born, life, size, gravity · aC: colour, cover · aB: drag, growth, cooling, eddies · aD: soft, wind, flicker, fade-in
    void main() {
      vC = vec4(0.0); vSoft = 0.0; vCover = 0.0; vS = 0.0; vCells = 1.0; gl_PointSize = 0.0; gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
      float age = uNow - aA.x; if (age < 0.0 || age > aA.y) return;
      float u = age / aA.y, s = fract(sin(dot(position.xz + position.y, vec2(12.9898, 78.233))) * 43758.5453), k = aB.x;
      vec3 p = position + (k > 0.001 ? aV * (1.0 - exp(-k * age)) / k : aV * age) + vec3(0.0, -0.5 * aA.w * age * age, 0.0) + uWind * aD.y * age;
      p += aB.w * age * vec3(sin(age * 2.3 + s * 40.0), 0.5 * sin(age * 1.7 + s * 23.0), cos(age * 2.1 + s * 31.0));
      vec3 col = aC.rgb; float h = aB.z * u; col *= 1.0 - 0.8 * h; col.g *= 1.0 - 0.55 * h; col.b *= 1.0 - 0.9 * h;
      col *= 1.0 - aD.z * (0.5 + 0.5 * sin(uNow * (18.0 + 14.0 * s) + s * 60.0));
      float a = smoothstep(0.0, max(aD.w, 0.001), u) * (1.0 - smoothstep(0.5, 1.0, u));
      vec4 mv = viewMatrix * vec4(p, 1.0); float d = -mv.z; if (d < 0.3) return;
      // (gone before it reaches the lens, as the aura is: a glowing fleck a metre or two away blooms into a disc; a puff
      // asked to be seen near (its soft given below zero: the dust at the hero's feet) only as it all but touches it)
      float lens = aD.x < 0.0 ? smoothstep(0.4, 1.2, d) : smoothstep(2.0, 6.0, d);
      vC = vec4(col, a * (1.0 - smoothstep(uFogR.x, uFogR.y * 1.2, d)) * lens * air(p)); vSoft = abs(aD.x); vCover = max(aC.a, 0.0); vS = s + (aC.a > 0.9 && vSoft < 0.01 ? age * (s - 0.5) * 0.5 : 0.0);   // (a chip of stone tumbles as it flies)
      // (dust isn't one flat colour: each puff a little lighter or darker than the next; and it goes grey with the world while that
      // is drained, having missed the pass that does it, where what glows keeps its colour)
      vC.rgb *= 1.0 + (s - 0.5) * 0.36 * vCover; vC.rgb = mix(vC.rgb, vec3(dot(vC.rgb, vec3(0.2126, 0.7152, 0.0722))), drain * 0.9 * vCover);
      gl_PointSize = clamp(aA.z * (1.0 + aB.y * u) * projectionMatrix[1][1] * uScale / max(d, 0.1), 1.0, 300.0); gl_Position = projectionMatrix * mv;
      if (aC.a < -0.5) { vCells = 0.0; gl_PointSize = clamp(gl_PointSize * 2.4, 2.0, 300.0); return; }   // (a mote of light: round and soft, below)
      // (in the effects' texels, render/pixfx.js: as many across as it is metres wide, none under a few pixels on the screen, and a big one no finer than twelve across)
      vCells = max(1.0, min(min(floor(aA.z * (1.0 + aB.y * u) * ${FX_TEXEL.toFixed(1)}), ${FX_CELLS.toFixed(1)}), floor(gl_PointSize / ${FX_MIN_PX.toFixed(1)})));   // (a big puff no finer than FX_CELLS across, a texel no smaller than FX_MIN_PX pixels)
    }`,
  fragmentShader: `varying vec4 vC; varying float vSoft, vCover, vS, vCells;
    void main() {
      if (vCells < 0.5) { float r = length(gl_PointCoord - 0.5) * 2.0, a = (exp(-r * r * 22.0) + 0.22 * pow(max(1.0 - r, 0.0), 2.0)) * vC.a; if (r > 1.0 || a < 0.003) discard; gl_FragColor = vec4(vC.rgb * a, 0.0); return; }
      vec2 q = vCells < 1.5 ? vec2(0.0) : ((floor(gl_PointCoord * vCells) + 0.5) / vCells - 0.5) * 2.0; float r = length(q), puff = vSoft * vCover; if (r > 1.0) discard;   // (each texel one colour; one alone, a square)
      // (a puff of smoke or dust: lumpy, each its own way, and lit from above, so a cloud of them has a shape to it)
      // (and a chip of stone is angular, one side of it in the light)
      vec3 c = vC.rgb; if (vCover > 0.9 && vSoft < 0.01) { float t = vS * 31.0; vec2 e = q * mat2(cos(t), sin(t), -sin(t), cos(t)) * (1.0 + 0.25 * vec2(sin(vS * 7.0), cos(vS * 5.0))); r = max(abs(e.x) * 0.95 + abs(e.y) * 0.5, abs(e.y) * 1.05 + e.x * 0.2); if (r > 0.92) discard; r = 0.0; c *= e.x * 0.8 + e.y > 0.1 ? 0.72 : 1.12; }
      if (puff > 0.01) { float t = vS * 31.0; vec2 e = q * mat2(cos(t), sin(t), -sin(t), cos(t)); float n = sin(e.x * 4.1 + t) * sin(e.y * 3.7 - t) + 0.5 * sin(e.x * 8.3 - t * 2.0) * sin(e.y * 7.9 + t); r = clamp(r + n * 0.16 * puff, 0.0, 1.0); c *= 1.0 + puff * (-0.3 * q.y + 0.16 * n); }
      float a = mix(smoothstep(1.0, 0.6, r), pow(1.0 - r, 1.6), vSoft) * (1.0 - 0.85 * puff * smoothstep(0.05, 0.75, q.y)); a = (a > 0.62 ? 1.0 : a > 0.3 ? 0.6 : a > 0.08 ? 0.28 : 0.0) * vC.a; if (a < 0.003) discard;   // (its edge in hard steps, faded as a whole)   // (thinning away at its foot, where the ground would cut it off in a straight line)
      gl_FragColor = vec4(c * a, a * vCover); }`,
});
const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 4; over.add(pts);   // (drawn over the air and the storm: render/over.js)
let head = 0, lo = Infinity, hi = -1, wrapped = false;
const _c = new THREE.Color();
// One particle: p where (a Vector3), v its velocity, life seconds, size metres across, grav (m/s², below zero: rising),
// col a colour (hex or Color) times k (above 1 for the bloom), cover (1 covers, 0 adds light), drag (per second),
// grow (its size at the end, times), heat (how much it cools to red and dark), turb (eddies, m/s), soft (a puff, not a
// disc), wind (how much the wind carries it), flick (flickering), fade (the share of its life it takes to come in), near
// (seen close to the camera: dust at the hero's feet, a few metres off, where the glowing bits are faded out),
// glow (light and nothing else, so round and soft, where dust, smoke, flame and stone are in squares; whatever hides nothing,
// cover 0, is that unless told otherwise: the user, 22 Dec, of the Minotaur's embers, "little squares… I wanted to have it
// proper lights, like we did with fireflies")
export function spawn(p, v, { life = 1, size = 0.2, grav = 0, col = 0xffffff, k = 1, cover = 1, drag = 0, grow = 0, heat = 0, turb = 0, soft = 0, wind = 0, flick = 0, fade = 0.06, delay = 0, near = false, glow = cover === 0 } = {}) {
  const i = head; head = (head + 1) % N; if (head === 0) wrapped = true; lo = Math.min(lo, i); hi = Math.max(hi, i); EMIT.born++;
  A.p[i * 3] = p.x; A.p[i * 3 + 1] = p.y; A.p[i * 3 + 2] = p.z; A.v[i * 3] = v.x; A.v[i * 3 + 1] = v.y; A.v[i * 3 + 2] = v.z;
  A.a[i * 4] = EMIT.now + delay; A.a[i * 4 + 1] = life; A.a[i * 4 + 2] = size; A.a[i * 4 + 3] = grav;
  _c.set(col).multiplyScalar(k); A.c[i * 4] = _c.r; A.c[i * 4 + 1] = _c.g; A.c[i * 4 + 2] = _c.b; A.c[i * 4 + 3] = glow ? -1 : cover;
  A.b[i * 4] = drag; A.b[i * 4 + 1] = grow; A.b[i * 4 + 2] = heat; A.b[i * 4 + 3] = turb;
  A.d[i * 4] = near ? -Math.max(soft, 1e-3) : soft; A.d[i * 4 + 1] = wind; A.d[i * 4 + 2] = flick; A.d[i * 4 + 3] = fade;
}
// per frame: the clock, the wind, and what was written since the last frame sent to the card
// (the clock taken back by an hour and some every hour and some, each particle's birth with it, so their ages are just
// as they were: the card's float holds a clock of hours too coarsely for the smooth motion of a particle a second old)
const WRAP = 4096;
export function updateEmit(dt) {
  EMIT.now += dt; if (EMIT.now > WRAP) { EMIT.now -= WRAP; for (let i = 0; i < N; i++) A.a[i * 4] -= WRAP; lo = 0; hi = N - 1; wrapped = true; } U.uNow.value = EMIT.now; U.uWind.value.set(WIND.dir.x, 0, WIND.dir.y).multiplyScalar(WIND.speed); U.uScale.value = renderer.domElement.height / 2;
  U.uFogR.value.set(scene.fog?.near ?? 300, scene.fog?.far ?? 2400);
  if (hi < 0) return;
  for (const k of ['p', 'v', 'a', 'c', 'b', 'd']) { const at = attr[k], w = A[k + 'w']; at.clearUpdateRanges(); if (wrapped) at.addUpdateRange(0, N * w); else at.addUpdateRange(lo * w, (hi - lo + 1) * w); at.needsUpdate = true; }
  lo = Infinity; hi = -1; wrapped = false;
}
// little helpers for the effects: a random direction round the up axis (spread: how far it leans out), a random number
export const rr = (a, b) => a + Math.random() * (b - a);
export function dir(up = 1, out = 1) { const a = Math.random() * 6.2832; return new THREE.Vector3(Math.cos(a) * out * Math.random(), up * (0.3 + 0.7 * Math.random()), Math.sin(a) * out * Math.random()); }
