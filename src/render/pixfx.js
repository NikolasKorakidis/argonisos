// Effects in texels (the user, 20 Dec, of the Chimera's lair: "these pixelated fires… I want this to be also in all
// effects, in all thunders… wherever we can find opportunities to switch all the fires and everything with pixelated and
// this kind of style, like ground effects"). What glows, burns, flies or lies on the ground for a moment is drawn as the
// lair's flames are: on a grid of square texels FX_TEXEL to the metre, each one flat colour, and with hard steps in place
// of soft gradients (a flame's four colours, a mark's three strengths). The surfaces' own texels are render/pixel.js; these
// are the effects', always on (the lair's flames are the sample).
//   PIXFIRE_GLSL  pixFire(p, n, asp, seed, t, blue): one flame in texels, p across (-0.5 to 0.5) and up (0 to 1) it, n
//                 texels across, asp its height over its width; rgb to add, and a (0: none there)
//   fireCard(o)   a flame on a card that turns to the eye, standing on its foot, a metre wide and tall before it is scaled
//                 (the group it hangs in may stretch and lean it, render/flame.js burnShape); one program for every fire
//   PX_UV_GLSL    pxUv(uv, w): a texture's uv moved to the middle of the effects' texel it lies in on the ground (w the
//                 world position), and pxBand(a): a strength in three hard steps
//   pixFlat(mat)  a basic material on the ground (a mark, a scorch, cracks) looked up in those texels, its edge stepped
//   PX_BLOCK_GLSL pxBlock(v): any varying taken at the middle of its block of screen pixels (for what has no ground under
//                 it: the lightning, an arc through the air), uPxB pixels to a block
//   (reflections in squares of the same size: render/pxrefl.js)
import * as THREE from 'three';
import { AIR_GLSL, AIR_U } from './over.js';
import { FX_TEXEL } from './pxrefl.js';

// (20 to the metre: finer than the lair's first flames, 13, which the user found a little coarse on the bosses' flares, the
// Chimera's fires and a boss's end, 21 Dec: "a little bit more pixels, so they're a little bit more beautiful". FX_CELLS:
// the most texels across one puff or spark; FX_MIN_PX: the fewest pixels of the screen to one of its texels)
export const FX_CELLS = 20, FX_MIN_PX = 2;
export { FX_TEXEL };
// (uTime the fires' clock, game.js; uPxB the screen's blocks, about the size an effect's texel is a few metres off)
export const PIXFX_U = { uTime: { value: 0 }, uFxT: { value: FX_TEXEL }, uPxB: { value: 3 } };
export function setPixFx(t, height) { PIXFX_U.uTime.value = t; PIXFX_U.uPxB.value = Math.max(2, Math.round(height / 300)); }

// ---- a flame (lifted from the lair's, lair.js, where it was first made): the texel's middle taken up into two noises
// rising at their own speeds, a tongue narrowing to its tip and licked sideways by them, and its heat in four colours
export const PIXFIRE_GLSL = `
  float pfH(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float pfN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(pfH(i), pfH(i + vec2(1, 0)), f.x), mix(pfH(i + vec2(0, 1)), pfH(i + vec2(1, 1)), f.x), f.y); }
  vec4 pixFire(vec2 p, float n, float asp, float seed, float t0, float blue) {
    vec2 q = vec2((floor(p.x * n) + 0.5) / n, (floor(p.y * n * asp) + 0.5) / (n * asp)); float t = t0 * 1.5, sd = seed * 31.0, y = q.y;
    float a = pfN(vec2(q.x * 4.0 + sd, y * 2.6 - t * 1.6)), b = pfN(vec2(q.x * 9.0 - sd, y * 5.5 - t * 2.9)), m = a * 0.65 + b * 0.35, x = abs(q.x + (a - 0.5) * 0.55 * y);
    float w = 0.4 * pow(max(1.0 - y, 0.0), 0.75) * smoothstep(-0.12, 0.2, y), e = smoothstep(w, w * 0.2, x + (m - 0.45) * 0.34 * smoothstep(0.05, 0.5, y)), k = e * (1.12 - y * 0.75) * (0.62 + 0.62 * m);
    if (k < 0.13) return vec4(0.0);
    vec3 c = k < 0.32 ? vec3(0.75, 0.1, 0.015) : k < 0.55 ? vec3(1.0, 0.3, 0.04) : k < 0.8 ? vec3(1.0, 0.58, 0.14) : vec3(1.0, 0.86, 0.5);
    float foot = smoothstep(0.13, 0.02, y) * 0.85 * blue; c = mix(c, vec3(0.1, 0.22, 0.95), foot); return vec4(c * 1.5, 1.0 - 0.35 * foot); }`;

