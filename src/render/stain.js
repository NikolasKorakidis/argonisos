// Stains on the ground where a creature ended (killfx.js): blood, a dryad's sap, a skeleton's black dust (the user, 21 Dec:
// "I want to have a blood stain also, pixelated, nice blood stain… make it efficient… can stay there permanently without
// loading the game too much, that's great"). All of them are one mesh and one draw: each a small sheet of CELLS² squares
// laid over the ground as it lies there (written once, as it is made), its shape worked out in the fragment shader in the
// effects' texels (pixfx.js), fixed to the world: a pool with a ragged edge, spurts thrown out of it, drops scattered
// round; lit as the ground is, wet and dark at first, then drying brown. They stay as long as the game runs; the MAX newest
// are kept, the oldest going texel by texel as room is needed, and the rain washes away those lying under the open sky.
//   The grass that stands in one is stained with it and lies down in its middle (grass.js uBlood: the NEAR nearest to you), or
// a stain in a meadow would never be seen.
import * as THREE from 'three';
import { scene } from './core.js';
import { FX_TEXEL } from './pixfx.js';
import { grassU } from '../world/grass.js';

const MAX = 64, CELLS = 10, NEAR = 6, V = (CELLS + 1) ** 2, OUT = 1.75, FADE = 5;   // (OUT: how far past the pool its drops lie, times its radius; FADE: seconds to go)
export const STAIN = { list: [], made: 0, max: MAX, mesh: null };   // (for the tests)
// what each kind is made of: wet, dried, the stained grass, and how much it glows
const KIND = {
  blood: { wet: 0x640000, dry: 0x300400, grass: 0x6a0000, glow: 0 }, giant: { wet: 0x4c0002, dry: 0x240103, grass: 0x520002, glow: 0 },
  sap: { wet: 0x3f8a1c, dry: 0x2a4a14, grass: 0x4fa52a, glow: 0.35 }, dust: { wet: 0x17131c, dry: 0x1c1920, grass: 0x1c1822, glow: 0 },
};
const geo = new THREE.BufferGeometry(), at = {};
for (const [n, w] of [['position', 3], ['normal', 3], ['aL', 2], ['aS', 4], ['aWet', 4], ['aDry', 3]]) geo.setAttribute(n, at[n] = new THREE.BufferAttribute(new Float32Array(MAX * V * w), w).setUsage(THREE.DynamicDrawUsage));
{ const idx = []; for (let s = 0; s < MAX; s++) for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) { const a = s * V + j * (CELLS + 1) + i, b = a + CELLS + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); } geo.setIndex(idx); geo.setDrawRange(0, 0); }
const U = { uStT: { value: 0 } };
const mat = new THREE.MeshStandardMaterial({ roughness: 0.9, envMapIntensity: 0.25, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
mat.onBeforeCompile = (s) => {
  Object.assign(s.uniforms, U);
  // aL: metres from its middle · aS: dice, pool's radius, born, when it starts to go · aWet: colour, glow · aDry: colour dried
  s.vertexShader = 'attribute vec2 aL; attribute vec4 aS, aWet; attribute vec3 aDry; varying vec2 vL; varying vec4 vS, vWet; varying vec3 vDry, vStW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vL = aL; vS = aS; vWet = aWet; vDry = aDry; vStW = position;');
  s.fragmentShader = `uniform float uStT; varying vec2 vL; varying vec4 vS, vWet; varying vec3 vDry, vStW; float stWet = 0.0, stGlow = 0.0;
    float stH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float stN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(stH(i), stH(i + vec2(1, 0)), f.x), mix(stH(i + vec2(0, 1)), stH(i + vec2(1, 1)), f.x), f.y); }
    // how deep in it p lies (p in radii of the pool): over naught inside
    float stain(vec2 p, float sd) {
      float r = length(p), a = atan(p.y, p.x), k = 0.52 + 0.55 * (stN(vec2(cos(a), sin(a)) * 2.2 + sd * 31.0) - 0.5) + 0.3 * (stN(p * 5.0 + sd * 17.0) - 0.5) - r;
      for (int i = 0; i < 9; i++) { float f = float(i), h = stH(vec2(f + 0.5, sd * 91.0)), b = (f + h) * 0.6981, L = 0.7 + 0.95 * stH(vec2(f + 7.5, sd * 53.0)); vec2 d = vec2(cos(b), sin(b)); float al = dot(p, d), ac = abs(dot(p, vec2(-d.y, d.x)));   // (a spurt, narrowing, and the blob it ended in)
        if (al > 0.0) k = max(k, min(0.1 * (1.0 - al / L) + 0.012, L - al) - ac); k = max(k, 0.035 + 0.05 * h - length(p - d * L)); }
      vec2 c = floor(p * 4.0); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = c + vec2(x, y), o = vec2(stH(g + sd * 7.0), stH(g + sd * 13.0 + 5.0)), m = (g + o) / 4.0; float far = length(m); if (stH(g + sd * 19.0 + 2.0) < 0.55 * (1.0 - far / ${OUT.toFixed(2)}) + 0.12) k = max(k, 0.075 * o.x * (1.3 - 0.5 * far) + 0.012 - length(p - m)); }
      return k; }\n` + s.fragmentShader
    .replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 tx = floor(vStW.xz * ${FX_TEXEL.toFixed(1)}), p = (vL + (tx + 0.5) / ${FX_TEXEL.toFixed(1)} - vStW.xz) / vS.y; float age = uStT - vS.z, dice = stH(tx), r = length(p);
        if (r > ${OUT.toFixed(2)} || r > 0.35 + age * 4.5) discard;   // (thrown out from the middle as it falls)
        float going = (uStT - vS.w) / ${FADE.toFixed(1)}; if (dice < going) discard;   // (and gone texel by texel)
        float k = stain(p, vS.x); if (k < 0.0) discard; stWet = 1.0 - smoothstep(25.0, 110.0, age + dice * 20.0);
        // (three tones: its rim the darkest, its deep middle, the shallow between; a texel here and there its own)
        float tone = (k < 0.035 ? 0.62 : k > 0.26 ? 0.78 : 1.0) * (0.86 + 0.28 * floor(dice * 3.0) / 2.0); if (dice > 0.93 && k > 0.06) tone *= 1.45;
        diffuseColor.rgb = mix(vDry, vWet.rgb, stWet) * tone; stGlow = vWet.a * stWet * (0.5 + 0.5 * step(0.6, dice)); }`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(0.95, 0.7, stWet);')   // (any shinier, and the sky's blue in it turned the blood mauve)
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * stGlow;');
};
mat.customProgramCacheKey = () => 'stain';
const mesh = STAIN.mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.renderOrder = 1; mesh.name = 'stains'; scene.add(mesh);

const _c = new THREE.Color(), _n = new THREE.Vector3();
let now = 0, head = 0, step = 0, washT = 0;
const span = (i) => { for (const n in at) { at[n].addUpdateRange(i * V * at[n].itemSize, V * at[n].itemSize); at[n].needsUpdate = true; } };
const ends = (S, t) => { if (S.end <= t) return; S.end = t; for (let i = 0; i < V; i++) at.aS.array[(S.i * V + i) * 4 + 3] = t; at.aS.addUpdateRange(S.i * V * 4, V * 4); at.aS.needsUpdate = true; };
// a stain of a kind (blood, giant, sap, dust), its pool r metres out from (x, z), on the ground as ground(x, z) has it
export function stain(kind, x, z, r, ground) {
  const K = KIND[kind]; if (!K) return null; const i = head; head = (head + 1) % MAX;
  const old = STAIN.list.find((s) => s.i === i); if (old) STAIN.list.splice(STAIN.list.indexOf(old), 1);
  const S = { i, x, z, r, kind, born: now, end: 1e9, y: 0 }, side = r * OUT, sd = Math.random(), d = side / CELLS, y0 = ground(x, z), H = [];
  // (the ground at each corner; one that falls away from under it, off a floor's edge or a step, is held at its middle's height)
  for (let q = 0; q < V; q++) { const u = (q % (CELLS + 1)) / CELLS * 2 - 1, v = Math.floor(q / (CELLS + 1)) / CELLS * 2 - 1, y = ground(x + u * side, z + v * side); H.push(Math.abs(y - y0) > 0.5 + side * 0.8 ? y0 : y); }
  for (let q = 0; q < V; q++) { const cx = q % (CELLS + 1), cz = Math.floor(q / (CELLS + 1)), u = cx / CELLS * 2 - 1, v = cz / CELLS * 2 - 1, h = (a, b) => H[Math.min(CELLS, Math.max(0, cz + b)) * (CELLS + 1) + Math.min(CELLS, Math.max(0, cx + a))], k = i * V + q;
    at.position.setXYZ(k, x + u * side, H[q] + 0.045, z + v * side); _n.set(h(-1, 0) - h(1, 0), 4 * d, h(0, -1) - h(0, 1)).normalize(); at.normal.setXYZ(k, _n.x, _n.y, _n.z); at.aL.setXY(k, u * side, v * side); at.aS.setXYZW(k, sd, r, now, 1e9);
    _c.set(K.wet); at.aWet.setXYZW(k, _c.r, _c.g, _c.b, K.glow); _c.set(K.dry); at.aDry.setXYZ(k, _c.r, _c.g, _c.b); }
  S.y = y0; span(i); STAIN.list.push(S); STAIN.made++; geo.setDrawRange(0, Math.min(MAX, STAIN.made) * CELLS * CELLS * 6); step = 0;
  const next = STAIN.list.find((s) => s.i === head); if (next) ends(next, now);   // (room for the one after it)
  return S;
}
export function clearStains() { STAIN.list.length = 0; STAIN.made = head = 0; geo.setDrawRange(0, 0); grassU.uBloodN.value = 0; }
// per frame (game.js lateUpdate): the clock, the rain's washing (rain 0..1; roofed(p): whether p is out of it), and the grass
export function updateStains(dt, P, rain, roofed) {
  now += dt; U.uStT.value = now; if (!STAIN.list.length) { grassU.uBloodN.value = 0; return; }
  if (rain > 0.25 && (washT -= dt) <= 0) { washT = 0.5; const s = STAIN.list[Math.floor(Math.random() * STAIN.list.length)]; if (s.end > 1e8 && now - s.born > 12 && !roofed({ x: s.x, y: s.y + 0.2, z: s.z })) ends(s, now + 8 / rain); }
  for (let i = STAIN.list.length - 1; i >= 0; i--) if (now > STAIN.list[i].end + FADE) { STAIN.list.splice(i, 1); step = 0; }
  if ((step -= dt) > 0) { fade(); return; } step = 0.25;
  const list = STAIN.list.map((s) => [s, (s.x - P.x) ** 2 + (s.z - P.z) ** 2]).filter(([, d]) => d < 3600).sort((a, b) => a[1] - b[1]).slice(0, NEAR); grassU.uBloodN.value = list.length;
  near.length = 0; list.forEach(([s], i) => { near.push(s); grassU.uBlood.value[i].set(s.x, s.z, s.r, 0); grassU.uBloodC.value[i].set(KIND[s.kind].grass); }); fade();
}
const near = [];
function fade() { near.forEach((s, i) => { grassU.uBlood.value[i].w = Math.min(1, (now - s.born) * 3) * (1 - Math.min(1, Math.max(0, now - s.end) / FADE)); }); }
