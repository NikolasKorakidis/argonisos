// Rain (graphics plan 1.3): thousands of thin streaks in a box round the camera, all moved by the GPU (nothing per drop
// on the CPU). Each falls with the wind, stretched along the way it moves and turned to face you; the box wraps round the
// camera so the rain never runs out. A drop is never drawn under a roof or a building (the shelter map in wetness.js),
// only now and then under a tree's crown (leaves let a little through), nor below the ground.
import * as THREE from 'three';
import { scene, camera } from '../render/core.js';
import { WET_U, SHELTER } from './wetness.js';
import { grassU } from './grass.js';
import { groundAt } from './groundcut.js';
import { waterAt } from './river.js';

const N = 9000, BOX = 40, H = 24;
export const RAIN_U = { uCam: { value: new THREE.Vector3() }, uTime: { value: 0 }, uAmount: { value: 0 }, uWind: { value: new THREE.Vector2(3, 1) },
  uFall: { value: 9 }, uLight: { value: 1 }, uColor: { value: new THREE.Color(0xc2cbd6) } };
const geo = new THREE.InstancedBufferGeometry();
geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
const seed = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) seed[i] = Math.random();
geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4)); geo.instanceCount = N;
const mat = new THREE.ShaderMaterial({
  uniforms: { ...RAIN_U, ...WET_U, uHeight: grassU.uHeight, uOrigin: grassU.uOrigin, uSize: grassU.uSize },
  transparent: true, depthWrite: false,
  vertexShader: `${SHELTER}
    uniform vec3 uCam; uniform float uTime, uAmount, uFall; uniform vec2 uWind; uniform sampler2D uHeight; uniform vec2 uOrigin; uniform float uSize;
    attribute vec4 aSeed; varying float vA, vT;
    void main() {
      vA = 0.0; vT = position.y; gl_Position = vec4(0.0, 0.0, -2.0, 1.0);   // (hidden: behind the near plane)
      if (aSeed.w > uAmount) return;                                          // light rain draws fewer drops
      float fall = uFall * (0.85 + aSeed.w * 0.3);
      vec3 v = vec3(uWind.x, -fall, uWind.y);
      // where the drop is now: falling through the box, carried by the wind, the box wrapped round the camera
      float y = fract(aSeed.y - uTime * fall / ${H.toFixed(1)}) * ${H.toFixed(1)} - ${(H * 0.4).toFixed(1)};
      vec2 xz = aSeed.xz * ${BOX.toFixed(1)} + uWind * uTime;
      xz = uCam.xz + mod(xz - uCam.xz, ${BOX.toFixed(1)}) - ${(BOX / 2).toFixed(1)};
      vec3 p = vec3(xz.x, uCam.y + y, xz.y);
      // never inside: under a roof, mostly not under a crown, not below the ground
      if (p.y < coverTop(uShelter, p.xz) + 0.05) return;
      if (p.y < coverTop(uCanopy, p.xz) + 0.05 && aSeed.w > 0.2) return;
      vec2 huv = (p.xz - uOrigin) / uSize;
      if (huv.x > 0.0 && huv.y > 0.0 && huv.x < 1.0 && huv.y < 1.0 && p.y < texture2D(uHeight, huv).r) return;
      // a streak along the way it moves, turned to face the camera; thicker further off so it doesn't flicker
      float d = distance(p, cameraPosition), len = 0.5 + fall * 0.03;
      vec3 ax = normalize(v), side = normalize(cross(ax, normalize(p - cameraPosition))) * (0.007 + d * 0.0011);
      vec3 w = p - ax * len * position.y + side * position.x;
      vA = (1.0 - smoothstep(10.0, 20.0, d)) * smoothstep(0.6, 2.0, d) * (0.55 + aSeed.w * 0.45);   // (faint far off, none in your face)
      gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
    }`,
  fragmentShader: `uniform vec3 uColor; uniform float uLight, uAmount; varying float vA, vT;
    void main() { float a = vA * (1.0 - vT * 0.7) * (0.28 + uAmount * 0.22); if (a < 0.004) discard; gl_FragColor = vec4(uColor * uLight, a); }`,
});
const rain = new THREE.Mesh(geo, mat); rain.frustumCulled = false; rain.visible = false; rain.renderOrder = 2; scene.add(rain);

