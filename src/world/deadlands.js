// What stands in the Dead Lands (dead-form.js lays the land itself): the wreck of every army that came for the beast.
// Coming in by the road: the last green trees give out among bare ones; a warning cut in a standing stone, then another;
// men hung on posts; wagons that got no further. At the gap in the crags the ribs of some great beast stand over the
// road, and through them the Labyrinth shows all at once, with the battlefield before it: the line where a phalanx died,
// its shields still in their row; spears by the hundred, still leaning the way the charge went; pyres that smoulder yet; a burnt siege tower leaning at the wall it never reached; the
// skeleton of a thing as long as a ship; burial mounds, pyres and cairns of skulls; and up the avenue to the gate the
// last of them, turned to stone as they ran.
// The props are the packs' (and carved ones where a pack is missing), their colours baked into the vertices, taken down
// and dusted with ash, so that the whole place is drawn in one material: what is big, merged by 90 m squares; what is
// small, by 45 m squares, sinking into the ground at its own distance as small things do everywhere (vegetation.js);
// and the standards' cloth, which the wind moves. Everything is placed by dice of its own.
import * as THREE from 'three';
import { heightAt, slopeGrade, hash2, fbm } from './gen.js';
import { DEAD, ROAD, ROAD_W, MOUNDS, deadAt, deadWorld, deadLocal, roadAt } from './dead-form.js';
import { LAB_R } from './maze.js';
import { loadGLB, texPixels } from '../assets.js';
import { seeded, smooth, lerp, clamp } from '../util/math.js';
import { wettable } from './wetness.js';
import { pixelate } from '../render/pixel.js';
import { VEG_U } from './vegetation.js';
import { WIND_U } from './trees.js';
import { LIGHT } from './sky.js';

const TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0);
// ---- The models: each kind's looks in the packs. up: stood on its lower end, made h metres long; flat: as it lies;
// tris: the most triangles it may have (thin: the dead lie here by the hundred)
const LOOKS = {
  spear: { h: 2.35, of: [...['a', 'b', 'c'].map((k) => 'all/greekwarfare/spear-doru-' + k), 'all/polygonancientempire/sm-wep-spear-03'] },
  sword: { h: 0.95, hilt: true, of: ['a', 'b', 'd'].map((k) => 'all/greekwarfare/sword-xiphos-' + k) },
  shield: { of: ['sparta', 'athens', 'thebes', 'corinth-a', 'greekgeneral'].map((k) => 'all/greekwarfare/shield-hoplon-' + k) },
  helmet: { of: ['athenian', 'spartan', 'corithian', 'theban'].map((k) => 'all/greekwarfare/helmet-' + k) },
  arrow: { h: 0.75, of: ['all/greekwarfare/arrow-cretanarcher'] },
  skull: { of: ['all/polygongeneric/sm-gen-prop-skull-01'] },
  bones: { of: ['all/pnb-swamp-marshland/sm-prop-bone-pile-01', 'all/pnb-arid-desert/sm-prop-bones-05'] },
  ribs: { tris: 500, of: ['all/pnb-swamp-marshland/sm-prop-bone-ribcage-01'] },
  body: { tris: 900, of: ['all/polygonnature/sm-prop-skeleton-ground-01'] },
  hung: { tris: 1800, of: ['all/polygongeneric/sm-gen-chr-skeleton-01'] },
  skullPole: { of: ['all/polygonvikings/sm-prop-skull-pole-01'] },
  bull: { of: ['all/polygonvikings/sm-prop-cow-skull-01'] },
  beast: { of: ['all/pnb-tropical-jungle/sm-prop-whale-skeleton-01'], hide: true },
  rib: { of: ['all/pnb-tropical-jungle/sm-prop-whale-skeleton-rib-01'] },
  vertebra: { of: ['all/pnb-tropical-jungle/sm-prop-whale-skeleton-vertebra-01'] },
  wagon: { of: ['all/pnb-meadow-forest/sm-prop-wagon-broken-01'] },
  cart: { of: ['all/polygonancientempire/sm-prop-cart-02'] },
  spikes: { of: ['all/polygonvikings/sm-env-trench-spikes-01', 'all/polygonvikings/sm-prop-spikes-01'] },
  crag: { of: ['01', '02', '03'].map((k) => 'all/pnb-arid-desert/sm-env-rocks-spikes-large-' + k) },
  shard: { of: ['04', '05', '06'].map((k) => 'all/pnb-arid-desert/sm-env-rocks-spikey-' + k) },
  tree: { of: [...['02', '03'].map((k) => 'all/polygongeneric/sm-gen-env-tree-dead-' + k), 'all/pnb-swamp-marshland/sm-env-tree-dead-01', 'all/polygonnature/sm-tree-pine-dead-01'] },
  snag: { of: ['all/polygongeneric/sm-gen-env-tree-dead-01', ...['01', '02', '03'].map((k) => 'all/polygonnature/sm-tree-dead-' + k)] },
  ladder: { of: ['all/rpgpp-ag/rpgpp-ag-ladder-tower-01-4m'] },
  stoneMan: { h: 2.3, tris: 2400, of: ['sStatue01', 'sStatue07'] },
  torso: { of: ['sBroken1', 'sBroken4'] },
  drum: { of: ['twDrum', 'twColumnBase'] }, pile: { of: ['twMarblePile', 'twRubbleA', 'twRubbleB'] }, column: { of: ['plColumnHalf'] }, logs: { of: ['twLogs'] },
  vulture: { of: ['all/pnb-arid-desert/fx-vulture-01'] },
};
const MODELS = {};   // kind → [{ pos, nor, col, n, box }]: corner by corner, standing on the ground and centred
// how much of a model's own colour is kept (the packs' palettes are pale under our light, CLAUDE.md), and how much ash
// lies on what looks up
const LOOK = { bone: { k: 0.5, ash: 0.35, sat: 0.6 }, stone: { k: 0.2, ash: 0.5, sat: 0.35 }, iron: { k: 0.36, ash: 0.32, sat: 0.7 }, wood: { k: 0.3, ash: 0.45, sat: 0.5 }, burnt: { k: 0.1, ash: 0.22, sat: 0.3 }, crag: { k: 0.17, ash: 0.5, sat: 0.35 }, bird: { k: 0.12, ash: 0, sat: 0.4 } };
const WARM = [1.1, 0.99, 0.86], ASH = [0.235, 0.2, 0.165], lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const hex = (h) => [lin(((h >> 16) & 255) / 255), lin(((h >> 8) & 255) / 255), lin((h & 255) / 255)];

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
function carved(parts, L) {
  const pos = [], nor = [], col = []; for (const [g0, c] of parts) { const g = g0.index ? g0.toNonIndexed() : g0, K = Array.isArray(c) ? c : hex(c); for (const a of g.attributes.position.array) pos.push(a); for (const a of g.attributes.normal.array) nor.push(a); for (let i = 0; i < g.attributes.position.count; i++) col.push(...K); }
  return shaped(pos, nor, col, L);
}
const cyl = (r0, r1, h, seg = 6) => new THREE.CylinderGeometry(r1, r0, h, seg).translate(0, h / 2, 0), box = (w, h, d) => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);
const lump = (r, seed, k = 0.3) => { const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const f = 1 + (hash2(Math.round(p.getX(i) / r * 50) + seed * 131, Math.round(p.getY(i) / r * 50) * 7 + Math.round(p.getZ(i) / r * 50) * 53) - 0.5) * k * 2; p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * 0.8, p.getZ(i) * f); } g.computeVertexNormals(); return g; };
const PLAIN = {
  spear: () => carved([[cyl(0.018, 0.018, 2.1), 0x6a5238], [new THREE.ConeGeometry(0.045, 0.28, 4).translate(0, 2.2, 0), 0x8a8a84]]), sword: () => carved([[box(0.06, 0.7, 0.015), 0x9a9a94], [box(0.2, 0.04, 0.05).translate(0, 0.7, 0), 0x7a6a3a], [cyl(0.02, 0.02, 0.2).translate(0, 0.74, 0), 0x4a3424]]),
  shield: () => carved([[new THREE.SphereGeometry(0.62, 12, 5, 0, TAU, 0, 0.8).rotateX(Math.PI / 2).translate(0, 0.45, -0.43), 0x8a6a34]]), helmet: () => carved([[new THREE.SphereGeometry(0.16, 8, 6, 0, TAU, 0, 1.9).translate(0, 0.15, 0), 0x8a7040]]), arrow: () => carved([[cyl(0.008, 0.008, 0.75, 4), 0x7a6248]]),
  skull: () => carved([[new THREE.SphereGeometry(0.12, 7, 5).translate(0, 0.13, 0), 0xcfc4a8], [box(0.12, 0.08, 0.1).translate(0, 0, 0.07), 0xbfb498]]), bones: () => carved([0, 1, 2, 3].map((i) => [cyl(0.025, 0.02, 0.5, 5).rotateZ(1.5).rotateY(i * 1.1).translate(0.2, 0.05, 0), 0xc8bda0])),
  ribs: () => carved([0, 1, 2, 3].map((i) => [new THREE.TorusGeometry(0.24, 0.02, 4, 8, Math.PI).translate(0, 0.02, i * 0.13), 0xc8bda0])), body: () => carved([[new THREE.SphereGeometry(0.12, 7, 5).translate(0, 0.12, 0.8), 0xcfc4a8], ...[0, 1, 2, 3].map((i) => [new THREE.TorusGeometry(0.17, 0.018, 4, 8, Math.PI).translate(0, 0.02, 0.3 + i * 0.1), 0xc8bda0]), ...[-1, 1].map((s) => [cyl(0.03, 0.025, 0.85, 5).rotateX(-1.57).translate(s * 0.12, 0.05, 0), 0xc8bda0])]),
  hung: () => carved([[new THREE.SphereGeometry(0.12, 7, 5).translate(0, 1.65, 0), 0xcfc4a8], [cyl(0.05, 0.14, 0.6).translate(0, 0.9, 0), 0xbfb498], [cyl(0.03, 0.03, 1.7, 5).rotateZ(1.5708).translate(0.85, 1.42, 0), 0xc8bda0], ...[-1, 1].map((s) => [cyl(0.03, 0.04, 0.9, 5).translate(s * 0.1, 0, 0), 0xc8bda0])]),
  skullPole: () => carved([[cyl(0.04, 0.03, 1.3), 0x5a4632], [new THREE.SphereGeometry(0.12, 7, 5).translate(0, 1.35, 0), 0xcfc4a8]]), bull: () => carved([[box(0.3, 0.25, 0.8), 0xcfc4a8], ...[-1, 1].map((s) => [new THREE.ConeGeometry(0.06, 0.5, 6).rotateZ(-s * 1.2).translate(s * 0.4, 0.3, -0.3), 0xa89c80])]),
  rib: () => carved([[new THREE.TorusGeometry(2.6, 0.16, 6, 14, 2.1).rotateY(Math.PI / 2), 0xcfc4a8]]), vertebra: () => carved([[cyl(0.4, 0.4, 0.8, 8), 0xcfc4a8], [box(0.2, 1.4, 0.4), 0xcfc4a8]]),
  beast: () => carved([...Array.from({ length: 9 }, (_, i) => [new THREE.TorusGeometry(2.6 - Math.abs(i - 4) * 0.25, 0.14, 5, 12, Math.PI).translate(0, 0, i * 1.5 - 6), 0xcfc4a8]), [cyl(0.4, 0.15, 20, 7).rotateX(1.5708).translate(0, 2.9, -9), 0xcfc4a8]]),
  wagon: () => carved([[box(1.8, 0.15, 3.2).translate(0, 0.7, 0), 0x5a4632], ...[[-1, 1], [1, 1], [1, -1]].map(([a, b]) => [new THREE.TorusGeometry(0.6, 0.07, 5, 12).rotateY(1.5708).translate(a, 0.65, b * 1.1), 0x4a3828])]), spikes: () => carved([0, 1, 2, 3, 4].map((i) => [cyl(0.08, 0.01, 2.2, 5).rotateX(0.7).translate(i * 0.5, 0, 0), 0x5a4632])),
  crag: () => carved([0, 1, 2, 3].map((i) => [new THREE.ConeGeometry(2 - i * 0.3, 9 - i * 1.6, 5).rotateZ((i - 1.5) * 0.16).translate(i * 2 - 3, 3.6, i % 2), 0x6a645c])), shard: () => carved([[new THREE.ConeGeometry(0.4, 2, 5).translate(0, 1, 0), 0x6a645c]]),
  tree: () => carved([[cyl(0.35, 0.08, 8), 0x3a332c], ...[0, 1, 2, 3].map((i) => [cyl(0.12, 0.02, 2.6, 5).rotateZ(0.9).rotateY(i * 1.7).translate(0, 3 + i, 0), 0x3a332c])]), snag: () => carved([[cyl(0.3, 0.16, 2.8), 0x3a332c]]),
  ladder: () => carved([[box(0.08, 4.2, 0.08).translate(-0.3, 0, 0), 0x5a4632], [box(0.08, 4.2, 0.08).translate(0.3, 0, 0), 0x5a4632], ...[0, 1, 2, 3, 4, 5, 6].map((i) => [box(0.6, 0.06, 0.06).translate(0, 0.4 + i * 0.55, 0), 0x5a4632])]),
  stoneMan: () => carved([[cyl(0.4, 0.4, 0.3, 8), 0x9a948a], [cyl(0.2, 0.28, 1.2, 8).translate(0, 0.3, 0), 0x9a948a], [new THREE.SphereGeometry(0.17, 8, 6).translate(0, 1.75, 0), 0x9a948a]]), torso: () => carved([[cyl(0.25, 0.3, 1, 8), 0x9a948a]]),
  drum: () => carved([[cyl(0.45, 0.45, 0.9, 12), 0xa8a298]]), pile: () => carved([0, 1, 2, 3].map((i) => [box(0.8, 0.5, 0.7).rotateY(i).translate(i * 0.5 - 0.7, i % 2 * 0.3, (i % 3) * 0.4), 0xa8a298])), column: () => carved([[cyl(0.6, 0.52, 5, 12), 0xa8a298]]), logs: () => carved([0, 1, 2].map((i) => [cyl(0.16, 0.16, 2.4).rotateX(1.5708).translate(i * 0.34 - 0.34, 0.16, -1.2), 0x5a4632])),
};
PLAIN.cart = PLAIN.wagon;
export async function loadDeadProps() {
  await Promise.all(Object.entries(LOOKS).map(async ([k, L]) => { const got = (await Promise.all(L.of.map((f) => model(f, L).catch(() => null)))).filter(Boolean); if (got.length) MODELS[k] = got; else if (PLAIN[k]) MODELS[k] = [PLAIN[k]()]; }));
}

