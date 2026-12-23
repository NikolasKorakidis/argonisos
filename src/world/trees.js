// Trees, rocks and bushes: every species is built procedurally once (a gnarled trunk that forks into limbs, leaf clusters
// of textured cards, root flares) or loaded from the imported tree pack, in a full-detail and a far version. Placement
// and streaming live in vegetation.js; this module only makes the geometry and the wind-swayed materials.
import * as THREE from 'three';
import QTREES from '../../assets/models/qtrees.js';
import QBUSH from '../../assets/models/qbushes.js';
import { clamp, lerp } from '../util/math.js';
import { patchWet, wettable } from './wetness.js';
import { FLORA, floraGeo, TREE_TALL } from './flora-pack.js';
import { ROCK_MAT, rockEdges, stony } from './rock.js';
import { barky } from './wood.js';
import { pixelate } from '../render/pixel.js';
import { SPECIES } from './flora.js';

let seed = 1337;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const rr = (a, b) => a + rand() * (b - a);
function hash(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  return lerp(lerp(hash(xi, zi), hash(xi + 1, zi), u), lerp(hash(xi, zi + 1), hash(xi + 1, zi + 1), u), v);
}
function fbm(x, z) { let a = 0.5, f = 1, s = 0; for (let i = 0; i < 4; i++) { s += a * vnoise(x * f, z * f); f *= 2; a *= 0.5; } return s; }
const flatMats = {};
const flat = (c) => flatMats[c] || (flatMats[c] = new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.9 }));
function mesh(geo, mat, x = 0, y = 0, z = 0, parent) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; if (parent) parent.add(m); return m; }