// Where the drops come down (the user, 21 Dec: "pixelated droplets… very simple… just splashing with 6 pixels max each,
// small"): each splash three to six little squares thrown up and out of one place on the ground, the water or a roof, and
// gone as they fall back. Round the camera, a little ahead of it. This side only picks each splash's place as the last one
// there ends (some ten a frame at the most); the squares fly on the GPU, in steps of time and place, as pixels move.
const SITES = 340, DROPS = 6, NEAR = 13, sg = new THREE.InstancedBufferGeometry();
{ const pos = [], idx = []; for (let i = 0; i < DROPS; i++) { for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pos.push(x, y, i); idx.push(...[0, 1, 2, 0, 2, 3].map((k) => k + i * 4)); } sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setIndex(idx); }
const sites = new Float32Array(SITES * 4).fill(-1e3), born = new Float32Array(SITES).fill(-9), siteA = new THREE.InstancedBufferAttribute(sites, 4).setUsage(THREE.DynamicDrawUsage); sg.setAttribute('aSite', siteA); sg.instanceCount = SITES;   // (x, y, z and when it began)
const LIFE = 0.56, _ahead = new THREE.Vector3();
const splash = new THREE.Mesh(sg, new THREE.ShaderMaterial({ uniforms: { ...RAIN_U, ...WET_U }, transparent: true, depthWrite: false,
  vertexShader: `${SHELTER}
    uniform float uTime; attribute vec4 aSite; varying float vTone;
    float sh(float n) { return fract(sin(n * 12.9898 + aSite.x * 3.17 + aSite.z * 7.31) * 43758.5453); }
    void main() {
      vTone = 0.0; gl_Position = vec4(0.0, 0.0, -2.0, 1.0);   // (hidden: behind the near plane)
      float t = floor((uTime - aSite.w) * 30.0) / 30.0, i = position.z; if (t < 0.0 || t > ${LIFE.toFixed(2)} || i >= 3.0 + floor(sh(1.0) * 4.0)) return;
      vec3 p = aSite.xyz; float roof = coverTop(uShelter, p.xz); if (roof > p.y) p.y = roof;   // (on the roof or the floor over it)
      if (coverTop(uCanopy, p.xz) > p.y + 1.0 && sh(2.0) > 0.25) return;                        // (few get through a crown)
      float a = (i + sh(i + 3.0) * 0.8) * 1.0472, up = 1.5 + 1.1 * sh(i + 11.0), out1 = 0.35 + 0.55 * sh(i + 19.0), y = up * t - 4.9 * t * t; if (y < 0.0) return;   // (fallen back: gone)
      p += floor(vec3(cos(a) * out1 * t, y, sin(a) * out1 * t) * 40.0 + 0.5) / 40.0; p.y += 0.03;
      vec4 v = viewMatrix * vec4(p, 1.0); float d = -v.z; if (d < 0.8 || d > 18.0) return;
      v.xy += position.xy * max(0.02, d * 0.0017); vTone = 1.0 + 0.7 * sh(i + 29.0); gl_Position = projectionMatrix * v;
    }`,
  fragmentShader: 'uniform vec3 uColor; uniform float uLight; varying float vTone; void main() { gl_FragColor = vec4(uColor * uLight * vTone, 0.9); }' }));
splash.frustumCulled = false; splash.visible = false; splash.renderOrder = 2; splash.name = 'splash'; scene.add(splash);
export const SPLASH = { sites, born, mesh: splash, most: DROPS };   // (for the tests)
function splashes(amount) {
  splash.visible = true; const t = RAIN_U.uTime.value, C = camera.position, n = Math.ceil(SITES * Math.min(1, amount)); camera.getWorldDirection(_ahead); const l = Math.hypot(_ahead.x, _ahead.z) || 1; let any = false;
  for (let i = 0; i < SITES; i++) {
    if (t < born[i] + LIFE || i >= n) continue;
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * NEAR, x = C.x + (_ahead.x / l) * NEAR * 0.7 + Math.cos(a) * r, z = C.z + (_ahead.z / l) * NEAR * 0.7 + Math.sin(a) * r;
    born[i] = t + Math.random() * 0.3; sites.set([x, Math.max(groundAt(x, z), waterAt(x, z)), z, born[i]], i * 4); any = true;
  }
  if (any) siteA.needsUpdate = true;
}

// amount 0..1, wind (m/s along x and z), light: how bright the air is (day, lightning)
export function updateRain(dt, amount, wind, light) {
  rain.visible = amount > 0.02; if (!rain.visible) { splash.visible = false; return; }
  RAIN_U.uTime.value += dt; RAIN_U.uAmount.value = amount; RAIN_U.uCam.value.copy(camera.position);
  RAIN_U.uWind.value.set(wind.x, wind.y); RAIN_U.uLight.value = light; splashes(amount);
}
