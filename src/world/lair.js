// What stands at the Chimera's lair (lair-form.js lays the land itself; the altar in its middle, which the beast's coming breaks,
// is structures.js shrine). What each thing comes from is in docs/plans/chimera-lair.md.
// Coming up the valley from the meadows three old stones stand by the way: serpents at the foot of the mountain, goats half way,
// lions at its head. Then the terrace: the smith god's sanctuary, his hall burnt black and down to its stumps, his own
// fire still burning in the rock by the anvil, and in the hall's floor, in pebbles, a man on a winged horse. Opposite, the one
// green thing up here: a spring the shape of a hoof, and what is left of the bronze horse that stood by it. Up the worn stair,
// through the cleft, and at its lip the whole of it shows at once: a floor of naked rock with flames standing out of it,
// the crest round it drawn after the beast (the lion's head on the left with fire for eyes, the goat's horns at the back, the
// long tail coiling down the right to a serpent's head over the way in), and the great flame in its chasm behind.
// The props are drawn as the Dead Lands' are (propkit.js), all in one material; the flames are one mesh of their own.
import * as THREE from 'three';
import { heightAt, noise } from './gen.js';
import { LAIR, COVER, VENTS, SLOPES, MOTHER, WAY, lairWorld, footAt } from './lair-form.js';
import { Builder, LOOK, TAU, MAT, MAT_SMALL, loadProps, carved, cyl, box, lump, smoke, smokeAir, inscribed } from './propkit.js';
import { smooth, lerp, clamp, seeded } from '../util/math.js';
import { WIND_U } from './trees.js';
import { WEATHER } from './weather.js';
import { LIGHT } from './sky.js';
import { fireSeed } from '../render/flame.js';
import { over, SHADOW } from '../render/core.js';
import { AIR_U, AIR_GLSL } from '../render/over.js';

// ---- The models, besides those the Dead Lands load (the spears, shields, helmets, bones, crags)
const A = 'all/pnb-arid-desert/sm-env-rock-', LOOKS = {
  fin: { of: ['07', '08', '09'].map((k) => A + k) }, cliff: { of: ['05', '11', '08'].map((k) => A + 'cliff-' + k) },
  burntMan: { tris: 900, of: ['all/polygongeneric/sm-gen-chr-charred-01'] },
  pillar: { of: ['plColumn'] }, stump: { of: ['plColumnHalf'] }, smithy: { of: ['twForge'] }, anvil: { of: ['twAnvil'] }, bellows: { of: ['all/rpgpp-ag/rpgpp-ag-bellows-01b'] },
  sledge: { h: 1.5, of: ['all/polygonvikings/sm-wep-hammerlarge-01'] }, tongs: { h: 1.1, of: ['all/polygonvikings/sm-wep-tongs-01'] },
  lion: { of: ['sLion'] }, smith: { h: 2.5, tris: 2400, of: ['sStatue07'] }, stand: { of: ['sTripod'] }, font: { of: ['plBomos'] },
  fern: { of: [] }, moss: { of: ['fl_moss0', 'fl_moss1'] }, bloom: { of: ['fl_flowers0', 'fl_flowers2'] },
};
const rough = (g, s, k) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = k * (noise(x * s + 9, y * s * 0.9 + z * s * 0.7 - 4) - 0.5); p.setXYZ(i, x * (1 + f), y * (1 + f * 0.5), z * (1 + f)); } const q = g.index ? g.toNonIndexed() : g; q.computeVertexNormals(); return q; };   // (a plain shape knocked about till it is rock, its faces flat)
const PLAIN = {
  fin: () => carved([[rough(new THREE.ConeGeometry(2.6, 8.4, 6, 4).scale(1.2, 1, 0.75).translate(0, 4.2, 0), 0.5, 0.5), 0x6a645c]]), cliff: () => carved([[rough(new THREE.CylinderGeometry(3.4, 5.2, 10, 7, 4).translate(0, 5, 0), 0.35, 0.45), 0x6a645c]]),
  burntMan: () => carved([[cyl(0.16, 0.12, 1.5), 0x1a1816], [new THREE.SphereGeometry(0.12, 6, 5).translate(0, 1.62, 0), 0x1a1816]]), pillar: () => carved([[cyl(0.36, 0.3, 6, 10), 0xa8a298]]), stump: () => carved([[cyl(0.6, 0.52, 6, 10), 0xa8a298]]),
  smithy: () => carved([[box(2.2, 1, 2), 0x8a8074], [box(1.2, 1.9, 1).translate(0, 1, -0.4), 0x8a8074]]), anvil: () => carved([[box(0.5, 0.5, 0.5), 0x5a4632], [box(0.9, 0.3, 0.3).translate(0, 0.5, 0), 0x6a6a68]]), bellows: () => carved([[box(0.4, 0.4, 1.2), 0x6a4a2c]]),
  sledge: () => carved([[cyl(0.03, 0.03, 1.4), 0x6a5238], [box(0.4, 0.22, 0.2).translate(0, 1.3, 0), 0x6a6a68]]), tongs: () => carved([[cyl(0.02, 0.02, 1.1), 0x5a5a58]]), lion: () => carved([[box(1.4, 0.9, 2.4), 0xa8a298], [box(0.9, 1.4, 1.4).translate(0, 0.9, 0.3), 0xa8a298]]),
  smith: () => carved([[cyl(0.3, 0.2, 2, 8), 0x9a948a], [new THREE.SphereGeometry(0.2, 8, 6).translate(0, 2.2, 0), 0x9a948a]]), stand: () => carved([0, 1, 2].map((i) => [cyl(0.03, 0.03, 0.95).translate(Math.cos(i * 2.1) * 0.22, 0, Math.sin(i * 2.1) * 0.22), 0x9a7a3a])), font: () => carved([[cyl(0.36, 0.38, 0.7, 10), 0xa8a298]]),
  fern: () => carved([0, 1, 2, 3, 4].map((i) => [new THREE.ConeGeometry(0.12, 0.9, 4).rotateX(0.8).translate(0, 0.35, 0.4).rotateY(i * 1.26), 0x4f7a34])), moss: () => carved([[new THREE.SphereGeometry(0.9, 7, 4).scale(1, 0.25, 1), 0x55762f]]), bloom: () => carved([0, 1, 2, 3].map((i) => [new THREE.SphereGeometry(0.06, 5, 4).translate(Math.cos(i * 1.6) * 0.2, 0.35, Math.sin(i * 1.6) * 0.2), 0xd8c8e8])),
};
export const loadLairProps = () => loadProps(LOOKS, PLAIN);
// what its things are made of, on top of the Dead Lands' looks (LOOK): the mountain's own rock, burnt marble, bronze that has run, gold
Object.assign(LOOK, { serp: { k: 0.3, ash: 0.12, sat: 0.16 }, scorched: { k: 0.25, ash: 0.2, sat: 0.35 }, scale: { k: 0.42, ash: 0.08, sat: 0.9 }, bronze: { k: 0.42, ash: 0.16, sat: 1 }, gilt: { k: 0.95, ash: 0, sat: 1.1 }, lead: { k: 0.09, ash: 0.06, sat: 0.5 }, green: { k: 0.5, ash: 0, sat: 1.05 }, crust: { k: 0.42, ash: 0.1, sat: 0.9 } });
const ROCK = [0.78, 1, 0.93], RUST = [1.2, 0.8, 0.55], PALE = [0.95, 1.12, 1.04], SOOT = [0.052, 0.054, 0.056], COOL = [1, 1, 0.97];   // (the packs' warm rock turned to serpentine; what has settled on everything)
const DEG = Math.PI / 180, GY = Math.atan2(Math.cos(LAIR.gate), Math.sin(LAIR.gate));   // (GY: the yaw that looks out through the cleft)
const round = (a, r) => lairWorld(Math.sin(a * DEG) * r, Math.cos(a * DEG) * r);   // (a place by degrees from the cleft, +: to the left coming in, and metres out)
const stone = (b) => { const k = b.d(); return k < 0.55 ? ROCK : k < 0.8 ? RUST : PALE; };   // (one splinter green, another rust-red, as the ground under them is)
const inward = (x, z) => Math.atan2(LAIR.x - x, LAIR.z - z);

