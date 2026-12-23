// Rain (graphics plan 1.3): thousands of thin streaks in boxes round the camera, all moved by the GPU (nothing per drop
// on the CPU). Each falls with the wind, stretched along the way it moves and turned to face you; the boxes wrap round the
// camera so the rain never runs out. A drop is never drawn under a roof, a building or a boulder (the shelter map in
// wetness.js), only now and then under a tree's crown (leaves let a little through), nor below the ground.
// It falls as far as you can see (the user, 23 Dec: "it looks like there's a circle around us raining and nowhere else"):
// three boxes one inside another (TIERS), each some three times as wide as the last, its streaks longer and fainter and
// each standing for many drops, and each handing over to the next across a wide band, so there is no edge anywhere. One
// draw of thin quads for them all. Drawn over the air (render/over.js), each taking the mist's share where it falls: with
// the scene, a drop before a far hill was given that hill's mist, and only those right by you showed.
import * as THREE from 'three';
import { over, camera } from '../render/core.js';
import { AIR_GLSL, AIR_U } from '../render/over.js';
import { WET_U, SHELTER } from './wetness.js';
import { grassU } from './grass.js';
import { groundAt } from './groundcut.js';
import { waterAt } from './river.js';

// n streaks in a box so wide and so high, seen from in to out (metres, each eased over a third of itself), long times as
// long, wide the share of its distance a streak is across, and a how strong
export const TIERS = [{ n: 9000, box: 40, h: 24, in: [0.6, 2], out: [11, 20], long: 1, wide: 0.0008, a: 1 },
  { n: 7000, box: 128, h: 48, in: [10, 20], out: [38, 64], long: 2, wide: 0.00075, a: 0.85 },
  { n: 7000, box: 380, h: 110, in: [36, 66], out: [130, 190], long: 5, wide: 0.0007, a: 0.8 }];
const N = TIERS.reduce((a, t) => a + t.n, 0), pick = (f) => `(k < 0.5 ? ${f(TIERS[0])} : k < 1.5 ? ${f(TIERS[1])} : ${f(TIERS[2])})`, fl = (x) => x.toFixed(4), v2 = (a) => `vec2(${a.map(fl)})`;
export const RAIN_U = { uCam: { value: new THREE.Vector3() }, uTime: { value: 0 }, uAmount: { value: 0 }, uWind: { value: new THREE.Vector2(3, 1) },
  uFall: { value: 9 }, uLight: { value: 1 }, uColor: { value: new THREE.Color(0xc2cbd6) } };