const windUniformEarly = { value: 0 };
// the sun (or moon) for light shining through leaves and grass blades: direction towards it, and its colour × strength
// The wind (set by wind.js each frame): its direction across the ground and its strength (0 calm, about 0.25 in a breeze,
// 1 and more in a storm). It moves only the grass, the flowers and the leaves (the Greek reviewer, 23 Nov: the wind that
// moved everything, trunks bending and columns swaying, looked wrong): trunks, limbs, rocks and ruins stand still.
// uFlutT and uGustT are the leaves' flutter and the grass's rolling gusts as phases, added up each frame at a pace set by
// the strength (wind.js): never the clock times the strength, which jumps them by the whole time played at every change of
// wind, so after a while each gust set everything thrashing for a moment.
export const WIND_U = { uWindDir: { value: new THREE.Vector2(0.94, 0.34) }, uWindStr: { value: 0.25 }, uFlutT: { value: 0 }, uGustT: { value: 0 } };
export const LIGHT_U = { uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(0, 0, 0) } };
// --- Props: every tree/rock species is one merged geometry, drawn with InstancedMesh per 100 m chunk
// (frustum culling per chunk keeps thousands of trees cheap). Only their leaves move in the wind (leafMat).
const trunkMat = flat(0x7a4f2c), rockMat = flat(0x8e887e);
// Leaf-cluster texture (drawn once): ~30 pointed leaves with midribs on transparent background, near-neutral so species tint it
const leafTex = (() => {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  for (let i = 0; i < 34; i++) {
    const a = rand() * 6.28, d = Math.sqrt(rand()) * N * 0.36, x = N / 2 + Math.cos(a) * d, y = N / 2 + Math.sin(a) * d, L = rr(34, 56), W = L * rr(0.34, 0.45), rot = a + rr(-0.6, 0.6);
    const v = Math.floor(rr(185, 255)); g.save(); g.translate(x, y); g.rotate(rot);
    g.fillStyle = `rgb(${v * 0.92},${v},${v * 0.82})`; g.beginPath(); g.moveTo(-L / 2, 0); g.quadraticCurveTo(0, -W, L / 2, 0); g.quadraticCurveTo(0, W, -L / 2, 0); g.fill();
    g.strokeStyle = `rgba(40,50,20,0.35)`; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-L / 2, 0); g.lineTo(L / 2, 0); g.stroke(); g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
})();
const _sv1 = new THREE.Vector3(), _sv2 = new THREE.Vector3(), _sv3 = new THREE.Vector3(), _sv4 = new THREE.Vector3(), _sv5 = new THREE.Vector3();
let CARD_PARTS = [];   // collected while building a tree's high-detail version
function leafCards(centre, rx, ry, n, color, size0 = 1.5, size1 = 2.2, nc = centre) {
  if (PROP_LO) return;
  for (let i = 0; i < n; i++) {
    const u = rand() * 6.28, v = Math.acos(rr(-0.55, 1)), sh = rr(0.72, 1.08);
    const p = new THREE.Vector3(Math.sin(v) * Math.cos(u) * rx * sh, Math.cos(v) * ry * sh, Math.sin(v) * Math.sin(u) * rx * sh).add(centre);
    const size = rr(size0, size1), g = new THREE.PlaneGeometry(size, size);
    g.rotateZ(rand() * 6.28); g.rotateX(rr(-1.2, 1.2)); g.rotateY(rand() * 6.28); g.translate(p.x, p.y, p.z);
    const nrm = p.clone().sub(nc); nrm.y = nrm.y / ry * rx + 0.35; nrm.normalize();   // soft, rounded crown lighting
    const na = g.attributes.normal; for (let k = 0; k < na.count; k++) na.setXYZ(k, nrm.x, nrm.y, nrm.z);
    CARD_PARTS.push([g, new THREE.Color(color).offsetHSL(rr(-0.02, 0.02), rr(-0.05, 0.05), rr(-0.06, 0.06)).getHex()]);
  }
}
function mergeCards(parts) {
  const pos = [], nor = [], col = [], uv = [];
  for (const [g0, c] of parts) { const g = g0.index ? g0.toNonIndexed() : g0, a = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv, cl = new THREE.Color(c);
    for (let i = 0; i < a.count; i++) { pos.push(a.getX(i), a.getY(i), a.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); uv.push(t.getX(i), t.getY(i)); const j = 0.72 + (n.getY(i) * 0.5 + 0.5) * 0.5; col.push(cl.r * j, cl.g * j, cl.b * j); } }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeBoundingSphere(); return g;
}
function mergeGeometries(geos) {      // concatenate geometries (non-indexed) sharing the first one's attributes
  const list = geos.map((g) => (g.index ? g.toNonIndexed() : g)), out = new THREE.BufferGeometry();
  for (const name of Object.keys(list[0].attributes)) {
    const size = list[0].attributes[name].itemSize, arr = new Float32Array(list.reduce((n, g) => n + g.attributes[name].count * size, 0)); let o = 0;
    for (const g of list) { arr.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  out.computeBoundingSphere(); return out;
}
function mergeParts(parts) {            // parts: [geometry(already placed), hexColour]; keeps each part's normals
  const pos = [], nor = [], col = [];
  for (const [g0, c] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0; if (!g.attributes.normal) g.computeVertexNormals();
    const cl = new THREE.Color(c).offsetHSL(rr(-0.008, 0.008), rr(-0.02, 0.02), rr(-0.012, 0.012)), a = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < a.count; i++) {
      pos.push(a.getX(i), a.getY(i), a.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i));
      const j = 0.74 + (n.getY(i) * 0.5 + 0.5) * 0.4;           // darker underside, sun-kissed tops (cheap fake AO)
      col.push(cl.r * j, cl.g * j, cl.b * j);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeBoundingSphere(); return g;
}
// Fluffy canopy blob: normals point away from the canopy centre so the whole crown shades as one soft volume
let PROP_LO = false;   // true while building the far-distance LOD
function blob(r, x, y, z, centre, stretchY = 1, detail = 1) {
  const g = new THREE.IcosahedronGeometry(r, PROP_LO ? 0 : detail); g.translate(x, y, z);
  const a = g.attributes.position, v = new THREE.Vector3(), n = new Float32Array(a.count * 3);
  for (let k = 0; k < a.count; k++) {
    v.fromBufferAttribute(a, k); v.x += (hash(v.x * 9, v.z * 9) - 0.5) * r * 0.25; v.y += (hash(v.y * 9, v.x * 5) - 0.5) * r * 0.2;
    a.setXYZ(k, v.x, v.y, v.z); v.sub(centre); v.y /= stretchY; v.normalize(); n.set([v.x, v.y, v.z], k * 3);
  }
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); return g;
}
function limb(r0, r1, len, x, y, z, rx, rz, seg = 6) {   // tapered trunk / branch segment
  const g = new THREE.CylinderGeometry(r1, r0, len, PROP_LO ? Math.min(seg, 4) : seg, PROP_LO ? 1 : 2); g.translate(0, len / 2, 0);
  g.rotateX(rx); g.rotateZ(rz); g.translate(x, y, z); return g;
}
// Branching tree generator: a gnarled trunk that forks into limbs and twigs (tapered segments with knots), and every
// twig ends in a leaf cluster (a dark core blob + leaf cards), so the foliage actually grows out of the branches.
const UPV = new THREE.Vector3(0, 1, 0);
function segGeo(a, b, r0, r1, sides) {
  const d = b.clone().sub(a), L = d.length(), g = new THREE.CylinderGeometry(r1, r0, L, sides, 1, true); g.translate(0, L / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UPV, d.normalize())); g.translate(a.x, a.y, a.z); return g;
}
// Root flare: the trunk widens at its foot and buttress roots arch out from it and dive into the soil
// (they start on the trunk, bend over and end below ground, so nothing sits on top of the grass like a starfish)
function addRoots(P, R, n, bark) {
  if (!PROP_LO) P.push([new THREE.CylinderGeometry(R * 0.98, R * 1.38, 0.9, 12, 1, true).translate(0, 0.1, 0), bark]);
  for (let i = 0; i < n; i++) {
    const a = i / n * 6.28 + rr(-0.25, 0.25), a2 = a + rr(-0.25, 0.25), sp = rr(0.85, 1.2);
    const p0 = new THREE.Vector3(Math.cos(a) * R * 0.6, R * rr(0.55, 0.8), Math.sin(a) * R * 0.6);
    const p1 = new THREE.Vector3(Math.cos(a) * R * 1.3 * sp, R * 0.16, Math.sin(a) * R * 1.3 * sp);
    const p2 = new THREE.Vector3(Math.cos(a2) * R * 2.2 * sp, -0.5, Math.sin(a2) * R * 2.2 * sp);
    P.push([segGeo(p0, p1, R * 0.4, R * 0.27, PROP_LO ? 4 : 6), bark], [segGeo(p1, p2, R * 0.27, R * 0.06, PROP_LO ? 4 : 5), bark]);
    if (!PROP_LO) P.push([new THREE.IcosahedronGeometry(R * 0.28, 0).translate(p1.x, p1.y, p1.z), bark]);
  }
}
function growTree(P, o) {
  const tips = [], bark = o.bark, sidesOf = (r) => (PROP_LO ? 4 : r > 0.25 ? 8 : r > 0.1 ? 6 : 4);
  const grow = (a, dir, len, r0, depth) => {
    const n = PROP_LO ? 2 : (depth === o.depth ? o.trunkSteps : 3); let p = a.clone(), d = dir.clone(), r = r0; const rEnd = r0 * o.taper;
    for (let i = 0; i < n; i++) {
      d.x += rr(-o.gnarl, o.gnarl); d.z += rr(-o.gnarl, o.gnarl); d.y += o.rise; d.normalize();
      const q = p.clone().addScaledVector(d, len / n), r2 = lerp(r0, rEnd, (i + 1) / n);
      if (!PROP_LO || depth >= o.depth - 1) P.push([segGeo(p, q, r, r2, sidesOf(r)), bark]);   // far LOD: trunk + main limbs only
      if (!PROP_LO && r2 > 0.16) P.push([new THREE.IcosahedronGeometry(r2 * (o.knot || 1.08), 0).translate(q.x, q.y, q.z), bark]);   // joint knot hides the seams
      p = q; r = r2;
    }
    if (depth <= 0) { tips.push({ p, d }); return; }
    const k = o.kids(depth);
    for (let j = 0; j < k; j++) {
      const az = (j / k) * Math.PI * 2 + rr(-0.5, 0.5), tilt = o.spread(depth) * rr(0.8, 1.2);
      const side = new THREE.Vector3(Math.cos(az), 0, Math.sin(az)), cd = d.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(side, Math.sin(tilt)).normalize();
      grow(p, cd, len * o.lenF * rr(0.8, 1.15), Math.max(0.03, r * o.rF), depth - 1);
    }
    if (o.midKids && depth >= 1) { const mp = a.clone().lerp(p, rr(0.45, 0.7)), az = rand() * 6.28;   // a side limb from mid-branch
      grow(mp, new THREE.Vector3(Math.cos(az), 0.6, Math.sin(az)).normalize(), len * o.lenF * 0.8, Math.max(0.03, r0 * o.rF * 0.8), depth - 1); }
  };
  const ln = o.lean || 0, la = rand() * 6.28;
  grow(o.start ? o.start.clone() : new THREE.Vector3(0, -0.25, 0), o.dir ? o.dir.clone().normalize() : new THREE.Vector3(Math.cos(la) * ln + rr(-0.08, 0.08), 1, Math.sin(la) * ln + rr(-0.08, 0.08)).normalize(), o.trunkH, o.trunkR, o.depth);
  if (o.roots) addRoots(P, o.trunkR, o.roots, bark);
  // foliage at every tip, normals from the whole crown so it shades as one soft mass
  const cc = new THREE.Vector3(); tips.forEach((t) => cc.add(t.p)); cc.multiplyScalar(1 / Math.max(1, tips.length)); cc.y -= o.clusterR * 0.6;
  if (o.noLeaf) return tips;
  for (let ti = 0; ti < tips.length; ti++) {
    const fat = PROP_LO && !o.loCards;                               // (a far version with leaf cards of its own keeps every cluster's core, as near)
    const t = tips[ti]; if (fat && ti % 3) continue;                  // far LOD: one fat blob stands in for three clusters
    const c = t.p.clone().addScaledVector(t.d, o.clusterR * 0.35);
    const core = new THREE.Color(o.leaf).multiplyScalar(fat ? 0.72 : 0.58).getHex();   // far: the blended tone of core + cards, so the hand-over doesn't flash
    P.push([blob(o.clusterR * (fat ? 1.7 : o.core || 0.62), c.x, c.y, c.z, cc, 1, 0), core]);
    if (!PROP_LO && o.extraBlob) P.push([blob(o.clusterR * 0.45, c.x + rr(-0.5, 0.5), c.y + o.clusterR * 0.4, c.z + rr(-0.5, 0.5), cc, 1), core]);
    leafCards(c, o.clusterR, o.clusterR * o.flat, o.cards, o.leaf, o.card0, o.card1, cc);
  }
  return tips;
}
const TREE_BUILDERS = {
  oak(v) {
    // three personalities: a broad old spreader, a tall upright one, and a wind-bent twisted one; all with a clear trunk
    // well above head height (you see between the trunks in a wood)
    const P = [], leaf = [0x4f7f2e, 0x5d8a34, 0x46752b][v % 3];
    const T = [
      { trunkH: rr(4.8, 5.3), trunkR: rr(0.6, 0.72), gnarl: 0.22, rise: 0.08, lean: 0.05, spread: (d) => (d === 2 ? 0.85 : 0.6), kids: (d) => (d === 2 ? 4 : 2), lenF: 0.8, clusterR: 1.6 },
      { trunkH: rr(5.2, 6), trunkR: rr(0.45, 0.55), gnarl: 0.12, rise: 0.3, lean: 0.02, spread: (d) => (d === 2 ? 0.6 : 0.55), kids: (d) => (d === 2 ? 3 : 2), lenF: 0.62, clusterR: 1.35 },
      { trunkH: rr(5, 5.5), trunkR: rr(0.5, 0.6), gnarl: 0.38, rise: 0.1, lean: 0.3, spread: (d) => (d === 2 ? 0.8 : 0.6), kids: (d) => (d === 2 ? 3 : 2), lenF: 0.75, clusterR: 1.45 },
    ][v % 3];
    growTree(P, { bark: 0x6b4a30, leaf, trunkSteps: 4, depth: 2, taper: 0.6, roots: 5, knot: 1.15, rF: 0.62, midKids: true, flat: 0.75, cards: 12, card0: 1.25, card1: 1.85, ...T });
    return P;
  },
  autumn(v) {
    const col = [0xd07a2a, 0xe0a030, 0xc4532a][v % 3], start = CARD_PARTS.length;
    const P = TREE_BUILDERS.oak(v).map(([g, c]) => [g, c === 0x6b4a30 || c === 0x5d4029 ? c : new THREE.Color(col).multiplyScalar(PROP_LO ? 1 : 0.75).getHex()]);
    for (let i = start; i < CARD_PARTS.length; i++) CARD_PARTS[i][1] = new THREE.Color(col).offsetHSL(rr(-0.03, 0.03), 0, rr(-0.06, 0.06)).getHex();
    return P;
  },
  pine(v) {
    // Mediterranean stone pine: a tall, gently curving bare trunk and a flat umbrella crown. v2 is a mountain fir.
    if (v % 3 === 2) return TREE_BUILDERS.fir(v);
    const P = [], leaf = [0x2f5a34, 0x365f38][v % 2];
    growTree(P, { bark: 0x7a5236, leaf, trunkH: rr(6.5, 8), trunkR: rr(0.34, 0.42), trunkSteps: 5, depth: 2, taper: 0.55, gnarl: 0.14, rise: 0.12, lean: 0.18, roots: 3,
      kids: (d) => (d === 2 ? 4 : 2), spread: (d) => (d === 2 ? 1.25 : 0.9), lenF: 0.48, rF: 0.55, clusterR: 1.9, flat: 0.34, cards: 14, card0: 1.2, card1: 1.9 });
    return P;
  },
  fir(v) {
    // Stacked tiers of drooping boughs. Each tier is a 12-sided cone whose rim is ragged (every other bough tip reaches
    // further out and droops lower), turned a little from the tier below, with a dark inner shell so the hollow never
    // shows from below. No needle cards: lying along the cone they cut through it and flickered as the camera moved.
    const P = [], H = rr(7, 9.5), SEG = 12;
    P.push([limb(0.42, 0.18, H, 0, -0.2, 0, 0, 0, 7), 0x5e3f28]);
    const tiers = 6 + (v % 2);
    for (let i = 0; i < tiers; i++) {
      const r = lerp(2.6, 0.7, i / tiers) * rr(0.9, 1.1), y = 2.4 + i * (H - 2.6) / tiers, turn = rr(0, 6.283);
      const g = new THREE.ConeGeometry(r, 2.3, SEG, 1, true), a = g.attributes.position;
      for (let k = 0; k < a.count; k++) {
        if (a.getY(k) >= 0) continue;
        const s = ((Math.round(Math.atan2(a.getX(k), a.getZ(k)) / (Math.PI * 2 / SEG)) % SEG) + SEG) % SEG, h = hash(s + i * 13, v * 7 + i), tip = s % 2 === 0;
        const f = tip ? 1.1 + h * 0.08 : 0.84 + h * 0.06;
        a.setXYZ(k, a.getX(k) * f, a.getY(k) - (tip ? 0.5 + h * 0.25 : 0.18 + h * 0.1), a.getZ(k) * f);
      }
      g.computeVertexNormals(); g.rotateY(turn); g.translate(0, y, 0);
      P.push([g, i % 2 ? 0x2d5a3a : 0x274f34]);
      if (!PROP_LO) {                                   // the dark underside: the same cone a touch smaller, facing inwards
        const inner = g.clone(), ix = inner.index.array; for (let q = 0; q < ix.length; q += 3) { const t = ix[q]; ix[q] = ix[q + 1]; ix[q + 1] = t; }
        inner.translate(0, -y, 0).scale(0.95, 0.97, 0.95).translate(0, y - 0.04, 0); inner.computeVertexNormals();
        P.push([inner, 0x1b3324]);
      }
    }
    return P;
  },
  // a giant of the old forest: a straight column of a trunk on great buttress roots, bare for twenty-odd metres, then a
  // few huge limbs holding a broad crown far overhead, so you walk in the shade between the trunks
  titan(v) {
    const P = [], leaf = [0x2f5a2c, 0x35602e, 0x2b5530][v % 3];
    growTree(P, { bark: [0x5a4434, 0x63493a, 0x4f3d30][v % 3], leaf, trunkH: rr(24, 30), trunkR: rr(1.05, 1.3), trunkSteps: 6, depth: 2, taper: 0.42, gnarl: 0.03, rise: 0.7, lean: 0.03, roots: 8, knot: 1.04,
      kids: (d) => (d === 2 ? 5 : 3), spread: (d) => (d === 2 ? 1.2 : 0.85), lenF: 0.32, rF: 0.36, midKids: false, clusterR: 3.4, flat: 0.5, cards: 16, card0: 2.4, card1: 3.6, loCards: true });
    return P;
  },
  birch(v) {
    const P = [], leaf = [0x9fb23e, 0xb7bf45, 0x86a83a][v % 3];
    growTree(P, { bark: 0xe9e4d8, leaf, trunkH: rr(4.6, 5.8), trunkR: 0.24, trunkSteps: 4, depth: 2, taper: 0.55, gnarl: [0.05, 0.14, 0.09][v % 3], rise: 0.35, roots: 0, lean: [0.02, 0.22, 0.1][v % 3],
      kids: (d) => (d === 2 ? 3 : 2), spread: (d) => (d === 2 ? 0.55 : 0.5), lenF: 0.5, rF: 0.55, clusterR: 0.95, flat: 1.2, cards: 9, card0: 0.9, card1: 1.4 });
    if (!PROP_LO) for (let i = 0; i < 6; i++) { const y = rr(0.4, 3.6), r = lerp(0.24, 0.16, y / 5) + 0.012; P.push([limb(r, r, rr(0.04, 0.08), 0, y, 0, 0, 0, 8), 0x55504a]); }   // bark marks
    return P;
  },
  // ---- Native trees of Greece ----
  aleppo(v) {
    // Aleppo pine (Pinus halepensis): the pine of the Greek coast. A crooked, leaning trunk with reddish-grey bark,
    // an open, uneven crown of light grey-green tufts you can see the sky through.
    const P = [], leaf = [0x6f8f4a, 0x7a9650, 0x67884a][v % 3];
    growTree(P, { bark: 0x7a6656, leaf, trunkH: rr(4.6, 6), trunkR: rr(0.3, 0.38), trunkSteps: 5, depth: 2, taper: 0.55, gnarl: 0.3, rise: 0.05, lean: [0.35, 0.2, 0.45][v % 3], roots: 3,
      kids: (d) => (d === 2 ? 3 : 2), spread: (d) => (d === 2 ? 1.05 : 0.8), lenF: 0.6, rF: 0.55, midKids: true, clusterR: 1.25, flat: 0.45, cards: 10, card0: 1.1, card1: 1.7 });
    return P;
  },
  plane(v) {
    // Oriental plane (Platanus orientalis): the great shade tree of Greek springs and village squares. Massive pale
    // trunk, wide limbs and a huge domed crown of big bright leaves.
    const P = [], leaf = [0x5f9a3a, 0x6aa040, 0x568f36][v % 3];
    growTree(P, { bark: 0x9c9682, leaf, trunkH: rr(3.6, 4.4), trunkR: rr(0.7, 0.85), trunkSteps: 4, depth: 3, taper: 0.62, gnarl: 0.14, rise: 0.12, lean: 0.06, roots: 6, knot: 1.12,
      kids: (d) => (d === 3 ? 3 : 2), spread: (d) => (d === 3 ? 0.85 : 0.7), lenF: 0.72, rF: 0.62, clusterR: 1.65, flat: 0.75, cards: 12, card0: 1.5, card1: 2.3 });
    return P;
  },
  holm(v) {
    // Holm / kermes oak (Quercus ilex): evergreen, dense, almost black-green rounded crowns on a short dark trunk.
    const P = [], leaf = [0x3f5a2e, 0x46623a, 0x3a5430][v % 3];
    growTree(P, { bark: 0x4a3e32, leaf, trunkH: rr(4, 4.6), trunkR: rr(0.42, 0.52), trunkSteps: 3, depth: 2, taper: 0.6, gnarl: 0.2, rise: 0.12, lean: 0.08, roots: 5,
      kids: (d) => (d === 2 ? 4 : 3), spread: (d) => (d === 2 ? 0.65 : 0.55), lenF: 0.65, rF: 0.6, clusterR: 1.45, flat: 0.85, cards: 13, card0: 1.0, card1: 1.5, core: 0.72 });
    return P;
  },
  carob(v) {
    // Carob (Ceratonia siliqua): a broad, low dome of glossy dark leaves on a thick, gnarled trunk; pods hang below.
    const P = [], leaf = [0x3e6a2c, 0x467232, 0x3a6228][v % 3];
    const tips = growTree(P, { bark: 0x6a5a4a, leaf, trunkH: rr(1.8, 2.3), trunkR: rr(0.5, 0.6), trunkSteps: 3, depth: 2, taper: 0.6, gnarl: 0.35, rise: 0.02, lean: 0.12, roots: 5, knot: 1.2,
      kids: (d) => (d === 2 ? 4 : 2), spread: (d) => (d === 2 ? 1.15 : 0.8), lenF: 0.75, rF: 0.6, clusterR: 1.4, flat: 0.6, cards: 12, card0: 1.1, card1: 1.6, core: 0.55 });
    if (!PROP_LO) tips.forEach((t, i) => { if (i % 2) return; for (let k = 0; k < 3; k++) P.push([new THREE.CylinderGeometry(0.03, 0.02, 0.45, 4).translate(t.p.x + rr(-0.6, 0.6), t.p.y - 0.9, t.p.z + rr(-0.6, 0.6)), 0x4a2e1a]); });
    return P;
  },
  arbutus(v) {
    // Strawberry tree (Arbutus): several smooth stems with red-orange peeling bark, glossy dark leaves and red berries.
    const P = [], leaf = [0x47703a, 0x4f7a40, 0x426a36][v % 3];
    for (let s2 = 0; s2 < 2 + (v % 2); s2++) {
      const sub = [], a = s2 * 2.4 + v;
      const tips = growTree(sub, { bark: 0x8e5038, leaf, trunkH: rr(2.2, 3), trunkR: 0.17, trunkSteps: 3, depth: 2, taper: 0.6, gnarl: 0.22, rise: 0.15, roots: 0,
        dir: new THREE.Vector3(Math.cos(a) * 0.35, 1, Math.sin(a) * 0.35), start: new THREE.Vector3(Math.cos(a) * 0.15, -0.2, Math.sin(a) * 0.15),
        kids: (d) => 2, spread: (d) => 0.7, lenF: 0.6, rF: 0.6, clusterR: 0.95, flat: 0.8, cards: 9, card0: 0.8, card1: 1.2, core: 0.6 });
      P.push(...sub);
      if (!PROP_LO) tips.forEach((t) => { for (let k = 0; k < 4; k++) P.push([new THREE.IcosahedronGeometry(0.07, 0).translate(t.p.x + rr(-0.7, 0.7), t.p.y + rr(-0.5, 0.2), t.p.z + rr(-0.7, 0.7)), k % 2 ? 0xd2401e : 0xe8902a]); });
    }
    return P;
  },
  fig(v) {
    // Fig (Ficus carica): smooth grey limbs branching low from the ground, sparse crown of very large leaves.
    // (one smooth trunk to above head height, then the limbs: you walk under a fig's crown, not into it)
    const P = [[limb(0.3, 0.22, 3.2, 0, -0.2, 0, rr(-0.04, 0.04), rr(-0.04, 0.04), 7), 0x9a958a]], leaf = [0x7aa848, 0x82b04c, 0x709e42][v % 3];
    for (let s2 = 0; s2 < 3; s2++) {
      const a = s2 * 2.1 + v * 0.7;
      growTree(P, { bark: 0x9a958a, leaf, trunkH: rr(1.4, 2), trunkR: 0.2, trunkSteps: 3, depth: 2, taper: 0.6, gnarl: 0.25, rise: 0.05, roots: 0,
        dir: new THREE.Vector3(Math.cos(a) * 0.55, 1, Math.sin(a) * 0.55), start: new THREE.Vector3(0, 2.9, 0),
        kids: (d) => 2, spread: (d) => 0.8, lenF: 0.65, rF: 0.6, clusterR: 1.05, flat: 0.7, cards: 7, card0: 1.6, card1: 2.4, core: 0.45 });
    }
    return P;
  },
  cypress(v) {
    const P = [[limb(0.3, 0.14, 8.5, 0, -0.2, 0, rr(-0.04, 0.04), rr(-0.04, 0.04), 6), 0x5e3f28]], c = new THREE.Vector3(0, 6, 0), col = [0x345c2c, 0x3d6630, 0x2e5528][v % 3];
    const H = [9.5, 11, 8.5][v % 3], tw = rr(-0.6, 0.6), base = 4.4;   // (the foliage starts above head height on a clear trunk)
    for (let i = 0; i < 11; i++) { const y = base + i * (H - base) / 11, w = Math.sin(Math.PI * Math.pow((i + 0.5) / 11, 0.8)) * 1.05 + 0.2, a = i * tw;
      P.push([blob(w * 0.8, Math.cos(a) * 0.15, y, Math.sin(a) * 0.15, c, 3, 0), new THREE.Color(col).multiplyScalar(PROP_LO ? 1 : 0.7).getHex()]);
      leafCards(new THREE.Vector3(Math.cos(a) * 0.15, y, Math.sin(a) * 0.15), w, 0.55, 7, col, 0.7, 1.1, c.clone().setY(y)); }
    return P;
  },
  olive(v) {
    // Olive: a short, twisted, often split trunk, wide low limbs, many silvery-green clusters of small leaves
    const P = [], leaf = [0x95a67a, 0x879b6c, 0xa2b086][v % 3];
    for (let s2 = 0; s2 < (v % 2 ? 2 : 1); s2++) {                                                      // some olives split into two trunks
      const sub = [], cs = CARD_PARTS.length; growTree(sub, { bark: 0x6e6252, leaf, trunkH: rr(3.5, 3.9), trunkR: rr(0.34, 0.44) * (v % 2 ? 0.8 : 1), trunkSteps: 4, depth: 3, taper: 0.6, gnarl: 0.42, rise: 0.02, roots: 4, knot: 1.25,
        kids: (d) => (d === 3 ? (v % 2 ? 2 : 3) : 2), spread: (d) => (d === 3 ? 0.8 : d === 2 ? 0.65 : 0.5), lenF: 0.78, rF: 0.62,
        clusterR: 1.15, flat: 0.6, cards: 14, card0: 0.85, card1: 1.3, core: 0.42 });
      const off = v % 2 ? (s2 ? 0.35 : -0.35) : 0, tl = v % 2 ? (s2 ? 0.25 : -0.25) : 0;
      for (const [g] of sub) { g.rotateZ(tl); g.translate(off, 0, 0); }
      for (let q = cs; q < CARD_PARTS.length; q++) { CARD_PARTS[q][0].rotateZ(tl); CARD_PARTS[q][0].translate(off, 0, 0); }
      P.push(...sub);
    }
    return P;
  },
  dead(v) {
    const P = [];
    growTree(P, { bark: 0x4a4136, leaf: 0, trunkH: rr(3.4, 4.6), trunkR: rr(0.34, 0.42), trunkSteps: 4, depth: 2, taper: 0.4, gnarl: 0.45, rise: 0.08, lean: 0.25, roots: 4, knot: 1.2,
      kids: (d) => (d === 2 ? 3 : 2), spread: (d) => 0.9, lenF: 0.7, rF: 0.55, noLeaf: true, clusterR: 1 });
    if (v % 2) for (let i = 0; i < 5; i++) P.push([limb(0.04, 0.02, rr(0.8, 1.6), rr(-1.2, 1.2), rr(2.2, 3.6), rr(-1.2, 1.2), Math.PI, 0, 3), 0x6a7a40]);   // hanging moss
    return P;
  },
  rock(v) {
    const g = new THREE.IcosahedronGeometry(1, PROP_LO ? 1 : 2), a = g.attributes.position, vv = new THREE.Vector3();
    for (let k = 0; k < a.count; k++) { vv.fromBufferAttribute(a, k);
      let f = 0.72 + fbm(vv.x * 1.8 + v * 3, vv.z * 1.8 + vv.y) * 0.5 + (fbm(vv.x * 6 + v, vv.y * 6) - 0.5) * 0.12;   // big shape + chips
      let y = vv.y * f * 0.72; y = Math.round(y * 4.5) / 4.5 * 0.55 + y * 0.45;                                        // stepped strata ledges
      a.setXYZ(k, vv.x * f * 1.3, Math.max(y, -0.3), vv.z * f); }
    const g2 = g.index ? g.toNonIndexed() : g; g2.computeVertexNormals();
    const rk = mergeParts([[g2, [0x8f887e, 0x857d72, 0x999184][v % 3]]]), col = rk.attributes.color, nn = rk.attributes.normal, pp = rk.attributes.position;
    for (let k = 0; k < col.count; k++) {
      const band = 0.9 + Math.sin(pp.getY(k) * 14 + v) * 0.06 + (hash(Math.floor(k / 3), v) - 0.5) * 0.1;          // strata + facet variation
      col.setXYZ(k, col.getX(k) * band, col.getY(k) * band, col.getZ(k) * band);
      const mo = clamp((nn.getY(k) - 0.6) * 4, 0, 1) * (pp.getY(k) > 0.05 ? 0.85 : 0) * (0.6 + hash(k, v) * 0.4);          // moss caps, blended in
      if (mo > 0) col.setXYZ(k, lerp(col.getX(k), 0.13, mo), lerp(col.getY(k), 0.2, mo), lerp(col.getZ(k), 0.07, mo));
    }
    return rk;
  },
};
// ---- Imported stylised trees (the uploaded pack): broadleaf 'qtree', 'qpine', and leafless 'qdead' (tree trunks, weathered).
// Packed as quantised binary (assets/models/qtrees.js). Trunks get vertex colours sampled from the bark texture, so they share
// propMat with every other tree; leaf clusters keep their own alpha-cut textures.
const b64arr = (str, T) => { const u = Uint8Array.from(atob(str), (ch) => ch.charCodeAt(0)); return new T(u.buffer); };
function qGeo(g, tint) {
  const geo = new THREE.BufferGeometry(), p = b64arr(g.p, Int16Array), n = b64arr(g.nr, Int8Array), uv = b64arr(g.uv, Int16Array);
  geo.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(p, (v) => v / 1000), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(n, (v) => v / 127), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(uv, (v) => v / 4096), 2));
  if (g.c) { const c = b64arr(g.c, Uint8Array); geo.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(c, (v, i) => v / 255 * tint[i % 3]), 3)); }
  return geo;
}
function qLeafMat(file, tint) {
  const t = new THREE.TextureLoader().load(new URL(`../../assets/models/${file}`, import.meta.url).href); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ map: t, color: tint, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85, alphaToCoverage: true });   // tinted down to the island palette
  m.onBeforeCompile = leafMat.onBeforeCompile; return m;
}
// CC0 bushes and ferns (Quaternius, "Stylized Nature", via poly.pizza), packed into assets/models/qbushes.js: leaf geometry
// on a leaf texture each (glTF UVs, so the textures aren't flipped), on a short dark stem
const QB_SRC = { myrtle: ['leafy', 0xa6b48c], broom: ['flowering', 0xd2d8b8], fern: ['fern', 0x9eb48e], redbush: ['redbush', 0xb89878] };   // (the red of the leaves muted to rust)
const QB_MATS = {};
function qbBuild(species) {
  const [k, tint] = QB_SRC[species], src = QBUSH[k];
  if (!QB_MATS[k]) { const t = new THREE.TextureLoader().load(new URL(`../../assets/models/${src.tex}`, import.meta.url).href); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.flipY = false;
    const m = QB_MATS[k] = new THREE.MeshStandardMaterial({ map: t, color: tint, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85, alphaToCoverage: true }); m.onBeforeCompile = leafMat.onBeforeCompile; }
  const stem = mergeParts([[new THREE.ConeGeometry(0.06, 0.35, 4).translate(0, 0.17, 0), 0x3e3224]]);
  return { geo: stem, lo: stem, cards: qGeo(src), cardMat: QB_MATS[k], leafFar: false };   // (close by only: past the near band a bush is a speck in the grass)
}
const Q_SRC = { qtree: 'qtree', qpine: 'qpine', qdead: 'qtree', qbirch: 'qbirch' };
const Q_TINT = { qbirch: [0.85, 0.83, 0.8], qtree: [0.72, 0.62, 0.52], qpine: [0.68, 0.58, 0.5], qdead: [0.62, 0.6, 0.57] };
let Q_LEAF_MATS = null;
function qBuild(species, v) {
  Q_LEAF_MATS ||= { qbirch: qLeafMat('q_birch_leaves.png', 0x9cb27a), qtree: qLeafMat('q_tree_leaves.png', 0x9ab884), qpine: qLeafMat('q_pine_leaves.png', 0x6f8f62) };
  const src = QTREES[Q_SRC[species]][v % QTREES[Q_SRC[species]].length];
  const geo = qGeo(src.bark, Q_TINT[species]);
  const cards = species !== 'qdead' && src.leaves ? qGeo(src.leaves) : null;
  return { geo, lo: geo, cards, cardMat: cards && Q_LEAF_MATS[species], leafFar: true };
}
const PROPS = {};  // key -> { geo, variants:[geo], chunks: Map }
// One leaf card of every n kept (mergeCards' cards: two loose triangles each), each grown by k about its middle
function thinCards(g, n, k) {
  const out = new THREE.BufferGeometry(), per = 6, cnt = g.attributes.position.count / per, keep = []; for (let i = 0; i < cnt; i += n) keep.push(i);
  for (const [name, a] of Object.entries(g.attributes)) { const w = a.itemSize, arr = new Float32Array(keep.length * per * w);
    keep.forEach((c, j) => arr.set(a.array.subarray(c * per * w, (c + 1) * per * w), j * per * w)); out.setAttribute(name, new THREE.BufferAttribute(arr, w)); }
  const p = out.attributes.position;
  for (let j = 0; j < keep.length; j++) { let cx = 0, cy = 0, cz = 0; for (let v = 0; v < per; v++) { cx += p.getX(j * per + v) / per; cy += p.getY(j * per + v) / per; cz += p.getZ(j * per + v) / per; }
    for (let v = 0; v < per; v++) { const i = j * per + v; p.setXYZ(i, cx + (p.getX(i) - cx) * k, cy + (p.getY(i) - cy) * k, cz + (p.getZ(i) - cz) * k); } }
  out.computeBoundingSphere(); return out;
}
const STONY = new Set(['rock', 'boulder', 'pebbles']);   // (drawn in stone: rock.js)
const BARKY = new Set(['spire', ...SPECIES.filter((s) => s.res === 'tree').map((s) => s.name), 'birch', 'aleppo', 'carob', 'arbutus', 'autumn', 'stump', 'log', 'branch', 'roots', 'driftwood']);   // (in bark: wood.js)
const RUINS = new Set(['colfall', 'colstand', 'herm', 'wallruin']);   // (in stone without the rocks' edges)
const FLOWERY = new Set(['flowers', 'lavender', 'mushrooms']);   // (small and bright: in texels of their own size, FLOWER_MAT)
const TREE_TYPES = new Set(['olive', 'oak', 'cypress', 'pomegranate', 'fig', 'plane', 'qtree', 'qpine', 'fir', 'holm', 'qdead', 'dead']);   // (fitted by height; the rest by bulk)
function propGeo(species, v) {
  const k = species + v;
  if (!PROPS[k] && QB_SRC[species]) PROPS[k] = { species, v, ...qbBuild(species), items: [] };
  if (!PROPS[k] && Q_SRC[species]) { const q = qBuild(species, v); PROPS[k] = { species, v, ...q, items: [] }; }
  if (!PROPS[k]) {
    CARD_PARTS = [];
    const s0 = seed, r = TREE_BUILDERS[species](v), s1 = seed, cards = CARD_PARTS.length ? mergeCards(CARD_PARTS) : null; CARD_PARTS = [];
    seed = s0; PROP_LO = true; const lo = TREE_BUILDERS[species](v); PROP_LO = false; seed = s1;
    PROPS[k] = { species, geo: r.isBufferGeometry ? r : mergeParts(r), lo: lo.isBufferGeometry ? lo : mergeParts(lo), cards, items: [] };
    if (species === 'titan') {
      for (const g of new Set([PROPS[k].geo, PROPS[k].lo, cards])) g?.scale(1, TREE_TALL, 1);   // (the giants, carved, stretched as the pack's trees are: flora-pack.js)
      // (and seen from afar with their leaves, half the cards each grown to cover the gap, not as a few fat blobs: a giant's
      // crown is the forest's roof. Tester, 21 Nov: from far away the giants looked like cardboard lollipops)
      Object.assign(PROPS[k], { loCards: thinCards(cards, 2, 1.35), leafFar: true });
    }
  }
  // the pack's model in the carved one's place (flora-pack.js; the carved one was still built, so the shared dice roll on as before)
  const P = PROPS[k];
  if (!P.packed && FLORA[species]) {
    const box = new THREE.Box3(); for (const g of [P.geo, P.cards]) if (g) { g.computeBoundingBox(); box.union(g.boundingBox); }
    const g = floraGeo(species, v, box, TREE_TYPES.has(species)); if (g) Object.assign(P, { geo: g.geo, lo: g.lo || g.geo, cards: g.cards, loCards: g.lo ? g.loCards : g.cards, geo2: g.mid, cards2: g.mid ? g.midCards : null, cardMat: g.cards && packCardMat(g.map, g.own, species === 'spire' ? 3.4 : 0), leafFar: !!g.cards, packed: true, own: !!g.own });   // (geo2: the near band's further half, vegetation.js)
  }
  // the rocks in stone of their own (rock.js: the detail laid on in the shader), their faces' edges marked
  if (STONY.has(species) && P.mat !== ROCK_MAT && (P.packed || !FLORA[species])) { for (const q of new Set([P.geo, P.lo])) rockEdges(q); P.mat = ROCK_MAT; }
  // the trees' trunks and limbs, and the dead wood lying about, in bark (wood.js); the ruins in stone, as the rocks
  else if (BARKY.has(species) && P.mat !== BARK_MAT && P.mat !== BARK_UV_MAT && (P.packed || !FLORA[species])) P.mat = P.own ? BARK_UV_MAT : BARK_MAT;
  else if (RUINS.has(species) && P.mat !== RUIN_MAT && P.mat !== COLUMN_MAT && (P.packed || !FLORA[species])) P.mat = COLUMNS.has(species) ? COLUMN_MAT : RUIN_MAT;
  else if (FLOWERY.has(species) && !P.mat) P.mat = FLOWER_MAT;
  return P;
}
// the see-through parts of the packs' plants (flora-pack.js): one material per pack texture, cut out like the leaves and
// darkened a little towards green (the pale leaf textures come out washed in our light)
const PACK_CARDS = new Map();
function packCardMat(map, own, clear = 0) {   // (own: our own trees' leaves, shaded card by card, in finer texels: flora-pack.js OWN)
  const of = clear ? map.uuid : map;
  if (!PACK_CARDS.has(of)) { const m = new THREE.MeshStandardMaterial({ map, vertexColors: !!own, color: own ? 0xffffff : 0xa3ad92, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85, alphaToCoverage: true }); m.onBeforeCompile = clear ? (sh, r) => { leafClear = clear; leafPatch.call(m, sh, r); leafClear = 0; } : own ? leafPatch : leafMat.onBeforeCompile; m.customProgramCacheKey = own ? () => 'leaf' : leafMat.customProgramCacheKey; if (own) pixelate(m, 'sprig'); PACK_CARDS.set(of, m); }
  return PACK_CARDS.get(of);
}
// (still in the wind: the bushes' stems, the ground cover and what else is vertex-coloured; they darken in the rain, with
// only a little gloss, as the far trees' crowns share this material)
const propMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
propMat.onBeforeCompile = (sh) => { patchWet(sh, { dark: 0.66, gloss: 0.75, shine: 0.1 }); };
propMat.customProgramCacheKey = () => 'prop';
pixelate(propMat, 'plant');   // (in texels, as the trunks are: render/pixel.js)
// the flowers' and the like (FLOWERY): the same shader and program, in texels three times as dense (the reviewer, 26 Nov:
// at the world's six centimetres a petal was one texel or none, so they showed none)
const FLOWER_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
FLOWER_MAT.onBeforeCompile = (sh) => { patchWet(sh, { dark: 0.66, gloss: 0.75, shine: 0.1 }); };
FLOWER_MAT.customProgramCacheKey = () => 'prop'; pixelate(FLOWER_MAT, 'petal');
// the trees' bark (wood.js) and the ruins' stone (rock.js), each one program
const BARK_MAT = barky(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), { dark: 0.62, gloss: 0.72, shine: 0.1 });
const BARK_UV_MAT = barky(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), { dark: 0.62, gloss: 0.72, shine: 0.1 }, true);   // (our own trees': laid along each limb)
const RUIN_MAT = stony(new THREE.MeshStandardMaterial({ color: 0x9a9484, vertexColors: true, roughness: 0.9 }), { wet: { dark: 0.6, gloss: 0.7, shine: 0.1 } });
// (columns and herms are marble, as the temple's: in the boulders' broken faces they were camouflage; and all of it dulled by its years in the rain: new white glared in the shade of a wood)
const COLUMNS = new Set(['colfall', 'colstand', 'herm']), COLUMN_MAT = pixelate(wettable(new THREE.MeshStandardMaterial({ color: 0x9a9484, vertexColors: true, roughness: 0.8 }), { dark: 0.68, gloss: 0.35 }), 'marble');
// Leaf and impostor cut-outs: instead of a hard alpha test (which shimmers as you move), the edge is sharpened to about one
// pixel and handed to the MSAA samples as coverage (alpha to coverage), so leaves get smooth, stable edges
export const A2C_FRAG = `#ifdef USE_ALPHATEST
  diffuseColor.a = clamp((diffuseColor.a - alphaTest) / max(fwidth(diffuseColor.a), 1e-4) + 0.5, 0.0, 1.0);
  if (diffuseColor.a <= 0.0) discard;
#endif`;
const leafMat = new THREE.MeshStandardMaterial({ map: leafTex, vertexColors: true, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85, alphaToCoverage: true });
let leafClear = 0;
leafMat.onBeforeCompile = (sh) => {
  patchWet(sh, { dark: 0.86, gloss: 1, shine: 0 });   // wet leaves only a little darker (any gloss turns a crown milky in the sun)
  sh.uniforms.uWind = windUniformEarly; Object.assign(sh.uniforms, LIGHT_U, WIND_U);
  // leaves glow where the sun shines through them (looking towards the sun)
  // (uClear: how near the camera its leaves thin away, texel by texel, 0 for never: the sanctuaries' cypresses, in leaf to the
  // ground beside the way, with the camera in the middle of one now and then. The woods' trees fade whole: render/occlusion.js)
  sh.uniforms.uClear = { value: leafClear }; const cut = A2C_FRAG + `
    if (uClear > 0.0) { float cd = length(vLeafW - cameraPosition) / uClear; if (cd < 1.0 && fract(sin(dot(floor(vLeafW * 16.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453) > smoothstep(0.5, 1.0, cd)) discard; }`;
  sh.fragmentShader = 'uniform float uClear; uniform vec3 uSunDir, uSunCol; varying vec3 vLeafW;\n' + sh.fragmentShader.replace('#include <alphatest_fragment>', cut)
    .replace('#include <tonemapping_fragment>', `float shine = pow(max(dot(normalize(vLeafW - cameraPosition), uSunDir), 0.0), 3.0);
      gl_FragColor.rgb += diffuseColor.rgb * uSunCol * shine * 0.55;
      #include <tonemapping_fragment>`);
  sh.vertexShader = 'varying vec3 vLeafW;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
    #ifdef USE_INSTANCING
      vLeafW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
    #else
      vLeafW = (modelMatrix * vec4(transformed, 1.0)).xyz;
    #endif`);
  // (the leaves alone move: the trunk and its limbs stand still, so the crown only stirs about where its cards hang, a few
  // centimetres at most, further in a strong wind, never leaving the twigs it grows on; and each card flutters)
  sh.vertexShader = 'uniform float uWind, uWindStr, uFlutT; uniform vec2 uWindDir;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    vec4 ipp = instanceMatrix[3];
    float stir = min(max(position.y - 1.5, 0.0) * 0.012, 0.06) * (1.0 + uWindStr), flut = 1.0 + uWindStr * 1.6;   // (leaves flutter harder in a strong wind)
    transformed.x += sin(uWind * 1.1 + ipp.x * 0.13 + ipp.z * 0.07) * stir + sin(uFlutT * 4.0 + position.x * 3.0 + position.y) * 0.035 * flut;
    transformed.z += cos(uWind * 0.9 + ipp.z * 0.11) * stir * 0.7 + cos(uFlutT * 3.6 + position.z * 3.0) * 0.03 * flut;
    vec3 wl = normalize(transpose(mat3(instanceMatrix)) * vec3(uWindDir.x, 0.0, uWindDir.y));   // (pressed a little downwind)
    transformed.xz += wl.xz * stir * uWindStr * (0.8 + 0.4 * sin(uWind * 0.9 + ipp.x * 0.07 + ipp.z * 0.05));`);
};
// (the leaves' pictures looked up in texels, each texel of a crown its own green; on the card, so the wind doesn't
// shift them: render/pixel.js. The pack's cards share it, key and all)
const leafPatch = leafMat.onBeforeCompile; pixelate(leafMat, 'leaf');

const isLow = () => PROP_LO;
export { isLow, windUniformEarly as windUniform, propGeo, propMat, leafMat, BARK_UV_MAT, mergeParts, mergeGeometries, TREE_BUILDERS, PROPS, rockMat, trunkMat, flat, mesh, rr, rand, hash, fbm };
