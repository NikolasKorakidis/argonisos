// Light on the ground (the user, 22 Dec, of the circles under a boss's loot and round its blows: "this is looking super
// cheap. I want to make that awesome"). They were flat rings and discs hung over the grass; now each is laid on whatever is
// really there: for every pixel in its reach the picture's depth says which point of the ground, a stone or a blade of
// grass it shows, and the light is worked out at that point and brightens what is seen there (its own colours, times the
// light) with a little of the light's colour laid over. So it follows the slope, runs up the grass and shows the ground's grain.
// Kinds:
//   wave   a blow's front racing out: a thin white-hot edge, torn and uneven, a tail of streaks burning out behind it
//   reach  how far something is about to go: threads of light drawn in from its edge to its middle
//   heat   where a blow or a bolt will land: the ground cracking open from the middle out, embers in the cracks. In texels,
//          as every mark on the ground is; the others are light and smooth
//   shade  where a thrown rock will land: its shadow gathering
//   pool   what lies here is for you: a soft pool of light, slow rays turning in it (beacon.js)
// Drawn in a pass of their own, after the air and before what glows in it (over.js), only while one is live. On Low there
// is no depth to read: the same light is laid on a flat sheet.
import * as THREE from 'three';
import { Pass } from '../../vendor/three/jsm/postprocessing/Pass.js';
import { renderer, over, camera, composer, GFX } from './core.js';
import { AIR_GLSL, AIR_U, OVER } from './over.js';
import { ATMO } from './atmosphere.js';
import { heightAt } from '../world/gen.js';

export const GROUND = { live: 0, drawn: 0 };   // (for the tests)
const KIND = { wave: 0, reach: 1, heat: 2, shade: 3, pool: 4 }, own = new THREE.Scene(), LIGHTS = [], CLOCK = { value: 0 };
const VERT = `uniform vec3 uAt; uniform float uFlat; varying vec3 vW; varying vec4 vC;
  void main() { vec4 w = modelMatrix * vec4(position, 1.0); if (uFlat > 0.5) w.y = uAt.y + 0.16; vW = w.xyz; vC = projectionMatrix * viewMatrix * w; gl_Position = vC; }`;
