// The wet world (graphics plan 1.1 and 1.2): one wetness for everything, rising while it rains and drying slowly in
// the sun. Wet surfaces turn darker and glossier and reflect more of the sky; up-facing ones get wettest, undersides stay
// dry. On flat open ground puddles gather, growing as the rain goes on, rippled by the drops.
// Shelter (plan 1.3): two small top-down depth maps of what stands over the ground round the player, drawn again as you
// move on and as what stands there changes: solid cover (roofs, buildings, the sites, boulders) and tree crowns. Below either the ground stays dry; no rain falls
// under a roof, and only a little gets through the leaves.
import * as THREE from 'three';

export const WET_U = {
  uWet: { value: 0 },                                   // how wet the world is, 0..1
  uRainK: { value: 0 },                                 // how hard it is raining now (ripples), 0..1
  uRainT: { value: 0 },                                 // the ripples' clock
  uShelter: { value: null },                            // the shelter depth map: roofs and buildings
  uCanopy: { value: null },                             // and tree crowns
  uShelterBox: { value: new THREE.Vector4(-1e6, -1e6, 1, 0) },   // its origin x, z, size, and the camera's height
  uShelterNF: { value: new THREE.Vector2(1, 400) },     // its near and far
};
export const WET = WET_U.uWet;

// Rises while it rains (a heavy shower soaks everything in about a minute), dries over a few minutes, faster in the sun
export function updateWetness(dt, rain, sun) {
  const w = WET.value;
  WET.value = rain > 0.05 ? Math.min(1, w + dt * rain / 50) : Math.max(0, w - dt * (0.25 + 0.75 * sun) / 240);
  WET_U.uRainK.value = rain; WET_U.uRainT.value += dt;
}

