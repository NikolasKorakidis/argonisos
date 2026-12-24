// Streaming vegetation in three bands. Around the player, 64 m cells are drawn at full detail (branching trunks, leaf
// cards, shadows). Out to MID_R, 256 m blocks use the light far versions (on Ultra the giant trees on out to RING_R as
// well, each block's own still meshes past MID_R: the ring). Beyond that every tree is an impostor (impostors.js): painted
// at start-up from a dome of directions and lit as the near trees are, a single draw call per block. Shader cut-offs at
// NEAR_R, MID_R and RING_R put each tree in exactly one band, so the hand-overs are seamless. Layout comes from the workers.
import * as THREE from 'three';
import { propGeo, propMat, leafMat, TREE_BUILDERS, mergeParts, rr, isLow as PROP_LOW } from './trees.js';
import { ROCK_MAT } from './rock.js';
import { SPECIES, STRIDE, CELL } from './flora.js';
const LOOKS = { boulder: 6, rock: 4 }, looks = (sp) => LOOKS[SPECIES[sp].name] || 3;   // (how many looks of a species are built before you start; the rest have three: flora-pack.js)
import { MIST_R0, MIST_R1 } from './reach.js';
import { heightAt } from './gen.js';
import { sun, sunFar, SHADOW } from '../render/core.js';
import { PRIORITY } from './pool.js';
import { ULTRA } from '../render/quality.js';
import { FLORA, OWN } from './flora-pack.js';
import { bakeImpostors, atlasComplete, impostorMaterial, canopyShade, IMP_QUAD, ATLAS } from './impostors.js';

// (On Ultra, render/quality.js, each band reaches about twice as far, as the mist does: reach.js)
export const NEAR_R = ULTRA ? 130 : 75;       // full-detail radius
export const MID_R = ULTRA ? 340 : 180;       // light meshes out to here, impostors beyond
// (Ultra: the giant trees' light meshes go on out to RING_R, each far block's own, standing still, so they cost no packing
// each frame; their impostors only beyond. Tester, 21 Nov: "the very tall trees from far away look like carton paper".
// Every species out there cost too much: the ring of all of them from 340 to 480 m doubled the M4's frame on Ultra, its
// leaf cards in eight samples a pixel, where the impostors cost a tenth of that and now look the part)
export const RING_R = ULTRA ? 600 : MID_R;
const RING_M = 40, RING_SP = SPECIES.map((s) => ULTRA && s.name === 'titan');
export const SHADE_LAYER = 6; for (const L of [sun, sunFar]) L.shadow.camera.layers.enable(SHADE_LAYER);   // (the trees' shadow stand-ins: the sun's shadow cameras see them, no other camera does)
const SHADE_R = SHADOW.farR;                  // (past the near band trees still cast to here, as far as the far shadow map reaches: a low sun's shadow from further off lands beyond the mist)
const SPLIT = ULTRA ? 45 : 20;                // (a pack tree's own detail out to here; its thinned version beyond, to NEAR_R)
const NEAR_KEEP = NEAR_R + CELL * 1.5, FAR = 256, FAR_R = ULTRA ? 1400 : 600;
// Behind the player's mist (tester feedback, 15 and 16 Oct; see atmosphere.js and reach.js) the distant land is drawn
// with much less: from MIST_R0 out to MIST_R1 things drop away one by one (each at its own distance, so there's no ring
// where they vanish), until only a share of each kind is left: half the trees and ruins, a tenth of the big rocks, none
// of the small stuff. Coming closer, they come back the same way. (On Ultra every tree and ruin stays, and half the big
// rocks: little is left for the mist to hide, so it is thinner there too.)
const SMALL = new Set(['lavender', 'broom', 'myrtle', 'fern', 'redbush', 'amphorae', 'herm', 'reeds', 'bush', 'stump', 'log', 'lilypads', 'swampgrass', 'driftwood', 'moss', 'tomato']);
// the smallest things on the ground (Patch 12) go well inside the mist, from 35 m to 75 m: there are a great many of them
const TINY = new Set(['flowers', 'tallgrass', 'mushrooms', 'pebbles', 'branch', 'roots']);
const farKeep = (sp) => { const n = SPECIES[sp].name; return SMALL.has(n) || TINY.has(n) ? 0 : n === 'rock' || n === 'boulder' ? (ULTRA ? 0.5 : 0.1) : ULTRA ? 1 : 0.5; };
const dice = (x, z) => { const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return v - Math.floor(v); };
// how far off this one is still drawn (Infinity: always, as one of the share that stays); over its last few metres it
// sinks into the ground (shrinks about its foot), so nothing pops out of sight as you walk away
const SHRINK = 6;
const sinks = (sp) => SMALL.has(SPECIES[sp].name) || TINY.has(SPECIES[sp].name);   // (trees and rocks don't: they drop away behind the mist as before)
// Only the instances packed to the front of a batch are drawn, so only those are sent to the card each frame (sending
// the whole buffer, sized for every tree in reach, was megabytes a frame on Ultra and stalled the browser's GPU process)
function send(attr, n) { if (n <= 0) return; attr.clearUpdateRanges(); attr.addUpdateRange(0, n * 16); attr.needsUpdate = true; }
// A ray against a near batch (the camera's view of the hero, aiming an axe): as three's own instanced ray test, but each
// instance is first tried by its ball (its tree's, kept with the batch: vegetation's batches stand at the origin) against
// the ray's own length, and only one the ray passes through is looked at closely; and the whole batch's bounding ball isn't
// worked out again first (it is thrown away each frame as the batch is packed). The same hits come back, for a fraction of
// the time: the fader's two rays from the camera to the hero every 80 ms took up to 1.7 ms (4.5 on Ultra) in the woods,
// testing every leaf of every tree within a ray's length of the camera, on either side of it.
// (a thing lower than this, metres, shelters nothing: the ground and the hero under it are within a step of its top)
const COVER_LOW = 1.2, STONE_SP = new Set(['rock', 'boulder']);
const _rim = new THREE.Matrix4(), _rmesh = new THREE.Mesh(), _rhits = [];
function batchRaycast(raycaster, out) {
  const n = this.count, geo = this.geometry, a = this.instanceMatrix.array, b = this.userData.batch, slot = this.userData.far ? b.slot2 : b.slot, cen = b.cen; if (!n) return;
  const { origin: o, direction: d } = raycaster.ray, far = raycaster.far;
  _rmesh.geometry = geo; _rmesh.material = this.material;
  for (let i = 0; i < n; i++) {
    const k = slot[i] * 4, cx = cen[k] - o.x, cy = cen[k + 1] - o.y, cz = cen[k + 2] - o.z, r = cen[k + 3] * 1.1 + 2;   // (a little over: a tree on a slope stands sunk up to two metres below its ball, matrixOf, and a shaking one leans out of it)
    const t = Math.min(far, Math.max(0, cx * d.x + cy * d.y + cz * d.z)), px = cx - d.x * t, py = cy - d.y * t, pz = cz - d.z * t;
    if (px * px + py * py + pz * pz > r * r) continue;
    const e = i * 16; _rim.fromArray(a, e); _rmesh.matrixWorld.multiplyMatrices(this.matrixWorld, _rim); _rmesh.raycast(raycaster, _rhits);
    for (const h of _rhits) { h.instanceId = i; h.object = this; out.push(h); } _rhits.length = 0;
  }
}
function shadeCount(m, k) { m.count = k; m.castShadow = k > 0; }
function shrink(m, i, left) { if (left >= SHRINK) return; const f = Math.max(left, 0) / SHRINK; for (const e of [0, 1, 2, 4, 5, 6, 8, 9, 10]) m[i * 16 + e] *= f; }
const TINY0 = ULTRA ? 55 : 35, TINY1 = ULTRA ? 65 : 40;   // (Ultra: from 55 m to 120 m)
const keepTo = (sp, x, z) => { const k = farKeep(sp), h = dice(x, z); if (TINY.has(SPECIES[sp].name)) return TINY0 + TINY1 * h; return h < k ? Infinity : MIST_R0 + (MIST_R1 - MIST_R0) * ((h - k) / (1 - k)); };
// A tree struck by an axe shakes (tester, 12 Nov): its crown sways away from the blow and back, dying out within
// SHAKE_T seconds, while its foot stays put. Drawn as a shear about the instance's foot (each point moved along the blow
// by its height above it), so trunk, leaves and shadow move as one and the bent tree keeps its height.
const SHAKE_T = 0.75, SHAKE_A = 0.07;
function sway(m, i, s, t) {
  const a = SHAKE_A * s.k * Math.exp(-t * 6) * Math.sin(t * 15);   // (the first swing, away from the blow, the biggest)
  for (const c of [0, 4, 8]) { const up = m[i * 16 + c + 1] * a; m[i * 16 + c] += s.dx * up; m[i * 16 + c + 2] += s.dz * up; }
}

// ---- extra species the new world needs
TREE_BUILDERS.pomegranate = (v) => {            // a small, bushy tree with glossy leaves and red fruit
  const P = TREE_BUILDERS.fig(v + 1).map(([g, c]) => [g, c === 0x9a958a ? 0x7a5e48 : new THREE.Color(c).lerp(new THREE.Color(0x3f6a2c), 0.55).getHex()]);
  for (let i = 0; i < 18; i++) P.push([new THREE.IcosahedronGeometry(rr(0.1, 0.14), 0).translate(rr(-1.6, 1.6), rr(3.6, 5), rr(-1.6, 1.6)), i % 3 ? 0xb3261e : 0xd4462a]);
  return P;
};
TREE_BUILDERS.boulder = (v) => TREE_BUILDERS.rock(v + 3);
TREE_BUILDERS.reeds = (v) => {                  // a clump of marsh reeds and bulrushes, standing in the shallows
  const P = [], n = PROP_LOW() ? 7 : 16 + v * 4;
  for (let i = 0; i < n; i++) {
    const a = rr(0, 6.283), d = rr(0, 0.9), h = rr(1.3, 2.6), lean = rr(-0.18, 0.18);
    const g = new THREE.ConeGeometry(rr(0.025, 0.045), h, 3, 1).translate(0, h / 2, 0).rotateZ(lean).rotateY(a).translate(Math.cos(a) * d, -0.3, Math.sin(a) * d);
    P.push([g, i % 4 ? 0x6b7a3a : 0x8a8a4a]);
    if (i % 3 === 0 && !PROP_LOW()) P.push([new THREE.CylinderGeometry(0.05, 0.05, 0.3, 6).translate(0, h * 0.86, 0).rotateZ(lean).rotateY(a).translate(Math.cos(a) * d, -0.3, Math.sin(a) * d), 0x5a3a22]);   // bulrush head
  }
  return P;
};

