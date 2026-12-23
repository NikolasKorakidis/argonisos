// The bosses' presence and their end (trial.js). Two effects, each one draw of points whose every movement is worked out
// in the vertex shader (as the fireflies' and the rain's are), so the main thread only sets a few uniforms a frame:
// - aura: always about a living boss, bound to it as it moves. Round the Minotaur a dark dust swirls low about his
//   hooves, embers rise round him and his muzzle snorts smoke and sparks every few seconds; along the Chimera's long back
//   a thin smoke drifts off on the wind, with a few embers in it, and more fall from the goat's jaws, where its fire is
//   (Patch 37: few, so that its three faces, which tell you what is coming, are never behind them).
//   What has risen trails behind as the beast goes (uVel), so a charge leaves a wake.
// - dissolve: its body going to light, bit by bit (further down).
// And the sonic boom of its fall (boom), and the world's colour drained while it is struck (drain).
// The particles blend premultiplied, so dark smoke darkens what lies behind it while embers add light, in one
// draw; the embers are bright enough for the bloom to catch. Made at load and kept in the scene unseen, so their shaders
// are compiled with the rest (warmBossFx: main.js warmUp).
import * as THREE from 'three';
import { scene, over, renderer, camera } from './core.js';
import { AIR_GLSL, AIR_U, airy } from './over.js';
import { ATMO } from './atmosphere.js';
import { TEAR_GLSL } from './bossskin.js';
import { ring, addShake } from './fx.js';
import { grassU } from '../world/grass.js';
import { LIGHTNING } from '../world/lightning.js';
import { WIND } from '../world/wind.js';
import { spawn, rr, updateEmit } from './emit.js';
import { FX_TEXEL, FX_CELLS, FX_MIN_PX } from './pixfx.js';
import { updateBlows, blowsWarm } from './bossblows.js';
import { askLight } from './lights.js';
import { updateNova, endNova } from './nova.js';
import { smooth, seeded } from '../util/math.js';

export const BOSSFX = { aura: null, dissolves: 0, bits: 0, t: 0 };   // (for the tests: who the aura is on, how many bodies went and into how many bits, how long the last has been going)
const BLEND = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation };
const COMMON = `${AIR_GLSL}
  uniform float uScale; uniform vec2 uFogR; varying float vCells;
  // (a point size in pixels for s metres at view depth d)
  float px(float s, float d) { return clamp(s * projectionMatrix[1][1] * uScale / max(d, 0.1), 1.0, 300.0); }
  float fog(float d) { return 1.0 - smoothstep(uFogR.x, uFogR.y * 1.2, d); }`;
// (vC.rgb the colour, vC.a how opaque; soft: a puff fading to its edge (smoke, dust), else a disc with a soft rim (embers,
// ash, the body's bits); cover: how much it hides what's behind it, the rest of it adding light)
// (the smoke and dust in the effects' texels, render/pixfx.js, as the particles of the pool are: emit.js; the embers light, so smooth)
const FRAG = `varying vec4 vC; varying float vSoft, vCover, vCells;
  void main() { if (vCells < 0.5) { float g = length(gl_PointCoord - 0.5) * 2.0, l = (exp(-g * g * 20.0) + 0.22 * pow(max(1.0 - g, 0.0), 2.0)) * vC.a; if (g > 1.0 || l < 0.003) discard; gl_FragColor = vec4(vC.rgb * l, 0.0); return; }   // (an ember: a small round light, as the fireflies are)
    float r = vCells < 1.5 ? 0.0 : length((floor(gl_PointCoord * vCells) + 0.5) / vCells - 0.5) * 2.0; if (r > 1.0) discard;
    float a = mix(smoothstep(1.0, 0.6, r), pow(1.0 - r, 1.6), vSoft); a = (a > 0.62 ? 1.0 : a > 0.3 ? 0.6 : a > 0.08 ? 0.28 : 0.0) * vC.a; if (a < 0.003) discard;
    gl_FragColor = vec4(vC.rgb * a, a * vCover); }`;

// (the body going to light is light and nothing else: each bit a round, soft spark, not a square: the user, 22 Dec)
const FRAG_LIGHT = `varying vec4 vC;
  void main() { float r = length(gl_PointCoord - 0.5) * 2.0, a = (exp(-r * r * 7.0) + 0.25 * pow(max(1.0 - r, 0.0), 2.0)) * vC.a; if (r > 1.0 || a < 0.003) discard; gl_FragColor = vec4(vC.rgb * a, 0.0); }`;

// ---- the aura
const N = 1100;
const AURA_U = { uCenter: { value: new THREE.Vector3() }, uYaw: { value: 0 }, uVel: { value: new THREE.Vector3() }, uHead: { value: new THREE.Vector3() }, uTime: { value: 0 }, uAmount: { value: 0 },
  uKind: { value: 0 }, uH: { value: 10 }, uR: { value: 2.4 }, uBody: { value: new THREE.Vector2(-1, 1) }, uWind: { value: new THREE.Vector2(1, 0) }, uScale: { value: 400 }, uFogR: { value: new THREE.Vector2(300, 2400) }, ...AIR_U };
