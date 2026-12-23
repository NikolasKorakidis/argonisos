// Stone (the player, 21 Nov: "the rocks and the boulders look very flat now, very simple, very boring"): one look for
// every rock on the island, the meadows' boulders and the forest's, the stones on the coast and up Olympos, the pebbles
// and the stones you pick up, the sites' boulders and cairns. Low-poly as everything else is, the detail laid on in the
// shader in world space, so it costs no geometry, no textures per model and no extra draws:
//   a grain and slabs split by fine cracks, projected along each facet's own face (so the pattern turns with the facets
//   and follows them, as a chisel's would), at two sizes so no tiling shows; bedding, thin dark seams dipping a little
//   each rock its own way; each rock its own shade and hue, from a hash of where it stands; its facets' ridges caught
//   pale by the light and its creases darker, and its hollows darker than its knuckles (rockEdges, worked out once per
//   model from how its faces meet); lichen and moss on what faces up, green and thick in the woods, a pale crust bleached
//   by the sun in the open meadows, sparse up the mountain and none where the sea washes; and dark and glossy when wet
//   (wetness.js). It fades to the plain colour with distance, where the mipmaps would only grey it. Its colour is looked up
//   on a grid of texels when the Pixel texture setting is on (render/pixel.js), its relief and so its light are not.
// One shader for all of them: each material made stony here shares its program with every other made the same way.
import * as THREE from 'three';
import { hash21, tileNoise, seeded } from '../util/math.js';
import { wettable } from './wetness.js';
import { ATMO } from '../render/atmosphere.js';
import { PIXEL_GLSL, PIXEL_U, ownTexels } from '../render/pixel.js';
import { SHADES } from '../render/bodyshade.js';

// ---- One tileable texture, made here at start-up: R the stone's tone (slabs, each its own, and the cracks between
// them dark), G its relief (the slabs rounded off towards their cracks, and the grain), B where lichen grows (blotches),
// A a broad variation. (The terrain's bare rock, terrain.js rockGround, is made the same way, at a larger scale.)
export const STONE_TEX = (() => {
  const N = 256, r = seeded(4271), d = new Uint8Array(N * N * 4);
  const noise = (period, oct, seed) => tileNoise(N, period, oct, (x, z) => hash21(x + seed, z - seed));
  const grain = noise(48, 3, 5), broad = noise(4, 3, 13), lichen = noise(10, 4, 29), wa = noise(5, 3, 37), wb = noise(5, 3, 43);
  // (the edges of a Voronoi pattern warped by noise, so the cracks wander and kink; C cells across the tile, each with a
  // tone of its own, split again by finer cracks, three times as many)
  const grid = (C) => Array.from({ length: C * C }, () => [r(), r(), r()]);
  const cells = (u, v, C, P) => { const ci = Math.floor(u), cj = Math.floor(v); let f1 = 9, f2 = 9, id = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const i = ci + di, j = cj + dj, p = P[((j % C) + C) % C * C + ((i % C) + C) % C], dd = Math.hypot(i + p[0] - u, j + p[1] - v);
      if (dd < f1) { f2 = f1; f1 = dd; id = p[2]; } else if (dd < f2) f2 = dd;
    }
    return [f2 - f1, id]; };
  const C = 3, big = grid(C), fine = grid(3 * C);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = y * N + x, g = grain[k], ox = (wa[k] - 0.5) * 0.8, oz = (wb[k] - 0.5) * 0.8;
    const [e1, id] = cells(x / N * C + ox, y / N * C + oz, C, big), [e2, id2] = cells(x / N * 3 * C + ox * 2, y / N * 3 * C + oz * 2, 3 * C, fine);
    const c1 = Math.min(1, e1 / (0.04 + wa[k] * 0.05)), c2 = 1 - (1 - Math.min(1, e2 / 0.07)) * 0.3;   // (the cracks' widths vary along them; the fine ones fainter)
    const tone = (0.62 + id * 0.3 + (id2 - 0.5) * 0.14 + (g - 0.5) * 0.45) * (0.42 + 0.58 * c1 * c1) * c2;
    const relief = Math.min(1, e1 / 0.45) * 0.5 + Math.min(1, e2 / 0.25) * 0.2 + g * 0.3;
    d.set([Math.min(255, tone * 255), relief * 255, lichen[k] * 255, broad[k] * 255], k * 4);
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
})();

