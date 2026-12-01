// The trial's buildings and landmarks, built from a small Greek kit: fluted Doric columns, stepped platforms,
// entablatures with triglyphs, pediments and tiled roofs, rubble walls and great boulders. Each site is merged into a
// few meshes, registers what blocks you, what you can stand on and what keeps the rain off, and offers interactions.
import * as THREE from 'three';
import { SITES, HILL } from './sites.js';
import { clearGrass } from './grass.js';
import { loadFBX } from '../assets.js';
import { CLIPS } from '../player/hero.js';
import { askLight } from '../render/lights.js';
import { heightAt, PEAK, CAVE_FORM, caveShade, routeAt } from './gen.js';
import { sunAt, TITLE_HOUR } from './sky.js';
import { caveRock, densityAt, rayRock, surfaceFrom, roofAt, STEP } from './cave.js';
import { rockGround } from './terrain.js';
import { groundDetail, SHADOW } from '../render/core.js';
import { dust, burst, addShake } from '../render/fx.js';
import { clamp, seeded } from '../util/math.js';
import { propGeo, propMat, leafMat } from './trees.js';
import { GMAT, amphora, pithos, bowl, jug, tripod, acroterion, antefixes, cartWheel, firewood, leaves, mist, dice } from './greek.js';
import { wettable } from './wetness.js';
import { stony } from './rock.js';
import { pixelate, pixelateAuto, pxPlain, pixelSprite } from '../render/pixel.js';
import { siteProp, sitePropAt, piece, pieceAt, hasPiece, chestParts } from './site-pack.js';
import { buildTown, buildSpot } from './town.js';
import { RIVER } from './river.js';
import { mergeGeometries } from '../../vendor/three/jsm/utils/BufferGeometryUtils.js';
import { ULTRA } from '../render/quality.js';

