// The building pieces' models: the team's rustic village kit (tools/assets), on the same 3 m grid as our pieces. Each
// model is fitted into its piece's own box, so the piece keeps the snap points, solids, tops and roof it always had and
// building works exactly as before; only the look changes. Until the models have loaded (or if the pack is missing) the
// carved pieces in pieces.js stand in.
//
// box: [x0, x1, y0, y1, z0, z1] in the piece's frame (walls along x, floors' tops at y 0, roofs rising towards -z);
// the model is turned a quarter if it lies the other way, half round if a slope rises the wrong way, and stretched to
// the box (uniform: kept in proportion, set on the floor at the middle of the box instead).
// The kit's models are RPGPP's (the team's pack, built on our 3 m grid), and RPGPP's own pieces are in the game beside
// ours: a piece of ours whose model is one of theirs is drawn exactly as that one is (twin: its box from
// tools/assets/pack-pieces.mjs, the pack's own size, laid out from its pivot), so our Wooden Wall 3×3 and their Log Wall
// 3×3 I are one size side by side (the user, Dec: two "3×3" walls from the two sets weren't). Until Dec our walls were
// drawn 3.3 m wide and 0.3 thick (theirs 3 × 0.46), our stockade 4.1 m tall (theirs 4.72), our roofs squeezed into a box
// of their own, our post 0.26 m thick (theirs 0.44).
import * as THREE from 'three';
import { loadPack, bake, loadTex } from '../assets.js';
import { wettable } from '../world/wetness.js';
import { woody, woodFrame, wetKept } from '../world/wood.js';
import { stony } from '../world/rock.js';
import { pixelate } from '../render/pixel.js';
import { clamp } from '../util/math.js';
import { PACK_PIECES } from './pack-pieces.js';
import { PEAKS } from './pieces.js';