// ---- How a model's faces meet, worked out once per model (non-indexed, flat-faceted, as the packs' rocks come): for
// each corner of each face, aEdge xyz its distance (in the model's units) from the face's three edges (each corner's own
// height over the edge opposite it, the others 0: drawn across the face this gives the distance to each edge exactly)
// and w how far that corner stands out from its neighbours (1 level, more on a knuckle, less in a hollow); aRidge, for
// the face, how sharply each of its edges turns (positive a ridge, negative a crease, 0 where it meets nothing).
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _n = new THREE.Vector3(), _e = new THREE.Vector3();
export function rockEdges(geo) {
  if (geo.attributes.aEdge || geo.index) return geo;
  const P = geo.attributes.position, T = P.count / 3, key = (i) => `${Math.round(P.getX(i) * 1e3)},${Math.round(P.getY(i) * 1e3)},${Math.round(P.getZ(i) * 1e3)}`;
  const fn = new Float32Array(T * 3), fc = new Float32Array(T * 3), edges = new Map(), corner = new Map();
  for (let t = 0; t < T; t++) {
    _a.fromBufferAttribute(P, t * 3); _b.fromBufferAttribute(P, t * 3 + 1); _c.fromBufferAttribute(P, t * 3 + 2);
    _n.crossVectors(_e.subVectors(_b, _a), _c.clone().sub(_a)); const area = _n.length(); _n.normalize(); fn.set([_n.x, _n.y, _n.z], t * 3);
    fc.set([(_a.x + _b.x + _c.x) / 3, (_a.y + _b.y + _c.y) / 3, (_a.z + _b.z + _c.z) / 3], t * 3);
    for (let k = 0; k < 3; k++) {
      const i = t * 3 + k, j = t * 3 + (k + 1) % 3, o = t * 3 + (k + 2) % 3, ki = key(i), kj = key(j), ek = ki < kj ? ki + '|' + kj : kj + '|' + ki;
      (edges.get(ek) || edges.set(ek, []).get(ek)).push(t, (k + 2) % 3);   // (the face, and its corner opposite this edge)
      const q = corner.get(ki) || corner.set(ki, { n: new THREE.Vector3(), p: new THREE.Vector3().fromBufferAttribute(P, i), nb: new Map() }).get(ki);
      q.n.addScaledVector(_n, area); q.nb.set(kj, j); q.nb.set(key(o), o);   // (its two neighbours round this face)
    }
  }
  const ridge = new Float32Array(T * 3), edge = new Float32Array(T * 12), d = (t, k) => fn[t * 3] * (fc[k * 3] - fc[t * 3]) + fn[t * 3 + 1] * (fc[k * 3 + 1] - fc[t * 3 + 1]) + fn[t * 3 + 2] * (fc[k * 3 + 2] - fc[t * 3 + 2]);
  for (const list of edges.values()) {
    if (list.length !== 4) continue;   // (an open edge, or three faces on one: left alone)
    const [t1, o1, t2, o2] = list, cos = fn[t1 * 3] * fn[t2 * 3] + fn[t1 * 3 + 1] * fn[t2 * 3 + 1] + fn[t1 * 3 + 2] * fn[t2 * 3 + 2];
    const sharp = Math.min(1, Math.max(0, (0.996 - cos) / 0.2)), v = (d(t1, t2) + d(t2, t1) < 0 ? 1 : -1) * Math.sqrt(sharp);   // (the other face's middle behind this one's plane: a ridge)
    ridge[t1 * 3 + o1] = v; ridge[t2 * 3 + o2] = v;
  }
  for (const q of corner.values()) {   // (a corner's standing out: how far it lies above its neighbours' middle, along its own normal, for the size of its faces)
    q.n.normalize(); let m = 0, L = 0; _e.set(0, 0, 0); for (const i of q.nb.values()) { _a.fromBufferAttribute(P, i); _e.add(_a); L += _a.distanceTo(q.p); m++; }
    q.out = m ? Math.max(-1, Math.min(1, q.n.dot(_b.subVectors(q.p, _e.divideScalar(m))) / (L / m) * 2.5)) : 0;
  }
  for (let t = 0; t < T; t++) for (let k = 0; k < 3; k++) {
    const i = t * 3 + k; _a.fromBufferAttribute(P, i); _b.fromBufferAttribute(P, t * 3 + (k + 1) % 3); _c.fromBufferAttribute(P, t * 3 + (k + 2) % 3);
    const base = _c.clone().sub(_b), h = _n.crossVectors(base, _e.subVectors(_a, _b)).length() / Math.max(base.length(), 1e-6);   // (the corner's height over the edge opposite it)
    edge[i * 4 + k] = h; edge[i * 4 + 3] = 1 + 0.5 * (corner.get(key(i))?.out ?? 0);
  }
  const rg = new Float32Array(T * 9); for (let t = 0; t < T; t++) for (let k = 0; k < 3; k++) rg.set(ridge.subarray(t * 3, t * 3 + 3), (t * 3 + k) * 3);
  geo.setAttribute('aEdge', new THREE.BufferAttribute(edge, 4)); geo.setAttribute('aRidge', new THREE.BufferAttribute(rg, 3));
  return geo;
}

