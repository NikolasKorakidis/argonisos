// The props that stand about a place far out, by the hundred: the Dead Lands' (deadlands.js) and the Chimera's lair's (lair.js).
// Models from the packs (or carved ones where a pack is missing) with their colours baked into the vertices, taken down
// for our light and dusted with the place's own ash, so that a whole place is drawn in one material: what is big, merged by 90 m
// squares; what is small, by 45 m squares, sinking into the ground at its own distance as small things do everywhere
// (vegetation.js). Smoke in ribbons, and the letters cut in standing stones, are here too.
import * as THREE from 'three';
import { heightAt, hash2 } from './gen.js';
import { loadGLB, texPixels } from '../assets.js';
import { seeded, smooth, clamp } from '../util/math.js';
import { wettable } from './wetness.js';
import { pixelate } from '../render/pixel.js';
import { VEG_U } from './vegetation.js';
import { WIND_U } from './trees.js';
import { LIGHT } from './sky.js';

export const TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0);

export const MODELS = {};   // kind → [{ pos, nor, col, n, box }]: corner by corner, standing on the ground and centred
// how much of a model's own colour is kept (the packs' palettes are pale under our light, CLAUDE.md), and how much ash
// lies on what looks up
export const LOOK = { bone: { k: 0.5, ash: 0.35, sat: 0.6 }, stone: { k: 0.2, ash: 0.5, sat: 0.35, rock: 1 }, iron: { k: 0.36, ash: 0.32, sat: 0.7 }, wood: { k: 0.3, ash: 0.45, sat: 0.5 }, burnt: { k: 0.1, ash: 0.22, sat: 0.3 }, crag: { k: 0.17, ash: 0.5, sat: 0.35, rock: 1 }, bird: { k: 0.12, ash: 0, sat: 0.4 } };
export const WARM = [1.1, 0.99, 0.86], ASH = [0.235, 0.2, 0.165], lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const hex = (h) => [lin(((h >> 16) & 255) / 255), lin(((h >> 8) & 255) / 255), lin((h & 255) / 255)];