// ---- ruins and shrubs of the old world (vertex-coloured like the trees; the far versions keep fewer pieces)
// (vertex colours are lit like the trees' and come out several times brighter: these read as marble and stone in the sun)
const MARBLE = 0x6f685b, MARBLE2 = 0x625b4f, STONE = 0x514a41, STONE2 = 0x5c5449, CLAY = 0x683321, GLAZE = 0x1a120d;
const drum = (r, h) => {   // a fluted column drum
  const lo = PROP_LOW(), g = new THREE.CylinderGeometry(r, r * 1.02, h, lo ? 10 : 32, 1);
  if (!lo) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), f = 1 - 0.06 * (0.5 + 0.5 * Math.cos(a * 16)); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); } g.computeVertexNormals(); }   // 16 flutes, shaded
  return g;
};
const pot = (s) => new THREE.LatheGeometry([[0, 0], [0.05, 0.02], [0.08, 0.12], [0.2, 0.32], [0.24, 0.5], [0.22, 0.66], [0.13, 0.78], [0.07, 0.84], [0.07, 1.02], [0.1, 1.05], [0, 1.06]].map(([r, y]) => new THREE.Vector2(r * s, y * s)), PROP_LOW() ? 6 : 12);
TREE_BUILDERS.colfall = (v) => {
  const P = [[new THREE.BoxGeometry(1.7, 0.35, 1.7).translate(0, 0.17, 0), STONE], [drum(0.42, 0.55).translate(0, 0.62, 0), MARBLE]];
  for (let k = 0; k < 3; k++) P.push([drum(0.42, 0.85).rotateZ(Math.PI / 2).rotateY(rr(-0.15, 0.15)).translate(1.25 + k * 0.92, 0.4, rr(-0.1, 0.1) + (v ? k * 0.15 : 0)), k % 2 ? MARBLE2 : MARBLE]);
  P.push([new THREE.CylinderGeometry(0.55, 0.42, 0.3, PROP_LOW() ? 8 : 20).rotateX(1.4).translate(-1.2, 0.42, 0.9), MARBLE], [new THREE.BoxGeometry(1.15, 0.22, 1.15).rotateX(1.4).translate(-1.45, 0.58, 0.9), MARBLE2]);
  return P;
};
TREE_BUILDERS.colstand = (v) => {
  const h = 2.4 + v * 0.9, P = [[new THREE.BoxGeometry(1.4, 0.3, 1.4).translate(0, 0.15, 0), STONE], [new THREE.BoxGeometry(1.1, 0.25, 1.1).translate(0, 0.42, 0), MARBLE2], [drum(0.38, h).translate(0, 0.55 + h / 2, 0), MARBLE]];
  if (v) P.push([new THREE.CylinderGeometry(0.52, 0.36, 0.3, PROP_LOW() ? 8 : 20).translate(0, 0.55 + h + 0.15, 0), MARBLE], [new THREE.BoxGeometry(1.1, 0.22, 1.1).translate(0, 0.55 + h + 0.41, 0), MARBLE2]);
  else P.push([drum(0.36, 0.5).rotateX(0.5).translate(0.05, 0.55 + h + 0.12, 0.08), MARBLE2], [drum(0.38, 0.8).rotateZ(Math.PI / 2).translate(1.1, 0.38, 0.6), MARBLE2]);
  return P;
};
TREE_BUILDERS.herm = (v) => {
  const P = [[new THREE.BoxGeometry(0.75, 0.18, 0.65).translate(0, 0.09, 0), STONE], [new THREE.BoxGeometry(0.38, 1.2, 0.32).translate(0, 0.78, 0), MARBLE], [new THREE.BoxGeometry(0.46, 0.12, 0.4).translate(0, 1.42, 0), MARBLE2],
    [new THREE.IcosahedronGeometry(0.19, 1).scale(0.9, 1.1, 1).translate(0, 1.66, 0), MARBLE], [new THREE.ConeGeometry(0.11, 0.22, 6).rotateX(Math.PI).translate(0, 1.5, 0.11), MARBLE2]];
  if (!PROP_LOW()) { P.push([new THREE.CylinderGeometry(0.16, 0.08, 0.08, 10).translate(0.32, 0.22, 0.35), CLAY]); for (let k = 0; k < 5; k++) P.push([new THREE.IcosahedronGeometry(0.04, 0).translate(0.25 + rr(-0.1, 0.1), 0.24, 0.35 + rr(-0.1, 0.1)), k % 2 ? 0xd8322a : 0xf2c230]); }
  if (v) P.push([new THREE.TorusGeometry(0.17, 0.035, 5, 12).rotateX(Math.PI / 2).translate(0, 1.47, 0), 0x4f6e2c]);   // a laurel wreath
  return P;
};
TREE_BUILDERS.amphorae = (v) => {
  const P = [];
  for (const [x, z, tilt, rot] of [[0, 0, 0.08, 0], [0.45, 0.25, 0.15, 1.2], [-0.3, 0.55, 1.45, 0.6 + v]]) { P.push([pot(1).rotateZ(tilt).rotateY(rot).translate(x, tilt > 1 ? 0.24 : 0, z), CLAY]); if (!PROP_LOW()) P.push([new THREE.CylinderGeometry(0.235, 0.24, 0.12, 12, 1, true).translate(0, 0.46, 0).rotateZ(tilt).rotateY(rot).translate(x, tilt > 1 ? 0.24 : 0, z), GLAZE]); }
  if (!PROP_LOW()) for (let k = 0; k < 6; k++) P.push([new THREE.BoxGeometry(rr(0.08, 0.18), 0.02, rr(0.06, 0.14)).rotateY(rr(0, 3)).translate(rr(-0.6, 0.8), 0.01, rr(-0.5, 0.9)), CLAY]);
  return P;
};
TREE_BUILDERS.wallruin = () => {
  const P = [];
  for (let j = 0; j < 3; j++) { let x = -1.15 + (j % 2) * 0.25; const end = 1.15 - j * rr(0.2, 0.5); while (x < end) { const w = rr(0.45, 0.75); if (j < 2 || rr(0, 1) < 0.7) P.push([new THREE.BoxGeometry(w - 0.03, 0.3, 0.62).translate(x + w / 2, 0.16 + j * 0.31, rr(-0.03, 0.03)), rr(0, 1) < 0.5 ? STONE : STONE2]); x += w; } }
  return P;
};
TREE_BUILDERS.lavender = () => {
  const P = [], n = PROP_LOW() ? 6 : 22;
  for (let k = 0; k < 3; k++) { const a = k * 2.1 + rr(-0.4, 0.4); P.push([new THREE.IcosahedronGeometry(rr(0.2, 0.27), PROP_LOW() ? 0 : 1).scale(1.2, 0.75, 1.2).translate(Math.cos(a) * 0.18, 0.13, Math.sin(a) * 0.18), k % 2 ? 0x46552f : 0x4f5d36]); }   // (a mound of grey-green leaves, dark: vertex colours come out bright)
  for (let k = 0; k < n; k++) { const a = rr(0, 6.28), d = rr(0, 0.42), h = rr(0.45, 0.75), lean = rr(-0.2, 0.2);
    if (!PROP_LOW()) P.push([new THREE.CylinderGeometry(0.008, 0.01, h, 3).translate(0, h / 2, 0).rotateZ(lean).rotateY(a).translate(Math.cos(a) * d, 0.1, Math.sin(a) * d), 0x6f8a4a]);
    P.push([new THREE.ConeGeometry(0.035, 0.2, 4).rotateX(Math.PI).translate(0, h + 0.02, 0).rotateZ(lean).rotateY(a).translate(Math.cos(a) * d, 0.1, Math.sin(a) * d), k % 3 ? 0x8a6ccf : 0x7457c0]); }
  return P;
};

// ---- the ground between (Patch 12): carved stand-ins for the pack's models (flora-pack.js), at about their sizes
const BARK = 0x5a4130, BARK2 = 0x6b5038, PALE = 0x7d7466, LEAF = 0x46672b, LEAF2 = 0x557a33, GREY = 0x5e5a54;
const blades = (P, n, R, h0, h1, cols) => { for (let i = 0; i < n; i++) { const a = rr(0, 6.283), d = rr(0, R), h = rr(h0, h1), lean = rr(-0.25, 0.25);
  P.push([new THREE.ConeGeometry(rr(0.02, 0.04), h, 3, 1).translate(0, h / 2, 0).rotateZ(lean).rotateY(a).translate(Math.cos(a) * d, 0, Math.sin(a) * d), cols[i % cols.length]]); } return P; };
const lying = (r0, r1, len) => new THREE.CylinderGeometry(r1, r0, len, PROP_LOW() ? 5 : 8).rotateZ(Math.PI / 2).translate(0, r0, 0);
TREE_BUILDERS.flowers = (v) => {
  const P = [[new THREE.IcosahedronGeometry(0.22, 0).scale(1.2, 0.5, 1.2).translate(0, 0.08, 0), LEAF]], head = [0xb3291f, 0xd59b1c, 0x7656c0, 0xd8d2c0, 0xc8572a, 0xb53a6a, 0xe0c840][v % 7];
  for (let k = 0; k < (PROP_LOW() ? 4 : 10); k++) { const a = rr(0, 6.283), d = rr(0, 0.25), h = rr(0.25, 0.5);
    if (!PROP_LOW()) P.push([new THREE.CylinderGeometry(0.006, 0.008, h, 3).translate(Math.cos(a) * d, h / 2, Math.sin(a) * d), 0x5c7a3a]);
    P.push([new THREE.IcosahedronGeometry(0.04, 0).scale(1, 0.6, 1).translate(Math.cos(a) * d, h, Math.sin(a) * d), head]); }
  return P;
};
TREE_BUILDERS.tallgrass = () => blades([], PROP_LOW() ? 8 : 26, 0.5, 0.5, 1.1, [0x6f7f3a, 0x7d8a45, 0x5f7333]);
TREE_BUILDERS.bush = (v) => { const P = []; for (let k = 0; k < 4 + (v % 3); k++) P.push([new THREE.IcosahedronGeometry(rr(0.55, 0.85), PROP_LOW() ? 0 : 1).translate(rr(-0.8, 0.8), rr(0.45, 0.85), rr(-0.7, 0.7)), k % 2 ? LEAF : LEAF2]); return P; };
TREE_BUILDERS.mushrooms = () => { const P = []; for (let k = 0; k < 4; k++) { const x = rr(-0.2, 0.2), z = rr(-0.2, 0.2), h = rr(0.08, 0.2);
  P.push([new THREE.CylinderGeometry(0.02, 0.025, h, 5).translate(x, h / 2, z), 0xd8d0b8], [new THREE.SphereGeometry(rr(0.05, 0.09), 7, 4, 0, 6.283, 0, 1.6).translate(x, h, z), k % 2 ? 0x9a2a1c : 0x7a4a2a]); } return P; };