// ---- The words on its stones. None names the beast (Homer's line only says what it is like); one tells how it died once
const line = (g, pts, w) => { g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = g.fillStyle = 'rgba(16,12,9,0.92)'; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
const SERPENT = (g, x, y) => { const p = []; for (let i = 0; i <= 40; i++) p.push([x - 66 + i * 3.1, y + Math.sin(i * 0.42) * 19]); line(g, p, 8); line(g, [[x + 58, y - 17], [x + 78, y - 27]], 11); };
const GOAT = (g, x, y) => { line(g, [[x - 40, y + 2], [x + 22, y - 2]], 24); for (const [a, b] of [[-38, -44], [-26, -22], [14, 10], [24, 30]]) line(g, [[x + a, y + 8], [x + b, y + 42]], 7); line(g, [[x + 24, y - 4], [x + 40, y - 26], [x + 58, y - 18]], 13); line(g, [[x + 40, y - 32], [x + 26, y - 52], [x + 6, y - 50]], 6); };
const LION = (g, x, y) => { line(g, [[x - 42, y + 4], [x + 16, y]], 26); for (const [a, b] of [[-42, -50], [-28, -26], [10, 8], [22, 34]]) line(g, [[x + a, y + 10], [x + b, y + 42]], 9); g.beginPath(); for (let i = 0; i < 24; i++) { const r = i % 2 ? 22 : 33; g.lineTo(x + 38 + Math.cos(i * 0.2618) * r, y - 14 + Math.sin(i * 0.2618) * r); } g.fill(); line(g, [[x - 54, y - 2], [x - 70, y - 24], [x - 60, y - 40]], 6); };
const WORDS = [
  { way: 34, off: 4.6, cut: ['ΦΙΔΙΑ', 'ΣΤΑ ΡΙΖΑ'], sign: SERPENT, says: 'Serpents at its foot.' },
  { way: 112, off: -4.6, cut: ['ΓΙΔΙΑ', 'ΣΤΗ ΜΕΣΗ'], sign: GOAT, says: 'Goats half way up.' },
  { way: 194, off: 4.6, cut: ['ΛΙΟΝΤΑΡΙΑ', 'ΣΤΗΝ ΚΟΡΦΗ'], sign: LION, says: 'Lions at its head. And all through it, fire.' },
  { at: [5.6, 100], yaw: 0.35, bare: true, cut: ['ΣΤΟΝ', 'ΗΦΑΙΣΤΟ', 'ΤΗ ΦΩΤΙΑ', 'ΠΟΥ ΔΕ', 'ΣΒΗΝΕΙ'], says: 'To Hephaistos, the fire that never goes out. Water feeds it; only earth will smother it.' },
  { at: [-9.4, 100.5], yaw: -0.5, bare: true, cut: ['ΑΠΟ ΨΗΛΑ', 'ΗΡΘΕ', 'ΚΑΙ ΨΗΛΑ', 'ΕΦΥΓΕ'], says: 'He came from above, and by that road he left. The horse struck this water out of the rock.' },
  { ring: [163, 35.6], cut: ['ΜΟΛΥΒΙ', 'ΣΤΟ ΣΤΟΜΑ', 'Η ΦΩΤΙΑ ΤΗΣ', 'ΤΟ ΕΛΙΩΣΕ'], says: 'Lead, thrust into its mouth. Its own fire did the rest. But what burns here gives back what it takes.' },
];

// ---- The great stones to hide behind (COVER): fins of the mountain's rock, and two corners of an older hall of the god's,
// built of blocks no man now could lift
function fin(b, [u, v, r, h, i]) {
  const [x, z] = lairWorld(u, v), yaw = inward(x, z) + b.r(-0.25, 0.25), k = { 0: [0, 0.58], 2: [1, 0.66], 3: [0, 0.64], 5: [2, 0.84] }[i];
  const keep = b.big; b.big = new Map(); b.put('fin', x, z, { i: k[0], s: [k[1] * 1.06, k[1], k[1]], yaw, sink: 0.35, foot: 0.3, look: 'serp', tint: ROCK, lean: 0.07, dim: 1.05, burn: 0.35 }); const own = b.big; b.big = keep;   // (a mesh of its own: the goat's fire breaks three of them, Lair.shatter)
  for (let n = 0; n < 4; n++) { const a = yaw + Math.PI / 2 + (n % 2 ? 0 : Math.PI) + b.r(-0.5, 0.5), d = r * b.r(0.75, 1.02); b.put('shard', x + Math.sin(a) * d, z + Math.cos(a) * d, { look: 'serp', tint: ROCK, s: b.r(0.6, 1.05), lean: b.r(0.1, 0.45), to: a, sink: 0.25 }); }
  return own;
}
// what is left of a fin the fire broke: its pieces thrown down round its foot, by dice of their own (the layout after it unmoved)
function rubble(b, [u, v, r, , i]) {
  const [x, z] = lairWorld(u, v), d = b.d, keep = b.big, n0 = b.props.length; b.d = seeded(7300 + i); b.big = new Map();
  for (let n = 0; n < 8; n++) { const a = b.d() * TAU, q = r * (n < 2 ? 0.2 : 0.35 + 0.8 * Math.sqrt(b.d())), k = b.r(0.55, 1.15) * (n < 2 ? 1.5 : 1), lump = rough(new THREE.IcosahedronGeometry(k, 0).scale(b.r(0.9, 1.3), b.r(0.45, 0.7), b.r(0.8, 1.1)).translate(0, k * 0.25, 0), 0.8, 0.14);
    b.carve('rubble', [[lump, 0x6a655d]], x + Math.sin(a) * q, z + Math.cos(a) * q, { look: 'serp', tint: ROCK, sink: 0.15, slope: true, foot: k, burn: 0.6, dim: 0.9 }); }
  for (let n = 0; n < 4; n++) { const a = b.d() * TAU, q = r * b.r(0.5, 1.2); b.put('shard', x + Math.sin(a) * q, z + Math.cos(a) * q, { look: 'serp', tint: ROCK, s: b.r(0.6, 1), lay: Math.PI / 2, roll: b.r(-0.4, 0.4), sink: 0.1, burn: 0.5, dim: 0.85 }); }
  const own = b.big; b.big = keep; b.d = d; b.props.length = n0; return own;
}
const BLOCK = 0x8d8a80, HARD = [3], _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _ax = new THREE.Vector3();   // (HARD: the fins that never break, besides the corners)
function corner(b, [u, v, r, h, i]) {
  const [x, z] = lairWorld(u, v), yaw = inward(x, z) + (i === 1 ? 0.2 : -0.25), parts = [], d = 1.05, ch = 0.82, n = Math.round(h / ch);
  for (let c = 0; c < n; c++) for (const [len, side] of [[4.1 - Math.max(0, c - 1) * 0.55, 0], [2.9 - c * 0.42, 1]]) {
    let at = side ? d : 0; const L = Math.max(side ? 0 : 1.3, len); if (c % 2) at += side ? 0 : 0.02;
    while (at < L - 0.3) { const w = Math.min(L - at, 1.05 + 0.55 * b.d()), g = new THREE.BoxGeometry(w - 0.035, ch - 0.03, d - b.d() * 0.05).translate(at + w / 2, c * ch + ch / 2 - 0.1, (b.d() - 0.5) * 0.05); if (side) g.rotateY(-Math.PI / 2); parts.push([rough(g.translate(-1.9, 0, -0.7), 0.7, 0.05), BLOCK]); at += w; }
  }
  b.carve('wall', parts, x, z, { yaw: yaw + Math.PI, look: 'scorched', tint: ROCK, sink: 0, foot: 0.2, burn: 0.5, dim: 1.25 }); const face = b.m.clone();
  for (let k = 0; k < 4; k++) { const a = yaw + b.r(0.8, 2.6) * (k % 2 ? 1 : -1), q = r * b.r(0.75, 1); b.carve('block', [[rough(new THREE.BoxGeometry(b.r(0.5, 0.9), 0.5, 0.6).translate(0, 0.22, 0), 0.9, 0.12), BLOCK]], x + Math.sin(a) * q, z + Math.cos(a) * q, { look: 'scorched', tint: ROCK, sink: 0.08, slope: true, dim: 1.1 }); }
  return { face, yaw };
}

// ---- Drawn pictures, one sheet for all: the two men whose shadows the fire left on the walls, and the pebble floor
function pictures(b, walls, floor) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 768; const g = cv.getContext('2d');
  // a man as the blast caught him, his shield up, his spear: burnt into the stone behind him, its edge scorched pale
  const man = (ox, flip) => { g.save(); g.translate(ox + 128, 0); g.scale(flip, 1);
    for (const [k, col] of [[16, 'rgba(176,160,128,0.16)'], [9, 'rgba(120,92,62,0.3)'], [0, 'rgba(8,7,7,0.93)']]) { g.fillStyle = g.strokeStyle = col; g.lineCap = 'round'; const L = (x0, y0, x1, y1, w) => { g.lineWidth = w + k; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
      g.beginPath(); g.ellipse(-4, 84, 22 + k, 27 + k, 0, 0, 7); g.fill(); L(-20, 62, 18, 58, 12); L(-4, 130, 2, 214, 50); L(-8, 226, -34, 300, 25); L(-34, 300, -30, 368, 19); L(10, 226, 38, 290, 25); L(38, 290, 54, 366, 19); L(16, 130, 62, 92, 17); L(70, 10, 56, 250, 6); g.beginPath(); g.ellipse(-34, 170, 44 + k, 52 + k, 0.2, 0, 7); g.fill(); }
    g.restore(); };
  man(768, 1); g.save(); g.translate(0, 384); man(768, -1); g.restore();
  mosaic(g); const geos = [], quad = (w, h, u0, v0, u1, v1, m, pre) => { const f = new THREE.PlaneGeometry(w, h), uv = f.attributes.uv; for (let k = 0; k < 4; k++) uv.setXY(k, lerp(u0, u1, uv.getX(k)), lerp(v0, v1, uv.getY(k))); pre(f); geos.push(f.applyMatrix4(m)); };
  walls.forEach((w, i) => quad(2.1, 3.15, 0.75, i ? 0 : 0.5, 1, i ? 0.5 : 1, w.face, (f) => f.rotateY(Math.PI).translate(-0.35 + i * 0.3, 1.62, -1.29)));
  quad(4.9, 4.9, 0, 0, 0.75, 1, floor, (f) => f.rotateX(-Math.PI / 2));
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const pos = [], uv = [], nor = [], ix = []; geos.forEach((f, i) => { pos.push(...f.attributes.position.array); uv.push(...f.attributes.uv.array); nor.push(...f.attributes.normal.array); for (const k of f.index.array) ix.push(k + i * 4); });
  const out = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setIndex(ix);
  const m = new THREE.Mesh(out, new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, roughness: 0.9, color: 0x9a9a9a })); m.receiveShadow = true; return m;
}
// The floor of the god's hall, after the pebble mosaics of Olynthos and Rhodes: pale river pebbles on dark, the rider on the
// winged horse driving his spear down at the three-headed beast, a running wave round them. Drawn small as a picture, then
// laid pebble by pebble, with some lost and the cracks running through.
function mosaic(g) {
  const n = 120, c = document.createElement('canvas'); c.width = c.height = n; const p = c.getContext('2d', { willReadFrequently: true }), PALE = '#cfc6b0', OCH = '#b08a52', RED = '#7e4a34', GREY = '#8d8f90'; p.fillStyle = '#23272b'; p.fillRect(0, 0, n, n); p.lineCap = p.lineJoin = 'round';
  const S = (col, w, ...q) => { p.strokeStyle = col; p.lineWidth = w; p.beginPath(); q.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.stroke(); }, E = (col, x, y, a, d, r = 0) => { p.fillStyle = col; p.beginPath(); p.ellipse(x, y, a, d, r, 0, 7); p.fill(); };
  p.strokeStyle = PALE; p.lineWidth = 1.6; for (const r of [57.5, 45.5]) { p.beginPath(); p.arc(60, 60, r, 0, 7); p.stroke(); }
  for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU; p.save(); p.translate(60 + Math.cos(a) * 51.4, 60 + Math.sin(a) * 51.4); p.rotate(a + Math.PI / 2); p.strokeStyle = PALE; p.lineWidth = 1.9; p.beginPath(); p.arc(0, 0.6, 3.2, 0.4, 4.9); p.stroke(); S(PALE, 1.9, [-5.6, 4.2], [-2.6, 3.6]); p.restore(); }   // (the running wave)
  // the horse, coming down out of the air, its wings up; its rider leaning out with the spear
  E(PALE, 50, 44, 13, 6, 0.28); S(PALE, 6.5, [60, 46], [67, 36]); S(PALE, 5, [67, 36], [74, 39]); S(PALE, 1.6, [66, 32], [65, 28]); S(GREY, 1.6, [60, 39], [66, 31]); S(PALE, 3, [60, 50], [70, 54], [72, 60]); S(PALE, 3, [56, 51], [64, 59], [62, 65]); S(PALE, 3.4, [40, 44], [32, 52], [35, 58]); S(PALE, 3.4, [39, 41], [27, 47], [25, 54]); S(PALE, 2, [38, 39], [27, 35], [22, 41]);
  for (let i = 0; i < 7; i++) S(i % 2 ? GREY : PALE, 2.3, [47 - i, 39], [43 - i * 3.6, 17 + i * 2.3]);
  E(OCH, 54, 22.5, 3, 3.3); S(OCH, 5, [53, 27], [51, 37]); S(OCH, 2.8, [51, 38], [57, 47]); S(OCH, 2.6, [54, 28], [62, 32]); S(RED, 3, [51, 27], [41, 24], [37, 28]); S(GREY, 1.5, [50, 19], [84, 73]);
  // the beast: lion, the goat out of its back, the serpent for a tail, fire from the goat's mouth
  E(OCH, 60, 82, 15, 6); for (let i = 0; i < 12; i++) S(RED, 2, [79, 77], [79 + Math.cos(i * 0.5236) * 8.6, 77 + Math.sin(i * 0.5236) * 8.6]); E(OCH, 80, 77, 5, 4.8); S(OCH, 3, [84, 79], [87, 80]); for (const [a, d] of [[72, 78], [67, 66], [52, 49], [47, 40]]) S(OCH, 3.2, [a, 85], [d, 97]);
  S(GREY, 4, [58, 78], [56, 66]); E(GREY, 59, 63, 4, 2.6, -0.3); S(GREY, 1.5, [56, 61], [50, 56], [46, 59]); S(RED, 2, [64, 62], [72, 58]); S(RED, 1.5, [64, 63], [71, 63]); S(GREY, 2.6, [46, 80], [36, 78], [32, 70], [38, 66], [37, 60], [31, 58]); E(GREY, 30, 58, 2.6, 1.8);
  const px = p.getImageData(0, 0, n, n).data, d = seeded(5151), K = 768 / n; g.fillStyle = '#4a463f'; g.fillRect(0, 0, 768, 768);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const o = (j * n + i) * 4, gone = noise(i * 0.06 + 3, j * 0.06 + 8) > 0.66 || Math.abs(noise(i * 0.03 + 40, j * 0.03 - 9) - 0.5) < 0.006, f = 0.74 + d() * 0.42; const x = d(), y = d(), s = d(), a = d(); if (gone) continue;
    g.fillStyle = `rgb(${px[o] * f | 0},${px[o + 1] * f | 0},${px[o + 2] * f | 0})`; g.beginPath(); g.ellipse((i + 0.5 + (x - 0.5) * 0.3) * K, (j + 0.5 + (y - 0.5) * 0.3) * K, K * (0.4 + s * 0.12), K * (0.34 + s * 0.1), a * 3.1, 0, 7); g.fill();
  }
}