// ---- The shader
const VERT_PARS = `varying vec3 vStoneP, vStoneN; varying float vStoneS, vStoneH;
  #ifdef STONE_EDGES
  attribute vec4 aEdge; attribute vec3 aRidge; varying vec4 vStoneE; varying vec3 vStoneR;
  #endif
`;
const VERT = `#include <project_vertex>
  {
    #ifdef USE_INSTANCING
      mat4 stM = modelMatrix * instanceMatrix;
      vStoneS = fract(sin(dot(floor(stM[3].xz * 4.0), vec2(12.9898, 78.233))) * 43758.5453);   // (each rock its own, from where it stands)
    #else
      mat4 stM = modelMatrix; vStoneS = 0.37;   // (a site's stones, merged into one: their shades come from the broad variation)
    #endif
    vStoneP = (stM * vec4(transformed, 1.0)).xyz; vStoneN = normalize(mat3(stM) * objectNormal);
    vStoneH = (vStoneP.y - stM[3].y) / max(length(stM[1].xyz), 1e-3);   // (how high up the rock, in its own size: the moss creeps over from its top)
    #ifdef STONE_EDGES
      vStoneE = vec4(aEdge.xyz * length(stM[0].xyz), aEdge.w); vStoneR = aRidge;   // (the distances in metres, as the rock is drawn)
    #endif
  }`;