// ---- Placing: parts gathered by square and by kind (big, small, cloth), then merged
const BIG = 90, SMALL = 45, SINK = 6;
class Builder {
  constructor(St) { this.St = St; this.ctx = { s: { x: 0, y: 0, z: 0 }, rot: 0 }; this.big = new Map(); this.small = new Map(); this.cloth = []; this.smokes = []; this.props = []; this.d = seeded(7717); this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.q2 = new THREE.Quaternion(); this.nm = new THREE.Matrix3(); this.v = new THREE.Vector3(); }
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
    const n = list.reduce((s, p) => s + p.M.n, 0), pos = new Float32Array(n * 3), nor = new Int8Array(n * 3), col = new Uint8Array(n * 3), sk = sink ? new Float32Array(n * 4) : null, v = this.v, nm = this.nm; let o = 0;
    for (const { M, m, L, x, z, keep, h, dim, tint, burn } of list) {
      nm.getNormalMatrix(m); const y0 = m.elements[13];
      for (let i = 0; i < M.n; i++, o++) {
        const a = i * 3, b = o * 3; v.set(M.pos[a], M.pos[a + 1], M.pos[a + 2]).applyMatrix4(m); pos[b] = v.x; pos[b + 1] = v.y; pos[b + 2] = v.z; const up = v.y - y0;
        v.set(M.nor[a], M.nor[a + 1], M.nor[a + 2]).applyMatrix3(nm).normalize(); nor[b] = v.x * 127; nor[b + 1] = v.y * 127; nor[b + 2] = v.z * 127;
        const K = M.col, l = K[a] * 0.3 + K[a + 1] * 0.55 + K[a + 2] * 0.15, dust = L.ash * smooth(0.1, 0.9, v.y) + L.ash * 0.35 * smooth(0.5, 0, up), f = L.k * dim * (1 - burn * smooth(h * 0.8, 0, up) * 0.8);
        for (let c = 0; c < 3; c++) { let q = (l + (K[a + c] - l) * L.sat) * f * (tint ? tint[c] : 1) * WARM[c]; q = q + (ASH[c] - q) * dust; col[b + c] = clamp(Math.sqrt(q) * 255, 0, 255); }   // (stored as its square root, for the dark end's sake: squared again in the shader)
        if (sk) { sk[o * 4] = x; sk[o * 4 + 1] = z; sk[o * 4 + 2] = keep; sk[o * 4 + 3] = h; }
      }
    }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)).setAttribute('normal', new THREE.BufferAttribute(nor, 3, true)).setAttribute('color', new THREE.BufferAttribute(col, 3, true));
    if (sk) g.setAttribute('aSink', new THREE.BufferAttribute(sk, 4)); g.computeBoundingSphere(); return g;
  }
}
// The one material of it all, and the small things', which go down into the ground over SINK metres as you leave them
const base = () => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0 }), k = m.customProgramCacheKey(); m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\n  vColor.rgb *= vColor.rgb;'); }; m.customProgramCacheKey = () => k + '|dead'; return m; };
const patch = (m, key, fn) => { const b = m.onBeforeCompile, k = m.customProgramCacheKey(); m.onBeforeCompile = (sh, r) => { b.call(m, sh, r); fn(sh); }; m.customProgramCacheKey = () => k + key; return m; };
const TEX = { j: 0.2, b: 0.26, edge: 0.26 };   // (quieter than the sites' worked stone: bone, iron and old wood)
const MAT = pixelate(wettable(base(), { dark: 0.68, gloss: 0.35 }), 'stone', TEX);
const MAT_SMALL = pixelate(wettable(patch(base(), 'S', (sh) => { sh.uniforms.uVegC = VEG_U.uVegC;
  sh.vertexShader = 'attribute vec4 aSink; uniform vec2 uVegC;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n  { float sk = smoothstep(aSink.z - ${SINK}.0, aSink.z, distance(aSink.xy, uVegC)); transformed.y -= sk * aSink.w; if (sk > 0.999) transformed = vec3(aSink.x, -900.0, aSink.y); }`); }), { dark: 0.68, gloss: 0.35 }), 'stone', TEX);
// (the standards' cloth: aSway how far out on the cloth each corner is, the whole rag blown along the wind)
const MAT_CLOTH = pixelate(wettable(patch(Object.assign(base(), { side: THREE.DoubleSide }), 'C', (sh) => { Object.assign(sh.uniforms, WIND_U);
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
function smoke(list) {
  const pos = [], at = [], ix = []; list.forEach(([x, y, z], i) => { for (let k = 0; k <= 22; k++) for (const s of [-1, 1]) { pos.push(s, (k / 22) ** 1.3 * 44, y); at.push(x, z, i * 1.7); } const o = i * 46; for (let k = 0; k < 22; k++) ix.push(o + k * 2, o + k * 2 + 1, o + k * 2 + 2, o + k * 2 + 1, o + k * 2 + 3, o + k * 2 + 2); });
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('aAt', new THREE.Float32BufferAttribute(at, 3)).setIndex(ix); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(DEAD.x, DEAD.y + 30, DEAD.z), 260);
  const m = new THREE.Mesh(g, MAT_SMOKE); m.renderOrder = 3; m.matrixAutoUpdate = false; return m;
}

// Stand-ins for the warm-up at load (main.js): every program the place uses, ready before you first come over the crags
let STANDINS = null;
export function warmDead() {
  if (!STANDINS) { const g = new THREE.PlaneGeometry(0.01, 0.01), n = g.attributes.position.count; for (const [k, c] of [['color', 3], ['aSink', 4], ['aSway', 1], ['aAt', 3]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * c), c));
    STANDINS = [...[MAT, MAT_SMALL, MAT_CLOTH, MAT_SMOKE].map((m) => new THREE.Mesh(g, m)), new THREE.InstancedMesh(g, MAT, 1)]; for (const m of STANDINS) { m.frustumCulled = false; m.receiveShadow = m.castShadow = m.material !== MAT_SMOKE; } }
  return STANDINS;
}

// ---- What stands where. u, v: dead-form.js's own frame (v out of the gate, u across); at(i): along the road
const onRoad = (s) => { let i = 0; while (i < ROAD.s.length - 2 && ROAD.s[i + 1] < s) i++; const p = ROAD.pts[i], q = ROAD.pts[i + 1], t = (s - ROAD.s[i]) / (ROAD.s[i + 1] - ROAD.s[i]), l = Math.hypot(q[0] - p[0], q[1] - p[1]); return { x: lerp(p[0], q[0], t), z: lerp(p[1], q[1], t), dx: (q[0] - p[0]) / l, dz: (q[1] - p[1]) / l }; };
const beside = (s, off) => { const p = onRoad(s); return { x: p.x - p.dz * off, z: p.z + p.dx * off, yaw: Math.atan2(p.dx, p.dz), p }; };   // (off: to the right going in)
const GATE_YAW = Math.atan2(-Math.cos(DEAD.gate), -Math.sin(DEAD.gate));   // (looking from the gap at the gate)

// The words cut in the standing stones, in Greek, and what they say; none of them says what it is they warn of
export const WARNINGS = [
  { s: 24, off: 6.2, cut: ['ΟΔΟΙΠΟΡΕ', 'ΓΥΡΝΑ', 'ΠΙΣΩ'], says: 'Traveller, turn back.' },
  { s: 176, off: -6, cut: ['ΕΠΤΑ ΝΕΟΙ', 'ΕΠΤΑ ΚΟΡΕΣ', 'ΚΑΘΕ', 'ΕΝΝΕΑ ΧΡΟΝΙΑ'], says: 'Seven youths, seven maidens, every nine years.' },
  { s: 262, off: 6.4, cut: ['ΕΔΩ', 'ΤΕΛΕΙΩΝΕΙ', 'Ο ΚΟΣΜΟΣ', 'ΤΩΝ ΖΩΝΤΩΝ'], says: 'Here the world of the living ends.' },
  { s: 322, off: -6.6, cut: ['ΟΥΔΕΙΣ', 'ΕΠΕΣΤΡΕΨΕ'], says: 'No one came back.' },
  { s: 424, off: 6.8, cut: ['ΔΕΝ ΤΟΝ', 'ΝΙΚΗΣΕ', 'ΚΑΝΕΙΣ', 'ΣΤΡΑΤΟΣ'], says: 'No army ever beat him.' },
];
function stones(b, St) {
  const cv = document.createElement('canvas'); cv.width = 1280; cv.height = 384; const g = cv.getContext('2d'), geos = []; g.textAlign = 'center'; g.textBaseline = 'middle';
  WARNINGS.forEach((W, i) => {
    const q = beside(W.s, W.off), yaw = Math.atan2(q.p.x - q.p.dx * 7 - q.x, q.p.z - q.p.dz * 7 - q.z), lean = 0.05 + b.d() * 0.05, w = 1.7, h = 3.1 + b.d() * 0.5, G = new THREE.BoxGeometry(w, h, 0.5, 4, 6, 1).translate(0, h / 2 - 0.5, 0), p = G.attributes.position;
    for (let k = 0; k < p.count; k++) { const y = (p.getY(k) + 0.5) / h, e = hash2(Math.round(p.getX(k) * 10) + i * 97, Math.round(p.getY(k) * 10)) - 0.5, f = 1 - 0.2 * y * y; p.setXYZ(k, p.getX(k) * f + e * 0.07, p.getY(k) + (y > 0.95 ? e * 0.5 - Math.abs(p.getX(k)) * 0.25 : 0), p.getZ(k) * (1 - 0.25 * y)); }
    G.computeVertexNormals(); b.put2('stele', carved([[G, 0x8f877a]]), q.x, q.z, { yaw, lean, to: yaw, look: 'stone', foot: 0.8, sink: 0, dim: 1.15, solid: 0.85, high: 3, raw: true }); const at = b.m.clone();
    for (let k = 0; k < 5; k++) b.put(b.d() < 0.6 ? 'skull' : 'bones', q.x + b.r(-1.4, 1.4) + Math.sin(yaw) * 0.9, q.z + b.r(-1.4, 1.4) + Math.cos(yaw) * 0.9, { look: 'bone', keep: 80 });
    g.save(); g.beginPath(); g.rect(i * 256, 0, 256, 384); g.clip(); const n = W.cut.length, size = Math.min(62, 400 / Math.max(...W.cut.map((t) => t.length)));
    W.cut.forEach((t, k) => { const y = 192 + (k - (n - 1) / 2) * 66; g.font = `700 ${size}px Stoix, Cinzel, serif`; g.fillStyle = 'rgba(255,246,226,0.35)'; g.fillText(t, i * 256 + 129.5, y + 2.5); g.fillStyle = 'rgba(16,12,9,0.95)'; g.fillText(t, i * 256 + 128, y); }); g.restore();
    const face = new THREE.PlaneGeometry(1.5, 2.2).translate(0, 1.55, 0.262), uv = face.attributes.uv; for (let k = 0; k < 4; k++) uv.setX(k, (uv.getX(k) + i) / 5);
    const fp = face.attributes.position; for (let k = 0; k < 4; k++) fp.setZ(k, 0.25 * (1 - 0.25 * (fp.getY(k) + 0.5) / h) + 0.035);
    geos.push(face.applyMatrix4(at)); St.uses.push({ kind: 'warning', at: new THREE.Vector3(q.x, heightAt(q.x, q.z), q.z), r: 2.8, says: W.says });
  });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const n = geos.length, out = new THREE.BufferGeometry(), pos = [], uv = [], nor = [], ix = [];
  geos.forEach((f, i) => { pos.push(...f.attributes.position.array); uv.push(...f.attributes.uv.array); nor.push(...f.attributes.normal.array); for (const k of f.index.array) ix.push(k + i * 4); }); void n;
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setIndex(ix);
  return new THREE.Mesh(out, new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, roughness: 0.95 }));
}
// A model made on the spot, its own size and frame kept
Builder.prototype.put2 = function (kind, M, x, z, o) { MODELS['#'] = [M]; const r = this.put('#', x, z, o); delete MODELS['#']; this.props.at(-1).kind = kind; return r; };

// A standard: its pole leaning out of the ground, a crossbar, and what the wind has left of the cloth
const DYES = [[0.2, 0.032, 0.022], [0.17, 0.1, 0.03], [0.035, 0.05, 0.085], [0.12, 0.105, 0.085], [0.15, 0.025, 0.02]];
function standard(b, x, z, o = {}) {
  const h = o.h ?? b.r(4.4, 6.2), w = b.r(1.1, 1.6), yaw = o.yaw ?? b.d() * TAU, lean = o.lean ?? b.r(0.04, 0.3), to = o.to ?? b.d() * TAU;
  b.put2('standard', carved([[cyl(0.055, 0.04, h, 6), 0x7a6248], [box(w + 0.3, 0.07, 0.07).translate(0, h - 0.35, 0), 0x6a5238], [new THREE.ConeGeometry(0.07, 0.35, 5).translate(0, h + 0.15, 0), 0x9a8a5a]]), x, z, { yaw, lean, to, look: 'wood', sink: 0.1, solid: o.solid ?? 0.22, high: h });
  const nx = 5, ny = 8, L = o.len ?? b.r(1.9, 3), sd = Math.floor(b.d() * 9999), dye = o.dye ?? b.pick(DYES), P = (i, j) => { const u = i / nx - 0.5, t = j / ny; return new THREE.Vector3(u * w * (1 - 0.12 * t), h - 0.35 - t * L, 0.05 + Math.sin(u * 5 + sd) * 0.07 * t); };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const t = j / ny, gone = hash2(i * 31 + sd, j * 17 + 5) < 0.06 + t * t * 0.62 || hash2(i + sd, 99) * 1.25 + 0.2 < t; if (gone) continue;   // (torn away from below, in strips)
    const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], sw = [t, t, (j + 1) / ny, (j + 1) / ny], half = hash2(i + sd, j + 400) < 0.2 ? [[0, 3, 1]] : [[0, 3, 1], [1, 3, 2]];
    for (const tri of half) for (const k of tri) { const c = 1 - 0.45 * sw[k] - hash2(i * 7 + sd, j * 3) * 0.25; b.cloth.push({ p: q[k].clone().applyMatrix4(b.m), n: new THREE.Vector3(0, 0, 1).transformDirection(b.m), c: dye.map((v, e) => lerp(v, ASH[e], 0.28 + 0.3 * sw[k]) * c), s: sw[k] ** 1.4 * L * 0.5 }); }
  }
}
// a chariot's wreck: the floor, the curved rail, the axle, the pole, and what wheels it has left
function chariot(b, x, z, o = {}) {
  const W = 0x6a5238, D = 0x4a3a2a, R = 0x7a3a26, parts = [[box(1.1, 0.08, 1.0).translate(0, 0.62, 0), W], [cyl(0.05, 0.05, 1.75, 6).rotateZ(Math.PI / 2).translate(0.875, 0.56, 0), D], [cyl(0.045, 0.035, 2.6, 5).rotateX(Math.PI / 2 - 0.06).translate(0, 0.6, 0.4), W]];
  for (let i = 0; i <= 8; i++) { const a = -0.35 + (i / 8) * (Math.PI + 0.7), px = Math.cos(a) * 0.56, pz = Math.sin(a) * 0.52; if (hash2(i + Math.round(x), Math.round(z)) > 0.2) parts.push([box(0.2, 0.75 - Math.abs(i - 4) * 0.05, 0.03).rotateY(-a + Math.PI / 2).translate(px, 0.68, pz), i % 2 ? R : W]); }
  const wheel = (g) => [[new THREE.TorusGeometry(0.5, 0.045, 5, 14).applyMatrix4(g), D], ...[0, 1].map((k) => [new THREE.BoxGeometry(0.06, 0.95, 0.05).rotateZ(k * Math.PI / 2).applyMatrix4(g), W])];
  if (!o.lost) parts.push(...wheel(new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(-0.82, 0.56, 0))); parts.push(...wheel(o.lost ? new THREE.Matrix4().makeRotationX(Math.PI / 2 - 0.1).setPosition(1.5, 0.1, -0.6) : new THREE.Matrix4().makeRotationY(Math.PI / 2 + 0.2).setPosition(0.84, 0.54, 0)));
  b.carve('chariot', parts, x, z, { yaw: o.yaw, s: 1.25, lean: o.lost ? 0.34 : 0.1, flat: true, up: 0.2, look: o.burnt ? 'burnt' : 'wood', foot: 0.8, sink: 0.12, solid: 0.95, high: 1.6, dim: 1.2 });
}
// the siege tower: four posts, floors and cross-braces, hides burnt off it, leaning where it stuck
function siegeTower(b, u, v) {
  const [x, z] = deadWorld(u, v), T = [], d = (a, c) => b.r(a, c), C = () => b.pick([0x3a322a, 0x2c2620, 0x4a3e30]), H = 15, S = 2.5;
  const beam = (ax, ay, az, bx, by, bz, w) => { const A = new THREE.Vector3(ax, ay, az), B = new THREE.Vector3(bx, by, bz), L = A.distanceTo(B), m = new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, B.sub(A).normalize()), new THREE.Vector3(1, 1, 1)); T.push([new THREE.BoxGeometry(w, L, w).applyMatrix4(m), C()]); };
  for (const [sx, sz, k] of [[-1, -1, 1], [1, -1, 0.93], [1, 1, 0.72], [-1, 1, 0.97]]) beam(sx * S, 0.4, sz * S, sx * S * 0.72, H * k, sz * S * 0.72, 0.36);
  for (let f = 0; f < 5; f++) { const y = 1 + f * 2.9, s = S * (1 - 0.28 * y / H) * 1.02; for (const [ax, az, bx, bz] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) { if (b.d() < 0.12 + f * 0.05) continue; beam(ax * s, y, az * s, bx * s, y + d(-0.15, 0.15), bz * s, 0.24); if (f < 4 && b.d() < 0.72) beam(ax * s, y, az * s, bx * s * 0.94, y + 2.8, bz * s * 0.94, 0.17); }
    for (let p = -4; p <= 4; p++) if (b.d() < 0.72 - f * 0.1) T.push([new THREE.BoxGeometry(0.5, 0.09, s * 2 * d(0.6, 1)).rotateY(d(-0.08, 0.08)).translate(p * s / 4.4, y + 0.2, d(-0.4, 0.4)), C()]); }
  for (let f = 0; f < 4; f++) for (const [sx, sz] of [[0, -1], [1, 0], [-1, 0]]) if (b.d() < 0.6) { const y = 1.4 + f * 2.9, s = S * (1 - 0.28 * y / H) * 1.06, w = d(1.1, 2.6), h = d(1.2, 2.5); T.push([new THREE.BoxGeometry(sx ? 0.09 : w, h, sx ? w : 0.09).rotateZ(d(-0.06, 0.06)).translate(sx * s + (sx ? 0 : d(-1, 1)), y + h / 2, sz * s + (sx ? d(-1, 1) : 0)), 0x2a241e]); }
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) T.push([new THREE.CylinderGeometry(0.75, 0.75, 0.3, 12).rotateZ(Math.PI / 2).translate(sx * (S + 0.3), 0.75, sz * (S - 0.5)), 0x3a322a]);
  const yaw = Math.atan2(DEAD.x - x, DEAD.z - z); b.carve('siegeTower', T, x, z, { yaw, lean: 0.17, to: Math.atan2(DEAD.z - z, DEAD.x - x) + 0.5, look: 'wood', dim: 0.62, sink: 0.5, foot: 2.5 });
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [1, 0], [-1, 0], [0, 0], [-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) { const c = Math.cos(yaw), s = Math.sin(yaw), px = sx * 2.3, pz = sz * 2.3; b.St.solid(b.ctx, x + px * c + pz * s, z - px * s + pz * c, sx % 1 ? 0.8 : 1.1, 14, heightAt(x, z) - 1); }   // (the halves fill the pockets between the rest, each wide enough to hold a man who fell in from above)
  for (let i = 0; i < 12; i++) { const a = b.d() * TAU, r = b.r(3.6, 8); b.carve('beam', [[box(0.22, b.r(1.6, 4), 0.2), 0x2a241e]], x + Math.cos(a) * r, z + Math.sin(a) * r, { lay: Math.PI / 2, slope: true, foot: 1.6, look: 'wood', dim: 0.6, keep: 130, sink: 0.08 }); }
}
// a heap of stones with skulls on it
function cairn(b, x, z, s = 1) {
  const g = []; for (let i = 0; i < 20; i++) { const k = i / 20, a = b.d() * TAU, r = (1 - k) * 1.0 * Math.sqrt(b.d()); g.push([lump(0.34 - 0.1 * k, i + Math.floor(b.d() * 99)).translate(Math.cos(a) * r, k * 1.15 + 0.12, Math.sin(a) * r), b.pick([0x8a8378, 0x777066, 0x9a9388])]); }
  b.carve('cairn', g, x, z, { s, look: 'stone', sink: 0.12, solid: 0.9 * s, high: 1.4 * s, foot: 0.8 }); const y = heightAt(x, z); for (let i = 0; i < 4; i++) { const a = b.d() * TAU; b.put('skull', x + Math.cos(a) * 0.3 * s * (i ? 1 : 0), z + Math.sin(a) * 0.3 * s * (i ? 1 : 0), { y: y + (i ? 0.92 : 1.2) * s, s: 1.1, look: 'bone', keep: 110, lean: 0.2 }); }
}
// a dead man on a post: the cross-beam, and what is left of him
function hung(b, x, z, yaw) {
  b.carve('post', [[box(0.24, 4.3, 0.22), 0x6a5238], [box(2.5, 0.2, 0.18).rotateZ(0.03).translate(0, 3.35, 0.1), 0x5a4632]], x, z, { yaw, lean: b.r(0.03, 0.12), look: 'wood', sink: 0.35, solid: 0.4, high: 4 });
  const off = 0.24; b.put('hung', x + Math.sin(yaw) * off, z + Math.cos(yaw) * off, { yaw, y: heightAt(x, z) + 1.55, sink: 0, look: 'bone', lean: 0.05, to: Math.atan2(Math.cos(yaw), Math.sin(yaw)) }); b.props.at(-1).hangs = true;
}
const body = (b, x, z, o = {}) => b.put('body', x, z, { slope: true, flat: true, foot: 0.7, look: 'bone', keep: 95, sink: 0.07, ...o });
const spear = (b, x, z, o = {}) => b.put('spear', x, z, { lean: b.r(0.06, 0.62), look: 'iron', keep: 150, sink: b.r(0.15, 0.45), ...o });
const shield = (b, x, z, o = {}) => (b.d() < 0.72 ? b.put('shield', x, z, { lay: (b.d() < 0.6 ? -1 : 1) * Math.PI / 2 + b.r(-0.25, 0.25), look: 'iron', keep: 110, sink: 0.06, ...o }) : b.put('shield', x, z, { lean: b.r(0.3, 0.6), look: 'iron', keep: 110, sink: 0.2, ...o }));
const helmet = (b, x, z) => b.put('helmet', x, z, { lay: b.r(-0.9, 0.9), roll: b.r(-0.9, 0.9), look: 'iron', keep: 75, sink: 0.07 });
const sword = (b, x, z) => (b.d() < 0.65 ? b.put('sword', x, z, { lean: b.r(0.05, 0.5), look: 'iron', keep: 90, sink: b.r(0.12, 0.3) }) : b.put('sword', x, z, { lay: Math.PI / 2, look: 'iron', keep: 70, sink: 0 }));
const bones = (b, x, z, o = {}) => b.put('bones', x, z, { slope: true, flat: true, look: 'bone', keep: 85, sink: 0.04, s: b.r(0.9, 1.4), ...o });