async function model(file, L) {
  const gl = await loadGLB('pack/' + file); gl.scene.updateMatrixWorld(true); const pos = [], nor = [], col = [], v = new THREE.Vector3(), jobs = [];
  gl.scene.traverse((m) => { if (m.isMesh) jobs.push(m); });
  for (const m of jobs) {
    const mt = [].concat(m.material)[0], px = mt.name.startsWith('tex:') ? await texPixels(`pack/tex/${mt.name.slice(4)}.webp`).catch(() => null) : null, g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, K = g.attributes.color, nm = new THREE.Matrix3().getNormalMatrix(m.matrixWorld), c0 = mt.color || new THREE.Color(1, 1, 1);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); pos.push(v.x, v.y, v.z); if (N) v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); else v.set(0, 1, 0); nor.push(v.x, v.y, v.z);
      let r = c0.r, gg = c0.g, b = c0.b;
      if (px && U) { const fr = (q) => q - Math.floor(q), x = Math.min(px.n - 1, Math.floor(fr(U.getX(i)) * px.n)), y = Math.min(px.n - 1, Math.floor(fr(U.getY(i)) * px.n)), o = (y * px.n + x) * 4; r = lin(px.d[o] / 255); gg = lin(px.d[o + 1] / 255); b = lin(px.d[o + 2] / 255); }
      if (K) { r *= K.getX(i); gg *= K.getY(i); b *= K.getZ(i); }
      if (L.hide && b > r) { const k = (r + gg + b) / 3; r = k * 0.36; gg = k * 0.29; b = k * 0.23; }   // (what skin is left on it, sea-blue in the pack, dried to black leather)
      col.push(r, gg, b);
    }
  }
  return shaped(...thin(pos, nor, col, L.tris), L);
}
// Fewer triangles: corners drawn together onto a grid, finer first, until few enough are left; what shrank to a line goes
function thin(pos, nor, col, most) {
  if (!most || pos.length / 9 <= most) return [pos, nor, col];
  for (let c = 0.012; ; c *= 1.2) {
    const P = pos.map((v) => Math.round(v / c) * c), keep = []; for (let i = 0; i < P.length; i += 9) { const s = (a, b) => P[i + a] === P[i + b] && P[i + a + 1] === P[i + b + 1] && P[i + a + 2] === P[i + b + 2]; if (!s(0, 3) && !s(3, 6) && !s(0, 6)) keep.push(i); }
    if (keep.length > most && c < 0.2) continue;
    const a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3(), out = [[], [], []];
    for (const i of keep) { a.set(P[i + 3] - P[i], P[i + 4] - P[i + 1], P[i + 5] - P[i + 2]); b.set(P[i + 6] - P[i], P[i + 7] - P[i + 1], P[i + 8] - P[i + 2]); n.crossVectors(a, b).normalize(); for (let k = 0; k < 9; k++) { out[0].push(P[i + k]); out[2].push(col[i + k]); } for (let k = 0; k < 3; k++) out[1].push(n.x, n.y, n.z); }
    return out;
  }
}
// stood up (its longest way y, a sword with its hilt on top), made h metres long, its foot at 0 and centred
function shaped(pos, nor, col, L = {}) {
  const n = pos.length / 3, box = new THREE.Box3(), v = new THREE.Vector3(); const measure = () => { box.makeEmpty(); for (let i = 0; i < n; i++) box.expandByPoint(v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2])); }; measure();
  const s = box.getSize(new THREE.Vector3()); let k = 1;
  if (L.h) { if (s.x > s.y && s.x >= s.z) for (const a of [pos, nor]) for (let i = 0; i < n; i++) { const x = a[i * 3], y = a[i * 3 + 1]; a[i * 3] = -y; a[i * 3 + 1] = x; } else if (s.z > s.y) for (const a of [pos, nor]) for (let i = 0; i < n; i++) { const z = a[i * 3 + 2], y = a[i * 3 + 1]; a[i * 3 + 2] = -y; a[i * 3 + 1] = z; } measure(); k = L.h / (box.max.y - box.min.y); }
  if (L.hilt) { let hi = 0, lo = 0; const my = (box.min.y + box.max.y) / 2; for (let i = 0; i < n; i++) { const w = Math.hypot(pos[i * 3] - (box.min.x + box.max.x) / 2, pos[i * 3 + 2] - (box.min.z + box.max.z) / 2); if (pos[i * 3 + 1] > my) hi = Math.max(hi, w); else lo = Math.max(lo, w); } if (lo > hi) for (const a of [pos, nor]) for (let i = 0; i < n; i++) { a[i * 3] *= -1; a[i * 3 + 1] *= -1; } measure(); }
  const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2, y0 = box.min.y; for (let i = 0; i < n; i++) { pos[i * 3] = (pos[i * 3] - cx) * k; pos[i * 3 + 1] = (pos[i * 3 + 1] - y0) * k; pos[i * 3 + 2] = (pos[i * 3 + 2] - cz) * k; }
  return { pos: Float32Array.from(pos), nor: Float32Array.from(nor), col: Float32Array.from(col), n, size: [(box.max.x - box.min.x) * k, (box.max.y - box.min.y) * k, (box.max.z - box.min.z) * k] };
}
// carved from plain shapes: [geometry, colour]... (for what no pack has, and where a pack is missing)
export function carved(parts, L) {
  const pos = [], nor = [], col = []; for (const [g0, c] of parts) { const g = g0.index ? g0.toNonIndexed() : g0, K = Array.isArray(c) ? c : hex(c); for (const a of g.attributes.position.array) pos.push(a); for (const a of g.attributes.normal.array) nor.push(a); for (let i = 0; i < g.attributes.position.count; i++) col.push(...K); }
  return shaped(pos, nor, col, L);
}
export const cyl = (r0, r1, h, seg = 6) => new THREE.CylinderGeometry(r1, r0, h, seg).translate(0, h / 2, 0), box = (w, h, d) => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);
export const lump = (r, seed, k = 0.3) => { const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const f = 1 + (hash2(Math.round(p.getX(i) / r * 50) + seed * 131, Math.round(p.getY(i) / r * 50) * 7 + Math.round(p.getZ(i) / r * 50) * 53) - 0.5) * k * 2; p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * 0.8, p.getZ(i) * f); } g.computeVertexNormals(); return g; };
// A place's models: looks { kind: { of: [pack files], h, tris… } }, plain { kind: () => a carved one } where the pack has none.
// A kind two places share is loaded once.
export async function loadProps(looks, plain) {
  await Promise.all(Object.entries(looks).map(async ([k, L]) => { if (MODELS[k]) return; MODELS[k] = []; const got = (await Promise.all(L.of.map((f) => model(f, L).catch(() => null)))).filter(Boolean); if (got.length) MODELS[k] = got; else if (plain[k]) MODELS[k] = [plain[k]()]; else delete MODELS[k]; }));
}