const auraGeo = (() => {
  const g = new THREE.BufferGeometry(), a = new Float32Array(N * 4), b = new Float32Array(N * 4), r = seeded(7);   // (Park–Miller: util/math.js)
  for (let i = 0; i < N * 4; i++) { a[i] = r(); b[i] = r(); }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(a, 4)); g.setAttribute('aSeed2', new THREE.BufferAttribute(b, 4)); return g;
})();
const auraMat = new THREE.ShaderMaterial({ uniforms: AURA_U, ...BLEND,
  vertexShader: `${COMMON}
    uniform vec3 uCenter, uVel, uHead; uniform float uYaw, uTime, uAmount, uKind, uH, uR; uniform vec2 uBody, uWind;
    attribute vec4 aSeed, aSeed2; varying vec4 vC; varying float vSoft, vCover;
    const float TAU = 6.2832;
    void main() {
      vC = vec4(0.0); vSoft = 0.0; vCover = 0.0; gl_PointSize = 0.0; gl_Position = vec4(0.0, 0.0, -2.0, 1.0);   // (hidden: behind the near plane)
      if (fract(aSeed.w * 7.31) > uAmount) return;                                                          // (thinning in as it comes, out as it dies)
      vec2 fw = vec2(sin(uYaw), cos(uYaw)), sd = vec2(cos(uYaw), -sin(uYaw));
      vec3 F = vec3(fw.x, 0.0, fw.y), Sd = vec3(sd.x, 0.0, sd.y), W = vec3(uWind.x, 0.0, uWind.y);
      float k = aSeed.x, L, u, age, size, alpha; vec3 p, col; float soft = 0.0, cover = 0.0;
      if (uKind < 0.5) {
        if (k < 0.5) {   // the Minotaur's dust, swirling low round his hooves, all one way, rising a little and spreading as it goes
          L = mix(3.0, 6.0, aSeed.y); u = fract(uTime / L + aSeed.z); age = u * L;
          float r = uR * (1.0 + 1.9 * aSeed2.x) * (1.0 + 0.35 * u), a = aSeed2.y * TAU + age * (0.55 + 0.35 * aSeed2.z);
          p = uCenter + vec3(cos(a) * r, 0.15 + u * (0.8 + 2.6 * aSeed2.w), sin(a) * r) + W * age * 0.15 - uVel * age * 0.7;
          col = mix(vec3(0.075, 0.06, 0.05), vec3(0.16, 0.12, 0.09), aSeed2.z); alpha = 0.55 * sin(3.1416 * u); size = (1.5 + 1.8 * aSeed2.x) * (0.6 + 0.7 * u); soft = 1.0; cover = 1.0;
        } else if (k < 0.88) {   // embers rising round him in a loose spiral, flickering
          L = mix(1.8, 3.8, aSeed.y); u = fract(uTime / L + aSeed.z); age = u * L;
          float r = uR * (0.55 + 1.3 * aSeed2.x), a = aSeed2.y * TAU + age * (0.9 + 0.7 * aSeed2.z);
          p = uCenter + vec3(cos(a) * r, u * uH * (0.45 + 0.75 * aSeed2.w), sin(a) * r) + W * age * 0.35 - uVel * age * 0.85;
          float fl = 0.55 + 0.45 * sin(uTime * (9.0 + 8.0 * aSeed2.z) + aSeed.w * 40.0);
          col = mix(vec3(1.0, 0.5, 0.12), vec3(0.85, 0.14, 0.03), u) * 6.5 * fl; alpha = smoothstep(0.0, 0.08, u) * (1.0 - smoothstep(0.55, 1.0, u)); size = 0.15 + 0.17 * aSeed2.x;
        } else {   // a snort every few seconds: smoke out of his muzzle, down and forward, with sparks in it
          float P = 4.5, cyc = floor(uTime / P); age = mod(uTime, P) - aSeed.z * 0.35; L = mix(1.2, 2.4, aSeed.y); if (age < 0.0 || age > L) return; u = age / L;
          vec3 dir = normalize(F * 1.0 + vec3(0.0, -0.35, 0.0) + (vec3(aSeed2.x, aSeed2.y, aSeed2.z) - 0.5) * 0.9 + Sd * (fract(cyc * 0.37) - 0.5) * 0.6);
          p = uHead + F * uR * 0.35 + dir * (3.5 + 3.0 * aSeed2.w) * (1.0 - exp(-age * 2.2)) / 2.2 + vec3(0.0, age * age * 0.6, 0.0) - uVel * age * 0.6;
          if (aSeed2.w < 0.72) { col = vec3(0.09, 0.08, 0.075); alpha = 0.5 * (1.0 - u) * smoothstep(0.0, 0.1, age); size = 0.35 + 1.4 * u; soft = 1.0; cover = 1.0; }
          else { col = vec3(1.0, 0.6, 0.2) * 6.0; alpha = (1.0 - u); size = 0.08; }
        }
      } else {
        float z0 = mix(uBody.x, uBody.y, aSeed2.x);
        if (k < 0.42) {   // the Chimera's smoke, off its back and carried away on the wind
          L = mix(3.0, 6.0, aSeed.y); u = fract(uTime / L + aSeed.z); age = u * L;
          vec3 b = uCenter + F * z0 + Sd * (aSeed2.y - 0.5) * uR * 0.8 + vec3(0.0, uH * (0.5 + 0.3 * aSeed2.w), 0.0);
          p = b + vec3(0.0, age * (0.9 + 0.8 * aSeed2.z), 0.0) + W * age * (0.8 + 0.5 * aSeed2.z) - uVel * age * 0.8;
          col = mix(vec3(0.05, 0.047, 0.045), vec3(0.1, 0.065, 0.045), (1.0 - u) * 0.6); alpha = 0.2 * sin(3.1416 * u); size = (1.4 + 1.8 * aSeed2.x) * (0.5 + 0.9 * u); soft = 1.0; cover = 1.0;
        } else if (k < 0.52) {   // a few embers in it, off its spine
          L = mix(1.4, 3.2, aSeed.y); u = fract(uTime / L + aSeed.z); age = u * L;
          float z = mix(uBody.x, uBody.y * 0.5, aSeed2.x);
          vec3 b = uCenter + F * z + Sd * (aSeed2.y - 0.5) * uR * 0.9 + vec3(0.0, uH * (0.6 + 0.2 * aSeed2.w), 0.0);
          p = b + vec3(0.0, age * (1.4 + 1.6 * aSeed2.z), 0.0) + W * age * 0.6 + vec3(sin(age * 3.0 + aSeed.w * 30.0), 0.0, cos(age * 2.6 + aSeed.w * 20.0)) * 0.5 - uVel * age * 0.9;
          float fl = 0.6 + 0.4 * sin(uTime * (11.0 + 9.0 * aSeed2.z) + aSeed.w * 50.0);
          col = mix(vec3(1.0, 0.62, 0.18), vec3(0.9, 0.2, 0.04), u) * 2.6 * fl; alpha = smoothstep(0.0, 0.1, u) * (1.0 - smoothstep(0.5, 1.0, u)); size = 0.06 + 0.07 * aSeed2.x;
        } else if (k < 0.58) {   // embers dripping from the goat's jaws
          L = mix(0.6, 1.3, aSeed.y); u = fract(uTime / L + aSeed.z); age = u * L;
          vec3 v = F * (0.4 + 1.2 * aSeed2.x) + Sd * (aSeed2.y - 0.5) * 1.2 + vec3(0.0, 0.8 * aSeed2.z, 0.0);
          p = uHead + F * 0.5 + v * age + vec3(0.0, -4.9 * age * age, 0.0) - uVel * age;
          col = mix(vec3(1.0, 0.85, 0.5), vec3(1.0, 0.35, 0.05), u) * 4.5; alpha = 1.0 - u; size = 0.06 + 0.05 * aSeed2.w;
        } else return;
      }
      vec4 mv = viewMatrix * vec4(p, 1.0); float d = -mv.z; if (d < 0.3) return;
      // (gone before they reach the lens: the boss camera is close, and a glowing fleck a metre or two away blooms into a disc)
      vC = vec4(col, alpha * fog(d) * air(p) * smoothstep(1.2, 4.5, d)); vSoft = soft; vCover = cover;
      gl_PointSize = px(size, d); vCells = max(1.0, min(min(floor(size * ${FX_TEXEL.toFixed(1)}), ${FX_CELLS.toFixed(1)}), floor(gl_PointSize / ${FX_MIN_PX.toFixed(1)}))); if (cover < 0.5) { vCells = 0.0; gl_PointSize = max(2.0, px(size * 2.6, d)); } gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: FRAG,
});
const aura = new THREE.Points(auraGeo, auraMat); aura.frustumCulled = false; aura.visible = false; aura.renderOrder = 4; over.add(aura);
// how the aura sits on each boss: its height and girth (from TYPES: h, r), its long body's span along its heading (the
// Chimera's: T.body) and the bone its snorts and sparks come from
const LOOK = { minotaur: { kind: 0, head: 'Head' }, chimera: { kind: 1, head: 'goatHead' } };
const A = { c: null, t: 0, k: 0, last: new THREE.Vector3(), vel: new THREE.Vector3(), head: new THREE.Vector3() };
// put the aura on a boss (null: none); it fades in over a second or so, and out over a couple once the boss is dead
export function bossAura(c) { if (A.c === c) return; A.c = c; A.k = 0; BOSSFX.aura = c?.type || null; if (c) { A.last.copy(c.pos); A.vel.set(0, 0, 0); } }
function updateAura(dt) {
  const c = A.c, L = c && LOOK[c.type]; if (!L) { aura.visible = false; return; }
  A.t += dt; A.k = c.dead || c.gone || c.stone ? Math.max(0, A.k - dt * (c.gone ? 2 : c.stone ? 1.1 : 0.45)) : Math.min(1, A.k + dt * 0.8);
  if (c.gone && A.k <= 0) { A.c = null; BOSSFX.aura = null; aura.visible = false; return; }
  aura.visible = A.k > 0.01; if (!aura.visible) return;
  const T = c.T, U = AURA_U;
  if (dt > 0) A.vel.lerp(new THREE.Vector3().subVectors(c.pos, A.last).divideScalar(dt).setY(0), Math.min(1, dt * 4)); A.last.copy(c.pos);
  const hp = c.body.point?.(L.head); if (hp) A.head.copy(hp); else A.head.copy(c.pos).setY(c.pos.y + T.h * 0.85);
  U.uCenter.value.copy(c.pos); U.uYaw.value = c.yaw; U.uVel.value.copy(A.vel); U.uHead.value.copy(A.head); U.uTime.value = A.t; U.uAmount.value = A.k;
  U.uKind.value = L.kind; U.uH.value = T.h; U.uR.value = T.r; if (T.body) U.uBody.value.set(T.body[0], T.body[1]); else U.uBody.value.set(-T.r, T.r);
  U.uWind.value.copy(WIND.dir).multiplyScalar(0.6 + WIND.speed * 0.35); U.uScale.value = renderer.domElement.height / 2; U.uFogR.value.set(scene.fog?.near ?? 300, scene.fog?.far ?? 2400);
}

// ---- the body going to light (the player, 19 Dec: "the body disintegrates into light, which is beautiful and epic, let's
// try to make it a little bit more beautiful, a little bit more epic"). Its surface is eaten away where it lies from where
// the last bolt struck, outward (bossskin.js tear), and every bit of it takes flight as its place goes (TEAR_GLSL, the same
// moment for both), fine as dust and burning gold. Three ways of going, woven through one another:
//   most of it is drawn in to a column over where it lay and spirals up it, faster as it climbs, opening out at the top;
//   some is taken by the wind, drifting off low in long eddies; and some is flung out, falls back as embers and settles on
//   the ground, where it glows and breathes a while before it goes out.
// A last pulse (uPulse: the moment of it) sends what is left of the column up into the sky.
const TEAR = { start: 0.1, ragged: 0.55, long: 10.5 };   // (seconds; long: how long after the wave has crossed it until the last ember is out)
const DIS_U = { uT: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector3() }, uSize: { value: 0.3 }, uGround: { value: 0 }, uPulse: { value: 1e3 }, uHigh: { value: 1 }, uTearC: { value: new THREE.Vector4(0, 0, 0, 1) }, uTearT: { value: new THREE.Vector3() }, uSoft: { value: 1 }, uHero: { value: new THREE.Vector4(0, 0, 0, 1e4) }, uStay: { value: 0 }, uScale: AURA_U.uScale, uFogR: AURA_U.uFogR, ...AIR_U };
const disMat = new THREE.ShaderMaterial({ uniforms: DIS_U, ...BLEND,
  vertexShader: `${COMMON} ${TEAR_GLSL}
    uniform float uT, uSize, uGround, uPulse, uHigh, uSoft, uStay; uniform vec4 uHero; uniform vec3 uCenter, uWind, uTearT; uniform vec4 uTearC;
    attribute vec4 aSeed; varying vec4 vC; varying float vSoft, vCover;
    void main() {
      vC = vec4(0.0); vSoft = 0.0; vCover = 0.0; gl_PointSize = 0.0; gl_Position = vec4(0.0, 0.0, -2.0, 1.0);
      float t = uT - tearAt(position, uTearC, uTearT, aSeed.w), kind = fract(aSeed.w * 37.7 + aSeed.x * 0.31); if (t < -0.12) return;   // (aSeed.w: how ragged its place in the wave; x, y, z: its own dice)
      vec3 p = position, gold = vec3(1.0, 0.6, 0.17), white = vec3(1.0, 0.9, 0.62), deep = vec3(0.95, 0.24, 0.05), col; float size = uSize * (0.55 + 0.9 * aSeed.y * aSeed.y), alpha, heat, e = max(t, 0.0), L, soft = 0.25;
      float tw = 0.72 + 0.28 * sin(uT * (7.0 + 9.0 * aSeed.y) + aSeed.x * 60.0);
      vec3 rel = position - uCenter; float rad = length(rel.xz), a0 = atan(rel.z, rel.x), lost = max(uT - uPulse, 0.0), over = 0.0; if (uStay > 0.5) lost = min(lost, 1.5);
      if (kind < 0.58) {          // up the column
        L = 4.0 + 2.2 * aSeed.x; if (uStay > 0.5) { over = max(e - L * 0.55, 0.0); e -= over; } else if (e > L + 1.5) return; float u = e / L, draw = 1.0 - exp(-e * (0.55 + 0.5 * aSeed.y));
        float own = step(0.72, aSeed.z), r1 = mix(1.5 + 0.5 * aSeed.z, 0.4 + 2.4 * aSeed.x, own) * uHigh, climb = (0.7 + 1.5 * aSeed.x) * e + 0.34 * e * e + lost * lost * (3.0 + 5.0 * aSeed.z), r = mix(rad, r1, draw) * (1.0 + 0.035 * climb) + 0.25 * sin(e * 1.9 + aSeed.x * 40.0);
        // (most of them gather into three strands wound about one another, wider apart the higher they go; the rest fly loose among them)
        float st = floor(aSeed.y * 3.0) * 2.0944 + 0.42 * climb - 0.5 * e + (fract(aSeed.y * 3.0) - 0.5) * (0.4 + 0.05 * climb), to = mod(st - a0 + 3.14159, 6.28318) - 3.14159;
        float a = mix(a0 + draw * to, a0 + (0.35 + 0.35 * aSeed.y) * e + 0.11 * e * e, own) + 0.5 * lost;
        p = uCenter + vec3(cos(a) * r, rel.y + climb * uHigh, sin(a) * r) + uWind * 0.02 * climb;
        heat = exp(-u * 1.3); alpha = smoothstep(-0.1, 0.06, t) * (1.0 - smoothstep(0.55, 1.0, u)) * (1.0 - smoothstep(0.5, 1.5, lost) * (1.0 - uStay)); size *= 1.0 - 0.35 * u;
      } else if (kind < 0.8) {    // on the wind
        L = 5.5 + 3.5 * aSeed.x; if (uStay > 0.5) { over = max(e - L * 0.5, 0.0); e -= over; } else if (e > L) return; float u = e / L, s = e * (0.5 + 0.5 * aSeed.z);
        p += vec3(rel.x, 0.0, rel.z) * 0.12 * e + uWind * (0.07 * e * e + 0.1 * e) * (0.5 + aSeed.x) + vec3(sin(s * 1.5 + aSeed.x * 31.0) + 0.5 * sin(s * 3.1 + aSeed.y * 12.0), 0.5 * sin(s * 1.2 + aSeed.y * 17.0), cos(s * 1.3 + aSeed.z * 23.0)) * 0.55 * min(e, 3.0);
        p.y = max(p.y + (0.25 + 0.7 * aSeed.z) * e, uGround + 0.1); heat = exp(-u * 2.0); alpha = smoothstep(-0.1, 0.1, t) * (1.0 - smoothstep(0.5, 1.0, u)) * 0.9; size *= 0.85;
      } else {                    // flung out, falling back, settling, and breathing there till they go out
        L = 6.0 + 4.0 * aSeed.x; if (uStay > 0.5) { over = max(e - L * 0.55, 0.0); e -= over; } else if (e > L) return; float u = e / L, a = a0 + (aSeed.y - 0.5) * 2.2, v = 1.2 + 4.2 * aSeed.z, dr = (1.0 - exp(-0.9 * e)) / 0.9;
        p += vec3(cos(a) * v, 0.0, sin(a) * v) * dr + uWind * 0.03 * e; float y = p.y + (3.4 + 3.0 * aSeed.y) * dr - 1.5 * e * e; p.y = max(y, uGround + 0.06);
        float down = smoothstep(0.4, 0.0, y - uGround); heat = exp(-u * 1.6) * mix(1.0, 0.55 + 0.45 * sin(uT * 2.6 + aSeed.x * 50.0), down); alpha = smoothstep(-0.1, 0.06, t) * (1.0 - smoothstep(0.6, 1.0, u)); size *= 1.05;
      }
      // (kept for the hero: none goes out. What has had its time wanders on, out and about, as though it were leaving; then all of
      // it, each bit at its own moment, turns and comes in to him in a closing spiral, and is gone into him: gather, below)
      float in1 = 0.0;
      if (uStay > 0.5) { p += vec3(sin(over * 0.9 + aSeed.x * 40.0), 0.45 * sin(over * 0.7 + aSeed.y * 30.0) + 0.12 * over, cos(over * 0.8 + aSeed.z * 40.0)) * min(over, 2.0) * 0.9 + vec3(cos(a0), 0.0, sin(a0)) * over * 0.7; heat = max(heat, 0.45);
        float g = clamp((uT - uHero.w - aSeed.z * 1.5) / 2.1, 0.0, 1.0); if (g >= 1.0) return; in1 = g * g * (3.0 - 2.0 * g);
        vec3 r = p - uHero.xyz; float w = 2.8 * in1 * (0.7 + 0.6 * aSeed.x), cw = cos(w), sw = sin(w); r.xz = mat2(cw, sw, -sw, cw) * r.xz; r.y += sin(in1 * 3.14159) * (aSeed.y - 0.3) * 2.5; p = uHero.xyz + r * pow(1.0 - in1, 1.25);
        alpha *= 1.0 - smoothstep(0.94, 1.0, g); heat = mix(heat, 1.0, in1); size *= 1.0 - 0.45 * in1; }
      col = mix(deep, gold, smoothstep(0.1, 0.5, heat)); col = mix(col, white, smoothstep(0.82, 1.0, heat) * 0.7); // (tens of thousands of them in so small a space add up to a white blaze with no shape in it: most are faint as dust, and one in nine burns)
      col *= mix(0.42 + 0.7 * heat, 2.2 + 3.6 * heat, step(0.89, fract(aSeed.w * 91.3 + aSeed.y))) * tw * uSoft;
      vec4 mv = viewMatrix * vec4(p, 1.0); float d = -mv.z; if (d < 0.2) return;
      vC = vec4(col, alpha * fog(d) * air(p) * smoothstep(1.2, 5.0, d)); vSoft = soft;   // (gone right by the lens, where a bit would fill the view; nothing of it covers: it is light)
      gl_PointSize = max(px(size * 1.5, d), 2.0); vCells = max(1.0, min(min(floor(size * ${FX_TEXEL.toFixed(1)}), ${FX_CELLS.toFixed(1)}), floor(gl_PointSize / ${FX_MIN_PX.toFixed(1)}))); gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: FRAG_LIGHT,
});
const dis = new THREE.Points(new THREE.BufferGeometry(), disMat); dis.frustumCulled = false; dis.visible = false; dis.renderOrder = 4; over.add(dis);
const D = { on: false, t: 0, end: 0, job: null, ready: null };
const _v = new THREE.Vector3();
// The bits got ready while the body lies there (n of them over its surface as it lies now, its skin worked out corner by
// corner), a share each frame so that no frame waits on it (dissolve finishes whatever is left). from: where the bolt strikes
function* sample(obj, from, n) {
  obj.updateMatrixWorld(true); const tris = [], parts = []; let total = 0, k = 0;   // (each triangle: its part, its three corners, its area so far)
  for (const o of (() => { const l = []; obj.traverse((m) => { if (m.isMesh && m.visible && m.geometry?.attributes.position) l.push(m); }); return l; })()) {
    const G = o.geometry, pos = G.attributes.position, nv = pos.count, P = new Float32Array(nv * 3);
    for (let i = 0; i < nv; i++) { _v.fromBufferAttribute(pos, i); if (o.isSkinnedMesh) o.applyBoneTransform(i, _v); _v.applyMatrix4(o.matrixWorld).toArray(P, i * 3); if (++k % 1500 === 0) yield; }
    parts.push(P); const idx = G.index ? G.index.array : null, m = idx ? idx.length : nv;
    for (let t = 0; t + 2 < m; t += 3) { const a = idx ? idx[t] : t, b = idx ? idx[t + 1] : t + 1, c = idx ? idx[t + 2] : t + 2;
      const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
      const ar = 0.5 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx); if (!(ar > 0)) continue; total += ar; tris.push(parts.length - 1, a, b, c, total); if (++k % 6000 === 0) yield; }
  }
  if (!total) return null;
  const pos = new Float32Array(n * 3), seed = new Float32Array(n * 4), ctr = new THREE.Vector3(), nt = tris.length / 5; let far = 0;
  for (let i = 0; i < n; i++) {
    const x = Math.random() * total; let lo = 0, hi = nt - 1; while (lo < hi) { const mid = (lo + hi) >> 1; if (tris[mid * 5 + 4] < x) lo = mid + 1; else hi = mid; }
    const P = parts[tris[lo * 5]], a = tris[lo * 5 + 1], b = tris[lo * 5 + 2], c = tris[lo * 5 + 3]; let r1 = Math.random(), r2 = Math.random(); if (r1 + r2 > 1) { r1 = 1 - r1; r2 = 1 - r2; } const r0 = 1 - r1 - r2;
    for (let q = 0; q < 3; q++) pos[i * 3 + q] = P[a * 3 + q] * r0 + P[b * 3 + q] * r1 + P[c * 3 + q] * r2;
    ctr.x += pos[i * 3]; ctr.y += pos[i * 3 + 1]; ctr.z += pos[i * 3 + 2]; far = Math.max(far, Math.hypot(pos[i * 3] - from.x, pos[i * 3 + 1] - from.y, pos[i * 3 + 2] - from.z));
    for (let q = 0; q < 4; q++) seed[i * 4 + q] = Math.random(); if (i % 1200 === 1199) yield;
  }
  ctr.divideScalar(n); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  return { g, total, ctr, far, n, pos };
}
export function readyBits(obj, from, n = 26000) { D.job = sample(obj, from.clone(), n); D.ready = null; }
// The body (a creature's, models.js: skin its own uniforms, bossskin.js) goes to light, the wave of it taking spread
// seconds to cross it from where the bolt struck (from); ground: the height of the ground it lies on. Returns how many bits.
export function dissolve(obj, from, { n = 26000, spread = 2.6, ground = from.y, skin = null } = {}) {
  D.job ||= D.ready ? null : sample(obj, from.clone(), n); while (D.job) { const r = D.job.next(); if (r.done) { D.ready = r.value; D.job = null; } }
  const R = D.ready; D.ready = null; if (!R) return 0;
  dis.geometry.dispose(); dis.geometry = R.g; dis.visible = true; const U = DIS_U, high = Math.sqrt(R.total) / 11;   // (about 1 for the Minotaur)
  U.uSize.value = Math.sqrt(R.total / R.n) * 0.95; U.uCenter.value.copy(R.ctr); U.uT.value = 0; U.uStay.value = 0; U.uHero.value.w = 1e4; U.uGround.value = ground; U.uHigh.value = Math.min(1.6, Math.max(0.7, high)); U.uSoft.value = LIGHTNING.soft ? 0.6 : 1;
  U.uTearC.value.set(from.x, from.y, from.z, R.far); U.uTearT.value.set(TEAR.start, spread, TEAR.ragged); U.uPulse.value = TEAR.start + spread + 1.5;
  U.uWind.value.set(WIND.dir.x, 0, WIND.dir.y).multiplyScalar(Math.max(2.2, WIND.speed * 0.8));
  if (skin) { skin.uTearC.value.copy(U.uTearC.value); skin.uTearT.value.copy(U.uTearT.value); skin.uTear.value = 0; }
  D.on = true; D.t = 0; D.spread = spread; D.pulsed = false; D.skin = skin; D.gone = TEAR.start + spread + TEAR.ragged; D.end = D.gone + TEAR.long; D.at = R.ctr.clone(); D.ground = ground; D.r = Math.sqrt(R.total) * 0.3; BOSSFX.dissolves++; BOSSFX.bits = R.n;
  // (and off each part as it goes, from the pool: a breath of golden haze, and sparks shot up out of it)
  const { pos } = R, t0 = (j) => TEAR.start + spread * Math.min(1, Math.hypot(pos[j * 3] - from.x, pos[j * 3 + 1] - from.y, pos[j * 3 + 2] - from.z) / R.far) ** 0.85 + Math.random() * 0.4;
  for (let i = 0; i < 520; i++) { const j = Math.floor(Math.random() * R.n), p = _v.fromArray(pos, j * 3), d = t0(j);
    if (i < 110) spawn(p, new THREE.Vector3(rr(-0.4, 0.4), rr(0.6, 1.6), rr(-0.4, 0.4)), { life: rr(3, 5.5), size: rr(1.6, 3.2), col: 0xffa040, k: 0.055 * U.uSoft.value, cover: 0, grav: -0.25, drag: 0.4, grow: 1.8, soft: 1, wind: 0.25, turb: 0.5, fade: 0.3, delay: d });
    else spawn(p, new THREE.Vector3(rr(-1.2, 1.2), rr(2, 7), rr(-1.2, 1.2)), { life: rr(1.6, 4), size: rr(0.05, 0.11), col: 0xffc870, k: 4.5, cover: 0, grav: -0.3, drag: 0.7, heat: 0.6, turb: 1.2, wind: 0.2, flick: 0.6, delay: d }); }
  return R.n;
}
function updateDissolve(dt) {
  if (D.job && !D.on) { const t0 = performance.now(); while (D.job && performance.now() - t0 < 1.5) { const r = D.job.next(); if (r.done) { D.ready = r.value; D.job = null; } } }   // (a millisecond and a half of it a frame)
  if (!D.on) return; D.t += dt; BOSSFX.t = D.t; DIS_U.uT.value = D.t; if (D.skin) D.skin.uTear.value = D.t; const P = DIS_U.uPulse.value;
  const rise = Math.min(1, D.t / 0.6), left = 1 - smooth(P - 0.3, P + 1.6, D.t), low = 1 - smooth(0.55, 1, D.t / D.end), k = soft();
  if (left > 0.01) askLight(D.at.clone().setY(D.at.y + Math.min(6, D.t * 1.4)), 70 * k * rise * left * (0.88 + 0.12 * Math.sin(D.t * 11)), 24 + D.r * 4, 0xffb050, undefined, false);   // (its light on the ground and the ruin round it)
  else if (low > 0.01) askLight(D.at.clone().setY(D.ground + 0.8), 9 * k * low * (0.85 + 0.15 * Math.sin(D.t * 3)), 14, 0xff8a3a, undefined, false);   // (and the embers' that settled)
  haloAt(D.at.clone().setY(D.at.y + Math.min(5, D.t)), (7 + D.r * 1.6) * (1 + 0.25 * Math.max(0, D.t - P)), 0.2 * k * rise * left);
  if (!D.pulsed && D.t > P) { D.pulsed = true; pulse(D.at.clone().setY(D.ground)); }
  if (D.t > D.end && !DIS_U.uStay.value) { D.on = false; D.skin = null; dis.visible = false; dis.geometry.dispose(); dis.geometry = new THREE.BufferGeometry(); }
}
// The light kept, for the hero (game/ascend.js; the user, 21 Dec: "all these shiny things… fly around like they're going away,
// and then they all come together inside my hero"): stay() from as soon as he is taken up, so none of it goes out; then
// gather(p) each frame while it comes in to him (p his heart), from when it was first asked. untilPulse: seconds until the last
// pulse sends it up (null: no light here). taken(): all of it in him
export const untilPulse = () => (D.on ? DIS_U.uPulse.value - D.t : null);
export function stay() { if (D.on) DIS_U.uStay.value = 1; }
export function gather(p) { const H = DIS_U.uHero.value; if (H.w > 9e3) H.w = D.t; H.set(p.x, p.y, p.z, H.w); }
export function taken() { if (!D.on) return; D.on = false; D.skin = null; dis.visible = false; dis.geometry.dispose(); dis.geometry = new THREE.BufferGeometry(); }
export const dissolving = () => D.on;
// whether the light has cleared from where it lay: the last pulse gone up (trial.js: what it leaves is there to be taken)
export const cleared = () => !D.on || D.t > DIS_U.uPulse.value + 0.35;
// let go at once (the fight taken away: the arena's reset, trial.js)
export function endBits() { D.job = null; D.ready = null; if (D.on) { D.on = false; D.skin = null; dis.visible = false; } B.on = false; endNova(); ATMO.boomK.value.x = 0; grassU.uShock.value.w = 0; dome.visible = false; DRAIN.want = 0; }
// the last pulse: a ring of light out along the ground, and a rush of motes straight up after the rest
function pulse(at) {
  const k = soft(); ring(at, { reach: 22, time: 1.1, k: 0.55 * k, color: 0xffc060 }); flare(at.clone().setY(at.y + 4), 12, 0.7 * k, 0.5); addShake(0.12);
  for (let i = 0; i < 260; i++) { const a = Math.random() * 6.283, r = 2.6 * Math.sqrt(Math.random()); spawn(_v.set(at.x + Math.cos(a) * r, at.y + rr(0.2, 5), at.z + Math.sin(a) * r), new THREE.Vector3(Math.cos(a) * rr(-0.4, 0.8), rr(9, 26), Math.sin(a) * rr(-0.4, 0.8)), { life: rr(1.4, 3), size: rr(0.06, 0.14), col: i % 4 ? 0xffc060 : 0xfff0c8, k: 5 * k, cover: 0, grav: -0.5, drag: 0.6, heat: 0.4, turb: 0.8, flick: 0.5, wind: 0.1 }); }
}

