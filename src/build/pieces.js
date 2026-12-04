// The building pieces of milestone 1.0: the wooden set (walls, door, beams, floor, thatch roofs, their ridges and gable
// ends, stairs, fence, stockade, awning, gates) and the equipment you place (workbench, campfire, cooking stand, bed,
// chest, standing torch, and the packs' furniture). Each piece describes its model, snap points, the surfaces you can
// stand on, what blocks you, and its cost.
//
// Local frame: walls run along x, y up, thickness along z. Floors: top at y = 0. Roofs: the eave runs along x at y = 0,
// z = 0 and the slope climbs towards -z up to the ridge.
import * as THREE from 'three';
import { wettable } from '../world/wetness.js';
import { stony } from '../world/rock.js';
import { wetKept } from '../world/wood.js';
import { pixelate } from '../render/pixel.js';
import { PACK_PIECES, TWICE as TWICE_IDS } from './pack-pieces.js';

// ---- materials: painted planks, rough beams, golden thatch
function canvasTex(w, h, draw, repeat = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
let sd = 3; const r = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646;
const planks = canvasTex(256, 256, (g, w, h) => {
  const n = 6, pw = w / n;
  for (let i = 0; i < n; i++) {
    const base = 120 + r() * 40; g.fillStyle = `rgb(${base + 22},${base - 8},${base - 48})`; g.fillRect(i * pw, 0, pw, h);
    for (let k = 0; k < 40; k++) { const x = i * pw + r() * pw, a = 0.05 + r() * 0.08; g.strokeStyle = `rgba(60,35,15,${a})`; g.lineWidth = 1; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + r() * 6 - 3, h * 0.3, x + r() * 6 - 3, h * 0.7, x + r() * 4 - 2, h); g.stroke(); }
    g.fillStyle = 'rgba(40,22,10,.75)'; g.fillRect(i * pw, 0, 2, h);
    const kx = i * pw + 6 + r() * (pw - 12), ky = r() * h; g.fillStyle = 'rgba(60,32,14,.5)'; g.beginPath(); g.ellipse(kx, ky, 2.5, 5, 0, 0, 7); g.fill();
    for (const y of [h * 0.12, h * 0.88]) { g.fillStyle = 'rgba(30,20,12,.8)'; g.beginPath(); g.arc(i * pw + pw / 2, y, 2.2, 0, 7); g.fill(); }   // pegs
  }
});
const beamTex = canvasTex(64, 256, (g, w, h) => {
  g.fillStyle = '#7a5434'; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 30; k++) { const x = r() * w; g.strokeStyle = `rgba(40,22,10,${0.1 + r() * 0.15})`; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + r() * 4 - 2, h); g.stroke(); }
});
const thatchTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#b8954e'; g.fillRect(0, 0, w, h);
  for (let row = 0; row < 8; row++) for (let k = 0; k < 220; k++) {
    const x = r() * w, y0 = row * (h / 8) + r() * 6, l = h / 8 + 10 + r() * 10, v = 150 + r() * 70;
    g.strokeStyle = `rgba(${v},${v * 0.78},${v * 0.42},.85)`; g.lineWidth = 1 + r(); g.beginPath(); g.moveTo(x, y0); g.lineTo(x + r() * 4 - 2, y0 + l); g.stroke();
  }
  for (let row = 1; row < 8; row++) { g.fillStyle = 'rgba(70,45,15,.35)'; g.fillRect(0, row * (h / 8) - 2, w, 3); }
});
export const MAT = {
  plank: new THREE.MeshStandardMaterial({ map: planks, roughness: 0.85 }),
  beam: new THREE.MeshStandardMaterial({ map: beamTex, roughness: 0.9 }),
  thatch: new THREE.MeshStandardMaterial({ map: thatchTex, roughness: 0.95, side: THREE.DoubleSide }),
  dark: new THREE.MeshStandardMaterial({ color: 0x4e3622, roughness: 0.9 }),
  // (the fire rings' stones as the island's rocks are, rock.js; wet as part of its own patch, so a placed piece's copy
  // keeps both, wood.js wetKept)
  stone: wetKept(stony(new THREE.MeshStandardMaterial({ color: 0x8f887e, roughness: 0.95, flatShading: true }), { wet: false }), { dark: 0.6, gloss: 0.3, shine: 0.1 }),
  fur: new THREE.MeshStandardMaterial({ color: 0x8a6a4a, roughness: 1 }),
  cloth: new THREE.MeshStandardMaterial({ color: 0xd9c8a0, roughness: 0.95 }),
  iron: new THREE.MeshStandardMaterial({ color: 0x4a4440, roughness: 0.6, metalness: 0.4 }),
  ember: new THREE.MeshStandardMaterial({ color: 0x3a1a0a, emissive: 0xff5a10, emissiveIntensity: 1.6, roughness: 1 }),
};
// how each material takes the rain: how much darker, how glossy when soaked (wetness.js)
for (const [k, o] of Object.entries({ plank: [0.62, 0.32], beam: [0.62, 0.32], thatch: [0.72, 0.55], dark: [0.66, 0.32], fur: [0.75, 0.6], cloth: [0.72, 0.6], iron: [0.85, 0.25] })) if (MAT[k]) wettable(MAT[k], { dark: o[0], gloss: o[1] });
// and in texels as the trunks are (render/pixel.js; the stones have their own, rock.js), each its look
for (const [k, look] of Object.entries({ plank: 'wood', beam: 'wood', thatch: 'wood', dark: 'wood', fur: 'fur', cloth: 'grain', iron: 'metal', ember: 'flame' })) pixelate(MAT[k], look);

// ---- geometry helpers. A box with UVs in metres (so textures tile at a constant size)
function box(w, h, d, x = 0, y = 0, z = 0, uvScale = 1 / 3) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, n = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    const sx = ax > 0.5 ? d : w, sy = ay > 0.5 ? d : h; uv.setXY(i, uv.getX(i) * sx * uvScale, uv.getY(i) * sy * uvScale);
  }
  return g.translate(x, y, z);
}
// (leaf: which leaf of a gate the part swings with, build.js dress)
const part = (geo, mat, leaf) => ({ geo, mat, leaf });
const merge = (parts) => {   // group parts by material (and leaf) into one mesh each
  const by = new Map(); for (const p of parts) { const k = p.leaf === undefined ? p.mat : p.mat.uuid + p.leaf; (by.get(k) || by.set(k, { mat: p.mat, leaf: p.leaf, geos: [] }).get(k)).geos.push(p.geo.index ? p.geo.toNonIndexed() : p.geo); }
  return [...by.values()].map(({ mat, leaf, geos }) => ({ geo: mergeGeos(geos), mat, leaf }));
};
function mergeGeos(geos) {
  const names = ['position', 'normal', 'uv'], out = {}; let total = 0; for (const g of geos) total += g.attributes.position.count;
  for (const nm of names) { const sz = nm === 'uv' ? 2 : 3, a = new Float32Array(total * sz); let o = 0; for (const g of geos) { const src = g.attributes[nm]; if (src) a.set(src.array, o); o += g.attributes.position.count * sz; } out[nm] = new THREE.BufferAttribute(a, sz); }
  const g = new THREE.BufferGeometry(); for (const nm of names) g.setAttribute(nm, out[nm]); g.computeBoundingSphere(); return g;
}
// A sloped slab from the eave (z = 0, y = 0) up to the ridge (z = -run, y = rise), width w along x, with a little overhang
function slab(w, run, rise, t, mat, over = 0.3) {
  const len = Math.hypot(run, rise) + over, a = Math.atan2(rise, run);
  const g = box(w, t, len, 0, 0, 0, 1 / 3).translate(0, t / 2, -len / 2 + over);
  // thinner towards the ridge: a panel stacked above overlaps this one's top end with its overhang, and without the step
  // the two thatch surfaces would lie in one plane and flicker
  const q = g.attributes.position; for (let i = 0; i < q.count; i++) if (q.getY(i) > t / 2 && q.getZ(i) < -len / 2) q.setY(i, q.getY(i) - 0.04);
  g.rotateX(a);
  return part(g, mat);
}
// The ridge's saddle: on each side a slab of thatch lying on the panel's thatch (lift: its underside over the slope through
// the ridge line, where the panels' undersides meet, measured square to it; t thick, leg long down the slope, reaching
// past the top by over so the two cross there), and a log along the top over where they cross. a: the pitch
const RIDGE = { lift: 0.2, t: 0.13, leg: 1.05, over: 0.12, log: 0.15 };
function ridgeParts(a) {
  const R = RIDGE, leg = (s) => part(box(W, R.t, R.leg + R.over, 0, R.lift + R.t / 2, (R.leg - R.over) / 2).rotateX(a).rotateY(s ? Math.PI : 0), MAT.thatch);
  return [leg(0), leg(1), part(new THREE.CylinderGeometry(R.log, R.log * 1.08, W + 0.1, 9).rotateZ(Math.PI / 2).translate(0, (R.lift + R.t) / Math.cos(a) - R.log * 0.35, 0), MAT.beam)];
}
function triangle(base, height, t, mat) {   // a gable end: base along x at y = 0, apex at (0, height)
  // its sloped edges sit 3 cm under the roof's underside (in the same plane they flickered against the thatch)
  const b = base / 2, L = Math.hypot(b, height), d = 0.03, hb = b - (d * L) / height, hh = height - (d * L) / b;
  const s = new THREE.Shape(); s.moveTo(-hb, 0); s.lineTo(hb, 0); s.lineTo(0, hh); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }).translate(0, 0, -t / 2);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3);
  return part(g, mat);
}