const FRAG = `uniform sampler2D tDepth; uniform mat4 projInv, camWorld; uniform vec3 uAt, uCol; uniform vec2 uSlope; uniform float uKind, uR, uT, uK, uSeed, uClock, uFlat; varying vec3 vW; varying vec4 vC; ${AIR_GLSL}
  float h3(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
  vec2 h22(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
  // (how far a point is from the nearest crack between plates of dried earth)
  float crack(vec2 p) { vec2 i = floor(p), f = fract(p), mg, mr; float md = 8.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), r = g + h22(i + g) - f; float d = dot(r, r); if (d < md) { md = d; mr = r; mg = g; } }
    md = 8.0; for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 g = mg + vec2(float(x), float(y)), r = g + h22(i + g) - f; if (dot(mr - r, mr - r) > 1e-4) md = min(md, dot(0.5 * (mr + r), normalize(r - mr))); } return md; }
  void main() {
    vec3 p = vW; if (uFlat < 0.5) { vec2 uv = vC.xy / vC.w * 0.5 + 0.5; float d = textureLod(tDepth, uv, 0.0).x; if (d > 0.99999) discard; vec4 v = projInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); p = (camWorld * vec4(v.xyz / v.w, 1.0)).xyz; }
    if (uKind > 1.5 && uKind < 2.5) p = (floor(p * 13.0) + 0.5) / 13.0;
    vec3 q = p - uAt; float r = length(q.xz), up = q.y - dot(uSlope, q.xz); vec2 e = q.xz / max(r, 1e-3);
    float low = uFlat > 0.5 ? 1.0 : smoothstep(1.7 + 0.1 * r, 0.3 + 0.03 * r, abs(up)); if (low < 0.004) discard;   // (it lies on the ground: a tree by it is lit at its foot only)
    float w1 = n3(vec3(e * 2.3, uSeed)) - 0.5, w2 = n3(vec3(e * 8.0, uSeed + uT * 2.0)) - 0.5, b = 0.0, hot = 0.0, dark = 0.0;
    if (uKind < 0.5) {
      float R = uR * (1.0 + 0.12 * w1) + w2 * (0.35 + 0.05 * uR), d = r - R, s = n3(vec3(e * 15.0, r * 0.2 - uClock * 1.4)) * 0.6 + n3(vec3(e * 37.0, r * 0.33 + uSeed)) * 0.4;
      float edge = d > 0.0 ? exp(-d * d / 0.05) : exp(d / (0.22 + 0.012 * uR)), tail = d > 0.0 ? 0.0 : exp(d / (0.7 + 0.2 * uR)); s = smoothstep(0.38 + 0.22 * uT, 0.82, s);
      b = (edge * (0.35 + 1.0 * s) + tail * s * 0.55) * smoothstep(0.0, 0.3, r / max(uR, 0.1)); hot = edge * edge * (0.25 + 0.5 * s); }
    else if (uKind < 1.5) {
      float R = uR * (1.0 + 0.05 * w1), k = r / R, s = smoothstep(0.42, 0.85, n3(vec3(e * 13.0, r * 0.7 + uClock * 2.6)) * 0.65 + n3(vec3(e * 31.0, r * 1.1 + uClock * 3.4)) * 0.35);
      b = (smoothstep(0.35, 1.0, k) * s * 0.9 + exp(-pow((r - R) / 0.3, 2.0)) * (0.3 + 0.5 * s)) * (1.0 - smoothstep(1.0, 1.0 + 0.5 / R, k)); hot = b * 0.3; }
    else if (uKind < 2.5) {
      float R = uR * (1.0 + 0.1 * w1) + w2 * 0.35, k = r / R, g = n3(vec3(q.xz * 1.3, uSeed)), open = smoothstep(-0.12, 0.25, uT * 1.3 - k + (g - 0.5) * 0.35) * (1.0 - smoothstep(0.93, 1.0, k)); if (open < 0.003) discard;
      float c = crack(q.xz * 1.05 + uSeed), wide = 0.03 + 0.1 * uT * (1.0 - 0.55 * k), line = smoothstep(wide, wide * 0.25, c), breath = 0.8 + 0.2 * sin(uClock * 7.0 + g * 9.0);
      b = open * (line * 1.25 * breath + 0.16 * uT * smoothstep(0.4, 0.8, g) + 0.5 * exp(-pow((k - 0.94) / 0.05, 2.0)) * smoothstep(0.35, 0.65, n3(vec3(q.xz * 2.6, uClock * 1.5)))); hot = open * smoothstep(wide * 0.4, 0.0, c) * uT * (0.55 - k * 0.4); dark = open * (0.5 + 0.3 * uT) * (1.0 - 0.6 * line); b = floor(b * 7.0 + 0.5) / 7.0; }
    else if (uKind < 3.5) { dark = 0.72 * smoothstep(1.0, 0.25, r / (uR * (1.0 + 0.12 * w1)) + 0.1 * w2); }
    else {
      float t = uClock * 0.16, k = clamp(r / uR, 0.0, 1.0); vec2 e1 = vec2(e.x * cos(t) - e.y * sin(t), e.x * sin(t) + e.y * cos(t)), e2 = vec2(e.x * cos(t * 0.7) + e.y * sin(t * 0.7), -e.x * sin(t * 0.7) + e.y * cos(t * 0.7));
      float ray = n3(vec3(e1 * 4.5, uClock * 0.12)) * n3(vec3(e2 * 7.0, 9.0 - uClock * 0.17)), fall = (1.0 - k) * (1.0 - k); ray = smoothstep(0.14, 0.5, ray);
      b = fall * (0.4 + 0.12 * sin(uClock * 1.3)) + fall * ray * 1.1 * smoothstep(0.02, 0.2, k) + 0.35 * (1.0 - k) * ray * ray; hot = fall * fall * 0.5; }
    float a = air(p) * low * uK; b *= a; dark *= a; if (b + dark < 0.003) discard;
    vec3 c = mix(uCol * mix(vec3(0.75, 0.4, 0.25), vec3(1.0), smoothstep(0.0, 0.5, b)), vec3(1.0, 0.95, 0.84), clamp(hot, 0.0, 0.85));
    bool heat = uKind > 1.5 && uKind < 2.5; gl_FragColor = vec4(c * b * (heat ? 1.7 : 0.75), (1.0 + b * (heat ? 0.3 : 1.5)) * (1.0 - dark)); }`;   // (the light's colour laid over; and by how much what is seen there is brightened, or darkened)