// the box RPGPP's piece of that id is drawn in (pack-pieces.js); squash: its heights times k, for our low 6×1.5 pitch,
// which is the 6×3 panel laid lower (RPGPP has no such pitch)
const TWIN = new Map(PACK_PIECES.map((r) => [r[0], r[6]]));
const twin = (id, squash = 1) => { const b = TWIN.get(id); if (!b) throw new Error('no RPGPP piece ' + id); return [b[0], b[1], b[2] * squash, b[3] * squash, b[4], b[5]]; };
// a gable end: the triangle of logs, and over its sloping edges the thatch's end cap (the kit's "roof end"), as RPGPP's
// gable and cap of that pitch are drawn
// (k: its heights times k, as twin's squash; kw: its width too)
const wider = (b, kw) => [b[0] * kw, b[1] * kw, ...b.slice(2)];
const end = (file, trim, pitch, k = 1, kw = 1) => ({ file, box: wider(twin(`ag.roof-end-01-${pitch}-wall-a`, k), kw), trim: { file: trim, box: wider(twin(`ag.roof-02-${pitch}x3-end-01`, k), kw) } });
// (set: RPGPP's thatch, 02b, or its shingle, 01a)
const roof = (pitch, k = 1, set = '02b') => ({ box: twin(`ag.roof-${set}-${pitch}x3-half`, k), slope: true });
const KIT = {
  wall: { file: 'kWall', box: twin('ag.wall-01-3x3-a') }, wallHalf: { file: 'kWallLow', box: twin('ag.wall-01-3x1-a') }, doorframe: { file: 'kDoorWall', box: twin('ag.door-frame-05') },
  door: { file: 'kDoor', box: [0, 1.36, 0, 2.28, -0.05, 0.05], whole: true },   // (the carved door's box, then made to the frame's opening: hang; whole as it comes, close)
  beamV: { file: 'kBeam', box: twin('ag.support-beam-int-01a-3m') },
  beamH: { file: 'kBeamH', box: [-1.5, 1.5, -0.13, 0.13, -0.13, 0.13] },   // (a squared beam, lying as it comes: RPGPP's is 2.15 m, drawn along our 3 m)
  beamD: { file: 'kBeamD', lay: 'd', box: [-1.06, 1.06, 0, 2.12, -0.13, 0.13] },   // (the 4 m post: tilted, it keeps a slimmer section than the 3 m one)
  floor: { file: 'kFloor', box: twin('ag.floor-01b-3x3'), whole: true, under: true },   // (its boards' tops given an underside, not closed: underside)
  roof63: { file: 'kRoof63', ...roof('6x3') }, roof65: { file: 'kRoof65', ...roof('6x5') }, roof94: { file: 'kRoof94', ...roof('9x4') },
  end63: end('kEnd63', 'kTrim63', '6x3'), end65: end('kEnd65', 'kTrim65', '6x5'), end94: end('kEnd94', 'kTrim94', '9x4'),
  // (our two stairs keep their own flights, 1.5 m up over 2 and 3 m up over 4, steeper than RPGPP's Entrance Steps and
  // Stairs 3 m, whose models they are: 2 m wide, where theirs are 2.5 and 2.24)
  stairs: { file: 'kStairsShort', box: [-1, 1, 0, 1.5, -2, 0], slope: true }, stairsLong: { file: 'kStairs', box: [-1, 1, 0, 3, -4, 0], slope: true },
  fence: { file: 'kFence', box: [-1, 1, 0, 1.2, -0.12, 0.12] }, stockade: { file: 'kStockade', box: twin('ag.stockade-01d-4x4') },
  // (RPGPP's awning as the pack made it, 2.82 m from its top at the wall down to its braces' feet and 2.35 out from the
  // wall, only stretched from 2.74 to our 3 m across: until Dec it was squeezed into 0.67 × 1.6, its braces flattened
  // under the roof. Its top edge at the piece's snap points, pieces.js awning)
  awning: { file: 'kAwning', box: [-1.5, 1.5, 0.55 - 2.82, 0.55, -1.54, 0.81], slope: true },
  // (the field gates: the meadow pack's own field gate, as tall as our fence and a little over; batch 9, they were the
  // RPGPP stockade gate's leaves squeezed to 2.4 m. The stockade's gate: the stockade itself in two leaves, split)
  gateL: { file: 'all/pnb-meadow-forest/sm-prop-meadow-fence-gate-01', box: [0, 2, 0, 1.4, -0.08, 0.08] }, gateR: { file: 'all/pnb-meadow-forest/sm-prop-meadow-fence-gate-01', box: [-2, 0, 0, 1.4, -0.08, 0.08] },
  stockadeGate: { file: 'kStockade', box: twin('ag.stockade-01d-4x4'), split: true },
  workbench: { file: 'kWorkbench', box: [-1, 1, 0, 0.98, -0.45, 0.45] }, campfire: { file: 'kCampfire', box: [-0.7, 0.7, 0, 0.5, -0.7, 0.7], uniform: true },
  bed: { file: 'kBed', box: [-0.55, 0.55, 0, 0.6, -1.05, 1.05], uniform: true },   // (a low pallet bed: in proportion it's lower than the bed you lie on)
  cookingStand: { file: 'kCookStand', box: [-0.85, 0.85, 0, 1.12, -0.45, 0.45], uniform: true },   // (the fish rack at half its size, its bar where the meat hangs)
  chest: { file: 'kChest', box: [-0.5, 0.5, 0, 0.7, -0.3, 0.3], uniform: true }, torchStand: { file: 'kTorchStand', box: [-0.15, 0.15, 0, 1.62, -0.15, 0.15], uniform: true },
  // (the pieces added in Patch 23: the kit's window wall, narrow wall and half gable, the thatch panel and gable end laid
  // to a low pitch, and the packs' cut logs as log beams and posts, in their own vertex colours: vc)
  wallWindow: { file: 'all/rpgpp-ag/rpgpp-ag-wall-01-3x3-window-a', box: twin('ag.wall-01-3x3-window-a') }, wallNarrow: { file: 'all/rpgpp-ag/rpgpp-ag-wall-01-1-5x3-a', box: twin('ag.wall-01-1-5x3-a') },
  wallTri: { file: 'all/rpgpp-ag/rpgpp-ag-roof-end-01-6x3-wall-half-a', box: twin('ag.roof-end-01-6x3-wall-half-a') },
  roof615: { file: 'kRoof63', ...roof('6x3', 0.5) }, end615: end('kEnd63', 'kTrim63', '6x3', 0.5),
  beamLog: { file: 'pLog2', vc: true, lay: 'x', box: [-1.5, 1.5, -0.2, 0.2, -0.2, 0.2] }, postLog: { file: 'pLog2', vc: true, lay: 'y', box: [-0.24, 0.24, 0, 3, -0.24, 0.24] },
  // (the ridges: the top of the thatch panel of their pitch, cut off and laid over both panels' tops, and a log along it)
  ridge63: ridge('kRoof63', '6x3', 3, 3), ridge65: ridge('kRoof65', '6x5', 3, 5), ridge94: ridge('kRoof94', '9x4', 4.5, 4), ridge615: ridge('kRoof63', '6x3', 3, 1.5, 0.5),
  // (the short panels: the panel of their pitch, fitted as the panel is, and only its lowest 1.5 m up the slope kept, its
  // eave and all, cut square across: what reaches higher lies under the next course's eave or the ridge's saddle; the
  // roof tops: that same lower part of the panel up each side, as far as the ridge line, and the ridge's saddle and log
  // over them, raised to it)
  short63: { file: 'kRoof63', ...roof('6x3'), keep: 1.5 }, short65: { file: 'kRoof65', ...roof('6x5'), keep: 1.5 }, short94: { file: 'kRoof94', ...roof('9x4'), keep: 1.5 }, short615: { file: 'kRoof63', ...roof('6x3', 0.5), keep: 1.5 },
  // (a roof top of every width, pieces.js PEAKS: the panel's lower part as far up as half the width, clip, or the panel
  // course on course where half the width is more than its run: courses)
  ...Object.fromEntries([['63', 'kRoof63', '6x3', 3, 3], ['65', 'kRoof65', '6x5', 3, 5], ['94', 'kRoof94', '9x4', 4.5, 4], ['615', 'kRoof63', '6x3', 3, 1.5, 0.5]]
    .flatMap(([k, file, pitch, run, rise, sq]) => PEAKS.map((g) => [g === 3 ? 'top' + k : g === 1.5 ? 'topS' + k : `top${k}x${g * 10}`, peak(file, pitch, run, rise, g, sq)]))),
  // (the shingle roof tops, pieces.js: the same, made of RPGPP's Shingle Roof panel of the pitch)
  ...Object.fromEntries([['63', '6x3', 3, 3], ['65', '6x5', 3, 5], ['94', '9x4', 4.5, 4]]
    .flatMap(([k, pitch, run, rise]) => PEAKS.map((g) => [g === 3 ? 'topSh' + k : `topSh${k}x${g * 10}`, peak(`all/rpgpp-ag/rpgpp-ag-roof-01a-${pitch}x3-half`, pitch, run, rise, g, 1, '01a')]))),
  // (the gable ends 9 m across: RPGPP's 9×4 gable and its cap raised or laid lower to the pitch, as the low one is; the
  // steepest, 9×7.5, its 6×5 one half as big again every way, which keeps its logs' shape)
  end63w: end('kEnd94', 'kTrim94', '9x4', 4.5 / 4), end615w: end('kEnd94', 'kTrim94', '9x4', 2.25 / 4), end65w: end('kEnd65', 'kTrim65', '6x5', 1.5, 1.5),
  // (and 6 and 12 m across, Dec: each from RPGPP's gable nearest its shape, as wide as it goes and raised or laid lower to
  // the pitch: the 9×4's 6 m one the 6×3's laid lower, the 12 m ones the 9×4's a third wider (the steepest, 12×10, the
  // 6×5's twice as big every way))
  end94x6: end('kEnd63', 'kTrim63', '6x3', 8 / 9), end63x12: end('kEnd94', 'kTrim94', '9x4', 6 / 4, 12 / 9), end94x12: end('kEnd94', 'kTrim94', '9x4', 12 / 9, 12 / 9),
  end615x12: end('kEnd94', 'kTrim94', '9x4', 3 / 4, 12 / 9), end65x12: end('kEnd65', 'kTrim65', '6x5', 2, 2),
};
// A ridge's look: its pitch's panel fitted as the panel is (roof), then only its top strip kept, keep metres of it back
// from the ridge, raised lift (vertically) onto the panels' thatch, which stands 0.3 m over the ridge line there, and laid on
// both slopes (ridgeStrip); and the cut log of the log beam along the top, over where the two strips cross
function ridge(file, pitch, run, rise, k = 1, set) {
  const R = { run, rise, keep: 0.8 * Math.cos(Math.atan2(rise, run)) + 0.1, lift: 0.32 }, y = 0.3 + R.lift;
  return { file, ...roof(pitch, k, set), roofing: true, ridge: R, also: [{ file: 'pLog2', vc: true, lay: 'x', box: [-1.55, 1.55, y - 0.16, y + 0.16, -0.16, 0.16] }] };
}
// A roof top's look (pieces.js topDef): the ridge's, raised to its ridge line h over the slopes' top edges, and the lower
// part of the panel up each side (peak: run, how far up each side reaches)
function peak(file, pitch, run, rise, g, k = 1, set) {
  const r = ridge(file, pitch, run, rise, k, set), h = ((g / 2) * rise) / run;
  return { file, box: r.box, slope: true, roofing: true, peak: { run: g / 2, h, R: r.ridge }, also: r.also.map((q) => ({ ...q, box: [q.box[0], q.box[1], q.box[2] + h, q.box[3] + h, q.box[4], q.box[5]] })) };
}