// ---- a soft round glow in the air (its heart burning, the last pulse), turned to the eye: one standing (haloAt, asked for
// each frame) and one that flares and fades (flare)
const haloTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [s, a] of [[0, 1], [0.12, 0.62], [0.3, 0.27], [0.55, 0.08], [0.8, 0.015], [1, 0]]) g.addColorStop(s, `rgba(255,255,255,${a})`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c);  return t; })();   // (smooth: it is light)
const HALO = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), airy(new THREE.MeshBasicMaterial({ map: haloTex, color: new THREE.Color(1.0, 0.66, 0.28), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }))); m.visible = false; m.frustumCulled = false; m.renderOrder = 3; over.add(m); return m; });
let haloK = 0, heroK = 0, flareT = null;
export function haloAt(p, r, k) { const m = HALO[0]; m.position.copy(p); m.scale.setScalar(r); m.material.opacity = k; haloK = k; }
export function haloHero(p, r, k) { const m = HALO[2]; m.position.copy(p); m.scale.setScalar(r); m.material.opacity = k * soft(); heroK = k; }   // (the light in the hero: game/ascend.js)
export function flare(p, r, k, secs) { flareT = { t: 0, secs, k }; HALO[1].position.copy(p); HALO[1].scale.setScalar(r); }
function updateHalos(dt) {
  HALO[0].visible = haloK > 0.003; haloK = 0; HALO[2].visible = heroK > 0.003; heroK = 0; if (flareT) { flareT.t += dt; const u = flareT.t / flareT.secs; HALO[1].material.opacity = u < 1 ? flareT.k * (1 - u) ** 2 : 0; if (u >= 1) flareT = null; } HALO[1].visible = !!flareT;
  for (const m of HALO) if (m.visible) m.quaternion.copy(camera.quaternion);
}