// ---- Laying it all out
const PIN = () => [new THREE.BoxGeometry(0.02, 0.02, 0.02), 0x202020];   // (carved stands a model on its lowest point: this keeps the origin there, for parts that hang over it)
const metal = (b, kind, x, z, o = {}) => b.put(kind, x, z, { look: 'bronze', burn: 0.3, dim: 0.9, ...o });
// (the lion's head of rock: where its middle is, in degrees round and metres out and up; its two eyes burn, and are flames like the others)
const HEAD = { a: 76, r: 59, y: 20.5, eye: [2.75, 0.75, 6.1] };
function crest(b) {
  // the lion: the headland on the east, its brow and muzzle over the floor, the mane a ruff of splinters behind it
  { const [x, z] = round(HEAD.a, HEAD.r), yaw = inward(x, z), K = [0x5c675e, 0x7c4a30, 0x0c0908, 0xb0a68e], R = (g, k = 0.22, f = 0.5) => rough(g, f, k), I = (q, sx, sy, sz, x, y, z, d = 1) => R(new THREE.IcosahedronGeometry(q, d).scale(sx, sy, sz)).translate(x, y, z), parts = [];
    parts.push([I(6.3, 1, 0.95, 0.9, 0, 0, 0, 2), K[0]], [I(3.3, 1.05, 0.78, 1.5, 0, -2.1, 5.6), K[0]], [R(new THREE.BoxGeometry(2.5, 1.7, 6.6, 2, 1, 3).rotateX(0.32)).translate(0, 1.1, 6), K[0]], [R(new THREE.BoxGeometry(2.3, 1.15, 1.1, 2, 1, 1), 0.15).translate(0, -0.6, 10.2), K[2]]);
    parts.push([new THREE.BoxGeometry(3.9, 2.4, 6, 1, 1, 1).translate(0, -4.5, 5.2), K[2]], [R(new THREE.IcosahedronGeometry(3, 1).scale(0.92, 0.34, 1.5).rotateX(0.22)).translate(0, -6.7, 5), K[0]]);   // (the mouth, open and black, and the jaw)
    for (const s of [-1, 1]) {
      parts.push([R(new THREE.BoxGeometry(3.9, 1.25, 2.6, 2, 1, 1).rotateZ(s * 0.36)).translate(s * 2.8, 2.7, 5), K[0]], [I(2.4, 1, 1, 1, s * 3.6, -1.7, 4), K[0]], [R(new THREE.ConeGeometry(1.35, 2.2, 5)).translate(s * 4.1, 6.3, 1.4), K[0]]);
      parts.push([new THREE.ConeGeometry(0.42, 1.9, 5).rotateX(Math.PI).translate(s * 1.5, -4.3, 8.6), K[3]], [new THREE.ConeGeometry(0.36, 1.4, 5).translate(s * 1.25, -5.4, 8.4), K[3]]);
    }
    for (const [n, q, h, w, z0, tip] of [[17, 5.2, 5.4, 1.7, 0.6, 0.35], [15, 5.9, 8.2, 2.1, -2.2, 0.62]]) for (let i = 0; i < n; i++) { const t = (i / n) * TAU + (n % 2) * 0.1, l = h * b.r(0.8, 1.15); parts.push([R(new THREE.ConeGeometry(w, l, 5, 2).translate(0, l / 2, 0).rotateX(-tip), 0.3).translate(0, q, z0).rotateZ(t), K[i % 3 === 1 ? 0 : 1]]); }   // (the mane, two ruffs of splinters, rust-red)
    const box = new THREE.Box3(), one = new THREE.Box3(); for (const [g] of parts) { g.computeBoundingBox(); box.union(one.copy(g.boundingBox)); } const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2, sn = Math.sin(yaw), cs = Math.cos(yaw);
    b.carve('lionhead', parts, x + cx * cs + cz * sn, z - cx * sn + cz * cs, { y: LAIR.y + HEAD.y + box.min.y, yaw, look: 'scale', sink: 0, dim: 0.95 }); }
  // the goat: two ringed horns of rock on the two peaks at the back, bending away from each other and back over the sea
  for (const s of [-1, 1]) { const [x, z] = round(s * 168.5, 65), H = s < 0 ? 17.5 : 15.5, g = new THREE.CylinderGeometry(0.16, 2.5, H, 7, 17).translate(0, H / 2, 0), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = Math.max(0, p.getY(i) / H), q = 1 + 0.16 * (Math.round(t * 17) % 2) * (1 - t * 0.4); p.setXYZ(i, p.getX(i) * q * 0.8 + s * 4.2 * t ** 2, p.getY(i) - 1.6 * t * t, p.getZ(i) * q * 1.15 - 7 * t ** 2.2); }
    b.carve('horn', [[rough(g, 0.25, 0.14), 0x7a756a]], x, z, { yaw: GY + Math.PI * 0, look: 'serp', tint: ROCK, sink: 1.2, foot: 1.6, dim: 1.2 }); }
  // the serpent: one long body laid along the western crest, going into the rock and coming out of it, smaller and smaller, a
  // diamond back on it; and its head over the way in
  { const N = 150, M = 10, C = [], at = (t) => { const a = lerp(-146, -37, t); return round(a, lerp(63, 50, t) + 3.2 * Math.sin(t * 23)); }, level = (t) => { let h = 0; for (let k = -3; k <= 3; k++) h += heightAt(...at(clamp(t + k * 0.012, 0, 1))); return h / 7; };
    for (let i = 0; i <= N; i++) { const t = i / N, [x, z] = at(t), R = lerp(2.9, 1.35, t); C.push({ x, z, y: level(t) + R * (0.1 + 1.75 * Math.sin(t * 34 - 0.6)), R }); }
    const tones = [[], [], []], o = C[N >> 1], pt = (i, j) => { const p = C[i], a = C[Math.max(0, i - 1)], c = C[Math.min(N, i + 1)], l = Math.hypot(c.x - a.x, c.z - a.z) || 1, f = ((j + (i % 2) * 0.5) / M) * TAU, r = p.R * (1 + (i % 2 ? 0.07 : 0)), nx = -(c.z - a.z) / l, nz = (c.x - a.x) / l, up = Math.cos(f) * r * 1.05, out = Math.sin(f) * r, s = (c.y - a.y) / l, k = 1 / Math.hypot(1, s); return [p.x - o.x + nx * out - ((c.x - a.x) / l) * s * k * up, p.y + up * k, p.z - o.z + nz * out - ((c.z - a.z) / l) * s * k * up]; };
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const q = i % 2 ? [[i, j], [i, j + 1], [i + 1, j + 1], [i, j + 1], [i + 1, j + 2], [i + 1, j + 1]] : [[i, j], [i, j + 1], [i + 1, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]], top = Math.min(j, M - 1 - j); for (let k = 0; k < 6; k += 3) tones[top > 2 ? 2 : (i + top * 2 + (k ? 1 : 0)) % 6 < 2 ? 1 : 0].push(...q.slice(k, k + 3).flatMap(([a, c]) => pt(a, c % M))); }
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of tones) p.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); });   // (carved stands every model on its own foot, over its middle)
    b.carve('serpent', tones.map((p, i) => { const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return [g, [0x56645a, 0x2c3833, 0x8a8468][i]]; }), o.x + (lo[0] + hi[0]) / 2, o.z + (lo[2] + hi[2]) / 2, { y: lo[1], yaw: 0, sink: 0, look: 'scale', dim: 1 }); }
  { const [x, z] = round(-30.5, 45), yaw = inward(...round(-30.5, 45)) - 0.75, g = new THREE.IcosahedronGeometry(2.1, 2).scale(0.95, 0.62, 1.75), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const zz = p.getZ(i), t = clamp((zz + 1) / 4.6, 0, 1); p.setXYZ(i, p.getX(i) * (1 - 0.5 * t), p.getY(i) * (1 - 0.45 * t) - t * 0.9, zz); }
    b.carve('snakehead', [[rough(g, 0.5, 0.16).translate(0, 2.2, 0), 0x6f6a60], [rough(new THREE.CylinderGeometry(1.1, 1.7, 4.4, 7, 3).rotateX(-0.5).translate(0, 0.7, -1.6), 0.5, 0.2), 0x6f6a60]], x, z, { yaw, look: 'scale', tint: [0.5, 0.8, 0.68], sink: 0.6, foot: 0.8, dim: 1, y: LAIR.y + 8.6 }); }
  // splinters and broken cliff along the scarp's foot and its ledge, so that it stands sheer
  for (let a = -172; a <= 172; a += 9.5) { if (Math.abs(a) < 21 || (a > 150 && a < 180)) continue; const q = a + b.r(-2, 2), big = b.d() < 0.62, r = footAt(q) + (big ? 5.2 : 3.4), [x, z] = round(q, r); b.put(big ? 'cliff' : 'crag', x, z, { y: LAIR.y - (big ? 2.2 : 1.2), s: big ? b.r(0.62, 0.86) : b.r(0.6, 0.95), yaw: b.d() * TAU, lean: b.r(0.02, 0.16), to: inward(x, z) + Math.PI, look: 'serp', tint: stone(b), burn: 0.3 }); }
  for (let i = 0; i < 26; i++) { const a = b.r(22, 170) * (i % 2 ? 1 : -1), [x, z] = round(a, b.r(49, 74)); b.put('crag', x, z, { s: b.r(0.35, 0.8), lean: b.r(0.05, 0.3), to: inward(x, z) + Math.PI, look: 'serp', tint: stone(b), sink: 1.6, foot: 1.5 }); }
  // the cleft's jambs
  for (const s of [-1, 1]) for (const [v, q, k] of [[38.5, 0.95, 11.4], [45.5, 1.05, 11.6], [53, 0.8, 14.2]]) { const [x, z] = lairWorld(s * k, v); b.put('cliff', x, z, { s: q * b.r(0.62, 0.74), lean: 0.1, to: Math.atan2(Math.sin(GY - s * Math.PI / 2), Math.cos(GY - s * Math.PI / 2)), look: 'serp', tint: stone(b), sink: 1.6, burn: 0.3, y: heightAt(...lairWorld(0, v)) }); }   // (from the way's own level up, so none hangs out of the slope)
}
// The terrace: the hall on the left coming up, the smithy and the spring on the right, the stair between
const DARK = [0.8, 0.82, 0.84];
function sanctuary(b, St) {
  const Y = heightAt(...lairWorld(0, 90)), at = (u, v) => lairWorld(u, v), ctx = { s: { x: 0, y: 0, z: 0 }, rot: 0 }, mu = 13.2, mv = 89.5, slab = (u, v, w, d, y, h) => b.carve('step', [[rough(new THREE.BoxGeometry(w, h, d, Math.ceil(w / 2), 1, Math.ceil(d / 2)).translate(0, h / 2, 0), 0.4, 0.012), 0x9a958a]], ...at(u, v), { y: Y + y, yaw: GY, look: 'scorched', sink: 0, dim: 1 });
  slab(mu, mv, 10.4, 14.6, -0.4, 0.62); slab(mu, mv, 9.6, 13.8, 0.1, 0.36);
  const F = Y + 0.46, C = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) if (i % 3 === 0 || j % 5 === 0) C.push([mu + (i - 1.5) * 2.75, mv + (j - 2.5) * 2.45, i, j]);
  C.forEach(([u, v, i, j]) => { const whole = j === 5 ? i < 3 : i === 3 && j > 2, h = whole ? 0.86 : [0.12, 0.34, 0.2, 0.55, 0.08][(i * 3 + j * 2) % 5], [x, z] = at(u, v); b.put(whole ? 'pillar' : 'stump', x, z, { y: F, s: whole ? [1.1, h, 1.1] : [0.5, h, 0.5], yaw: b.d() * TAU, look: 'scorched', tint: DARK, burn: 0.75, sink: 0.02, dim: 1.1, solid: 0.5, high: 6 * h });
    if (!whole && b.d() < 0.45) { const [dx, dz] = at(u + (i === 0 ? -1.9 : 1.6), v + b.r(-0.5, 0.5)); b.put('drum', dx, dz, { lay: Math.PI / 2, yaw: b.d() * TAU, flat: true, look: 'scorched', tint: DARK, sink: 0.05, s: 0.9, foot: 0.3 }); } });
  const beam = (u0, v0, u1, v1) => { const L = Math.hypot(u1 - u0, v1 - v0) + 0.9; b.carve('beam', [[rough(new THREE.BoxGeometry(0.82, 0.72, L, 1, 1, Math.ceil(L)).translate(0, 0.36, 0), 0.5, 0.03), 0x9a958a]], ...at((u0 + u1) / 2, (v0 + v1) / 2), { y: F + 5.13, yaw: GY + Math.atan2(-(u1 - u0), v1 - v0), look: 'scorched', tint: DARK, sink: 0, burn: 0, dim: 1 }); };
  beam(mu - 4.12, mv + 6.12, mu + 1.4, mv + 6.12); beam(mu + 4.12, mv + 1.2, mu + 4.12, mv + 3.7);
  // the back wall of the god's chamber, broken off, himself before it, lamps at his feet; the pebble floor before him
  for (let c = 0; c < 4; c++) for (let k = 0; k < 5 - c; k++) b.carve('block', [[rough(new THREE.BoxGeometry(0.7, 0.66, 1.16).translate(0, 0.33, 0), 0.8, 0.04), 0x9a958a]], ...at(mu + 2.95, mv - 2.4 + k * 1.2 + (c % 2) * 0.5), { y: F + c * 0.67, yaw: GY + b.r(-0.02, 0.02), look: 'scorched', tint: DARK, sink: 0, burn: 0.3 });
  const god = at(mu + 1.9, mv), west = GY + Math.PI / 2; b.put('font', ...god, { y: F, s: [1.2, 0.75, 1.2], yaw: west, look: 'scorched', sink: 0 }); b.put('smith', ...god, { y: F + 0.5, yaw: west, look: 'bronze', tint: [0.42, 0.62, 0.52], sink: 0, burn: 0.3, dim: 0.9 }); St.solid(ctx, ...god, 0.6, 3, F); b.put('sledge', ...at(mu + 1.2, mv + 0.75), { y: F, lean: 0.16, to: GY - Math.PI / 2, look: 'iron', sink: 0 });
  b.lamps = [[0.9, -1.45], [0.9, 1.45], [0.2, -2.3], [0.2, 2.3]].map(([u, v]) => { const [x, z] = at(mu + u, mv + v); metal(b, 'stand', x, z, { y: F, sink: 0, yaw: b.d() * 6 }); return { x, z, y: F + 0.93, s: 0.17, tongues: 0, k: 5, d: 8 }; });   // (the lamps still burning before him)
  St.wall(ctx, ...at(mu + 2.95, mv - 2.9), ...at(mu + 2.95, mv + 2.9), F + 2.4, 0.45); b.floor = { at: at(mu, mv), y: F, pebbles: at(mu - 1.3, mv) };
  // the smithy under the open sky, its hearth the rock's own flame
  const [fx, fz] = at(-16.2, 84.6); b.put('smithy', fx, fz, { yaw: GY - 1.2, look: 'scorched', solid: 1.2, high: 2.6, foot: 0.5 }); b.put('anvil', ...at(-12.6, 86.6), { yaw: GY + 0.5, s: 1.1, look: 'iron', solid: 0.5, high: 0.9, dim: 0.9 }); b.put('bellows', ...at(-16, 87.2), { yaw: GY + 0.9, s: 1.25, look: 'wood' });
  b.put('sledge', ...at(-12, 87.4), { lean: 1.1, look: 'iron', sink: 0 }); b.put('tongs', ...at(-13.2, 85.7), { lay: Math.PI / 2, flat: true, look: 'iron', sink: 0.01, keep: 60 });
  b.carve('trough', [[rough(new THREE.BoxGeometry(2, 0.6, 0.9).translate(0, 0.3, 0), 0.8, 0.06), 0x8d8a80]], ...at(-11.4, 83.6), { yaw: GY + 1.2, look: 'scorched', sink: 0.1, solid: 0.8, high: 0.6 });
  for (let k = 0; k < 9; k++) { const [x, z] = at(-18.6 + b.r(-1.4, 1.4), 80.6 + b.r(-1.6, 1.6)); b.carve('slag', [[lump(b.r(0.3, 0.75), k + 40, 0.45), 0x3a3230]], x, z, { look: 'iron', sink: 0.15, keep: 90, s: [1.2, 0.7, 1] }); }
  for (let k = 0; k < 3; k++) metal(b, 'shield', ...at(-9.6 - k * 0.85, 81.2 - k * 0.15), { yaw: GY + 0.3, lean: 0.28, to: GY + Math.PI, keep: 110, sink: 0, burn: 0, dim: 1.2 });
  // the spring, struck out of the rock by a hoof, the only green thing up here; by it what is left of the horse in bronze (its
  // four hooves on their base, and one wing), and the golden bridle it was caught with
  const [px, pz] = at(-14.4, 98.6), py = heightAt(px, pz); b.pool = { x: px, z: pz, y: py + 0.07, yaw: GY + 0.5 };
  for (let k = 0; k < 17; k++) { const a = b.pool.yaw + (k / 16 - 0.5) * 5.2, r = 2.25 + b.r(-0.1, 0.15); b.carve('rim', [[lump(b.r(0.3, 0.46), k + 70, 0.3), 0x7d7a70]], px + Math.sin(a) * r, pz + Math.cos(a) * r, { look: 'stone', sink: 0.16, dim: 1.2, keep: 120 }); }
  for (let k = 0; k < 15; k++) { const a = b.d() * TAU, r = 2.5 + b.d() * b.d() * 2.2, kind = k < 6 ? 'moss' : k < 11 ? 'fern' : 'bloom'; b.put(kind, px + Math.sin(a) * r, pz + Math.cos(a) * r, { look: 'green', keep: 110, s: kind === 'moss' ? b.r(0.45, 0.8) : kind === 'fern' ? b.r(0.28, 0.46) : b.r(0.7, 1), slope: true, sink: 0.04, dim: 1 }); }
  const [sx, sz] = at(-17.6, 94.6); b.carve('base', [[rough(new THREE.BoxGeometry(1.5, 1.1, 3, 1, 1, 2).translate(0, 0.55, 0), 0.6, 0.03), 0x9a958a]], sx, sz, { yaw: GY + 0.7, look: 'scorched', sink: 0.1, solid: 1.2, high: 1.1 });
  b.carve('hooves', [PIN(), ...[[-0.35, -0.95], [0.35, -0.8], [-0.35, 0.85], [0.35, 1.05]].map(([x, z], i) => [cyl(0.13, 0.085, 0.34 + (i % 3) * 0.22, 7).translate(x, 1, z), 0x9a7440])], sx, sz, { yaw: GY + 0.7, look: 'bronze', tint: [0.5, 0.8, 0.68], sink: 0 });
  const feather = (i) => { const L = 2.5 - i * 0.2, g = new THREE.BoxGeometry(0.3, 0.05, L, 1, 1, 3).translate(0, 0, L / 2), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const t = p.getZ(k) / L; p.setX(k, p.getX(k) * (1 - 0.6 * t * t)); p.setY(k, p.getY(k) - t * t * 0.3); } return [g.rotateY(-0.25 + i * 0.16).translate(0, 0.5 + i * 0.045, 0), 0x9a7440]; };
  b.carve('wing', [...Array.from({ length: 9 }, (_, i) => feather(i)), [new THREE.SphereGeometry(0.36, 7, 5).scale(1, 0.5, 1.3).translate(0, 0.65, -0.1), 0x9a7440]], ...at(-15.9, 92.2), { yaw: GY + 2.4, roll: 0.5, look: 'bronze', tint: [0.5, 0.8, 0.68], sink: 0.05, keep: 160, s: 1.15 });
  { const q = at(-11.2, 97.2), G = 0xd8a63c, ring = (r, w) => new THREE.TorusGeometry(r, w, 5, 14); b.put('stump', ...q, { s: [0.28, 0.2, 0.28], look: 'scorched', solid: 0.35, high: 1.2 });
    b.carve('bridle', [PIN(), [ring(0.17, 0.022).rotateX(1.2).translate(0, 1.26, 0.02), G], [ring(0.24, 0.024).scale(1, 1.25, 1).translate(0, 1.0, 0.22), G], [ring(0.12, 0.02).translate(0.06, 0.68, 0.25), G], [new THREE.TorusGeometry(0.5, 0.018, 4, 16, 3.6).rotateZ(2.8).rotateY(0.5).translate(0.2, 0.84, 0.16), G], ...[-1, 1].map((s) => [new THREE.SphereGeometry(0.055, 7, 5).translate(s * 0.22, 1.02, 0.25), G])], ...q, { yaw: GY + 0.5, look: 'gilt', sink: 0, keep: 120 }); }
  // two stone lions at the stair's foot, one with no head, and the stair, its treads worn hollow
  for (const s of [-1, 1]) b.put('lion', ...at(s * 7.4, 76.6), { yaw: GY, look: 'scorched', tint: DARK, s: 0.8, solid: 1, high: 2.2, lean: s < 0 ? 0.16 : 0, to: GY + 1.4, burn: 0.5 });
  for (let k = 0; k < 19; k++) { const v = 40.6 + k * 1.75, w = 5.2 + b.r(-0.5, 0.5), u = b.r(-0.3, 0.3), g = new THREE.BoxGeometry(w, 0.5, 1.66, 6, 1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, p.getY(i) - 0.07 * Math.exp(-((p.getX(i) / 0.9) ** 2)) + (Math.abs(p.getX(i)) > w * 0.45 ? -0.05 : 0)); b.carve('tread', [[rough(g, 0.8, 0.03), 0x8f8b80]], ...at(u, v), { yaw: GY + b.r(-0.03, 0.03), look: 'scorched', y: heightAt(...at(u, v)) - 0.2, sink: 0, dim: b.r(0.85, 1.1) }); }
}
// Those who came before: on the floor behind the stones, along its edge, and fewest by the altar; their bronze run in the heat
function challengers(b) {
  const spots = [...COVER.map(([u, v, r]) => { const l = Math.hypot(u, v), k = (l + r + 1.2) / l; return [u * k, v * k, 1.5]; }), ...Array.from({ length: 24 }, () => { const a = b.d() * TAU, r = b.r(17, 33.4); return [Math.sin(a) * r, Math.cos(a) * r, 1.2]; })];
  spots.forEach(([u, v, s], i) => {
    if (VENTS.some((q) => Math.hypot(q[0] - u, q[1] - v) < 2.2)) return; const p = (k = s) => lairWorld(u + b.r(-k, k), v + b.r(-k, k));
    if (i % 4 === 1) b.put('burntMan', ...p(0.4), { lay: -Math.PI / 2, flat: true, look: 'burnt', dim: 0.9, sink: 0.1, keep: 110, foot: 0.7 }); else if (i % 4 !== 3) b.put('body', ...p(0.4), { slope: true, flat: true, foot: 0.7, look: 'burnt', dim: 2.2, keep: 110, sink: 0.07 });
    if (b.d() < 0.8) metal(b, 'shield', ...p(), { lay: -Math.PI / 2 + b.r(-0.2, 0.2), flat: true, keep: 110, sink: 0.05, burn: 0 });
    if (b.d() < 0.55) { const [x, z] = p(); b.carve('run', [[new THREE.SphereGeometry(0.5, 8, 4).scale(b.r(0.7, 1.3), 0.1, b.r(0.6, 1.1)), 0xa07c44]], x, z, { look: 'bronze', keep: 80, sink: 0.03 }); }   // (bronze that has run and set again)
    if (b.d() < 0.6) b.put('helmet', ...p(), { lay: b.r(-0.9, 0.9), roll: b.r(-0.9, 0.9), look: 'bronze', keep: 80, sink: 0.06, burn: 0.6 }); if (b.d() < 0.6) b.put('spear', ...p(), { lean: b.r(0.2, 0.7), look: 'burnt', dim: 2, keep: 130, sink: 0.3 }); if (b.d() < 0.5) b.put('sword', ...p(), { lay: Math.PI / 2, flat: true, look: 'iron', keep: 80, sink: 0.02 });
  });
  // the crust the gas leaves round each flame, and chips of the rock everywhere
  for (const [u, v, s] of VENTS) for (let k = 0; k < 8; k++) { const a = b.d() * TAU, r = (0.75 + b.d() * 0.7) * (0.6 + s * 0.6); b.carve('crust', [[lump(b.r(0.14, 0.36), k + 90, 0.4), b.d() < 0.35 ? 0xb9a860 : 0xc4b898]], ...lairWorld(u + Math.sin(a) * r, v + Math.cos(a) * r), { look: 'crust', sink: 0.1, keep: 75, s: [1.2, 0.8, 1.1] }); }
  for (let k = 0; k < 90; k++) { const a = b.d() * TAU, r = 7 + b.d() ** 0.6 * 27; b.carve('chip', [[lump(b.r(0.1, 0.3), k, 0.5), 0x6f6a60]], ...round(a / DEG, r), { look: 'serp', tint: ROCK, sink: 0.06, keep: 55 }); }
  // the spear that killed it: a lump of lead on its point, run down the shaft and over the rock when the fire met it
  { const [x, z] = round(170, 35.4), yaw = inward(x, z), Pb = 0xb4bac2, drips = Array.from({ length: 13 }, (_, i) => [new THREE.SphereGeometry(0.1 - i * 0.004 + (i % 3) * 0.02, 6, 4).scale(1, 1.9, 1).translate(Math.sin(i * 2.4) * 0.05, 4.7 - i * 0.2, Math.cos(i * 2.4) * 0.05), Pb]);
    const tilt = { lean: 0.3, to: yaw + 0.5, yaw, sink: 0.5 }; b.carve('greatspear', [[cyl(0.06, 0.05, 4.8, 7), 0x6a5238], [cyl(0.085, 0.085, 0.5, 7).translate(0, 2, 0), 0x9a7440]], x, z, { ...tilt, look: 'bronze', solid: 0.3, high: 4 }); b.carve('lead', [PIN(), [new THREE.ConeGeometry(0.2, 0.95, 6).translate(0, 5.05, 0), Pb], ...drips], x, z, { ...tilt, look: 'lead', sink: 0.5 });
    b.carve('leadpool', [[new THREE.SphereGeometry(0.9, 10, 4).scale(1, 0.07, 0.7), Pb], [new THREE.SphereGeometry(0.4, 8, 4).scale(1.2, 0.1, 0.8).translate(1, 0, 0.3), Pb]], x + Math.sin(yaw + 0.5) * 1.1, z + Math.cos(yaw + 0.5) * 1.1, { look: 'lead', sink: 0.02, yaw }); }
  // and up the way: a goat's skull on a pole here and there, the shepherds' sign to keep off
  for (const [s, off] of [[70, -3.4], [150, 3.6], [205, -3.8]]) { const q = beside(s, off); b.put('skullPole', q.x, q.z, { yaw: q.yaw + Math.PI, look: 'wood', s: 1.25, lean: 0.1 }); }
}
const onWay = (s) => { let i = 0; while (i < WAY.s.length - 2 && WAY.s[i + 1] < s) i++; const p = WAY.pts[i], q = WAY.pts[i + 1], t = clamp((s - WAY.s[i]) / (WAY.s[i + 1] - WAY.s[i]), 0, 1), l = Math.hypot(q[0] - p[0], q[1] - p[1]); return { x: lerp(p[0], q[0], t), z: lerp(p[1], q[1], t), dx: (q[0] - p[0]) / l, dz: (q[1] - p[1]) / l }; };
const beside = (s, off) => { const p = onWay(s); return { x: p.x - p.dz * off, z: p.z + p.dx * off, yaw: Math.atan2(p.dx, p.dz), p }; };   // (off: to the right going in)