const box = new THREE.BoxGeometry(2, 1, 2);
// kind: above. Unseen until show(). What moves it sets its numbers: r how wide (m), t how far on it is (0 to 1), k how strong
export function groundLight(kind, color = 0xffd070) {
  const U = { ...AIR_U, tDepth: ATMO.tDepth, projInv: ATMO.projInv, camWorld: ATMO.camWorld, uClock: CLOCK, uAt: { value: new THREE.Vector3() }, uCol: { value: new THREE.Color(color) }, uSlope: { value: new THREE.Vector2() }, uKind: { value: 0 }, uR: { value: 1 }, uT: { value: 0 }, uK: { value: 0 }, uSeed: { value: 0 }, uFlat: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide, transparent: true, depthWrite: false, depthTest: false, toneMapped: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  const m = new THREE.Mesh(box, mat); m.visible = false; m.frustumCulled = false; m.renderOrder = 4; own.add(m);
  const was = new THREE.Vector3(1e9, 0, 0);
  const L = { m, U, on: false, when: null, t0: 0, color: U.uCol.value,
    // at: its middle, on the ground; far: the widest it will be, which the slope is taken over
    show(k, at, far = 6) { U.uKind.value = KIND[k]; U.uSeed.value = Math.random() * 60; this.on = true; this.t0 = performance.now(); this.move(at, far); return this; },
    // (what moves it may also write its place straight into uAt: the slope is taken again once it is a pace off)
    lie() { const at = U.uAt.value; if (Math.hypot(at.x - was.x, at.z - was.z) > 0.8) this.move(at, this.far); },
    move(at, far = 6) { this.far = far; was.copy(at); const s = Math.min(6, Math.max(1, far * 0.5)), h = (x, z) => heightAt(at.x + x, at.z + z); U.uAt.value.copy(at); U.uSlope.value.set(h(s, 0) - h(-s, 0), h(0, s) - h(0, -s)).divideScalar(2 * s).clampScalar(-0.7, 0.7); },
    set(r, t, k) { U.uR.value = Math.max(0.05, r); U.uT.value = t; U.uK.value = k; }, hide() { this.on = false; U.uK.value = 0; } };
  LIGHTS.push(L); return L;
}
// each frame: which are live, and the box each is worked out in (a little wider than it is, and as tall as the ground may rise in it)
export function updateGroundLights(dt) {
  CLOCK.value += dt; GROUND.live = 0; const flat = !GFX.post;
  for (const L of LIGHTS) {
    const { m, U } = L, v = L.on && U.uK.value > 0.003 && (!L.when || L.when()); m.visible = v; if (!v) continue; GROUND.live++; L.lie();
    if ((U.uFlat.value > 0.5) !== flat) { U.uFlat.value = flat ? 1 : 0; m.material.depthTest = flat; (flat ? over : own).add(m); }
    const r = U.uR.value * 1.25 + 1.2; m.position.copy(U.uAt.value); m.scale.set(r, flat ? 0.01 : 6 + r * 1.5, r);
  }
}
class GroundPass extends Pass {
  constructor() { super(); this.needsSwap = false; }
  render(renderer, _w, frame) {
    if (!GROUND.live) return; GROUND.drawn++; const c = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(frame); renderer.render(own, camera); renderer.autoClear = c;
  }
}
composer.insertPass(new GroundPass(), composer.passes.indexOf(OVER.pass));
// its one shader made and drawn once, of nothing, before play (main.js warmUp): it stalled the first blow that threw a wave
export function warmGround(draw) { const { m } = LIGHTS[0] || groundLight('wave'), v = m.visible, s = m.parent; m.visible = true; renderer.compile(s, camera); if (draw && s === own) renderer.render(own, camera); m.visible = v; }