const size = (g) => { g.computeBoundingBox(); return g.boundingBox.getSize(new THREE.Vector3()); };
// mean height of the vertices on the -z and +z halves (which way a slope rises)
function rises(g) { g.computeBoundingBox(); const mid = (g.boundingBox.min.z + g.boundingBox.max.z) / 2, p = g.attributes.position; let a = 0, na = 0, b = 0, nb = 0; for (let i = 0; i < p.count; i++) if (p.getZ(i) < mid) { a += p.getY(i); na++; } else { b += p.getY(i); nb++; } return a / Math.max(na, 1) - b / Math.max(nb, 1); }
function fit(geo, K) {
  const [x0, x1, y0, y1, z0, z1] = K.box, W = x1 - x0, H = y1 - y0, D = z1 - z0;
  if (K.lay) { const s = size(geo); if (s.y >= s.x && s.y >= s.z) geo.rotateZ(Math.PI / 2); else if (s.z >= s.x) geo.rotateY(Math.PI / 2); if (K.lay === 'd') geo.rotateZ(Math.PI / 4); if (K.lay === 'y') geo.rotateZ(Math.PI / 2); }   // (a post laid along x, rising on the diagonal, or a log stood up)
  let s = size(geo); if (!K.lay && Math.abs(W - D) > 0.05 && (s.x > s.z) !== (W > D)) geo.rotateY(Math.PI / 2);
  if (K.slope && rises(geo) < 0) geo.rotateY(Math.PI);
  if (K.lay === 'd') { s = size(geo); const k = Math.hypot(W, H) / Math.hypot(s.x, s.y); geo.scale(k, k, D / s.z); }   // (keep the diagonal's angle)
  else if (K.uniform) { s = size(geo); const k = Math.min(W / s.x, H / s.y, D / s.z); geo.scale(k, k, k); }
  else { s = size(geo); geo.scale(W / s.x, H / s.y, D / s.z); }
  geo.computeBoundingBox(); const b = geo.boundingBox;
  geo.translate((x0 + x1) / 2 - (b.min.x + b.max.x) / 2, y0 - b.min.y, (z0 + z1) / 2 - (b.min.z + b.max.z) / 2);
  geo.computeVertexNormals(); geo.computeBoundingSphere(); return geo;
}