// (the woods texture, atmosphere.js: how wooded each place is (r), for the moss)
export const STONE_GLSL = `uniform sampler2D uStoneTex, uWoods; uniform float uWoodsExt;
  ${PIXEL_GLSL}
  // The rock's painted surface (render/paint.js) on the face of the box the facet turns to most (fN, the facet's own normal),
  // k texels to the metre, l how far a pixel reaches along the face, in metres (PX_REACH): paint in texels, for the
  // colour; rough the same smooth, for the relief; mid the texel's middle, in metres on that face, for whatever else is
  // looked up there; to the way there on the screen, in pixels; cell its side in metres
  struct Stone { vec4 paint, rough; vec2 mid, to; float cell; };
  Stone stoneAt(vec3 p, vec3 fN, float k, vec2 l) {
    vec3 a = pxFace(fN); vec2 q = (a.x > a.y && a.x > a.z ? p.zy : a.y > a.z ? p.xz + 0.37 : p.xy + 0.71) * k, w = fwidth(q);
    float g = pxGrowL(q, l.x * k, l.y * k); Stone s; s.rough = pxPaintS(q, 0.0); s.paint = pxPaint(q * g, w * g, g, 0.0); s.cell = 1.0 / (k * g); s.mid = (floor(q * g) + 0.5) * s.cell; s.to = pxaTo(q * g);
    if (uTexel <= 0.0) { s.paint = s.rough; s.mid = q / k; }
    return s;
  }
  // The same for a face too big for one drawing (Olympos's walls: a tile of it is ten metres, and stamped over six hundred its
  // slabs stood in rows): each stretch of it takes another part of the drawing, by a broad noise, and one gives way to the
  // next along the slabs' own edges, whichever of the two is the paler there going on top
  vec4 stoneTile(vec2 q, vec2 w, float g, float i) { q += floor(fract(vec2(i * 0.618, i * 0.7549)) * 16.0) * 16.0; return uTexel > 0.0 ? pxPaint(q * g, w * g, g, 0.0) : textureLod(uPaint, vec3(q / 256.0, 0.0), log2(max(max(w.x, w.y), 1.0))); }
  // (mean: the drawing's tone there without its lines, to take a slab's own shade out by)
  vec4 stoneWall(vec3 p, vec3 fN, float k, vec2 l, sampler2D noise, out float mean) {
    vec3 a = pxFace(fN); vec2 q = (a.x > a.y && a.x > a.z ? p.zy : a.y > a.z ? p.xz + 0.37 : p.xy + 0.71) * k, w = fwidth(q);
    float g = pxGrowL(q, l.x * k, l.y * k), n = textureLod(noise, (floor(q * g) + 0.5) / (g * k * 53.0), 2.0).a * 11.0, i = floor(n);
    vec4 A = stoneTile(q, w, g, i), B = stoneTile(q, w, g, i + 1.0); bool b = n - i + (B.r - A.r) * 0.9 > 0.5; i += float(b);
    mean = textureLod(uPaint, vec3((q + floor(fract(vec2(i * 0.618, i * 0.7549)) * 16.0) * 16.0) / 256.0, 0.0), max(3.3, 1.0 - log2(g))).r; return b ? B : A;
  }
  float stoneK() { return (uTexel > 0.0 ? uTexel : 16.0) * 2.0; }   // (twice the world's texels to the metre: a drawing needs them)
`;
const FRAG_PARS = `#define SUN_FACES
varying vec3 vStoneP, vStoneN; varying float vStoneS, vStoneH; uniform float uStoneD;
  #ifdef STONE_EDGES
  varying vec4 vStoneE; varying vec3 vStoneR;
  #endif
  ${STONE_GLSL}`;
