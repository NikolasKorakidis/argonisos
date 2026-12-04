// Ground under buildings: pieces you build reshape the ground beneath them, so on a slope the terrain neither pokes up
// through the boards nor leaves them hanging in the air (tester feedback, 19 Oct). Each piece standing on the ground is a
// rotated rectangle with a level: inside it the ground is cut down to that level where it's higher and, for a piece
// near the ground, filled up to it where it's lower; just outside, it eases back to the land with a cut slope and a
// fill bank. Cuts always win, so where two pieces meet the earth never rises through either's floor. The world's real
// heights never change (nothing to save): the terrain shader moves its vertices, the grass map its blades, and the
// player and creatures walk on groundAt() instead of the raw height.
import * as THREE from 'three';
import { heightAt } from './gen.js';

// Every cut reaches the terrain shader, not just the nearest few (review, Dec: with 48, a big base showed the land through
// its far floors while walking went by all of them). Both sides find a point's cuts by an 8 m grid (G), each cut listed in
// every cell its box reaches (BOX metres past its rectangle's half sizes, the reach the rule has always asked for), so
// the ground, the shader, the grass map and pickups still go by one rule and a point asks only the cuts that can touch it.
// The shader's grid is GN cells square round the player (re-laid as he goes more than RECENTRE metres from its middle),
// in three data textures: each cell's first entry and count (uCutG), the entries, cut numbers (uCutI), and each cut's
// three rows of numbers (uCutD).
const G = 8, BOX = 8, GN = 64, RECENTRE = 64, IW = 1024;
// where it's cut, the ground stays at the level a little past the edge (edge), then rises (cut, m per m: a floor's gentle,
// a wall's steep so there's no trench on the uphill side); where it's filled, a flat shoulder runs out past the edge
// (shoulder: wide enough that the 2 m terrain mesh has a vertex on it, so no gap shows under a thin wall) before the
// bank falls away (fill, m per m)
export const SHAPE = { floor: { edge: 0.15, cut: 0.6, shoulder: 0.7, fill: 0.8 }, wall: { edge: 0.05, cut: 4, shoulder: 1.1, fill: 0.8 } };
const cuts = new Map();       // key → { x, z, hw, hd, cs, sn, y, fill, edge, cut, shoulder, bank, cells }
const cells = new Map();      // 'i,j' (G m cells) → the cuts whose box reaches into it
let dirty = true;
export const onCutsChanged = new Set();

const dataTex = (w, h, format, n) => { const t = new THREE.DataTexture(new Float32Array(w * h * n), w, h, format, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; };
export const CUT_U = {
  uCutG: { value: dataTex(GN, GN, THREE.RGFormat, 2) },   // per cell: first entry, how many
  uCutI: { value: dataTex(IW, 1, THREE.RedFormat, 1) },   // entries: cut numbers
  uCutD: { value: dataTex(4, 1, THREE.RGBAFormat, 4) },   // per cut (a row): x, z, cos, sin · half width, half depth, level, edge · cut slope, fill slope, fills (0/1), shoulder
  uCutO: { value: new THREE.Vector4(0, 0, G, GN) },       // the grid's corner (x, z), its cell size and how many cells across
};
const half = (c) => c.hw + c.hd + BOX;
function list(c, on) {
  const r = half(c), i0 = Math.floor((c.x - r) / G), i1 = Math.floor((c.x + r) / G), j0 = Math.floor((c.z - r) / G), j1 = Math.floor((c.z + r) / G);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const k = i + ',' + j, a = cells.get(k);
    if (on) { if (a) a.push(c); else cells.set(k, [c]); } else if (a) { const n = a.indexOf(c); if (n >= 0) a.splice(n, 1); if (!a.length) cells.delete(k); }
  }
}

// c: { x, z, hw, hd, rot, y, fill, shape: SHAPE.floor | SHAPE.wall, look }, or null to remove (look: only for the eye, as the
// ghost's preview while you aim a floor: the terrain and grass show it, but nobody walks on it)
// (the listeners are told the cut as it was and as it is, either missing, so they can redo only the ground it reaches)
export function setCut(key, c) {
  const was = cuts.get(key);
  if (was) list(was, false);
  if (c) { const sh = c.shape || SHAPE.floor, n = { ...c, cs: Math.cos(c.rot || 0), sn: Math.sin(c.rot || 0), edge: sh.edge, cut: sh.cut, shoulder: sh.shoulder, bank: sh.fill, fill: !!c.fill }; cuts.set(key, n); list(n, true); }
  else if (!cuts.delete(key)) return;
  dirty = true; for (const f of onCutsChanged) f(was, cuts.get(key));
}
// how far round its middle a cut reshapes the ground (its rectangle, the shoulder and the longest bank)
export const cutReach = (c) => Math.hypot(c.hw, c.hd) + c.shoulder + 3.5;
// how far (x, z) lies outside a cut's rectangle (negative inside)
const outside = (c, x, z) => { const dx = x - c.x, dz = z - c.z, u = Math.abs(dx * c.cs - dz * c.sn) - c.hw, v = Math.abs(dx * c.sn + dz * c.cs) - c.hd; return Math.max(u, v) > 0 ? Math.hypot(Math.max(u, 0), Math.max(v, 0)) : Math.max(u, v); };
// the ground at (x, z) once the buildings have reshaped it, from its raw height h (the same rule as the terrain shader)
export function shapeGround(h, x, z, look = false) {
  const a = cells.get(Math.floor(x / G) + ',' + Math.floor(z / G)); if (!a) return h;
  let lo = -Infinity, hi = Infinity;
  for (const c of a) {
    if (c.look && !look) continue;
    const r = half(c); if (Math.abs(x - c.x) > r || Math.abs(z - c.z) > r) continue;
    const o = outside(c, x, z);
    hi = Math.min(hi, c.y + c.cut * Math.max(0, o - c.edge)); if (c.fill) lo = Math.max(lo, c.y - c.bank * Math.max(0, o - c.shoulder));
  }
  return Math.min(Math.max(h, lo), hi);
}
export const groundAt = (x, z) => { const h = heightAt(x, z); return cuts.size ? shapeGround(h, x, z) : h; };
export const cutList = () => cuts.values();