// ---- the pieces
// (stairs also snap at the middle of each end, to the middle of a floor's edge, and are aimed with either end: aimAt)
// snaps: [x,y,z] local snap points. solids: boxes [cx,cy,cz,w,h,d] that block movement. tops: surfaces to stand on,
// { x0,x1,z0,z1, y } (flat) or with y0/y1 for a slope along z (y at z0 → y at z1). roof: tops that count as shelter.
const W = 3, T = 0.2;
const GATE = { w: 2, h: 1.4 };   // (a field gate: one span of the 2 m fence, a little over its 1.2 m)
const corners = (w, h) => [[-w / 2, 0, 0], [w / 2, 0, 0], [-w / 2, h, 0], [w / 2, h, 0], [0, 0, 0], [0, h, 0]];
// veil: what holds the camera off a piece beyond its solids (occlusion.js castCamera). A triangle's solid is a box in its
// lower middle, so you walk past its corners, and the camera went in through the rest and saw the logs from inside: so
// the whole triangle, base x0 to x1 along y 0, apex at (ax, h), as n slabs, each as wide as the triangle at its foot
const veil = (x0, x1, ax, h, n = 8) => Array.from({ length: n }, (_, i) => { const y = (h * i) / n, a = x0 + ((ax - x0) * y) / h, b = x1 - ((x1 - ax) * y) / h; return [(a + b) / 2, y + h / n / 2, 0, b - a, h / n, T + 0.1]; });
// ---- The thatch roofs. Panels of one pitch, 3 m along the eave and each its run up the slope, close a house as wide as
// two runs, meeting back to back where the ridge goes on. A house of another width (the user, Dec: three 3 m walls make
// a gable 9 m across, and a 6×3 panel up from each side leaves a 3 m opening along the top that no ridge or panel would
// close) is closed as a thatcher would: the slopes go on up at the same pitch until they meet. A short panel (1.5 m up
// the slope) brings a slope up by half a step, a panel stacks onto the top of the one below, and the roof top closes what
// is left between two slopes in one piece: both slopes carried on up to their ridge, saddle and all. One roof top for each
// pitch in the hammer's menu (the user, Dec: a 1.5 m and a 3 m one to choose between was one choice too many, and the
// wrong one went nowhere); aimed into an opening it becomes the one of its widths (PEAKS) that fills it (build.js
// opening), and its cost goes by that width. So any house on the 1.5 m grid can be roofed at any pitch: 9 m across at 45°
// is a panel a side and the top, 4.5 m a short panel a side and the top, 12 m two panels a side and the ridge.
// (rafters along both sides: a centimetre proud of the thatch's ends, a little below its underside and short of its eave
// and ridge, so no rafter face lies in a thatch face, where they flickered against each other)
const rafters = (run, rise) => [-1, 1].map((sd) => part(box(0.2, 0.2, Math.hypot(run, rise) + 0.26, sd * (W / 2 - 0.09), 0, 0).translate(0, 0.05, -(Math.hypot(run, rise) + 0.3) / 2 + 0.3).rotateX(Math.atan2(rise, run)), MAT.beam));
const panelDef = (id, name, run, rise, mats, hp, desc) => ({ id, name, cat: 'Roofs', icon: 'roof', mats, hp, roofPitch: Math.atan2(rise, run), ...(desc && { desc }),
  parts: () => [slab(W, run, rise, 0.22, MAT.thatch), ...rafters(run, rise)],
  snaps: [[-W / 2, 0, 0], [W / 2, 0, 0], [0, 0, 0], [-W / 2, rise, -run], [W / 2, rise, -run], [0, rise, -run]], solids: [],
  tops: [{ x0: -1.5, x1: 1.5, z0: 0, z1: -run, y0: 0.25, y1: rise + 0.25 }], roof: true });
const endDef = (id, name, span, rise, mats, hp, desc) => ({ id, name, cat: 'Roofs', icon: 'roofEnd', mats, hp, ...(desc && { desc }),
  parts: () => [triangle(span, rise, T, MAT.plank), part(box(span, 0.22, 0.26, 0, 0.11, 0), MAT.beam)],
  snaps: [[-span / 2, 0, 0], [span / 2, 0, 0], [0, 0, 0], [-span / 2 + 3, 0, 0], [span / 2 - 3, 0, 0], [0, rise, 0]], solids: [[0, rise / 3, 0, span * 0.66, rise * 0.66, T + 0.1]], veil: veil(-span / 2, span / 2, 0, rise) });