function dress(b, St) {
  const P = (u, v) => deadWorld(u, v), clear = (x, z, r = 0) => { const q = roadAt(x, z); return !q || q.d > ROAD_W + 0.8 + r; };
  // ---- along the road, from the green country in
  for (const [s, off] of [[12, -5.6], [96, 6], [208, -6]]) { const q = beside(s, off); b.put('skullPole', q.x, q.z, { yaw: q.yaw + Math.PI, s: 1.5, look: 'bone', lean: 0.1, sink: 0.1, keep: 160 }); }
  for (const [s, off, i] of [[60, 5.5, 0], [128, -5.4, 1], [192, 5.6, 0], [246, -5.8, 1], [300, 5.6, 0]]) { const q = beside(s, off); b.put('drum', q.x, q.z, { i, look: 'stone', lean: 0.12, sink: 0.15, solid: 0.5, high: 1.2 }); }   // (the old road's markers)
  { const q = beside(150, 7.5); b.put('wagon', q.x, q.z, { yaw: q.yaw + 0.5, look: 'wood', slope: true, flat: true, foot: 1.6, sink: 0.12, solid: 1.7, high: 2 }); bones(b, q.x - 2.6, q.z - 1.5); }
  { const q = beside(282, -8.4); b.put('wagon', q.x, q.z, { yaw: q.yaw + 2.4, look: 'burnt', slope: true, flat: true, foot: 1.6, sink: 0.2, solid: 1.7, high: 2 }); } { const q = beside(230, 8); b.put('cart', q.x, q.z, { yaw: q.yaw - 0.7, look: 'wood', slope: true, flat: true, foot: 1.2, roll: 0.5, sink: 0.1, solid: 1.2, high: 1.6 }); }
  for (const [s, off] of [[236, -6.2], [274, 6.6], [296, -6.4], [312, 6.2]]) { const q = beside(s, off); hung(b, q.x, q.z, q.yaw + Math.PI + off * 0.05); }
  for (const [s, off] of [[268, -5.6], [336, 6.4], [372, -7], [402, 6.5], [440, -6.6], [478, 6.4]]) { const q = beside(s, off); cairn(b, q.x, q.z, b.r(0.9, 1.35)); }
  // what is left of the road's own paving: slabs of it, worn round and sunk crooked, thicker towards the gate
  for (let s = 40; s < ROAD.len - 6; s += 1.05) { const t = s / ROAD.len, n = b.d() < 0.18 + 0.5 * t ? 1 + Math.floor(b.d() * 2.6 * t) : 0; for (let k = 0; k < n; k++) { const q = beside(s, b.r(-2.5, 2.5)); b.carve('slab', [[box(b.r(0.75, 1.5), 0.2, b.r(0.6, 1.05)), b.pick([0x9a8f7e, 0x8a8072, 0xa89c88])]], q.x, q.z, { yaw: q.yaw + b.r(-0.2, 0.2), slope: true, lean: b.r(0, 0.07), look: 'stone', keep: 175, sink: b.r(0.1, 0.16), foot: 0.1, dim: b.r(1, 1.35) }); } }
  for (let s = 60; s < ROAD.len - 8; s += 3.4) for (const sd of [-1, 1]) if (b.d() < 0.3 + 0.35 * (s / ROAD.len)) { const q = beside(s, sd * (ROAD_W + b.r(0.1, 0.5))); b.carve('kerb', [[lump(b.r(0.24, 0.42), Math.round(s)), 0x948a7a]], q.x, q.z, { look: 'stone', keep: 120, sink: 0.12, foot: 0.1 }); }
  // at the gap: two pairs of the great beast's ribs over the road, the Labyrinth framed between them as you come up (set by
  // its own line and not the road's, which turns aside at the brink), and standards
  const gy = DEAD.pass;
  for (const [v, w, size] of [[312, 8.6, 2.5], [301, 9.8, 2.2]]) for (const sd of [-1, 1]) { const [x, z] = P(sd * w, v); ribArch(b, x, z, gy, GATE_YAW, sd, size); St.solid(b.ctx, x, z, 0.9, 12, gy - 1); }
  for (const sd of [-1, 1]) { const [x, z] = P(sd * 13.5, 296); standard(b, x, z, { h: 6.4, yaw: GATE_YAW + Math.PI, lean: 0.12, dye: DYES[0] }); }
  // ---- the great skull, half sunk by the road's last bend, and the beast whose ribs stand at the gap
  { const [x, z] = P(-34, 222); b.put('bull', x, z, { yaw: GATE_YAW + Math.PI + 0.35, s: 7.5, look: 'bone', lean: 0.3, to: Math.atan2(-Math.sin(DEAD.gate), -Math.cos(DEAD.gate)), sink: 0.7, foot: 2, dim: 1.15, solid: 2.4, high: 3 }); }
  { const [x, z] = P(98, 158), yaw = GATE_YAW + 0.9; b.put('beast', x, z, { yaw, s: 2.15, look: 'bone', sink: 1.1, foot: 8, dim: 1.1 }); for (let k = -4; k <= 4; k++) St.solid(b.ctx, x + Math.sin(yaw) * k * 4.6, z + Math.cos(yaw) * k * 4.6, 1.3, 9); }
  // ---- the phalanx: two curved rows facing the gate, shields still locked where they stood, spears fallen forward
  for (let row = 0; row < 2; row++) for (let i = 0; i < 17; i++) {
    const a = (i - 8) * 0.052, R = 46 + row * 2.2, u = -44 + Math.sin(a) * R + b.r(-0.2, 0.2), v = 112 + Math.cos(a) * R + b.r(-0.3, 0.3), [x, z] = P(u, v), yaw = GATE_YAW + a;
    if (b.d() < 0.82) b.put('shield', x, z, { yaw, lean: b.r(0.1, 0.5), to: Math.atan2(Math.cos(yaw), Math.sin(yaw)) + Math.PI, look: 'iron', keep: 170, sink: 0.16, s: 1.15 }); if (b.d() < 0.75) spear(b, x + b.r(-0.4, 0.4), z + b.r(-0.4, 0.4), { lean: b.r(0.35, 0.8), to: Math.atan2(Math.cos(yaw), Math.sin(yaw)), keep: 170 });
    if (b.d() < 0.6) body(b, x + b.r(-1, 1), z + b.r(-1, 1)); if (b.d() < 0.6) helmet(b, x + b.r(-1.2, 1.2), z + b.r(-1.2, 1.2));
  }
  { const [x, z] = P(-44, 162); standard(b, x, z, { h: 6.6, lean: 0.1, yaw: GATE_YAW, len: 3.2, dye: DYES[0] }); }
  // ---- the siege: the tower that stuck short of the wall, ladders thrown down, stakes in rows, the ram on the shelf
  siegeTower(b, 82, 98); siegeTower(b, -104, 92);
  for (const [u, v] of [[62, 108], [70, 112], [-74, 108], [-82, 104], [-60, 116]]) { const [x, z] = P(u, v); b.put('ladder', x, z, { s: 1.9, lay: Math.PI / 2, slope: true, foot: 3, look: 'wood', dim: 0.8, sink: 0.1, keep: 220 }); }
  for (const [u0, v0, n, a0] of [[52, 196, 6, 0.1], [-72, 198, 7, -0.25], [112, 118, 5, 1.1]]) for (let i = 0; i < n; i++) { const [x, z] = P(u0 + (i - n / 2) * 4.4 * Math.cos(a0), v0 - (i - n / 2) * 4.4 * Math.sin(a0)); if (clear(x, z, 2)) b.put('spikes', x, z, { yaw: GATE_YAW + Math.PI + a0 + b.r(-0.2, 0.2), s: b.r(1.1, 1.4), look: b.d() < 0.4 ? 'burnt' : 'wood', slope: true, flat: true, foot: 1, sink: 0.15, solid: 1.1, high: 1.6 }); }
  { const [x, z] = P(27, 152), yaw = GATE_YAW + 0.25, T = [[cyl(0.42, 0.42, 8.4, 10).rotateX(Math.PI / 2).translate(0, 1.0, -4.2), 0x5a4632], [box(0.7, 0.8, 1.1).translate(0, 0.62, 4.4), 0x8a7a4a], [new THREE.TorusGeometry(0.34, 0.12, 6, 10).rotateY(Math.PI / 2).translate(0.42, 1.1, 4.5), 0x8a7a4a], [new THREE.TorusGeometry(0.34, 0.12, 6, 10).rotateY(Math.PI / 2).translate(-0.42, 1.1, 4.5), 0x8a7a4a]];
    for (const k of [-2.6, 0, 2.6]) for (const sd of [-1, 1]) T.push([box(0.22, 3, 0.22).rotateZ(sd * 0.3).translate(sd * 1.3, 0, k), 0x4a3e30]); b.carve('ram', T, x, z, { yaw, look: 'wood', lean: 0.06, sink: 0.25, foot: 2 }); for (const k of [-3, -1, 1, 3]) St.solid(b.ctx, x + Math.sin(yaw) * k, z + Math.cos(yaw) * k, 1.3, 2.4); }
  // ---- chariots, pyres, carts
  for (const [u, v, o] of [[46, 176, { lost: true }], [18, 224, {}], [-28, 190, { lost: true, burnt: true }], [60, 152, {}], [-92, 182, { lost: true }], [-16, 244, { burnt: true }], [66, 206, {}]]) { const [x, z] = P(u, v); if (clear(x, z, 0.8)) { chariot(b, x, z, { yaw: GATE_YAW + b.r(-0.9, 0.9), ...o }); body(b, x + b.r(1.4, 2.2), z + b.r(-1.5, 1.5)); } }
  for (const [u, v] of [[-62, 206], [84, 190], [-22, 168], [40, 138], [126, 92]]) { const [x, z] = P(u, v); pyre(b, x, z); if (u !== -22) b.smokes.push([x, heightAt(x, z) + 0.9, z]); }
  for (const [u, v] of [[72, 224], [-88, 214]]) { const [x, z] = P(u, v); b.put('cart', x, z, { look: 'burnt', slope: true, flat: true, roll: 0.7, sink: 0.1, solid: 1.2, high: 1.5 }); }
  // ---- the burial mounds: a ring of spears, a shield and a helmet on the stone at the top
  for (const [mu, mv, mr, mh] of MOUNDS) { const [x, z] = P(mu, mv), n = Math.round(mr * 1.2); b.carve('marker', [[lump(0.6, mr, 0.25).scale(0.9, 2.6, 0.6).translate(0, 1.1, 0), 0x8f877a]], x, z, { look: 'stone', sink: 0.4, solid: 0.7, high: 2.4, dim: 1.1 }); shield(b, x + 0.9, z + 0.4, { lay: undefined, lean: 0.5 });
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + b.r(-0.12, 0.12); if (b.d() < 0.8) spear(b, x + Math.cos(a) * mr * 0.55, z + Math.sin(a) * mr * 0.55, { lean: b.r(0.05, 0.3), to: a, keep: 170 }); } if (mh > 4) standard(b, x - 1.2, z + 1, { h: 5, dye: DYES[3] }); }
  // ---- where the lines broke: stands of spears, dozens together, all leaning the way the charge went; shields and men under them
  for (const [u, v, n, R, to] of [[-26, 206, 22, 6, 0.1], [30, 186, 24, 6.5, -0.3], [-58, 160, 26, 8, 0.4], [60, 170, 24, 7, -0.6], [-34, 128, 20, 6, 0.2], [34, 122, 18, 6, -0.2], [-96, 168, 22, 8, 0.8], [92, 206, 20, 7, -0.5], [20, 238, 16, 5, 0], [-108, 144, 18, 8, 0.9], [112, 138, 18, 7, -1]]) {
    const dir = Math.atan2(-Math.sin(DEAD.gate), -Math.cos(DEAD.gate)) + to;
    for (let i = 0; i < n; i++) { const a = b.d() * TAU, r = R * Math.sqrt(b.d()), [x, z] = P(u + Math.cos(a) * r, v + Math.sin(a) * r * 0.6); if (!clear(x, z)) continue; spear(b, x, z, { lean: b.r(0.22, 0.6), to: dir + b.r(-0.3, 0.3), keep: 175, s: b.r(1, 1.2) }); if (b.d() < 0.28) shield(b, x + b.r(-1, 1), z + b.r(-1, 1)); if (b.d() < 0.16) body(b, x + b.r(-1.4, 1.4), z + b.r(-1.4, 1.4)); if (b.d() < 0.14) helmet(b, x + b.r(-1.4, 1.4), z + b.r(-1.4, 1.4)); } }
  // ---- the turned to stone: up either side of the avenue and before the stair, the last who ran for the gate
  for (const [u, v, s, l] of [[-8.6, 158, 1, 0.05], [8.8, 166, 1.04, 0.1], [-9.4, 174, 1, 0.5], [9.8, 178, 1.05, 0.08], [-7.6, 143, 1.02, 0.12], [8, 148, 1, 0.03], [-13.5, 166, 1.1, 0.07], [14, 157, 1, 1.35], [-17, 180, 1.05, 0.1], [13, 190, 1, 0.16], [-22, 152, 1, 1.4], [20, 172, 1.08, 0.04], [-5.5, 186, 1, 0.06], [-11, 200, 1.02, 0.2]]) {
    const [x, z] = P(u, v); if (!clear(x, z)) continue; const down = l > 1; b.put('stoneMan', x, z, { yaw: GATE_YAW + b.r(-0.35, 0.35) + (b.d() < 0.18 ? Math.PI : 0), s, lean: l, to: DEAD.gate + Math.PI + b.r(-0.5, 0.5), flat: down, look: 'stone', sink: down ? 0.2 : b.r(0.1, 0.35), dim: b.r(0.95, 1.25), solid: 0.5, high: down ? 0.8 : 2.2 }); }
  for (const [u, v] of [[-24, 172], [26, 186], [-40, 140]]) { const [x, z] = P(u, v); b.put('torso', x, z, { look: 'stone', s: 1.3, lean: 0.3, sink: 0.2, solid: 0.6, high: 1.2 }); }
  for (const [u, v] of [[36, 158], [-30, 148], [-52, 190], [58, 188], [100, 190]]) { const [x, z] = P(u, v); const col = b.d() < 0.5; b.put(col ? 'column' : 'pile', x, z, { lay: col ? Math.PI / 2 : 0, slope: true, flat: true, up: 0.7, look: 'stone', s: 1.15, sink: 0.25, solid: 1, high: 1 }); }
  // ---- standards over the field, most by the road and where the lines were
  for (const [u, v] of [[-20, 216], [52, 238], [56, 220], [-30, 252], [30, 198], [-64, 186], [44, 168], [78, 146], [-90, 152], [-34, 176], [18, 178], [120, 150], [-118, 106]]) { const [x, z] = P(u, v); if (clear(x, z, 0.3)) standard(b, x, z, { yaw: GATE_YAW + Math.PI + b.r(-0.7, 0.7) }); }
  // ---- the crags' teeth: great splinters of burnt rock along the crest's inner side and over the gap
  for (let i = 0; i < 30; i++) { const a = -1.75 + (i / 29) * 3.1 + b.r(-0.05, 0.05); if (Math.abs(a) < 0.16) continue; const r = b.r(216, 262) + 26 * smooth(0.9, 0.3, Math.abs(a)), x = DEAD.x + Math.cos(DEAD.gate + a) * r, z = DEAD.z + Math.sin(DEAD.gate + a) * r; if (!clear(x, z, 7)) continue; b.put('crag', x, z, { s: b.r(1.2, 2.9), look: 'crag', lean: b.r(0, 0.22), to: DEAD.gate + a + Math.PI, sink: 2.2, foot: 4, solid: 4, high: 12 }); }
  for (const [s, off, k] of [[-22, 13, 1.3], [-14, -14, 1.5], [10, 15, 1.1], [16, -15, 1.25]]) { const q = beside(ROAD.s[ROAD.gap] + s, off); b.put('crag', q.x, q.z, { s: k, look: 'crag', lean: 0.15, sink: 2, foot: 4, solid: 3.4 * k, high: 10 }); }
  // ---- great dead trees of its own, burnt: bent over the road, on the mounds, along the crest
  for (const [u, v, s, i] of [[-46, 210, 1.2, 1], [30, 262, 1.15, 1], [-18, 270, 1.3, 2], [64, 178, 1.1, 1], [-84, 196, 1.35, 0], [106, 176, 1.2, 1], [-120, 130, 1.3, 2], [132, 120, 1.15, 0], [48, 250, 1.3, 2], [-58, 246, 1.2, 1]]) { const [x, z] = P(u, v); if (clear(x, z, 1.4)) b.put('tree', x, z, { i, s, look: 'burnt', dim: 1.5, lean: b.r(0.04, 0.25), sink: 0.3, foot: 0.8, solid: 0.5, high: 8 }); }
  scatter(b, clear);
}
// a rib standing in the ground, curving in over the road (sd: which side of it), its tip some nine metres up
function ribArch(b, x, z, gy, yaw, sd, size) {
  const L = MODELS.rib?.[0]; if (!L) return; const M = { ...L }, y = Math.min(heightAt(x, z), gy) - 1.4;
  // (the model lies along z, bowed in x: stood on end, its bow turned out from the road)
  const m = new THREE.Matrix4().makeRotationY(yaw + (sd > 0 ? Math.PI : 0)).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2)).multiply(new THREE.Matrix4().makeTranslation(0, 0, L.size[2] / 2)).premultiply(new THREE.Matrix4().makeScale(size, size, size)).premultiply(new THREE.Matrix4().makeTranslation(x, y, z));
  b.add(M, m, x, z, { look: 'bone', s: size, dim: 1.1 }); b.props.push({ kind: 'rib', x, z, y: y + 1.4 });
}
function pyre(b, x, z) {
  const T = []; for (let j = 0; j < 4; j++) for (let i = -1; i <= 1; i++) if (b.d() < 0.92 - j * 0.12) { const L = b.r(2.2, 3), g = cyl(0.15, 0.13, L, 6).rotateX(Math.PI / 2).translate(0, 0, -L / 2); if (j % 2) g.rotateY(Math.PI / 2); g.rotateY(b.r(-0.14, 0.14)).translate(j % 2 ? 0 : i * 0.7, 0.14 + j * 0.26, j % 2 ? i * 0.7 : 0); T.push([g, b.pick([0x3a322a, 0x2a241e, 0x1e1a16])]); }
  b.carve('pyre', T, x, z, { look: 'wood', dim: 0.45, slope: true, flat: true, foot: 1, sink: 0.08, solid: 1.3, high: 1.1 }); for (let i = 0; i < 7; i++) { const a = b.d() * TAU, r = b.r(0.2, 2.4); b.put(b.d() < 0.5 ? 'skull' : 'bones', x + Math.cos(a) * r, z + Math.sin(a) * r, { look: 'bone', dim: 0.6, keep: 80, y: r < 0.9 ? heightAt(x, z) + 1.0 : undefined }); }
}
// ---- and over all of it what lay where it fell, by the place's own hashes: thick where the lines met before the gate,
// thin everywhere else, in clumps; nothing on the road, on rock, or where something stands already
function scatter(b, clear) {
  const S = 4.6, R = 330, taken = b.props.filter((p) => !p.small).map((p) => [p.x, p.z]), n0 = Math.ceil(R / S), h = (i, j, k) => hash2(i * 7 + k * 1009 + 90001, j * 11 - k * 2003 - 70003);
  for (let j = -n0; j <= n0; j++) for (let i = -n0; i <= n0; i++) {
    const gx = Math.floor(DEAD.x / S) + i, gz = Math.floor(DEAD.z / S) + j, x = (gx + h(gx, gz, 1)) * S, z = (gz + h(gx, gz, 2)) * S, [u, v] = deadLocal(x, z), r = Math.hypot(u, v);
    if (r < 119 || r > R || deadAt(x, z) < 0.6) continue;
    const front = smooth(1.5, 0.55, Math.abs(Math.atan2(u, v))) * smooth(236, 205, r), den = (0.07 + 0.85 * front) * smooth(0.36, 0.6, fbm(x * 0.045 + 17, z * 0.045 - 23, 2)) + 0.025; if (h(gx, gz, 3) > den) continue;
    if (Math.abs(u) < 5.4 && v < 190 || !clear(x, z) || slopeGrade(x, z) > 0.42 || heightAt(x, z) < 2 || taken.some(([a, c]) => Math.hypot(a - x, c - z) < 2.3)) continue;
    const t = h(gx, gz, 4); b.d = seeded(1 + Math.floor(h(gx, gz, 5) * 2e9));
    if (t < 0.3) { const n = 1 + Math.floor(b.d() * 3); for (let k = 0; k < n; k++) spear(b, x + b.r(-1.3, 1.3), z + b.r(-1.3, 1.3)); } else if (t < 0.42) shield(b, x, z); else if (t < 0.5) sword(b, x, z); else if (t < 0.58) helmet(b, x, z);
    else if (t < 0.67) { body(b, x, z); if (b.d() < 0.6) (b.d() < 0.5 ? shield : sword)(b, x + 1.1, z + 0.4); } else if (t < 0.8) bones(b, x, z); else if (t < 0.86) b.put('ribs', x, z, { slope: true, flat: true, look: 'bone', keep: 80, s: b.r(1, 1.5), sink: 0.08 });
    else if (t < 0.92) { const n = 3 + Math.floor(b.d() * 5), to = b.d() * TAU; for (let k = 0; k < n; k++) b.put('arrow', x + b.r(-1.6, 1.6), z + b.r(-1.6, 1.6), { lean: b.r(0.35, 0.7), to: to + b.r(-0.2, 0.2), keep: 55, sink: 0.12, look: 'wood', dim: 1.4 }); }
    else if (t < 0.96) b.put('snag', x, z, { look: 'burnt', dim: 1.6, s: b.r(0.7, 1.1), lean: b.r(0.05, 0.4), sink: 0.2, solid: 0.35, high: 3 }); else b.put('shard', x, z, { look: 'crag', s: b.r(0.8, 1.9), lean: b.r(0.05, 0.35), sink: 0.3, solid: 0.5, high: 2 });
  }
}