TREE_BUILDERS.pebbles = () => { const P = []; for (let k = 0; k < 7; k++) P.push([new THREE.IcosahedronGeometry(rr(0.06, 0.16), 0).scale(1, 0.6, 1).translate(rr(-0.4, 0.4), 0.03, rr(-0.35, 0.35)), k % 2 ? GREY : STONE2]); return P; };
TREE_BUILDERS.stump = (v) => { const h = 0.35 + (v % 3) * 0.15, P = [[new THREE.CylinderGeometry(0.32, 0.42, h, PROP_LOW() ? 6 : 9).translate(0, h / 2, 0), BARK], [new THREE.CylinderGeometry(0.3, 0.3, 0.02, PROP_LOW() ? 6 : 9).translate(0, h, 0), 0x9a7a52]];
  for (let k = 0; k < 4; k++) P.push([new THREE.ConeGeometry(0.1, 0.6, 4).rotateZ(1.2).rotateY(k * 1.57 + rr(-0.3, 0.3)).translate(Math.cos(k * 1.57) * 0.35, 0.05, -Math.sin(k * 1.57) * 0.35), BARK]); return P; };
TREE_BUILDERS.log = (v) => { const len = 3.6 + (v % 4) * 0.8, r = 0.32 + (v % 2) * 0.1; return [[lying(r, r * 0.85, len), BARK2], [new THREE.CylinderGeometry(r * 0.95, r * 0.95, 0.03, 8).rotateZ(Math.PI / 2).translate(len / 2, r, 0), 0x9a7a52], [new THREE.ConeGeometry(0.06, 0.8, 4).rotateZ(-0.9).translate(-0.4, r + 0.4, 0.15), BARK2]]; };
TREE_BUILDERS.branch = () => [[lying(0.04, 0.025, 1.4), BARK], [new THREE.CylinderGeometry(0.015, 0.025, 0.5, 4).rotateZ(Math.PI / 2).rotateY(0.7).translate(0.2, 0.05, 0.18), BARK]];
TREE_BUILDERS.roots = () => { const P = []; for (let k = 0; k < 4; k++) P.push([lying(0.08, 0.03, rr(0.9, 1.6)).translate(0.6, -0.04, 0).rotateY(rr(0, 6.283)), BARK]); return P; };
TREE_BUILDERS.lilypads = () => { const P = []; for (let k = 0; k < 6; k++) P.push([new THREE.CircleGeometry(rr(0.14, 0.3), PROP_LOW() ? 6 : 10, 0.3, 5.9).rotateX(-Math.PI / 2).translate(rr(-0.8, 0.8), 0.01, rr(-0.8, 0.8)), k % 3 ? 0x3f6a2a : 0x4c7a30]);
  P.push([new THREE.IcosahedronGeometry(0.06, 0).translate(rr(-0.3, 0.3), 0.04, rr(-0.3, 0.3)), 0xd8d2c8]); return P; };
TREE_BUILDERS.swampgrass = () => blades([], PROP_LOW() ? 8 : 22, 0.7, 0.8, 1.8, [0x4f6a2e, 0x5b7533, 0x667c38]);
TREE_BUILDERS.moss = () => { const P = []; for (let k = 0; k < 3; k++) P.push([new THREE.IcosahedronGeometry(rr(0.4, 0.7), PROP_LOW() ? 0 : 1).scale(1, 0.35, 1).translate(rr(-0.5, 0.5), 0.05, rr(-0.5, 0.5)), k % 2 ? 0x3f5a24 : 0x4a6628]); return P; };
// (Patch 20) a tomato bush: a leafy mound with red fruit in bunches (variant 1 is the same bush picked bare, harvest.js)
TREE_BUILDERS.tomato = (v) => { const P = []; for (let k = 0; k < 5; k++) P.push([new THREE.IcosahedronGeometry(rr(0.25, 0.38), PROP_LOW() ? 0 : 1).translate(rr(-0.3, 0.3), rr(0.3, 0.7), rr(-0.3, 0.3)), k % 2 ? LEAF : LEAF2]);
  for (let k = 0; k < 12; k++) { const a = rr(0, 6.283), r = rr(0.06, 0.08), g = new THREE.IcosahedronGeometry(r, 1).translate(Math.cos(a) * 0.45, rr(0.25, 0.75), Math.sin(a) * 0.45); if (v % 2 === 0) P.push([g, k % 5 ? 0x8a1a10 : 0x9a4a12]); }   // (the dice roll the same either way)
  return P; };
TREE_BUILDERS.driftwood = (v) => [[lying(0.12, 0.07, 2.2 + (v % 3) * 0.6), PALE], [new THREE.CylinderGeometry(0.03, 0.05, 0.7, 5).rotateZ(Math.PI / 2).rotateY(0.6).translate(0.5, 0.12, 0.25), PALE]];

// ---- materials with the near/far cut-off (on top of the base material's own: the bark, the stone, the leaves' wind)
export const VEG_U = { uVegC: { value: new THREE.Vector2() }, uNearR: { value: NEAR_R }, uMidR: { value: MID_R }, uImpR: { value: RING_R }, uFarR: { value: FAR_R }, uShadeR: { value: 0 } };
const cutMats = new Map();
// Between bands a tree doesn't pop from one version to the next: across a few metres each pixel is drawn by exactly
// one of them, chosen by a fixed screen pattern, so one dissolves into the other.
const NF = 6, MF = 6;
// (and where the light meshes hand over to the impostors, each tree does so at its own distance, JIT metres either side
// of the band's edge, by a dice of its own place: a whole ring of trees half dissolved at once read as a checkerboard
// band across the woods, graphics review of Nov 2026)
const JIT = ULTRA ? 60 : 30;
// (while blocks stream in, the mid band is rebuilt at most this often, seconds: each rebuild repacks every block in it,
// and a teleport or a walk out of the woods brings several in a row; they come in behind the mist)
const MID_WAIT = 0.4, AHEAD = 120;
// (interleaved gradient noise. A plain per-pixel hash looked finer on the crowns where the bands meet, but its rougher
// depth there made the woods' haze, marched from the depth, jump as you walked out of a wood: tests/suites/light.mjs)
const DITHER = 'float igN(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }\n';
// (a tree's own dice, the same in every band's shader: Dave Hoskins's hash, plain arithmetic, so each GPU rounds it alike)
const JITTER = `float bandJit(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return (fract((q.x + q.y) * q.z) - 0.5) * ${JIT}.0; }\n`;
// The bands a cut copy draws: 'n' near, 'f' the mid band, 'g' the mid band of a species with a ring (cut off sharp at
// MID_R, where the ring goes on with the same meshes), 'r' Ultra's ring (from MID_R to its hand-over to the impostors)
const KEEP = {
  n: 'vKeepLo = 0.0; vKeepHi = fn;',
  f: `vKeepLo = fn; vKeepHi = 1.0 - smoothstep(uMidR - ${MF}.0, uMidR + ${MF}.0, dj);`,
  g: 'vKeepLo = fn; vKeepHi = step(dj, uMidR);',
  r: `vKeepLo = step(dj, uMidR); vKeepHi = 1.0 - smoothstep(uImpR - ${MF}.0, uImpR + ${MF}.0, dj);`,
};
// (each cut copy shares its program with every other copy of a material whose shader is the same, the leaf cards of
// every species one program: keyed by the material's own program key, not by the material, the woods compiled a program
// per species and band, many of them only when that species first came into view, a hitch each time)
function cut(mat, band) {
  const id = mat.uuid + band; if (cutMats.has(id)) return cutMats.get(id);
  const key = 'vegCut' + band + '|' + mat.customProgramCacheKey();
  const m = mat.clone(), base = mat.onBeforeCompile;
  m.defines = { ...m.defines, LAB_NONE: '' };   // (no plant stands under the Labyrinth's roof: its light is left out of their shaders, render/indoor.js)
  m.onBeforeCompile = (sh, r) => {
    base?.call(m, sh, r);
    Object.assign(sh.uniforms, VEG_U);
    const far = band !== 'n';   // (the light meshes: past the far shadow map's reach, the shade under their own crowns painted in, canopyShade)
    sh.vertexShader = 'uniform vec2 uVegC; uniform float uNearR, uMidR, uImpR, uShadeR; varying float vKeepLo, vKeepHi;\n' + (far ? 'attribute float shade; varying float vShade;\n' : '') + JITTER + sh.vertexShader.replace('#include <project_vertex>',
      `{ vec2 ic = (modelMatrix * instanceMatrix[3]).xz; float dd = distance(ic, uVegC), dj = dd + bandJit(ic), fn = 1.0 - smoothstep(uNearR - ${NF}.0, uNearR + ${NF}.0, dd);
        ${KEEP[band]} if (vKeepLo >= 0.999 || vKeepHi <= 0.001) transformed *= 0.0; ${far ? 'vShade = mix(1.0, shade, smoothstep(uShadeR, uShadeR + 30.0, dd));' : ''} }
      #include <project_vertex>`);
    sh.fragmentShader = 'varying float vKeepLo, vKeepHi;\n' + (far ? 'varying float vShade;\n' : '') + DITHER + sh.fragmentShader.replace('#include <clipping_planes_fragment>',
      '{ float n = igN(gl_FragCoord.xy); if (n < vKeepLo || n >= vKeepHi) discard; }\n#include <clipping_planes_fragment>')
      .replace('#include <color_fragment>', far ? '#include <color_fragment>\n diffuseColor.rgb *= vShade;' : '#include <color_fragment>');
  };
  m.customProgramCacheKey = () => key;
  cutMats.set(id, m); return m;
}

// ---- impostors (impostors.js): every tree, rock and ruin that stays drawn beyond the light meshes, by species and look
// Each is drawn from where it stands out to the edge of the drawn world, dissolving in from the light meshes at its own
// distance past uImpR (the mid band's complement, pixel for pixel), and shrinking away about its foot as the forest
// thins out at the far edge.
const impMat = impostorMaterial({ key: ULTRA ? 'ring' : 'mid', uniforms: VEG_U,
  vert: `uniform vec2 uVegC; uniform float uMidR, uImpR, uFarR;\n${JITTER}
    float impBand(vec2 p, bool ring) { float r = ring ? uImpR : uMidR; return smoothstep(r - ${MF}.0, r + ${MF}.0, distance(p, uVegC) + bandJit(p)); }
    float impShrink(vec2 p) { return 1.0 - smoothstep(uFarR * 0.78, uFarR * 0.98, distance(p, uVegC)); }\n`,
  frag: DITHER + 'void impCut() { if (igN(gl_FragCoord.xy) < 1.0 - vImpKeep) discard; }\n' });