// ---- The flames that never go out: every one of them in one mesh. Each a few tongues turned to the eye, standing out of a crack; blue at
// the very foot, where the gas takes light; drawn in texels as the game's other flames are. They lean with the wind, and stand
// higher in the rain (Ctesias: water feeds that fire, and only earth puts it out). Round each, its light in the air and,
// on the level floor, on the rock.
export const FLAME_U = { uTime: { value: 0 }, uRain: { value: 0 }, uNight: { value: 0 }, uWindDir: WIND_U.uWindDir, uWindStr: WIND_U.uWindStr };
const FLAME_MAT = new THREE.ShaderMaterial({ uniforms: { ...FLAME_U, ...AIR_U }, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.AdditiveBlending,
  vertexShader: `${AIR_GLSL}
    attribute vec3 aAt; attribute vec3 aF; uniform float uTime, uRain, uNight, uWindStr; uniform vec2 uWindDir; varying vec2 vP; varying vec3 vK; varying float vA;
    void main() {
      float s = aF.x, seed = aF.y, kind = aF.z; vec3 p = aAt; vP = position.xy; vK = vec3(s, seed, kind); vec3 to = cameraPosition - aAt; float far = length(to);
      if (kind < 0.5) {
        float h = s * (2.0 + 1.1 * uRain) * (0.94 + 0.12 * sin(uTime * 2.1 + seed * 9.0) * sin(uTime * 3.7 + seed * 5.0)), w = s * 1.15; vec2 r = normalize(vec2(to.z, -to.x) + 1e-4);
        p.xz += r * position.x * w; p.y += position.y * h - 0.06 * s; float y2 = position.y * position.y; p.xz += uWindDir * y2 * h * (0.06 + 0.22 * uWindStr) + r * y2 * h * 0.07 * sin(uTime * 2.9 + seed * 7.0 + position.y * 2.0);
      } else if (kind < 1.5) p += vec3(position.x, 0.0, position.y - 0.5) * 2.0 * (2.0 + s * 5.0) + vec3(0.0, 0.07, 0.0);
      else { vec3 f = to / far, r = normalize(vec3(f.z, 0.0, -f.x) + 1e-4), u = cross(f, r); p += (r * position.x + u * (position.y - 0.5)) * 2.0 * s * 3.4 + f * s * 0.6 + vec3(0.0, s, 0.0); }
      vA = air(p); if (kind > 0.5) vA *= 0.1 + 0.9 * uNight; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }`,
  fragmentShader: `uniform float uTime, uRain; varying vec2 vP; varying vec3 vK; varying float vA;
    float H(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float N(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(H(i), H(i + vec2(1, 0)), f.x), mix(H(i + vec2(0, 1)), H(i + vec2(1, 1)), f.x), f.y); }
    void main() {
      if (vK.z > 0.5) { float r = length(vec2(vP.x, vP.y - 0.5)) * 2.0, a = pow(max(1.0 - r, 0.0), vK.z < 1.5 ? 2.2 : 2.8) * (0.86 + 0.14 * sin(uTime * 5.0 + vK.y * 9.0) * sin(uTime * 2.3 + vK.y)); if (a * vA < 0.004) discard; gl_FragColor = vec4(vec3(1.0, 0.36, 0.09) * a * (vK.z < 1.5 ? 0.62 : 0.3), vA); return; }
      float n = clamp(vK.x * 15.0, 9.0, 40.0); vec2 q = vec2((floor(vP.x * n) + 0.5) / n, (floor(vP.y * n * 1.8) + 0.5) / (n * 1.8)); float t = uTime * 1.5, sd = vK.y * 31.0, y = q.y;
      float a = N(vec2(q.x * 4.0 + sd, y * 2.6 - t * 1.6)), b = N(vec2(q.x * 9.0 - sd, y * 5.5 - t * 2.9)), m = a * 0.65 + b * 0.35, x = abs(q.x + (a - 0.5) * 0.55 * y);
      float w = 0.4 * pow(max(1.0 - y, 0.0), 0.75) * smoothstep(-0.12, 0.2, y), e = smoothstep(w, w * 0.2, x + (m - 0.45) * 0.34 * smoothstep(0.05, 0.5, y)), k = e * (1.12 - y * 0.75) * (0.62 + 0.62 * m); if (k < 0.13) discard;
      vec3 c = k < 0.32 ? vec3(0.75, 0.1, 0.015) : k < 0.55 ? vec3(1.0, 0.3, 0.04) : k < 0.8 ? vec3(1.0, 0.58, 0.14) : vec3(1.0, 0.86, 0.5);
      float foot = smoothstep(0.13, 0.02, y) * 0.85; c = mix(c, vec3(0.1, 0.22, 0.95), foot); gl_FragColor = vec4(c * 1.5, vA * (1.0 - 0.35 * foot)); }` });