const geo = new THREE.InstancedBufferGeometry();
geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
const seed = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) seed[i] = Math.random();
geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4)); geo.instanceCount = N;
const tier = new Uint8Array(N); { let i = 0; TIERS.forEach((t, k) => { tier.fill(k, i, i += t.n); }); } geo.setAttribute('aTier', new THREE.InstancedBufferAttribute(tier, 1));
const mat = new THREE.ShaderMaterial({
  uniforms: { ...RAIN_U, ...WET_U, ...AIR_U, uHeight: grassU.uHeight, uOrigin: grassU.uOrigin, uSize: grassU.uSize },
  transparent: true, depthWrite: false,
  vertexShader: `${SHELTER}${AIR_GLSL}
    uniform vec3 uCam; uniform float uTime, uAmount, uFall; uniform vec2 uWind; uniform sampler2D uHeight; uniform vec2 uOrigin; uniform float uSize;
    attribute vec4 aSeed; attribute float aTier; varying float vA, vT;
    void main() {
      vA = 0.0; vT = position.y; gl_Position = vec4(0.0, 0.0, -2.0, 1.0);   // (hidden: behind the near plane)
      if (aSeed.w > uAmount) return;                                          // light rain draws fewer drops
      float k = aTier, box = ${pick((t) => fl(t.box))}, high = ${pick((t) => fl(t.h))}, big = ${pick((t) => fl(t.long))}; vec2 near = ${pick((t) => v2(t.in))}, far = ${pick((t) => v2(t.out))};
      float fall = uFall * (0.85 + aSeed.w * 0.3);
      vec3 v = vec3(uWind.x, -fall, uWind.y);
      // where the drop is now: falling through the box, carried by the wind, the box wrapped round the camera
      float y = (fract(aSeed.y - uTime * fall / high) - 0.4) * high;
      vec2 xz = aSeed.xz * box + uWind * uTime;
      xz = uCam.xz + mod(xz - uCam.xz, box) - box * 0.5;
      vec3 p = vec3(xz.x, uCam.y + y, xz.y);
      // never inside: under a roof, mostly not under a crown, not below the ground
      if (p.y < coverTop(uShelter, p.xz) + 0.05) return;
      if (p.y < coverTop(uCanopy, p.xz) + 0.05 && aSeed.w > 0.2) return;
      vec2 huv = (p.xz - uOrigin) / uSize;
      if (huv.x > 0.0 && huv.y > 0.0 && huv.x < 1.0 && huv.y < 1.0 && p.y < texture2D(uHeight, huv).r) return;
      // a streak along the way it moves, turned to face the camera; thicker further off so it doesn't flicker
      float d = distance(p, cameraPosition), len = (0.5 + fall * 0.03) * big;
      vA = (1.0 - smoothstep(far.x, far.y, d)) * smoothstep(near.x, near.y, d); if (vA < 0.01) return;   // (none in your face)
      vec3 ax = normalize(v), side = normalize(cross(ax, normalize(p - cameraPosition))) * (0.005 + d * ${pick((t) => fl(t.wide))});
      vec3 w = p - ax * len * position.y + side * position.x;
      vA *= (0.55 + aSeed.w * 0.45) * ${pick((t) => fl(t.a))} * air(p);
      gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
    }`,
  fragmentShader: `uniform vec3 uColor; uniform float uLight, uAmount; varying float vA, vT;
    void main() { float a = vA * (1.0 - vT * 0.7) * (0.28 + uAmount * 0.22); if (a < 0.004) discard; gl_FragColor = vec4(uColor * uLight, a); }`,
});
const rain = new THREE.Mesh(geo, mat); rain.frustumCulled = false; rain.visible = false; rain.renderOrder = 2; rain.name = 'rain'; over.add(rain);

// Where the drops come down (the user, 21 Dec: "pixelated droplets… very simple… just splashing with 6 pixels max each,
// small"): each splash three to six little squares thrown up and out of one place on the ground, the water or a roof, and
// gone as they fall back. Round the camera, a little ahead of it. This side only picks each splash's place as the last one
// there ends (BIRTHS a frame at the most); the squares fly on the GPU, in steps of time and place, as pixels move. Two lots:
// those round your feet, and as many again out to FAR metres, of fewer squares. What stands there takes the drops too: a
// roof, a boulder's top (the shelter map), and the hero's own head and shoulders (WETTED, set by main.js).
const SITES = 340, OUTER = 420, DROPS = 6, NEAR = 13, FAR = 50, BIRTHS = 48, sg = new THREE.InstancedBufferGeometry();
{ const pos = [], idx = []; for (let i = 0; i < DROPS; i++) { for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pos.push(x, y, i); idx.push(...[0, 1, 2, 0, 2, 3].map((k) => k + i * 4)); } sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setIndex(idx); }
const sites = new Float32Array((SITES + OUTER) * 4).fill(-1e3), born = new Float32Array(SITES + OUTER).fill(-9), siteA = new THREE.InstancedBufferAttribute(sites, 4).setUsage(THREE.DynamicDrawUsage); sg.setAttribute('aSite', siteA); sg.instanceCount = SITES + OUTER;   // (x, y, z and when it began)
const LIFE = 0.56, _ahead = new THREE.Vector3();
const splash = new THREE.Mesh(sg, new THREE.ShaderMaterial({ uniforms: { ...RAIN_U, ...WET_U, ...AIR_U }, transparent: true, depthWrite: false,
  vertexShader: `${SHELTER}${AIR_GLSL}
    uniform float uTime; attribute vec4 aSite; varying float vTone, vA;
    float sh(float n) { return fract(sin(n * 12.9898 + aSite.x * 3.17 + aSite.z * 7.31) * 43758.5453); }
    void main() {
      vTone = vA = 0.0; gl_Position = vec4(0.0, 0.0, -2.0, 1.0);   // (hidden: behind the near plane)
      float t = floor((uTime - aSite.w) * 30.0) / 30.0, i = position.z; if (t < 0.0 || t > ${LIFE.toFixed(2)} || i >= (distance(aSite.xz, cameraPosition.xz) > 20.0 ? 2.0 + floor(sh(1.0) * 2.0) : 3.0 + floor(sh(1.0) * 4.0))) return;
      vec3 p = aSite.xyz; float roof = coverTop(uShelter, p.xz); if (roof > p.y) p.y = roof;   // (on the roof, the floor or the boulder over it)
      if (coverTop(uCanopy, p.xz) > p.y + 1.0 && sh(2.0) > 0.25) return;                        // (few get through a crown)
      float a = (i + sh(i + 3.0) * 0.8) * 1.0472, up = 1.5 + 1.1 * sh(i + 11.0), out1 = 0.35 + 0.55 * sh(i + 19.0), y = up * t - 4.9 * t * t; if (y < 0.0) return;   // (fallen back: gone)
      p += floor(vec3(cos(a) * out1 * t, y, sin(a) * out1 * t) * 40.0 + 0.5) / 40.0; p.y += 0.03;
      vec4 v = viewMatrix * vec4(p, 1.0); float d = -v.z; if (d < 0.8 || d > 66.0) return;
      v.xy += position.xy * max(0.016, d * 0.0011); vA = air(p) * (1.0 - smoothstep(40.0, 62.0, d)); vTone = 0.8 + 0.5 * sh(i + 29.0); gl_Position = projectionMatrix * v;
    }`,
  fragmentShader: 'uniform vec3 uColor; uniform float uLight; varying float vTone, vA; void main() { gl_FragColor = vec4(uColor * uLight * vTone, 0.6 * vA); }' }));