// The roof top (peak: the opening it closes, across): in its frame the opening's middle at the level of the slopes' top
// edges, which run along x at z ±peak / 2 and are what it snaps by; its two slopes rise from them to the ridge line over
// the middle (y h, z 0), where its ridge points are (a gable end's apex snaps there), with the ridge's saddle and log over
// them. A ridge, so the gap rule for panels leaves it alone (build.js placeGhost) and it is laid a little proud of the
// thatch it rests on (build.js lift). mat: the carved one's roofing (thatch, or for shingle the dark boards)
function topDef(id, name, peak, a, mats, hp, desc, mat = MAT.thatch) {
  const run = peak / 2, h = run * Math.tan(a);
  return { id, name, cat: 'Roofs', icon: 'roof', mats, hp, roofPitch: a, ridge: true, peak, desc,
    parts: () => { const side = (s) => [slab(W, run, h, 0.22, mat), ...rafters(run, h)].map((q) => { q.geo.translate(0, 0, run); if (s) q.geo.rotateY(Math.PI); return q; });
      return [...side(0), ...side(1), ...ridgeParts(a).map((q) => { q.geo.translate(0, h, 0); return q; })]; },
    snaps: [-run, run].flatMap((z) => [[-W / 2, 0, z], [W / 2, 0, z], [0, 0, z]]).concat([[-W / 2, h, 0], [W / 2, h, 0], [0, h, 0]]), solids: [],
    tops: [run, -run].map((z) => ({ x0: -1.5, x1: 1.5, z0: z, z1: 0, y0: 0.25, y1: h + 0.25 })), roof: true };
}
// (the widths of opening a roof top closes: every one a player leaves with whole panels at any pitch, less than two runs,
// and a step more; wider than that, the slopes are carried on up with panels first)
export const PEAKS = [1.5, 3, 4.5, 6, 7.5, 9];
// [span, rise, key, size, low (the name's tail), the panel's cost and hit points, the gable end's, and the other gable ends
// of that pitch, for the houses one, two and three walls wider (6, 9 and 12 m across), each [span, cost, hit points]]
const ROOF_SETS = [
  [6, 3, '63', '6×3', '', [{ wood: 2, rope: 1 }, 400], [{ wood: 4, rope: 2 }, 300], [[9, { wood: 6, rope: 4 }, 400], [12, { wood: 10, rope: 6 }, 500]]],
  [6, 5, '65', '6×5', '', [{ wood: 2, rope: 1 }, 400], [{ wood: 4, rope: 2 }, 300], [[9, { wood: 8, rope: 5 }, 450], [12, { wood: 14, rope: 8 }, 550]]],
  [9, 4, '94', '9×4', '', [{ wood: 4, rope: 2 }, 500], [{ wood: 6, rope: 4 }, 400], [[6, { wood: 4, rope: 2 }, 300], [12, { wood: 10, rope: 6 }, 500]]],
  [6, 1.5, '615', '6×1.5', ' (low)', [{ wood: 2, rope: 1 }, 400], [{ wood: 2, rope: 1 }, 250], [[9, { wood: 3, rope: 2 }, 300], [12, { wood: 5, rope: 3 }, 350]]],
];
// (a gable end's id: the one as wide as the pitch's name is the set's own; 9 m across keeps its old id, so saves load)
const endId = (k, span) => (span === 9 ? `end${k}w` : `end${k}x${span}`);
const topId = (k, g) => (g === 3 ? 'top' + k : g === 1.5 ? 'topS' + k : `top${k}x${g * 10}`), shId = (k, g) => (g === 3 ? 'topSh' + k : `topSh${k}x${g * 10}`);
function roofSet([span, rise, k, size, low, [mats, hp], [emats, ehp], ends]) {
  const run = span / 2, a = Math.atan2(rise, run), of = `Thatch Roof ${size}${low}`, R = RIDGE, top = (R.lift + R.t) / Math.cos(a) + 0.05, rr = R.leg * Math.cos(a);
  return [
    panelDef('roof' + k, of, run, rise, mats, hp),
    panelDef('short' + k, `Short Thatch Roof ${size}${low}`, 1.5, 1.5 * Math.tan(a), { wood: Math.max(1, mats.wood / 2), rope: 1 }, Math.round(hp * 0.6), `A ${of} only 1.5 m up the slope: brings a slope up half a step, where a whole panel would reach past the middle.`),
    // The ridge (the reviewer, batch 9: "the roof piece between two roof pieces facing opposite ways"; Valheim's roof
    // ridge): a saddle of thatch over the line where two panels of one pitch meet back to back, with a log along its top,
    // closing the seam between their ends. Its frame is the ridge line itself (along x at y 0, z 0, the slopes falling to
    // ±z), so it snaps onto the panels' top corners and middle (and RPGPP's, which are the same three pitches)
    { id: 'ridge' + k, name: `Thatch Roof Ridge ${size}${low}`, cat: 'Roofs', icon: 'roof', mats: { wood: 2, rope: 1 }, hp: 400, roofPitch: a, ridge: true, desc: `Caps the top where two ${of} panels meet back to back. Where they stop short of each other, a Thatch Roof Top closes it.`,
      parts: () => ridgeParts(a), snaps: [[-W / 2, 0, 0], [W / 2, 0, 0], [0, 0, 0]], solids: [],
      tops: [{ x0: -1.5, x1: 1.5, z0: 0, z1: rr, y0: top, y1: top - rr * Math.tan(a) }, { x0: -1.5, x1: 1.5, z0: 0, z1: -rr, y0: top, y1: top - rr * Math.tan(a) }], roof: true },
    // (the 3 m one is the menu's, and keeps the old 3 m top's id, as the 1.5 m one keeps its own, so saves load as they
    // were; the rest are its widths, never in the menu: variant)
    ...PEAKS.map((g) => Object.assign(topDef(topId(k, g), `Thatch Roof Top ${size}${low}`, g, a, { wood: 1 + g / 1.5, rope: 1 + Math.floor(g / 3) }, 350 + Math.round((50 * g) / 1.5),
      `Closes the opening along the top between two ${of} slopes, 1.5 to 9 m across: aim into it and it takes its width (its cost goes by the width). The slopes go on up to a ridge.`), g === 3 ? { peaks: PEAKS.map((w) => topId(k, w)) } : { variant: 'top' + k })),
    // (and the same in shingle, for RPGPP's Shingle Roof panels, which come in this set's three steep pitches (Dec: the
    // only top was thatch, standing out on a shingle roof); aimed into a gap between shingle slopes, either top becomes
    // this one: build.js opening)
    ...(k === '615' ? [] : PEAKS.map((g) => Object.assign(topDef(shId(k, g), `Shingle Roof Top ${size}`, g, a, { wood: 1 + g / 1.5, rope: 1 + Math.floor(g / 3) }, 350 + Math.round((50 * g) / 1.5),
      `Closes the opening along the top between two Shingle Roof ${size} slopes, 1.5 to 9 m across: aim into it and it takes its width (its cost goes by the width).`, MAT.dark), { shingle: true }, g === 3 ? { peaks: PEAKS.map((w) => shId(k, w)) } : { variant: 'topSh' + k }))),
    endDef('end' + k, `Wooden Roof End ${size}${low}`, span, rise, emats, ehp),
    ...ends.map(([s, m, h]) => { const r = (s / 2) * Math.tan(a); return endDef(endId(k, s), `Wooden Roof End ${s}×${+r.toFixed(2)}${low}`, s, r, m, h, `The gable end of a house ${s} m across under ${of} slopes${s > span ? `, with ${s - span < span ? 'the Thatch Roof Top' : 'two courses of panels a side and the ridge'} at the top` : ''}.`); }),
  ];
}
export const PIECES = [
  { id: 'wall', name: 'Wooden Wall 3×3', cat: 'Walls', icon: 'wall', mats: { wood: 4, rope: 2 }, hp: 800,
    parts: () => [part(box(W, W, T, 0, W / 2, 0), MAT.plank), part(box(0.24, W, 0.26, -W / 2 + 0.12, W / 2, 0), MAT.beam), part(box(0.24, W, 0.26, W / 2 - 0.12, W / 2, 0), MAT.beam), part(box(W, 0.22, 0.26, 0, W - 0.11, 0), MAT.beam)],
    snaps: corners(W, W), solids: [[0, W / 2, 0, W, W, T + 0.1]] },
  { id: 'wallHalf', name: 'Wooden Wall 3×1', cat: 'Walls', icon: 'wall', mats: { wood: 2, rope: 1 }, hp: 400,
    parts: () => [part(box(W, 1, T, 0, 0.5, 0), MAT.plank), part(box(W, 0.18, 0.26, 0, 0.91, 0), MAT.beam)],
    snaps: corners(W, 1), solids: [[0, 0.5, 0, W, 1, T + 0.1]] },
  // (more walls, review Nov: every house came out the same box) a wall with a window, a narrow one, and a triangle that
  // closes the end of a lean-to or a gable under 45° roof panels. w: a wall's width when it isn't 3 m (its footprint on
  // the ground, build.js foot)
  { id: 'wallWindow', name: 'Wooden Window Wall 3×3', cat: 'Walls', icon: 'wall', mats: { wood: 4, rope: 2 }, hp: 700,
    parts: () => [part(box(W, 1, T, 0, 0.5, 0), MAT.plank), part(box(W, 0.9, T, 0, 2.55, 0), MAT.plank), part(box(0.9, 1.1, T, -1.05, 1.55, 0), MAT.plank), part(box(0.9, 1.1, T, 1.05, 1.55, 0), MAT.plank), part(box(1.3, 0.1, 0.32, 0, 1.02, 0), MAT.beam)],
    snaps: corners(W, W), solids: [[0, W / 2, 0, W, W, T + 0.1]] },
  { id: 'wallNarrow', name: 'Wooden Wall 1.5×3', cat: 'Walls', icon: 'wall', mats: { wood: 2, rope: 1 }, hp: 400, w: 1.5,
    parts: () => [part(box(1.5, W, T, 0, W / 2, 0), MAT.plank), part(box(0.24, W, 0.26, -0.63, W / 2, 0), MAT.beam), part(box(0.24, W, 0.26, 0.63, W / 2, 0), MAT.beam)],
    snaps: corners(1.5, W), solids: [[0, W / 2, 0, 1.5, W, T + 0.1]] },
  { id: 'wallTri', name: 'Wooden Triangle Wall 3×3', cat: 'Walls', icon: 'roofEnd', mats: { wood: 2, rope: 1 }, hp: 400,
    parts: () => [slant(W, W, T, MAT.plank), part(box(W, 0.22, 0.26, 0, 0.11, 0), MAT.beam)],
    snaps: [[-W / 2, 0, 0], [W / 2, 0, 0], [0, 0, 0], [W / 2, W, 0], [W / 2, W / 2, 0]], solids: [[0.5, 0.9, 0, 2, 1.8, T + 0.1]], veil: veil(-W / 2, W / 2, W / 2, W) },
  { id: 'doorframe', name: 'Wooden Door Frame', cat: 'Walls', icon: 'door', mats: { wood: 2, rope: 1 }, hp: 600,
    parts: () => [part(box(0.8, W, T, -1.1, W / 2, 0), MAT.plank), part(box(0.8, W, T, 1.1, W / 2, 0), MAT.plank), part(box(1.4, 0.7, T, 0, 2.65, 0), MAT.plank),
      part(box(0.18, 2.3, 0.3, -0.79, 1.15, 0), MAT.beam), part(box(0.18, 2.3, 0.3, 0.79, 1.15, 0), MAT.beam), part(box(1.76, 0.2, 0.3, 0, 2.3, 0), MAT.beam)],
    snaps: [...corners(W, W), [-0.7, 0, 0], [0.7, 0, 0]], solids: [[-1.1, W / 2, 0, 0.8, W, T + 0.1], [1.1, W / 2, 0, 0.8, W, T + 0.1], [0, 2.65, 0, 1.4, 0.7, T + 0.1]] },
  { id: 'door', name: 'Wooden Door', cat: 'Walls', icon: 'door', mats: { wood: 2, rope: 1 }, hp: 800, door: { w: 1.4, hinge: -0.7 },
    parts: () => [part(box(1.36, 2.28, 0.08, 0.68, 1.14, 0), MAT.plank), part(box(1.3, 0.12, 0.12, 0.68, 0.5, 0.05), MAT.beam), part(box(1.3, 0.12, 0.12, 0.68, 1.8, 0.05), MAT.beam), part(box(0.06, 0.06, 0.1, 1.2, 1.1, 0.08), MAT.iron)],
    snaps: [[0, 0, 0], [1.4, 0, 0]], solids: [[0.7, 1.15, 0, 1.4, 2.3, 0.12]], pivot: [-0.7, 0, 0] },
  { id: 'beamV', name: 'Wooden Vertical Beam 3m', cat: 'Beams', icon: 'beam', mats: { wood: 1 }, hp: 150,
    parts: () => [part(box(0.26, W, 0.26, 0, W / 2, 0), MAT.beam)], snaps: [[0, 0, 0], [0, W, 0], [0, W / 2, 0]], solids: [[0, W / 2, 0, 0.3, W, 0.3]] },
  { id: 'beamH', name: 'Wooden Horizontal Beam 3m', cat: 'Beams', icon: 'beam', mats: { wood: 1 }, hp: 150,
    parts: () => [part(box(W, 0.26, 0.26, 0, 0, 0), MAT.beam)], snaps: [[-W / 2, 0, 0], [W / 2, 0, 0], [0, 0, 0]], solids: [], tops: [{ x0: -1.5, x1: 1.5, z0: -0.13, z1: 0.13, y: 0.13 }] },
  { id: 'beamD', name: 'Wooden Diagonal Beam 3m', cat: 'Beams', icon: 'beam', mats: { wood: 1 }, hp: 150,
    parts: () => [part(box(0.26, Math.hypot(2.12, 2.12), 0.26, 0, 0, 0).rotateZ(-Math.PI / 4).translate(0, 1.06, 0), MAT.beam)], snaps: [[-1.06, 0, 0], [1.06, 2.12, 0]], solids: [] },
  // (whole logs, from the giants': core wood, which loses less support at each piece than planks, loss [up, sideways],
  // so it reaches further out and holds taller buildings up)
  { id: 'beamLog', name: 'Log Beam 3m', cat: 'Beams', icon: 'log', mats: { log: 1 }, hp: 300, loss: [0.1, 0.16],
    parts: () => [part(new THREE.CylinderGeometry(0.18, 0.2, W, 9).rotateZ(Math.PI / 2), MAT.beam)], snaps: [[-W / 2, 0, 0], [W / 2, 0, 0], [0, 0, 0]], solids: [], tops: [{ x0: -1.5, x1: 1.5, z0: -0.18, z1: 0.18, y: 0.18 }] },
  { id: 'postLog', name: 'Log Post 3m', cat: 'Beams', icon: 'log', mats: { log: 1 }, hp: 300, loss: [0.1, 0.16],
    parts: () => [part(new THREE.CylinderGeometry(0.19, 0.21, W, 9).translate(0, W / 2, 0), MAT.beam)], snaps: [[0, 0, 0], [0, W, 0], [0, W / 2, 0]], solids: [[0, W / 2, 0, 0.4, W, 0.4]] },
  { id: 'floor', name: 'Wooden Floor 3×3', cat: 'Floors', icon: 'floor', mats: { wood: 4, rope: 2 }, hp: 800,
    parts: () => [part(box(W, T, W, 0, -T / 2, 0).rotateY(Math.PI / 2), MAT.plank), part(box(0.22, 0.24, W, -W / 2 + 0.11, -0.2, 0), MAT.beam), part(box(0.22, 0.24, W, W / 2 - 0.11, -0.2, 0), MAT.beam)],
    snaps: [[-1.5, 0, -1.5], [1.5, 0, -1.5], [-1.5, 0, 1.5], [1.5, 0, 1.5], [0, 0, -1.5], [0, 0, 1.5], [-1.5, 0, 0], [1.5, 0, 0], [0, 0, 0]], solids: [], tops: [{ x0: -1.5, x1: 1.5, z0: -1.5, z1: 1.5, y: 0 }], roof: true },
  // The thatch roofs, a set for each pitch (in the hammer's Roofs tab in that order, the pieces of one pitch together):
  // the panel, the short panel, the ridge, the two roof tops and the gable ends. Each pitch is named by the house it
  // roofs with one panel a side (6×3: 6 m across, 3 m up, 45°); the low one, 6×1.5, about 26°: porches, lean-tos and
  // low houses, under the steep ones' 45° to 59°.
  ...ROOF_SETS.flatMap(roofSet),
  { id: 'stairs', name: 'Wooden Stairs Short', cat: 'Floors', icon: 'stairs', mats: { wood: 2, rope: 1 }, hp: 400,
    parts: () => stairs(1.5, 2), snaps: [[-1, 0, 0], [1, 0, 0], [-1, 1.5, -2], [1, 1.5, -2], [0, 0, 0], [0, 1.5, -2]], aimAt: [[0, 0, 0], [0, 1.5, -2]], solids: [], tops: [{ x0: -1, x1: 1, z0: 0, z1: -2, y0: 0, y1: 1.5 }] },
  { id: 'stairsLong', name: 'Wooden Stairs Long', cat: 'Floors', icon: 'stairs', mats: { wood: 4, rope: 2 }, hp: 600,
    parts: () => stairs(3, 4), snaps: [[-1, 0, 0], [1, 0, 0], [-1, 3, -4], [1, 3, -4], [0, 0, 0], [0, 3, -4]], aimAt: [[0, 0, 0], [0, 3, -4]], solids: [], tops: [{ x0: -1, x1: 1, z0: 0, z1: -4, y0: 0, y1: 3 }] },
  { id: 'fence', name: 'Wooden Fence 2m', cat: 'Fences', icon: 'fence', mats: { wood: 2, rope: 1 }, hp: 300,
    parts: () => [part(box(0.14, 1.2, 0.14, -0.95, 0.6, 0), MAT.beam), part(box(0.14, 1.2, 0.14, 0.95, 0.6, 0), MAT.beam), part(box(2, 0.1, 0.06, 0, 0.45, 0), MAT.plank), part(box(2, 0.1, 0.06, 0, 0.95, 0), MAT.plank)],
    snaps: [[-1, 0, 0], [1, 0, 0]], solids: [[0, 0.6, 0, 2, 1.2, 0.2]] },
  { id: 'stockade', name: 'Wooden Stockade 4×4', cat: 'Fences', icon: 'stockade', mats: { wood: 6, rope: 4 }, hp: 800,
    parts: () => { const P = []; for (let i = 0; i < 12; i++) { const x = -1.83 + i * 0.333, h = 3.6 + ((i * 7) % 5) * 0.08; P.push(part(new THREE.CylinderGeometry(0.16, 0.17, h, 7).translate(x, h / 2, 0), MAT.beam), part(new THREE.ConeGeometry(0.16, 0.4, 7).translate(x, h + 0.2, 0), MAT.beam)); }
      P.push(part(box(4, 0.16, 0.12, 0, 1.2, 0.17), MAT.dark), part(box(4, 0.16, 0.12, 0, 2.8, 0.17), MAT.dark)); return P; },
    snaps: [[-2, 0, 0], [2, 0, 0], [-2, 4, 0], [2, 4, 0]], solids: [[0, 2, 0, 4, 4, 0.4]] },
  // The awning: RPGPP's, as the pack made it (kit.js): a lean-to of logs hung from the top of a wall, AWN.run out from it
  // and AWN.rise down to its eave, on two braces down to the wall's foot. It snaps by its top edge against the wall
  // (at z -1.5, 0.55 up, where the old, smaller one's was, so a saved one hangs where it did); its eave is further out
  ...[{ run: 2.35, rise: 1.44, brace: 2.84 }].map((A) => ({ id: 'awning', name: 'Wooden Awning', cat: 'Roofs', icon: 'roof', mats: { wood: 2, rope: 1 }, hp: 400, desc: 'A lean-to roof hung from the top of a wall, on two braces.',
    parts: () => [slab(W, A.run, A.rise, 0.12, MAT.plank, 0.2), ...[-1.2, 1.2].map((x) => part(box(0.14, Math.hypot(A.run - 0.3, A.brace - A.rise), 0.14, x, 0, 0).rotateX(Math.atan2(A.run - 0.3, A.brace - A.rise)).translate(0, (A.rise - A.brace) / 2, -A.run / 2 - 0.15), MAT.beam))]
      .map((q) => { q.geo.translate(0, 0.55 - A.rise, A.run - 1.5); return q; }),
    snaps: [[-1.5, 0.55, -1.5], [1.5, 0.55, -1.5], [0, 0.55, -1.5]], solids: [], tops: [{ x0: -1.5, x1: 1.5, z0: A.run - 1.5, z1: -1.5, y0: 0.67 - A.rise, y1: 0.67 }], roof: true })),
  // Boards for the hole in an old house's tiled roof (structures.js leaves a panel out of each: no house is ever perfect).
  // The old roofs are the Ancient Empire kit's, on its 2.5 m grid and a low pitch (0.75 m up over 2.5 m), so this is one
  // of their panels in size and slope, its boards a little wider so they lap the tiles each side, with two battens across.
  // It snaps to the hole's edges (patch: build.js placeGhost) and is held up by the house (build.js onSite).
  { id: 'roofPatch', name: 'Roof Patch', cat: 'Roofs', icon: 'roof', mats: { wood: 3 }, hp: 300, patch: true, desc: 'Boards to close the hole in an old house\'s roof: aim into the hole.',
    parts: () => [slab(2.64, 2.5, 0.75, 0.07, MAT.plank, 0.14), ...[0.6, 1.8].map((d) => part(box(2.7, 0.07, 0.12).rotateX(Math.atan2(0.75, 2.5)).translate(0, 0.11 + d * 0.3, -d), MAT.beam))],
    snaps: [[-1.25, 0, 0], [1.25, 0, 0], [0, 0, 0], [-1.25, 0.75, -2.5], [1.25, 0.75, -2.5], [0, 0.75, -2.5]], solids: [], tops: [{ x0: -1.25, x1: 1.25, z0: 0, z1: -2.5, y0: 0.07, y1: 0.82 }], roof: true },
  // Gates (the reviewer, batch 9: Gate Left and Right fitted nothing, being doors 2 m wide with no frame of that width, and
  // 2.4 m tall over a 1.2 m fence; the stockade had none). A gate is a door that needs no frame (gate): it snaps by its
  // ends as a fence does, into a gap in a fence row, between two posts or stockades, or onto the end of another, stands on
  // the ground of itself and swings about its hinge (E). A field gate is one fence span (2 m) and a little over the fence's
  // height, hinged at one end: Left and Right meet at their free ends as a double gate, which opens together; the
  // stockade's gate is as tall as the stockade, its two leaves in one piece, Valheim's wood gate. ref: the point you aim
  // with (its middle), build.js placeGhost; leaves: each leaf's hinge along x and its span, build.js dress
  ...['gateL', 'gateR'].map((id, k) => ({ id, name: k ? 'Wooden Gate Right' : 'Wooden Gate Left', cat: 'Fences', icon: 'gate', mats: { wood: 3, rope: 1 }, hp: 300, gate: true, ref: [k ? -1 : 1, GATE.h / 2, 0],
    door: { w: GATE.w, h: GATE.h, hinge: k ? 1 : -1 }, desc: `Hangs from its ${k ? 'right' : 'left'} end in a 2 m gap of a fence row; with a Wooden Gate ${k ? 'Left' : 'Right'} it makes a double gate.`,
    parts: () => fieldGate(k ? -1 : 1), snaps: [[0, 0, 0], [k ? -GATE.w : GATE.w, 0, 0]], solids: [[k ? -GATE.w / 2 : GATE.w / 2, GATE.h / 2, 0, GATE.w, GATE.h, 0.15]] })),
  { id: 'stockadeGate', name: 'Wooden Stockade Gate 4×4', cat: 'Fences', icon: 'gate', mats: { wood: 8, rope: 4 }, hp: 800, gate: true, ref: [0, 1.5, 0], desc: 'Two leaves of stockade that swing open: in the place of one Wooden Stockade 4×4 in a row.',
    door: { w: 4, h: 4, leaves: [{ hinge: -2, s: 1 }, { hinge: 2, s: -1 }] },
    parts: () => [0, 1].flatMap((i) => stockadeLeaf(i)), snaps: [[-2, 0, 0], [2, 0, 0], [-2, 4, 0], [2, 4, 0]], solids: [[0, 2, 0, 4, 4, 0.4]] },
  // ---- equipment and furniture (placed on the ground or a floor)
  { id: 'workbench', name: 'Workbench', cat: 'Crafting', icon: 'anvil', mats: { wood: 10 }, hp: 150, station: 'workbench', equip: true, desc: 'Craft better gear at it. Needs a roof over it for most work.',
    parts: () => { const P = [part(box(2, 0.12, 0.9, 0, 0.92, 0), MAT.plank)]; for (const [x, z] of [[-0.9, -0.38], [0.9, -0.38], [-0.9, 0.38], [0.9, 0.38]]) P.push(part(box(0.12, 0.92, 0.12, x, 0.46, z), MAT.beam));
      P.push(part(box(1.8, 0.08, 0.08, 0, 0.3, 0.38), MAT.beam), part(box(0.5, 0.4, 0.05, -0.6, 1.25, -0.42), MAT.plank), part(box(0.05, 0.3, 0.05, 0.3, 1.13, 0.1), MAT.beam), part(box(0.14, 0.08, 0.08, 0.3, 1.27, 0.1), MAT.iron),
        part(new THREE.CylinderGeometry(0.12, 0.14, 0.3, 10).translate(0.7, 1.13, -0.15), MAT.dark)); return P; },
    snaps: [[0, 0, 0]], solids: [[0, 0.5, 0, 2, 1, 0.9]], tops: [{ x0: -1, x1: 1, z0: -0.45, z1: 0.45, y: 0.98 }] },
  { id: 'campfire', name: 'Campfire', cat: 'Crafting', icon: 'fire', mats: { stone: 10, wood: 10 }, hp: 100, fire: true, equip: true, comfort: ['fire', 1], desc: 'Warmth and light. Keep it fed with wood (E). Rain puts out a fire that has no roof over it.',
    parts: () => { const P = []; for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; P.push(part(new THREE.DodecahedronGeometry(0.17, 0).scale(1, 0.75, 1.2).rotateY(-a).translate(Math.cos(a) * 0.62, 0.1, Math.sin(a) * 0.62), MAT.stone)); }
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; P.push(part(new THREE.CylinderGeometry(0.05, 0.06, 0.8, 6).rotateZ(1.1).rotateY(a).translate(Math.cos(a) * 0.18, 0.22, Math.sin(a) * 0.18), MAT.beam)); }
      P.push(part(new THREE.CylinderGeometry(0.4, 0.45, 0.06, 10).translate(0, 0.03, 0), MAT.ember)); return P; },
    snaps: [[0, 0, 0]], solids: [[0, 0.2, 0, 1.2, 0.4, 1.2]] },
  // (a hearth of stones: it holds twice the wood and burns it slower, and the rain doesn't put it out)
  { id: 'hearth', name: 'Stone Hearth', cat: 'Crafting', icon: 'fire', mats: { stone: 15, wood: 5 }, hp: 400, fire: true, hearth: true, equip: true, comfort: ['fire', 2], desc: 'A fire in a ring of stones: it holds 20 wood, burns each longer, and the rain can\'t put it out.',
    parts: () => { const P = []; for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; P.push(part(new THREE.DodecahedronGeometry(0.2, 0).scale(1.1, 0.9 + (i % 3) * 0.15, 1.3).rotateY(-a).translate(Math.cos(a) * 0.72, 0.14, Math.sin(a) * 0.72), MAT.stone)); }
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; P.push(part(new THREE.CylinderGeometry(0.05, 0.065, 0.85, 6).rotateZ(1.1).rotateY(a).translate(Math.cos(a) * 0.2, 0.24, Math.sin(a) * 0.2), MAT.beam)); }
      P.push(part(new THREE.CylinderGeometry(0.5, 0.55, 0.06, 12).translate(0, 0.03, 0), MAT.ember)); return P; },
    snaps: [[0, 0, 0]], solids: [[0, 0.22, 0, 1.6, 0.44, 1.6]] },
  { id: 'cookingStand', name: 'Cooking Stand', cat: 'Crafting', icon: 'meat', mats: { wood: 6 }, hp: 50, cook: 3, equip: true, desc: 'Place it over a fire, then hang raw meat on it (E).',
    parts: () => [part(box(0.08, 1.1, 0.08, -0.75, 0.55, 0).rotateZ(-0.12), MAT.beam), part(box(0.08, 1.1, 0.08, 0.75, 0.55, 0).rotateZ(0.12), MAT.beam), part(new THREE.CylinderGeometry(0.025, 0.025, 1.7, 6).rotateZ(Math.PI / 2).translate(0, 1.0, 0), MAT.iron)],
    snaps: [[0, 0, 0]], solids: [] },
  { id: 'bed', name: 'Bed', cat: 'Furniture', icon: 'rested', mats: { wood: 8, leather: 2 }, hp: 200, bed: true, equip: true, comfort: ['bed', 1], desc: 'Sleep the night away under a roof, wake rested, and come back here when you fall.',
    parts: () => [part(box(1.1, 0.3, 2.1, 0, 0.25, 0), MAT.plank), part(box(1.15, 0.6, 0.12, 0, 0.4, -1.05), MAT.beam), part(box(1, 0.14, 1.9, 0, 0.46, 0.04), MAT.cloth), part(box(1.02, 0.08, 1.2, 0, 0.55, 0.38), MAT.fur), part(box(0.6, 0.12, 0.3, 0, 0.58, -0.75), MAT.cloth)],
    snaps: [[0, 0, 0]], solids: [[0, 0.3, 0, 1.1, 0.6, 2.1]] },
  { id: 'chest', name: 'Chest', cat: 'Furniture', icon: 'chest', mats: { wood: 10, rope: 1 }, hp: 200, chest: [5, 2], equip: true, desc: 'Keeps 10 piles of things safe.',
    parts: () => [part(box(1, 0.5, 0.6, 0, 0.25, 0), MAT.plank), part(new THREE.CylinderGeometry(0.3, 0.3, 1, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2).scale(1, 0.6, 1).translate(0, 0.5, 0), MAT.plank),
      part(box(1.02, 0.06, 0.62, 0, 0.5, 0), MAT.iron), part(box(0.12, 0.14, 0.04, 0, 0.42, 0.31), MAT.iron)],
    snaps: [[0, 0, 0]], solids: [[0, 0.35, 0, 1, 0.7, 0.6]] },
  { id: 'torchStand', name: 'Standing Torch', cat: 'Furniture', icon: 'torch', mats: { wood: 2, resin: 1 }, hp: 80, torch: true, equip: true, desc: 'Light that lasts while it has resin.',
    parts: () => [part(box(0.1, 1.5, 0.1, 0, 0.75, 0), MAT.beam), part(new THREE.CylinderGeometry(0.1, 0.06, 0.2, 7).translate(0, 1.55, 0), MAT.iron)],
    snaps: [[0, 0, 0]], solids: [[0, 0.7, 0, 0.2, 1.4, 0.2]] },
];
// a right-angled triangle of planks: its base along x, its upright edge at x = base / 2 (the triangle wall)
function slant(base, height, t, mat) {
  const b = base / 2, s = new THREE.Shape(); s.moveTo(-b, 0); s.lineTo(b, 0); s.lineTo(b, height); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }).translate(0, 0, -t / 2), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3);
  return part(g, mat);
}
// a field gate's leaf: a frame of rails with a brace across, s the way it reaches from its hinge (+1 along x, -1 back)
function fieldGate(s) {
  const { w, h } = GATE, P = [part(box(0.12, h, 0.12, s * 0.06, h / 2, 0), MAT.beam), part(box(0.1, h * 0.92, 0.1, s * (w - 0.05), h * 0.46, 0), MAT.beam)];
  for (const y of [0.25, h * 0.55, h - 0.1]) P.push(part(box(w - 0.1, 0.12, 0.07, s * w / 2, y, 0), MAT.plank));
  const d = Math.hypot(w - 0.2, h - 0.35); P.push(part(box(0.1, d, 0.06, 0, 0, 0.06).rotateZ(-s * Math.atan2(w - 0.2, h - 0.35)).translate(s * w / 2, 0.25 + (h - 0.35) / 2, 0), MAT.plank));
  return P;
}
// the stockade gate's leaf i (0 hinged at the left end, 1 at the right): six of the stockade's logs, its rails behind, and a
// brace across them
function stockadeLeaf(i) {
  const s = i ? -1 : 1, x0 = i ? 2 : -2, P = [];
  for (let k = 0; k < 6; k++) { const x = x0 + s * (0.17 + k * 0.333), h = 3.6 + (((i * 6 + k) * 7) % 5) * 0.08; P.push(part(new THREE.CylinderGeometry(0.16, 0.17, h, 7).translate(x, h / 2, 0), MAT.beam, i), part(new THREE.ConeGeometry(0.16, 0.4, 7).translate(x, h + 0.2, 0), MAT.beam, i)); }
  for (const y of [1.2, 2.8]) P.push(part(box(1.96, 0.16, 0.12, x0 + s * 0.99, y, 0.17), MAT.dark, i));
  P.push(part(box(0.14, Math.hypot(1.8, 1.6), 0.1, 0, 0, 0.2).rotateZ(-s * Math.atan2(1.8, 1.6)).translate(x0 + s * 0.99, 2, 0), MAT.dark, i));
  return P;
}
function stairs(rise, run) {
  const n = Math.round(rise / 0.25), P = [part(box(0.12, 0.3, Math.hypot(run, rise) + 0.2, -0.95, 0, 0).translate(0, 0, -Math.hypot(run, rise) / 2).rotateX(Math.atan2(rise, run)), MAT.beam),
    part(box(0.12, 0.3, Math.hypot(run, rise) + 0.2, 0.95, 0, 0).translate(0, 0, -Math.hypot(run, rise) / 2).rotateX(Math.atan2(rise, run)), MAT.beam)];
  for (let i = 0; i < n; i++) P.push(part(box(1.8, 0.08, run / n + 0.06, 0, (i + 1) * (rise / n) - 0.04, -(i + 0.5) * (run / n)), MAT.plank));
  return P;
}
// ---- The three building packs' pieces (RPGPP_AG, Synty Vikings, Synty Ancient Empire), every one of them, measured and
// fitted to our grid by tools/assets/pack-pieces.mjs (pack-pieces.js); here each gets what our own pieces of its kind
// have, by its template: snap points, solids, surfaces to stand on, shelter. Their models load when first wanted
// (kit.js loadPackLook); until then, and for aiming always, the carved shape: their solids and surfaces as boxes.
// The reviewer's choice (batch 8): every RPGPP piece is built in the game as our own are, learned once you have a
// workbench, in our own tabs by kind (AG_TAB) and Stone for the stone ones; Vikings and Ancient Empire stay on trial,
// with the dev tools' Free build only (trial: crafting.js leaves them out of what can be learned, buildmenu.js gives
// them tabs of their own), as do RPGPP's light versions (its optimised models of the same pieces) and the few models it
// has twice under two names (TWICE).
// kind: which of our pieces it builds like (build.js: walls stand on the ground and raise it, floors are laid on it,
// fences follow it); free: a pack's piece (and a deco one goes on any face where you aim: trims, windows, ornaments);
// frame: a doorway {ox, ow, oh}
const PK = { wall: 'Walls', tri: 'Walls', door: 'Walls', gable: 'Roofs', trim: 'Roofs', roof: 'Roofs', ridge: 'Roofs', rafter: 'Roofs', floor: 'Floors', deck: 'Floors', stairs: 'Floors', fence: 'Fences' };
const PICON = { wall: 'wall', tri: 'roofEnd', gable: 'roofEnd', trim: 'roofEnd', roof: 'roof', ridge: 'roof', rafter: 'roof', floor: 'floor', deck: 'floor', stairs: 'stairs', ladder: 'stairs', fence: 'fence', door: 'door', block: 'wall', canopy: 'roof' };
const PHP = { wall: 800, tri: 400, gable: 400, trim: 200, roof: 400, ridge: 600, rafter: 300, floor: 800, deck: 600, stairs: 600, post: 300, ladder: 150, beam: 300, fence: 300, door: 800, block: 1500, canopy: 400 };
// a wall's solids round a doorway: the posts either side and the lintel over it (x0..x1 the wall, h its height)
const around = (x0, x1, h, [ox, ow, oh]) => [[(x0 + ox - ow / 2) / 2, h / 2, 0, ox - ow / 2 - x0, h, T + 0.1], [(ox + ow / 2 + x1) / 2, h / 2, 0, x1 - ox - ow / 2, h, T + 0.1], [ox, (oh + h) / 2, 0, ow, h - oh, T + 0.1]].filter((b) => b[3] > 0.05 && b[4] > 0.05);
const LINTEL = 0.32;   // (the beam over a doorway as high as its wall: m deep)
const flat = (w, d, y) => ({ x0: -w / 2, x1: w / 2, z0: -d / 2, z1: d / 2, y });
const grid9 = (w, d, y) => [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((k) => [(i * w) / 2, y, (k * d) / 2]));
// the RPGPP pieces' tabs in the hammer's menu, from their kinds in the reviewer's list (its stone ones in Stone, but for
// its gables), and the models it has twice under two names (the same mesh in the same box: one is enough; found by
// tools/assets/pack-pieces.mjs)
const AG_TAB = { Walls: 'Walls', Doors: 'Walls', Floors: 'Floors', Stairs: 'Floors', Roofs: 'Roofs', Gables: 'Gables', Rafters: 'Beams', Beams: 'Beams', Fences: 'Fences', Windows: 'Decor', Trims: 'Decor' };
const TWICE = new Set(TWICE_IDS);
// What a pack's piece costs and how strong it is, by its kind and size, in line with our own pieces: u is how much of a
// 3×3 wall it comes to (a wall or a floor by its area; a gable, a triangle, half; a roof panel half again, as our thatch
// is; stairs a quarter for every 2 m of flight; a fence a 2 m length; a door its own). Wood and rope as ours are (4 wood
// and 2 rope to a wall), a frame (rafters, beams, posts, a gable's bare beams) wood alone, stone one and a half times
// the wood in stone (Valheim's stone pieces are stone alone) and twice as strong
function packCost(tpl, p, m, x) {
  const [a, b, c] = p, slope = (run, rise) => Math.hypot(run, rise);
  const frame = tpl === 'rafter' || tpl === 'beam' || tpl === 'post' || tpl === 'ladder' || (x.frame && (tpl === 'gable' || tpl === 'ridge' || tpl === 'tri'));
  const u = { wall: (a * b) / 9, tri: (a * b) / 18, gable: (a * b) / 18, trim: 0.25, roof: (a * slope(b, c)) / 24, ridge: (a * 2 * slope(b / 2, c)) / 24, rafter: (a * slope(b, c)) / 18,
    floor: (a * b) / 9, deck: (a * b * 1.25) / 9, stairs: (a * b) / 8, post: (Math.ceil(a / 3 - 0.05) * (b * c > 0.3 ? 2 : 1)) / 4, ladder: 0.5, beam: Math.max(1, Math.round(a / 3)) / 4,
    fence: (a * b) / 4.8, door: (a * b) / 6.4, block: Math.min(30, Math.max(4, a * b * c * 0.75)) / 6, canopy: (a * c) / 9 + 0.5 }[tpl] ?? Math.min(2, Math.max(0.25, (a * b) / 4.5));
  const n = (k) => Math.max(1, Math.round(k * u)), stone = m === 's';
  const mats = stone ? { stone: Math.max(2, n(6)) } : frame || tpl === 'deco' ? { wood: n(4) } : { wood: n(4), rope: n(2) };
  const sized = { wall: 1, tri: 2, gable: 1, floor: 1, deck: 1, roof: 1.9, ridge: 1, fence: 1, door: 2 }[tpl];   // (hit points by size, against the piece of ours it's like)
  const hp = Math.round((PHP[tpl] || 100) * (sized ? Math.min(2, Math.max(0.5, u * sized)) : 1) * (stone ? 2 : 1));
  return { mats, hp, ...(stone && { loss: [0.1, 0.35] }) };   // (stone holds up high but reaches out less: three floors from a wall, where wood goes seven)
}
function packDef([id, file, cat, name, tpl, turn, fit, p, m, x]) {
  x ||= {};
  const ag = id.startsWith('ag.'), trial = !ag || /\(light\)/.test(name) || TWICE.has(id), tab = ag && !trial ? (m === 's' && !/Gables$/.test(cat) ? 'Stone' : AG_TAB[cat.split(' · ')[1]]) : cat;
  const d = { id, name, cat: tab, kind: PK[tpl] || 'Beams', icon: PICON[tpl] || 'beam', ...packCost(tpl, p, m, x), free: true, trial, pack: { file, tpl, turn, box: fit, m, half: !!x.half }, solids: [] };
  const [w, h] = p, by1 = fit[3]; if (/\bBanner\b/.test(name)) d.comfort = ['banner', 1]; if (/chimney/i.test(name)) d.vent = true; if (/^Shingle/.test(name)) d.shingle = true;   // (a chimney hole lets a fire's smoke out: home.js)
  switch (tpl) {
    case 'wall': {
      // (RPGPP's door walls as high as their doorway, 3×3, have nothing over it, two posts with a gap to the sky between:
      // a beam across the top of the doorway, LINTEL high, closes it, kit.js lintel)
      const open = x.open && x.open[2] >= h - 0.05 ? [x.open[0], x.open[1], h - LINTEL] : x.open; if (open !== x.open) d.lintel = [open[0] - open[1] / 2 - 0.12, open[0] + open[1] / 2 + 0.12, h - LINTEL, h, fit[4] * 0.8, fit[5] * 0.8];
      d.w = w; d.snaps = corners(w, h); d.solids = open ? around(-w / 2, w / 2, h, open) : [[0, h / 2, 0, w, h, T + 0.1]]; if (open) { d.frame = { ox: open[0], ow: open[1], oh: open[2] }; d.snaps.push([open[0] - open[1] / 2, 0, 0], [open[0] + open[1] / 2, 0, 0]); } break; }
    case 'tri': d.w = w; d.snaps = [[-w / 2, 0, 0], [w / 2, 0, 0], [0, 0, 0], [w / 2, h, 0], [w / 2, h / 2, 0]]; d.solids = [[w / 6, h * 0.3, 0, (w * 2) / 3, h * 0.6, T + 0.1]]; d.veil = veil(-w / 2, w / 2, w / 2, h); break;
    case 'gable': case 'trim': {
      const half = x.half, s = w, r = h;
      d.snaps = half ? [[-s / 2, 0, 0], [s / 2, 0, 0], [0, 0, 0], [s / 2, r, 0]] : [[-s / 2, 0, 0], [s / 2, 0, 0], [0, 0, 0], [0, r, 0], ...(s > 3.5 ? [[-s / 2 + 3, 0, 0], [s / 2 - 3, 0, 0]] : [])];
      if (tpl === 'gable' && !x.frame) { d.solids = x.open ? around(-s * 0.33, s * 0.33, r * 0.66, x.open) : [[0, r / 3, 0, s * 0.66, r * 0.66, T + 0.1]]; d.veil = veil(-s / 2, s / 2, 0, r); if (x.open) d.frame = { ox: x.open[0], ow: x.open[1], oh: x.open[2] }; }
      break;
    }
    case 'roof': case 'rafter': { const [, run, rise] = p, off = Math.min(0.25, (by1 - rise) * 0.8 + 0.02); d.snaps = [[-w / 2, 0, 0], [w / 2, 0, 0], [0, 0, 0], [-w / 2, rise, -run], [w / 2, rise, -run], [0, rise, -run]]; d.roofPitch = Math.atan2(rise, run);
      if (tpl === 'roof') { d.tops = [{ x0: -w / 2, x1: w / 2, z0: 0, z1: -run, y0: off, y1: rise + off }]; d.roof = true; } break; }
    case 'ridge': { const [, span, rise] = p, off = x.frame ? 0 : Math.min(0.25, (by1 - rise) * 0.8 + 0.02); d.snaps = [-w / 2, w / 2, 0].flatMap((sx) => [[sx, 0, 0], [sx, 0, -span], [sx, rise, -span / 2]]);
      if (!x.frame) { d.tops = [{ x0: -w / 2, x1: w / 2, z0: 0, z1: -span / 2, y0: off, y1: rise + off }, { x0: -w / 2, x1: w / 2, z0: -span / 2, z1: -span, y0: rise + off, y1: off }]; d.roof = true; } break; }
    case 'floor': d.snaps = grid9(w, h, 0); d.tops = [flat(w, h, 0)]; d.roof = true; break;
    case 'deck': d.snaps = [...grid9(w, h, 0), [0, p[2], 0], ...[-1, 1].flatMap((i) => [-1, 1].map((k) => [(i * w) / 2, p[2], (k * h) / 2]))]; d.tops = [flat(w, h, 0)]; break;
    case 'stairs': { const [sw, run, rise] = p; d.snaps = [[-sw / 2, 0, 0], [sw / 2, 0, 0], [-sw / 2, rise, -run], [sw / 2, rise, -run], [0, 0, 0], [0, rise, -run]]; d.aimAt = [[0, 0, 0], [0, rise, -run]]; d.tops = [{ x0: -sw / 2, x1: sw / 2, z0: 0, z1: -run, y0: 0, y1: rise }]; break; }
    // (its solids where its model is: a corner's two arms reach out one way each from its foot, so it's a solid along
    // each, as thick as it is on its near side, not one block over the corner of the room)
    case 'post': case 'ladder': { d.snaps = [[0, 0, 0], [0, w, 0], [0, w / 2, 0]]; const [x0, x1, , , z0, z1] = fit, hx = Math.max(0.1, Math.min(-x0, x1)), hz = Math.max(0.1, Math.min(-z0, z1));
      d.solids = [[(x0 + x1) / 2, w / 2, 0, Math.max(0.2, x1 - x0), w, 2 * hz], [0, w / 2, (z0 + z1) / 2, 2 * hx, w, Math.max(0.2, z1 - z0)]]; break; }
    case 'beam': d.snaps = [[-w / 2, 0, 0], [w / 2, 0, 0], [0, 0, 0]]; d.tops = [{ x0: -w / 2, x1: w / 2, z0: -p[2] / 2, z1: p[2] / 2, y: p[1] / 2 }]; break;
    case 'fence': d.snaps = [[-w / 2, 0, 0], [w / 2, 0, 0], [-w / 2, h, 0], [w / 2, h, 0]]; d.solids = [[0, h / 2, 0, w, h, 0.2]]; break;
    case 'door': d.door = { w, h }; d.snaps = [[0, 0, 0], [w, 0, 0]]; d.solids = [[w / 2, h / 2, 0, w, h, 0.12]]; break;
    case 'block': case 'canopy': {
      const [bw, bh, bd] = p; d.snaps = [0, bh].flatMap((y) => [[0, y, 0], ...grid9(bw, bd, y).filter((q) => q[0] || q[2])]);
      if (tpl === 'block') { d.solids = [[0, bh / 2, 0, bw, bh, bd]]; d.tops = [flat(bw, bd, bh)]; }
      else { d.solids = [-1, 1].flatMap((i) => [-1, 1].map((k) => [i * (bw / 2 - 0.15), bh / 2, k * (bd / 2 - 0.15), 0.3, bh, 0.3])); if (x.walk || x.roof) d.tops = [flat(bw, bd, bh)]; d.roof = !!x.roof; }
      break;
    }
    default: {   // trims: centred on where you aim, their back against the face (build.js placeGhost)
      const [sx, sy, sz] = p; d.snaps = [[0, 0, 0], [0, -sy / 2, 0]]; d.solids = [[0, 0, 0, Math.max(sx, 0.1), Math.max(sy, 0.1), Math.max(sz, 0.06)]];
      d.pack.box = [-sx / 2, sx / 2, -sy / 2, sy / 2, -sz / 2, sz / 2];
    }
  }
  // (the carved stand-in: its solids and surfaces as boxes; a frame without either, its box)
  d.parts = () => { const P = d.solids.map((b) => part(box(b[3], b[4], b[5], b[0], b[1], b[2]), MAT.plank));
    for (const t of d.tops || []) { const y0 = t.y ?? t.y0, y1 = t.y ?? t.y1, len = Math.hypot(t.z1 - t.z0, y1 - y0); P.push(part(box(Math.abs(t.x1 - t.x0), 0.08, len, (t.x0 + t.x1) / 2, 0, 0).rotateX(Math.atan2(y1 - y0, t.z0 - t.z1)).translate(0, (y0 + y1) / 2 - 0.04, (t.z0 + t.z1) / 2), MAT.plank)); }
    if (!P.length) { const [a, b2, c, e, f, g2] = d.pack.box; P.push(part(box(Math.max(b2 - a, 0.05), Math.max(e - c, 0.05), Math.max(g2 - f, 0.05), (a + b2) / 2, (c + e) / 2, (f + g2) / 2), MAT.beam)); }
    return P; };
  return d;
}
PIECES.push(...PACK_PIECES.map(packDef));
// ---- Furniture from the packs (the reviewer, batch 9: "20 furniture pieces, for sure"): RPGPP's rustic wood, which is
// our kit's own, Ancient Empire's Greek marble, pottery and cloth, and two of the Vikings' plank pieces. Each is its pack
// model at its own size (the packs' people are our hero's: their tables come to his hip, their seats to his knee), set
// on the ground or a floor where you aim, squared with the floor it stands on (build.js placeGhost), learned with the
// workbench and built near one like the rest. Only where the packs are (build.packOn), as RPGPP's building pieces.
// Each: [id, model, name, its size as it comes [x, y, z], cost, hit points, more]: top, a surface at the top things can
// be set on and stood on (a table, a rug); rug, nothing to bump into; light, a fire in it fed with resin (the standing
// torch's: flame, its height and size); m, what it's made of where its textures don't say (w wood, p painted or cloth);
// s, a scale (the Vikings' feast table stands a hand taller than the others: brought down to theirs)
const FURN = [
  ['longTable', 'all/rpgpp-ag/rpgpp-ag-table-01', 'Long Table', [1.19, 0.83, 1.8], { wood: 8 }, 200, { top: 1 }],
  ['squareTable', 'all/rpgpp-ag/rpgpp-ag-table-02', 'Square Table', [1.19, 0.8, 1.19], { wood: 6 }, 150, { top: 1 }],
  ['woodChair', 'all/rpgpp-ag/rpgpp-ag-chair-01', 'Wooden Chair', [0.4, 0.94, 0.46], { wood: 3 }, 80],
  ['woodStool', 'all/rpgpp-ag/rpgpp-ag-stool-01', 'Wooden Stool', [0.35, 0.41, 0.38], { wood: 2 }, 60],
  ['woodBench', 'all/rpgpp-ag/rpgpp-ag-bench-wood-02', 'Wooden Bench', [1.56, 0.43, 0.42], { wood: 4 }, 120],
  ['backBench', 'all/rpgpp-ag/rpgpp-ag-bench-wood-01a', 'Bench with Backrest', [1.75, 0.94, 0.43], { wood: 5 }, 120],
  ['cupboard', 'all/rpgpp-ag/rpgpp-ag-shelf-wood-01a', 'Cupboard', [1.06, 1.9, 0.53], { wood: 8 }, 200],
  ['shelves', 'all/rpgpp-ag/rpgpp-ag-shelf-wood-02a', 'Wooden Shelves', [2, 1.86, 0.51], { wood: 8 }, 200],
  ['barrel', 'all/rpgpp-ag/rpgpp-ag-barrel-01a', 'Barrel', [1.02, 0.99, 1.03], { wood: 6, rope: 1 }, 150],
  ['crate', 'all/rpgpp-ag/rpgpp-ag-crate-01a', 'Crate', [0.7, 0.45, 0.76], { wood: 4 }, 100, { top: 1 }],
  ['basket', 'all/rpgpp-ag/rpgpp-ag-basket-01', 'Wicker Basket', [0.61, 0.91, 0.61], { fiber: 8 }, 50, { m: 'p' }],
  ['wovenRug', 'all/rpgpp-ag/rpgpp-ag-carpet-floor-01a', 'Woven Rug', [1.46, 0.09, 2.63], { fiber: 10 }, 50, { rug: 1, m: 'p' }],
  ['washingLine', 'all/rpgpp-ag/rpgpp-ag-hanger-wood-01b', 'Washing Line', [3.3, 2.23, 0.53], { wood: 4, rope: 2, fiber: 4 }, 100, { m: 'p' }],
  ['roundTable', 'all/polygonancientempire/sm-prop-table-03', 'Round Marble Table', [1.21, 0.78, 1.21], { stone: 10 }, 400, { top: 1 }],
  ['marbleTable', 'all/polygonancientempire/sm-prop-table-01', 'Marble Table', [1.66, 0.78, 0.81], { stone: 12 }, 400, { top: 1 }],
  ['greekChair', 'all/polygonancientempire/sm-prop-seat-chair-02', 'Greek Chair', [0.75, 1.24, 1.04], { wood: 4, fiber: 2 }, 80],
  ['marbleStool', 'all/polygonancientempire/sm-prop-seat-stool-02', 'Marble Stool', [0.5, 0.46, 0.5], { stone: 4 }, 200],
  ['marbleBench', 'all/polygonancientempire/sm-prop-seat-bench-01', 'Marble Bench', [1.66, 0.49, 0.52], { stone: 8 }, 400],
  ['couch', 'all/polygonancientempire/sm-prop-seat-kline-01', 'Dining Couch', [2.36, 1.03, 0.94], { wood: 8, leather: 2, fiber: 4 }, 200],
  ['amphora', 'all/polygonancientempire/sm-prop-vase-01', 'Painted Amphora', [0.56, 1.02, 0.45], { stone: 3 }, 50],
  ['storageJar', 'all/polygonancientempire/sm-prop-jar-01', 'Storage Jar', [0.58, 0.7, 0.56], { stone: 4 }, 60],
  ['loom', 'all/polygonancientempire/sm-prop-loom-01', 'Loom', [1.6, 1.83, 0.79], { wood: 8, fiber: 12 }, 150],
  ['greekRug', 'all/polygonancientempire/sm-prop-rug-03', 'Patterned Rug', [2.3, 0.03, 2.29], { fiber: 12 }, 50, { rug: 1 }],
  ['brazier', 'all/polygonancientempire/sm-prop-brazier-03', 'Bronze Brazier', [0.57, 0.95, 0.56], { stone: 6, resin: 2 }, 150, { light: [0.92, 2.2] }],
  ['feastTable', 'all/polygonvikings/sm-prop-table-01', 'Feast Table', [1.13, 1.02, 2.86], { wood: 10 }, 250, { top: 1, s: 0.8 }],
  ['plankBench', 'all/polygonvikings/sm-prop-bench-01', 'Plank Bench', [2.38, 0.38, 0.53], { wood: 4 }, 120],
];
// Comfort (Valheim's): [kind, level]. Where you rest, the best piece of each kind within 10 m adds its level (a second
// chair adds nothing; a chair and a table both do); a piece of no kind counts once for itself (build/home.js comfortAt)
const FURN_COMFORT = { longTable: ['table', 1], squareTable: ['table', 1], roundTable: ['table', 2], marbleTable: ['table', 2], feastTable: ['table', 2],
  woodChair: ['seat', 1], woodStool: ['seat', 1], woodBench: ['seat', 1], backBench: ['seat', 1], plankBench: ['seat', 1], marbleStool: ['seat', 1], marbleBench: ['seat', 1], greekChair: ['seat', 2], couch: ['seat', 2],
  wovenRug: ['rug', 1], greekRug: ['rug', 2], brazier: [null, 1], loom: [null, 1], amphora: [null, 1] };