const IMPV = [];   // species * 4 + look → { e: its views in the atlas, k: its size against theirs }
const _mid = { m: new Float32Array(16 * 256), n: 0 }, _far = { m: new Float32Array(16 * 256), n: 0 }, _farT = { m: new Float32Array(16 * 256), n: 0 }, _one = new Float32Array(16);   // (the stand-ins' leaves and trunks outside the near shadow box, gathered to go after those inside it)
// Whether a tree's shade can fall anywhere in view: the stretch from its ball down along the sun's light to where the shade
// of its top meets the ground (taken as the foot of its ball), as thick as the ball, against each side of the camera's
// view. Wholly outside one side, it can't. The near map's stand-ins are only these (a tree behind you casting behind you
// is drawn into it for nothing); the far map still has them all, so nothing changes there.
const _sun = new THREE.Vector3();
function shadeSeen(x, y, z, r, up) {
  const t = 2 * r / up, ex = x - _sun.x * t, ey = y + r - _sun.y * t, ez = z - _sun.z * t;
  for (const pl of _fr.planes) { const n = pl.normal; if (n.x * x + n.y * y + n.z * z + pl.constant < -r && n.x * ex + n.y * ey + n.z * ez + pl.constant < -r) return false; }
  return true;
}
const _pm = new THREE.Matrix4(), _fr = new THREE.Frustum(), _sfr = new THREE.Frustum(), _snr = new THREE.Frustum(), _sp = new THREE.Sphere();
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
// A tree stands a little into the ground, deeper on a slope, so its spreading roots don't stand clear of the land on the
// downhill side (the layout's height is the ground at the trunk; drawing only). This is on top of the sink each pack
// model already has in its geometry, down to where its roots close into the trunk (rootTop in flora-pack.js).
export const BOLE = { n: 9, step: 0.5 };   // (a trunk followed up to 4.5 m: bole)
const ROOTED = SPECIES.map((s) => s.res === 'tree' && s.name !== 'titan');
// (a matrix from one list into another, with no view made for each: a rebuild copies tens of thousands)
function copy16(to, o, from, i) { for (let e = 0; e < 16; e++) to[o + e] = from[i + e]; }
// (slope: the land's steepness under each, as the worker that laid them out found it)
function matrixOf(items, i, hidden) {
  const o = i * STRIDE, x = items[o + 2], z = items[o + 4], sc = items[o + 6]; let y = items[o + 3];
  if (ROOTED[items[o]]) { let g = items.slope?.[i]; if (g === undefined) { const h = heightAt(x, z); g = Math.hypot(heightAt(x + 1, z) - h, heightAt(x, z + 1) - h); } y -= OWN.has(SPECIES[items[o]].name) ? sc * Math.min(0.3, 0.03 + g * 0.5) : sc * Math.min(1.3, 0.12 + g * 1.2); }   // (our own trees' roots go into the ground already: only as far as their foot is wide)
  _e.set(0, items[o + 5], 0); _q.setFromEuler(_e); _p.set(x, y, z); _s.setScalar(hidden ? 0 : sc);
  return _m.compose(_p, _q, _s);
}