// The door made to its frame's opening. The kit's door is narrower than the frame's (a gap of a hand's width each side)
// and square, where the opening is arched over the top and its sill curves up into the posts. So the opening is
// measured off the fitted frame itself (rays out from its middle, in the door's plane), the door is stretched across it
// and its plank ends are bent to follow the arch and the sill, reaching gap (m) into the frame all round (enough to cover the
// straight run of a plank's end between its corners under the curve), so no light shows between them: a snug fit however the frame's model changes. (Until Dec it stopped 1.2 cm short, and between its
// planks' corners, the arch and the sill curving away from the straight ends, light showed through, 3 to 5 cm at the
// middle of the sill: the user saw the gap.) Only the top and bottom ends bend (bend m of each), so the straps and the
// planks between stay straight. hinge: where the door hangs in the frame (pieces.js: the door's own x 0)
const DOOR = { gap: -0.05, bend: 0.3 };
function hang(door, frame, hinge) {
  const m = new THREE.Mesh(frame, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), rc = new THREE.Raycaster(), o = new THREE.Vector3(), dir = new THREE.Vector3();
  const cast = (x, y, dx, dy) => { rc.set(o.set(x, y, 0), dir.set(dx, dy, 0)); return rc.intersectObject(m, false)[0]?.distance ?? NaN; };
  let L = -Infinity, R = Infinity; for (let y = 0.6; y < 2; y += 0.1) { L = Math.max(L, -cast(0, y, -1, 0)); R = Math.min(R, cast(0, y, 1, 0)); }   // (the posts, at their nearest)
  const N = 32, top = [], bot = [], c = DOOR.gap;
  for (let i = 0; i <= N; i++) { const x = L + 0.004 + ((R - L - 0.008) * i) / N; top.push(1.2 + cast(x, 1.2, 0, 1)); bot.push(1.2 - cast(x, 1.2, 0, -1)); }
  if (![L, R, ...top, ...bot].every(Number.isFinite) || R - L < 0.8) return;   // (not a frame we can measure: the door stays as fitted)
  const at = (a, x) => { const f = clamp(((x - L) / (R - L)) * N, 0, N), i = Math.min(N - 1, Math.floor(f)); return a[i] + (a[i + 1] - a[i]) * (f - i); };
  const B = Math.min(...bot) + c, T = Math.max(...top) - c, yb = B + DOOR.bend, yt = T - DOOR.bend;
  // (across, the planks are fitted, not the hinges' ends standing out past them: those reach into the post)
  door.computeBoundingBox(); const b = door.boundingBox, p = door.attributes.position; let x0 = Infinity, x1 = -Infinity;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > b.max.y - 0.03) { x0 = Math.min(x0, p.getX(i)); x1 = Math.max(x1, p.getX(i)); }
  for (let i = 0; i < p.count; i++) {
    const x = L + c + ((p.getX(i) - x0) / (x1 - x0)) * (R - L - 2 * c); let y = B + ((p.getY(i) - b.min.y) / (b.max.y - b.min.y)) * (T - B);
    const lo = Math.min(at(bot, x) + c, yb - 0.05), hi = Math.max(at(top, x) - c, yt + 0.05);
    if (y < yb) y = lo + ((y - B) * (yb - lo)) / (yb - B); else if (y > yt) y = yt + ((y - yt) * (hi - yt)) / (T - yt);
    p.setXY(i, x - hinge, y);
  }
  p.needsUpdate = true; door.computeVertexNormals(); door.computeBoundingBox(); door.computeBoundingSphere();
}