// ---- the fire card. Its own little geometry (its seed in it, so a torch carried about keeps its own flicker), one material
// for all: turned to the eye about its upright in its own frame (so whatever stretches or leans the group it hangs in
// stretches and leans the flame), its texels as many across as it is wide in the world, and thinned in the player's mist
const FIRE_MAT = new THREE.ShaderMaterial({ uniforms: { ...PIXFX_U, ...AIR_U }, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
  vertexShader: `${AIR_GLSL}
    attribute vec2 aSeed; varying vec2 vP; varying vec4 vF;
    void main() {
      vec3 eye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; vec2 r = normalize(vec2(eye.z, -eye.x) + 1e-5);
      vec3 p = vec3(r.x * position.x, position.y, r.y * position.x); vec4 w = modelMatrix * vec4(p, 1.0);
      float wide = length(modelMatrix[0].xyz), tall = length(modelMatrix[1].xyz); vP = position.xy;
      vF = vec4(clamp(wide * ${FX_TEXEL.toFixed(1)}, 8.0, 60.0), tall / max(wide, 1e-3), aSeed.x, air(w.xyz) * aSeed.y); gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: `uniform float uTime; varying vec2 vP; varying vec4 vF; ${PIXFIRE_GLSL}
    void main() { vec4 f = pixFire(vP, vF.x, vF.y, vF.z, uTime, 0.0); if (f.a <= 0.0) discard; gl_FragColor = vec4(f.rgb * vF.w, 1.0); }` });
FIRE_MAT.customProgramCacheKey = () => 'pixfire';
// o: { seed (any number: where it stands, render/flame.js fireSeed), k (how bright, 1) }. A card a metre across and up from
// its foot: scale it to the flame wanted. Lift it into over (render/over.js) as the game's other flames are.
export function fireCard({ seed = Math.random() * 100, k = 1 } = {}) {
  const g = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), n = g.attributes.position.count; g.setAttribute('aSeed', new THREE.Float32BufferAttribute(Array.from({ length: n * 2 }, (_, i) => (i % 2 ? k : (seed * 0.137) % 1)), 2));
  const m = new THREE.Mesh(g, FIRE_MAT); m.renderOrder = 2; return m;
}
// a fire of several tongues, as the lair's are: a great one in the middle and smaller ones round its foot, each its own
// flicker, in a group w metres across and h tall (scale or lean the group, never the cards). Every card in it is lifted.
export function fireBundle({ seed = Math.random() * 100, w = 0.8, h = 1.05, tongues = 3, k = 1 } = {}, lift = (o) => o) {
  const g = new THREE.Group(), main = fireCard({ seed, k }); main.scale.set(w, h, w); g.add(main); lift(main);
  for (let i = 0; i < tongues; i++) { const a = seed * 2.3 + (i / tongues) * 6.283, r = w * (0.2 + 0.08 * ((i * 7 + seed) % 3)), s = 0.42 + 0.14 * ((i * 5 + seed) % 3) / 2;
    const c = fireCard({ seed: seed + 17.3 * (i + 1), k }); c.scale.set(w * s, h * s * 0.9, w * s); c.position.set(Math.cos(a) * r, -0.02 * h, Math.sin(a) * r); c.renderOrder = 3; g.add(c); lift(c); }
  return g;
}

// ---- texels on the ground. From the screen's derivatives of the world position and of the uv, the change in uv for a step
// over the ground; the world position snapped to its texel's middle and the uv moved by as much (a mark turned or scaled
// any way keeps its texels square and fixed to the ground). Where the ground is seen edge on the uv is left as it is.
export const PX_UV_GLSL = `uniform float uFxT;
  vec2 pxUv(vec2 uv, vec3 w) {
    vec3 wx = dFdx(w), wy = dFdy(w); vec2 ux = dFdx(uv), uy = dFdy(uv); float d = wx.x * wy.z - wy.x * wx.z;
    vec2 s = (floor(w.xz * uFxT) + 0.5) / uFxT - w.xz; vec2 o = abs(d) > 1e-12 ? vec2(wy.z * s.x - wy.x * s.y, -wx.z * s.x + wx.x * s.y) / d : vec2(0.0);
    return uv + ux * o.x + uy * o.y; }
  float pxBand(float a) { return a > 0.62 ? 1.0 : a > 0.3 ? 0.6 : a > 0.08 ? 0.28 : 0.0; }`;
// a basic material (map, alphaMap, opacity) lying on the ground: its textures looked up in the effects' texels (filtered as
// they would have been, so no seams where the uv jumps from one texel to the next), and how much of it is there (the
// textures' alpha, before the material's opacity fades it) in three steps. Keeps any patch it has (airy) and runs after it.
export function pixFlat(mat) {
  const was = mat.onBeforeCompile, key = mat.customProgramCacheKey?.() ?? '';
  mat.onBeforeCompile = (s, r) => { was?.call(mat, s, r); Object.assign(s.uniforms, PIXFX_U);
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vPxW;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\n vPxW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec3 vPxW;\n${PX_UV_GLSL}\nvoid main() {\n float pxCov = 1.0;`)
      .replace('#include <map_fragment>', '#ifdef USE_MAP\n { vec4 t = textureGrad(map, pxUv(vMapUv, vPxW), dFdx(vMapUv), dFdy(vMapUv)); diffuseColor.rgb *= t.rgb; pxCov *= t.a; }\n#endif')
      .replace('#include <alphamap_fragment>', '#ifdef USE_ALPHAMAP\n pxCov *= textureGrad(alphaMap, pxUv(vAlphaMapUv, vPxW), dFdx(vAlphaMapUv), dFdy(vAlphaMapUv)).g;\n#endif\n diffuseColor.a *= pxBand(pxCov);'); };
  mat.customProgramCacheKey = () => key + '|pixflat'; return mat;
}

// ---- blocks of the screen, for what hangs in the air: the varying as it is at the middle of the fragment's block (a straight
// extrapolation by its derivatives, exact on a flat face), so the shape is drawn in blocks uPxB pixels across
export const PX_BLOCK_GLSL = `uniform float uPxB;
  vec2 pxBlock(vec2 v) { vec2 f = gl_FragCoord.xy, o = (floor(f / uPxB) + 0.5) * uPxB - f; return v + dFdx(v) * o.x + dFdy(v) * o.y; }
  float pxBlock(float v) { vec2 f = gl_FragCoord.xy, o = (floor(f / uPxB) + 0.5) * uPxB - f; return v + dFdx(v) * o.x + dFdy(v) * o.y; }`;