function flames(list) {
  const pos = [], at = [], f = [], ix = []; let n = 0; const quad = (x, y, z, s, seed, kind) => { for (const [a, c] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]) { pos.push(a, c, 0); at.push(x, y, z); f.push(s, seed, kind); } const o = n++ * 4; ix.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  for (const { x, y, z, s, level, tongues } of list) {
    const d = seeded(1 + Math.floor(fireSeed(x, z) * 1e6)); quad(x, y, z, s, d(), 0); const line = d() * TAU;   // (the small ones stand along the crack the big one comes out of)
    for (let k = 0; k < tongues; k++) { const r = (d() - 0.5) * 2.4 * (0.5 + s * 0.7), w = (d() - 0.5) * 0.5, qx = x + Math.cos(line) * r - Math.sin(line) * w, qz = z + Math.sin(line) * r + Math.cos(line) * w; quad(qx, level ? y : Math.max(y - 1.2, heightAt(qx, qz)), qz, s * (0.28 + d() * 0.34), d(), 0); }
    if (level) quad(x, y, z, s, d(), 1); quad(x, y, z, s, d(), 2);
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('aAt', new THREE.Float32BufferAttribute(at, 3)).setAttribute('aF', new THREE.Float32BufferAttribute(f, 3)).setIndex(ix), m = new THREE.Mesh(g, FLAME_MAT); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = 2; return m;
}

// ---- The site: built by structures.js after every other, its colliders among theirs
export class Lair {
  constructor(St, scene) {
    const b = this.b = new Builder(St, { seed: 6181, ash: SOOT, warm: COOL }), g = this.g = new THREE.Group(), t0 = performance.now(), ctx = { s: { x: 0, y: 0, z: 0 }, rot: 0 }; this.St = St; this.parts = []; scene.add(g); g.matrixAutoUpdate = false;
    // the fighting ground, in world metres (St.lair, SITES.chimera.lair): its radius, the stones to hide behind, the flames in it (not solid)
    this.ground = { r: 34, cover: COVER.map(([u, v, r, h]) => { const [x, z] = lairWorld(u, v); return { x, z, r, h }; }), vents: VENTS.map(([u, v]) => { const [x, z] = lairWorld(u, v); return { x, z }; }) };
    // (the two corners and the greatest fin, HARD, stand whatever comes; the goat's fire cracks the others and breaks them: Lair.crack, shatter)
    const walls = [], own = []; for (const c of COVER) { if (c[4] % 3 === 1) walls.push(corner(b, c)); else own[c[4]] = [fin(b, c), HARD.includes(c[4]) ? null : rubble(b, c)]; const [x, z] = lairWorld(c[0], c[1]); St.solid(ctx, x, z, c[2], c[3], LAIR.y - 0.5); }
    crest(b); sanctuary(b, St); challengers(b); this.edge(ctx);
    const stones = WORDS.map((W) => { if (W.way) { const q = beside(W.way, W.off); return { ...W, x: q.x, z: q.z, yaw: Math.atan2(q.p.x - q.p.dx * 5 - q.x, q.p.z - q.p.dz * 5 - q.z) }; } const [x, z] = W.at ? lairWorld(...W.at) : round(...W.ring); return { ...W, x, z, yaw: W.at ? GY + W.yaw : inward(x, z) }; });
    this.words = inscribed(b, St, stones, 0x5f665f); g.add(this.words);
    const F = b.floor, hall = { s: { x: F.at[0], y: 0, z: F.at[1] }, rot: GY }; this.drawn = pictures(b, walls, new THREE.Matrix4().makeRotationY(GY + Math.PI / 2).setPosition(F.pebbles[0], F.y + 0.02, F.pebbles[1])); g.add(this.drawn);
    St.top(hall, -5.2, 5.2, -7.3, 7.3, F.y - 0.24); St.top(hall, -4.8, 4.8, -6.9, 6.9, F.y);   // (the hall's two steps, walked on)
    for (const [map, mat, reach, near] of [[b.big, MAT, 620, false], [b.small, MAT_SMALL, 178, true]]) for (const list of map.values()) {
      const m = new THREE.Mesh(b.merge(list, near), mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; if (near) m.userData.nearShadow = true; m.userData.reach = near ? Math.min(reach, Math.max(...list.map((p) => p.keep)) + 4) : reach; g.add(m); this.parts.push(m); }
    own.forEach(([stone, broken], i) => { const C = this.ground.cover[i], made = (map) => { const m = new THREE.Mesh(b.merge([...map.values()].flat(), false), MAT); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.userData.reach = 620; g.add(m); this.parts.push(m); return m; };
      C.mesh = made(stone); if (broken) { C.rubble = made(broken); C.rubble.visible = false; C.rubble.userData.off = true; } C.hits = 0; });   // (off: kept hidden by the cull below until the stone breaks)
    for (const [i, C] of this.ground.cover.entries()) C.hard = !own[i]?.[1];
    // the spring's water, a hoof's print of it
    { const P = b.pool, s = new THREE.Shape(); for (let k = 0; k <= 22; k++) { const a = (k / 22 - 0.5) * 5.2; s[k ? 'lineTo' : 'moveTo'](Math.sin(a) * 2.15, Math.cos(a) * 2.15); } for (let k = 22; k >= 0; k--) { const a = (k / 22 - 0.5) * 4.4; s.lineTo(Math.sin(a) * 0.85, Math.cos(a) * 0.85 - 0.25); }
      const m = this.pool = new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).rotateY(Math.PI), new THREE.MeshStandardMaterial({ color: 0x14383c, roughness: 0.35, envMapIntensity: 0.2, transparent: true, opacity: 0.86, side: THREE.DoubleSide })); m.position.set(P.x, P.y, P.z); m.rotation.y = P.yaw; m.receiveShadow = true; g.add(m); }
    // the flames: each a light of the pool's when you are near (lights.js), and heard (game.js fires); the great one's smoke stands over the
    // island's south by day as its light does by night
    const y0 = LAIR.y, eye = (s) => { const [x, z] = round(HEAD.a, HEAD.r), w = inward(x, z), [a, h, f] = HEAD.eye; return { x: x + Math.cos(w) * a * s + Math.sin(w) * f, z: z - Math.sin(w) * a * s + Math.cos(w) * f, y: y0 + HEAD.y + h, s: 0.6, tongues: 1, k: 14 }; }, on = ([u, v, s], level) => { const [x, z] = lairWorld(u, v); return { x, z, y: level ? y0 : heightAt(x, z), s, level, tongues: level ? 5 : 4 }; };
    const all = this.flames = [...VENTS.map((v) => on(v, true)), ...SLOPES.map((v) => on(v, false)), { ...on(MOTHER, false), tongues: 9, k: 70, d: 46 }, eye(-1), eye(1), ...b.lamps];
    this.fire = flames(all); over.add(this.fire); for (const q of all) { const p = new THREE.Vector3(q.x, q.y + 0.5 + q.s * 0.5, q.z); p.reach = 0.06 + 0.12 * Math.min(1.6, q.s); p.seed = fireSeed(q.x, q.z); p.k = q.k ?? 24 + 24 * q.s; p.d = q.d ?? 17 + 10 * q.s; St.lights.push(p); }
    const M = all[VENTS.length + SLOPES.length]; this.smoke = smoke([[M.x, M.y + 5, M.z]], new THREE.Vector3(M.x, M.y + 26, M.z), 40); g.add(this.smoke);
    this.props = b.props; this.b = null; this.tris = this.parts.reduce((s, m) => s + m.geometry.attributes.position.count / 3, 0); this.ms = performance.now() - t0;
  }
  // ---- the cover in the Chimera's fight (game/chimera-fight.js): a fin cracked by the goat's fire (it settles, leaning), broken by it
  // (its rubble in its place, its collider gone), and all of them stood up again as they were for the next fight
  crack(C) { if (C.hard || C.broken) return; C.hits = 1; const y = LAIR.y, a = C.lean = (C.lean ?? 0) + 0.06; C.mesh.matrix.makeTranslation(-C.x, -y, -C.z).premultiply(_m.makeRotationAxis(_ax.set(Math.cos(C.x + C.z), 0, Math.sin(C.x + C.z)), a)).premultiply(_m2.makeTranslation(C.x, y - 0.12, C.z)); C.mesh.matrixWorldNeedsUpdate = true; SHADOW.farDirty = true; }
  shatter(C, colliders) { if (C.hard || C.broken) return false; C.broken = true; C.hits = 2; C.mesh.visible = false; C.rubble.visible = true; C.mesh.userData.off = true; C.rubble.userData.off = false; C.solid ||= this.solidOf(C, colliders); if (C.solid) colliders.removeOne(C.solid); SHADOW.farDirty = true; return true; }
  mend(colliders) {
    for (const C of this.ground.cover) { if (C.hard) continue; C.solid ||= this.solidOf(C, colliders); if (C.broken && C.solid) colliders.addOne(C.solid); C.broken = false; C.hits = 0; C.lean = 0; C.mesh.visible = true; C.mesh.matrix.identity(); C.mesh.matrixWorldNeedsUpdate = true; C.rubble.visible = false; C.mesh.userData.off = false; C.rubble.userData.off = true; }
    SHADOW.farDirty = true;
  }
  solidOf(C, colliders) { for (const q of colliders.near(C.x, C.z, 1)) if (Math.abs(q.x - C.x) < 0.01 && Math.abs(q.z - C.z) < 0.01 && q.r === C.r) return q; return null; }
  // What the fight is held in: the scarp's foot all round, and the cleft's sides, left open between them
  edge(ctx) {
    for (let a = -180; a < 180; a += 2.3) { const r = footAt(a) + 1.25, u = Math.sin(a * DEG) * r, v = Math.cos(a * DEG) * r; if (v > 0 && Math.abs(u) < 8.6) continue; const [x, z] = lairWorld(u, v); this.St.solid(ctx, x, z, 1.3, 9, LAIR.y - 1); }
    for (const s of [-1, 1]) for (let v = 37.5; v < 66; v += 1.6) { const u = s * ((v < 48 ? 7.6 : lerp(7.6, 21, smooth(48, 76, v))) + 2.3), [x, z] = lairWorld(u, v); this.St.solid(ctx, x, z, 1.2, 12, heightAt(...lairWorld(0, v)) - 1); }
  }
  // the props drawn by square, by how far off they are; the flames from much further (by night they are a beacon)
  update(cam, t, dt) {
    const d = Math.hypot(LAIR.x - cam.x, LAIR.z - cam.z), U = FLAME_U; this.fire.visible = d < 1500; this.g.visible = d < 780; U.uRain.value += (Math.min(1, WEATHER.k.rain * 1.3) - U.uRain.value) * (dt === 0 ? 1 : Math.min(1, dt * 0.4)); U.uTime.value = t; U.uNight.value = Math.max(LIGHT.night, LIGHT.dusk * 0.6);
    if (!this.g.visible) return; this.words.visible = this.drawn.visible = this.pool.visible = d < 230; this.smoke.visible = true; smokeAir(t);
    for (const m of this.parts) { const s = m.geometry.boundingSphere; m.visible = !m.userData.off && Math.hypot(s.center.x - cam.x, s.center.z - cam.z) - s.radius < m.userData.reach; }
  }
}