const TOPS = [];
const SPREAD = [];   // (spread, by species and look)
function speciesTop(veg, sp) {   // how tall a species stands at scale 1 (its first variant)
  if (TOPS[sp] === undefined) { const P = veg.geoFor(sp, 0); P.geo.computeBoundingBox(); let t = P.geo.boundingBox.max.y; if (P.cards) { P.cards.computeBoundingBox(); t = Math.max(t, P.cards.boundingBox.max.y); } TOPS[sp] = t; }
  return TOPS[sp];
}
// A set of "cx,cz,i" ids (trees felled, bushes picked bare, ground cover under something built) that keeps count of how
// many lie in each cell as ids come and go, so a rebuild of the near band asks it which cells have any (rebuildNear)
// rather than cutting the cell out of every id it holds, each time
class CellIds extends Set {
  cells = new Map();
  add(id) { if (!this.has(id)) { const c = id.slice(0, id.lastIndexOf(',')); this.cells.set(c, (this.cells.get(c) || 0) + 1); } return super.add(id); }
  delete(id) { if (!super.delete(id)) return false; const c = id.slice(0, id.lastIndexOf(',')), n = this.cells.get(c) - 1; if (n > 0) this.cells.set(c, n); else this.cells.delete(c); return true; }
  clear() { super.clear(); this.cells.clear(); }
}
// The trees of a batch in the order they are drawn: nearest first, so the card finds what stands behind already hidden and
// never works it out (leaf over leaf over leaf was most of what a wood cost). Put in order again once you have walked a few
// metres, a few batches a frame; the bands are drawn in that order too (renderOrder), the ground after them, the sky last.
const SORTS = 5, STALE = 4, _key = { a: new Float64Array(256) };
function nearestFirst(b, pos) {
  if (Math.abs(b.ox - pos.x) + Math.abs(b.oz - pos.z) < STALE) return false;
  const n = b.n; if (_key.a.length < n) _key.a = new Float64Array(n * 2); const a = _key.a.subarray(0, n);
  for (let k = 0; k < n; k++) { const dx = b.cen[k * 4] - pos.x, dz = b.cen[k * 4 + 2] - pos.z; a[k] = Math.floor((dx * dx + dz * dz) * 4) * 65536 + k; }   // (distance and index in one number: sorted without a function call for each pair)
  a.sort(); for (let q = 0; q < n; q++) b.ord[q] = a[q] % 65536;
  b.ox = pos.x; b.oz = pos.z; return true;
}
export class Vegetation {
  constructor(scene, pool) {
    this.scene = scene; this.pool = pool; this.group = new THREE.Group(); this.group.name = 'vegetation'; scene.add(this.group);
    this.near = new Map(); this.far = new Map(); this.timer = 0; this.removed = new CellIds();   // removed: "cx,cz,i" of felled trees
    this.bare = new CellIds();                             // "cx,cz,i" of the tomato bushes picked bare: drawn as their variant 1 (setBare)
    this.covered = new CellIds();                          // "cx,cz,i" of the ground cover under something built: hidden while it stands (cover)
    this.batches = new Map(); this.nearDirty = false; this.nearV = 0;   // the near band, batched (see rebuildNear; nearV counts the rebuilds)
    this.covers = new Map();                             // and its trees' crowns for the shelter map (crowns)
    this.shaken = new Set();                             // near cells with a tree shaking (shake)
    this.mids = new Map(); this.midDirty = false; this.midT = 0; this.due = [];   // and the mid band, batched the same way (rebuildMid; midT: when last rebuilt; due: far blocks laid out and not yet taken in, takeBlocks)
    this.onCell = null;            // callback(cellKey, items, cx, cz, added) so gameplay can index harvestable things
    SHADOW.onPass = (L) => this.shadowPass(L);
  }
  // Before each of the sun's shadow passes (core.js): the near map draws only the stand-ins in its box (packed first) and
  // none of the mid band's (all lie beyond it), and by moonlight only those close by; the far map draws every tree by
  // its leaves (a trunk only where there are no leaf cards: trunks' thin shadows out there were half its cost, and
  // leaving them to the near map keeps the far one the same wherever you stand in it), but not the small things on the
  // ground, whose shadows nobody sees that far off. A batch with nothing to draw doesn't cast at all (an empty draw
  // still costs a call). After the passes everything is put back.
  // (plain loops, no closures: this runs three times a frame over every batch, and made most of the frame's garbage)
  shadowPass(L) {
    for (const b of this.batches.values()) { const sh = b.shade;
      for (let i = 0; i < sh.length; i++) shadeCount(sh[i], L === sun ? (SHADOW.night ? b.sNight : b.sNear) : i === 0 ? (sh.length > 1 && L ? 0 : b.tAll) : b.sAll);
      if (b.small) { for (const m of b.near) m.castShadow = L !== sunFar; for (const m of b.far) m.castShadow = L !== sunFar; } }
    for (const b of this.mids.values()) { const sh = b.shade; for (let i = 0; i < sh.length; i++) shadeCount(sh[i], L === sun || (L && i === 0 && sh.length > 1) ? 0 : b.sAll); }
  }
  // Build every species once up front (a second or two on the loading screen) so nothing hitches later
  prebuild(progress) {
    const names = [...new Set(SPECIES.map((s) => s.name))]; let n = 0;
    for (const nm of names) for (let v = 0; v < 3; v++) { const P = propGeo(nm, v); progress?.(++n / (names.length * 3));
      canopyShade([[P.lo, false], [P.loCards === undefined ? P.cards : P.loCards, true]]); }   // (every light version has its shade: the far bands' shader reads it)
    for (const nm in LOOKS) for (let v = 3; v < LOOKS[nm]; v++) { const P = propGeo(nm, v); canopyShade([[P.lo, false], [P.loCards === undefined ? P.cards : P.loCards, true]]); }   // (after the rest, so the shared dice fall for those as they always did)
    this.bakeImpostors();
  }
  // The impostors' atlases (impostors.js), painted from what stays drawn far off: the trees, the big rocks and the ruins,
  // each look of each. The pack's species have fewer looks than the carved ones whose places they take (a look of the
  // same model fitted to another size): those share one painting, drawn at their own size (IMPV k). Each is painted from
  // its version for the near band's further half where it has one, made to be seen from a distance. Painted again once,
  // if a leaf texture was still loading.
  bakeImpostors() {
    const models = [], size = (P) => { const b = new THREE.Box3(); for (const g of [P.geo2 || P.geo, P.geo2 ? P.cards2 : P.cards]) if (g) { g.computeBoundingBox(); b.union(g.boundingBox); } return b.max.y - b.min.y || 1; };
    for (let sp = 0; sp < SPECIES.length; sp++) {
      if (!(farKeep(sp) > 0)) continue; const L = Math.min(looks(sp), FLORA[SPECIES[sp].name]?.length || 3);
      for (let v = 0; v < looks(sp); v++) { const e = v % L, P = this.geoFor(sp, v);
        if (v < L) { const parts = [[P.geo2 || P.geo, P.mat || propMat]], c = P.geo2 ? P.cards2 : P.cards; if (c) parts.push([c, P.cardMat || leafMat]); models.push({ key: sp * 8 + e, parts }); }
        IMPV[sp * 8 + v] = { e: sp * 8 + e, k: size(P) / size(this.geoFor(sp, e)) }; }
    }
    bakeImpostors(models);
    if (!atlasComplete()) { let tries = 40; const again = () => { if (atlasComplete() || !--tries) bakeImpostors(models); else setTimeout(again, 500); }; setTimeout(again, 500); }
  }
  geoFor(sp, v) { return propGeo(SPECIES[sp].name, v); }
  // How wide a tree's trunk really is a man's chest up, over the roots and under the boughs, per unit of its scale, about
  // where it was planted: where following it begins (bole). Most of the model's points there, never less than the species' col
  trunkR(sp, v) {
    const P = this.geoFor(sp, v), col = SPECIES[sp].col; if (P.trunkR) return P.trunkR;
    const p = P.geo.attributes.position, d = []; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 0.8 && y < 1.5) d.push(Math.hypot(p.getX(i), p.getZ(i))); }
    d.sort((a, b) => a - b); return (P.trunkR = d.length < 6 ? col : Math.max(col, Math.min(d[Math.floor(d.length * 0.9)], d[d.length >> 1] * 1.2)));
  }
  // The round you and the beasts are held off, [x, z, r] from where the tree is planted: about the trunk from the knee to over
  // the head, as it leans. The species' own figure (flora.js col) is what the woods are laid out by and can't change; our own
  // trees (trees.py) are wider than it, the old olives by almost as much again, and one went in through the bark (the user,
  // 24 Dec: "you see the inside")
  trunk(sp, v) {
    const P = this.geoFor(sp, v), col = SPECIES[sp].col, b = this.bole(sp, v); if (!b) return [0, 0, col]; if (P.trunk) return P.trunk;
    let x = 0, z = 0, r = col; for (let k = 3; k < 12; k += 3) { x += b[k] / 3; z += b[k + 1] / 3; } for (let k = 3; k < 12; k += 3) r = Math.max(r, Math.hypot(b[k] - x, b[k + 1] - z) + b[k + 2] * 0.88);
    return (P.trunk = [x, z, r]);
  }
  // ...and how it bends on its way up, which the camera is held off by and which stays whole when its crown is in the way
  // (render/occlusion.js): its middle and its width at every BOLE.step up, [x, z, r] each, in the model's own units; followed
  // from the foot, each step looking only about the last one's middle, so the boughs parting from it don't count
  bole(sp, v) {
    const P = this.geoFor(sp, v); if (P.bole !== undefined) return P.bole; if (!P.own || SPECIES[sp].res !== 'tree') return (P.bole = null);
    const p = P.geo.attributes.position, out = new Float32Array(BOLE.n * 3), R = this.trunkR(sp, v); let cx = 0, cz = 0, r = R;
    for (let k = 0; k < BOLE.n; k++) {
      const y = (k + 0.5) * BOLE.step, near = []; for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - y) < BOLE.step * 0.6) { const x = p.getX(i) - cx, z = p.getZ(i) - cz; if (Math.hypot(x, z) < r * 1.35 + 0.05) near.push(x, z); }
      const n = near.length / 2; if (n >= 5) { let mx = 0, mz = 0; for (let i = 0; i < n; i++) { mx += near[i * 2] / n; mz += near[i * 2 + 1] / n; } const l = Math.min(1, 0.3 / (Math.hypot(mx, mz) || 1)); mx *= l; mz *= l; cx += mx; cz += mz;
        const d = []; for (let i = 0; i < n; i++) d.push(Math.hypot(near[i * 2] - mx, near[i * 2 + 1] - mz)); d.sort((a, b) => a - b); r = Math.min(k ? r * 1.15 : 1e9, Math.max(0.12, d[Math.floor(n * 0.88)])); }
      out.set([cx, cz, r], k * 3);
    }
    return (P.bole = out);
  }
  // One stand-in of every species and variant in each of its bands' materials, for the loading screen to compile their
  // shaders (main.js warmUp) before any of them first comes into view (shared programs make most of these the same one)
  // (also: a material made from each near one, compiled with them: the faded copy for when a tree hides the hero)
  warmMeshes(also) {
    const g = new THREE.Group(), I = new THREE.Matrix4(), add = (geo, mat, more) => { const m = new THREE.InstancedMesh(geo, mat, 1); m.setMatrixAt(0, I); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); if (more && also) add(geo, also(mat, false, more === 'wood')); };
    for (let sp = 0; sp < SPECIES.length; sp++) for (let v = 0; v < looks(sp); v++) { const P = this.geoFor(sp, v);
      for (const band of ULTRA ? 'nfgr' : 'nf') { add(P.geo, cut(P.mat || propMat, band), band === 'n' && (P.own && SPECIES[sp].res === 'tree' ? 'wood' : true)); if (P.cards) add(P.cards, cut(P.cardMat || leafMat, band), band === 'n'); } }
    add(this.geoFor(SPECIES.findIndex((s) => s.name === 'rock'), 0).geo, ROCK_MAT);   // (and the stone as the stones you pick up are drawn in it, uncut: pickups.js)
    const im = this.buildImpostors(new Float32Array(STRIDE), new Set()); this.group.remove(im); im.frustumCulled = false; im.userData.ownGeometry = true; g.add(im);   // (and the impostors'; its geometry its own, for the warm-up to dispose)
    return g;
  }
  // all of a block's trees as impostors: one instanced mesh. Each stands where its light mesh does (sunk as matrixOf sinks
  // it, so nothing jumps at the hand-over), turned as it is; one not drawn (felled, or far beyond the mist where only a
  // share stays) is given no size.
  buildImpostors(items, hidden) {
    const n = items.length / STRIDE, im = new THREE.InstancedMesh(IMP_QUAD, impMat, n), rect = new Float32Array(n * 4), cen = new Float32Array(n * 4), sz = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const o = i * STRIDE, sp = items[o], iv = IMPV[sp * 8 + items[o + 1]], e = iv && ATLAS.byKey.get(iv.e);
      const on = e && items[o + 6] > 0 && !hidden.has(i) && keepTo(sp, items[o + 2], items[o + 4]) === Infinity;   // (far beyond the mist: only the share that stays)
      const y = on && ROOTED[sp] ? matrixOf(items, i, false).elements[13] : items[o + 3];
      _m.makeTranslation(items[o + 2], y, items[o + 4]); im.setMatrixAt(i, _m);
      if (!e) continue; rect.set(e.rect, i * 4); cen.set([e.c.x, e.c.y, e.c.z, e.R], i * 4); sz.set([on ? items[o + 6] * iv.k : 0, items[o + 5], RING_SP[sp] ? -e.n : e.n], i * 3);   // (a species with a ring: its views per side given negative)
    }
    const g = new THREE.InstancedBufferGeometry(); g.index = IMP_QUAD.index; for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, IMP_QUAD.attributes[k]);
    g.setAttribute('aImpRect', new THREE.InstancedBufferAttribute(rect, 4)); g.setAttribute('aImpC', new THREE.InstancedBufferAttribute(cen, 4)); g.setAttribute('aImpS', new THREE.InstancedBufferAttribute(sz, 3)); im.geometry = g;
    im.castShadow = false; im.receiveShadow = false; im.computeBoundingSphere(); im.boundingSphere.radius += 60; this.group.add(im); return im;
  }
  // ---- Ultra's ring: past MID_R, out to RING_R, each far block's trees as its own still instanced meshes of their light
  // versions (as the mid band's, one per species and look: a trunk and its leaves), cut by the shader. No packing each
  // frame and no shadows: three culls each block whole. Each block's meshes hold only its trees within RING_M of the ring
  // as it lay round you when they were made (a whole 256 m block, most of it inside the mid band, was most of the ring's
  // cost on the card), and are made again once you have walked half that from there; dropped when it leaves.
  buildRing(blk, pos) {
    this.dropRing(blk); this.blockMats(blk); blk.ringAt = { x: pos.x, z: pos.z };
    const it = blk.items, groups = new Map(), lo = Math.max(0, MID_R - JIT / 2 - RING_M) ** 2, hi = (RING_R + JIT / 2 + MF + RING_M) ** 2;
    for (let i = 0; i < it.length / STRIDE; i++) { const o = i * STRIDE, d2 = (it[o + 2] - pos.x) ** 2 + (it[o + 4] - pos.z) ** 2;
      if (!RING_SP[it[o]] || it[o + 6] <= 0 || d2 < lo || d2 > hi || blk.keep[i] < Infinity || this.removed.has(blk.idOf[i])) continue; const key = blk.gkey[i]; (groups.get(key) || groups.set(key, []).get(key)).push(i); }
    blk.ring = [];
    for (const list of groups.values()) {
      const o0 = list[0] * STRIDE, P = this.geoFor(it[o0], it[o0 + 1]), lc = P.loCards === undefined ? P.cards : P.loCards;
      const t = new THREE.InstancedMesh(P.lo, cut(P.mat || propMat, 'r'), list.length), ms = [t];
      list.forEach((i, k) => t.instanceMatrix.array.set(blk.mats.subarray(i * 16, i * 16 + 16), k * 16));
      if (lc && P.leafFar) { const l = new THREE.InstancedMesh(lc, cut(P.cardMat || leafMat, 'r'), list.length); l.instanceMatrix = t.instanceMatrix; ms.push(l); }
      t.computeBoundingSphere(); P.lo.computeBoundingSphere(); const bs = t.boundingSphere.clone(); bs.radius += P.lo.boundingSphere.radius * 1.4 + 8;
      for (const m of ms) { m.boundingSphere = bs; m.castShadow = false; m.receiveShadow = false; this.group.add(m); blk.ring.push(m); }
    }
  }
  dropRing(blk) { for (const m of blk.ring || []) { this.group.remove(m); m.dispose(); } blk.ring = null; }
  // (what never changes about a far block is worked out once: each tree's matrix, how far it stays drawn and which batch
  // of the light meshes it goes in)
  blockMats(blk) {
    const it = blk.items; if (blk.mats) return;
    const n = it.length / STRIDE; blk.mats = new Float32Array(n * 16); blk.keep = new Float32Array(n); blk.gkey = [];
    for (let i = 0; i < n; i++) { const o = i * STRIDE, sp = it[o], v = it[o + 1]; matrixOf(it, i, false); blk.mats.set(_m.elements, i * 16);
      blk.keep[i] = keepTo(sp, it[o + 2], it[o + 4]); blk.gkey[i] = this.geoFor(sp, v).leafFar ? sp + ':' + v : 'sp' + sp; }
  }
  dropCell(map, key) { const c = map.get(key); if (!c) return; if (map === this.near) this.nearDirty = true; else if (c.mid) this.midDirty = true; for (const m of c.meshes || []) { this.group.remove(m); m.dispose(); } if (c.imp) { this.group.remove(c.imp); c.imp.geometry.dispose(); c.imp.dispose(); } if (c.ring) this.dropRing(c); map.delete(key); if (map === this.near) this.onCell?.(key, null); }
  update(dt, pos) {
    VEG_U.uVegC.value.set(pos.x, pos.z); VEG_U.uShadeR.value = SHADOW.far ? SHADOW.farR * 0.8 : SHADOW.nearR;
    this.timer -= dt; if (this.timer > 0) return; this.timer = 0.25;
    // near cells
    const r = Math.ceil(NEAR_KEEP / CELL), pcx = Math.floor(pos.x / CELL), pcz = Math.floor(pos.z / CELL);
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const cx = pcx + i, cz = pcz + j, key = cx + ',' + cz, dx = Math.max(0, Math.abs((cx + 0.5) * CELL - pos.x) - CELL / 2), dz = Math.max(0, Math.abs((cz + 0.5) * CELL - pos.z) - CELL / 2);
      if (Math.hypot(dx, dz) > NEAR_R + 8 || this.near.has(key)) continue;
      const cell = { meshes: null }; this.near.set(key, cell);
      this.pool.post({ type: 'flora', cx, cz, n: 1 }, PRIORITY.near, () => this.near.get(key) !== cell).then((m) => {   // (the trees round you before the far blocks; dropped unsent if the cell is by then: pool.js)
        if (this.near.get(key) !== cell) return;
        cell.items = m.items; m.items.slope = m.slope; cell.cx = cx; cell.cz = cz; this.nearDirty = true; this.onCell?.(key, m.items, cx, cz);
      }, (err) => this.retry(this.near, key, cell, err));
    }
    for (const [key, c] of this.near) { const [cx, cz] = key.split(',').map(Number); if (Math.hypot((cx + 0.5) * CELL - pos.x, (cz + 0.5) * CELL - pos.z) > NEAR_KEEP + CELL) this.dropCell(this.near, key); void c; }
    // far blocks (further out the higher you stand: from the top of Olympos the forests reach to the coast)
    const farR = FAR_R + Math.min(1, Math.max(0, (pos.y - 60) / 220)) * 700; VEG_U.uFarR.value = farR;
    const R = Math.ceil(farR / FAR), fcx = Math.floor(pos.x / FAR), fcz = Math.floor(pos.z / FAR), per = FAR / CELL, want = [];
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const bx = fcx + i, bz = fcz + j, key = bx + ',' + bz, d = Math.hypot((bx + 0.5) * FAR - pos.x, (bz + 0.5) * FAR - pos.z);
      if (!this.far.has(key) && d <= farR + FAR * 0.7) want.push([d, bx, bz, key]);
    }
    // (the nearest asked for first: they wait in one queue, and in a corner-to-corner order the mid band's own blocks, round
    // you, came in last, its trees missing for many seconds after a jump on a busy machine)
    want.sort((a, b) => a[0] - b[0]);
    for (const [, bx, bz, key] of want) {
      const blk = { meshes: null }; this.far.set(key, blk);
      this.pool.post({ type: 'flora', cx: bx * per, cz: bz * per, n: per }, PRIORITY.background, () => this.far.get(key) !== blk).then((m) => {
        m.items.slope = m.slope; this.due.push([key, blk, m.items, bx, bz]);   // (taken in a few a frame: takeBlocks)
      }, (err) => this.retry(this.far, key, blk, err));
    }
    let ring = ULTRA ? 2 : 0, ahead = 1;   // (at most two ring blocks made a tick; and one block's trees placed ahead of its coming into the mid band, AHEAD metres before, so a rebuild finds them done)
    for (const [key, blk] of this.far) {
      const [bx, bz] = key.split(',').map(Number), d = Math.hypot((bx + 0.5) * FAR - pos.x, (bz + 0.5) * FAR - pos.z);
      if (d > farR + FAR * 1.4) { this.dropCell(this.far, key); continue; }
      if (!blk.items) continue;
      if (!blk.mats && ahead && d < (ULTRA ? RING_R : MID_R) + FAR * 0.75 + AHEAD) { ahead--; this.blockMats(blk); }
      const inMid = d < MID_R + JIT / 2 + FAR * 0.75; if (inMid !== !!blk.mid) { blk.mid = inMid; this.midDirty = true; }
      if (!ULTRA) continue;
      const inRing = d < RING_R + JIT / 2 + MF + FAR * 0.75 && d > MID_R - FAR * 0.75;
      const moved = blk.ring && Math.hypot(blk.ringAt.x - pos.x, blk.ringAt.z - pos.z) > RING_M / 2;
      if (!inRing && blk.ring) this.dropRing(blk); else if (inRing && (!blk.ring || blk.ringDirty || moved) && ring) { ring--; blk.ringDirty = false; this.buildRing(blk, pos); }
    }
  }
  // Far blocks come from the workers a row at a time as you walk, each some thousands of trees to take in: one a frame, or as
  // many as fit in a few milliseconds (more of them while a whole land is coming in, after a jump), not all between two frames
  takeBlocks() {
    if (!this.due.length) return; const t0 = performance.now(), ms = this.due.length > 10 ? 10 : 2;
    while (this.due.length && performance.now() - t0 < ms) {
      const [key, blk, items, bx, bz] = this.due.shift(); if (this.far.get(key) !== blk) continue;
      // items come cell by cell, in order: recover each one's "cx,cz,i" id
      const ids = new Map(), cnt = new Map();
      for (let i = 0; i < items.length / STRIDE; i++) { const ck = Math.floor(items[i * STRIDE + 2] / CELL) + ',' + Math.floor(items[i * STRIDE + 4] / CELL), k = cnt.get(ck) || 0; cnt.set(ck, k + 1); ids.set(ck + ',' + k, i); }
      blk.items = items; blk.ids = ids; blk.bx = bx; blk.bz = bz; blk.idOf = []; for (const [id, i] of ids) blk.idOf[i] = id;   // (the mid band is rebuilt only for a block that comes into it, below: every block arriving, out to the horizon, rebuilt it all, 5-9 ms a time on Ultra)
      const hidden = new Set(); if (this.removed.size) for (const [id, i] of ids) if (this.removed.has(id)) hidden.add(i); blk.imp = this.buildImpostors(items, hidden);
    }
  }
  // A cell or block whose layout failed in the pool (pool.js, after its tries): forgotten a couple of seconds later, so the
  // next update asks for it again (before, it waited for an answer that never came, its trees missing for good). One that
  // was dropped as no longer wanted is already gone.
  retry(map, key, c, err) { if (!err?.stale) setTimeout(() => { if (map.get(key) === c && !c.items) map.delete(key); }, 2000); }
  // Remove one tree/rock (felled or mined): hidden in its near cell and far block now, and remembered for when they are rebuilt
  remove(cx, cz, i) {
    const key = cx + ',' + cz; this.removed.add(`${cx},${cz},${i}`);
    if (this.near.has(key)) this.nearDirty = true;
    const per = FAR / CELL, bkey = Math.floor(cx / per) + ',' + Math.floor(cz / per), b = this.far.get(bkey);
    const fi = b?.ids?.get(`${cx},${cz},${i}`);
    if (fi !== undefined && b.mid) this.midDirty = true;
    if (fi !== undefined && b.ring) b.ringDirty = true;
    if (fi !== undefined && b.imp) { const a = b.imp.geometry.attributes.aImpS; a.setX(fi, 0); a.needsUpdate = true; }
  }
  // Hide one of the ground cover (a flower, a bush, a stump…) under something built, or show it again once nothing is
  // (build.js bareCell): as felled in every band and to the colliders (gone), but never saved, so it grows where it grew
  // when the piece goes, Valheim's way. True if that changed anything.
  cover(cx, cz, i, on) {
    const id = `${cx},${cz},${i}`; if (on === this.covered.has(id)) return false;
    if (on) this.covered.add(id); else this.covered.delete(id);
    if (this.near.has(cx + ',' + cz)) this.nearDirty = true;
    const per = FAR / CELL, b = this.far.get(Math.floor(cx / per) + ',' + Math.floor(cz / per)); if (b?.mid && b.ids?.has(id)) this.midDirty = true;
    return true;
  }
  // whether "cx,cz,i" is out of the world for now: felled, mined, picked up, or under something built
  gone(id) { return this.removed.has(id) || (this.covered.size > 0 && this.covered.has(id)); }
  // how far a species' look reaches out from its foot over the ground, at its own size (build.js: what a piece covers)
  spread(sp, v) {
    const k = sp * 64 + v; if (SPREAD[k] === undefined) { const P = this.geoFor(sp, v), b = new THREE.Box3(); for (const g of [P.geo, P.cards]) if (g) { g.computeBoundingBox(); b.union(g.boundingBox); }
      SPREAD[k] = Math.max(0, -b.min.x, b.max.x, -b.min.z, b.max.z); }
    return SPREAD[k];
  }
  // ---- The near band, batched. One instanced mesh per species-and-variant (and one for its leaf cards, sharing the same
  // instance buffer) holds the trees of every near cell together: a few dozen draws instead of several hundred. The full
  // list is rebuilt when cells come and go or a tree falls; each frame the trees in view, and every tree within the
  // shadow box round you (so shadows still fall from behind the camera), are packed to the front and only those drawn.
  rebuildNear() {
    this.nearDirty = false; this.nearV++; SHADOW.farDirty = true;   // (the far shadow map is drawn again with them: core.js followShadow)
    const groups = new Map(), rm = this.removed.cells, cov = this.covered.cells, bare = this.bare.cells;
    for (const cell of this.near.values()) {
      const it = cell.items; if (!it) continue;
      // (each tree's matrix is worked out once, when its cell comes in: a rebuild, which comes with every cell that streams
      // in or tree that falls, then only copies them. Each took three looks at the land's height, for its sink)
      if (!cell.mats) { cell.mats = new Float32Array(it.length / STRIDE * 16); for (let i = 0; i < it.length / STRIDE; i++) { matrixOf(it, i, false); cell.mats.set(_m.elements, i * 16); } }
      const ck = cell.cx + ',' + cell.cz, felled = rm.has(ck) || cov.has(ck), picked = bare.has(ck);   // (a tree's own id is looked up only in a cell where something was felled: thousands of strings a rebuild otherwise)
      for (let i = 0; i < it.length / STRIDE; i++) { const o = i * STRIDE; if (it[o + 6] <= 0 || (felled && this.gone(ck + ',' + i))) continue;
        const key = it[o] * 64 + (picked && this.bare.has(ck + ',' + i) ? 1 : it[o + 1]); (groups.get(key) || groups.set(key, []).get(key)).push(cell, i); }   // (species and variant in one number)
    }
    for (const [key, b] of this.batches) if (!groups.has(key)) b.n = 0;
    for (const [key, refs] of groups) {
      const n = refs.length / 2, sp = Math.floor(key / 64), v = key % 64; let b = this.batches.get(key);
      if (!b || b.cap < n) {
        if (b) for (const m of b.meshes) { this.group.remove(m); m.dispose(); }
        const P = this.geoFor(sp, v), cap = Math.ceil(n * 1.4) + 16, sh = !SPECIES[sp].noShadow;
        const pair = (geo, cards, own) => { const t = new THREE.InstancedMesh(geo, cut(P.mat || propMat, 'n'), cap), ms = [t];
          if (cards) { const lm = new THREE.InstancedMesh(cards, cut(P.cardMat || leafMat, 'n'), cap); if (!own) lm.instanceMatrix = t.instanceMatrix; ms.push(lm); } return ms; };
        // (a pack tree has a lighter version for the band's further half, from SPLIT out: its leaves thinned)
        const near = pair(P.geo, P.cards), far = P.geo2 ? pair(P.geo2, P.cards2) : [];
        // (and its shadow: its light far version casts, with that version's leaf cards, seen only by the sun's shadow
        // camera, at every distance, by day and by night. One caster for each tree whatever its distance, so the shade
        // on the floor, the flecks of sun and the beams in the woods' air (all from that one shadow map) don't change
        // shape as you walk up to a tree or away from it (tester, 13 Nov: beams that popped on and off). A pack tree's
        // leaves are most of its triangles: drawing them all into the shadow map cost the woods several milliseconds.
        // The casters have instances of their own, packed by what the shadow camera sees, so a tree out of view still
        // casts without its full version being drawn, and one faded out of the camera's way keeps its shadow.)
        const shade = sh && P.geo2 && P.lo ? pair(P.lo, P.loCards, true) : []; for (const q of shade) { q.layers.set(SHADE_LAYER); q.userData.shade = true; }   // (trunk and leaves each with instances of their own: the far map draws only the leaves, see cull)
        const meshes = [...near, ...far, ...shade];
        if (!P.geo.boundingSphere) P.geo.computeBoundingSphere(); const bs = P.geo.boundingSphere.clone(); if (P.cards) { if (!P.cards.boundingSphere) P.cards.computeBoundingSphere(); bs.union(P.cards.boundingSphere); }
        b = { meshes, near, far, shade, sh, small: sh && !shade.length && sinks(sp), sNight: 0, sNear: 0, sAll: 0, tAll: 0, cap, sphere: bs, mats: new Float32Array(cap * 16), cen: new Float32Array(cap * 4), keep: new Float32Array(cap), refs: [], ord: new Uint32Array(cap), ox: Infinity, oz: 0, slot: new Int32Array(cap), slot2: new Int32Array(cap), n: 0 };
        for (const m of meshes) { m.castShadow = sh && (m.userData.shade || !shade.length); m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.userData.batch = b; m.userData.far = far.includes(m); m.renderOrder = (far.includes(m) ? -8 : -10) + ((far.includes(m) ? far : near).indexOf(m) > 0 ? 1 : 0); m.raycast = batchRaycast; this.group.add(m); }
        this.batches.set(key, b);
      }
      b.n = n; b.refs = refs; b.ox = Infinity; for (let k = 0; k < n; k++) b.ord[k] = k;
      for (let k = 0; k < n; k++) { const cell = refs[k * 2], it = cell.items, i = refs[k * 2 + 1], o = i * STRIDE, sc = it[o + 6];
        copy16(b.mats, k * 16, cell.mats, i * 16);
        b.cen[k * 4] = it[o + 2] + b.sphere.center.x * sc; b.cen[k * 4 + 1] = it[o + 3] + b.sphere.center.y * sc; b.cen[k * 4 + 2] = it[o + 4] + b.sphere.center.z * sc; b.cen[k * 4 + 3] = b.sphere.radius * sc;
        b.keep[k] = sinks(sp) ? keepTo(sp, it[o + 2], it[o + 4]) : Infinity; }
    }
  }
  // What the trees keep the rain off, for the shelter map (wetness.js): every near tree standing in the square half metres
  // either way from (x, z), whichever way you look (the map is drawn once and kept as you turn), by the crown of the
  // light stand-in that casts its shade; not what is too low to shelter anything. The meshes go into out; returned, a sum that
  // tells one set of trees from another, so the map is drawn again only when the trees in it have changed.
  // (stone: the boulders instead, by their own near shape, which belong with the roofs: nothing drips through one)
  crowns(x, z, half, out, stone = false) {
    let sum = 0;
    for (const [key, b] of this.batches) {
      if (STONE_SP.has(SPECIES[Math.floor(key / 64)].name) !== stone) continue;
      let c = this.covers.get(key), n = 0; const up = b.sphere.center.y + b.sphere.radius;
      for (let k = 0; k < b.n; k++) {
        const r = b.cen[k * 4 + 3]; if (Math.abs(b.cen[k * 4] - x) > half + r || Math.abs(b.cen[k * 4 + 2] - z) > half + r || up * r / b.sphere.radius < (stone ? 0.5 : COVER_LOW)) continue;
        if (!c || n === c.cap) c = this.crownsGrow(key, b, c, n);
        const m = b.mats, o = k * 16; for (let e = 0; e < 16; e++) c.m[n * 16 + e] = m[o + e];
        n++; sum = (sum + Math.imul(Math.round(m[o + 12] * 10) ^ key, 73856093) + Math.imul(Math.round(m[o + 14] * 10), 19349663)) | 0;
      }
      if (!c) continue; for (const q of c.meshes) { q.count = n; if (n) out.push(q); } if (n) send(c.meshes[0].instanceMatrix, n);
    }
    return sum;
  }
  crownsGrow(key, b, old, n) {
    const P = this.geoFor(Math.floor(key / 64), key % 64), cap = Math.max(16, Math.ceil(n * 1.6)), light = b.shade.length && !STONE_SP.has(SPECIES[Math.floor(key / 64)].name), cards = light ? P.loCards : P.cards, im = new THREE.InstancedBufferAttribute(new Float32Array(cap * 16), 16);
    im.setUsage(THREE.DynamicDrawUsage); if (old) { im.array.set(old.m.subarray(0, n * 16)); for (const q of old.meshes) q.dispose(); }
    const meshes = [light ? P.lo : P.geo, cards].filter(Boolean).map((g) => { const q = new THREE.InstancedMesh(g, propMat, 0); q.instanceMatrix = im; q.frustumCulled = false; return q; });
    const c = { meshes, cap, m: im.array }; this.covers.set(key, c); return c;
  }
  // The mid band (light versions, out to MID_R): every block in reach together, one batch per species (the variants share
  // the light mesh unless their leaves show that far), packed per frame like the near band
  rebuildMid() {
    this.midDirty = false; SHADOW.farDirty = true;
    const groups = new Map(), any = this.removed.size + this.covered.size > 0; let was = null, list = null;   // (was, list: the group of the tree before, most often this one's too)
    for (const blk of this.far.values()) {
      if (!blk.mid || !blk.items) continue; const it = blk.items;
      this.blockMats(blk);   // (a rebuild, which comes with every block that streams in, then only copies them)
      for (let i = 0; i < it.length / STRIDE; i++) { if (it[i * STRIDE + 6] <= 0 || (any && this.gone(blk.idOf[i]))) continue;
        const key = blk.gkey[i]; if (key !== was) { was = key; list = groups.get(key) || groups.set(key, []).get(key); } list.push(blk, i); }
    }
    for (const [key, b] of this.mids) if (!groups.has(key)) b.n = 0;
    for (const [key, refs] of groups) {
      const n = refs.length / 2; let b = this.mids.get(key);
      if (!b || b.cap < n) {
        if (b) for (const m of b.meshes) { this.group.remove(m); m.dispose(); }
        const it0 = refs[0].items, o0 = refs[1] * STRIDE, P = this.geoFor(it0[o0], it0[o0 + 1]), cap = Math.ceil(n * 1.3) + 32;
        const band = RING_SP[it0[o0]] ? 'g' : 'f', trunk = new THREE.InstancedMesh(P.lo, cut(P.mat || propMat, band), cap), meshes = [trunk];
        const lc = P.loCards === undefined ? P.cards : P.loCards;   // (a pack plant's far version has cards of its own, thinned)
        if (lc && P.leafFar) { const lm = new THREE.InstancedMesh(lc, cut(P.cardMat || leafMat, band), cap); lm.instanceMatrix = trunk.instanceMatrix; meshes.push(lm); }
        // (its shadow: past the near band a tree still casts into the shadow box, the same stand-in as nearer in, so a low
        // sun's long shadows don't appear and vanish as trees cross into the near band; its own instances, packed by the
        // shadow camera's view and kept even when the tree itself has dropped away behind the mist)
        const shade = []; if (!SPECIES[it0[o0]].noShadow && !sinks(it0[o0])) { const st = new THREE.InstancedMesh(P.lo, cut(P.mat || propMat, 'n'), cap); shade.push(st);
          if (lc) { const sl = new THREE.InstancedMesh(lc, cut(P.cardMat || leafMat, 'n'), cap); sl.instanceMatrix = st.instanceMatrix; shade.push(sl); }
          for (const q of shade) { q.layers.set(SHADE_LAYER); q.castShadow = true; q.frustumCulled = false; q.count = 0; } }
        if (!P.lo.boundingSphere) P.lo.computeBoundingSphere(); const bs = P.lo.boundingSphere.clone(); if (meshes[1]) { if (!lc.boundingSphere) lc.computeBoundingSphere(); bs.union(lc.boundingSphere); }
        b = { meshes: [...meshes, ...shade], shade, cap, sphere: bs, mats: new Float32Array(cap * 16), cen: new Float32Array(cap * 4), keep: new Float32Array(cap), sinks: sinks(it0[o0]), sAll: 0, refs: [], ord: new Uint32Array(cap), ox: Infinity, oz: 0, n: 0 };
        for (const m of meshes) { m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.renderOrder = -6 + meshes.indexOf(m); }
        for (const m of b.meshes) this.group.add(m);
        this.mids.set(key, b);
      }
      b.n = n; b.refs = refs; b.ox = Infinity; for (let k = 0; k < n; k++) b.ord[k] = k;
      for (let k = 0; k < n; k++) { const blk = refs[k * 2], it = blk.items, i = refs[k * 2 + 1], o = i * STRIDE, sc = it[o + 6];
        copy16(b.mats, k * 16, blk.mats, i * 16);
        b.cen[k * 4] = it[o + 2] + b.sphere.center.x * sc; b.cen[k * 4 + 1] = it[o + 3] + b.sphere.center.y * sc; b.cen[k * 4 + 2] = it[o + 4] + b.sphere.center.z * sc; b.cen[k * 4 + 3] = b.sphere.radius * sc;
        b.keep[k] = blk.keep[i]; }
    }
  }
  // per frame, after the camera has moved: pack the trees worth drawing to the front of each batch
  cull(camera, pos) {
    this.takeBlocks(); const full = this.nearDirty; if (full) this.rebuildNear();   // (the mid band's rebuild waits for a frame without the near one's)
    _pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); _fr.setFromProjectionMatrix(_pm);
    const nr = NEAR_R + NF, keep2 = (SHADOW.nearR * 1.5) ** 2, now = performance.now() / 1000;   // (keep2: a tree that casts by itself is kept this near, seen or not)
    for (const cell of this.shaken) { for (const [i, s] of cell.shake) if (now - s.t0 > SHAKE_T) cell.shake.delete(i); if (!cell.shake.size) { cell.shake = null; this.shaken.delete(cell); } }
    // (the sun's shadow camera as it will draw this frame: whatever stands in its box casts, seen or not)
    // (with the far cascade on, its box for the stand-ins: it holds the near one, and both maps draw the same stand-ins;
    // a rock or bush out of view is kept for its shadow only inside the near box, as it is drawn in full)
    for (const L of SHADOW.far ? [sun, sunFar] : [sun]) { L.updateMatrixWorld(); L.target.updateMatrixWorld(); L.shadow.updateMatrices(L); (L === sun ? _snr : _sfr).copy(L.shadow.getFrustum()); }
    if (!SHADOW.far) _sfr.copy(_snr);
    _sun.subVectors(sun.position, sun.target.position).normalize(); const sunUp = Math.max(_sun.y, 0.15);
    let sorts = SORTS;
    for (const b of this.batches.values()) {
      if (b.n > 1 && sorts > 0 && nearestFirst(b, pos)) sorts--;
      const dst = b.near[0].instanceMatrix.array, dst2 = b.far[0]?.instanceMatrix.array, sdst = b.shade[0]?.instanceMatrix.array, split2 = dst2 ? SPLIT * SPLIT : Infinity; let m = 0, m2 = 0, s = 0;
      const cdst = b.shade[1]?.instanceMatrix.array; if (sdst && _far.m.length < sdst.length) { _mid.m = new Float32Array(sdst.length); _far.m = new Float32Array(sdst.length); _farT.m = new Float32Array(sdst.length); }
      for (let q = 0; q < b.n; q++) { const k = b.ord[q];
        const x = b.cen[k * 4], y = b.cen[k * 4 + 1], z = b.cen[k * 4 + 2], r = b.cen[k * 4 + 3], dx = x - pos.x, dz = z - pos.z, d2 = dx * dx + dz * dz;
        if (d2 > (nr + r) * (nr + r)) continue;                                            // beyond the near band: the mid band draws it
        const cell = b.refs[k * 2], sh = cell.shake?.get(b.refs[k * 2 + 1]);              // (struck by an axe just now: shaking)
        _sp.center.set(x, y, z); _sp.radius = r;
        if (sdst && d2 <= b.keep[k] * b.keep[k] && _sfr.intersectsSphere(_sp)) {         // its shadow's stand-in, wherever the shadow camera sees it
          // (packed in three runs: those in the near box within SHADOW.nightR of you, the rest of the near box, then those
          // only the far box holds. The near map draws the first two runs (by moonlight the first alone); the far map
          // draws the leaves of all three, but a trunk only where the tree has no leaf cards: it holds only what stands
          // still and is the same whatever your place in it, so it is drawn again only now and then, see core.js)
          const near = _snr.intersectsSphere(_sp) && shadeSeen(x, y, z, r, sunUp), d = Math.sqrt(d2);   // (in the near box, and its shade may fall in view)
          for (let e = 0; e < 16; e++) _one[e] = b.mats[k * 16 + e]; if (b.keep[k] < Infinity) shrink(_one, 0, b.keep[k] - d); if (sh) sway(_one, 0, sh, now - sh.t0);
          if (near && d < SHADOW.nightR) { cdst?.set(_one, s * 16); sdst.set(_one, s * 16); s++; }
          else if (near) _mid.m.set(_one, _mid.n++ * 16);
          else if (cdst) _far.m.set(_one, _far.n++ * 16);
          else _farT.m.set(_one, _farT.n++ * 16); }
        if (cell.hidden && cell.hidden.has(b.refs[k * 2 + 1])) continue;                  // faded out of the way of the camera
        if ((sdst || d2 > keep2) && !_fr.intersectsSphere(_sp) && !(!sdst && b.sh && _snr.intersectsSphere(_sp))) continue;   // (out of view: only a tree that casts by itself is kept for its shadow)
        if (d2 > b.keep[k] * b.keep[k]) continue;                                           // (the small things drop away well before the mist)
        if (d2 > split2) { for (let e = 0; e < 16; e++) dst2[m2 * 16 + e] = b.mats[k * 16 + e]; if (b.keep[k] < Infinity) shrink(dst2, m2, b.keep[k] - Math.sqrt(d2)); if (sh) sway(dst2, m2, sh, now - sh.t0); b.slot2[m2++] = k; continue; }
        for (let e = 0; e < 16; e++) dst[m * 16 + e] = b.mats[k * 16 + e];
        if (b.keep[k] < Infinity) shrink(dst, m, b.keep[k] - Math.sqrt(d2));
        if (sh) sway(dst, m, sh, now - sh.t0);
        b.slot[m++] = k;
      }
      for (const mesh of b.near) { mesh.count = m; mesh.boundingSphere = null; }
      for (const mesh of b.far) { mesh.count = m2; mesh.boundingSphere = null; }
      b.sNight = s; if (_mid.n) { const mm = _mid.m.subarray(0, _mid.n * 16); sdst.set(mm, s * 16); cdst?.set(mm, s * 16); s += _mid.n; } b.sNear = s;
      b.tAll = s + _farT.n; b.sAll = cdst ? s + _far.n : 0;
      if (_farT.n) sdst.set(_farT.m.subarray(0, _farT.n * 16), s * 16); if (cdst && _far.n) cdst.set(_far.m.subarray(0, _far.n * 16), s * 16); _mid.n = _far.n = _farT.n = 0;
      if (sdst) { b.shade[0].count = b.tAll; send(b.shade[0].instanceMatrix, b.tAll); } if (cdst) { b.shade[1].count = b.sAll; send(b.shade[1].instanceMatrix, b.sAll); }
      send(b.near[0].instanceMatrix, m); if (dst2) send(b.far[0].instanceMatrix, m2);
    }
    if (this.midDirty && !full && now - this.midT > MID_WAIT) { this.midT = now; this.rebuildMid(); }
    const lo = NEAR_R - NF, hi = MID_R + MF + JIT / 2;
    for (const b of this.mids.values()) {
      if (b.n > 1 && sorts > 0 && nearestFirst(b, pos)) sorts--;
      const dst = b.meshes[0].instanceMatrix.array, sdst = b.shade[0]?.instanceMatrix.array; let m = 0, s = 0;
      for (let q = 0; q < b.n; q++) { const k = b.ord[q];
        const x = b.cen[k * 4], y = b.cen[k * 4 + 1], z = b.cen[k * 4 + 2], r = b.cen[k * 4 + 3], dx = x - pos.x, dz = z - pos.z, d2 = dx * dx + dz * dz;
        _sp.center.set(x, y, z); _sp.radius = r;
        if (sdst && d2 > nr * nr && d2 < SHADE_R * SHADE_R && _sfr.intersectsSphere(_sp)) { for (let e = 0; e < 16; e++) sdst[s * 16 + e] = b.mats[k * 16 + e]; s++; }   // (beyond the near band's casters)
        const inner = Math.max(0, lo - r); if (d2 < inner * inner || d2 > (hi + r) * (hi + r) || d2 > b.keep[k] * b.keep[k]) continue;   // (and dropped away behind the mist)
        if (!_fr.intersectsSphere(_sp)) continue;
        for (let e = 0; e < 16; e++) dst[m * 16 + e] = b.mats[k * 16 + e];
        if (b.sinks) shrink(dst, m, b.keep[k] - Math.sqrt(d2));
        m++;
      }
      for (const mesh of b.meshes) mesh.count = b.shade.includes(mesh) ? s : m; b.sAll = s;
      send(b.meshes[0].instanceMatrix, m); if (sdst) send(b.shade[0].instanceMatrix, s);
    }
  }
  // the top of the tallest tree or rock within r of pos (for the mist's ceiling), or -Infinity
  tallestNear(pos, r) {
    let top = -Infinity; const r2 = r * r;
    for (const c of this.near.values()) { const it = c.items; if (!it) continue;
      for (let o = 0, i = 0; o < it.length; o += STRIDE, i++) { if (!(it[o + 6] > 0)) continue; const dx = it[o + 2] - pos.x, dz = it[o + 4] - pos.z; if (dx * dx + dz * dz > r2) continue;
        const t = it[o + 3] + speciesTop(this, it[o]) * it[o + 6]; if (t > top && !this.removed.has(c.cx + ',' + c.cz + ',' + i)) top = t; } }
    return top;
  }
  // which tree an instance hit by a ray belongs to: { cell, i }
  treeAt(mesh, instanceId) { const b = mesh.userData.batch; if (!b) return null; const k = (mesh.userData.far ? b.slot2 : b.slot)[instanceId]; return { cell: b.refs[k * 2], i: b.refs[k * 2 + 1] }; }
  // a tomato bush picked bare (on) or grown its fruit back: drawn as its bare variant meanwhile (near band only; further off
  // the fruit can't be told from the leaves)
  setBare(cx, cz, i, on) { const id = `${cx},${cz},${i}`; if (on === this.bare.has(id)) return; if (on) this.bare.add(id); else this.bare.delete(id); if (this.near.has(cx + ',' + cz)) this.nearDirty = true; }
  hideTree(cell, i, on) { if (on) (cell.hidden ||= new Set()).add(i); else cell.hidden?.delete(i); }
  // Shake tree i of near cell cx,cz, struck from the side (dx, dz: the way the blow went, across the ground). k: how hard
  shake(cx, cz, i, dx, dz, k = 1) {
    const cell = this.near.get(cx + ',' + cz), l = Math.hypot(dx, dz); if (!cell?.items || !l) return;
    (cell.shake ||= new Map()).set(i, { t0: performance.now() / 1000, dx: dx / l, dz: dz / l, k }); this.shaken.add(cell);
  }
  // How high tree i of near cell cx,cz stands, as it is drawn (sunk a little on a slope: matrixOf)
  footY(cx, cz, i) { const it = this.near.get(cx + ',' + cz)?.items; return it ? matrixOf(it, i, false).elements[13] : null; }
  // ...and just how it is drawn in its batch: where, turned and how big, as a matrix
  matrixAt(cell, i, to) { return to.copy(matrixOf(cell.items, i, false)); }
  // One tree or rock as its own little object (for felling animations): instanced meshes of count 1 in a group
  // (geo: a part of its wood instead of all of it, and mat its bark: a felled one's, harvest.js)
  single(sp, v, geo, mat) {
    const P = this.geoFor(sp, v), g = new THREE.Group(), I = new THREE.Matrix4();
    const a = new THREE.InstancedMesh(geo || P.geo, mat || cut(P.mat || propMat, 'n'), 1); a.setMatrixAt(0, I); a.castShadow = a.receiveShadow = true; a.frustumCulled = false; g.add(a);
    if (P.cards) { const l = new THREE.InstancedMesh(P.cards, cut(P.cardMat || leafMat, 'n'), 1); l.setMatrixAt(0, I); l.castShadow = true; l.frustumCulled = false; g.add(l); }
    return g;
  }
  // ...and done with: its instances' buffers freed on the card (the shape and materials are the species', shared). Each tree
  // the camera's view faded or an axe felled left one or two behind for good otherwise, hundreds an hour in the woods.
  dropSingle(g) { g.parent?.remove(g); g.traverse((m) => { if (m.isInstancedMesh) m.dispose(); }); }
}
void mergeParts;