// ---- Shelter
// The maps hold SIZE metres round a middle that stays put until you are STEP metres from it (or have climbed as far), and
// each is drawn again only when what it holds has changed: something built, taken down or fallen, a door swung, a site
// broken, a tree felled or come in. (They were drawn again every half second of rain and every three metres walked,
// every placed piece a draw or two of its own: with a base of a thousand pieces a frame of 1,400 draws more, twice a
// second, for as long as it rained: the user's stutter in the rain, Patch 36.) What stands there is asked after every
// CHECK seconds in the wet, a little later when it's dry (only the wind lines look then), and at once when a piece is
// built, so a roof you've just put up shelters within half a second as before.
const T = 112 / 512, RES = 640, SIZE = RES * T, STEP = 14, LIFT = 120, CHECK = 0.4, DRY = 2, SOON = 0.2;
const depthTarget = () => { const t = new THREE.WebGLRenderTarget(RES, RES, { depthBuffer: true, depthTexture: new THREE.DepthTexture(RES, RES) }); t.texture.generateMipmaps = false; return t; };
// (each map twice: the one the shaders read, and the one a new middle is drawn into, a map a frame, before the two swap)
const solid = [depthTarget(), depthTarget()], canopy = [depthTarget(), depthTarget()];
const cam = new THREE.OrthographicCamera(-SIZE / 2, SIZE / 2, SIZE / 2, -SIZE / 2, 1, 400); cam.up.set(0, 0, -1); cam.layers.enableAll();
// What the maps draw goes through a scene of their own that only borrows it (its list of children is filled for the draw;
// nothing's parent changes), so a redraw walks no more of the world than it draws, and leaves the world's lights alone.
// Plain and instanced things each have a depth material: one shared by both had its program looked up at every change
// from the one kind to the other.
const stage = new THREE.Scene(); stage.matrixAutoUpdate = stage.matrixWorldAutoUpdate = false;
const depthMat = new THREE.MeshDepthMaterial(), depthMatI = new THREE.MeshDepthMaterial();
WET_U.uShelterNF.value.set(cam.near, cam.far);
const show = () => { WET_U.uShelter.value = solid[0].depthTexture; WET_U.uCanopy.value = canopy[0].depthTexture; WET_U.uShelterBox.value.set(mid.x - SIZE / 2, mid.z - SIZE / 2, SIZE, mid.y + LIFT); };
// (redraws: how many times a map has been drawn, for the performance overlay and the tests)
export const SHELTER_MAPS = { redraws: 0 };
const mid = new THREE.Vector3(1e9, 0, 0), next = new THREE.Vector3(), plain = [], inst = [], _seen = { solid: NaN, canopy: NaN, built: -1, trees: -1 }; let half = false, timer = 0, ago = 9, sum = 0;
WET_U.uShelter.value = solid[0].depthTexture; WET_U.uCanopy.value = canopy[0].depthTexture;
const mix = (n) => { sum = (Math.imul(sum, 31) + Math.round(n)) | 0; };
// a thing's shown meshes into the lists, and where each stands into the sum that tells whether anything changed (how a
// big one is turned too: a door; not a small one: a flame flickers)
function gather(o) {
  if (!o.visible) return;
  if (o.isMesh && !o.userData.lifted) {   // (a flame or a glow lifted over the air, render/over.js: no cover, and its flicker no change)
    (o.isInstancedMesh ? inst : plain).push(o); const e = o.matrixWorld.elements; mix(o.id); mix(e[12] * 10); mix(e[13] * 10); mix(e[14] * 10); if (o.isInstancedMesh) mix(o.count);
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius > 1) { mix(e[0] * 40); mix(e[2] * 40); mix(e[5] * 40); }
  }
  for (const c of o.children) gather(c);
}
// what keeps the rain off within reach of at: the pieces you built (their batches, and what moves, doors and gates and
// beds, by its own meshes) and the sites
function gatherSolid(at, { build, structures, veg }) {
  plain.length = inst.length = 0; sum = 0; const R = SIZE * 0.71;
  if (build) {
    for (const b of build.batches.map.values()) inst.push(b.mesh); mix(build.batches.v);
    for (const p of build.placed) if (!p.slots && Math.hypot(p.pos.x - at.x, p.pos.z - at.z) < R + 6) { p.obj.updateMatrixWorld(); gather(p.inner); }
  }
  for (const g of structures?.groups || []) if (g.visible && Math.hypot(g.position.x - at.x, g.position.z - at.z) < R + (g.userData.reach ?? 200) + 30) gather(g);   // (reach: how far its parts lie from its middle, less 30: structures.js tallestNear)
  // (and the boulders: solid, so no rain falls through one, and the drops break on its top, world/rain.js)
  if (veg) mix(veg.crowns(at.x, at.z, SIZE / 2, inst, true));
  return sum;
}
function draw(renderer, t, at) {
  cam.position.set(at.x, at.y + LIFT, at.z); cam.lookAt(at.x, at.y, at.z); cam.updateMatrixWorld();
  const rt = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate, clear = renderer.autoClear;
  renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(t); renderer.autoClear = true;
  stage.overrideMaterial = depthMat; stage.children = plain; renderer.render(stage, cam); renderer.autoClear = false;
  if (inst.length) { stage.overrideMaterial = depthMatI; stage.children = inst; renderer.render(stage, cam); }
  stage.children = []; renderer.autoClear = clear; renderer.setRenderTarget(rt); renderer.shadowMap.autoUpdate = auto; SHELTER_MAPS.redraws++;
}
const drawTrees = (renderer, t, at, veg) => { plain.length = inst.length = 0; _seen.trees = veg.nearV; _seen.canopy = veg.crowns(at.x, at.z, SIZE / 2, inst); draw(renderer, t, at); };
// src: { build, structures, veg }; called once a frame, after the trees are packed. A new middle is drawn over two
// frames, the buildings and then the trees, and shown once both are in; the first time, and after a leap (a teleport,
// waking at your bed), at once.
export function updateShelter(renderer, pos, src, dt, raining = true) {
  timer -= dt; ago += dt;
  if (half) { half = false; drawTrees(renderer, canopy[1], next, src.veg); solid.reverse(); canopy.reverse(); mid.copy(next); show(); return; }
  const d = Math.max(Math.hypot(pos.x - mid.x, pos.z - mid.z), Math.abs(pos.y - mid.y));
  if (d > STEP) {
    next.set(Math.round(pos.x / T) * T, pos.y, Math.round(pos.z / T) * T);   // (on the texel grid, so what the map holds never shifts by part of a texel)
    _seen.built = src.build?.batches.v; _seen.solid = gatherSolid(next, src); timer = raining ? CHECK : DRY; ago = 0;
    draw(renderer, solid[1], next); half = true; if (d > SIZE / 2 - STEP) updateShelter(renderer, pos, src, 0, raining); return;
  }
  const built = src.build && src.build.batches.v !== _seen.built && ago > SOON; if (timer > 0 && !built) return;
  timer = raining ? CHECK : DRY; _seen.built = src.build?.batches.v;
  const s = gatherSolid(mid, src); if (s !== _seen.solid) { _seen.solid = s; ago = 0; draw(renderer, solid[0], mid); }
  if (src.veg.nearV !== _seen.trees) { _seen.trees = src.veg.nearV; plain.length = inst.length = 0; const c = src.veg.crowns(mid.x, mid.z, SIZE / 2, inst); if (c !== _seen.canopy) { _seen.canopy = c; draw(renderer, canopy[0], mid); } }
}