// ---- The site: built by structures.js after every other, its colliders among theirs
export class DeadLands {
  constructor(St, scene) {
    this.St = St;
    const b = new Builder(St), t0 = performance.now(), g = this.g = new THREE.Group(); this.parts = []; scene.add(g); g.matrixAutoUpdate = false;
    this.words = stones(b, St); g.add(this.words); dress(b, St);
    for (const [map, mat, reach, near] of [[b.big, MAT, 640, false], [b.small, MAT_SMALL, 178, true]]) for (const list of map.values()) {
      const m = new THREE.Mesh(b.merge(list, near), mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; if (near) m.userData.nearShadow = true; m.userData.reach = near ? Math.min(reach, Math.max(...list.map((p) => p.keep)) + 4) : reach; g.add(m); this.parts.push(m); }
    if (b.cloth.length) { const n = b.cloth.length, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Uint8Array(n * 3), sw = new Float32Array(n); b.cloth.forEach((c, i) => { c.p.toArray(pos, i * 3); c.n.toArray(nor, i * 3); c.c.forEach((v, k) => { col[i * 3 + k] = clamp(Math.sqrt(v) * 255, 0, 255); }); sw[i] = c.s; });
      const q = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)).setAttribute('normal', new THREE.BufferAttribute(nor, 3)).setAttribute('color', new THREE.BufferAttribute(col, 3, true)).setAttribute('aSway', new THREE.BufferAttribute(sw, 1)); q.computeBoundingSphere(); q.boundingSphere.radius += 2;
      const m = new THREE.Mesh(q, MAT_CLOTH); m.castShadow = m.receiveShadow = true; m.userData.nearShadow = true; m.userData.reach = 520; m.matrixAutoUpdate = false; g.add(m); this.parts.push(m); }
    if (b.smokes.length) { const m = this.smoke = smoke(b.smokes); m.userData.reach = 620; g.add(m); this.parts.push(m); }
    this.props = b.props; this.tris = this.parts.reduce((s, m) => s + m.geometry.attributes.position.count / 3, 0); this.birds(g); this.ms = performance.now() - t0;
  }
  // the vultures: two slow wheels of them over the field and one over the gate
  birds(g) {
    const M = MODELS.vulture?.[0]; this.flock = null; if (!M) return; const b = new Builder(null), q = b.merge([{ M, m: new THREE.Matrix4().makeTranslation(0, -M.size[1] / 2, 0), L: LOOK.bird, x: 0, z: 0, keep: 0, h: 1, dim: 1, burn: 0 }], false), d = seeded(991);
    this.wheels = Array.from({ length: 14 }, (_, i) => { const [u, v] = [[-30, 176], [58, 160], [0, 60]][i % 3], [x, z] = deadWorld(u, v); return { x, z, y: DEAD.y + [46, 58, 96][i % 3] + d() * 16, r: 16 + d() * 26, w: (0.12 + d() * 0.09) * (i % 3 === 1 ? -1 : 1), a: d() * TAU, s: 0.42 + d() * 0.16 }; });
    this.flock = new THREE.InstancedMesh(q, MAT, this.wheels.length); this.flock.frustumCulled = false; this.flock.userData.reach = 560; g.add(this.flock); this.parts.push(this.flock); this.flock.castShadow = false;
  }
  // drawn by square, by how far off it is (checked as the sites are); the vultures turn while any of it is near
  update(cam, t) {
    // (and none of it from deep in the maze, away from its gate, while its roof stands: behind its walls it was drawn all
    // the same, and again into the shadows of the fires on them)
    const L = this.St.lab, lx = cam.x - DEAD.x, lz = cam.z - DEAD.z, la = L ? Math.atan2(lz, lx) - L.maze.gate.at : 0; this.g.visible = !(L && !L.broken && cam.y < DEAD.y + 20 && Math.hypot(lx, lz) < LAB_R - 5 && Math.abs(Math.atan2(Math.sin(la), Math.cos(la))) > 0.5);
    if (!this.g.visible) return;
    for (const m of this.parts) { const s = m.geometry.boundingSphere, d = m === this.flock || m === this.smoke ? Math.hypot(DEAD.x - cam.x, DEAD.z - cam.z) : Math.hypot(s.center.x - cam.x, s.center.z - cam.z) - s.radius; m.visible = d < m.userData.reach; }
    this.words.visible = Math.hypot(DEAD.x - cam.x, DEAD.z - cam.z) < 700; const F = this.flock;
    if (this.smoke?.visible) { SMOKE_U.uTime.value = t; SMOKE_U.uNight.value = LIGHT.night; SMOKE_U.uCol.value.setRGB(0.17, 0.15, 0.135).multiplyScalar(0.08 + 0.92 * LIGHT.day); }
    if (!F?.visible) return;
    this.wheels.forEach((w, i) => { const a = w.a + t * w.w, e = _e.set(0, -a + (w.w > 0 ? Math.PI : 0), 0.32 * Math.sign(w.w) + 0.1 * Math.sin(t * 0.7 + w.a * 3), 'YXZ'); F.setMatrixAt(i, _m.compose(_p.set(w.x + Math.cos(a) * w.r, w.y + Math.sin(t * 0.21 + w.a * 5) * 3, w.z + Math.sin(a) * w.r), _q.setFromEuler(e), _s.setScalar(w.s))); }); F.instanceMatrix.needsUpdate = true;
  }
}
const _e = new THREE.Euler(), _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