const FRAG = `#include <color_fragment>
  float stoneRelief = 0.0;
  {
    vec3 fN = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)) * mat3(viewMatrix));   // (the facet's own face, flat)
    float sd = vStoneS, dist = length(vViewPosition), near = 1.0 - smoothstep(30.0, 90.0, dist);
    vec3 p = vStoneP + vec3(sd * 31.0, sd * 7.0, sd * 17.0);
    float tx = stoneK() * uStoneD;   // (texels to the metre: the rock's own density, finer on what's seen up close: stony's fine)
    Stone st = stoneAt(p, fN, tx, PX_REACH); vec2 sg = vec2(st.cell * 0.4, 0.0);
    vec4 sc = textureGrad(uStoneTex, st.mid / 4.2, sg / 4.2, sg.yx / 4.2);   // (where lichen grows, at the texel's middle)
    float broad = pixelTexL(uStoneTex, vStoneP.xz / 17.0 + sd, tx * 17.0, PX_REACH * tx).a, tone = st.paint.r * (0.84 + broad * 0.32);
    // each rock its own hue and shade: a little warmer or cooler, lighter or darker; and greyed a touch towards limestone
    float l0 = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
    vec3 c = diffuseColor.rgb * tone * pxPaintHue(st.paint.b) * mix(vec3(1.05, 1.0, 0.93), vec3(0.95, 0.99, 1.06), fract(sd * 3.7)) * (0.86 + 0.26 * fract(sd * 7.3));
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, 0.68) * 0.95;
    #ifdef STONE_EDGES
      // the ridges caught pale and the creases dark, a texel wide and drawn in the same squares (they were soft lines a hand
      // across, and a boulder looked cast in wax), broken here and there as a worn edge is; its knuckles lighter than its hollows
      vec3 ed = vStoneE.xyz, em = ed + dFdx(ed) * st.to.x + dFdy(ed) * st.to.y, at1 = 1.0 - step(vec3(st.cell), em), at2 = 1.0 - step(vec3(st.cell * 2.0), em);   // (where the texel's middle lies)
      float ridge = min(dot(at1, max(vStoneR, 0.0)), 1.0), crease = min(dot(at2, max(-vStoneR, 0.0)), 1.0), knuckle = vStoneE.w - 1.0, fine = 1.0 - smoothstep(0.1, 0.4, st.cell);
      c *= (1.0 + 0.3 * ridge * fine * step(0.42, st.paint.g + (st.paint.r - 1.0) * 0.5)) * (1.0 - 0.3 * crease * (0.4 + 0.6 * fine)) * (1.0 + 0.4 * knuckle);
    #endif
    // lichen and moss on what faces up: as much as the place is wooded, green and thick there, a pale crust bleached by
    // the sun out in the open; thinner high up the mountain and none where the sea washes over
    float wood = smoothstep(0.1, 0.55, texture2D(uWoods, vStoneP.xz / uWoodsExt + 0.5).r), up = vStoneN.y;
    float cover = (0.3 + 0.18 * wood) * smoothstep(1.5, 5.0, vStoneP.y) * (1.0 - 0.75 * smoothstep(220.0, 420.0, vStoneP.y));
    float m = smoothstep(1.0 - cover, 1.16 - cover, sc.b * 0.6 + st.paint.g * 0.3 + broad * 0.12 + (up - 0.5) * 0.4 + (clamp(vStoneH, 0.0, 1.5) - 0.6) * 0.3) * smoothstep(0.0, 0.55, up + (st.paint.g - 0.5) * 0.5);   // (it gathers in the hollows and along the crevices)
    vec3 lich = vec3(l0 * (0.4 + 0.6 * st.paint.r)) * mix(vec3(1.2, 1.17, 0.96), vec3(0.52, 0.86, 0.28), wood);   // (over the cracks: it grows across them)
    c = mix(c, lich, m * mix(0.75, 1.0, wood));
    stoneRelief = st.rough.a * 0.9 * near * (1.0 - m * 0.4);   // (from the smooth drawing: from the texels it would step, and the light with it)
    // Pixel art (render/pixel.js): none of the texture above, the stone painted texel by texel as a pixel artist would
    // (pxaStone: slabs of a few tones of one ramp, lit on their upper left, a crack a dark line with a lit lip); the facets'
    // ridges a tone lighter and the creases a tone darker, texel by texel; the moss and lichen in clusters over it; no
    // relief (the light is the facets' own, at the texels' middles). Each rock its own shade and hue, as above.
    #ifdef PXA_ON
    {
      vec3 fa = pxFace(fN); vec2 q = (fa.x > fa.y && fa.x > fa.z ? p.zy : fa.y > fa.z ? p.xz + 0.37 : p.xy + 0.71) * tx;
      q *= pxGrowD(q, dFdx(q), dFdy(q)); float ks = 1.0; pxaSet(q, ks);
      vec3 b0 = diffuseColor.rgb * mix(vec3(1.05, 1.0, 0.93), vec3(0.95, 0.99, 1.06), fract(sd * 3.7)) * (0.86 + 0.26 * fract(sd * 7.3)); b0 = mix(vec3(dot(b0, PXA_LUM)), b0, 0.68) * 0.95;
      float t = pxaStone(floor(q) + 0.5, 9.0);
      #ifdef STONE_EDGES
        vec3 em = vStoneE.xyz + dFdx(vStoneE.xyz) * pxaD.x + dFdy(vStoneE.xyz) * pxaD.y, near1 = step(em, vec3(1.0 / max(tx, 1e-3)));   // (the texel's middle within a texel of an edge)
        t = clamp(t + (dot(near1, max(vStoneR, 0.0)) > 0.5 ? 1.0 : 0.0) - (dot(near1, max(-vStoneR, 0.0)) > 0.5 ? 1.0 : 0.0) + (vStoneE.w > 1.15 ? 1.0 : vStoneE.w < 0.85 ? -1.0 : 0.0), 0.0, 4.0);
      #endif
      vec2 cl = floor(q); float mz = m + (pxaV(cl / 3.0) - 0.5) * 0.5 + (pxaH(cl) - 0.5) * 0.15;
      vec3 pc = mz > 0.62 ? pxaRamp(pxaPal(lich, 0.0), clamp(t, 1.0, 3.0) + (pxaV(cl / 2.0 + 7.0) > 0.6 ? 1.0 : 0.0)) : pxaRamp(pxaPal(b0, 0.0), t);
      c = mix(b0, pc, ks); stoneRelief = 0.0;
    }
    #endif
    diffuseColor.rgb = c;
  }`;