// ---- Shader code
// rain on standing water: rings spreading from random points, each cell on its own clock (two sizes); the slope (x, z)
export const RIPPLES = `float wetHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec2 wetRipples(vec2 p, float t) {
  vec2 s = vec2(0.0);
  for (int l = 0; l < 2; l++) {
    float k = l == 0 ? 2.2 : 3.4; vec2 q = p * k + float(l) * 7.3, id = floor(q), f = fract(q) - 0.5;
    float h = wetHash(id + float(l) * 13.1), ph = fract(t * (0.8 + h * 0.7) + h * 7.0);
    vec2 c = (vec2(wetHash(id + 3.7), wetHash(id + 9.1)) - 0.5) * 0.5, d = f - c; float r = length(d), R = ph * 0.45;
    s += d / max(r, 1e-3) * sin((r - R) * 46.0) * smoothstep(0.07, 0.0, abs(r - R)) * (1.0 - ph) * step(h, 0.85);
  }
  return s * 0.5;
}
`;
// the top of the cover over a point (from a shelter map), or -1e6 where nothing stands over it (its only level, named: a
// plain look inside a branch makes Direct3D work out both sides of the branch for every pixel)
export const SHELTER = `uniform sampler2D uShelter, uCanopy; uniform vec4 uShelterBox; uniform vec2 uShelterNF;
float coverTop(sampler2D map, vec2 xz) {
  vec2 uv = (xz - uShelterBox.xy) / uShelterBox.z; uv.y = 1.0 - uv.y;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return -1e6;
  float d = textureLod(map, uv, 0.0).x; return d >= 0.9999 ? -1e6 : uShelterBox.w - (uShelterNF.x + d * (uShelterNF.y - uShelterNF.x));
}
`;
export const WET_PARS = RIPPLES + SHELTER + `uniform float uWet, uRainK, uRainT;
varying vec3 vWetP;
float wetNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(wetHash(i), wetHash(i + vec2(1.0, 0.0)), f.x), mix(wetHash(i + vec2(0.0, 1.0)), wetHash(i + vec2(1.0, 1.0)), f.x), f.y); }
// 1 out in the open, 0 under something standing well over this point (a roof, a tree's crown; not a bush, whose leaf
// cards are solid squares seen from above)
float wetOpen(vec3 p) {
  float top = max(coverTop(uShelter, p.xz), coverTop(uCanopy, p.xz));
  return smoothstep(top - 2.2, top - 1.4, p.y);
}
`;
const WET_VERT = `#include <project_vertex>
  #ifdef USE_INSTANCING
    vWetP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
  #else
    vWetP = (modelMatrix * vec4(transformed, 1.0)).xyz;
  #endif`;