const rnd = (() => { let s = 77; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; })(), rr = (a, b) => a + rnd() * (b - a);
function canvasTex(draw, n = 512, rep = 1) { const c = document.createElement('canvas'); c.width = c.height = n; draw(c.getContext('2d'), n); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const marbleTex = canvasTex((g, n) => {
  g.fillStyle = '#e9e2d2'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 1400; i++) { const v = 200 + rnd() * 40; g.fillStyle = `rgba(${v},${v - 6},${v - 18},.25)`; g.beginPath(); g.arc(rnd() * n, rnd() * n, 2 + rnd() * 14, 0, 7); g.fill(); }
  for (let k = 0; k < 9; k++) { g.strokeStyle = `rgba(130,120,105,${0.12 + rnd() * 0.15})`; g.lineWidth = 0.6 + rnd() * 1.4; g.beginPath(); let x = rnd() * n, y = 0; g.moveTo(x, y); while (y < n) { x += rr(-14, 14); y += rr(8, 20); g.lineTo(x, y); } g.stroke(); }
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(110,100,80,${rnd() * 0.08})`; g.fillRect(rnd() * n, rnd() * n, rr(1, 3), rr(1, 3)); }
});
// worn flagstones: irregular slabs in dusty greys with dark joints and a little moss
const flagTex = canvasTex((g, n) => {
  let fs = 99; const fr = () => ((fs = (fs * 16807) % 2147483647) - 1) / 2147483646;   // its own dice (the shared ones lay out the sites)
  g.fillStyle = '#4a443a'; g.fillRect(0, 0, n, n); const rows = 4;
  for (let r = 0; r < rows; r++) { const h = n / rows; let x = -fr() * 60; while (x < n) { const w = 90 + fr() * 80, v = 120 + fr() * 45; g.fillStyle = `rgb(${v},${v - 6},${v - 16})`; g.fillRect(x + 3, r * h + 3, w - 6, h - 6);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(70,62,50,${fr() * 0.18})`; g.beginPath(); g.arc(x + fr() * w, r * h + fr() * h, 1 + fr() * 5, 0, 7); g.fill(); }
    if (fr() < 0.3) { g.fillStyle = 'rgba(80,100,50,.25)'; g.beginPath(); g.arc(x + fr() * w, r * h + fr() * h, 6 + fr() * 16, 0, 7); g.fill(); } x += w; } }
});
// the temple's precinct: big worn slabs of pale marble in courses of different lengths, fine joints, faint veins, darker
// where feet have worn them and a little lichen in the corners (its own dice, as above)
const pavingTex = canvasTex((g, n) => {
  let ps = 7; const pr = () => ((ps = (ps * 16807) % 2147483647) - 1) / 2147483646;
  g.fillStyle = '#7d766a'; g.fillRect(0, 0, n, n); const rows = 4, h = n / rows;
  for (let r = 0; r < rows; r++) { let x = -pr() * 120; while (x < n) { const w = 110 + pr() * 150, v = 196 + pr() * 34;
    for (const dx of [0, -n, n]) { g.fillStyle = `rgb(${v},${v - 5},${v - 15})`; g.fillRect(x + dx + 2, r * h + 2, w - 4, h - 4); }
    for (let i = 0; i < 26; i++) { const t = pr() < 0.6; g.fillStyle = t ? `rgba(150,140,122,${pr() * 0.16})` : `rgba(255,252,240,${pr() * 0.12})`; g.beginPath(); g.arc(x + pr() * w, r * h + pr() * h, 3 + pr() * 18, 0, 7); g.fill(); }
    g.strokeStyle = `rgba(120,110,95,${0.1 + pr() * 0.12})`; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x + pr() * w, r * h); g.bezierCurveTo(x + pr() * w, r * h + h * 0.3, x + pr() * w, r * h + h * 0.7, x + pr() * w, r * h + h); g.stroke();
    if (pr() < 0.25) { g.fillStyle = 'rgba(96,108,70,.22)'; g.beginPath(); g.arc(x + (pr() < 0.5 ? 6 : w - 6), r * h + (pr() < 0.5 ? 6 : h - 6), 4 + pr() * 9, 0, 7); g.fill(); }
    x += w; } }
});
const stoneTex = canvasTex((g, n) => {
  g.fillStyle = '#6e665a'; g.fillRect(0, 0, n, n);
  const rows = 8; for (let r = 0; r < rows; r++) { const h = n / rows; let x = (r % 2) * rr(20, 50) - 40; while (x < n) { const w = rr(60, 130), v = 105 + rnd() * 55; g.fillStyle = `rgb(${v},${v - 8},${v - 22})`; g.fillRect(x + 2, r * h + 2, w - 4, h - 4);
    for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(80,70,55,${rnd() * 0.15})`; g.fillRect(x + rnd() * w, r * h + rnd() * h, 2, 2); } x += w; } }
  g.strokeStyle = 'rgba(60,52,40,.55)'; g.lineWidth = 2; for (let r = 0; r <= rows; r++) { g.beginPath(); g.moveTo(0, (r * n) / rows); g.lineTo(n, (r * n) / rows); g.stroke(); }
});
const mossTex = canvasTex((g, n) => { g.fillStyle = '#5e6052'; g.fillRect(0, 0, n, n); for (let i = 0; i < 500; i++) { const gr = rnd() < 0.35; g.fillStyle = gr ? `rgba(${70 + rnd() * 20},${92 + rnd() * 25},${48},.22)` : `rgba(${80 + rnd() * 25},${78 + rnd() * 20},${66},.2)`; g.beginPath(); g.arc(rnd() * n, rnd() * n, 6 + rnd() * 26, 0, 7); g.fill(); } for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(30,28,22,.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(rnd() * n, rnd() * n); g.lineTo(rnd() * n, rnd() * n); g.stroke(); } });
const tileTex = canvasTex((g, n) => { g.fillStyle = '#9a4a2a'; g.fillRect(0, 0, n, n); const rows = 10, cols = 8; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const v = 0.85 + rnd() * 0.3, x = c * n / cols + (r % 2) * n / cols / 2, y = r * n / rows; g.fillStyle = `rgb(${170 * v},${84 * v},${48 * v})`; g.beginPath(); g.ellipse(x, y + n / rows * 0.55, n / cols * 0.48, n / rows * 0.62, 0, 0, Math.PI); g.fill(); g.strokeStyle = 'rgba(60,25,12,.45)'; g.stroke(); } });
const friezeTex = canvasTex((g, n) => {   // triglyphs and painted metopes
  g.fillStyle = '#d9cfb8'; g.fillRect(0, 0, n, n / 2);
  for (let i = 0; i < 4; i++) { const x = i * n / 4; g.fillStyle = '#2e4a6a'; g.fillRect(x, 0, n / 10, n / 2); g.fillStyle = 'rgba(0,0,0,.35)'; for (const k of [0.25, 0.55]) g.fillRect(x + (n / 10) * k, 0, 4, n / 2);
    g.fillStyle = '#a8401f'; g.beginPath(); g.arc(x + n / 10 + (n / 4 - n / 10) / 2, n / 4, n / 14, 0, 7); g.fill(); g.strokeStyle = '#211610'; g.lineWidth = 3; g.stroke(); }
}, 512);
friezeTex.repeat.set(1, 2);
// A flame: a teardrop, white-hot at its heart, orange at its edges, fading out at the tip and the sides, drawn on three
// crossed cards (fire() turns and stretches them as it flickers): reads as fire from any side, at six triangles a fire
function flameTex() {
  const W = 64, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), im = g.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = Math.abs(x / (W - 1) - 0.5) * 2, v = 1 - y / (H - 1), w = 0.92 * Math.pow(v < 0.28 ? Math.sqrt(v / 0.28) : (1 - v) / 0.72, 0.85), d = w > 0 ? u / w : 9;
    const a = Math.pow(Math.max(0, 1 - d), 1.4) * Math.min(1, (1 - v) * 3), h = Math.min(1, d * 1.1 + v * 0.7), i = (y * W + x) * 4;
    im.data.set([255, Math.round(245 - 125 * h), Math.round(205 - 180 * h), Math.round(a * 255)], i);
  }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const FLAME_GEO = (() => { const parts = [0, 1, 2].map((k) => new THREE.PlaneGeometry(0.62, 0.95).translate(0, 0.42, 0).rotateY((k * Math.PI) / 3)), out = new THREE.BufferGeometry();
  for (const a of ['position', 'normal', 'uv']) { const n = parts[0].attributes[a].itemSize, arr = new Float32Array(parts.length * parts[0].attributes[a].count * n); parts.forEach((q, j) => arr.set(q.attributes[a].array, j * q.attributes[a].array.length)); out.setAttribute(a, new THREE.BufferAttribute(arr, n)); }
  const idx = []; parts.forEach((q, j) => q.index.array.forEach((i) => idx.push(i + j * q.attributes.position.count))); out.setIndex(idx); return out; })();
// An Italian cypress, the tree of the Greek sanctuaries (the packs have none: their "cypress" is a spreading pine): a dark
// spire of foliage, widest a quarter of the way up and a little lumpy, on a short trunk, about 11 m tall; vertex-coloured
// (dark: our light brightens vertex colours a lot), cut into facets like the packs' trees, drawn instanced (cypresses())
const CYPRESS = (() => {
  const H = 11, R = 1.15, N = 16, f = (t) => Math.pow(Math.sin(Math.PI * Math.min(1, t / 0.28) / 2), 0.55) * Math.pow(1 - t, 0.85), top = Math.max(...Array.from({ length: N + 1 }, (_, i) => f(i / N)));
  const crown = new THREE.LatheGeometry(Array.from({ length: N + 1 }, (_, i) => new THREE.Vector2((R * f(i / N)) / top, 0.7 + (i / N) * (H - 0.7))), 9).toNonIndexed(), trunk = new THREE.CylinderGeometry(0.15, 0.24, 1.3, 6).translate(0, 0.45, 0).toNonIndexed();
  const p = crown.attributes.position;   // (the bumps depend only on where a corner is, so the faces sharing it stay joined)
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + 0.14 * Math.sin(x * 3.1 + y * 1.7) * Math.cos(z * 2.9 - y * 1.3) + 0.07 * Math.sin(y * 5.3 + x * 4 + z * 2.2); p.setXYZ(i, x * n, y, z * n); }
  const parts = [[crown, (y, h) => { const k = (0.62 + 0.38 * (y / H)) * (0.86 + 0.28 * h); return [0.026 * k, 0.05 * k, 0.03 * k]; }], [trunk, () => [0.06, 0.042, 0.03]]];
  for (const [g, col] of parts) { const q = g.attributes.position, c = new Float32Array(q.count * 3); for (let i = 0; i < q.count; i += 3) { const y = (q.getY(i) + q.getY(i + 1) + q.getY(i + 2)) / 3, h = Math.abs(Math.sin(q.getX(i) * 12.9 + y * 78.2 + q.getZ(i) * 37.7) * 43758.5) % 1; for (let k = 0; k < 3; k++) c.set(col(y, h), (i + k) * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); g.computeVertexNormals(); }
  const out = new THREE.BufferGeometry(); for (const a of ['position', 'normal', 'color']) { const A = parts.map(([g]) => g.attributes[a].array), arr = new Float32Array(A[0].length + A[1].length); arr.set(A[0]); arr.set(A[1], A[0].length); out.setAttribute(a, new THREE.BufferAttribute(arr, 3)); }
  out.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(out.attributes.position.count * 2), 2)); return out;
})();
export const SMAT = {
  marble: new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.72, color: 0xc8c0b1, envMapIntensity: 0.45 }),   // (no brighter or shinier: it burned out white and mirrored the sky)
  ivory: new THREE.MeshStandardMaterial({ color: 0xe6d3ad, roughness: 0.42, emissive: 0x1c140a }),
  stone: new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.95, color: 0xd8ccb8 }),
  moss: new THREE.MeshStandardMaterial({ map: mossTex, roughness: 1 }),
  tile: new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.85 }),
  frieze: new THREE.MeshStandardMaterial({ map: friezeTex, roughness: 0.7 }),
  bronze: new THREE.MeshStandardMaterial({ color: 0xb08040, roughness: 0.35, metalness: 0.8 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x3e3a34, roughness: 0.95, flatShading: true }),
  rock: new THREE.MeshStandardMaterial({ color: 0x7a7164, roughness: 0.95, flatShading: true, envMapIntensity: 0.5 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x6e5238, roughness: 0.9 }),
  plaster: new THREE.MeshStandardMaterial({ color: 0xd8cbb0, roughness: 0.95, map: mossTex }),
  flame: new THREE.MeshBasicMaterial({ map: flameTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }),   // (on fire()'s crossed cards; one pass, as light added up needs no back-then-front order: three draws a see-through two-sided mesh twice, and looked its program up again for each)
  glyph: new THREE.MeshStandardMaterial({ color: 0xffe7a0, emissive: 0xffc860, emissiveIntensity: 1.6, transparent: true, opacity: 0.9 }),
  flags: new THREE.MeshStandardMaterial({ map: flagTex, roughness: 0.95, color: 0xb9ab96 }),
  bone: new THREE.MeshStandardMaterial({ color: 0xd9cfb4, roughness: 0.75 }),
  crag: new THREE.MeshStandardMaterial({ color: 0x80725f, roughness: 0.92, flatShading: true, envMapIntensity: 0.5 }),   // (the title's crag on the summit, summitLedge: the boulders' stone, a touch warmer, at the hero's grain)
  paving: new THREE.MeshStandardMaterial({ map: pavingTex, roughness: 0.78, color: 0xbab3a6, envMapIntensity: 0.4 }),   // (a shade under the walls' marble: a whole plaza of it in the sun)
  // a Giant's cave: the stone dripped down from its roof (dark: it hangs in the dark), his supper, his hides and straw,
  // the roots over its mouth
  // (the sky's reflections taken down on all of them: they stand in the dark; the mushrooms glow faintly)
  drip: new THREE.MeshStandardMaterial({ color: 0x6a625a, roughness: 0.8, flatShading: true, envMapIntensity: 0.3 }),
  grit: new THREE.MeshStandardMaterial({ color: 0x48423c, roughness: 0.9, flatShading: true, envMapIntensity: 0.2 }),
  caveWood: new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 0.9, envMapIntensity: 0.15 }),
  meat: new THREE.MeshStandardMaterial({ color: 0x5a2c18, roughness: 0.6, envMapIntensity: 0.2 }),
  hide: new THREE.MeshStandardMaterial({ color: 0x5a4330, roughness: 1, flatShading: true, envMapIntensity: 0.15 }),
  hide2: new THREE.MeshStandardMaterial({ color: 0x6e6252, roughness: 1, flatShading: true, envMapIntensity: 0.15 }),
  hide3: new THREE.MeshStandardMaterial({ color: 0x3e3129, roughness: 1, flatShading: true, envMapIntensity: 0.15 }),
  straw: new THREE.MeshStandardMaterial({ color: 0x7a6640, roughness: 1, flatShading: true, envMapIntensity: 0.15 }),
  root: new THREE.MeshStandardMaterial({ color: 0x3b2e22, roughness: 0.95 }),
  glowCap: new THREE.MeshStandardMaterial({ color: 0xbfe6d6, emissive: 0x4cc8a8, emissiveIntensity: 0.8, roughness: 0.6 }),
};
for (const [k, o] of Object.entries({ marble: [0.72, 0.28], paving: [0.7, 0.3], stone: [0.66, 0.28], moss: [0.7, 0.45], tile: [0.68, 0.3], frieze: [0.72, 0.3], dark: [0.68, 0.3], rock: [0.66, 0.26], crag: [0.66, 0.26], wood: [0.62, 0.32], plaster: [0.72, 0.35], flags: [0.66, 0.26], bone: [0.75, 0.35] })) wettable(SMAT[k], { dark: o[0], gloss: o[1] });   // (wetness.js)
for (const k of ['rock', 'dark']) stony(SMAT[k], { wet: false });
stony(SMAT.crag, { wet: false, fine: 2.5 });   // (the boulders and cairns in the island's stone, as the streamed rocks are: rock.js)
// the rest in texels as the trunks are (render/pixel.js), each its look (and whatever else a site is made of, mergeByMat)
for (const [k, look] of Object.entries({ marble: 'stone', ivory: 'grain', stone: 'stone', moss: 'stone', tile: 'grain', frieze: 'grain', bronze: 'metal', wood: 'wood', plaster: 'grain', flame: 'flame', flags: 'stone', bone: 'grain',
  paving: 'stone', drip: 'stone', grit: 'stone', caveWood: 'wood', meat: 'hide', hide: 'hide', hide2: 'hide', hide3: 'hide', straw: 'wood', root: 'wood' })) pixelate(SMAT[k], look);
// the water of Olympos's spring (mtnSpot): clear, dark and glossy over the basin's stone
const SPRING = new THREE.MeshStandardMaterial({ color: 0x2c4a52, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.82, envMapIntensity: 0.9 });
const _nav = new THREE.Vector3(), _tip = new THREE.Vector3();
// the bones of the beasts' meals (other packs' models, site-pack.js), and the pack's pieces grown over with moss (the shrine's)
const BONES = ['all/pnb-swamp-marshland/sm-prop-bone-pile-01', 'all/pnb-swamp-marshland/sm-prop-bone-ribcage-01', 'all/pnb-swamp-marshland/sm-prop-bone-pile-02', 'all/pnb-swamp-marshland/sm-prop-bone-skull-01'];
// the pieces a Giant's cave takes from the packs (site-pack.js loads them): his fire, the bones of big beasts, skulls
const CAVE_PK = { fire: 'all/polygonnature/sm-prop-campfire-01', bones: 'all/pnb-arid-desert/sm-prop-bones-01', bones2: 'all/pnb-arid-desert/sm-prop-bones-04', skull: 'all/polygonnature/sm-prop-skull-01', skull2: 'all/polygongeneric/sm-gen-prop-skull-01' };
const MOSSY = new Map(), mossy = (m) => { if (!MOSSY.has(m)) MOSSY.set(m, pixelate(wettable(new THREE.MeshStandardMaterial({ map: m.map, color: 0x7d8a6a, roughness: 0.95 }), { dark: 0.7, gloss: 0.4 }), 'stone')); return MOSSY.get(m); };
// the Ancient Empire kit's grid, its storey, and how far one of its tiled roof panels rises over a bay (the old houses)
const BAY = 2.5, STOREY = 3, PITCH = 0.75;
// how far off each kind of site is drawn: the landmarks you find your way by far out under the mist, the minor sites
// (the farmhouse, the olive markers, the caves) only a little way beyond it. On Ultra (render/quality.js) the mist lies
// twice as far out, and so does where the minor sites go; the landmarks a little further than they already were.
// the title's crag on the summit (summitLedge): how far its top stands over the dome behind it and how far out its middle
// is from the top's edge (metres), its size and turn; and its shoulder's: how far to the side, its size and turn
// the ruin on the top (summitTop): how far its middle is from the top's middle, its platform's width and depth, and how
// far behind it the ridge of rock stands, and how far in front of it the character creator puts the hero (metres)
const RUIN = { r: 10, w: 9, d: 5, back: 8.5, view: 4.5 };
const LEDGE = { rise: 1.2, out: 1.6, size: 0.55, turn: 0, side: 3.2, size2: 0.5, turn2: 1.9 };
const VIEW_R = Object.fromEntries(Object.entries({ temple: 1700, labyrinth: 1400, chimera: 1200, house: 220, peak: 600, olive: 220, cave: 220, town: 650, spot: 260, mtn: 300 })
  .map(([k, r]) => [k, ULTRA ? Math.round(r * (r < 700 ? 1.8 : 1.25)) : r]));
// The pack's temple is converted at half the demo scene's size (tools/assets/manifest.json plTemple) and stood here TK
// times as big; its plan (templeHall) is written at the converted size and grown by this. At 2.25 it is near the real
// thing, a little larger, as games make their landmarks: its platform 44 × 57 m (the Parthenon's 31 × 70, Zeus's
// temple at Olympia 28 × 64), its outer columns 13 m (theirs 10.4-10.5 m), seven times the hero's 1.9 m; the cella's
// door 5.6 × 10.3 m (the Parthenon's about 4.9 × 10, five times a man), Zeus 9 m in a hall 12 m high (Olympia's sat
// 12.4 m under his roof). Level designers grow a third-person world's spaces 1.3-2 times for the camera's sake; here
// only the building grows: the tables, jars and braziers inside keep the size of things made for people (FK).
// Sources: worldhistory.org/parthenon; en.wikipedia.org/wiki/Temple_of_Zeus,_Olympia; gamesradar.com, "Why are the
// doors so big in video games?"; at 1.5 (Patch 16) players found it too small beside the hero and the house across the meadow.
const TK = 2.25, FK = 1.5;

// ---- kit: every helper pushes [geometry, material] onto a list in site-local coordinates
const uvBox = (w, h, d, s = 1 / 3) => { const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, nn = g.attributes.normal; for (let i = 0; i < uv.count; i++) { const ax = Math.abs(nn.getX(i)), ay = Math.abs(nn.getY(i)); uv.setXY(i, uv.getX(i) * (ax > 0.5 ? d : w) * s, uv.getY(i) * (ay > 0.5 ? d : h) * s); } return g; };
function column(P, x, y, z, h, r, mat = SMAT.marble, broken = 0) {
  if (!broken && mat === SMAT.marble) { const pk = siteProp('column', h, r * 2.5); if (pk) { P.push([pk[0].translate(x, y, z), pk[1]]); return; } }   // (the pack's marble column: site-pack.js)
  const ch = broken ? h * broken : h - r * 1.1, g = new THREE.CylinderGeometry(r * 0.82, r, ch, 20, 6, false), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), f = 1 - 0.06 * Math.pow(Math.abs(Math.cos(a * 10)), 0.6), yy = p.getY(i) / ch + 0.5, ent = 1 + Math.sin(yy * Math.PI) * 0.04; p.setX(i, p.getX(i) * f * ent); p.setZ(i, p.getZ(i) * f * ent); if (broken && yy > 0.95) p.setY(i, p.getY(i) - rnd() * r * 0.8); }
  g.computeVertexNormals(); g.translate(x, y + ch / 2, z); P.push([g, mat]);
  if (!broken) { P.push([new THREE.CylinderGeometry(r * 1.15, r * 0.84, r * 0.45, 20).translate(x, y + ch + r * 0.22, z), mat]); P.push([uvBox(r * 2.5, r * 0.4, r * 2.5).translate(x, y + ch + r * 0.65, z), mat]); }
}
function steps(P, w, d, n, sh, y0 = 0, mat = SMAT.marble) { for (let i = 0; i < n; i++) { const k = (n - i) * 0.6; P.push([uvBox(w + k * 2, sh, d + k * 2).translate(0, y0 + i * sh + sh / 2, 0), mat]); } return y0 + n * sh; }
function pediment(P, w, h, z, y, d = 0.6, mat = SMAT.marble) { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3); g.translate(0, y, z - d / 2); P.push([g, mat]); }
function gableRoof(P, w, len, rise, y, mat = SMAT.tile) {   // two sloped slabs meeting at a ridge along z
  const run = w / 2, sl = Math.hypot(run, rise), a = Math.atan2(rise, run);
  for (const s of [-1, 1]) { const g = uvBox(sl + 0.5, 0.25, len, 1 / 3).translate(s * (sl / 2 + 0.05), 0, 0).rotateZ(-s * a).translate(0, y + rise + 0.12, 0); P.push([g, mat]); }   // from the ridge down past the eaves
  P.push([new THREE.CylinderGeometry(0.22, 0.22, len + 0.2, 8).rotateX(Math.PI / 2).translate(0, y + rise + 0.2, 0), mat]);
}
function rubble(P, x0, z0, x1, z1, h, mat = SMAT.stone, ruin = 0, r2 = rr) {   // a dry-stone wall from block courses, optionally broken (r2: dice)
  const len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(z1 - z0, x1 - x0), n = Math.ceil(len / 0.9);
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, hh = ruin ? h * (1 - ruin * Math.abs(Math.sin(t * 7 + x0))) * r2(0.6, 1) : h; if (hh < 0.3) continue;
    const g = uvBox(len / n + 0.02, hh, 0.75, 1 / 2).rotateY(-a).translate(x0 + (x1 - x0) * t, hh / 2, z0 + (z1 - z0) * t); P.push([g, mat]); }
}
// a farmhouse wall: a dry-stone footing, whitewashed plaster above (ruin: a broken, uneven top)
function plasterWall(P, x0, z0, x1, z1, h, ruin = 0, seed = 1) {
  rubble(P, x0, z0, x1, z1, 0.65, SMAT.stone);
  const len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(z1 - z0, x1 - x0), r = dice(seed * 13 + 1);
  if (!ruin) { P.push([uvBox(len, h - 0.65, 0.62).rotateY(-a).translate((x0 + x1) / 2, 0.65 + (h - 0.65) / 2, (z0 + z1) / 2), GMAT.whitewash]); return; }
  const n = Math.max(1, Math.round(len / 0.75));
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, hh = (h - 0.65) * (1 - ruin * Math.abs(Math.sin(t * 5 + seed))) * (0.75 + r() * 0.25); if (hh < 0.15) continue;
    P.push([uvBox(len / n + 0.01, hh, 0.62 - (i % 2) * 0.004).rotateY(-a).translate(x0 + (x1 - x0) * t, 0.65 + hh / 2, z0 + (z1 - z0) * t), GMAT.whitewash]); }
}
// a stalactite or stalagmite, L long, r across at its root (at the origin, its point up), lumpy and a little bent: the
// bumps depend only on where a vertex is, as the boulders' do, so the faces stay joined
function drip(L, r, k) {
  const g = new THREE.CylinderGeometry(r * 0.16, r, L, 7, 5).translate(0, L / 2, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 1 + 0.28 * Math.sin(y * 9 + k) + 0.18 * Math.sin(x * 23 + z * 17 + k), b = (y / L) ** 2 * L * 0.12; p.setXYZ(i, x * f + Math.sin(k) * b, y, z * f + Math.cos(k) * b); }
  g.computeVertexNormals(); return g;
}
function boulder(P, x, y, z, s, mat = SMAT.rock, sx = 1, sy = 1, sz = 1) {
  // the bumps depend only on where a vertex is, so every face sharing a corner moves it the same way and the rock stays whole
  // (a random nudge per vertex tore the faces apart into shards with the sky showing through)
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const h = Math.sin(v.x * 12.99 + v.y * 78.23 + v.z * 37.72 + x * 3.1) * 43758.55, f = 0.75 + 0.35 * Math.sin(v.x * 3.1 + x) * Math.cos(v.y * 2.7 + z) + (h - Math.floor(h) - 0.5) * 0.1; p.setXYZ(i, v.x * f * sx, v.y * f * sy, v.z * f * sz); }
  g.computeVertexNormals(); g.scale(s, s, s).translate(x, y, z); P.push([g, mat]);
}
// (stores: the props worth searching among them, Structures.stash: where each one's triangles went is kept, so it can be
// emptied in place)
function mergeByMat(P, stores = []) {
  const mine = new Map(); for (const st of stores) for (const g of st.geos) mine.set(g, st);
  const by = new Map(); for (const [g, m] of P) { pixelateAuto(m);   // (in texels, render/pixel.js: the props made on the spot get the plain look)
    const gg = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(gg.attributes)) if (!['position', 'normal', 'uv'].includes(k)) gg.deleteAttribute(k); if (!gg.attributes.uv) gg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(gg.attributes.position.count * 2), 2)); (by.get(m) || by.set(m, []).get(m)).push(gg); if (mine.has(g)) mine.set(gg, mine.get(g)); }
  const out = []; for (const [m, gs] of by) { let total = 0; for (const g of gs) total += g.attributes.position.count; const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2), runs = []; let o = 0;
    for (const g of gs) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); uv.set(g.attributes.uv.array, o * 2); const st = mine.get(g); if (st) { const q = { o, n: g.attributes.position.count }; (st.ranges ||= []).push(q); runs.push(q); } o += g.attributes.position.count; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; out.push(mesh); for (const q of runs) q.mesh = mesh; }
  return out;
}

// ---- Far versions of the big sites (perf review, 20 Nov: from inside the forest the temple and the labyrinth, a kilometre
// off behind the woods and the mist, were 172 draws and half a million triangles). Past FAR_SITE a site's standing parts
// are drawn merged, one mesh for each look (material, or materials alike in every way that shows) and shadow, from what
// stood when it was made: the same shapes, so it looks the same and casts the same shadow, in a dozen draws or so where
// there were up to a hundred. Pieces too small to cover a pixel or two there (under PX_R across) are left out; the fires,
// the glows and whatever moves (the statues, the instanced columns, already one draw each) stay as they are. Its
// shapes are only on the card: nothing aims at or walks on it (the near meshes stay for that, hidden), so its copies in
// memory are let go once sent.
const FAR_SITE = ULTRA ? 450 : 350, PX_R = 0.4, PX_K = 1 / 600, FAR_MIN = 8;   // (PX_K: a merged part whose radius is under this share of its distance is about two pixels across at 720p, four at 1440p)
const plainMat = (m) => m.onBeforeCompile === THREE.Material.prototype.onBeforeCompile || pxPlain(m);
const matKey = (m) => (plainMat(m) ? [pxPlain(m), m.type, m.map?.uuid, m.normalMap?.uuid, m.color?.getHex(), m.emissive?.getHex(), m.emissiveIntensity, m.roughness, m.metalness, m.vertexColors, m.side, m.alphaTest, m.flatShading, m.fog].join('|') : m.uuid);
function farVersion(grp) {
  grp.updateMatrixWorld(true);   // (before its inverse is taken: a site made in the same frame hasn't been placed yet)
  const by = new Map(), from = [], todo = [], inv = new THREE.Matrix4().copy(grp.matrixWorld).invert(), seen = (o) => { for (let p = o; p && p !== grp; p = p.parent) if (!p.visible) return false; return true; };
  // (first what goes in and how it groups: a site whose every piece has a look of its own, the temple's each with its own
  // picture, would gain nothing for the copy, and is left as it is)
  grp.traverse((m) => {
    if (!m.isMesh || m.isInstancedMesh || m.isSkinnedMesh || !seen(m) || m.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) return;
    const mats = [].concat(m.material), geo = m.geometry; if (mats.some((x) => x.transparent || x.userData.decal)) return;
    geo.boundingSphere || geo.computeBoundingSphere(); if (geo.boundingSphere.radius * m.matrixWorld.getMaxScaleOnAxis() < PX_R) { from.push(m); return; }   // (too small to see there: just hidden)
    // (one part for each material it has: one with several is taken apart by its groups)
    const parts = (Array.isArray(m.material) ? geo.groups.map((gr) => [gr, mats[gr.materialIndex]]) : [[null, m.material]]).map(([gr, mt]) => ({ gr, mt, want: ['position', 'normal', ...(mt.map || mt.normalMap ? ['uv'] : []), ...(mt.vertexColors ? ['color'] : [])] }));
    if (!parts.every((q) => q.want.every((n) => geo.attributes[n]))) return;   // (something unlike the rest: left as it is)
    for (const q of parts) q.key = matKey(q.mt) + '|' + q.want.join() + '|' + m.castShadow + m.receiveShadow;
    from.push(m); todo.push([m, parts]); for (const q of parts) by.set(q.key, null);
  });
  if (from.length < FAR_MIN || by.size > todo.length * 0.6) { grp.userData.far = null; return; }
  const mm = new THREE.Matrix4();
  for (const [m, parts] of todo) {
    const geo = m.geometry, flat = parts[0].gr ? geo.toNonIndexed() : null, src = flat || geo; mm.multiplyMatrices(inv, m.matrixWorld);
    for (const { gr, mt, want, key } of parts) {
      const g = new THREE.BufferGeometry(), i0 = gr ? gr.start : 0, cnt = gr ? gr.count : src.attributes.position.count;
      for (const n of want) { const a = src.attributes[n], k = a.itemSize; let f;
        if (!a.isInterleavedBufferAttribute && !a.normalized && a.array instanceof Float32Array) f = a.array.slice(i0 * k, (i0 + cnt) * k);   // (most: a plain copy)
        else { f = new Float32Array(cnt * k); for (let i = 0; i < cnt; i++) for (let c = 0; c < k; c++) f[i * k + c] = a.getComponent(i0 + i, c); }
        g.setAttribute(n, new THREE.BufferAttribute(f, k)); }
      const ix = !gr && geo.index ? Uint32Array.from(geo.index.array) : new Uint32Array(cnt); if (gr || !geo.index) for (let i = 0; i < cnt; i++) ix[i] = i;
      g.setIndex(new THREE.BufferAttribute(ix, 1)); g.applyMatrix4(mm);
      (by.get(key) || by.set(key, { mt, cast: m.castShadow, recv: m.receiveShadow, gs: [] }).get(key)).gs.push(g);
    }
  }
  const group = new THREE.Group(); group.visible = false;
  for (const { mt, cast, recv, gs } of by.values()) {
    const g = mergeGeometries(gs); for (const x of gs) x.dispose(); if (!g) continue; g.computeBoundingSphere(); g.computeBoundingBox();
    for (const a of [...Object.values(g.attributes), g.index]) a.onUpload(function () { this.array = null; });   // (on the card only, see above)
    const mesh = new THREE.Mesh(g, mt); mesh.castShadow = cast; mesh.receiveShadow = recv; mesh.raycast = () => {}; mesh.userData.r = g.boundingSphere.radius; group.add(mesh);
  }
  grp.add(group); grp.userData.far = { group, from, on: false };
}

// ---- a marble statue of Zeus: the hero's rigged figure, posed and dressed in marble, a gilded bolt in hand
async function statue(group, x, y, z, s, rot, o = {}) {
  const obj = await loadFBX('hero_rig'); const size = new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3()); obj.scale.setScalar((1.95 / size.y) * s);
  obj.traverse((m) => { if (m.isMesh) { m.material = o.mat || SMAT.marble; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; } });
  const wait = () => new Promise((res) => { const f = () => (CLIPS.bowDraw.ready ? res() : setTimeout(f, 300)); f(); }); await wait();
  const mixer = new THREE.AnimationMixer(obj), a = mixer.clipAction(CLIPS.bowDraw.clip); a.play(); a.time = CLIPS.bowDraw.dur * (o.pose ?? 0.15); mixer.update(0);   // a raised, commanding stance (other poses for the votive figures)
  obj.position.set(x, y, z); obj.rotation.y = rot; group.add(obj);
  let hand = null; obj.traverse((o) => { if (o.name === 'mixamorigRightHand') hand = o; });
  if (hand && o.bolt !== false) { const bolt = new THREE.Mesh(new THREE.CylinderGeometry(3, 1, 60, 5).translate(0, 30, 0), new THREE.MeshStandardMaterial({ color: 0xffd060, emissive: 0xffa020, emissiveIntensity: 1.2, metalness: 0.6, roughness: 0.3 })); bolt.rotation.z = -1.2; bolt.position.set(0, 8, 3); hand.add(bolt); }
}

// ---- the light over an offering stand while its boss's head is carried (trial.js shows it, update() moves it): a soft
// column of gold rising from the tray, high enough to stand over the temple's roof from across the meadow (a strip turned
// to face the camera), a ring pulsing out over the ground round the stand, and sparks drifting up. Kept out of the site's
// group (it would count in the mist's ceiling, tallestNear), at p, the stand's foot in the world, turned rot.
const beamTex = (() => { const W = 32, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), im = g.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const up = 1 - y / H, a = Math.exp(-((x / (W - 1) - 0.5) ** 2) / 0.045) * (up < 0.14 ? 0.35 + 0.65 * (up / 0.14) : Math.pow((1 - up) / 0.86, 1.3)) * Math.min(1, up / 0.02), i = (y * W + x) * 4; im.data.set([255, 236, 170, Math.round(a * 255)], i); }   // (gentler at its foot, brightest a few metres up)
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const glow = (o) => ({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true, fog: false, ...o });   // (one pass: added light needs no order)
const sparkMat = new THREE.PointsMaterial(glow({ color: 0xffe9a0, size: 0.16, side: THREE.FrontSide }));
const SPARKS = 40;
function beacon(scene, p, rot) {
  const b = new THREE.Group(); b.position.copy(p); b.rotation.y = rot; b.visible = false; scene.add(b);
  const col = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 34).translate(0, 17 + 1.6, 0), new THREE.MeshBasicMaterial(glow({ map: beamTex, color: 0xfff0b8 })));
  col.add(new THREE.Mesh(new THREE.PlaneGeometry(10, 34).translate(0, 17 + 1.6, -0.05), new THREE.MeshBasicMaterial(glow({ map: beamTex, color: 0xffd860, opacity: 0.22 }))));   // (and a wide, faint halo)
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.88, 1.0, 48).rotateX(-Math.PI / 2).translate(0, 0.06, 0), new THREE.MeshBasicMaterial(glow({ color: 0xffc860 })));
  const sp = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3)), sparkMat);
  for (const o of [col, ring, sp]) { o.frustumCulled = false; o.renderOrder = 5; b.add(o); }
  b.userData = { col, ring, sp }; return b;
}
function moveBeacon(b, t, cam) {
  const { col, ring, sp } = b.userData, k = (t * 0.55) % 1; ring.scale.setScalar(1 + k * 1.8); ring.material.opacity = (1 - k) * 0.85;
  if (cam) col.rotation.y = Math.atan2(cam.x - b.position.x, cam.z - b.position.z) - b.rotation.y; col.material.opacity = 0.75 + 0.2 * Math.sin(t * 2.4);
  const p = sp.geometry.attributes.position; for (let i = 0; i < SPARKS; i++) { const f = (t * 0.22 + i / SPARKS) % 1, a = i * 2.4 + t * (0.6 + (i % 3) * 0.2), r = 0.25 + 0.45 * Math.sin(i * 1.7 + f * 3); p.setXYZ(i, Math.cos(a) * r, 1.8 + f * 6, Math.sin(a) * r); }
  p.needsUpdate = true;
}

// ---- Ruins (Patch 21): what a boss's coming breaks (trial.js stage). A breakable site keeps its parts in sets, all built
// with it: what stands through it all (merged with the rest of the site), what falls (whole: merged too while it stands),
// and the ruin (debris: rubble heaps at the walls' feet, blocks thrown across the floor, the crater where the boss came
// down and the cracks running out from it; hidden till then). Each part that falls is also built on its own (falls: a
// group turned about the foot it goes over, local +z the way it falls), shown only while it falls: a wall tips over and
// breaks up into the dust as it lands, a column or a beam falls and lies where it fell (those lying baked into one more
// merged set, fallen, for when they're down). The walls' colliders go with them and the rubble's come instead, low (a
// giant boss steps over them, creatures.js BIG; you climb or jump them). Broken, a site stays so (trial.js st.broken).
const ruinDice = (k) => { const x = Math.sin(k * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };   // (dice of their own: nothing else on the island changes)
const _rm = new THREE.Matrix4(), _rq = new THREE.Quaternion(), _re = new THREE.Euler(), _rv = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
// a fall's pose: at its foot, turned yaw, tipped tilt towards local +z, dropped y metres, rolled roll about its length
const poseOf = (f, tilt, y = 0, roll = 0) => _rm.compose(_rv.set(f.pivot.x, f.pivot.y + y, f.pivot.z), _rq.setFromEuler(_re.set(tilt, f.yaw, roll, 'YXZ')), ONE);
// The floor of a broken site (r: its radius, in site-local metres; at: where the boss came down, [x, z]): a crater there,
// charred dark brown at the heart and ringed with dark earth, cracks running out from it across the flagstones to the walls,
// branching as they go. glow: the Chimera's, its fissures lit from below (the core of each crack in the emissive map).
// One cut-out sheet laid over the floor (alphaTest: no sorting, it takes shadows).
function crackSheet(r, at, seed, glow) {
  const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), e = glow ? document.createElement('canvas') : null; let sd = seed;
  const rnd2 = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646, px = (x) => (x / r + 1) * N / 2, M = N / (2 * r), eg = e && (e.width = e.height = N, e.getContext('2d'));
  const cx = px(at[0]), cz = px(at[1]);
  // the crater: a charred heart in a ragged blotch of scorched earth (dark brown, not black: the user, 25 Nov, a black
  // one read as a hole in the arena)
  for (const [rad, col] of [[4.6, 'rgba(70,54,40,1)'], [3.4, 'rgba(56,41,30,1)'], [2.0, 'rgba(44,31,22,1)']]) { g.fillStyle = col; g.beginPath(); for (let i = 0; i <= 28; i++) { const a = (i / 28) * Math.PI * 2, q = rad * M * (0.78 + 0.35 * rnd2()); g.lineTo(cx + Math.cos(a) * q, cz + Math.sin(a) * q); } g.fill(); }
  if (eg) { const gr = eg.createRadialGradient(cx, cz, 0, cx, cz, 3.2 * M); gr.addColorStop(0, 'rgba(255,150,60,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); eg.fillStyle = gr; eg.fillRect(0, 0, N, N); }
  // the cracks: jagged, narrowing as they run out, a branch now and then
  const crack = (x, y, a, len, w) => {
    const pts = [[x, y]]; for (let s = 0; s < len; s += 0.7) { a += (rnd2() - 0.5) * 0.7; x += Math.cos(a) * 0.7 * M; y += Math.sin(a) * 0.7 * M; pts.push([x, y]); if (Math.hypot(x - N / 2, y - N / 2) > N / 2 - 6) break;
      if (rnd2() < 0.07 && w > 1.5) crack(x, y, a + (rnd2() < 0.5 ? -1 : 1) * (0.5 + rnd2() * 0.6), len * 0.45, w * 0.6); }
    for (const [ctx2, col, k] of [[g, 'rgba(32,24,18,1)', 1], ...(eg ? [[eg, 'rgba(255,120,40,1)', 0.45]] : [])]) {
      ctx2.strokeStyle = col; ctx2.lineCap = ctx2.lineJoin = 'round'; for (let i = 1; i < pts.length; i++) { ctx2.lineWidth = Math.max(1.2, w * k * (1 - i / pts.length * 0.75)); ctx2.beginPath(); ctx2.moveTo(...pts[i - 1]); ctx2.lineTo(...pts[i]); ctx2.stroke(); } }
  };
  for (let i = 0; i < 16; i++) crack(cx, cz, (i / 16) * Math.PI * 2 + rnd2() * 0.3, r * (0.45 + rnd2() * 0.65), 7 + rnd2() * 6);
  for (let i = 0; i < 10; i++) { const a = rnd2() * 6.283, d = r * (0.3 + rnd2() * 0.6); crack(N / 2 + Math.cos(a) * d * M, N / 2 + Math.sin(a) * d * M, rnd2() * 6.283, 3 + rnd2() * 5, 4); }   // (and the floor split here and there, as the walls came down)
  const tex = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const mat = new THREE.MeshStandardMaterial({ map: tex(c), alphaTest: 0.5, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    ...(e ? { emissive: 0xffffff, emissiveMap: tex(e), emissiveIntensity: 2.2 } : {}) });
  mat.userData.decal = true; return [new THREE.CircleGeometry(r, 72).rotateX(-Math.PI / 2).translate(0, 0.1, 0), mat];
}

export class Structures {
  constructor(g) {
    this.g = g; this.groups = []; this.solids = []; this.tops = []; this.roofs = []; this.uses = []; this.lights = []; this.flames = [];
    this.anchors = [];   // (the edges of the holes in the old houses' roofs, where a roof patch snaps: anchorsNear)
    this.stores = [];    // (the props worth searching: stash, empty; game/loot.js)
    this.build();
  }
  // register helpers (site-local → world, sites only rotate about y)
  site(s, rot = 0) { const grp = new THREE.Group(); grp.position.set(s.x, s.y, s.z); grp.rotation.y = rot; grp.userData.viewR = VIEW_R[s.kind] ?? 800; this.g.scene.add(grp); this.groups.push(grp); return { grp, s, rot, P: [] }; }
  // sites far off are not drawn at all (the haze has them long before): checked twice a second. A big one further off than
  // FAR_SITE is drawn as its far version (farVersion), made once, a site a check, from the first time it is wanted.
  cull(cam, dt) {
    this.cam = cam; this.cullT = (this.cullT || 0) - dt; if (this.cullT > 0) return; this.cullT = 0.5; let made = false;
    for (const g of this.groups) { const d = g.position.distanceTo(cam); g.visible = d < g.userData.viewR * (1 + Math.max(0, cam.y - 60) / 200);
      const F = g.userData.far; if (F === null || !g.visible) continue;   // (null: too small a site for one)
      if (!F && d > FAR_SITE - 60 && !made) { made = true; farVersion(g); continue; }
      if (F && F.on !== d > FAR_SITE) { F.on = d > FAR_SITE; F.group.visible = F.on; for (const m of F.from) m.visible = !F.on; }
      if (F?.on) for (const m of F.group.children) m.visible = m.userData.r > d * PX_K; }   // (and what is under a couple of pixels across from here left out)
  }
  // a site broken (or put back) drops its far version, made again when next wanted from what stands then
  dropFar(g) { const F = g.userData.far; if (!F) return; for (const m of F.from) m.visible = true; F.group.removeFromParent(); F.group.traverse((m) => m.geometry?.dispose()); g.userData.far = undefined; }
  // the top of the tallest site building within r of pos (for the mist's ceiling), or -Infinity
  tallestNear(pos, r) {
    let top = -Infinity;
    for (const g of this.groups) { if (Math.hypot(g.position.x - pos.x, g.position.z - pos.z) > r + 30) continue; g.userData.top ??= new THREE.Box3().setFromObject(g).max.y; top = Math.max(top, g.userData.top); }
    return top;
  }
  w(ctx, x, z, y = 0) { const c = Math.cos(ctx.rot), sn = Math.sin(ctx.rot); return new THREE.Vector3(ctx.s.x + x * c + z * sn, ctx.s.y + y, ctx.s.z - x * sn + z * c); }
  solid(ctx, x, z, r, h = 99, y = 0) { const p = this.w(ctx, x, z, y); this.solids.push({ x: p.x, z: p.z, r, y: p.y, h }); }
  // (a wall's posts are marked so: nothing is searched through one, game/loot.js)
  wall(ctx, x0, z0, x1, z1, h, t = 0.45) { const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(len / (t * 1.4))); for (let i = 0; i <= n; i++) { this.solid(ctx, x0 + (x1 - x0) * (i / n), z0 + (z1 - z0) * (i / n), t, h); this.solids[this.solids.length - 1].wall = true; } }
  stepTops(ctx, w, d, n, sh) { for (let i = 0; i < n; i++) { const k = (n - i) * 0.6; this.top(ctx, -w / 2 - k, w / 2 + k, -d / 2 - k, d / 2 + k, (i + 1) * sh); } }
  top(ctx, x0, x1, z0, z1, y, roof) { const t = { ctx, x0, x1, z0, z1, y }; (roof ? this.roofs : this.tops).push(t); }
  // merge the site's parts, and keep grass off its footprint (a circle of radius r, or a w × d rectangle)
  finish(ctx, foot) {
    for (const m of mergeByMat(ctx.P, this.stores.filter((st) => st.ctx === ctx))) ctx.grp.add(m);
    if (!foot) return; const key = 'site' + ctx.s.x.toFixed(0) + ctx.s.z.toFixed(0);
    if (foot.r) clearGrass(key, { x: ctx.s.x, z: ctx.s.z, r: foot.r });
    else { const c = this.w(ctx, foot.x || 0, foot.z || 0); clearGrass(key, { x: c.x, z: c.z, hw: foot.w / 2, hd: foot.d / 2, rot: ctx.rot }); }
  }
  fire(ctx, x, y, z, big = 1) { const f = new THREE.Group(); f.position.set(x, y, z); const c1 = new THREE.Mesh(FLAME_GEO, SMAT.flame); c1.scale.setScalar(big); f.add(c1); ctx.grp.add(f); this.flames.push(f); this.lights.push(this.w(ctx, x, z, y + 0.6)); }
  // ---- ruins (see above)
  ruinOf(key, ctx) { return ((this.ruins ||= {})[key] = { key, ctx, whole: [], falls: [], debris: [], fallen: [], walls: [], rubble: [], broken: false, t: -1 }); }
  // a part that falls: its pieces (site-local), the foot it goes over (pivot) and which way (yaw); o: { t0: when it goes
  // (after the blast), dur: how long it takes, tilt: how far over, stay: it lies where it fell, drop: it falls that many
  // metres straight down (rolling, roll), w and reach: how wide it is and how far out its top lands (for the dust), k: how big }
  fallPart(R, parts, pivot, yaw, o) {
    R.whole.push(...parts);
    const inv = new THREE.Matrix4().compose(pivot, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), ONE).invert(), f = { pivot: pivot.clone(), yaw, t0: 0, dur: 1, tilt: Math.PI / 2, w: 2, reach: 3, k: 1, ...o };
    f.local = parts.map(([g, m]) => [g.clone().applyMatrix4(inv), m]);
    if (f.stay) { const F = poseOf(f, f.tilt, -(f.drop || 0), f.roll || 0); R.fallen.push(...f.local.map(([g, m]) => [g.clone().applyMatrix4(F), m])); }
    R.falls.push(f); return f;
  }
  // once the site's parts are all in: the sets merged, each fall's own group, all but what stands hidden
  finishRuin(R) {
    const grp = R.ctx.grp, merged = (P) => { const g = new THREE.Group(); for (const m of mergeByMat(P)) { if (m.material.userData.decal) m.castShadow = false; g.add(m); } g.visible = false; grp.add(g); return g; };
    R.wholeMeshes = mergeByMat(R.whole); for (const m of R.wholeMeshes) grp.add(m);   // (as the site's own meshes, so they fade in the camera's way)
    R.debrisG = merged(R.debris); R.fallenG = merged(R.fallen);
    for (const f of R.falls) { f.g = new THREE.Group(); for (const m of mergeByMat(f.local)) f.g.add(m); f.g.position.copy(f.pivot); f.g.rotation.set(0, f.yaw, 0, 'YXZ'); f.g.visible = false; grp.add(f.g); f.local = null; }
    R.whole = R.debris = R.fallen = null;
  }
  // Break a site (live: as the boss lands, everything falling in turn; else at once, as a save loads into a broken one)
  ruin(key, { live = true } = {}) {
    const R = this.ruins?.[key]; if (!R || R.broken) return false; R.broken = true; const C = this.g.colliders; this.dropFar(R.ctx.grp);
    for (const m of R.wholeMeshes) { m.removeFromParent(); if (!this.keep) m.geometry.dispose(); } R.kept = this.keep ? R.wholeMeshes : null; R.wholeMeshes = [];   // (keep: the fight arena puts it up again, restore)
    C.removeGroup('ruin:' + key); C.addGroup('rubble:' + key, R.rubble.map((c) => ({ ...c, low: true, ref: { site: true } })));
    R.debrisG.visible = true; if (key === 'labyrinth' && this.lab) this.lab.broken = true;
    if (live) { R.t = 0; for (const f of R.falls) { f.g.visible = true; f.g.userData.nearShadow = true; } (this.falling ||= []).push(R); R.onBreak?.(); }
    else this.settle(R);
    SHADOW.farDirty = true; return true;
  }
  settle(R) { this.dropFar(R.ctx.grp); for (const f of R.falls) { f.g.removeFromParent(); if (!this.keep) f.g.traverse((o) => o.geometry?.dispose()); } R.keptFalls = this.keep ? R.falls : null; R.falls = []; R.fallenG.visible = true; SHADOW.farDirty = true; }
  // A broken site stood up again as it was built, to be broken once more (the fight arena's, src/dev/arena.js: only a
  // site that broke while keep was on, its parts kept rather than thrown away; not while it is still coming down)
  restore(key) {
    const R = this.ruins?.[key]; if (!R?.broken || !R.kept || this.falling?.includes(R)) return false; const C = this.g.colliders, grp = R.ctx.grp; this.dropFar(grp);
    R.broken = false; R.wholeMeshes = R.kept; R.kept = null; for (const m of R.wholeMeshes) grp.add(m);
    R.falls = R.keptFalls || []; R.keptFalls = null; for (const f of R.falls) { f.hit = false; f.g.visible = false; f.g.position.copy(f.pivot); f.g.rotation.set(0, f.yaw, 0, 'YXZ'); grp.add(f.g); }
    R.debrisG.visible = R.fallenG.visible = false; R.t = -1; if (key === 'labyrinth' && this.lab) this.lab.broken = false;
    C.removeGroup('rubble:' + key); C.addGroup('ruin:' + key, R.walls.map((c) => ({ ...c, ref: { site: true } })));
    SHADOW.farDirty = true; return true;
  }
  // Where a boss came down (at, site-local [x, z]): the cracked floor (crackSheet, over the site's floor of radius r), the
  // flagstones round the crater heaved up on edge and broken, lumps of earth thrown up between them (glow: the Chimera's,
  // fissures lit from below)
  crater(R, at, r, seed, glow) {
    const [cx, cz] = at, sheet = crackSheet(r, at, seed, glow); R.debris.push(sheet);
    if (glow) R.glow = { m: sheet[1], p: this.w(R.ctx, cx, cz, 1.2) };
    for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2 + ruinDice(seed + i) * 0.3, d = 3.6 + ruinDice(seed + i * 3) * 2.2, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, w = 0.9 + ruinDice(seed + i * 5) * 0.8;
      R.debris.push([uvBox(w, 0.22, 0.7 + ruinDice(seed + i * 7) * 0.5).rotateX(-(0.35 + ruinDice(seed + i * 9) * 0.6)).rotateY(-a + Math.PI / 2).translate(x, 0.22, z), glow ? GMAT.darkFlags : SMAT.flags]);   // (heaved up, leaning out)
      if (i % 2) boulder(R.debris, cx + Math.cos(a + 0.17) * (d + 0.7), 0.05, cz + Math.sin(a + 0.17) * (d + 0.7), 0.45 + ruinDice(seed + i * 11) * 0.3, SMAT.dark, 1.4, 0.55, 1.2); }
    for (let i = 0; i < 6; i++) { const a = ruinDice(seed + 50 + i) * 6.283, d = 1 + ruinDice(seed + 60 + i) * 2; boulder(R.debris, cx + Math.cos(a) * d, -0.1, cz + Math.sin(a) * d, 0.5 + ruinDice(seed + 70 + i) * 0.4, SMAT.dark, 1.2, 0.5, 1.1); }
  }
  // a part down: dust along where it landed, its crash, the ground jolting if you're near
  fell(R, f) {
    const dx = Math.sin(f.yaw), dz = Math.cos(f.yaw), P = this.g.player.pos; let at = null;
    for (let i = -1; i <= 1; i++) { const x = f.pivot.x + dx * f.reach + dz * i * f.w * 0.4, z = f.pivot.z + dz * f.reach - dx * i * f.w * 0.4; at = this.w(R.ctx, x, z, 0.4);
      dust(at, 3, 0x6e6254, 0.6 + 0.2 * f.k); burst(at, { color: 0x8f8678, n: 6, speed: 3, size: 0.18 * f.k, up: 3 }); }
    this.g.sound?.('collapse', { at, k: f.k }); const near = Math.max(0, 1 - at.distanceTo(P) / 35); if (near > 0) addShake(0.35 * near * f.k);
  }
  // each frame while one falls (update)
  falls(dt) {
    for (const R of [...(this.falling || [])]) {
      R.t += dt; let busy = false;
      for (const f of R.falls) {
        const e = R.t - f.t0, g = f.g; if (e < 0) { busy = true; continue; } const k = Math.min(1, e / f.dur);
        if (f.drop) { g.position.y = f.pivot.y - f.drop * k * k; g.rotation.x = f.tilt * k; g.rotation.z = (f.roll || 0) * k; } else g.rotation.x = f.tilt * k ** 2.2;   // (slow to start going, then all at once)
        if (k >= 1 && !f.hit) { f.hit = true; this.fell(R, f); }
        if (k < 1) busy = true;
        else if (!f.stay) { const s = e - f.dur; g.position.y = f.pivot.y - s * 1.5 - s * s * 6; if (s < 0.6) busy = true; else g.visible = false; }   // (a wall breaks up into the dust it raised)
      }
      if (!busy) { this.settle(R); this.falling.splice(this.falling.indexOf(R), 1); }
      SHADOW.farDirty = true;
    }
  }
  build() {
    const S = SITES;
    if (S.temple) this.temple(S.temple);
    if (S.house) this.house(S.house);
    if (S.labyrinth) this.labyrinth(S.labyrinth);
    if (S.chimera) this.shrine(S.chimera);
    S.olives.forEach((o, i) => this.olive(o, i));
    S.caves.forEach((c, i) => this.cave(c, i));
    if (S.peak) this.summit(S.peak);
    if (S.town) buildTown(this, S.town);   // (last: they throw dice of their own, so the places above keep theirs)
    for (const sp of S.spots) buildSpot(this, sp);
    for (const m of S.mtn) this.mtnSpot(m);
    if (RIVER.bridge) this.bridge(RIVER.bridge);
    const col = this.solids.map((c) => ({ ...c, ref: { site: true } })); this.g.colliders.addGroup('sites', col);
    for (const [k, R] of Object.entries(this.ruins || {})) this.g.colliders.addGroup('ruin:' + k, R.walls.map((c) => ({ ...c, ref: { site: true } })));   // (the walls that will fall, on their own)
  }
  // ---- the Ancient Temple of Zeus: a peripteros on its stepped platform (the pack's own, templeHall, or a carved one) on
  // the flat top of its hill (sites.js HILL), in a precinct paved with marble: the offering stands either side of the
  // steps, the altar on its stepped base before them, statues where the sacred way comes up onto the plaza, and the way
  // itself, paved and kerbed between cypresses, down the hill's front to a gateway and a pair of lions at its foot. A grove
  // frames it all: olives and planes on the hilltop round the plaza, a dark row of cypresses behind the temple (its
  // silhouette stands against them from the front), myrtle and lavender along the kerbs. Fire bowls burn by the altar and
  // beside each stand, so from across the meadow they read as the places to bring something; while a boss's head is
  // carried, a column of light stands over its stand (beacon, lit by trial.js).
  temple(s) {
    const ctx = this.site(s, Math.atan2(-s.x, -s.z)), P = ctx.P, gy = (x, z) => this.groundY(ctx, x, z);     // the front faces the way you came from (the spawn)
    const W = 13, D = 21, pack = hasPiece('plTemple');   // (the carved hall's size: what stands before it is laid out by it)
    if (pack) this.templeHall(ctx); else this.templeCarved(ctx, W, D);
    // The plaza: from PB behind the temple to PF in front, PX either side, its floor PY over the hilltop (all of it inside
    // the hill's flat top); where the platform's lowest step ends at the front (F), how far out the offering stands flank
    // the way up (SX), the altar (az), and half the sacred way's width (WW), to where it ends at the hill's foot (WE)
    const PX = 31, PB = 37, PF = 47, PY = 0.08, F = pack ? 12.66 * TK : D / 2 + 1.8, SX = pack ? 9 : W / 2 + 0.5, az = F + 11, WW = 2.6, WE = HILL.z + HILL.r1 + 3;
    P.push([uvBox(2 * PX, 0.5, PB + PF, 1 / 6).translate(0, PY - 0.25, (PF - PB) / 2), SMAT.paving]); this.top(ctx, -PX, PX, -PB, PF, PY);
    // its kerb: a border of dressed stone a hand high (walked over), open where the sacred way comes in, and down the
    // middle a strip of warmer flagstones from the way to the temple's steps
    const KB = 0.7, KY = 0.22, kerb = (x0, x1, z0, z1) => { P.push([uvBox(x1 - x0, 0.6, z1 - z0, 1 / 2).translate((x0 + x1) / 2, KY - 0.3, (z0 + z1) / 2), GMAT.ashlar]); this.top(ctx, x0, x1, z0, z1, KY); };
    kerb(-PX - KB, -PX, -PB - KB, PF + KB); kerb(PX, PX + KB, -PB - KB, PF + KB); kerb(-PX, PX, -PB - KB, -PB); kerb(-PX, -WW - 0.4, PF, PF + KB); kerb(WW + 0.4, PX, PF, PF + KB);
    P.push([uvBox(2 * WW, 0.1, PF - F + 0.4, 1 / 2.4).translate(0, PY - 0.02, (PF + F) / 2), SMAT.flags]);
    // a fire bowl on a slender marble stand (the pack's), or a bronze tripod, burning
    const fireBowl = (x, z, y = PY) => {
      if (hasPiece('plFireBowl')) { P.push(...piece('twPlinth', x, y - 0.1, z, 0, 1.35), ...piece('plFireBowl', x, y + 1.24, z, 0, 0.8)); this.fire(ctx, x, y + 1.5, z, 0.85); }
      else { tripod(P, x, y, z, 1.1); this.fire(ctx, x, y + 1.25, z, 0.8); }
      this.solid(ctx, x, z, 0.45, 1.8, y); };
    // the altar before the steps, with an undying fire: pray here. It stands a third bigger than a person's altar, on a
    // base of two broad steps, so it holds its own before so big a temple
    const AS = 1.35, ay = PY + 0.48, A = (g) => g.translate(0, 0, -az).scale(AS, AS, AS).translate(0, ay, az);
    for (const [w, d, h] of [[7.6, 5.8, 0.24], [6.0, 4.4, 0.48]]) { P.push([uvBox(w, h + 0.3, d, 1 / 2).translate(0, PY + h / 2 - 0.15, az), SMAT.marble]); this.top(ctx, -w / 2, w / 2, az - d / 2, az + d / 2, PY + h); }
    P.push([A(uvBox(2.6, 1.1 + 0.6, 1.6).translate(0, 0.55 - 0.3, az)), SMAT.marble], [A(uvBox(2.9, 0.18, 1.9).translate(0, 1.19, az)), SMAT.marble]);
    P.push([A(new THREE.CylinderGeometry(0.55, 0.4, 0.35, 12).translate(0, 1.45, az)), SMAT.bronze]); this.fire(ctx, 0, ay + 1.6 * AS, az, 1.3 * AS);
    P.push([A(uvBox(2.62, 0.16, 1.62).translate(0, 0.86, az)), GMAT.tymp]); for (const sx of [-1, 1]) P.push([A(new THREE.CylinderGeometry(0.16, 0.16, 1.64, 10).rotateX(Math.PI / 2).translate(sx * 1.3, 1.02, az)), SMAT.marble]);   // painted band, volutes
    this.solid(ctx, 0, az, 1.3 * AS, 1.3 * AS, ay); this.top(ctx, -1.45 * AS, 1.45 * AS, az - 0.95 * AS, az + 0.95 * AS, ay + 1.28 * AS);
    this.uses.push({ kind: 'altar', at: this.w(ctx, 0, az, ay), r: 3.4 });
    for (const sx of [-1, 1]) fireBowl(sx * 3.3, az + 0.2, PY + 0.24);
    // two statues where the way comes up onto the plaza, a hoplite and a soldier on tall pedestals, facing across it
    for (const sx of [-1, 1]) {
      const x = sx * (WW + 2.4), z = PF - 2.4, y = PY, k = 1.3;
      P.push([uvBox(1.1 * k, 1.4 * k, 1.1 * k).translate(x, y + 0.7 * k, z), SMAT.marble], [uvBox(1.3 * k, 0.2 * k, 1.3 * k).translate(x, y + 1.5 * k, z), SMAT.marble], [uvBox(1.3 * k, 0.2 * k, 1.3 * k).translate(x, y + 0.1 * k, z), GMAT.ashlar]);
      const pk = siteProp(sx > 0 ? 'hoplite' : 'soldier', 2.15 * k); if (pk) P.push([pk[0].rotateY(-sx * Math.PI / 2).translate(x, y + 1.6 * k, z), pk[1]]); else statue(ctx.grp, x, y + 1.6 * k, z, 1.1 * k, -sx * Math.PI / 2, { pose: sx > 0 ? 0.55 : 0.75, bolt: false }); this.solid(ctx, x, z, 0.75 * k);
    }
    // two offering stands for the heads, flanking the steps: a marble pier on a footing, the beast's emblem in gold on its
    // face, a bronze tray on top for the head, and a fire bowl burning either side
    for (const [k, sx] of [['minotaur', -1], ['chimera', 1]]) {
      const x = sx * SX, z = F + 3.2, y = PY, S = (g) => g.translate(x, y, z);
      P.push([S(uvBox(1.6, 0.75, 1.6).translate(0, -0.075, 0)), GMAT.ashlar], [S(uvBox(1.0, 1.15, 1.0).translate(0, 0.875, 0)), SMAT.marble], [S(uvBox(1.4, 0.18, 1.4).translate(0, 1.54, 0)), SMAT.marble]);
      P.push([S(new THREE.CylinderGeometry(0.6, 0.52, 0.08, 20).translate(0, 1.67, 0)), GMAT.bronze]);
      const sym = piece(k === 'minotaur' ? 'plSymMinotaur' : 'plSymChimera', 0, 0, 0, 0, 0.82); if (sym.length) P.push(...sym.map(([g]) => [S(g.translate(0, 0.42, 0.505)), GMAT.gold]));
      this.solid(ctx, x, z, 0.8, 1.75, y); const mount = new THREE.Group(); mount.position.set(x, y + 1.71, z); ctx.grp.add(mount);
      for (const dx of [-1.45, 1.45]) fireBowl(x + dx, z);
      this.uses.push({ kind: 'offering', boss: k, at: this.w(ctx, x, z, y), r: 2.4, mount, beacon: beacon(this.g.scene, this.w(ctx, x, z, y), ctx.rot) });
    }
    // the sacred way down the hill: slabs laid along the ground in 2 m lengths, each tilted to the slope (and lifted to its
    // highest point across the way, so the land never shows through), between kerbs
    for (let z = PF + KB; z < WE; z += 2) {
      const hi = (zz) => Math.max(gy(-WW, zz), gy(0, zz), gy(WW, zz)), y0 = hi(z), y1 = hi(z + 2), a = Math.atan2(y0 - y1, 2), L = Math.hypot(2, y1 - y0) + 0.08, seg = (g) => g.rotateX(a).translate(0, (y0 + y1) / 2 + 0.06, z + 1);
      P.push([seg(uvBox(2 * WW, 0.3, L, 1 / 2.4).translate(0, -0.15, 0)), SMAT.flags]);
      for (const sx of [-1, 1]) P.push([seg(uvBox(0.4, 0.5, L, 1 / 2).translate(sx * (WW + 0.2), -0.12, 0)), GMAT.ashlar]);
    }
    { const c = this.w(ctx, 0, (PF + WE) / 2); clearGrass('templeWay', { x: c.x, z: c.z, hw: WW + 0.8, hd: (WE - PF) / 2 + 1, rot: ctx.rot }); }
    // its gateway at the foot: two marble columns and a lintel over the way, and a pair of marble lions outside, looking out
    { const z = WE - 0.6, y = Math.min(gy(-WW - 0.7, z), gy(WW + 0.7, z)) - 0.1, H = 6.4;
      for (const sx of [-1, 1]) { P.push([uvBox(1.7, 0.5, 1.7).translate(sx * (WW + 0.7), y + 0.25, z), GMAT.ashlar]); column(P, sx * (WW + 0.7), y + 0.5, z, H, 0.55); this.solid(ctx, sx * (WW + 0.7), z, 0.65); }
      P.push([uvBox(2 * WW + 3.4, 0.75, 1.5).translate(0, y + 0.5 + H + 0.37, z), SMAT.marble], [uvBox(2 * WW + 3.5, 0.1, 1.55).translate(0, y + 0.5 + H + 0.1, z), GMAT.gold]);
      for (const sx of [-1, 1]) { const x = sx * (WW + 3.0), zz = z + 2.2, yy = gy(x, zz), pk = siteProp('lion', 1.9); if (!pk) break;
        P.push([uvBox(1.2, 0.8, 1.95).translate(x, yy - 0.05, zz), SMAT.marble], [pk[0].translate(x, yy + 0.35, zz), pk[1]]); this.solid(ctx, x, zz, 0.95, 2.3, yy); } }
    // the grove: Italian cypresses lining the way and in a row behind the temple, olives down the plaza's sides and at its front
    // corners, plane trees at its back corners, myrtle along the side kerbs and lavender along the back and by the way
    const avenue = []; for (let z = PF + 5; z < WE - 3; z += 6) for (const sx of [-1, 1]) avenue.push([sx * (WW + 2.2), z, 1, 0.92 + ((z * 0.37) % 0.18)]);
    const behind = []; for (let x = -PX - 4; x <= PX + 4; x += 5.2) behind.push([x, -PB - 7 - Math.abs(Math.sin(x)) * 2.5, 1.1, 1.05 + Math.abs(Math.cos(x * 1.7)) * 0.3]);
    this.cypresses(ctx, [...avenue, ...behind]);
    const olives = []; for (const sx of [-1, 1]) for (const [x, z, i] of [[PX + 9, -24, 0], [PX + 9, -6, 1], [PX + 9, 12, 2], [PX + 9, 30, 0], [PX + 8, PF + 4, 1]]) olives.push([i, sx * x, z, 1.3 + i * 0.07]);
    for (const v of [0, 1, 2]) this.grove(ctx, 'olive', v, olives.filter((o) => o[0] === v).map((o) => o.slice(1)), 0.5);
    this.grove(ctx, 'plane', 0, [-1, 1].map((sx) => [sx * (PX + 10), -PB - 4, 1.15]), 0.55);
    const myrtle = [], lav = []; for (const sx of [-1, 1]) { for (let z = -PB + 3; z < PF; z += 6.5) myrtle.push([sx * (PX + 2.2), z, 1.1]); for (let z = PF + KB + 1.6; z < HILL.z + HILL.r0; z += 2.4) lav.push([sx * (WW + 1.1), z, 1]); }
    for (let x = -PX + 3; x < PX; x += 6.5) lav.push([x, -PB - KB - 1.4, 1.05]);
    this.grove(ctx, 'myrtle', 0, myrtle); this.grove(ctx, 'lavender', 0, lav.filter((_, i) => i % 2)); this.grove(ctx, 'lavender', 1, lav.filter((_, i) => !(i % 2)));
    this.templeCtx = ctx; this.finish(ctx, { w: 2 * (PX + KB), d: PB + PF + 2 * KB, z: (PF - PB) / 2 });
  }
  // The temple from the pack's demo scene (its "Parthenon", tools/assets/manifest.json plTemple: put together from the scene
  // at half its size, stood here TK times bigger): eight columns by eleven round a platform stepped all round, the cella
  // raised on a plinth inside with stairs at both ends, painted walls, an inner colonnade and a back room, the roof's tiles,
  // pediments and gilded acroteria. Walking and blocking follow its plan, written below at the converted size (measured
  // off the model): the platform 19.7 × 25.3, eight steps a little under a tenth high all round up to the peristyle floor
  // at 0.79, the plinth at 1.55 (|x| 5.6, |z| 7.6) with stairs of seven more such steps at both ends, the cella's walls
  // (its door 2.5 wide in the middle of the front wall), the inner wall to the back room and the back room's own wall to
  // the back porch, whose doors the pack made too low for anyone: both cut out (with their stretch of wall) for doorways as
  // big as the front one, framed in marble. The inner colonnade the pack built in two tiers of posts a few hands thick,
  // which beside the hero read as sticks: taken out for single columns from the floor to the beams, as thick as a man.
  // Inside: Zeus on the dais, tripods burning by him, a runner down the hall between braziers, offering tables and heaped
  // jars in the aisles, banners on the walls; the back room a treasury of jars, a table of offerings and a fire. The
  // furnishings keep the size of things made for people (FK), only their places grow with the hall.
  templeHall(ctx) {
    const P = ctx.P, K = TK;
    const top = (x0, x1, z0, z1, y, roof) => this.top(ctx, x0 * K, x1 * K, z0 * K, z1 * K, y * K, roof), solid = (x, z, r, h = 99, y = 0) => this.solid(ctx, x * K, z * K, r * K, h * K, y * K);
    const wall = (x0, z0, x1, z1, h, t) => this.wall(ctx, x0 * K, z0 * K, x1 * K, z1 * K, h * K, t * K), put = (k, x, y, z, rot = 0, s = 1) => P.push(...piece(k, x * K, y * K, z * K, rot, s * FK));
    const cut = [[-1.875, 1.875, 1.52, 6.0, -2.95, -2.05], [-1.875, 1.875, 1.58, 6.0, -6.7, -5.8]];   // the two doorways
    for (const sx of [-1, 1]) for (const [z0, z1] of [[-6.15, -2.62], [-2.38, 6.15]]) cut.push([sx > 0 ? 2.75 : -3.6, sx > 0 ? 3.6 : -2.75, 1.556, 6.38, z0, z1]);   // the inner colonnade
    P.push(...pieceAt('plTemple', 0, 0, 0, 0, K, cut));
    // its footing, where the land falls away from the platform's corners
    P.push([uvBox(18.7 * K, 3, 24.94 * K).translate(0, -1.5, 0), GMAT.ashlar]);
    const ST = [0.138, 0.231, 0.325, 0.419, 0.513, 0.607, 0.7, 0.794];
    ST.forEach((y, i) => top(-9.84 + i * 0.155, 9.84 - i * 0.155, -12.66 + i * 0.159, 12.66 - i * 0.159, y));             // the krepis, stepped all round
    top(-5.63, 5.63, -7.65, 7.65, 1.548);                                                                                 // the plinth
    for (let j = 1; j < 8; j++) { const e = 8.75 - (j - 1) * 0.157; top(-5.55, 5.55, 7.5, e, 0.794 + 0.0934 * j); top(-5.55, 5.55, -e, -7.5, 0.794 + 0.0934 * j); }   // its stairs
    top(-8.13, 8.13, -11.25, 11.25, 6.75, true);                                                                          // under the roof
    // the columns: eight by eleven round the peristyle, six in each porch, the cella's two rows (in the hall and the back room)
    const ring = [[1.1, 10.65], [3.25, 10.65], [5.4, 10.65], [7.5, 10.65], ...[0, 2.15, 4.3, 6.45, 8.6].map((z) => [7.5, z])];
    for (const [x, z] of ring) for (const sx of [-1, 1]) for (const sz of z ? [-1, 1] : [1]) solid(sx * x, sz * z, 0.42);
    for (const x of [1.1, 3.25, 5.4]) for (const sx of [-1, 1]) for (const sz of [-1, 1]) solid(sx * x, sz * 8.65, 0.42);
    const fl = 1.548, beam = 6.4;   // (the hall's floor, on the plinth, and the underside of the beams across it)
    for (const sx of [-1, 1]) {
      for (const z of [-1.25, 0, 1.25, 2.5, 3.75, 5.0]) { column(P, sx * 3.13 * K, fl * K, z * K, (beam - fl) * K, 0.27 * K); solid(sx * 3.13, z, 0.3); }
      for (const z of [-5.625, -4.375, -3.125]) { column(P, sx * 3.2 * K, fl * K, z * K, (beam - fl) * K, 0.22 * K); solid(sx * 3.2, z, 0.25); }
    }
    // the cella's walls (from the ground: the porch-ends of the plinth and its stairs' parapets are too high to step up)
    for (const sx of [-1, 1]) { wall(sx * 5.63, -7.5, sx * 5.63, -6.25, 1.5, 0.2); wall(sx * 5.63, -6.25, sx * 5.63, 6.25, 99, 0.25); wall(sx * 5.63, 6.25, sx * 5.63, 7.5, 1.5, 0.2); wall(sx * 5.63, 7.5, sx * 5.63, 8.75, 1.65, 0.15); wall(sx * 5.63, -8.75, sx * 5.63, -7.5, 1.65, 0.15);
      wall(sx * 1.35, 6.25, sx * 5.63, 6.25, 99, 0.25); wall(sx * 1.35, -2.5, sx * 5.63, -2.5, 99, 0.25); wall(sx * 1.35, -6.25, sx * 5.63, -6.25, 99, 0.25); }
    // the two doorways cut through: marble jambs and a lintel over each, a gilded band along it (the inner one's band
    // faces the hall, the back one's the back porch)
    for (const [z, d] of [[-2.5, 1], [-6.25, -1]]) {
      for (const sx of [-1, 1]) P.push([uvBox(0.7 * K, 4.5 * K, 0.62 * K).translate(sx * 1.6 * K, 3.75 * K, z * K), SMAT.marble], [uvBox(0.8 * K, 0.2 * K, 0.72 * K).translate(sx * 1.6 * K, 1.6 * K, z * K), GMAT.ashlar]);
      P.push([uvBox(4.0 * K, 0.5 * K, 0.7 * K).translate(0, 5.75 * K, z * K), SMAT.marble], [uvBox(4.05 * K, 0.08 * K, 0.74 * K).translate(0, 5.5 * K, z * K + d * 0.001), GMAT.gold]);
    }
    // Zeus on the dais in the middle of the hall, on a low stepped base, tripods burning either side of him
    const y = 1.63; P.push([uvBox(2.6 * K, 0.16 * K, 2.6 * K).translate(0, (y + 0.08) * K, 0), GMAT.ashlar], [uvBox(2.2 * K, 0.34 * K, 2.2 * K).translate(0, (y + 0.33) * K, 0), SMAT.marble], [uvBox(2.25 * K, 0.06 * K, 2.25 * K).translate(0, (y + 0.53) * K, 0), GMAT.gold], [uvBox(2.35 * K, 0.12 * K, 2.35 * K).translate(0, (y + 0.62) * K, 0), SMAT.marble]);
    solid(0, 0, 1.3, 2.5, 1.5);
    this.zeus(ctx, 0, (y + 0.68) * K, 0, 4.1 * K);
    for (const sx of [-1, 1]) { tripod(P, sx * 2.0 * K, fl * K, 1.6 * K, 1.15 * K); this.fire(ctx, sx * 2.0 * K, fl * K + 1.3 * K, 1.6 * K, 0.8 * K); solid(sx * 2.0, 1.6, 0.4, 2.5, 1.5); }
    if (!hasPiece('all/polygonancientempire/sm-prop-rug-01')) return;
    const AE = (k) => 'all/polygonancientempire/sm-prop-' + k, up = (h) => fl * K + h * FK;   // (h above the hall's floor, at the furnishings' size)
    // the hall: a runner from the door to the dais (as long as the hall has grown), braziers either side of it
    P.push(...piece(AE('rug-01'), 0, fl * K + 0.005, 3.85 * K, 0, K));
    for (const z of [2.8, 5.0]) for (const sx of [-1, 1]) { put(AE('brazier-03'), sx * 2.3, fl, z, 0, 1.0); this.fire(ctx, sx * 2.3 * K, up(0.9), z * K, 0.55); this.solid(ctx, sx * 2.3 * K, z * K, 0.22 * FK, 1.2 * FK, fl * K); }
    // the aisles: offering tables laid with bowls and jars, heaps of jars by the door, banners hung on the walls between
    for (const sx of [-1, 1]) {
      for (const z of [-0.6, 2.4]) { put(AE('table-02'), sx * 4.45, fl, z, 0, 0.8); this.solid(ctx, sx * 4.45 * K, z * K, 0.5 * FK, 1.2 * FK, fl * K);
        bowl(P, sx * 4.45 * K - sx * 0.22, up(0.62), z * K - 0.22, 1.4); jug(P, sx * 4.45 * K + sx * 0.22, up(0.62), z * K + 0.3, 1.5); amphora(P, sx * 4.45 * K + sx * 0.9, fl * K, z * K + 1.35, 1.1); }
      put(AE('vase-pile-02'), sx * 4.6, fl, 5.2, sx > 0 ? Math.PI : 0, 0.75); this.solid(ctx, sx * 4.6 * K, 5.2 * K, 0.6 * FK, 1 * FK, fl * K);
      for (const z of [0.625, 3.125]) P.push(...piece(AE('banner-01-a'), sx * 5.5 * K, 3.6 * K, z * K, -sx * Math.PI / 2, 1.5 * K));
    }
    // the back room: a treasury, a long table of offerings down one wall and heaped jars down the other, braziers inside the
    // doorway and a rug between (the way through to the back porch's door kept clear)
    P.push(...piece(AE('rug-03'), 0, fl * K + 0.005, -4.4 * K, 0, K)); put(AE('table-08'), -4.55, fl, -4.4, Math.PI / 2, 0.85); for (const z of [-5.3, -4.4, -3.5]) this.solid(ctx, -4.55 * K, z * K, 0.45 * FK, 1.2 * FK, fl * K);
    for (const [dz, f, s] of [[-1.1, bowl, 1.5], [0, jug, 1.6], [1.1, bowl, 1.2]]) f(P, -4.55 * K, up(0.66), -4.4 * K + dz, s);
    put(AE('vase-pile-01'), 4.6, fl, -4.4, Math.PI / 2, 0.55); for (const z of [-5.0, -4.4, -3.8]) this.solid(ctx, 4.6 * K, z * K, 0.5 * FK, 1 * FK, fl * K);
    for (const sx of [-1, 1]) { put(AE('brazier-03'), sx * 2.4, fl, -3.3, 0, 1.0); this.fire(ctx, sx * 2.4 * K, up(0.9), -3.3 * K, 0.55); this.solid(ctx, sx * 2.4 * K, -3.3 * K, 0.22 * FK, 1.2 * FK, fl * K); }
    P.push(...piece(AE('banner-large-01'), 0, 6.15 * K, -6.1 * K, 0, 0.5 * K));
  }
  // the pack's robed and wreathed elder, h metres tall, its marble tinted ivory (the hero's figure without the pack)
  zeus(ctx, x, y, z, h) {
    const pk = siteProp('zeus', h);
    if (pk) ctx.P.push([pk[0].translate(x, y, z), new THREE.MeshStandardMaterial({ map: pk[1].map, color: 0xd9c49a, roughness: 0.45 })]); else statue(ctx.grp, x, y, z, 2.3 * h / 4.4, 0, { mat: SMAT.ivory });
  }
  // the carved hall (without the pack): a Doric peripteros on its stepped platform. Outside: painted pediments with the gods
  // on a blue field, gilded acroteria, antefixes along the eaves. Inside the cella: painted walls under a ceiling of gold
  // stars on blue, two rows of columns, a dark pool before the ivory-and-gold Zeus (as at Olympia), and bronze tripods
  // whose fires light him.
  templeCarved(ctx, W, D) {
    const P = ctx.P, top = steps(P, W, D, 3, 0.42);
    const cols = [];
    for (let i = 0; i < 4; i++) for (const zz of [-D / 2 + 1.1, D / 2 - 1.1]) cols.push([-W / 2 + 1.1 + i * (W - 2.2) / 3, zz]);
    for (let j = 1; j < 6; j++) for (const xx of [-W / 2 + 1.1, W / 2 - 1.1]) cols.push([xx, -D / 2 + 1.1 + j * (D - 2.2) / 6]);
    const H = 6.4, R = 0.6;
    for (const [x, z] of cols) { column(P, x, top, z, H, R); this.solid(ctx, x, z, R + 0.05); }
    const eb = top + H; P.push([uvBox(W - 0.4, 0.9, D - 0.4).translate(0, eb + 0.45, 0), SMAT.marble]);                       // architrave
    P.push([uvBox(W - 0.2, 0.85, D - 0.2).translate(0, eb + 1.32, 0), SMAT.frieze]);                                          // frieze
    P.push([uvBox(W + 0.3, 0.32, D + 0.3).translate(0, eb + 1.9, 0), SMAT.marble]);                                           // cornice
    pediment(P, W + 0.2, 2.6, D / 2 + 0.05, eb + 2.06); pediment(P, W + 0.2, 2.6, -D / 2 + 0.55, eb + 2.06);
    gableRoof(P, W + 1.2, D + 1.2, 2.6, eb + 2.06);
    // the pediments: the gods in marble on a deep blue field, gilded palmettes at the peaks and the corners
    for (const sd of [1, -1]) {
      const zf = sd > 0 ? D / 2 + 0.36 : -D / 2 + 0.24, f = (g) => (sd > 0 ? g : g.rotateY(Math.PI)).translate(0, 0, zf), yb = eb + 2.16;
      const tri = new THREE.Shape(); tri.moveTo(-W / 2 + 0.7, 0); tri.lineTo(W / 2 - 0.7, 0); tri.lineTo(0, 2.12); tri.closePath();
      P.push([f(new THREE.ExtrudeGeometry(tri, { depth: 0.04, bevelEnabled: false }).translate(0, yb, 0)), GMAT.tymp]);
      P.push([f(new THREE.CapsuleGeometry(0.26, 1.0, 4, 8).translate(0, yb + 0.8, 0.2)), SMAT.marble]);                               // Zeus, standing
      for (const sx of [-1, 1]) {
        P.push([f(new THREE.CapsuleGeometry(0.22, 0.55, 4, 8).translate(sx * 1.6, yb + 0.55, 0.18)), SMAT.marble]);                  // the gods kneeling
        P.push([f(new THREE.CapsuleGeometry(0.2, 0.9, 4, 8).rotateZ(sx * 1.25).translate(sx * 3.4, yb + 0.32, 0.16)), SMAT.marble]);  // and reclining into the corners
      }
      acroterion(P, 0, eb + 4.6, zf - sd * 0.3, 1.3); for (const sx of [-1, 1]) acroterion(P, sx * (W / 2 - 0.2), eb + 2.12, zf - sd * 0.3, 0.75);
    }
    for (const sx of [-1, 1]) antefixes(P, -D / 2 - 0.4, D / 2 + 0.4, eb + 2.1, 7.25, sx * Math.PI / 2, GMAT.clay, 1.05);
    // the cella: dressed stone outside, painted inside, a starry coffered ceiling over the whole colonnade
    const cw = 7, cd = 12, cz = -1.2;
    for (const [x0, z0, x1, z1] of [[-cw / 2, cz - cd / 2, cw / 2, cz - cd / 2], [-cw / 2, cz - cd / 2, -cw / 2, cz + cd / 2], [cw / 2, cz - cd / 2, cw / 2, cz + cd / 2], [-cw / 2, cz + cd / 2, -1.3, cz + cd / 2], [1.3, cz + cd / 2, cw / 2, cz + cd / 2]]) {
      P.push([uvBox(Math.abs(x1 - x0) || 0.6, H, Math.abs(z1 - z0) || 0.6).translate((x0 + x1) / 2, top + H / 2, (z0 + z1) / 2), GMAT.ashlar]); this.wall(ctx, x0, z0, x1, z1, 99, 0.4);
    }
    P.push([uvBox(2.6, H - 3.6, 0.6).translate(0, top + 3.6 + (H - 3.6) / 2, cz + cd / 2), GMAT.ashlar]);
    const lin = (len, h) => { const g = new THREE.PlaneGeometry(len, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * len) / 3); return g; };
    const iw = cw / 2 - 0.31, ib = cz - cd / 2 + 0.31, ifr = cz + cd / 2 - 0.31;
    P.push([lin(cd - 0.62, H).rotateY(Math.PI / 2).translate(-iw, top + H / 2, cz), GMAT.paint], [lin(cd - 0.62, H).rotateY(-Math.PI / 2).translate(iw, top + H / 2, cz), GMAT.paint]);
    P.push([lin(cw - 0.62, H).translate(0, top + H / 2, ib), GMAT.paint]);
    for (const sx of [-1, 1]) P.push([lin(iw - 1.3, H).rotateY(Math.PI).translate(sx * (iw + 1.3) / 2, top + H / 2, ifr), GMAT.paint]);
    const plane = (w, d, k) => { const g = new THREE.PlaneGeometry(w, d), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / k, (uv.getY(i) * d) / k); return g; };
    P.push([plane(cw - 0.62, cd - 0.62, 3).rotateX(-Math.PI / 2).translate(0, top + 0.012, cz), GMAT.floor]);
    P.push([plane(W - 0.45, D - 0.45, 1.6).rotateX(Math.PI / 2).translate(0, eb - 0.015, 0), GMAT.coffer]);
    for (const sx of [-1, 1]) for (const z of [-1.4, 1.0, 3.4]) { column(P, sx * 2.2, top, z, H, 0.3); this.solid(ctx, sx * 2.2, z, 0.36); }
    // Zeus on his stepped base, the pool before him, tripods burning either side, shields hung on the walls
    const sz = cz - cd / 2 + 2.6;
    P.push([uvBox(3.5, 0.3, 3.5).translate(0, top + 0.15, sz), GMAT.ashlar], [uvBox(3.0, 0.8, 3.0).translate(0, top + 0.7, sz), SMAT.marble], [uvBox(3.05, 0.1, 3.05).translate(0, top + 0.98, sz), GMAT.gold], [uvBox(3.2, 0.3, 3.2).translate(0, top + 1.25, sz), SMAT.marble]);
    this.zeus(ctx, 0, top + 1.4, sz, 4.4);
    const pz = sz + 3.5; P.push([plane(2.5, 3.0, 3).rotateX(-Math.PI / 2).translate(0, top + 0.04, pz), GMAT.water]);
    for (const [w, d, x, z] of [[2.86, 0.18, 0, pz - 1.59], [2.86, 0.18, 0, pz + 1.59], [0.18, 3.0, -1.34, pz], [0.18, 3.0, 1.34, pz]]) P.push([uvBox(w, 0.12, d).translate(x, top + 0.06, z), SMAT.marble]);
    for (const sx of [-1, 1]) { tripod(P, sx * 2.45, top, sz - 0.6, 1.25); this.fire(ctx, sx * 2.45, top + 1.4, sz - 0.6, 0.9); this.solid(ctx, sx * 2.45, sz - 0.6, 0.45);
      for (const z of [-0.2, 2.2]) { P.push([new THREE.CylinderGeometry(0.45, 0.45, 0.06, 20).rotateZ(Math.PI / 2).translate(sx * (iw - 0.04), top + 4.3, z), GMAT.bronze], [new THREE.SphereGeometry(0.1, 8, 6).translate(sx * (iw - 0.08), top + 4.3, z), GMAT.gold]); } }
    // the bronze-bound doors, thrown open into the cella
    for (const sx of [-1, 1]) { const leaf = (g) => g.rotateY(-sx * 1.3).translate(sx * 1.3, top, cz + cd / 2 - 0.36);
      P.push([leaf(uvBox(1.25, 3.5, 0.08).translate(-sx * 0.625, 1.75, 0)), GMAT.wood]); for (const y of [0.5, 1.75, 3.0]) P.push([leaf(uvBox(1.2, 0.08, 0.1).translate(-sx * 0.625, y, 0)), GMAT.bronze]); }
    this.stepTops(ctx, W, D, 3, 0.42);                                            // the steps and the platform you walk on
    this.top(ctx, -W / 2, W / 2, -D / 2, D / 2, eb, true);                       // under the roof
  }
  // ---- an abandoned farmhouse: whitewashed walls on a rubble footing, half its tiled roof fallen in, a walled yard with a
  // well, a clay oven, storage jars and an olive, a vine over the door. Inside: the hearth, a loom, shelves, a bed and the
  // chest someone left behind.
  house(s) {
    if (hasPiece('plKitWall')) { this.farmhouse(s); return; }
    const ctx = this.site(s, 0.4), P = ctx.P, W = 8, D = 6, H = 2.8, t = 0.31;
    plasterWall(P, -W / 2, -D / 2, W / 2, -D / 2, H, 0, 1); plasterWall(P, -W / 2, -D / 2 + t, -W / 2, D / 2 - t, H, 0, 2); plasterWall(P, W / 2, -D / 2 + t, W / 2, D / 2 - t, H, 0.55, 3);
    plasterWall(P, -W / 2, D / 2, -0.8, D / 2, H, 0, 4); plasterWall(P, 0.8, D / 2, W / 2, D / 2, H, 0.25, 5);
    for (const [x0, z0, x1, z1] of [[-W / 2, -D / 2, W / 2, -D / 2], [-W / 2, -D / 2, -W / 2, D / 2], [W / 2, -D / 2, W / 2, D / 2], [-W / 2, D / 2, -0.8, D / 2], [0.8, D / 2, W / 2, D / 2]]) this.wall(ctx, x0, z0, x1, z1, H, 0.42);
    // the roof: a ridge along the house, tiles still on the western two-thirds, bare rafters over the rest
    const a = 0.42, ry = H + Math.tan(a) * (D / 2) + 0.14, L = (D / 2 + 0.45) / Math.cos(a), xt = 1.2, slope = (g, sd, x) => g.translate(0, 0, sd * L / 2).rotateX(sd * a).translate(x, ry, 0);
    for (const sd of [-1, 1]) {
      P.push([slope(uvBox(xt + W / 2 + 0.35, 0.1, L).translate(0, 0.05, 0), sd, (xt - W / 2 - 0.35) / 2), SMAT.tile]);
      for (let x = -W / 2 + 0.25, k = 0; x < W / 2; x += 0.9, k++) { const broken = x > xt && k % 2; P.push([slope(uvBox(0.12, 0.14, broken ? L * 0.45 : L).translate(0, -0.07, broken ? -sd * L * 0.27 : 0), sd, x), GMAT.oldWood]); }
    }
    P.push([new THREE.CylinderGeometry(0.11, 0.11, W + 0.6, 8).rotateZ(Math.PI / 2).translate(0, ry - 0.06, 0), GMAT.oldWood], [new THREE.CylinderGeometry(0.15, 0.15, xt + W / 2 + 0.35, 8, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate((xt - W / 2 - 0.35) / 2, ry + 0.08, 0), SMAT.tile]);
    const gab = new THREE.Shape(); gab.moveTo(-D / 2, 0); gab.lineTo(D / 2, 0); gab.lineTo(0, ry - H - 0.1); gab.closePath();   // the west gable still stands
    const gg = new THREE.ExtrudeGeometry(gab, { depth: 0.62, bevelEnabled: false }), guv = gg.attributes.uv; for (let i = 0; i < guv.count; i++) guv.setXY(i, guv.getX(i) / 3, guv.getY(i) / 3);
    P.push([gg.rotateY(Math.PI / 2).translate(-W / 2 - 0.31, H, 0), GMAT.whitewash]);
    for (const z of [-D / 2, D / 2]) P.push([uvBox(W, 0.16, 0.2).translate(0, H + 0.02, z), GMAT.oldWood]);   // wall plates
    this.top(ctx, -W / 2, xt, -D / 2, D / 2, H, true);
    // the doorway and the door, fallen off its hinges; shuttered windows
    for (const sx of [-1, 1]) P.push([uvBox(0.18, 2.25, 0.7).translate(sx * 0.89, 1.125, D / 2), GMAT.oldWood]);
    P.push([uvBox(2.1, 0.24, 0.72).translate(0, 2.4, D / 2), GMAT.oldWood], [uvBox(1.35, 0.07, 2.05).rotateZ(0.08).rotateY(0.5).translate(1.9, 0.08, D / 2 + 1.5), GMAT.oldWood]);
    for (const [x, z, ry2] of [[-1.6, -D / 2 - 0.32, Math.PI], [2.1, -D / 2 - 0.32, Math.PI], [-W / 2 - 0.32, 1.2, -Math.PI / 2]]) {
      const wnd = (g) => g.rotateY(ry2).translate(x, 0, z); P.push([wnd(new THREE.PlaneGeometry(0.75, 0.6).translate(0, 1.75, 0.005)), GMAT.ash]);
      for (const sx of [-1, 1]) P.push([wnd(uvBox(0.36, 0.62, 0.04).translate(sx * 0.18, 0, 0).rotateY(sx * 0.9).translate(sx * 0.38, 1.75, 0.05)), GMAT.oldWood]);
    }
    // inside: the hearth, a loom against the west wall, shelves, a bed, a table and stools, fallen tiles in the open end
    for (let k = 0; k < 9; k++) { const q = (k / 9) * Math.PI * 2; boulder(P, 0.3 + Math.cos(q) * 0.55, 0.08, -0.2 + Math.sin(q) * 0.55, 0.13, SMAT.rock); }
    P.push([new THREE.CylinderGeometry(0.42, 0.45, 0.04, 14).translate(0.3, 0.02, -0.2), GMAT.ash]); for (let k = 0; k < 3; k++) P.push([new THREE.CylinderGeometry(0.05, 0.06, 0.6, 6).rotateZ(Math.PI / 2).rotateY(k * 1.1).translate(0.3, 0.07, -0.2), GMAT.ash]); for (let k = 0; k < 5; k++) P.push([new THREE.IcosahedronGeometry(0.05, 0).translate(0.3 + Math.cos(k * 2.3) * 0.18, 0.05, -0.2 + Math.sin(k * 2.3) * 0.18), GMAT.ember]);
    { const lx = -W / 2 + 0.55, lz = -1.4, lm = (g) => g.translate(lx, 0, lz);
      for (const dz of [-0.75, 0.75]) P.push([lm(uvBox(0.1, 1.9, 0.1).rotateZ(0.12).translate(0, 0.95, dz)), GMAT.wood]);
      P.push([lm(uvBox(0.1, 0.1, 1.7).translate(0.1, 1.85, 0)), GMAT.wood], [lm(new THREE.PlaneGeometry(1.4, 0.9).rotateY(Math.PI / 2).rotateZ(0.12).translate(0.04, 1.35, 0)), GMAT.wool]);
      for (let k = 0; k < 12; k++) P.push([lm(uvBox(0.01, 0.8, 0.01).rotateZ(0.12).translate(0.0, 0.5, -0.66 + k * 0.12)), GMAT.linen], [lm(new THREE.ConeGeometry(0.04, 0.1, 5).translate(-0.05, 0.12, -0.66 + k * 0.12)), GMAT.clay]); }
    for (const y of [1.15, 1.7]) { P.push([uvBox(1.7, 0.05, 0.3).translate(2.0, y, -D / 2 + 0.47), GMAT.wood]); for (let k = 0; k < 4; k++) (k % 2 ? jug : bowl)(P, 1.4 + k * 0.4, y + 0.025, -D / 2 + 0.47, 0.9); }
    P.push([uvBox(0.95, 0.35, 1.95).translate(-W / 2 + 1.0, 0.18, 1.5), GMAT.wood], [uvBox(0.9, 0.12, 1.5).translate(-W / 2 + 1.0, 0.41, 1.7), GMAT.wool], [uvBox(0.6, 0.12, 0.35).translate(-W / 2 + 1.0, 0.43, 0.75), GMAT.linen]);
    P.push([uvBox(1.4, 0.08, 0.9, 1).translate(2, 0.85, -1.4), SMAT.wood]); for (const [x, z] of [[1.4, -1.75], [2.6, -1.75], [1.4, -1.05], [2.6, -1.05]]) P.push([uvBox(0.08, 0.85, 0.08).translate(x, 0.42, z), SMAT.wood]);
    jug(P, 1.7, 0.89, -1.3, 1.1); bowl(P, 2.2, 0.89, -1.5); bowl(P, 2.4, 0.89, -1.2, 0.8);
    for (const [x, z] of [[2.1, -0.55], [1.2, -2.0]]) P.push([new THREE.CylinderGeometry(0.2, 0.18, 0.45, 8).translate(x, 0.22, z), GMAT.wood]);
    for (let k = 0; k < 12; k++) P.push([uvBox(0.32, 0.03, 0.4).rotateX(rr(-0.4, 0.4)).rotateY(rr(0, 3)).translate(rr(1.8, 3.5), 0.03 + rr(0, 0.1), rr(-1.8, 1.8)), SMAT.tile]);
    P.push([uvBox(0.14, 0.14, 2.6).rotateX(0.35).rotateY(0.6).translate(2.6, 0.5, 0.6), GMAT.oldWood]);
    pithos(P, -2.6, -0.25, 2.1, 0.7); P.push([new THREE.CylinderGeometry(0.5, 0.6, 0.03, 12).translate(-2.0, 0.015, 2.3), new THREE.MeshStandardMaterial({ color: 0xc9a85a, roughness: 1 })]);   // a cracked jar, its grain spilt
    this.oldChest(ctx, -1.8, -D / 2 + 0.8, 0);
    // the yard: a low dry-stone wall with a gate, a vine on a pergola over the door, the well, the oven, jars, firewood
    const yz = D / 2 + 6;
    for (const [x0, z0, x1, z1] of [[-W / 2, D / 2 + 0.4, -W / 2, yz], [-W / 2, yz, -1.2, yz], [1.2, yz, W / 2, yz], [W / 2, yz, W / 2, D / 2 + 0.4]]) { rubble(P, x0, z0, x1, z1, 1.0, SMAT.stone, 0.25); this.wall(ctx, x0, z0, x1, z1, 1.0, 0.4); }
    for (const sx of [-1, 1]) { P.push([uvBox(0.55, 1.5, 0.55).translate(sx * 1.45, 0.75, yz), GMAT.ashlar], [uvBox(0.68, 0.14, 0.68).translate(sx * 1.45, 1.55, yz), GMAT.ashlar]); this.solid(ctx, sx * 1.45, yz, 0.4); }
    for (const sx of [-1, 1]) { P.push([new THREE.CylinderGeometry(0.08, 0.09, 2.45, 7).translate(sx * 1.5, 1.22, D / 2 + 2.5), GMAT.oldWood], [uvBox(0.1, 0.1, 2.7).translate(sx * 1.5, 2.45, D / 2 + 1.3), GMAT.oldWood]); this.solid(ctx, sx * 1.5, D / 2 + 2.5, 0.15); }
    for (let z = D / 2 + 0.3; z < D / 2 + 2.7; z += 0.55) P.push([uvBox(3.3, 0.06, 0.06).translate(0, 2.53, z), GMAT.oldWood]);
    leaves(P, 0, 2.5, D / 2 + 1.4, 3.8, 2.9, 0.35, 16, 5); for (let k = 0; k < 6; k++) P.push([new THREE.SphereGeometry(0.07, 6, 4).translate(rr(-1.4, 1.4), 2.42, D / 2 + rr(0.4, 2.4)), new THREE.MeshStandardMaterial({ color: 0x4a2a52, roughness: 0.6 })]);   // grapes
    { const wx = 2.4, wz = D / 2 + 3.3; P.push([new THREE.CylinderGeometry(0.75, 0.8, 0.8, 16, 1, true).translate(wx, 0.4, wz), SMAT.stone], [new THREE.CylinderGeometry(0.7, 0.7, 0.02, 16).translate(wx, 0.55, wz), GMAT.ash], [new THREE.TorusGeometry(0.75, 0.08, 6, 16).rotateX(Math.PI / 2).translate(wx, 0.8, wz), SMAT.stone]);
      for (const sx of [-1, 1]) P.push([uvBox(0.1, 1.9, 0.1).translate(wx + sx * 0.8, 0.95, wz), GMAT.oldWood]); P.push([new THREE.CylinderGeometry(0.06, 0.06, 1.75, 6).rotateZ(Math.PI / 2).translate(wx, 1.85, wz), GMAT.oldWood], [uvBox(0.01, 1.0, 0.01).translate(wx, 1.35, wz), GMAT.linen], [new THREE.CylinderGeometry(0.15, 0.12, 0.25, 8, 1, true).translate(wx, 0.85, wz), GMAT.oldWood]);
      this.solid(ctx, wx, wz, 0.9); }
    { const ox = -3.0, oz = D / 2 + 1.6; P.push([new THREE.SphereGeometry(0.85, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(ox, 0.3, oz), GMAT.clay], [new THREE.CylinderGeometry(0.95, 1.0, 0.3, 14).translate(ox, 0.15, oz), SMAT.stone], [new THREE.CircleGeometry(0.3, 10, 0, Math.PI).translate(ox, 0.3, oz + 0.86), GMAT.ash]);
      P.push([new THREE.CylinderGeometry(0.35, 0.38, 0.18, 12).translate(ox + 1.1, 0.09, oz + 0.3), SMAT.stone]); this.solid(ctx, ox, oz, 1.0); }
    const sub = { sub: 'Abandoned house' };   // (the jars and the firewood worth searching: stash)
    for (const [x, z, sc] of [[-3.3, D / 2 + 4.5, 0.9], [-2.4, D / 2 + 5.2, 0.8], [-3.4, D / 2 + 5.4, 0.75]]) { this.stash(ctx, 'pithos', () => pithos(P, x, -0.35, z, sc), x, z, 0, sub); this.solid(ctx, x, z, 0.5 * sc); }
    for (const [x, y, z, sc, tilt, rot] of [[3.4, 0, D / 2 + 0.7, 1.0, 0.18, 0], [3.0, 0.22, D / 2 + 1.3, 1.0, 1.45, 0.8], [3.55, 0, D / 2 + 1.1, 0.9, 0, 0]]) this.stash(ctx, 'amphora', () => amphora(P, x, y, z, sc, tilt, rot), x, z, 0, sub);
    this.stash(ctx, 'woodpile', () => firewood(P, -2.2, 0, D / 2 + 0.55, Math.PI / 2, 1.3, 3), -2.2, D / 2 + 0.55, 0, sub); cartWheel(P, W / 2 - 0.25, 0, D / 2 + 4.6, Math.PI / 2, 0.18);
    this.plant(ctx, 'olive', 1, 2.6, 0, D / 2 + 5.4, 1.15); this.solid(ctx, 2.6, D / 2 + 5.4, 0.6);
    this.finish(ctx, { w: W + 1.5, d: D + 1.5 });
  }
  // the chest someone left behind (starter loot: trial.js opens its lid), turned rot
  oldChest(ctx, x, z, rot) { this.chest(ctx, x, z, rot, { id: 'houseChest', items: [['rope', 6], ['leather', 2], ['olive', 5], ['crudeDagger', 1], ['resin', 2], ['torch', 1]] }); }
  // An old chest to search, at x, y, z turned rot (trial.js opens it and keeps its id in what's been looted): the packs'
  // wooden one, its lid on a hinge along the back, or carved boxes without the pack. use: { id, items, sub (where it is) }
  chest(ctx, x, z, rot, use, y = 0) {
    const chest = new THREE.Group(); chest.position.set(x, y, z); chest.rotation.y = rot; ctx.grp.add(chest);
    const C = chestParts(), mk = ([g, m], o = chest) => { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; o.add(q); return q; };
    let lid;
    if (C) { for (const p of C.body) mk(p); lid = new THREE.Group(); lid.position.set(0, C.hinge[0], C.hinge[1]); chest.add(lid); for (const p of C.lid) mk(p, lid); }
    else {
      mk([uvBox(1, 0.55, 0.6, 1).translate(0, 0.28, 0), GMAT.wood]); for (const bx of [-0.35, 0.35]) mk([uvBox(0.08, 0.57, 0.62).translate(bx, 0.28, 0), GMAT.bronze]);
      lid = mk([uvBox(1.04, 0.12, 0.64, 1), SMAT.bronze]); lid.position.y = 0.6;
    }
    this.solid(ctx, x, z, 0.55, 0.75, y);
    this.uses.push({ kind: 'loot', at: this.w(ctx, x, z, y), r: 1.8, lid, ...use });
  }
  // ---- The props worth searching (game/loot.js: what each kind holds, and E there): a jar, a basket, a woodpile... put on
  // the site's list as ever (parts: what it pushed, or a function that pushes it), at x, y, z in the site's frame, found by
  // looking within r of it (none without anything to show: a pack piece missing). Its
  // id is its site and where it stands in it (the town and the farmhouse by name, being one each), never its place in a
  // list, so what a save remembers doesn't move when props are added. finish() notes where its triangles went in the
  // merged meshes (ranges), so emptying it moves its own corners there and costs no mesh of its own; a far version
  // (farVersion) keeps it as it stood, too small to tell from there.
  stash(ctx, kind, parts, x, z, y = 0, { r = 1.2, sub } = {}) {
    if (typeof parts === 'function') { const n = ctx.P.length; parts(); parts = ctx.P.slice(n); } if (!parts.length) return null;
    const s = ctx.s, key = s.kind === 'house' || s.kind === 'town' ? s.kind : `${s.kind}@${Math.round(s.x)},${Math.round(s.z)}`;
    const st = { id: `${key}:${kind}@${x.toFixed(1)},${z.toFixed(1)}`, kind, ctx, geos: parts.map((p) => p[0]), at: this.w(ctx, x, z, y), r, sub };
    this.stores.push(st); return st;
  }
  // A store searched, shown so (look, loot.js KINDS): 'pile', a woodpile down to its bottom layer of logs; 'heap', sacks
  // and straw, what lies across the top taken and the rest slumped half down, empty; 'pot', jars and amphorae, what was
  // stacked on them gone and each one standing tipped over on its side (outward, from a group); 'basket', the same with
  // what lay in it gone. Done on its pieces: the runs of triangles joined by shared corners (a jar and each handle, every
  // log), those on the ground each carrying what rests within its outline (its handles, lid or contents).
  empty(st, look) {
    if (st.emptied) return; st.emptied = true; if (!look || !st.ranges) return;
    const parts = [];
    for (const { mesh, o, n } of st.ranges) {
      const p = mesh.geometry.attributes.position.array, par = Int32Array.from({ length: n }, (_, i) => i), seen = new Map();
      const find = (i) => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
      for (let i = 0; i < n; i++) { const j = (o + i) * 3, k = `${Math.round(p[j] * 500)},${Math.round(p[j + 1] * 500)},${Math.round(p[j + 2] * 500)}`, s = seen.get(k); if (s === undefined) seen.set(k, i); else par[find(i)] = find(s); }
      for (let i = 0; i < n; i += 3) { par[find(i + 1)] = find(i); par[find(i + 2)] = find(i); }
      const by = new Map();
      for (let i = 0; i < n; i++) { const r = find(i), j = (o + i) * 3; let q = by.get(r); if (!q) by.set(r, (q = { mesh, vs: [], b: [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity] })); q.vs.push(o + i); for (let c = 0; c < 3; c++) { q.b[c] = Math.min(q.b[c], p[j + c]); q.b[c + 3] = Math.max(q.b[c + 3], p[j + c]); } }
      parts.push(...by.values());
    }
    if (!parts.length) return;
    const y0 = Math.min(...parts.map((q) => q.b[1])), h = Math.max(...parts.map((q) => q.b[4])) - y0, eps = Math.max(0.03, h * 0.08), wide = (q) => Math.max(q.b[3] - q.b[0], q.b[5] - q.b[2]);
    const ground = parts.filter((q) => q.b[1] <= y0 + eps), groups = new Map(ground.map((q) => [q, [q]])), gone = [];
    for (const u of parts) {
      if (groups.has(u)) continue; if (look === 'pile') { gone.push(u); continue; }
      // (its host: the smallest piece on the ground whose outline, a little grown, holds this one's)
      const host = ground.filter((q) => { const m = Math.max(0.05, 0.15 * wide(q)); return u.b[0] >= q.b[0] - m && u.b[3] <= q.b[3] + m && u.b[2] >= q.b[2] - m && u.b[5] <= q.b[5] + m; }).sort((a, b) => wide(a) - wide(b))[0];
      const inner = host && Math.abs((u.b[0] + u.b[3] - host.b[0] - host.b[3]) / 2) < 0.35 * (host.b[3] - host.b[0]) && Math.abs((u.b[2] + u.b[5] - host.b[2] - host.b[5]) / 2) < 0.35 * (host.b[5] - host.b[2]);
      if (!host || (look === 'basket' && inner)) gone.push(u); else groups.get(host).push(u);
    }
    const touched = new Set(), mid = (q) => [(q.b[0] + q.b[3]) / 2, (q.b[2] + q.b[5]) / 2];
    const move = (list, f) => { for (const q of list) { const P = q.mesh.geometry.attributes.position.array, N = q.mesh.geometry.attributes.normal.array; touched.add(q.mesh); for (const v of q.vs) f(P, N, v * 3); } };
    for (const q of gone) { const j = q.vs[0] * 3, [x, y, z] = [q.mesh.geometry.attributes.position.array[j], q.mesh.geometry.attributes.position.array[j + 1], q.mesh.geometry.attributes.position.array[j + 2]]; move([q], (P, N, i) => { P[i] = x; P[i + 1] = y; P[i + 2] = z; }); }   // (each piece taken folded to a point: nothing left to draw)
    const r = seeded([...st.id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 2147483646, 7) + 1), all = ground.reduce((a, q) => [a[0] + mid(q)[0] / ground.length, a[1] + mid(q)[1] / ground.length], [0, 0]);
    for (const [host, list] of groups) {
      const [cx, cz] = mid(host), hh = host.b[4] - host.b[1];
      if (look === 'heap') { move(list, (P, N, i) => { P[i] = cx + (P[i] - cx) * 1.12; P[i + 1] = host.b[1] + (P[i + 1] - host.b[1]) * 0.5; P[i + 2] = cz + (P[i + 2] - cz) * 1.12; }); continue; }
      if (look === 'pile' || hh < (look === 'basket' ? 0.4 : 0.7) * wide(host)) continue;   // (a tray or a flat dish stays as it lies)
      // tipped over toward d (from the group's middle, or a way of its own), turned 85° about the level line across d through
      // a point its own half-width up, so it comes to rest on its side
      let dx = cx - all[0], dz = cz - all[1]; if (Math.hypot(dx, dz) < 0.1) { const a = r() * Math.PI * 2; dx = Math.cos(a); dz = Math.sin(a); } const l = Math.hypot(dx, dz); dx /= l; dz /= l;
      const R = wide(host) / 2, py = host.b[1] + R, q = new THREE.Quaternion().setFromAxisAngle(_tip.set(dz, 0, -dx), 1.48), m = new THREE.Matrix4().makeRotationFromQuaternion(q);
      move(list, (P, N, i) => { _tip.set(P[i] - cx, P[i + 1] - py, P[i + 2] - cz).applyMatrix4(m); P[i] = _tip.x + cx; P[i + 1] = _tip.y + py; P[i + 2] = _tip.z + cz; _tip.set(N[i], N[i + 1], N[i + 2]).applyMatrix4(m); N[i] = _tip.x; N[i + 1] = _tip.y; N[i + 2] = _tip.z; });
    }
    for (const { mesh, o, n } of st.ranges) if (touched.has(mesh)) for (const a of [mesh.geometry.attributes.position, mesh.geometry.attributes.normal]) { a.addUpdateRange(o * 3, n * 3); a.needsUpdate = true; }
    SHADOW.farDirty = true;   // (the far shadow map holds only what stands still: drawn again)
  }
  // ---- A house from the Ancient Empire kit's pieces (site-pack.js: one model each), laid out on the kit's 2.5 m grid the
  // way compose.py lays out the town's whole, but piece by piece so a site can leave out what it likes. o: { x, z (its
  // middle, site-local), rot (a quarter turn: its front, with the doorway, faces +z turned so), w, d (bays across and
  // deep), door (the front's doorway bay), windows, fallen (a stump of wall), gone (nothing): [[side, bay]...] with the
  // sides 0 front, 1 right, 2 back, 3 left, each running anticlockwise; roof: false, or { holes: [bay...] }: panels left
  // out of its front slope }. Registers its walls (the doorway clear), its roof bay by bay less the holes, and each hole's
  // edges, which a roof patch snaps to (anchorsNear; build.js).
  kitHouse(ctx, o) {
    const W = o.w * BAY, D = o.d * BAY, c = Math.cos(o.rot), s = Math.sin(o.rot), P = ctx.P, has = (k, sd, i) => (o[k] || []).some(([a, b]) => a === sd && b === i);
    const at = (hx, hz) => { const u = hx - W / 2, v = hz + D / 2; return [o.x + u * c + v * s, o.z - u * s + v * c]; };
    const put = (k, hx, y, hz, r) => { const [x, z] = at(hx, hz); P.push(...pieceAt(k, x, y, z, o.rot + r)); };
    const wall = (a, b, h) => { const [x0, z0] = at(...a), [x1, z1] = at(...b); this.wall(ctx, x0, z0, x1, z1, h, 0.25); };
    const box = (hx0, hx1, hz0, hz1, y) => { const [ax, az] = at(hx0, hz0), [bx, bz] = at(hx1, hz1); this.top(ctx, Math.min(ax, bx), Math.max(ax, bx), Math.min(az, bz), Math.max(az, bz), y, true); };
    for (const [sd, n] of [[0, o.w], [1, o.d], [2, o.w], [3, o.d]]) for (let i = 0; i < n; i++) {
      if (has('gone', sd, i)) continue;
      // (where bay i of side sd starts and which way it runs: compose.py's, its y turned to our -z)
      const [hx, hz, r] = [[i * BAY, 0, 0], [W, -i * BAY, Math.PI / 2], [W - i * BAY, -D, Math.PI], [0, -D + i * BAY, -Math.PI / 2]][sd], e = (t) => [hx + Math.cos(r) * t, hz - Math.sin(r) * t];
      const fallen = has('fallen', sd, i), door = sd === 0 && i === o.door;
      put(fallen ? 'plKitHalf' : door ? 'plKitDoor' : has('windows', sd, i) ? 'plKitWindow' : 'plKitWall', hx, 0, hz, r);
      if (door) { wall(e(0), e(0.5), STOREY); wall(e(BAY - 0.5), e(BAY), STOREY); } else wall(e(0), e(BAY), fallen ? 1.5 : STOREY);   // (the doorway a metre clear)
    }
    for (const [hx, hz, r] of [[0, 0, Math.PI], [W, 0, -Math.PI / 2], [W, -D, 0], [0, -D, Math.PI / 2]]) put('plKitEnd', hx, 0, hz, r);
    if (o.roof) {
      const holes = o.roof.holes || [], up = STOREY + PITCH;
      for (let j = 0; j < o.d; j++) { const front = j < o.d / 2, z0 = front ? -j * BAY : -(j + 1) * BAY;
        for (let i = 0; i < o.w; i++) {
          if (front && holes.includes(i)) { for (const t of [0, 0.5, 1]) for (const [y, hz] of [[STOREY, z0], [up, z0 - BAY]]) { const [x, z] = at((i + t) * BAY, hz), q = this.w(ctx, x, z, y); q.rot = ctx.rot + o.rot; this.anchors.push(q); } continue; }
          put('plKitRoof', front ? i * BAY : (i + 1) * BAY, STOREY, z0, front ? 0 : Math.PI); box(i * BAY, (i + 1) * BAY, -j * BAY, -(j + 1) * BAY, STOREY);
        }
        for (const hx of [0, W]) put('plKitRoofSide', hx, STOREY, z0, front ? 0 : Math.PI);
      }
    }
  }
  // The farmhouse (tester, 20 Nov: "the pillars are in the middle of the house door... restructure it to be like an
  // abandoned house, but also looking good, realistic"): a Greek farmstead from the kit's pieces. The house, three bays by
  // two, its doorway in the middle of the front, under a porch (a pastas) of the same tiles on square piers that stand
  // either side of the door, never in front of it; the porch's eastern bay has come down with its pier, the panel slid to
  // lean on the wall under the window. The roof is whole but for one panel over the eastern end: a hole the rain comes in
  // by, for you to patch (no house is ever perfect). Along the yard's west side the storeroom, roofless, its yard wall down
  // to a stump and its back broken through; round the yard a dry-stone wall with a gateway, broken in the south-east. Inside:
  // the old hearth, the loom by the west wall, a couch, shelves, the chest someone left behind, a table; tiles and a rafter
  // fallen under the hole. In the yard: the well, the bread oven, a vine on its pergola, jars, firewood, an olive.
  farmhouse(s) {
    const ctx = this.site(s, 0.4), P = ctx.P, r = seeded(31), rr2 = (a, b) => a + r() * (b - a), put = (k, x, z, rot = 0, sc = 1, y = 0) => P.push(...piece(k, x, y, z, rot, sc));
    for (let k = 0; k < 92; k++) rnd();   // (as many draws on the shared dice as the farmhouse before this one made, so every site after it comes out as it did)
    this.kitHouse(ctx, { x: 0, z: -2, rot: 0, w: 3, d: 2, door: 1, windows: [[0, 0], [0, 2], [1, 0], [2, 2], [3, 1]], roof: { holes: [2] } });
    this.kitHouse(ctx, { x: -5, z: 3, rot: Math.PI / 2, w: 2, d: 1, door: 1, fallen: [[0, 0], [2, 1], [3, 0]], roof: false });
    { const flags = (x0, x1, z0, z1) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / 2.4, uv.getY(i) * (z1 - z0) / 2.4); P.push([g.rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0.03, (z0 + z1) / 2), SMAT.flags]); };
      flags(-3.65, 3.65, -4.4, 0.4); flags(-3.65, 3.75, 0.62, 3.0); flags(-6.15, -3.85, 0.6, 5.4); }   // (worn flags: the house, the porch, the storeroom)
    // the porch: two piers either side of the doorway, a beam over them, its roof of two bays; the third bay fallen
    const PZ = 2.8, PY = 2.25;
    for (const x of [-1.25, 1.25]) { put('plKitPier', x, PZ, 0, [0.82, PY / 3, 0.82]); this.solid(ctx, x, PZ, 0.3, PY); }
    P.push([uvBox(5.2, 0.2, 0.22).translate(-1.15, PY - 0.1, PZ), GMAT.oldWood]);
    for (const x of [-3.75, -1.25]) P.push(...pieceAt('plKitRoof', x, PY, PZ + 0.2, 0));
    P.push(...pieceAt('plKitRoofSide', -3.75, PY, PZ + 0.2, 0));
    this.top(ctx, -3.75, 1.25, 0.5, PZ + 0.2, PY, true);
    {   // (the fallen bay: its panel slid off the wall to lean against it under the window, its pier broken off at the knee and the rest lying where it fell)
      for (const [g, m] of pieceAt('plKitRoof', 0, 0, 0, 0)) P.push([g.rotateX(0.52).rotateZ(0.05).rotateY(-0.06).translate(1.3, 0.05, 2.45), m]);
      this.wall(ctx, 1.5, 1.6, 3.7, 1.6, 1.6, 0.6);
      put('plKitPier', 3.55, PZ, 0, [0.82, 0.24, 0.82]); this.solid(ctx, 3.55, PZ, 0.3, 0.8);
      for (const [g, m] of piece('plKitPier', 0, 0, 0, 0, [0.82, 0.5, 0.82])) P.push([g.rotateZ(-Math.PI / 2 + 0.08).rotateY(-0.12).translate(3.85, 0.2, 3.1), m]);
      this.wall(ctx, 4.0, 3.1, 5.2, 3.25, 0.5, 0.3);
      P.push([uvBox(0.2, 0.2, 2.2).rotateX(0.35).rotateY(1.2).translate(2.6, 0.35, 3.5), GMAT.oldWood]);   // (its stretch of beam)
      for (let k = 0; k < 14; k++) P.push([uvBox(0.32, 0.03, 0.4).rotateX(rr2(-0.4, 0.4)).rotateY(rr2(0, 3)).translate(rr2(1.6, 4.6), 0.03 + rr2(0, 0.12), rr2(2.8, 4.6)), SMAT.tile]);
      for (let k = 0; k < 6; k++) boulder(P, rr2(1.8, 4.8), 0.02, rr2(3.0, 4.4), rr2(0.12, 0.22), SMAT.stone, 1.3, 0.6, 1); }
    // the hole: three old rafters across it under where the tiles were, one broken off and hanging, and what fell in
    { const a = Math.atan2(PITCH, BAY), L = Math.hypot(PITCH, BAY);
      for (const [x, k] of [[1.65, 1], [2.5, 0.42], [3.35, 1]]) P.push([uvBox(0.13, 0.13, L * k).translate(0, 0, -L * k / 2).rotateX(a).translate(x, STOREY - 0.09, 0.5), GMAT.oldWood]);
      P.push([uvBox(0.13, 0.13, 1.4).rotateX(-1.1).translate(2.5, STOREY - 0.75, 0.0), GMAT.oldWood]);
      for (let k = 0; k < 16; k++) P.push([uvBox(0.32, 0.03, 0.4).rotateX(rr2(-0.4, 0.4)).rotateY(rr2(0, 3)).translate(rr2(1.5, 3.5), 0.04 + rr2(0, 0.1), rr2(-1.8, 0.2)), SMAT.tile]);
      P.push([uvBox(0.14, 0.14, 2.4).rotateX(0.32).rotateY(0.7).translate(2.3, 0.42, -0.9), GMAT.oldWood]); }
    // inside: the cold hearth (a fire can be built on it again), the loom, the couch, the shelves, the chest, the table, a jar
    { const hx = -0.5, hz = -2.1; P.push([new THREE.CylinderGeometry(0.55, 0.6, 0.04, 14).translate(hx, 0.04, hz), GMAT.ash]);
      for (let k = 0; k < 3; k++) P.push([new THREE.CylinderGeometry(0.05, 0.06, 0.6, 6).rotateZ(Math.PI / 2).rotateY(k * 1.1).translate(hx, 0.09, hz), GMAT.ash]);
      for (let k = 0; k < 8; k++) { const q = (k / 8) * Math.PI * 2; boulder(P, hx + Math.cos(q) * 0.72, 0.06, hz + Math.sin(q) * 0.72, 0.12, SMAT.rock); } }
    put('plLoom', -3.2, -3.1, Math.PI / 2); this.solid(ctx, -3.2, -3.6, 0.4, 2); this.solid(ctx, -3.2, -2.6, 0.4, 2);
    put('plBed', -2.15, -3.85, 0); this.solid(ctx, -2.75, -3.85, 0.5, 0.9); this.solid(ctx, -1.55, -3.85, 0.5, 0.9); P.push([uvBox(0.6, 0.1, 0.32).translate(-2.95, 0.62, -3.85), GMAT.linen]);
    for (const y of [1.15, 1.7]) { P.push([uvBox(1.7, 0.05, 0.3).translate(0.2, y, -4.22), GMAT.wood]); for (let k = 0; k < 4; k++) (k % 2 ? jug : bowl)(P, -0.4 + k * 0.4, y + 0.025, -4.22, 0.9); }
    this.oldChest(ctx, 2.95, -3.85, 0);
    put('plTable', 2.95, -2.35, Math.PI / 2); this.solid(ctx, 2.95, -2.75, 0.45, 0.8); this.solid(ctx, 2.95, -1.95, 0.45, 0.8);
    put('plStool', 2.2, -2.6, 0.4); jug(P, 2.9, 0.78, -2.6, 1.1); bowl(P, 3.0, 0.78, -2.1);
    pithos(P, -3.05, -0.25, -0.2, 0.7); P.push([new THREE.CylinderGeometry(0.5, 0.6, 0.03, 12).translate(-2.5, 0.035, -0.4), new THREE.MeshStandardMaterial({ color: 0xc9a85a, roughness: 1 })]);   // a cracked jar, its grain spilt
    // the storeroom: its jars, a heap of the roof that fell in, a beam across the breach, straw
    // (these, the woodpile and basket on the porch and the jars in the yard worth searching: stash, game/loot.js)
    const sub = { sub: 'Abandoned house' }, keep = (kind, k, x, z, rot, sc) => this.stash(ctx, kind, () => put(k, x, z, rot, sc), x, z, 0, sub);
    for (const [x, z, sc] of [[-5.7, 1.2, 0.9], [-5.6, 2.1, 0.8], [-4.4, 1.0, 0.75]]) { this.stash(ctx, 'pithos', () => pithos(P, x, -0.3, z, sc), x, z, 0, sub); this.solid(ctx, x, z, 0.5 * sc); }
    this.stash(ctx, 'amphora', () => amphora(P, -5.8, 0, 3.2, 1.0, 1.4, 0.4), -5.8, 3.2, 0, sub); this.stash(ctx, 'amphora', () => amphora(P, -5.5, 0, 4.6, 0.9), -5.5, 4.6, 0, sub); keep('bundle', 'twStrawBundle', -4.5, 4.7, 0.6);
    for (let k = 0; k < 10; k++) boulder(P, rr2(-5.9, -4.2), 0.02, rr2(2.6, 4.2), rr2(0.15, 0.32), SMAT.stone, 1.3, 0.6, 1);
    for (let k = 0; k < 12; k++) P.push([uvBox(0.32, 0.03, 0.4).rotateX(rr2(-0.5, 0.5)).rotateY(rr2(0, 3)).translate(rr2(-6.0, -4.0), 0.05 + rr2(0, 0.2), rr2(2.4, 4.8)), SMAT.tile]);
    P.push([uvBox(0.16, 0.16, 3.0).rotateX(0.5).rotateY(0.15).translate(-5.0, 0.8, 3.4), GMAT.oldWood]); this.solid(ctx, -5.2, 3.6, 0.6, 1.2);
    for (const [z, k] of [[1.3, 1], [2.4, 0.55]]) P.push([uvBox(2.7 * k, 0.16, 0.16).translate(-3.75 - 1.35 * k, STOREY - 0.12, z), GMAT.oldWood]);   // (the last of its roof beams, one broken off)
    for (let k = 0; k < 14; k++) { const t = r(), [x, z] = t < 0.5 ? [-3.75 + rr2(-0.5, 0.6), rr2(3.1, 5.4)] : [rr2(-6.1, -3.9), 5.5 + rr2(-0.5, 0.6)]; boulder(P, x, 0.05, z, rr2(0.14, 0.3), SMAT.stone, 1.3, 0.7, 1); }   // (the fallen walls' stones)
    // the porch: firewood stacked against the storeroom, a basket
    keep('woodpile', 'twLogs', -3.2, 1.5, Math.PI / 2, 0.9); this.solid(ctx, -3.2, 1.5, 0.4, 1); keep('basket', 'twBasket', -2.2, 0.9, 0.5, 0.9);
    // the yard's walls: dry stone, a gateway on the south, the south-east fallen half down
    const yz = 9, wall = (a, b, c, d, h, ruin = 0) => { rubble(P, a, b, c, d, h, SMAT.stone, ruin, rr2); this.wall(ctx, a, b, c, d, h * (ruin ? 0.7 : 1), 0.4); };
    wall(-6.25, 5.6, -6.25, yz, 1.0); wall(-6.25, yz, -1.2, yz, 1.0); wall(1.2, yz, 5.5, yz, 1.0, 0.55); wall(5.5, yz, 5.5, 0.6, 1.0); wall(5.5, 0.6, 3.95, 0.6, 1.0);
    for (const sx of [-1, 1]) { P.push([uvBox(0.55, 1.5, 0.55).translate(sx * 1.45, 0.75, yz), GMAT.ashlar], [uvBox(0.68, 0.14, 0.68).translate(sx * 1.45, 1.55, yz), GMAT.ashlar]); this.solid(ctx, sx * 1.45, yz, 0.4); }
    // the yard: the vine on its pergola in the north-east corner with a table under it, the well, the oven, the jars
    put('twPergola', 4.3, 4.9, 0, 0.95); for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.solid(ctx, 4.3 + sx * 1.05, 4.9 + sz * 1.05, 0.15);
    leaves(P, 4.3, 2.95, 4.9, 2.8, 2.6, 0.35, 16, 5); for (let k = 0; k < 6; k++) P.push([new THREE.SphereGeometry(0.07, 6, 4).translate(4.3 + rr2(-1.1, 1.1), 2.86, 4.9 + rr2(-1, 1)), new THREE.MeshStandardMaterial({ color: 0x4a2a52, roughness: 0.6 })]);   // grapes
    put('twBench', 4.75, 4.9, Math.PI / 2, 0.9); this.solid(ctx, 4.75, 4.9, 0.5, 0.6);
    put('twWell', 2.3, 7.6, 0.3, 0.75); this.solid(ctx, 2.3, 7.6, 1.2);
    put('twKiln', -4.7, 7.5, 1.2, 0.72); this.solid(ctx, -4.7, 7.5, 0.85, 1.3);
    for (const [kind, k, x, z, rad, sc] of [['jars', 'twJars', -2.6, 8.2, 0.6, 0.9], ['amphora', 'twVase', -5.6, 6.1, 0.3, 0.9], ['jar', 'twJar', -5.0, 6.0, 0.3, 1]]) { keep(kind, k, x, z, (x * 7 + z) % 6.3, sc); this.solid(ctx, x, z, rad, 1.2); }
    cartWheel(P, 5.2, 0, 1.6, Math.PI / 2, 0.18);
    this.plant(ctx, 'olive', 1, 8.6, 0, 5.2, 0.85); this.solid(ctx, 8.6, 5.2, 0.5);   // (outside the yard's east wall)
    { const c = this.w(ctx, -5, 3); clearGrass('farmWing', { x: c.x, z: c.z, hw: 1.35, hd: 2.65, rot: ctx.rot }); }   // (no grass in the storeroom)
    this.finish(ctx, { x: 0, z: -0.8, w: 7.8, d: 7.9 });
  }
  // ---- the Labyrinth: the Minotaur's ruined arena. Three broken rings of wall with offset gaps, a ring of columns, a
  // raised altar in the middle; braziers, bones and fallen statues about the corridors. With the pack: ashlar walls between
  // square posts (each length sunk to its own broken height), the gate's two great columns under a beam and the bull's horns,
  // Doric columns (the broken ones stumps among their drums), the altar a pack plinth on a stepped dais.
  labyrinth(s) {
    const ctx = this.site(s, 0), P = ctx.P, pack = hasPiece('plWall'), Q = {};   // (Q: the pack walls by ring and quarter, drawn apart so a length in the camera's way fades alone)
    // its own dice for the decoration, so the other sites (and their clues) come out as they always have
    let ls = 1234; const lr = (a, b) => a + (((ls = (ls * 16807) % 2147483647) - 1) / 2147483646) * (b - a), dr = dice(9090);
    // the gaps are remembered, so the Minotaur and the dead can find their way through the rings (navTarget)
    const gaps = { 22: [], 15: [], 9: [] };
    // What the Minotaur's coming breaks (ruinOf, ruin): the maze, nearly all of it (the user, 25 Nov: half fallen, it
    // pinned him and his dead in its corridors and the fight was a farce; Valheim's arenas are open ground with a few
    // great stones to put between you and the beast). The gate stands, and of the walls only STANDS: four lengths of the
    // outer ring alone a quarter of the way round from each other and two of the middle one, each among the tallest of
    // its ring, cover to hide behind and to lead him round; the inner ring goes entirely, and half the columns topple
    // along the corridor. Each length of wall that falls tips outward over its foot in two pieces, and leaves a heap of
    // rubble there and blocks thrown out across the floor. (Its own dice, ruinDice: the decoration's and the other sites'
    // come out as they always have. A save with the Labyrinth broken loads into this: save.js breaks it as it is built now.)
    const RU = this.ruinOf('labyrinth', ctx), STANDS = { 22: [4, 9, 13, 17], 15: [0, 8], 9: [] }, FALLS = (R, i) => !STANDS[R].includes(i);
    const into = (list, fn) => { const keep = this.solids; this.solids = list; fn(); this.solids = keep; }, lump = (x, z, r, h = 0.9) => { const p = this.w(ctx, x, z); RU.rubble.push({ x: p.x, z: p.z, r, y: p.y, h }); };
    for (const [R, gap, ruin] of [[22, 0.3, 0.45], [15, 2.1, 0.35], [9, 4.2, 0.25]]) {
      const n = Math.ceil(R * 0.9), hs = [], q = (a) => (Q[R + ':' + Math.floor(a / (Math.PI / 2)) % 4] ||= []), segs = [];
      for (let i = 0; i < n; i++) { const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2; if (Math.abs(Math.sin((a0 - gap) / 2)) < 0.12) { gaps[R].push([a0, a1]); hs.push(0); continue; }
        const x0 = Math.cos(a0) * R, z0 = Math.sin(a0) * R, x1 = Math.cos(a1) * R, z1 = Math.sin(a1) * R, h = 3.2 * (1 - ruin * Math.abs(Math.sin(i * 1.7 + R))); hs.push(h);
        const falls = FALLS(R, i), sg = falls ? (segs[i] = { x0, z0, x1, z1, h, a0, parts: [[], []] }) : null, len = Math.hypot(x1 - x0, z1 - z0), ang = -Math.atan2(z1 - z0, x1 - x0);
        if (pack) {   // (a 5 m length of ashlar stretched along the chord, sunk into the ground to its height: the courses stay true)
          if (!falls) q(a0).push(...piece('plWall', (x0 + x1) / 2, h - 4.51, (z0 + z1) / 2, ang, [len / 5 + 0.02, 1, 1.1]));
          else for (const k of [0, 1]) sg.parts[k].push(...piece('plWall', x0 + (x1 - x0) * (0.25 + k * 0.5), -0.4, z0 + (z1 - z0) * (0.25 + k * 0.5), ang, [len / 10 + 0.01, (h + 0.4) / 4.51, 1.1]));   // (falling: in two halves, standing on the floor)
          if (h < 2.6 && dr() < 0.7) { const t = dr(), out = dr() < 0.5 ? 0.95 : -0.95, rx = (x0 + (x1 - x0) * t) * (1 + out / R), rz = (z0 + (z1 - z0) * t) * (1 + out / R), block = dr() < 0.5;   // fallen blocks at its foot
            P.push(...piece(block ? 'plBlock' : 'twRubbleA', rx, 0.04, rz, dr() * 6.3, 0.6 + dr() * 0.3)); if (block) this.solid(ctx, rx, rz, 0.4, 0.9); }
        } else if (!falls) rubble(P, x0, z0, x1, z1, h, SMAT.stone, 0.15);
        else { const L = []; rubble(L, x0, z0, x1, z1, h, SMAT.stone, 0.15); for (const pt of L) { const c = new THREE.Vector3(); pt[0].computeBoundingBox(); pt[0].boundingBox.getCenter(c); sg.parts[(c.x - x0) * (x1 - x0) + (c.z - z0) * (z1 - z0) > len * len / 2 ? 1 : 0].push(pt); } }
        if (falls) into(RU.walls, () => this.wall(ctx, x0, z0, x1, z1, h, 0.42)); else this.wall(ctx, x0, z0, x1, z1, h, 0.42); }
      // a post where two lengths meet: it goes with them if neither side still stands
      if (pack) for (let i = 0; i < n; i++) { const j = (i + n - 1) % n, h = Math.max(hs[i], hs[j]), a = (i / n) * Math.PI * 2; if (!h) continue;
        const sg = (segs[i] || !hs[i]) && (segs[j] || !hs[j]) ? segs[i] || segs[j] : null;
        if (sg) sg.parts[segs[i] ? 0 : 1].push(...piece('plWallPost', Math.cos(a) * R, -0.4, Math.sin(a) * R, -a, [1, (h + 0.6) / 4.55, 1.2])); else q(a).push(...piece('plWallPost', Math.cos(a) * R, h + 0.2 - 4.55, Math.sin(a) * R, -a, [1, 1, 1.2])); }
      // the lengths that fall: outward over their foot, the inner rings first, the outer as the blast reaches it; their
      // rubble heaped at the foot, blocks flung further out
      segs.forEach((sg, i) => { if (!sg) return; const { x0, z0, x1, z1, h } = sg, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, l = Math.hypot(mx, mz), nx = mx / l, nz = mz / l, d0 = (R === 9 ? 0.05 : R === 15 ? 0.35 : 0.9) + ruinDice(R * 13 + i) * 1.1;
        for (const k of [0, 1]) { const t = 0.25 + k * 0.5, px = x0 + (x1 - x0) * t + nx * 0.55, pz = z0 + (z1 - z0) * t + nz * 0.55;
          this.fallPart(RU, sg.parts[k], new THREE.Vector3(px, 0, pz), Math.atan2(nx, nz) + (ruinDice(R * 5 + i * 2 + k) - 0.5) * 0.3, { t0: d0 + k * 0.12, dur: 0.9 + ruinDice(R + i * 3 + k) * 0.35, tilt: 1.35 + k * 0.12, w: 2.6, reach: h * 0.7, k: 0.8 + h / 8 }); }
        // (the heap: broken lengths of its own ashlar lying every way at its foot, one a little further out)
        for (let b = 0; b < 6; b++) { const d = (k) => ruinDice(R * 17 + i * 7 + b * 3 + k), t = d(0), o = 0.7 + d(1) * (b < 5 ? 2.6 : 5.5), x = x0 + (x1 - x0) * t + nx * o, z = z0 + (z1 - z0) * t + nz * o, s = 0.7 + d(2) * 0.6, tip = (d(3) - 0.5) * 1.2, rot = d(4) * 6.3;
          const bits = pack ? piece('plWall', 0, -0.3 * s, 0, 0, [0.22 * s, 0.24 * s, 0.6 * s]) : [[uvBox(1.1 * s, 0.8 * s, 0.6 * s).translate(0, 0.1 * s, 0), SMAT.stone]];
          RU.debris.push(...bits.map(([g, m]) => [g.rotateZ(tip).rotateX(tip * 0.6).rotateY(rot).translate(x, 0.05 + d(5) * 0.25 * (b < 5 ? 1 : 0), z), m]));
          if (b === 0) lump(x, z, 0.75 * s); } });   // (one block of each heap stops you, where three did: with nearly every wall down, the floor stays open to run on)
    }
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + 0.3, x = Math.cos(a) * 18.5, z = Math.sin(a) * 18.5, topple = [0, 3, 5, 6, 9].includes(i);
      // (one that topples falls along the corridor, its foot rolling over its edge, and lies across it)
      const cp = topple ? [] : P;
      if (!pack) column(cp, x, 0, z, 5.5, 0.5, SMAT.marble, i % 3 === 1 ? rr(0.25, 0.6) : 0);
      else if (i % 3 !== 1) cp.push(...piece('plColumn', x, 0, z, a, 0.92));
      else { const px = Math.cos(a + 0.07) * 20.5, pz = Math.sin(a + 0.07) * 20.5; P.push(...piece('plColumnHalf', x, 0, z, a + i, 0.42), ...piece('plPile', px, 0, pz, a + Math.PI / 2, 0.7)); this.solid(ctx, px, pz, 0.75, 0.7); }   // a stump, its drums fallen outward (clear of the way round the inside)
      if (!topple) { this.solid(ctx, x, z, 0.55); continue; }
      const side = i % 2 ? 1 : -1, dx = -Math.sin(a) * side, dz = Math.cos(a) * side, yaw = Math.atan2(dx, dz) + (ruinDice(i * 11) - 0.5) * 0.4;
      this.fallPart(RU, cp, new THREE.Vector3(x + Math.sin(yaw) * 0.5, 0, z + Math.cos(yaw) * 0.5), yaw, { t0: 0.5 + ruinDice(i * 23) * 1.4, dur: 1.5, tilt: Math.PI / 2 - 0.03, stay: true, drop: 0.05, w: 1, reach: 3.5, k: 1.1 });
      into(RU.walls, () => this.solid(ctx, x, z, 0.55)); for (let k = 1; k <= 4; k++) lump(x + Math.sin(yaw) * k * 1.2, z + Math.cos(yaw) * k * 1.2, 0.55, 1.0); }
    let top;
    if (pack) { P.push(...pieceAt('plDais', 0, 0, 0)); top = 1.05; for (let i = 0; i < 3; i++) { const k = 2.625 - i * 0.583; this.top(ctx, -k, k, -k, k, 0.35 * (i + 1)); } }
    else { top = steps(P, 5, 5, 3, 0.35, 0, SMAT.stone); P.push([uvBox(2.2, 1.0, 1.4).translate(0, top + 0.5, 0), SMAT.marble]); this.stepTops(ctx, 5, 5, 3, 0.35); }
    const hy = pack ? top + 2.3 : top + 1.95;   // (the bronze horns of the bull on the altar: a crescent, its tips raised)
    P.push([new THREE.TorusGeometry(0.9, 0.12, 6, 18, Math.PI).rotateZ(Math.PI).translate(0, hy, 0), SMAT.bronze]);
    for (const sx of [-1, 1]) { if (pack) P.push(...piece('plBrazier', sx * 3.4, 0, 2, 0, 0.7)); else P.push([new THREE.CylinderGeometry(0.35, 0.2, 1.1, 10).translate(sx * 3.4, top + 0.55, 2), SMAT.bronze]);
      this.fire(ctx, sx * 3.4, pack ? 1.45 : top + 1.1, 2); if (pack) this.solid(ctx, sx * 3.4, 2, 0.6, 1.4); }
    this.solid(ctx, 0, 0, 1.3, top + 1);
    this.uses.push({ kind: 'summon', boss: 'minotaur', at: this.w(ctx, 0, 1.4), r: 3.2, center: this.w(ctx, 0, 0), land: this.w(ctx, 0, -7) });   // (land: where he comes down, behind the altar from you)
    // the arena floor: worn flagstones from the outer wall in
    const floor = new THREE.CylinderGeometry(23.4, 23.4, 0.08, 72, 1).translate(0, 0.04, 0), fu = floor.attributes.uv, fp = floor.attributes.position;
    for (let i = 0; i < fu.count; i++) fu.setXY(i, fp.getX(i) / 2.4, fp.getZ(i) / 2.4);
    P.push([floor, SMAT.flags]);
    // the gate: two great pillars at the outer gap, a lintel, and the bull's horns over the way in
    const [g0, g1] = gaps[22][0], gp = [g0, g1].map((a) => [Math.cos(a) * 22, Math.sin(a) * 22]);
    for (const [x, z] of gp) { if (pack) P.push(...piece('plGatePost', x, 0, z, 0, 0.55)); else column(P, x, 0, z, 6.2, 0.7, SMAT.stone); this.solid(ctx, x, z, 0.75); }
    const gl = Math.hypot(gp[1][0] - gp[0][0], gp[1][1] - gp[0][1]) + 1.6, gx = (gp[0][0] + gp[1][0]) / 2, gz = (gp[0][1] + gp[1][1]) / 2, ga = Math.atan2(gp[1][1] - gp[0][1], gp[1][0] - gp[0][0]);
    if (pack) { P.push(...piece('plBeam', gx, 6.6, gz, -ga, [gl / 10, 1.6, 1.2])); for (const sd of [1, -1]) P.push(...piece('plSymMinotaur', gx - Math.sin(ga) * sd * 0.67, 6.62, gz + Math.cos(ga) * sd * 0.67, -ga + (sd < 0 ? Math.PI : 0), 1.2).map(([g]) => [g, SMAT.bronze])); }   // (the bull-man in bronze on both faces of the beam)
    else P.push([uvBox(gl, 0.9, 1.3).rotateY(-ga).translate(gx, 6.6, gz), SMAT.stone]);
    P.push([new THREE.TorusGeometry(1.6, 0.2, 6, 18, Math.PI).rotateZ(Math.PI).rotateY(-ga).translate(gx, 9.3, gz), SMAT.bronze]);   // (the bull's horns over the way in)
    // braziers either side of the inner gaps, lighting the way to the altar
    for (const R of [15, 9]) { const [a0, a1] = gaps[R][0]; for (const a of [a0 - 0.12, a1 + 0.12]) { const x = Math.cos(a) * (R - 1.1), z = Math.sin(a) * (R - 1.1);
      if (pack) P.push(...piece('plBrazier', x, 0, z, a, 0.6)); else P.push([new THREE.CylinderGeometry(0.22, 0.3, 1.1, 8).translate(x, 0.55, z), SMAT.stone], [new THREE.CylinderGeometry(0.42, 0.24, 0.3, 10).translate(x, 1.25, z), SMAT.bronze]);
      this.fire(ctx, x, pack ? 1.25 : 1.35, z, 0.8); this.solid(ctx, x, z, 0.45); } }
    // bones of those who came before, along the corridors
    for (let i = 0; i < 22; i++) {
      const R = i % 2 ? lr(10.5, 13.5) : lr(16.5, 20.5), a = lr(0, Math.PI * 2), x = Math.cos(a) * R, z = Math.sin(a) * R;
      if (hasPiece(BONES[i % 4])) { P.push(...piece(BONES[i % 4], x, 0.06, z, lr(0, 6.3), 1.2)); if (i % 3 === 0) P.push(...piece(BONES[3], x + 0.6, 0.06, z - 0.3, a, 1.1)); continue; }
      for (let k = 0; k < 4; k++) P.push([new THREE.CylinderGeometry(0.035, 0.03, lr(0.35, 0.6), 5).rotateZ(Math.PI / 2).rotateY(lr(0, 6.3)).translate(x + lr(-0.4, 0.4), 0.11, z + lr(-0.4, 0.4)), SMAT.bone]);
      if (i % 3 === 0) { P.push([new THREE.IcosahedronGeometry(0.15, 1).scale(1, 0.9, 1.2).translate(x, 0.2, z), SMAT.bone], [new THREE.BoxGeometry(0.16, 0.06, 0.12).translate(x, 0.09, z + 0.12), SMAT.bone]); }
    }
    // and their statues, broken: a headless warrior and a pair of legs still standing, the rest fallen where the way isn't
    // (fixed places, clear of the paths between the gaps, so the dice above come out as they always have)
    for (const [k, R, a, rot, r] of [['broken1', 20.3, 3.75, 2.2, 0.45], ['broken4', 12.2, 0.7, 3.6, 0.4], ['broken3', 20.0, 5.0, 1.2], ['broken5', 11.8, 5.6, 2.2], ['broken2', 12.6, 1.35, 0.4], ['broken8', 19.6, 4.35, 2.8], ['broken6', 11.6, 0.95, 1.7], ['broken7', 20.6, 3.95, 0.9]]) {
      const x = Math.cos(a) * R, z = Math.sin(a) * R, pk = sitePropAt(k, 1.15); if (!pk) break;
      P.push([pk[0].rotateY(rot).translate(x, 0.08, z), pk[1]]); if (r) this.solid(ctx, x, z, r, 2);
    }
    for (const list of Object.values(Q)) for (const m of mergeByMat(list)) ctx.grp.add(m);
    this.crater(RU, [0, -7], 23.4, 9091);
    // Cover for the fight: seven great boulders in a ring round the arena, 26 to 36 m out on the open ground past its wall,
    // spaced round it (none in the way to the gate), each a body or two across and twice your height or more, to put
    // between you and him: he must walk round them (creatures/nav.js), and all his moves but the roar need a clear line
    // to you (trial.js). (Dice of their own, ruinDice's from 7000: nothing else on the island moves.)
    const door = (gaps[22][0][0] + gaps[22][0][1]) / 2, cover = [];
    for (let i = 0; i < 7; i++) { const d = (k) => ruinDice(7000 + i * 7 + k), a = door + ((i + 0.5) / 7) * Math.PI * 2 + (d(0) - 0.5) * 0.35, R = 26 + d(1) * 10;
      cover.push([[0, 2, 3][i % 3], Math.cos(a) * R, Math.sin(a) * R, 2.3 + d(2) * 0.5, d(3) * 6.283]); }
    this.boulders(ctx, cover);
    this.finishRuin(RU);
    this.lab = { c: this.w(ctx, 0, 0), gaps };
    this.labyrinthCtx = ctx; this.finish(ctx, { r: 23.5 });
  }
  // A waypoint for something inside the Labyrinth trying to reach a point on the other side of a ring of wall: the
  // middle of that ring's gap (and once there, a step through it). Null when the way is open, and always once a boss
  // has broken the rings open (ruin): it comes straight for you, round what still stands (creatures.js steer).
  navTarget(from, to) {
    const L = this.lab; if (!L || L.broken) return null;
    const band = (p) => { const r = Math.hypot(p.x - L.c.x, p.z - L.c.z); return r < 9 ? 0 : r < 15 ? 1 : r < 22 ? 2 : r < 30 ? 3 : -1; };
    const bf = band(from), bt = band(to); if (bf < 0 || bt < 0 || bf === bt || (bf === 3 && bt === 3)) return null;
    const R = [9, 15, 22][bt > bf ? bf : bf - 1], [a0, a1] = L.gaps[R][0], a = (a0 + a1) / 2, gx = L.c.x + Math.cos(a) * R, gz = L.c.z + Math.sin(a) * R;
    // far round the ring from its gap: along the corridor, a short arc at a time, clear of the wall (a straight line to the
    // gap runs along the wall's foot, where the fallen blocks lie and pin a big body)
    const fa = Math.atan2(from.z - L.c.z, from.x - L.c.x), da = Math.atan2(Math.sin(a - fa), Math.cos(a - fa));
    if (Math.abs(da) > 0.25) { const Rm = R + (bt > bf ? -1.8 : 1.8), s = fa + Math.max(-0.35, Math.min(0.35, da)); return _nav.set(L.c.x + Math.cos(s) * Rm, from.y, L.c.z + Math.sin(s) * Rm); }
    if (Math.hypot(from.x - gx, from.z - gz) > 2.2) return _nav.set(gx, from.y, gz);
    const R2 = R + (bt > bf ? 3 : -3); return _nav.set(L.c.x + Math.cos(a) * R2, from.y, L.c.z + Math.sin(a) * R2);   // through it
  }
  // ---- the Chimera's shrine: a sunken court of dark, mossy flagstones deep in the forest, ringed by columns lost to ivy,
  // some fallen. On the altar the beast itself in black stone (the lion crouched to spring, the goat rising from its back,
  // the serpent coiled over) with ember eyes. Tripods burn round the court and a low mist lies over the stones.
  shrine(s) {
    const ctx = this.site(s, 0.8), P = ctx.P, lr = dice(4242), pack = hasPiece('plSteps'), moss = (list) => list.map(([g, m]) => [g, mossy(m)]);   // (with the pack: its columns, beams, drums and steps, grown over)
    const floor = new THREE.CylinderGeometry(19, 19, 0.08, 64, 1).translate(0, 0.04, 0), fu = floor.attributes.uv, fp = floor.attributes.position;
    for (let i = 0; i < fu.count; i++) fu.setXY(i, fp.getX(i) / 2.6, fp.getZ(i) / 2.6); P.push([floor, GMAT.darkFlags]);
    for (const [r0, r1] of [[9.4, 10], [12.6, 12.9]]) P.push([new THREE.RingGeometry(r0, r1, 64).rotateX(-Math.PI / 2).translate(0, 0.085, 0), GMAT.basalt]);
    // What the Chimera's coming breaks (ruinOf, ruin): half the standing columns topple out of the court into the forest,
    // the beams they held come down, the beast in stone on the altar bursts apart, and the court's floor splits in glowing
    // fissures round the crater where it lands (its own dice: ruinDice)
    const RU = this.ruinOf('chimera', ctx), into = (list, fn) => { const keep = this.solids; this.solids = list; fn(); this.solids = keep; }, lump = (x, z, r, h = 1) => { const p = this.w(ctx, x, z); RU.rubble.push({ x: p.x, z: p.z, r, y: p.y, h }); };
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2, x = Math.cos(a) * 17, z = Math.sin(a) * 17, br = i % 4 === 2 ? rr(0.3, 0.6) : 0, topple = !br && [0, 3, 4, 7, 8, 11].includes(i), cp = topple ? [] : P, t0 = 0.3 + ruinDice(i * 41 + 7) * 1.6;
      if (topple) into(RU.walls, () => this.solid(ctx, x, z, 0.6)); else this.solid(ctx, x, z, 0.6);
      if (!pack) column(cp, x, 0, z, 6, 0.55, SMAT.moss, br); else cp.push(...moss(br ? piece('plColumnHalf', x, 0, z, a, [0.5, br * 1.3, 0.5]) : piece('plColumn', x, 0, z, a, [1.15, 1, 1.15])));
      if (!br && i % 2 === 0) { const a2 = ((i + 2) / 12) * Math.PI * 2, len = Math.hypot(Math.cos(a2) * 17 - x, Math.sin(a2) * 17 - z) + 1.2, ang = -Math.atan2(Math.sin(a2) * 17 - z, Math.cos(a2) * 17 - x), mx = (x + Math.cos(a2) * 17) / 2, mz = (z + Math.sin(a2) * 17) / 2;
        const bp = pack ? moss(piece('plBeam', mx, 5.95, mz, ang, [len / 10, 1, 1.1])) : [[uvBox(len, 0.7, 1.1).rotateY(ang).translate(mx, 6.0, mz), SMAT.moss]];
        // (its beam comes down with it, rolling a little as it lands across the court's edge)
        this.fallPart(RU, bp, new THREE.Vector3(mx, 0, mz), 0, { t0: t0 + 0.25, dur: 1.05, tilt: 0.06, roll: 0.25 * (i % 4 ? 1 : -1), stay: true, drop: 5.45, w: len, reach: 0, k: 1.3 });
        for (let k = -2; k <= 2; k++) lump(mx + Math.cos(-ang) * k * len * 0.2, mz + Math.sin(-ang) * k * len * 0.2, 0.7); }
      if (br) for (let k = 0; k < 3; k++) { const t = a + Math.PI / 2 + (lr() - 0.5) * 0.5, d = 1.5 + k * 1.1, dx = x + Math.cos(a + 0.5) * d, dz = z + Math.sin(a + 0.5) * d;   // its drums, fallen in a line
        if (pack) P.push(...moss(piece('twDrum', dx, 0, dz, -t, [1.3, 1.3, 0.4]))); else P.push([new THREE.CylinderGeometry(0.5, 0.53, 0.95, 18).rotateZ(Math.PI / 2).rotateY(-t).translate(dx, 0.5, dz), SMAT.moss]); this.solid(ctx, dx, dz, 0.55, 1); }
      if (i % 3 === 0) for (let k = 0; k < 9; k++) { const q = k * 0.85 + i; cp.push([new THREE.IcosahedronGeometry(1, 0).scale(0.32, 0.45, 0.3).translate(x + Math.cos(q) * 0.55, 0.3 + k * 0.55, z + Math.sin(q) * 0.55), GMAT.ivy]); }   // ivy climbing
      if (topple) {   // (it goes over with its ivy)
        const yaw = Math.atan2(Math.cos(a), Math.sin(a)) + (ruinDice(i * 13) - 0.5) * 0.5;   // (outward, into the trees)
        this.fallPart(RU, cp, new THREE.Vector3(x + Math.sin(yaw) * 0.65, 0, z + Math.cos(yaw) * 0.65), yaw, { t0, dur: 1.6, tilt: Math.PI / 2 - 0.04, stay: true, drop: 0.05, w: 1.2, reach: 4, k: 1.2 });
        for (let k = 1; k <= 4; k++) lump(x + Math.sin(yaw) * k * 1.3, z + Math.cos(yaw) * k * 1.3, 0.6); }
    }
    const top = pack ? 1.4 : steps(P, 7, 7, 4, 0.4, 0, SMAT.moss); if (pack) P.push(...moss(pieceAt('plSteps', 0, 0, 0, 0, 4 / 3)));
    P.push([uvBox(3.2, 1.2, 2.4).translate(0, top + 0.6, 0), GMAT.basalt], [uvBox(3.4, 0.16, 2.6).translate(0, top + 1.28, 0), GMAT.basalt]);
    if (pack) P.push(...piece('plSymChimera', 0, top + 0.12, 1.21, 0, 1.25).map(([g]) => [g, GMAT.oldBronze]));   // the beast in bronze relief on the altar's face
    // the Chimera in black stone, larger than life and turned three-quarters to whoever comes to the altar
    const y0 = top + 1.36, B = GMAT.basalt, Q = [];
    Q.push([new THREE.SphereGeometry(1, 16, 12).scale(0.62, 0.55, 1.05).translate(0, y0 + 0.75, -0.1), B]);
    for (const [x, z] of [[-0.42, 0.6], [0.42, 0.6], [-0.45, -0.75], [0.45, -0.75]]) Q.push([new THREE.CylinderGeometry(0.15, 0.18, 0.75, 8).translate(x, y0 + 0.37, z), B], [new THREE.SphereGeometry(0.2, 8, 6).scale(1, 0.6, 1.3).translate(x, y0 + 0.08, z + 0.08), B]);
    Q.push([new THREE.IcosahedronGeometry(0.62, 1).scale(1.1, 1.05, 0.85).translate(0, y0 + 1.25, 0.85), B]);
    Q.push([new THREE.IcosahedronGeometry(0.42, 1).scale(1, 0.92, 1.15).translate(0, y0 + 1.2, 1.2), B], [uvBox(0.42, 0.28, 0.4).translate(0, y0 + 1.08, 1.55), B], [uvBox(0.38, 0.1, 0.36).rotateX(0.35).translate(0, y0 + 0.88, 1.5), B]);
    for (const sx of [-1, 1]) Q.push([new THREE.SphereGeometry(0.06, 8, 6).translate(sx * 0.17, y0 + 1.33, 1.5), GMAT.eye], [new THREE.ConeGeometry(0.035, 0.14, 5).rotateX(Math.PI).translate(sx * 0.12, y0 + 0.97, 1.72), SMAT.bone]);
    Q.push([new THREE.CylinderGeometry(0.16, 0.24, 1.0, 8).rotateX(-0.35).translate(0, y0 + 1.55, -0.35), B], [new THREE.IcosahedronGeometry(0.25, 1).scale(0.8, 0.9, 1.35).translate(0, y0 + 2.08, -0.22), B]);
    for (const sx of [-1, 1]) Q.push([new THREE.TorusGeometry(0.2, 0.05, 6, 12, Math.PI * 1.3).rotateY(Math.PI / 2).translate(sx * 0.13, y0 + 2.22, -0.35), B], [new THREE.SphereGeometry(0.04, 6, 4).translate(sx * 0.12, y0 + 2.12, -0.04), GMAT.eye]);
    const tail = new THREE.CatmullRomCurve3([[0, 0.55, -1.1], [0.1, 0.5, -1.6], [0.5, 0.9, -1.8], [0.75, 1.5, -1.3], [0.62, 2.0, -0.7], [0.48, 2.12, -0.25]].map(([x, y, z]) => new THREE.Vector3(x, y0 + y, z)));
    Q.push([new THREE.TubeGeometry(tail, 30, 0.1, 7), GMAT.oldBronze], [new THREE.IcosahedronGeometry(0.15, 1).scale(0.9, 0.7, 1.5).translate(0.48, y0 + 2.14, -0.1), GMAT.oldBronze]);
    for (const sx of [-1, 1]) Q.push([new THREE.SphereGeometry(0.03, 6, 4).translate(0.48 + sx * 0.08, y0 + 2.2, 0.0), GMAT.eye]);
    for (let k = 0; k < 16; k++) { const q = (k / 16) * Math.PI * 2; Q.push([new THREE.ConeGeometry(0.13, 0.55, 5).rotateX(-Math.PI / 2 - 0.5).rotateZ(q).translate(Math.cos(q) * 0.42, y0 + 1.25 + Math.sin(q) * 0.42, 0.7), B]); }   // the mane
    for (const [g, m] of Q) RU.whole.push([g.translate(0, -y0, 0).scale(1.35, 1.35, 1.35).rotateY(0.5).translate(0, y0, 0), m]);   // (it bursts apart as the beast itself comes: onBreak)
    RU.onBreak = () => { const p = this.w(ctx, 0, 0, y0 + 1.2); burst(p, { color: 0x2c2a28, n: 50, speed: 7, size: 0.3, life: 2, grav: 14, up: 6 }); dust(p, 10, 0x5a554e, 0.8); this.g.sound?.('collapse', { at: p, k: 1.2 }); };
    // tripods round the court, roots through the stones, the bones of the beast's meals, broken offerings
    for (const [x, z] of [[-7.2, 7.2], [7.2, 7.2], [-7.2, -7.2], [7.2, -7.2]]) { tripod(P, x, 0, z, 1.3, GMAT.oldBronze); this.fire(ctx, x, 1.45, z, 1.0); this.solid(ctx, x, z, 0.45); }
    for (let i = 0; i < 9; i++) { const a = rr(0, 6.28), r0 = rr(4, 12); P.push([new THREE.TorusGeometry(rr(1, 2.2), rr(0.12, 0.22), 5, 9, Math.PI * rr(0.5, 0.9)).rotateX(Math.PI / 2 + rr(-0.3, 0.3)).rotateY(a).translate(Math.cos(a) * r0, 0, Math.sin(a) * r0), SMAT.wood]); }
    for (let k = 0; k < 16; k++) { const a = lr() * 6.28, r0 = 6.4 + lr() * 2.5, len = 0.4 + lr() * 0.5, rot = lr() * 3, bone = BONES[k % 4];
      if (hasPiece(bone)) { if (k % 2 === 0) P.push(...piece(bone, Math.cos(a) * r0, 0.08, Math.sin(a) * r0, rot * 2, 1.1)); continue; }
      P.push([new THREE.CylinderGeometry(0.04, 0.035, len, 5).rotateZ(Math.PI / 2).rotateY(rot).translate(Math.cos(a) * r0, 0.12, Math.sin(a) * r0), SMAT.bone]); if (k % 5 === 0) P.push([new THREE.IcosahedronGeometry(0.15, 1).scale(1, 0.9, 1.2).translate(Math.cos(a) * r0 + 0.3, 0.2, Math.sin(a) * r0), SMAT.bone]); }
    for (let k = 0; k < 4; k++) { const a = 0.6 + k * 1.6, x = Math.cos(a) * 5.4, z = Math.sin(a) * 5.4; amphora(P, x, 0.25, z, 0.8, 1.4 + lr() * 0.3, a); bowl(P, x + 0.5, 0.09, z + 0.3, 1.1); }
    // a statue of some hero who came for the beast, broken and fallen among the drums (fixed places: the dice above keep theirs)
    for (const [k, R, a, rot, r] of [['broken1', 15.0, 4.25, 1.0, 0.45], ['broken3', 14.2, 1.45, 2.4], ['broken5', 13.4, 3.45, 0.6], ['broken8', 14.6, 5.65, 1.9], ['broken7', 13.0, 1.75, 0.3]]) {
      const x = Math.cos(a) * R, z = Math.sin(a) * R, pk = sitePropAt(k, 1.15); if (!pk) break;
      P.push([pk[0].rotateY(rot).translate(x, 0.08, z), pk[1]]); if (r) this.solid(ctx, x, z, r, 2);
    }
    mist(ctx.grp, 14, 15, 0x9fb0a6, 5);
    this.solid(ctx, 0, 0, 1.7, top + 1.2);
    if (pack) for (let i = 0; i < 3; i++) { const k = 3.5 - i * 0.778; this.top(ctx, -k, k, -k, k, (i + 1) * 0.467); } else this.stepTops(ctx, 7, 7, 4, 0.4);
    this.uses.push({ kind: 'summon', boss: 'chimera', at: this.w(ctx, 0, 1.6), r: 3.4, center: this.w(ctx, 0, 0), land: this.w(ctx, 0, -9) });
    this.crater(RU, [0, -9], 19, 4243, true); this.finishRuin(RU);
    this.finish(ctx, { r: 18.5 });
  }
  // ---- an ancient olive with marks cut into a little stele before it, offerings left at its foot and a small fire kept
  // burning beside them, its smoke rising over the meadow so you see from afar that something waits there
  olive(s, i) {
    const ctx = this.site(s, i * 1.3), P = ctx.P, sc = 1.9, gy = (x, z) => Math.max(0, this.groundY(ctx, x, z));
    // the old tree's roots go into the ground like every tree's (flora-pack.js), and what stands before it stands a metre
    // clear of its trunk (tester, 12 Nov: the stele was hidden inside it): R, the trunk's reach at the ground, measured
    const tree = this.plant(ctx, 'olive', i % 3, 0, 0, 0, sc), tp = tree.children[0].geometry.attributes.position; let R = 0.8;
    for (let k = 0; k < tp.count; k++) { const y = tp.getY(k) * sc; if (y > -0.3 && y < 2.4) R = Math.max(R, Math.hypot(tp.getX(k), tp.getZ(k)) * sc); }
    this.solid(ctx, 0, 0, Math.max(0.95, R * 0.75));
    const zs = R + 1.15, ring = zs + 1.6;   // (the stele's middle, its back a metre off the trunk; the ring of stones round it all)
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2, x = Math.cos(a) * ring, z = Math.sin(a) * ring; boulder(P, x, gy(x, z) + 0.15, z, 0.35, SMAT.rock, 1.2, 0.6, 1); }   // (none straight in front of the stele)
    const y0 = gy(0, zs);
    P.push([uvBox(0.6, 1.25, 0.24).translate(0, y0 + 0.62, zs), SMAT.marble], [uvBox(0.74, 0.12, 0.36).translate(0, y0 + 1.3, zs), SMAT.marble], [uvBox(0.84, 0.14, 0.46).translate(0, y0 + 0.07, zs), GMAT.ashlar]);
    amphora(P, -0.85, gy(-0.85, zs + 0.05), zs + 0.05, 0.55, 0.12); bowl(P, -0.42, gy(-0.42, zs + 0.5) + 0.02, zs + 0.5, 1.1);
    for (let k = 0; k < 6; k++) P.push([new THREE.SphereGeometry(0.035, 6, 4).translate(-0.42 + Math.cos(k) * 0.08, gy(-0.42, zs + 0.5) + 0.1, zs + 0.5 + Math.sin(k) * 0.08), GMAT.basalt]);
    this.solid(ctx, 0, zs, 0.45, 1.4); this.solid(ctx, -0.85, zs + 0.05, 0.25, 0.7);
    // the offering fire: a bronze bowl on a low stone, small flames, a thread of smoke and a warm light (lit near you only:
    // the fire light pool, lights.js)
    const fx = 0.95, fz = zs + 0.3, fy = gy(fx, fz), bowlY = fy + 0.36;
    P.push([new THREE.CylinderGeometry(0.3, 0.36, 0.36, 10).translate(fx, fy + 0.18, fz), GMAT.ashlar]);
    if (hasPiece('plFireBowl')) P.push(...piece('plFireBowl', fx, bowlY, fz, 0, 0.6));
    else P.push([new THREE.CylinderGeometry(0.34, 0.2, 0.2, 12).translate(fx, bowlY + 0.1, fz), SMAT.bronze]);
    for (let k = 0; k < 3; k++) P.push([new THREE.CylinderGeometry(0.035, 0.045, 0.42, 5).rotateZ(Math.PI / 2).rotateY(k * 1.05).translate(fx, bowlY + 0.2, fz), GMAT.ember]);
    this.fire(ctx, fx, bowlY + 0.18, fz, 0.55); this.flames.push(offeringFire(ctx.grp, fx, bowlY + 0.18, fz, i));
    this.solid(ctx, fx, fz, 0.42, 0.9);
    // at every other one a water-bearer in marble, left by those who tended it (on the stele's other side, clear of the trunk)
    const kore = i % 2 ? null : siteProp('bearer', 1.75), ka = -0.75, kx = Math.sin(ka) * (R + 1.0), kz = Math.cos(ka) * (R + 1.0), ky = gy(kx, kz);
    if (kore) { P.push([uvBox(0.62, 0.5, 0.62).translate(kx, ky + 0.1, kz), GMAT.ashlar], [kore[0].rotateY(0.45).translate(kx, ky + 0.35, kz), kore[1]]); this.solid(ctx, kx, kz, 0.42, 2.2); }
    const glyphs = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.6), SMAT.glyph.clone()); glyphs.material.map = glyphTex(i); glyphs.position.set(0, y0 + 0.78, zs + 0.125); ctx.grp.add(glyphs);
    this.uses.push({ kind: 'scrap', id: 'olive' + i, at: this.w(ctx, 0, zs + 0.6, y0), r: 2.2, glyphs });
    this.finish(ctx, { r: ring });
  }
  // ---- a Giant cave: a hill of its own on the hillside (gen.js caveHill), wooded on its slopes, a cliff on its downhill
  // face and the mouth at the cliff's foot. The terrain round it is the hill; the rock over the cave is one mesh in the
  // terrain's own material (cave.js), so the two are one. Big boulders lie fallen at the cliff's foot, roots and ferns
  // hang over the mouth and a path is worn down from it. Inside, a chamber taller than its giant: his fire with his supper
  // on the spit, its smoke rising to the sooty roof; his bed of straw and hides; the bones and skulls of what he ate heaped
  // by the wall, his club leant against it; hunts daubed on the walls in ochre and charcoal; stalactites, stalagmites and
  // pale mushrooms glowing in the damp; at the back the carved stele, lit cold so it can be found.
  // The rock is worked out in the worker pool (cave.js: it's heavy) and the cave is furnished when it comes back, a moment
  // after the world is up; its walls go in as colliders of their own then.
  cave(s, i) {
    const F = CAVE_FORM, ctx = this.site(s, s.rot), hx = 2.8, hz = F.VC + 3.6;
    // (big blocks fallen at the cliff's foot: [across, out from the foot, size])
    const o = { hearth: [hx, hz], fallen: [[-(F.WM + 1.6), 1.2, 1.5], [F.WM + 2.0, 1.3, 1.8], [-(F.WM + 5.0), 1.0, 1.2], [F.WM + 6.0, 1.4, 1.1], [-3.0, 6.5, 0.9], [5.5, 9.0, 1.0], [-7.5, 3.0, 0.7]] };
    const done = (r) => {
      const keep = this.solids; this.solids = []; r.R.c = s.form; this.furnishCave(ctx, s, i, r, hx, hz);
      const mine = this.solids; this.solids = keep; keep.push(...mine); this.g.colliders.addGroup('cave' + i, mine.map((c) => ({ ...c, ref: { site: true } }))); delete ctx.grp.userData.top;
    };
    if (this.g.pool) this.g.pool.post({ type: 'caveRock', i, o }).then(done); else done(caveRock(s.form, o));
  }
  furnishCave(ctx, s, i, { R, pos, nor, col, rock, index }, hx, hz) {
    const F = CAVE_FORM, P = ctx.P, lr = dice(50 + i), fy = (x, z) => this.groundY(ctx, x, z);
    for (const b of R.blocks) if (b.out) this.solid(ctx, b.u, b.v, Math.max(b.sx, b.sz) * 0.95, b.sy * 2, b.y - b.sy);
    // the rock, drawn as far as the hill is seen (without it the hill would show a hole) and never faded when it stands
    // between the camera and the hero (the camera is kept out of it instead: rayBlock); its uv as the terrain's, from the
    // side on the walls
    { const n = pos.length / 3, uv = new Float32Array(n * 2), c = Math.cos(ctx.rot), sn = Math.sin(ctx.rot), g = new THREE.BufferGeometry();
      for (let k = 0; k < n; k++) {
        const x = s.x + pos[k * 3] * c + pos[k * 3 + 2] * sn, y = s.y + pos[k * 3 + 1], z = s.z - pos[k * 3] * sn + pos[k * 3 + 2] * c, ax = Math.abs(nor[k * 3] * c + nor[k * 3 + 2] * sn), ay = Math.abs(nor[k * 3 + 1]), az = Math.abs(-nor[k * 3] * sn + nor[k * 3 + 2] * c);
        uv[k * 2] = (ay >= ax && ay >= az ? x : ax > az ? z : x) / 3; uv[k * 2 + 1] = (ay >= ax && ay >= az ? z : y) / 3;
      }
      for (const [k, a, m] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', uv, 2], ['rock', rock, 1]]) g.setAttribute(k, new THREE.BufferAttribute(a, m));
      g.setIndex(new THREE.BufferAttribute(index, 1)); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, caveMat()); m.castShadow = m.receiveShadow = true;
      const far = new THREE.Group(); far.position.copy(ctx.grp.position); far.rotation.y = ctx.rot; far.userData.viewR = ULTRA ? 1500 : 1100; far.add(new THREE.Group().add(m)); this.g.scene.add(far); this.groups.push(far); }
    (this.caveRocks ||= []).push({ ctx, R });
    // its walls to bump into: posts just inside the rock at hip height, round the chamber and the passage and along the
    // cliff's foot (not where the hill's own slope rises gently out of the cut: that is walked up)
    { const placed = [];
      for (let k = 1; k < R.nv - 1; k++) for (let j = 1; j < R.nu - 1; j++) {
        const n = k * R.nu + j, u = R.u0 + j * STEP, v = R.v0 + k * STEP, y = R.FL[n] + 1.0; if (R.CD[n] > 0 || densityAt(R, u, y, v) <= 0) continue;
        let wall = false; for (const [du, dv] of [[STEP, 0], [-STEP, 0], [0, STEP], [0, -STEP]]) { if (densityAt(R, u + du, y, v + dv) > 0) continue; const m = n + Math.sign(dv) * R.nu + Math.sign(du); if (R.TOP[m] > y + 1.5 || Math.abs(R.TOP[n] - R.TOP[m]) > 1.2 * STEP) wall = true; }
        if (!wall || placed.some(([a, b]) => (a - u) ** 2 + (b - v) ** 2 < 0.36)) continue;
        placed.push([u, v]); this.solid(ctx, u, v, 0.42, Math.max(1.2, Math.min(6, R.TOP[n] - R.FL[n] - 1.6)), R.FL[n] - 0.3);
      } }
    const glow = SMAT.glowCap, DRIP = SMAT.drip, W = SMAT.caveWood;
    // the giant's fire: a ring of stones and the logs burning in it, a pile of firewood by it, its smoke rising to the roof
    const hy = fy(hx, hz);
    if (hasPiece(CAVE_PK.fire)) P.push(...piece(CAVE_PK.fire, hx, hy - 0.05, hz, 0.4, 1.8));
    else for (let k = 0; k < 10; k++) { const q = (k / 10) * Math.PI * 2; boulder(P, hx + Math.cos(q) * 1.0, hy + 0.12, hz + Math.sin(q) * 1.0, 0.24, SMAT.rock); }
    for (let k = 0; k < 4; k++) P.push([new THREE.CylinderGeometry(0.09, 0.11, 1.2, 6).rotateZ(Math.PI / 2).rotateY(k * 0.8).translate(hx, hy + 0.14, hz), GMAT.ember]);
    this.fire(ctx, hx, hy + 0.25, hz, 1.5); this.flames.push(offeringFire(ctx.grp, hx, hy + 0.3, hz, i, 0x3a3734));
    this.stash(ctx, 'woodpile', () => firewood(P, hx + 2.4, hy, hz + 1.4, 1.3, 1.6, 4), hx + 2.4, hz + 1.4, hy, { sub: 'Giant cave' });   // (his firewood worth taking: game/loot.js)
    // his supper on the spit, turning over the fire on two forked posts
    for (const sx of [-1, 1]) P.push([new THREE.CylinderGeometry(0.07, 0.09, 1.75, 6).translate(hx + sx * 1.3, hy + 0.87, hz), W], [new THREE.ConeGeometry(0.1, 0.3, 5).rotateZ(sx * 0.6).translate(hx + sx * 1.36, hy + 1.8, hz), W]);
    P.push([new THREE.CylinderGeometry(0.045, 0.045, 3.0, 6).rotateZ(Math.PI / 2).translate(hx, hy + 1.68, hz), W]);
    // (a whole goat, spitted: its body along the spit, the head drooping at one end, the legs bound under it)
    P.push([new THREE.CapsuleGeometry(0.27, 0.8, 4, 10).rotateZ(Math.PI / 2).scale(1, 1, 0.85).translate(hx, hy + 1.6, hz), SMAT.meat], [new THREE.CapsuleGeometry(0.11, 0.22, 3, 8).rotateZ(-0.9).translate(hx + 0.78, hy + 1.45, hz), SMAT.meat]);
    for (const [lx, a] of [[-0.35, 0.5], [-0.25, 0.8], [0.3, -0.5], [0.4, -0.8]]) P.push([new THREE.CylinderGeometry(0.035, 0.05, 0.55, 5).rotateZ(a).translate(hx + lx, hy + 1.32, hz + (a > 0 ? 0.08 : -0.08)), SMAT.meat]);
    P.push([new THREE.CylinderGeometry(0.3, 0.34, 1.8, 9).rotateZ(Math.PI / 2).rotateY(0.5).translate(hx - 0.6, hy + 0.3, hz + 2.4), W]);   // (a log for a seat)
    this.solid(ctx, hx, hz, 1.25, 1.9, hy); this.solid(ctx, hx - 0.6, hz + 2.4, 0.9, 0.7, hy);
    // his bed against the wall at the back: a heap of straw under hides
    const bx = -3.7, bz = F.VC - 3.0, by = fy(bx, bz);
    if (hasPiece('twStraw')) P.push(...piece('twStraw', bx, by - 0.1, bz, 0.5, [1.6, 0.8, 1.6]));
    else P.push([new THREE.IcosahedronGeometry(1, 1).scale(1.9, 0.35, 1.5).rotateY(0.5).translate(bx, by + 0.1, bz), SMAT.straw]);
    for (const [dx, dz, w, d, a, m] of [[0, 0, 1.5, 1.1, 0.5, SMAT.hide], [0.6, -0.5, 1.2, 0.9, 1.4, SMAT.hide2], [-0.5, 0.5, 1.1, 0.8, 2.6, SMAT.hide3]]) P.push([new THREE.IcosahedronGeometry(1, 2).scale(w, 0.07, d).rotateY(a).translate(bx + dx, by + 0.42 + dx * 0.05, bz + dz), m]);
    this.solid(ctx, bx, bz, 1.4, 0.6, by);
    // the bones of his meals heaped against the wall, skulls among them
    const ox = 4.2, oz = F.VC - 2.6, oy = fy(ox, oz);
    const heap = [[CAVE_PK.bones, 0, 0, 0.7, 1.15], [CAVE_PK.bones2, 1.3, 1.0, 2.2, 1.2], [BONES[1], -0.9, 0.8, 1.2, 1.5], [BONES[0], 0.4, -0.9, 0.3, 1.6], [BONES[2], -0.6, -0.4, 2.4, 1.5], [BONES[3], 0.9, 0.4, 0.4, 1.3], [CAVE_PK.skull, -0.2, 1.4, 0.2, 1.4], [CAVE_PK.skull2, 1.1, -0.2, 2.8, 1.3], [CAVE_PK.skull, 0.2, 0.5, 1.6, 1.2]];
    if (hasPiece(CAVE_PK.bones)) for (const [k, dx, dz, a, sc] of heap) P.push(...piece(k, ox + dx, fy(ox + dx, oz + dz) + 0.02, oz + dz, a, sc));
    else for (let k = 0; k < 18; k++) P.push([new THREE.CylinderGeometry(0.05, 0.04, 0.4 + lr() * 0.6, 5).rotateZ(Math.PI / 2).rotateY(lr() * 3).translate(ox - 0.8 + lr() * 1.6, oy + 0.06 + lr() * 0.2, oz - 0.8 + lr() * 1.6), SMAT.bone]);
    for (const [x, z] of [[1.6, 2.2], [-1.4, 1.0], [0.8, 3.4]]) { const pk = hasPiece(CAVE_PK.skull) ? piece(CAVE_PK.skull, hx + x, fy(hx + x, hz + z), hz + z, x * 2, 1.2) : [[new THREE.IcosahedronGeometry(0.17, 1).scale(1, 0.9, 1.25).translate(hx + x, fy(hx + x, hz + z) + 0.15, hz + z), SMAT.bone]]; P.push(...pk); }   // (a few by the fire, where he ate)
    this.solid(ctx, ox, oz, 1.2, 0.9, oy);
    // his club, leant against the wall by his bed
    { const hit = surfaceFrom(R, [-3, 1.2, F.VC + 0.5], [-1, 0, 0.1]);
      if (hit) { const [wx, , wz] = hit.p, top = new THREE.Vector3(wx + hit.n[0] * 0.25, fy(wx, wz) + 2.6, wz + hit.n[2] * 0.25), base = new THREE.Vector3(wx + hit.n[0] * 1.15, 0, wz + hit.n[2] * 1.15); base.y = fy(base.x, base.z);
        const d = top.clone().sub(base), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
        P.push([new THREE.CylinderGeometry(0.34, 0.13, d.length(), 8).translate(0, d.length() / 2, 0).applyQuaternion(q).translate(base.x, base.y, base.z), W]);
        for (let k = 0; k < 5; k++) { const t = 0.72 + k * 0.05, p = base.clone().addScaledVector(d, t); P.push([new THREE.ConeGeometry(0.07, 0.3, 4).rotateZ(Math.PI / 2).rotateY(k * 1.4).translate(p.x, p.y, p.z), SMAT.bone]); }   // (studded with teeth)
        this.solid(ctx, base.x, base.z, 0.4, 2.2, base.y); } }
    // the hunts on the walls: giants with clubs and spears after deer, goats and boars, in red ochre and charcoal
    for (const [k, from, dir, w, h] of [[0, [0, 2.5, F.VC + 1], [-1, 0, 0.25], 4.6, 2.3], [1, [0, 2.7, F.VC - 1.5], [1, 0, -0.15], 4.8, 2.4], [2, [-1, 2.6, F.VC - 1], [-0.55, 0, -1], 3.6, 1.8]]) {
      const geo = wallDecal(R, from, dir, w, h); if (geo) { const sh = caveShade(clamp((F.MZ - from[2]) / (F.MZ - F.VC + F.RZ * 0.7), 0, 1)) * 0.8; ctx.grp.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: huntTex(i * 3 + k), color: new THREE.Color(sh, sh, sh), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, roughness: 1 }))); }
    }
    // stalactites hanging from the roof in clusters, stalagmites rising under some of them and by the walls
    for (let k = 0; k < 14; k++) {
      const u = (lr() - 0.5) * F.RX * 1.5, v = F.VC + (lr() - 0.5) * F.RZ * 1.6, top = surfaceFrom(R, [u, 2.0, v], [0, 1, 0], 14); if (!top) continue;
      for (let q = 0; q < 1 + Math.floor(lr() * 4); q++) {
        const x = u + (lr() - 0.5) * 1.4, z = v + (lr() - 0.5) * 1.4, t = surfaceFrom(R, [x, 2.0, z], [0, 1, 0], 14); if (!t || t.p[1] - fy(x, z) < 5.2) continue;
        const L = 0.4 + lr() * lr() * 2.0; P.push([drip(L + 0.4, 0.07 + L * 0.1, x * 3 + z).rotateX(Math.PI).translate(x, t.p[1] + 0.2, z), DRIP]);
        if (lr() < 0.3) { const H = 0.3 + lr() * 0.8; P.push([drip(H + 0.1, 0.14 + H * 0.17, x + z * 5).translate(x, fy(x, z) - 0.1, z), DRIP]); }
      }
    }
    for (let k = 0; k < 22; k++) {
      const a = lr() * Math.PI * 2, from = [0, 0.6, F.VC], hit = surfaceFrom(R, from, [Math.cos(a), 0, Math.sin(a) * 1.15], 12); if (!hit) continue;
      const x = hit.p[0] + hit.n[0] * (0.5 + lr() * 0.6), z = hit.p[2] + hit.n[2] * (0.5 + lr() * 0.6), y0 = fy(x, z); if (Math.hypot(x - hx, z - hz) < 2.5 || Math.hypot(x - bx, z - bz) < 2.4 || Math.hypot(x - ox, z - oz) < 2.2 || (Math.abs(x) < 2 && z < F.VC - 4)) continue;
      const H = 0.4 + lr() * lr() * 1.8; P.push([drip(H + 0.1, 0.16 + H * 0.2, x * 2 - z).translate(x, y0 - 0.1, z), DRIP]); if (H > 0.9) this.solid(ctx, x, z, 0.2 + H * 0.12, H, y0);
      // and in the damp at the wall's foot, a cluster of pale mushrooms glowing faintly
      if (k % 3 === 0) for (let q = 0; q < 6; q++) { const mx = x + (lr() - 0.5) * 0.9, mz = z + (lr() - 0.5) * 0.9, my = fy(mx, mz), sh = 0.1 + lr() * 0.22, cr = 0.08 + lr() * 0.12; P.push([new THREE.CylinderGeometry(0.025, 0.035, sh, 5).translate(mx, my + sh / 2, mz), glow], [new THREE.SphereGeometry(cr, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1).translate(mx, my + sh, mz), glow]); }
    }
    // stones and grit along the walls (the blocks fallen from them are the rock's own: cave.js)
    for (let k = 0; k < 16; k++) { const a = lr() * Math.PI * 2, hit = surfaceFrom(R, [0, 0.3, F.VC], [Math.cos(a), 0, Math.sin(a) * 1.15], 12); if (!hit) continue; for (let q = 0; q < 3; q++) { const x = hit.p[0] + hit.n[0] * (0.4 + lr()) + (lr() - 0.5), z = hit.p[2] + hit.n[2] * (0.4 + lr()) + (lr() - 0.5); boulder(P, x, fy(x, z) + 0.04, z, 0.12 + lr() * 0.22, SMAT.grit, 1.2, 0.6, 1); } }
    // the carved stele at the back of the chamber, lit with a cold light so it can be found in the dark
    const back = surfaceFrom(R, [0, 1.4, F.VC], [0, 0, -1], 14), sz = (back ? back.p[2] : F.VC - F.RZ) + 1.5, sy = fy(0, sz);
    const st = (g) => g.rotateX(-0.1).translate(0, sy, sz);
    P.push([st(uvBox(1.6, 2.4, 0.35).translate(0, 1.2, 0)), GMAT.basalt], [uvBox(2.0, 0.3, 0.8).translate(0, sy + 0.12, sz), SMAT.rock]);
    for (const [w, h, x, y] of [[1.7, 0.12, 0, 2.42], [1.7, 0.12, 0, 0.05], [0.12, 2.4, -0.82, 1.2], [0.12, 2.4, 0.82, 1.2]]) P.push([st(uvBox(w, h, 0.4).translate(x, y, 0)), DRIP]);
    const glyphs = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.7), SMAT.glyph.clone()); glyphs.material.map = glyphTex(10 + i); glyphs.material.color.setHex(0xaee0ff); glyphs.material.emissive.setHex(0x60b0ff);
    glyphs.position.set(0, sy + 1.25 * Math.cos(0.1) + 0.175 * Math.sin(0.1), sz + 0.175 * Math.cos(0.1) - 1.25 * Math.sin(0.1) + 0.012); glyphs.rotation.x = -0.1; ctx.grp.add(glyphs);
    this.solid(ctx, 0, sz, 1.0, 2.6, sy); (this.glows ||= []).push({ p: this.w(ctx, 0, sz + 1.3, sy + 1.8), k: 7, d: 8, c: 0x86b8ff });
    this.uses.push({ kind: 'carving', id: 'cave' + i, at: this.w(ctx, 0, sz + 1.4, sy), r: 2.4, glyphs, cave: s });
    // outside: roots and ferns hanging over the mouth from the cliff above it, the hill's top wooded over the cave, and the
    // path worn down from the mouth (the blocks fallen at the cliff's foot are the rock's own, above)
    for (let u = -3.6; u <= 3.6; u += 0.45) {
      const lip = surfaceFrom(R, [u, 1.5, F.MZ + 1.0], [0, 1, 0], 10); if (!lip || lr() < 0.35) continue;
      const L = 0.8 + lr() * 2.2, x = lip.p[0], y = lip.p[1] + 0.25, z = lip.p[2], k = (lr() - 0.5) * 0.4;
      P.push([new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(x, y, z), new THREE.Vector3(x + k, y - L * 0.5, z + 0.12), new THREE.Vector3(x + k * 1.6, y - L, z + 0.05)]), 6, 0.02 + lr() * 0.03, 4), SMAT.root]);
    }
    { const ferns = [], bush = [];
      for (let u = -9; u <= 9; u += 1.6) { const e = surfaceFrom(R, [u, F.HM + 1.2 + Math.abs(u) * 0.2, F.MZ + 9], [0, 0, -1], 14); if (!e || e.n[1] > 0.6) continue; const top = roofAt(R, e.p[0], e.p[2] - 1.2); if (top > -Infinity) (lr() < 0.6 ? ferns : bush).push([e.p[0], top - 0.1, e.p[2] - 1.0, 0.9 + lr() * 0.5, lr() * 6]); }
      this.scatter(ctx, 'fern', 0, ferns); this.scatter(ctx, 'bush', 1, bush); }
    { const trees = [[-6.5, F.VC - 1, 'qpine'], [5.5, F.VC - 5.5, 'fir'], [-2, F.VC - 10, 'holm'], [8, F.VC + 1.5, 'qpine'], [-9, F.VC - 7, 'fir']], under = [];
      for (const [u, v, sp] of trees) { const t = roofAt(R, u, v); if (t === -Infinity) continue; this.scatter(ctx, sp, Math.floor(lr() * 3), [[u, t - 0.3, v, 0.95 + lr() * 0.25, lr() * 6]]); this.solid(ctx, u, v, 0.45, 12, t - 0.3); for (let q = 0; q < 3; q++) { const a = lr() * 6.3, x = u + Math.cos(a) * 2.2, z = v + Math.sin(a) * 2.2, y = roofAt(R, x, z); if (y > -Infinity) under.push([x, y - 0.1, z, 0.8 + lr() * 0.4, a]); } }
      this.scatter(ctx, 'fern', 1, under.filter((_, k) => k % 2)); this.scatter(ctx, 'bush', 0, under.filter((_, k) => !(k % 2))); }
    { const c = this.w(ctx, 0, F.MZ + 14); clearGrass('cavePath' + i, { x: c.x, z: c.z, hw: 2.4, hd: 13, rot: ctx.rot }); }
    this.finish(ctx);
  }
  // ---- the summit of Olympos: the old altar of Zeus, alone above the clouds. A ring of weathered standing stones round
  // the top, open where the path comes up; inside it the carved altar on two worn marble steps with a fire that never
  // goes out, the bronze eagle of Zeus on a broken column behind it, looking out over the island, and the offerings left
  // at its foot by the few who climbed before (cups, a plate of coins, a laurel wreath, a jar, bowls), a fallen statue
  // in the snow. Down the mountain, cairns mark the path (gen.js PEAK.route), a stele and a great cairn where it starts,
  // and the rock steps on the crest under the top (PEAK.steps) are boulders. Praying here (trial.js) opens the whole
  // island on your map, once. Site-local +z looks down the crest, the way the path comes up.
  summit(s) {
    const rot = Math.PI / 2 - PEAK.a, ctx = this.site(s, rot), P = ctx.P, lr = dice(77), c = Math.cos(rot), sn = Math.sin(rot);
    const loc = (x, z) => [(x - s.x) * c - (z - s.z) * sn, (x - s.x) * sn + (z - s.z) * c];   // (world → site-local)
    const AE = (k) => 'all/polygonancientempire/' + k, rock = (x, y, z, r, sx = 1, sy = 1, sz = 1, yaw = 0) => { const T = []; boulder(T, 0, 0, 0, r, SMAT.rock, sx, sy, sz); P.push([T[0][0].rotateY(yaw).translate(x, y, z), SMAT.rock]); };
    const cairn = (x, z, n, r0) => { const y0 = this.groundY(ctx, x, z); for (let k = 0; k < n; k++) { const t = k / n, a = lr() * 6.28, o = (1 - t) * r0 * 0.35; rock(x + Math.cos(a) * o, y0 + 0.1 + t * r0 * 2.6, z + Math.sin(a) * o, r0 * (1 - t * 0.6), 1, 0.7, 1, lr() * 3); } this.solid(ctx, x, z, r0 * 0.9); };
    // the two steps and the altar on them
    for (const [w, d, h] of [[4.2, 3.6, 0.2], [3.0, 2.5, 0.4]]) { P.push([uvBox(w, h + 0.4, d, 1 / 2).translate(0, h / 2 - 0.2, 0), SMAT.marble]); this.top(ctx, -w / 2, w / 2, -d / 2, d / 2, h); }
    if (hasPiece('plBomos')) { P.push(...piece('plBomos', 0, 0.4, 0, 0, [2.05, 1.4, 1.3]), ...piece('plFireBowl', 0, 1.35, 0, 0, 0.85)); this.fire(ctx, 0, 1.75, 0, 0.9); }   // (the pack's carved altar block and a bronze fire bowl)
    else { P.push([uvBox(1.6, 0.9, 1.0).translate(0, 0.85, 0), SMAT.marble], [uvBox(1.8, 0.14, 1.2).translate(0, 1.37, 0), SMAT.marble]); tripod(P, 0, 1.44, 0, 0.6); this.fire(ctx, 0, 2.1, 0, 0.9); }
    this.solid(ctx, 0, 0, 1.0, 1.6); this.uses.push({ kind: 'olympos', at: this.w(ctx, 0, 0, 0.4), r: 3.2 });
    // the offerings: on the steps and in the snow at the altar's foot
    const off = (k, x, y, z, r = 0, sc = 1) => P.push(...piece(k, x, y, z, r, sc));
    off(AE('sm-prop-goblet-01'), -0.55, 0.4, 0.75, 0.4); off(AE('sm-prop-goblet-02'), 0.7, 0.4, 0.8, 1.2); off(AE('sm-prop-goblet-01'), 1.05, 0.2, 1.45, 2.1);
    off(AE('sm-prop-plate-01'), -1.05, 0.2, 1.4, 0.3, 0.55); off('all/polygongeneric/sm-gen-prop-coin-pile-01', -1.05, 0.25, 1.4, 0.8, 0.5);
    off(AE('sm-chr-attach-crown-leaf-01'), 0.15, 0.42, 1.0, 0.6, 1.4);
    bowl(P, 1.4, 0.0, -0.9, 1.6); bowl(P, -1.6, 0.0, -0.5, 1.3); jug(P, -1.75, 0.0, 0.6, 1.1); amphora(P, 2.4, 0.22, 0.9, 0.8, Math.PI / 2 - 0.1, 0.7);
    // the eagle on its column, behind the altar, looking out the way the path comes up
    const ey = 3.6; if (hasPiece(AE('sm-bld-pillar-monument-01-damaged-01'))) P.push(...piece(AE('sm-bld-pillar-monument-01-damaged-01'), 0, 0, -3.4, 0.3, 0.3)); else column(P, 0, 0, -3.4, ey, 0.34, SMAT.marble);
    if (hasPiece('all/pnb-alpine-mountain/fx-hawk-01')) P.push(...piece('all/pnb-alpine-mountain/fx-hawk-01', 0, ey - 0.3, -3.4, Math.PI / 2, 1.6).map(([g]) => [g, GMAT.bronze]));
    else { const E = GMAT.bronze;   // (a carved one, wings half spread)
      P.push([new THREE.SphereGeometry(0.32, 10, 8).scale(0.8, 0.9, 1.4).translate(0, ey + 0.35, -3.4), E], [new THREE.SphereGeometry(0.16, 8, 6).translate(0, ey + 0.72, -3.05), E], [new THREE.ConeGeometry(0.07, 0.2, 5).rotateX(Math.PI / 2).translate(0, ey + 0.68, -2.86), GMAT.gold]);
      for (const sx of [-1, 1]) P.push([new THREE.BoxGeometry(1.3, 0.05, 0.5).translate(sx * 0.65, 0, 0).rotateZ(sx * 0.45).translate(sx * 0.18, ey + 0.55, -3.45), E]); }
    this.solid(ctx, 0, -3.4, 0.6);
    // the ring of standing stones, open towards the path; a fallen statue and column drums in the snow
    for (let k = 0; k < 11; k++) { const a = Math.PI / 2 + 0.5 + (k / 10) * (Math.PI * 2 - 1.0), r = 6.6 + lr() * 0.8, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.6 + lr() * 1.1, y = this.groundY(ctx, x, z);
      rock(x, y + h * 0.4, z, 0.55, 0.9 + lr() * 0.5, h * 1.4, 0.7, -a); this.solid(ctx, x, z, 0.6); }
    const fallen = sitePropAt('broken2', 1); if (fallen) P.push([fallen[0].rotateY(1.9).translate(-3.6, 0, -1.2), fallen[1]]);
    for (const [x, z, a] of [[3.3, -2.2, 0.4], [4.1, -1.1, 1.3]]) P.push([new THREE.CylinderGeometry(0.34, 0.34, 0.75, 16).rotateZ(Math.PI / 2).rotateY(a).translate(x, 0.3, z), SMAT.marble]);
    cairn(-2.6, 5.2, 9, 0.42);
    // (Patch 24) crags round the rim of the flat top, half sunk, the biggest on the side away from the path
    // (none where the title's ledge stands, summitLedge, or the ruin and its ridge, summitTop; with the alpine pack, its
    // shelves of rock stand in the carved crags' places: shelf. Their dice thrown all the same, so the others keep theirs)
    const spot = this.ledgeSpot(s), plan = this.topPlan(ctx, spot), near = (x, z) => (spot && Math.hypot(x - spot.lx, z - spot.lz) < 7) || (plan && (Math.hypot(x - plan.cx, z - plan.cz) < 8 || Math.hypot(x - plan.rx, z - plan.rz) < 8));
    for (let k = 0; k < 9; k++) { const a = Math.PI / 2 + 0.75 + (k / 8) * (Math.PI * 2 - 1.5) + (lr() - 0.5) * 0.3, r = 13 + lr() * 5, x = Math.cos(a) * r, z = Math.sin(a) * r, sz = 1 + lr() * 1.2 + 0.6 * Math.max(0, -Math.sin(a));
      const kx = 1.2 + lr() * 0.5, ky = 0.75 + lr() * 0.5, kr = lr() * 6; if (near(x, z)) continue; if (this.shelf(ctx, x, z, sz, kr, k)) continue; rock(x, this.groundY(ctx, x, z) + sz * 0.25, z, sz, kx, ky, 1, kr); this.solid(ctx, x, z, sz * 1.1); }
    // (Patch 24) where the path comes up into the ring, a gateway: two columns, one still whole and one broken off, and
    // the worn flagstones of an old floor round the altar, some sunk, some gone
    column(P, -1.9, this.groundY(ctx, -1.9, 7.4) - 0.1, 7.4, 4.2, 0.34); column(P, 1.9, this.groundY(ctx, 1.9, 7.4) - 0.1, 7.4, 4.2, 0.34, SMAT.marble, 0.45); this.solid(ctx, -1.9, 7.4, 0.45); this.solid(ctx, 1.9, 7.4, 0.45);
    P.push([new THREE.CylinderGeometry(0.3, 0.3, 0.7, 16).rotateZ(Math.PI / 2).rotateY(0.5).translate(3.1, this.groundY(ctx, 3.1, 8.6) + 0.26, 8.6), SMAT.marble]);
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const x = i * 1.15 + (lr() - 0.5) * 0.12, z = j * 1.15 + (lr() - 0.5) * 0.12, d = Math.hypot(x, z); if (d < 2.4 || d > 3.9 + lr() * 0.8 || lr() < 0.22) continue;
      P.push([uvBox(1.0, 0.16, 1.0, 1 / 2).rotateY((lr() - 0.5) * 0.12).translate(x, this.groundY(ctx, x, z) - 0.05 - lr() * 0.06, z), SMAT.paving]); }
    // the rock steps on the crest: a boulder over each, its top where the path goes on
    for (const st of PEAK.steps) {
      const [x, z] = loc(st.x, st.z), lx = Math.sin(st.a) * c - Math.cos(st.a) * sn, lz = Math.sin(st.a) * sn + Math.cos(st.a) * c, y = st.y - s.y;
      rock(x + lx * 0.75, y + 0.02, z + lz * 0.75, 1, 2.1, 0.95, 1.05, Math.atan2(lx, lz));   // (its top a metre up, level with the path above the step)
      for (const side of [-1, 1]) rock(x + lx * 0.4 + lz * side * 1.9, y + 0.3, z + lz * 0.4 - lx * side * 1.9, 0.75 + lr() * 0.3, 1, 1.2, 1, lr() * 3);
    }
    // cairns on the outside of every hairpin, where the way turns back (Patch 24: they stood every 80 m, wherever that
    // fell), and between them, on the long legs, a marker stone set upright on the downhill edge every 100 m or so; the
    // stele and a great cairn at the path's foot
    const R = PEAK.route;
    for (const t of PEAK.turns) { if (t < 8 || t > R.length - 9) continue; const a = R[t - 8], b = R[t + 8], cx = (a.x + b.x) / 2, cz = (a.z + b.z) / 2, l = Math.hypot(R[t].x - cx, R[t].z - cz) || 1, [x, z] = loc(R[t].x + (R[t].x - cx) / l * 3.9, R[t].z + (R[t].z - cz) / l * 3.9); cairn(x, z, 7, 0.32); }
    for (let i = 30; i < PEAK.crest - 10; i += 50) {
      if (PEAK.turns.some((t) => Math.abs(t - i) < 18)) continue; const a = R[i - 1], b = R[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = (b.z - a.z) / l, nz = -(b.x - a.x) / l, dn = heightAt(R[i].x + nx * 8, R[i].z + nz * 8) < heightAt(R[i].x - nx * 8, R[i].z - nz * 8) ? 1 : -1;
      const [x, z] = loc(R[i].x + nx * dn * 3.3, R[i].z + nz * dn * 3.3), y = this.groundY(ctx, x, z); rock(x, y + 0.35, z, 0.32, 0.9, 2.4, 0.7, lr() * 3); this.solid(ctx, x, z, 0.3);
    }
    if (R.length) { const [x, z] = loc(R[0].x, R[0].z), y = this.groundY(ctx, x - 2.4, z); cairn(x + 2.4, z, 11, 0.5); P.push([uvBox(0.6, 1.5, 0.2).rotateZ(0.06).rotateY(rot + PEAK.a).translate(x - 2.4, y + 0.6, z), SMAT.marble]); this.solid(ctx, x - 2.4, z, 0.4); }
    this.summitLedge(ctx, spot); this.summitTop(ctx, plan);
    this.finish(ctx, { r: 7 });
  }
  // ---- (1 Dec) the ledge where the hero sits on the title screen (ui/summit.js), legs over the drop, facing the sun as it
  // sets at the title's hour (sky.js TITLE_HOUR) out over the sea: a spur of the mountain's rock standing out of the top's
  // edge over the great north face, its top a little over the dome behind it, the mountain falling away under it. Found from
  // the land: round the bearing of the setting sun, where the top's edge is (the ground a metre and a half under the top),
  // the one whose fall below is steepest, nearest that bearing and clear of the path. { b, r, lx, lz }: the
  // bearing and how far out (world), and where in the site (local)
  ledgeSpot(s) {
    if (this._spot !== undefined) return this._spot;
    const at = (b, r) => heightAt(s.x + Math.cos(b) * r, s.z + Math.sin(b) * r), sun = sunAt(TITLE_HOUR), b0 = Math.atan2(sun.z, sun.x), rot = Math.PI / 2 - PEAK.a;
    let best = null;
    for (let k = -10; k <= 10; k++) {
      const b = b0 + k * 0.05; let r = 11; while (r < 26 && at(b, r) > s.y - 1.5) r += 0.25; if (r >= 26) continue;
      const clear = [-2, 0, 2, 4].every((o) => [-3, 0, 3].every((q) => routeAt(s.x + Math.cos(b) * (r + o) - Math.sin(b) * q, s.z + Math.sin(b) * (r + o) + Math.cos(b) * q).k === 0));
      const score = Math.min(at(b, r) - at(b, r + 10), 30) - Math.abs(k) * 0.6; if (clear && (!best || score > best.score)) best = { b, r, score };
    }
    if (best) { const x = Math.cos(best.b) * best.r, z = Math.sin(best.b) * best.r; best.lx = x * Math.cos(rot) - z * Math.sin(rot); best.lz = x * Math.sin(rot) + z * Math.cos(rot); }
    return (this._spot = best);
  }
  // The crag itself, the hero standing at its edge on the title screen: this.ledge keeps where, in the world, { x, y, z, yaw }
  // (yaw: the way he faces, out over the drop). Of the alpine pack's cliffs in the island's stone at the hero's own grain
  // (SMAT.crag): a prow of rock wide on top and tapering away under it, stood out over the edge LEDGE.rise over the dome
  // behind, and a second cliff for its shoulder, going back down into the mountain; without the pack, two beds of carved
  // rock. Its top is found by looking straight down onto it, a little square at a time, and each square is a floor at
  // that height (so feet stand on the rock as it is drawn: hero.js FootIK asks player.groundHere); he stands near its edge
  // where the rock under his feet is most even. Its own dice, so nothing laid out before it moves.
  summitLedge(ctx, spot) {
    if (!spot) return;
    const P = ctx.P, lr = dice(78), th = spot.b - PEAK.a, ux = -Math.sin(th), uz = Math.cos(th), L = (a, q) => [ux * a + uz * q, uz * a - ux * q], gy = (a, q) => this.groundY(ctx, ...L(a, q));
    const E = spot.r, back = Math.max(gy(E - 1.6, 0), gy(E - 1.6, -1), gy(E - 1.6, 1)), face = Math.atan2(ux, uz), yaw = face + ctx.rot;   // (yaw: the site's turn added back)
    const AL = (k) => 'all/pnb-alpine-mountain/sm-env-rock-cliff-' + k, put = (k, a, q, y, rot, sc) => { const [x, z] = L(a, q); return piece(AL(k), x, y, z, rot, sc).map(([g]) => [g, SMAT.crag]); };
    const rock = [];
    if (hasPiece(AL('04')) && hasPiece(AL('06'))) {
      const C = LEDGE; rock.push(...put('04', E + C.out, 0, back + C.rise - 13.4 * C.size, face + C.turn, C.size), ...put('06', E - 0.8, C.side, back - 9.5, face + C.turn2, C.size2));
    } else {
      // (the carved beds: a squashed, squared-off ball each, cut flat at its top, its bumps depending only on where a corner is)
      const slab = (a, q, y, w, h, d, cut) => {
        const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, v = new THREE.Vector3(), [x, z] = L(a, q), k = lr() * 9;
        for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const sq = (t) => Math.sign(t) * Math.pow(Math.abs(t), 0.55), f = 0.9 + 0.12 * Math.sin(v.x * 4.1 + k) * Math.cos(v.z * 3.7 - k) + 0.05 * Math.sin(v.y * 9 + v.x * 7 + k);
          p.setXYZ(i, sq(v.x) * f * w / 2, Math.min(sq(v.y) * f * h / 2, cut), sq(v.z) * f * d / 2); }
        g.computeVertexNormals(); g.rotateY(face).translate(x, y, z); rock.push([g, SMAT.crag]);
      };
      slab(E - 0.35, 0, back + 0.42 - 0.8, 2.6, 1.7, 4.1, 0.8); slab(E - 0.6, 0.2, back + 0.42 - 2.6, 3.4, 2.6, 3.2, 1.0);
    }
    P.push(...rock);
    const ray = new THREE.Raycaster(), meshes = rock.map(([g]) => new THREE.Mesh(g, SMAT.crag)), down = new THREE.Vector3(0, -1, 0);
    const topAt = (a, q) => { const [x, z] = L(a, q); ray.set(new THREE.Vector3(x, back + 12, z), down); const y = ray.intersectObjects(meshes, false)[0]?.point.y; return y !== undefined && y > gy(a, q) + 0.05 ? y : undefined; };
    let a = E - 1, y0 = topAt(a, 0) ?? back + 0.42; for (let o = a; o < E + 6; o += 0.1) { const y = topAt(o, 0); if (y === undefined || Math.abs(y - y0) > 0.25) break; a = o; y0 = y; }
    for (let o = E - 3; o <= a + 0.05; o += 0.4) for (let q = -2.4; q <= 2.41; q += 0.4) { const y = topAt(o, q); if (y === undefined) continue; const [x, z] = L(o, q); this.top(ctx, x - 0.22, x + 0.22, z - 0.22, z + 0.22, y); }
    // (where he stands: of the last two metres or so short of the edge, where the rock under his two feet is most even, so
    // he stands straight rather than with a knee bent up onto a knob; nearer the edge where it's as even)
    let st = a - 0.9, flat = Infinity;
    for (let o = a - 2.4; o <= a - 0.6; o += 0.1) { const ys = [[-0.3, -0.18], [-0.3, 0.18], [0, -0.18], [0, 0.18], [0.3, -0.18], [0.3, 0.18]].map(([da, dq]) => topAt(o + da, dq)); if (ys.includes(undefined)) continue; const d = Math.max(...ys) - Math.min(...ys) - (o - a) * 0.01; if (d < flat) { flat = d; st = o; } }
    const [sx, sz] = L(st, 0), at = this.w(ctx, sx, sz, topAt(st, 0) ?? y0); this.ledge = { x: at.x, y: at.y, z: at.z, yaw };
    // blocks fallen at its root, on the dome behind it
    for (let i = 0; i < 4; i++) { const a2 = E - 3.2 + lr() * 1.4, q = (lr() - 0.5) * 5, T = []; boulder(T, 0, 0, 0, 0.2 + lr() * 0.25, SMAT.crag, 1.2, 0.7, 1); const [x, z] = L(a2, q); P.push([T[0][0].rotateY(lr() * 6).translate(x, gy(a2, q) + 0.05, z), SMAT.crag]); }
  }
  // ---- (1 Dec) the top of Olympos made solid (the player: "a little bit more solid, so the background when you're making
  // a character is a little better looking"): shelves of the mountain's rock breaking the smooth dome round its rim, scree
  // and boulders at their feet and a little hardy turf and moss in their lee, and on the far side a ruin, the gods' seat:
  // a stepped marble platform, its columns standing, broken and fallen across a cracked floor, a ridge of rock rising
  // behind it. The ruin stands where the character creator looks (ui/summit.js stand: the hero turned to the setting sun,
  // the camera before him, the ruin and the ridge behind him): to one side of the title's crag, clear of the path.
  // topPlan: where, in the site's frame ({ cx, cz } the platform's middle, { sx, sz } towards the sun, { ax, az } across,
  // { rx, rz } the ridge's middle), or null
  topPlan(ctx, spot) {
    if (!spot) return null;
    const onPath = (x, z, m) => [[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]].some(([dx, dz]) => { const p = this.w(ctx, x + dx, z + dz); return routeAt(p.x, p.z).k > 0; });
    const fs = Math.atan2(spot.lx, spot.lz), sx = Math.sin(fs), sz = Math.cos(fs), ax = sz, az = -sx, R = RUIN;
    for (const base of [fs - Math.PI / 2, fs + Math.PI / 2, fs + Math.PI]) for (const k of [0, 1, -1, 2, -2, 3, -3]) {
      const f = base + k * 0.12, cx = Math.sin(f) * R.r, cz = Math.cos(f) * R.r, rx = cx - sx * R.back, rz = cz - sz * R.back;
      const pts = [[1, 1], [1, -1], [-1, 1], [-1, -1], [0, 0]].map(([i, j]) => [cx + ax * i * R.w / 2 + sx * j * R.d / 2, cz + az * i * R.w / 2 + sz * j * R.d / 2]).concat([[rx, rz], [rx + ax * 6, rz + az * 6], [rx - ax * 6, rz - az * 6]]);
      if (pts.some(([x, z]) => onPath(x, z, 3)) || Math.hypot(cx - spot.lx, cz - spot.lz) < 11) continue;
      return { cx, cz, sx, sz, ax, az, rx, rz };
    }
    return null;
  }
  // a shelf of rock from the alpine pack in a carved crag's place (k: which), sunk to near half its height in the lowest
  // ground under it, in the island's stone at the hero's grain; false without the pack (the carved crag stays)
  shelf(ctx, x, z, size, rot, k) {
    const M = ['05', '02', '07', '01'][k % 4], key = 'all/pnb-alpine-mountain/sm-env-rock-cliff-' + M; if (!hasPiece(key)) return false;
    const sc = 0.18 + size * 0.07, list = piece(key, 0, 0, 0, rot, sc); let h = 0, w = 0; for (const [g] of list) { g.computeBoundingBox(); h = Math.max(h, g.boundingBox.max.y); w = Math.max(w, g.boundingBox.max.x - g.boundingBox.min.x, g.boundingBox.max.z - g.boundingBox.min.z); }
    // (none where it would come within a couple of metres of the path up: it is broader than the crag it stands for)
    for (let i = 0; i < 8; i++) { const p = this.w(ctx, x + Math.cos(i * 0.785) * (w * 0.5 + 2), z + Math.sin(i * 0.785) * (w * 0.5 + 2)); if (routeAt(p.x, p.z).k > 0) return true; }
    let y = Infinity; for (const [ox, oz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) y = Math.min(y, this.groundY(ctx, x + ox * w * 0.35, z + oz * w * 0.35));
    ctx.P.push(...list.map(([g]) => [g.translate(x, y - h * 0.45, z), SMAT.crag])); this.solid(ctx, x, z, w * 0.38, 99, y);
    return true;
  }
  summitTop(ctx, plan) {
    if (!plan) return;
    const P = ctx.P, lr = dice(79), { cx, cz, sx, sz, ax, az } = plan, R = RUIN, yawR = Math.atan2(sx, sz), at = (a, q) => [cx + sx * a + ax * q, cz + sz * a + az * q], gy = (a, q) => this.groundY(ctx, ...at(a, q));
    // the platform: a foundation sunk into the dome and three steps, its top a floor
    let lo = Infinity, hi = -Infinity; for (let a = -R.d / 2 - 0.8; a <= R.d / 2 + 0.8; a += 0.8) for (let q = -R.w / 2 - 0.8; q <= R.w / 2 + 0.8; q += 0.8) { const y = gy(a, q); lo = Math.min(lo, y); hi = Math.max(hi, y); }
    const base = Math.max(lo, hi - 0.35), step = 0.24, [px, pz] = at(0, 0);
    P.push([uvBox(R.w + 1.6, base - lo + 0.9, R.d + 1.6, 1 / 2).rotateY(yawR).translate(px, (base + lo) / 2 - 0.45 + step / 2, pz), SMAT.stone]);
    for (let i = 0; i < 3; i++) { const g = 1.6 - i * 0.8; P.push([uvBox(R.w + g, step, R.d + g, 1 / 2).rotateY(yawR).translate(px, base + step * (i + 0.5), pz), SMAT.marble]); }
    const fl = base + step * 3;
    for (let a = -R.d / 2 - 0.7; a <= R.d / 2 + 0.71; a += 0.45) for (let q = -R.w / 2 - 0.7; q <= R.w / 2 + 0.71; q += 0.45) {
      const out = Math.max(Math.abs(a) - R.d / 2, Math.abs(q) - R.w / 2), y = out > 0.4 ? base + step : out > 0 ? base + step * 2 : fl, [x, z] = at(a, q); this.top(ctx, x - 0.25, x + 0.25, z - 0.25, z + 0.25, y);
    }
    // the floor: worn slabs, some lifted at an edge, some sunk, a few gone, cracked across
    for (let a = -R.d / 2 + 0.55; a < R.d / 2; a += 1.1) for (let q = -R.w / 2 + 0.55; q < R.w / 2; q += 1.1) {
      if (lr() < 0.12) continue; const [x, z] = at(a, q), half = lr() < 0.25;
      P.push([uvBox(half ? 0.5 : 1.04, 0.08, 1.04, 1 / 2).rotateY(yawR + (lr() - 0.5) * 0.08).rotateX((lr() - 0.5) * 0.05).translate(x + (half ? ax * 0.27 : 0), fl + 0.02 - lr() * 0.05, z + (half ? az * 0.27 : 0)), SMAT.paving]);
    }
    // the colonnade along its back: whole, whole under a lintel, broken off high, broken low, and one gone but its base;
    // drums of the fallen lying across the floor and down the steps
    const cols = [[4.4, 0], [4.4, 0], [2.3, 1], [0.9, 2], [0, 3], [3.1, 1]], n = cols.length;
    cols.forEach(([h, kind], i) => {
      const q = -R.w / 2 + 0.9 + (i / (n - 1)) * (R.w - 1.8), [x, z] = at(-R.d / 2 + 0.75, q);
      P.push([uvBox(0.92, 0.2, 0.92, 1 / 2).rotateY(yawR).translate(x, fl + 0.1, z), SMAT.marble]);
      if (!h) return; this.solid(ctx, x, z, 0.42, h + 0.2, fl);
      if (!kind) { column(P, x, fl + 0.2, z, h, 0.34); return; }
      const g = new THREE.CylinderGeometry(0.29, 0.34, h, 16, 1), pp = g.attributes.position; for (let v = 0; v < pp.count; v++) if (pp.getY(v) > h / 2 - 0.01) pp.setY(v, pp.getY(v) - (0.5 + 0.5 * Math.sin(Math.atan2(pp.getZ(v), pp.getX(v)) * 2 + i)) * 0.35);   // (snapped off unevenly)
      g.computeVertexNormals(); P.push([g.translate(x, fl + 0.2 + h / 2, z), SMAT.marble]);
    });
    { const [x0, z0] = at(-R.d / 2 + 0.75, -R.w / 2 + 0.9), [x1, z1] = at(-R.d / 2 + 0.75, -R.w / 2 + 0.9 + (R.w - 1.8) / (n - 1)); P.push([uvBox(0.7, 0.55, Math.hypot(x1 - x0, z1 - z0) + 0.9, 1 / 2).rotateY(Math.atan2(x1 - x0, z1 - z0)).translate((x0 + x1) / 2, fl + 0.2 + 4.4 + 0.4, (z0 + z1) / 2), SMAT.marble]); }
    for (const [a, q, r, y, turn] of [[0.3, 0.6, 0.31, fl, 0.9], [-0.6, 2.0, 0.3, fl, 1.4], [1.0, -1.8, 0.3, fl, 0.3], [R.d / 2 + 1.3, R.w / 2 + 1.2, 0.3, null, 2.1]]) {
      const [x, z] = at(a, q), yy = (y ?? gy(a, q)) + r * 0.85; P.push([new THREE.CylinderGeometry(r, r, 0.9 + lr() * 0.4, 16).rotateZ(Math.PI / 2).rotateY(yawR + turn).translate(x, yy, z), SMAT.marble]);
    }
    // the ridge behind it: the mountain's rock rising over the ruin, a long cliff sunk into the dome, with a lower one
    // in front of it at one end; scree, boulders and turf at their feet
    const ridge = (M, a, q, sc, rot) => { const key = 'all/pnb-alpine-mountain/sm-env-rock-cliff-' + M; if (!hasPiece(key)) return; const [x, z] = at(a, q), list = piece(key, 0, 0, 0, yawR + rot, sc); let h = 0; for (const [g] of list) { g.computeBoundingBox(); h = Math.max(h, g.boundingBox.max.y); }
      let y = Infinity; for (const o of [-4, 0, 4]) y = Math.min(y, gy(a, q + o)); P.push(...list.map(([g]) => [g.translate(x, y - h * 0.3, z), SMAT.crag])); for (const o of [-4, 0, 4]) { const [xx, zz] = at(a, q + o); this.solid(ctx, xx, zz, 2.2, 99, y); } };
    ridge('07', -R.back, 0, 0.5, Math.PI / 2); ridge('05', -R.back + 2.5, R.w / 2 + 3, 0.36, 1.1);
    const scree = [], turf = [], moss = [];
    for (let i = 0; i < 26; i++) { const a = -R.back + 3 + lr() * 2.5, q = (lr() - 0.5) * 16, [x, z] = at(a, q), T = []; boulder(T, 0, 0, 0, 0.12 + lr() * 0.28, SMAT.crag, 1.2, 0.6, 1); P.push([T[0][0].rotateY(lr() * 6).translate(x, gy(a, q) - 0.04, z), SMAT.crag]); if (i % 3 === 0) scree.push([x, gy(a, q) - 0.05, z, 0.8 + lr() * 0.5, lr() * 6]); }
    for (let i = 0; i < 18; i++) { const a = -R.back + 2.2 + lr() * 4, q = (lr() - 0.5) * 18, [x, z] = at(a, q), y = gy(a, q) - 0.03; (i % 2 ? turf : moss).push([x, y, z, 0.7 + lr() * 0.5, lr() * 6]); }
    for (const [a, q] of [[R.d / 2 + 1.1, -R.w / 2 - 0.9], [R.d / 2 + 0.9, R.w / 2 + 1.3], [-R.d / 2 - 1.3, R.w / 2 + 0.8]]) { const [x, z] = at(a, q); turf.push([x, gy(a, q) - 0.03, z, 0.6 + lr() * 0.4, lr() * 6]); moss.push([x + 0.6, gy(a, q) - 0.03, z - 0.4, 0.8, lr() * 6]); }
    this.scatter(ctx, 'pebbles', 0, scree); this.scatter(ctx, 'tallgrass', 0, turf); this.scatter(ctx, 'moss', 0, moss);
    { const list = []; for (const [a, q, sc] of [[-R.back + 3.2, -6.5, 0.55], [-R.back + 3.6, 5.8, 0.45], [R.d / 2 + 2.2, -R.w / 2 - 2.4, 0.4]]) { const [x, z] = at(a, q); list.push([Math.floor(lr() * 3), x, z, sc, lr() * 6]); } this.boulders(ctx, list); }
    // the bedrock breaking through the dome all round: the mountain's rock sunk all but its top, low, broad and cracked,
    // a few pebbles and a little moss about it (clear of the path, the altar's ring, the crag and the ruin)
    const onPath = (x, z) => { const p = this.w(ctx, x, z); return routeAt(p.x, p.z).k > 0; }, bed = [], pebbles = [];
    for (let i = 0; i < 34; i++) {
      const f = lr() * Math.PI * 2, r = 8.5 + lr() * 9, x = Math.sin(f) * r, z = Math.cos(f) * r, sc = 0.18 + lr() * 0.12, M = lr() < 0.5 ? '02' : '01', key = 'all/pnb-alpine-mountain/sm-env-rock-cliff-' + M;
      if (!hasPiece(key) || [[0, 0], [3.5, 0], [-3.5, 0], [0, 3.5], [0, -3.5]].some(([dx, dz]) => onPath(x + dx, z + dz)) || Math.hypot(x - cx, z - cz) < 7.5 || Math.hypot(x - plan.rx, z - plan.rz) < 6 || (this._spot && Math.hypot(x - this._spot.lx, z - this._spot.lz) < 6) || bed.some(([bx, bz]) => Math.hypot(x - bx, z - bz) < 3.5)) continue;
      const list = piece(key, 0, 0, 0, lr() * 6.28, [sc * 1.3, sc * 0.9, sc * 1.3]); let h = 0; for (const [g] of list) { g.computeBoundingBox(); h = Math.max(h, g.boundingBox.max.y); }
      const y = Math.min(this.groundY(ctx, x, z), this.groundY(ctx, x + 1.2, z), this.groundY(ctx, x - 1.2, z), this.groundY(ctx, x, z + 1.2), this.groundY(ctx, x, z - 1.2));
      P.push(...list.map(([g]) => [g.translate(x, y - h * 0.62, z), SMAT.crag])); bed.push([x, z]); this.solid(ctx, x, z, 1.2, h * 0.38 + 0.1, y - 0.1);
      for (let j = 0; j < 3; j++) { const a2 = lr() * 6.28, d2 = 1.4 + lr() * 1.6, px2 = x + Math.cos(a2) * d2, pz2 = z + Math.sin(a2) * d2; pebbles.push([px2, this.groundY(ctx, px2, pz2) - 0.03, pz2, 0.7 + lr() * 0.6, lr() * 6]); }
    }
    this.scatter(ctx, 'pebbles', 1, pebbles);
    // the way up to its steps: worn slabs laid in the dome, sunk to their tops, some cracked and some gone, moss between
    const way = [];
    for (let a = R.d / 2 + 1.25; a < R.d / 2 + R.view + 2.2; a += 0.95) for (let q = -1.4; q <= 1.41; q += 0.95) {
      if (lr() < 0.2) continue; const [x, z] = at(a + (lr() - 0.5) * 0.1, q + (lr() - 0.5) * 0.1);
      P.push([uvBox(0.88, 0.14, 0.88, 1 / 2).rotateY(yawR + (lr() - 0.5) * 0.14).translate(x, this.groundY(ctx, x, z) - 0.03 - lr() * 0.03, z), SMAT.paving]);
      if (lr() < 0.3) way.push([x + ax * 0.5, this.groundY(ctx, x, z) - 0.02, z + az * 0.5, 0.28, lr() * 6]);
    }
    this.scatter(ctx, 'moss', 1, way);
    // (where the character creator puts the hero: before the ruin's steps, on the sun's side of it, in the world)
    const v = this.w(ctx, ...at(R.d / 2 + R.view, 0)); this.ruinView = { x: v.x, z: v.z };
  }
  // ---- (Patch 24) the places to stop on the way up Olympos (sites.js SITES.mtn), each a little site of its own; +z looks
  // out from the mountain (the spring's, from its bank onto the path)
  // (Patch 24) the footbridge over the meadow river (river.js layBridge): a deck of rough planks on two log stringers,
  // carried on pairs of piles driven into the bed every few metres, a rail of poles along each side, and a footing of
  // dressed stone at each end where it meets the bank. Local +z runs across the river.
  bridge(b) {
    const s = { x: b.x, z: b.z, y: b.y, r: b.len / 2 + 2, kind: 'spot' }, ctx = this.site(s, b.rot), P = ctx.P, lr = dice(907), L = b.len / 2, gy = (x, z) => this.groundY(ctx, x, z);
    for (const x of [-0.85, 0.85]) P.push([new THREE.CylinderGeometry(0.2, 0.22, 2 * L + 0.6, 8).rotateX(Math.PI / 2).translate(x, -0.3, 0), SMAT.wood]);   // the stringers
    for (let z = -L; z <= L; z += 0.34) P.push([uvBox(2.3 + (lr() - 0.5) * 0.25, 0.08, 0.3, 1 / 2).rotateY((lr() - 0.5) * 0.06).translate((lr() - 0.5) * 0.12, -0.04 + (lr() - 0.5) * 0.03, z), lr() < 0.3 ? GMAT.oldWood : SMAT.wood]);
    for (let z = -L + 1; z <= L - 1; z += 3.6) for (const x of [-0.95, 0.95]) { const g = gy(x, z) - 0.4; if (g < -0.5) P.push([new THREE.CylinderGeometry(0.15, 0.17, -g, 7).translate(x, g / 2, z), SMAT.wood]); }   // (piles down to the bed or the bank)
    for (const x of [-1.15, 1.15]) {
      for (let z = -L; z <= L + 0.01; z += (2 * L) / Math.max(2, Math.round((2 * L) / 2.4))) P.push([new THREE.CylinderGeometry(0.06, 0.07, 1.05, 6).translate(x, 0.5, z), SMAT.wood]);
      P.push([new THREE.CylinderGeometry(0.05, 0.05, 2 * L, 6).rotateX(Math.PI / 2).translate(x, 0.98, 0), SMAT.wood]); this.wall(ctx, x, -L, x, L, 1.1, 0.1);
    }
    for (const z of [-L - 0.6, L + 0.6]) { const g = gy(0, z); P.push([uvBox(3, 0.9 - Math.min(0, g), 1.3, 1 / 2).translate(0, Math.min(0, g) / 2 - 0.47, z), GMAT.ashlar]); }   // (the footings)
    this.top(ctx, -1.15, 1.15, -L - 1.2, L + 1.2, 0.0);
    this.finish(ctx, { w: 3, d: 2 * L + 2.6 });
  }
  mtnSpot(s) {
    const ctx = this.site(s, s.rot), P = ctx.P, lr = dice(311 + s.v), gy = (x, z) => this.groundY(ctx, x, z);
    const put = (k, x, z, rot = 0, r = 0, sc = 1, y = 0) => { P.push(...piece(k, x, y, z, rot, sc)); if (r) this.solid(ctx, x, z, r); };
    const rock = (x, y, z, r, sx = 1, sy = 1, sz = 1, yaw = 0, mat = SMAT.rock) => { const T = []; boulder(T, 0, 0, 0, r, mat, sx, sy, sz); P.push([T[0][0].rotateY(yaw).translate(x, y, z), mat]); };
    const cairn = (x, z, n, r0) => { const y0 = gy(x, z); for (let k = 0; k < n; k++) { const t = k / n, a = lr() * 6.28, o = (1 - t) * r0 * 0.35; rock(x + Math.cos(a) * o, y0 + 0.1 + t * r0 * 2.6, z + Math.sin(a) * o, r0 * (1 - t * 0.6), 1, 0.7, 1, lr() * 3); } this.solid(ctx, x, z, r0 * 0.9); };
    if (s.v === 0) {   // the ledge: a stone bench at its edge looking out, a little shrine behind it, a low wall of stones along the drop, a pine
      put('twBench', 0, 1.6, 0, 0.6); put('twPlinth', -2.6, -2.2, 0.3, 0.45); put('twStatue', -2.6, -2.2, 0.3, 0, 0.8, 1.0);
      put('twCenser', -1.6, -1.5, 0, 0.2); put('twBowl', -2.4, -1.1, 0.4, 0, 0.45); put('twVase', -3.5, -1.4, 1, 0.3);
      for (let k = 0; k < 9; k++) { const x = -4 + k, z = 4.3 + (lr() - 0.5) * 0.5; rock(x, gy(x, z) + 0.15, z, 0.42 + lr() * 0.2, 1.3, 0.7, 1, lr() * 3); }
      this.solid(ctx, 0, 4.3, 0.6); this.solid(ctx, -2.5, 4.3, 0.6); this.solid(ctx, 2.5, 4.3, 0.6);
      this.plant(ctx, 'qpine', 1, 3.4, gy(3.4, -2.4) - 0.2, -2.4, 0.85); this.solid(ctx, 3.4, -2.4, 0.4);
    } else if (s.v === 1) {   // the spring: water from a bronze spout in a carved slab set into the bank, falling into a stone basin; mossy stones and ferns
      const y0 = gy(0, 0); P.push([uvBox(1.8, 2.1, 0.35, 1 / 2).translate(0, y0 + 0.8, -0.55), SMAT.stone], [uvBox(1.7, 0.55, 0.9, 1 / 2).translate(0, y0 + 0.2, 0.15), SMAT.stone]);
      P.push([new THREE.CylinderGeometry(0.05, 0.06, 0.4, 8).rotateX(Math.PI / 2).translate(0, y0 + 1.25, -0.25), GMAT.bronze], [new THREE.SphereGeometry(0.13, 10, 8).scale(1, 1, 0.6).translate(0, y0 + 1.25, -0.38), GMAT.bronze]);
      P.push([new THREE.BoxGeometry(1.45, 0.04, 0.65).translate(0, y0 + 0.44, 0.15), SPRING], [new THREE.CylinderGeometry(0.025, 0.04, 0.8, 6).translate(0, y0 + 0.85, -0.05), SPRING]);
      for (const [x, z, r] of [[-1.25, 0.4, 0.35], [1.2, 0.5, 0.3], [-0.9, -0.9, 0.45], [1.0, -0.9, 0.4]]) rock(x, gy(x, z) + r * 0.3, z, r, 1.2, 0.8, 1, lr() * 3, mossy(SMAT.rock));
      this.scatter(ctx, 'fern', 1, [[-1.5, gy(-1.5, -0.5), -0.5, 0.7, 1], [1.55, gy(1.55, -0.3), -0.3, 0.6, 3]]); put('twBowl', 0.62, 0.3, 0.6, 0, 0.3, y0 + 0.48);
      this.solid(ctx, 0, 0, 0.9);
    } else if (s.v === 2) {   // votive columns and prayer stones: columns broken off at different heights, a drum fallen, stelai, the little cairns pilgrims leave
      column(P, -1.8, gy(-1.8, -1.2) - 0.1, -1.2, 4.4, 0.32, SMAT.marble, 0.75); column(P, 0.6, gy(0.6, -1.9) - 0.1, -1.9, 4.4, 0.32, SMAT.marble, 0.4); column(P, 2.6, gy(2.6, -0.6) - 0.1, -0.6, 4.4, 0.32, SMAT.marble, 0.95);
      for (const [x, z] of [[-1.8, -1.2], [0.6, -1.9], [2.6, -0.6]]) this.solid(ctx, x, z, 0.42);
      P.push([new THREE.CylinderGeometry(0.29, 0.29, 0.8, 16).rotateZ(Math.PI / 2).rotateY(0.9).translate(1.7, gy(1.7, 1.4) + 0.25, 1.4), SMAT.marble]);
      for (const [x, z, a] of [[-0.5, 0.4, 0.2], [3.2, 1.2, -0.4]]) { P.push([uvBox(0.5, 1.1, 0.14, 1 / 2).rotateZ((lr() - 0.5) * 0.15).rotateY(a).translate(x, gy(x, z) + 0.45, z), SMAT.marble]); this.solid(ctx, x, z, 0.3); }
      for (const [x, z, n] of [[-2.8, 1.0, 5], [-1.2, 2.2, 4], [0.9, 2.6, 6], [-3.4, -0.6, 3]]) cairn(x, z, n, 0.2 + lr() * 0.08);
      put('twBowl', -0.4, 0.95, 0, 0, 0.4, gy(-0.4, 0.95)); put('twRubbleA', 3.6, -1.6, 0.7, 0, 0.8, gy(3.6, -1.6));
    } else {   // the eagle's nest on the lesser summit: a ring of sticks, eggs, and the eagle on its rim looking over to Zeus's altar
      const y0 = gy(0, 0) + 0.15;
      for (let k = 0; k < 22; k++) { const a = (k / 22) * 6.283 + lr() * 0.2, r = 0.95 + lr() * 0.3; P.push([new THREE.CylinderGeometry(0.035, 0.05, 1.3 + lr() * 0.6, 5).rotateZ(Math.PI / 2 + (lr() - 0.5) * 0.5).rotateY(-a + Math.PI / 2 + (lr() - 0.5) * 0.6).translate(Math.cos(a) * r, y0 + 0.12 + lr() * 0.25, Math.sin(a) * r), SMAT.wood]); }
      P.push([new THREE.CylinderGeometry(1.0, 0.7, 0.3, 14).translate(0, y0 + 0.05, 0), SMAT.wood]);
      for (const [x, z] of [[0.2, 0.1], [-0.15, -0.2]]) P.push([new THREE.SphereGeometry(0.11, 10, 8).scale(1, 1.3, 1).translate(x, y0 + 0.3, z), SMAT.bone]);
      if (hasPiece('all/pnb-alpine-mountain/fx-hawk-01')) P.push(...piece('all/pnb-alpine-mountain/fx-hawk-01', 0.1, y0 + 0.45, 0.9, Math.PI / 2, 1.4).map(([g]) => [g, SMAT.dark]));   // (dark against the sky: the pack's own colours are an effect's)
      this.solid(ctx, 0, 0, 1.1, 1);
    }
    this.finish(ctx, s.v === 3 ? undefined : { r: s.v === 1 ? 2.5 : 5 });
  }
  // ---- queries
  // ground height at a site-local point, relative to the site (for things standing beyond its levelled pad)
  groundY(ctx, x, z) { const p = this.w(ctx, x, z); return heightAt(p.x, p.z) - ctx.s.y; }
  // a stand of one tree or bush, drawn as one batch (a draw a part however many there are): at site-local [x, z, size] on
  // the ground, each turned its own way (r: its trunk's radius at size 1, blocking)
  // (each part in the species' own material, as the streamed ones: the bark, the stone, the flowers' texels, trees.js propGeo)
  grove(ctx, name, v, list, r = 0) {
    if (!list.length) return; const pg = propGeo(name, v), g = new THREE.Group(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), sc = new THREE.Vector3();
    for (const [geo, mat] of [[pg.geo, pg.mat || propMat], pg.cards ? [pg.cards, pg.cardMat || leafMat] : null].filter(Boolean)) {
      const m = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach(([x, z, s], i) => m.setMatrixAt(i, m4.compose(p.set(x, this.groundY(ctx, x, z), z), q.setFromAxisAngle(up, (x * 7.3 + z * 3.1) % 6.28), sc.setScalar(s))));
      m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); g.add(m);
    }
    ctx.grp.add(g); if (r) for (const [x, z, s] of list) this.solid(ctx, x, z, r * s);
  }
  // Italian cypresses (CYPRESS) at site-local [x, z, size, stretch] on the ground, in one batch, each turned its own way
  cypresses(ctx, list) {
    const m = new THREE.InstancedMesh(CYPRESS, propMat, list.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), sc = new THREE.Vector3();
    list.forEach(([x, z, s, k = 1], i) => { m.setMatrixAt(i, m4.compose(p.set(x, this.groundY(ctx, x, z) - 0.2, z), q.setFromAxisAngle(up, (x * 5.1 + z * 2.3) % 6.28), sc.set(s, s * k, s))); this.solid(ctx, x, z, 0.35 * s); });
    m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); ctx.grp.add(new THREE.Group().add(m));   // (in a group of its own: occlusion.js fades a site's meshes whole, and one tree in the way would fade the avenue)
  }
  // a stand of one plant or stone from the vegetation set at given places [x, y, z, size, turn] (site-local), one batch
  // (in a group of its own, like the cypresses, so the occlusion fade takes one at a time)
  scatter(ctx, name, v, list) {
    if (!list.length) return; const pg = propGeo(name, v), g = new THREE.Group(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), sc = new THREE.Vector3();
    for (const [geo, mat] of [[pg.geo, pg.mat || propMat], pg.cards ? [pg.cards, pg.cardMat || leafMat] : null].filter(Boolean)) {
      const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach(([x, y, z, s, a], i) => m.setMatrixAt(i, m4.compose(p.set(x, y, z), q.setFromAxisAngle(up, a), sc.setScalar(s))));
      m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); g.add(m);
    }
    ctx.grp.add(new THREE.Group().add(g));
  }
  // Great boulders at a site, the world's own (the vegetation's boulder, in its stone: rock.js), each [variant, x, z, size,
  // turn]: s times the boulder's size and a tenth taller, sunk to the lowest ground under it, and solid as high as it
  // stands (the camera goes over one lower than it, occlusion.js). One instanced mesh for each variant.
  boulders(ctx, list) {
    const by = new Map(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
    for (const [v, x, z, s, rot] of list) {
      let y = Infinity; for (const [ox, oz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const w = this.w(ctx, x + ox * s * 0.8, z + oz * s * 0.8); y = Math.min(y, heightAt(w.x, w.z) - ctx.s.y); }
      const P = propGeo('boulder', v); P.geo.boundingBox || P.geo.computeBoundingBox();
      (by.get(v) || by.set(v, []).get(v)).push(new THREE.Matrix4().compose(p.set(x, y, z), q.setFromEuler(e.set(0, rot, 0)), sc.set(s, s * 1.1, s)));
      this.solid(ctx, x, z, 0.95 * s, P.geo.boundingBox.max.y * s * 1.1, y);
    }
    for (const [v, ms] of by) { const P = propGeo('boulder', v), m = new THREE.InstancedMesh(P.geo, P.mat || propMat, ms.length); ms.forEach((mm, i) => m.setMatrixAt(i, mm)); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); ctx.grp.add(m); }
  }
  // a tree or bush from the vegetation set, standing at a site (drawn at any distance, unlike the streamed ones)
  plant(ctx, name, v, x, y, z, sc = 1) {
    const pg = propGeo(name, v), g = new THREE.Group(), I = new THREE.Matrix4();
    for (const [geo, mat] of [[pg.geo, pg.mat || propMat], pg.cards ? [pg.cards, pg.cardMat || leafMat] : null].filter(Boolean)) { const m = new THREE.InstancedMesh(geo, mat, 1); m.setMatrixAt(0, I); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); }
    g.position.set(x, y, z); g.scale.setScalar(sc); g.rotation.y = (v * 2.1 + x) % 6.28; ctx.grp.add(g); return g;
  }
  local(t, x, z) { const dx = x - t.ctx.s.x, dz = z - t.ctx.s.z, c = Math.cos(-t.ctx.rot), s = Math.sin(-t.ctx.rot); return [dx * c + dz * s, -dx * s + dz * c]; }
  floorAt(x, z, y, step = 0.6) { let best = -Infinity; for (const t of this.tops) { if (Math.abs(x - t.ctx.s.x) > 75 || Math.abs(z - t.ctx.s.z) > 75) continue; const [lx, lz] = this.local(t, x, z); if (lx >= t.x0 && lx <= t.x1 && lz >= t.z0 && lz <= t.z1) { const ty = t.ctx.s.y + t.y; if (ty <= y + step && ty > best) best = ty; } }
    for (const k of this.caveRocks || []) { if (Math.abs(x - k.ctx.s.x) > 70 || Math.abs(z - k.ctx.s.z) > 70) continue; const [u, v] = this.local(k, x, z), ty = k.ctx.s.y + roofAt(k.R, u, v); if (ty <= y + step && ty > best) best = ty; }   // (the hill's rock over a cave)
    return best; }
  // (above: how far over p a roof must be; the old houses' roofs are registered bay by bay, less the holes in them)
  underRoof(p, above = 1) { if (this.inCave(p)) return true; for (const t of this.roofs) { if (Math.abs(p.x - t.ctx.s.x) > 75 || Math.abs(p.z - t.ctx.s.z) > 75) continue; const [lx, lz] = this.local(t, p.x, p.z); if (lx >= t.x0 && lx <= t.x1 && lz >= t.z0 && lz <= t.z1 && t.ctx.s.y + t.y > p.y + above) return true; } return false; }
  anchorsNear(x, z, r) { return this.anchors.filter((a) => Math.abs(a.x - x) < r && Math.abs(a.z - z) < r); }
  // in a cave, under its rock (out of the rain, the wind and the sky)
  inCave(p) { for (const k of this.caveRocks || []) { if (Math.abs(p.x - k.ctx.s.x) > 40 || Math.abs(p.z - k.ctx.s.z) > 40) continue; const [u, v] = this.local(k, p.x, p.z), y = p.y - k.ctx.s.y; if (densityAt(k.R, u, y + 1, v) <= 0 && surfaceFrom(k.R, [u, y + 1, v], [0, 1, 0], 16)) return true; } return false; }
  // how far along a → b the rock of a cave first lies (to keep the camera inside the cave with the hero), or null
  rayBlock(a, b) {
    let best = null;
    for (const k of this.caveRocks || []) { if (Math.abs(a.x - k.ctx.s.x) > 50 || Math.abs(a.z - k.ctx.s.z) > 50) continue; const A = this.local(k, a.x, a.z), B = this.local(k, b.x, b.z), y = k.ctx.s.y, d = rayRock(k.R, [A[0], a.y - y, A[1]], [B[0], b.y - y, B[1]]); if (d !== null && (best === null || d < best)) best = d; }
    return best;
  }
  nearSacredFire(p) { return this.lights.some((l) => l.distanceTo(p) < 6); }
  update(dt) {
    const t = performance.now() * 0.001, P = this.g.player.pos;
    if (this.falling?.length) this.falls(dt);
    for (const R of Object.values(this.ruins || {})) if (R.broken && R.glow && R.glow.p.distanceToSquared(P) < 60 * 60) { R.glow.m.emissiveIntensity = 1.9 + 0.5 * Math.sin(t * 1.7) + 0.25 * Math.sin(t * 5.3); askLight(R.glow.p, 22, 26, 0xff7a30); }   // (the Chimera's fissures, glowing)
    this.flames.forEach((f, i) => { f.scale.set(1, 1 + Math.sin(t * 11 + i) * 0.12 + Math.sin(t * 5.3 + i * 2) * 0.08, 1); f.rotation.y = t * 0.6; });
    this.lights.forEach((p, i) => { if (p.distanceToSquared(P) < 80 * 80) askLight(p, 18 * (1 + Math.sin(t * 13 + i) * 0.08), 18); });
    for (const q of this.glows || []) if (q.p.distanceToSquared(P) < 40 * 40) askLight(q.p, q.k, q.d, q.c);   // (the caves' steles, lit cold)
    for (const u of this.uses) if (u.glyphs) u.glyphs.material.emissiveIntensity = u.taken ? 0.15 : 1.2 + Math.sin(t * 2 + u.at.x) * 0.4;
    for (const u of this.uses) if (u.beacon?.visible) { moveBeacon(u.beacon, t, this.cam); askLight(u.at.clone().setY(u.at.y + 2.4), 14, 12, 0xffc860); }   // (the stand lit gold too)
    void dt;
  }
}
// An olive's offering fire (and a giant's, its smoke darker: tint), beyond the flame fire() makes: a hotter core inside it (returned, to flicker with the flames)
// and a thin column of smoke, soft puffs each rising and widening as it fades, drifting a little to one side. Each puff
// moves itself when it's drawn (onBeforeRender), from the clock alone, so it costs nothing while the site is out of sight.
let SMOKE = null;
function offeringFire(grp, x, y, z, seed, tint = 0xd6d1c8) {
  SMOKE ||= {
    tex: (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');   // (a few soft blobs together: a puff, not a ball)
      for (const [bx, by, br] of [[32, 34, 26], [22, 28, 16], [42, 26, 15], [30, 20, 14]]) { const gr = g.createRadialGradient(bx, by, 0, bx, by, br); gr.addColorStop(0, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
      return new THREE.CanvasTexture(c); })(),
    core: pixelate(new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }), 'flame'),
  };
  const core = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.26, 7, 1, true).translate(0, 0.13, 0), SMOKE.core); core.position.set(x, y, z); grp.add(core);
  const N = 18, RISE = 9, H = 6, drift = seed * 2.4;   // (a puff takes RISE seconds to climb H metres)
  for (let k = 0; k < N; k++) {
    const sp = new THREE.Sprite(pixelSprite(new THREE.SpriteMaterial({ map: SMOKE.tex, color: tint, transparent: true, opacity: 0, depthWrite: false, rotation: k * 2.3 })));   // (in texels: render/pixel.js)
    sp.frustumCulled = false; sp.renderOrder = 3; grp.add(sp);
    sp.onBeforeRender = () => {
      const t = performance.now() / 1000, u = (t / RISE + k / N) % 1, lean = u * u * 1.1;
      sp.position.set(x + Math.cos(drift) * lean + Math.sin(t * 0.9 + k * 1.7) * 0.07 * u, y + 0.35 + u * H, z + Math.sin(drift) * lean + Math.cos(t * 0.7 + k) * 0.07 * u);
      sp.scale.setScalar(0.35 + u * 1.9); sp.material.rotation = k * 2.3 + u * 1.5; sp.material.opacity = Math.min(1, u * 5) * Math.pow(1 - u, 1.6); sp.updateMatrixWorld();
    };
  }
  return core;
}
// The rock of the Giants' caves: the terrain's own material (the colours in the vertices, the ground's painted detail, the
// bare rock's surface where 'rock' says), without the cuts under buildings and with puddles left to the ground
let CAVE_MAT = null;
function caveMat() {
  if (CAVE_MAT) return CAVE_MAT;
  CAVE_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, map: groundDetail, envMapIntensity: 0.4 }); rockGround(CAVE_MAT);
  CAVE_MAT.customProgramCacheKey = () => 'caveRock'; return wettable(CAVE_MAT, { dark: 0.54, gloss: 0.4, shine: 0.3 });
}
// A hunt daubed on a cave's wall (each its own): giants with clubs and spears, deer, goats and boars running before them,
// a sun, handprints, in red ochre and charcoal, the strokes rough and faded in places
function huntTex(seed) {
  const W = 512, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); let sd = seed * 131 + 7; const r = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646;
  g.lineCap = g.lineJoin = 'round';
  const ink = (a) => (r() < 0.75 ? `rgba(${120 + r() * 40},${38 + r() * 18},${22 + r() * 10},${a})` : `rgba(28,22,18,${a})`);
  const line = (pts, w, col) => { for (let k = 0; k < 2; k++) { g.strokeStyle = col; g.lineWidth = w * (0.8 + r() * 0.4); g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x + (r() - 0.5) * 2, y + (r() - 0.5) * 2) : g.moveTo(x, y))); g.stroke(); } };
  const beast = (x, y, s, f, col) => {   // (a running four-legged beast, facing f: horns or antlers on some)
    g.fillStyle = col; g.beginPath(); g.ellipse(x, y, 22 * s, 9 * s, 0, 0, 7); g.fill();
    line([[x + f * 18 * s, y - 4 * s], [x + f * 30 * s, y - 14 * s], [x + f * 36 * s, y - 10 * s]], 5 * s, col);
    for (const [lx, d] of [[-14, -1], [-8, 1], [10, -1], [16, 1]]) line([[x + lx * s, y + 5 * s], [x + (lx + d * 6) * s, y + 22 * s]], 3 * s, col);
    line([[x - f * 22 * s, y - 2 * s], [x - f * 30 * s, y - 8 * s]], 2.5 * s, col);
    if (r() < 0.6) for (const k of [-1, 1]) line([[x + f * 30 * s, y - 14 * s], [x + f * (28 + k * 4) * s, y - 28 * s], [x + f * (34 + k * 6) * s, y - 34 * s]], 2 * s, col);
  };
  const giant = (x, y, s, col) => {   // (a man twice as tall as the beasts, a club or a spear raised)
    line([[x, y - 46 * s], [x, y - 8 * s]], 6 * s, col); g.fillStyle = col; g.beginPath(); g.arc(x, y - 54 * s, 8 * s, 0, 7); g.fill();
    line([[x, y - 8 * s], [x - 10 * s, y + 18 * s]], 5 * s, col); line([[x, y - 8 * s], [x + 12 * s, y + 18 * s]], 5 * s, col);
    line([[x, y - 38 * s], [x - 16 * s, y - 22 * s]], 4 * s, col); line([[x, y - 38 * s], [x + 18 * s, y - 52 * s]], 4 * s, col);
    if (r() < 0.5) line([[x + 18 * s, y - 52 * s], [x + 30 * s, y - 70 * s]], 9 * s, col); else line([[x + 4 * s, y - 40 * s], [x + 60 * s, y - 70 * s]], 2.5 * s, col);
  };
  const n = 2 + Math.floor(r() * 2); for (let k = 0; k < n; k++) giant(50 + k * 80 + r() * 25, 190 + r() * 20, 1.4 + r() * 0.3, ink(0.75 + r() * 0.2));
  for (let k = 0; k < 3 + Math.floor(r() * 2); k++) beast(250 + k * 70 + r() * 25, 120 + r() * 70, 1.0 + r() * 0.5, 1, ink(0.65 + r() * 0.3));
  g.strokeStyle = ink(0.6); g.lineWidth = 5; g.beginPath(); g.arc(440 + r() * 40, 50, 22, 0, 7); g.stroke(); for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.28; line([[440 + Math.cos(a) * 28, 50 + Math.sin(a) * 28], [440 + Math.cos(a) * 40, 50 + Math.sin(a) * 40]], 3, ink(0.5)); }
  for (let k = 0; k < 5; k++) { const x = 30 + r() * 160, y = 30 + r() * 70; g.fillStyle = ink(0.45); g.beginPath(); g.ellipse(x, y, 9, 11, 0, 0, 7); g.fill(); for (let f = 0; f < 5; f++) { const a = -2.6 + f * 0.5; line([[x + Math.cos(a) * 8, y + Math.sin(a) * 9], [x + Math.cos(a) * 20, y + Math.sin(a) * 22]], 4, ink(0.45)); } }
  // faded and flaked: the rock showing through in patches, the edges soft
  g.globalCompositeOperation = 'destination-out';
  for (let k = 0; k < 260; k++) { g.fillStyle = `rgba(0,0,0,${0.15 + r() * 0.5})`; g.beginPath(); g.arc(r() * W, r() * H, 2 + r() * 10, 0, 7); g.fill(); }
  const fade = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.55); fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,1)'); g.fillStyle = fade; g.fillRect(0, 0, W, H);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// A decal laid on a cave's rock (cave.js field R, site-local): the wall found along dir from a point in the chamber, a
// w × h sheet there, each of its points pressed onto the rock a few centimetres proud of it, so it follows the bumps
function wallDecal(R, from, dir, w, h) {
  const l = Math.hypot(...dir), d = dir.map((x) => x / l), hit = surfaceFrom(R, from, d, 14); if (!hit) return null;
  const n = new THREE.Vector3(...hit.n), t = new THREE.Vector3(0, 1, 0).cross(n).normalize(), b = n.clone().cross(t).normalize(), c = new THREE.Vector3(...hit.p);
  const NX = 16, NY = 8, pos = new Float32Array((NX + 1) * (NY + 1) * 3), uv = new Float32Array((NX + 1) * (NY + 1) * 2), idx = [];
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    const k = j * (NX + 1) + i, p = c.clone().addScaledVector(t, (i / NX - 0.5) * w).addScaledVector(b, (j / NY - 0.5) * h), q = surfaceFrom(R, p.clone().addScaledVector(n, 1.2).toArray(), n.clone().negate().toArray(), 2.6);
    (q ? new THREE.Vector3(...q.p).addScaledVector(n, 0.04) : p).toArray(pos, k * 3); uv[k * 2] = 1 - i / NX; uv[k * 2 + 1] = j / NY;
    if (i < NX && j < NY) idx.push(k, k + 1, k + NX + 2, k, k + NX + 2, k + NX + 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// A panel of carved marks (different for each tree or cave)
function glyphTex(seed) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 160; const g = c.getContext('2d'); let s = seed * 97 + 13; const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  g.strokeStyle = '#fff'; g.lineWidth = 5; g.lineCap = 'round';
  for (let row = 0; row < 4; row++) for (let col = 0; col < 3; col++) { const x = 20 + col * 44, y = 22 + row * 36; g.beginPath(); const k = Math.floor(r() * 5);
    if (k === 0) { g.moveTo(x - 10, y - 10); g.lineTo(x + 10, y + 10); g.moveTo(x + 10, y - 10); g.lineTo(x - 10, y + 10); } else if (k === 1) { g.arc(x, y, 10, 0, 7); } else if (k === 2) { g.moveTo(x - 12, y + 10); g.lineTo(x, y - 12); g.lineTo(x + 12, y + 10); } else if (k === 3) { g.moveTo(x, y - 12); g.lineTo(x, y + 12); g.moveTo(x - 10, y); g.lineTo(x + 10, y); } else { g.moveTo(x - 12, y - 8); g.lineTo(x + 12, y - 8); g.lineTo(x - 12, y + 8); g.lineTo(x + 12, y + 8); }
    g.stroke(); }
  const t = new THREE.CanvasTexture(c); return t;
}