// The kit's models are open shells, made to be drawn from both sides (their materials say so), where ours, as everything
// in the game, draw only the side facing out: each log of a wall is a tube with no ends, the logs of a gable end are cut
// off along the slope with nothing over the cut, a floor is its boards' tops and nothing under them. So you looked in
// through a log's open end (at a corner, where the logs reach the far wall's outer face, or along a row) and out through
// its far side, and a floor seen from below was not there at all (the user, 26 Nov: walls empty from the inside, almost
// invisible from some angles). The models are made solid here, once, as they load: each hole in a log or a plank (a
// loop of edges that only one face meets, lying flat, the faces round it standing across its plane: an end, not a
// window cut through a face) is filled in its own plane (close), and a floor is given an underside, its boards' tops laid
// flat under them, facing down (underside). Real faces, so the light on them is right, at no cost per frame.
// (append: the vertices idx of geo copied onto its end, every attribute, as new triangles)
function append(geo, idx) {
  if (!idx.length) return geo; const n = geo.attributes.position.count, out = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(geo.attributes)) { const s = a.itemSize, arr = new Float32Array((n + idx.length) * s); arr.set(a.array.subarray(0, n * s)); idx.forEach((i, j) => { for (let c = 0; c < s; c++) arr[(n + j) * s + c] = a.array[i * s + c]; }); out.setAttribute(k, new THREE.BufferAttribute(arr, s)); }
  return out;
}
function close(geo) {
  const P = geo.attributes.position, n = P.count, id = new Int32Array(n), at = new Map(), pts = [], src = [];
  for (let i = 0; i < n; i++) { const k = `${Math.round(P.getX(i) * 1e4)},${Math.round(P.getY(i) * 1e4)},${Math.round(P.getZ(i) * 1e4)}`; let j = at.get(k); if (j === undefined) { at.set(k, (j = pts.length)); pts.push(new THREE.Vector3().fromBufferAttribute(P, i)); src.push(i); } id[i] = j; }
  const N = pts.length, half = new Map(), fn = [], e = new THREE.Vector3(), f = new THREE.Vector3();
  for (let t = 0; t < n / 3; t++) { const a = pts[id[t * 3]]; fn.push(e.subVectors(pts[id[t * 3 + 1]], a).cross(f.subVectors(pts[id[t * 3 + 2]], a)).clone().normalize()); for (let k = 0; k < 3; k++) { const u = id[t * 3 + k], v = id[t * 3 + ((k + 1) % 3)]; if (u !== v) half.set(u * N + v, t); } }
  // (the open edges: a face's edge with no face running back along it, from each corner the ones leaving it)
  const out = new Map(), used = new Set(), add = [];
  for (const [k, t] of half) { const u = Math.floor(k / N), v = k % N; if (!half.has(v * N + u)) (out.get(u) || out.set(u, []).get(u)).push([v, t]); }
  for (const [s, list] of out) for (const [v0, t0] of list) {
    if (used.has(s * N + v0)) continue; used.add(s * N + v0);
    const loop = [s], tris = [t0]; let u = v0, ok = false;
    for (let guard = 0; guard < 4000; guard++) { if (u === s) { ok = true; break; } loop.push(u); const nx = (out.get(u) || []).find(([w]) => !used.has(u * N + w)); if (!nx) break; used.add(u * N + nx[0]); tris.push(nx[1]); u = nx[0]; }
    if (!ok || loop.length < 3) continue;
    const c = new THREE.Vector3(), nn = new THREE.Vector3(); for (const i of loop) c.add(pts[i]); c.divideScalar(loop.length);
    for (let k = 0; k < loop.length; k++) { const a = pts[loop[k]], b = pts[loop[(k + 1) % loop.length]]; nn.x += (a.y - b.y) * (a.z + b.z); nn.y += (a.z - b.z) * (a.x + b.x); nn.z += (a.x - b.x) * (a.y + b.y); }
    if (nn.lengthSq() < 1e-12) continue; nn.normalize();
    // (flat, within a quarter of its size, and the faces along it standing across its plane: a log's or a plank's end,
    // not the edge of a sheet or an opening through a face, which stay open)
    let r = 0, dev = 0, side = 0; for (const i of loop) { r = Math.max(r, pts[i].distanceTo(c)); dev = Math.max(dev, Math.abs(e.subVectors(pts[i], c).dot(nn))); }
    for (const t of tris) side += Math.abs(fn[t].dot(nn)); if (dev > 0.25 * r || side / tris.length > 0.6) continue;
    // (filled ear by ear in its own plane, so the wavy outline of several logs' ends is followed exactly, each new face
    // turned to run back along the open edges, so it faces out as the faces round it do)
    const e1 = (Math.abs(nn.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).cross(nn).normalize(), e2 = nn.clone().cross(e1);
    for (const tri of THREE.ShapeUtils.triangulateShape(loop.map((i) => new THREE.Vector2(e.subVectors(pts[i], c).dot(e1), e.dot(e2))), [])) {
      const [a, b, d] = tri.map((k) => loop[k]), w = e.subVectors(pts[b], pts[a]).cross(f.subVectors(pts[d], pts[a])).dot(nn);
      add.push(...(w > 0 ? [d, b, a] : [a, b, d]).map((i) => src[i]));
    }
  }
  return append(geo, add);
}
function underside(geo) {
  const P = geo.attributes.position, n = P.count, add = [], e = new THREE.Vector3(), f = new THREE.Vector3(), a = new THREE.Vector3(); geo.computeBoundingBox();
  for (let t = 0; t < n / 3; t++) { a.fromBufferAttribute(P, t * 3); e.fromBufferAttribute(P, t * 3 + 1).sub(a); f.fromBufferAttribute(P, t * 3 + 2).sub(a); if (e.cross(f).normalize().y > 0.3) add.push(t * 3, t * 3 + 2, t * 3 + 1); }
  const out = append(geo, add), Q = out.attributes.position; for (let i = n; i < Q.count; i++) Q.setY(i, geo.boundingBox.min.y);
  return out;
}

// (a ridge's strip: the triangles of a fitted panel within keep of its ridge, z -run, moved so the ridge line is at the
// origin, raised by lift, and again turned half round for the other slope)
function ridgeStrip(geo, R) {
  const p = geo.attributes.position, keep = [];
  for (let i = 0; i < p.count; i += 3) if ((p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3 < -R.run + R.keep) keep.push(i);
  const a = pick(geo, keep).translate(0, R.lift - R.rise, R.run), out = mergeAll([a, a.clone().rotateY(Math.PI)]); out.computeBoundingSphere(); return out;
}
// (a fitted panel cut square across its slope at z0, the part below it kept, towards the eave: each triangle the cut
// crosses cut through where it crosses (one plane's Sutherland-Hodgman), its normals and texture carried across)
function clip(geo, z0) {
  const A = ['position', 'normal', 'uv'].map((n) => [n, geo.attributes[n]]).filter(([, a]) => a), P = geo.attributes.position, out = A.map(() => []);
  const put = (i, j, t) => A.forEach(([, a], k) => { for (let c = 0; c < a.itemSize; c++) { const u = a.array[i * a.itemSize + c]; out[k].push(j === undefined ? u : u + (a.array[j * a.itemSize + c] - u) * t); } });
  for (let i = 0; i < P.count; i += 3) {
    const poly = [];
    for (let k = 0; k < 3; k++) { const a = i + k, b = i + ((k + 1) % 3), da = P.getZ(a) - z0, db = P.getZ(b) - z0; if (da >= 0) poly.push([a]); if ((da >= 0) !== (db >= 0)) poly.push([a, b, da / (da - db)]); }
    for (let k = 1; k + 1 < poly.length; k++) for (const q of [poly[0], poly[k], poly[k + 1]]) put(...q);
  }
  const g = new THREE.BufferGeometry(); A.forEach(([n, a], k) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(out[k]), a.itemSize))); g.computeBoundingSphere(); return g;
}
// (a slope len up from its eave made of a fitted panel R.run up the slope: the panel course on course, each laid a little
// proud of the one under it as build.js lift lays them, the top one cut to what's left; one course, cut, for a narrow top)
function courses(geo, len, R) {
  const tan = R.rise / R.run, out = [];
  for (let e = 0; e < len - 1e-3; e += R.run) out.push(clip(geo, -Math.min(R.run, len - e)).translate(0, e * tan + (e ? 0.05 / Math.cos(Math.atan(tan)) : 0), -e));
  return mergeAll(out);
}
// (the stockade's model in two leaves, at x 0: each of its pieces (a log, a rail, by the faces joined to each other)
// whole on the side its middle is, but one that reaches across most of the gap, a rail, cut along it by each face's middle)
function leaves(geo) {
  const P = geo.attributes.position, n = P.count, id = new Int32Array(n), at = new Map(), up = [];
  const find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < n; i++) { const k = `${Math.round(P.getX(i) * 1e3)},${Math.round(P.getY(i) * 1e3)},${Math.round(P.getZ(i) * 1e3)}`; let j = at.get(k); if (j === undefined) { at.set(k, (j = up.length)); up.push(j); } id[i] = j; }
  for (let t = 0; t < n; t += 3) { const a = find(id[t]); for (let k = 1; k < 3; k++) { const b = find(id[t + k]); if (a !== b) up[b] = a; } }
  const span = new Map(); for (let i = 0; i < n; i++) { const r = find(id[i]), x = P.getX(i), s = span.get(r) || span.set(r, [Infinity, -Infinity]).get(r); s[0] = Math.min(s[0], x); s[1] = Math.max(s[1], x); }
  const L = [], R = [];
  for (let t = 0; t < n; t += 3) { const s = span.get(find(id[t])), x = s[1] - s[0] < 1.2 ? (s[0] + s[1]) / 2 : (P.getX(t) + P.getX(t + 1) + P.getX(t + 2)) / 3; (x < 0 ? L : R).push(t); }
  return [L, R].map((list) => { const g = pick(geo, list); g.computeVertexNormals(); g.computeBoundingSphere(); return g; });
}