splash.frustumCulled = false; splash.visible = false; splash.renderOrder = 2; splash.name = 'splash'; over.add(splash);
export const WETTED = { at: null }; const _on = new THREE.Vector3(); let first = 0;   // (at(v): somewhere on the hero the rain falls on, into v, or null under cover)
export const SPLASH = { sites, born, mesh: splash, most: DROPS };   // (for the tests)
function splashes(amount) {
  splash.visible = true; const t = RAIN_U.uTime.value, C = camera.position, k = Math.min(1, amount); camera.getWorldDirection(_ahead); const l = Math.hypot(_ahead.x, _ahead.z) || 1; let some = 0;
  for (let j = 0; j < SITES + OUTER && some < BIRTHS; j++) {
    const i = (j + first) % (SITES + OUTER), out = i >= SITES; if (t < born[i] + LIFE || (out ? (i - SITES) / OUTER : i / SITES) >= k) continue; some++;
    born[i] = t + Math.random() * 0.3;
    if (!out && i % 85 === 0 && WETTED.at) { const w = WETTED.at(_on); if (w) { sites.set([w.x + (Math.random() - 0.5) * 0.2, w.y, w.z + (Math.random() - 0.5) * 0.2, (born[i] = t)], i * 4); continue; } }
    // (the outer lot in a wedge ahead of the camera, thinning outwards as the ground does to the eye)
    const q = Math.random(), a = out ? Math.atan2(_ahead.z, _ahead.x) + (Math.random() - 0.5) * 2.2 : Math.random() * Math.PI * 2, r = out ? NEAR * 0.8 + (FAR - NEAR * 0.8) * q ** 1.3 : Math.sqrt(q) * NEAR, lead = out ? 0 : NEAR * 0.7, x = C.x + (_ahead.x / l) * lead + Math.cos(a) * r, z = C.z + (_ahead.z / l) * lead + Math.sin(a) * r;
    sites.set([x, Math.max(groundAt(x, z), waterAt(x, z)), z, born[i]], i * 4);
  }
  first = (first + 97) % (SITES + OUTER); if (some) siteA.needsUpdate = true;
}

// amount 0..1, wind (m/s along x and z), light: how bright the air is (day, lightning)
export function updateRain(dt, amount, wind, light) {
  rain.visible = amount > 0.02; if (!rain.visible) { splash.visible = false; return; }
  RAIN_U.uTime.value += dt; RAIN_U.uAmount.value = amount; RAIN_U.uCam.value.copy(camera.position);
  RAIN_U.uWind.value.set(wind.x, wind.y); RAIN_U.uLight.value = light; splashes(amount);
}