// Lay the shader's grid out again round the player (as he goes on, or as the cuts change): every cut whose box reaches
// into it, listed by cell
const grow = (u, w, h, format, n) => { const t = u.value; if (t.image.width >= w && t.image.height >= h) return t; t.dispose(); return (u.value = dataTex(w, h, format, n)); };
export function updateCuts(pos) {
  const O = CUT_U.uCutO.value, span = GN * G, cx = O.x + span / 2, cz = O.y + span / 2;
  if (!dirty && Math.abs(pos.x - cx) < RECENTRE && Math.abs(pos.z - cz) < RECENTRE) return;
  dirty = false;
  O.x = Math.floor(pos.x / G) * G - span / 2; O.y = Math.floor(pos.z / G) * G - span / 2;
  const I0 = Math.round(O.x / G), J0 = Math.round(O.y / G), per = Array.from({ length: GN * GN }, () => []), num = new Map(), rows = [];
  for (const c of cuts.values()) {
    const r = half(c), i0 = Math.max(0, Math.floor((c.x - r) / G) - I0), i1 = Math.min(GN - 1, Math.floor((c.x + r) / G) - I0), j0 = Math.max(0, Math.floor((c.z - r) / G) - J0), j1 = Math.min(GN - 1, Math.floor((c.z + r) / G) - J0);
    if (i0 > i1 || j0 > j1) continue;
    num.set(c, rows.length); rows.push(c);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) per[j * GN + i].push(num.get(c));
  }
  const total = per.reduce((a, l) => a + l.length, 0), gT = CUT_U.uCutG.value, iT = grow(CUT_U.uCutI, IW, Math.max(1, Math.ceil(total / IW)), THREE.RedFormat, 1), dT = grow(CUT_U.uCutD, 4, Math.max(1, rows.length), THREE.RGBAFormat, 4);
  const gd = gT.image.data, id = iT.image.data, dd = dT.image.data; let e = 0;
  per.forEach((l, k) => { gd[k * 2] = e; gd[k * 2 + 1] = l.length; for (const n of l) id[e++] = n; });
  rows.forEach((c, n) => { const o = n * 16; dd.set([c.x, c.z, c.cs, c.sn, c.hw, c.hd, c.y, c.edge, c.cut, c.bank, c.fill ? 1 : 0, c.shoulder], o); });
  gT.needsUpdate = iT.needsUpdate = dT.needsUpdate = true;
}

// The terrain material: move each vertex to the reshaped ground (the same rule as shapeGround)
export function cutTerrain(mat) {
  const base = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    base?.call(mat, sh, r);
    Object.assign(sh.uniforms, CUT_U);
    sh.vertexShader = 'uniform sampler2D uCutG, uCutI, uCutD; uniform vec4 uCutO;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      { float lo = -1e9, hi = 1e9; ivec2 gc = ivec2(floor((transformed.xz - uCutO.xy) / uCutO.z)); int gn = int(uCutO.w);
        if (gc.x >= 0 && gc.y >= 0 && gc.x < gn && gc.y < gn) {
          vec2 sc = texelFetch(uCutG, gc, 0).xy; int s0 = int(sc.x), n = int(sc.y);
          for (int k = 0; k < 4096; k++) {
            if (k >= n) break;
            int j = s0 + k, i = int(texelFetch(uCutI, ivec2(j % ${IW}, j / ${IW}), 0).r);
            vec4 a = texelFetch(uCutD, ivec2(0, i), 0), b = texelFetch(uCutD, ivec2(1, i), 0), c = texelFetch(uCutD, ivec2(2, i), 0); vec2 d = transformed.xz - a.xy;
            float r = b.x + b.y + ${BOX.toFixed(1)}; if (abs(d.x) > r || abs(d.y) > r) continue;
            vec2 q = abs(vec2(d.x * a.z - d.y * a.w, d.x * a.w + d.y * a.z)) - b.xy;
            float o = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
            hi = min(hi, b.z + c.x * max(0.0, o - b.w)); if (c.z > 0.5) lo = max(lo, b.z - c.y * max(0.0, o - c.w));
          }
        }
        transformed.y = min(max(transformed.y, lo), hi); }`);
  };
  mat.customProgramCacheKey = () => 'terrainCut';
}
