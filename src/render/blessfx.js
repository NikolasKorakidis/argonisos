// Zeus's Blessing seen (the user, 21 Dec: "the beam of light from Zeus blessing, that every time it's available, there at
// the blessing, and to be up to the sky… when I take it, a few thunders hit me, give me the power, and then I have a nice
// beautiful aura around me as long as the blessing is. Very subtle, very gentle"). Three things, all in squares:
//   the pillar: a shaft of light from the temple's altar up into the sky while the day's blessing waits there (trial.js
//     blessReady), one strip turned to face the eye, its squares growing with height so a shaft a few hundred metres
//     tall is a few hundred squares; going out over a few seconds once it is taken, back with the next day;
//   the bolts: STRIKES of Zeus's own lightning down onto you as he answers, a fraction of a second apart (blessStrike);
//   the aura: while the blessing lasts, a few gold motes drifting up round you, and a faint glint now and then (updateBless).
// The pillar is drawn over the air (render/over.js) and thins in the mist; the motes are the GPU pool's (emit.js).
import * as THREE from 'three';
import { over } from './core.js';
import { AIR_GLSL, AIR_U } from './over.js';
import { spawn, rr } from './emit.js';
import { askLight } from './lights.js';
import { strike } from '../world/lightning.js';
import { behindWall } from '../world/stormwall.js';

const HIGH = 460, WIDE = 3, STRIKES = 3, GAP = 0.42, AURA = 10;   // (HIGH, WIDE: the pillar's height and its core's width, m; AURA: motes a second)
export const BLESS = { k: 0, struck: 0, motes: 0 };   // (for the tests)
const U = { uT: { value: 0 }, uK: { value: 0 }, ...AIR_U };
const mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, toneMapped: false, fog: false,   // (premultiplied: it adds its light and also covers a little of what is behind, or against a bright sky by day it was all but gone)
  vertexShader: `${AIR_GLSL} varying vec2 vL; varying float vAir; void main() { vL = position.xy; vec4 w = modelMatrix * vec4(position, 1.0); vAir = air(w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform float uT, uK; varying vec2 vL; varying float vAir;
    float bH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    void main() {
      // (its squares: a quarter metre at its foot, doubling every so far up, so the far top isn't a haze of tiny ones)
      float band = floor(log2(1.0 + vL.y / 18.0)), cell = 0.24 * exp2(band); vec2 c = (floor(vL / cell) + 0.5) * cell;
      float x = abs(c.x) / ${WIDE.toFixed(1)}, core = exp(-x * x * 4.5), halo = exp(-x * x * 0.55) * 0.3;
      float foot = smoothstep(0.0, 2.2, c.y), top = 1.0 - smoothstep(${(HIGH * 0.45).toFixed(1)}, ${HIGH.toFixed(1)}, c.y);
      float rise = 0.8 + 0.2 * sin(c.y * 0.42 - uT * 2.6) + 0.12 * step(0.86, bH(floor(c / cell) + floor(uT * 7.0)));   // (light running up it, and a square here and there flickering)
      float b = (core * 0.95 + halo) * foot * top * rise * uK * vAir; b = floor(b * 6.0 + 0.5) / 6.0; if (b < 0.02) discard;   // (its brightness in steps)
      gl_FragColor = vec4(mix(vec3(1.0, 0.62, 0.18), vec3(1.0, 0.93, 0.74), core * core * core) * b * 1.5, b * 0.6); }` });
const beam = new THREE.Mesh(new THREE.PlaneGeometry(WIDE * 5, HIGH, 1, 1).translate(0, HIGH / 2, 0), mat); beam.visible = false; beam.frustumCulled = false; beam.renderOrder = 5; over.add(beam);
const B = { at: null, want: 0, t: 0, bolts: [], next: 0 }, _p = new THREE.Vector3(), _v = new THREE.Vector3(), _s = new THREE.Vector3();

// where the altar stands (trial.js, once its place is known)
export function altarBeam(at) { B.at = at.clone(); beam.position.copy(at); }
// Zeus's bolts down onto at (the hero, as he answers the prayer); then done()
export function blessStrike(at, done) { B.bolts = Array.from({ length: STRIKES }, (_, i) => ({ t: 0.15 + i * GAP + rr(-0.06, 0.06), i })); B.at2 = at; B.done = done; B.t = 0; }