// ---- Placing: parts gathered by square and by kind (big, small, cloth), then merged
const BIG = 90, SMALL = 45, SINK = 6;
// o: { seed: of its dice, ash: the colour of what has settled on its things, warm: a tint over all of them }
export class Builder {
  constructor(St, { seed = 7717, ash = ASH, warm = WARM } = {}) { this.ash = ash; this.warm = warm; this.St = St; this.ctx = { s: { x: 0, y: 0, z: 0 }, rot: 0 }; this.big = new Map(); this.small = new Map(); this.cloth = []; this.smokes = []; this.props = []; this.d = seeded(seed); this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.q2 = new THREE.Quaternion(); this.nm = new THREE.Matrix3(); this.v = new THREE.Vector3(); }
  r(a, b) { return a + this.d() * (b - a); }
  pick(list) { return list[Math.min(list.length - 1, Math.floor(this.d() * list.length))]; }
  // a model at (x, z): o.yaw; o.s its size; o.lean how far over (radians) towards o.to (a bearing); o.lay: lying down, its
  // own x turned under; o.y: its foot's height (else the ground's, the lowest under its foot o.foot across), less o.sink;
  // o.slope: tipped to the lie of the land; o.up: lifted no more than this to rest on it, what is lower going into the ground; o.look: LOOK; o.keep: small, gone into the ground from that far off;
  // o.solid: a collider that wide (o.high tall); o.burn: 0..1 scorched towards its foot
  put(kind, x, z, o = {}) {
    const L = MODELS[kind]; if (!L) return null; const M = L[o.i !== undefined ? o.i % L.length : Math.floor(this.d() * L.length)], s = o.s ?? 1, foot = o.foot ?? 0.2;
    let y = o.y; if (y === undefined) { y = heightAt(x, z); for (let k = 0; k < 4; k++) y = Math.min(y, heightAt(x + Math.cos(k * 1.57) * foot, z + Math.sin(k * 1.57) * foot)); y = Math.max(y, heightAt(x, z) - 6); } y -= o.sink ?? 0.03;   // (on the edge of a cliff it juts out of it, rather than being lost at its foot)
    const q = this.q.setFromAxisAngle(UP, o.yaw ?? this.d() * TAU);
    if (o.lay) q.multiply(this.q2.setFromAxisAngle(this.v.set(1, 0, 0), o.lay)); if (o.roll) q.multiply(this.q2.setFromAxisAngle(this.v.set(0, 0, 1), o.roll));
    if (o.lean) { const t = o.to ?? this.d() * TAU; q.premultiply(this.q2.setFromAxisAngle(this.v.set(Math.sin(t), 0, -Math.cos(t)), -o.lean)); }
    if (o.slope) { const e = Math.max(1, foot), n = this.v.set(heightAt(x - e, z) - heightAt(x + e, z), 2 * e, heightAt(x, z - e) - heightAt(x, z + e)).normalize(); q.premultiply(this.q2.setFromUnitVectors(UP, n)); }
    this.m.compose(this.v.set(x, y, z), q, Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));
    const lift = o.lay || o.flat ? Math.min(o.up ?? 9, this.ground(M, x, y, z, o)) : 0; if (lift) this.m.elements[13] += lift;
    this.add(M, this.m, x, z, o); this.props.push({ kind, x, z, y: y + lift, small: !!o.keep, on: o.y !== undefined });
    if (o.solid) this.St.solid(this.ctx, x, z, o.solid, o.high ?? 2, y); return M;
  }
  // (lying down: raised or lowered so its lowest corner rests on the ground, sunk in by o.sink)
  ground(M, x, y, z, o) { let lo = 1e9; const v = this.v, p = M.pos, st = Math.max(1, Math.floor(M.n / 60)) * 3; for (let i = 0; i < p.length; i += st) { v.set(p[i], p[i + 1], p[i + 2]).applyMatrix4(this.m); lo = Math.min(lo, v.y - heightAt(v.x, v.z)); } return -lo - (o.sink ?? 0.03); }
  add(M, m, x, z, o) {
    const size = o.keep ? SMALL : BIG, map = o.keep ? this.small : this.big, k = Math.floor(x / size) + ',' + Math.floor(z / size), L = LOOK[o.look ?? 'iron'];
    (map.get(k) || map.set(k, []).get(k)).push({ M, m: m.clone(), L, x, z, keep: o.keep || 0, h: Math.max(...M.size) * (Array.isArray(o.s) ? Math.max(...o.s) : o.s ?? 1) + 0.4, dim: o.dim ?? 0.82 + this.d() * 0.36, tint: o.tint, burn: o.burn || 0 });
  }
  // plain shapes as one model of the moment: [[geometry, colour]...] standing at (x, z), as put
  carve(kind, parts, x, z, o) { const M = carved(parts); MODELS[kind + '#'] = [M]; this.put(kind + '#', x, z, o); delete MODELS[kind + '#']; this.props.at(-1).kind = kind; }
  merge(list, sink) {
    const { ash: ASH, warm: WARM } = this;
    const n = list.reduce((s, p) => s + p.M.n, 0), pos = new Float32Array(n * 3), nor = new Int8Array(n * 3), col = new Uint8Array(n * 4), sk = sink ? new Float32Array(n * 4) : null, v = this.v, nm = this.nm; let o = 0;
    for (const { M, m, L, x, z, keep, h, dim, tint, burn } of list) {
      nm.getNormalMatrix(m); const y0 = m.elements[13];
      for (let i = 0; i < M.n; i++, o++) {
        const a = i * 3, b = o * 3; v.set(M.pos[a], M.pos[a + 1], M.pos[a + 2]).applyMatrix4(m); pos[b] = v.x; pos[b + 1] = v.y; pos[b + 2] = v.z; const up = v.y - y0;
        v.set(M.nor[a], M.nor[a + 1], M.nor[a + 2]).applyMatrix3(nm).normalize(); nor[b] = v.x * 127; nor[b + 1] = v.y * 127; nor[b + 2] = v.z * 127;
        const K = M.col, l = K[a] * 0.3 + K[a + 1] * 0.55 + K[a + 2] * 0.15, dust = L.ash * smooth(0.1, 0.9, v.y) + L.ash * 0.35 * smooth(0.5, 0, up), f = L.k * dim * (1 - burn * smooth(h * 0.8, 0, up) * 0.8);
        for (let c = 0; c < 3; c++) { let q = (l + (K[a + c] - l) * L.sat) * f * (tint ? tint[c] : 1) * WARM[c]; q = q + (ASH[c] - q) * dust; col[o * 4 + c] = clamp(Math.sqrt(q) * 255, 0, 255); }   // (stored as its square root, for the dark end's sake: squared again in the shader)
        col[o * 4 + 3] = L.rock ? 0 : 255;   // (which paint it takes, the rock's or the soft wear: render/pixel.js pxSurface)
        if (sk) { sk[o * 4] = x; sk[o * 4 + 1] = z; sk[o * 4 + 2] = keep; sk[o * 4 + 3] = h; }
      }
    }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)).setAttribute('normal', new THREE.BufferAttribute(nor, 3, true)).setAttribute('color', new THREE.BufferAttribute(col, 4, true));
    if (sk) g.setAttribute('aSink', new THREE.BufferAttribute(sk, 4)); g.computeBoundingSphere(); return g;
  }
}
// The one material of it all, and the small things', which go down into the ground over SINK metres as you leave them
const base = () => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0 }), k = m.customProgramCacheKey(); m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n  vColor.rgb *= vColor.rgb;'); }; m.customProgramCacheKey = () => k + '|dead'; return m; };
const patch = (m, key, fn) => { const b = m.onBeforeCompile, k = m.customProgramCacheKey(); m.onBeforeCompile = (sh, r) => { b.call(m, sh, r); fn(sh); }; m.customProgramCacheKey = () => k + key; return m; };
const TEX = { paint: 'marble' };   // (its soft wear, not the rock's broken faces: this is bone, iron and old wood as well as stone)
export const MAT = pixelate(wettable(base(), { dark: 0.68, gloss: 0.35 }), 'stone', TEX);
export const MAT_SMALL = pixelate(wettable(patch(base(), 'S', (sh) => { sh.uniforms.uVegC = VEG_U.uVegC;
  sh.vertexShader = 'attribute vec4 aSink; uniform vec2 uVegC;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n  { float sk = smoothstep(aSink.z - ${SINK}.0, aSink.z, distance(aSink.xy, uVegC)); transformed.y -= sk * aSink.w; if (sk > 0.999) transformed = vec3(aSink.x, -900.0, aSink.y); }`); }), { dark: 0.68, gloss: 0.35 }), 'stone', TEX);
// (the standards' cloth: aSway how far out on the cloth each corner is, the whole rag blown along the wind)
export const MAT_CLOTH = pixelate(wettable(patch(Object.assign(base(), { side: THREE.DoubleSide }), 'C', (sh) => { Object.assign(sh.uniforms, WIND_U);
  sh.vertexShader = 'attribute float aSway; uniform vec2 uWindDir; uniform float uWindStr, uFlutT, uGustT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  { float ph = position.x * 0.7 + position.z * 0.9, sw = aSway * (0.35 + uWindStr); transformed.xz += uWindDir * sw * (0.75 + 0.35 * sin(uFlutT * 1.3 + ph - aSway * 3.0)) + vec2(-uWindDir.y, uWindDir.x) * sw * 0.35 * sin(uFlutT * 2.1 + ph * 1.7 - aSway * 5.0); transformed.y += aSway * aSway * 0.22 * (0.5 + uWindStr); }`); }), { dark: 0.6, gloss: 0.5 }), 'grain');
// The pyres still smoulder: a thread of smoke from each, a ribbon turned to the eye, leaning with the wind and spreading
// as it climbs, red at its foot by night (one mesh, one draw)
const SMOKE_U = { uTime: { value: 0 }, uCol: { value: new THREE.Color() }, uNight: { value: 0 }, uWindDir: WIND_U.uWindDir, uWindStr: WIND_U.uWindStr };
const MAT_SMOKE = new THREE.ShaderMaterial({ uniforms: SMOKE_U, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
  vertexShader: `attribute vec3 aAt; uniform float uTime, uWindStr; uniform vec2 uWindDir; varying vec2 vS; varying float vK;
    void main() { float h = position.y, s = aAt.z, k = h / 44.0; vec3 p = vec3(aAt.x, position.z + h, aAt.y); vK = s * 3.7;
      p.xz += uWindDir * (0.25 + uWindStr) * 13.0 * pow(k, 1.6) + vec2(sin(h * 0.21 - uTime * 0.5 + s), cos(h * 0.17 - uTime * 0.43 + s * 2.0)) * (0.2 + 2.4 * k);
      vec2 d = normalize(cameraPosition.xz - p.xz); float w = 0.55 + 5.2 * pow(k, 0.8); p.xz += vec2(-d.y, d.x) * position.x * w; vS = vec2(position.x * w, h); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
  fragmentShader: `uniform float uTime, uNight; uniform vec3 uCol; varying vec2 vS; varying float vK;
    float H(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float N(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(H(i), H(i + vec2(1, 0)), f.x), mix(H(i + vec2(0, 1)), H(i + vec2(1, 1)), f.x), f.y); }
    void main() { float k = vS.y / 44.0, w = 0.55 + 5.2 * pow(k, 0.8), q = 4.0; vec2 s = (floor(vS * q) + 0.5) / q;
      float e = 1.0 - smoothstep(0.25, 1.0, abs(s.x) / w), n = N(vec2(s.x * 0.5 + vK, s.y * 0.28 - uTime * 0.9)) * 0.6 + N(vec2(s.x * 1.3 - vK, s.y * 0.8 - uTime * 1.7)) * 0.4;
      float a = e * smoothstep(0.22, 0.75, n + 0.25 * e) * (1.0 - smoothstep(0.35, 1.0, k)) * smoothstep(0.0, 0.03, k) * 0.62; if (a < 0.01) discard;
      gl_FragColor = vec4(uCol * (0.75 + 0.5 * n) + vec3(1.0, 0.28, 0.07) * exp(-vS.y * 0.55) * (0.12 + 0.6 * uNight) * n, a); }` });
export function smoke(list, mid, r) {
  const pos = [], at = [], ix = []; list.forEach(([x, y, z], i) => { for (let k = 0; k <= 22; k++) for (const s of [-1, 1]) { pos.push(s, (k / 22) ** 1.3 * 44, y); at.push(x, z, i * 1.7); } const o = i * 46; for (let k = 0; k < 22; k++) ix.push(o + k * 2, o + k * 2 + 1, o + k * 2 + 2, o + k * 2 + 1, o + k * 2 + 3, o + k * 2 + 2); });
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('aAt', new THREE.Float32BufferAttribute(at, 3)).setIndex(ix); g.boundingSphere = new THREE.Sphere(mid, r);
  const m = new THREE.Mesh(g, MAT_SMOKE); m.renderOrder = 3; m.matrixAutoUpdate = false; return m;
}
// (each frame while any is near: the hour's light on it, and its clock)
export function smokeAir(t) { SMOKE_U.uTime.value = t; SMOKE_U.uNight.value = LIGHT.night; SMOKE_U.uCol.value.setRGB(0.17, 0.15, 0.135).multiplyScalar(0.08 + 0.92 * LIGHT.day); }

// Stand-ins for the warm-up at load (main.js): every program the place uses, ready before you first come near one of them
let STANDINS = null;
export function warmProps() {
  if (!STANDINS) { const g = new THREE.PlaneGeometry(0.01, 0.01), n = g.attributes.position.count; for (const [k, c] of [['color', 3], ['aSink', 4], ['aSway', 1], ['aAt', 3]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * c), c));
    STANDINS = [...[MAT, MAT_SMALL, MAT_CLOTH, MAT_SMOKE].map((m) => new THREE.Mesh(g, m)), new THREE.InstancedMesh(g, MAT, 1)]; for (const m of STANDINS) { m.frustumCulled = false; m.receiveShadow = m.castShadow = m.material !== MAT_SMOKE; } }
  return STANDINS;
}

// A model made on the spot, its own size and frame kept
Builder.prototype.put2 = function (kind, M, x, z, o) { MODELS['#'] = [M]; const r = this.put('#', x, z, o); delete MODELS['#']; this.props.at(-1).kind = kind; return r; };

// Standing stones with words cut in them, in Greek, that can be read (structures' uses 'warning'): each { x, z, yaw: the way it
// looks, cut: its lines, says: what they say, sign: (g, x, y) drawn over them, bare: no bones at its foot }, of stone tone
export function inscribed(b, St, list, tone) {
  const cv = document.createElement('canvas'); cv.width = list.length * 256; cv.height = 384; const g = cv.getContext('2d'), geos = []; g.textAlign = 'center'; g.textBaseline = 'middle';
  list.forEach((W, i) => {
    const q = W, yaw = W.yaw, lean = 0.05 + b.d() * 0.05, w = 1.7, h = 3.1 + b.d() * 0.5, G = new THREE.BoxGeometry(w, h, 0.5, 4, 6, 1).translate(0, h / 2 - 0.5, 0), p = G.attributes.position;
    for (let k = 0; k < p.count; k++) { const y = (p.getY(k) + 0.5) / h, e = hash2(Math.round(p.getX(k) * 10) + i * 97, Math.round(p.getY(k) * 10)) - 0.5, f = 1 - 0.2 * y * y; p.setXYZ(k, p.getX(k) * f + e * 0.07, p.getY(k) + (y > 0.95 ? e * 0.5 - Math.abs(p.getX(k)) * 0.25 : 0), p.getZ(k) * (1 - 0.25 * y)); }
    G.computeVertexNormals(); b.put2('stele', carved([[G, tone]]), q.x, q.z, { yaw, lean, to: yaw, look: 'stone', foot: 0.8, sink: 0, dim: 1.15, solid: 0.85, high: 3, raw: true }); const at = b.m.clone();
    if (!W.bare) for (let k = 0; k < 5; k++) b.put(b.d() < 0.6 ? 'skull' : 'bones', q.x + b.r(-1.4, 1.4) + Math.sin(yaw) * 0.9, q.z + b.r(-1.4, 1.4) + Math.cos(yaw) * 0.9, { look: 'bone', keep: 80 });
    g.save(); g.beginPath(); g.rect(i * 256, 0, 256, 384); g.clip(); const n = W.cut.length, size = Math.min(62, 400 / Math.max(...W.cut.map((t) => t.length)));
    W.sign?.(g, i * 256 + 128, 74);
    W.cut.forEach((t, k) => { const y = (W.sign ? 236 : 192) + (k - (n - 1) / 2) * 66; g.font = `700 ${size}px Stoix, Cinzel, serif`; g.fillStyle = 'rgba(255,246,226,0.35)'; g.fillText(t, i * 256 + 129.5, y + 2.5); g.fillStyle = 'rgba(16,12,9,0.95)'; g.fillText(t, i * 256 + 128, y); }); g.restore();
    const face = new THREE.PlaneGeometry(1.5, 2.2).translate(0, 1.55, 0.262), uv = face.attributes.uv; for (let k = 0; k < 4; k++) uv.setX(k, (uv.getX(k) + i) / list.length);
    const fp = face.attributes.position; for (let k = 0; k < 4; k++) fp.setZ(k, 0.25 * (1 - 0.25 * (fp.getY(k) + 0.5) / h) + 0.035);
    geos.push(face.applyMatrix4(at)); St.uses.push({ kind: 'warning', at: new THREE.Vector3(q.x, heightAt(q.x, q.z), q.z), r: 2.8, says: W.says });
  });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const out = new THREE.BufferGeometry(), pos = [], uv = [], nor = [], ix = [];
  geos.forEach((f, i) => { pos.push(...f.attributes.position.array); uv.push(...f.attributes.uv.array); nor.push(...f.attributes.normal.array); for (const k of f.index.array) ix.push(k + i * 4); });
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setIndex(ix);
  return new THREE.Mesh(out, new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, roughness: 0.95 }));
}