// ---- the sonic boom (the player, 19 Dec: "there's an explosion, like a sonic boom"): a shell of squeezed air racing out
// from where the beast fell, its rim faintly lit and bending what is seen through it (atmosphere.js boom), the grass laid
// flat as its foot goes over (grass.js uShock)
const domeMat = new THREE.ShaderMaterial({ uniforms: { uK: { value: 0 }, uCol: { value: new THREE.Color(1, 0.93, 0.8) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: 'varying vec3 vN, vV; varying float vY; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * position); vV = cameraPosition - w.xyz; vY = position.y; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: 'uniform float uK; uniform vec3 uCol; varying vec3 vN, vV; varying float vY; void main() { float d = length(vV), f = 1.0 - abs(dot(normalize(vN), vV / max(d, 1e-3))); float a = (pow(f, 5.0) * 0.55 + pow(f, 2.0) * 0.05 + 0.008) * uK * smoothstep(2.0, 9.0, d); a += uK * 0.12 * exp(-max(vY, 0.0) * 14.0) * smoothstep(2.0, 12.0, d); gl_FragColor = vec4(uCol * a, 1.0); }' });
const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 24, 0, Math.PI * 2, 0, Math.PI * 0.56), domeMat); dome.visible = false; dome.frustumCulled = false; dome.renderOrder = 6; over.add(dome);
const B = { on: false, t: 0, at: new THREE.Vector3(), reach: 70, secs: 1.5, k: 1 }, _p = new THREE.Vector3();
export function boom(at, { reach = 75, secs = 1.5, k = 1 } = {}) { B.on = true; B.t = 0; B.at.copy(at); B.reach = reach; B.secs = secs; B.k = k * soft(); BOSSFX.booms = (BOSSFX.booms || 0) + 1; }
function updateBoom(dt) {
  const D0 = DRAIN; D0.k += (D0.want - D0.k) * Math.min(1, dt * D0.rate); if (D0.k < 0.002 && !D0.want) D0.k = 0; ATMO.drain.value = D0.k;
  if (!B.on) return; B.t += dt; const u = Math.min(1, B.t / B.secs), R = 1.5 + B.reach * (1 - (1 - u) ** 1.7), fade = (1 - u) ** 1.4;
  dome.visible = u < 1; dome.position.copy(B.at); dome.scale.setScalar(R); domeMat.uniforms.uK.value = 1.6 * B.k * fade;
  ATMO.boom.value.set(B.at.x, B.at.y, B.at.z, R); ATMO.boomK.value.set(u < 1 ? B.k * fade * Math.min(1, B.t * 12) : 0, 1.2 + R * 0.07);
  _p.copy(B.at).project(camera); if (_p.z > 1) { _p.x = -_p.x; _p.y = -_p.y; } ATMO.boomUV.value.set(_p.x * 0.5 + 0.5, _p.y * 0.5 + 0.5);
  grassU.uShock.value.set(B.at.x, B.at.z, R, u < 1 ? Math.min(1, fade * 1.6) : 0); if (u >= 1) B.on = false;
}
// the world's colour drained (0 none, 1 all but what burns gold), coming and going at rate a second (trial.js)
const DRAIN = { k: 0, want: 0, rate: 3 };
export function drain(want, rate = 3) { DRAIN.want = want; DRAIN.rate = rate; }
const soft = () => (LIGHTNING.soft ? 0.5 : 1);   // (Reduce flashing: settings.js)
// per frame (trial.js, even while a menu is open, as a boss's coming is)
export function updateBossFx(dt) { updateAura(dt); updateDissolve(dt); updateHalos(dt); updateBoom(dt); updateNova(dt); updateEmit(dt); updateBlows(dt); }
// stand-ins of both, for the loading screen to compile (main.js warmUp)
export function warmBossFx(w) { w.add(...blowsWarm()); }   // (and the blows' particles and marks: emit.js, bossblows.js)