// Load every piece's model and give the piece its look ({ geo, mat } like the carved ones); resolves when all are in.
// The wooden ones in worked wood (wood.js: grain along each plank, seams, worn edges, each piece its own tone; the thatch,
// roofs and their end caps, keep the plain paint), their planks found once per model (woodFrame, after the door is hung)
const THATCH = (K) => /^k(Roof|Trim)/.test(K.file) || !!K.roofing;   // (roofing: a roof top's look from RPGPP's shingle)
export function loadKit(pieces) {
  const mats = new Map(); let vcMat = null;   // (one material per atlas and kind, made wettable like the carved planks)
  // (the kit's paint is pale in our light: taken down a little)
  const matFor = (src, wood) => { const key = (src.map?.uuid ?? src.uuid) + wood; if (!mats.has(key)) { const m = new THREE.MeshStandardMaterial({ map: src.map, color: 0xa8a8a8, roughness: 0.9 }); if (!wood) m.side = THREE.DoubleSide; mats.set(key, wood ? woody(m) : pixelate(wettable(m, { dark: 0.62, gloss: 0.32 }), 'wood')); } return mats.get(key); };   // (the thatch in texels, streaked: render/pixel.js; drawn from both sides, as the carved thatch is, since its panels and end caps are single sheets)
  const look = (K) => loadPack(K.file).then((gl) => {
    if (K.vc) { const geo = fit(close(bake(gl.scene, true)), K), c = geo.attributes.color; for (let k = 0; k < c.array.length; k++) c.array[k] *= 0.82; return { geo, mat: (vcMat ||= woody(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), { dark: 0.66, gloss: 0.3 })), wood: true }; }   // (a palette pale in our light, as the logs in harvest.js)
    let src = null; gl.scene.traverse((m) => { if (m.isMesh && !src) src = m.material; }); const wood = !THATCH(K), raw = bake(gl.scene), solid = wood && !K.whole ? close(raw) : raw, mat = matFor(src, wood);   // (made solid: close, underside)
    const geo = fit(K.under ? underside(solid) : solid, K); if (K.ridge) return { geo: ridgeStrip(geo, K.ridge), mat, wood };
    if (K.keep) return { geo: clip(geo, -K.keep), mat, wood };
    if (K.peak) { const P = K.peak, up = courses(geo, P.run, P.R).translate(0, 0, P.run), out = mergeAll([up, up.clone().rotateY(Math.PI), ridgeStrip(geo, P.R).translate(0, P.h, 0)]); out.computeBoundingSphere(); return { geo: out, mat, wood }; }
    return K.split ? leaves(geo).map((g, leaf) => ({ geo: g, mat, wood, leaf })) : { geo, mat, wood };
  });
  return Promise.all(pieces.filter((p) => KIT[p.id]).map((p) => Promise.all([KIT[p.id], KIT[p.id].trim, ...(KIT[p.id].also || [])].filter(Boolean).map(look)).then((m) => { p.meshes = m.flat(); }).catch(() => {})))
    .then(() => { const d = pieces.find((p) => p.id === 'door'), f = pieces.find((p) => p.id === 'doorframe'); if (d?.meshes && f?.meshes) hang(d.meshes[0].geo, f.meshes[0].geo, d.door.hinge);
      for (const p of pieces) for (const m of p.meshes || []) if (m.wood) woodFrame(m.geo); });
}