// per frame: ready, the day's blessing waiting at the altar; P the player (blessed: the blessing on him); cam the camera
export function updateBless(dt, { ready, P, blessed, cam }) {
  B.t += dt; U.uT.value += dt;
  BLESS.k += ((ready ? 1 : 0) - BLESS.k) * Math.min(1, dt * (ready ? 0.8 : 0.45)); const clear = B.at && cam ? 1 - behindWall(cam, B.at) : 1;
  beam.visible = !!B.at && BLESS.k > 0.01 && clear > 0.01; U.uK.value = BLESS.k * clear;
  if (beam.visible) { beam.rotation.y = Math.atan2(cam.x - B.at.x, cam.z - B.at.z); beam.scale.x = Math.min(5, Math.max(1, Math.hypot(cam.x - B.at.x, cam.z - B.at.z) / 40));   // (wider from afar, so it reads across the meadows)
    // (motes rising off the altar into it, when you are near enough to see them)
    if (cam.distanceToSquared(B.at) < 150 * 150 && Math.random() < dt * 10 * BLESS.k) { const a = Math.random() * 6.283, r = rr(0.2, 1.2); _p.set(B.at.x + Math.cos(a) * r, B.at.y + rr(0.2, 1.4), B.at.z + Math.sin(a) * r); spawn(_p, _v.set(0, rr(1.2, 2.6), 0), { life: rr(2, 3.5), size: rr(0.05, 0.1), col: 0xffd47a, k: 2.4, cover: 0, flick: 0.4, turb: 0.25, near: true, fade: 0.15 }); } }
  // (the bolts as he answers: each down onto you, a flash of white round you and the light on you)
  for (let i = B.bolts.length - 1; i >= 0; i--) { const b = B.bolts[i]; if (B.t < b.t) continue; B.bolts.splice(i, 1); BLESS.struck++;
    const g = _s.copy(P.pos), a = Math.random() * 6.283; strike({ at: new THREE.Vector3(g.x + Math.cos(a) * 30, g.y + 220, g.z + Math.sin(a) * 30), ground: g.clone(), kind: 'zeus', big: 0.7, light: 0.8, hit: 0.05, impact: false });   // (no scorch nor smoke: a blessing, not a blow)
    setTimeout(() => { for (let j = 0; j < 40; j++) { const e = rr(-0.2, 1.2), q = rr(2, 7); _p.set(P.pos.x, P.pos.y + rr(0.2, 1.8), P.pos.z); spawn(_p, _v.set(Math.cos(e * 5 + j) * q, rr(0.5, 4), Math.sin(e * 5 + j) * q), { life: rr(0.3, 0.7), size: rr(0.04, 0.09), col: j % 3 ? 0xe0ecff : 0xffe6a0, k: 5, cover: 0, drag: 2.5, near: true }); } }, 50);
    if (!B.bolts.length) setTimeout(() => { const d = B.done; B.done = null; d?.(); }, 350); }
  if (B.t < 0.15 + STRIKES * GAP + 0.6 && B.at2) askLight(_p.copy(P.pos).setY(P.pos.y + 1.2), 30 * Math.max(0, 1 - (B.t - 0.15) / (STRIKES * GAP + 0.6)), 10, 0xdfe8ff, 1, false);
  // (the aura: a few gold motes drifting up from round you, never more than a handful at once)
  if (blessed && !P.dead && Math.random() < dt * AURA) { BLESS.motes++; const a = Math.random() * 6.283, r = rr(0.3, 0.55) * (P.hero?.k || 1), h = (P.hero?.k || 1) * rr(0.05, 1.5);
    spawn(_p.set(P.pos.x + Math.cos(a) * r, P.pos.y + h, P.pos.z + Math.sin(a) * r), _v.set(Math.cos(a) * 0.05, rr(0.25, 0.5), Math.sin(a) * 0.05), { life: rr(1.3, 2.2), size: rr(0.04, 0.07), col: Math.random() < 0.8 ? 0xffd27a : 0xfff4d8, k: 2.3, cover: 0, flick: 0.35, turb: 0.12, near: true, fade: 0.3 }); }
}