// the relief tilts the normal (bump mapping from screen-space derivatives, as the terrain's rock does)
const BUMP = `#include <normal_fragment_maps>
  {
    vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
    float det = dot(sx, r1) * faceDirection, hx = dFdx(stoneRelief) * 0.09, hy = dFdy(stoneRelief) * 0.09;
    normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2));
  }`;
const U = { uStoneTex: { value: STONE_TEX }, uWoods: ATMO.tWoods, uWoodsExt: ATMO.woodsExt, ...PIXEL_U };
// Make a standard material stony (on top of any patch it has), and wettable unless it already is (wet: false). edges:
// its models carry rockEdges' corners and ridges. Every material made the same way shares one program.
// (fine: how many times finer its texels are than the setting's, for rock seen at the hero's own scale: the title's crag on
// the summit; a uniform of the material's own, so the program is the one every stone shares)
export function stony(mat, { edges = false, wet = { dark: 0.55, gloss: 0.7, shine: 0.1 }, fine = 1 } = {}) {
  if (wet) wettable(mat, wet);
  const base = mat.onBeforeCompile, key = mat.customProgramCacheKey() + (edges ? '|stoneE' : '|stone'), D = { value: fine };
  const def = edges ? '#define STONE_EDGES\n' : '';   // (in the code, not the material's defines: a copy of a standard material loses those)
  mat.onBeforeCompile = (sh, r) => {
    base?.call(mat, sh, r); Object.assign(sh.uniforms, U); sh.uniforms.uStoneD = D;
    sh.vertexShader = def + VERT_PARS + sh.vertexShader.replace('#include <project_vertex>', VERT);
    sh.fragmentShader = SHADES + def + FRAG_PARS + sh.fragmentShader.replace('#include <color_fragment>', FRAG).replace('#include <normal_fragment_maps>', BUMP);
  };
  mat.customProgramCacheKey = () => key;
  return ownTexels(mat);
}
// The streamed rocks, boulders and pebbles (vegetation.js; their colours baked in the vertices, their faces' edges marked)
export const ROCK_MAT = stony(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), { edges: true });