// ---- The three building packs' pieces (pieces.js packDef), each model loaded the first time it's wanted (picked in the
// hammer's menu, or placed: a save with some in it), so a game without Free build never fetches one. Each material of
// the model keeps its texture (Ancient Empire's have several: plaster, marble, roof tiles, the atlas), each in the look of
// what it's made of: worked wood (wood.js woody, the planks found per model), stone (rock.js stony) or roofing, thatch and
// cloth as the kit's thatch (texels, from both sides), plaster and marble painted. Turned the quarters the measuring found and stretched into the
// piece's box (tools/assets/pack-pieces.mjs). Logs and planks are made solid as the kit's are (close), floors given an
// underside; drawn from both sides all the same, as many of these models are open shells.
// (Ancient Empire's plain walls, steps and roof sides show its whole atlas across each face: their own material, the
// plaster, given in its place to every face whose texture spans more than a fifth of the atlas)
const PLASTER = 'polygonancientempire-stucco-white-01', packMats = new Map();
let plaster = null;
const CLOSE = new Set(['wall', 'tri', 'gable', 'fence', 'post', 'beam', 'block', 'ladder']);
function packMat(map, cls) {
  const key = (map?.uuid ?? 'none') + cls;
  if (!packMats.has(key)) {
    const m = new THREE.MeshStandardMaterial({ map, color: 0xa8a8a8, roughness: 0.9, side: THREE.DoubleSide });
    packMats.set(key, cls === 'w' ? woody(m) : cls === 's' ? wetKept(stony(m, { wet: false }), { dark: 0.55, gloss: 0.7, shine: 0.1 }) : cls === 'p' || cls === 'm' ? pixelate(wettable(m, { dark: 0.68, gloss: 0.3 }), ...(cls === 'm' ? ['marble', { soft: 0.85 }] : ['plaster'])) : pixelate(wettable(m, { dark: 0.62, gloss: 0.32 }), 'wood'));
  }
  return packMats.get(key);
}
// what a texture is made of, by its name (else the piece's own: w wood, s stone, t roofing): Ancient Empire's plaster,
// marble and painted atlas as the town's houses of it are (site-pack.js: painted, in texels), its rough stone and brick
// as stone
const clsOf = (name, own) => (/wood|trellis/.test(name) ? 'w' : /building-marble/.test(name) ? 'm' : /stucco|marble|polygonancientempire-0\d-[a-c]/.test(name) ? 'p' : /stone|brick/.test(name) ? 's' : /roof-tile/.test(name) ? 't' : own);
export function loadPackLook(def) {
  const P = def.pack;
  return (def.looking ||= loadPack(P.file).then((gl) => {
    gl.scene.updateMatrixWorld(true); const parts = [];
    gl.scene.traverse((m) => {
      if (!m.isMesh) return; const g0 = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld), mats = [].concat(m.material);
      for (const k of Object.keys(g0.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g0.deleteAttribute(k);
      if (!g0.attributes.uv) g0.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g0.attributes.position.count * 2), 2));
      const groups = Array.isArray(m.material) && g0.groups.length ? g0.groups : [{ start: 0, count: g0.attributes.position.count, materialIndex: 0 }];
      for (const gr of groups) { const src = mats[gr.materialIndex] || mats[0], tri = [], wide = [];
        const uv = g0.attributes.uv, atlasAE = /polygonancientempire-01-a/.test(src.name) && P.tpl !== 'furn';   // (furniture's faces show the atlas as they should: a rug's pattern)
        for (let i = gr.start; i < gr.start + gr.count; i += 3) { let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity; for (let k = 0; k < 3; k++) { u0 = Math.min(u0, uv.getX(i + k)); u1 = Math.max(u1, uv.getX(i + k)); v0 = Math.min(v0, uv.getY(i + k)); v1 = Math.max(v1, uv.getY(i + k)); } ((atlasAE && Math.max(u1 - u0, v1 - v0) > 0.2) ? wide : tri).push(i); }
        for (const [list, plain] of [[tri, false], [wide, true]]) if (list.length) parts.push({ geo: pick(g0, list), src, plain });
      }
    });
    const turn = (P.turn * Math.PI) / 2, all = new THREE.Box3();
    for (const q of parts) { q.geo.rotateY(turn); q.geo.computeBoundingBox(); all.union(q.geo.boundingBox); }
    const [x0, x1, y0, y1, z0, z1] = P.box, s = all.getSize(new THREE.Vector3()), k = [s.x > 1e-3 ? (x1 - x0) / s.x : 1, s.y > 1e-3 ? (y1 - y0) / s.y : 1, s.z > 1e-3 ? (z1 - z0) / s.z : 1];
    const by = new Map();
    for (const q of parts) {
      q.geo.translate(-all.min.x, -all.min.y, -all.min.z).scale(...k).translate(x0, y0, z0);
      const name = q.plain ? PLASTER : q.src.name || '', cls = clsOf(name, P.m), map = q.plain ? (plaster ||= plasterTex()) : q.src.map || null, mat = packMat(map, cls);
      (by.get(mat) || by.set(mat, { cls, geos: [] }).get(mat)).geos.push(q.geo);
    }
    def.meshes = [...by].map(([mat, { cls, geos }]) => {
      let geo = mergeAll(geos); if (cls !== 't' && CLOSE.has(P.tpl)) geo = close(geo); if (P.tpl === 'floor') geo = underside(geo);
      geo.computeVertexNormals(); geo.computeBoundingSphere(); if (cls === 'w') woodFrame(geo); return { geo, mat, wood: cls === 'w' };
    });
    return def.lintel ? lintel(def).then(() => def) : def;
  }).catch(() => { def.meshes = null; return def; }));
}
// (the beam over a door wall's doorway as high as the wall, pieces.js lintel: the kit's squared beam, RPGPP's own, in
// worked wood, into the box it's given, a little into the posts either side)
function lintel(def) {
  return loadPack('kBeamH').then((gl) => {
    let src = null; gl.scene.traverse((m) => { if (m.isMesh && !src) src = m.material; });
    const geo = fit(close(bake(gl.scene)), { box: def.lintel }); woodFrame(geo); def.meshes.push({ geo, mat: packMat(src?.map ?? null, 'w'), wood: true });
  }).catch(() => {});
}
function plasterTex() { const t = loadTex(`pack/tex/${PLASTER}.webp`); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
// the triangles (by their first vertex) of a geometry, as a geometry of their own
function pick(geo, list) {
  const out = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(geo.attributes)) { const n = a.itemSize, arr = new Float32Array(list.length * 3 * n); list.forEach((i, j) => arr.set(a.array.subarray(i * n, (i + 3) * n), j * 3 * n)); out.setAttribute(k, new THREE.BufferAttribute(arr, n)); }
  return out;
}
function mergeAll(geos) {
  if (geos.length === 1) return geos[0]; const out = new THREE.BufferGeometry(), n = geos.reduce((s, g) => s + g.attributes.position.count, 0);
  for (const [k, size] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array(n * size); let o = 0; for (const g of geos) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(a, size)); }
  return out;
}