const wetFrag = (dark, gloss, puddles) => `float wetK = 0.0, wetPud = 0.0;
  if (uWet > 0.001) {
    vec3 wn = inverseTransformDirection(normal, viewMatrix);
    float wetO = wetOpen(vWetP);
    wetK = uWet * mix(0.3, 1.0, smoothstep(-0.2, 0.7, wn.y)) * wetO;   // tops wettest, sides less, undersides and shelter dry
    diffuseColor.rgb *= mix(1.0, ${dark.toFixed(3)}, wetK);
    roughnessFactor = mix(roughnessFactor, min(roughnessFactor, ${gloss.toFixed(3)}), wetK);
    ${puddles ? `// puddles on flat open ground, spreading as the rain goes on; mirror-smooth and rippled while it falls
    vec2 wq = pxReflSnap(vWetP.xz);   // (in the reflections' squares, render/pxrefl.js: its edge and its rings)
    float pn = wetNoise(wq * 0.11) * 0.65 + wetNoise(wq * 0.37 + 5.3) * 0.35, th = mix(1.08, 0.6, uWet);
    wetPud = smoothstep(th, th + 0.05, pn) * smoothstep(0.965, 0.995, wn.y) * wetO * (1.0 - smoothstep(22.0, 45.0, distance(vWetP, cameraPosition)));   // (far off, a puddle at a low angle mirrors the hazy sky white, like snow)
    if (wetPud > 0.0) {   // (the rings only where water stands)
    diffuseColor.rgb *= mix(1.0, 0.38, wetPud); roughnessFactor = mix(roughnessFactor, 0.16, wetPud);
    vec2 sl = wetRipples(wq, uRainT) * uRainK; vec3 pw = normalize(vec3(-sl.x, 1.0, -sl.y));
    normal = normalize(mix(normal, normalize((viewMatrix * vec4(pw, 0.0)).xyz), wetPud)); }` : ''}
  }
  #include <lights_physical_fragment>`;
const wetRad = (shine) => `#include <lights_fragment_maps>
  radiance *= 1.0 + wetK * ${shine.toFixed(2)};   // (wet things mirror more of the sky)`;

// Add the wet look to a shader being compiled (for materials that already patch their own shaders)
export function patchWet(sh, { dark = 0.62, gloss = 0.3, puddles = false, shine = 0.5 } = {}) {
  Object.assign(sh.uniforms, WET_U);
  sh.vertexShader = 'varying vec3 vWetP;\n' + sh.vertexShader.replace('#include <project_vertex>', WET_VERT);
  sh.fragmentShader = WET_PARS + sh.fragmentShader.replace('#include <lights_physical_fragment>', wetFrag(dark, gloss, puddles)).replace('#include <lights_fragment_maps>', wetRad(shine));
}
// Make a material wettable (on top of any patch it has). Each kind gets its own program key, so materials with
// different settings never share a compiled shader by mistake.
const OPTS = new WeakMap();
export function wettable(mat, opts = {}) {
  const base = mat.onBeforeCompile, key = mat.customProgramCacheKey(), o = { dark: 0.62, gloss: 0.3, puddles: false, shine: 0.5, ...opts };
  mat.onBeforeCompile = (sh, r) => { base?.call(mat, sh, r); patchWet(sh, o); };
  mat.customProgramCacheKey = () => `${key}|wet${o.dark},${o.gloss},${o.shine},${o.puddles ? 1 : 0}`;
  OPTS.set(mat, o); return mat;
}
// A copy of a material (clones lose their shader patches) made wettable the same way
export const wetLike = (copy, source) => (OPTS.has(source) ? wettable(copy, OPTS.get(source)) : copy);