const FURN_DESC = { wovenRug: 'Something soft underfoot.', greekRug: 'Something soft underfoot.', brazier: 'Light that lasts while it has resin.', loom: 'Penelope\'s, as the songs have it.' };
function furnDef([id, file, name, size, mats, hp, o = {}]) {
  const [x, y, z] = size.map((v) => v * (o.s || 1));
  const d = { id, name, cat: 'Furniture', icon: o.rug ? 'floor' : o.light ? 'torch' : 'chest', mats, hp, equip: true, furn: true, pack: { file, tpl: 'furn', turn: 0, box: [-x / 2, x / 2, 0, y, -z / 2, z / 2], m: o.m || 'w' },
    snaps: [[0, 0, 0]], solids: o.rug ? [] : [[0, y / 2, 0, x, y, z]], ...(FURN_DESC[id] && { desc: FURN_DESC[id] }), ...(FURN_COMFORT[id] && { comfort: FURN_COMFORT[id] }) };
  if (o.top || o.rug) d.tops = [flat(x, z, y)];
  if (o.light) Object.assign(d, { torch: true, flame: o.light });
  // (the carved stand-in, without the packs or until the model is in: its box; a rug's as a thin sheet)
  d.parts = () => [part(box(x, Math.max(y, 0.03), z, 0, Math.max(y, 0.03) / 2, 0), o.rug ? MAT.cloth : MAT.plank)];
  return d;
}
PIECES.push(...FURN.map(furnDef));
// The station a piece is built near (Valheim's crafting station): within BENCH_R of a workbench (build.js), which must
// also have been built, or stood by, before the piece is learned (crafting.js). Every building piece needs one, and the
// bed, the chest, the hearth and the standing torch; only the workbench itself, the campfire and the cooking stand go up
// anywhere, as in Valheim, so a first camp can be made before any bench. Taking a piece down or mending it needs the
// same station in reach of it. The dev tools' Free build asks for none.
export const BENCH_R = 20;
const ANYWHERE = new Set(['workbench', 'campfire', 'cookingStand']);
for (const p of PIECES) p.needs = ANYWHERE.has(p.id) ? null : 'workbench';
// (what comfort a piece gives, told where Valheim tells it: in the hammer's menu)
for (const p of PIECES) if (p.comfort) p.desc = `${p.desc ? p.desc + ' ' : ''}Comfort +${p.comfort[1]}${p.comfort[0] ? ` (the best ${p.comfort[0]} counts)` : ''}.`;
// Trim (every part after the main panel) is grown by a couple of millimetres, a different amount per part, so that no two
// parts of a piece ever share a face exactly: where they did (a wall's posts and top beam on its planks, a floor's edge
// beams) the two surfaces flickered against each other
function grow({ geo, mat }, k) {
  const d = 0.0015 * k; geo.computeBoundingBox(); const b = geo.boundingBox, c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
  const f = (n) => (n > 1e-4 ? (n + 2 * d) / n : 1);
  return { geo: geo.translate(-c.x, -c.y, -c.z).scale(f(s.x), f(s.y), f(s.z)).translate(c.x, c.y, c.z), mat };
}
// carved(): the piece's own carved shape, which aiming always uses; build(): its look, the kit's model once kit.js has
// loaded it (p.meshes), the carved shape until then
for (const p of PIECES) { p.meshes = null; p.carved = () => (p.carvedMeshes ||= merge(p.parts().map((q, k) => (k && !p.door ? grow(q, k) : q)))); p.build = () => p.meshes || p.carved(); }
export const PIECE = Object.fromEntries(PIECES.map((p) => [p.id, p]));
